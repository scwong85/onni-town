/**
 * Rounds (M17): five 5-minute days as one courier, a shop between days, a Festival on day 5. Pure rules:
 * the day curve, day cards, Goodwill, the score, and the seeded shop. The UI drives the flow and the save
 * keeps a `RunState`; the sim only sees the `RoundDay` that `planDay` gets.
 */
import cardData from '../data/daycards.json';
import courierData from '../data/couriers.json';
import { gearDefs, petDefs, type PetKind } from './content';
import type { DayEvent, PlanOptions, RoundDay, Weather } from './dayplan';
import { asc, ascOn, ascScore, MAX_ASCENSION } from './ascension';
import { mulberry32 } from './rng';
import { bookCount, bookPages, drawStamps, getStampDef, hashSeed, roundPerks, roundPool, stampDefs, type Perks } from './stamps';
import { eventFor, getEvent, POCKETS, SNACK_PRICE, snackDefs, type EventId } from './surprises';

export interface DayCard {
  id: string; name: string; blurb: string; weather: Weather; event: DayEvent; focus: string[];
  /** Day 1 draws only gentle cards. */
  gentle?: boolean;
  /** Coins on top when the day's target is met. */
  reward?: number;
  /** A place that must be restored first (the coast road for Fog Point). */
  needs?: string;
  tipMul?: number; warmthMul?: number; mailPace?: number; onlyTrait?: string; dueShare?: number; mailTargetAdd?: number;
  /** M19a: one of the harder cards (A9 draws only these). */
  hard?: boolean;
  /** M19a: only these parcels today (a Festival's set pieces; their own place need not be restored). */
  onlyParcels?: string[];
}
export interface FestivalDef extends Omit<DayCard, 'reward' | 'gentle' | 'needs'> {
  target: number; bonus: number;
  /** M19a: only in the pool from this ascension (Lighthouse Night: A7). */
  minAscension?: number;
}

/**
 * A playable courier (M18): their colour theme marks their own Stamps (play test after M17a); the lines shown on
 * the new-run card; the look and animation the renderer gives them; the pet they bring; their challenge parcel.
 */
export interface CourierDef {
  id: string; name: string; title: string; color: string; soft: string; icon: string;
  blurb: string; signature: string; drawback: string; kit: string[];
  /** Render only (render/character.ts). */
  look: {
    coat: string; trim?: string; scarf?: string; hair?: string; skin?: string; hairStyle?: string; figure?: 'f' | 'm'; skirt?: string;
    hat?: { id: string; colors: string[] }; extras?: { id: string; color?: string }[]; build?: number; height?: number; props?: string[]; noBag?: boolean;
  };
  anim: string;
  pet?: PetKind;
  challenge: { parcel: string; goal: string; distance?: number; height?: number };
}
export const courierDefs = courierData.couriers as CourierDef[];
export const courierTheme = (id: string | undefined): CourierDef => courierDefs.find((c) => c.id === id) ?? courierDefs[0]!;

export const dayCards = cardData.cards as DayCard[];
export const festivalDefs = cardData.festivals as FestivalDef[];
export const getCard = (id: string): DayCard | FestivalDef => {
  const c = dayCards.find((q) => q.id === id) ?? festivalDefs.find((q) => q.id === id);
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
  healMax: 2,
  /** Relaxed mode: a round "wins" at this score. */
  relaxedWin: 140,
} as const;

/** Day 1–4 of the curve; day 5 is the Festival's (its target, the day-4 mix one step harder). */
// Play test after M19a: day 1 was slow, so more mail waits and it comes twice as fast early in the round
// (`pace`: a multiplier on the gap between arrivals).
export const DAY_CURVE: readonly { target: number; mailTarget: number; dawn: number; tierWeights: RoundDay['tierWeights']; dueShare: number; pace: number }[] = [
  { target: 12, mailTarget: 5, dawn: 5, tierWeights: [0, 6, 2, 0, 0], dueShare: 0.1, pace: 0.5 },
  { target: 18, mailTarget: 5, dawn: 4, tierWeights: [0, 4, 4, 1, 0], dueShare: 0.2, pace: 0.6 },
  { target: 23, mailTarget: 5, dawn: 4, tierWeights: [0, 1, 4, 3, 0], dueShare: 0.25, pace: 0.7 },
  { target: 28, mailTarget: 5, dawn: 4, tierWeights: [0, 1, 3, 3, 1], dueShare: 0.3, pace: 0.8 },
  { target: 33, mailTarget: 5, dawn: 4, tierWeights: [0, 1, 2, 3, 2], dueShare: 0.35, pace: 0.8 },
];

export const PRICES = { common: 40, uncommon: 70, rare: 120, skill: 90, pet: 60, gear: 50, remove: 50, removeStep: 25, reroll: 15, rerollStep: 10 } as const;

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
  shop?: { stock: ShopItem[]; bought: number[] };
  /** Day results so far (for the round end). */
  history: DaySummary[];
  /** The dawn pick is still to make (day 1), with its offer. */
  dawnPick?: string[];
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
}

export interface DaySummary { day: number; card: string; warmth: number; target: number; met: boolean; goodwill: number; coins: number; broken: number; leftover: number }

const rngFor = (run: Pick<RunState, 'seed'>, ...xs: number[]) => mulberry32(hashSeed(run.seed, 0x40d, ...xs));

/** Cards a round may draw (`restored` decides Fog Point). */
const cardPool = (restored: readonly string[]) => dayCards.filter((c) => !c.needs || restored.includes(c.needs));

/** A new round: day 1's gentle card, the Festival, three common Stamps for the dawn pick. */
export function newRun(
  seed: number, options: RunOptions, courier = 'ronja', restored: readonly string[] = [], unlocked: readonly string[] = [], ascension = 0,
): RunState {
  const r = mulberry32(hashSeed(seed, 0x40d));
  const level = Math.max(0, Math.min(MAX_ASCENSION, Math.floor(ascension)));
  // Ascension (M19a): A9 has no gentle first day; A7 adds the harder Festivals to the pool.
  const first = ascOn(level, 'hardCards') ? hardCards(restored) : cardPool(restored).filter((c) => c.gentle);
  // Lighthouse Night is all cliff-top mail: only for a courier who starts with the double jump.
  const fests = festivalPool(level).filter((f) => f.id !== 'lighthouse' || roundPerks(courier, [], []).canAirJump);
  const festival = fests[Math.floor(r() * fests.length)]!.id;
  const card = first[Math.floor(r() * first.length)]!.id;
  const commons = roundPool(courier, unlocked).filter((s) => s.rarity === 'common' && !s.courier);
  // M18: the courier's own pet comes along (Wilma's corgi), and their challenge falls on a seeded day 2–4.
  const kitPet = courierDefs.find((c) => c.id === courier)?.pet;
  const dawn = drawStamps(r, commons, 3);
  return {
    seed: seed >>> 0, courier, ascension: level, options, day: 1, card, festival, goodwill: asc(level, 'goodwill', ROUND.goodwill),
    stamps: [], skills: [], gear: [], coins: 0, score: 0, removeCount: 0, rerollCount: 0, lateMail: [], history: [], snacks: [],
    // A10: no dawn pick.
    ...(ascOn(level, 'noDawn') ? {} : { dawnPick: dawn }), pack: [], challengeDay: challengeDayFor(seed), bindings: 0, delivered: 0,
    ...(kitPet ? { pet: kitPet } : {}),
  };
}

/** Festivals a round at this level may roll (M19a: Lighthouse Night from A7). */
export const festivalPool = (level: number): FestivalDef[] =>
  festivalDefs.filter((f) => !f.minAscension || (ascOn(level, 'festivals') && level >= f.minAscension));
/** The harder day cards (A9), or every card if too few are open. */
const hardCards = (restored: readonly string[]): DayCard[] => {
  const h = cardPool(restored).filter((c) => c.hard);
  return h.length >= 2 ? h : cardPool(restored);
};

/** The day of a run's challenge parcel (M18): 2, 3 or 4, from the run's seed. */
export const challengeDayFor = (seed: number): number => 2 + Math.floor(mulberry32(hashSeed(seed >>> 0, 0xc4a1))() * 3);

/** Every pet a run brings (the first, then the pack). */
export const runPets = (run: Pick<RunState, 'pet' | 'pack'>): PetKind[] => [...(run.pet ? [run.pet] : []), ...(run.pack ?? [])];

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
    ...(asc(L, 'drift', 1) !== 1 ? { driftMul: asc(L, 'drift', 1) } : {}),
    ...(asc(L, 'escape', 1) !== 1 ? { escapeMul: asc(L, 'escape', 1) } : {}),
    ...(asc(L, 'damage', 1) !== 1 ? { damageMul: asc(L, 'damage', 1) } : {}),
    mailPace: curve.pace / (c.mailPace ?? 1),
    ...(c.onlyTrait ? { onlyTrait: c.onlyTrait } : {}),
    ...(c.onlyParcels ? { onlyParcels: [...c.onlyParcels] } : {}),
    ...(c.tipMul ? { tipMul: c.tipMul } : {}),
    ...(c.warmthMul ? { warmthMul: c.warmthMul } : {}),
    ...(run.treasure ? { treasure: true } : {}),
    ...(run.challengeDay === run.day && run.day < ROUND.days ? { challenge: run.courier } : {}),
  };
}

/** `planDay` options for today's round day. */
export function roundPlanOptions(run: RunState, restored: readonly string[] = []): PlanOptions {
  const c = getCard(run.day >= ROUND.days ? run.festival : run.card);
  const blocked = outOfReach(runPerks(run), restored);
  return {
    seed: daySeed(run), players: 1, dayNumber: run.day, restored, lateMail: run.lateMail, weather: c.weather, event: c.event,
    pets: runPets(run).slice(0, Math.max(1, runPerks(run).petSlots)).map((kind) => ({ owner: 0, kind })),
    round: { ...roundDay(run), ...(blocked.length ? { unreachable: blocked } : {}) },
  };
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
  const pool = (ascOn(run.ascension ?? 0, 'hardCards') ? hardCards(restored) : cardPool(restored)).filter((c) => c.id !== run.card);
  const a = pool.splice(Math.floor(r() * pool.length), 1)[0]!;
  const b = pool[Math.floor(r() * pool.length)]!;
  return [a.id, b.id];
}

/** What a day's end changes in Goodwill (before the floor at 0). */
export function goodwillChange(o: {
  warmth: number; target: number; broken: number; leftover: number; threeStars?: number; signature?: number; ascension?: number;
}): number {
  const met = o.warmth >= o.target;
  const L = o.ascension ?? 0;
  // Ascension (M19a): A13 a miss costs more; A14 mail left waiting costs double.
  let d = met ? Math.min(ROUND.healMax, Math.floor((o.warmth - o.target) / ROUND.healPer)) : -asc(L, 'missCost', ROUND.missCost);
  d -= o.broken * ROUND.breakCost;
  d -= Math.min(ROUND.leftoverMax, o.leftover) * ROUND.leftoverCost * asc(L, 'leftover', 1);
  // Signature Required (M17 Ronja): every three 3-star deliveries heal 1.
  if (o.signature) d += o.signature * Math.floor((o.threeStars ?? 0) / 3);
  return d;
}

export interface DayOutcome {
  warmth: number; coins: number; broken: number; threeStars: number;
  /** M19a: deliveries made (every 6 in a round add a page to the book). */
  deliveries?: number;
  leftover: { defId: string; recipientId: string }[];
}

/**
 * Close a day: Goodwill, score, coins, the card's reward, leftover mail. Moves the run on to the next day
 * (or ends it). Returns the day's summary.
 */
export function settleDay(run: RunState, o: DayOutcome, perks?: Pick<Perks, 'signature'>): DaySummary {
  const R = roundDay(run);
  const met = o.warmth >= R.target;
  const delta = run.options.goodwill
    ? goodwillChange({ warmth: o.warmth, target: R.target, broken: o.broken, leftover: o.leftover.length, threeStars: o.threeStars, signature: perks?.signature, ascension: run.ascension })
    : 0;
  run.goodwill = Math.max(0, Math.min(ROUND.goodwill + 10, run.goodwill + delta));
  const fest = run.day >= ROUND.days;
  const reward = met ? (fest ? (getCard(run.festival) as FestivalDef).bonus : (getCard(run.card) as DayCard).reward ?? 0) : 0;
  run.coins += o.coins + reward;
  run.score += o.warmth + (fest && met ? (getCard(run.festival) as FestivalDef).bonus : 0);
  run.lateMail = o.leftover.slice(0, 3);
  run.delivered = (run.delivered ?? 0) + (o.deliveries ?? 0);
  const summary: DaySummary = { day: run.day, card: R.card, warmth: o.warmth, target: R.target, met, goodwill: delta, coins: o.coins + reward, broken: o.broken, leftover: o.leftover.length };
  run.history.push(summary);
  if (run.options.goodwill && run.goodwill <= 0) run.ended = 'holiday';
  else if (fest) run.ended = (run.options.goodwill ? met : run.score >= ROUND.relaxedWin) ? 'won' : 'lost';
  run.day += 1;
  delete run.shop;
  delete run.event;
  delete run.treasure;
  run.rerollCount = 0;
  if (!run.ended) {
    run.nextCards = cardChoices({ ...run, day: run.day - 1 });
    // The Festival's eve has no choice; other days keep the first card until one is chosen.
    run.card = run.day >= ROUND.days ? run.festival : run.nextCards?.[0] ?? run.card;
  }
  return summary;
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
  const items: ShopItem[] = drawStamps(r, roundPool(run.courier, unlocked, k), n, 1 + 0.35 * (run.day - 1)).map((id) => ({ kind: 'stamp', id, price: stampPrice(run, id) }));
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

export const rerollPrice = (run: RunState): number => priced(run, PRICES.reroll + PRICES.rerollStep * run.rerollCount);
export const removePrice = (run: RunState): number => priced(run, PRICES.remove + PRICES.removeStep * run.removeCount);

/** New Stamps on the table (the pet and gear stay as they were). */
export function reroll(run: RunState, unlocked: readonly string[] = []): boolean {
  const price = rerollPrice(run);
  if (!run.shop || run.coins < price) return false;
  run.coins -= price;
  run.rerollCount += 1;
  const old = run.shop.stock.filter((q) => q.kind === 'stamp').length;
  const fresh = shopStock(run, unlocked).filter((q) => q.kind === 'stamp');
  run.shop.stock = [...fresh, ...run.shop.stock.filter((q) => q.kind !== 'stamp')];
  run.shop.bought = run.shop.bought.filter((i) => i >= old).map((i) => i - old + fresh.length);
  return true;
}

/** Remove one copy of a Stamp from the book: paid, unless the book is over its slots (then it is free). */
export function removeStamp(run: RunState, id: string): boolean {
  const i = run.stamps.indexOf(id);
  if (i < 0) return false;
  const free = overSlots(run) > 0;
  const price = removePrice(run);
  if (!free && run.coins < price) return false;
  if (!free) { run.coins -= price; run.removeCount += 1; }
  run.stamps.splice(i, 1);
  return true;
}

/** Post stamps (the meta currency) a finished round pays: a share of the score, more for a win. */
export const postStampsFor = (run: RunState): number => Math.round(finalScore(run) / 10) + (run.ended === 'won' ? 10 : 0);
/** The round's final score, with the ascension bonus (M19a: +5% a level). */
export const finalScore = (run: Pick<RunState, 'score' | 'ascension'>): number => ascScore(run.score, run.ascension ?? 0);

/** A day's outcome for one courier, from the end-of-day state (host or solo). */
export function dayOutcome(
  s: {
    deliveries: readonly { playerId: number; warmth: number; tip: number; stars: number }[];
    parcels: readonly { delivered: boolean; condition: number; defId: string; recipientId: string; surprise?: string }[];
    events: readonly { type: string; playerId?: number; coins?: number }[];
  },
  playerId = 0,
): DayOutcome {
  const mine = s.deliveries.filter((d) => d.playerId === playerId);
  // Skipped offers (M17) and coins from happenings and treasure (M17b).
  const skips = s.events.filter((e) => (e.type === 'skip' || e.type === 'coins') && e.playerId === playerId).reduce((a, e) => a + (e.coins ?? 0), 0);
  return {
    warmth: mine.reduce((a, d) => a + d.warmth, 0),
    coins: mine.reduce((a, d) => a + d.tip, 0) + skips,
    broken: s.parcels.filter((q) => q.condition <= 0).length,
    threeStars: mine.filter((d) => d.stars === 3).length,
    deliveries: mine.length,
    // Surprises (the gold seal, a bottle, treasure) left at sunset are not late mail.
    leftover: s.parcels.filter((q) => !q.delivered && !q.surprise).map((q) => ({ defId: q.defId, recipientId: q.recipientId })),
  };
}

// ---- Events between days (M17b) -----------------------------------------------------------------

export type EventChoice = 'leave' | 'pay' | 'trade' | 'sell' | 'adopt' | 'feed' | 'bet' | 'take';

/** A rarity up: what the night market gives for a Stamp. */
const RARER = { common: 'uncommon', uncommon: 'rare' } as const;

/** Stamps in the book the night market or the collector would take (not the signature or skills). */
export const tradeable = (run: RunState, forMarket = false): string[] =>
  [...new Set(run.stamps)].filter((id) => { const d = getStampDef(id); return !d.innate && !d.skill && (!forMarket || d.rarity !== 'rare'); });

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
  }
  ev.done = true;
  ev.result = result;
  return true;
}
