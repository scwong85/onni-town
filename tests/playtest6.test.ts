import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, level as baseLevel } from '../src/sim/level';
import { initPhysics } from '../src/sim/physics';
import { DAY_CURVE, daySeed, newRun, outOfReach, ROUND, roundDay, roundPlanOptions, runPerks, type RunState } from '../src/sim/round';
import { createWorld, setCourier, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const runAs = (courier: string, seed: number, day = 1): RunState => ({ ...newRun(seed, { goodwill: true, slots: true }, courier), day, dawnPick: undefined });
const homeDistrict = (npcId: string) => { const n = baseLevel.npcs.find((x) => x.id === npcId)!; return districtAt(n.pos[0], n.pos[2]); };

describe('play test after M19a', () => {
  it('day 1 has more mail waiting and it comes faster', () => {
    expect(DAY_CURVE[0]!.dawn).toBeGreaterThanOrEqual(5);
    expect(DAY_CURVE[0]!.mailTarget).toBeGreaterThanOrEqual(5);
    const R = roundDay(runAs('ronja', 3));
    expect(R.mailPace).toBeLessThan(1);
    const plan = planDay(roundPlanOptions(runAs('ronja', 3)));
    expect(Object.values(plan.parcels).length).toBeGreaterThanOrEqual(5);
  });

  it('no mail for the lighthouse cliffs without a double jump, or the Island without the dash or the pier', () => {
    expect(outOfReach(runPerks(runAs('ronja', 1)))).toEqual(['cliffs', 'island']);
    expect(outOfReach(runPerks(runAs('ronja', 1)), ['ferry_pier'])).toEqual(['cliffs']);
    expect(outOfReach(runPerks(runAs('siri', 1)))).toEqual([]);
    const withSkill = { ...runAs('ronja', 1), skills: ['skill_double'] };
    expect(outOfReach(runPerks(withSkill))).not.toContain('cliffs');
    for (let seed = 1; seed <= 12; seed++) for (const day of [1, 3, 5]) {
      const run = runAs('ronja', seed, day);
      const plan = planDay(roundPlanOptions(run));
      const all = [...Object.values(plan.parcels), ...(plan.stream ?? [])];
      for (const q of all) {
        expect(['cliffs', 'island'], `${q.defId} for ${q.recipientId}`).not.toContain(homeDistrict(q.recipientId));
        if ('spawn' in q && q.spawn && !q.senderId) expect(['cliffs', 'island']).not.toContain(districtAt(q.spawn[0]!, q.spawn[2]!));
      }
    }
    // Siri can get anywhere, so the cliffs get mail on some of her days.
    const siriCliffs = [1, 2, 3, 4, 5, 6, 7, 8].some((seed) => {
      const plan = planDay(roundPlanOptions(runAs('siri', seed, 3)));
      return [...Object.values(plan.parcels), ...(plan.stream ?? [])].some((q) => homeDistrict(q.recipientId) === 'cliffs');
    });
    expect(siriCliffs).toBe(true);
    // Lighthouse Night only comes to a courier who starts with the double jump.
    for (let seed = 1; seed < 40; seed++) expect(newRun(seed, { goodwill: true, slots: true }, 'ronja', [], [], 15).festival).not.toBe('lighthouse');
  });

  it('Wilma: Send with a parcel in hand gives it to a free pet, who delivers it', async () => {
    const run = runAs('wilma', 11);
    const plan = planDay(roundPlanOptions(run));
    delete plan.schedule;
    plan.surprises = { happenings: [] };
    const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
    setCourier(w, 0, { courier: 'wilma', stamps: [], skills: [], gear: [] });
    const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo' && !getParcelDef(x.defId).traits.some((t) => ['secret', 'alive', 'heavy'].includes(t)))!;
    q.holder = 0; q.withSender = false;
    tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0);
    expect(q.holder).toBeNull();
    expect(q.pet).toBe(true);
    expect(w.state.pets[0]!.errand).toBe(q.uid);
    for (let i = 0; i < 60 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(q.delivered).toBe(true);
  });
});
