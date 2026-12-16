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

export interface ScenarioPlan { id: string; gates: GateDef[]; timeline: TimelineEntry[] }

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
