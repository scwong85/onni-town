/** Play test after M29 step 5: "the stairs are really difficult to get up". Unseen ramps up each flight (sim/stairs.ts). */
import { beforeAll, describe, expect, it } from 'vitest';
import { level, type Box } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { planDay } from '../src/sim/dayplan';
import { findRamps } from '../src/sim/stairs';
import { createWorld, setCourier, teleportPlayer, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const step = (x: number, top: number, run = 0.6): Box => ({ pos: [x, top / 2, 0], size: [run, top, 4], color: '#000' });

describe('stairs: a ramp up each flight', () => {
  it('finds a flight of 3+ even steps either way along x or z, and nothing in a lone step or a wall', () => {
    const flight = [0.3, 0.6, 0.9, 1.2].map((t, i) => step(i * 0.6, t));
    const [r] = findRamps(flight);
    expect(findRamps(flight)).toHaveLength(1);
    expect(r!.axis).toBe('x');
    expect(r!.tilt).toBeCloseTo(Math.atan(0.5), 5);
    expect(findRamps([...flight].reverse().map((b, i) => ({ ...b, pos: [i * 0.6, b.pos[1], 0] as [number, number, number] })))[0]!.tilt).toBeCloseTo(-Math.atan(0.5), 5);
    const turned = flight.map((b) => ({ ...b, pos: [0, b.pos[1], b.pos[0]] as [number, number, number], size: [4, b.size[1], 0.6] as [number, number, number] }));
    expect(findRamps(turned)[0]!.axis).toBe('z');
    expect(findRamps(flight.slice(0, 2))).toEqual([]); // two steps: a doorstep
    expect(findRamps([step(0, 0.3), step(0.6, 1.5), step(1.2, 2.7)])).toEqual([]); // too tall to be steps
  });

  it('the town\'s flights all get one: the Hill flights, Kaisu\'s steps and the Chinatown stairs', () => {
    const ramps = findRamps(level.boxes);
    for (const [x, z] of [[61.7, -5], [73.7, -30], [83.7, -50], [20.1, -84], [33, -87.1], [191.9, 6]] as const) {
      expect(ramps.some((r) => Math.hypot(r.pos[0] - x, r.pos[2] - z) < 0.6), `${x},${z}`).toBe(true);
    }
  });

  it('the courier walks up and down a Hill flight at near walking pace, never stuck on a riser', async () => {
    const run = { ...newRun(11, { goodwill: true, slots: true }, 'wilma'), day: 2, dawnPick: undefined };
    const plan = planDay(roundPlanOptions(run));
    delete plan.schedule;
    plan.surprises = { happenings: [] };
    const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
    setCourier(w, 0, { courier: 'wilma', stamps: [], skills: [], gear: [] });
    w.state.players[0]!.drafts = [];
    const p = w.state.players[0]!;
    const walk = (x: number, y: number, mx: number) => {
      teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z: -5 });
      for (let i = 0; i < 10; i++) tickAs(w, 0);
      for (let i = 0; i < 1.5 * TICK_RATE; i++) tickAs(w, 0, { moveX: mx, moveZ: 0 });
      return { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y };
    };
    const up = walk(59, 0, 1); // the flight from 60.4 to 64 climbs 1.8 m
    expect(up.y).toBeGreaterThan(1.7);
    expect(up.x).toBeGreaterThan(65); // before the ramp it was still on the steps (about 1.5 m/s)
    const down = walk(65, 1.8, -1);
    expect(down.y).toBeLessThan(0.1);
    expect(down.x).toBeLessThan(59);
  });
});
