import { describe, expect, it } from 'vitest';
import { movementMods } from '../src/sim/carry';
import { CLEAR_ENV, envFor, isKiteDay, KITE_UPDRAFTS, KITES, planDay } from '../src/sim/dayplan';
import { getCard, newRun, roundPlanOptions, turfOf, type DayCard, type RunState } from '../src/sim/round';
import { roundPerks } from '../src/sim/stamps';

const run = (courier: string, o: Partial<RunState> = {}): RunState => ({ ...newRun(11, { goodwill: true, slots: true }, courier), day: 2, card: 'kite_hill', ...o });

describe('M24: Kite Hill', () => {
  const plan = planDay(roundPlanOptions(run('siri')));

  it('is a gale kite day: turf for Kai and Siri, tough for Ronja and Wilma', () => {
    const c = getCard('kite_hill') as DayCard;
    expect(isKiteDay(plan)).toBe(true);
    expect(plan.weather).toBe('gale');
    expect(['kai', 'siri'].map((id) => turfOf(c, id))).toEqual(['turf', 'turf']);
    expect(['ronja', 'wilma'].map((id) => turfOf(c, id))).toEqual(['tough', 'tough']);
  });

  it('the gale blows harder than a plain gale day, the same every time', () => {
    const plain = planDay(roundPlanOptions(run('siri', { card: 'storm_harbour' })));
    expect(Math.hypot(plan.wind.x, plan.wind.z)).toBeCloseTo(Math.hypot(plain.wind.x, plain.wind.z) * KITES.windMul);
    expect(planDay(roundPlanOptions(run('siri'))).wind).toEqual(plan.wind);
  });

  it('small parcels catch more wind; the updrafts are in the env only on a kite day', () => {
    const env = envFor(plan);
    expect(env.lightWind).toBe(KITES.lightWind);
    expect(env.updrafts).toHaveLength(KITE_UPDRAFTS.length);
    expect(envFor(planDay(roundPlanOptions(run('siri', { card: 'storm_harbour' })))).updrafts).toBeUndefined();
  });

  it('rising air lifts any glider in it, but not a courier who cannot glide', () => {
    const z = KITE_UPDRAFTS[0]!;
    const me = { id: 0, pos: { x: z.pos[0], y: z.pos[1], z: z.pos[2] } };
    const env = { ...CLEAR_ENV, updrafts: [...KITE_UPDRAFTS] };
    const siri = roundPerks('siri', [], []);
    expect(movementMods(me, [{ ...me, boosting: false }], [], siri, env).gustLift).toBe(KITES.updraftLift);
    expect(movementMods(me, [{ ...me, boosting: false }], [], siri, CLEAR_ENV).gustLift).toBe(0);
    const away = { id: 0, pos: { x: 0, y: 2, z: 0 } };
    expect(movementMods(away, [{ ...away, boosting: false }], [], siri, env).gustLift).toBe(0);
    expect(movementMods(me, [{ ...me, boosting: false }], [], { ...siri, canGlide: 0 }, env).gustLift).toBe(0);
  });
});
