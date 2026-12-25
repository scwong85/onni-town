import { mulberry32 } from './rng';

/**
 * Town life: an hour's work for somebody, as three small games. Pure rules: ticks (or presses) in, state out; the
 * screens are in `ui/townwork.ts`. Each comes to 1, 2 or 3: nobody fails, some are thanked more.
 */
export type WorkKind = 'dough' | 'bouquet' | 'hive';
export type Score = 1 | 2 | 3;

// ---- Dough: fold it each time it has risen ---------------------------------------------------------------

export const DOUGH = { folds: 10, good: 0.2, fair: 0.36, slow: 1.7, fast: 1.05 } as const;
export interface Dough { fold: number; /** Seconds into this fold. */ t: number; marks: number[] }
export const newDough = (): Dough => ({ fold: 0, t: 0, marks: [] });
/** Seconds one rising takes: quicker as it warms up. */
export const riseTime = (fold: number): number => DOUGH.slow + (DOUGH.fast - DOUGH.slow) * (fold / (DOUGH.folds - 1));
/** How high it stands, 0 to 1: it is highest in the middle of its time. */
export const doughHeight = (d: Dough): number => Math.sin(Math.PI * Math.min(1, d.t / riseTime(d.fold)));
const folded = (d: Dough, mark: number): Dough => ({ fold: d.fold + 1, t: 0, marks: [...d.marks, mark] });
export const doughOver = (d: Dough): boolean => d.fold >= DOUGH.folds;
/** Time goes by. Left alone, it falls in on itself, and that was that fold. */
export const doughStep = (d: Dough, dt: number): Dough => (doughOver(d) ? d : d.t + dt >= riseTime(d.fold) ? folded(d, 0) : { ...d, t: d.t + dt });
/** A push: 2 at the top of it, 1 near it. */
export function doughPush(d: Dough): Dough {
  if (doughOver(d) || d.t < 0.25) return d;
  const off = Math.abs(d.t / riseTime(d.fold) - 0.5);
  return folded(d, off <= DOUGH.good / 2 ? 2 : off <= DOUGH.fair / 2 ? 1 : 0);
}
export const doughScore = (d: Dough): Score => { const n = d.marks.reduce((a, b) => a + b, 0) / (DOUGH.folds * 2); return n >= 0.75 ? 3 : n >= 0.4 ? 2 : 1; };

// ---- Bouquets: two flowers that say what the customer can't ------------------------------------------------

export interface Flower { id: string; name: string; icon: string; says: string }
export interface Wish { who: string; text: string; want: [string, string] }
/** Three customers of today, and what stands in the buckets for each: the right two and four others. */
export function bouquets(flowers: readonly Flower[], wishes: readonly Wish[], seed: number): { wish: Wish; choice: string[] }[] {
  const rng = mulberry32(seed), mix = <T>(xs: readonly T[]): T[] => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
  return mix(wishes).slice(0, 3).map((wish) => ({ wish, choice: mix([...wish.want, ...mix(flowers.map((f) => f.id).filter((id) => !wish.want.includes(id))).slice(0, 4)]) }));
}
export const bouquetHits = (w: Wish, picked: readonly string[]): number => w.want.filter((id) => picked.includes(id)).length;
export const bouquetScore = (hits: number): Score => (hits >= 5 ? 3 : hits >= 3 ? 2 : 1);

// ---- The hive: lift a frame while they are calm ------------------------------------------------------------

export const HIVE = { frames: 3, lift: 0.3, rise: 0.34, hum: 0.95, calm: 0.42, time: 45 } as const;
export interface Hive { t: number; lifting: boolean; /** How far this frame is out, how cross they are (0..1), and how many frames came out. */ up: number; cross: number; out: number; slips: number; seed: number }
export const newHive = (seed: number): Hive => ({ t: 0, lifting: false, up: 0, cross: 0, out: 0, slips: 0, seed });
/** Do they hum just now? Then every movement counts for more. */
export const humming = (h: Hive): boolean => { const a = mulberry32(h.seed)() * 3, s = (h.t + a) % 4.2; return s > 2.4; };
export const hiveOver = (h: Hive): boolean => h.out >= HIVE.frames || h.t >= HIVE.time;
export function hiveStep(h: Hive, dt: number): Hive {
  if (hiveOver(h)) return h;
  const n: Hive = { ...h, t: h.t + dt };
  if (!h.lifting) { n.cross = Math.max(0, h.cross - HIVE.calm * dt); return n; }
  n.up = h.up + HIVE.lift * dt;
  n.cross = h.cross + (humming(h) ? HIVE.hum : HIVE.rise * 0.5) * dt;
  if (n.cross >= 1) return { ...n, up: 0, cross: 0.5, lifting: false, slips: h.slips + 1 };
  if (n.up >= 1) return { ...n, up: 0, out: h.out + 1, lifting: false };
  return n;
}
export const hiveHand = (h: Hive): Hive => ({ ...h, lifting: !h.lifting });
export const hiveScore = (h: Hive): Score => (h.out >= 3 && h.slips === 0 ? 3 : h.out >= 2 ? 2 : 1);
