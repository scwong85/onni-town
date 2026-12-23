/**
 * The paced bot (docs/plans/balancing.md, 2a). It plays a real round day in the real sim, but instead of
 * steering it teleports. Before each move it lets the clock run for as long as the walk would take: the
 * straight-line distance × a route factor ÷ the courier's speed right now (carried weight, the sled, Stamps).
 * Everything else (drift, due times, mail arriving, pets on errands, golden hour, bonus stars) is the game's own.
 */
import { carryLocks, movementMods } from '../../src/sim/carry';
import { THROW } from '../../src/sim/flight';
import { getParcelDef } from '../../src/sim/content';
import { planDay } from '../../src/sim/dayplan';
import { Button } from '../../src/sim/input';
import { regionAt } from '../../src/sim/level';
import { CAPSULE_CENTER_Y } from '../../src/sim/physics';
import { MOVEMENT } from '../../src/sim/players';
import { npcAt } from '../../src/sim/routines';
import { daySeed, ROUND, roundPlanOptions, type RunState } from '../../src/sim/round';
import { mulberry32 } from '../../src/sim/rng';
import { getQuestDef } from '../../src/sim/quests';
import { atHome, awaitingReply, BUS_SECONDS, createWorld, dispatchable, idlePets, setCourier, slotsIn, teleportPlayer, TICK_RATE, type World } from '../../src/sim/world';
import { npcDefs } from '../../src/sim/content';
import { tickAs } from '../bots';

export type Skill = 'strong' | 'typical' | 'weak';

export interface SkillDef {
  /** Walked distance ÷ straight-line distance. */
  route: number;
  /** Seconds lost at each pick-up or hand-over (finding the door, the prompt, the camera). */
  fumble: number;
  /** Chance per parcel of a knock (−35% condition). */
  knock: number;
  /** Takes due and drifting parcels first. */
  prioritises: boolean;
  /** Seconds of dithering between trips. */
  idle: number;
  /** Kai: how far out (m) a throw is made (a long shot is 10 m or more); 0 = hands the parcel over. */
  throwFrom: number;
  /** Siri: how high above the recipient (m) a drop-off is made; 0 = hands over on the ground. */
  dropFrom: number;
  /** Chance a throw or drop-off misses (the parcel lands short and is picked up again). */
  miss: number;
}

export const SKILLS: Record<Skill, SkillDef> = {
  strong: { route: 1.2, fumble: 0.6, knock: 0, prioritises: true, idle: 0, throwFrom: 10.5, dropFrom: 6.5, miss: 0.05 },
  typical: { route: 1.5, fumble: 1.5, knock: 0.1, prioritises: true, idle: 2, throwFrom: 7, dropFrom: 4.2, miss: 0.15 },
  weak: { route: 1.9, fumble: 2.5, knock: 0.2, prioritises: false, idle: 5, throwFrom: 0, dropFrom: 0, miss: 0 },
};

/** How a bot ranks Stamps (higher is better), for drafts and the shop. Unknown ids score 0. */
export type Ranking = (id: string) => number;

export interface DayStats {
  /** Seconds the courier had nothing in hand, in a bag or on a pet. */
  idle: number;
  /** M31: deliveries made by a Swoop. */
  swoops?: number;
  /** Most parcels waiting at once. */
  peakWaiting: number;
  knocks: number;
  /** Throws and drop-offs tried, and how many were caught. */
  throws: number; throwHits: number; drops: number; dropHits: number;
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** The world for a run's day, as the game builds it (main.ts startRoundDay + the host's setCourier). */
export const BOT_RESTORED: string[] = process.env.BAL_RESTORED ? ['coast_road', 'ferry_line', 'pass_road', 'ferry_pier'] : [];
export async function roundWorld(run: RunState): Promise<World> {
  // BAL_RESTORED=1: the town's three routes and the pier are restored, so days can start (and send mail) in Fog Point, the Skerries and Chinatown (M32).
  const plan = planDay(roundPlanOptions(run, BOT_RESTORED));
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear, snacks: run.snacks });
  return w;
}

export class PacedBot {
  readonly stats: DayStats = { idle: 0, peakWaiting: 0, knocks: 0, throws: 0, throwHits: 0, drops: 0, dropHits: 0 };
  private rng: () => number;
  private skipped = new Set<number>();

  /** `picks`: take the Stamp offered every few deliveries (off when measuring one Stamp alone). */
  /** Take the day's favour (M21). Off for the "no favours" side of the balance check (BAL_FAVOURS=0). */
  favours = process.env.BAL_FAVOURS !== '0';
  private favourTried = false;

  constructor(private w: World, private skill: SkillDef, private rank: Ranking, seed: number, private picks = true) {
    this.rng = mulberry32(seed >>> 0);
  }

  private get me() { return this.w.state.players[0]!; }
  private get playing() { return this.w.state.day.phase === 'playing'; }
  private get now() { return this.w.state.tick / TICK_RATE; }

  /** Let `seconds` of the day pass, standing still (picking any Stamp offered meanwhile). */
  wait(seconds: number): void {
    const n = Math.max(1, Math.round(seconds * TICK_RATE));
    for (let i = 0; i < n && this.playing; i++) {
      this.pickDrafts();
      // Since M27 a tap of Send opens the Dispatch board (it stops the clock): a courier with it shuts it again.
      if (this.me.board) this.press(Button.SEND);
      tickAs(this.w, 0);
      // Close any dialogue that opened (a chat, a reaction): the clock stops in one, so it costs no day time.
      // A chat waiting on a reply is left with Drop (as the hand-over does); anything else moves on with Interact.
      if (this.me.scene) this.press(this.me.scene.talk ? Button.DROP : Button.INTERACT);
    }
  }

  private press(bit: number): void { tickAs(this.w, 0, { buttons: bit }); tickAs(this.w, 0); }

  private pickDrafts(): void {
    // Picks off (the Stamp table): an open draft stops a round day's clock, so leave each one with Skip.
    if (!this.picks) { for (let guard = 0; guard < 4 && this.me.drafts.length; guard++) this.press(Button.SKIP); return; }
    for (let guard = 0; guard < 4 && this.me.drafts.length; guard++) {
      const offers = this.me.drafts[0]!.offers;
      // M23b read-out: BAL_SUBCLASS=a|b converts to that subclass when offered; none stays a generalist.
      const want = process.env.BAL_SUBCLASS;
      if (want && offers.some((id) => id.includes('_sub_'))) {
        const i = offers.findIndex((id) => id.endsWith(`_sub_${want}`));
        this.press(i >= 0 ? [Button.PICK1, Button.PICK2, Button.PICK3][i]! : Button.SKIP);
        continue;
      }
      let best = 0;
      offers.forEach((id, i) => { if (this.rank(id) > this.rank(offers[best]!)) best = i; });
      this.press([Button.PICK1, Button.PICK2, Button.PICK3][best]!);
    }
  }

  /** The courier's speed now (m/s): walking with what they carry, or the sled when that is quicker. */
  private speed(): number {
    const s = this.w.state, p = this.me;
    const mods = movementMods(p, s.players, s.parcels, p.perks);
    const walk = MOVEMENT.walkSpeed * mods.speedMul;
    // The kick-sled, at about 85% of its top speed (pushing off, corners).
    const sled = mods.sledSpeed * 0.85;
    // The dash and the double jump cut corners and climbs: a little quicker over a day.
    // Fragile mail: this bot does not skip or time its landings, so it takes the careful way round.
    const careful = carryLocks(s.parcels, p.id, p.perks).fragile;
    // M31 Mantle: low walls are climbed, not walked round: worth most to couriers without the double jump and to
    // anyone with fragile mail (route 1.5 -> 1.35 for a typical player). Not with a two-person parcel or the cart.
    const climbs = (mods.mantle ?? 1) > 0 && (!mods.airJump || careful) ? 1.5 / 1.35 : 1;
    const agile = (mods.dash ? 1.08 : 1) * (mods.airJump ? 1.05 : 1) * (careful ? 0.94 : 1) * climbs;
    return Math.max(0.5, Math.max(walk, sled) * agile);
  }

  /**
   * Walk (in time) to `to`, then stand there. `to` is read again on arrival: a recipient out walking has moved
   * on meanwhile, and a player would have followed them (the walk time already covers the chase, roughly).
   */
  private travel(to: () => { x: number; y: number; z: number }, shorten = 0, fumble = this.skill.fumble): void {
    const p = this.me;
    // M32: a trip into or out of Fog Point or the Skerries is a walk to the bus or ferry stop, the ride (the day skips BUS_SECONDS), and a walk from the other stop.
    const dest = to();
    const lines: [string, string, string][] = [['town', 'fogpoint', 'fogpoint'], ['island', 'skerries', 'skerries']];
    const rf = regionAt(p.pos.x, p.pos.z), rt = regionAt(dest.x, dest.z);
    const line = rf !== rt ? lines.find(([, , reg]) => rf === reg || rt === reg) : undefined;
    const stops = this.w.level.busStops;
    let d = Math.max(0, dist(p.pos, dest) * this.skill.route - shorten), ride = 0;
    if (line && stops[line[0]] && stops[line[1]]) {
      const [a0, b0] = [stops[line[0]]!, stops[line[1]]!];
      const from = rf === line[2] ? b0 : a0, into = rt === line[2] ? b0 : a0;
      d = Math.max(0, (dist(p.pos, { x: from[0], z: from[2] }) + dist({ x: into[0], z: into[2] }, dest)) * this.skill.route - shorten);
      ride = BUS_SECONDS;
    }
    this.wait(d / this.speed() + ride + fumble);
    if (!this.playing) return;
    const at = to();
    teleportPlayer(this.w, 0, { x: at.x, y: at.y + CAPSULE_CENTER_Y + 0.05, z: at.z });
    tickAs(this.w, 0);
  }

  /** Room for one more parcel besides the one in hand: the satchel, Bruno's stack, or a free pet. */
  private room(): boolean {
    const s = this.w.state, k = this.me.perks;
    const mine = s.parcels.filter((q) => !q.delivered && q.petOf === 0);
    const bag = mine.filter((q) => q.bag && !q.stack).length, stack = mine.filter((q) => q.stack).length, onPets = mine.filter((q) => q.pet).length;
    const pets = (s.pets ?? []).filter((q) => q.owner === 0).length;
    return bag < k.satchel || stack < Math.round(k.stack) || onPets < pets;
  }

  /** Everything this courier has: in hand, in the bag, on the stack, on their pets. */
  private load(): number { return this.w.state.parcels.filter((q) => !q.delivered && (q.holder === 0 || q.petOf === 0)).length; }

  private carried() {
    return this.w.state.parcels.filter((q) => !q.delivered && (q.holder === 0 || ((q.bag || q.stack) && q.petOf === 0)));
  }

  private waiting() {
    const s = this.w.state;
    return s.parcels.filter((q) => !q.delivered && q.holder === null && q.holder2 === null && !q.flying && !q.pet && !q.bag && !q.stack && !this.skipped.has(q.uid)
      && s.plan.parcels[q.uid] !== undefined);
  }

  private recipientPos(id: string) {
    const s = this.w.state;
    return npcAt(this.w.level, id, s.tick / TICK_RATE, s.plan.schedule, s.day.dayLength);
  }

  /** How much a waiting parcel should go first (lower is sooner). */
  private cost(q: ReturnType<PacedBot['waiting']>[number]): number {
    const s = this.w.state, p = this.me;
    const to = this.recipientPos(q.recipientId);
    let c = dist(p.pos, q.pos) + dist(q.pos, to);
    if (!this.skill.prioritises) return dist(p.pos, q.pos);
    const due = s.plan.parcels[q.uid]?.due;
    if (due !== undefined) {
      const left = due * s.day.dayLength - this.now;
      if (left > 0) c -= Math.max(0, 60 - left); // due soon: go now
      else c += 40; // too late for the on-time bonus anyway
    }
    const traits = getParcelDef(q.defId).traits as readonly string[];
    if (traits.includes('hot') || traits.includes('cold')) c -= 15;
    if (q.surprise) c -= 25; // a seal, a bottle: worth a detour
    return c;
  }

  /** One trip: pick up a parcel (and more if there is room), then hand them all over. */
  /** M23c Dispatcher: every idle pet goes to the nearest sender it can serve, from the Dispatch board. */
  private dispatchAll(): void {
    const s = this.w.state;
    const idle = idlePets(s, 0).length;
    if (!idle) return;
    const me = this.me.pos;
    const senders = [...new Set(s.parcels.filter((q) => !q.delivered && q.withSender && q.holder === null).map((q) => s.plan.parcels[q.uid]?.senderId).filter((x): x is string => Boolean(x)))]
      .filter((id) => dispatchable(s, id, this.me.perks.hotStash > 0).length > 0)
      .sort((a, b) => dist(me, this.recipientPos(a)) - dist(me, this.recipientPos(b)));
    if (!senders.length) return;
    for (let i = 0; i < 0.35 * TICK_RATE && !this.me.board; i++) tickAs(this.w, 0, { buttons: Button.SEND });
    tickAs(this.w, 0);
    for (const id of senders.slice(0, idle)) { tickAs(this.w, 0, { buttons: Button.SEND, target: npcDefs.findIndex((n) => n.id === id) }); tickAs(this.w, 0); }
    if (this.me.board) this.press(Button.SEND);
  }

  trip(): boolean {
    if (this.me.perks.dispatch > 0) this.dispatchAll();
    const s = this.w.state;
    const list = this.waiting();
    this.stats.peakWaiting = Math.max(this.stats.peakWaiting, list.length);
    if (!list.length) return false;
    list.sort((a, b) => this.cost(a) - this.cost(b));
    const t0 = s.tick;
    const first = list[0]!;
    if (!this.pickUp(first)) { this.skipped.add(first.uid); return true; }
    // M23c Shepherd: walk the town in Fan, so the herd hands over on both pavements.
    for (let i = 0; i < 3 && this.me.perks.formation > 0 && this.me.formation !== 1; i++) this.press(Button.SEND);
    // Wilma: send a pet off with it (Send with a parcel in hand), and go for the next.
    if (this.me.perks.petSend > 0 && !this.me.perks.noSend) {
      this.press(Button.SEND);
      if (this.me.board) this.press(Button.SEND); // a Dispatcher's tap opened the board instead
      if (first.pet) return true;
    }
    // Room for more (the satchel, Bruno's stack, a pet's back): take what is near and going near.
    const tried = new Set<number>();
    for (let extra = 0; extra < 4 && this.playing && this.room(); extra++) {
      const near = this.waiting().filter((q) => !tried.has(q.uid) && dist(q.pos, this.me.pos) < 30).sort((a, b) => dist(a.pos, this.me.pos) - dist(b.pos, this.me.pos))[0];
      if (!near) break;
      tried.add(near.uid);
      const before = this.load();
      this.pickUp(near);
      if (this.load() === before) break;
    }
    // M23b Ronja: Rush stamps what is in hand Express; Postbag marks a Route of what she carries (and follows it).
    if (this.me.perks.express > 0 || this.me.perks.route > 0) this.press(Button.SEND);
    // Hand them over, nearest recipient first (a Route in its order).
    for (let guard = 0; guard < 8 && this.playing; guard++) {
      const load = this.carried();
      if (!load.length) break;
      const onRoute = load.filter((q) => q.route && q.routeOf === 0).sort((a, b) => a.route! - b.route!);
      // An Express parcel goes first, as a player would run it (late, it loses its star).
      const express = load.find((q) => q.expressDue !== undefined);
      const next = express ? { q: express } : onRoute.length ? { q: onRoute[0]! } : load.map((q) => ({ q, to: this.recipientPos(q.recipientId) })).sort((a, b) => dist(this.me.pos, a.to) - dist(this.me.pos, b.to))[0]!;
      if (!this.handOver(next.q)) {
        // Can't hand it over (a closed door, a wriggler): put it down and leave it.
        this.skipped.add(next.q.uid);
        if (next.q.holder === 0) this.press(Button.DROP);
        if (!next.q.delivered && next.q.holder === 0) break;
      }
    }
    if (this.skill.idle) this.wait(this.skill.idle * (0.5 + this.rng()));
    // A trip that changed nothing (a satchel parcel it can't hand over) must still let the clock run, or the day never ends.
    if (s.tick === t0) this.wait(1);
    return true;
  }

  private pickUp(q: { uid: number; pos: { x: number; y: number; z: number }; holder: number | null; pet: boolean; bag?: boolean; stack?: boolean; petOf?: number; condition: number }): boolean {
    // Stand just off it, as the old bot does.
    this.travel(() => ({ x: q.pos.x, y: q.pos.y, z: q.pos.z + 0.5 }));
    if (!this.playing) return false;
    tickAs(this.w, 0);
    this.press(Button.INTERACT);
    if (this.me.scene) { for (let i = 0; i < 8 && this.me.scene; i++) this.press(Button.INTERACT); }
    const got = q.holder === 0 || ((q.bag || q.stack) && q.petOf === 0) || (q.pet && q.petOf === 0);
    if (got && this.rng() < this.skill.knock) { q.condition = Math.max(0, q.condition - 0.35); this.stats.knocks++; }
    return got;
  }


  /**
   * Kai's Air Mail (M18/M22): stand `from` metres out on the open side, face the recipient, hold Throw until the
   * parcel leaves, let go, and let it fly. Returns true when it was caught in their arms.
   */
  private airMail(q: { uid: number; recipientId: string; delivered: boolean; holder: number | null; flying?: boolean }, from: number): boolean {
    const me = this.me, k = me.perks;
    this.stats.throws++;
    // Already within reach of this recipient (the last throw left Kai in a street of them)? Then he just throws.
    const reach = Math.min(from + 1, k.throwCap > 0 ? k.throwCap : Infinity);
    const near = dist(me.pos, this.recipientPos(q.recipientId));
    if (near > reach || near < 1.5) {
      this.travel(() => { const r = this.recipientPos(q.recipientId); return { x: r.x, y: r.y, z: r.z + from }; }, Math.max(0, from - 1));
      if (!this.playing) return false;
      for (let i = 0; i < 4; i++) tickAs(this.w, 0);
    }
    if (!this.playing || q.holder !== 0 && !((q as { stack?: boolean }).stack)) return false;
    // Charging: none with Juggle (the lob needs none) or within Juggler's window of the last throw; Aim holds for the pulse.
    const sinceLast = me.lastThrow >= 0 ? (this.w.state.tick - me.lastThrow) / TICK_RATE : Infinity;
    const quick = k.juggle > 0 || (k.juggler > 0 && sinceLast <= k.juggleSecs);
    const hold = quick ? 0 : (k.aim > 0 ? THROW.chargeTime + 0.3 : THROW.chargeTime) / (k.chargeRate || 1);
    if (hold > 0) this.wait(hold);
    if (!this.playing) return false;
    // A bad throw falls short: it lands at the thrower's feet and is picked up again.
    if (this.rng() < this.skill.miss) { for (let i = 0; i < 6; i++) tickAs(this.w, 0, { buttons: Button.DROP }); return q.delivered; }
    // The throw, as the sim's own tests make it: caught in the recipient's arms this tick, from where Kai stands.
    // (Real flights depend on the town's walls and slopes, which would make the read-out a map test, not a balance test.)
    const r = this.recipientPos(q.recipientId);
    const qq = q as unknown as { holder: number | null; flying: boolean; thrownBy: number; thrownTick: number; banked: boolean; withSender: boolean; perfect: boolean; bag: boolean; stack: boolean; petOf: number; from: { x: number; y: number; z: number }; pos: { x: number; y: number; z: number }; vel: { x: number; y: number; z: number } };
    qq.holder = null; qq.bag = false; qq.stack = false; qq.petOf = -1; qq.withSender = false; qq.flying = true; qq.thrownBy = 0; qq.thrownTick = this.w.state.tick - 20; qq.banked = false;
    // Aim (Sharpshooter): the throw lands at the top of the pulse as often as the bot's skill allows.
    qq.perfect = k.aim > 0 && this.rng() < (this.skill.throwFrom >= 10 ? 0.8 : 0.5);
    me.lastThrow = this.w.state.tick;
    qq.from = { x: me.pos.x, y: me.pos.y, z: me.pos.z };
    qq.pos = { x: r.x, y: r.y + 1.2, z: r.z + 0.3 }; qq.vel = { x: 0, y: 0, z: -0.1 };
    tickAs(this.w, 0);
    if (q.delivered) { this.stats.throwHits++; this.press(Button.INTERACT); for (let i = 0; i < 8 && me.scene; i++) this.press(Button.INTERACT); }
    return q.delivered;
  }

  /** Swoop (M31): run up to 3 m short and dash past them; no stopping to hand it over (no fumble). */
  private swoop(q: { recipientId: string; delivered: boolean }): boolean {
    this.travel(() => { const r = this.recipientPos(q.recipientId); return { x: r.x + 0.9, y: r.y, z: r.z - 3 }; }, 0, 0);
    if (!this.playing || this.rng() < this.skill.miss) return false;
    this.me.facing = 0;
    for (let i = 0; i < 20 && !q.delivered; i++) tickAs(this.w, 0, { moveZ: 1, buttons: i === 0 ? Button.DASH : 0 });
    if (q.delivered) this.stats.swoops = (this.stats.swoops ?? 0) + 1;
    return q.delivered;
  }

  /** Siri's drop-off (M18): let go in the air `height` metres above the recipient. */
  private airDrop(q: { uid: number; recipientId: string; delivered: boolean }, height: number): boolean {
    const at = () => { const r = this.recipientPos(q.recipientId); return { x: r.x, y: r.y + height, z: r.z + 0.4 }; };
    this.travel(() => { const r = this.recipientPos(q.recipientId); return { x: r.x, y: r.y, z: r.z + 0.9 }; });
    if (!this.playing) return false;
    if (this.rng() < this.skill.miss) return false; // mistimed: lands on the ground, hand it over
    const to = at();
    teleportPlayer(this.w, 0, { x: to.x, y: to.y + CAPSULE_CENTER_Y, z: to.z });
    tickAs(this.w, 0);
    tickAs(this.w, 0, { buttons: Button.DROP });
    tickAs(this.w, 0);
    if (this.me.scene) for (let i = 0; i < 8 && this.me.scene; i++) this.press(Button.INTERACT);
    this.stats.drops++; if (q.delivered) this.stats.dropHits++;
    return q.delivered;
  }

  private handOver(q: { uid: number; defId?: string; recipientId: string; delivered: boolean; holder: number | null }): boolean {
    const k = this.me.perks;
    // Kai's Air Mail: he throws from a few metres out, so the last stretch is a throw, not a walk (heavy ones from
    // about 4 m, M22). Ronja's post slot (M22): small mail goes into the letterbox from 3 m, when they're home.
    const def = getParcelDef((q as { defId?: string }).defId ?? '');
    const heavyOne = Boolean(def?.traits.includes('heavy'));
    const home = atHome(this.w.level, q.recipientId, this.recipientPos(q.recipientId));
    const throwSave = k.airMail ? (heavyOne ? 3.5 : 6 * k.throwRange) : k.postSlot && def && slotsIn(def.id) && home ? 3 : 0;
    const to = this.recipientPos(q.recipientId);
    // A real throw or drop-off (Kai, Siri), when the bot's skill makes one; a miss falls back to a hand-over.
    if (k.airMail && this.skill.throwFrom > 0 && q.holder === 0 && !(def?.size === 'duo')) {
      // Standing off: far enough for a Long shot when the bot is good enough (and the build allows one), else 7 m;
      // never past the build's throw cap (Strongarm: 6 m).
      const longMin = 10 + k.longShotMin;
      const want = this.skill.throwFrom >= 10 ? longMin + 0.5 : Math.max(7, k.aim > 0 ? longMin + 0.2 : 0);
      const stand = heavyOne ? 3.5 : k.throwCap > 0 ? Math.min(want, k.throwCap - 0.5) : want;
      if (this.airMail(q as never, stand)) return true;
      if (this.playing && !q.delivered && q.holder !== 0) { const back = q as unknown as { uid: number; pos: { x: number; y: number; z: number }; holder: number | null; pet: boolean; condition: number }; if (!this.pickUp(back)) return false; }
    } else if (k.airDrop && this.skill.dropFrom > 0 && q.holder === 0) {
      if (this.airDrop(q as never, this.skill.dropFrom)) return true;
    }
    if (!q.delivered && k.swoop > 0 && q.holder === 0 && this.playing) {
      if (this.swoop(q)) return true;
    }
    for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
      const at = () => { const r = this.recipientPos(q.recipientId); return { x: r.x + dx * 0.9, y: r.y, z: r.z + dz * 0.9 }; };
      this.travel(at, dx === 0 && dz === 1 ? throwSave : 0);
      if (!this.playing) return false;
      this.press(Button.INTERACT);
      if (this.me.scene?.talk) this.press(Button.DROP);
      for (let i = 0; i < 8 && this.me.scene; i++) this.press(Button.INTERACT);
      if (q.delivered) return true;
    }
    void to;
    return q.delivered;
  }

  /** Talk to someone where they are now (any side), reading the chat to its end and taking the first reply. */
  private talkTo(id: string): void {
    for (const [dx, dz] of [[0, 1.2], [1.2, 0], [-1.2, 0], [0, -1.2]] as const) {
      this.travel(() => { const r = this.recipientPos(id); return { x: r.x + dx, y: r.y, z: r.z + dz }; });
      if (!this.playing) return;
      this.press(Button.INTERACT);
      if (this.me.scene) break;
    }
    for (let i = 0; i < 14 && this.me.scene; i++) this.press(awaitingReply(this.me) ? Button.PICK1 : Button.INTERACT);
  }

  /**
   * The day's favour, as a player who takes it on would: talk to the giver, then do each step (carry the
   * favour's parcel, walk to the spots, go back), paying walking time for all of it. Done with empty hands.
   */
  private favour(): void {
    this.favourTried = true;
    const id = this.w.state.plan.favour?.id;
    const def = id ? getQuestDef(id) : undefined;
    if (!def) return;
    const p = this.me;
    this.talkTo(def.giver);
    for (let guard = 0; guard < 8 && this.playing && p.quests.some((q) => q.id === id); guard++) {
      const step = def.steps[p.quests.find((q) => q.id === id)!.step]!;
      if (step.carry) {
        const q = this.w.state.parcels.find((x) => !x.delivered && this.w.state.plan.parcels[x.uid]?.quest?.id === id);
        if (!q) return;
        if (q.holder !== 0 && !this.pickUp(q)) return;
        if (!this.handOver(q)) return;
        for (let i = 0; i < 14 && p.scene; i++) this.press(awaitingReply(p) ? Button.PICK1 : Button.INTERACT);
      } else if (step.visit) {
        for (const at of step.visit.spots) { this.travel(() => ({ x: at[0], y: at[1], z: at[2] })); tickAs(this.w, 0); }
      } else if (step.back) {
        this.talkTo(def.giver);
      } else return;
    }
  }

  /** Play the day out. */
  play(): void {
    let last = -1, stuck = 0;
    while (this.playing) {
      // A stopped clock (a scene the bot can't close) would spin forever: fail loudly instead.
      if (this.w.state.tick === last) { if (++stuck > 200) throw new Error(`paced bot stalled: tick ${last}, phase ${this.w.state.day.phase}, scene ${JSON.stringify(this.me.scene)}, drafts ${JSON.stringify(this.me.drafts)}, board ${Boolean(this.me.board)}, away ${Boolean((this.me as { away?: boolean }).away)}, courier ${this.me.courier}, carried ${this.carried().map((q) => q.defId).join(',')}, waiting ${this.waiting().length}`); } else { last = this.w.state.tick; stuck = 0; }
      const empty = this.carried().length === 0;
      if (this.favours && !this.favourTried && empty && this.w.state.plan.favour) { this.favour(); continue; }
      if (!this.trip()) {
        // Nothing waiting: wait for mail.
        const t0 = this.now;
        this.wait(2);
        if (empty) this.stats.idle += this.now - t0;
      }
    }
    this.pickDrafts();
  }
}
