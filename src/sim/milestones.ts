import { milestonesOf } from './content';
import { courierDefs } from './round';

/**
 * M24: courier milestones. Reaching (opening) A3, A6, A9 and A12 with a courier earns a wardrobe piece of theirs
 * (`cosmetics.json`, `milestone`); A15 earns their title (`couriers.json`, `masterTitle`). Everything is derived
 * from the courier's opened level, so nothing new is saved.
 */
export const TITLE_LEVEL = 15;
export interface Milestone { level: number; label: string; cosmetic?: string; title?: string }

export function milestones(courier: string): Milestone[] {
  const out: Milestone[] = milestonesOf(courier).map((c) => ({ level: c.milestone!.level, label: c.name, cosmetic: c.id }));
  const title = courierDefs.find((d) => d.id === courier)?.masterTitle;
  if (title) out.push({ level: TITLE_LEVEL, label: `the title “${title}”`, title });
  return out;
}

/** The next milestone above the opened level (none once all are earned). */
export const nextMilestone = (courier: string, opened: number): Milestone | undefined => milestones(courier).find((m) => m.level > opened);

/** Milestones earned by going from `before` to `after` opened. */
export const milestonesBetween = (courier: string, before: number, after: number): Milestone[] =>
  milestones(courier).filter((m) => m.level > before && m.level <= after);

/** The courier's title once A15 is open, else null. */
export const masterTitle = (courier: string, opened: number): string | null =>
  opened >= TITLE_LEVEL ? courierDefs.find((d) => d.id === courier)?.masterTitle ?? null : null;

/** M24 Stamp seals: the tier a Stamp's best winning level shows (Album, round end). */
export const SEAL_TIERS = [
  { level: 0, id: 'plain', name: 'Plain' }, { level: 3, id: 'bronze', name: 'Bronze' }, { level: 6, id: 'silver', name: 'Silver' },
  { level: 10, id: 'gold', name: 'Gold' }, { level: 15, id: 'aurora', name: 'Aurora' },
] as const;
export type SealTier = (typeof SEAL_TIERS)[number];
export const sealTier = (level: number): SealTier => [...SEAL_TIERS].reverse().find((t) => level >= t.level) ?? SEAL_TIERS[0];
export const nextSealTier = (level: number): SealTier | undefined => SEAL_TIERS.find((t) => t.level > level);
