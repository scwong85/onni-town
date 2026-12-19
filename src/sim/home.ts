/**
 * The evening at home (prototype). Pure data and rules: no Three.js, no DOM, no Math.random.
 *
 * During the day you collect small things (route finds in the world, thank-you gifts from recipients). In the evening
 * you spend a few "evening points": cook them into Snacks, craft furniture for the house, or care for a pet (its bond
 * grows, and a bonded pet walks a little faster). Skipping costs nothing. Nothing decays.
 */
import data from '../data/home.json';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';
import { districtAt } from './level';

export interface MaterialDef { id: string; name: string; icon: string; kind: 'find' | 'gift'; at?: Record<string, number> }
export interface SlotDef { id: string; kind: 'floor' | 'wall' | 'shelf'; label: string; /** M27: where it is in the 3D room (m) and which way a piece there faces (rad from +z). */ at: [number, number, number]; face: number }
export interface FurnitureDef { id: string; name: string; icon: string; kind: SlotDef['kind']; cost: Record<string, number>; blurb: string }
export interface KitchenDef { id: string; name: string; icon: string; snack: string; cost: Record<string, number>; blurb: string }
export interface CareDef { id: string; name: string; icon: string; gain: number; blurb: string }

export const MATERIALS = data.materials as unknown as MaterialDef[];
export const SLOTS = data.slots as unknown as SlotDef[];
export const FURNITURE = data.furniture as unknown as FurnitureDef[];
export const KITCHEN = data.kitchen as unknown as KitchenDef[];
export const CARE = data.care as unknown as CareDef[];
export const HOME = data as typeof data;
export const getMaterial = (id: string): MaterialDef | undefined => MATERIALS.find((m) => m.id === id);
export const getFurniture = (id: string): FurnitureDef | undefined => FURNITURE.find((f) => f.id === id);

/** Kept in the save (v21). */
export interface HomeState {
  /** Materials in the bag. */
  mats: Record<string, number>;
  /** Furniture crafted (a count each). */
  owned: Record<string, number>;
  /** Slot id -> furniture id. */
  placed: Record<string, string>;
  /** Pet kind -> bond points. */
  bonds: Record<string, number>;
  /** The evening the points belong to, and how many are left. */
  evening: string;
  points: number;
  /** Free play's pockets (v22, M27): Snacks cooked at home that come along on the next free-play days. */
  snacks: string[];
  /** This evening's cares so far (v23, M27): `kind:care`; only the first of each counts. */
  cared: string[];
  /** The project you are gathering for (v23, M27 step 6): a furniture or recipe id, or '' for none. */
  pinned: string;
}

export const emptyHome = (): HomeState => ({ mats: {}, owned: {}, placed: {}, bonds: {}, evening: '', points: 0, snacks: [], cared: [], pinned: '' });

// ---- finds and gifts (the day) ----------------------------------------------------------------------------------

/** A find waiting somewhere in the world today. */
export interface PlannedFind { id: number; kind: string; pos: [number, number, number] }

const weightAt = (m: MaterialDef, district: string): number => m.at?.[district] ?? m.at?._ ?? 1;

/** Today's route finds: a seeded pick of the parcel spots (walkable ground), by district. Its own random stream. */
export function planFinds(seed: number, spots: readonly (readonly number[])[], count: number = HOME.findsPerDay, want?: string): PlannedFind[] {
  const rng = mulberry32(hashSeed(seed, 0xf1d5));
  const pool = spots.map((s) => [...s]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  const finds = MATERIALS.filter((m) => m.kind === 'find');
  const out: PlannedFind[] = [];
  for (const p of pool.slice(0, count)) {
    const d = districtAt(p[0]!, p[2]!);
    const total = finds.reduce((a, m) => a + weightAt(m, d), 0);
    let r = rng() * total, pick = finds[0]!;
    for (const m of finds) { r -= weightAt(m, d); if (r <= 0) { pick = m; break; } }
    // A little off the spot, so a find does not sit where a parcel is dropped.
    const a = rng() * Math.PI * 2;
    out.push({ id: out.length, kind: pick.id, pos: [p[0]! + Math.cos(a) * 1.6, p[1]!, p[2]! + Math.sin(a) * 1.6] });
  }
  // M28: a pet's fetch wish is always on the day: if the scatter has none of it, the find where it is likeliest turns into it.
  const w = want ? getMaterial(want) : undefined;
  if (w?.kind === 'find' && out.length && !out.some((f) => f.kind === w.id)) {
    let best = out[0]!;
    for (const f of out) if (weightAt(w, districtAt(f.pos[0], f.pos[2])) > weightAt(w, districtAt(best.pos[0], best.pos[2]))) best = f;
    best.kind = w.id;
  }
  return out;
}

/** A thank-you gift for a delivery: a seeded roll on the parcel, only for 2+ stars. `sure` (M27 step 6: one of the
 * day's known gift-givers) skips the roll. */
export function giftFor(seed: number, parcelUid: number, stars: number, sure = false, wished?: string): string | null {
  if (stars < 2) return null;
  const rng = mulberry32(hashSeed(seed, 0x91f7 + parcelUid));
  if (rng() >= HOME.giftChance && !sure) return null;
  // M28: a gift-giver gives what a pet wished for tonight, if it is a gift.
  if (sure && wished && getMaterial(wished)?.kind === 'gift') return wished;
  const gifts = MATERIALS.filter((m) => m.kind === 'gift');
  return gifts[Math.floor(rng() * gifts.length)]!.id;
}

export const FIND_REACH = 1.9;

/** M27 step 6: today's known gift-givers: 2-3 of the day's recipients (the dawn mail and the first of the stream) who
 * always say thank you with a gift for a 2-star delivery. Seeded; in the order the mail names them. */
export function pickGiftGivers(seed: number, recipients: readonly string[]): string[] {
  const rng = mulberry32(hashSeed(seed, 0x9179));
  const pool = [...new Set(recipients)];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  return pool.slice(0, 2 + (rng() < 0.5 ? 1 : 0));
}

/** M27 step 6: a pinned project (furniture or recipe): its name and cost, or undefined. */
export function pinnedProject(id: string): { id: string; name: string; icon: string; cost: Readonly<Record<string, number>> } | undefined {
  const f = getFurniture(id) ?? KITCHEN.find((k) => k.id === id);
  return f ? { id: f.id, name: f.name, icon: f.icon, cost: f.cost } : undefined;
}
/** What a pinned project still needs, given the bag (and today's gatherings): material id to [have, need]. */
export function stillNeeds(id: string, have: Readonly<Record<string, number>>): [string, number, number][] {
  const p = pinnedProject(id);
  return p ? Object.entries(p.cost).map(([k, n]) => [k, Math.min(n, have[k] ?? 0), n] as [string, number, number]) : [];
}

/** M27: what a finished round sends home: a few seeded materials (finds and gifts alike), more for a win. */
export function souvenirs(seed: number, won: boolean): string[] {
  const rng = mulberry32(hashSeed(seed, 0x50fe));
  const [lo, hi] = HOME.souvenirs.count as [number, number];
  const n = lo + Math.floor(rng() * (hi - lo + 1)) + (won ? HOME.souvenirs.win : 0);
  return Array.from({ length: n }, () => MATERIALS[Math.floor(rng() * MATERIALS.length)]!.id);
}

// ---- the bag ----------------------------------------------------------------------------------------------------

export function addMaterials(h: HomeState, kinds: readonly string[]): void {
  for (const k of kinds) if (getMaterial(k)) h.mats[k] = (h.mats[k] ?? 0) + 1;
}
export const canPay = (h: HomeState, cost: Readonly<Record<string, number>>): boolean => Object.entries(cost).every(([k, n]) => (h.mats[k] ?? 0) >= n);
const pay = (h: HomeState, cost: Readonly<Record<string, number>>): void => { for (const [k, n] of Object.entries(cost)) { h.mats[k] = (h.mats[k] ?? 0) - n; if (h.mats[k] === 0) delete h.mats[k]; } };
export const bagCount = (h: HomeState): number => Object.values(h.mats).reduce((a, b) => a + b, 0);

// ---- the evening -------------------------------------------------------------------------------------------------

export const piecesPlaced = (h: HomeState): number => Object.keys(h.placed).length;
/** Evening points a night gives: 3, one more at 4 pieces in the room and one more at 7. */
export const pointsFor = (h: HomeState): number => HOME.points.base + HOME.points.perPieces.filter((n) => piecesPlaced(h) >= n).length;

/** Starts the evening if it is a new one (a new evening refills the points and the cares, and the pets greet you at
 * the door with a free cuddle); the same evening keeps what is left. Returns the pets that greeted you. */
export function beginEvening(h: HomeState, key: string, pets: readonly string[] = []): string[] {
  if (h.evening === key) return [];
  h.evening = key; h.points = pointsFor(h); h.cared = [];
  const greeted = [...new Set(pets)].filter((k) => (h.bonds[k] ?? 0) < MAX_BOND);
  for (const k of greeted) h.bonds[k] = Math.min(MAX_BOND, (h.bonds[k] ?? 0) + HOME.bond.greet);
  return greeted;
}

export type Action = { ok: true; note: string } | { ok: false; note: string };
const spend = (h: HomeState): boolean => { if (h.points < 1) return false; h.points -= 1; return true; };

/** Cook a Snack into the run's pockets. `pockets` is how many the courier can carry. */
export function cook(h: HomeState, id: string, snacks: string[], pockets: number): Action {
  const r = KITCHEN.find((k) => k.id === id);
  if (!r) return { ok: false, note: 'No such recipe.' };
  if (snacks.length >= pockets) return { ok: false, note: 'Your pockets are full.' };
  if (!canPay(h, r.cost)) return { ok: false, note: 'You are missing something.' };
  if (!spend(h)) return { ok: false, note: 'No evening left for it.' };
  pay(h, r.cost); snacks.push(r.snack);
  return { ok: true, note: `${r.name} is in your pocket.` };
}

/** Make a piece of furniture. In the evening it costs an evening point; from the title screen (`free`) only the materials. */
export function craft(h: HomeState, id: string, free = false): Action {
  const f = getFurniture(id);
  if (!f) return { ok: false, note: 'No such thing.' };
  if (!canPay(h, f.cost)) return { ok: false, note: 'You are missing something.' };
  if (!free && !spend(h)) return { ok: false, note: 'No evening left for it.' };
  pay(h, f.cost); h.owned[id] = (h.owned[id] ?? 0) + 1;
  return { ok: true, note: `Made a ${f.name}.` };
}

const placedOf = (h: HomeState, id: string): number => Object.values(h.placed).filter((x) => x === id).length;
export const spare = (h: HomeState, id: string): number => (h.owned[id] ?? 0) - placedOf(h, id);

/** Put a piece in a slot (free, and any time): it must fit the slot and you must have a spare one. */
export function place(h: HomeState, slot: string, id: string): Action {
  const s = SLOTS.find((x) => x.id === slot), f = getFurniture(id);
  if (!s || !f) return { ok: false, note: 'No such place.' };
  if (f.kind !== s.kind) return { ok: false, note: `That belongs on the ${f.kind}.` };
  if (h.placed[slot] === id) return { ok: true, note: 'Already there.' };
  const had = h.placed[slot];
  delete h.placed[slot];
  if (spare(h, id) < 1) { if (had) h.placed[slot] = had; return { ok: false, note: 'You have none spare.' }; }
  h.placed[slot] = id;
  return { ok: true, note: `${f.name} is in.` };
}
export function clear(h: HomeState, slot: string): void { delete h.placed[slot]; }

// ---- pets --------------------------------------------------------------------------------------------------------

/** M27 step 5: the long bond. Points needed for each level (10, each a little dearer). */
export const BOND_LEVELS: readonly number[] = HOME.bond.levels;
export const MAX_LEVEL = BOND_LEVELS.length;
export const MAX_BOND = BOND_LEVELS[MAX_LEVEL - 1]!;
export const bondLevel = (points: number): number => BOND_LEVELS.filter((n) => points >= n).length;
export const bondOf = (h: HomeState, kind: string): number => bondLevel(h.bonds[kind] ?? 0);
/** How far into its level a bond is: points into this level and the points the next one needs (0 at the top). */
export function bondProgress(points: number): { level: number; into: number; need: number } {
  const level = bondLevel(points);
  const from = level ? BOND_LEVELS[level - 1]! : 0, to = BOND_LEVELS[level];
  return { level, into: points - from, need: to === undefined ? 0 : to - from };
}
/** Walking speed bonus a pet's bond gives (small, and tops out early). */
export const bondSpeed = (level: number): number => 1 + HOME.bond.speedPerLevel * Math.max(0, Math.min(HOME.bond.speedCap, level));
export interface BondUnlock { level: number; key: string; text: string }
export const BOND_UNLOCKS = HOME.bond.unlocks as BondUnlock[];
/** Whether a bond level has an unlock (by key: trick, bandana, sniff, tag, friends). */
export const bondHas = (level: number, key: string): boolean => BOND_UNLOCKS.some((u) => u.key === key && level >= u.level);
/** The next thing a bond level unlocks, if any. */
export const nextUnlock = (level: number): BondUnlock | undefined => BOND_UNLOCKS.find((u) => u.level > level);

const hashText = (s: string): number => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
/** A pet's wish tonight (one of the cares), seeded by the evening and the pet. */
export const wishOf = (h: HomeState, kind: string): string => CARE[hashText(`${h.evening}|${kind}`) % CARE.length]!.id;
/** M28 fetch wishes: tonight one pet at home wishes for a thing from the day (a find or a gift, from its `fetch` list).
 * Seeded from the day number, so the morning card and the evening agree. `where`: the district it is likeliest in ('' for a gift). */
export interface FetchWish { pet: string; mat: string; where: string }
const FETCH = HOME.fetch as unknown as Record<string, string[] | undefined>;
export function fetchWish(day: number, pets: readonly string[]): FetchWish | null {
  const can = pets.filter((k) => FETCH[k]?.length);
  if (!can.length || day < 1) return null;
  const pet = can[hashText(`fetch|${day}`) % can.length]!;
  const list = FETCH[pet]!;
  const mat = list[hashText(`fetch|${day}|${pet}`) % list.length]!;
  const m = getMaterial(mat);
  const where = m?.kind === 'find' ? Object.entries(m.at ?? {}).filter(([d]) => d !== '_').sort((x, y) => y[1] - x[1])[0]?.[0] ?? '' : '';
  return { pet, mat, where };
}
/** Tonight's fetch wish, from the evening key (free play's `free:<day>`; none on the title screen). */
export const fetchTonight = (h: HomeState, pets: readonly string[]): FetchWish | null =>
  h.evening.startsWith('free:') ? fetchWish(Number(h.evening.slice(5)), pets) : null;
/** Give a pet the thing it wished for: uses one from the bag, pays the big bonus once, costs no evening point. */
export function give(h: HomeState, kind: string, pets: readonly string[], courier: string): Action {
  const w = fetchTonight(h, pets);
  if (!w || w.pet !== kind) return { ok: false, note: 'They are not wishing for anything tonight.' };
  if (caredTonight(h, kind, 'give')) return { ok: false, note: 'They already have it.' };
  if (!(h.mats[w.mat]! > 0)) return { ok: false, note: `No ${getMaterial(w.mat)?.name.toLowerCase() ?? w.mat} in the bag.` };
  h.mats[w.mat] = h.mats[w.mat]! - 1;
  if (h.mats[w.mat] === 0) delete h.mats[w.mat];
  h.cared.push(`${kind}:give`);
  const before = h.bonds[kind] ?? 0;
  h.bonds[kind] = Math.min(MAX_BOND, before + HOME.bond.fetchBonus * ((HOME.bond.courierBonus as Record<string, number>)[courier] ?? 1));
  const up = bondLevel(h.bonds[kind]!) > bondLevel(before);
  const got = up ? nextUnlock(bondLevel(before)) : undefined;
  return { ok: true, note: `Just what they wished for!${up ? ` Their bond grew to ♥${bondLevel(h.bonds[kind]!)}!${got && got.level === bondLevel(h.bonds[kind]!) ? ` ${got.text}` : ''}` : ''}` };
}
/** Whether a care was already given tonight (only the first of each kind counts). */
export const caredTonight = (h: HomeState, kind: string, actionId: string): boolean => h.cared.includes(`${kind}:${actionId}`);

/** Tonight's care wish for a pet, or '' when it wishes for a thing from the day instead (M28: one wish a pet). */
export const careWish = (h: HomeState, kind: string, pets: readonly string[] = []): string => (fetchTonight(h, pets)?.pet === kind ? '' : wishOf(h, kind));

export function care(h: HomeState, kind: string, actionId: string, courier: string, pets: readonly string[] = []): Action {
  const a = CARE.find((c) => c.id === actionId);
  if (!a) return { ok: false, note: 'No such thing.' };
  const before = h.bonds[kind] ?? 0;
  if (before >= MAX_BOND) return { ok: false, note: 'They could not be happier.' };
  if (caredTonight(h, kind, actionId)) return { ok: false, note: 'Already done tonight: try something else.' };
  if (!spend(h)) return { ok: false, note: 'No evening left for it.' };
  const bonus = (HOME.bond.courierBonus as Record<string, number>)[courier] ?? 1;
  const wished = careWish(h, kind, pets) === actionId;
  h.cared.push(`${kind}:${actionId}`);
  h.bonds[kind] = Math.min(MAX_BOND, before + (a.gain + (wished ? HOME.bond.wishBonus : 0)) * bonus);
  const up = bondLevel(h.bonds[kind]!) > bondLevel(before);
  const got = up ? nextUnlock(bondLevel(before)) : undefined;
  const wishNote = wished ? 'Just what they wished for! ' : '';
  return { ok: true, note: up ? `${wishNote}Their bond grew to ♥${bondLevel(h.bonds[kind]!)}!${got && got.level === bondLevel(h.bonds[kind]!) ? ` ${got.text}` : ''}` : wishNote ? wishNote.trim() : 'They love it.' };
}

/** v23: the old 5-level bond (3 points a level, 15 at most) on the new scale, keeping each pet's level. */
export function rescaleBond(old: number): number {
  const lv = Math.min(5, Math.floor(old / 3));
  const from = lv ? BOND_LEVELS[lv - 1]! : 0, to = BOND_LEVELS[lv]!;
  return Math.min(to - 1, from + (old - lv * 3));
}

export const eveningKey = (run: { seed: number; day: number }): string => `${run.seed}:${run.day}`;

/** Bond level per owned pet kind, for the day's plan. */
export const bondLevels = (h: HomeState, kinds: readonly string[]): Record<string, number> => Object.fromEntries(kinds.map((k) => [k, bondOf(h, k)]).filter(([, v]) => (v as number) > 0));

