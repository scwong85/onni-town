import { describe, expect, it } from 'vitest';
import { districtAt } from '../src/sim/level';
import { getNpcDef } from '../src/sim/content';
import { planDay, starterDay, EARLY_DAYS, type RoundDay } from '../src/sim/dayplan';
import { cardChoices, newRun, roundDay, roundPlanOptions, type RunState } from '../src/sim/round';

const runAs = (courier: string, seed: number, day: number): RunState => ({ ...newRun(seed, { goodwill: true, slots: true }, courier), day, dawnPick: undefined });
const REGIONS = ['fogpoint', 'skerries', 'fell'];

describe('early days keep to two neighbouring districts', () => {
  it('days 1 and 2: every parcel is for, and starts in, the Harbour or one neighbour (seeds × couriers)', () => {
    for (const courier of ['ronja', 'kai', 'siri', 'bruno', 'wilma']) for (let seed = 1; seed <= 12; seed++) for (const day of [1, 2]) {
      const run = runAs(courier, seed, day);
      const plan = planDay(roundPlanOptions(run, ['coast_road', 'ferry_line', 'pass_road', 'ferry_pier']));
      const limit = plan.round!.limit!;
      expect(limit, `${courier} ${seed} d${day}`).toHaveLength(2);
      expect(limit[0]).toBe('harbour');
      expect(plan.round!.focus).toEqual(limit);
      for (const q of [...Object.values(plan.parcels), ...(plan.stream ?? [])]) {
        expect(limit, `${q.defId} for ${q.recipientId}`).toContain(getNpcDef(q.recipientId).district);
        if (q.spawn && !q.senderId) expect(limit).toContain(districtAt(q.spawn[0]!, q.spawn[2]!));
      }
    }
  });

  it('day 3 and later are not limited', () => {
    for (const day of [3, 4, 5]) expect(planDay(roundPlanOptions(runAs('ronja', 3, day))).round!.limit).toBeUndefined();
    expect(EARLY_DAYS).toBe(2);
  });

  it('the partner is a district next to the Harbour that the courier can reach, from the day card', () => {
    const R = { focus: ['cliffs', 'hill'], unreachable: ['cliffs'] } as unknown as RoundDay;
    expect(starterDay(R, ['harbour', 'oldtown', 'hill', 'cliffs']).limit).toEqual(['harbour', 'hill']);
    // A card about a faraway region still starts near the Harbour.
    expect(starterDay({ focus: ['fogpoint'] } as unknown as RoundDay, ['harbour', 'oldtown', 'hill']).limit).toEqual(['harbour', 'oldtown']);
  });

  it('the first two days never draw a region run card', () => {
    const restored = ['coast_road', 'ferry_line', 'pass_road', 'ferry_pier'];
    for (let seed = 1; seed <= 40; seed++) {
      const run = newRun(seed, { goodwill: true, slots: true }, 'ronja', restored);
      expect(REGIONS.some((r) => roundDay(run).focus.includes(r)), `day 1 seed ${seed}`).toBe(false);
      const next = cardChoices(run, restored);
      for (const id of next ?? []) expect(roundDay({ ...run, day: 2, card: id }).focus.some((d) => REGIONS.includes(d)), `day 2 ${id}`).toBe(false);
    }
  });
});
