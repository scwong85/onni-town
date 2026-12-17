/**
 * M26 scenario days, step S0 (the spike): a timeline of dated world changes. Pure data and pure functions; the world
 * applies them (world.ts `stepScenario`) and every peer builds the same gate boxes from the same plan.
 *
 * Today only one change exists, a **gate**: a collider that is solid or open. Gates ride the same host-to-guest
 * channel as Bruno's broken boxes (the snapshot's `broken` list), so a guest's predicted colliders follow the host.
 */
import type { Box } from './level';
import town from '../data/town.json';

/** A gate in the plan: a collider the timeline opens and closes. It starts shut. */
export interface GateDef {
  id: string; pos: [number, number, number]; size: [number, number, number];
  color?: string; mat?: string; /** M26 Blackout: a street lamp (open means lit). */ lamp?: boolean; /** Collider only: not drawn. */ hidden?: boolean;
}

/** One dated change: at this fraction of the day (0 to 1), the gate opens or shuts. */
export interface TimelineEntry {
  at: number; do: 'gate' | 'relocate'; id: string; open: boolean;
  /** What the change is, for the HUD, the bell and the forecast strip (`tide`: a gate that is open while the water is high). */
  label?: 'tide' | 'lamp';
  /** Warn this much of the day before it happens (a bell and a toast). */
  warn?: number;
}

/** What a scenario asks for. Only `quota` so far: deliver the manifest; each rating is the share of it that must arrive. */
export interface Objective { kind: 'quota' | 'haul'; /** Bronze, Silver and Gold, as fractions of the manifest. */ ratings: [number, number, number] }

/** Pay on top of the orders themselves, by rating (index 0 = none, 1 = Bronze ... 3 = Gold). */
export interface ScenarioPay { warmth: [number, number, number, number]; coins: [number, number, number, number] }

/** A scenario as a day plan carries it (immutable for the day, identical on every peer). */
export interface ScenarioPlan {
  id: string; gates: GateDef[]; timeline: TimelineEntry[];
  name?: string; blurb?: string;
  /** The manifest is the plan's first `total` parcels (uid 0 to total - 1). */
  total?: number;
  /** M26 Relocation Day: the first `haul` parcels are the office's own things (the rest are ordinary orders). */
  haul?: number;
  /** M26 Relocation Day: the new post office (an NPC with hand-off slots), where waiting orders move when the old office closes. */
  office?: string;
  objective?: Objective; pay?: ScenarioPay;
}

/** A scenario in `src/data/scenarios.json`: content, not code. */
export interface ScenarioDef {
  id: string; name: string; blurb: string;
  /** Test scenarios are never offered to players. */
  test?: boolean;
  minAscension?: number;
  /** The day's weather and event, when the scenario needs them fixed (the tide wants a clear day, not snow on the canal). */
  weather?: 'clear' | 'rain' | 'fog' | 'gale' | 'snow'; event?: string;
  /** Districts the whole day stays in (senders, recipients, spots). */
  focus: string[];
  /** Orders in the manifest: a seeded count between the two (for one courier; co-op adds `SCALING`'s extra). */
  count: [number, number];
  gates: GateDef[];
  /** M26 Blackout: every street lamp in town is a lamp gate (lit at dawn; in waves they go out, a quarter never do). */
  lamps?: 'town';
  /** M26 Relocation Day: what moves (parcel defs, taken from `from` to `to`), and the new office (`office`, usually `to`). */
  haul?: { defs: string[]; from: string; to: string };
  office?: string;
  /** `at` values get up to +/- `jitter` from the day seed so two runs of one scenario are not identical. */
  jitter?: number;
  timeline: TimelineEntry[];
  objective: Objective; pay: ScenarioPay;
}

/** The scenario plan for a day: the definition's gates and timeline with seeded jitter, the manifest size and the rules. */
export function buildScenario(def: ScenarioDef, total: number, rng: () => number, haul = 0): ScenarioPlan {
  const j = def.jitter ?? 0;
  // Entries written with the same `at` stay together (the two flats rise and fall as one), and dawn (0) never moves.
  const shift = new Map<number, number>();
  for (const at of [...new Set(def.timeline.map((e) => e.at))].sort((a, b) => a - b)) shift.set(at, at === 0 ? 0 : (rng() * 2 - 1) * j);
  const gates = def.gates.map((g) => ({ ...g, pos: [...g.pos] as [number, number, number], size: [...g.size] as [number, number, number] }));
  const entries = [...def.timeline];
  if (def.lamps === 'town') {
    const WAVES = [0.22, 0.42, 0.62];
    const lamps = (town.props as { type: string; pos: number[] }[]).filter((p) => p.type === 'lamp');
    lamps.forEach((p, i) => {
      const id = `lamp_${i}`;
      gates.push({ id, pos: [p.pos[0]!, p.pos[1]! + 0.01, p.pos[2]!], size: [0.3, 0.02, 0.3], lamp: true, hidden: true });
      entries.push({ at: 0, do: 'gate', id, open: true, label: 'lamp' });
      const r = rng();
      if (r >= 0.25) entries.push({ at: WAVES[Math.min(2, Math.floor((r - 0.25) / 0.25))]!, do: 'gate', id, open: false, label: 'lamp' });
    });
    for (const at of WAVES) if (!shift.has(at)) shift.set(at, (rng() * 2 - 1) * j);
  }
  const timeline = entries.map((e) => ({ ...e, at: Math.max(0, Math.min(0.97, Math.round((e.at + (shift.get(e.at) ?? 0)) * 1000) / 1000)) }));
  return {
    id: def.id, name: def.name, blurb: def.blurb, total, ...(haul ? { haul } : {}), ...(def.office ? { office: def.office } : {}),
    gates, timeline,
    objective: { ...def.objective, ratings: [...def.objective.ratings] }, pay: { warmth: [...def.pay.warmth], coins: [...def.pay.coins] },
  };
}

/** Progress against the objective, from the day's parcels. */
export interface ScenarioProgress {
  delivered: number; total: number; fraction: number;
  /** Relocation Day: how many of the office's own things have arrived, of how many. */
  hauled?: { delivered: number; total: number };
  /** 0 none, 1 Bronze, 2 Silver, 3 Gold. */
  rating: 0 | 1 | 2 | 3;
  /** Orders still needed for the next rating (0 at Gold). */
  toNext: number;
}

export const RATING_NAMES = ['', 'Bronze', 'Silver', 'Gold'] as const;

export function scenarioProgress(sc: ScenarioPlan, parcels: readonly { uid: number; delivered: boolean }[]): ScenarioProgress {
  const total = sc.total ?? 0;
  const delivered = parcels.filter((q) => q.uid < total && q.delivered).length;
  const ratings = sc.objective?.ratings ?? [0.5, 0.75, 1];
  const need = ratings.map((r) => Math.ceil(r * total - 1e-9));
  const rating = need.filter((n) => delivered >= n).length as 0 | 1 | 2 | 3;
  const h = sc.haul ?? 0;
  return { delivered, total, fraction: total ? delivered / total : 0, ...(h ? { hauled: { delivered: parcels.filter((q) => q.uid < h && q.delivered).length, total: h } } : {}), rating, toNext: rating >= 3 ? 0 : Math.max(0, need[rating]! - delivered) };
}

/** What a scenario day adds to the normal accounting: the rating and its pay. */
export interface ScenarioOutcome { id: string; name: string; rating: 0 | 1 | 2 | 3; delivered: number; total: number; bonusWarmth: number; bonusCoins: number }

export function scenarioOutcome(sc: ScenarioPlan, parcels: readonly { uid: number; delivered: boolean }[]): ScenarioOutcome {
  const p = scenarioProgress(sc, parcels);
  return {
    id: sc.id, name: sc.name ?? sc.id, rating: p.rating, delivered: p.delivered, total: p.total,
    bonusWarmth: sc.pay?.warmth[p.rating] ?? 0, bonusCoins: sc.pay?.coins[p.rating] ?? 0,
  };
}

/** The boxes a scenario adds to the level. A gate is never breakable by Bruno. */
export const scenarioBoxes = (sc: ScenarioPlan | undefined): Box[] =>
  (sc?.gates ?? []).map((g) => ({ pos: g.pos, size: g.size, color: g.color ?? '#000000', ...(g.mat ? { mat: g.mat } : {}), ...(g.hidden ?? true ? { hidden: true } : {}), gate: g.id }));

/**
 * The entries that fall due when the day moves from `fromTick` (exclusive) to `toTick` (inclusive), in order.
 * An entry is due at the first tick whose day fraction reaches its `at`; entries at 0 fire on tick 0 (`fromTick` -1).
 */
export function dueEntries(timeline: readonly TimelineEntry[], fromTick: number, toTick: number, tickRate: number, dayLength: number): TimelineEntry[] {
  const tickOf = (e: TimelineEntry) => Math.ceil(e.at * dayLength * tickRate - 1e-9);
  return timeline.filter((e) => { const t = tickOf(e); return t > fromTick && t <= toTick; }).sort((a, b) => a.at - b.at);
}

/**
 * A forecast span: the stretches of the day when a labelled gate is **shut** (solid). For the tide that is low water,
 * when the flats are walkable. Uses the first gate that carries the label; pure, so the HUD, the Sorting table and the
 * bots all read the same answer.
 */
export function spansOf(timeline: readonly TimelineEntry[], label: NonNullable<TimelineEntry['label']>): [number, number][] {
  const mine = timeline.filter((e) => e.label === label).sort((a, b) => a.at - b.at);
  const id = mine[0]?.id;
  const out: [number, number][] = [];
  let from: number | null = null;
  for (const e of mine.filter((x) => x.id === id)) {
    if (!e.open && from === null) from = e.at;
    else if (e.open && from !== null) { out.push([from, e.at]); from = null; }
  }
  if (from !== null) out.push([from, 1]);
  return out;
}

/** The warnings due when the day moves from `fromTick` (exclusive) to `toTick` (inclusive): entries with a `warn`, at their warning time. */
export function dueWarnings(timeline: readonly TimelineEntry[], fromTick: number, toTick: number, tickRate: number, dayLength: number): TimelineEntry[] {
  return dueEntries(timeline.filter((e) => e.warn).map((e) => ({ ...e, at: Math.max(0, e.at - e.warn!) })), fromTick, toTick, tickRate, dayLength);
}
