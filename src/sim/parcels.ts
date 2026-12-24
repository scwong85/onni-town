import { heldBy, isDuo, isHeavy, isThrowable, horizontalDist } from './carry';
import { getNpcDef, getParcelDef } from './content';
import { THROW } from './flight';
import type { DayPlan } from './dayplan';
import type { Level } from './level';
import { CAPSULE_CENTER_Y } from './physics';
import type { Vec3 } from './types';
import type { ViewParcel } from './view';

export interface ParcelState {
  /** A letter of story mode (sim/story.ts): it never leaves the bag but by a decision. */
  letter?: boolean;
  uid: number; defId: string; recipientId: string;
  /** 0..1 */
  condition: number;
  /** 0..1, drifts to 0.5 (hot parcels start at 1, cold at 0). */
  temperature: number;
  /** Player id, or null if on the ground. */
  holder: number | null;
  /** Second carrier of a two-person parcel. */
  holder2: number | null;
  /** In the air after a throw. */
  flying: boolean;
  vel: Vec3;
  thrownBy: number;
  thrownTick: number;
  delivered: boolean;
  /** Feet-level position (follows the holder when carried). */
  pos: Vec3;
  /** Where it spawned today (a parcel lost in the canal returns here). */
  spawn: Vec3;
  /** Seconds lying on the ground away from its spawn (seagull raid). */
  groundTime: number;
  /** Unfinished yesterday. */
  late: boolean;
  /** Rank test letter: who ranks up on delivery (-1 otherwise). */
  forPlayer: number;
  /** Seconds until an alive parcel next wriggles free. */
  wiggle: number;
  /** M25 A12: a parcel that wriggled free scampers to this spot (a low roof or step) for a few seconds. */
  runTo?: Vec3;
  /** M25 A14: the tick this parcel appeared (0: at dawn); mail left waiting turns grumpy. */
  since?: number;
  /** A pet carries it (whose: `petOf`). */
  pet: boolean;
  /** In a courier's big satchel (whose: `petOf`) (M13). */
  bag?: boolean;
  /** Whose pet or satchel has it (-1: nobody's). */
  petOf?: number;
  /** Which of that courier's pets carries it (0: the first). */
  petSlot?: number;
  /** A two-person parcel on the solo courier's hand cart. */
  cart: boolean;
  /** Still waiting with its sender (`plan.parcels[uid].senderId`): nobody has received it yet. */
  withSender: boolean;
  /** Arrived during the day (M12 mail stream). */
  streamed?: boolean;
  /** A round surprise (M17b): never counts as mail left at sunset. M18 adds the courier's challenge. */
  surprise?: 'seal' | 'bottle' | 'treasure' | 'challenge' | 'black';
  /** M22 Ronja: stowed in her priority pouch (a due parcel in the satchel): no drift there, and 15 s more to its due time. */
  pouch?: boolean;
  /** M23b Ronja's Rush: stamped Express, due at `expressDue` (a fraction of the day) instead of its own time. */
  expressDue?: number;
  /** M23b Ronja's Postbag: this parcel's stop on her Route (1, 2, …). */
  route?: number;
  /** Whose Route (a player id). */
  routeOf?: number;
  /** M22 Bruno: thrown off the top of his stack (Top Off): delivered if it lands at the letterbox. */
  topOff?: boolean;
  /** M22 Kai's Bank Shot: it has bounced off a wall once in this flight. */
  banked?: boolean;
  /** M23d Fetch Champion: one of the courier's pets caught it from her throw. */
  fetched?: boolean;
  /** M22: the tick a courier last took it (Hand-off). Sim only. */
  takenAt?: number;
  /** M38: it was thrown, missed and lay on the ground. */
  down?: boolean;
  /** M39: part of the day's task; `lost` once the water has it. */
  task?: boolean;
  lost?: boolean;
  /** M18 Bruno: stacked on the parcel in his hands (it is also `bag`, so it follows him and is delivered like one). */
  stack?: boolean;
  /** M18: where it was thrown from, and whether the thrower was in the air (Air Mail's Long shot, Trick Shot). */
  from?: Vec3;
  airThrow?: boolean;
  /** Kai's Pass: thrown ahead for himself. */
  pass?: boolean;
  /** M23a Sharpshooter: thrown with a Perfect release (+1 star as Air Mail). Sim only. */
  perfect?: boolean;
  /** M23a In the Zone: that Perfect was given by In the Zone, not earned on the gold, so it doesn't arm it again. Sim only. */
  zonePerfect?: boolean;
  /** M23a Quarterback: caught by a teammate from this courier's throw (+1 star when they hand it over). Sim only. */
  assist?: boolean;
}

export const PARCEL = {
  pickupRadius: 1.5,
  deliverRadius: 2.2,
  /** Landing speed (m/s) above which a carried fragile parcel is damaged. */
  hardLandingSpeed: 9,
  damageBase: 0.2,
  damagePerExtraSpeed: 0.05,
  /** Reach for joining the second end of a two-person parcel. */
  joinRadius: 2.5,
} as const;

export const REWARDS = { warmthPerStar: 1, tipPerStar: 4, goldenTipMultiplier: 2 } as const;

export function parcelsFromPlan(plan: Pick<DayPlan, 'parcels'>): ParcelState[] {
  return plan.parcels.map((pp, uid) => {
    const def = getParcelDef(pp.defId);
    const [x, y, z] = pp.spawn;
    return {
      uid, defId: pp.defId, recipientId: pp.recipientId, condition: 1, temperature: def.startTemp ?? 0.5,
      holder: null, holder2: null, flying: false, vel: { x: 0, y: 0, z: 0 }, thrownBy: -1, thrownTick: 0,
      delivered: false, pos: { x, y, z }, spawn: { x, y, z }, groundTime: 0, late: Boolean(pp.late), forPlayer: pp.forPlayer ?? -1,
      wiggle: 8, pet: false, cart: false, withSender: Boolean(pp.senderId), ...(pp.streamed ? { streamed: true } : {}), ...(pp.surprise ? { surprise: pp.surprise } : {}), ...(pp.task ? { task: true } : {}), ...(pp.letter ? { letter: true } : {}),
    };
  });
}

export const heldParcel = <P extends ViewParcel>(parcels: readonly P[], playerId: number): P | undefined => heldBy(parcels, playerId);

/** Move a hot/cold parcel's temperature toward 0.5. */
export function driftTemperature(parcel: ParcelState, dt: number, rate = 1): void {
  const def = getParcelDef(parcel.defId);
  if (!def.driftSeconds || parcel.delivered) return;
  const step = (0.5 / def.driftSeconds) * dt * rate;
  const t = parcel.temperature;
  parcel.temperature = t > 0.5 ? Math.max(0.5, t - step) : Math.min(0.5, t + step);
}

/**
 * M29 step 4: how much heat (or chill) a hot or cold parcel has left, in puffs: 3 when it sets out, 0 at room
 * temperature. -1 for mail with no temperature.
 */
export function puffsOf(defId: string, temperature: number): number {
  const def = getParcelDef(defId);
  const start = def.startTemp ?? (def.traits.includes('hot') ? 1 : 0);
  const dir = def.traits.includes('hot') ? temperature - 0.5 : def.traits.includes('cold') ? 0.5 - temperature : null;
  if (dir === null) return -1;
  const full = Math.abs(start - 0.5) || 0.5;
  return Math.max(0, Math.min(3, Math.ceil((3 * dir) / full - 1e-6)));
}

/** Temperature's share of the stars (M29 step 4): 1 while a hot or cold parcel has a puff left, then 0.7 (two stars at best). */
export const COOLED_QUALITY = 0.7;
export function temperatureQuality(defId: string, temperature: number): number {
  const puffs = puffsOf(defId, temperature);
  return puffs !== 0 ? 1 : COOLED_QUALITY;
}

/** M29 step 4: cracks a parcel shows (the condition, read in the star steps): 0 whole, 1 below 85%, 2 below 55%, 3 broken. */
export const BROKEN_BELOW = 0.2;
export const cracksOf = (condition: number): number => condition >= 0.85 ? 0 : condition >= 0.55 ? 1 : condition >= BROKEN_BELOW ? 2 : 3;

/** A parcel that hits the canal goes back to its spawn, soggy. */
export function resetParcel(parcel: ParcelState, damage: number): void {
  parcel.pos = { ...parcel.spawn };
  parcel.groundTime = 0;
  parcel.pet = false;
  parcel.bag = false;
  parcel.petOf = -1;
  parcel.cart = false;
  parcel.holder = null; parcel.holder2 = null;
  parcel.flying = false; parcel.vel = { x: 0, y: 0, z: 0 };
  parcel.condition = Math.max(0, parcel.condition - damage);
}

/** Damage a hard landing does to a carried parcel (only fragile parcels are affected). */
export function landingDamage(defId: string, landingSpeed: number): number {
  if (!getParcelDef(defId).traits.includes('fragile')) return 0;
  if (landingSpeed <= PARCEL.hardLandingSpeed) return 0;
  return PARCEL.damageBase + (landingSpeed - PARCEL.hardLandingSpeed) * PARCEL.damagePerExtraSpeed;
}

/** Damage a carried parcel for a hard landing. */
export function applyLanding(parcel: ParcelState, landingSpeed: number): void {
  parcel.condition = Math.max(0, parcel.condition - landingDamage(parcel.defId, landingSpeed));
}

export interface ScoreInput {
  condition: number;
  /** 1 = ideal (hot/cold parcels, from M4). */
  temperatureQuality?: number;
  onTime?: boolean;
}

/** Quality q = condition * temperature * timing; q >= .85 -> 3, >= .55 -> 2, >= .2 -> 1, else 0. */
export function scoreDelivery({ condition, temperatureQuality = 1, onTime = true }: ScoreInput): 0 | 1 | 2 | 3 {
  const q = condition * temperatureQuality * (onTime ? 1 : 0.7);
  return q >= 0.85 ? 3 : q >= 0.55 ? 2 : q >= 0.2 ? 1 : 0;
}

/**
 * Why a delivery fell short of three stars, in the player's words (F3 play test): what was lost on the way, never
 * more than three lines. Empty at three stars. `condition` is 0..1, `quality` the temperature quality.
 */
export function shortfallReasons(d: { stars: number; condition: number; quality: number; traits: readonly string[]; late: boolean }): string[] {
  if (d.stars >= 3) return [];
  const out: string[] = [];
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  if (d.condition < 0.85) out.push(`${d.traits.includes('fragile') ? 'Fragile parcel' : 'Parcel'} knocked about on the way: ${pct(d.condition)} intact (bumps, drops and spray wear it down)`);
  if (d.quality < 0.85) out.push(d.traits.includes('hot') ? 'It cooled off on the way (hot parcels fade to room temperature)' : d.traits.includes('cold') ? 'It warmed up on the way (cold parcels fade to room temperature)' : 'Its temperature drifted on the way');
  if (d.late) out.push('Late: it was due earlier in the day (-1 star)');
  if (!out.length) out.push('A little wear, a little time: it all adds up (condition and temperature together)');
  return out.slice(0, 3);
}

export function rewardsFor(stars: number, golden: boolean, tipMul = 1): { warmth: number; tip: number } {
  return {
    warmth: stars * REWARDS.warmthPerStar,
    tip: Math.round(stars * REWARDS.tipPerStar * (golden ? REWARDS.goldenTipMultiplier : 1) * tipMul),
  };
}

/** May this parcel ride in the satchel? Small ones; medium with Envelope Folding; any one-person parcel with Open Hands (M37). */
const bagFits = (defId: string, o: { bagMedium?: boolean; bagAny?: boolean }): boolean =>
  o.bagAny ? getParcelDef(defId).size !== 'duo' : isThrowable(defId) && (isSmall(defId) || Boolean(o.bagMedium && getParcelDef(defId).size === 'medium'));

export type Interaction<P extends ViewParcel = ParcelState> =
  | { kind: 'pickup'; parcel: P }
  | { kind: 'join'; parcel: P }
  | { kind: 'catch'; parcel: P }
  | { kind: 'deliver'; parcel: P; npcId: string }
  /** The courier's pet takes this one (they hold one already, or it is a two-person parcel for the goat). */
  | { kind: 'petPickup'; parcel: P }
  /** Holding a parcel already: this small one goes in the big satchel (M13). */
  | { kind: 'bagPickup'; parcel: P }
  /** M18 Bruno: holding a parcel already, this one goes on top of it. */
  | { kind: 'stackPickup'; parcel: P }
  /**
   * Holding a light parcel by a heavier one (play test after M17a): the one in hand goes into the satchel or onto
   * a pet, and this one is picked up.
   */
  | { kind: 'swap'; parcel: P; stash: 'bag' | 'pet' }
  /** At a shop counter with nothing else to do: open the shop (M13). */
  | { kind: 'shop'; shopId: string }
  /** At a post bus stop with nothing else to do: ride to the other stop (M15). */
  | { kind: 'travel'; to: string }
  /** Nothing else to do here: chat with the townsperson in front of you (M11). */
  | { kind: 'talk'; npcId: string };

export interface InteractOpts {
  /** Catch reach multiplier (Postal Pigeon). */
  reach?: number;
  /** Room left with this courier's pets (0: none or full), and whether the goat has room (heavy and two-person parcels). */
  petRoom?: number;
  petDuo?: boolean;
  /** This courier owns a pet (its parcels can be delivered by them). Older callers: true means the solo pet. */
  petOwner?: boolean;
  /** Room left in this courier's big satchel. */
  bagRoom?: number;
  /** M17: medium parcels fit in the satchel too (Envelope Folding). */
  bagMedium?: boolean;
  /** M37 Open Hands: any one-person parcel fits in the satchel. */
  bagAny?: boolean;
  /** M17: hand-over reach multiplier (Doorstep Manner). */
  deliverReach?: number;
  /** Shop counters open today: where a courier stands to shop. */
  shops?: readonly { id: string; x: number; y: number; z: number }[];
  /** Post bus stops running today (M15): where a courier stands to ride, and the stop the bus goes to. */
  stops?: readonly { id: string; to: string; x: number; y: number; z: number }[];
  /** Where a townsperson is now (days with routines). Default: their door. */
  npcPos?: (id: string) => Vec3;
  /** Townsfolk who can be talked to (standing, in town), feet positions. Omit: no talking. */
  talkable?: readonly { id: string; x: number; y: number; z: number; walking?: boolean }[];
  /** M18 Bruno: room left on the stack, and two-person parcels alone (no cart). */
  stackRoom?: number;
  duoSolo?: boolean;
  /** M23a Strongarm's Juggle: with room on the stack, a catch or a pickup goes into the juggle before the satchel. */
  juggle?: boolean;
  /** M18 Kai: no hand cart (no two-person parcel alone). Wilma: no heavy parcels in her own hands (she can join a carry). */
  noCart?: boolean;
  noHeavy?: boolean;
  /** M18 Siri: in the air, a parcel can be let go over its recipient (`airborne`: not on the ground now). */
  airDrop?: boolean;
  airborne?: boolean;
  /** Story days: a letter is handed over from as far as you can talk (it begins a conversation). */
  handFar?: boolean;
  /** M29 step 4: hot mail rides in the satchel, on the stack or juggle, or with a pet (Hot Pocket). Otherwise hands only. */
  hotStash?: boolean;
}

/** How far above its recipient a drop-off may be let go (M18 Siri), and how much wider than a hand-over. */
export const DROP = { above: 14, reach: 1.4 } as const;

/** How close (horizontally) to a shop counter's front a courier must stand to shop. */
export const SHOP_RADIUS = 1.6;
/** How close (horizontally) to a bus stop's front a courier must stand to ride. */
export const STOP_RADIUS = 1.8;
/** M29 step 4: hot mail goes in the hands only (Hot Pocket lifts it). */
export const isHot = (defId: string): boolean => getParcelDef(defId).traits.includes('hot');
/** Small enough for the big satchel. */
export const isSmall = (defId: string): boolean => getParcelDef(defId).size === 'small';

/** Heavy and two-person parcels are the goat's; light ones (that could be thrown) any pet's. */
export const isGoatLoad = (defId: string): boolean => isHeavy(defId);
/** Which pets take a heavy load: the goat, and (M23d Heavy Herd) the seal pup. */
export const haulsHeavy = (kind: string, duo: boolean, heavyHerd = false): boolean => duo || (heavyHerd && kind === 'seal');
export const petTakes = (defId: string, goatRoom: boolean): boolean => (isGoatLoad(defId) ? goatRoom : isThrowable(defId));

/** How close (horizontally) a courier must be to chat with a townsperson: arm's length, whatever else is near. */
export const TALK_RADIUS = 1.8;
/** From this far you can call out to someone (play test: the two stood nearly touching when the camera came in). */
export const HAIL_RADIUS = 3.4;
/** Someone walking past can be stopped from a little further away. */
export const WALKER_EXTRA = 0.4;
/** A parcel this close to a townsperson is theirs to hand over: walk up to them for it, no calling out. */
const WAITING_BY = 1.6;

const horizontal = horizontalDist;

/** Nothing as tall as a face between two people (feet positions): stalls and crates don't count, houses do. */
function canHail(level: Level, a: Vec3, b: Vec3): boolean {
  const gap = horizontal(a, b), steps = Math.ceil(gap / 0.25);
  for (let k = 1; k < steps; k++) {
    const t = k / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t + 1.3, z = a.z + (b.z - a.z) * t;
    if (gap * (1 - t) < 0.6) break; // the other one's own body
    if (level.boxes.some((q) => !q.visual && Math.abs(x - q.pos[0]) < q.size[0] / 2 && Math.abs(y - q.pos[1]) < q.size[1] / 2 && Math.abs(z - q.pos[2]) < q.size[2] / 2)) return false;
  }
  return true;
}

/** Midpoint (feet level) of a parcel's carriers, or the single carrier's feet. */
export function carryPoint(parcel: ViewParcel, players: readonly { id: number; pos: Vec3 }[]): Vec3 | null {
  const a = players.find((q) => q.id === parcel.holder), b = players.find((q) => q.id === parcel.holder2);
  const feet = (q: { pos: Vec3 }) => ({ x: q.pos.x, y: q.pos.y - CAPSULE_CENTER_Y, z: q.pos.z });
  if (a && b) { const fa = feet(a), fb = feet(b); return { x: (fa.x + fb.x) / 2, y: (fa.y + fb.y) / 2, z: (fa.z + fb.z) / 2 }; }
  const one = a ?? b;
  return one ? feet(one) : null;
}

/**
 * What Interact would do for this player right now (also drives the on-screen prompt). `players` is needed
 * to find the midpoint of a two-person carry.
 */
export function findInteraction<P extends ViewParcel>(
  parcels: readonly P[], level: Level, p: { id: number; pos: Vec3 }, players: readonly { id: number; pos: Vec3 }[] = [p], opts: InteractOpts = {},
): Interaction<P> | null {
  const reach = opts.reach ?? 1;
  const feet = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z };
  const held = heldParcel(parcels, p.id);
  const near = (parcel: P, at: Vec3): Interaction<P> | null => {
    const npc = level.npcs.find((n) => n.id === parcel.recipientId);
    if (!npc) return null;
    const npcPos = opts.npcPos ? opts.npcPos(npc.id) : { x: npc.pos[0], y: npc.pos[1], z: npc.pos[2] };
    const reach = PARCEL.deliverRadius * (opts.deliverReach ?? 1);
    if (horizontal(at, npcPos) <= reach && Math.abs(at.y - npcPos.y) < 2) return { kind: 'deliver', parcel, npcId: npc.id };
    if (opts.handFar && horizontal(at, npcPos) <= HAIL_RADIUS && Math.abs(at.y - npcPos.y) < 1.5 && canHail(level, at, npcPos)) return { kind: 'deliver', parcel, npcId: npc.id };
    // A drop-off (M18 Siri): from anywhere above them, a little wider.
    const dy = at.y - npcPos.y;
    return opts.airDrop && opts.airborne && dy >= 0 && dy <= DROP.above && horizontal(at, npcPos) <= reach * DROP.reach ? { kind: 'deliver', parcel, npcId: npc.id } : null;
  };
  const talk = (radius: number, ok: (t: { id: string } & Vec3) => boolean = () => true): Interaction<P> | null => {
    let id: string | null = null, bestT = radius;
    for (const t of opts.talkable ?? []) {
      const d = horizontal(feet, t) - (t.walking ? WALKER_EXTRA : 0);
      if (d <= bestT && Math.abs(feet.y - t.y) < 1.5 && ok(t)) { id = t.id; bestT = d; }
    }
    return id ? { kind: 'talk', npcId: id } : null;
  };
  /** Mine to hand over: in the hands, the satchel, or with my pet. */
  const mail = (pr: P) => pr.holder === p.id || pr.holder2 === p.id || ((pr.pet || pr.bag) && (pr.petOf === p.id || (pr.petOf === undefined && opts.petOwner)));
  /** From further off: only someone in view, and not someone with mail to give or get (for that you walk up). */
  const hail = () => talk(HAIL_RADIUS, (t) => !parcels.some((pr) => !pr.delivered && (mail(pr) ? pr.recipientId === t.id
    : pr.holder === null && !pr.flying && !pr.pet && !pr.bag && horizontal(pr.pos, t) <= WAITING_BY)) && canHail(level, feet, t));
  const shop = (): Interaction<P> | null => {
    for (const sh of opts.shops ?? []) if (horizontal(feet, sh) <= SHOP_RADIUS && Math.abs(feet.y - sh.y) < 1.5) return { kind: 'shop', shopId: sh.id };
    for (const st of opts.stops ?? []) if (horizontal(feet, st) <= STOP_RADIUS && Math.abs(feet.y - st.y) < 1.5) return { kind: 'travel', to: st.to };
    return null;
  };
  // What this courier's pet or satchel carries: delivered by walking up to the recipient.
  const keptNear = (): Interaction<P> | null => {
    for (const pr of parcels) {
      if (pr.delivered || !(pr.pet || pr.bag) || !(pr.petOf === p.id || (pr.petOf === undefined && opts.petOwner && pr.pet))) continue;
      const via = near(pr, feet);
      if (via) return via;
    }
    return null;
  };
  /** The nearest loose parcel on the ground that `ok` accepts. */
  const loose = (ok: (pr: P) => boolean): P | null => {
    let best: P | null = null, bestD = Infinity;
    for (const pr of parcels) {
      if (pr.delivered || pr.flying || pr.pet || pr.bag || pr.holder !== null || pr.holder2 !== null || !ok(pr)) continue;
      const d = horizontal(feet, pr.pos);
      if (d <= PARCEL.pickupRadius && Math.abs(feet.y - pr.pos.y) < 1.5 && d < bestD) { best = pr; bestD = d; }
    }
    return best;
  };
  /** The nearest parcel in the air within catching reach. */
  const inAir = (): P | null => {
    let best: P | null = null, bestD = Infinity;
    for (const pr of parcels) {
      if (!pr.flying || pr.delivered) continue;
      const dy = pr.pos.y + 0.2 - p.pos.y;
      const d = horizontal(p.pos, pr.pos);
      if (d <= THROW.catchRadius * reach && Math.abs(dy) <= THROW.catchHeight && d < bestD) { best = pr; bestD = d; }
    }
    return best;
  };
  const petRoom = opts.petRoom ?? 0, bagRoom = opts.bagRoom ?? 0, stackRoom = opts.stackRoom ?? 0;
  /** May this courier take it into their own hands (M18 drawbacks)? */
  const handsOk = (q: P) => !(opts.noHeavy && isHeavy(q.defId)) && !(opts.noCart && isDuo(q.defId) && players.length <= 1);
  /** M29 step 4: may it go anywhere but the hands (hot mail is hands only, unless Hot Pocket)? */
  const stashOk = (q: P) => Boolean(opts.hotStash) || !isHot(q.defId);
  if (held) {
    const at = carryPoint(held, players) ?? feet;
    const alone = Boolean(opts.duoSolo) && held.holder2 === null;
    const ready = !isDuo(held.defId) || held.cart || alone || (held.holder !== null && held.holder2 !== null);
    const mine = ready ? near(held, at) : null;
    if (mine) return mine;
    const viaKept = keptNear();
    if (viaKept) return viaKept;
    // Whatever is in your hands, heavy or on the cart, the satchel and the pets can still take more (play test
    // after M15); only a two-person carry with a friend keeps Interact for setting it down together.
    const together = isDuo(held.defId) && !held.cart && !alone;
    if (!together && opts.juggle && stackRoom > 0) {
      const caught = inAir();
      if (caught && stashOk(caught)) return { kind: 'catch', parcel: caught };
      const pr = loose((q) => !isDuo(q.defId) && stashOk(q));
      if (pr) return { kind: 'stackPickup', parcel: pr };
    }
    if (!together && bagRoom > 0) {
      const pr = loose((q) => stashOk(q) && bagFits(q.defId, opts));
      if (pr) return { kind: 'bagPickup', parcel: pr };
    }
    // Bruno's tower (M18): anything but a two-person parcel goes on top of what he holds.
    if (!together && stackRoom > 0) {
      const pr = loose((q) => !isDuo(q.defId) && stashOk(q));
      if (pr) return { kind: 'stackPickup', parcel: pr };
    }
    if (!together && petRoom > 0) {
      const pr = loose((q) => stashOk(q) && petTakes(q.defId, Boolean(opts.petDuo)) && !(held.cart && isDuo(q.defId)));
      if (pr) return { kind: 'petPickup', parcel: pr };
    }
    // A parcel that only fits in hands: what you hold goes in the satchel or to a pet first, if it can.
    if (!together && !held.cart) {
      const toBag = bagRoom > 0 && stashOk(held) && bagFits(held.defId, opts);
      const toPet = petRoom > 0 && stashOk(held) && petTakes(held.defId, Boolean(opts.petDuo));
      const pr = toBag || toPet ? loose(handsOk) : null;
      if (pr) return { kind: 'swap', parcel: pr, stash: toBag ? 'bag' : 'pet' };
    }
    // Two couriers on one sofa: Interact means "set it down together". On your own cart you can still chat.
    return together ? null : talk(TALK_RADIUS) ?? shop() ?? hail();
  }
  const viaKept = keptNear();
  if (viaKept) return viaKept;
  // The goat pulls a two-person parcel by itself, and carries a heavy one.
  if (petRoom > 0 && opts.petDuo) {
    const pr = loose((q) => isHeavy(q.defId) && stashOk(q));
    if (pr) return { kind: 'petPickup', parcel: pr };
  }
  // Catch a parcel in the air.
  let best: P | null = inAir();
  let bestD = Infinity;
  if (best) return { kind: 'catch', parcel: best };
  // Join the second end of a two-person parcel someone else has lifted (Wilma too: sharing the load is not lifting
  // it alone, play test after M20).
  for (const pr of parcels) {
    if (pr.delivered || pr.flying || !isDuo(pr.defId) || pr.holder === null || pr.holder2 !== null || pr.holder === p.id) continue;
    const d = horizontal(feet, pr.pos);
    if (d <= PARCEL.joinRadius && Math.abs(feet.y - pr.pos.y) < 1.5 && d < bestD) { best = pr; bestD = d; }
  }
  if (best) return { kind: 'join', parcel: best };
  for (const pr of parcels) {
    if (pr.delivered || pr.flying || pr.pet || pr.bag || pr.holder !== null || !handsOk(pr)) continue;
    const d = horizontal(feet, pr.pos);
    if (d <= PARCEL.pickupRadius && Math.abs(feet.y - pr.pos.y) < 1.5 && d < bestD) { best = pr; bestD = d; }
  }
  return best ? { kind: 'pickup', parcel: best } : talk(TALK_RADIUS) ?? shop() ?? hail();
}

export const recipientName = (parcel: ViewParcel): string => getNpcDef(parcel.recipientId).name;
