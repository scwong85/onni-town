import { describe, expect, it } from 'vitest';
import { levelFor, planBoxes } from '../src/sim/dayplan';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';
import { dueEntries, scenarioBoxes, type ScenarioPlan } from '../src/sim/scenario';
import { breakables, switchables, teleportPlayer } from '../src/sim/world';
import { level } from '../src/sim/level';
import { makeRig } from './net-helpers';

const DAY = 20; // seconds: a gate at 0.3 opens at 6 s, shuts at 0.8 = 16 s
const gate: ScenarioPlan = {
  id: 'spike',
  gates: [{ id: 'g1', pos: [0, 1, 14], size: [16, 2, 0.4], hidden: true }],
  timeline: [{ at: 0.3, do: 'gate', id: 'g1', open: true }, { at: 0.8, do: 'gate', id: 'g1', open: false }],
};
const at = (x: number, z: number) => ({ x, y: CAPSULE_CENTER_Y + 0.02, z });

describe('M26 S0: timeline helpers', () => {
  it('fires an entry on the first tick that reaches its time, once', () => {
    const t = [{ at: 0, do: 'gate' as const, id: 'a', open: true }, { at: 0.5, do: 'gate' as const, id: 'a', open: false }];
    expect(dueEntries(t, -1, 0, 60, 10).map((e) => e.open)).toEqual([true]);
    expect(dueEntries(t, 0, 299, 60, 10)).toEqual([]);
    expect(dueEntries(t, 299, 300, 60, 10).map((e) => e.open)).toEqual([false]);
    expect(dueEntries(t, 300, 600, 60, 10)).toEqual([]);
  });
  it('adds gates as boxes Bruno cannot barge, and leaves ordinary days alone', () => {
    const plan = { weather: 'clear' as const, event: 'none' as const };
    expect(scenarioBoxes(undefined)).toEqual([]);
    const lv = levelFor({ ...plan, scenario: gate });
    expect(planBoxes({ ...plan, scenario: gate }).filter((b) => b.gate === 'g1')).toHaveLength(1);
    expect(breakables(lv).some((b) => b.gate)).toBe(false);
    expect(switchables(lv).some((b) => b.gate === 'g1')).toBe(true);
    // No scenario: the switchable list is exactly the breakable list (the wire format is unchanged).
    expect(switchables(level).map((b) => b.breakable)).toEqual(breakables(level).map((b) => b.breakable));
  });
});

describe('M26 S0: a timed gate on the host and on a predicting guest (150 ms each way)', () => {
  it('blocks both until it opens, lets them through, and shuts again behind the time', async () => {
    const rig = await makeRig({ latencyMs: 150, jitterMs: 30, seed: 5, orderedUnreliable: true }, { dayLength: DAY, started: false });
    const world = rig.host.world;
    rig.host.start({ plan: { ...world.state.plan, scenario: gate } });
    rig.run(1);
    teleportPlayer(world, 0, at(-3, 10));
    teleportPlayer(world, 1, at(3, 10));
    rig.run(0.5);
    const walk = { moveZ: 1 };
    rig.hostPad = () => walk; rig.guestPads[0] = () => walk;
    const guestZ = () => rig.views.at(-1)!.get(1)!.z;
    const hostZ = (id: number) => world.state.players[id]!.pos.z;

    // Before 6 s: the wall holds both (centre can't pass 14 - 0.2 - capsule radius 0.4 = 13.4).
    rig.run(3.5);
    expect(world.state.tick / 60).toBeLessThan(6);
    expect(hostZ(0)).toBeLessThan(13.5); expect(hostZ(1)).toBeLessThan(13.5);
    expect(guestZ()).toBeLessThan(13.6);
    expect(world.state.broken.g1).toBeUndefined();
    const predicted = () => [...((rig.guests[0] as unknown as { predictor: { broken: Set<string> } }).predictor.broken)];
    expect(predicted()).not.toContain('g1');

    // After it opens (6 s) they walk through, and the guest's predicted collider agrees with the host's.
    rig.run(3);
    expect(world.state.broken.g1).toBe(-1);
    rig.run(2);
    expect(predicted()).toContain('g1'); // the guest's own physics switched the collider off
    expect(hostZ(0)).toBeGreaterThan(15); expect(hostZ(1)).toBeGreaterThan(15);
    expect(guestZ()).toBeGreaterThan(15);
    // Stopped, the guest's predicted position and the host's agree (while walking the host lags by the latency).
    rig.hostPad = () => ({}); rig.guestPads[0] = () => ({});
    rig.run(1.5);
    expect(Math.abs(guestZ() - hostZ(1))).toBeLessThan(0.3);
    expect(world.state.events.some((e) => e.type === 'scenario' && e.id === 'g1' && e.open)).toBe(true);

    // After 16 s it is solid again: walking back is blocked on both sides of the line.
    rig.run(5);
    expect(world.state.broken.g1).toBeUndefined();
    teleportPlayer(world, 0, at(-3, 17));
    teleportPlayer(world, 1, at(3, 17));
    rig.run(0.5);
    const back = { moveZ: -1 };
    rig.hostPad = () => back; rig.guestPads[0] = () => back;
    rig.run(3);
    expect(hostZ(0)).toBeGreaterThan(14.4); expect(hostZ(1)).toBeGreaterThan(14.4);
    expect(guestZ()).toBeGreaterThan(14.3);
  });

  it('does not shut a gate on someone standing in it, and shuts once they step out', async () => {
    const rig = await makeRig({ latencyMs: 0, jitterMs: 0, seed: 1 }, { dayLength: DAY, started: false, guests: 0 });
    const world = rig.host.world;
    rig.host.start({ plan: { ...world.state.plan, scenario: gate } });
    rig.run(7); // past 6 s: open
    expect(world.state.broken.g1).toBe(-1);
    teleportPlayer(world, 0, at(0, 14)); // standing in the open gate
    rig.run(10); // past 16 s: due to shut, but the courier is standing in it
    expect(world.state.broken.g1).toBeDefined();
    teleportPlayer(world, 0, at(0, 18));
    rig.run(0.5);
    expect(world.state.broken.g1).toBeUndefined();
  });
});
