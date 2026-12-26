import { mulberry32 } from './rng';
import { hashSeed, type StampEffect } from './stamps';
import type { Ask, Life, Living } from './storyslot';
import type { StoryBlock } from './dayplan';
import type { StoryDay } from './story';
import { give, has, make, take, thingOf, type Build, type Help, type LifePlan, type Thing } from './town';
import type { Score } from './townwork';

/**
 * Town life without an end (docs/plans/L3-town-life.md): days made from a seed instead of written ones, skills that grow
 * by doing and open up through the people who teach them, hearts, coins, the crate, requests, and the collection book.
 * Pure rules on a `Living` (saved inside the story's slot). What exists is written in `story/life/living.json`.
 */

// ---- Content -------------------------------------------------------------------------------------------------

/** One step of a skill: what it takes and what it opens. `ways`: at this step you choose one of two. */
export interface LevelDef { gives: string; practice: number; hearts: number; /** Not before this day. */ day?: number; /** Another skill it rests on: no gliding on the wind before you can glide. */ need?: [string, number]; effects?: StampEffect[]; /** ...and these only in rain and in a storm. */ rough?: StampEffect[]; /** Short cuts (of the level) that are open from the next morning on. */ paths?: string[]; /** What it does for you from then on, as a tool would. */ perks?: Record<string, number>; daily?: Record<string, number>; lesson: string }
export interface SkillPlan { id: string; name: string; icon: string; teacher: string; /** How it is practised, in a line. */ how: string; levels: LevelDef[]; ways?: { id: string; name: string; text: string }[]; /** A move: practised with your legs out in the town (`moved`), not out of a book. */ move?: true }
export type Area = 'reeds' | 'bridge' | 'mouth' | 'pier';
export type Hour = 'day' | 'dusk' | 'night';
export interface FishDef {
  id: string; name: string; icon: string; area: Area[]; hour?: Hour[]; level: number; /** The skill that the level is of (none: fishing). */ skill?: string; weight: number; cm: [number, number]; price: number; pull: number;
  /** Bites more in the rain. */ rain?: number; /** Only with this way of fishing. */ way?: string; /** It goes back in the water: a rare one. */ back?: true;
  about: string; hint: string;
}
export interface BakeDef { id: string; name: string; icon: string; level: number; /** Another skill that it takes besides. */ need?: [string, number]; from: Record<string, number>; makes: number; price: number; about: string }
export interface BrewDef extends BakeDef { /** The water in °C, and minutes in the pot: what a good cup needs. */ heat: [number, number]; steep: [number, number] }
export interface Good { id: string; npc: string; price: number; /** The skill level it takes to be offered it. */ level?: [string, number]; /** A tool: bought once, and it does this. */ tool?: Help & { name: string; icon: string } }
export interface Friend { likes: string[]; loves: string[]; birthday: number; /** Where they live, if it is beyond the canal. */ far?: string; /** ...and at Noora's café on this day of the week (1: Monday). */ visits?: number }
/** A stop of the post bus. `far`: whose homes are there (`Friend.far`). */
export interface BusStop { id: string; name: string; icon: string; far?: string; about?: string; /** No bus goes there: on foot, from town. */ walk?: true; /** Nobody gets there before this stands (a `Build`): neither do their letters, birthdays and lessons get to you. */ behind?: string }
/** One step of an errand: whom it is with, what you bring them, and what you have from it. Its words are the scene `at quest <errand> <step>`. */
export interface QuestStep { with: string; /** For the list of things to do. */ text: string; how: string; needs?: Record<string, number>; gives?: Record<string, number>; coins?: number; hearts?: Record<string, number>; /** Something of the town's is ready in the morning (a `Build`). */ lays?: string; /** Not before the day after the last step. */ later?: true }
/** An errand for somebody, in steps. `after`: another errand that has to be done, or something that has to stand. */
export interface Quest { id: string; name: string; icon: string; day?: number; after?: { quest?: string; built?: string }; steps: QuestStep[]; /** What it was all for. */ done: string }
/** Something at a counter: good for today, or into your bag. */
export interface MenuItem extends Omit<Help, 'daily'> { id: string; icon: string; name: string; price: number; /** It is the day's cup. */ cup?: boolean; gives?: Record<string, number>; /** Comes with the boat in the morning: so many draws, and what may be in it (how often). */ parcel?: { draws: number; from: Record<string, number> } }
/** A house you can go into: its step, who keeps it, and what there is. */
export interface PlaceDef {
  id: string; name: string; icon: string; door: [number, number, number]; keeper: string; art: string; about: string; /** When the keeper is out. */ out: string;
  menu?: MenuItem[]; visitors?: boolean; gossip?: boolean; ledger?: boolean; board?: boolean; reads?: boolean;
}
export interface EventDef { id: string; icon: string; name: string; text: string; /** A kind of thing sells for more. */ pays?: { kind: string; by: number }; bites?: string; finds?: number; cheap?: number; hearts?: number }
export interface AskDef { id: string; npc: string; item: string; n: number; level?: [string, number]; text: string }
export interface BookPage { id: string; name: string; icon: string; reward: number; items: { id: string; hint: string }[] }
/** Work on your own home: done overnight, one job at a time, and there to be seen from then on. */
export interface Work extends Help { id: string; icon: string; name: string; about: string; price: number; after?: string; cosy: number }
/** Something you pay for, for the whole town, once a week: it is on the next day. `fond`: what everybody (`all`: beyond the canal too) thinks of you for it. */
export interface Treat extends Help { id: string; icon: string; name: string; price: number; fond: number; all?: true; fest?: 'fireworks'; blocks?: StoryBlock[]; folk?: { npc: string; haunt: string }[] }
/** How cosy a room has to be to be called that, and what it does then. */
export interface Rank extends Help { from: number; name: string }
export interface LivingPlan {
  quests: Quest[];
  works: Work[]; paints: { id: string; name: string; wall: string; low: string }[]; catalogue: { id: string; price: number }[]; treats: Treat[]; ranks: Rank[];
  skills: SkillPlan[]; fish: FishDef[]; bakes: BakeDef[]; brews: BrewDef[]; shop: Good[];
  folk: Record<string, Friend>; events: EventDef[]; asks: AskDef[]; mail: string[]; book: BookPage[];
  /** What the morning says, by weather. */
  mornings: Record<Sky, string[]>;
  weekdays: string[];
  /** What can be held up in a lesson, and what is written under it. */
  models: Record<string, string>;
  /** Doors to go in at, what people say in there, and the pages in the school library. */
  /** The districts that are open, the bus that goes round them, and other water than the canal to fish in. */
  open: string[]; bus: BusStop[]; waters: { area: Area; pos: [number, number, number]; size: [number, number, number] }[];
  places: PlaceDef[]; chat: Record<string, string[]>; reads: { id: string; name: string; text: string }[];
}
export type Sky = 'clear' | 'rain' | 'fog' | 'gale';

export const SEASON = 14, WEEK = 7, HEART = 100, HEARTS = 10, BITES = 6, TRAYS = 2, CUPS = 3;
export const PAY = { parcel: 20, late: 12, far: 28, request: 1.6 } as const;
/** What makes people fond of you. */
export const FOND = { talk: 15, mail: 20, like: 20, love: 40, plain: 6, request: 30, supper: 50, help: 15, lesson: 25, craft: 10 } as const;
/** ...and what a skill learns from. */
export const PRACTICE = { parcel: 8, sow: 3, water: 2, pick: 14, tray: 10, cup: 7, help: 12, answer: 10, craft: 7, fresh: 9, read: 8 } as const;
/** What the moves learn from: a second of gliding, sledding or being carried up by the wind; a jump in the air or off a wall, a dash, a swing on the Hook, mail handed over in passing. So much of it counts in a day. */
export const MOVES = { glide: 1, sled: 1, wind: 1, leap: 1, dash: 1, line: 4, trade: 12, day: 40 } as const;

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
/** So many birthdays don't fit into a fortnight: they come round every six weeks, one a day at the most. */
export const ROUND = 42;
export const birthdayIn = (f: Friend, n: number): number => (f.birthday - 1 - ((n - 1) % ROUND) + ROUND) % ROUND;
export const birthdayOn = (p: LifePlan, n: number): string | undefined => Object.entries(of(p).folk).find(([, f]) => !birthdayIn(f, n))?.[0];
/** Can you get there (and they to you)? */
const shut = (p: LifePlan, l: Life | undefined, s: BusStop | undefined): boolean => Boolean(s?.behind && !l?.built.includes(s.behind));
export const stopsOpen = (p: LifePlan, l: Life | undefined): BusStop[] => of(p).bus.filter((s) => !shut(p, l, s));
/** The districts you can walk about in. */
export const openNow = (p: LifePlan, l: Life | undefined): string[] => [...of(p).open, ...stopsOpen(p, l).filter((s) => s.behind).map((s) => s.id)];
const stopOf = (p: LifePlan, npc: string): BusStop | undefined => { const far = of(p).folk[npc]?.far; return far ? of(p).bus.find((s) => s.far === far) : undefined; };
/** Is this person part of your life yet? */
export const within = (p: LifePlan, l: Life | undefined, npc: string): boolean => !shut(p, l, stopOf(p, npc));
export const folkNow = (p: LifePlan, l: Life | undefined): string[] => Object.keys(of(p).folk).filter((id) => within(p, l, id));
/** Somebody has a birthday today, and you can get there. */
export const partyOn = (p: LifePlan, l: Life, n: number): string | undefined => { const id = birthdayOn(p, n); return id && within(p, l, id) ? id : undefined; };
/** The mail of a day: who gets what. The first few of these go out, more of them as the post office trusts you. */
export function mailFor(p: LifePlan, seed: number, n: number): { id: string; def: string; to: string }[] {
  const folk = mixed(Object.keys(of(p).folk).filter((id) => id !== 'halla_post' && !of(p).folk[id]!.far), hashSeed(seed, 0x3a11, n)), defs = mixed(of(p).mail, hashSeed(seed, 0x3a12, n));
  return folk.slice(0, 6).map((to, i) => ({ id: `d${n}_${i}`, def: defs[i % defs.length]!, to }));
}
/** A parcel for somebody beyond the canal, who is at home today. `sea`: for those behind the ferry as well. */
export function farMail(p: LifePlan, seed: number, n: number, sea = false): { id: string; def: string; to: string } {
  const folk = Object.keys(of(p).folk).filter((id) => of(p).folk[id]!.far && (sea || !stopOf(p, id)?.behind) && visitorOn(p, n) !== id), rng = mulberry32(hashSeed(seed, 0xfa2, n)), one = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
  return { id: `f${n}_${sea ? 1 : 0}`, to: one(folk), def: one(of(p).mail) };
}
/** Who has come over from another district today. */
export const visitorOn = (p: LifePlan, n: number): string | undefined => Object.keys(of(p).folk).find((id) => of(p).folk[id]!.visits === ((n - 1) % WEEK) + 1);
export const mailCount = (l: Life): number => 4 + (levelIn(l, 'post') >= 3 ? 1 : 0) + (levelIn(l, 'post') >= 5 ? 1 : 0);
/** The id of a parcel: the day it came, and which one (`f`: for beyond the canal). */
export const PARCEL = /^[df](\d+)_\d$/;
/** A parcel by its id: what was left over from another day is found again. */
export const parcelBy = (p: LifePlan, seed: number, id: string): { id: string; def: string; to: string } | undefined => { const m = PARCEL.exec(id); return m ? [...mailFor(p, seed, Number(m[1])), farMail(p, seed, Number(m[1])), farMail(p, seed, Number(m[1]), true)].find((x) => x.id === id) : undefined; };

/** A day as the story engine wants it: the written one is only its frame. */
export function livingDay(p: LifePlan, frame: StoryDay, seed: number, n: number, l: Life | undefined): StoryDay {
  const sky = skyOf(seed, n), ev = eventOf(p, seed, n), says = of(p).mornings[sky];
  return {
    ...frame, title: ev ? `${dayName(p, n)}: ${ev.name}` : dayName(p, n), recap: says[mulberry32(hashSeed(seed, 0x5a75, n))() * says.length | 0]!,
    ...(sky === 'rain' ? { rain: true } : {}), weather: sky === 'fog' || sky === 'gale' ? sky : 'clear', mail: [...mailFor(p, seed, n).slice(0, l?.living?.today.did.mail ?? 4), ...(l?.living?.today.did.far ? [farMail(p, seed, n, l.living.today.did.far > 1)] : [])],
    // Whoever has come over to the café isn't at home.
    absent: [...(visitorOn(p, n) ? [visitorOn(p, n)!] : []), ...Object.keys(of(p).folk).filter((id) => !within(p, l, id))],
  };
}
export const dayName = (p: LifePlan, n: number): string => of(p).weekdays[(n - 1) % WEEK]!;

// ---- Skills and their teachers --------------------------------------------------------------------------------

/** The next step of a skill, if there is one. */
export const nextLevel = (p: LifePlan, l: Life, id: string): LevelDef | undefined => skillPlan(p, id).levels[levelIn(l, id)];
/** What is still missing for it: nothing left means the teacher is waiting for you. */
export function missingFor(p: LifePlan, l: Life, id: string, n: number): { practice: number; hearts: number; day: number; /** The skill to learn first. */ need?: [string, number] } | undefined {
  const q = nextLevel(p, l, id);
  return q && { practice: Math.max(0, q.practice - (l.living!.skills[id]?.practice ?? 0)), hearts: Math.max(0, q.hearts - heartsOf(l, skillPlan(p, id).teacher)), day: Math.max(0, (q.day ?? 1) - n), ...(q.need && levelIn(l, q.need[0]) < q.need[1] ? { need: q.need } : {}) };
}
export const isReady = (p: LifePlan, l: Life, id: string, n: number): boolean => { if (!within(p, l, skillPlan(p, id).teacher)) return false; const m = missingFor(p, l, id, n); return Boolean(m && !m.practice && !m.hearts && !m.day && !m.need); };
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
/** The courier has moved: practice for whoever taught it, up to so much a day. */
export function moved(p: LifePlan, l: Life, id: Exclude<keyof typeof MOVES, 'day'>, n = 1): void {
  if (levelIn(l, id)) practise(p, l, id, Math.min(n * MOVES[id], MOVES.day - (l.living!.today.did[`practice:${id}`] ?? 0)));
}
/** The short cuts somebody has told you about. */
export const pathsOf = (p: LifePlan, l: Life): string[] => of(p).skills.flatMap((s) => s.levels.slice(0, levelIn(l, s.id)).flatMap((q) => q.paths ?? []));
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
  if (id === 'garden') morePots(p, l);
  return { skill: id, level: s.level + 1, gives: q.gives, points: id === 'post' ? 2 : 0 };
}
export const chooseWay = (l: Life, id: string, way: string): void => { (l.living!.skills[id] ??= { level: 0, practice: 0 }).way = way; };

/** What you can do with your own legs and hands: from lessons, tools, and the cup you had. */
export const livingKit = (p: LifePlan, l: Life, sky: Sky = 'clear'): StampEffect[] => [
  ...p.kit, ...of(p).skills.flatMap((s) => s.levels.slice(0, levelIn(l, s.id)).flatMap((q) => [...(q.effects ?? []), ...(sky === 'rain' || sky === 'gale' ? q.rough ?? [] : [])])),
  ...helps(p, l).flatMap((h) => h.effects ?? []),
  ...(l.living!.today.cup ? [{ stat: 'walk', op: 'mul', value: wayOf(l, 'brew') === 'coffee' ? 1.18 : 1.1 } as StampEffect] : []),
];

// ---- What helps you -----------------------------------------------------------------------------------------------

const menuItem = (p: LifePlan, id: string): MenuItem | undefined => of(p).places.flatMap((x) => x.menu ?? []).find((x) => x.id === id);
/** Everything that does something for you now: tools, what you made to wear and work with, what the town has built, and what you used today. */
export const helps = (p: LifePlan, l: Life): { perks?: Record<string, number> | undefined; effects?: StampEffect[] | undefined; daily?: Record<string, number> | undefined }[] => [
  ...l.living!.tools.flatMap((id) => of(p).shop.find((g) => g.id === id && g.tool)?.tool ?? thingOf(p, id)?.gear ?? []),
  ...of(p).skills.flatMap((s) => s.levels.slice(0, levelIn(l, s.id)).flatMap((q) => (q.perks || q.daily ? [{ perks: q.perks, daily: q.daily }] : []))),
  ...l.built.flatMap((id) => { const b = p.builds.find((x) => x.id === id); return b ? [{ perks: b.perks, daily: b.daily }] : []; }),
  ...worksDone(p, l), ...ranksOf(p, l), ...(treatOn(p, l) ? [treatOn(p, l)!] : []),
  ...(l.living!.today.used ?? []).flatMap((id) => thingOf(p, id)?.use ?? menuItem(p, id) ?? []),
];
/** All perks of a kind added up: the one place where a tool, a coat or a jetty makes a difference. */
export const bonus = (p: LifePlan, l: Life, kind: string): number => helps(p, l).reduce((n, h) => n + (h.perks?.[kind] ?? 0), 0);
/** Something for the day out of your bag: one of each kind a day. */
export function useUp(p: LifePlan, l: Life, id: string): boolean {
  const t = l.living!.today;
  if (!thingOf(p, id)?.use || t.used?.includes(id) || !has(l, id)) return false;
  take(l, id);
  (t.used ??= []).push(id);
  return true;
}
/** How cosy your room is, and what that is worth at supper. */
export const cosiness = (p: LifePlan, l: Life): number => Object.values(l.room).reduce((n, id) => n + (thingOf(p, id!)?.cosy ?? 0), 0) + (l.living ? worksDone(p, l).reduce((n, w) => n + w.cosy, 0) : 0);

// ---- Your home, the catalogue, and a treat for the town ------------------------------------------------------------------

export const worksDone = (p: LifePlan, l: Life): Work[] => of(p).works.filter((w) => l.living!.works.includes(w.id));
/** What your room is called by now (and what it was called before: what that did, it still does). */
export const ranksOf = (p: LifePlan, l: Life): Rank[] => { const n = cosiness(p, l); return of(p).ranks.filter((r) => r.from <= n); };
export const nextRank = (p: LifePlan, l: Life): Rank | undefined => { const n = cosiness(p, l); return of(p).ranks.find((r) => r.from > n); };
/** The jobs that could be done, in order: not what waits for another one. */
export const worksOpen = (p: LifePlan, l: Life): Work[] => of(p).works.filter((w) => !l.living!.works.includes(w.id) && (!w.after || l.living!.works.includes(w.after)));
/** The one that is being done tonight. */
export const workTonight = (p: LifePlan, l: Life): Work | undefined => of(p).works.find((w) => l.living!.ordered.includes(w.id));
const pays = (l: Life, price: number): boolean => { if (l.living!.coins < price) return false; l.living!.coins -= price; return true; };
export function orderWork(p: LifePlan, l: Life, id: string): boolean {
  const w = worksOpen(p, l).find((x) => x.id === id);
  if (!w || workTonight(p, l) || !pays(l, w.price)) return false;
  l.living!.ordered.push(id);
  return true;
}
/** The colour of the walls, once they have been painted. */
export function paintWalls(p: LifePlan, l: Life, id: string): boolean {
  if (!l.living!.works.includes('paint') || !of(p).paints.some((x) => x.id === id)) return false;
  l.living!.paint = id;
  return true;
}
/** Six pieces a week, and another page every Monday. */
export const PAGE = 6;
export const cataloguePage = (p: LifePlan, n: number): { at: number; of: number; items: { id: string; price: number }[]; /** Days until it is turned. */ turns: number } => {
  const all = of(p).catalogue, pages = Math.ceil(all.length / PAGE), at = Math.floor((n - 1) / WEEK) % pages;
  return { at, of: pages, items: all.slice(at * PAGE, (at + 1) * PAGE), turns: WEEK - ((n - 1) % WEEK) };
};
/** It is yours, or on its way. */
export const ownsPiece = (l: Life, id: string): boolean => l.living!.ordered.includes(id) || l.had.includes(id);
export function orderPiece(p: LifePlan, l: Life, id: string, n: number): boolean {
  const g = cataloguePage(p, n).items.find((x) => x.id === id);
  if (!g || ownsPiece(l, id) || !pays(l, g.price)) return false;
  l.living!.ordered.push(id);
  return true;
}
export const isPiece = (p: LifePlan, id: string): boolean => of(p).catalogue.some((x) => x.id === id);
/** What is on in town today because you paid for it, and what will be tomorrow. */
export const treatOn = (p: LifePlan, l: Life, n = l.living!.day ?? 0): Treat | undefined => of(p).treats.find((t) => l.living!.treats[t.id] === n);
export const treatNext = (p: LifePlan, l: Life): Treat | undefined => treatOn(p, l, (l.living!.day ?? 0) + 1);
/** Days until the town could have this one again: once a week is plenty. */
export const treatWait = (l: Life, id: string): number => Math.max(0, (l.living!.treats[id] ?? -WEEK) + WEEK - (l.living!.day ?? 0) - 1);
export function orderTreat(p: LifePlan, l: Life, id: string): boolean {
  const t = of(p).treats.find((x) => x.id === id);
  if (!t || treatNext(p, l) || treatWait(l, id) || !pays(l, t.price)) return false;
  l.living!.treats[id] = (l.living!.day ?? 0) + 1;
  return true;
}

// ---- Making things ----------------------------------------------------------------------------------------------------

/** Made at the bench: how many, and whether it is the first of its kind. It teaches the skill that it takes. */
export function craft(p: LifePlan, l: Life, id: string): { n: number; fresh: boolean } | undefined {
  const t = thingOf(p, id);
  if (!t || !make(p, l, id)) return undefined;
  const n = t.makes ?? 1, fresh = note(l, id, n);
  practise(p, l, t.need?.[0] ?? 'make', PRACTICE.craft + (t.need?.[1] ?? 1) * 2 + (fresh ? PRACTICE.fresh : 0));
  morePots(p, l);
  return { n, fresh };
}
/** What you could make now, or nearly: how many kinds are still ahead, by skill. */
export const shutRecipes = (p: LifePlan, l: Life, group: string): Thing[] => p.things.filter((t) => t.from && t.group === group && t.need && levelIn(l, t.need[0]) < t.need[1]);

// ---- The town's projects ------------------------------------------------------------------------------------------------

export const projects = (p: LifePlan, l: Life): Build[] => p.builds.filter((b) => b.cost && (b.after ?? 0) <= l.built.filter((id) => p.builds.some((x) => x.id === id && x.cost)).length);
export const gaveTo = (l: Life, b: string, what: string): number => l.living!.gave[`${b}:${what}`] ?? 0;
export const stillNeeds = (l: Life, b: Build): { things: Record<string, number>; coins: number } => ({
  things: Object.fromEntries(Object.entries(b.cost ?? {}).flatMap(([id, n]) => { const k = n - gaveTo(l, b.id, id); return k > 0 ? [[id, k]] : []; })), coins: Math.max(0, (b.coins ?? 0) - gaveTo(l, b.id, 'coins')),
});
const standing = (l: Life, id: string): boolean => l.built.includes(id) || l.laid.includes(id);
/** All that you have of what it takes, or a quarter of the coins. What is complete stands in the morning. */
export function chipIn(p: LifePlan, l: Life, id: string, what: 'things' | 'coins'): Record<string, number> {
  const b = projects(p, l).find((x) => x.id === id), v = l.living!, got: Record<string, number> = {};
  if (!b || standing(l, id)) return got;
  const need = stillNeeds(l, b);
  if (what === 'coins') { const n = Math.min(need.coins, v.coins, Math.ceil((b.coins ?? 0) / 4)); if (n > 0) { v.coins -= n; got.coins = n; } }
  else for (const [k, n] of Object.entries(need.things)) { const give_ = Math.min(n, l.bag[k] ?? 0); if (give_) { take(l, k, give_); got[k] = give_; } }
  for (const [k, n] of Object.entries(got)) v.gave[`${id}:${k}`] = gaveTo(l, id, k) + n;
  const left = stillNeeds(l, b);
  if (Object.keys(got).length && !left.coins && !Object.keys(left.things).length) {
    l.laid.push(id);
    for (const npc of Object.keys(of(p).folk)) if (!of(p).folk[npc]!.far) fonder(l, npc, FOND.craft); // (the whole town hears of it)
  }
  return got;
}

// ---- Indoors ----------------------------------------------------------------------------------------------------------------

/** The houses that have a door for you, wherever you can get to. */
export const placesNow = (p: LifePlan, l: Life): PlaceDef[] => of(p).places.filter((x) => within(p, l, x.keeper));
export const placeBy = (p: LifePlan, id: string): PlaceDef => of(p).places.find((x) => x.id === id)!;
export const hadToday = (l: Life, item: MenuItem): boolean => (item.cup ? Boolean(l.living!.today.cup) : Boolean(l.living!.today.used?.includes(item.id)));
/** Bought at a counter: once a day each, and it does you good until tonight. */
export function order(p: LifePlan, l: Life, id: string): boolean {
  const m = menuItem(p, id), v = l.living!;
  if (!m || v.coins < m.price || hadToday(l, m)) return false;
  v.coins -= m.price;
  if (m.cup) v.today.cup = 'coffee'; else (v.today.used ??= []).push(id);
  for (const [k, n] of Object.entries(m.gives ?? {})) give(l, k, n);
  return true;
}
/** One page a day, those you haven't read first. What it is about sinks in somewhere: practice in what you know least of. */
export function readPage(p: LifePlan, l: Life, seed: number, n: number): { id: string; name: string; text: string; skill: string } | undefined {
  const v = l.living!, all = of(p).reads;
  if (v.today.did.read) return undefined;
  const left = all.filter((r) => !v.book[r.id]), from = left.length ? left : all, page = from[Math.floor(mulberry32(hashSeed(seed, 0x4ead, n))() * from.length)]!;
  v.today.did.read = 1;
  note(l, page.id);
  const know = of(p).skills.filter((s) => !s.move && nextLevel(p, l, s.id) && levelIn(l, s.id) > 0).sort((a, b) => v.skills[a.id]!.level - v.skills[b.id]!.level || v.skills[a.id]!.practice - v.skills[b.id]!.practice)[0];
  if (know) practise(p, l, know.id, PRACTICE.read);
  return { ...page, skill: know?.name ?? '' };
}
/** What the café is talking about: something that somebody would love to have. A different person every day. */
export function gossip(p: LifePlan, l: Life, seed: number, n: number): { npc: string; item: string } {
  const folk = mixed(folkNow(p, l), hashSeed(seed, 0x905, Math.floor((n - 1) / folkNow(p, l).length))), npc = folk[(n - 1) % folk.length]!, loves = of(p).folk[npc]!.loves;
  return { npc, item: loves[Math.floor(mulberry32(hashSeed(seed, 0x906, n))() * loves.length)]! };
}
/** One line for each person each day. */
export const chatOf = (p: LifePlan, npc: string, seed: number, n: number): string | undefined => { const c = of(p).chat[npc]; return c && c[(n + (seed % c.length)) % c.length]; };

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
  fonder(l, npc, FOND.talk * (eventOf(p, seed, n)?.hearts ?? 1) + bonus(p, l, 'talk'));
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
  const taste = tasteOf(p, npc, item), points = fonder(l, npc, (FOND[taste] + bonus(p, l, 'gift')) * (birthdayOn(p, n) === npc ? 4 : 1));
  return { taste, points };
}
/** So much of it can be felt at supper. The rest is for looking at, and for what people call it. */
export const COSY = 40;
/** Supper is over: once a week it makes a real difference. */
export function feasted(p: LifePlan, l: Life, npc: string): number {
  if (l.living!.week[`supper:${npc}`]) return 0;
  l.living!.week[`supper:${npc}`] = 1;
  return fonder(l, npc, Math.round((FOND.supper + bonus(p, l, 'supper') + 2 * Math.min(COSY, cosiness(p, l))) * (wayOf(l, 'bake') === 'host' ? 1.5 : 1)));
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
  return Math.round(t.price * way * (1 + bonus(p, l, 'pay') + bonus(p, l, `pay_${t.kind}`)) * (pays && pays.kind === t.kind ? pays.by : 1));
}
/** The boat has room for three of a kind at the full price; what is over brings half. A mixed crate pays best. */
export const FULL = 3;
export const paidFor = (each: number, k: number): number => each * Math.min(k, FULL) + Math.round((each * Math.max(0, k - FULL)) / 2);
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
// ---- Beyond the canal ----------------------------------------------------------------------------------------------

/** "on the Hill", "in Chinatown". */
export const livesAt = (far: string): string => `${far === 'the Skerries' || far === 'the Hill' || far === 'the Island' || far === 'the Lighthouse Cliffs' ? 'on' : far === 'Fog Point' ? 'at' : 'in'} ${far}`;
/** The timetable: where the bus goes from here, who is at home there, and who has something to show you. */
export const busNow = (p: LifePlan, l: Life, n: number, here: string): (BusStop & { folk: { npc: string; ready: boolean }[] })[] => stopsOpen(p, l).filter((s) => s.id !== here).map((s) => ({
  ...s, folk: Object.keys(of(p).folk).filter((id) => s.far && of(p).folk[id]!.far === s.far && visitorOn(p, n) !== id).map((npc) => ({ npc, ready: Boolean(readyWith(p, l, npc, n)) })),
}));
/** What Arvo has taught you to see coming: the sky of the next days, and in the end what is on in town, too. */
export function forecast(p: LifePlan, l: Life, seed: number, n: number): { n: number; day: string; sky: Sky; event?: EventDef }[] {
  const lv = levelIn(l, 'sky');
  return Array.from({ length: lv >= 2 ? WEEK : lv ? 2 : 0 }, (_, i) => { const d = n + 1 + i, ev = lv >= 2 ? eventOf(p, seed, d) : undefined; return { n: d, day: dayName(p, d), sky: skyOf(seed, d), ...(ev ? { event: ev } : {}) }; });
}

/** What somebody has for sale to you. */
export const goodsOf = (p: LifePlan, l: Life, npc: string): Good[] => of(p).shop.filter((g) => g.npc === npc && knows(l, g.level) && !(g.tool && l.living!.tools.includes(g.id)));
export const costOf = (p: LifePlan, g: Good, seed: number, n: number): number => Math.round(g.price * (g.tool ? 1 : eventOf(p, seed, n)?.cheap ?? 1));
export function buy(p: LifePlan, l: Life, id: string, npc: string, seed: number, n: number): boolean {
  const g = goodsOf(p, l, npc).find((x) => x.id === id), cost = g ? costOf(p, g, seed, n) : 0, v = l.living!;
  if (!g || v.coins < cost) return false;
  v.coins -= cost;
  if (g.tool) { v.tools.push(g.id); morePots(p, l); } else give(l, id);
  return true;
}
export const potsOf = (p: LifePlan, l: Life): number => 4 + (levelIn(l, 'garden') >= 3 ? 2 : 0) + bonus(p, l, 'pots');
function morePots(p: LifePlan, l: Life): void { while (levelIn(l, 'garden') > 0 && l.garden.length < potsOf(p, l)) l.garden.push(null); }

// ---- Requests ----------------------------------------------------------------------------------------------------

export const askBy = (p: LifePlan, id: string): AskDef | undefined => of(p).asks.find((a) => a.id === id);
export const rewardOf = (p: LifePlan, a: AskDef): number => Math.max(30, Math.round(((thingOf(p, a.item)?.price ?? 8) * a.n * PAY.request) / 5) * 5);
/** Two new ones each morning, that you could do, and none that was up in the last ten days. Each may take until tomorrow night. */
export function newAsks(p: LifePlan, l: Life, seed: number, n: number): Ask[] {
  const v = l.living!, busy = new Set(v.asks.map((a) => askBy(p, a.id)?.npc));
  // (Whoever lives far away asks only somebody they know.)
  const can = mixed(of(p).asks.filter((a) => knows(l, a.level) && within(p, l, a.npc) && (!of(p).folk[a.npc]?.far || (v.hearts[a.npc] ?? 0) > 0) && (v.asked[a.id] === undefined || n - v.asked[a.id]! >= 10)), hashSeed(seed, 0xa5c5, n)), out: Ask[] = [];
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

// ---- Errands ------------------------------------------------------------------------------------------------------

/** How many steps of it are done; and the day of the last one. (Saved as day × 100 + steps: they only ever go up.) */
export const stepsDone = (l: Life, id: string): number => (l.living?.quests[id] ?? 0) % 100;
const stepDay = (l: Life, id: string): number => Math.floor((l.living?.quests[id] ?? 0) / 100);
export const questDone = (p: LifePlan, l: Life, id: string): boolean => stepsDone(l, id) >= (of(p).quests.find((q) => q.id === id)?.steps.length ?? Infinity);
export interface QuestNow { quest: Quest; step: QuestStep; /** Which one, counted from 1. */ at: number; /** You have all that it takes. */ ready: boolean }
/** The errands that go on today, each at the step where it is. */
export const questsNow = (p: LifePlan, l: Life, n: number): QuestNow[] => of(p).quests.flatMap((quest) => {
  const done = stepsDone(l, quest.id), step = quest.steps[done], after = quest.after ?? {};
  if (!step || (!done && ((quest.day ?? 1) > n || (after.quest && !questDone(p, l, after.quest)) || (after.built && !l.built.includes(after.built)))) || (step.later && stepDay(l, quest.id) >= n) || !within(p, l, step.with)) return [];
  return [{ quest, step, at: done + 1, ready: Object.entries(step.needs ?? {}).every(([id, k]) => has(l, id, k)) }];
});
/** What this person is waiting for, and you have. */
export const questWith = (p: LifePlan, l: Life, npc: string, n: number): QuestNow | undefined => questsNow(p, l, n).find((q) => q.step.with === npc && q.ready);
export interface QuestGot { quest: Quest; over: boolean; gives: Record<string, number>; coins: number }
/** The words of a step have been said: what you brought changes hands, and what there is for it. */
export function questStep(p: LifePlan, l: Life, id: string, n: number): QuestGot | undefined {
  const q = questsNow(p, l, n).find((x) => x.quest.id === id && x.ready);
  if (!q) return undefined;
  const s = q.step;
  for (const [x, k] of Object.entries(s.needs ?? {})) take(l, x, k);
  // (Something to wear or work with is at work from now on, like what you make yourself.)
  for (const [x, k] of Object.entries(s.gives ?? {})) { if (!thingOf(p, x)?.gear) give(l, x, k); else if (!l.living!.tools.includes(x)) l.living!.tools.push(x); note(l, x, k); }
  if (s.coins) earn(l, s.coins, 'request');
  for (const [who, k] of Object.entries({ [s.with]: FOND.request, ...s.hearts })) fonder(l, who, k);
  if (s.lays && !standing(l, s.lays)) l.laid.push(s.lays);
  l.living!.quests[id] = n * 100 + q.at;
  return { quest: q.quest, over: q.at === q.quest.steps.length, gives: s.gives ?? {}, coins: s.coins ?? 0 };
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

/** The canal from the reeds in the west to the mouth of the harbour in the east, and the sea at Fog Point. */
export const areaAt = (p: LifePlan, x: number, z: number): Area => of(p).waters.find((w) => Math.abs(x - w.pos[0]) <= w.size[0] / 2 && Math.abs(z - w.pos[2]) <= w.size[2] / 2)?.area ?? (x < -12 ? 'reeds' : x > 14 ? 'mouth' : 'bridge');
export const AREA: Record<Area, string> = { reeds: 'by the reeds', bridge: 'by the bridge', mouth: 'at the harbour mouth', pier: "at Fog Point's pier" };
export interface Waters { area: Area; hour: Hour; rain: boolean; bites?: string | undefined }
export const hourAt = (fraction: number, night: boolean): Hour => (night ? 'night' : fraction >= 0.68 ? 'dusk' : 'day');
/** What could bite here and now, and how likely each is. */
export function shoal(p: LifePlan, l: Life, w: Waters): { fish: FishDef; weight: number }[] {
  const way = wayOf(l, 'fish');
  return of(p).fish.filter((f) => f.level <= levelIn(l, f.skill ?? 'fish') && f.area.includes(w.area) && (!f.hour || f.hour.includes(w.hour)) && (!f.way || f.way === way))
    .map((fish) => ({ fish, weight: fish.weight * (w.rain ? fish.rain ?? 1 : 1) * (w.bites === fish.id ? 6 : 1) * (way === 'deep' && fish.level >= 4 ? 2.5 : 1) * (l.living!.today.did.bait && fish.level >= 3 ? 2 : 1) * (fish.level >= 3 ? 1 + bonus(p, l, 'rare') : 1) }));
}
export const bitesLeft = (p: LifePlan, l: Life, area: Area): number => BITES + bonus(p, l, 'bites') - (l.living!.today.did[`cast:${area}`] ?? 0);
export type Bite = { fish: string; cm: number } | { thing: string };
/** What is on the Hook. One in five is only what the canal had to spare. */
export function bite(p: LifePlan, l: Life, w: Waters, seed: number): Bite {
  const rng = mulberry32(hashSeed(seed, 0xf154, l.casts)), draw = <T>(xs: { x: T; w: number }[]): T => { let r = rng() * xs.reduce((n, q) => n + q.w, 0); for (const q of xs) { r -= q.w; if (r <= 0) return q.x; } return xs[0]!.x; };
  const all = shoal(p, l, w);
  // (Before anybody has shown you how, and when they have gone quiet here, it's only that.)
  if (!all.length || bitesLeft(p, l, w.area) <= 0 || (l.casts > 0 && rng() < 0.2)) return { thing: draw(Object.entries(p.water).map(([x, k]) => ({ x, w: k }))) };
  const f = draw(all.map((q) => ({ x: q.fish, w: q.weight }))), big = rng() ** 1.6; // small ones are commoner
  return { fish: f.id, cm: Math.round(f.cm[0] + (f.cm[1] - f.cm[0]) * big) };
}
export const fishBy = (p: LifePlan, id: string): FishDef | undefined => of(p).fish.find((f) => f.id === id);
/** It is on land: how it went decides what you learned. `fresh`: never caught before; `best`: your biggest. */
export function landed(p: LifePlan, l: Life, id: string, cm: number, score: Score): { fresh: boolean; best: boolean } {
  const f = fishBy(p, id)!, v = l.living!, best = cm > (v.best[id] ?? 0), fresh = note(l, id);
  if (best) v.best[id] = cm;
  if (!f.back) give(l, id); else fonder(l, 'eino_fisher', FOND.help);
  practise(p, l, f.skill ?? 'fish', 4 + f.level * 2 + score * 2 + (fresh ? 10 : 0));
  return { fresh, best };
}

// ---- The oven and the kettle -------------------------------------------------------------------------------------------

export const bakesNow = (p: LifePlan, l: Life): BakeDef[] => of(p).bakes.filter((b) => b.level <= levelIn(l, 'bake') && knows(l, b.need));
export const brewsNow = (p: LifePlan, l: Life): BrewDef[] => of(p).brews.filter((b) => b.level <= levelIn(l, 'brew') && knows(l, b.need));
export const traysLeft = (p: LifePlan, l: Life): number => TRAYS + bonus(p, l, 'tray') - (l.living!.today.did.tray ?? 0);
export const cupsLeft = (p: LifePlan, l: Life): number => CUPS + bonus(p, l, 'pot') - (l.living!.today.did.cup ?? 0);
const kitchen = (p: LifePlan, l: Life, id: string): { d: BakeDef; skill: 'bake' | 'brew'; left: number } | undefined => {
  const b = bakesNow(p, l).find((x) => x.id === id), c = brewsNow(p, l).find((x) => x.id === id);
  return b ? { d: b, skill: 'bake', left: traysLeft(p, l) } : c ? { d: c, skill: 'brew', left: cupsLeft(p, l) } : undefined;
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
  n += bonus(p, l, k.skill === 'bake' ? 'bake' : 'cup');
  give(l, id, n);
  const fresh = note(l, id, n);
  practise(p, l, k.skill, (k.skill === 'bake' ? PRACTICE.tray : PRACTICE.cup) + score * 4 + (fresh ? 8 : 0));
  if (k.d.need) practise(p, l, k.d.need[0], PRACTICE.cup + score * 2 + (fresh ? 8 : 0));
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
export const HELP: Record<string, { npc: string; skill: string }> = { dough: { npc: 'aino_baker', skill: 'bake' }, bouquet: { npc: 'saga_florist', skill: 'garden' }, hive: { npc: 'elsa_bees', skill: 'garden' }, sort: { npc: 'halla_post', skill: 'post' }, serve: { npc: 'noora_barista', skill: 'brew' }, mend: { npc: 'ilmari_clock', skill: 'make' },
  milk: { npc: 'liisa_hill', skill: 'dairy' }, row: { npc: 'ole_boats', skill: 'boats' }, signs: { npc: 'arvo_weather', skill: 'sky' }, taste: { npc: 'lin_teahouse', skill: 'tea' }, rig: { npc: 'henrik_ropes', skill: 'knots' }, drum: { npc: 'ning_drum', skill: 'drum' } };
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
  earn(l, (late ? PAY.late : PAY.parcel) + 2 * levelIn(l, 'post') + bonus(p, l, 'mail') + (of(p).folk[npc]?.far ? PAY.far : 0) + 2 * Math.max(0, stars - 3) + (way === 'swift' && fraction < 0.42 ? 10 : 0), 'mail');
  practise(p, l, 'post', PRACTICE.parcel);
  fonder(l, npc, FOND.mail + (way === 'kind' ? 8 : 0));
}

// ---- Night -------------------------------------------------------------------------------------------------------------

export const newLiving = (): Living => ({ coins: 50, skills: {}, hearts: {}, book: {}, best: {}, tools: [], crate: {}, asks: [], asked: {}, heard: [], pages: [], week: {}, gave: {}, works: [], ordered: [], treats: {}, quests: {}, today: { talked: [], lessons: [], did: {}, earned: {} } });
/** A morning: what was asked for overnight is up on the board. */
export function wake(p: LifePlan, l: Life, seed: number, n: number): void {
  const v = (l.living ??= newLiving());
  if (v.day === n) return;
  v.day = n;
  v.today.did.mail = mailCount(l);
  if (levelIn(l, 'post') >= 2) v.today.did.far = stopsOpen(p, l).some((s) => s.behind) ? 2 : 1;
  for (const id of ['night'] as const) if (!l.opened.includes(id)) l.opened.push(id);
  const fresh = newAsks(p, l, seed, n);
  v.asks.push(...fresh);
  for (const a of fresh) v.asked[a.id] = n;
  morePots(p, l);
  if (bonus(p, l, 'soak')) l.garden = l.garden.map((q) => q && { ...q, wet: true });
  for (const id of l.built) note(l, id);
  const treat = treatOn(p, l);
  if (treat) for (const npc of folkNow(p, l)) if (treat.all || !of(p).folk[npc]!.far) fonder(l, npc, treat.fond);
  // What a pot, a table or a friend has put by for you overnight.
  for (const h of helps(p, l)) for (const [id, k] of Object.entries(h.daily ?? {})) { give(l, id, k); if (inBook(p, id)) note(l, id, k); }
}
const inBook = (p: LifePlan, id: string): boolean => of(p).book.some((x) => x.items.some((y) => y.id === id));
/** The crate goes with the night boat, and everything that is counted by the day begins again. `n`: the day that ends. True: the pots will still be wet tomorrow. */
export function restLiving(p: LifePlan, l: Life, seed: number, n: number): boolean {
  const v = l.living!, sold: Record<string, number> = {};
  for (const [id, k] of Object.entries(v.crate)) sold[id] = paidFor(priceOf(p, l, id, seed, n), k);
  const crate = Object.values(sold).reduce((a, b) => a + b, 0);
  if (crate) earn(l, crate, 'crate');
  const wet = bonus(p, l, 'wet') > 0 && Boolean(v.today.did.water);
  // A night that counts for two, for whatever had its water.
  if (bonus(p, l, 'quick')) l.garden = l.garden.map((q) => (q && q.wet ? { ...q, grown: q.grown + 1 } : q));
  // The parcel you ordered for yourself.
  const sent: Record<string, number> = {}, luck = mulberry32(hashSeed(seed, 0x9a7ce1, n));
  for (const { parcel } of (v.today.used ?? []).flatMap((id) => menuItem(p, id) ?? [])) for (let i = 0; i < (parcel?.draws ?? 0); i++) {
    const all = Object.entries(parcel!.from).filter(([id]) => !sent[id]);
    let at = luck() * all.reduce((a, [, k]) => a + k, 0);
    const [id] = all.find(([, k]) => (at -= k) < 0) ?? all[0]!;
    sent[id] = 1; give(l, id); note(l, id);
  }
  // Work on the house is done by the morning, and furniture is carried up.
  const came = v.ordered;
  for (const id of came) if (isPiece(p, id)) { give(l, id); note(l, id); } else v.works.push(id);
  v.ordered = [];
  v.last = { earned: v.today.earned, sold, ...(Object.keys(sent).length ? { sent } : {}), ...(came.length ? { came } : {}) };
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
    hearts: keep(v.hearts, folk), book: keep(v.book, (id) => thing(id) || pages.some((x) => x.items.some((y) => y.id === id))), best: keep(v.best, (id) => q.fish.some((f) => f.id === id)),
    tools: v.tools.filter((id) => q.shop.some((g) => g.tool && g.id === id) || thingOf(p, id)?.gear), gave: keep(v.gave, (id) => { const [b, what] = id.split(':'), x = p.builds.find((y) => y.id === b); return Boolean(x?.cost && (what === 'coins' || what! in x.cost)); }), crate: keep(v.crate, thing), asks: v.asks.filter((a) => askBy(p, a.id)), asked: keep(v.asked, (id) => Boolean(askBy(p, id))),
    works: v.works.filter((id) => q.works.some((w) => w.id === id)), ordered: v.ordered.filter((id) => q.works.some((w) => w.id === id) || q.catalogue.some((x) => x.id === id)), quests: keep(v.quests, (id) => q.quests.some((x) => x.id === id)), treats: keep(v.treats, (id) => q.treats.some((t) => t.id === id)),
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
export interface Hint { id: string; icon: string; text: string; how: string; /** Whom it is about. */ npc?: string; /** ...or where. */ at?: [number, number] }
export function hintsNow(p: LifePlan, l: Life, n: number, name: (npc: string) => string): Hint[] {
  const out: Hint[] = [];
  const cafe = of(p).places.find((x) => x.visitors), guest = visitorOn(p, n);
  const inside = cafe ? { at: [cafe.door[0], cafe.door[2]] as [number, number] } : {};
  // What you are treating the town to.
  const treat = treatOn(p, l);
  if (treat) out.push({ id: `treat_${treat.id}`, icon: treat.icon, text: treat.name, how: treat.fest ? 'From dusk on. Stand still, and you look up.' : 'On the square, all day. It is on you.', ...(treat.blocks ? { at: [treat.blocks[0]!.pos[0], treat.blocks[0]!.pos[2]] as [number, number] } : {}) });
  const ready = lessonsReady(p, l, n), away = ready.filter((s) => of(p).folk[s.teacher]?.far && s.teacher !== guest);
  // The errand you can go on with comes first; the others wait behind what you could learn.
  const errands = questsNow(p, l, n).sort((a, b) => Number(b.ready) - Number(a.ready)).map((q): Hint => { const s = q.step, far = of(p).folk[s.with]?.far; return { npc: s.with, id: `quest_${q.quest.id}`, icon: q.quest.icon, text: s.text, how: q.ready ? `${s.needs ? 'You have it all. ' : ''}${s.how}${far ? ` (${name(s.with)} lives ${livesAt(far)}.)` : ''}` : `${s.how} Still to bring: ${Object.entries(s.needs!).filter(([id, k]) => !has(l, id, k)).map(([id, k]) => `${k - (l.bag[id] ?? 0)} × ${thingOf(p, id)!.name.toLowerCase()}`).join(', ')}.` }; });
  out.push(...errands.splice(0, 1));
  // (Those a bus ride away come after those in town, and two of them are enough for one day.)
  for (const s of [...ready.filter((x) => !away.includes(x)), ...away.slice(0, 2)]) if (s.teacher === guest) out.push({ ...inside, id: `learn_${s.id}`, icon: '🎓', text: `${name(s.teacher)} is at Noora's today`, how: `In the café. ${s.name}: ${nextLevel(p, l, s.id)!.gives}` });
  else if (away.includes(s)) out.push({ npc: s.teacher, id: `learn_${s.id}`, icon: '🎓', text: `${name(s.teacher)} can show you something`, how: `Lives ${livesAt(of(p).folk[s.teacher]!.far!)}. ${s.name}: ${nextLevel(p, l, s.id)!.gives}` });
  else out.push({ npc: s.teacher, id: `learn_${s.id}`, icon: '🎓', text: `${name(s.teacher)} can show you more`, how: `${s.name}: ${nextLevel(p, l, s.id)!.gives}` });
  out.push(...errands);
  for (const x of l.living!.asks) { const a = askBy(p, x.id)!, ok = has(l, a.item, a.n), t = thingOf(p, a.item)!; out.push({ npc: a.npc, id: `ask_${a.id}`, icon: t.icon, text: `${a.n > 1 ? `${a.n} × ${t.name.toLowerCase()}` : t.name} for ${name(a.npc)}`, how: ok ? 'You have it: talk to them, and then once more.' : `${a.text} (${x.until > n + 1 ? 'by tomorrow night' : 'by tonight'})` }); }
  if (l.garden.some((q) => q && !q.wet)) out.push({ id: 'water', icon: '💧', text: 'Your pots want water', how: 'By your own door. They grow at night.' });
  if (levelIn(l, 'fish') && (l.living!.today.did['cast:bridge'] ?? 0) < 1) out.push({ id: 'fish', icon: '🎣', text: 'See what bites today', how: 'Stand still at the edge of the canal: {hook}.' });
  if (guest && !l.living!.today.talked.includes(guest) && !out.some((h) => h.id.startsWith('learn_') && h.at)) out.push({ ...inside, id: 'visitor', icon: '☕', text: `${name(guest)} is at Noora's today`, how: 'In the café. Stand on the step: {use}.' });
  const post = of(p).places.find((x) => x.ledger), plan = projects(p, l).filter((b) => !standing(l, b.id)), ripe = plan.find((b) => { const q = stillNeeds(l, b); return Object.keys(q.things).some((id) => has(l, id)) || (!Object.keys(q.things).length && l.living!.coins >= q.coins); });
  if (post && ripe) out.push({ at: [post.door[0], post.door[2]], id: `build_${ripe.id}`, icon: ripe.icon ?? '🏘️', text: ripe.name, how: 'You have something that it takes. Halla keeps the list, in the post office.' });
  const bench = p.things.find((t) => t.gear && t.need && levelIn(l, t.need[0]) >= t.need[1] && !l.living!.tools.includes(t.id) && Object.entries(t.from!).every(([id, k]) => has(l, id, k)));
  if (bench) out.push({ id: `craft_${bench.id}`, icon: bench.icon, text: `You could make ${bench.name.toLowerCase()}`, how: `At your bench at home. ${bench.gear!.text}` });
  // Coins lying about: what they could do.
  const job = !workTonight(p, l) ? worksOpen(p, l).find((w) => w.price <= l.living!.coins) : undefined;
  if (job) out.push({ id: `work_${job.id}`, icon: job.icon, text: `For your room: ${job.name.toLowerCase()}`, how: `You have the 🪙 ${job.price} for it. At home, under Room.` });
  const crate = sellable(p, l).filter((t) => t.kind !== 'mat');
  if (crate.length) out.push({ id: 'crate', icon: '📦', text: 'You could sell something', how: 'Your crate at home goes with the night boat.' });
  if ([...bakesNow(p, l), ...brewsNow(p, l)].some((x) => canMake(p, l, x.id)) && !l.living!.today.did.tray && !l.living!.today.did.cup) out.push({ id: 'kitchen', icon: '🔥', text: 'The stove at home is free', how: 'You have all you need for something.' });
  return out;
}

/** Sown, watered and picked: what a gardener learns by. */
export function gathered(p: LifePlan, l: Life, got: Record<string, number>): Record<string, number> {
  const more: Record<string, number> = { ...got };
  for (const id of Object.keys(got)) {
    if (wayOf(l, 'garden') === 'kitchen' && thingOf(p, id)?.kind === 'crop') { give(l, id); more[id]!++; }
    const extra = bonus(p, l, 'pick');
    if (extra) { give(l, id, extra); more[id]! += extra; }
    note(l, id, more[id]!);
  }
  practise(p, l, 'garden', PRACTICE.pick);
  return more;
}
