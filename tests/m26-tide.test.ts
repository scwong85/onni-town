import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { initPhysics, CAPSULE_CENTER_Y } from '../src/sim/physics';
import { spansOf } from '../src/sim/scenario';
import { createWorld, teleportPlayer, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const DAY = 100;
const world = async (seed = 4) => {
  const plan = planDay({ seed, players: 1, scenario: 'tide_table' });
  return { plan, w: await createWorld(seed, 1, { plan, dayLength: DAY }) };
};
const toTick = (w: Awaited<ReturnType<typeof world>>['w'], frac: number) => { while (w.state.tick < frac * DAY * TICK_RATE) tickAs(w, 0); };

describe('M26 S2: Tide Table flats', () => {
  it('has one low-water window in the middle of the day, the same for both flats', async () => {
    const { plan } = await world();
    const win = spansOf(plan.scenario!.timeline, 'tide');
    expect(win).toHaveLength(1);
    expect(win[0]![0]).toBeGreaterThan(0.25); expect(win[0]![1]).toBeLessThan(0.6); expect(win[0]![1] - win[0]![0]).toBeGreaterThan(0.2);
  });

  it('at high water the canal swallows a courier; at low water the flats carry them across to the far bank', async () => {
    const { plan, w } = await world();
    const [open, close] = spansOf(plan.scenario!.timeline, 'tide')[0]!;
    // Before low water: walking into the canal at the east flats is a fall (the courier is put back on the bank).
    teleportPlayer(w, 0, { x: 28, y: CAPSULE_CENTER_Y + 0.05, z: -20 });
    for (let i = 0; i < 10; i++) tickAs(w, 0);
    let minY = 9;
    for (let i = 0; i < 4 * TICK_RATE; i++) { tickAs(w, 0, { moveZ: -1 }); minY = Math.min(minY, w.state.players[0]!.pos.y); }
    expect(minY).toBeLessThan(-1);
    // During low water they walk across and stand on the Old Town bank.
    toTick(w, open + 0.02);
    teleportPlayer(w, 0, { x: 28, y: CAPSULE_CENTER_Y + 0.05, z: -20 });
    for (let i = 0; i < 10; i++) tickAs(w, 0);
    for (let i = 0; i < 4 * TICK_RATE; i++) tickAs(w, 0, { moveZ: -1 });
    const p = w.state.players[0]!.pos;
    expect(p.z).toBeLessThan(-38);
    expect(p.y).toBeGreaterThan(-0.5);
    expect(close).toBeGreaterThan(open);
  });
});

import { level } from '../src/sim/level';
import { BRIDGE_X, CANAL, nearestFirst, ordersOf, planTrips, travelModel } from '../src/sim/travel';

const home = (id: string): [number, number] | undefined => { const n = level.npcs.find((q) => q.id === id); return n ? [n.pos[0], n.pos[2]] : undefined; };
const SEEDS = Array.from({ length: 20 }, (_, i) => 100 + i * 7);
const START: [number, number] = [0, -5];

describe('M26 S2: does planning beat nearest-first? (an ideal-bot model, 20 seeds)', () => {
  const rows = SEEDS.map((seed) => {
    const plan = planDay({ seed, players: 1, scenario: 'tide_table' });
    const m = travelModel(plan.scenario, 300);
    const orders = ordersOf(plan, home);
    const need = plan.scenario!.objective!.ratings.map((r) => Math.ceil(r * orders.length - 1e-9));
    return { seed, total: orders.length, naive: nearestFirst(m, START, orders).delivered, plan: planTrips(m, START, orders).delivered, need };
  });

  it('the model\'s bridge is the level\'s bridge, and its canal is the level\'s canal', () => {
    expect(level.boxes.some((b) => b.pos[0] === BRIDGE_X && b.mat === 'stone' && b.pos[2] === (CANAL.z0 + CANAL.z1) / 2)).toBe(true);
    expect(level.boxes.some((b) => b.size[0] > 90 && Math.abs(b.pos[2] - CANAL.z1) < 0.5)).toBe(true);
  });

  it('every seed is solvable: the planner reaches Silver on all of them, and Gold on most', () => {
    for (const r of rows) expect(r.plan, `seed ${r.seed}`).toBeGreaterThanOrEqual(r.need[1]!);
    expect(rows.filter((r) => r.plan >= r.need[2]!).length).toBeGreaterThanOrEqual(16);
  });

  it('planning matters: never worse than nearest-first, better on most seeds, a clear margin on average', () => {
    for (const r of rows) expect(r.plan, `seed ${r.seed}`).toBeGreaterThanOrEqual(r.naive);
    expect(rows.filter((r) => r.plan > r.naive).length).toBeGreaterThanOrEqual(15);
    const mean = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
    expect(mean((r) => r.plan) - mean((r) => r.naive)).toBeGreaterThanOrEqual(1.25);
    // Nearest-first does not reach Gold on most seeds: Gold is for the courier who plays the tide.
    expect(rows.filter((r) => r.naive >= r.need[2]!).length).toBeLessThanOrEqual(8);
  });

  it('is deterministic: the same seed gives the same plan', () => {
    const a = planDay({ seed: 100, players: 1, scenario: 'tide_table' }), b = planDay({ seed: 100, players: 1, scenario: 'tide_table' });
    expect(a).toEqual(b);
  });
});
