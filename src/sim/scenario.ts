/**
 * M26 scenario days, step S0 (the spike): a timeline of dated world changes. Pure data and pure functions; the world
 * applies them (world.ts `stepScenario`) and every peer builds the same gate boxes from the same plan.
 *
 * Today only one change exists, a **gate**: a collider that is solid or open. Gates ride the same host-to-guest
 * channel as Bruno's broken boxes (the snapshot's `broken` list), so a guest's predicted colliders follow the host.
 */
import type { Box } from './level';

/** A gate in the plan: a collider the timeline opens and closes. It starts shut. */
export interface GateDef {
  id: string; pos: [number, number, number]; size: [number, number, number];
  color?: string; mat?: string; /** Collider only: not drawn. */ hidden?: boolean;
}

/** One dated change: at this fraction of the day (0 to 1), the gate opens or shuts. */
export interface TimelineEntry { at: number; do: 'gate'; id: string; open: boolean }

/** What a scenario asks for. Only `quota` so far: deliver the manifest; each rating is the share of it that must arrive. */
export interface Objective { kind: 'quota'; /** Bronze, Silver and Gold, as fractions of the manifest. */ ratings: [number, number, number] }

/** Pay on top of the orders themselves, by rating (index 0 = none, 1 = Bronze ... 3 = Gold). */
export interface ScenarioPay { warmth: [number, number, number, number]; coins: [number, number, number, number] }

/** A scenario as a day plan carries it (immutable for the day, identical on every peer). */
export interface ScenarioPlan {
  id: string; gates: GateDef[]; timeline: TimelineEntry[];
  name?: string; blurb?: string;
  /** The manifest is the plan's first `total` parcels (uid 0 to total - 1). */
  total?: number;
  objective?: Objective; pay?: ScenarioPay;
}

/** A scenario in `src/data/scenarios.json`: content, not code. */
export interface ScenarioDef {
  id: string; name: string; blurb: string;
  /** Test scenarios are never offered to players. */
  test?: boolean;
  minAscension?: number;
  /** Districts the whole day stays in (senders, recipients, spots). */
  focus: string[];
  /** Orders in the manifest: a seeded count between the two (for one courier; co-op adds `SCALING`'s extra). */
  count: [number, number];
  gates: GateDef[];
  /** `at` values get up to +/- `jitter` from the day seed so two runs of one scenario are not identical. */
  jitter?: number;
  timeline: TimelineEntry[];
  objective: Objective; pay: ScenarioPay;
}

/** The scenario plan for a day: the definition's gates and timeline with seeded jitter, the manifest size and the rules. */
export function buildScenario(def: ScenarioDef, total: number, rng: () => number): ScenarioPlan {
  const j = def.jitter ?? 0;
  const timeline = def.timeline.map((e) => ({ ...e, at: Math.max(0, Math.min(0.97, Math.round((e.at + (rng() * 2 - 1) * j) * 1000) / 1000)) }));
  return {
    id: def.id, name: def.name, blurb: def.blurb, total,
    gates: def.gates.map((g) => ({ ...g, pos: [...g.pos], size: [...g.size] })), timeline,
    objective: { ...def.objective, ratings: [...def.objective.ratings] }, pay: { warmth: [...def.pay.warmth], coins: [...def.pay.coins] },
  };
}

/** Progress against the objective, from the day's parcels. */
export interface ScenarioProgress {
  delivered: number; total: number; fraction: number;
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
  return { delivered, total, fraction: total ? delivered / total : 0, rating, toNext: rating >= 3 ? 0 : Math.max(0, need[rating]! - delivered) };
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
