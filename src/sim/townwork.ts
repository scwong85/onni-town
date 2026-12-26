import { mulberry32 } from './rng';

/**
 * Town life: an hour's work for somebody, as three small games. Pure rules: ticks (or presses) in, state out; the
 * screens are in `ui/townwork.ts`. Each comes to 1, 2 or 3: nobody fails, some are thanked more.
 */
export type WorkKind = 'dough' | 'bouquet' | 'hive' | 'sort' | 'serve' | 'mend' | 'milk' | 'row' | 'drum' | 'taste' | 'signs' | 'rig';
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

export const FIGHT = { start: 0.3, reel: 0.3, slip: 0.05, tow: 0.06, strain: 0.62, ease: 0.75, tug: 0.12, longest: 45, reelTool: 0.7 } as const;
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

// ---- Three jobs of one kind: a question, a few answers, and one of them is right ---------------------------------

/** One question. `look`: shown first, for so many seconds, and then gone. `secs`: how long you have (none: all day). */
export interface PickRound { look?: { rows: string[]; secs: number }; ask: string; big?: string; options: string[]; right: number; secs?: number; /** Said afterwards, whatever you chose. */ so: string }
const shuffled = <T>(xs: readonly T[], rng: () => number): T[] => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
const round = (right: string, others: readonly string[], rng: () => number): Pick<PickRound, 'options' | 'right'> => { const options = shuffled([right, ...others], rng); return { options, right: options.indexOf(right) }; };

/** A name after the rain has been at it: a few letters are left, enough to tell it from the other two. */
export function smudge(name: string, others: readonly string[], rng: () => number): string {
  const at = [...name].flatMap((ch, i) => (/\p{L}/u.test(ch) ? [i] : [])), left = new Set(shuffled(at, rng).slice(0, Math.max(2, Math.round(at.length * 0.34))));
  const fits = (n: string) => n.length === name.length && [...left].every((i) => n[i] === name[i]);
  for (const i of shuffled(at, rng)) if (others.some(fits)) left.add(i);
  return [...name].map((ch, i) => (!at.includes(i) || left.has(i) ? ch : '·')).join('');
}
/** Eight letters for the pigeonholes, and less and less time for each. */
export function sortRounds(names: readonly string[], seed: number): PickRound[] {
  const rng = mulberry32(seed);
  return shuffled(names, rng).slice(0, 8).map((name, i) => {
    // The hard ones look alike: the same length, or the same first letter.
    const like = (n: string) => Number(n.length === name.length) * 2 + Number(n[0] === name[0]) + rng() * 0.9, others = names.filter((n) => n !== name).sort((a, b) => like(b) - like(a)).slice(0, 2);
    return { ask: 'Whose is it?', big: smudge(name, others, rng), ...round(name, others, rng), secs: 9 - i * 0.6, so: `For ${name}.` };
  });
}
/** Two rounds of tables: you see who ordered what, and then you carry it out. */
export function serveRounds(guests: readonly string[], dishes: readonly string[], seed: number): PickRound[] {
  const rng = mulberry32(seed), out: PickRound[] = [];
  for (const n of [3, 4]) {
    const who = shuffled(guests, rng).slice(0, n), what = shuffled(dishes, rng).slice(0, n), asked = shuffled(who.map((_, i) => i), rng).slice(0, 3);
    asked.forEach((k, i) => out.push({ ...(i ? {} : { look: { rows: who.map((g, j) => `${g}: ${what[j]}`), secs: n * 1.8 } }), ask: 'Who gets this?', big: what[k]!, ...round(who[k]!, who.filter((_, j) => j !== k), rng), so: `${what[k]} was for ${who[k]!.toLowerCase()}.` }));
  }
  return out;
}
/** Five questions about wheels. A tooth is a tooth: that is all there is to know. */
export function mendRounds(seed: number): PickRound[] {
  const rng = mulberry32(seed), int = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`), nums = (right: number, near: number[]) => round(times(right), [...new Set(near.filter((x) => x > 0 && x !== right))].slice(0, 2).map(times), rng);
  const slow = (): PickRound => { const t = int(4, 6) * 2, k = int(2, 4), turns = int(1, 3), big = t * k; return { ask: `The small wheel has ${t} teeth, the big one ${big}. The big one turns ${times(turns)}. And the small one?`, big: `⚙️${t} → ⚙️${big}`, ...nums(turns * k, [turns, turns + k, turns * k + 1]), so: `${big} is ${k} times ${t}: the small one goes round ${k} times for each turn of the big one.` }; };
  const fast = (): PickRound => { const t = int(4, 6) * 2, k = int(2, 3), turns = int(2, 3), big = t * k; return { ask: `The small wheel has ${t} teeth, the big one ${big}. The small one turns ${times(turns * k)}. And the big one?`, big: `⚙️${t} → ⚙️${big}`, ...nums(turns, [turns * k, turns + 1, turns * k * 2]), so: `The big one has ${k} times the teeth, so it takes ${k} turns of the small one to bring it round.` }; };
  const way = (): PickRound => { const n = int(3, 5), right = n % 2 === 1; return { ask: `${n} wheels in a row. The first turns to the right. And the last?`, big: Array.from({ length: n }, () => '⚙️').join(' '), ...round(right ? 'To the right' : 'To the left', [right ? 'To the left' : 'To the right', "It can't turn"], rng), so: 'Two wheels that touch turn opposite ways. So every second one turns like the first.' }; };
  const ring = (): PickRound => ({ ask: 'Three wheels, and each of them touches the other two. You turn one. What happens?', big: '⚙️⚙️⚙️', ...round('Nothing: they jam', ['They all turn the same way', 'They turn twice as fast'], rng), so: 'Each would have to turn against both of the others. Three can\'t do that, so they stand still.' });
  const middle = (): PickRound => { const t = int(4, 6) * 2; return { ask: `${t} teeth, then ${t * 3}, then ${t} again. The first turns ${times(2)}. And the last?`, big: `⚙️${t} → ⚙️${t * 3} → ⚙️${t}`, ...nums(2, [6, 3, 1]), so: 'Whatever is in the middle only passes the teeth on. The last is like the first.' }; };
  return shuffled([slow(), fast(), way(), rng() < 0.5 ? ring() : way(), middle()], rng);
}
/** A question as it is written in life.json. */
export interface Quiz { big: string; ask: string; right: string; others: string[]; so: string }
/** Five of what somebody could ask you. */
export function quizRounds(all: readonly Quiz[], seed: number): PickRound[] {
  const rng = mulberry32(seed);
  return shuffled(all, rng).slice(0, 5).map((q) => ({ ask: q.ask, big: q.big, ...round(q.right, q.others, rng), so: q.so }));
}
export const pickScore = (hits: number, of: number): Score => (hits >= of * 0.85 ? 3 : hits >= of * 0.5 ? 2 : 1);

// ---- In time: a mark comes along, and you press when it is in the ring ---------------------------------------------

/** Seconds off the beat that still count for all, and for half; and how long a mark is in sight before it is there. */
export const BEAT = { good: 0.13, fair: 0.26, ahead: 1.6 } as const;
export type BeatKind = 'milk' | 'row' | 'drum';
/** One mark. `side`: which hand (only to look at). `heard`: played to you first; you only listen. */
export interface Beat { t: number; side: 0 | 1; heard?: true }
export interface Tune { beats: Beat[]; /** What you get for each: 2, 1 or 0, and undefined while it is still to come. */ marks: (0 | 1 | 2 | undefined)[]; t: number }
/** What a drum can say, in quarters of a beat: Ning plays one, and you play it back. */
const PHRASES = [[0, 4, 8, 12], [0, 4, 6, 8], [0, 2, 4, 8], [0, 4, 8, 10, 12], [0, 3, 6, 8, 12], [0, 2, 4, 6, 8, 12]];
export function newTune(kind: BeatKind, seed: number): Tune {
  const rng = mulberry32(seed), beats: Beat[] = [];
  let t = BEAT.ahead + 0.4;
  // Milking: left, right, and quicker as the pail fills. Rowing: long pulls, with a swell now and then that makes you wait.
  if (kind === 'milk') for (let i = 0; i < 22; i++) { beats.push({ t, side: (i % 2) as 0 | 1 }); t += 0.82 - i * 0.017; }
  else if (kind === 'row') for (let i = 0; i < 12; i++) { beats.push({ t, side: 0 }); t += 1.7 + (rng() < 0.3 ? 0.8 : 0); }
  else {
    const q = 0.155, all = shuffled(PHRASES.slice(0, 4), rng).slice(0, 2).concat(shuffled(PHRASES.slice(3), rng).slice(0, 2));
    for (const [k, phrase] of all.entries()) for (const heard of [true, false]) {
      phrase.forEach((at, i) => beats.push({ t: t + at * q, side: ((i + k) % 2) as 0 | 1, ...(heard ? { heard: true as const } : {}) }));
      t += 16 * q + (heard ? 0.2 : 0.7);
    }
  }
  return { beats, marks: beats.map(() => undefined), t: 0 };
}
/** Is it still to come, and yours to play? */
const due = (n: Tune, i: number): boolean => n.marks[i] === undefined && !n.beats[i]!.heard;
export const tuneOver = (n: Tune): boolean => n.t > n.beats[n.beats.length - 1]!.t + BEAT.fair + 0.3;
/** Time goes by: what was let go past is gone. */
export const tuneStep = (n: Tune, dt: number): Tune => { const t = n.t + dt; return { ...n, t, marks: n.marks.map((m, i) => (due(n, i) && t > n.beats[i]!.t + BEAT.fair ? 0 : m)) }; };
/** A press belongs to the nearest mark within reach. One that is near nothing costs nothing. */
export function tunePress(n: Tune): { tune: Tune; hit?: 1 | 2 } {
  let at = -1, off: number = BEAT.fair;
  n.beats.forEach((b, i) => { const d = Math.abs(b.t - n.t); if (due(n, i) && d <= off) { at = i; off = d; } });
  if (at < 0) return { tune: n };
  const hit = off <= BEAT.good ? 2 : 1;
  return { tune: { ...n, marks: n.marks.map((m, i) => (i === at ? hit : m)) }, hit };
}
export const tuneScore = (n: Tune): Score => { const mine = n.beats.flatMap((b, i) => (b.heard ? [] : [n.marks[i] ?? 0])), k = mine.reduce<number>((a, b) => a + b, 0) / (mine.length * 2); return k >= 0.72 ? 3 : k >= 0.4 ? 2 : 1; };
