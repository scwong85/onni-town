import { describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { cardChoices, dayCards, getCard, newRun, roundPlanOptions, scenarioCards, type RunState } from '../src/sim/round';
import { scenarioDefs } from '../src/sim/content';
import { sanitizeRun } from '../src/save/migrate';

const run = (seed: number, ascension: number, day: number, card = 'sunny_rounds'): RunState => ({ ...newRun(seed, { goodwill: true, slots: true }, 'ronja', [], [], ascension), day, card });
const real = scenarioDefs.filter((d) => !d.test);

describe('M26 S5a: scenario days in rounds', () => {
  it('every scenario card names a real scenario, and none sits in the ordinary pool', () => {
    expect(scenarioCards.length).toBe(real.length);
    for (const c of scenarioCards) expect(real.some((d) => d.id === c.scenario)).toBe(true);
    expect(dayCards.some((c) => c.scenario)).toBe(false);
    expect(getCard('sc_blackout').scenario).toBe('blackout');
  });

  it('are never offered below the scenarios\' ascension', () => {
    const min = Math.min(...real.map((d) => d.minAscension ?? 99));
    for (let seed = 1; seed <= 60; seed++) for (let day = 1; day <= 3; day++) {
      const pair = cardChoices(run(seed, min - 1, day));
      for (const id of pair ?? []) expect(getCard(id).scenario).toBeUndefined();
    }
  });

  it('turn up from that ascension on days 2 to 4, about as often as the odds say, never on the day before one', () => {
    let seen = 0, offers = 0;
    for (let seed = 1; seed <= 200; seed++) for (let day = 1; day <= 3; day++) {
      const pair = cardChoices(run(seed, 2, day));
      if (!pair) continue;
      offers++;
      const sc = pair.filter((id) => getCard(id).scenario);
      expect(sc.length).toBeLessThanOrEqual(1);
      if (sc.length) seen++;
    }
    expect(seen / offers).toBeGreaterThan(0.25);
    expect(seen / offers).toBeLessThan(0.65);
    for (let seed = 1; seed <= 60; seed++) expect(cardChoices(run(seed, 2, 1, 'sc_blackout'))?.some((id) => getCard(id).scenario)).toBe(false);
  });

  it('the day plan of a scenario card is a scenario day, and is the same on every call', () => {
    for (const c of scenarioCards) {
      const r = run(9, 2, 3, c.id);
      const o = roundPlanOptions(r);
      expect(o.scenario).toBe(c.scenario);
      const a = planDay(o), b = planDay(roundPlanOptions(r));
      expect(a.scenario?.id).toBe(c.scenario);
      expect(a.parcels).toEqual(b.parcels);
      expect(a.scenario!.total).toBe(a.parcels.length);
    }
  });

  it('plans a scenario round day for many seeds without trouble, even before Old Town is open', () => {
    for (let seed = 1; seed <= 40; seed++) for (const c of scenarioCards) {
      const plan = planDay(roundPlanOptions(run(seed, 2, 2 + (seed % 3), c.id), []));
      expect(plan.parcels.length).toBeGreaterThanOrEqual(plan.scenario!.total!);
      expect(plan.parcels.every((q) => q.recipientId && q.spawn)).toBe(true);
    }
  });

  it('a run whose card is a scenario card survives a save round trip', () => {
    const run = newRun(5, { goodwill: true, slots: true }, 'ronja', [], [], 2);
    run.card = 'sc_blackout';
    expect(sanitizeRun(JSON.parse(JSON.stringify(run)))?.card).toBe('sc_blackout');
  });
});
