import data from '../data/trophies.json';
import type { Box } from './level';

/**
 * A7: town trophies (`trophies.json`). The first round won at a trophy's level or higher, with any courier, builds
 * it for good (save `meta.trophies`). Built trophies travel in the day plan, like restored places; each is solid
 * where it stands, and the renderer draws the rest (the statue shows the courier who earned it).
 */
export interface TrophyDef {
  id: string; name: string; blurb: string; icon: string; level: number; where: string;
  pos: [number, number, number]; boxes: { pos: [number, number, number]; size: [number, number, number] }[];
}
export interface Trophy { id: string; courier: string; level: number }
export const trophyDefs = (data as unknown as { trophies: TrophyDef[] }).trophies;
export const getTrophy = (id: string): TrophyDef | undefined => trophyDefs.find((t) => t.id === id);

/** Trophies a won round at this level builds, given those already built. */
export const trophiesEarned = (level: number, built: readonly { id: string }[]): TrophyDef[] =>
  trophyDefs.filter((t) => level >= t.level && !built.some((b) => b.id === t.id));

/** The solid parts of the built trophies (world boxes). */
export function trophyBoxes(built: readonly { id: string }[]): Box[] {
  const out: Box[] = [];
  for (const b of built) {
    const t = getTrophy(b.id);
    if (!t) continue;
    for (const p of t.boxes) out.push({ pos: [t.pos[0] + p.pos[0], t.pos[1] + p.pos[1], t.pos[2] + p.pos[2]], size: [...p.size], color: '#000000', hidden: true });
  }
  return out;
}
