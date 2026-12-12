import { describe, expect, it } from 'vitest';
import { movementMods } from '../src/sim/carry';
import { parcelDefs } from '../src/sim/content';
import { crowdAt, crowdCount, crowdDefs, crowdLive, crowdPush, iceCrowdDefs, marketCrowdDefs } from '../src/sim/crowd';
import { crowdDayOf, envFor, planDay, THIN_ICE, THIN_ICE_ZONES } from '../src/sim/dayplan';
import { getCard, newRun, roundPlanOptions, turfOf, type DayCard, type RunState } from '../src/sim/round';
import { roundPerks } from '../src/sim/stamps';

const run = (courier: string, o: Partial<RunState> = {}): RunState => ({ ...newRun(11, { goodwill: true, slots: true }, courier), day: 2, card: 'ice_fair', ...o });

describe('M24: the Ice Fair', () => {
  const plan = planDay(roundPlanOptions(run('ronja')));

  it('is a snow day with its own crowd: turf for Ronja and Bruno, tough for Wilma', () => {
    const c = getCard('ice_fair') as DayCard;
    expect(plan.weather).toBe('snow');
    expect(crowdDayOf(plan)).toBe('ice');
    expect(['ronja', 'bruno', 'wilma'].map((id) => turfOf(c, id))).toEqual(['turf', 'turf', 'tough']);
    const env = envFor(plan);
    expect(env.crowd).toBe('ice');
    expect(env.thinIce).toHaveLength(THIN_ICE_ZONES.length);
  });

  it('skaters circle the canal on the ice, out only on an Ice Fair day', () => {
    expect(iceCrowdDefs.length).toBeGreaterThan(10);
    expect(crowdCount('ice')).toBe(crowdDefs.length + iceCrowdDefs.length);
    const live = crowdLive('ice');
    expect(live.some((i) => i >= crowdDefs.length && i < crowdDefs.length + marketCrowdDefs.length)).toBe(false);
    const i = crowdDefs.length + marketCrowdDefs.length; // the first skater
    expect(live).toContain(i);
    const c = crowdAt(i, 30);
    expect(Math.abs(c.z + 29)).toBeLessThan(5); // on the canal
    // A courier on the ice next to a skater is nudged aside only on an Ice Fair day.
    const at = { x: c.x + 0.3, y: 0.62, z: c.z };
    expect(Math.hypot(crowdPush(at, 30, [], 'ice').x, crowdPush(at, 30, [], 'ice').z)).toBeGreaterThan(Math.hypot(crowdPush(at, 30).x, crowdPush(at, 30).z));
  });

  it('thin ice slows and slides a heavy carrier; light hands cross it as usual', () => {
    const k = roundPerks('ronja', [], []);
    const env = envFor(plan);
    const z = THIN_ICE_ZONES[0]!;
    const me = { id: 0, pos: { x: z.pos[0], y: z.pos[1] + 0.9, z: z.pos[2] } };
    const heavy = parcelDefs.find((d) => d.traits.includes('heavy') && d.size !== 'duo')!.id;
    const held = [{ defId: heavy, holder: 0, holder2: null, delivered: false }];
    const off = { id: 0, pos: { x: 0, y: 1, z: -29 } };
    const onThin = movementMods(me, [{ ...me, boosting: false }], held, k, env);
    const offThin = movementMods(off, [{ ...off, boosting: false }], held, k, env);
    expect(onThin.speedMul).toBeCloseTo(offThin.speedMul * THIN_ICE.speed);
    expect(onThin.grip).toBe(THIN_ICE.grip);
    const empty = movementMods(me, [{ ...me, boosting: false }], [], k, env);
    expect(empty.grip).toBe(env.grip);
  });
});
