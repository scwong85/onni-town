/**
 * F2 free play: the persistent Stamp book and the couriers you hire.
 *
 * You are always yourself (your rank, gear, pets, looks). Each courier you hire brings their kit verb (their
 * signature, never a subclass) and opens their Stamps for your choices. The book holds Stamps by pages, like a round's,
 * and the pages grow the longer you play (every few deliveries, and Bookbindings you buy). Pure data and rules: no
 * Three.js, no DOM, no Math.random.
 */
import { courierDefs, festivalDefs } from './round';
import { mulberry32 } from './rng';
import {
  baseId, bookPages, drawStamps, hashSeed, perksFor, getStampDef, isLocked, keepsakeDefs, pageCost, stampDefs, upgradable, usable, type Perks, type StampDef,
} from './stamps';

export interface FreeBook {
  /** Couriers hired, in the order hired. */
  couriers: string[];
  /** Stamps in the book (not the signatures: those come with the courier). */
  stamps: string[];
  /** Bookbindings bought (each adds pages). */
  bindings: number;
  /** Deliveries made in free play: every `deliveriesPerPage` adds a page. */
  delivered: number;
  /** Every Stamp (base id) ever held in the book: the collection to complete. */
  collected: string[];
}

export const emptyFree = (): FreeBook => ({ couriers: [], stamps: [], bindings: 0, delivered: 0, collected: [] });

export const FREE = {
  startPages: 6,
  /** Pages one Bookbinding adds; what the first costs, and how much dearer each next one is. */
  binding: 2, bindingPrice: 60, bindingStep: 30,
  /** A page for every this many deliveries: grinding pays, with no ceiling. */
  deliveriesPerPage: 8,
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
export const simStamps = (free: Pick<FreeBook, 'couriers' | 'stamps'>): string[] => [...signatureIds(free.couriers), ...free.stamps];

export const freePages = (free: FreeBook, extra = 0): number =>
  FREE.startPages + FREE.binding * free.bindings + Math.floor(free.delivered / FREE.deliveriesPerPage) + extra;
export const pagesUsed = (free: Pick<FreeBook, 'stamps'>): number => bookPages(free.stamps);
export const pagesLeft = (free: FreeBook, extra = 0): number => freePages(free, extra) - pagesUsed(free);

export const bindingPriceFree = (free: FreeBook): number => FREE.bindingPrice + FREE.bindingStep * free.bindings;
/** The price of the next courier (rises with every courier hired). */
export const courierPriceFree = (free: FreeBook): number => FREE.courierPrice + FREE.courierStep * free.couriers.length;
export const hireable = (free: FreeBook): string[] => courierDefs.map((c) => c.id).filter((id) => !free.couriers.includes(id));

/** Stamps free play may offer: a hired courier's own and the general ones, never signatures, skills, keepsakes or legendaries. */
export const inFreePool = (s: StampDef, couriers: readonly string[], unlocked: readonly string[], perks: Perks): boolean =>
  !s.skill && !s.innate && !s.keepsake && s.rarity !== 'legendary' && s.freePlay !== false
  && !(s.effects.length > 0 && s.effects.every((e) => e.stat === 'slots'))
  && (!s.courier || couriers.includes(s.courier)) && !isLocked(s.id, unlocked) && usable(s, perks);

/** What a pick of `id` does to the book: it joins, it upgrades a copy already held, or it pays coins instead. */
export type PickResult =
  | { kind: 'add'; id: string }
  | { kind: 'upgrade'; from: string; to: string }
  | { kind: 'payout'; coins: number };

/**
 * A Stamp you already hold upgrades to its Stamp+ if it can; a Stamp+ or one that does not upgrade pays coins. Stamps from
 * different couriers in one category are different Stamps, so they stack with no limit (the pages are the limit).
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

/**
 * Can an offer of `id` be taken now? A new Stamp needs its pages free; an upgrade needs the extra page a Stamp+ takes;
 * a payout always works.
 */
export function fitsBook(book: readonly string[], pages: number, id: string): boolean {
  const r = resolvePick(book, id);
  if (r.kind === 'payout') return true;
  const used = bookPages(book);
  return r.kind === 'add' ? used + pageCost(id) <= pages : used - pageCost(r.from) + pageCost(r.to) <= pages;
}

/**
 * What picking `id` does with the book's pages in play: the plain result, but a Stamp that would not fit pays coins
 * instead (an offer may hold Stamps with no room, so a full book still has three cards to choose from).
 */
export function pickOutcome(book: readonly string[], pages: number, id: string): PickResult {
  const r = resolvePick(book, id);
  return r.kind === 'payout' || fitsBook(book, pages, id) ? r : { kind: 'payout', coins: FREE.payout[getStampDef(id).rarity] };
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
  // A Keepsake is earned at the bigger milestones: the next one you do not hold (they take no pages and cannot be taken out).
  const keep = hit?.keepsake ? keepsakeDefs.find((k) => !free.stamps.includes(k.id))?.id : undefined;
  return { free: { ...free, collected, ...(keep ? { stamps: [...free.stamps, keep] } : {}) }, coins: hit?.coins ?? 0, ...(keep ? { keepsake: keep } : {}) };
}

/** The evening Stamp store's stock: a few Stamps the book could take (adding or upgrading), the same all evening. */
export function stampStock(free: FreeBook, rank: number, gear: readonly string[], seed: number, n = 4): string[] {
  const perks = perksFor(simStamps(free), rank, gear, true);
  const pool = stampDefs.filter((d) => inFreePool(d, free.couriers, [], perks) && resolvePick(free.stamps, d.id).kind !== 'payout');
  return drawStamps(mulberry32(hashSeed(seed, free.delivered, free.couriers.length, 0x57a3)), pool, n, 1.5);
}
/** What a store Stamp costs, and whether the book has room for it now. */
export const storePrice = (id: string): number => FREE.storePrice[getStampDef(id).rarity];
