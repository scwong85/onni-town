import { beforeAll, describe, expect, it } from 'vitest';
import { level, type Box } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { planDay } from '../src/sim/dayplan';
import { createWorld, petBlocked, RETURNING, setCourier, teleportPlayer, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const box = (pos: [number, number, number], size: [number, number, number]): Box => ({ pos, size, color: '#000' });
// The test island's canal runs along z -36..-22 (its surface is at y -0.4); the Grand Bridge crosses at x -9.25,
// the side footbridges (x +-42) were removed. The island's ground ends at x ±50.
const inCanal = (x: number, z: number) => Math.abs(x) < 50 && z > -36 && z < -22;
// M30: the old heart shortcuts lie across it every day now: Bram's plank (x -34) and Eino's jetty (x 21), 2.4 m wide.
const onCrossing = (x: number) => Math.abs(x + 9.25) <= 4 || Math.abs(x + 34) <= 1.3 || Math.abs(x - 21) <= 1.3;

describe('play test after A7: pets keep out of water and off the terrain', () => {
  it('the canal, the open sea and a deep drop stop a pet; the bank, the bridges and a snow day\'s ice do not', () => {
    expect(petBlocked(level, 20, -18, 0)).toBe(false); // the bank
    expect(petBlocked(level, 20, -29, 0)).toBe(true); // the canal
    expect(petBlocked(level, -9.25, -29, 0)).toBe(false); // the Grand Bridge
    expect(petBlocked(level, 42, -29, 0)).toBe(true); // the side footbridges are gone: that is canal now
    expect(petBlocked({ ...level, boxes: [...level.boxes, ...level.shortcuts.eino_jetty!.boxes] }, 21, -29, 0)).toBe(false); // Eino's jetty
    expect(petBlocked(level, 60, 10, 0)).toBe(true); // past the island's edge: the sea
    const ice = box([0, -0.55, -29], [100, 0.5, 14]);
    expect(petBlocked({ ...level, boxes: [...level.boxes, ice] }, 20, -29, -0.3)).toBe(false); // frozen over
    const terrace = box([20, 1, 10], [4, 2, 4]); // 2 m up: a pet on top won't step off its edge, only off a low one
    expect(petBlocked({ ...level, boxes: [...level.boxes, terrace] }, 23, 10, 2)).toBe(true);
    const ledge = box([20, 0.5, 10], [4, 1, 4]);
    expect(petBlocked({ ...level, boxes: [...level.boxes, ledge] }, 23, 10, 1)).toBe(false);
  });

  it('a pet coming home across the canal never walks into the water, and still gets home', async () => {
    const run = { ...newRun(11, { goodwill: true, slots: true }, 'wilma'), day: 2, dawnPick: undefined };
    const plan = planDay(roundPlanOptions(run));
    delete plan.schedule;
    plan.surprises = { happenings: [] };
    const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
    setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
    teleportPlayer(w, 0, { x: 20, y: CAPSULE_CENTER_Y + 0.05, z: -45 }); // the far bank
    tickAs(w, 0);
    const pet = w.state.pets[0]!;
    pet.errand = RETURNING; pet.pos = { x: 20, y: 0, z: -17 };
    let wet = 0, ticks = 0;
    while (pet.errand === RETURNING && ticks < 20 * TICK_RATE) {
      tickAs(w, 0);
      if (inCanal(pet.pos.x, pet.pos.z) && !onCrossing(pet.pos.x)) wet++;
      ticks++;
    }
    expect(wet).toBe(0);
    expect(pet.errand).toBe(-1); // home at heel
  });
});
