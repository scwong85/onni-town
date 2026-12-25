import { wildView } from '../sim/animals';
import { dayFraction } from '../sim/day';
import { isSnack, POCKETS } from '../sim/surprises';
import { TICK_DT } from '../sim/constants';
import type { DayPlan } from '../sim/dayplan';
import type { InputFrame } from '../sim/input';
import { getStampDef, MAX_RANK } from '../sim/stamps';
import { FREE, simStamps } from '../sim/free';
import { courierDefs } from '../sim/round';
import type { Vec3 } from '../sim/types';
import type { ViewPlayer, ViewState } from '../sim/view';
import { getGear, isPetKind, stampUnlocksOf } from '../sim/content';
import { getQuestDef, type QuestBook } from '../sim/quests';
import { addPlayer, beginDay, braced, breakables, liveStrips, createWorld, isOut, petTarget, removePlayer, setCourier, setParcels, syncPets, TICK_RATE, update, type CourierInfo, type Tricks, type World, type WorldEvent } from '../sim/world';
import { InputQueue } from './inputQueue';
import {
  decodeInputs, encodeSnapshot, isReliableMsg, packetKind, PROTOCOL_VERSION, SNAPSHOT_EVERY,
  type Profile, type ReliableMsg, type RosterEntry, type Snapshot,
} from './protocol';
import type { FrameView, Session } from './session';
import type { PeerId, Transport } from './transport';

export type StartArg = readonly string[] | { plan: DayPlan };

/**
 * Host-authoritative session. Runs the only simulation. With no transport attached it is the solo game,
 * so there is a single code path for solo and online play.
 */
export class HostSession implements Session {
  readonly role = 'host' as const;
  readonly localId = 0;
  started = false;
  readonly hostLeft = false;
  /** Days started in this session (0 before the first). */
  day = 0;
  private transport: Transport | null = null;
  private peerPlayer = new Map<PeerId, number>();
  private queues = new Map<number, InputQueue>();
  private profilesById = new Map<number, Profile>();
  private forwarded = 0;
  private prevPos = new Map<number, Vec3>();
  rejected = 0;

  constructor(public world: World, opts: { name?: string; profile?: Profile } = {}) {
    if (opts.name) world.state.players[0]!.name = opts.name;
    this.profilesById.set(0, opts.profile ?? { rank: MAX_RANK, rankTest: false });
    if (opts.profile) setCourier(world, 0, courierInfo(opts.profile));
  }

  get events(): readonly WorldEvent[] { return this.world.state.events; }
  get roster(): readonly RosterEntry[] {
    return this.world.state.players.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name, rank: p.rank, look: p.look }));
  }
  get guestCount(): number { return this.peerPlayer.size; }
  get queueStats(): { id: number; starved: number; dropped: number; target: number }[] {
    return [...this.queues].map(([id, q]) => ({ id, starved: q.starved, dropped: q.dropped, target: q.target }));
  }
  /** Rank and rank-test wishes of everyone in the room (for planning the next day). */
  get profiles(): { id: number; profile: Profile }[] {
    return this.roster.map((r) => ({ id: r.id, profile: this.profilesById.get(r.id) ?? { rank: MAX_RANK, rankTest: false } }));
  }
  /** The host's own save changed between days. */
  setLocalProfile(p: Profile): void {
    this.profilesById.set(0, p);
    // Mid-day, a round's Stamp book and Snacks are the ones in play (in-day picks, Snacks eaten): set only at dawn.
    const info = courierInfo(p);
    if (this.started) { delete info.stamps; delete info.snacks; }
    setCourier(this.world, 0, info);
    if (this.started) syncPets(this.world, 0, (p.pets ?? []).filter(isPetKind), cleanTricks(p.tricks));
    if (this.transport) this.sendAll({ t: 'roster', roster: [...this.roster] });
  }

  attach(t: Transport): void {
    this.transport = t;
    t.onReliable((from, msg) => this.onReliable(from, msg));
    t.onUnreliable((from, data) => this.onUnreliable(from, data));
    t.onPeerLeave((id) => this.onPeerLeave(id));
  }

  /**
   * Start the first day: either a planned day (`{ plan }`) or a fixed test day (parcel ids). With no argument
   * the world's current (fixed) parcels are kept.
   */
  start(arg?: StartArg): void {
    if (this.started) return;
    if (arg && 'plan' in arg) beginDay(this.world, arg.plan);
    else if (arg) setParcels(this.world, arg);
    this.started = true;
    this.day = 1;
    this.sendStart();
  }

  /** Start the next day in the same session: a fresh world with everyone in their slots. */
  async nextDay(plan: DayPlan, dayLength: number = this.world.state.day.dayLength): Promise<void> {
    const old = this.world.state.players;
    const w = await createWorld(plan.seed, 1, { dayLength });
    w.state.players[0]!.name = old[0]!.name;
    setCourier(w, 0, courierInfo(this.profilesById.get(0)));
    for (const p of old) {
      if (!p.active || p.id === 0) continue;
      const prof = this.profilesById.get(p.id);
      addPlayer(w, p.name, prof?.rank ?? p.rank, p.id, courierInfo(prof));
    }
    beginDay(w, plan);
    this.world = w;
    this.forwarded = 0;
    this.prevPos.clear();
    this.started = true;
    this.day += 1;
    this.sendStart();
  }

  private books(): Record<number, string[]> {
    return Object.fromEntries(this.world.state.players.filter((p) => p.active).map((p) => [p.id, [...p.stamps]]));
  }

  private sendStart(): void {
    const s = this.world.state;
    this.sendAll({ t: 'start', plan: s.plan, dayLength: s.day.dayLength, day: this.day, stamps: this.books() });
  }

  private sendAll(msg: ReliableMsg): void {
    for (const peer of this.peerPlayer.keys()) this.transport?.sendReliable(peer, msg);
  }

  private onReliable(from: PeerId, raw: unknown): void {
    if (!isReliableMsg(raw) || !this.transport) return;
    if (raw.t === 'profile') {
      const id = this.peerPlayer.get(from);
      if (id === undefined) return;
      const prof = sanitize(raw.profile);
      this.profilesById.set(id, prof);
      // Cosmetics and gear work at once; rank and Stamps apply from the next day (setCourier runs again then).
      const pl = this.world.state.players[id];
      if (pl) { pl.look = { ...(prof.look ?? {}) }; {
        const info = courierInfo(prof);
        // Mid-day only gear and pets change (the book in play keeps its in-day picks); between days the whole profile applies.
        setCourier(this.world, id, this.started ? { gear: prof.gear ?? [], ...(info.free !== undefined ? { free: info.free } : {}) } : info);
      } if (this.started) syncPets(this.world, id, (prof.pets ?? []).filter(isPetKind), cleanTricks(prof.tricks)); }
      this.sendAll({ t: 'roster', roster: [...this.roster] });
      return;
    }
    if (raw.t !== 'hello') return;
    if (this.peerPlayer.has(from)) return; // duplicate hello (guest retry)
    if (raw.v !== PROTOCOL_VERSION) { this.transport.sendReliable(from, { t: 'reject', reason: 'version' }); this.rejected++; return; }
    const name = String(raw.name || 'Courier').slice(0, 20);
    const profile = sanitize(raw.profile);
    const id = addPlayer(this.world, name, profile.rank, undefined, courierInfo(profile));
    if (id === -1) {
      this.transport.sendReliable(from, { t: 'reject', reason: 'full' });
      this.rejected++;
      return;
    }
    this.peerPlayer.set(from, id);
    this.profilesById.set(id, profile);
    this.queues.set(id, new InputQueue());
    const s = this.world.state;
    const me = s.players[id]!;
    this.transport.sendReliable(from, {
      t: 'welcome', pid: id, dayLength: s.day.dayLength, started: this.started, tick: s.tick, day: this.day,
      plan: this.started ? s.plan : null, deliveries: s.deliveries, quests: questBookOf(this.world), roster: [...this.roster],
      shared: [...s.shared], stamps: this.books(),
      drafts: me.drafts.map((d) => ({ round: d.round, offers: [...d.offers] })),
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
    this.profilesById.delete(id);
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
      day: this.day,
      ended: s.day.phase === 'ended',
      players: s.players.filter((p) => p.active).map((p) => ({
        id: p.id, ack: acks.get(p.id) ?? 0, pos: p.pos, vel: p.vel, facing: p.facing, mode: p.mode, grounded: p.grounded,
        jumpHeldPrev: p.jumpHeldPrev, coyote: p.coyote, jumpBuffer: p.jumpBuffer, scene: p.scene,
        boosting: p.boosting, throwCharge: p.throwCharge, airJumpUsed: p.airJumpUsed, wallTime: p.wallTime, wallNx: p.wallNx,
        wallNz: p.wallNz, dashTime: p.dashTime, dashUsed: p.dashUsed, dashHeldPrev: p.dashHeldPrev, ride: p.ride,
        sway: p.sway, charge: p.charge, lead: p.lead, stride: p.stride, leap: p.leap, diving: p.diving, dashCount: p.dashCount, aiming: p.aimStart >= 0, streak: p.streak, zone: p.inZone, formation: p.formation, board: p.board, braced: braced(s, p), ramming: p.ram > 0, burst: p.burst, slide: p.slide, slideCd: p.slideCd,
        line: p.line, lineUsed: p.lineUsed, lines: p.lines, vault: p.vault, sinceLand: p.sinceLand, hop: p.hop, jumped: p.jumped, passUsed: p.passUsed, downhill: p.downhill, roll: p.roll, up: p.up, frogWant: p.frogWant,
        hookT: p.hookT, hookLast: p.hookLast, hookHeldPrev: p.hookHeldPrev, ...(p.hookTo ? { hookTo: p.hookTo } : {}),
      })),
      // Delivered parcels drop out of snapshots after a moment (guests know them from the delivery events), so
      // the endless mail of M12 keeps snapshots small.
      parcels: s.parcels.filter((c) => !c.delivered || s.deliveries.some((d) => d.parcelUid === c.uid && s.tick - d.tick < 2 * TICK_RATE)).map((c) => ({
        uid: c.uid, holder: c.holder, holder2: c.holder2, delivered: c.delivered, flying: c.flying, pet: c.pet, ...(c.bag ? { bag: true } : {}), ...(c.pouch ? { pouch: true } : {}), ...(c.stack ? { stack: true } : {}), ...(c.pass ? { pass: true } : {}), ...(c.pet || c.bag ? { petOf: c.petOf ?? 0 } : {}), ...(c.pet && c.petSlot ? { petSlot: c.petSlot } : {}), cart: c.cart, withSender: c.withSender, condition: c.condition,
        temperature: c.temperature, pos: c.pos,
      })),
      pets: s.pets.map((pet) => ({ owner: pet.owner, slot: pet.slot, kind: pet.kind, pos: pet.pos, facing: pet.facing, moving: Math.hypot(pet.vel.x, pet.vel.z) > 0.3, ...(isOut(pet) ? { out: true } : {}), ...(pet.frog ? { frog: true } : {}), ...(petTarget(s, pet) ? { to: petTarget(s, pet) } : {}) })),
      broken: breakables(this.world.level).flatMap((b, i) => (s.broken[b.breakable!] !== undefined ? [i] : [])),
      strips: liveStrips(s),
      wild: this.wild(),
      ...(s.task ? { task: s.task } : {}),
    };
  }

  private wild() {
    const s = this.world.state;
    return wildView(s.wild, s.plan.weather, dayFraction(s.tick, s.day.dayLength), s.plan.open ?? []);
  }

  frame(): void { /* nothing per frame on the host */ }

  view(alpha: number): FrameView {
    const s = this.world.state;
    const players = s.players.filter((p) => p.active) as ViewPlayer[];
    const positions = players.map((p) => {
      const a = this.prevPos.get(p.id) ?? p.pos;
      return { x: a.x + (p.pos.x - a.x) * alpha, y: a.y + (p.pos.y - a.y) * alpha, z: a.z + (p.pos.z - a.z) * alpha };
    });
    const pets = s.pets.map((pet) => ({ owner: pet.owner, slot: pet.slot, kind: pet.kind, pos: pet.pos, facing: pet.facing, moving: Math.hypot(pet.vel.x, pet.vel.z) > 0.3, errand: pet.errand, ...(isOut(pet) ? { out: true } : {}), ...(pet.frog ? { frog: true } : {}), ...(petTarget(s, pet) ? { to: petTarget(s, pet) } : {}) }));
    const state: ViewState = {
      tick: s.tick, day: s.day, players, parcels: s.parcels, deliveries: s.deliveries,
      plan: this.started ? s.plan : null, shared: s.shared, pets, wild: this.wild(), task: s.task, quests: questBookOf(this.world),
      ...(s.plan.surprises ? { surprise: s.surprise } : {}),
      broken: Object.keys(s.broken),
      found: Object.keys(s.found).map(Number),
      strips: liveStrips(s),
    };
    return { state, positions };
  }
}

/** The host's quest book is the world itself. */
const questBookOf = (w: World): QuestBook => ({
  active: Object.fromEntries(w.state.players.map((p) => [p.id, p.quests.map((q) => ({ ...q }))])),
  today: Object.fromEntries(w.state.players.map((p) => [p.id, [...p.questsToday]])),
  records: [...w.state.questLog],
});

const strList = (x: unknown, max: number): string[] =>
  Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && v.length <= 40).slice(0, max) : [];
/** A guest's free-play book: only real couriers and Stamps free play may offer, within a sane size. */
const sanitizeFree = (f: NonNullable<Profile['free']>): NonNullable<Profile['free']> => ({
  couriers: [...new Set(strList(f.couriers, 8).filter((c) => courierDefs.some((d) => d.id === c)))],
  stamps: strList(f.stamps, 200).filter((id) => { try { const d = getStampDef(id); return !d.innate && !d.skill && d.rarity !== 'legendary'; } catch { return false; } }),
  equipped: strList(f.equipped, 80).filter((id) => { try { const d = getStampDef(id); return !d.innate && !d.skill && d.rarity !== 'legendary'; } catch { return false; } }),
  slots: Math.max(0, Math.min(FREE.slots, Math.round(Number(f.slots) || 0))),
  ...(f.snacks ? { snacks: strList(f.snacks, POCKETS).filter((id) => isSnack(id)) } : {}),
});
/** M41: tricks as a profile sends them: animals the game knows, never their own trick. */
export const cleanTricks = (x: unknown): Tricks =>
  (x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k, t]) => isPetKind(k) && isPetKind(t) && k !== t)) : {});
const sanitize = (p: Partial<Profile> | undefined): Profile => {
  const look: Record<string, string> = {};
  if (p?.look && typeof p.look === 'object') {
    for (const [k, v] of Object.entries(p.look)) if (typeof v === 'string' && k.length <= 12 && v.length <= 40) look[k] = v;
  }
  return {
    rank: Math.max(1, Math.min(MAX_RANK, Math.round(Number(p?.rank) || MAX_RANK))),
    rankTest: Boolean(p?.rankTest), look, unlocks: strList(p?.unlocks, 64),
    gear: strList(p?.gear, 16).filter((g) => getGear(g)), pets: [...new Set(strList(p?.pets, 8).filter(isPetKind))], tricks: cleanTricks(p?.tricks),
    questsDone: strList(p?.questsDone, 128).filter((q) => getQuestDef(q)),
    ...(p?.free && typeof p.free === 'object' ? { free: sanitizeFree(p.free) } : {}),
  };
};

/** The parts of a profile the sim keeps on the courier. */
const courierInfo = (p: Profile | undefined): CourierInfo =>
  p ? {
    rank: p.rank, look: p.look ?? {}, unlocked: stampUnlocksOf(p.unlocks ?? []), gear: p.gear ?? [], questsDone: p.questsDone ?? [],
    ...(p.round ? { courier: p.round.courier, stamps: p.round.stamps, skills: p.round.skills, snacks: p.round.snacks ?? [], ...(p.round.talents ? { talents: p.round.talents } : {}) }
      : p.free ? { courier: '', stamps: simStamps(p.free), ...(p.free.snacks ? { snacks: p.free.snacks } : {}), free: { couriers: p.free.couriers, owned: p.free.stamps, equipped: p.free.equipped, slots: p.free.slots } } : { courier: '' }),
  } : {};
