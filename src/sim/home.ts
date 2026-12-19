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
}

export const emptyHome = (): HomeState => ({ mats: {}, owned: {}, placed: {}, bonds: {}, evening: '', points: 0, snacks: [] });

// ---- finds and gifts (the day) ----------------------------------------------------------------------------------

/** A find waiting somewhere in the world today. */
export interface PlannedFind { id: number; kind: string; pos: [number, number, number] }

const weightAt = (m: MaterialDef, district: string): number => m.at?.[district] ?? m.at?._ ?? 1;

/** Today's route finds: a seeded pick of the parcel spots (walkable ground), by district. Its own random stream. */
export function planFinds(seed: number, spots: readonly (readonly number[])[], count: number = HOME.findsPerDay): PlannedFind[] {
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
  return out;
}

/** A thank-you gift for a delivery: a seeded roll on the parcel, only for 2+ stars. */
export function giftFor(seed: number, parcelUid: number, stars: number): string | null {
  if (stars < 2) return null;
  const rng = mulberry32(hashSeed(seed, 0x91f7 + parcelUid));
  if (rng() >= HOME.giftChance) return null;
  const gifts = MATERIALS.filter((m) => m.kind === 'gift');
  return gifts[Math.floor(rng() * gifts.length)]!.id;
}

export const FIND_REACH = 1.9;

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

/** Starts the evening if it is a new one (a new evening refills the points); the same evening keeps what is left. */
export function beginEvening(h: HomeState, key: string): void {
  if (h.evening === key) return;
  h.evening = key; h.points = pointsFor(h);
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

export const bondLevel = (points: number): number => Math.min(HOME.bond.maxLevel, Math.floor(points / HOME.bond.perLevel));
export const bondOf = (h: HomeState, kind: string): number => bondLevel(h.bonds[kind] ?? 0);
/** Walking speed bonus a pet's bond gives (small, and tops out). */
export const bondSpeed = (level: number): number => 1 + HOME.bond.speedPerLevel * Math.max(0, Math.min(HOME.bond.maxLevel, level));

export function care(h: HomeState, kind: string, actionId: string, courier: string): Action {
  const a = CARE.find((c) => c.id === actionId);
  if (!a) return { ok: false, note: 'No such thing.' };
  const before = h.bonds[kind] ?? 0;
  if (bondLevel(before) >= HOME.bond.maxLevel && before >= HOME.bond.maxLevel * HOME.bond.perLevel) return { ok: false, note: 'They could not be happier.' };
  if (!spend(h)) return { ok: false, note: 'No evening left for it.' };
  const bonus = (HOME.bond.courierBonus as Record<string, number>)[courier] ?? 1;
  h.bonds[kind] = Math.min(HOME.bond.maxLevel * HOME.bond.perLevel, before + a.gain * bonus);
  const up = bondLevel(h.bonds[kind]!) > bondLevel(before);
  return { ok: true, note: up ? 'Their bond grew!' : 'They love it.' };
}

export const eveningKey = (run: { seed: number; day: number }): string => `${run.seed}:${run.day}`;

/** Bond level per owned pet kind, for the day's plan. */
export const bondLevels = (h: HomeState, kinds: readonly string[]): Record<string, number> => Object.fromEntries(kinds.map((k) => [k, bondOf(h, k)]).filter(([, v]) => (v as number) > 0));

