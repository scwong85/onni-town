import data from '../data/ascension.json';

/**
 * Ascension (M19a): A0–A15 per courier. Each level adds one lasting rule and keeps the ones below it. The rules and
 * their numbers are data (`ascension.json`); the round's code asks for a rule's value at the run's level.
 */
export type AscRule =
  | 'targets' | 'prices' | 'tiers' | 'butterfingers' | 'due' | 'weather' | 'festivals' | 'shopStamps' | 'hardCards' | 'noDawn'
  | 'bumpy' | 'runaway' | 'sunset' | 'grumpy' | 'festivalTarget';
export interface AscLevel { level: number; rule: AscRule; value: number; name: string; blurb: string }

export const ASCENSION = data as { max: number; scorePerLevel: number; winPostStamps: number; winPostStampsPerLevel: number; levels: AscLevel[] };
export const MAX_ASCENSION = ASCENSION.max;

/** The rule's value at this level, or `fallback` when the level is below it. */
export function asc(level: number, rule: AscRule, fallback: number): number {
  const l = ASCENSION.levels.find((x) => x.rule === rule);
  return l && level >= l.level ? l.value : fallback;
}
/** Is the rule in force at this level? */
export const ascOn = (level: number, rule: AscRule): boolean => asc(level, rule, 0) !== 0;

/** The rules in force at a level, newest first (the new-run screen). */
export const ascRules = (level: number): AscLevel[] => ASCENSION.levels.filter((l) => l.level <= level).sort((a, b) => b.level - a.level);

/** A run's final score: a harder level shows as one (+5% per level). */
export const ascScore = (score: number, level: number): number => Math.round(score * (1 + ASCENSION.scorePerLevel * level));

/** M24: post stamps for winning a round at this level (+10 plus 2 a level). */
export const winPostStamps = (level: number): number => ASCENSION.winPostStamps + ASCENSION.winPostStampsPerLevel * Math.max(0, level);
