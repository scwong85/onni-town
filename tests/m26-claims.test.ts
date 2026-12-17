import { describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { dayOutcome } from '../src/sim/round';
import { bestPlanStreak, claimsOf, cleanTrips, planBonus } from '../src/sim/sorting';
import { PROTOCOL_VERSION } from '../src/net/protocol';
import { makeRig } from './net-helpers';

describe('M26 S5c: plan streak and bonus', () => {
  const P = { trips: [[0, 1, 2], [3, 4]] };
  it('the best streak is the longest run in plan order, and it pays a little from 3', () => {
    expect(bestPlanStreak(P, [0, 1, 2, 3, 4])).toBe(5);
    expect(bestPlanStreak(P, [0, 1, 3, 2, 4])).toBe(2);
    expect(bestPlanStreak(P, [])).toBe(0);
    expect([0, 2, 3, 4, 6, 9].map(planBonus)).toEqual([0, 0, 2, 3, 5, 5]);
  });

  it('dayOutcome adds the bonus for the courier whose plan it was, and shows the streak', () => {
    const plan = planDay({ seed: 7, players: 1, scenario: 'tide_table' });
    const rec = (uid: number, playerId = 0) => ({ playerId, parcelUid: uid, warmth: 0, tip: 0, stars: 2 });
    const base = { deliveries: [rec(0), rec(1), rec(2), rec(3)], parcels: plan.parcels.map((q, i) => ({ ...q, uid: i, delivered: i < 4, condition: 1 })), plan, events: [] };
    const without = dayOutcome(base, 0);
    const withPlan = dayOutcome({ ...base, plans: { 0: [[0, 1, 2, 3]] } }, 0);
    expect(withPlan.planStreak).toBe(4);
    expect(withPlan.warmth - without.warmth).toBe(planBonus(4));
    // Someone else's plan does not pay this courier.
    expect(dayOutcome({ ...base, plans: { 1: [[0, 1, 2, 3]] } }, 0).warmth).toBe(without.warmth);
    // An ordinary day ignores plans.
    expect(dayOutcome({ ...base, plan: planDay({ seed: 7, players: 1 }), plans: { 0: [[0, 1, 2, 3]] } }, 0).planStreak).toBeUndefined();
  });

  it('cleanTrips keeps whole, distinct, in-range numbers only', () => {
    expect(cleanTrips([[0, 1, 1, 99, -1, 2.5, 'x'], 'no', [1, 3]], 10)).toEqual([[0, 1], [3]]);
    expect(cleanTrips('nope', 10)).toEqual([]);
    expect(cleanTrips(Array.from({ length: 20 }, (_, i) => [i]), 99)).toHaveLength(8);
  });

  it('claimsOf lists what the others have planned, first claim wins, and leaves yourself out', () => {
    const m = claimsOf({ 0: [[0, 1]], 1: [[1, 2]], 2: [[2]] }, 1);
    expect([...m]).toEqual([[0, 0], [1, 0], [2, 2]]);
  });
});

const DAY = 30;
const LINK = { latencyMs: 100, jitterMs: 20, seed: 7, orderedUnreliable: true } as const;

describe('M26 S5c: shared plans between two couriers', () => {
  it('speaks protocol 31', () => { expect(PROTOCOL_VERSION).toBe(31); });

  it("each courier sees the other's claims; a plan is fixed after that courier's first delivery", async () => {
    const rig = await makeRig(LINK, { dayLength: DAY, started: false });
    const plan = planDay({ seed: 7, players: 2, scenario: 'tide_table' });
    rig.host.start({ plan });
    rig.run(1);
    const guest = rig.guests[0]!, host = rig.host, world = host.world;
    guest.submitPlan([[0, 1], [2]]);
    host.submitPlan([[3, 4, 99]]); // 99 is not an order of the day and is dropped
    rig.run(1);
    expect(world.state.plans).toEqual({ 1: [[0, 1], [2]], 0: [[3, 4]] });
    expect(guest.view(1).state.plans).toEqual({ 1: [[0, 1], [2]], 0: [[3, 4]] });
    expect(host.view(1).state.plans?.[1]).toEqual([[0, 1], [2]]);
    // The guest changes their mind: fine, until they have delivered something.
    guest.submitPlan([[2, 1, 0]]);
    rig.run(1);
    expect(world.state.plans[1]).toEqual([[2, 1, 0]]);
    world.state.deliveries.push({ parcelUid: 2, npcId: 'x', stars: 2, warmth: 1, tip: 0, golden: false, defId: 'cake', urgentBonus: false, forPlayer: 1, tick: world.state.tick, playerId: 1 });
    guest.submitPlan([[0, 1, 2]]);
    rig.run(1);
    expect(world.state.plans[1]).toEqual([[2, 1, 0]]);
    // The other courier is not locked by it.
    host.submitPlan([[4, 3]]);
    rig.run(1);
    expect(guest.view(1).state.plans?.[0]).toEqual([[4, 3]]);
  });

  it("the host's own plan reaches the guest", async () => {
    const rig = await makeRig(LINK, { dayLength: DAY, started: false });
    const plan = planDay({ seed: 7, players: 2, scenario: 'blackout' });
    rig.host.start({ plan });
    rig.run(1);
    rig.host.submitPlan([[0, 1]]);
    rig.run(1);
    expect(rig.guests[0]!.view(1).state.plans?.[0]).toEqual([[0, 1]]);
  });
});
