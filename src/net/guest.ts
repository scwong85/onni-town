import { TICK_RATE } from '../sim/constants';
import { movementMods } from '../sim/carry';
import { townsfolkAt } from '../sim/routines';
import { getParcelDef, type PetKind } from '../sim/content';
import { envFor, levelFor, type DayPlan } from '../sim/dayplan';
import type { InputFrame } from '../sim/input';
import { level as baseLevel, type Level } from '../sim/level';
import { ROLL, type Scene } from '../sim/players';
import { MAX_RANK, perksFor } from '../sim/stamps';
import type { Vec3 } from '../sim/types';
import type { ViewParcel, ViewPet, ViewPlayer, ViewState } from '../sim/view';
import { breakables, smashAhead, type DeliveryRecord, type WorldEvent } from '../sim/world';
import { SnapshotInterpolator } from './interpolation';
import { Predictor } from './prediction';
import {
  decodeSnapshot, encodeInputs, INPUT_REDUNDANCY, isReliableMsg, packetKind, PROTOCOL_VERSION,
  type Profile, type RosterEntry, type SnapPlayer,
} from './protocol';
import type { FrameView, Session } from './session';
import type { PeerId, Transport } from './transport';
import { bookEvent, emptyBook, type QuestBook } from '../sim/quests';

export type GuestPhase = 'connecting' | 'lobby' | 'playing' | 'ended' | 'hostLeft' | 'rejected';

const HELLO_RETRY_MS = 1000;

/** Guest: sends inputs, predicts its own courier, renders everything else from host snapshots. */
export class GuestSession implements Session {
  readonly role = 'guest' as const;
  phase: GuestPhase = 'connecting';
  rejectReason: 'full' | 'version' | null = null;
  localId = -1;
  roster: RosterEntry[] = [];
  /** Today's events (cleared when the next day starts). */
  events: WorldEvent[] = [];
  /** Days started in this session, as the host counts them. */
  day = 0;

  private hostId: PeerId | null = null;
  private dayLength = 180;
  private plan: DayPlan | null = null;
  private level: Level = baseLevel;
  private breakables = breakables(baseLevel);
  private deliveries: DeliveryRecord[] = [];
  private quests: QuestBook = emptyBook();
  private shared: string[] = [];
  private stamps = new Map<number, string[]>();
  private drafts: { round: number; offers: string[] }[] = [];
  private interp = new SnapshotInterpolator();
  private predictor: Predictor | null = null;
  private seq = 0;
  private recent: InputFrame[] = [];
  private lastSelf: SnapPlayer | undefined;
  private helloAt = -Infinity;
  private nowMs = 0;
  private ended = false;
  snapshotsReceived = 0;

  constructor(private transport: Transport, private opts: { name: string; now: () => number; profile?: Profile }) {
    transport.onPeerJoin((id) => this.sendHello(id));
    transport.onPeerLeave((id) => { if (id === this.hostId) this.phase = 'hostLeft'; });
    transport.onReliable((from, msg) => this.onReliable(from, msg));
    transport.onUnreliable((from, data) => this.onUnreliable(from, data));
  }

  get started(): boolean { return this.phase === 'playing' || this.phase === 'ended'; }
  get hostLeft(): boolean { return this.phase === 'hostLeft'; }
  get prediction(): Predictor | null { return this.predictor; }
  get resyncs(): number { return this.interp.hardResyncs; }
  private get profile(): Profile { return this.opts.profile ?? { rank: MAX_RANK, rankTest: false }; }
  private get rank(): number { return this.roster.find((r) => r.id === this.localId)?.rank ?? this.profile.rank; }

  /** Tell the host about a changed save (rank, rank test) for the next day. */
  setProfile(p: Profile): void {
    this.opts.profile = p;
    if (this.hostId !== null) this.transport.sendReliable(this.hostId, { t: 'profile', profile: p });
  }

  private sendHello(to: PeerId | null): void {
    this.transport.sendReliable(to, { t: 'hello', v: PROTOCOL_VERSION, name: this.opts.name, profile: this.profile });
  }

  /** A new day (first or next): forget yesterday. */
  private beginDay(plan: DayPlan, dayLength: number, day: number): void {
    this.plan = plan;
    this.level = levelFor(plan);
    this.breakables = breakables(this.level);
    this.dayLength = dayLength;
    this.day = day;
    this.events = [];
    this.deliveries = [];
    this.quests = emptyBook();
    this.shared = [];
    this.stamps.clear();
    this.drafts = [];
    this.interp = new SnapshotInterpolator();
    this.predictor = null;
    this.lastSelf = undefined;
    this.ended = false;
  }

  private onReliable(from: PeerId, raw: unknown): void {
    if (!isReliableMsg(raw)) return;
    switch (raw.t) {
      case 'welcome':
        if (this.hostId !== null) return;
        this.hostId = from;
        this.localId = raw.pid;
        this.roster = raw.roster;
        this.dayLength = raw.dayLength;
        if (raw.plan) {
          this.beginDay(raw.plan, raw.dayLength, raw.day);
          this.deliveries = [...raw.deliveries];
          if (raw.quests) this.quests = structuredClone(raw.quests);
          this.shared = [...raw.shared];
          for (const [id, st] of Object.entries(raw.stamps)) this.stamps.set(Number(id), [...st]);
          this.drafts = raw.drafts.map((d) => ({ round: d.round, offers: [...d.offers] }));
        }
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
        if (from !== this.hostId || raw.day === this.day) return;
        this.beginDay(raw.plan, raw.dayLength, raw.day);
        for (const [id, st] of Object.entries(raw.stamps ?? {})) this.stamps.set(Number(id), [...st]);
        if (this.phase === 'lobby' || this.phase === 'ended' || this.phase === 'playing') this.phase = 'playing';
        break;
      case 'event': {
        if (from !== this.hostId) return;
        const e = raw.e;
        this.events.push(e);
        if (e.type === 'delivered') this.deliveries.push(e.record);
        else if (e.type === 'quest') bookEvent(this.quests, e);
        else if (e.type === 'mail' && this.plan && e.uid === this.plan.parcels.length) this.plan.parcels.push(e.parcel);
        else if (e.type === 'sunset') this.ended = true;
        else if (e.type === 'shared') this.shared.push(e.stampId);
        else if (e.type === 'draft' && e.playerId === this.localId) this.drafts.push({ round: e.round, offers: [...e.offers] });
        else if (e.type === 'skip' && e.playerId === this.localId) this.drafts.shift();
        else if (e.type === 'stamp') {
          const list = this.stamps.get(e.playerId) ?? [];
          if (!list.includes(e.stampId)) list.push(e.stampId);
          this.stamps.set(e.playerId, list);
          if (e.playerId === this.localId) this.drafts.shift();
        }
        break;
      }
    }
  }

  private onUnreliable(from: PeerId, data: ArrayBuffer): void {
    if (from !== this.hostId || packetKind(data) !== 'snapshot') return;
    const snap = decodeSnapshot(data);
    if (snap.day !== (this.day & 255) || !this.plan) return; // yesterday's packet, or before the day began
    this.snapshotsReceived++;
    this.interp.push(snap, this.nowMs);
    if (snap.ended) { this.ended = true; if (this.phase === 'playing') this.phase = 'ended'; }
    const self = snap.players.find((p) => p.id === this.localId);
    if (!self) return;
    this.lastSelf = self;
    if (!this.predictor) this.predictor = new Predictor(this.level, self, this.opts.name);
    else this.predictor.reconcile(self);
    this.predictor.syncBroken(this.brokenIds(snap.broken));
  }

  tick(sample: (tick: number) => InputFrame): void {
    if (this.phase !== 'playing' || !this.predictor || this.hostId === null || !this.plan) return;
    const seq = ++this.seq;
    const frame = { ...sample(seq), tick: seq };
    const locked = this.lastSelf?.scene != null || (this.lastSelf?.ride ?? 0) > 0 || Boolean(this.lastSelf?.board) || (Boolean(this.plan?.round) && this.drafts.length > 0); // M23: a pick or an offer open (rounds)
    // Same movement rules as the host, from the latest snapshot (partner positions are one trip old).
    const latest = this.interp.latest;
    const perks = perksFor([...(this.stamps.get(this.localId) ?? []), ...this.shared], this.rank, this.profile.gear ?? [], Boolean(this.profile.free));
    const parcels = latest ? latest.parcels.map((c) => ({ ...c, defId: this.plan!.parcels[c.uid]?.defId ?? 'cake' })) : [];
    // Passers-by at the host's time (one trip old, plus the ticks predicted since).
    const seconds = latest && this.plan.drafts ? (latest.tick + Math.max(0, seq - (this.lastSelf?.ack ?? seq))) / TICK_RATE : undefined;
    const people = seconds === undefined ? [] : townsfolkAt(this.level, this.plan.schedule, seconds, this.dayLength);
    const mods = movementMods(this.predictor.state, latest?.players ?? [], parcels, perks, envFor(this.plan), this.level, seconds, people, this.petsWith(latest?.pets ?? []));
    // Bruno goes through what a barge or his roll breaks without waiting for the host to say so.
    const me = this.predictor.state;
    if (!locked && perks.bargeTime > 0 && ((me.roll ?? 0) >= ROLL.through || (this.lastSelf?.charge ?? 0) >= 1)) {
      const hit = smashAhead(this.breakables, (id) => this.predictor!.isBroken(id), me, (me.roll ?? 0) >= ROLL.through);
      if (hit) this.predictor.breakAhead(hit.breakable!);
    }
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

  /** M22: the snapshot's broken breakables, as ids in today's level. */
  private brokenIds(idx: readonly number[] | undefined): string[] {
    const all = this.breakables;
    return (idx ?? []).flatMap((i) => (all[i]?.breakable ? [all[i]!.breakable!] : []));
  }

  /** The snapshot's pets with their kind, which it carries since M41; without one, a courier's pets are in the plan in slot order (the sim numbers them the same way). */
  private petsWith<P extends { owner: number; slot?: number; kind?: PetKind }>(list: readonly P[]): (P & { kind: PetKind })[] {
    const kinds = new Map<string, PetKind>();
    for (const p of this.plan?.pets ?? []) { let k = 0; while (kinds.has(`${p.owner}:${k}`)) k++; kinds.set(`${p.owner}:${k}`, p.kind); }
    return list.flatMap((p) => { const kind = p.kind ?? kinds.get(`${p.owner}:${p.slot ?? 0}`); return kind ? [{ ...p, kind }] : []; });
  }

  view(alpha: number): FrameView {
    const sample = this.interp.sample();
    const names = new Map(this.roster.map((r) => [r.id, r]));
    const parcels: ViewParcel[] = (this.plan?.parcels ?? []).map((info, uid) => {
      const s = sample?.parcels.find((p) => p.uid === uid);
      const [x, y, z] = info.spawn;
      return {
        uid, defId: info.defId, recipientId: info.recipientId,
        condition: s?.condition ?? 1, temperature: s?.temperature ?? getParcelDef(info.defId).startTemp ?? 0.5,
        holder: s?.holder ?? null, holder2: s?.holder2 ?? null, flying: s?.flying ?? false, pet: s?.pet ?? false, ...(s?.bag ? { bag: true } : {}), ...(s?.pouch ? { pouch: true } : {}), ...(s?.stack ? { stack: true } : {}), ...(s?.expressDue !== undefined ? { expressDue: s.expressDue } : {}), ...(s?.route ? { route: s.route, routeOf: s.routeOf } : {}), ...(s?.pass ? { pass: true } : {}), ...(s?.petOf !== undefined ? { petOf: s.petOf } : {}), ...(s?.petSlot ? { petSlot: s.petSlot } : {}), cart: s?.cart ?? false, withSender: s?.withSender ?? false,
        delivered: s?.delivered ?? this.deliveries.some((d) => d.parcelUid === uid),
        pos: s?.pos ?? { x, y, z }, late: Boolean(info.late), forPlayer: info.forPlayer ?? -1, ...(info.streamed ? { streamed: true } : {}),
      };
    });
    const players: ViewPlayer[] = [];
    const positions: Vec3[] = [];
    const extra = (id: number) => ({
      rank: names.get(id)?.rank ?? MAX_RANK, stamps: this.stamps.get(id) ?? [], drafts: id === this.localId ? this.drafts : [],
      look: names.get(id)?.look,
      ...(id === this.localId ? { gear: this.profile.gear ?? [] } : {}),
    });
    if (sample) {
      for (const p of sample.players) {
        const local = p.id === this.localId && this.predictor;
        const pr = this.predictor;
        players.push({
          id: p.id, name: names.get(p.id)?.name ?? `Courier ${p.id + 1}`,
          pos: local && pr ? pr.state.pos : p.pos,
          vel: local && pr ? pr.state.vel : p.vel,
          facing: local && pr ? pr.state.facing : p.facing,
          mode: local && pr ? pr.state.mode : p.mode,
          scene: local ? (this.lastSelf?.scene ?? null) : p.scene,
          boosting: p.boosting, throwCharge: p.throwCharge, ride: p.ride ?? 0, ...(local && pr?.state.hookAim ? { hookAim: pr.state.hookAim } : {}), ...((local && pr ? pr.state.hookTo : p.hookTo) ? { hookTo: local && pr ? pr.state.hookTo! : p.hookTo! } : {}), sway: p.sway ?? 0, charge: p.charge ?? 0, lead: p.lead ?? 0, stride: p.stride ?? 0, line: p.line ?? 0, lineUsed: p.lineUsed ?? 0, lines: p.lines ?? 0, aimStart: p.aiming ? 0 : -1, streak: p.streak ?? 0, inZone: p.zone ?? false, formation: p.formation ?? 0, board: p.board ?? false, braced: p.braced ?? false, ramming: p.ramming ?? false, roll: local && pr ? pr.state.roll ?? 0 : p.roll ?? 0, up: local && pr ? pr.state.up ?? 0 : p.up ?? 0, ...(local && pr ? { wallTime: pr.state.wallTime, airJumpUsed: pr.state.airJumpUsed, frogWant: pr.state.frogWant ?? false } : {}), ...extra(p.id),
        });
        positions.push(local && pr ? pr.renderPos(alpha) : p.pos);
      }
    } else {
      // Lobby / before the first snapshot: everyone idles at their spawn point.
      for (const r of this.roster) {
        const pos = { x: baseLevel.spawn[0] + r.id * 1.5, y: baseLevel.spawn[1] - 0.08, z: baseLevel.spawn[2] };
        players.push({ id: r.id, name: r.name, pos, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', scene: null as Scene | null, boosting: false, throwCharge: 0, ...extra(r.id) });
        positions.push(pos);
      }
    }
    const pets: ViewPet[] = this.petsWith(sample?.pets ?? []);
    const state: ViewState = {
      tick: sample?.tick ?? 0,
      day: { dayLength: this.dayLength, phase: this.ended ? 'ended' : 'playing' },
      players, parcels, deliveries: this.deliveries, plan: this.plan, shared: this.shared, pets, wild: sample?.wild ?? [], task: this.plan?.task && sample?.task ? { id: this.plan.task, ...sample.task } : null, quests: this.quests,
      broken: this.brokenIds(this.interp.latest?.broken),
      strips: this.interp.latest?.strips ?? [],
    };
    return { state, positions };
  }
}
