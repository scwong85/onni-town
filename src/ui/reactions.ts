import data from '../data/reactions.json';
import type { ParcelDef } from '../sim/content';

/** How a recipient reacts to a parcel (M16). Pure data lookups; render/reactions.ts plays them. */
export const REACTION_POSES = ['lift', 'hug', 'cradle', 'blow', 'shiver', 'recoil', 'play', 'peek'] as const;
export const REACTION_PARTICLES = ['hearts', 'steam', 'notes', 'bees', 'petals', 'fog', 'sparkles', 'shoes', 'none'] as const;
export type ReactionPose = (typeof REACTION_POSES)[number];
export type ReactionParticles = (typeof REACTION_PARTICLES)[number];
export interface Reaction { pose: ReactionPose; particles: ReactionParticles; sound: string; squash?: boolean; confetti?: boolean }

type Raw = { byParcel: Record<string, Reaction>; byTrait: (Reaction & { trait: string })[]; default: Reaction };
const raw = data as unknown as Raw;
export const reactionData = raw;

export function reactionFor(def: Pick<ParcelDef, 'id' | 'traits'>): Reaction {
  const own = raw.byParcel[def.id];
  if (own) return own;
  const t = raw.byTrait.find((r) => (def.traits as readonly string[]).includes(r.trait));
  return t ?? raw.default;
}
