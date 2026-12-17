import { describe, expect, it } from 'vitest';
import { addTrip, assign, emptyPlan, estimate, nextOnPlan, nudge, planStreak, tripCapacity, tripOf, unassign } from '../src/sim/sorting';
import type { Order, TravelModel } from '../src/sim/travel';

const model: TravelModel = { dayLength: 600, flats: [] };
const o = (uid: number, px: number, dx: number): Order => ({ uid, pick: [px, 0], drop: [dx, 0] });

describe('sorting plan', () => {
  it('assigns, respects capacity, spills and unassigns', () => {
    let p = emptyPlan();
    p = assign(p, 1, 0, 2); p = assign(p, 2, 0, 2);
    expect(assign(p, 3, 0, 2)).toEqual(p);
    p = assign(p, 3, 0, 2, true);
    expect(p.trips).toEqual([[1, 2], [3]]);
    expect(tripOf(p, 3)).toBe(1);
    p = unassign(p, 3);
    expect(p.trips).toEqual([[1, 2]]);
    expect(addTrip(p).trips).toHaveLength(2);
    expect(tripCapacity({ bagRoom: 1, petRoom: 1 })).toBe(3);
  });
  it('nudges within a trip only', () => {
    const p = { trips: [[1, 2, 3]] };
    expect(nudge(p, 3, -1).trips[0]).toEqual([1, 3, 2]);
    expect(nudge(p, 1, -1)).toEqual(p);
  });
  it('finds the next order and counts the streak', () => {
    const p = { trips: [[1, 2], [3]] };
    expect(nextOnPlan(p, new Set([1]))).toMatchObject({ uid: 2, trip: 0, place: 1 });
    expect(nextOnPlan(p, new Set([1, 2, 3]))).toBeNull();
    expect(planStreak(p, [1, 2, 3])).toBe(3);
    expect(planStreak(p, [2, 1, 3])).toBe(2);
    expect(planStreak(p, [1, 3, 2])).toBe(1);
  });
  it('estimates each trip later than the last', () => {
    const orders = new Map([o(1, 10, 20), o(2, 30, 40)].map((x) => [x.uid, x]));
    const est = estimate(model, [0, 0], 0, orders, { trips: [[1], [2]] });
    expect(est).toHaveLength(2);
    expect(est[1]!.start).toBe(est[0]!.end);
    expect(est[0]!.stops.map((s) => s.drop)).toEqual([false, true]);
  });
});
