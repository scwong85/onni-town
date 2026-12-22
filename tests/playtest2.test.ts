import { beforeAll, describe, expect, it } from 'vitest';
import town from '../src/data/town.json';
import { crowdAt, crowdDefs } from '../src/sim/crowd';
import { planBoxes } from '../src/sim/dayplan';
import { level, type Box } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { planDay } from '../src/sim/dayplan';
import { createWorld, teleportPlayer } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const BODY = 0.35; // a passer-by's radius
const solidAtWalkingHeight = (b: Box) => !b.visual && b.pos[1] + b.size[1] / 2 > 0.05 && b.pos[1] - b.size[1] / 2 < 1.8;
const inside = (b: Box, x: number, z: number, r: number) => Math.abs(x - b.pos[0]) < b.size[0] / 2 + r && Math.abs(z - b.pos[2]) < b.size[2] / 2 + r;

describe('play test 2: passers-by keep to open ground', () => {
  const restored = Object.keys(level.places);
  // The busiest day: every district closed (walls up), every place restored (Noora at the café, the pier),
  // market stalls; and the bridge-repair day's barriers.
  const extra = [
    ...planBoxes({ weather: 'clear', event: 'market', open: [], restored }),
    ...planBoxes({ weather: 'clear', event: 'bridge', open: [], restored }),
  ];
  const solids = [...level.boxes, ...extra].filter(solidAtWalkingHeight);
  const ground = level.boxes.filter((b) => !b.visual && Math.abs(b.pos[1] + b.size[1] / 2) < 0.05);

  it('never walk through a building, prop, stall, barrier or townsperson, and never over the water', () => {
    const bad: string[] = [];
    crowdDefs.forEach((d, i) => {
      let len = 0;
      for (let k = 1; k < d.path.length; k++) len += Math.hypot(d.path[k]![0]! - d.path[k - 1]![0]!, d.path[k]![1]! - d.path[k - 1]![1]!);
      const period = ((d.pingpong ? 2 : 1) * (len + 100)) / d.speed;
      for (let t = 0; t < period; t += 0.05) {
        const c = crowdAt(i, t);
        const hit = solids.find((b) => inside(b, c.x, c.z, BODY));
        if (hit) bad.push(`walker ${i} at (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) in box at ${hit.pos.join(',')}`);
        if (!ground.some((g) => inside(g, c.x, c.z, -BODY))) bad.push(`walker ${i} off the ground at (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`);
        if (bad.length > 5) return;
      }
    });
    expect(bad).toEqual([]);
  });

  it('keep clear of the parcels waiting with their senders', () => {
    const slots = level.npcs.flatMap((n) => n.handoff ?? []);
    let closest = Infinity;
    for (let i = 0; i < crowdDefs.length; i++) {
      for (let t = 0; t < 400; t += 0.1) {
        const c = crowdAt(i, t);
        for (const h of slots) closest = Math.min(closest, Math.hypot(c.x - h[0], c.z - h[2]));
      }
    }
    expect(closest).toBeGreaterThan(BODY + 0.3);
  });
});

describe('play test 2: doorsteps', () => {
  const doorsteps = (town.colliders as { pos: number[]; size: number[]; step?: boolean }[]).filter((c) => c.step);

  it('every building has a landing and a step in front of its door, low enough to walk up', () => {
    const buildings = (town.props as { type: string }[]).filter((p) => /house|cafe|post_office|clock_tower|net_loft|smokehouse|chapel/.test(p.type));
    expect(doorsteps.length).toBe(buildings.length * 2);
    for (const s of doorsteps) expect(s.pos[1]! + s.size[1]! / 2 - (s.pos[1]! - s.size[1]! / 2)).toBeLessThanOrEqual(0.5);
  });

  it('a courier walking at a door climbs onto the doorstep instead of passing through it', async () => {
    const w = await createWorld(3, 1, { plan: planDay({ seed: 3, players: 1 }) });
    // The house at (-42, -18) faces +z: its plinth ends at z -14.85, the landing at -14.35, the step at -13.85.
    teleportPlayer(w, 0, { x: -42, y: CAPSULE_CENTER_Y + 0.05, z: -10.5 });
    let top = 0;
    for (let i = 0; i < 150; i++) {
      tickAs(w, 0, { moveZ: -1 });
      top = Math.max(top, w.state.players[0]!.pos.y - CAPSULE_CENTER_Y);
    }
    const p = w.state.players[0]!.pos;
    expect(p.z).toBeGreaterThan(-14.85 - 0.05); // stopped by the house, not inside it
    expect(p.z).toBeLessThan(-13.85); // and up on the landing
    expect(top).toBeGreaterThan(0.4);
    expect(p.y - CAPSULE_CENTER_Y).toBeGreaterThan(0.4);
  });
});
