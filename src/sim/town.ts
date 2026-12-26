import { mulberry32 } from './rng';
import type { PlannedFind } from './home';
import { hashSeed, type StampEffect } from './stamps';
import type { Answer, Life } from './storyslot';
import { fitLiving, type LivingPlan } from './living';
import type { Flower, Quiz, Score, Wish, WorkKind } from './townwork';
import type { Vec3 } from './types';

/**
 * Town life: what there is to do in a story besides its conversations and its mail. Things (found, fished up, made,
 * given), the bench and the stove, the room over the post office, casting the Hook into the canal, and a stray that takes
 * its time. Pure rules on a `Life` (saved with the story's slot); the story engine and `storyworld.ts` call them.
 * What exists in a story is written in `story/<id>/life.json`.
 */

/** `seed`: for a pot by the door. `mat`: for making and cooking. `lost`: somebody's, or yours to keep. `gift`: made to be given (or kept). `thing`: only for the room. `gear`: made once, and in use from then on. `use`: used up, good until tonight. `jar`: put up for later. */
export type ThingKind = 'mat' | 'lost' | 'gift' | 'thing' | 'seed' | 'fish' | 'bake' | 'drink' | 'flower' | 'crop' | 'gear' | 'use' | 'jar';
export type Drawer = 'mat' | 'gear' | 'day' | 'home' | 'gift' | 'larder';
/** What something does for you every day (or today): small perks added up by `bonus` in living.ts, what the courier can do, and what is there in the morning. */
export interface Help { text: string; perks?: Record<string, number>; effects?: StampEffect[]; daily?: Record<string, number> }
export type Place = 'floor' | 'wall' | 'shelf';
export interface Thing {
  /** Not yours to show about (the mail): offered last, and nobody is said to be curious about it. */
  aside?: boolean;
  id: string; name: string; icon: string; kind: ThingKind;
  /** What it brings in the crate (life without an end). */
  price?: number;
  /** What you see when you look at it: never what to do with it. */
  about?: string;
  /** Made at the bench from these. */
  from?: Record<string, number>;
  /** How many come of it at once; which drawer of the bench it is in; and the skill it takes. */
  makes?: number; group?: Drawer; need?: [string, number];
  /** What it does for you: a tool or something to wear, or a thing for one day. */
  gear?: Help; use?: Help;
  /** How much cosier it makes the room. */
  cosy?: number;
  /** Only once you hold (or held) this can you think of making it. */
  after?: string;
  /** Where in the room it goes; without one it stays in the bag. */
  place?: Place;
  /** Its model (render/townthings.ts), when that is not its id. */
  model?: string;
}
export interface Dish { id: string; name: string; icon: string; about: string; from: Record<string, number>; /** Known from the first day. */ known?: true; /** Known once you have had this. */ after?: string }
export interface Build {
  id: string; name: string; /** A shortcut of the level (testIsland.json) that stands once it is built. */ shortcut?: string;
  /** A project of the whole town (life without an end): what it takes, bit by bit, what it does then, and how many must stand before it. */
  icon?: string; about?: string; text?: string; cost?: Record<string, number>; coins?: number; after?: number; perks?: Record<string, number>; daily?: Record<string, number>;
}
/** Something lying on the bed of the canal: a cast that lands near it brings it up. */
export interface Sunk {
  thing: string; days: string[]; at: [number, number]; reach: number;
  /** It floats, and can be seen; the scene for when it is on the Hook; and only from the day after this scene. */
  bottle?: true; scene?: string; after?: string;
}
/** Something new to do from a day on (docs/plans/L2-town-activities.md). `gives`: what you have in your hands that morning. */
export interface Opening { id: 'letters' | 'bottles' | 'garden' | 'night' | 'work'; day: string; icon: string; name: string; text: string; how: string; gives?: Record<string, number> }
/** What grows in a pot: from which seed, how many nights, and what you pick. */
export interface Plant { id: string; seed: string; name: string; nights: number; /** Seedling, half grown, ripe. */ icons: [string, string, string]; gives: Record<string, number>; /** Garden skill it takes. */ level?: number }
/** What somebody writes back. `about`: their answer to each matter; `ps`: for their paper; `likes` and `thanks`: for what was in the envelope, with what they send. */
export interface Correspondent { paper: string; likes: string; thanks: string; ps: string; sends: Record<string, number>; about: Record<string, string> }
export interface PostPlan { matters: { id: string; name: string; text: string }[]; papers: { id: string; name: string; from?: Record<string, number> }[]; people: Record<string, Correspondent> }
export interface WorkPlan { kind: WorkKind; name: string; /** What you do in it, in a line. */ how: string; gives: Record<Score, Record<string, number>>; /** The scene afterwards. */ then: string }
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
  slots: { id: string; kind: Place; at: [number, number, number]; face: number; /** Only once this work on the house is done (sim/living.ts). */ work?: string }[];
  stray?: StrayPlan;
  /** What lies about town each morning: how many, and thing id to how likely. */
  finds: { count: number; kinds: Record<string, number> };
  opens?: Opening[];
  /** The pots: where they stand, how many, and what can grow. */
  garden?: { at: [number, number, number]; pots: number; plants: Plant[] };
  post?: PostPlan;
  /** The night: how many fireflies, and round which places. */
  night?: { flies: number; round: [number, number, number][] };
  work?: { jobs: WorkPlan[]; flowers: Flower[]; wishes: Wish[]; /** What Lin, Arvo and Henrik ask you, by the kind of work. */ quiz?: Record<string, Quiz[]> };
  /** What there is to do here, in the order it is suggested. Each is ticked off once it has been done. */
  tries?: Try[];
  /** Days without end: skills, coins, hearts and a collection (sim/living.ts). */
  living?: LivingPlan;
}
/** Something to try. `done` and `after`: `wrote`, `plant`, `night`, `worked`, `cast`, `lost`, `show`, `make`, `place`, `put`, `invite`, `supper`, `friend`, `fact:<id>`, `dish:<id>`, `had:<id>`, `build:<how its id begins>` or `big:<id>`. */
export interface Try { id: string; icon: string; text: string; how: string; done: string; after?: string; /** Only on these days. */ days?: string[]; at?: [number, number] }

/** The invitation you write yourself: carried and handed over like any other thing. */
export const INVITE = 'invite';

/** What lies about this morning: on walkable ground in the Harbour and Old Town, at least one of every kind first. */
export function dayFinds(p: LifePlan, seed: number, spots: readonly (readonly number[])[], more = 0): PlannedFind[] {
  const rng = mulberry32(seed), pool = spots.filter((q) => Math.abs(q[0]!) < 45 && q[2]! > -95 && q[2]! < 44).map((q) => [...q]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  const kinds = Object.entries(p.finds.kinds), total = kinds.reduce((n, [, w]) => n + w, 0);
  return pool.slice(0, p.finds.count + more).map((q, id) => {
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
export const recipes = (p: LifePlan, l: Life): Thing[] => p.things.filter((t) => t.from && (!t.after || l.had.includes(t.after)) && (!t.need || (l.living?.skills[t.need[0]]?.level ?? 0) >= t.need[1]) && !(t.gear && l.living?.tools.includes(t.id)));
export function make(p: LifePlan, l: Life, id: string): boolean {
  const t = recipes(p, l).find((x) => x.id === id);
  if (!t?.from || !affords(l, t.from)) return false;
  pay(l, t.from);
  if (t.gear && l.living) l.living.tools.push(id); else give(l, id, t.makes);
  return true;
}
export const dishes = (p: LifePlan, l: Life): Dish[] => p.dishes.filter((d) => d.known || l.dishes.includes(d.id) || (d.after && l.had.includes(d.after)));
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

/** The places there are in the room as it is now. */
export const slotsNow = (p: LifePlan, l: Life): LifePlan['slots'] => p.slots.filter((s) => !s.work || l.living?.works.includes(s.work));
export const slotFor = (p: LifePlan, l: Life, id: string): string | undefined => {
  const t = thingOf(p, id);
  return t?.place && slotsNow(p, l).find((s) => s.kind === t.place && !l.room[s.id])?.id;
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
    posted: l.posted.filter((id) => mail.includes(id)), late: l.late.filter((id) => mail.includes(id) || (p.living && /^[df]\d+_\d$/.test(id))),
    room: Object.fromEntries(Object.entries(l.room).filter(([slot, id]) => known(id) && p.slots.some((s) => s.id === slot && s.kind === thingOf(p, id)?.place))),
    opened: l.opened.filter((id) => p.living || p.opens?.some((o) => o.id === id)), garden: l.garden.slice(0, p.living ? 12 : p.garden?.pots ?? 0).map((q) => (q && plantOf(p, q.plant) ? q : null)),
    ...(l.post && writable(p, l.post) ? { post: l.post } : {}), answers: l.answers.filter((a) => writable(p, { ...a, to: a.from })), nights: l.nights, worked: l.worked,
    dishes: l.dishes.filter((id) => dishOf(p, id)), shown: [...l.shown], casts: l.casts, ...(guest ? { guest } : {}), ...(dish ? { dish } : {}),
    ...(p.living && l.living ? { living: fitLiving(p, l.living) } : {}),
  };
}

/** Overnight: what was paid for stands, and the table is cleared. `mail`: what should have gone out by today. */
export function nightLife(l: Life, mail: readonly string[], p?: LifePlan, n = 1, rain = false): void {
  if (p) {
    l.garden = l.garden.map((q) => (q && (q.wet || rain) ? { ...q, grown: q.grown + 1, wet: false } : q));
    if (l.post) {
      const { to, ...rest } = l.post, who = p.post?.people[to];
      l.answers.push({ from: to, ...rest, n });
      if (who && l.post.with === who.likes) for (const [id, k] of Object.entries(who.sends)) give(l, id, k);
    }
    delete l.post;
  }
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
export function haul(p: LifePlan, l: Life, day: string, seed: number, at: { x: number; z: number }, seen?: Readonly<Record<string, number>>, n?: number): string {
  const s = sunkNear(p, l, day, at, seen, n);
  if (s) return s.thing;
  const all = Object.entries(p.water).filter(([id]) => thingOf(p, id)?.kind === 'mat' || !l.had.includes(id));
  let r = mulberry32(hashSeed(seed, 0xca7c, l.casts))() * all.reduce((n, [, w]) => n + w, 0);
  for (const [id, w] of all) { r -= w; if (r <= 0) return id; }
  return all[0]![0];
}
/** What lies in the canal today. `seen`: the scenes there have been, and on which day (what comes after one comes a day later). */
export const sunkNow = (p: LifePlan, l: Life, day: string, seen: Readonly<Record<string, number>> = {}, n = 0): Sunk[] =>
  p.sunk.filter((s) => s.days.includes(day) && !l.had.includes(s.thing) && (!s.after || (seen[s.after] ?? Infinity) < n) && (!s.bottle || l.opened.includes('bottles')));
export const sunkNear = (p: LifePlan, l: Life, day: string, at: { x: number; z: number }, seen?: Readonly<Record<string, number>>, n?: number): Sunk | undefined =>
  sunkNow(p, l, day, seen, n).filter((s) => Math.hypot(s.at[0] - at.x, s.at[1] - at.z) <= s.reach)[0];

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

// ---- L2: what opens through the week ---------------------------------------------------------------------

/** What has come up by a day and is still new to you. `days`: the story's days in order. */
export const newToday = (p: LifePlan, l: Life, day: string, days: readonly string[]): Opening[] =>
  (p.opens ?? []).filter((o) => days.indexOf(o.day) <= days.indexOf(day) && !l.opened.includes(o.id));
/** The morning it opens: what goes with it is in your hands. */
export function openUp(p: LifePlan, l: Life, day: string, days: readonly string[]): void {
  for (const o of newToday(p, l, day, days)) {
    l.opened.push(o.id);
    for (const [id, n] of Object.entries(o.gives ?? {})) give(l, id, n);
  }
  while (l.garden.length < (l.opened.includes('garden') ? p.garden?.pots ?? 0 : 0)) l.garden.push(null);
}
export const opened = (l: Life, id: Opening['id']): boolean => l.opened.includes(id);

// The garden
export const plantOf = (p: LifePlan, id: string): Plant | undefined => p.garden?.plants.find((x) => x.id === id);
export const ripe = (p: LifePlan, l: Life, i: number): boolean => { const q = l.garden[i]; return Boolean(q && q.grown >= plantOf(p, q.plant)!.nights); };
export function plant(p: LifePlan, l: Life, i: number, id: string): boolean {
  const x = plantOf(p, id);
  if (!x || l.garden[i] !== null || !has(l, x.seed) || (x.level && (l.living?.skills.garden?.level ?? 0) < x.level)) return false;
  take(l, x.seed);
  l.garden[i] = { plant: id, grown: 0, wet: false };
  return true;
}
/** One can does for all of them. */
export function water(p: LifePlan, l: Life): boolean {
  if (!l.garden.some((q, i) => q && !q.wet && !ripe(p, l, i))) return false;
  l.garden = l.garden.map((q, i) => (q && !ripe(p, l, i) ? { ...q, wet: true } : q));
  return true;
}
export function pick(p: LifePlan, l: Life, i: number): Record<string, number> | undefined {
  if (!ripe(p, l, i)) return undefined;
  const x = plantOf(p, l.garden[i]!.plant)!;
  l.garden[i] = null;
  for (const [id, n] of Object.entries(x.gives)) give(l, id, n);
  return x.gives;
}

// Letters of your own
const writable = (p: LifePlan, q: { to: string; about: string; paper: string }): boolean =>
  Boolean(p.post?.people[q.to]?.about[q.about] && p.post.papers.some((x) => x.id === q.paper));
/** What is still to be said to somebody. */
export const mattersFor = (p: LifePlan, l: Life, to: string): string[] => (p.post?.matters ?? []).map((m) => m.id).filter((id) => p.post!.people[to]?.about[id] && !l.answers.some((a) => a.from === to && a.about === id));
export function writeLetter(p: LifePlan, l: Life, q: { to: string; about: string; paper: string; with?: string }): boolean {
  const paper = p.post?.papers.find((x) => x.id === q.paper), cost = paper?.from ?? {};
  if (l.post || !paper || !mattersFor(p, l, q.to).includes(q.about)) return false;
  // The paper may need the very thing that goes into the envelope.
  const all = { ...cost, ...(q.with ? { [q.with]: (cost[q.with] ?? 0) + 1 } : {}) };
  if ((q.with && thingOf(p, q.with)?.kind !== 'mat') || !affords(l, all)) return false;
  pay(l, all);
  l.post = { to: q.to, about: q.about, paper: q.paper, ...(q.with ? { with: q.with } : {}) };
  return true;
}
/** An answer as it reads, and what came with it. */
export function answerText(p: LifePlan, a: Answer): { text: string[]; sends: Record<string, number> } {
  const who = p.post!.people[a.from]!, liked = a.with === who.likes;
  return { text: [who.about[a.about]!, ...(liked ? [who.thanks] : []), ...(a.paper === who.paper ? [`PS. ${who.ps}`] : [])], sends: liked ? who.sends : {} };
}

// Fireflies
export const FLY = { reach: 2.4, beat: 2.6, lit: 0.42, away: 4, high: 1.2 } as const;
/** `off`: ticks until it dares to glow again after a miss. */
export interface Fly { id: number; home: [number, number, number]; off: number }
export function newFlies(p: LifePlan, seed: number, more = 0): Fly[] {
  const rng = mulberry32(seed), n = p.night;
  return n ? Array.from({ length: n.flies + more }, (_, id) => { const c = n.round[id % n.round.length]!, a = rng() * Math.PI * 2, r = 0.8 + rng() * 2.6; return { id, home: [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r] as [number, number, number], off: 0 }; }) : [];
}
/** Where it is at a tick, and whether it glows. */
export function flyAt(f: Fly, tick: number, rate: number): { x: number; y: number; z: number; lit: boolean } {
  const t = tick / rate + f.id * 1.9;
  return { x: f.home[0] + Math.sin(t * 0.55) * 1.1, y: f.home[1] + FLY.high + Math.sin(t * 0.9) * 0.35, z: f.home[2] + Math.sin(t * 0.41 + 2) * 1.1, lit: !f.off && (t % FLY.beat) / FLY.beat < FLY.lit };
}
export const flyNear = (flies: readonly Fly[], at: { x: number; z: number }, tick: number, rate: number): Fly | undefined =>
  flies.map((f) => { const q = flyAt(f, tick, rate); return { f, d: Math.hypot(q.x - at.x, q.z - at.z) - (q.lit ? 0.5 : 0) }; }).filter((x) => x.d <= FLY.reach && !x.f.off).sort((a, b) => a.d - b.d)[0]?.f;

// An hour's work
/** How much of the day it takes. */
export const HOUR = 0.05;
export const jobOf = (p: LifePlan, kind: string): WorkPlan | undefined => p.work?.jobs.find((j) => j.kind === kind);
export function paid(p: LifePlan, l: Life, kind: string, score: Score): Record<string, number> {
  const got = jobOf(p, kind)!.gives[score];
  for (const [id, n] of Object.entries(got)) give(l, id, n);
  l.worked[kind] = Math.max(l.worked[kind] ?? 0, score);
  return got;
}
