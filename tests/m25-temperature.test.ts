import { describe, expect, it } from 'vitest';
import { comboDefs, combosIn, getStampDef, perksFor, stampDefs, STAMP_LOCKS } from '../src/sim/stamps';

const NEW = ['hot_pocket', 'ice_pack', 'kettle_whistle', 'frost_stamp', 'heat_exchange', 'sunny_side', 'fogbound_flask', 'perfect_brew'];

describe('M25 temperature Stamps', () => {
  it('eight new temperature Stamps, one legendary locked with the others', () => {
    for (const id of NEW) expect(getStampDef(id).tags).toContain('temperature');
    expect(stampDefs.filter((d) => d.tags.includes('temperature')).length).toBeGreaterThanOrEqual(14);
    expect(getStampDef('perfect_brew').rarity).toBe('legendary');
    expect(STAMP_LOCKS.legendary).toContain('perfect_brew');
  });
  it('warm Stamps change tips, Warmth and drift', () => {
    const base = perksFor([]);
    expect(perksFor(['hot_pocket']).warmTip).toBeCloseTo(base.warmTip + 0.25);
    expect(perksFor(['kettle_whistle']).warmWarmth).toBe(base.warmWarmth + 1);
    expect(perksFor(['ice_pack']).drift).toBeLessThan(base.drift);
    expect(perksFor(['perfect_brew']).warmWarmth).toBe(2);
  });
});

describe('M25 trio combos', () => {
  it('six trios, each found only with all three Stamps', () => {
    const trios = comboDefs.filter((c) => c.needs.length === 3);
    expect(trios.map((c) => c.id).sort()).toEqual(['cold_chain', 'jet_stream', 'perfect_arc', 'rush_hour', 'spirit_level', 'well_trained']);
    for (const c of trios) {
      for (const id of c.needs) expect(getStampDef(id)).toBeTruthy();
      expect(combosIn(c.needs.slice(0, 2))).not.toContainEqual(c);
      expect(combosIn([...c.needs])).toContainEqual(c);
    }
  });
  it('Cold Chain works for any courier', () => {
    expect(perksFor(['thermos', 'hot_pocket', 'ice_pack']).warmWarmth).toBe(1);
  });
});

describe('M25 courier legendaries', () => {
  const OWN = { ronja: 'postmaster_general', kai: 'hall_of_fame_arm', wilma: 'master_of_the_flock', bruno: 'immovable_object', siri: 'eye_of_the_storm' };
  it('one per courier, opening at A6 and only in that courier\'s pool', async () => {
    const { levelUnlocks, legendaryPool, usable, roundPerks } = await import('../src/sim/stamps');
    expect(levelUnlocks(5)).not.toContain('hall_of_fame_arm');
    expect(levelUnlocks(6)).toEqual(expect.arrayContaining(Object.values(OWN)));
    const open = levelUnlocks(8);
    for (const [c, id] of Object.entries(OWN)) {
      const pool = legendaryPool(open, roundPerks(c, [], []), c).map((d) => d.id);
      expect(pool).toContain(id);
      for (const other of Object.values(OWN)) if (other !== id) expect(pool).not.toContain(other);
      expect(usable(getStampDef(id), roundPerks(c, [], []))).toBe(true);
    }
  });
  it('their effects reach the perks', () => {
    expect(perksFor(['hall_of_fame_arm']).throwRange).toBeGreaterThan(perksFor([]).throwRange);
    expect(perksFor(['immovable_object']).shield).toBe(perksFor([]).shield + 2);
  });
});

describe('M25 dawn Keepsake', () => {
  it('from A8 a round opens with two Keepsakes to pick from, free of pages', async () => {
    const { newRun, takeDawnKeepsake } = await import('../src/sim/round');
    const { isKeepsake, bookPages } = await import('../src/sim/stamps');
    expect(newRun(5, { goodwill: true, slots: true }, 'kai', [], [], 7).dawnKeepsake).toBeUndefined();
    const run = newRun(5, { goodwill: true, slots: true }, 'kai', [], [], 8);
    expect(run.dawnKeepsake).toHaveLength(2);
    const pages = bookPages(run.stamps);
    const id = run.dawnKeepsake![1]!;
    takeDawnKeepsake(run, 1);
    expect(run.stamps).toContain(id);
    expect(isKeepsake(id)).toBe(true);
    expect(bookPages(run.stamps)).toBe(pages);
    expect(run.dawnKeepsake).toBeUndefined();
  });
  it('A10 has no dawn Stamp pick but still the Keepsake', async () => {
    const { newRun } = await import('../src/sim/round');
    const run = newRun(5, { goodwill: true, slots: true }, 'ronja', [], [], 10);
    expect(run.dawnPick).toBeUndefined();
    expect(run.dawnKeepsake).toHaveLength(2);
  });
});
