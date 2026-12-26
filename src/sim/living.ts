import { mulberry32 } from './rng';
import { hashSeed, type StampEffect } from './stamps';
import type { Ask, Life, Living } from './storyslot';
import type { StoryDay } from './story';
import { give, has, take, thingOf, type LifePlan, type Thing } from './town';
import type { Score } from './townwork';

/**
 * Town life without an end (docs/plans/L3-town-life.md): days made from a seed instead of written ones, skills that grow
 * by doing and open up through the people who teach them, hearts, coins, the crate, requests, and the collection book.
 * Pure rules on a `Living` (saved inside the story's slot). What exists is written in `story/life/living.json`.
 */

// ---- Content -------------------------------------------------------------------------------------------------

/** One step of a skill: what it takes and what it opens. `ways`: at this step you choose one of two. */
export interface LevelDef { gives: string; practice: number; hearts: number; /** Not before this day. */ day?: number; effects?: StampEffect[]; lesson: string }
export interface SkillPlan { id: string; name: string; icon: string; teacher: string; /** How it is practised, in a line. */ how: string; levels: LevelDef[]; ways?: { id: string; name: string; text: string }[]; /** A move: one lesson, no practice. */ move?: true }
export type Area = 'reeds' | 'bridge' | 'mouth';
export type Hour = 'day' | 'dusk' | 'night';
export interface FishDef {
  id: string; name: string; icon: string; area: Area[]; hour?: Hour[]; level: number; weight: number; cm: [number, number]; price: number; pull: number;
  /** Bites more in the rain. */ rain?: number; /** Only with this way of fishing. */ way?: string; /** It goes back in the water: a rare one. */ back?: true;
  about: string; hint: string;
}
export interface BakeDef { id: string; name: string; icon: string; level: number; from: Record<string, number>; makes: number; price: number; about: string }
export interface BrewDef extends BakeDef { /** The water in °C, and minutes in the pot: what a good cup needs. */ heat: [number, number]; steep: [number, number] }
export interface Good { id: string; npc: string; price: number; /** The skill level it takes to be offered it. */ level?: [string, number]; /** A tool: bought once, and it does this. */ tool?: { name: string; icon: string; text: string; effects?: StampEffect[] } }
export interface Friend { likes: string[]; loves: string[]; birthday: number }
export interface EventDef { id: string; icon: string; name: string; text: string; /** A kind of thing sells for more. */ pays?: { kind: string; by: number }; bites?: string; finds?: number; cheap?: number; hearts?: number }
export interface AskDef { id: string; npc: string; item: string; n: number; level?: [string, number]; text: string }
export interface BookPage { id: string; name: string; icon: string; reward: number; items: { id: string; hint: string }[] }
export interface LivingPlan {
  skills: SkillPlan[]; fish: FishDef[]; bakes: BakeDef[]; brews: BrewDef[]; shop: Good[];
  folk: Record<string, Friend>; events: EventDef[]; asks: AskDef[]; mail: string[]; book: BookPage[];
  /** What the morning says, by weather. */
  mornings: Record<Sky, string[]>;
  weekdays: string[];
  /** What can be held up in a lesson, and what is written under it. */
  models: Record<string, string>;
}
export type Sky = 'clear' | 'rain' | 'fog' | 'gale';

export const SEASON = 14, WEEK = 7, HEART = 100, HEARTS = 10, BITES = 6, TRAYS = 2, CUPS = 3;
export const PAY = { parcel: 20, late: 12, request: 1.6 } as const;
/** What makes people fond of you. */
export const FOND = { talk: 15, mail: 20, like: 20, love: 40, plain: 6, request: 30, supper: 50, help: 15, lesson: 25, craft: 10 } as const;
/** ...and what a skill learns from. */
export const PRACTICE = { parcel: 8, sow: 3, water: 2, pick: 14, tray: 10, cup: 7, help: 12, answer: 10 } as const;

const of = (p: LifePlan): LivingPlan => p.living!;
export const skillPlan = (p: LifePlan, id: string): SkillPlan => of(p).skills.find((s) => s.id === id)!;
export const levelIn = (l: Life, id: string): number => l.living?.skills[id]?.level ?? 0;
export const wayOf = (l: Life, id: string): string | undefined => l.living?.skills[id]?.way;
export const heartsOf = (l: Life, npc: string): number => Math.min(HEARTS, Math.floor((l.living?.hearts[npc] ?? 0) / HEART));
const knows = (l: Life, need: [string, number] | undefined): boolean => !need || levelIn(l, need[0]) >= need[1];

// ---- The day -------------------------------------------------------------------------------------------------

export const seasonDay = (n: number): number => ((n - 1) % SEASON) + 1;
/** The sky of a day: known the evening before. The first is fine. */
export function skyOf(seed: number, n: number): Sky {
  if (n <= 1) return 'clear';
  if (n === 3) return 'rain'; // (the first rain waters the first pots)
  const r = mulberry32(hashSeed(seed, 0x5c1e, n))();
  return r < 0.24 ? 'rain' : r < 0.36 ? 'fog' : r < 0.44 ? 'gale' : 'clear';
}
const mixed = <T>(xs: readonly T[], seed: number): T[] => { const a = [...xs], rng = mulberry32(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
/** What is on in town: about every other day, and never the same thing twice within ten days (even and odd blocks draw from different halves). */
export function eventOf(p: LifePlan, seed: number, n: number): EventDef | undefined {
  if (n < 3) return undefined;
  const block = Math.floor((n - 3) / 10), at = (n - 3) % 10, all = of(p).events;
  const days = mixed([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], hashSeed(seed, 0xe7e1, block)).slice(0, 5), i = days.indexOf(at);
  return i < 0 ? undefined : mixed(all.filter((_, k) => k % 2 === block % 2), hashSeed(seed, 0xe7e2, block))[i];
}
/** Seventeen birthdays don't fit into a fortnight: they come round every four weeks, one a day at the most. */
export const ROUND = 28;
export const birthdayIn = (f: Friend, n: number): number => (f.birthday - 1 - ((n - 1) % ROUND) + ROUND) % ROUND;
export const birthdayOn = (p: LifePlan, n: number): string | undefined => Object.entries(of(p).folk).find(([, f]) => !birthdayIn(f, n))?.[0];
/** The mail of a day: who gets what. The first few of these go out, more of them as the post office trusts you. */
export function mailFor(p: LifePlan, seed: number, n: number): { id: string; def: string; to: string }[] {
  const folk = mixed(Object.keys(of(p).folk).filter((id) => id !== 'halla_post'), hashSeed(seed, 0x3a11, n)), defs = mixed(of(p).mail, hashSeed(seed, 0x3a12, n));
  return folk.slice(0, 6).map((to, i) => ({ id: `d${n}_${i}`, def: defs[i % defs.length]!, to }));
}
export const mailCount = (l: Life): number => 4 + (levelIn(l, 'post') >= 3 ? 1 : 0) + (levelIn(l, 'post') >= 5 ? 1 : 0);
/** A parcel by its id: what was left over from another day is found again. */
export const parcelBy = (p: LifePlan, seed: number, id: string): { id: string; def: string; to: string } | undefined => { const m = /^d(\d+)_\d$/.exec(id); return m ? mailFor(p, seed, Number(m[1])).find((x) => x.id === id) : undefined; };

/** A day as the story engine wants it: the written one is only its frame. */
export function livingDay(p: LifePlan, frame: StoryDay, seed: number, n: number, l: Life | undefined): StoryDay {
  const sky = skyOf(seed, n), ev = eventOf(p, seed, n), says = of(p).mornings[sky];
  return {
    ...frame, title: ev ? `${dayName(p, n)}: ${ev.name}` : dayName(p, n), recap: says[mulberry32(hashSeed(seed, 0x5a75, n))() * says.length | 0]!,
    ...(sky === 'rain' ? { rain: true } : {}), weather: sky === 'fog' || sky === 'gale' ? sky : 'clear', mail: mailFor(p, seed, n).slice(0, l?.living?.today.did.mail ?? 4),
  };
}
export const dayName = (p: LifePlan, n: number): string => of(p).weekdays[(n - 1) % WEEK]!;

// ---- Skills and their teachers --------------------------------------------------------------------------------

/** The next step of a skill, if there is one. */
export const nextLevel = (p: LifePlan, l: Life, id: string): LevelDef | undefined => skillPlan(p, id).levels[levelIn(l, id)];
/** What is still missing for it: nothing left means the teacher is waiting for you. */
export function missingFor(p: LifePlan, l: Life, id: string, n: number): { practice: number; hearts: number; day: number } | undefined {
  const q = nextLevel(p, l, id);
  return q && { practice: Math.max(0, q.practice - (l.living!.skills[id]?.practice ?? 0)), hearts: Math.max(0, q.hearts - heartsOf(l, skillPlan(p, id).teacher)), day: Math.max(0, (q.day ?? 1) - n) };
}
export const isReady = (p: LifePlan, l: Life, id: string, n: number): boolean => { const m = missingFor(p, l, id, n); return Boolean(m && !m.practice && !m.hearts && !m.day); };
/** The skill this person can take further today. This, and nothing else, is worth a mark over their head. */
export const readyWith = (p: LifePlan, l: Life, npc: string, n: number): SkillPlan | undefined => of(p).skills.find((s) => s.teacher === npc && isReady(p, l, s.id, n));
export const lessonsReady = (p: LifePlan, l: Life, n: number): SkillPlan[] => of(p).skills.filter((s) => isReady(p, l, s.id, n));

/** Practice counts from the first lesson on, and nothing over the limit is lost. */
export function practise(p: LifePlan, l: Life, id: string, n: number): void {
  const s = l.living?.skills[id];
  if (!s || n <= 0) return;
  s.practice += n;
  // Whoever taught you hears of it, once a day.
  if (!l.living!.today.did[`practice:${id}`]) fonder(l, skillPlan(p, id).teacher, FOND.craft);
  l.living!.today.did[`practice:${id}`] = (l.living!.today.did[`practice:${id}`] ?? 0) + n;
}
/** `points`: what it is worth on the delivery tree. */
export interface Lesson { skill: string; level: number; gives: string; points: number; right?: boolean }
/** The lesson is over. */
export function levelUp(p: LifePlan, l: Life, id: string): Lesson | undefined {
  const q = nextLevel(p, l, id), s = l.living!.skills[id] ?? { level: 0, practice: 0 };
  if (!q) return undefined;
  l.living!.skills[id] = { ...s, level: s.level + 1, practice: Math.max(0, s.practice - q.practice) };
  fonder(l, skillPlan(p, id).teacher, FOND.lesson);
  note(l, q.lesson);
  l.living!.today.lessons.push(id);
  if (id === 'garden' && !l.opened.includes('garden')) l.opened.push('garden');
  while (id === 'garden' && l.garden.length < potsOf(l)) l.garden.push(null);
  return { skill: id, level: s.level + 1, gives: q.gives, points: id === 'post' ? 2 : 0 };
}
export const chooseWay = (l: Life, id: string, way: string): void => { (l.living!.skills[id] ??= { level: 0, practice: 0 }).way = way; };

/** What you can do with your own legs and hands: from lessons, tools, and the cup you had. */
export const livingKit = (p: LifePlan, l: Life): StampEffect[] => [
  ...p.kit, ...of(p).skills.flatMap((s) => s.levels.slice(0, levelIn(l, s.id)).flatMap((q) => q.effects ?? [])),
  ...of(p).shop.filter((g) => l.living!.tools.includes(g.id)).flatMap((g) => g.tool?.effects ?? []),
  ...(l.living!.today.cup ? [{ stat: 'walk', op: 'mul', value: wayOf(l, 'brew') === 'coffee' ? 1.18 : 1.1 } as StampEffect] : []),
];

// ---- Hearts ----------------------------------------------------------------------------------------------------

/** They only ever grow. */
export function fonder(l: Life, npc: string, n: number): number {
  const h = l.living!.hearts, was = h[npc] ?? 0;
  h[npc] = Math.min(HEARTS * HEART, was + n);
  return h[npc]! - was;
}
/** The first talk of a day. */
export function greet(p: LifePlan, l: Life, npc: string, seed: number, n: number): boolean {
  const t = l.living!.today;
  if (t.talked.includes(npc)) return false;
  t.talked.push(npc);
  fonder(l, npc, FOND.talk * (eventOf(p, seed, n)?.hearts ?? 1));
  return true;
}
export const GIFTS = 2;
export const giftsLeft = (l: Life, npc: string): number => (l.living!.today.did[`gift:${npc}`] ? 0 : GIFTS - (l.living!.week[`gift:${npc}`] ?? 0));
export type Taste = 'love' | 'like' | 'plain';
export const tasteOf = (p: LifePlan, npc: string, item: string): Taste => { const f = of(p).folk[npc]; return f?.loves.includes(item) ? 'love' : f?.likes.includes(item) ? 'like' : 'plain'; };
/** Two gifts a week each, one a day; on a birthday it counts four times. */
export function giveTo(p: LifePlan, l: Life, npc: string, item: string, n: number): { taste: Taste; points: number } | undefined {
  if (!has(l, item) || !of(p).folk[npc] || giftsLeft(l, npc) <= 0) return undefined;
  take(l, item);
  l.living!.week[`gift:${npc}`] = (l.living!.week[`gift:${npc}`] ?? 0) + 1;
  l.living!.today.did[`gift:${npc}`] = 1;
  const taste = tasteOf(p, npc, item), points = fonder(l, npc, FOND[taste] * (birthdayOn(p, n) === npc ? 4 : 1));
  return { taste, points };
}
/** Supper is over: once a week it makes a real difference. */
export function feasted(p: LifePlan, l: Life, npc: string): number {
  if (l.living!.week[`supper:${npc}`]) return 0;
  l.living!.week[`supper:${npc}`] = 1;
  return fonder(l, npc, FOND.supper * (wayOf(l, 'bake') === 'host' ? 1.5 : 1));
}

// ---- Coins -----------------------------------------------------------------------------------------------------

export function earn(l: Life, n: number, what: string): void {
  l.living!.coins += n;
  l.living!.today.earned[what] = (l.living!.today.earned[what] ?? 0) + n;
}
/** What a thing brings in the crate tonight. */
export function priceOf(p: LifePlan, l: Life, id: string, seed: number, n: number): number {
  const t = thingOf(p, id), pays = eventOf(p, seed, n)?.pays;
  if (!t?.price) return 0;
  const way = (t.kind === 'bake' && wayOf(l, 'bake') === 'shop') || (t.kind === 'drink' && wayOf(l, 'brew') === 'coffee') ? 1.25 : t.kind === 'flower' && wayOf(l, 'garden') === 'flowers' ? 1.5 : 1;
  return Math.round(t.price * way * (pays && pays.kind === t.kind ? pays.by : 1));
}
export const sellable = (p: LifePlan, l: Life): Thing[] => Object.keys(l.bag).flatMap((id) => { const t = thingOf(p, id); return t?.price ? [t] : []; });
export function pack(p: LifePlan, l: Life, id: string, all = false): boolean {
  if (!thingOf(p, id)?.price || !has(l, id)) return false;
  const n = all ? l.bag[id]! : 1;
  take(l, id, n);
  l.living!.crate[id] = (l.living!.crate[id] ?? 0) + n;
  return true;
}
export function unpack(l: Life, id: string): boolean {
  const n = l.living!.crate[id];
  if (!n) return false;
  delete l.living!.crate[id];
  l.bag[id] = (l.bag[id] ?? 0) + n;
  return true;
}
/** What somebody has for sale to you. */
export const goodsOf = (p: LifePlan, l: Life, npc: string): Good[] => of(p).shop.filter((g) => g.npc === npc && knows(l, g.level) && !l.living!.tools.includes(g.id));
export const costOf = (p: LifePlan, g: Good, seed: number, n: number): number => Math.round(g.price * (g.tool ? 1 : eventOf(p, seed, n)?.cheap ?? 1));
export function buy(p: LifePlan, l: Life, id: string, npc: string, seed: number, n: number): boolean {
  const g = goodsOf(p, l, npc).find((x) => x.id === id), cost = g ? costOf(p, g, seed, n) : 0, v = l.living!;
  if (!g || v.coins < cost) return false;
  v.coins -= cost;
  if (g.tool) { v.tools.push(g.id); while (levelIn(l, 'garden') > 0 && l.garden.length < potsOf(l)) l.garden.push(null); } else give(l, id);
  return true;
}
export const potsOf = (l: Life): number => 4 + (levelIn(l, 'garden') >= 3 ? 2 : 0) + (l.living!.tools.includes('planter') ? 2 : 0);

// ---- Requests ----------------------------------------------------------------------------------------------------

export const askBy = (p: LifePlan, id: string): AskDef | undefined => of(p).asks.find((a) => a.id === id);
export const rewardOf = (p: LifePlan, a: AskDef): number => Math.max(30, Math.round(((thingOf(p, a.item)?.price ?? 8) * a.n * PAY.request) / 5) * 5);
/** Two new ones each morning, that you could do, and none that was up in the last ten days. Each may take until tomorrow night. */
export function newAsks(p: LifePlan, l: Life, seed: number, n: number): Ask[] {
  const v = l.living!, busy = new Set(v.asks.map((a) => askBy(p, a.id)?.npc));
  const can = mixed(of(p).asks.filter((a) => knows(l, a.level) && (v.asked[a.id] === undefined || n - v.asked[a.id]! >= 10)), hashSeed(seed, 0xa5c5, n)), out: Ask[] = [];
  for (const a of can) if (out.length < 2 && !busy.has(a.npc)) { out.push({ id: a.id, until: n + 2 }); busy.add(a.npc); }
  return out;
}
export const askOf = (p: LifePlan, l: Life, npc: string): AskDef | undefined => l.living!.asks.map((a) => askBy(p, a.id)).find((a) => a?.npc === npc);
export function fulfil(p: LifePlan, l: Life, npc: string): number {
  const a = askOf(p, l, npc);
  if (!a || !has(l, a.item, a.n)) return 0;
  take(l, a.item, a.n);
  l.living!.asks = l.living!.asks.filter((x) => x.id !== a.id);
  const coins = rewardOf(p, a);
  earn(l, coins, 'request');
  fonder(l, npc, FOND.request);
  return coins;
}

// ---- The collection book -------------------------------------------------------------------------------------------

export function note(l: Life, id: string, n = 1): boolean {
  const b = l.living!.book, fresh = !b[id];
  b[id] = (b[id] ?? 0) + n;
  return fresh;
}
/** Every page with what is on it. Lessons are a page of their own. */
export const bookOf = (p: LifePlan): BookPage[] => [...of(p).book, {
  id: 'lessons', name: 'What I was taught', icon: '🎓', reward: 400,
  items: of(p).skills.flatMap((s) => s.levels.map((q, i) => ({ id: q.lesson, hint: s.levels.length > 1 ? `${s.name}, level ${i + 1}` : s.name }))),
}];
export const foundOn = (l: Life, page: BookPage): number => page.items.filter((x) => l.living!.book[x.id]).length;
/** Full pages are paid for, once. */
export function claim(p: LifePlan, l: Life): BookPage[] {
  const full = bookOf(p).filter((q) => !l.living!.pages.includes(q.id) && foundOn(l, q) === q.items.length);
  for (const q of full) { l.living!.pages.push(q.id); earn(l, q.reward, 'book'); }
  return full;
}

// ---- Fishing ---------------------------------------------------------------------------------------------------------

/** The canal from the reeds in the west to the mouth of the harbour in the east. */
export const areaAt = (x: number): Area => (x < -12 ? 'reeds' : x > 14 ? 'mouth' : 'bridge');
export const AREA: Record<Area, string> = { reeds: 'by the reeds', bridge: 'by the bridge', mouth: 'at the harbour mouth' };
export interface Waters { area: Area; hour: Hour; rain: boolean; bites?: string | undefined }
export const hourAt = (fraction: number, night: boolean): Hour => (night ? 'night' : fraction >= 0.68 ? 'dusk' : 'day');
/** What could bite here and now, and how likely each is. */
export function shoal(p: LifePlan, l: Life, w: Waters): { fish: FishDef; weight: number }[] {
  const lv = levelIn(l, 'fish'), way = wayOf(l, 'fish');
  return of(p).fish.filter((f) => f.level <= lv && f.area.includes(w.area) && (!f.hour || f.hour.includes(w.hour)) && (!f.way || f.way === way))
    .map((fish) => ({ fish, weight: fish.weight * (w.rain ? fish.rain ?? 1 : 1) * (w.bites === fish.id ? 6 : 1) * (way === 'deep' && fish.level >= 4 ? 2.5 : 1) * (l.living!.today.did.bait && fish.level >= 3 ? 2 : 1) }));
}
export const bitesLeft = (l: Life, area: Area): number => BITES - (l.living!.today.did[`cast:${area}`] ?? 0);
export type Bite = { fish: string; cm: number } | { thing: string };
/** What is on the Hook. One in five is only what the canal had to spare. */
export function bite(p: LifePlan, l: Life, w: Waters, seed: number): Bite {
  const rng = mulberry32(hashSeed(seed, 0xf154, l.casts)), draw = <T>(xs: { x: T; w: number }[]): T => { let r = rng() * xs.reduce((n, q) => n + q.w, 0); for (const q of xs) { r -= q.w; if (r <= 0) return q.x; } return xs[0]!.x; };
  const all = shoal(p, l, w);
  // (Before anybody has shown you how, and when they have gone quiet here, it's only that.)
  if (!all.length || bitesLeft(l, w.area) <= 0 || (l.casts > 0 && rng() < 0.2)) return { thing: draw(Object.entries(p.water).map(([x, k]) => ({ x, w: k }))) };
  const f = draw(all.map((q) => ({ x: q.fish, w: q.weight }))), big = rng() ** 1.6; // small ones are commoner
  return { fish: f.id, cm: Math.round(f.cm[0] + (f.cm[1] - f.cm[0]) * big) };
}
export const fishBy = (p: LifePlan, id: string): FishDef | undefined => of(p).fish.find((f) => f.id === id);
/** It is on land: how it went decides what you learned. `fresh`: never caught before; `best`: your biggest. */
export function landed(p: LifePlan, l: Life, id: string, cm: number, score: Score): { fresh: boolean; best: boolean } {
  const f = fishBy(p, id)!, v = l.living!, best = cm > (v.best[id] ?? 0), fresh = note(l, id);
  if (best) v.best[id] = cm;
  if (!f.back) give(l, id); else fonder(l, 'eino_fisher', FOND.help);
  practise(p, l, 'fish', 4 + f.level * 2 + score * 2 + (fresh ? 10 : 0));
  return { fresh, best };
}

// ---- The oven and the kettle -------------------------------------------------------------------------------------------

export const bakesNow = (p: LifePlan, l: Life): BakeDef[] => of(p).bakes.filter((b) => b.level <= levelIn(l, 'bake'));
export const brewsNow = (p: LifePlan, l: Life): BrewDef[] => of(p).brews.filter((b) => b.level <= levelIn(l, 'brew'));
export const traysLeft = (l: Life): number => TRAYS + (l.living!.tools.includes('oven') ? 1 : 0) - (l.living!.today.did.tray ?? 0);
export const cupsLeft = (l: Life): number => CUPS + (l.living!.tools.includes('kettle') ? 1 : 0) - (l.living!.today.did.cup ?? 0);
const kitchen = (p: LifePlan, l: Life, id: string): { d: BakeDef; skill: 'bake' | 'brew'; left: number } | undefined => {
  const b = bakesNow(p, l).find((x) => x.id === id), c = brewsNow(p, l).find((x) => x.id === id);
  return b ? { d: b, skill: 'bake', left: traysLeft(l) } : c ? { d: c, skill: 'brew', left: cupsLeft(l) } : undefined;
};
export const canMake = (p: LifePlan, l: Life, id: string): boolean => { const k = kitchen(p, l, id); return Boolean(k && k.left > 0 && Object.entries(k.d.from).every(([x, n]) => has(l, x, n))); };
/** Out of the oven, or off the stove: the better it went, the more there is. */
export function made(p: LifePlan, l: Life, id: string, score: Score): number {
  const k = kitchen(p, l, id);
  if (!k || !canMake(p, l, id)) return 0;
  for (const [x, n] of Object.entries(k.d.from)) take(l, x, n);
  let n = Math.max(1, k.d.makes - (3 - score));
  const t = l.living!.today.did, key = k.skill === 'bake' ? 'tray' : 'cup';
  t[key] = (t[key] ?? 0) + 1;
  if (wayOf(l, 'brew') === 'tea' && k.skill === 'brew') n++;
  give(l, id, n);
  const fresh = note(l, id, n);
  practise(p, l, k.skill, (k.skill === 'bake' ? PRACTICE.tray : PRACTICE.cup) + score * 4 + (fresh ? 8 : 0));
  return n;
}
/** A cup for yourself: you are quicker on your feet for the rest of the day. */
export function drink(l: Life, id: string): boolean {
  if (l.living!.today.cup || !take1(l, id)) return false;
  l.living!.today.cup = id;
  return true;
}
const take1 = (l: Life, id: string): boolean => { if (!has(l, id)) return false; take(l, id); return true; };

/** An hour's help for somebody, once a day each: a wage, practice, and they like you for it. */
export const WAGE: Record<Score, number> = { 1: 18, 2: 26, 3: 34 };
export const HELP: Record<string, { npc: string; skill: string }> = { dough: { npc: 'aino_baker', skill: 'bake' }, bouquet: { npc: 'saga_florist', skill: 'garden' }, hive: { npc: 'elsa_bees', skill: 'garden' } };
export const helpAt = (l: Life, npc: string): string | undefined => Object.keys(HELP).find((k) => HELP[k]!.npc === npc && !l.living!.today.did[`help:${k}`]);
export function helped(p: LifePlan, l: Life, kind: string, score: Score): number {
  const h = HELP[kind]!, coins = WAGE[score];
  l.living!.today.did[`help:${kind}`] = 1;
  earn(l, coins, 'help');
  practise(p, l, h.skill, PRACTICE.help + score * 2);
  fonder(l, h.npc, FOND.help);
  return coins;
}

/** A parcel handed over. */
export function delivered(p: LifePlan, l: Life, npc: string, late: boolean, fraction: number, stars = 3): void {
  const way = wayOf(l, 'post');
  earn(l, (late ? PAY.late : PAY.parcel) + 2 * levelIn(l, 'post') + 2 * Math.max(0, stars - 3) + (way === 'swift' && fraction < 0.42 ? 10 : 0), 'mail');
  practise(p, l, 'post', PRACTICE.parcel);
  fonder(l, npc, FOND.mail + (way === 'kind' ? 8 : 0));
}

// ---- Night -------------------------------------------------------------------------------------------------------------

export const newLiving = (): Living => ({ coins: 50, skills: {}, hearts: {}, book: {}, best: {}, tools: [], crate: {}, asks: [], asked: {}, heard: [], pages: [], week: {}, today: { talked: [], lessons: [], did: {}, earned: {} } });
/** A morning: what was asked for overnight is up on the board. */
export function wake(p: LifePlan, l: Life, seed: number, n: number): void {
  const v = (l.living ??= newLiving());
  if (v.day === n) return;
  v.day = n;
  v.today.did.mail = mailCount(l);
  for (const id of ['night'] as const) if (!l.opened.includes(id)) l.opened.push(id);
  const fresh = newAsks(p, l, seed, n);
  v.asks.push(...fresh);
  for (const a of fresh) v.asked[a.id] = n;
  while (levelIn(l, 'garden') > 0 && l.garden.length < potsOf(l)) l.garden.push(null);
}
/** The crate goes with the night boat, and everything that is counted by the day begins again. `n`: the day that ends. True: the pots will still be wet tomorrow. */
export function restLiving(p: LifePlan, l: Life, seed: number, n: number): boolean {
  const v = l.living!, sold: Record<string, number> = {};
  for (const [id, k] of Object.entries(v.crate)) sold[id] = priceOf(p, l, id, seed, n) * k;
  const crate = Object.values(sold).reduce((a, b) => a + b, 0);
  if (crate) earn(l, crate, 'crate');
  const wet = v.tools.includes('can') && Boolean(v.today.did.water);
  v.last = { earned: v.today.earned, sold };
  v.crate = {};
  v.today = { talked: [], lessons: [], did: {}, earned: {} };
  v.asks = v.asks.filter((a) => a.until > n + 1);
  v.heard = v.heard.slice(-60);
  if (n % WEEK === 0) v.week = {};
  // Compost: what was sown today is a night ahead.
  if (levelIn(l, 'garden') >= 4) l.garden = l.garden.map((q) => (q && q.grown === 1 && (q.wet || wet) && (p.garden!.plants.find((x) => x.id === q.plant)?.nights ?? 1) > 2 ? { ...q, grown: 2 } : q));
  // The net by the bridge fills by itself.
  if (wayOf(l, 'fish') === 'net') {
    const all = of(p).fish.filter((f) => f.level <= 3 && !f.back && f.area.includes('bridge')), rng = mulberry32(hashSeed(seed, 0x9e7, n));
    for (let i = 0; i < 3 && all.length; i++) { const f = all[Math.floor(rng() * all.length)]!; give(l, f.id); note(l, f.id); }
  }
  return wet;
}
/** A slot that fits what is written now. */
export function fitLiving(p: LifePlan, v: Living): Living {
  const keep = <T>(r: Record<string, T>, ok: (id: string) => boolean) => Object.fromEntries(Object.entries(r).filter(([id]) => ok(id))) as Record<string, T>;
  const thing = (id: string) => Boolean(thingOf(p, id)), q = of(p), pages = bookOf(p), folk = (id: string) => id in q.folk;
  return {
    ...v, skills: Object.fromEntries(Object.entries(v.skills).flatMap(([id, s]) => { const d = q.skills.find((x) => x.id === id); return d ? [[id, { ...s, level: Math.min(s.level, d.levels.length) }]] : []; })),
    hearts: keep(v.hearts, folk), book: keep(v.book, (id) => pages.some((x) => x.items.some((y) => y.id === id))), best: keep(v.best, (id) => q.fish.some((f) => f.id === id)),
    tools: v.tools.filter((id) => q.shop.some((g) => g.tool && g.id === id)), crate: keep(v.crate, thing), asks: v.asks.filter((a) => askBy(p, a.id)), asked: keep(v.asked, (id) => Boolean(askBy(p, id))),
    pages: v.pages.filter((id) => pages.some((x) => x.id === id)),
  };
}
/** What the week in town left you: the things of your room and pockets that exist here too. */
export function carryOver(p: LifePlan, l: Life, old: Life): void {
  const known = (id: string) => Boolean(thingOf(p, id));
  for (const [id, n] of Object.entries(old.bag)) if (known(id)) l.bag[id] = (l.bag[id] ?? 0) + Math.min(5, n);
  l.room = Object.fromEntries(Object.entries(old.room).filter(([slot, id]) => known(id) && p.slots.some((s) => s.id === slot)));
  l.had = [...new Set([...l.had, ...old.had.filter(known)])];
}

/** The few things worth doing next, for the list on the left. */
export interface Hint { id: string; icon: string; text: string; how: string; /** Whom it is about. */ npc?: string }
export function hintsNow(p: LifePlan, l: Life, n: number, name: (npc: string) => string): Hint[] {
  const out: Hint[] = [];
  for (const s of lessonsReady(p, l, n)) out.push({ npc: s.teacher, id: `learn_${s.id}`, icon: '🎓', text: `${name(s.teacher)} can show you more`, how: `${s.name}: ${nextLevel(p, l, s.id)!.gives}` });
  for (const x of l.living!.asks) { const a = askBy(p, x.id)!, ok = has(l, a.item, a.n), t = thingOf(p, a.item)!; out.push({ npc: a.npc, id: `ask_${a.id}`, icon: t.icon, text: `${a.n > 1 ? `${a.n} × ${t.name.toLowerCase()}` : t.name} for ${name(a.npc)}`, how: ok ? 'You have it: talk to them, and then once more.' : `${a.text} (${x.until > n + 1 ? 'by tomorrow night' : 'by tonight'})` }); }
  if (l.garden.some((q) => q && !q.wet)) out.push({ id: 'water', icon: '💧', text: 'Your pots want water', how: 'By your own door. They grow at night.' });
  if (levelIn(l, 'fish') && (l.living!.today.did['cast:bridge'] ?? 0) < 1) out.push({ id: 'fish', icon: '🎣', text: 'See what bites today', how: 'Stand still at the edge of the canal: {hook}.' });
  const crate = sellable(p, l).filter((t) => t.kind !== 'mat');
  if (crate.length) out.push({ id: 'crate', icon: '📦', text: 'You could sell something', how: 'Your crate at home goes with the night boat.' });
  if ([...bakesNow(p, l), ...brewsNow(p, l)].some((x) => canMake(p, l, x.id)) && !l.living!.today.did.tray && !l.living!.today.did.cup) out.push({ id: 'kitchen', icon: '🔥', text: 'The stove at home is free', how: 'You have all you need for something.' });
  return out;
}

/** Sown, watered and picked: what a gardener learns by. */
export function gathered(p: LifePlan, l: Life, got: Record<string, number>): Record<string, number> {
  const more: Record<string, number> = { ...got };
  for (const id of Object.keys(got)) {
    if (wayOf(l, 'garden') === 'kitchen' && thingOf(p, id)?.kind === 'crop') { give(l, id); more[id] = got[id]! + 1; }
    note(l, id, more[id]!);
  }
  practise(p, l, 'garden', PRACTICE.pick);
  return more;
}
