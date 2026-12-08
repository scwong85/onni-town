import data from '../data/stamps.json';
import { getGear } from './content';
import { mulberry32 } from './rng';

export type StampTag = 'movement' | 'throw' | 'temperature' | 'social' | 'carry';
export type PerkStat = keyof Perks;
export interface StampEffect { stat: PerkStat; op: 'add' | 'mul' | 'flag'; value: number }
export interface StampDef {
  id: string; name: string; blurb: string; rarity: 'common' | 'uncommon' | 'rare';
  tags: StampTag[]; scope: 'shared' | 'personal' | 'either';
  /** Only offered to couriers who have this ability. */
  requires?: 'sled';
  /** Earned with 5 hearts: only in the pool of couriers who unlocked it. */
  heart?: boolean;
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
}

export const BASE_PERKS: Readonly<Perks> = {
  walk: 1, jump: 1, glideSpeed: 1, glideFall: 1, heavy: 1, throwRange: 1, catchReach: 1, drift: 1, tips: 1,
  shield: 0, sweetTalk: 0, gossip: 0, sledAnywhere: 0, padding: 1, satchel: 0, petSpeed: 1, petsAlong: 0, canGlide: 1, canSled: 1, canAirJump: 1, canWallKick: 1, canDash: 1, canGust: 1,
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
  const pool = stampDefs.filter((s) => s.scope !== 'personal' && !s.heart && !owned.includes(s.id));
  return weightedPick(rng, pool)?.id ?? null;
}

/** Up to three different personal Stamps offered to one courier. `hearts` are the heart Stamps they have unlocked. */
export function personalOffers(
  seed: number, round: number, playerId: number, owned: readonly string[], rank = MAX_RANK, hearts: readonly string[] = [],
): string[] {
  const rng = mulberry32(hashSeed(seed, round, playerId + 1, 0x9e1));
  let pool = stampDefs.filter((s) => s.scope !== 'shared' && !owned.includes(s.id) && !(s.requires === 'sled' && rank < 3) && (!s.heart || hearts.includes(s.id)));
  const out: string[] = [];
  while (out.length < 3 && pool.length) {
    const s = weightedPick(rng, pool)!;
    out.push(s.id);
    pool = pool.filter((q) => q !== s);
  }
  return out;
}
