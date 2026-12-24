import { TICK_DT } from '../sim/constants';
import { emptyInput, type InputFrame } from '../sim/input';
import type { Level } from '../sim/level';
import { createPhysics, type PlayerBody } from '../sim/physics';
import { createPlayer, NO_MODS, updatePlayer, type MoveMods, type PlayerState } from '../sim/players';
import type { Vec3 } from '../sim/types';
import type { SnapPlayer } from './protocol';

/** Errors below this are ignored, below SOFT_MAX are blended in, above it the state is re-synced and replayed. */
export const IGNORE_ERROR = 0.02;
export const SOFT_MAX = 0.3;
const SOFT_FRACTION = 0.5;
const HISTORY = 240;
/** Snapshots (a second's worth) a crate broken here waits for the host to say so. */
const BREAK_WAIT = 20;
const VIS_DECAY_MS = 120;

interface Entry { pos: Vec3; frame: InputFrame; locked: boolean; mods: MoveMods }

/**
 * Guest-side movement prediction: the same `updatePlayer` + Rapier on the static level, driven by the
 * guest's own inputs. Host snapshots carry the last applied input sequence (`ack`), so the guest can compare
 * its prediction at that exact input with the host's authoritative position.
 */
export class Predictor {
  readonly state: PlayerState;
  private body: PlayerBody;
  private physics: ReturnType<typeof createPhysics>;
  private history = new Map<number, Entry>();
  prevPos: Vec3;
  /** Visual offset that eases corrections in (render position = predicted position + offset). */
  offset: Vec3 = { x: 0, y: 0, z: 0 };
  softCorrections = 0;
  hardCorrections = 0;
  maxError = 0;

  constructor(level: Level, snap: SnapPlayer, name: string) {
    this.physics = createPhysics(level);
    this.body = this.physics.addPlayer(snap.pos);
    this.state = createPlayer(snap.id, snap.pos, name);
    this.applySnapshot(snap);
    this.prevPos = { ...snap.pos };
  }

  private broken = new Set<string>();
  /** M22: switch the broken breakables' colliders off (and mended ones back on), as the host has them. */
  syncBroken(ids: readonly string[]): void {
    const now = new Set(ids);
    for (const [id, left] of this.ahead) if (now.has(id) || left <= 0) this.ahead.delete(id); else { this.ahead.set(id, left - 1); now.add(id); }
    for (const id of now) if (!this.broken.has(id)) this.physics.setBroken(id, true);
    for (const id of this.broken) if (!now.has(id)) this.physics.setBroken(id, false);
    this.broken = now;
  }

  /** Bruno goes through a crate at speed: it gives way here at once, and stands again if the host does not agree within a second. */
  private ahead = new Map<string, number>();
  breakAhead(id: string): void {
    if (this.broken.has(id)) return;
    this.ahead.set(id, BREAK_WAIT);
    this.broken.add(id);
    this.physics.setBroken(id, true);
  }
  isBroken(id: string): boolean { return this.broken.has(id); }

  private applySnapshot(s: SnapPlayer): void {
    const p = this.state;
    p.pos = { ...s.pos };
    p.vel = { ...s.vel };
    p.facing = s.facing;
    p.grounded = s.grounded;
    p.mode = s.mode;
    p.coyote = s.coyote;
    p.jumpBuffer = s.jumpBuffer;
    p.jumpHeldPrev = s.jumpHeldPrev;
    p.airJumpUsed = s.airJumpUsed;
    p.wallTime = s.wallTime; p.wallNx = s.wallNx; p.wallNz = s.wallNz;
    p.dashTime = s.dashTime; p.dashUsed = s.dashUsed; p.dashHeldPrev = s.dashHeldPrev;
    p.stride = s.stride ?? 0; p.leap = s.leap ?? false; p.diving = s.diving ?? false; p.dashCount = s.dashCount ?? 0;
    p.aimStart = s.aiming ? Math.max(0, p.aimStart) : -1; p.streak = s.streak ?? 0;
    p.burst = s.burst ?? 0; p.slide = s.slide ?? 0; p.slideCd = s.slideCd ?? 0;
    p.mantle = s.mantle ?? 0; p.mantleLen = s.mantleLen ?? 0; if (s.mantleTo) p.mantleTo = { ...s.mantleTo }; else delete p.mantleTo;
    p.vault = s.vault ?? 0; p.sinceLand = s.sinceLand ?? 1; p.hop = s.hop ?? false; p.jumped = s.jumped ?? false; p.passUsed = s.passUsed ?? false; p.downhill = s.downhill ?? false;
    p.roll = s.roll ?? 0; p.up = s.up ?? 0; p.frogWant = s.frogWant ?? false;
    p.hookT = s.hookT ?? 0; p.hookLast = s.hookLast ?? -1; p.hookHeldPrev = s.hookHeldPrev ?? false; if (s.hookTo) p.hookTo = { ...s.hookTo }; else delete p.hookTo;
    this.body.teleport(p.pos);
  }

  private simulate(frame: InputFrame, locked: boolean, mods: MoveMods): void {
    updatePlayer(this.state, locked ? emptyInput(frame.tick) : frame, TICK_DT, this.body, mods);
    this.physics.step(TICK_DT);
  }

  step(frame: InputFrame, locked: boolean, mods: MoveMods = NO_MODS): void {
    this.prevPos = { ...this.state.pos };
    this.simulate(frame, locked, mods);
    this.history.set(frame.tick, { pos: { ...this.state.pos }, frame, locked, mods });
    this.history.delete(frame.tick - HISTORY);
  }

  private shift(d: Vec3, fromSeq: number): void {
    const p = this.state;
    p.pos = { x: p.pos.x + d.x, y: p.pos.y + d.y, z: p.pos.z + d.z };
    this.prevPos = { x: this.prevPos.x + d.x, y: this.prevPos.y + d.y, z: this.prevPos.z + d.z };
    this.body.teleport(p.pos);
    for (const [seq, e] of this.history) if (seq >= fromSeq) e.pos = { x: e.pos.x + d.x, y: e.pos.y + d.y, z: e.pos.z + d.z };
    this.offset = { x: this.offset.x - d.x, y: this.offset.y - d.y, z: this.offset.z - d.z };
  }

  /** Compare the host's state at input `snap.ack` with our prediction at that input and correct. */
  reconcile(snap: SnapPlayer): void {
    const h = this.history.get(snap.ack);
    if (!h) return;
    for (const seq of this.history.keys()) if (seq < snap.ack) this.history.delete(seq);
    const err = { x: snap.pos.x - h.pos.x, y: snap.pos.y - h.pos.y, z: snap.pos.z - h.pos.z };
    const dist = Math.hypot(err.x, err.y, err.z);
    this.maxError = Math.max(this.maxError, dist);
    if (dist < IGNORE_ERROR) return;
    if (dist <= SOFT_MAX) {
      this.softCorrections++;
      this.shift({ x: err.x * SOFT_FRACTION, y: err.y * SOFT_FRACTION, z: err.z * SOFT_FRACTION }, snap.ack);
      return;
    }
    // Large error: adopt the host state at `ack` and replay the inputs it has not seen yet.
    this.hardCorrections++;
    const before = { ...this.state.pos };
    this.applySnapshot(snap);
    this.history.set(snap.ack, { ...h, pos: { ...snap.pos } });
    const pending = [...this.history.entries()].filter(([seq]) => seq > snap.ack).sort((a, b) => a[0] - b[0]);
    for (const [seq, e] of pending) {
      this.simulate(e.frame, e.locked, e.mods);
      this.history.set(seq, { ...e, pos: { ...this.state.pos } });
    }
    const after = this.state.pos;
    this.offset = { x: this.offset.x + before.x - after.x, y: this.offset.y + before.y - after.y, z: this.offset.z + before.z - after.z };
    this.prevPos = { x: after.x, y: after.y, z: after.z };
  }

  /** Decay the visual offset (call once per render frame). */
  decay(dtMs: number): void {
    const k = Math.exp(-dtMs / VIS_DECAY_MS);
    this.offset = { x: this.offset.x * k, y: this.offset.y * k, z: this.offset.z * k };
  }

  /** Render position: predicted position interpolated by `alpha` between ticks, plus the correction offset. */
  renderPos(alpha: number): Vec3 {
    const a = this.prevPos, b = this.state.pos;
    return {
      x: a.x + (b.x - a.x) * alpha + this.offset.x,
      y: a.y + (b.y - a.y) * alpha + this.offset.y,
      z: a.z + (b.z - a.z) * alpha + this.offset.z,
    };
  }
}
