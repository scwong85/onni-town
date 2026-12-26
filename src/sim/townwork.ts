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

// ---- A fish on the line: reel while it rests, let it run when it runs ----------------------------------------

export const FIGHT = { start: 0.3, reel: 0.3, slip: 0.05, tow: 0.12, strain: 0.62, ease: 0.75, tug: 0.12, longest: 45, reelTool: 0.7 } as const;
export interface Fight {
  t: number; /** How near it is (1: on land), and how tight the line is (1: it breaks). */ near: number; tight: number; most: number;
  hold: boolean; /** Its strength, 1 to 5, and the seconds left of what it is doing. */ pull: number; runs: boolean; left: number; turn: number; seed: number; soft: boolean;
}
export const newFight = (seed: number, pull: number, soft = false): Fight => ({ t: 0, near: FIGHT.start, tight: 0, most: 0, hold: false, pull, runs: false, left: 1.6, turn: 0, seed, soft });
export const fightOver = (f: Fight): 'landed' | 'snapped' | 'away' | null => (f.near >= 1 ? 'landed' : f.tight >= 1 ? 'snapped' : f.near <= 0 || f.t >= FIGHT.longest ? 'away' : null);
export const fightHand = (f: Fight, hold: boolean): Fight => ({ ...f, hold });
export function fightStep(f: Fight, dt: number): Fight {
  if (fightOver(f)) return f;
  const n: Fight = { ...f, t: f.t + dt, left: f.left - dt }, k = 0.7 + f.pull * 0.12;
  if (n.left <= 0) {
    const r = mulberry32(f.seed * 31 + f.turn)();
    n.turn++; n.runs = !f.runs;
    n.left = n.runs ? 0.7 + f.pull * 0.14 + r * 0.6 : 1.9 - f.pull * 0.12 + r * 0.9;
  }
  if (f.hold) {
    n.tight = f.tight + (f.runs ? FIGHT.strain * k : FIGHT.tug) * (f.soft ? FIGHT.reelTool : 1) * dt;
    n.near = f.near + (f.runs ? -FIGHT.slip : FIGHT.reel / k) * dt;
  } else {
    n.tight = Math.max(0, f.tight - FIGHT.ease * dt);
    n.near = f.near - (f.runs ? FIGHT.tow * k : FIGHT.slip) * dt;
  }
  n.near = Math.min(1, n.near); n.tight = Math.min(1, n.tight);
  n.most = Math.max(f.most, n.tight);
  return n;
}
export const fightScore = (f: Fight): Score | 0 => (fightOver(f) !== 'landed' ? 0 : f.most < 0.55 ? 3 : f.most < 0.8 ? 2 : 1);

// ---- Coffee and tea: off the stove at the right heat, and out of the pot in time ---------------------------------

export const BREW = { cold: 15, secs: 11, slow: 1.35, minutes: 9, minute: 1.15 } as const;
export interface Brew { t: number; /** Taken off at this many degrees; and poured after so many minutes. */ heat?: number; steep?: number; good: boolean }
export const newBrew = (good = false): Brew => ({ t: 0, good });
/** Quick at first, and then (as water does) a long time over the last few degrees. */
export const heatAt = (t: number, good: boolean): number => { const k = Math.min(1, t / (BREW.secs * (good ? BREW.slow : 1))); return BREW.cold + (100 - BREW.cold) * (1 - (1 - k) ** 1.7); };
export const steepAt = (t: number): number => Math.min(BREW.minutes, t / BREW.minute);
export const brewOver = (b: Brew): boolean => b.steep !== undefined;
export function brewStep(b: Brew, dt: number): Brew {
  if (brewOver(b)) return b;
  const n = { ...b, t: b.t + dt };
  if (b.heat === undefined) return n;
  return steepAt(n.t) >= BREW.minutes ? { ...n, steep: BREW.minutes } : n;
}
/** The one button: off the stove, and then out of the pot. */
export const brewPress = (b: Brew): Brew => (brewOver(b) ? b : b.heat === undefined ? { ...b, heat: heatAt(b.t, b.good), t: 0 } : { ...b, steep: steepAt(b.t) });
const within = (x: number, [a, z]: readonly [number, number], slack: number): 0 | 1 | 2 => (x >= a && x <= z ? 2 : x >= a - slack && x <= z + slack ? 1 : 0);
export const brewScore = (b: Brew, heat: readonly [number, number], steep: readonly [number, number]): Score => {
  const n = within(b.heat ?? 0, heat, 6) + within(b.steep ?? 0, steep, 0.8);
  return n === 4 ? 3 : n >= 2 ? 2 : 1;
};
