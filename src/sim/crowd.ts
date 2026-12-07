import town from '../data/town.json';
import { isAvailable, npcDefs } from './content';
import type { Level } from './level';

/** Ambient villagers walk fixed loops (tools/layout.py). Their position is a pure function of time. */
export interface CrowdDef { path: number[][]; speed: number; phase: number; pingpong?: boolean }
export const crowdDefs = town.crowd as CrowdDef[];

interface Walker { d: CrowdDef; lens: number[]; total: number; n: number }
const walkers: Walker[] = crowdDefs.map((d) => {
  const n = d.pingpong ? d.path.length - 1 : d.path.length;
  const lens: number[] = [];
  let total = 0;
  for (let k = 0; k < n; k++) {
    const a = d.path[k]!, b = d.path[(k + 1) % d.path.length]!;
    const l = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
    lens.push(l); total += l;
  }
  return { d, lens, total, n };
});

/** Where walker `i` is after `seconds`: x, z and its heading (radians). */
export function crowdAt(i: number, seconds: number): { x: number; z: number; yaw: number } {
  const w = walkers[i]!;
  const span = w.d.pingpong ? w.total * 2 : w.total;
  let s = (((seconds * w.d.speed + w.d.phase * w.total) % span) + span) % span;
  let dir = 1;
  if (w.d.pingpong && s > w.total) { s = w.total * 2 - s; dir = -1; }
  let k = 0;
  while (k < w.n - 1 && s > w.lens[k]!) { s -= w.lens[k]!; k++; }
  const a = w.d.path[k]!, b = w.d.path[(k + 1) % w.d.path.length]!;
  const f = Math.min(1, s / Math.max(0.001, w.lens[k]!));
  return { x: a[0]! + (b[0]! - a[0]!) * f, z: a[1]! + (b[1]! - a[1]!) * f, yaw: Math.atan2((b[0]! - a[0]!) * dir, (b[1]! - a[1]!) * dir) };
}

/** Passers-by are solid: a courier closer than this (centre to centre) is nudged aside. */
export const CROWD_RADIUS = 0.8;
const PUSH_GAIN = 10, PUSH_MAX = 4;

/** Sideways velocity (m/s) that keeps a courier at (pos: capsule centre) out of the passers-by at `seconds`. */
export function crowdPush(pos: { x: number; y: number; z: number }, seconds: number): { x: number; z: number } {
  let x = 0, z = 0;
  if (pos.y > 2.6 || pos.y < -1) return { x, z }; // walkers stroll at ground level
  for (let i = 0; i < walkers.length; i++) {
    const c = crowdAt(i, seconds);
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d >= CROWD_RADIUS) continue;
    const k = Math.min(PUSH_MAX, (CROWD_RADIUS - d) * PUSH_GAIN);
    // Dead centre: step out to the walker's right.
    const nx = d > 1e-4 ? dx / d : Math.cos(c.yaw), nz = d > 1e-4 ? dz / d : -Math.sin(c.yaw);
    x += nx * k; z += nz * k;
  }
  return { x, z };
}

/** A Secret hand-off needs nobody else (villager or townsperson) this close to the recipient. */
export const SECRET_RADIUS = 6;

/** Is anyone watching `npcId`'s doorstep at this moment? */
export function watched(level: Level, npcId: string, seconds: number, restored: readonly string[]): boolean {
  const home = level.npcs.find((n) => n.id === npcId);
  if (!home) return false;
  const [hx, , hz] = home.pos;
  for (const n of level.npcs) {
    if (n.id === npcId) continue;
    const def = npcDefs.find((d) => d.id === n.id);
    if (def && !isAvailable(def, restored)) continue;
    if (Math.hypot(n.pos[0] - hx, n.pos[2] - hz) < SECRET_RADIUS) return true;
  }
  for (let i = 0; i < walkers.length; i++) {
    const c = crowdAt(i, seconds);
    if (Math.hypot(c.x - hx, c.z - hz) < SECRET_RADIUS) return true;
  }
  return false;
}
