import skillData from '../data/storyskills.json';
import type { StampEffect } from './stamps';
import type { ShapeId } from './story';
import type { StoryState } from './storyslot';

/**
 * Story mode's own way to grow: experience, levels, and a tree of skills in ranks. A rank carries its effects itself
 * (the numbers `Perks` knows), so nothing here is a Stamp and rounds are not touched. Skills without effects (reading
 * people, talking) are asked for by the story's text: `[if skill ear 2]`.
 */
export interface SkillRank {
  /** What this rank adds, in words. */
  text: string;
  effects?: StampEffect[];
  /** How much longer a countdown lasts at this rank (×). */
  time?: number;
}
export interface SkillDef {
  id: string; branch: string; name: string; icon: string;
  /** Its place in the drawing: column within the branch, and how high up. */
  at: [number, number];
  /** Points a rank costs (1 unless it says otherwise). */
  cost?: number;
  /** Ranks in other skills this one rests on. */
  needs?: Record<string, number>;
  /** Learning this closes these for good (until the point is moved): the tops of a branch. */
  closes?: string[];
  /** Someone has to teach it first. */
  taught?: boolean;
  ranks: SkillRank[];
}
export interface SkillBranch { id: string; name: string; icon: string; blurb: string }
const trees = skillData as unknown as Record<string, { branches: SkillBranch[]; skills: SkillDef[] }>;
export const skillTree = (courier: string): readonly SkillDef[] => trees[courier]?.skills ?? [];
export const skillBranches = (courier: string): readonly SkillBranch[] => trees[courier]?.branches ?? [];

type Has = Pick<StoryState, 'skills'>;
export const rankOf = (s: Has, id: string): number => s.skills[id] ?? 0;
const costOf = (d: SkillDef): number => d.cost ?? 1;

// ---- Experience ------------------------------------------------------------------------------------------

/** What experience comes from, besides `! xp` in the text. */
export const XP = { meet: 10, fact: 10, day: 30, passed: 60, failed: 25, parcel: 8, seenThrough: 10 } as const;
/** The first step up takes `first`; each one after it `more` more. */
export const LEVEL = { first: 100, more: 15 } as const;
/** All the experience a level takes, counted from nothing. */
export const xpFor = (level: number): number => { const n = level - 1; return n * LEVEL.first + (LEVEL.more * n * (n - 1)) / 2; };
export function levelOf(xp: number): number { let l = 1; while (xpFor(l + 1) <= xp) l++; return l; }

// ---- The tree --------------------------------------------------------------------------------------------

/** Every point there has been: one for each level, and those the story gave. */
export const pointsOf = (s: StoryState): number => s.points + levelOf(s.xp) - 1;
export const pointsLeft = (tree: readonly SkillDef[], s: StoryState): number => pointsOf(s) - tree.reduce((n, d) => n + rankOf(s, d.id) * costOf(d), 0);

export type SkillBlock = 'full' | 'closed' | 'taught' | 'needs' | 'points';
/** Why the next rank of a skill can't be learned now (null: it can). */
export function skillBlock(tree: readonly SkillDef[], s: StoryState, id: string): SkillBlock | null {
  const d = tree.find((x) => x.id === id);
  if (!d) return 'needs';
  if (rankOf(s, id) >= d.ranks.length) return 'full';
  if (tree.some((x) => rankOf(s, x.id) && x.closes?.includes(id)) || d.closes?.some((x) => rankOf(s, x))) return 'closed';
  if (d.taught && !s.taught.includes(id)) return 'taught';
  if (missing(s, d).length) return 'needs';
  return pointsLeft(tree, s) < costOf(d) ? 'points' : null;
}
/** What a skill still waits for. */
export const missing = (s: Has, d: SkillDef): [string, number][] => Object.entries(d.needs ?? {}).filter(([id, n]) => rankOf(s, id) < n);
export const learnSkill = (tree: readonly SkillDef[], s: StoryState, id: string): StoryState =>
  (skillBlock(tree, s, id) === null ? { ...s, skills: { ...s.skills, [id]: rankOf(s, id) + 1 } } : s);

/** Points move on the morning of a quiet day, and only from a rank nothing else rests on. */
export const canForget = (tree: readonly SkillDef[], s: StoryState, id: string, shape: ShapeId): boolean =>
  shape === 'quiet' && rankOf(s, id) > 0 && !tree.some((x) => rankOf(s, x.id) && (x.needs?.[id] ?? 0) >= rankOf(s, id));
export function forgetSkill(tree: readonly SkillDef[], s: StoryState, id: string, shape: ShapeId): StoryState {
  if (!canForget(tree, s, id, shape)) return s;
  const skills = { ...s.skills, [id]: rankOf(s, id) - 1 };
  if (!skills[id]) delete skills[id];
  return { ...s, skills };
}

const ranksOf = (tree: readonly SkillDef[], s: Has): SkillRank[] => tree.flatMap((d) => d.ranks.slice(0, rankOf(s, d.id)));
/** What the skills change about the courier: added to what they can do anyway. */
export const skillKit = (tree: readonly SkillDef[], s: Has): { stamps: string[]; skills: string[]; talents: StampEffect[] } =>
  ({ stamps: [], skills: [], talents: ranksOf(tree, s).flatMap((r) => r.effects ?? []) });
/** How much longer countdowns last. */
export const moreTime = (tree: readonly SkillDef[], s: Has): number => ranksOf(tree, s).reduce((n, r) => r.time ?? n, 1);
