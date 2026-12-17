/**
 * Rounds (M17): five 5-minute days as one courier, a shop between days, a Festival on day 5. Pure rules:
 * the day curve, day cards, Goodwill, the score, and the seeded shop. The UI drives the flow and the save
 * keeps a `RunState`; the sim only sees the `RoundDay` that `planDay` gets.
 */
import { EARLY_DAYS } from './dayplan';
import cardData from '../data/daycards.json';
import courierData from '../data/couriers.json';
import { gearDefs, getScenarioDef, petDefs, type PetKind } from './content';
import type { DayEvent, PlanOptions, RoundDay, Weather } from './dayplan';
import { asc, ascOn, ascScore, MAX_ASCENSION, winPostStamps } from './ascension';
import { mulberry32 } from './rng';
import {
  bookCount, bookPages, drawStamps, getStampDef, hashSeed, isKeepsake, keepsakeDefs, LEGENDARY_CHANCE, legendaryPool, roundPerks, roundPool, stampDefs, upgradable, usable, type Perks,
  stylesOf, convertible, subclassBadge, subclassOf, tidySubclass,
} from './stamps';
import { FAVOUR } from './favours';
import { BLACK_SEAL, eventFor, getEvent, POCKETS, SNACK_PRICE, snackDefs, type EventId } from './surprises';
import { bestPlanStreak, planBonus } from './sorting';
import { scenarioOutcome, type ScenarioOutcome, type ScenarioPlan } from './scenario';

export interface DayCard {
  id: string; name: string; blurb: string; weather: Weather; event: DayEvent; focus: string[];
  /** Day 1 draws only gentle cards. */
  gentle?: boolean;
  /** Coins on top when the day's target is met. */
  reward?: number;
  /** A place that must be restored first (the coast road for Fog Point). */
  needs?: string;
  /** M26: a scenario day (its id in scenarios.json). Never drawn as an ordinary card: `cardChoices` offers it. */
  scenario?: string;
  tipMul?: number; warmthMul?: number; mailPace?: number; onlyTrait?: string; dueShare?: number; mailTargetAdd?: number;
  /** M19a: one of the harder cards (A9 draws only these). */
  hard?: boolean;
  /** M19a: only these parcels today (a Festival's set pieces; their own place need not be restored). */
  onlyParcels?: string[];
  /** M24: couriers this card suits (tips ×TURF.tipMul), and couriers it is hard for (reward ×TURF.toughReward). */
  turf?: string[];
  tough?: string[];
  /** M24: the local tip for a courier the card is tough for: a free Snack at dawn and a hint line. */
  tipSnack?: string;
  tipText?: string;
}
export interface FestivalDef extends Omit<DayCard, 'reward' | 'gentle' | 'needs'> {
  target: number; bonus: number;
  /** M19a: only in the pool from this ascension (Lighthouse Night: A7, the Lantern Festival: A3). */
  minAscension?: number;
}

/**
 * A playable courier (M18): their colour theme marks their own Stamps (play test after M17a); the lines shown on
 * the new-run card; the look and animation the renderer gives them; the pet they bring; their challenge parcel.
 */
export interface CourierDef {
  id: string; name: string; title: string; color: string; soft: string; icon: string;
  /** M24: the title a courier earns at A15. */
  masterTitle?: string;
  blurb: string; signature: string; drawback: string; kit: string[];
  /** Render only (render/character.ts). */
  look: {
    coat: string; trim?: string; scarf?: string; hair?: string; skin?: string; hairStyle?: string; figure?: 'f' | 'm'; skirt?: string;
    hat?: { id: string; colors: string[] }; extras?: { id: string; color?: string }[]; build?: number; height?: number; props?: string[]; noBag?: boolean;
    /** Graphics PR 7: the courier's own face (render/face.ts Face). */
    face?: { eyes: string; iris?: string; brows?: string; mouth?: string; lashes?: boolean; freckles?: boolean; blush?: boolean; nose?: boolean };
  };
  anim: string;
  pet?: PetKind;
  /** More pets that start in the pack (Wilma's goat, after the M20 play test). */
  pack?: PetKind[];
  challenge: { parcel: string; goal: string; distance?: number; height?: number };
}
export const courierDefs = courierData.couriers as CourierDef[];
export const courierTheme = (id: string | undefined): CourierDef => courierDefs.find((c) => c.id === id) ?? courierDefs[0]!;

export const dayCards = cardData.cards as DayCard[];
export const festivalDefs = cardData.festivals as FestivalDef[];
/** M26: the scenario days a round may offer (from the scenario's own `minAscension`, on days 2 to 4). */
export const scenarioCards = cardData.scenarioCards as DayCard[];
/** M24: the turf numbers (data). */
export const TURF = cardData.turf as { tipMul: number; toughReward: number };
/** M24: whether a card is this courier's turf, tough for them, or neither. */
export const turfOf = (card: Partial<Pick<DayCard, 'turf' | 'tough'>> | undefined, courier: string): 'turf' | 'tough' | null =>
  card?.turf?.includes(courier) ? 'turf' : card?.tough?.includes(courier) ? 'tough' : null;
export const getCard = (id: string): DayCard | FestivalDef => {
  const c = dayCards.find((q) => q.id === id) ?? festivalDefs.find((q) => q.id === id) ?? scenarioCards.find((q) => q.id === id);
  if (!c) throw new Error(`unknown day card ${id}`);
  return c;
};

/** The shape of a round. Numbers are first guesses (M17 plan, Q5): tune from play. */
export const ROUND = {
  days: 5,
  /** Five minutes (play test after M17a: three was too short to cross two districts). */
  dayLength: 300,
  goldenFraction: 1 / 6,
  goodwill: 10,
  missCost: 3,
  breakCost: 1,
  leftoverCost: 1,
  leftoverMax: 3,
  healPer: 5,
  healMax: 1,
  /** Balancing (phase 2): every round tip is scaled by this, so a typical day buys about one Stamp. */
  tipScale: 0.08,
  /** Relaxed mode: a round "wins" at this score. */
  relaxedWin: 140,
} as const;

/** Day 1–4 of the curve; day 5 is the Festival's (its target, the day-4 mix one step harder). */
// Play test after M19a: day 1 was slow, so more mail waits and it comes twice as fast early in the round
// (`pace`: a multiplier on the gap between arrivals).
export const DAY_CURVE: readonly { target: number; mailTarget: number; dawn: number; tierWeights: RoundDay['tierWeights']; dueShare: number; pace: number }[] = [
  { target: 16, mailTarget: 5, dawn: 5, tierWeights: [0, 6, 2, 0, 0], dueShare: 0.1, pace: 0.5 },
  { target: 44, mailTarget: 5, dawn: 4, tierWeights: [0, 4, 4, 1, 0], dueShare: 0.2, pace: 0.6 },
  { target: 48, mailTarget: 5, dawn: 4, tierWeights: [0, 1, 4, 3, 0], dueShare: 0.25, pace: 0.7 },
  { target: 56, mailTarget: 5, dawn: 4, tierWeights: [0, 1, 3, 3, 1], dueShare: 0.3, pace: 0.8 },
  { target: 62, mailTarget: 5, dawn: 4, tierWeights: [0, 1, 2, 3, 2], dueShare: 0.35, pace: 0.8 },
];

export const PRICES = { common: 40, uncommon: 70, rare: 120, legendary: 200, skill: 90, pet: 60, gear: 50, remove: 50, removeStep: 25, reroll: 15, rerollStep: 10 } as const;

export interface RunOptions { goodwill: boolean; slots: boolean }
export type ShopKind = 'stamp' | 'skill' | 'pet' | 'gear' | 'snack' | 'binding';
export interface ShopItem { kind: ShopKind; id: string; price: number }

/** A round in progress: plain data, saved at each dawn and each shop visit. */
export interface RunState {
  seed: number; courier: string; ascension: number; options: RunOptions;
  /** Day about to be played (1–5), or 6 once the round is over. */
  day: number;
  /** Today's card, and the Festival rolled for day 5. */
  card: string; festival: string;
  /** Tomorrow's two cards, offered in the shop. */
  nextCards?: [string, string];
  goodwill: number;
  stamps: string[]; skills: string[]; pet?: PetKind; gear: string[];
  coins: number; score: number; removeCount: number; rerollCount: number;
  /** Mail still waiting at sunset comes back the next day. */
  lateMail: { defId: string; recipientId: string }[];
  /** The shop as shown (so a reload shows the same stock), and the indexes bought. */
  shop?: { stock: ShopItem[]; bought: number[]; /** M19b Wishbone: the free reroll was used. */ wished?: boolean };
  /** Day results so far (for the round end). */
  history: DaySummary[];
  /** The dawn pick is still to make (day 1), with its offer. */
  dawnPick?: string[];
  /** M25: from A8, a Keepsake to pick (one of two) at the start of the round. */
  dawnKeepsake?: string[];
  /** M25 pity: after 3 lost rounds in a row at a level, a free Safety Stamp to pick at the start of the next. */
  dawnSafety?: string[];
  /** Set once the round is over. */
  ended?: 'won' | 'lost' | 'holiday';
  /** M17b: Snacks in the pockets (up to 2). */
  snacks: string[];
  /** The encounter card waiting in the shop (M17b), whether it has been answered, and what came of it. */
  event?: { id: EventId; done: boolean; result?: string };
  /** The treasure map was taken: tomorrow has a hidden parcel. */
  treasure?: boolean;
  /** M18: pets beyond the first (Wilma's pack), and the day of the courier's challenge parcel (2–4). */
  pack: PetKind[];
  challengeDay?: number;
  /** M19a: Bookbinding bought (each +2 pages), and deliveries made this round (every 6 add a page). */
  bindings: number;
  delivered: number;
  /** M19b: the chain letter's promise for tomorrow (a 3-link chain). */
  promise?: 'chain3';
  /** M21: a story chapter (quest id) told as a favour on `storyDay` this round, after a round won before. */
  story?: string;
  storyDay?: number;
  /** M21: Hilda's letter promised a favour on this day (sure to come, and it pays more). */
  favourDay?: number;
  /** M24: the day the local tip's Snack was given (once a day). */
  tipped?: number;
}

export interface DaySummary { day: number; card: string; warmth: number; target: number; met: boolean; goodwill: number; coins: number; broken: number; leftover: number; /** M21 */ favours?: number; /** M26 */ scenario?: { id: string; name: string; rating: number; delivered: number; total: number; planStreak?: number } }

const rngFor = (run: Pick<RunState, 'seed'>, ...xs: number[]) => mulberry32(hashSeed(run.seed, 0x40d, ...xs));

/** Cards a round may draw (`restored` decides Fog Point). */
const cardPool = (restored: readonly string[]) => dayCards.filter((c) => !c.needs || restored.includes(c.needs));

/** A new round: day 1's gentle card, the Festival, and the dawn pick (M22: both style starters and a common). */
export function newRun(
  seed: number, options: RunOptions, courier = 'ronja', restored: readonly string[] = [], unlocked: readonly string[] = [], ascension = 0, pity = false,
): RunState {
  const r = mulberry32(hashSeed(seed, 0x40d));
  const level = Math.max(0, Math.min(MAX_ASCENSION, Math.floor(ascension)));
  // Ascension (M19a): A9 has no gentle first day; A7 adds the harder Festivals to the pool.
  const first = (ascOn(level, 'hardCards') ? hardCards(restored) : cardPool(restored).filter((c) => c.gentle)).filter((c) => !c.needs);
  // Lighthouse Night is all cliff-top mail: only for a courier who starts with the double jump.
  const fests = festivalPool(level).filter((f) => f.id !== 'lighthouse' || roundPerks(courier, [], []).canAirJump);
  const festival = fests[Math.floor(r() * fests.length)]!.id;
  const card = first[Math.floor(r() * first.length)]!.id;
  const commons = roundPool(courier, unlocked).filter((s) => s.rarity === 'common' && !s.courier);
  // M18: the courier's own pet comes along (Wilma's corgi), and their challenge falls on a seeded day 2–4.
  const kitDef = courierDefs.find((c) => c.id === courier);
  const kitPet = kitDef?.pet;
  // M22: the dawn pick offers a starter from each of the courier's styles and one general Stamp.
  const drawn = drawStamps(r, commons, 3);
  const starters = stylesOf(courier).map((st) => st.starter);
  const dawn = starters.length ? [...starters, ...drawn.filter((id) => !starters.includes(id))].slice(0, starters.length + 1) : drawn;
  // M25: from A8 the round opens with a Keepsake to pick, one of two (the catch-up: small, free of pages). Drawn last so older seeds keep their days.
  const dawnKeepsake = level >= DAWN_KEEPSAKE_FROM ? drawStamps(r, keepsakeDefs.filter((d) => usable(d, roundPerks(courier, [], []))), 2) : [];
  // M25 pity: three lost rounds in a row at this level open the next with a free Safety Stamp to pick (drawn last, like the Keepsake).
  const dawnSafety = pity ? drawStamps(r, roundPool(courier, unlocked).filter((d) => d.role === 'safety' && d.rarity !== 'legendary' && !d.heart), 3) : [];
  return {
    seed: seed >>> 0, courier, ascension: level, options, day: 1, card, festival, goodwill: asc(level, 'goodwill', ROUND.goodwill),
    stamps: [], skills: [], gear: [], coins: 0, score: 0, removeCount: 0, rerollCount: 0, lateMail: [], history: [], snacks: [],
    // A10: no dawn pick.
    ...(ascOn(level, 'noDawn') ? {} : { dawnPick: dawn }), ...(dawnKeepsake.length ? { dawnKeepsake } : {}), ...(dawnSafety.length ? { dawnSafety } : {}), pack: [...(kitDef?.pack ?? [])], challengeDay: challengeDayFor(seed), bindings: 0, delivered: 0,
    ...(kitPet ? { pet: kitPet } : {}),
  };
}

/** Festivals a round at this level may roll (M19a: Lighthouse Night from A7; A4: the Lantern Festival from A3). */
export const festivalPool = (level: number): FestivalDef[] => festivalDefs.filter((f) => level >= (f.minAscension ?? 0));
/** The harder day cards (A9), or every card if too few are open. */
const hardCards = (restored: readonly string[]): DayCard[] => {
  const h = cardPool(restored).filter((c) => c.hard);
  return h.length >= 2 ? h : cardPool(restored);
};

/** The day of a run's challenge parcel (M18): 2, 3 or 4, from the run's seed. */
export const challengeDayFor = (seed: number): number => 2 + Math.floor(mulberry32(hashSeed(seed >>> 0, 0xc4a1))() * 3);

/** Every pet a run brings (the first, then the pack). */
export const runPets = (run: Pick<RunState, 'pet' | 'pack'>): PetKind[] => [...(run.pet ? [run.pet] : []), ...(run.pack ?? [])];

/** M25: the first Ascension with the dawn Keepsake pick. */
export const DAWN_KEEPSAKE_FROM = 8;
/** Take the dawn Keepsake (index into `dawnKeepsake`; -1 leaves it). It takes no pages. */
export function takeDawnKeepsake(run: RunState, index: number): void {
  const id = run.dawnKeepsake?.[index];
  if (id) run.stamps.push(id);
  delete run.dawnKeepsake;
}

/** Take the pity Safety Stamp (index into `dawnSafety`; -1 leaves it). */
export function takeDawnSafety(run: RunState, index: number): void {
  const id = run.dawnSafety?.[index];
  if (id) run.stamps.push(id);
  delete run.dawnSafety;
}

/** Take the dawn pick (index into `dawnPick`; -1 skips it). */
export function takeDawnPick(run: RunState, index: number): void {
  const id = run.dawnPick?.[index];
  if (id) run.stamps.push(id);
  delete run.dawnPick;
}

/** The seed of a day of the round: the same run always plays the same days. */
export const daySeed = (run: Pick<RunState, 'seed' | 'day'>): number => hashSeed(run.seed, 0xda7, run.day);

/** What `planDay` needs for today. */
export function roundDay(run: RunState): RoundDay {
  const fest = run.day >= ROUND.days;
  const c = getCard(fest ? run.festival : run.card);
  const curve = DAY_CURVE[Math.min(DAY_CURVE.length, run.day) - 1]!;
  // Ascension (M19a): targets, tiers, due times, drift, escapes and damage.
  const L = run.ascension ?? 0;
  const base = fest ? (c as FestivalDef).target * asc(L, 'festivalTarget', 1) : curve.target;
  const shift = asc(L, 'tiers', 0);
  const tiers = curve.tierWeights.map((_, i) => {
    if (!shift) return curve.tierWeights[i]!;
    // One step harder: each tier's weight moves up one; the top tier keeps its own too.
    return i === 0 ? 0 : i === curve.tierWeights.length - 1 ? curve.tierWeights[i]! + curve.tierWeights[i - 1]! : curve.tierWeights[i - 1]!;
  }) as RoundDay['tierWeights'];
  const dueMul = asc(L, 'due', 1);
  return {
    day: run.day, card: c.id, festival: run.festival,
    target: Math.round(base * asc(L, 'targets', 1)),
    focus: [...c.focus], tierWeights: tiers, dawn: curve.dawn,
    mailTarget: Math.max(2, curve.mailTarget + ((c as DayCard).mailTargetAdd ?? 0)),
    dueShare: Math.min(0.9, (c.dueShare ?? curve.dueShare) + (dueMul < 1 ? 0.1 : 0)),
    ...(dueMul !== 1 ? { dueMul } : {}),
    ...(asc(L, 'weather', 1) !== 1 ? { weatherShift: asc(L, 'weather', 1) } : {}),
    ...(asc(L, 'grumpy', 0) ? { grumpy: asc(L, 'grumpy', 0) } : {}),
    ...(asc(L, 'runaway', 0) ? { runaway: asc(L, 'runaway', 0) } : {}),
    ...(asc(L, 'bumpy', 0) ? { bumpy: asc(L, 'bumpy', 0) } : {}),
    mailPace: curve.pace / (c.mailPace ?? 1),
    ...(c.onlyTrait ? { onlyTrait: c.onlyTrait } : {}),
    ...(c.onlyParcels ? { onlyParcels: [...c.onlyParcels] } : {}),
    tipMul: (c.tipMul ?? 1) * ROUND.tipScale * (turfOf(c as DayCard, run.courier) === 'turf' ? TURF.tipMul : 1),
    ...(c.warmthMul ? { warmthMul: c.warmthMul } : {}),
    ...(run.treasure ? { treasure: true } : {}),
    ...(run.challengeDay === run.day && run.day < ROUND.days ? { challenge: run.courier } : {}),
    // M21: favours on days 2–4 (more with Errand Runner); a story chapter or Hilda's letter makes one sure.
    favour: {
      chance: run.day >= 2 && !fest ? Math.min(1, FAVOUR.chance + runPerks(run).favourChance) : 0,
      ...(run.story && run.storyDay === run.day ? { story: run.story } : {}),
      ...(run.favourDay === run.day ? { promised: true } : {}),
    },
  };
}

/** M21: the story chapter due this round goes on day 2 or 3 (seeded). */
export function setStory(run: RunState, chapter: string): void {
  run.story = chapter;
  run.storyDay = 2 + Math.floor(rngFor(run, 0x5701)() * 2);
}

/** `planDay` options for today's round day. */
export function roundPlanOptions(run: RunState, restored: readonly string[] = []): PlanOptions {
  const c = getCard(run.day >= ROUND.days ? run.festival : run.card);
  const k = runPerks(run);
  const blocked = outOfReach(k, restored);
  // M19b: the black seal's days, and Keepsakes that change the plan (the Seal Ring, Grandfather's Watch).
  const extra = {
    ...(blackSealDays(run).includes(run.day) ? { blackSeal: true } : {}),
    ...(k.sealDue ? { sealDue: k.sealDue } : {}),
    ...(k.goldenSecs ? { goldenBonus: k.goldenSecs / ROUND.dayLength } : {}),
  };
  return {
    seed: daySeed(run), players: 1, dayNumber: run.day, restored, lateMail: run.lateMail, weather: c.weather, event: c.event,
    ...((c as DayCard).scenario ? { scenario: (c as DayCard).scenario! } : {}),
    pets: runPets(run).slice(0, Math.max(1, runPerks(run).petSlots)).map((kind) => ({ owner: 0, kind })),
    // Kai has no hand cart (M18): alone, his days bring a heavy parcel instead of a two-person one.
    ...(k.noCart ? { noDuo: true } : {}),
    round: { ...roundDay(run), ...(blocked.length ? { unreachable: blocked } : {}), ...extra },
  };
}

/**
 * The days a black seal arrives (M19b): below A5 a 40% chance of one, on day 3 or 4; from A5 always one; from
 * A12 one on each.
 */
export function blackSealDays(run: Pick<RunState, 'seed' | 'ascension'>): number[] {
  const r = mulberry32(hashSeed(run.seed, 0xb1ac));
  const L = run.ascension ?? 0;
  if (L >= BLACK_SEAL.twice) return [3, 4];
  const roll = r(), day = r() < 0.5 ? 3 : 4;
  return L >= BLACK_SEAL.always || roll < BLACK_SEAL.chance ? [day] : [];
}

/**
 * Districts this courier can't get to (play test after M19a): the lighthouse ledges need a double jump, and the
 * Island needs the ferry pier or the gale dash. No mail goes there until a skill (or the pier) opens the way.
 */
export const outOfReach = (k: Pick<Perks, 'canAirJump' | 'canDash'>, restored: readonly string[] = []): string[] => [
  ...(k.canAirJump ? [] : ['cliffs']),
  ...(k.canDash || restored.includes('ferry_pier') ? [] : ['island']),
];

/** Two different cards for tomorrow (none on the eve of the Festival: it is known from day 1). */
export function cardChoices(run: RunState, restored: readonly string[] = [], salt = 0): [string, string] | undefined {
  if (run.day + 1 >= ROUND.days) return undefined;
  // `salt`: the fortune teller's second look (M17b).
  const r = salt ? rngFor(run, 0xca2d, run.day, salt) : rngFor(run, 0xca2d, run.day);
  // A9 (M19a): tomorrow's cards come from the harder ones.
  // The first two days stay near the Harbour (dayplan's starter pair): no region runs for them.
  const pool = (ascOn(run.ascension ?? 0, 'hardCards') ? hardCards(restored) : cardPool(restored)).filter((c) => c.id !== run.card && (run.day + 1 > EARLY_DAYS || !c.needs));
  const a = pool.splice(Math.floor(r() * pool.length), 1)[0]!;
  // M24: where one is open, one of the two is the courier's turf or tough for them.
  const marked = pool.filter((c) => turfOf(c, run.courier));
  const from = turfOf(a, run.courier) || !marked.length ? pool : marked;
  let b = from[Math.floor(r() * from.length)]!;
  // M26: now and then the second card is a scenario day (days 2 to 4, from the scenario's ascension), never twice in a row.
  const day = run.day + 1, run2 = scenarioChance(run, day);
  const sc = scenarioCards.filter((c) => c.id !== run.card && (getScenarioDef(c.scenario!)?.minAscension ?? 99) <= (run.ascension ?? 0));
  if (run2 && sc.length && !getCard(run.card).scenario) b = sc[Math.floor(r() * sc.length)]!;
  return [a.id, b.id];
}

/** M26: how likely tomorrow offers a scenario day (a seeded coin; days 2 to 4 only). */
export const SCENARIO_ODDS = 0.45;
function scenarioChance(run: RunState, day: number): boolean {
  if (day < 2 || day > ROUND.days - 1) return false;
  return mulberry32(hashSeed(run.seed, 0x5c4e, day))() < SCENARIO_ODDS;
}

/** What a day's end changes in Goodwill (before the floor at 0). */
export function goodwillChange(o: {
  warmth: number; target: number; broken: number; leftover: number; threeStars?: number; signature?: number; ascension?: number;
}): number {
  const met = o.warmth >= o.target;
  const L = o.ascension ?? 0;
  // Ascension (M19a): A13 a miss costs more.
  let d = met ? Math.min(ROUND.healMax, Math.floor((o.warmth - o.target) / ROUND.healPer)) : -asc(L, 'missCost', ROUND.missCost);
  d -= o.broken * ROUND.breakCost;
  d -= Math.min(ROUND.leftoverMax, o.leftover) * ROUND.leftoverCost;
  // Signature Required (M17 Ronja): every three 3-star deliveries heal 1.
  if (o.signature) d += o.signature * Math.floor((o.threeStars ?? 0) / 3);
  return d;
}

export interface DayOutcome {
  /** M26 S5c: the day's best run of deliveries in plan order (already paid in `warmth` via `planBonus`). */
  planStreak?: number;
  warmth: number; coins: number; broken: number; threeStars: number;
  /** M19a: deliveries made (every 6 in a round add a page to the book). */
  deliveries?: number;
  /** M19b: coins from tips alone (Midas Post), and the longest chain (deliveries in a row). */
  tips?: number;
  bestChain?: number;
  /** M22 Ronja: the longest street run. */
  bestRun?: number;
  /** M23a Strongarm: the longest Air Mail streak today. */
  bestJuggle?: number;
  /** M23c Dispatcher: deliveries her pets made on errands today (Head Office). */
  errands?: number;
  leftover: { defId: string; recipientId: string }[];
  /** Late mail (yesterday's) still waiting at sunset: what costs Goodwill (balancing phase 2). */
  overdue?: number;
  /** M21: favours finished. */
  favours?: number;
  /** M26: a scenario day's rating and pay (already counted in `warmth` and `coins`). */
  scenario?: ScenarioOutcome;
}

/**
 * Close a day: Goodwill, score, coins, the card's reward, leftover mail. Moves the run on to the next day
 * (or ends it). Returns the day's summary.
 */
export function settleDay(run: RunState, o: DayOutcome, perks?: Pick<Perks, 'signature'>): DaySummary {
  const R = roundDay(run);
  // M26: Bronze or better on a scenario day counts as the day's target met (cozy: nothing ends the round).
  const bronze = (o.scenario?.rating ?? 0) >= 1;
  const met = o.warmth >= R.target || bronze;
  const delta = run.options.goodwill
    ? goodwillChange({ warmth: bronze ? Math.max(o.warmth, R.target) : o.warmth, target: R.target, broken: o.broken, leftover: o.overdue ?? 0, threeStars: o.threeStars, signature: perks?.signature, ascension: run.ascension })
    : 0;
  run.goodwill = Math.max(0, Math.min(ROUND.goodwill + 10, run.goodwill + delta));
  const fest = run.day >= ROUND.days;
  const dayCard = getCard(run.card) as DayCard;
  // M24: a card tough for the courier pays its reward ×1.5.
  const reward = met ? (fest ? (getCard(run.festival) as FestivalDef).bonus
    : Math.round((dayCard.reward ?? 0) * (turfOf(dayCard, run.courier) === 'tough' ? TURF.toughReward : 1))) : 0;
  run.coins += o.coins + reward;
  run.score += o.warmth + (fest && met ? (getCard(run.festival) as FestivalDef).bonus : 0);
  run.lateMail = o.leftover.slice(0, 3);
  run.delivered = (run.delivered ?? 0) + (o.deliveries ?? 0);
  // M19b: Midas Post pays Goodwill for tips; the chain letter's promise, kept, gives a pick of rares at dawn.
  const k = runPerks(run);
  // Postbag's capstone (M22 Ronja): a street run of 4 or more heals 1 Goodwill (once a day).
  if (k.runHeal && run.options.goodwill && (o.bestRun ?? 0) >= 4) run.goodwill = Math.min(ROUND.goodwill + 10, run.goodwill + k.runHeal);
  // Strongarm's rank III (M23a): a 5-throw streak heals 1 Goodwill (once a day).
  if (k.streakHeal && run.options.goodwill && (o.bestJuggle ?? 0) >= 5) run.goodwill = Math.min(ROUND.goodwill + 10, run.goodwill + 1);
  // Head Office (M23c Dispatcher): every 5 errands finished today heal 1 Goodwill.
  if (k.headOffice && run.options.goodwill) run.goodwill = Math.min(ROUND.goodwill + 10, run.goodwill + Math.floor((o.errands ?? 0) / 5));
  if (k.midas && run.options.goodwill) run.goodwill = Math.min(ROUND.goodwill + 10, run.goodwill + Math.floor((o.tips ?? 0) / 40));
  const kept = run.promise === 'chain3' && (o.bestChain ?? 0) >= 3;
  delete run.promise;
  const summary: DaySummary = { day: run.day, card: R.card, warmth: o.warmth, target: R.target, met, goodwill: delta, coins: o.coins + reward, broken: o.broken, leftover: o.overdue ?? 0, ...(o.favours ? { favours: o.favours } : {}),
    ...(o.scenario ? { scenario: { id: o.scenario.id, name: o.scenario.name, rating: o.scenario.rating, delivered: o.scenario.delivered, total: o.scenario.total, ...(o.planStreak ? { planStreak: o.planStreak } : {}) } } : {}) };
  run.history.push(summary);
  if (run.options.goodwill && run.goodwill <= 0) run.ended = 'holiday';
  else if (fest) run.ended = (run.options.goodwill ? met : run.score >= ROUND.relaxedWin) ? 'won' : 'lost';
  run.day += 1;
  delete run.shop;
  delete run.event;
  delete run.treasure;
  run.rerollCount = 0;
  if (!run.ended) {
    // Keepsakes (M19b): the Piggy Bank at dawn; the Postmaster's Cap on the Festival's morning.
    run.coins += k.piggyBank;
    if (run.day === ROUND.days && run.options.goodwill) run.goodwill += k.festivalGoodwill;
    if (kept) {
      const rares = roundPool(run.courier, [], k).filter((d) => d.rarity === 'rare');
      run.dawnPick = drawStamps(rngFor(run, 0xc4a1, run.day), rares, 3);
    }
    run.nextCards = cardChoices({ ...run, day: run.day - 1 });
    // The Festival's eve has no choice; other days keep the first card until one is chosen.
    run.card = run.day >= ROUND.days ? run.festival : run.nextCards?.[0] ?? run.card;
  }
  return summary;
}

/**
 * M24: the local tip at dawn. On a card tough for the run's courier, its Snack goes in a pocket once a day (if one
 * is free). Returns the Snack given, or undefined.
 */
export function localTip(run: RunState): string | undefined {
  if (run.day >= ROUND.days || run.tipped === run.day || run.ended) return undefined;
  const c = getCard(run.card) as DayCard;
  if (turfOf(c, run.courier) !== 'tough' || !c.tipSnack || !snackDefs.some((d) => d.id === c.tipSnack)) return undefined;
  run.tipped = run.day;
  if (run.snacks.length >= POCKETS) return undefined;
  run.snacks.push(c.tipSnack);
  return c.tipSnack;
}

/** Choose tomorrow's card in the shop. */
export function chooseCard(run: RunState, index: 0 | 1): void {
  const id = run.nextCards?.[index];
  if (id) run.card = id;
}

/** Perks a run's courier has now (outside a day). */
export const runPerks = (run: RunState): Perks => roundPerks(run.courier, run.stamps, run.skills, run.gear);

/**
 * The book's pages (M19a, asked at review; option on), or Infinity: 6 to start, +2 per Bookbinding, +1 per 6
 * deliveries this round, plus Stamps that add room (Bigger Book). Each Stamp takes pages by rarity (`pageCost`).
 */
export const BOOK = { start: 6, binding: 2, deliveriesPerPage: 6, bindingPrice: 60, bindingStep: 30 } as const;
export const slotsOf = (run: RunState): number => (run.options.slots
  ? BOOK.start + BOOK.binding * (run.bindings ?? 0) + Math.floor((run.delivered ?? 0) / BOOK.deliveriesPerPage) + runPerks(run).slots
  : Infinity);
/** Pages used over the limit: the shop makes the player take Stamps out (free) until none are. */
export const overSlots = (run: RunState): number => Math.max(0, bookPages(run.stamps) - slotsOf(run));

/** Shop prices at this run's ascension (A2: +10%), rounded to 5. */
const priced = (run: RunState, base: number): number => roundTo5(base * asc(run.ascension ?? 0, 'prices', 1));
const stampPrice = (run: RunState, id: string): number => priced(run, PRICES[getStampDef(id).rarity]);
/** What the next Bookbinding costs. */
export const bindingPrice = (run: RunState): number => priced(run, BOOK.bindingPrice + BOOK.bindingStep * (run.bindings ?? 0));

/** The movement skills a courier can still buy. */
export function skillsFor(run: RunState): string[] {
  const k = runPerks(run);
  return stampDefs.filter((s) => s.skill && s.effects.some((e) => !k[e.stat])).map((s) => s.id);
}

/** The shop's stock for today's visit (seeded by day and reroll count; rarer Stamps later in the round). */
export function shopStock(run: RunState, unlocked: readonly string[] = []): ShopItem[] {
  const r = rngFor(run, 0x5409, run.day, run.rerollCount);
  const k = runPerks(run);
  // A8 (M19a): two Stamps on the table, not three.
  const n = asc(run.ascension ?? 0, 'shopStamps', 3);
  const items: ShopItem[] = drawStamps(r, roundPool(run.courier, unlocked, k, borrowedCouriers(run, k)), n, 1 + 0.35 * (run.day - 1)).map((id) => ({ kind: 'stamp', id, price: stampPrice(run, id) }));
  // M19b: from A8 a legendary sometimes sits on the table (once they are open). M25: from A6 a courier's own.
  if ((run.ascension ?? 0) >= 6) {
    const legends = legendaryPool(unlocked, k, run.courier).filter((d) => !run.stamps.includes(d.id) && ((run.ascension ?? 0) >= 8 || d.courier));
    if (legends.length && r() < LEGENDARY_CHANCE) items.push({ kind: 'stamp', id: legends[Math.floor(r() * legends.length)]!.id, price: priced(run, PRICES.legendary) });
  }
  const skills = skillsFor(run);
  if (skills.length) items.push({ kind: 'skill', id: skills[Math.floor(r() * skills.length)]!, price: priced(run, PRICES.skill) });
  // Bookbinding (M19a): +2 pages, one a visit, dearer each time (only with the page limit on).
  if (run.options.slots) items.push({ kind: 'binding', id: 'binding', price: bindingPrice(run) });
  // A courier with room in their pack (Wilma, M18) may be offered one they have; Adoption Day makes it cheaper.
  const pets = petDefs.filter((p) => k.petSlots > 1 || p.id !== run.pet);
  const pet = pets[Math.floor(r() * pets.length)];
  if (pet) items.push({ kind: 'pet', id: pet.id, price: priced(run, roundTo5(Math.max(PRICES.pet, roundTo5(pet.cost / 20)) * Math.max(0.2, 1 - k.petDiscount))) });
  const gear = gearDefs.filter((g) => !run.gear.includes(g.id));
  const g = gear[Math.floor(r() * gear.length)];
  if (g) items.push({ kind: 'gear', id: g.id, price: priced(run, Math.max(PRICES.gear, roundTo5(g.cost / 15))) });
  // One Snack a visit (M17b).
  items.push({ kind: 'snack', id: snackDefs[Math.floor(r() * snackDefs.length)]!.id, price: priced(run, SNACK_PRICE) });
  return items;
}

const roundTo5 = (x: number) => Math.round(x / 5) * 5;

/** Open (or reopen) the shop: the stock is kept in the run so reloading shows the same table. */
export function openShop(run: RunState, unlocked: readonly string[] = []): NonNullable<RunState['shop']> {
  if (!run.shop) {
    run.shop = { stock: shopStock(run, unlocked), bought: [] };
    // About half the visits open with an encounter card (M17b); the fortune teller only when there are cards to redraw.
    const ev = eventFor(run.seed, run.day - 1, ROUND.days, run.nextCards ? [] : ['fortune']);
    if (ev) run.event = { id: ev, done: false };
  }
  return run.shop;
}

/** Buy item `i` of the open shop. False if it is gone or too dear. */
export function buy(run: RunState, i: number): boolean {
  const shop = run.shop, item = shop?.stock[i];
  if (!shop || !item || shop.bought.includes(i) || run.coins < item.price) return false;
  if (item.kind === 'snack' && run.snacks.length >= POCKETS) return false;
  run.coins -= item.price;
  shop.bought.push(i);
  if (item.kind === 'stamp') run.stamps.push(item.id);
  else if (item.kind === 'snack') run.snacks.push(item.id);
  else if (item.kind === 'skill') run.skills.push(item.id);
  else if (item.kind === 'pet') addPet(run, item.id as PetKind);
  else if (item.kind === 'binding') run.bindings = (run.bindings ?? 0) + 1;
  else run.gear.push(item.id);
  return true;
}

/** A new pet joins: into the pack while there is a slot (Wilma, M18), otherwise it replaces the pet. */
export function addPet(run: RunState, kind: PetKind): void {
  const slots = runPerks(run).petSlots;
  if (!run.pet) run.pet = kind;
  else if (runPets(run).length < slots) (run.pack ??= []).push(kind);
  else run.pet = kind;
}

export const rerollPrice = (run: RunState): number =>
  (runPerks(run).wishbone && !run.shop?.wished ? 0 : priced(run, PRICES.reroll + PRICES.rerollStep * run.rerollCount));
export const removePrice = (run: RunState): number => priced(run, PRICES.remove + PRICES.removeStep * run.removeCount);

/** New Stamps on the table (the pet and gear stay as they were). */
export function reroll(run: RunState, unlocked: readonly string[] = []): boolean {
  const price = rerollPrice(run);
  if (!run.shop || run.coins < price) return false;
  run.coins -= price;
  if (price === 0) run.shop.wished = true; // the Wishbone's free one (M19b)
  else run.rerollCount += 1;
  const old = run.shop.stock.filter((q) => q.kind === 'stamp').length;
  const fresh = shopStock(run, unlocked).filter((q) => q.kind === 'stamp');
  run.shop.stock = [...fresh, ...run.shop.stock.filter((q) => q.kind !== 'stamp')];
  run.shop.bought = run.shop.bought.filter((i) => i >= old).map((i) => i - old + fresh.length);
  return true;
}

/** Remove one copy of a Stamp from the book: paid, unless the book is over its slots (then it is free). */
export function removeStamp(run: RunState, id: string): boolean {
  const i = run.stamps.indexOf(id);
  if (i < 0 || isKeepsake(id)) return false; // Keepsakes stay (M19b)
  const free = overSlots(run) > 0;
  const price = removePrice(run);
  if (!free && run.coins < price) return false;
  if (!free) { run.coins -= price; run.removeCount += 1; }
  run.stamps.splice(i, 1);
  revertIfShort(run);
  return true;
}

/** M23: convert to a subclass the book holds 3+ Stamps of (in the shop, or from the dawn). */
export function convert(run: RunState, style: 'a' | 'b'): boolean {
  if (!convertible(run.stamps).some((d) => d.courier === run.courier && d.id === style)) return false;
  run.stamps.push(subclassBadge(run.courier, style));
  return true;
}
/** M23: back to generalist once fewer than 3 of the subclass's Stamps are left. Returns whether it happened. */
export function revertIfShort(run: RunState): boolean {
  const had = subclassOf(run.stamps);
  run.stamps = tidySubclass(run.stamps);
  return Boolean(had) && !subclassOf(run.stamps);
}
/** M23: would removing this Stamp turn the courier back into a generalist? */
export const removalReverts = (run: RunState, id: string): boolean => {
  const i = run.stamps.indexOf(id);
  if (i < 0 || !subclassOf(run.stamps)) return false;
  return !subclassOf(tidySubclass(run.stamps.filter((_, j) => j !== i)));
};

/** Post stamps (the meta currency) a finished round pays: a share of the score, more for a win. */
/** Post stamps a finished round earns: a tenth of the score, and on a win a bonus that grows with the level (M24). */
export const postStampsSplit = (run: RunState): { score: number; win: number } => ({
  score: Math.round(finalScore(run) / 10), win: run.ended === 'won' ? winPostStamps(run.ascension ?? 0) : 0,
});
/** M25: a lost round that fell short of the Festival target by under a fifth pays half a win's bonus, and says why. */
export const NEAR_MISS = 0.8;
export function nearMiss(run: Pick<RunState, 'ended' | 'history' | 'ascension'>): { postStamps: number; why: string } | null {
  if (run.ended !== 'lost') return null;
  const last = run.history[run.history.length - 1];
  if (!last || last.day < ROUND.days || last.met || last.target <= 0 || last.warmth < NEAR_MISS * last.target) return null;
  const left = run.history.reduce((n, d) => n + d.leftover, 0), broke = run.history.reduce((n, d) => n + d.broken, 0), missed = run.history.filter((d) => !d.met).length;
  const why = left >= broke && left > 0 ? `${left} parcel${left === 1 ? ' was' : 's were'} still waiting at sunset.`
    : broke > 0 ? `${broke} parcel${broke === 1 ? '' : 's'} broke on the way.`
    : missed > 1 ? `${missed} days fell short of their targets.` : 'The Festival missed its target by a few Warmth.';
  return { postStamps: Math.floor(winPostStamps(run.ascension ?? 0) / 2), why };
}
export const postStampsFor = (run: RunState): number => { const p = postStampsSplit(run); return p.score + p.win; };
/** The round's final score, with the ascension bonus (M19a: +5% a level). */
export const finalScore = (run: Pick<RunState, 'score' | 'ascension'>): number => ascScore(run.score, run.ascension ?? 0);

/** A day's outcome for one courier, from the end-of-day state (host or solo). */
export function dayOutcome(
  s: {
    deliveries: readonly { playerId: number; parcelUid: number; warmth: number; tip: number; stars: number; streak?: number; run?: number; juggle?: number; via?: string }[];
    parcels: readonly { delivered: boolean; condition: number; defId: string; recipientId: string; surprise?: string; late?: boolean; uid?: number }[];
    /** M26: a scenario day adds its rating's pay. */
    plan?: { scenario?: ScenarioPlan };
    /** M26 S5c: each courier's Sorting-table plan (trips of order numbers). */
    plans?: Readonly<Record<number, readonly (readonly number[])[]>>;
    events: readonly { type: string; playerId?: number; coins?: number; status?: string; record?: unknown }[];
  },
  playerId = 0,
): DayOutcome {
  const mine = s.deliveries.filter((d) => d.playerId === playerId);
  // M26 S5c: following your own Sorting-table plan pays a little Warmth.
  const myPlan = s.plans?.[playerId];
  const streak = s.plan?.scenario && myPlan ? bestPlanStreak({ trips: myPlan.map((t) => [...t]) }, mine.map((d) => d.parcelUid)) : 0;
  // M21: favours finished today pay Warmth and coins.
  const favours = s.events.filter((e) => e.type === 'quest' && e.status === 'done' && e.playerId === playerId && e.record).map((e) => e.record as { coins: number; warmth?: number });
  // Skipped offers (M17) and coins from happenings and treasure (M17b).
  const skips = s.events.filter((e) => (e.type === 'skip' || e.type === 'coins') && e.playerId === playerId).reduce((a, e) => a + (e.coins ?? 0), 0);
  // M26: a scenario's rating pays every courier in the room the same (the objective is the team's).
  const sc = s.plan?.scenario ? scenarioOutcome(s.plan.scenario, s.parcels.map((q, i) => ({ uid: q.uid ?? i, delivered: q.delivered }))) : undefined;
  return {
    warmth: mine.reduce((a, d) => a + d.warmth, 0) + favours.reduce((a, f) => a + (f.warmth ?? 0), 0) + (sc?.bonusWarmth ?? 0) + planBonus(streak),
    coins: mine.reduce((a, d) => a + d.tip, 0) + skips + favours.reduce((a, f) => a + f.coins, 0) + (sc?.bonusCoins ?? 0),
    ...(sc ? { scenario: sc } : {}),
    ...(streak ? { planStreak: streak } : {}),
    favours: favours.length,
    broken: s.parcels.filter((q) => q.condition <= 0).length,
    threeStars: mine.filter((d) => d.stars === 3).length,
    deliveries: mine.length,
    tips: mine.reduce((a, d) => a + d.tip, 0),
    bestChain: mine.reduce((a, d) => Math.max(a, (d.streak ?? 0) + 1), 0),
    bestRun: mine.reduce((a, d) => Math.max(a, d.run ?? 0), 0),
    bestJuggle: mine.reduce((a, d) => Math.max(a, d.juggle ?? 0), 0),
    errands: mine.filter((d) => d.via === 'pet').length,
    // Surprises (the gold seal, a bottle, treasure) left at sunset are not late mail.
    leftover: s.parcels.filter((q) => !q.delivered && !q.surprise).map((q) => ({ defId: q.defId, recipientId: q.recipientId })),
    // Balancing (phase 2): the stream keeps the day's mail target waiting at all times, so only late mail (yesterday's)
    // left waiting a second day costs Goodwill.
    overdue: s.parcels.filter((q) => !q.delivered && !q.surprise && q.late).length,
  };
}

// ---- Events between days (M17b) -----------------------------------------------------------------

export type EventChoice = 'leave' | 'pay' | 'trade' | 'sell' | 'adopt' | 'feed' | 'bet' | 'take' | 'ghost' | 'upgrade' | 'upgrade2' | 'promise' | 'favour';

/** The ghost's two Keepsakes (M19b): ones this courier hasn't got and can use. */
export const ghostOffers = (run: RunState): string[] =>
  drawStamps(rngFor(run, 0x6057, run.day), keepsakeDefs.filter((d) => !run.stamps.includes(d.id) && usable(d, runPerks(run))), 2);
/** Book Stamps Veikko can upgrade (M19b). */
export const upgradableIn = (run: RunState): string[] => [...new Set(run.stamps)].filter(upgradable);
/** Upgrade one copy of a Stamp in the book to its Stamp+. */
function upgradeOne(run: RunState, id: string): boolean {
  const i = run.stamps.indexOf(id);
  if (i < 0 || !upgradable(id)) return false;
  run.stamps.splice(i, 1, `${id}+`);
  return true;
}
/**
 * The couriers whose Stamps the shop borrows (M19b): every other one with the Union Card; with the Pen Pal, one
 * other chosen by the round's seed.
 */
export function borrowedCouriers(run: Pick<RunState, 'seed' | 'courier'>, k: Pick<Perks, 'penPal' | 'unionCard'>): string[] {
  const others = courierDefs.map((c) => c.id).filter((id) => id !== run.courier);
  if (k.unionCard) return others;
  if (k.penPal) return [others[hashSeed(run.seed, 0x9e9a1) % others.length]!];
  return [];
}

/** A rarity up: what the night market gives for a Stamp. */
const RARER = { common: 'uncommon', uncommon: 'rare' } as const;

/** Stamps in the book the night market or the collector would take (not the signature or skills). */
export const tradeable = (run: RunState, forMarket = false): string[] =>
  [...new Set(run.stamps)].filter((id) => { const d = getStampDef(id); return !d.innate && !d.skill && !d.keepsake && (!forMarket || (d.rarity !== 'rare' && d.rarity !== 'legendary' && !d.plus)); });

/** The choices an event offers right now (Leave is always one); the others say why they can't be taken. */
export function eventChoices(run: RunState): { choice: EventChoice; ok: boolean }[] {
  const ev = run.event;
  if (!ev || ev.done) return [];
  const def = getEvent(ev.id);
  const out: { choice: EventChoice; ok: boolean }[] = [];
  if (ev.id === 'fortune') out.push({ choice: 'pay', ok: run.coins >= (def.cost ?? 15) && Boolean(run.nextCards) });
  else if (ev.id === 'market') out.push({ choice: 'trade', ok: tradeable(run, true).length > 0 });
  else if (ev.id === 'collector') out.push({ choice: 'sell', ok: tradeable(run).length > 0 });
  else if (ev.id === 'stray') out.push({ choice: 'adopt', ok: runPerks(run).petSlots > 1 || petDefs.some((p) => p.id !== run.pet) }, { choice: 'feed', ok: run.snacks.length < POCKETS });
  else if (ev.id === 'sauna') out.push({ choice: 'bet', ok: run.coins >= (def.bet ?? 20) });
  else if (ev.id === 'treasure') out.push({ choice: 'take', ok: true });
  // M19b's events.
  else if (ev.id === 'ghost') out.push({ choice: 'ghost', ok: ghostOffers(run).length > 0 && (!run.options.goodwill || run.goodwill > (def.cost ?? 2)) });
  else if (ev.id === 'workbench') {
    const ups = upgradableIn(run);
    out.push({ choice: 'upgrade', ok: ups.length > 0 }, { choice: 'upgrade2', ok: run.stamps.filter(upgradable).length >= 2 && run.coins >= (def.cost ?? 40) });
  } else if (ev.id === 'chainletter') out.push({ choice: 'promise', ok: !run.promise });
  else if (ev.id === 'hilda') out.push({ choice: 'favour', ok: run.favourDay !== run.day });
  out.push({ choice: 'leave', ok: true });
  return out;
}

/**
 * Answer the shop's event card. `stamp` names the Stamp to trade or sell. Seeded by the run and day, so a
 * reload answers the same way. False if that choice can't be taken now.
 */
export function answerEvent(run: RunState, choice: EventChoice, stamp?: string, unlocked: readonly string[] = []): boolean {
  const ev = run.event;
  if (!ev || ev.done || !eventChoices(run).some((c) => c.choice === choice && c.ok)) return false;
  const def = getEvent(ev.id);
  const r = rngFor(run, 0xe7e1, run.day);
  let result = 'You went on your way.';
  if (choice === 'pay') {
    run.coins -= def.cost ?? 15;
    run.nextCards = cardChoices({ ...run, day: run.day - 1 }, [], 1);
    if (run.nextCards) run.card = run.nextCards[0];
    result = 'The cards are drawn again.';
  } else if (choice === 'trade') {
    const i = stamp ? run.stamps.indexOf(stamp) : -1;
    if (i < 0 || !tradeable(run, true).includes(stamp!)) return false;
    const up = RARER[getStampDef(stamp!).rarity as 'common' | 'uncommon'];
    const pool = roundPool(run.courier, unlocked, runPerks(run)).filter((d) => d.rarity === up && !d.innate && !d.skill && d.id !== stamp);
    if (!pool.length) return false;
    const got = pool[Math.floor(r() * pool.length)]!;
    run.stamps.splice(i, 1, got.id);
    result = `Traded for ${got.name}.`;
  } else if (choice === 'sell') {
    const i = stamp ? run.stamps.indexOf(stamp) : -1;
    if (i < 0 || !tradeable(run).includes(stamp!)) return false;
    const price = PRICES[getStampDef(stamp!).rarity];
    run.stamps.splice(i, 1);
    run.coins += price;
    result = `Sold for ${price} coins.`;
  } else if (choice === 'adopt') {
    const pets = petDefs.filter((p) => runPerks(run).petSlots > 1 || p.id !== run.pet);
    const pet = pets[Math.floor(r() * pets.length)]!;
    addPet(run, pet.id);
    result = `A new friend: ${pet.name}.`;
  } else if (choice === 'feed') {
    run.snacks.push('bun');
    result = 'It left you a bun. (Somehow.)';
  } else if (choice === 'bet') {
    const bet = def.bet ?? 20;
    const won = r() < 0.5;
    run.coins += won ? bet : -bet;
    result = won ? `You won ${bet} coins!` : `You lost ${bet} coins.`;
  } else if (choice === 'take') {
    run.treasure = true;
    result = 'Tomorrow, something waits at the cross.';
  } else if (choice === 'ghost') {
    if (!stamp || !ghostOffers(run).includes(stamp)) return false;
    if (run.options.goodwill) run.goodwill -= def.cost ?? 2;
    run.stamps.push(stamp);
    result = `The ghost lends you the ${getStampDef(stamp).name}.`;
  } else if (choice === 'upgrade' || choice === 'upgrade2') {
    const ids = (stamp ?? '').split(',').filter(Boolean);
    const two = choice === 'upgrade2';
    if (ids.length !== (two ? 2 : 1)) return false;
    const before = [...run.stamps];
    if (!ids.every((id) => upgradeOne(run, id))) { run.stamps = before; return false; }
    if (two) run.coins -= def.cost ?? 40;
    result = `Veikko upgraded ${ids.map((id) => getStampDef(id).name).join(' and ')}.`;
  } else if (choice === 'promise') {
    run.promise = 'chain3';
    result = 'You promised a chain of three tomorrow.';
  } else if (choice === 'favour') {
    // M21: the shop comes after a day is settled, so `run.day` is already tomorrow.
    run.favourDay = run.day;
    result = 'Tomorrow someone is sure to ask a favour, and it pays half as much again.';
  }
  // M23: a trade or a sale may leave a subclass short: back to generalist.
  if (revertIfShort(run)) result += ' You are a generalist again.';
  ev.done = true;
  ev.result = result;
  return true;
}
