import type { Box } from './level';

/**
 * Play test after M29 step 5: "the stairs are really difficult to get up". A flight of steps is a row of boxes, each
 * a little higher than the last; the character controller climbs it a step at a time (autostep stops it at every
 * riser, then lifts it), at about a third of walking pace. Each flight gets an unseen ramp for the courier's collider
 * only, laid just under the steps' front edges: the courier walks up a smooth slope, the steps look the same, and
 * pets, townsfolk and the route planner still see the steps (sim/petpath.ts reads the boxes, not the ramps).
 */
export interface Ramp {
  /** Centre of the slab. */
  pos: [number, number, number];
  /** Half extents of the slab before it is tilted: along the flight, thickness, across the flight. */
  half: [number, number, number];
  /** The axis the flight climbs along ('x' or 'z'), and its tilt (rad; positive climbs toward +axis). */
  axis: 'x' | 'z';
  tilt: number;
}

/** What counts as a flight: the rise of each step (m), how deep a tread is (m), how wide (m), and how many steps. */
export const STAIRS = { minRise: 0.1, maxRise: 0.32, minRun: 0.3, maxRun: 1.0, minWidth: 1.2, minSteps: 3, tol: 0.03 } as const;
/** The ramp's top sits this far under the steps' front edges (the edges poke through a little: a rounded capsule rides over them). */
const SINK = 0.08;
/** How thick each ramp slab is (m). */
const THICK = 0.3;

const top = (b: Box) => b.pos[1] + b.size[1] / 2;
const near = (a: number, b: number) => Math.abs(a - b) <= STAIRS.tol;

/** Every flight of steps among `boxes`, as ramps. Pure and deterministic (same boxes, same ramps). */
export function findRamps(boxes: readonly Box[]): Ramp[] {
  const ramps: Ramp[] = [];
  for (const axis of ['x', 'z'] as const) {
    const a = axis === 'x' ? 0 : 2, c = axis === 'x' ? 2 : 0;
    const steps = boxes.filter((b) => !b.visual && !b.breakable && b.size[a] >= STAIRS.minRun && b.size[a] <= STAIRS.maxRun && b.size[c] >= STAIRS.minWidth);
    // Rows: same line across the flight, same width and tread.
    const rows = new Map<string, Box[]>();
    for (const b of steps) {
      const key = `${Math.round(b.pos[c] * 20)}|${Math.round(b.size[c] * 20)}|${Math.round(b.size[a] * 20)}`;
      const row = rows.get(key) ?? [];
      row.push(b);
      rows.set(key, row);
    }
    for (const row of rows.values()) {
      row.sort((p, q) => p.pos[a] - q.pos[a]);
      let start = 0;
      for (let i = 1; i <= row.length; i++) {
        const prev = row[i - 1]!, cur = row[i];
        const run = prev.size[a];
        const rise = row.length > start + 1 ? top(row[start + 1]!) - top(row[start]!) : 0;
        const goesOn = cur !== undefined && near(cur.pos[a] - prev.pos[a], run)
          && Math.abs(top(cur) - top(prev)) >= STAIRS.minRise && Math.abs(top(cur) - top(prev)) <= STAIRS.maxRise
          && (i === start + 1 || near(top(cur) - top(prev), rise));
        if (goesOn) continue;
        if (i - start >= STAIRS.minSteps) ramps.push(rampOf(row.slice(start, i), axis));
        start = i;
      }
    }
  }
  return ramps;
}

/** The slab under one flight (its boxes in order along `axis`). */
function rampOf(flight: Box[], axis: 'x' | 'z'): Ramp {
  const a = axis === 'x' ? 0 : 2, c = axis === 'x' ? 2 : 0;
  const up = top(flight[flight.length - 1]!) > top(flight[0]!);
  const ordered = up ? flight : [...flight].reverse(); // lowest step first
  const dir = up ? 1 : -1; // which way along the axis it climbs
  const run = ordered[0]!.size[a];
  const rise = top(ordered[1]!) - top(ordered[0]!);
  const k = rise / run;
  // The front edge (nosing) of the first and last steps, and the line through the nosings, sunk a little.
  const nose = (b: Box) => b.pos[a] - (dir * b.size[a]) / 2;
  const f0 = nose(ordered[0]!), y0 = top(ordered[0]!) - SINK;
  const base = top(ordered[0]!) - rise; // the ground in front of the flight
  // From where that line meets the ground to the last step's front edge.
  const s = f0 - dir * ((y0 - base) / k), ys = base;
  const e = nose(ordered[ordered.length - 1]!), ye = top(ordered[ordered.length - 1]!) - SINK;
  const len = Math.hypot(e - s, ye - ys);
  const tilt = Math.atan2(ye - ys, Math.abs(e - s)) * dir;
  // The slab's centre: the middle of its top face, moved down along the face's normal by half its thickness.
  const mid = (s + e) / 2, midY = (ys + ye) / 2;
  const ang = Math.abs(tilt);
  const along = mid + dir * Math.sin(ang) * (THICK / 2), y = midY - Math.cos(ang) * (THICK / 2);
  const across = ordered[0]!.pos[c];
  const pos: [number, number, number] = axis === 'x' ? [along, y, across] : [across, y, along];
  return { pos, half: [len / 2, THICK / 2, ordered[0]!.size[c] / 2], axis, tilt };
}
