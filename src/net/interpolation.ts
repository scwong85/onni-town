import type { ViewWild } from '../sim/view';
import type { MoveMode, Scene } from '../sim/players';
import type { Vec3 } from '../sim/types';
import { TICK_RATE } from '../sim/constants';
import type { SnapParcel, SnapPlayer, Snapshot } from './protocol';
import type { PetKind } from '../sim/content';

export const INTERP_DELAY_MS = 100;
const WINDOW = 40; // snapshots (~2 s) used to estimate the least-delayed arrival and the jitter
const SNAPSHOT_INTERVAL_MS = 50;
const MAX_DELAY_MS = 300;

const tickMs = (tick: number) => (tick * 1000) / TICK_RATE;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpVec = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });
const lerpAngle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export interface InterpPlayer {
  id: number; pos: Vec3; vel: Vec3; facing: number; mode: MoveMode; scene: Scene | null; boosting: boolean; line: number; lineUsed: number; lines: number; throwCharge: number; ride?: number; sway?: number; charge?: number; lead?: number; stride?: number; aiming?: boolean; streak?: number; zone?: boolean; formation?: number; board?: boolean; braced?: boolean; ramming?: boolean; roll?: number; up?: number; hookTo?: Vec3;
}
export interface InterpParcel {
  uid: number; holder: number | null; holder2: number | null; delivered: boolean; flying: boolean; pet: boolean; bag?: boolean; pouch?: boolean; stack?: boolean; expressDue?: number; route?: number; routeOf?: number; pass?: boolean; petOf?: number; petSlot?: number; cart?: boolean; withSender?: boolean; condition: number; temperature: number; pos: Vec3;
}
export interface InterpPet { owner: number; slot?: number; pos: Vec3; facing: number; moving: boolean; out?: boolean; to?: string; frog?: boolean; kind?: PetKind }
export interface Interpolated { tick: number; ended: boolean; players: InterpPlayer[]; parcels: InterpParcel[]; pets: InterpPet[]; wild: ViewWild[]; task?: Snapshot['task'] }

/**
 * Buffers host snapshots and renders ~100 ms behind. The render clock runs on the local clock and is
 * slewed (never jumped) toward "host time as seen by the least-delayed recent packet, minus the delay",
 * so arrival jitter does not show up as motion jitter.
 */
export class SnapshotInterpolator {
  private snaps: Snapshot[] = [];
  private offsets: number[] = [];
  private base = 0;
  private renderMs = NaN;
  private delay: number;
  hardResyncs = 0;

  constructor(readonly delayMs = INTERP_DELAY_MS) { this.delay = delayMs; }

  /** Current buffer: at least `delayMs`, grown to cover measured arrival jitter plus one snapshot interval. */
  get currentDelayMs(): number { return this.delay; }

  get latest(): Snapshot | undefined { return this.snaps[this.snaps.length - 1]; }

  push(s: Snapshot, nowMs: number): void {
    const last = this.latest;
    if (last && s.tick <= last.tick) return; // stale or duplicate
    this.snaps.push(s);
    this.offsets.push(tickMs(s.tick) - nowMs);
    if (this.offsets.length > WINDOW) this.offsets.shift();
    this.base = Math.max(...this.offsets);
    const spread = this.base - Math.min(...this.offsets);
    this.delay = Math.min(MAX_DELAY_MS, Math.max(this.delayMs, SNAPSHOT_INTERVAL_MS + spread + 10));
    if (Number.isNaN(this.renderMs)) this.renderMs = nowMs + this.base - this.delay;
  }

  advance(nowMs: number, dtMs: number): void {
    if (Number.isNaN(this.renderMs)) return;
    this.renderMs += dtMs;
    const target = nowMs + this.base - this.delay;
    const diff = target - this.renderMs;
    if (Math.abs(diff) > 300) { this.renderMs = target; this.hardResyncs++; }
    else this.renderMs += Math.max(-0.04 * dtMs, Math.min(0.04 * dtMs, diff));
  }

  sample(): Interpolated | null {
    if (this.snaps.length === 0 || Number.isNaN(this.renderMs)) return null;
    let i = -1;
    for (let k = 0; k < this.snaps.length; k++) if (tickMs(this.snaps[k]!.tick) <= this.renderMs) i = k;
    if (i > 1) { this.snaps.splice(0, i - 1); i -= i - 1; }
    const a = this.snaps[Math.max(i, 0)]!;
    const b = this.snaps[i + 1];
    if (!b || i < 0) return this.convert(a, a, 0);
    const t = Math.min(1, Math.max(0, (this.renderMs - tickMs(a.tick)) / (tickMs(b.tick) - tickMs(a.tick))));
    return this.convert(a, b, t);
  }

  private convert(a: Snapshot, b: Snapshot, t: number): Interpolated {
    const nearest = t < 0.5 ? a : b;
    const ids = new Set<number>([...a.players.map((p) => p.id), ...b.players.map((p) => p.id)]);
    const players: InterpPlayer[] = [];
    for (const id of [...ids].sort((x, y) => x - y)) {
      const pa = a.players.find((p) => p.id === id), pb = b.players.find((p) => p.id === id);
      const n = (nearest.players.find((p) => p.id === id) ?? pb ?? pa)!;
      if (pa && pb) {
        players.push({ id, pos: lerpVec(pa.pos, pb.pos, t), vel: lerpVec(pa.vel, pb.vel, t), facing: lerpAngle(pa.facing, pb.facing, t), mode: n.mode, scene: n.scene, boosting: n.boosting, throwCharge: n.throwCharge, ride: n.ride ?? 0, sway: n.sway ?? 0, charge: n.charge ?? 0, lead: n.lead ?? 0, stride: n.stride ?? 0, line: n.line ?? 0, lineUsed: n.lineUsed ?? 0, lines: n.lines ?? 0, aiming: n.aiming ?? false, streak: n.streak ?? 0, zone: n.zone ?? false, formation: n.formation ?? 0, board: n.board ?? false, braced: n.braced ?? false, ramming: n.ramming ?? false, roll: n.roll ?? 0, up: n.up ?? 0, ...(n.hookTo ? { hookTo: n.hookTo } : {}) });
      } else {
        const p = (pa ?? pb) as SnapPlayer;
        players.push({ id, pos: p.pos, vel: p.vel, facing: p.facing, mode: p.mode, scene: p.scene, boosting: p.boosting, throwCharge: p.throwCharge, ride: p.ride ?? 0, sway: p.sway ?? 0, charge: p.charge ?? 0, lead: p.lead ?? 0, stride: p.stride ?? 0, line: p.line ?? 0, lineUsed: p.lineUsed ?? 0, lines: p.lines ?? 0, aiming: p.aiming ?? false, streak: p.streak ?? 0, zone: p.zone ?? false, formation: p.formation ?? 0, board: p.board ?? false, braced: p.braced ?? false, ramming: p.ramming ?? false, roll: p.roll ?? 0, up: p.up ?? 0, ...(p.hookTo ? { hookTo: p.hookTo } : {}) });
      }
    }
    const parcels: InterpParcel[] = [];
    for (const pb of b.parcels) {
      const pa = a.parcels.find((p) => p.uid === pb.uid) as SnapParcel | undefined;
      const n = nearest.parcels.find((p) => p.uid === pb.uid) ?? pb;
      parcels.push({
        uid: pb.uid, holder: n.holder, holder2: n.holder2, delivered: n.delivered, flying: n.flying, pet: n.pet, ...(n.bag ? { bag: true } : {}), ...(n.pouch ? { pouch: true } : {}), ...(n.pass ? { pass: true } : {}), ...(n.stack ? { stack: true } : {}), ...(n.expressDue !== undefined ? { expressDue: n.expressDue } : {}), ...(n.route ? { route: n.route, routeOf: n.routeOf } : {}), ...(n.petOf !== undefined ? { petOf: n.petOf } : {}), ...(n.petSlot ? { petSlot: n.petSlot } : {}), cart: n.cart, withSender: n.withSender, condition: n.condition, temperature: n.temperature,
        pos: pa ? lerpVec(pa.pos, pb.pos, t) : pb.pos,
      });
    }
    const pets = b.pets.map((pb) => {
      const same = (q: InterpPet) => q.owner === pb.owner && (q.slot ?? 0) === (pb.slot ?? 0);
      const pa = a.pets.find(same);
      return pa ? { owner: pb.owner, slot: pb.slot, pos: lerpVec(pa.pos, pb.pos, t), facing: lerpAngle(pa.facing, pb.facing, t), moving: nearest.pets.find(same)?.moving ?? false, out: pb.out, to: pb.to, ...(pb.frog ? { frog: true } : {}), ...(pb.kind ? { kind: pb.kind } : {}) } : pb;
    });
    const wild = (b.wild ?? []).map((wb) => { const wa = a.wild?.find((q) => q.kind === wb.kind); return wa ? { ...wb, pos: lerpVec(wa.pos, wb.pos, t), facing: lerpAngle(wa.facing, wb.facing, t) } : wb; });
    return { tick: lerp(a.tick, b.tick, t), ended: nearest.ended, players, parcels, pets, wild, ...(b.task ? { task: b.task } : {}) };
  }
}
