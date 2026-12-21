import data from '../data/badges.json';
import type { RunState } from './round';

/**
 * M24: round badges. A finished round earns the badges its stats meet; the round end shows the best three (rarest
 * first, then in data order). The names and blurbs are data (`badges.json`); each `test` names a rule here.
 */
export type BadgeTest =
  | 'noBreakages' | 'everyTarget' | 'cleanDesk' | 'goodNeighbour' | 'busyBee' | 'fullPurse' | 'steadyGoodwill'
  | 'packedBook' | 'overachiever' | 'closeCall' | 'highClimber';
export interface BadgeDef { id: string; name: string; blurb: string; icon: string; rarity: number; test: BadgeTest }
export const badgeDefs = data as BadgeDef[];
export const getBadge = (id: string): BadgeDef | undefined => badgeDefs.find((b) => b.id === id);

const sum = (run: RunState, f: (h: RunState['history'][number]) => number) => run.history.reduce((a, h) => a + f(h), 0);

const TESTS: Record<BadgeTest, (run: RunState) => boolean> = {
  noBreakages: (r) => r.delivered > 0 && sum(r, (h) => h.broken) === 0,
  everyTarget: (r) => r.history.length >= 5 && r.history.every((h) => h.met),
  cleanDesk: (r) => r.history.length >= 5 && sum(r, (h) => h.leftover) === 0,
  goodNeighbour: (r) => sum(r, (h) => h.favours ?? 0) >= 3,
  busyBee: (r) => r.delivered >= 40,
  fullPurse: (r) => r.coins >= 100,
  // M30: Town Favourite was "Goodwill never went down"; now every day's goal beaten by a quarter.
  steadyGoodwill: (r) => r.history.length >= 5 && r.history.every((h) => h.target > 0 && h.warmth >= h.target * 1.25),
  packedBook: (r) => r.stamps.length >= 10,
  overachiever: (r) => r.history.some((h) => h.target > 0 && h.warmth >= h.target * 1.5),
  closeCall: (r) => {
    const last = r.history[r.history.length - 1];
    return r.ended === 'won' && !!last && last.met && last.warmth - last.target <= 3; // M30: 3 ★ (5 Warmth before)
  },
  highClimber: (r) => r.ended === 'won' && (r.ascension ?? 0) >= 10,
};

/** Every badge a finished round earned, rarest first. */
export function badgesFor(run: RunState): string[] {
  return badgeDefs
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => TESTS[b.test]?.(run))
    .sort((x, y) => y.b.rarity - x.b.rarity || x.i - y.i)
    .map(({ b }) => b.id);
}

/** The three the round end shows. */
export const topBadges = (run: RunState, n = 3): string[] => badgesFor(run).slice(0, n);
