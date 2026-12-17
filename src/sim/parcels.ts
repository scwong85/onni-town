import { heldBy, isDuo, isHeavy, isThrowable, horizontalDist } from './carry';
import { getNpcDef, getParcelDef } from './content';
import { THROW } from './flight';
import type { DayPlan } from './dayplan';
import type { Level } from './level';
import { CAPSULE_CENTER_Y } from './physics';
import type { Vec3 } from './types';
import type { ViewParcel } from './view';

export interface ParcelState {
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
  /** A round surprise (M17b): never costs Goodwill when left at sunset. M18 adds the courier's challenge. */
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
  /** M18 Bruno: stacked on the parcel in his hands (it is also `bag`, so it follows him and is delivered like one). */
  stack?: boolean;
  /** M18: where it was thrown from, and whether the thrower was in the air (Air Mail's Long shot, Trick Shot). */
  from?: Vec3;
  airThrow?: boolean;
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
      wiggle: 8, pet: false, cart: false, withSender: Boolean(pp.senderId), ...(pp.streamed ? { streamed: true } : {}), ...(pp.surprise ? { surprise: pp.surprise } : {}),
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

/** 1 when a hot parcel is hot (or a cold one cold); 0.4 when it has drifted to room temperature. */
export function temperatureQuality(defId: string, temperature: number): number {
  const traits = getParcelDef(defId).traits;
  const dir = traits.includes('hot') ? temperature - 0.5 : traits.includes('cold') ? 0.5 - temperature : null;
  if (dir === null) return 1;
  return Math.max(0.4, Math.min(1, 0.4 + 1.5 * dir));
}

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
  | { kind: 'talk'; npcId: string }
  /** M26 Blackout: a street lamp that has gone out, within reach: light it. */
  | { kind: 'lamp'; lampId: string };

/** How close a courier stands to light a lamp (metres). */
export const LAMP_REACH = 2.2;

export interface InteractOpts {
  /** M26 Blackout: the lamps that are out (feet position of each). */
  darkLamps?: { id: string; x: number; y: number; z: number }[];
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
}

/** How far above its recipient a drop-off may be let go (M18 Siri), and how much wider than a hand-over. */
export const DROP = { above: 14, reach: 1.4 } as const;

/** How close (horizontally) to a shop counter's front a courier must stand to shop. */
export const SHOP_RADIUS = 1.6;
/** How close (horizontally) to a bus stop's front a courier must stand to ride. */
export const STOP_RADIUS = 1.8;
/** Small enough for the big satchel. */
export const isSmall = (defId: string): boolean => getParcelDef(defId).size === 'small';

/** Heavy and two-person parcels are the goat's; light ones (that could be thrown) any pet's. */
export const isGoatLoad = (defId: string): boolean => isHeavy(defId);
/** Which pets take a heavy load: the goat, and (M23d Heavy Herd) the seal pup. */
export const haulsHeavy = (kind: string, duo: boolean, heavyHerd = false): boolean => duo || (heavyHerd && kind === 'seal');
export const petTakes = (defId: string, goatRoom: boolean): boolean => (isGoatLoad(defId) ? goatRoom : isThrowable(defId));

/** How close (horizontally) a courier must be to chat with a townsperson. */
export const TALK_RADIUS = 1.8;
/** Someone walking past can be stopped from a little further away. */
export const WALKER_TALK_RADIUS = 2.2;

const horizontal = horizontalDist;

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
    // A drop-off (M18 Siri): from anywhere above them, a little wider.
    const dy = at.y - npcPos.y;
    return opts.airDrop && opts.airborne && dy >= 0 && dy <= DROP.above && horizontal(at, npcPos) <= reach * DROP.reach ? { kind: 'deliver', parcel, npcId: npc.id } : null;
  };
  const talk = (): Interaction<P> | null => {
    let id: string | null = null, bestT = TALK_RADIUS;
    for (const t of opts.talkable ?? []) {
      const d = horizontal(feet, t) - (t.walking ? WALKER_TALK_RADIUS - TALK_RADIUS : 0);
      if (d <= bestT && Math.abs(feet.y - t.y) < 1.5) { id = t.id; bestT = d; }
    }
    return id ? { kind: 'talk', npcId: id } : null;
  };
  const lamp = (): Interaction<P> | null => {
    let id: string | null = null, bestL = LAMP_REACH;
    for (const l of opts.darkLamps ?? []) { const d = horizontal(feet, l); if (d <= bestL && Math.abs(feet.y - l.y) < 2) { id = l.id; bestL = d; } }
    return id ? { kind: 'lamp', lampId: id } : null;
  };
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
  if (held) {
    const at = carryPoint(held, players) ?? feet;
    const alone = Boolean(opts.duoSolo) && held.holder2 === null;
    const ready = !isDuo(held.defId) || held.cart || alone || (held.holder !== null && held.holder2 !== null);
    const mine = ready ? near(held, at) : null;
    if (mine) return mine;
    // M26 Blackout: a dark lamp within reach comes before picking more up (play test: a parcel lying by the lamp hid it).
    const lit = lamp();
    if (lit) return lit;
    const viaKept = keptNear();
    if (viaKept) return viaKept;
    // Whatever is in your hands, heavy or on the cart, the satchel and the pets can still take more (play test
    // after M15); only a two-person carry with a friend keeps Interact for setting it down together.
    const together = isDuo(held.defId) && !held.cart && !alone;
    if (!together && opts.juggle && stackRoom > 0) {
      const caught = inAir();
      if (caught) return { kind: 'catch', parcel: caught };
      const pr = loose((q) => !isDuo(q.defId));
      if (pr) return { kind: 'stackPickup', parcel: pr };
    }
    if (!together && bagRoom > 0) {
      const pr = loose((q) => (isSmall(q.defId) || Boolean(opts.bagMedium && getParcelDef(q.defId).size === 'medium')) && isThrowable(q.defId));
      if (pr) return { kind: 'bagPickup', parcel: pr };
    }
    // Bruno's tower (M18): anything but a two-person parcel goes on top of what he holds.
    if (!together && stackRoom > 0) {
      const pr = loose((q) => !isDuo(q.defId));
      if (pr) return { kind: 'stackPickup', parcel: pr };
    }
    if (!together && petRoom > 0) {
      const pr = loose((q) => petTakes(q.defId, Boolean(opts.petDuo)) && !(held.cart && isDuo(q.defId)));
      if (pr) return { kind: 'petPickup', parcel: pr };
    }
    // A parcel that only fits in hands: what you hold goes in the satchel or to a pet first, if it can.
    if (!together && !held.cart) {
      const toBag = bagRoom > 0 && (isSmall(held.defId) || Boolean(opts.bagMedium && getParcelDef(held.defId).size === 'medium')) && isThrowable(held.defId);
      const toPet = petRoom > 0 && petTakes(held.defId, Boolean(opts.petDuo));
      const pr = toBag || toPet ? loose(handsOk) : null;
      if (pr) return { kind: 'swap', parcel: pr, stash: toBag ? 'bag' : 'pet' };
    }
    // Two couriers on one sofa: Interact means "set it down together". On your own cart you can still chat.
    return together ? null : lamp() ?? talk() ?? shop();
  }
  const viaKept = keptNear();
  if (viaKept) return viaKept;
  // The goat pulls a two-person parcel by itself, and carries a heavy one.
  if (petRoom > 0 && opts.petDuo) {
    const pr = loose((q) => isHeavy(q.defId));
    if (pr) return { kind: 'petPickup', parcel: pr };
  }
  // Catch a parcel in the air.
  let best: P | null = inAir();
  let bestD = Infinity;
  if (best) return { kind: 'catch', parcel: best };
  const dark = lamp();
  if (dark) return dark;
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
  return best ? { kind: 'pickup', parcel: best } : lamp() ?? talk() ?? shop();
}

export const recipientName = (parcel: ViewParcel): string => getNpcDef(parcel.recipientId).name;
