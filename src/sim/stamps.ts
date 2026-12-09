import data from '../data/stamps.json';
import { getGear } from './content';
import { mulberry32 } from './rng';

export type StampTag = 'movement' | 'throw' | 'temperature' | 'social' | 'carry';
export type PerkStat = keyof Perks;
export interface StampEffect { stat: PerkStat; op: 'add' | 'mul' | 'flag'; value: number }
export interface StampDef {
  id: string; name: string; blurb: string; rarity: 'common' | 'uncommon' | 'rare';
  tags: StampTag[]; scope: 'shared' | 'personal' | 'either';
  /** Only offered to couriers who have this ability (M18: glide and the satchel too). */
  requires?: 'sled' | 'glide' | 'satchel';
  /** Earned with 5 hearts: only in the pool of couriers who unlocked it. */
  heart?: boolean;
  /** M17: only in this courier's pool (rounds). */
  courier?: string;
  /** M17: a movement skill bought in the round's shop; takes no slot in the book. */
  skill?: boolean;
  /** M17: a courier's signature, always on for them; never offered. */
  innate?: boolean;
  effects: StampEffect[];
}
export interface SynergyDef { tag: StampTag; name: string; blurb: string; effects: StampEffect[] }

export const stampDefs = data.stamps as StampDef[];
export const synergyDefs = data.synergies as SynergyDef[];
export const getStampDef = (id: string): StampDef => {
  const d = stampDefs.find((s) => s.id === id);
  if (!d) throw new Error(`unknown stamp ${id}`);
  return d;
};

/** Everything a courier's Stamps and rank change. Multipliers start at 1, flags and counters at 0. */
export interface Perks {
  walk: number; jump: number; glideSpeed: number; glideFall: number; heavy: number;
  throwRange: number; catchReach: number; drift: number; tips: number;
  shield: number; sweetTalk: number; gossip: number; sledAnywhere: number;
  /** Gear (M13): damage taken by fragile parcels, room for a second small parcel, pet trot speed. */
  padding: number; satchel: number; petSpeed: number;
  /** Extra pets that may come along (the pet harness). */
  petsAlong: number;
  /** Rank unlocks (1 = yes): 2 glide, 3 kick-sled, 4 double jump + wall kick, 5 gale dash + wind gusts. */
  canGlide: number; canSled: number; canAirJump: number; canWallKick: number; canDash: number; canGust: number;
  /** M17 rounds: extra slots in the Stamp book; hand-over reach; first-30-s Warmth ×2; flat coins per delivery; extra golden-hour tip multiple; Warmth for on-time mail. */
  slots: number; reach: number; earlyBird: number; flatTip: number; goldenBonus: number; dueWarmth: number;
  /** M17 Ronja: chain seconds; pickups refresh the chain; walk per link; daylight per delivery at ×2.0; medium parcels in the satchel; tip per parcel carried; Warmth from the satchel; tip per 3-star delivery today; Goodwill per three 3-stars; chain seconds per satchel parcel; double tips on every 3rd link; +1 star on every 3rd link. */
  chainSecs: number; quickSort: number; momentum: number; encore: number; envelope: number; bulkRate: number; satchelWarmth: number;
  goldStandard: number; signature: number; expressBag: number; specialDelivery: number; firstClass: number;
  /**
   * M18 Kai: thrown parcels reaching their recipient are delivered; how far recipients reach for them; Long shot tip
   * bonus; +1 star for Air Mail from 8 m; double tips for a throw from the air; steering toward the recipient (rad/s);
   * throw charge speed; a catch keeps the chain; thrown fragile parcels don't break on landing; no hand cart.
   */
  airMail: number; airMailReach: number; longShot: number; bullseye: number; trickShot: number; homing: number;
  chargeRate: number; catchChain: number; softHands: number; noCart: number;
  /**
   * M18 Wilma: pet slots in a round; pets can be sent off with a parcel; carry per pet; tip bonus for sent pets;
   * +1 star for pet deliveries; pets fetch loose parcels near you; Warmth with 3+ pets; sent pets build the chain;
   * shop pets cheaper; no heavy parcels in your own hands.
   */
  petSlots: number; petSend: number; petCarry: number; errandTip: number; treatPouch: number; herding: number;
  kindWords: number; sheepdog: number; petDiscount: number; noHeavy: number;
  /**
   * M18 Bruno: parcels stacked on the one in hand; two-person parcels alone; heavy parcels don't slow; throw
   * range cap (m, 0: none); a neat stack; no landing damage; no crowds; walk while carrying; tips ×2 for big mail;
   * tip per stacked parcel; Warmth for two-person parcels.
   */
  stack: number; duoSolo: number; heavyFree: number; throwCap: number; steady: number; sturdy: number; shoulder: number;
  deadlift: number; bigMail: number; forklift: number; removals: number;
  /**
   * M18 Siri: let go over the recipient to deliver; no satchel; +1 star for a drop from 4 m; drop-off tip bonus;
   * a launch after each delivery; more air jumps; deliveries in the air are on time; no drift at speed; a wall
   * kick gives the dash back; dash distance.
   */
  airDrop: number; noSatchel: number; highDive: number; skyMail: number; updraft: number; airJumps: number;
  expressLane: number; hotPotato: number; tailspin: number; dashMul: number;
}

export const BASE_PERKS: Readonly<Perks> = {
  walk: 1, jump: 1, glideSpeed: 1, glideFall: 1, heavy: 1, throwRange: 1, catchReach: 1, drift: 1, tips: 1,
  shield: 0, sweetTalk: 0, gossip: 0, sledAnywhere: 0, padding: 1, satchel: 0, petSpeed: 1, petsAlong: 0, canGlide: 1, canSled: 1, canAirJump: 1, canWallKick: 1, canDash: 1, canGust: 1,
  slots: 0, reach: 1, earlyBird: 0, flatTip: 0, goldenBonus: 0, dueWarmth: 0,
  chainSecs: 0, quickSort: 0, momentum: 0, encore: 0, envelope: 0, bulkRate: 0, satchelWarmth: 0, goldStandard: 0, signature: 0, expressBag: 0, specialDelivery: 0, firstClass: 0,
  airMail: 0, airMailReach: 1, longShot: 0, bullseye: 0, trickShot: 0, homing: 0, chargeRate: 1, catchChain: 0, softHands: 0, noCart: 0,
  petSlots: 1, petSend: 0, petCarry: 0, errandTip: 0, treatPouch: 0, herding: 0, kindWords: 0, sheepdog: 0, petDiscount: 0, noHeavy: 0,
  stack: 0, duoSolo: 0, heavyFree: 0, throwCap: 0, steady: 0, sturdy: 0, shoulder: 0, deadlift: 1, bigMail: 0, forklift: 0, removals: 0,
  airDrop: 0, noSatchel: 0, highDive: 0, skyMail: 0, updraft: 0, airJumps: 1, expressLane: 0, hotPotato: 0, tailspin: 0, dashMul: 1,
};

/**
 * Rank 1 walks, jumps, carries and throws; 2 adds the umbrella glide; 3 the kick-sled; 4 the double jump and
 * wall kick; 5 the gale dash and riding wind gusts.
 */
export const MAX_RANK = 5;

export function perksFor(stamps: readonly string[], rank = MAX_RANK, gear: readonly string[] = []): Perks {
  const p: Perks = {
    ...BASE_PERKS, canGlide: rank >= 2 ? 1 : 0, canSled: rank >= 3 ? 1 : 0, canAirJump: rank >= 4 ? 1 : 0, canWallKick: rank >= 4 ? 1 : 0,
    canDash: rank >= 5 ? 1 : 0, canGust: rank >= 5 ? 1 : 0,
  };
  const apply = (e: StampEffect) => {
    if (e.op === 'mul') p[e.stat] *= e.value;
    else if (e.op === 'add') p[e.stat] += e.value;
    else p[e.stat] = e.value;
  };
  const tags = new Map<StampTag, number>();
  for (const id of stamps) {
    const d = getStampDef(id);
    d.effects.forEach(apply);
    for (const t of d.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
  }
  for (const s of synergyDefs) if ((tags.get(s.tag) ?? 0) >= 3) s.effects.forEach(apply);
  for (const id of gear) for (const e of getGear(id)?.effects ?? []) if (e.stat in p) apply(e as StampEffect);
  // Siri (M18) carries one parcel at a time, whatever satchel she is given.
  if (p.noSatchel) p.satchel = 0;
  return p;
}

/** Synergies a set of Stamps has unlocked (for the HUD). */
export function activeSynergies(stamps: readonly string[]): SynergyDef[] {
  const tags = new Map<StampTag, number>();
  for (const id of stamps) for (const t of getStampDef(id).tags) tags.set(t, (tags.get(t) ?? 0) + 1);
  return synergyDefs.filter((s) => (tags.get(s.tag) ?? 0) >= 3);
}

const RARITY_WEIGHT = { common: 6, uncommon: 3, rare: 1 } as const;

/** Small integer hash so every (seed, round, player) gets its own RNG stream. */
export const hashSeed = (...xs: number[]): number => {
  let h = 2166136261 >>> 0;
  for (const x of xs) { h ^= x >>> 0; h = Math.imul(h, 16777619) >>> 0; h ^= h >>> 13; }
  return h >>> 0;
};

function weightedPick(rng: () => number, pool: StampDef[]): StampDef | undefined {
  const total = pool.reduce((a, s) => a + RARITY_WEIGHT[s.rarity], 0);
  let r = rng() * total;
  for (const s of pool) { r -= RARITY_WEIGHT[s.rarity]; if (r < 0) return s; }
  return pool[pool.length - 1];
}

/** The team's shared Stamp for a draft round (or null when none is left). */
export function sharedOffer(seed: number, round: number, owned: readonly string[]): string | null {
  const rng = mulberry32(hashSeed(seed, round, 0x5ad));
  const pool = stampDefs.filter((s) => s.scope !== 'personal' && !s.heart && !s.courier && !s.skill && !s.innate && !owned.includes(s.id));
  return weightedPick(rng, pool)?.id ?? null;
}

/** Up to three different personal Stamps offered to one courier. `hearts` are the heart Stamps they have unlocked. */
export function personalOffers(
  seed: number, round: number, playerId: number, owned: readonly string[], rank = MAX_RANK, hearts: readonly string[] = [],
): string[] {
  const rng = mulberry32(hashSeed(seed, round, playerId + 1, 0x9e1));
  let pool = stampDefs.filter((s) => s.scope !== 'shared' && !s.courier && !s.skill && !s.innate && !ROUND_ONLY.has(s.id) && !owned.includes(s.id) && !(s.requires === 'sled' && rank < 3) && (!s.heart || hearts.includes(s.id)));
  const out: string[] = [];
  while (out.length < 3 && pool.length) {
    const s = weightedPick(rng, pool)!;
    out.push(s.id);
    pool = pool.filter((q) => q !== s);
  }
  return out;
}

/** Common Stamps new in M17 whose effects only mean something in a round (kept out of the old day drafts). */
const ROUND_ONLY = new Set(['bigger_book']);

// ---- Rounds (M17) --------------------------------------------------------------------------------

/** Stamp book slots at the start of a round (option on). */
export const BASE_SLOTS = 8;

/**
 * Stamps a courier can be offered in a round: commons plus their own, no skills or signatures, heart Stamps only if
 * unlocked, and (M18) only Stamps they can use: glide Stamps need the glide, satchel Stamps a satchel.
 */
export function roundPool(courier: string, unlocked: readonly string[] = [], perks: Perks = roundPerks(courier, [], [])): StampDef[] {
  return stampDefs.filter((s) => !s.skill && !s.innate && (!s.courier || s.courier === courier) && (!s.heart || unlocked.includes(s.id)) && usable(s, perks));
}

/** Can a courier with these perks use this Stamp (M18)? */
export const usable = (s: StampDef, k: Perks): boolean =>
  s.requires === 'glide' ? k.canGlide >= 1 : s.requires === 'satchel' ? k.satchel > 0 : s.requires === 'sled' ? k.canSled >= 1 : true;

/** Up to `n` different Stamps from a pool, weighted by rarity (`rareBoost` multiplies the uncommon and rare weights). */
export function drawStamps(rng: () => number, pool: readonly StampDef[], n: number, rareBoost = 1): string[] {
  let left = [...pool];
  const out: string[] = [];
  const w = (s: StampDef) => RARITY_WEIGHT[s.rarity] * (s.rarity === 'common' ? 1 : rareBoost);
  while (out.length < n && left.length) {
    const total = left.reduce((a, s) => a + w(s), 0);
    let r = rng() * total;
    let pick = left[left.length - 1]!;
    for (const s of left) { r -= w(s); if (r < 0) { pick = s; break; } }
    out.push(pick.id);
    left = left.filter((q) => q !== pick);
  }
  return out;
}

/** Perks for a courier in a round: their signature, skills and book (rank 1 underneath: verbs come from skills). */
export const roundPerks = (courier: string, book: readonly string[], skills: readonly string[], gear: readonly string[] = []): Perks =>
  perksFor([...stampDefs.filter((s) => s.innate && s.courier === courier).map((s) => s.id), ...skills, ...book], 1, gear);

/** Stamps that count against the book's slots (skills and signatures don't). */
export const bookCount = (book: readonly string[]): number => book.filter((id) => !getStampDef(id).skill && !getStampDef(id).innate).length;
