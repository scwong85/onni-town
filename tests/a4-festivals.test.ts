import { describe, expect, it } from 'vitest';
import { buyCosmeticWithPostStamps, finishRound, freshSave, owns } from '../src/save/save';
import { cosmeticDefs, festivalCosmetic, getParcelDef, isEarned } from '../src/sim/content';
import { crowdDayOf, envFor, planDay } from '../src/sim/dayplan';
import { festivalPool, getCard, newRun, ROUND, roundPlanOptions, type FestivalDef, type RunState } from '../src/sim/round';

const FEST = 'lantern_festival';
const festDay = (courier: string, seed = 11, o: Partial<RunState> = {}): RunState =>
  ({ ...newRun(seed, { goodwill: true, slots: true }, courier, [], [], 3), day: ROUND.days, festival: FEST, ...o });
const finished = (o: Partial<RunState> = {}): RunState => ({
  ...newRun(7, { goodwill: true, slots: true }, 'kai', [], [], 3), day: 6, ended: 'won', score: 200, delivered: 30, coins: 40, festival: FEST, ...o,
});

describe('A4: the Lantern Festival', () => {
  const fest = getCard(FEST) as FestivalDef;

  it('opens at A3; Lighthouse Night still at A7', () => {
    expect(festivalPool(2).map((f) => f.id)).not.toContain(FEST);
    expect(festivalPool(3).map((f) => f.id)).toContain(FEST);
    expect(festivalPool(6).map((f) => f.id)).not.toContain('lighthouse');
    expect(festivalPool(7).map((f) => f.id)).toEqual(expect.arrayContaining([FEST, 'lighthouse']));
    // Some seeds at A3 roll it as the round's Festival.
    const rolled = Array.from({ length: 40 }, (_, i) => newRun(i + 1, { goodwill: true, slots: true }, 'ronja', [], [], 3).festival);
    expect(rolled).toContain(FEST);
    expect(Array.from({ length: 40 }, (_, i) => newRun(i + 1, { goodwill: true, slots: true }, 'ronja', [], [], 2).festival)).not.toContain(FEST);
  });

  it('is a Lantern Market day: the crowd, the stalls and the lantern strings', () => {
    const plan = planDay(roundPlanOptions(festDay('bruno')));
    expect(plan.event).toBe('lantern_market');
    expect(crowdDayOf(plan)).toBe('market');
    expect(envFor(plan).noGlideZones?.length).toBeGreaterThan(0);
  });

  it('has only its own parcels, which never turn up in ordinary mail, and rolls the dragon head', () => {
    const own = new Set(fest.onlyParcels);
    let dragon = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const plan = planDay(roundPlanOptions(festDay('ronja', seed)));
      expect(plan.parcels.every((p) => own.has(p.defId))).toBe(true);
      dragon += plan.parcels.filter((p) => p.defId === 'dragon_head').length;
    }
    expect(dragon).toBeGreaterThanOrEqual(6); // one a day
    for (const id of own) expect(getParcelDef(id).special).toBe('festival');
    const ordinary = planDay(roundPlanOptions({ ...newRun(5, { goodwill: true, slots: true }, 'ronja'), day: 3, card: 'sunny_rounds' }));
    expect(ordinary.parcels.some((p) => own.has(p.defId))).toBe(false);
  });

  it('a first win earns the Lantern coat, earned and never sold', () => {
    const coat = festivalCosmetic(FEST)!;
    expect(coat.id).toBe('coat_lantern');
    expect(isEarned(coat)).toBe(true);
    const s = { ...freshSave(), meta: { ...freshSave().meta, postStamps: 999 } };
    expect(owns(s, coat.id)).toBe(false);
    expect(buyCosmeticWithPostStamps(s, coat.id)).toBeNull();
    const lost = finishRound(s, finished({ ended: 'holiday' }));
    expect(lost.reward.festivalCosmetic).toBeUndefined();
    expect(owns(lost.save, coat.id)).toBe(false);
    const won = finishRound(s, finished());
    expect(won.reward.festivalCosmetic).toBe(coat.id);
    expect(owns(won.save, coat.id)).toBe(true);
    // A second win names nothing new.
    expect(finishRound(won.save, finished()).reward.festivalCosmetic).toBeUndefined();
    // Other Festivals have no piece.
    expect(cosmeticDefs.filter((c) => c.festival).map((c) => c.festival).sort()).toEqual([FEST, 'midwinter'].sort());
  });
});

describe('A4: the Midwinter Ice Fair', () => {
  const mid = (seed = 11, o: Partial<RunState> = {}): RunState =>
    ({ ...newRun(seed, { goodwill: true, slots: true }, 'wilma', [], [], 10), day: ROUND.days, festival: 'midwinter', ...o });

  it('opens at A10', () => {
    expect(festivalPool(9).map((f) => f.id)).not.toContain('midwinter');
    expect(festivalPool(10).map((f) => f.id)).toContain('midwinter');
  });

  it('is an Ice Fair day: snow, skaters and thin ice, with only its own parcels and the ice swan', () => {
    const own = new Set((getCard('midwinter') as FestivalDef).onlyParcels);
    let swans = 0;
    for (const seed of [1, 2, 3, 4]) {
      const plan = planDay(roundPlanOptions(mid(seed)));
      expect(plan.weather).toBe('snow');
      expect(crowdDayOf(plan)).toBe('ice');
      expect(envFor(plan).thinIce?.length).toBeGreaterThan(0);
      expect(plan.parcels.every((p) => own.has(p.defId))).toBe(true);
      swans += plan.parcels.filter((p) => p.defId === 'ice_swan').length;
    }
    expect(swans).toBeGreaterThanOrEqual(4);
    for (const id of own) expect(getParcelDef(id).special).toBe('festival');
  });

  it('a first win earns the Midwinter bobble hat (drawn as the beanie)', () => {
    const hat = festivalCosmetic('midwinter')!;
    expect(hat.slot).toBe('hat');
    expect(hat.model).toBe('hat_beanie');
    const won = finishRound(freshSave(), finished({ festival: 'midwinter', ascension: 10 }));
    expect(won.reward.festivalCosmetic).toBe(hat.id);
    expect(owns(won.save, hat.id)).toBe(true);
    expect(owns(won.save, 'coat_lantern')).toBe(false);
  });
});
