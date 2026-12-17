import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { canSee, darkLamps, isLit, lampsOf, LIGHT } from '../src/sim/light';
import { Button } from '../src/sim/input';
import { initPhysics, CAPSULE_CENTER_Y } from '../src/sim/physics';
import { createWorld, teleportPlayer, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const DAY = 100;
const world = async (seed = 4) => {
  const plan = planDay({ seed, players: 1, scenario: 'blackout' });
  return { plan, w: await createWorld(seed, 1, { plan, dayLength: DAY }) };
};
const toTick = (w: Awaited<ReturnType<typeof world>>['w'], frac: number) => { while (w.state.tick < frac * DAY * TICK_RATE) tickAs(w, 0); };

describe('M26 S4: Blackout', () => {
  it('stays in Old Town, with every street lamp in town as a gate, all lit at dawn', async () => {
    const { plan, w } = await world();
    const sc = plan.scenario!;
    expect(sc.gates.filter((g) => g.lamp)).toHaveLength(48);
    expect(plan.parcels.slice(0, sc.total).every((q) => q.spawn[2]! < -40)).toBe(true);
    tickAs(w, 0);
    expect(lampsOf(sc, w.state.broken).every((l) => l.lit)).toBe(true);
  });

  it('the lamps go out in three waves', async () => {
    const { plan, w } = await world();
    const sc = plan.scenario!;
    const goes = new Set(sc.timeline.filter((e) => e.label === 'lamp' && !e.open).map((e) => e.id)).size;
    expect(goes).toBeGreaterThan(20);
    expect(goes).toBeLessThan(48); // some lamps never go out
    toTick(w, 0.3);
    const a = darkLamps(sc, w.state.broken).length;
    toTick(w, 0.5);
    const b = darkLamps(sc, w.state.broken).length;
    toTick(w, 0.7);
    const c = darkLamps(sc, w.state.broken).length;
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(c).toBe(goes);
  });

  it('Interact at a dark lamp lights it, and it stays lit until its next scheduled wave', async () => {
    const { plan, w } = await world();
    const sc = plan.scenario!;
    toTick(w, 0.7);
    const out0 = darkLamps(sc, w.state.broken).length;
    const lamp = darkLamps(sc, w.state.broken)[0]!;
    teleportPlayer(w, 0, { x: lamp.x + 1, y: CAPSULE_CENTER_Y + 0.05, z: lamp.z });
    for (let i = 0; i < 5; i++) tickAs(w, 0);
    tickAs(w, 0, { buttons: Button.INTERACT });
    tickAs(w, 0);
    expect(darkLamps(sc, w.state.broken).some((l) => l.id === lamp.id)).toBe(false);
    expect(w.state.events.some((e) => e.type === 'scenario' && e.label === 'lamp' && e.id === lamp.id && e.open)).toBe(true);
    for (let i = 0; i < 3 * TICK_RATE; i++) tickAs(w, 0);
    expect(darkLamps(sc, w.state.broken)).toHaveLength(out0 - 1);
  });

  it('light rules: far doors are hidden in the dark, near ones and lit ones are not', async () => {
    const { plan, w } = await world();
    const sc = plan.scenario!;
    toTick(w, 0.7);
    const dark = lampsOf(sc, w.state.broken).map((l) => ({ ...l, lit: false }));
    const me = { x: dark[0]!.x, z: dark[0]!.z };
    expect(isLit(dark, me.x, me.z)).toBe(false);
    expect(canSee(dark, me, { x: me.x + LIGHT.sight - 1, z: me.z })).toBe(true);
    expect(canSee(dark, me, { x: me.x + LIGHT.sight + 5, z: me.z })).toBe(false);
    const lit = dark.map((l, i) => (i === 1 ? { ...l, lit: true } : l));
    expect(canSee(lit, me, { x: lit[1]!.x + 2, z: lit[1]!.z })).toBe(true);
    expect(isLit([], 0, 0)).toBe(true); // a day without lamps is never dark
  });

  it('a pet out ahead is a scout: what is near it can be seen even when it is far from you', async () => {
    const { plan, w } = await world();
    toTick(w, 0.7);
    const dark = lampsOf(plan.scenario!, w.state.broken).map((l) => ({ ...l, lit: false }));
    const me = { x: dark[0]!.x, z: dark[0]!.z }, door = { x: me.x + LIGHT.sight + 8, z: me.z };
    expect(canSee(dark, me, door)).toBe(false);
    expect(canSee(dark, me, door, [{ x: door.x - 3, z: door.z }])).toBe(true);
    expect(canSee(dark, me, door, [{ x: me.x, z: me.z }])).toBe(false);
  });

  it('a parcel lying by a dark lamp does not stop you relighting it', async () => {
    const { plan, w } = await world();
    toTick(w, 0.7);
    const lamp = darkLamps(plan.scenario!, w.state.broken)[0]!;
    const q = w.state.parcels[0]!;
    q.holder = null; q.holder2 = null; q.withSender = false; q.pos = { x: lamp.x + 0.6, y: 0.2, z: lamp.z };
    teleportPlayer(w, 0, { x: lamp.x + 1, y: CAPSULE_CENTER_Y + 0.02, z: lamp.z });
    for (let i = 0; i < 20; i++) tickAs(w, 0);
    const before = darkLamps(plan.scenario!, w.state.broken).length;
    tickAs(w, 0, { buttons: Button.INTERACT }); for (let i = 0; i < 20; i++) tickAs(w, 0);
    expect(darkLamps(plan.scenario!, w.state.broken).length).toBe(before - 1);
    expect(q.holder).toBeNull(); // the first press was the lamp; the next one takes the parcel
    tickAs(w, 0, { buttons: Button.INTERACT }); for (let i = 0; i < 20; i++) tickAs(w, 0);
    expect(q.holder).toBe(0);
  });
});
