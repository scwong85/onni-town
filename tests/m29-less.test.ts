import { describe, expect, it } from 'vitest';
import { BRIDGE_WORKS, levelFor } from '../src/sim/dayplan';
import { petCanWalk } from '../src/sim/petpath';
import type { Level } from '../src/sim/level';

/** Cells reached by a walk on a 1 m grid from `from` until `to` is near (or -1 if never). */
function walkCells(lv: Level, from: { x: number; z: number }, to: { x: number; z: number }): number {
  const key = (x: number, z: number) => `${x},${z}`;
  const start: [number, number] = [Math.round(from.x), Math.round(from.z)];
  const seen = new Set([key(...start)]);
  const q = [start];
  for (let n = 0; n < q.length && n < 60000; n++) {
    const [x, z] = q[n]!;
    if (Math.abs(x - to.x) < 2 && Math.abs(z - to.z) < 2) return n;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, nz = z + dz;
      if (Math.abs(nx) > 120 || nz < -140 || nz > 80 || seen.has(key(nx, nz))) continue;
      if (petCanWalk(lv, { x, z }, 0.5, { x: nx, z: nz }, 1)) { seen.add(key(nx, nz)); q.push([nx, nz]); }
    }
  }
  return -1;
}

describe('M29: Bridge works closes the Grand Bridge', () => {
  const open = ['harbour', 'oldtown', 'hill', 'cliffs', 'island'] as never;
  it('stands on the Grand Bridge, too tall to jump, and Old Town is still reachable the long way round', () => {
    expect(BRIDGE_WORKS[0]!.x).toBeCloseTo(-9.25);
    expect(BRIDGE_WORKS[0]!.h).toBeGreaterThan(3.1); // a rank-4 double jump tops out near 3 m
    const from = { x: -9.25, z: -16 }, to = { x: -9.25, z: -42 };
    const usual = walkCells(levelFor({ weather: 'clear', event: 'none', open }), from, to);
    const closed = walkCells(levelFor({ weather: 'clear', event: 'bridge', open }), from, to);
    expect(usual).toBeGreaterThan(0);
    expect(closed).toBeGreaterThan(usual * 5); // reachable, but much further
  });
});
