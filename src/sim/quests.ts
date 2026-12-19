import data from '../data/quests.json';
import { npcDefs } from './content';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';
import type { Vec3 } from './types';

/**
 * Quests (M14): a townsperson with a quest for you shows ! and offers it in a chat. Pure data and rules here;
 * world.ts runs them (offers in chats, quest parcels, spots to visit, rewards). Content: src/data/quests.json.
 */
export type QuestKind = 'favour' | 'lost' | 'round' | 'gather' | 'story';
export type VisitItem = 'letterbox' | 'flower' | 'shell' | 'feather' | 'herb' | 'mark';
export interface QuestStep {
  /** For the quest log. */
  say: string;
  /** A quest parcel waits with `from` and goes to `to`. With `hint`, who it is for is a riddle until someone says. */
  carry?: { parcel: string; from: string; to: string; hint?: string };
  /** Walk up to each spot (letterboxes, flowers...), in any order. */
  visit?: { item: VisitItem; spots: [number, number, number][] };
  /** Talk to the giver again. */
  back?: boolean;
}
export interface QuestReward { coins: number; friendship: number; letter?: string; /** R2: Stamps this quest unlocks for good. */ stamps?: string[]; /** M28: materials for the evening at home (free play only). */ mats?: string[] }
export interface QuestWhen { rank?: number; hearts?: number; after?: string; restored?: string; notWeather?: string[] }
export interface QuestDef {
  id: string; giver: string; kind: QuestKind; title: string;
  /** The chat that offers it; its two replies are `accept` and `decline`. */
  offer: string[]; accept: string; decline: string;
  steps: QuestStep[];
  /** Said by whoever the last step ends with (the giver, or a lost parcel's recipient). */
  thanks: string[];
  reward: QuestReward;
  when?: QuestWhen;
  /** Story chains: done once, for good. */
  chain?: string; once?: boolean;
}
export interface Letter { id: string; title: string; from: string; text: string }

const d = data as unknown as { quests: QuestDef[]; letters: Letter[] };
export const questDefs: readonly QuestDef[] = d.quests;
export const letters: readonly Letter[] = d.letters;
export const getQuestDef = (id: string): QuestDef | undefined => questDefs.find((q) => q.id === id);
export const getLetter = (id: string): Letter | undefined => letters.find((l) => l.id === id);

/** Quests a courier can have on the go at once. */
export const MAX_ACTIVE_QUESTS = 3;
/** Walk this close to a spot to empty the letterbox / pick the flower. */
export const VISIT_RADIUS = 1.4;
/** Share of days a townsperson has an odd job for you (story quests are always offered once unlocked). */
export const ODD_JOB_CHANCE = 0.6;

/** A courier's quest under way: the step they are on, which spots of a visit step they have reached (bits). */
export interface QuestProgress { id: string; step: number; got: number; known?: boolean }

export interface OfferContext {
  seed: number; npcId: string; rank: number;
  /** Friendship hearts with this townsperson. */
  hearts: number;
  weather: string; restored: readonly string[];
  /** Quests finished on earlier days (from the save). */
  done: readonly string[];
  /** Finished or turned down today. */
  today: readonly string[];
  active: readonly QuestProgress[];
  /** Townsfolk in town today (everyone a quest involves must be). */
  inTown: readonly string[];
}

const involved = (q: QuestDef): string[] => [q.giver, ...q.steps.flatMap((s) => (s.carry ? [s.carry.from, s.carry.to] : []))];

/** Can this quest be offered now (ignoring the daily luck of odd jobs)? */
export function questOpen(q: QuestDef, c: OfferContext): boolean {
  if (c.active.some((a) => a.id === q.id) || c.today.includes(q.id)) return false;
  if (q.once && c.done.includes(q.id)) return false;
  const w = q.when;
  if (w?.rank !== undefined && c.rank < w.rank) return false;
  if (w?.hearts !== undefined && c.hearts < w.hearts) return false;
  if (w?.after && !c.done.includes(w.after) && !c.today.includes(w.after)) return false;
  if (w?.restored && !c.restored.includes(w.restored)) return false;
  if (w?.notWeather?.includes(c.weather)) return false;
  return involved(q).every((id) => c.inTown.includes(id));
}

/** The quest a townsperson offers this courier now, if any: the next story step first, else today's odd job. */
export function questOffer(c: OfferContext): QuestDef | null {
  if (c.active.length >= MAX_ACTIVE_QUESTS) return null;
  const mine = questDefs.filter((q) => q.giver === c.npcId && questOpen(q, c));
  const story = mine.find((q) => q.chain);
  if (story) return story;
  const jobs = mine.filter((q) => !q.chain);
  if (!jobs.length) return null;
  const r = mulberry32(hashSeed(c.seed, 0x9e57, npcDefs.findIndex((n) => n.id === c.npcId)))();
  if (r >= ODD_JOB_CHANCE) return null;
  return jobs[Math.floor((r / ODD_JOB_CHANCE) * jobs.length)]!;
}

export const stepOf = (p: QuestProgress): QuestStep | undefined => getQuestDef(p.id)?.steps[p.step];

/** Spots of the current visit step reached from `feet` (bit mask, including those reached before). */
export function visitReach(p: QuestProgress, feet: Vec3): number {
  const v = stepOf(p)?.visit;
  if (!v) return p.got;
  let got = p.got;
  v.spots.forEach((s, i) => {
    if (Math.hypot(feet.x - s[0], feet.z - s[2]) <= VISIT_RADIUS && Math.abs(feet.y - s[1]) < 1.5) got |= 1 << i;
  });
  return got;
}
export const visitDone = (p: QuestProgress): boolean => {
  const v = stepOf(p)?.visit;
  return Boolean(v) && p.got === (1 << v!.spots.length) - 1;
};
export const bitCount = (n: number): number => { let c = 0; while (n) { c += n & 1; n >>>= 1; } return c; };

/** A finished quest, for the day's results (the save adds its reward). */
export interface QuestRecord { playerId: number; questId: string; giver: string; coins: number; friendship: number; letter?: string; tick: number; /** M21: Warmth, for a favour on a round day. */ warmth?: number }

export type QuestStatus = 'accept' | 'decline' | 'progress' | 'reveal' | 'done';
/** The `quest` world event, as clients see it. */
export interface QuestEvent { playerId: number; status: QuestStatus; progress: QuestProgress; record?: QuestRecord }

/**
 * What a client knows of everyone's quests today, built from `quest` events alone (host and guests alike): the
 * quest log, the ! over givers, the spots to visit, a lost parcel's riddle.
 */
export interface QuestBook { active: Record<number, QuestProgress[]>; today: Record<number, string[]>; records: QuestRecord[] }
export const emptyBook = (): QuestBook => ({ active: {}, today: {}, records: [] });

export function bookEvent(book: QuestBook, e: QuestEvent): void {
  const list = (book.active[e.playerId] ??= []);
  const at = list.findIndex((q) => q.id === e.progress.id);
  if (e.status === 'decline' || e.status === 'done') {
    if (at >= 0) list.splice(at, 1);
    (book.today[e.playerId] ??= []).push(e.progress.id);
    if (e.record) book.records.push(e.record);
  } else if (at >= 0) list[at] = { ...e.progress };
  else list.push({ ...e.progress });
}

/** The quest parcel's riddle while its courier has not found out who it is for (null: the name is known). */
export function parcelRiddle(quest: { owner: number; id: string } | undefined, book: QuestBook): string | null {
  if (!quest) return null;
  const def = getQuestDef(quest.id);
  const prog = book.active[quest.owner]?.find((q) => q.id === quest.id);
  const step = def && prog ? def.steps[prog.step] : undefined;
  return step?.carry?.hint && !prog?.known ? step.carry.hint : null;
}
