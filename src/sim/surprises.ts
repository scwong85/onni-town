/**
 * The round's surprises (M17b): gold-seal parcels, happenings during a day, events between days and Snacks.
 * Pure data and seeded planning; the world runs the happenings and the Snacks, round.ts the events.
 */
import data from '../data/surprises.json';
import courierData from '../data/couriers.json';
import type { PlannedParcel } from './dayplan';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';

export type HappeningId = 'rainbow' | 'downpour' | 'postbox' | 'gulls' | 'mailbag' | 'bottle' | 'heatwave' | 'coldsnap';
export interface HappeningDef { id: HappeningId; name: string; line: string; seconds: number; coins?: number; allCoins?: number; letters?: number;
  /** A1 A6 weather shifts: not in the ordinary draw; `warn` is the line shown ahead of it. */
  shift?: boolean; warn?: string }
export type EventId = 'fortune' | 'market' | 'collector' | 'stray' | 'sauna' | 'treasure' | 'ghost' | 'workbench' | 'chainletter' | 'hilda';
export interface EventDef { id: EventId; name: string; line: string; cost?: number; bet?: number; coins?: number }
export type SnackId = 'coffee' | 'icepack' | 'map' | 'bun';
export interface SnackDef { id: SnackId; name: string; icon: string; blurb: string; seconds?: number; walk?: number }

export const happeningDefs = data.happenings as HappeningDef[];
export const eventDefs = data.events as EventDef[];
export const snackDefs = data.snacks as SnackDef[];
export const SEAL = data.seal;
/** M19b: the black seal (a Keepsake for 2+ stars); `chance` of one a round below A`always`, two from A`twice`. */
export const BLACK_SEAL = data.blackSeal;
export const POCKETS: number = data.pockets;
export const SNACK_PRICE: number = data.snackPrice;
export const EVENT_CHANCE: number = data.eventChance;
export const BEACHES = data.beaches as [number, number, number][];
export const BOTTLE_STORIES: readonly string[] = data.bottleStories;
/** Each courier's challenge parcel (M18, couriers.json). */
export const CHALLENGES: Readonly<Record<string, string>> = Object.fromEntries(courierData.couriers.map((c) => [c.id, c.challenge.parcel]));
/** How far an Air Mail challenge must fly, and how high a drop-off challenge must fall from (metres). */
export const CHALLENGE_DISTANCE: number = courierData.couriers.find((c) => c.id === 'kai')?.challenge.distance ?? 12;
export const CHALLENGE_HEIGHT: number = courierData.couriers.find((c) => c.id === 'siri')?.challenge.height ?? 4;

export const getHappening = (id: string): HappeningDef => {
  const h = happeningDefs.find((q) => q.id === id);
  if (!h) throw new Error(`unknown happening ${id}`);
  return h;
};
export const getEvent = (id: string): EventDef => {
  const e = eventDefs.find((q) => q.id === id);
  if (!e) throw new Error(`unknown event ${id}`);
  return e;
};
/** Coins buried treasure pays on top of its tip. */
export const TREASURE_COINS: number = getEvent('treasure').coins ?? 30;
export const getSnack = (id: string): SnackDef | undefined => snackDefs.find((q) => q.id === id);
export const isSnack = (id: unknown): id is SnackId => typeof id === 'string' && snackDefs.some((q) => q.id === id);

/** A happening the plan schedules: which, when (fraction of the day) and where, for those that have a place. */
export interface PlannedHappening {
  id: HappeningId; at: number; spot?: [number, number, number];
  /** The message in a bottle: the parcel that washes up. */
  parcel?: PlannedParcel;
}

/** How many happenings a round day has (1 on days 1–2, 2 later). */
export const happeningsOn = (day: number): number => data.pace.perDay[Math.max(0, Math.min(data.pace.perDay.length - 1, day - 1))]!;

/**
 * The day's happenings: different ones, at seeded times spread over the middle of the day, so two never start
 * together. `spots` are the open parcel spots (the postbox and the mailbag pick one).
 */
export function planHappenings(seed: number, day: number, spots: readonly (readonly number[])[]): PlannedHappening[] {
  const r = mulberry32(hashSeed(seed, 0x4a99));
  const ids = happeningDefs.filter((h) => !h.shift).map((h) => h.id);
  const n = Math.min(ids.length, happeningsOn(day));
  const out: PlannedHappening[] = [];
  const { from, to } = data.pace;
  for (let i = 0; i < n; i++) {
    const id = ids.splice(Math.floor(r() * ids.length), 1)[0]!;
    const at = from + ((to - from) * (i + 0.15 + r() * 0.7)) / n;
    const pick = (list: readonly (readonly number[])[]) => [...list[Math.floor(r() * list.length)]!] as [number, number, number];
    const spot = id === 'bottle' ? pick(BEACHES) : (id === 'postbox' || id === 'mailbag') && spots.length ? pick(spots) : undefined;
    out.push({ id, at, ...(spot ? { spot } : {}) });
  }
  return out;
}

/** M25 A6: the day's one weather shift (a heat wave or a cold snap) at a seeded time, announced `SHIFT.warnSecs` ahead. */
export const SHIFT = data.shift;
export function planShift(seed: number, day: number): PlannedHappening {
  const r = mulberry32(hashSeed(seed, 0x5f17, day));
  const ids = happeningDefs.filter((h) => h.shift).map((h) => h.id);
  return { id: ids[Math.floor(r() * ids.length)]!, at: SHIFT.from + (SHIFT.to - SHIFT.from) * r() };
}

/** Where the mailbag's letters lie: a ring around its spot. */
export function letterSpots(spot: readonly number[], n = getHappening('mailbag').letters ?? 6): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, d = 2.2 + (i % 2) * 1.2;
    return [spot[0]! + Math.cos(a) * d, spot[1]!, spot[2]! + Math.sin(a) * d];
  });
}

/** Does a shop visit open with an event card (after day `day`)? Never after day 1 or after the Festival. */
export function eventFor(seed: number, day: number, lastDay: number, exclude: readonly EventId[] = []): EventId | undefined {
  if (day < 2 || day >= lastDay) return undefined;
  const r = mulberry32(hashSeed(seed, 0xe7e, day));
  if (r() >= EVENT_CHANCE) return undefined;
  const pool = eventDefs.filter((e) => !exclude.includes(e.id));
  return pool[Math.floor(r() * pool.length)]?.id;
}
