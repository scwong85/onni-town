import type { InputFrame } from '../sim/input';
import { movementMods } from '../sim/carry';
import { level } from '../sim/level';
import type { Scene } from '../sim/players';
import type { Vec3 } from '../sim/types';
import type { ViewParcel, ViewPlayer, ViewState } from '../sim/view';
import type { DeliveryRecord, WorldEvent } from '../sim/world';
import { SnapshotInterpolator } from './interpolation';
import { Predictor } from './prediction';
import {
  decodeSnapshot, encodeInputs, INPUT_REDUNDANCY, isReliableMsg, packetKind, PROTOCOL_VERSION,
  type ParcelInfo, type RosterEntry, type SnapPlayer,
} from './protocol';
import type { FrameView, Session } from './session';
import type { PeerId, Transport } from './transport';

export type GuestPhase = 'connecting' | 'lobby' | 'playing' | 'ended' | 'hostLeft' | 'rejected';

const HELLO_RETRY_MS = 1000;
const spawnOf = (defId: string): Vec3 => {
  const [x, y, z] = level.parcels[defId] ?? level.parcels.cake!;
  return { x, y, z };
};

/** Guest: sends inputs, predicts its own courier, renders everything else from host snapshots. */
export class GuestSession implements Session {
  readonly role = 'guest' as const;
  phase: GuestPhase = 'connecting';
  rejectReason: 'full' | 'version' | null = null;
  localId = -1;
  roster: RosterEntry[] = [];
  readonly events: WorldEvent[] = [];

  private hostId: PeerId | null = null;
  private dayLength = 180;
  private parcelInfo: ParcelInfo[] = [];
  private deliveries: DeliveryRecord[] = [];
  private interp = new SnapshotInterpolator();
  private predictor: Predictor | null = null;
  private seq = 0;
  private recent: InputFrame[] = [];
  private lastSelf: SnapPlayer | undefined;
  private helloAt = -Infinity;
  private nowMs = 0;
  private ended = false;
  snapshotsReceived = 0;

  constructor(private transport: Transport, private opts: { name: string; now: () => number }) {
    transport.onPeerJoin((id) => this.sendHello(id));
    transport.onPeerLeave((id) => { if (id === this.hostId) this.phase = 'hostLeft'; });
    transport.onReliable((from, msg) => this.onReliable(from, msg));
    transport.onUnreliable((from, data) => this.onUnreliable(from, data));
  }

  get started(): boolean { return this.phase === 'playing' || this.phase === 'ended'; }
  get hostLeft(): boolean { return this.phase === 'hostLeft'; }
  get prediction(): Predictor | null { return this.predictor; }
  get resyncs(): number { return this.interp.hardResyncs; }

  private sendHello(to: PeerId | null): void {
    this.transport.sendReliable(to, { t: 'hello', v: PROTOCOL_VERSION, name: this.opts.name });
  }

  private onReliable(from: PeerId, raw: unknown): void {
    if (!isReliableMsg(raw)) return;
    switch (raw.t) {
      case 'welcome':
        if (this.hostId !== null) return;
        this.hostId = from;
        this.localId = raw.pid;
        this.dayLength = raw.dayLength;
        this.parcelInfo = raw.parcels;
        this.deliveries = [...raw.deliveries];
        this.roster = raw.roster;
        this.phase = raw.started ? 'playing' : 'lobby';
        break;
      case 'reject':
        this.phase = 'rejected';
        this.rejectReason = raw.reason;
        break;
      case 'roster':
        if (from === this.hostId) this.roster = raw.roster;
        break;
      case 'start':
        if (from === this.hostId && this.phase === 'lobby') { this.parcelInfo = raw.parcels; this.phase = 'playing'; }
        break;
      case 'event':
        if (from !== this.hostId) return;
        this.events.push(raw.e);
        if (raw.e.type === 'delivered') this.deliveries.push(raw.e.record);
        if (raw.e.type === 'sunset') this.ended = true;
        break;
    }
  }

  private onUnreliable(from: PeerId, data: ArrayBuffer): void {
    if (from !== this.hostId || packetKind(data) !== 'snapshot') return;
    const snap = decodeSnapshot(data);
    this.snapshotsReceived++;
    this.interp.push(snap, this.nowMs);
    if (snap.ended) { this.ended = true; if (this.phase === 'playing') this.phase = 'ended'; }
    const self = snap.players.find((p) => p.id === this.localId);
    if (!self) return;
    this.lastSelf = self;
    if (!this.predictor) this.predictor = new Predictor(level, self, this.opts.name);
    else this.predictor.reconcile(self);
  }

  tick(sample: (tick: number) => InputFrame): void {
    if (this.phase !== 'playing' || !this.predictor || this.hostId === null) return;
    const seq = ++this.seq;
    const frame = { ...sample(seq), tick: seq };
    const locked = this.lastSelf?.scene != null;
    // Same carry/boost rules as the host, from the latest snapshot (partner positions are one trip old).
    const latest = this.interp.latest;
    const mods = latest ? movementMods(this.predictor.state, latest.players, latest.parcels.map((c) => ({ ...c, defId: this.parcelInfo.find((i) => i.uid === c.uid)?.defId ?? '' }))) : undefined;
    this.predictor.step(frame, locked, mods);
    this.recent.push(frame);
    if (this.recent.length > INPUT_REDUNDANCY) this.recent.shift();
    this.transport.sendUnreliable(this.hostId, encodeInputs(this.recent));
  }

  frame(nowMs: number, dtMs: number): void {
    this.nowMs = nowMs;
    if (this.phase === 'connecting' && nowMs - this.helloAt >= HELLO_RETRY_MS) { this.helloAt = nowMs; this.sendHello(null); }
    this.interp.advance(nowMs, dtMs);
    this.predictor?.decay(dtMs);
  }

  view(alpha: number): FrameView {
    const sample = this.interp.sample();
    const names = new Map(this.roster.map((r) => [r.id, r.name]));
    const parcels: ViewParcel[] = this.parcelInfo.map((info) => {
      const s = sample?.parcels.find((p) => p.uid === info.uid);
      return {
        uid: info.uid, defId: info.defId, recipientId: info.recipientId,
        condition: s?.condition ?? 1, temperature: s?.temperature ?? 0.5, holder: s?.holder ?? null, holder2: s?.holder2 ?? null,
        flying: s?.flying ?? false, delivered: s?.delivered ?? this.deliveries.some((d) => d.parcelUid === info.uid),
        pos: s?.pos ?? spawnOf(info.defId),
      };
    });
    const players: ViewPlayer[] = [];
    const positions: Vec3[] = [];
    if (sample) {
      for (const p of sample.players) {
        const local = p.id === this.localId && this.predictor;
        const pr = this.predictor;
        players.push({
          id: p.id, name: names.get(p.id) ?? `Courier ${p.id + 1}`,
          pos: local && pr ? pr.state.pos : p.pos,
          vel: local && pr ? pr.state.vel : p.vel,
          facing: local && pr ? pr.state.facing : p.facing,
          mode: local && pr ? pr.state.mode : p.mode,
          scene: local ? (this.lastSelf?.scene ?? null) : p.scene,
          boosting: p.boosting, throwCharge: p.throwCharge,
        });
        positions.push(local && pr ? pr.renderPos(alpha) : p.pos);
      }
    } else {
      // Lobby / before the first snapshot: everyone idles at their spawn point.
      for (const r of this.roster) {
        const pos = { x: level.spawn[0] + r.id * 1.5, y: level.spawn[1] - 0.08, z: level.spawn[2] };
        players.push({ id: r.id, name: r.name, pos, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', scene: null as Scene | null, boosting: false, throwCharge: 0 });
        positions.push(pos);
      }
    }
    const state: ViewState = {
      tick: sample?.tick ?? 0,
      day: { dayLength: this.dayLength, phase: this.ended ? 'ended' : 'playing' },
      players, parcels, deliveries: this.deliveries,
    };
    return { state, positions };
  }
}

