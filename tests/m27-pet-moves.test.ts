import { beforeAll, describe, expect, it } from 'vitest';
import { level, type Box } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { planDay } from '../src/sim/dayplan';
import { findPetPath, petCanWalk } from '../src/sim/petpath';
import { createWorld, HEEL, petBlocked, RETURNING, setCourier, teleportPlayer, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const box = (pos: [number, number, number], size: [number, number, number]): Box => ({ pos, size, color: '#000' });

describe('M27: pets find their way', () => {
  it('a clear line is one step; a wall in the way gives a route round it that never goes through it', () => {
    expect(findPetPath(level, { x: 20, z: 5 }, 0, { x: 20, z: 15 })).toEqual([{ x: 20, z: 15 }]);
    const wall = box([20, 1.5, 10], [12, 3, 1]); // a 12 m wall between (20, 5) and (20, 15)
    const lv = { ...level, boxes: [...level.boxes, wall] };
    expect(petCanWalk(lv, { x: 20, z: 5 }, 0, { x: 20, z: 15 })).toBe(false);
    const route = findPetPath(lv, { x: 20, z: 5 }, 0, { x: 20, z: 15 })!;
    expect(route.length).toBeGreaterThan(1);
    const end = route[route.length - 1]!;
    expect(Math.hypot(end.x - 20, end.z - 15)).toBeLessThan(1.3);
    // Every leg of the route is walkable, and none of its corners is in the wall.
    let at = { x: 20, z: 5 };
    for (const p of route) {
      expect(petBlocked(lv, p.x, p.z, 0)).toBe(false);
      expect(petCanWalk(lv, at, 0, p)).toBe(true);
      at = p;
    }
  });

  it('a goal already within reach behind a thin wall gives a one-step route, not a crash', () => {
    const wall = box([20, 1.5, 10], [12, 3, 0.2]);
    const lv = { ...level, boxes: [...level.boxes, wall] };
    expect(petCanWalk(lv, { x: 20, z: 9.6 }, 0, { x: 20, z: 10.4 })).toBe(false);
    expect(findPetPath(lv, { x: 20, z: 9.6 }, 0, { x: 20, z: 10.4 })).toEqual([{ x: 20, z: 10.4 }]);
  });

  it('across the canal it plans a route over the Grand Bridge', () => {
    const route = findPetPath(level, { x: 20, z: -17 }, 0, { x: 20, z: -45 })!;
    expect(route).not.toBeNull();
    expect(route.some((p) => Math.abs(p.x + 9.25) < 3)).toBe(true);
  });
});

async function day() {
  const run = { ...newRun(11, { goodwill: true, slots: true }, 'wilma'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
  return w;
}

describe('M27: pets walk smoothly', () => {
  it('a pet coming home over the canal walks the whole way: it never has to hop', async () => {
    const w = await day();
    teleportPlayer(w, 0, { x: 20, y: CAPSULE_CENTER_Y + 0.05, z: -45 });
    tickAs(w, 0);
    const pet = w.state.pets[0]!;
    pet.errand = RETURNING; pet.pos = { x: 20, y: 0, z: -17 };
    let hops = 0, ticks = 0, last = { ...pet.pos };
    while (pet.errand === RETURNING && ticks < 30 * TICK_RATE) {
      tickAs(w, 0);
      if (Math.hypot(pet.pos.x - last.x, pet.pos.z - last.z) > 1) hops++;
      last = { ...pet.pos };
      ticks++;
    }
    expect(pet.errand).toBe(-1);
    expect(hops).toBe(0);
  });

  it('at heel, a courier turning round and walking on gives no sudden starts, stops or about-turns', async () => {
    const w = await day();
    teleportPlayer(w, 0, { x: 25, y: CAPSULE_CENTER_Y + 0.05, z: 0 }); // open grass east of the square
    const pet = w.state.pets[0]!;
    pet.pos = { x: 25, y: 0, z: -1.6 };
    // Walk on, turn about, walk back, stand, turn a little, then zigzag.
    const plan: [number, number, number][] = [[0, 1, 2], [0, -1, 2], [0, 0, 1], [0.3, 0.1, 0.3], [1, 1, 1], [-1, 1, 1], [1, 1, 1]];
    let prev = 0, jumps = 0, flips = 0, pv = { x: 0, z: 0 };
    const dt = 1 / TICK_RATE;
    for (const [mx, mz, secs] of plan) {
      const n = Math.hypot(mx, mz) || 1;
      for (let i = 0; i < secs * TICK_RATE; i++) {
        tickAs(w, 0, { moveX: mx / n * Math.min(1, Math.hypot(mx, mz)), moveZ: mz / n * Math.min(1, Math.hypot(mx, mz)) });
        if (pet.errand !== -1 || pet.fetching >= 0) continue;
        const v = Math.hypot(pet.vel.x, pet.vel.z);
        if (Math.abs(v - prev) > HEEL.brake * dt + 0.05) jumps++;
        if (v > 0.5 && Math.hypot(pv.x, pv.z) > 0.5 && pet.vel.x * pv.x + pet.vel.z * pv.z < 0) flips++;
        prev = v; pv = { x: pet.vel.x, z: pet.vel.z };
      }
    }
    expect(jumps).toBe(0);
    expect(flips).toBe(0);
  });
});
