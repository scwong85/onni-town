/**
 * F2 free play: the persistent Stamp book and the couriers you hire.
 *
 * You are always yourself (your rank, gear, pets, looks). Each courier you hire brings their kit verb (their
 * signature, never a subclass) and opens their Stamps for your choices. You collect and upgrade every Stamp you find,
 * but only `FREE.slots` of them are equipped (work) at a time, whatever their rarity; you swap them in the evening.
 * Pure data and rules: no Three.js, no DOM, no Math.random.
 */
import { courierDefs, festivalDefs } from './round';
import { mulberry32 } from './rng';
import {
  baseId, drawStamps, FREE_OPEN, hashSeed, perksFor, getStampDef, isLocked, keepsakeDefs, stampDefs, upgradable, usable, type Perks, type StampDef,
} from './stamps';

export interface FreeBook {
  /** Couriers hired, in the order hired. */
  couriers: string[];
  /** Every Stamp owned (not the signatures: those come with the courier). Collected and upgraded all the same. */
  stamps: string[];
  /** The owned Stamps that are equipped (a subset of `stamps`): only these work. At most `FREE.slots`, Keepsakes aside. */
  equipped: string[];
  /** Retired with the pages (save v20): kept so old saves round-trip. */
  bindings: number;
  /** Deliveries made in free play. */
  delivered: number;
  /** Every Stamp (base id) ever held in the book: the collection to complete. */
  collected: string[];
}

export const emptyFree = (): FreeBook => ({ couriers: [], stamps: [], equipped: [], bindings: 0, delivered: 0, collected: [] });

export const FREE = {
  /** How many Stamps can be equipped at once (every Stamp takes one, whatever its rarity; Keepsakes take none). */
  slots: 8,
  /** Hiring a courier: the first, and how much each further one costs more. */
  courierPrice: 120, courierStep: 90,
  /** What a Stamp you could not use (a copy that cannot be upgraded) pays instead, by rarity. */
  /** The evening Stamp store: what a Stamp costs by rarity (dearer than a round's shop: coins pile up in free play). */
  storePrice: { common: 50, uncommon: 90, rare: 160, legendary: 160 },
  payout: { common: 20, uncommon: 35, rare: 60, legendary: 60 },
} as const;

/** Stamps for the sim: each hired courier's kit (signature) first, then the book. */
export const signatureIds = (couriers: readonly string[]): string[] =>
  stampDefs.filter((s) => s.innate && !s.subclass && s.courier !== undefined && couriers.includes(s.courier)).map((s) => s.id);
export const simStamps = (free: Pick<FreeBook, 'couriers' | 'equipped'>): string[] => [...signatureIds(free.couriers), ...free.equipped];

/** Equipped Stamps that take a slot (Keepsakes are always on and take none). */
export const slotsUsed = (equipped: readonly string[]): number => equipped.filter((id) => !getStampDef(id).keepsake).length;
export const slotsLeft = (free: Pick<FreeBook, 'equipped'>, slots: number = FREE.slots): number => Math.max(0, slots - slotsUsed(free.equipped));

/** The price of the next courier (rises with every courier hired). */
export const courierPriceFree = (free: FreeBook): number => FREE.courierPrice + FREE.courierStep * free.couriers.length;
export const hireable = (free: FreeBook): string[] => courierDefs.map((c) => c.id).filter((id) => !free.couriers.includes(id));

/** Stamps free play may offer: a hired courier's own and the general ones, never signatures, skills, keepsakes or legendaries. */
export const inFreePool = (s: StampDef, couriers: readonly string[], unlocked: readonly string[], perks: Perks): boolean =>
  !s.skill && !s.innate && !s.keepsake && s.rarity !== 'legendary' && s.freePlay !== false
  && !(s.effects.length > 0 && s.effects.every((e) => e.stat === 'slots'))
  && (!s.courier || couriers.includes(s.courier)) && (FREE_OPEN.has(s.id) || !isLocked(s.id, unlocked)) && usable(s, perks);

/** What a pick of `id` does to the book: it joins, it upgrades a copy already held, or it pays coins instead. */
export type PickResult =
  | { kind: 'add'; id: string }
  | { kind: 'upgrade'; from: string; to: string }
  | { kind: 'payout'; coins: number };

/**
 * A Stamp you already hold upgrades to its Stamp+ if it can; a Stamp+ or one that does not upgrade pays coins. Stamps from
 * different couriers in one category are different Stamps, so they stack with no limit (no limit on the collection).
 */
export function resolvePick(book: readonly string[], id: string): PickResult {
  const pay = { kind: 'payout', coins: FREE.payout[getStampDef(id).rarity] } as const;
  if (book.includes(id)) return upgradable(id) ? { kind: 'upgrade', from: id, to: `${id}+` } : pay;
  if (book.includes(`${baseId(id)}+`)) return pay;
  return { kind: 'add', id };
}

/** Apply a pick to a book (a new array). */
export function applyPick(book: readonly string[], r: PickResult): string[] {
  if (r.kind === 'add') return [...book, r.id];
  if (r.kind === 'upgrade') { const out = [...book]; out.splice(out.indexOf(r.from), 1, r.to); return out; }
  return [...book];
}

/** Put a Stamp from the collection into play (if a slot is free), or take it out. New arrays; null if it cannot. */
export function equip(free: Pick<FreeBook, 'stamps' | 'equipped'>, id: string, slots: number = FREE.slots): string[] | null {
  if (!free.stamps.includes(id) || free.equipped.includes(id)) return null;
  if (!getStampDef(id).keepsake && slotsUsed(free.equipped) >= slots) return null;
  return [...free.equipped, id];
}
export function unequip(free: Pick<FreeBook, 'stamps' | 'equipped'>, id: string): string[] | null {
  if (!free.equipped.includes(id) || getStampDef(id).keepsake) return null;
  return free.equipped.filter((x) => x !== id);
}

/**
 * A pick lands in the collection; it is equipped at once if a slot is free (an upgrade keeps the copy's place). Returns
 * the new owned and equipped lists.
 */
export function landPick(owned: readonly string[], equipped: readonly string[], slots: number, r: PickResult): { owned: string[]; equipped: string[]; equip: boolean } {
  const nextOwned = applyPick(owned, r);
  if (r.kind === 'upgrade') {
    const at = equipped.indexOf(r.from);
    return { owned: nextOwned, equipped: at >= 0 ? equipped.map((x, i) => (i === at ? r.to : x)) : [...equipped], equip: at >= 0 };
  }
  if (r.kind === 'add' && (getStampDef(r.id).keepsake || slotsUsed(equipped) < slots)) return { owned: nextOwned, equipped: [...equipped, r.id], equip: true };
  return { owned: nextOwned, equipped: [...equipped], equip: false };
}

/** Free play keeps a Festival every this many days. */
export const FESTIVAL_EVERY = 5;
/** The Festival of free-play day `n` (every 5th day, one after the other), or none. The cliff-top night waits for the double jump. */
export function festivalFor(n: number, rank: number): (typeof festivalDefs)[number] | undefined {
  if (n < FESTIVAL_EVERY || n % FESTIVAL_EVERY !== 0) return undefined;
  const pool = festivalDefs.filter((f) => f.id !== 'lighthouse' || rank >= 4);
  return pool[(n / FESTIVAL_EVERY - 1) % pool.length];
}

/** Stamps free play can ever offer (the collection's size): everything a hired courier could bring, bar legendaries and round-only ones. */
export const collectable = (): string[] =>
  stampDefs.filter((s) => !s.skill && !s.innate && !s.keepsake && s.rarity !== 'legendary' && s.freePlay !== false && !(s.effects.length > 0 && s.effects.every((e) => e.stat === 'slots'))).map((s) => s.id);
/** Coins for reaching this many different Stamps in the collection. */
export const COLLECT_REWARDS: readonly { n: number; coins: number; keepsake?: boolean }[] = [
  { n: 10, coins: 100 }, { n: 25, coins: 250, keepsake: true }, { n: 50, coins: 500, keepsake: true }, { n: 100, coins: 1000, keepsake: true }, { n: 150, coins: 2000, keepsake: true },
];
/** Note a Stamp in the collection; the coins of a milestone it reaches (0 if none). */
export function collect(free: FreeBook, id: string): { free: FreeBook; coins: number; keepsake?: string } {
  const b = baseId(id);
  if (free.collected.includes(b)) return { free, coins: 0 };
  const collected = [...free.collected, b];
  const hit = COLLECT_REWARDS.find((r) => r.n === collected.length);
  // A Keepsake is earned at the bigger milestones: the next one you do not hold (they take no slot and cannot be taken out).
  const keep = hit?.keepsake ? keepsakeDefs.find((k) => !free.stamps.includes(k.id))?.id : undefined;
  return { free: { ...free, collected, ...(keep ? { stamps: [...free.stamps, keep], equipped: [...free.equipped, keep] } : {}) }, coins: hit?.coins ?? 0, ...(keep ? { keepsake: keep } : {}) };
}

/** The evening Stamp store's stock: a few Stamps the book could take (adding or upgrading), the same all evening. */
export function stampStock(free: FreeBook, rank: number, gear: readonly string[], seed: number, n = 4): string[] {
  const perks = perksFor(simStamps(free), rank, gear, true);
  const pool = stampDefs.filter((d) => inFreePool(d, free.couriers, [], perks) && resolvePick(free.stamps, d.id).kind !== 'payout');
  return drawStamps(mulberry32(hashSeed(seed, free.delivered, free.couriers.length, 0x57a3)), pool, n, 1.5);
}
/** What a store Stamp costs. */
export const storePrice = (id: string): number => FREE.storePrice[getStampDef(id).rarity];
