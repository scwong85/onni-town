/**
 * Play test after M23b: Shepherd's herd floated in the sky. Pets at heel took their height from Wilma's feet, so they
 * rose with her whenever she jumped, glided or stood on a roof. Now a pet stands on what is under its own paws.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import type { Level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { createWorld, petGroundY, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

async function wilmaWorld(): Promise<World> {
  const run = { ...newRun(11, { goodwill: true, slots: true }, 'wilma'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'wilma', stamps: ['wilma_signature', 'wilma_sub_b', 'pack_leader', 'kennel', 'herding'], skills: [], gear: [] });
  return w;
}

describe('pets stay on the ground', () => {
  it('petGroundY: the highest surface it can step up to, else the ground; nothing below keeps its height', () => {
    const level = { boxes: [
      { pos: [0, -0.5, 0], size: [20, 1, 20] }, // ground, top at 0
      { pos: [2, 0.2, 0], size: [1, 0.4, 1] }, // a step, top at 0.4
      { pos: [-3, 2, 0], size: [2, 4, 2] }, // a wall, top at 4
    ] } as unknown as Level;
    expect(petGroundY(level, 5, 5, 0)).toBe(0);
    expect(petGroundY(level, 2, 0, 0)).toBeCloseTo(0.4);
    expect(petGroundY(level, -3, 0, 0)).toBe(0); // too tall to step onto: the ground beside it
    expect(petGroundY(level, -3, 0, 4)).toBe(4); // already up there (it hopped back to heel on a roof)
    expect(petGroundY(level, 50, 50, 1.5)).toBe(1.5); // over open water
  });

  it("a Shepherd's herd doesn't rise when Wilma jumps", async () => {
    const w = await wilmaWorld();
    const [x, , z] = w.level.spawn;
    teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z });
    for (let i = 0; i < 2 * TICK_RATE; i++) tickAs(w, 0);
    const pets = w.state.pets.filter((q) => q.owner === 0);
    expect(pets.length).toBeGreaterThan(1);
    const before = Math.max(...pets.map((q) => q.pos.y));
    let herdTop = -Infinity, herTop = -Infinity;
    for (let i = 0; i < TICK_RATE; i++) {
      tickAs(w, 0, { buttons: i < 10 ? Button.JUMP : 0 });
      herTop = Math.max(herTop, w.state.players[0]!.pos.y - CAPSULE_CENTER_Y);
      herdTop = Math.max(herdTop, ...pets.map((q) => q.pos.y));
    }
    expect(herTop).toBeGreaterThan(1); // she was well up
    expect(herdTop).toBeLessThan(before + 0.05); // the herd wasn't
  });

  it('pets stay below when she is lifted onto something high', async () => {
    const w = await wilmaWorld();
    const [x, , z] = w.level.spawn;
    teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z });
    for (let i = 0; i < 2 * TICK_RATE; i++) tickAs(w, 0);
    // Hold her 5 m up (as on a roof) for a few seconds.
    for (let i = 0; i < 3 * TICK_RATE; i++) {
      teleportPlayer(w, 0, { x, y: 5 + CAPSULE_CENTER_Y, z });
      tickAs(w, 0);
    }
    for (const q of w.state.pets.filter((p) => p.owner === 0)) expect(q.pos.y).toBeLessThan(1);
  });
});
