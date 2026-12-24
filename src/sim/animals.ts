/**
 * M38: the animals (seven, and three more in M41). Each is met at a place, at a time and often in a weather, won over by a small hands-on moment
 * (never luck), and good with one kind of mail. The field book keeps a page for each. Pure sim: data in
 * `data/animals.json`; a meeting is part of the world state, the book is part of the save.
 */
import data from '../data/animals.json';
import type { PetKind } from './content';
import type { Weather } from './dayplan';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';
import type { Vec3 } from './types';

export type Befriend = 'follow' | 'still' | 'hop' | 'throw' | 'lead' | 'distance' | 'tag' | 'land' | 'creep' | 'trail';
export type Match = 'far' | 'dropped' | 'wetCold' | 'thrown' | 'heavy' | 'secret' | 'urgent' | 'fragile' | 'night' | 'hot';
export interface AnimalDef {
  id: PetKind; match: Match; good: string; place: string; district: string; befriend: Befriend;
  /** Names to suggest when it is won over (nobody has to type one on a controller). */
  names: string[];
  /** M41: what its trick is called; another animal that learns it is good with this one's mail too. */
  trick: string;
  points: [number, number, number][]; weather?: Weather[]; from: number; to: number; hint: string; how: string;
}
export const animalDefs = data as unknown as AnimalDef[];
export const animalDef = (kind: string): AnimalDef | undefined => animalDefs.find((a) => a.id === kind);
/** A new field book starts with one of these, free. */
export const FIRST_CHOICE: PetKind[] = ['cat', 'corgi', 'seal'];

/** The numbers of the meetings (metres, seconds). */
export const MEET = {
  near: 4, stillNear: 3, stillSecs: 4, hops: 3, throwNear: 3, tagNear: 1.4, tags: 3, tagRange: 9, tagSpeed: 6.5,
  trot: 4.5, leadFar: 7, foxMin: 2.5, foxMax: 8, foxSecs: 10, foxSpeed: 2.6,
  /** Puffin: how close, how level with it, how long in the air at least, and how gently (m/s; a plain jump lands at 8.5). */
  landNear: 2.6, landLevel: 1, landAir: 0.6, landSoft: 7,
  /** Owl: how close it hears you, how close you must come, how fast is moving, and its rhythm: away, turning round, watching (s). */
  owlRange: 9, owlNear: 1.8, owlStill: 0.8, owlAway: 0.7, owlTurn: 0.5, owlWatch: 1.5,
  /** Both birds: how fast they fly to the next place. */
  fly: 6,
  /** Reindeer: its pace in deep snow, how far behind it still follows, how close it comes, a footprint's step, and how near the lichen is there. */
  plod: 3.4, trailFar: 9, trailNear: 1.8, print: 0.8, lichen: 2.5,
} as const;

/** An animal out in the town, not yet won over. `step` is its waypoint or count, `t` seconds built up. */
export interface WildAnimal { kind: PetKind; pos: Vec3; facing: number; step: number; t: number; moving: boolean; to?: Vec3; /** Couriers who were off the ground last tick, one bit each. */ air?: number; /** Puffin: seconds each courier has been in the air. */ aloft?: number[]; /** Reindeer: the footprints still to walk in. */ prints?: Vec3[]; /** Owl: how near the closest courier is, 0 to 1. */ near?: number }

/** Is this animal out right now? Its district is open, the weather and the hour fit. */
export const isAbroad = (a: AnimalDef, weather: Weather, fraction: number, open: readonly string[]): boolean =>
  open.includes(a.district) && (!a.weather || a.weather.includes(weather)) && fraction >= a.from && fraction <= a.to;

/** The animals a day may hold: the ones this courier has not met, in an open district and today's weather. */
export const wildToday = (known: readonly string[], weather: Weather, open: readonly string[]): PetKind[] =>
  animalDefs.filter((a) => !known.includes(a.id) && open.includes(a.district) && (!a.weather || a.weather.includes(weather))).map((a) => a.id);

const spot = (p: [number, number, number]): Vec3 => ({ x: p[0], y: p[1], z: p[2] });
export const newWild = (kind: PetKind): WildAnimal => ({ kind, pos: spot(animalDef(kind)!.points[0]!), facing: 0, step: 0, t: 0, moving: false });

/** What a meeting sees of a courier. */
export interface Seeker { id: number; x: number; z: number; /** Feet height. */ y: number; speed: number; grounded: boolean; /** Speed of touching down this tick (0: did not). */ landed: number }
export interface Thrown { x: number; z: number; y: number; by: number }

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Walk toward a point; true once there. */
function walk(w: WildAnimal, to: Vec3, speed: number, dt: number): boolean {
  const dx = to.x - w.pos.x, dz = to.z - w.pos.z, d = Math.hypot(dx, dz), go = speed * dt;
  if (d > 0.01) w.facing = Math.atan2(dx, dz);
  if (d <= go) { w.pos = { ...to }; return true; }
  w.pos = { x: w.pos.x + (dx / d) * go, y: w.pos.y + (to.y - w.pos.y) * (go / d), z: w.pos.z + (dz / d) * go };
  w.moving = true;
  return false;
}

/**
 * One tick of one meeting. Returns the courier who has just won the animal over, or -1.
 * Nothing here is chance: an otter's next dash comes from the seed and the count of catches.
 */
export function stepWild(w: WildAnimal, seekers: readonly Seeker[], thrown: readonly Thrown[], seed: number, dt: number): number {
  const a = animalDef(w.kind)!;
  w.moving = false;
  let near: Seeker | undefined, d = Infinity;
  for (const s of seekers) { const n = flat(s, w.pos); if (n < d) { d = n; near = s; } }
  if (!near) return -1;
  const points = a.points.map(spot);
  if (a.befriend === 'still') {
    w.t = d <= MEET.stillNear && near.speed < 0.3 && near.grounded ? w.t + dt : 0;
    return w.t >= MEET.stillSecs ? near.id : -1;
  }
  if (a.befriend === 'hop') {
    // A jump beside it: leaving the ground within reach.
    if (d <= MEET.near && !((w.air ?? 0) & (1 << near.id)) && !near.grounded) w.step += 1;
    w.air = seekers.reduce((m, s) => (s.grounded ? m : m | (1 << s.id)), 0);
    if (d > MEET.near * 2) w.step = 0;
    return w.step >= MEET.hops ? near.id : -1;
  }
  if (a.befriend === 'throw') {
    const hit = thrown.find((q) => flat(q, w.pos) <= MEET.throwNear && q.y - w.pos.y < 2.5);
    return hit ? hit.by : -1;
  }
  if (a.befriend === 'tag') {
    if (w.to) { if (walk(w, w.to, MEET.tagSpeed, dt)) w.to = undefined; return -1; }
    if (d > MEET.tagNear) return -1;
    w.step += 1;
    if (w.step >= MEET.tags) return near.id;
    const r = mulberry32(hashSeed(seed, 0x0771, w.step));
    const turn = Math.atan2(w.pos.x - near.x, w.pos.z - near.z) + (r() - 0.5) * 2;
    const home = points[0]!;
    let x = w.pos.x + Math.sin(turn) * 6, z = w.pos.z + Math.cos(turn) * 6;
    if (Math.hypot(x - home.x, z - home.z) > MEET.tagRange) { x = home.x + (home.x - w.pos.x) * 0.7; z = home.z + (home.z - w.pos.z) * 0.7; }
    w.to = { x, y: home.y, z };
    return -1;
  }
  if (a.befriend === 'land') return stepLand(w, seekers, points, dt);
  if (a.befriend === 'creep') return stepCreep(w, near, d, points, dt);
  if (a.befriend === 'trail') return stepTrail(w, near, d, points, dt);
  if (a.befriend === 'follow') {
    // It trots ahead and waits at each corner until you come.
    const at = points[w.step]!;
    if (flat(w.pos, at) > 0.05) { walk(w, at, MEET.trot, dt); return -1; }
    if (d > MEET.near) return -1;
    if (w.step >= points.length - 1) return near.id;
    w.step += 1;
    return -1;
  }
  if (a.befriend === 'lead') {
    const goal = points[points.length - 1]!;
    if (w.step === 0) { if (d <= MEET.near) w.step = 1; return -1; }
    if (flat(w.pos, goal) <= 2) return d <= MEET.leadFar ? near.id : -1;
    if (d > 2 && d <= MEET.leadFar) walk(w, goal, MEET.trot, dt);
    return -1;
  }
  // 'distance': it walks its round while you keep it company; too close and it hops ahead, and you start again.
  const next = points[(w.step + 1) % points.length]!;
  if (d < MEET.foxMin) { w.t = 0; w.step = (w.step + 1) % points.length; w.pos = { ...next }; return -1; }
  if (d > MEET.foxMax) { w.t = 0; return -1; }
  if (walk(w, next, MEET.foxSpeed, dt)) w.step = (w.step + 1) % points.length;
  w.t += dt;
  return w.t >= MEET.foxSecs ? near.id : -1;
}

/** Puffin: a soft landing beside it on every ledge it has. A hard one only makes it stare. */
function stepLand(w: WildAnimal, seekers: readonly Seeker[], points: readonly Vec3[], dt: number): number {
  const aloft = (w.aloft ??= []);
  let by = -1;
  for (const s of seekers) {
    const up = aloft[s.id] ?? 0;
    aloft[s.id] = s.grounded ? 0 : up + dt;
    if (w.to || s.landed <= 0 || s.landed > MEET.landSoft || up < MEET.landAir) continue;
    if (flat(s, w.pos) <= MEET.landNear && Math.abs(s.y - w.pos.y) <= MEET.landLevel) by = s.id;
  }
  if (w.to) { if (walk(w, w.to, MEET.fly, dt)) w.to = undefined; return -1; }
  if (by < 0) return -1;
  w.step += 1;
  if (w.step >= points.length) return by;
  w.to = points[w.step]!;
  return -1;
}

/** Where the owl is in its round of looking away, turning back and watching, `t` seconds in. */
export function owlLooks(t: number): 'away' | 'turning' | 'watching' {
  const at = t % (MEET.owlAway + MEET.owlTurn + MEET.owlWatch);
  return at < MEET.owlWatch ? 'watching' : at < MEET.owlWatch + MEET.owlAway ? 'away' : 'turning';
}

/** Owl: come near while it looks away. Seen moving, it flies to its other perch and you begin again. */
function stepCreep(w: WildAnimal, near: Seeker, d: number, points: readonly Vec3[], dt: number): number {
  w.near = 0;
  if (w.to) { if (walk(w, w.to, MEET.fly, dt)) { w.to = undefined; w.t = 0; } return -1; }
  w.t += dt;
  if (d > MEET.owlRange) return -1;
  const looks = owlLooks(w.t), there = Math.atan2(near.x - w.pos.x, near.z - w.pos.z);
  // Its back to you, or its eyes on you; it takes the length of the turn to come round.
  const k = looks === 'watching' ? 0 : looks === 'away' ? 1 : 1 - ((w.t % (MEET.owlAway + MEET.owlTurn + MEET.owlWatch)) - MEET.owlWatch - MEET.owlAway) / MEET.owlTurn;
  w.facing = there + Math.PI * k;
  w.near = Math.max(0, Math.min(1, (MEET.owlRange - d) / (MEET.owlRange - MEET.owlNear)));
  if (looks === 'watching' && (near.speed > MEET.owlStill || !near.grounded)) {
    w.step = (w.step + 1) % points.length;
    w.to = points[w.step]!;
    return -1;
  }
  return d <= MEET.owlNear ? near.id : -1;
}

/** Reindeer: it walks in the footprints of whoever goes ahead, and waits when they get too far. */
function stepTrail(w: WildAnimal, near: Seeker, d: number, points: readonly Vec3[], dt: number): number {
  const goal = points[points.length - 1]!, prints = (w.prints ??= []);
  if (d > MEET.trailFar) { prints.length = 0; w.step = 0; return -1; }
  if (w.step === 0) { if (d > MEET.near) return -1; w.step = 1; }
  if (flat(w.pos, goal) <= MEET.lichen) return near.id;
  const last = prints[prints.length - 1] ?? w.pos;
  if (near.grounded && flat(near, last) >= MEET.print) prints.push({ x: near.x, y: near.y, z: near.z });
  if (d <= MEET.trailNear || !prints.length) return -1;
  if (walk(w, prints[0]!, MEET.plod, dt)) prints.shift();
  return -1;
}

/** The animals to be seen right now (their hour, weather and district fit). */
export const wildView = (wild: readonly WildAnimal[], weather: Weather, fraction: number, open: readonly string[]) =>
  wild.filter((w) => isAbroad(animalDef(w.kind)!, weather, fraction, open))
    .map((w) => ({ kind: w.kind, pos: w.pos, facing: w.facing, moving: w.moving, progress: meetProgress(w) }));

/** 0 to 1: how far along a meeting is (the ring over the animal). */
export function meetProgress(w: WildAnimal): number {
  const a = animalDef(w.kind)!;
  const goal = a.points[a.points.length - 1]!, from = a.points[0]!;
  const k = a.befriend === 'land' ? w.step / a.points.length : a.befriend === 'creep' ? w.near ?? 0
    : a.befriend === 'trail' ? 1 - (Math.hypot(w.pos.x - goal[0], w.pos.z - goal[2]) - MEET.lichen) / (Math.hypot(from[0] - goal[0], from[2] - goal[2]) - MEET.lichen)
    : a.befriend === 'still' ? w.t / MEET.stillSecs : a.befriend === 'distance' ? w.t / MEET.foxSecs
    : a.befriend === 'hop' ? w.step / MEET.hops : a.befriend === 'tag' ? w.step / MEET.tags
      : a.befriend === 'follow' ? w.step / a.points.length : a.befriend === 'lead' ? w.step * 0.5 : 0;
  return Math.max(0, Math.min(1, k));
}

/** What the matchup reads off one delivery. */
export interface MatchMail { traits: readonly string[]; size: string; distance: number; riddle: boolean; dropped: boolean; thrown: boolean; due: boolean; /** M41: fog, or golden hour. */ night?: boolean }
/** "Finds the way": how far from where it was picked up counts as a long way (m). */
export const FAR = 60;
export function matches(kind: string, m: MatchMail): boolean {
  const a = animalDef(kind);
  if (!a) return false;
  if (a.match === 'fragile' || a.match === 'hot') return m.traits.includes(a.match);
  if (a.match === 'night') return Boolean(m.night);
  if (a.match === 'far') return m.riddle || m.distance >= FAR;
  if (a.match === 'dropped') return m.dropped;
  if (a.match === 'wetCold') return m.traits.includes('cold') || m.traits.includes('wet');
  if (a.match === 'thrown') return m.thrown;
  if (a.match === 'heavy') return m.traits.includes('heavy') || m.size === 'duo';
  if (a.match === 'secret') return m.traits.includes('secret');
  return m.due || m.traits.includes('urgent');
}
/** The most stars a good match pays in one day. */
export const PAWS_A_DAY = 3;

// ---------------------------------------------------------------- the field book

export interface AnimalPage {
  /** The name you gave it ('' until you do). */
  name: string;
  /** The day you met (0: since the beginning) and the district. */
  day: number; district: string;
  /** Tasks done, deliveries together, good matches together, districts delivered in together. */
  done: string[]; count: number; matched: number; places: string[];
  /** The book's own notes, newest last. */
  moments: string[];
  /** M41: the animal whose trick it has learned. */
  trick?: PetKind;
}
export type FieldBook = Partial<Record<PetKind, AnimalPage>>;
export const newPage = (day: number, district: string): AnimalPage => ({ name: '', day, district, done: [], count: 0, matched: 0, places: [], moments: [] });

export interface Outing { day: number; weather: Weather; golden: boolean; district: string; matched: boolean; what: string; to: string }
export const TASKS: { id: string; text: (a: AnimalDef) => string; done: (p: AnimalPage, o: Outing) => boolean }[] = [
  { id: 'match', text: (a) => `Deliver together: ${a.good.toLowerCase()}`, done: (p) => p.matched >= 1 },
  { id: 'match5', text: () => 'Five of the mail it is good with', done: (p) => p.matched >= 5 },
  { id: 'fog', text: () => 'Deliver together in fog', done: (_, o) => o.weather === 'fog' },
  { id: 'snow', text: () => 'Deliver together in snow', done: (_, o) => o.weather === 'snow' },
  { id: 'gale', text: () => 'Deliver together in a gale', done: (_, o) => o.weather === 'gale' },
  { id: 'golden', text: () => 'Deliver together at golden hour', done: (_, o) => o.golden },
  { id: 'far', text: () => 'Deliver together in three districts', done: (p) => p.places.length >= 3 },
  { id: 'twenty', text: () => 'Twenty deliveries together', done: (p) => p.count >= 20 },
];
/** Any five fill a page. */
export const PAGE_FULL = 5;
export const MOMENTS_KEPT = 12;
export const pageFull = (p: AnimalPage): boolean => p.done.length >= PAGE_FULL;

/** M41: who can teach this animal: everyone else whose own page is full. An animal knows one trick at a time. */
export const teachersFor = (book: FieldBook, kind: string): PetKind[] =>
  (book[kind as PetKind] ? animalDefs.filter((a) => a.id !== kind && book[a.id] && pageFull(book[a.id]!)).map((a) => a.id) : []);

/** A delivery made with this animal along: the page as it now is (the old one is left alone). */
export function together(kind: PetKind, page: AnimalPage, o: Outing): AnimalPage {
  const next: AnimalPage = {
    ...page, count: page.count + 1, matched: page.matched + (o.matched ? 1 : 0),
    places: page.places.includes(o.district) ? page.places : [...page.places, o.district],
  };
  const fresh = TASKS.filter((t) => !page.done.includes(t.id) && t.done(next, o));
  if (!fresh.length) return next;
  next.done = [...page.done, ...fresh.map((t) => t.id)];
  next.moments = [...page.moments, `Day ${o.day}: carried ${o.what} to ${o.to}.`].slice(-MOMENTS_KEPT);
  return next;
}

/** A name as the book keeps it. */
export const cleanName = (s: string): string => s.replace(/[<>&"\u0000-\u001f]/g, '').trim().slice(0, 16);
