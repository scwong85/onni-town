/**
 * The line: how a courier got here since they picked the mail up. Three different moves on the way, without standing
 * still, make a fine line and pay a star, a few times a day. Pure: `players.ts` says which moves were made this tick
 * (`did`), `world.ts` calls `trackLine` and `payLine`.
 */
import type { PlayerState } from './players';

export const MOVES = [
  { id: 'vault', name: 'Vault' }, { id: 'skip', name: 'Skip' }, { id: 'pass', name: 'Pass' }, { id: 'hook', name: 'Hook' },
  { id: 'climb', name: 'Climb' }, { id: 'glide', name: 'Glide' }, { id: 'dash', name: 'Dash' }, { id: 'double', name: 'Double jump' },
  { id: 'kick', name: 'Wall kick' }, { id: 'sled', name: 'Sled' }, { id: 'spring', name: 'Spring' }, { id: 'dive', name: 'Dive' },
  { id: 'leapfrog', name: 'Leapfrog' }, { id: 'roll', name: 'Roll on' }, { id: 'stayUp', name: 'Stay up' }, // sent as 16 bits: room for one more
] as const;
export type MoveId = (typeof MOVES)[number]['id'];
const BIT = Object.fromEntries(MOVES.map((m, i) => [m.id, 1 << i])) as Record<MoveId, number>;
export const moveBit = (id: MoveId): number => BIT[id];
export const movesIn = (mask: number): string[] => MOVES.filter((m) => mask & BIT[m.id]).map((m) => m.name);
const count = (mask: number): number => movesIn(mask).length;

/** Different moves a fine line needs; how many pay a day; standing still this long (s) ends one; time in a glide or sled to count (s). */
export const LINE = { moves: 3, aDay: 3, still: 1, slow: 1.5, hold: 0.5 } as const;

type Liner = Pick<PlayerState, 'line' | 'lineUsed' | 'lines' | 'lineStill' | 'lineHold' | 'did' | 'mode' | 'vel' | 'grounded'>;

/** Would a delivery now be a fine line? Later ones in a day need a move the paid ones did not have. */
export const isFineLine = (p: Pick<PlayerState, 'line' | 'lineUsed' | 'lines'>): boolean =>
  (p.lines ?? 0) < LINE.aDay && count(p.line ?? 0) >= LINE.moves && ((p.line ?? 0) & ~(p.lineUsed ?? 0)) !== 0;

/** One tick: `carrying` is whether this courier has mail on them, or their own Pass in the air. */
export function trackLine(p: Liner, carrying: boolean, dt: number): void {
  if (!carrying) { p.line = 0; p.lineStill = 0; p.lineHold = 0; return; }
  for (const m of p.did ?? []) p.line = (p.line ?? 0) | BIT[m];
  // A glide or a sled run counts once it has lasted a moment.
  const held: MoveId | null = p.mode === 'gliding' ? 'glide' : p.mode === 'sledding' ? 'sled' : null;
  p.lineHold = held ? (p.lineHold ?? 0) + dt : 0;
  if (held && p.lineHold >= LINE.hold) p.line = (p.line ?? 0) | BIT[held];
  p.lineStill = p.grounded && Math.hypot(p.vel.x, p.vel.z) < LINE.slow ? (p.lineStill ?? 0) + dt : 0;
  if (p.lineStill >= LINE.still) p.line = 0;
}

/** A delivery: is it a fine line? Counts it if so; either way the next line starts from nothing. */
export function payLine(p: Liner): boolean {
  const fine = isFineLine(p);
  if (fine) { p.lineUsed = (p.lineUsed ?? 0) | p.line!; p.lines = (p.lines ?? 0) + 1; }
  p.line = 0;
  return fine;
}
