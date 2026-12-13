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
