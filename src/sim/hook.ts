/**
 * M37 Mail Hook: a line to a fixed hook (roof eaves, lamps, towers) that pulls the courier to it, or to a loose parcel
 * that it pulls into the courier's hands. Pure: the targets come from `data/hooks.json` (tools/hooks.py).
 */
import data from '../data/hooks.json';
import type { Vec3 } from './types';

export interface HookPoint { pos: [number, number, number]; /** Roof hooks: the way back onto the roof (x, z). */ over?: [number, number] }
export const HOOKS = (data as unknown as { hooks: HookPoint[] }).hooks;

/**
 * Reach of the line (m), for itself and for parcels; the pull's speed; how much of it is kept on letting go; the pop at
 * the top; longest pull (s); how narrow the aim is (cosine of the half angle); too close to bother.
 */
export const HOOK = { reach: 12, parcelReach: 12, speed: 18, keep: 0.4, pop: 7, time: 1.1, cone: 0.5, near: 2.2, cooldown: 0.35 } as const;

/** How well a target at `at` suits a courier at `from` aiming along (dx, dz): lower is better, null if out of reach or aim. */
export function hookScore(from: Vec3, at: { x: number; y: number; z: number }, dx: number, dz: number, reach: number): number | null {
  const x = at.x - from.x, y = at.y - from.y, z = at.z - from.z;
  const dist = Math.hypot(x, y, z), flat = Math.hypot(x, z);
  if (dist > reach || dist < HOOK.near) return null;
  // Right overhead there is no "ahead": always in aim.
  const dot = flat < 1.5 ? 1 : (x * dx + z * dz) / flat;
  return dot < HOOK.cone ? null : dist - 6 * dot;
}

/** The hook a courier would catch now: the best in reach and aim with a clear line to it, or -1. */
export function findHook(from: Vec3, dx: number, dz: number, reach: number, last: number, clear: (a: Vec3, b: Vec3) => boolean): number {
  const near: { i: number; score: number }[] = [];
  for (let i = 0; i < HOOKS.length; i++) {
    if (i === last) continue;
    const [x, y, z] = HOOKS[i]!.pos;
    const score = hookScore(from, { x, y, z }, dx, dz, reach);
    if (score !== null) near.push({ i, score });
  }
  near.sort((a, b) => a.score - b.score);
  for (const n of near) {
    const [x, y, z] = HOOKS[n.i]!.pos;
    if (clear(from, { x, y, z })) return n.i;
  }
  return -1;
}
