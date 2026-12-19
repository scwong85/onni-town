import { describe, expect, it } from 'vitest';
import { addPet, newRun, petRoom, roundPlanOptions, runPets } from '../src/sim/round';
import { drawStamps, legendaryDayScale, stampDefs } from '../src/sim/stamps';
import { mulberry32 } from '../src/sim/rng';

describe('play test: the Pet harness in a round', () => {
  it('Siri with a pet buys the harness, then a second pet: both walk tomorrow', () => {
    const run = newRun(7, { goodwill: true, slots: true }, 'siri');
    addPet(run, 'cat');
    expect(petRoom(run)).toBe(1);
    run.gear.push('pet_harness');
    expect(petRoom(run)).toBe(2);
    addPet(run, 'seal');
    expect(runPets(run)).toEqual(['cat', 'seal']);
    expect(roundPlanOptions(run, []).pets!.map((p) => p.kind)).toEqual(['cat', 'seal']);
    // A third replaces the first pet, as before.
    addPet(run, 'goat');
    expect(runPets(run)).toHaveLength(2);
  });
});

describe('play test: legendaries come later in a round', () => {
  it('none on day 1, rising each day; free play keeps the old odds', () => {
    expect(legendaryDayScale(1)).toBe(0);
    const days = [2, 3, 4, 5].map(legendaryDayScale);
    for (let i = 1; i < days.length; i++) expect(days[i]!).toBeGreaterThan(days[i - 1]!);
    expect(legendaryDayScale(5)).toBeGreaterThan(1);
    expect(legendaryDayScale(undefined)).toBe(1);
  });

  it('a day-1 draw never holds a legendary; a day-5 draw holds them more often than the old odds', () => {
    const pool = stampDefs.filter((d) => !d.courier && (d.rarity === 'legendary' || d.rarity === 'common'));
    const legends = new Set(pool.filter((d) => d.rarity === 'legendary').map((d) => d.id));
    expect(legends.size).toBeGreaterThan(0);
    const count = (scale: number) => { let n = 0; for (let i = 0; i < 400; i++) n += drawStamps(mulberry32(i + 1), pool, 3, 1, scale).filter((id) => legends.has(id)).length; return n; };
    expect(count(legendaryDayScale(1))).toBe(0);
    expect(count(legendaryDayScale(5))).toBeGreaterThan(count(1));
  });
});
