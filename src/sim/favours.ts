import { mulberry32 } from './rng';
import { hashSeed } from './stamps';
import { questDefs, type QuestDef } from './quests';

/**
 * Favours on round days (M21): the old quests (src/data/quests.json), one at most a day, trimmed to fit a
 * five-minute day. Pure rules; `planDay` picks today's favour and world.ts runs it with the quest machinery of M14.
 */
export const FAVOUR = {
  /** Chance of a favour on days 2–4 (none on day 1 or the Festival day). */
  chance: 0.5,
  /** Metres of walking a favour may need (giver → pickups / stops → back), straight-line, so about a minute. */
  budget: 150,
  /** Bonus ★ for a finished favour (M30; was 8 Warmth, about three deliveries' worth: it takes about that long). */
  warmth: 5,
  /** Share of the old quest's coins it pays on a round day. */
  coinShare: 0.4,
  /** Hilda's letter: the promised favour pays this much more. */
  letterBonus: 1.5,
} as const;

/** Kinds that run as favours; story chapters come as their own (see `storyChapter`). */
const FAVOUR_KINDS: readonly QuestDef['kind'][] = ['favour', 'lost', 'gather', 'round'];

type Home = (id: string) => readonly number[] | undefined;
const d2 = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);

/** The walk a favour needs, in metres (straight lines), or null if someone it involves isn't in town today. */
export function favourRoute(q: QuestDef, home: Home): number | null {
  const start = home(q.giver);
  if (!start) return null;
  let at = start, len = 0;
  for (const s of q.steps) {
    if (s.carry) {
      const f = home(s.carry.from), t = home(s.carry.to);
      if (!f || !t) return null;
      len += d2(at, f) + d2(f, t);
      at = t;
    }
    if (s.visit) {
      const left = s.visit.spots.map((p) => [...p]);
      while (left.length) {
        left.sort((a, b) => d2(at, a) - d2(at, b));
        const next = left.shift()!;
        len += d2(at, next);
        at = next;
      }
    }
    if (s.back) { len += d2(at, start); at = start; }
  }
  return len;
}

/** Favours that fit today: everyone involved in town, the weather right, the walk within the budget. */
export function favourPool(home: Home, weather?: string): QuestDef[] {
  return questDefs.filter((q) => FAVOUR_KINDS.includes(q.kind) && !(weather && q.when?.notWeather?.includes(weather))
    && (favourRoute(q, home) ?? Infinity) <= FAVOUR.budget);
}

/** What the round asks of today's plan (from `roundPlanOptions`). */
export interface FavourAsk {
  /** Chance of a favour today (0 on day 1 and the Festival). */
  chance: number;
  /** A story chapter due today, offered for sure (a round after a win). */
  story?: string;
  /** Hilda's letter promised one today: there is one for sure, and it pays `letterBonus` more. */
  promised?: boolean;
}

/** Today's favour, if any. Seeded by the day, so host and guests agree. */
export function pickFavour(seed: number, ask: FavourAsk, home: Home, weather?: string): { id: string; bonus?: number } | undefined {
  if (ask.story) {
    const q = questDefs.find((x) => x.id === ask.story);
    if (q && favourRoute(q, home) !== null) return { id: q.id };
  }
  const r = mulberry32(hashSeed(seed, 0xfa7, 1));
  if (!ask.promised && r() >= ask.chance) return undefined;
  const pool = favourPool(home, weather);
  if (!pool.length) return undefined;
  const q = pool[Math.floor(r() * pool.length)]!;
  return { id: q.id, ...(ask.promised ? { bonus: FAVOUR.letterBonus } : {}) };
}

/** A favour's pay on a round day: bonus ★ toward the goal (M30; `warmth` keeps its old name), and coins. */
export const favourPay = (q: QuestDef, bonus = 1): { warmth: number; coins: number } =>
  ({ warmth: Math.round(FAVOUR.warmth * bonus), coins: Math.round(q.reward.coins * FAVOUR.coinShare * bonus) });

/** Story chapters in order: Hilda's, then Torsti's. */
export const storyChapters = (): string[] => questDefs.filter((q) => q.kind === 'story').map((q) => q.id);

/** The next chapter to tell, given those done; undefined when every story is told. */
export const nextChapter = (done: readonly string[]): string | undefined => storyChapters().find((id) => !done.includes(id));
