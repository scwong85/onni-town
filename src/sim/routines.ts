import { taskDefs, taskHaunt } from './tasks';
import data from '../data/routines.json';
import town from '../data/town.json';
import { BRIDGE_WORKS, districtAt, type Level } from './level';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';

/**
 * Townsfolk routines (M11): where each townsperson is at any moment of the day. A pure function of the day's
 * schedule (made from the seed in planDay) and sim time, like the passers-by, so a host and its guests agree
 * without sending positions.
 */
export interface Haunt { pos: [number, number, number]; yaw: number; name: string }
export interface StopCondition {
  event?: string[]; notEvent?: string[]; weather?: string[]; notWeather?: string[];
  restored?: string; notRestored?: string;
  /** Another townsperson who must be in town today (a chat needs two). */
  npc?: string;
  /** Probability the stop happens (drawn from the day seed). */
  chance?: number;
}
export interface StopDef { at: number; haunt: string; doing: string; when?: StopCondition }
/** A stop on today's schedule: from `at` (fraction of the day) they head for `haunt`, then stay there. */
export interface Stop { at: number; haunt: string; doing: string }

export const haunts = data.haunts as unknown as Record<string, Haunt>;
export const routineDefs = data.routines as unknown as Record<string, StopDef[]>;
// M39: where a task day's post keeper waits.
for (const t of taskDefs) haunts[taskHaunt(t.id)] = { pos: t.goal, yaw: 0, name: t.name };

const routes = (town as unknown as { npcRoutes?: Record<string, [number, number][]> }).npcRoutes ?? {};

/** Strolling speed (m/s). */
export const NPC_WALK_SPEED = 1.3;

export interface ScheduleContext {
  seed: number; weather: string; event: string; restored: readonly string[];
  /** Districts open today. */
  open: readonly string[];
  /** Townsfolk in town today. */
  inTown: readonly string[];
}

/** Today's stops for everyone in town, after the day's conditions and chances. */
export function planSchedule(c: ScheduleContext): Record<string, Stop[]> {
  const rng = mulberry32(hashSeed(c.seed, 0x5c4ed));
  const out: Record<string, Stop[]> = {};
  for (const [id, defs] of Object.entries(routineDefs)) {
    if (!c.inTown.includes(id)) continue;
    const stops: Stop[] = [];
    for (const d of defs) {
      const w = d.when;
      const roll = w?.chance !== undefined ? rng() : 0; // always drawn, so one stop never shifts another's luck
      if (w) {
        if (w.event && !w.event.includes(c.event)) continue;
        if (w.notEvent?.includes(c.event)) continue;
        if (w.weather && !w.weather.includes(c.weather)) continue;
        if (w.notWeather?.includes(c.weather)) continue;
        if (w.restored && !c.restored.includes(w.restored)) continue;
        if (w.notRestored && c.restored.includes(w.notRestored)) continue;
        if (w.npc && !c.inTown.includes(w.npc)) continue;
        if (w.chance !== undefined && roll >= w.chance) continue;
      }
      if (d.haunt !== 'home') {
        const h = haunts[d.haunt];
        if (!h || !c.open.includes(districtAt(h.pos[0], h.pos[2]))) continue; // never into a closed district
      }
      // Two stops at the same moment: the later (more specific) one wins.
      if (stops.length && stops[stops.length - 1]!.at === d.at) stops.pop();
      stops.push({ at: d.at, haunt: d.haunt, doing: d.doing });
    }
    out[id] = c.event === 'bridge' ? offTheBridge(id, stops) : stops;
  }
  return out;
}

/** M29: a route that would cross the Bridge Works hoarding (with a body's width to spare). */
const crossesWorks = (path: readonly (readonly number[])[]): boolean => {
  for (let k = 1; k < path.length; k++) {
    const [ax, az] = path[k - 1]!, [bx, bz] = path[k]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx! - ax!, bz! - az!) / 0.25));
    for (let s = 0; s <= n; s++) {
      const x = ax! + (bx! - ax!) * (s / n), z = az! + (bz! - az!) * (s / n);
      if (BRIDGE_WORKS.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.4 && Math.abs(z - b.z) < 0.6)) return true;
    }
  }
  return false;
};

/** On a Bridge Works day nobody walks through the hoarding: a stop whose way there crosses it is left out (they stay put). */
function offTheBridge(id: string, stops: Stop[]): Stop[] {
  const key = (h: string) => (h === 'home' ? `@${id}` : h);
  const out: Stop[] = [];
  for (const st of stops) {
    const prev = out[out.length - 1];
    if (prev) {
      const a = key(prev.haunt), b = key(st.haunt);
      const path = routes[`${a}>${b}`] ?? routes[`${b}>${a}`];
      if (a !== b && path && crossesWorks(path)) continue;
    }
    out.push(st);
  }
  return out;
}

export interface NpcPose {
  x: number; y: number; z: number; yaw: number;
  walking: boolean;
  /** The stop they are at, or heading for while walking. */
  stop: Stop | null;
}

interface Leg { depart: number; arrive: number; path: [number, number][]; lens: number[]; total: number; y: number; to: Stop }
interface Plan { start: { x: number; y: number; z: number; yaw: number }; first: Stop | null; legs: Leg[] }
const cache = new WeakMap<Record<string, Stop[]>, Map<string, Plan>>();

const spotOf = (level: Level, id: string, haunt: string): { pos: [number, number, number]; yaw: number; key: string } => {
  if (haunt === 'home') {
    const n = level.npcs.find((q) => q.id === id)!;
    return { pos: n.pos, yaw: n.yaw ?? 0, key: `@${id}` };
  }
  const h = haunts[haunt]!;
  return { pos: h.pos, yaw: h.yaw, key: haunt };
};

function legsFor(level: Level, schedule: Record<string, Stop[]>, id: string, dayLength: number): Plan {
  let byNpc = cache.get(schedule);
  if (!byNpc) { byNpc = new Map(); cache.set(schedule, byNpc); }
  const key = `${id}|${dayLength}`;
  const hit = byNpc.get(key);
  if (hit) return hit;
  const stops = schedule[id] ?? [];
  const home = spotOf(level, id, 'home');
  const plan: Plan = { start: { x: home.pos[0], y: home.pos[1], z: home.pos[2], yaw: home.yaw }, first: stops[0] ?? null, legs: [] };
  let at = spotOf(level, id, stops[0]?.haunt ?? 'home');
  if (stops[0] && stops[0].haunt !== 'home') plan.start = { x: at.pos[0], y: at.pos[1], z: at.pos[2], yaw: at.yaw };
  let free = 0; // when they are free to leave the current spot
  for (const st of stops.slice(1)) {
    const to = spotOf(level, id, st.haunt);
    const depart = Math.max(st.at * dayLength, free);
    let path: [number, number][];
    if (to.key === at.key) path = [[to.pos[0], to.pos[2]]];
    else {
      const fwd = routes[`${at.key}>${to.key}`];
      const back = routes[`${to.key}>${at.key}`];
      path = fwd ? fwd.map((p) => [p[0], p[1]]) : back ? back.map((p) => [p[0], p[1]] as [number, number]).reverse() : [[at.pos[0], at.pos[2]], [to.pos[0], to.pos[2]]];
    }
    const lens: number[] = [];
    let total = 0;
    for (let k = 1; k < path.length; k++) { const l = Math.hypot(path[k]![0] - path[k - 1]![0], path[k]![1] - path[k - 1]![1]); lens.push(l); total += l; }
    const arrive = depart + total / NPC_WALK_SPEED;
    plan.legs.push({ depart, arrive, path, lens, total, y: to.pos[1], to: st });
    free = arrive;
    at = to;
  }
  byNpc.set(key, plan);
  return plan;
}

/**
 * Where townsperson `id` is `seconds` into the day. Without a schedule (fixed test days, old plans) everyone
 * stays at their door.
 */
export function npcAt(level: Level, id: string, seconds: number, schedule: Record<string, Stop[]> | undefined, dayLength: number): NpcPose {
  if (!schedule || !schedule[id]) {
    const n = level.npcs.find((q) => q.id === id);
    return { x: n?.pos[0] ?? 0, y: n?.pos[1] ?? 0, z: n?.pos[2] ?? 0, yaw: n?.yaw ?? 0, walking: false, stop: null };
  }
  const plan = legsFor(level, schedule, id, dayLength);
  let pose: NpcPose = { ...plan.start, walking: false, stop: plan.first };
  for (const leg of plan.legs) {
    if (seconds < leg.depart) break;
    if (seconds >= leg.arrive) {
      const end = leg.path[leg.path.length - 1]!;
      const spot = spotOf(level, id, leg.to.haunt);
      pose = { x: end[0], y: leg.y, z: end[1], yaw: spot.yaw, walking: false, stop: leg.to };
      continue;
    }
    let s = (seconds - leg.depart) * NPC_WALK_SPEED;
    let k = 0;
    while (k < leg.lens.length - 1 && s > leg.lens[k]!) { s -= leg.lens[k]!; k++; }
    const a = leg.path[k]!, b = leg.path[k + 1] ?? a;
    const f = leg.lens[k] ? Math.min(1, s / leg.lens[k]!) : 1;
    return { x: a[0] + (b[0] - a[0]) * f, y: leg.y, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), walking: true, stop: leg.to };
  }
  return pose;
}

/** Where a stop is, for people: "fishing at the canal steps", or just "baking" at home. */
export function describeStop(stop: Stop | null, walking: boolean): string {
  if (!stop) return '';
  const where = stop.haunt === 'home' ? 'home' : haunts[stop.haunt]?.name ?? '';
  if (walking) return `on the way to ${where}`;
  return stop.haunt === 'home' ? stop.doing : `${stop.doing} at ${where}`;
}

/** The stop after the current one (for hints like "she'll be at the market after lunch"). */
export function nextStop(schedule: Record<string, Stop[]> | undefined, id: string, fraction: number): Stop | null {
  return schedule?.[id]?.find((s) => s.at > fraction) ?? null;
}

/** Everyone out and about on a day with routines (empty otherwise): for nudging couriers aside. */
export function townsfolkAt(
  level: Level, schedule: Record<string, Stop[]> | undefined, seconds: number, dayLength: number,
): (NpcPose & { id: string })[] {
  if (!schedule) return [];
  return Object.keys(schedule).map((id) => ({ id, ...npcAt(level, id, seconds, schedule, dayLength) }));
}
