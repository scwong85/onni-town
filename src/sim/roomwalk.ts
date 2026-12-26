/**
 * Town life: walking about in one of the houses (docs/plans/L5-beyond-the-canal.md). What stands where by `art`, how
 * far you get, what you are next to, and the way there if you point at it. render/interior.ts puts the same things in the
 * same places. Metres; the back wall is at z = -2.5, the door in the left wall. No clock and no DOM: `dt` comes in.
 */
export type SpotKind = 'door' | 'person' | 'counter' | 'shelves' | 'list' | 'board';
/** Something to go up to: where you stand for it, and where it is itself (you turn to that). */
export interface Spot { id: string; kind: SpotKind; x: number; z: number; at: readonly [number, number] }
type Rect = readonly [x0: number, z0: number, x1: number, z1: number];
export interface Plan { /** Where the furniture is. */ blocks: readonly Rect[]; keeper: readonly [number, number]; counter?: number; shelves?: Spot; list?: Spot; board?: Spot; /** Where the others stand: x, z, which way. */ others: readonly (readonly [number, number, number])[] }
export interface Walk { x: number; z: number; face: number; speed: number; /** The rest of the way to what was pointed at. */ way: [number, number][]; to?: string }

export const HALL = { x: 3.3, z: 2.5 } as const;
const YOU = 0.24, THEY = 0.26, PACE = 2.5, REACH = 0.8, TURN = 11;
const DOOR: Spot = { id: 'door', kind: 'door', x: -2.85, z: 1.45, at: [-3.4, 1.45] };
const disc = (x: number, z: number, r: number): Rect => [x - r, z - r, x + r, z + r];
const OTHERS = [[1.95, 0.45, -0.5], [-1.9, 0.75, 0.9], [2.45, 1.75, -1.1]] as const;
/** Behind a counter: as far as its right end nobody but the keeper comes. */
const behind = (right: number, front = -0.57): Rect => [-HALL.x, -HALL.z, right, front];
const ROOMS: Record<string, Plan> = {
  cafe: { blocks: [behind(0.92), disc(2, -0.55, 0.4), disc(2.7, -0.25, 0.16), disc(1.32, -0.89, 0.16), disc(-0.9, 1.75, 0.4), disc(-0.15, 1.75, 0.16), disc(-1.65, 1.75, 0.16), disc(2.95, -2.1, 0.25)], keeper: [-0.45, -1.62], counter: 0.35, others: OTHERS },
  bakery: { blocks: [behind(1.07), [1.85, -2.5, 2.9, -1.65], disc(1.95, 1.2, 0.4), disc(1.3, 1.59, 0.16), disc(2.58, 0.78, 0.16)], keeper: [-0.45, -1.62], counter: 0.4, others: [[1.6, 0.05, -0.5], [-1.9, 0.75, 0.9], [2.75, 1.75, -1.1]] },
  post: { blocks: [behind(1.02), [1.5, -2.5, 3.3, -1.4], [-3.1, -0.57, -2.42, 0.03], [2.48, -0.12, 3.05, 0.33]], keeper: [-0.45, -1.62], counter: 0.45, list: { id: 'list', kind: 'list', x: -2.75, z: 0.5, at: [-3.3, 0.35] }, board: { id: 'board', kind: 'board', x: 1.5, z: -1.1, at: [1.5, -2.5] }, others: [[1.95, 0.65, -0.5], [-1.7, 0.95, 0.9], [2.45, 1.75, -1.1]] },
  clock: { blocks: [behind(0.78), [0.78, -2.5, 1.25, -1.65], [2.25, -2, 3.3, 1.3]], keeper: [-0.45, -1.62], counter: 0.2, others: [[1.6, 0.45, -0.5], [-1.9, 0.75, 0.9], [2.1, 1.85, -1.1]] },
  library: { blocks: [behind(-0.8), [-0.8, -2.5, 0.08, -2.1], [-0.18, -1.02, 1.68, -0.08], disc(0.3, 0.15, 0.15), disc(1.1, 0.2, 0.15), disc(0.75, -1.3, 0.15), disc(2.7, -1.9, 0.33)], keeper: [-1.6, -1.62], shelves: { id: 'shelves', kind: 'shelves', x: -0.42, z: -1.6, at: [-0.42, -2.5] }, others: OTHERS },
  // The lamp stands in the middle, and you go round it.
  lamp: { blocks: [behind(-0.9), disc(0.85, -0.75, 0.82), [-0.9, -2.5, -0.35, -2.05], [2.6, 0.6, 3.3, 1.5]], keeper: [-1.75, -1.62], counter: -1.6, others: [[2.35, 0.3, -1.1], [-1.9, 0.75, 0.9], [1.9, 1.85, -1.4]] },
  smoke: { blocks: [behind(0.62), [1.35, -2.5, 3.3, -1.1], disc(2.3, 1.15, 0.34), disc(1.55, 1.45, 0.2)], keeper: [-0.45, -1.62], counter: 0.15, others: [[1.5, 0.35, -0.5], [-1.9, 0.75, 0.9], [2.85, 1.85, -1.6]] },
  school: { blocks: [behind(-0.8), [-0.8, -2.5, 0.08, -2.1], [0.02, -0.98, 0.72, -0.5], [1.22, -0.98, 1.92, -0.5], [0.02, 0.22, 0.72, 0.7], [1.22, 0.22, 1.92, 0.7], disc(2.8, -1.85, 0.36)], keeper: [-1.6, -1.62], shelves: { id: 'shelves', kind: 'shelves', x: -0.42, z: -1.6, at: [-0.42, -2.5] }, others: [[2.6, 0.5, -0.9], [-1.9, 0.75, 0.9], [2.3, 1.85, -1.4]] },
  honey: { blocks: [behind(0.87), [1.85, -2.25, 2.85, -1.05], [2.2, 1.05, 2.9, 1.65]], keeper: [-0.45, -1.62], counter: 0.3, others: [[1.95, 0.45, -0.5], [-1.9, 0.75, 0.9], [1.5, 1.75, -1.1]] },
};
export const roomPlan = (art: string): Plan => ROOMS[art] ?? ROOMS.cafe!;
/** Where somebody stands: the keeper behind the counter, the others about the room. */
export function standsAt(art: string, keeper: string, folk: readonly string[], id: string): readonly [number, number, number] {
  const r = roomPlan(art);
  if (id === keeper) return [r.keeper[0], r.keeper[1], 0.12];
  return r.others[Math.max(0, folk.filter((x) => x !== keeper).indexOf(id)) % r.others.length]!;
}
/** What there is to go up to, with these people in, and only what the house has to offer. */
export function spotsIn(art: string, keeper: string, folk: readonly string[], has: { counter?: boolean; shelves?: boolean; list?: boolean; board?: boolean }): Spot[] {
  const r = roomPlan(art), out: Spot[] = [DOOR];
  for (const id of folk) {
    const [x, z, face] = standsAt(art, keeper, folk, id);
    out.push(id === keeper ? { id, kind: 'person', x, z: -0.2, at: [x, z] } : { id, kind: 'person', x: x + Math.sin(face) * 0.7, z: z + Math.cos(face) * 0.7, at: [x, z] });
  }
  if (has.counter && r.counter !== undefined) out.push({ id: 'counter', kind: 'counter', x: r.counter + 0.15, z: -0.2, at: [r.counter + 0.15, -0.95] });
  for (const k of ['shelves', 'list', 'board'] as const) if (has[k] && r[k]) out.push(r[k]!);
  return out;
}
const others = (art: string, keeper: string, folk: readonly string[]) => folk.filter((id) => id !== keeper).map((id) => standsAt(art, keeper, folk, id));

export interface Hall { art: string; keeper: string; folk: readonly string[] }
/** Is there room for you here? */
export function free(h: Hall, x: number, z: number): boolean {
  if (Math.abs(x) > HALL.x - YOU || Math.abs(z) > HALL.z - YOU) return false;
  for (const [x0, z0, x1, z1] of roomPlan(h.art).blocks) if (Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) < YOU) return false;
  return others(h.art, h.keeper, h.folk).every(([a, b]) => Math.hypot(x - a, z - b) >= YOU + THEY);
}
/** Just inside the door, on the mat. */
export const comeIn = (): Walk => ({ x: -2.5, z: 1.45, face: Math.PI / 2 + 0.4, speed: 0, way: [] });

const CELL = 0.12, NX = Math.floor((HALL.x * 2) / CELL), NZ = Math.floor((HALL.z * 2) / CELL);
const mid = (i: number, half: number) => -half + (i + 0.5) * CELL;
/** The way from where you are to as near as you can get to (x, z): the middles of cells, eight ways, corners not cut. */
export function wayTo(h: Hall, w: Pick<Walk, 'x' | 'z'>, x: number, z: number): [number, number][] {
  const cell = (a: number, half: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((a + half) / CELL))), open = new Map<number, boolean>();
  const ok = (i: number, j: number) => { if (i < 0 || j < 0 || i >= NX || j >= NZ) return false; const k = i + j * NX; let v = open.get(k); if (v === undefined) { v = free(h, mid(i, HALL.x), mid(j, HALL.z)); open.set(k, v); } return v; };
  const start = cell(w.x, HALL.x, NX) + cell(w.z, HALL.z, NZ) * NX, from = new Map<number, number>([[start, -1]]), queue = [start];
  let best = start, near = Infinity;
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q]!, i = k % NX, j = Math.floor(k / NX), d = Math.hypot(mid(i, HALL.x) - x, mid(j, HALL.z) - z);
    if (d < near - 1e-6) { near = d; best = k; }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const n = i + a + (j + b) * NX;
      if (from.has(n) || !ok(i + a, j + b) || (a && b && (!ok(i + a, j) || !ok(i, j + b)))) continue;
      from.set(n, k);
      queue.push(n);
    }
  }
  const out: [number, number][] = [];
  for (let k = best; k !== -1 && k !== start; k = from.get(k)!) out.unshift([mid(k % NX, HALL.x), mid(Math.floor(k / NX), HALL.z)]);
  if (free(h, x, z) && near < CELL) out.push([x, z]);
  return out;
}
export const headFor = (h: Hall, w: Walk, x: number, z: number, to?: string): Walk => ({ ...w, way: wayTo(h, w, x, z), ...(to ? { to } : { to: undefined }) }) as Walk;

const turned = (from: number, to: number, by: number): number => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + Math.max(-by, Math.min(by, d)); };
/** One step: `go` is where the stick points in the room (length up to 1). A hand on the stick forgets the way that was pointed at. */
export function walkStep(h: Hall, w: Walk, go: { x: number; z: number }, dt: number): Walk {
  const push = Math.min(1, Math.hypot(go.x, go.z));
  let way = w.way, to = w.to, dx = go.x, dz = go.z;
  if (push > 0.1) { way = []; to = undefined; } else {
    while (way.length && Math.hypot(way[0]![0] - w.x, way[0]![1] - w.z) < 0.03) way = way.slice(1);
    if (!way.length) return { ...w, way, to, speed: 0 } as Walk;
    dx = way[0]![0] - w.x; dz = way[0]![1] - w.z;
  }
  const len = Math.hypot(dx, dz) || 1, pace = PACE * (push > 0.1 ? push : 1), step = push > 0.1 ? pace * dt : Math.min(pace * dt, len), mx = (dx / len) * step, mz = (dz / len) * step;
  let { x, z } = w;
  // Along the furniture rather than stuck to it.
  if (free(h, x + mx, z + mz)) { x += mx; z += mz; } else if (free(h, x + mx, z)) x += mx; else if (free(h, x, z + mz)) z += mz; else way = [];
  const moved = Math.hypot(x - w.x, z - w.z);
  return { x, z, way, to, speed: dt > 0 ? moved / dt : 0, face: turned(w.face, Math.atan2(dx, dz), TURN * dt) } as Walk;
}
/** What you are next to. */
export function spotNear(spots: readonly Spot[], w: Pick<Walk, 'x' | 'z'>): Spot | undefined {
  let best: Spot | undefined, near: number = REACH;
  for (const s of spots) { const d = Math.hypot(s.x - w.x, s.z - w.z); if (d < near) { best = s; near = d; } }
  return best;
}
/** Did the way that was pointed at bring you there? */
export const arrived = (spots: readonly Spot[], w: Walk): Spot | undefined => (w.to && !w.way.length ? spots.find((s) => s.id === w.to && Math.hypot(s.x - w.x, s.z - w.z) < REACH) : undefined);
