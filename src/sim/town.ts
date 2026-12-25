import { mulberry32 } from './rng';
import type { PlannedFind } from './home';
import { hashSeed, type StampEffect } from './stamps';
import type { Life } from './storyslot';
import type { Vec3 } from './types';

/**
 * Town life: what there is to do in a story besides its conversations and its mail. Things (found, fished up, made,
 * given), the bench and the stove, the room over the post office, casting the Hook into the canal, and a stray that takes
 * its time. Pure rules on a `Life` (saved with the story's slot); the story engine and `storyworld.ts` call them.
 * What exists in a story is written in `story/<id>/life.json`.
 */

/** `mat`: for making and cooking. `lost`: somebody's, or yours to keep. `gift`: made to be given (or kept). `thing`: only for the room. */
export type ThingKind = 'mat' | 'lost' | 'gift' | 'thing';
export type Place = 'floor' | 'wall' | 'shelf';
export interface Thing {
  /** Not yours to show about (the mail): offered last, and nobody is said to be curious about it. */
  aside?: boolean;
  id: string; name: string; icon: string; kind: ThingKind;
  /** What you see when you look at it: never what to do with it. */
  about?: string;
  /** Made at the bench from these. */
  from?: Record<string, number>;
  /** Only once you hold (or held) this can you think of making it. */
  after?: string;
  /** Where in the room it goes; without one it stays in the bag. */
  place?: Place;
  /** Its model (render/townthings.ts), when that is not its id. */
  model?: string;
}
export interface Dish { id: string; name: string; icon: string; about: string; from: Record<string, number>; /** Known from the first day. */ known?: true }
export interface Build { id: string; name: string; /** A shortcut of the level (testIsland.json) that stands once it is built. */ shortcut?: string }
/** Something lying on the bed of the canal: a cast that lands near it brings it up. */
export interface Sunk { thing: string; days: string[]; at: [number, number]; reach: number }
export interface StrayPlan {
  kind: string;
  /** Where it sits, where it goes when it has had enough of you, and the scene for when it comes to you. */
  sits: [number, number, number, number]; hides: [number, number, number]; near: string;
  /** The days it is about. It dares to come once its scene can play. */
  days: string[];
}
export interface LifePlan {
  things: Thing[]; dishes: Dish[]; builds: Build[]; sunk: Sunk[];
  /** What you can and can't do yourself, on top of a courier of the highest rank. */
  kit: StampEffect[];
  /** What else the canal gives up: thing id to how likely. */
  water: Record<string, number>;
  /** The way in at home, and the places in the room in the order they fill. */
  door: [number, number, number];
  slots: { id: string; kind: Place; at: [number, number, number]; face: number }[];
  stray?: StrayPlan;
  /** What lies about town each morning: how many, and thing id to how likely. */
  finds: { count: number; kinds: Record<string, number> };
  /** What there is to do here, in the order it is suggested. Each is ticked off once it has been done. */
  tries?: Try[];
}
/** Something to try. `done` and `after`: `cast`, `lost`, `show`, `make`, `place`, `put`, `invite`, `supper`, `friend`, `fact:<id>`, `dish:<id>`, `had:<id>`, `build:<how its id begins>` or `big:<id>`. */
export interface Try { id: string; icon: string; text: string; how: string; done: string; after?: string; /** Only on these days. */ days?: string[]; at?: [number, number] }

/** The invitation you write yourself: carried and handed over like any other thing. */
export const INVITE = 'invite';

/** What lies about this morning: on walkable ground in the Harbour and Old Town, at least one of every kind first. */
export function dayFinds(p: LifePlan, seed: number, spots: readonly (readonly number[])[]): PlannedFind[] {
  const rng = mulberry32(seed), pool = spots.filter((q) => Math.abs(q[0]!) < 45 && q[2]! > -95 && q[2]! < 44).map((q) => [...q]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  const kinds = Object.entries(p.finds.kinds), total = kinds.reduce((n, [, w]) => n + w, 0);
  return pool.slice(0, p.finds.count).map((q, id) => {
    let r = rng() * total, kind = kinds[0]![0];
    if (id < kinds.length) kind = kinds[id]![0];
    else for (const [k, w] of kinds) { r -= w; if (r <= 0) { kind = k; break; } }
    const a = rng() * Math.PI * 2;
    return { id, kind, pos: [q[0]! + Math.cos(a) * 1.4, q[1]!, q[2]! + Math.sin(a) * 1.4] };
  });
}

// ---- The bag, the bench and the stove -------------------------------------------------------------------

export const thingOf = (p: LifePlan, id: string): Thing | undefined => p.things.find((t) => t.id === id);
export const dishOf = (p: LifePlan, id: string): Dish | undefined => p.dishes.find((d) => d.id === id);
export const has = (l: Life, id: string, n = 1): boolean => (l.bag[id] ?? 0) >= n;
export function give(l: Life, id: string, n = 1): void {
  l.bag[id] = (l.bag[id] ?? 0) + n;
  if (!l.had.includes(id)) l.had.push(id);
}
export function take(l: Life, id: string, n = 1): void {
  const left = (l.bag[id] ?? 0) - n;
  if (left > 0) l.bag[id] = left; else delete l.bag[id];
}
export const affords = (l: Life, from: Readonly<Record<string, number>>): boolean => Object.entries(from).every(([id, n]) => has(l, id, n));
const pay = (l: Life, from: Readonly<Record<string, number>>): void => { for (const [id, n] of Object.entries(from)) take(l, id, n); };

/** What the bench can make, as far as you can think of it. */
export const recipes = (p: LifePlan, l: Life): Thing[] => p.things.filter((t) => t.from && (!t.after || l.had.includes(t.after)));
export function make(p: LifePlan, l: Life, id: string): boolean {
  const t = recipes(p, l).find((x) => x.id === id);
  if (!t?.from || !affords(l, t.from)) return false;
  pay(l, t.from);
  give(l, id);
  return true;
}
export const dishes = (p: LifePlan, l: Life): Dish[] => p.dishes.filter((d) => d.known || l.dishes.includes(d.id));
/** Put something on the stove for tonight. What was there goes back in the cupboard. */
export function cook(p: LifePlan, l: Life, id: string): boolean {
  const d = dishes(p, l).find((x) => x.id === id);
  if (!d || l.dish === id) return false;
  const was = l.dish ? dishOf(p, l.dish) : undefined, bag = { ...l.bag };
  if (was) for (const [k, n] of Object.entries(was.from)) l.bag[k] = (l.bag[k] ?? 0) + n;
  if (!affords(l, d.from)) { l.bag = bag; return false; }
  pay(l, d.from);
  l.dish = id;
  return true;
}
/** One invitation at a time, and none while somebody is coming already. */
export const canInvite = (l: Life): boolean => !l.guest && !has(l, INVITE);
export function writeInvite(l: Life): boolean {
  if (!canInvite(l)) return false;
  l.bag[INVITE] = 1;
  return true;
}

// ---- The room -------------------------------------------------------------------------------------------

export const slotFor = (p: LifePlan, l: Life, id: string): string | undefined => {
  const t = thingOf(p, id);
  return t?.place && p.slots.find((s) => s.kind === t.place && !l.room[s.id])?.id;
};
export function put(p: LifePlan, l: Life, id: string): boolean {
  const slot = has(l, id) ? slotFor(p, l, id) : undefined;
  if (!slot) return false;
  take(l, id);
  l.room[slot] = id;
  return true;
}
export function pickUp(l: Life, slot: string): boolean {
  const id = l.room[slot];
  if (!id) return false;
  delete l.room[slot];
  l.bag[id] = (l.bag[id] ?? 0) + 1;
  return true;
}
export const inRoom = (l: Life, id: string): boolean => Object.values(l.room).includes(id);

/** What you could show or give somebody: lost things, gifts and the invitation, the newest first. Each only once to a person. */
export const showable = (p: LifePlan, l: Life, npc: string): string[] =>
  Object.keys(l.bag).filter((id) => (id === INVITE || ['lost', 'gift'].includes(thingOf(p, id)?.kind ?? '')) && (id === INVITE || !l.shown.includes(`${npc}:${id}`))).reverse()
    .sort((a, b) => Number(Boolean(thingOf(p, a)?.aside)) - Number(Boolean(thingOf(p, b)?.aside)));

/** A slot that fits the story as it is written now. */
export function fitLife(p: LifePlan, l: Life, mail: readonly string[]): Life {
  const known = (id: string) => id === INVITE || Boolean(thingOf(p, id));
  const guest = l.guest, dish = l.dish && dishOf(p, l.dish) ? l.dish : undefined;
  return {
    bag: Object.fromEntries(Object.entries(l.bag).filter(([id]) => known(id))), had: l.had.filter(known),
    built: l.built.filter((id) => p.builds.some((b) => b.id === id)), laid: l.laid.filter((id) => p.builds.some((b) => b.id === id)),
    posted: l.posted.filter((id) => mail.includes(id)), late: l.late.filter((id) => mail.includes(id)),
    room: Object.fromEntries(Object.entries(l.room).filter(([slot, id]) => known(id) && p.slots.some((s) => s.id === slot && s.kind === thingOf(p, id)?.place))),
    dishes: l.dishes.filter((id) => dishOf(p, id)), shown: [...l.shown], casts: l.casts, ...(guest ? { guest } : {}), ...(dish ? { dish } : {}),
  };
}

/** Overnight: what was paid for stands, and the table is cleared. `mail`: what should have gone out by today. */
export function nightLife(l: Life, mail: readonly string[]): void {
  l.built = [...new Set([...l.built, ...l.laid])];
  l.laid = [];
  l.late = mail.filter((id) => !l.posted.includes(id));
  delete l.guest;
  delete l.dish;
}

// ---- Casting the Hook into the water -------------------------------------------------------------------

/** Where a cast can land (m from the edge, the nearest that is water), how long a bite takes and lasts (s). */
export const CAST = { far: [5, 4, 3], in: 0.6, wait: [1.8, 4.6], bite: 1.0, still: 0.8, height: 2.2 } as const;
export interface Water { x0: number; x1: number; z0: number; z1: number; y: number; /** Is there something to stand on over it here? */ dry: (x: number, z: number) => boolean }
/** Where the Hook would land from here: undefined when there is no water that way. */
export function castAt(w: Water, pos: Vec3, facing: number, feet: number): { x: number; y: number; z: number } | undefined {
  if (feet - w.y > CAST.height) return undefined;
  for (const d of CAST.far) {
    const x = pos.x + Math.sin(facing) * d, z = pos.z + Math.cos(facing) * d;
    if (x > w.x0 && x < w.x1 && z > w.z0 + CAST.in && z < w.z1 - CAST.in && !w.dry(x, z)) return { x, y: w.y + 0.08, z };
  }
  return undefined;
}

/** Dusk is where a town day waits for you to go to bed; from `evening` on somebody can come to supper. */
export const DUSK = 0.92, EVENING = 0.72;

export interface Line { x: number; y: number; z: number; /** Ticks in the water, and when it bites. */ t: number; at: number; tries: number }
export const newLine = (seed: number, l: Life, to: { x: number; y: number; z: number }, rate: number): Line => ({ ...to, t: 0, at: biteAt(seed, l, 0, rate), tries: 0 });
const biteAt = (seed: number, l: Life, tries: number, rate: number): number =>
  Math.round((CAST.wait[0] + mulberry32(hashSeed(seed, 0xf15b, l.casts, tries))() * (CAST.wait[1] - CAST.wait[0])) * rate);
export const biting = (q: Line, rate: number): boolean => q.t >= q.at && q.t < q.at + CAST.bite * rate;
/** One tick of a line in the water. A bite that nobody answers lets go, and there will be another. */
export function drift(q: Line, seed: number, l: Life, rate: number): Line {
  if (q.t < q.at + CAST.bite * rate) return { ...q, t: q.t + 1 };
  return { ...q, t: 0, tries: q.tries + 1, at: biteAt(seed, l, q.tries + 1, rate) };
}
/** What is on the Hook: whatever lies under it, else what the canal has to spare. */
export function haul(p: LifePlan, l: Life, day: string, seed: number, at: { x: number; z: number }): string {
  const s = sunkNear(p, l, day, at);
  if (s) return s.thing;
  const all = Object.entries(p.water).filter(([id]) => thingOf(p, id)?.kind === 'mat' || !l.had.includes(id));
  let r = mulberry32(hashSeed(seed, 0xca7c, l.casts))() * all.reduce((n, [, w]) => n + w, 0);
  for (const [id, w] of all) { r -= w; if (r <= 0) return id; }
  return all[0]![0];
}
export const sunkNow = (p: LifePlan, l: Life, day: string): Sunk[] => p.sunk.filter((s) => s.days.includes(day) && !l.had.includes(s.thing));
const sunkNear = (p: LifePlan, l: Life, day: string, at: { x: number; z: number }): Sunk | undefined =>
  sunkNow(p, l, day).filter((s) => Math.hypot(s.at[0] - at.x, s.at[1] - at.z) <= s.reach)[0];

// ---- The stray -----------------------------------------------------------------------------------------

/** How close you may come (m): at a run, on foot, and standing still; how long it stays away and makes up its mind (s). */
export const STRAY = { run: 9, walk: 5, still: 0.6, watch: 8, think: 3.5, fish: 1.2, walkSpeed: 1.4, runSpeed: 6.5, near: 1.5 } as const;
export interface Stray { x: number; y: number; z: number; yaw: number; /** `up`: the way to it is over (it has come to you). */ mood: 'sit' | 'flee' | 'come' | 'up'; /** Ticks in this mood. */ t: number; moving: boolean }
export const newStray = (s: StrayPlan): Stray => ({ x: s.sits[0], y: s.sits[1], z: s.sits[2], yaw: s.sits[3], mood: 'sit', t: 0, moving: false });
const toward = (q: Stray, x: number, z: number, step: number): Stray => {
  const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz);
  if (d <= step) return { ...q, x, z, moving: false };
  return { ...q, x: q.x + (dx / d) * step, z: q.z + (dz / d) * step, yaw: Math.atan2(dx, dz), moving: true };
};
/** Where it goes when you come too close: whichever of its two places is further from you. It never leaves the street. */
const refuge = (s: StrayPlan, you: { x: number; z: number }) => (Math.hypot(you.x - s.sits[0], you.z - s.sits[2]) > Math.hypot(you.x - s.hides[0], you.z - s.hides[2]) ? s.sits : s.hides);
/** One tick of it. It wants to be left alone; stand still long enough (a fish helps), on a day it dares, and it comes by itself. */
export function strayStep(s: StrayPlan, q: Stray, you: { x: number; z: number; speed: number; fish: boolean }, dares: boolean, dt: number): Stray {
  const rate = 1 / dt, d = Math.hypot(you.x - q.x, you.z - q.z), n: Stray = { ...q, t: q.t + 1, moving: false };
  const to = (mood: Stray['mood']): Stray => ({ ...n, mood, t: 0 });
  const calm = you.speed < STRAY.still;
  if (q.mood === 'sit' || q.mood === 'come') {
    if (!calm && d < (you.speed > 3 ? STRAY.run : STRAY.walk) - (you.fish ? 2 : 0)) return to('flee');
  }
  switch (q.mood) {
    case 'sit': {
      const look = d < STRAY.watch ? { ...n, yaw: Math.atan2(you.x - q.x, you.z - q.z) } : n;
      // It counts only the time you stand still near it.
      if (!calm || d > STRAY.watch) return { ...look, t: 0 };
      return dares && look.t > (you.fish ? STRAY.fish : STRAY.think) * rate ? { ...look, mood: 'come', t: 0 } : look;
    }
    case 'come': return d <= STRAY.near ? to('up') : toward(n, you.x, you.z, STRAY.walkSpeed * dt);
    case 'flee': { const to_ = refuge(s, you), m = toward(n, to_[0], to_[2], STRAY.runSpeed * dt); return m.moving ? m : { ...m, mood: 'sit', t: 0 }; }
    case 'up': return { ...n, yaw: Math.atan2(you.x - q.x, you.z - q.z) };
  }
}
