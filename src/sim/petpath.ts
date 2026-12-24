/**
 * M27: routes for pets out alone (an errand, a Dispatch job, running home, fetching). Before this a pet headed
 * straight for its goal and felt its way round walls, and after a few seconds held up it bounded (jumped) ahead,
 * which looked like stuttering and getting stuck. Now it asks for a route once: an A* search over a 1 m grid,
 * smoothed into a few straight legs, and follows that.
 *
 * Pure and deterministic (no randomness; ties break by insertion order). Uses its own walkability test, a spatial
 * index over the level's boxes, with the same rules as world.ts's petBlocked (body radius, step height, drop).
 */
import type { Level } from './level';

export interface PathPoint { x: number; z: number }

/** Grid size, the most cells one search may open, and how far round a goal counts as reached. */
export const PATH = { cell: 1, off: 0.13, budget: 9000, greed: 3, reach: 1.2, radius: 0.45, height: 0.6, drop: 1.3 } as const;

type Box = Level['boxes'][number];
const BUCKET = 8;
interface Index { n: number; buckets: Map<number, Box[]>; water: Level['water'] }
const indexes = new WeakMap<Level, Index>();
const bkey = (i: number, j: number) => i * 100003 + j;

/** Boxes near (x, z), from a grid of 8 m buckets (rebuilt if the level's box list grows: a restoration, a shortcut). */
function index(level: Level): Index {
  let ix = indexes.get(level);
  if (ix && ix.n === level.boxes.length) return ix;
  const buckets = new Map<number, Box[]>();
  for (const b of level.boxes) {
    if (b.visual) continue;
    const pad = PATH.radius + 0.01;
    const i0 = Math.floor((b.pos[0] - b.size[0] / 2 - pad) / BUCKET), i1 = Math.floor((b.pos[0] + b.size[0] / 2 + pad) / BUCKET);
    const j0 = Math.floor((b.pos[2] - b.size[2] / 2 - pad) / BUCKET), j1 = Math.floor((b.pos[2] + b.size[2] / 2 + pad) / BUCKET);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = bkey(i, j);
      const list = buckets.get(k);
      if (list) list.push(b); else buckets.set(k, [b]);
    }
  }
  ix = { n: level.boxes.length, buckets, water: level.water };
  indexes.set(level, ix);
  return ix;
}
const near = (ix: Index, x: number, z: number): readonly Box[] => ix.buckets.get(bkey(Math.floor(x / BUCKET), Math.floor(z / BUCKET))) ?? [];

/** The ground a pet stands on at (x, z), stepping up at most `step` from `fromY`; -Infinity over nothing. */
function floorAt(ix: Index, x: number, z: number, maxY: number, inset = 0): number {
  let y = -Infinity;
  for (const b of near(ix, x, z)) {
    if (Math.abs(x - b.pos[0]) > b.size[0] / 2 - inset || Math.abs(z - b.pos[2]) > b.size[2] / 2 - inset) continue;
    const top = b.pos[1] + b.size[1] / 2;
    if (top <= maxY + 1e-6 && top > y) y = top; // rounding room (a stair top of 1.7999999999999998)
  }
  return y;
}

/** Feet height at (x, z) for a pet coming from `y`, or null if it can't stand there (the same rules as petBlocked). */
function standAt(ix: Index, x: number, z: number, y: number, step: number, broken: Readonly<Record<string, number>>): number | null {
  // The floor well inside a box; only where nothing is (a grid point exactly where two boxes meet: a bank and a
  // bridge) does an edge count. Counting edges everywhere planned pets along the very edge of a stair, where the real
  // pet stands beside it and walks into its side (play test: the steps up to Pekka's sauna).
  let floor = floorAt(ix, x, z, y + step, 0.005);
  if (floor === -Infinity) floor = floorAt(ix, x, z, y + step);
  if (floor === -Infinity || floor < y - PATH.drop) return null;
  // What stands round the pet is measured from the floor it lands on (on a stair, the next step up is only a step
  // above this one, though it is two above the cell it came from: play test, pets could not plan up the Hill stairs).
  const base = Math.max(y, floor);
  for (const b of near(ix, x, z)) {
    if (b.breakable && broken[b.breakable] !== undefined) continue;
    if (Math.abs(x - b.pos[0]) >= b.size[0] / 2 + PATH.radius || Math.abs(z - b.pos[2]) >= b.size[2] / 2 + PATH.radius) continue;
    const top = b.pos[1] + b.size[1] / 2, bottom = b.pos[1] - b.size[1] / 2;
    if (top <= base + step + 1e-6 || bottom >= base + PATH.height) continue;
    return null;
  }
  if (wet(ix, x, z, floor)) return null;
  // M30: not on the very lip of a drop. A narrow way over water (Eino's jetty, open to all since friendship went)
  // planned the pet along its edge, where the real pet slid off the side and stood jiggling at the bank.
  for (const [ex, ez] of LIP) {
    const f = floorAt(ix, x + ex, z + ez, floor + step);
    if (f === -Infinity || f < floor - PATH.drop || wet(ix, x + ex, z + ez, f)) return null;
  }
  return floor;
}
/** How far from a drop or open water a planned point keeps (a way 1.5 m wide still has room). */
const LIP: readonly [number, number][] = [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]];
/** Whether (x, z) with its floor at `floor` is under the canal's surface. */
function wet(ix: Index, x: number, z: number, floor: number): boolean {
  const w = ix.water;
  return Boolean(w && Math.abs(x - w.pos[0]) < w.size[0] / 2 && Math.abs(z - w.pos[2]) < w.size[2] / 2 && floor < w.pos[1] + w.size[1] / 2);
}

/** Can a pet walk straight from a to b (checked every 0.4 m)? Returns the feet height at b, or null. */
function clearLine(ix: Index, a: PathPoint, ay: number, b: PathPoint, step: number, broken: Readonly<Record<string, number>>): number | null {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.ceil(d / 0.4));
  let y = ay;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const h = standAt(ix, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, y, step, broken);
    if (h === null) return null;
    y = h;
  }
  return y;
}

/** A small binary heap of node ids by cost. */
class Heap {
  private ids: number[] = [];
  private f: number[] = [];
  get size() { return this.ids.length; }
  push(id: number, f: number) {
    const a = this.ids, c = this.f;
    a.push(id); c.push(f);
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (c[p]! <= c[i]!) break; [a[p], a[i]] = [a[i]!, a[p]!]; [c[p], c[i]] = [c[i]!, c[p]!]; i = p; }
  }
  pop(): number {
    const a = this.ids, c = this.f, top = a[0]!;
    const lastId = a.pop()!, lastF = c.pop()!;
    if (a.length) {
      a[0] = lastId; c[0] = lastF;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && c[l]! < c[m]!) m = l;
        if (r < a.length && c[r]! < c[m]!) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!]; [c[m], c[i]] = [c[i]!, c[m]!]; i = m;
      }
    }
    return top;
  }
}

const DIRS: readonly [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

/**
 * A walkable route from `from` (feet at `fromY`) to `to`, as a few waypoints after the start, the last one at or
 * near the goal. When the goal can't be reached within the search budget, the route ends at the closest point
 * found. Null when there is nowhere to go (the pet is boxed in).
 */
export function findPetPath(level: Level, from: PathPoint, fromY: number, to: PathPoint, step = 0.6, broken: Readonly<Record<string, number>> = {}): PathPoint[] | null {
  const ix = index(level);
  // Straight there? Most errands across an open square need no search at all.
  if (clearLine(ix, from, fromY, to, step, broken) !== null) return [{ x: to.x, z: to.z }];
  const C = PATH.cell;
  // Grid points sit a little off the whole metre (OFF), where the town's boxes have their edges: on an edge a point
  // reads as on both boxes or neither (a stair's side read as its top, play test: the steps up to Pekka's sauna).
  const gx = (i: number) => i * C + PATH.off, gz = (j: number) => j * C + PATH.off;
  const ox = Math.round((from.x - PATH.off) / C), oz = Math.round((from.z - PATH.off) / C);
  const key = (i: number, j: number) => `${i},${j}`;
  const nodes: { i: number; j: number; y: number; g: number; parent: number }[] = [];
  const seen = new Map<string, number>();
  const heap = new Heap();
  // Weighted toward the goal (greed > 1): far fewer cells searched, and the string-pull straightens the result.
  const dist = (i: number, j: number) => Math.hypot(gx(i) - to.x, gz(j) - to.z);
  const h = (i: number, j: number) => dist(i, j) * PATH.greed;
  nodes.push({ i: ox, j: oz, y: fromY, g: 0, parent: -1 });
  seen.set(key(ox, oz), 0);
  heap.push(0, h(ox, oz));
  const closed = new Set<number>();
  let best = 0, bestH = dist(ox, oz), goal = -1;
  while (heap.size && closed.size < PATH.budget) {
    const id = heap.pop();
    if (closed.has(id)) continue;
    closed.add(id);
    const n = nodes[id]!;
    const hn = dist(n.i, n.j);
    if (hn < bestH) { bestH = hn; best = id; }
    if (hn <= PATH.reach) { goal = id; break; }
    for (const [di, dj, cost] of DIRS) {
      const i = n.i + di, j = n.j + dj;
      // Diagonals only where both sides are open (no cutting a wall's corner).
      const y = standAt(ix, gx(i), gz(j), n.y, step, broken);
      if (y === null) continue;
      if (di && dj && (standAt(ix, gx(n.i + di), gz(n.j), n.y, step, broken) === null || standAt(ix, gx(n.i), gz(n.j + dj), n.y, step, broken) === null)) continue;
      const g = n.g + cost * C + Math.max(0, y - n.y) * 0.5;
      const k = key(i, j);
      const was = seen.get(k);
      if (was !== undefined && nodes[was]!.g <= g) continue;
      const nid = nodes.length;
      nodes.push({ i, j, y, g, parent: id });
      seen.set(k, nid);
      heap.push(nid, g + h(i, j));
    }
  }
  const end = goal >= 0 ? goal : best;
  if (end === 0 && goal < 0) return null;
  // Walk back to the start, then smooth: keep only the corners a straight walk can't skip.
  const chain: { p: PathPoint; y: number }[] = [];
  for (let id = end; id > 0; id = nodes[id]!.parent) chain.push({ p: { x: gx(nodes[id]!.i), z: gz(nodes[id]!.j) }, y: nodes[id]!.y });
  chain.reverse();
  // Already within reach of the goal where the search began (a thin wall between): head for it (was a crash).
  if (!chain.length) return [{ x: to.x, z: to.z }];
  if (goal >= 0 && clearLine(ix, chain.at(-1)!.p, chain.at(-1)!.y, to, step, broken) !== null) chain.push({ p: { x: to.x, z: to.z }, y: chain.at(-1)!.y });
  const out: PathPoint[] = [];
  let at = from, atY = fromY, k = 0;
  while (k < chain.length) {
    let far = k;
    for (let m = chain.length - 1; m > k; m--) if (clearLine(ix, at, atY, chain[m]!.p, step, broken) !== null) { far = m; break; }
    out.push(chain[far]!.p);
    at = chain[far]!.p; atY = chain[far]!.y;
    k = far + 1;
  }
  return out;
}

/** M27: whether a pet at `from` can walk straight to `to` (the heel follow checks this before heading for its spot). */
export function petCanWalk(level: Level, from: PathPoint, fromY: number, to: PathPoint, step = 0.6, broken: Readonly<Record<string, number>> = {}): boolean {
  return clearLine(index(level), from, fromY, to, step, broken) !== null;
}

/**
 * A person's way on foot (cut scenes): round whatever stands between, over the ground as it lies. Null when there is
 * none, or only one so long that it is no longer the same walk. The first point is `from`, the last is `to`.
 */
export function walkRoute(level: Level, from: PathPoint & { y: number }, to: PathPoint & { y: number }, solid: readonly Box[] = []): (PathPoint & { y: number })[] | null {
  const here = solid.length ? { ...level, boxes: [...level.boxes, ...solid] } : level;
  const ix = index(here), straight = Math.hypot(to.x - from.x, to.z - from.z);
  const legs = findPetPath(here, from, from.y, to);
  if (!legs) return null;
  const last = legs.at(-1)!, off = Math.hypot(last.x - to.x, last.z - to.z);
  if (off > PATH.reach + 0.05) return null;
  if (off > 0.01) legs.push({ x: to.x, z: to.z }); // the last step up to a wall or a bench, closer than a pet would go
  const out: (PathPoint & { y: number })[] = [{ ...from }];
  let at: PathPoint = from, y = from.y, total = 0;
  for (const p of legs) {
    const d = Math.hypot(p.x - at.x, p.z - at.z), n = Math.max(1, Math.ceil(d / 0.4));
    total += d;
    for (let i = 1; i <= n; i++) {
      const x = at.x + (p.x - at.x) * (i / n), z = at.z + (p.z - at.z) * (i / n), f = floorAt(ix, x, z, y + 0.6);
      const next = f === -Infinity || f < y - PATH.drop ? y : f;
      // On the level only the corners are kept; where the ground climbs, every step of it.
      if (next < y - 0.35) out.push({ x: x - ((p.x - at.x) / n) * 0.1, y, z: z - ((p.z - at.z) / n) * 0.1 }, { x, y: next, z }); // off a ledge: down, not aslant through it
      else if (i === n) out.push({ x, y: next, z });
      else if (Math.abs(next - y) > 0.01) out.push({ x: at.x + (p.x - at.x) * ((i - 1) / n), y, z: at.z + (p.z - at.z) * ((i - 1) / n) }, { x, y: next, z });
      y = next;
    }
    at = p;
  }
  if (total > straight * 2.5 + 8) return null;
  out[out.length - 1] = { ...to };
  return out;
}
