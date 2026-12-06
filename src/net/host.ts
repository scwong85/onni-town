import { TICK_DT } from '../sim/constants';
import type { InputFrame } from '../sim/input';
import type { Vec3 } from '../sim/types';
import type { ViewPlayer, ViewState } from '../sim/view';
import { addPlayer, removePlayer, setParcels, update, type World, type WorldEvent } from '../sim/world';
import { InputQueue } from './inputQueue';
import {
  decodeInputs, encodeSnapshot, isReliableMsg, packetKind, PROTOCOL_VERSION, SNAPSHOT_EVERY,
  type ParcelInfo, type ReliableMsg, type RosterEntry, type Snapshot,
} from './protocol';
import type { FrameView, Session } from './session';
import type { PeerId, Transport } from './transport';

/**
 * Host-authoritative session. Runs the only simulation. With no transport attached it is the solo game,
 * so there is a single code path for solo and online play.
 */
export class HostSession implements Session {
  readonly role = 'host' as const;
  readonly localId = 0;
  started = false;
  readonly hostLeft = false;
  private transport: Transport | null = null;
  private peerPlayer = new Map<PeerId, number>();
  private queues = new Map<number, InputQueue>();
  private forwarded = 0;
  private prevPos = new Map<number, Vec3>();
  rejected = 0;

  constructor(readonly world: World, opts: { name?: string } = {}) {
    if (opts.name) world.state.players[0]!.name = opts.name;
  }

  get events(): readonly WorldEvent[] { return this.world.state.events; }
  get roster(): readonly RosterEntry[] {
    return this.world.state.players.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name }));
  }
  get guestCount(): number { return this.peerPlayer.size; }
  get queueStats(): { id: number; starved: number; dropped: number }[] {
    return [...this.queues].map(([id, q]) => ({ id, starved: q.starved, dropped: q.dropped }));
  }

  attach(t: Transport): void {
    this.transport = t;
    t.onReliable((from, msg) => this.onReliable(from, msg));
    t.onUnreliable((from, data) => this.onUnreliable(from, data));
    t.onPeerLeave((id) => this.onPeerLeave(id));
  }

  /** Start the day. `parcelIds` picks the day's parcels (guests learn them from the start message). */
  start(parcelIds?: readonly string[]): void {
    if (this.started) return;
    this.started = true;
    if (parcelIds) setParcels(this.world, parcelIds);
    this.sendAll({ t: 'start', parcels: this.parcelInfo() });
  }

  private parcelInfo(): ParcelInfo[] {
    return this.world.state.parcels.map((p) => ({ uid: p.uid, defId: p.defId, recipientId: p.recipientId }));
  }

  private sendAll(msg: ReliableMsg): void {
    for (const peer of this.peerPlayer.keys()) this.transport?.sendReliable(peer, msg);
  }

  private onReliable(from: PeerId, raw: unknown): void {
    if (!isReliableMsg(raw) || raw.t !== 'hello' || !this.transport) return;
    if (this.peerPlayer.has(from)) return; // duplicate hello (guest retry)
    if (raw.v !== PROTOCOL_VERSION) { this.transport.sendReliable(from, { t: 'reject', reason: 'version' }); this.rejected++; return; }
    const name = String(raw.name || 'Courier').slice(0, 20);
    const id = addPlayer(this.world, name);
    if (id === -1) {
      this.transport.sendReliable(from, { t: 'reject', reason: 'full' });
      this.rejected++;
      return;
    }
    this.peerPlayer.set(from, id);
    this.queues.set(id, new InputQueue());
    const s = this.world.state;
    const parcels = this.parcelInfo();
    this.transport.sendReliable(from, {
      t: 'welcome', pid: id, seed: s.day.seed, dayLength: s.day.dayLength, started: this.started, tick: s.tick,
      parcels, deliveries: s.deliveries, roster: [...this.roster],
    });
    this.sendAll({ t: 'roster', roster: [...this.roster] });
  }

  private onUnreliable(from: PeerId, data: ArrayBuffer): void {
    if (packetKind(data) !== 'input') return;
    const id = this.peerPlayer.get(from);
    if (id === undefined) return;
    this.queues.get(id)?.push(decodeInputs(data));
  }

  private onPeerLeave(peer: PeerId): void {
    const id = this.peerPlayer.get(peer);
    if (id === undefined) return;
    this.peerPlayer.delete(peer);
    this.queues.delete(id);
    removePlayer(this.world, id);
    this.sendAll({ t: 'roster', roster: [...this.roster] });
  }

  tick(sample: (tick: number) => InputFrame): void {
    if (!this.started) return;
    const w = this.world;
    const inputs: (InputFrame | undefined)[] = [];
    inputs[0] = sample(w.state.tick);
    const acks = new Map<number, number>([[0, 0]]);
    for (const id of this.queues.keys()) {
      const q = this.queues.get(id)!;
      inputs[id] = q.next().frame;
      acks.set(id, q.ack);
    }
    this.prevPos.clear();
    for (const p of w.state.players) if (p.active) this.prevPos.set(p.id, { ...p.pos });
    update(w, inputs, TICK_DT);

    if (!this.transport) { this.forwarded = w.state.events.length; return; }
    while (this.forwarded < w.state.events.length) this.sendAll({ t: 'event', e: w.state.events[this.forwarded++]! });
    if (w.state.tick % SNAPSHOT_EVERY === 0 && this.peerPlayer.size > 0) {
      const data = encodeSnapshot(this.snapshot(acks));
      for (const peer of this.peerPlayer.keys()) this.transport.sendUnreliable(peer, data);
    }
  }

  snapshot(acks: ReadonlyMap<number, number> = new Map()): Snapshot {
    const s = this.world.state;
    return {
      tick: s.tick,
      ended: s.day.phase === 'ended',
      players: s.players.filter((p) => p.active).map((p) => ({
        id: p.id, ack: acks.get(p.id) ?? 0, pos: p.pos, vel: p.vel, facing: p.facing, mode: p.mode, grounded: p.grounded,
        jumpHeldPrev: p.jumpHeldPrev, coyote: p.coyote, jumpBuffer: p.jumpBuffer, scene: p.scene,
        boosting: p.boosting, throwCharge: p.throwCharge,
      })),
      parcels: s.parcels.map((c) => ({
        uid: c.uid, holder: c.holder, holder2: c.holder2, delivered: c.delivered, flying: c.flying, condition: c.condition,
        temperature: c.temperature, pos: c.pos,
      })),
    };
  }

  frame(): void { /* nothing per frame on the host */ }

  view(alpha: number): FrameView {
    const s = this.world.state;
    const players = s.players.filter((p) => p.active) as ViewPlayer[];
    const positions = players.map((p) => {
      const a = this.prevPos.get(p.id) ?? p.pos;
      return { x: a.x + (p.pos.x - a.x) * alpha, y: a.y + (p.pos.y - a.y) * alpha, z: a.z + (p.pos.z - a.z) * alpha };
    });
    const state: ViewState = { tick: s.tick, day: s.day, players, parcels: s.parcels, deliveries: s.deliveries };
    return { state, positions };
  }
}
