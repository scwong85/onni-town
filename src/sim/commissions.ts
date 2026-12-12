import data from '../data/commissions.json';
import { badgesFor } from './badges';
import { courierDefs, dayCards, turfOf, type RunState } from './round';

/**
 * A5: the Commissions board. One-off jobs (`commissions.json`), each for one courier or any, from a minimum
 * Ascension level. They are checked when a round ends, from the finished run alone, and each pays once: post
 * stamps, and for some a wardrobe piece (`cosmetics.json`, `commission`).
 */
export type CommissionTest =
  | { kind: 'card'; card: string }
  | { kind: 'festival'; festival: string }
  | { kind: 'tough'; days: number }
  | { kind: 'badge'; badge: string }
  | { kind: 'everyCourier' };
export interface CommissionDef {
  id: string; name: string; blurb: string; icon: string;
  /** Only this courier's rounds count (default: any courier). */
  courier?: string;
  /** The round must be played at this level or higher. */
  minAscension: number;
  test: CommissionTest;
  reward: { postStamps: number; cosmetic?: string };
}
export const commissionDefs = data as CommissionDef[];
export const getCommission = (id: string): CommissionDef | undefined => commissionDefs.find((c) => c.id === id);

/** Days of the run that were tough for its courier and met their target. */
const toughDaysMet = (run: RunState): number =>
  run.history.filter((h) => h.met && turfOf(dayCards.find((c) => c.id === h.card), run.courier) === 'tough').length;

/**
 * Whether a finished run meets a commission. `wins` is each courier's rounds won, this round included (for
 * "every courier").
 */
export function commissionMet(def: CommissionDef, run: RunState, wins: Record<string, number> = {}): boolean {
  if (def.courier && def.courier !== run.courier) return false;
  if ((run.ascension ?? 0) < def.minAscension) return false;
  const t = def.test;
  switch (t.kind) {
    case 'card': return run.history.some((h) => h.card === t.card && h.met);
    case 'festival': return run.ended === 'won' && run.festival === t.festival;
    case 'tough': return toughDaysMet(run) >= t.days;
    case 'badge': return badgesFor(run).includes(t.badge);
    case 'everyCourier': return courierDefs.every((c) => (wins[c.id] ?? 0) > 0);
  }
}

/** Commissions this finished run completes that are not done yet, in board order. */
export const commissionsEarned = (run: RunState, done: readonly string[], wins: Record<string, number> = {}): CommissionDef[] =>
  commissionDefs.filter((c) => !done.includes(c.id) && commissionMet(c, run, wins));

/** A commission's state on the board: done, open, or locked until its courier (or any courier) opens its level. */
export function commissionState(def: CommissionDef, done: readonly string[], opened: Record<string, number>): 'done' | 'open' | 'locked' {
  if (done.includes(def.id)) return 'done';
  const top = def.courier ? opened[def.courier] ?? 0 : Math.max(0, ...Object.values(opened));
  return top >= def.minAscension ? 'open' : 'locked';
}
