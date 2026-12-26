import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { freshSave } from '../src/save/save';
import { getStampDef, legendaryPool, levelUnlocks, rareLocks, STAMP_LOCKS, isLocked, perksFor } from '../src/sim/stamps';

const SECOND = ['platinum_post', 'quickdraw_legend', 'shepherds_crown', 'mountain_mover', 'cloud_strider'];
const COURIERS = ['ronja', 'kai', 'wilma', 'bruno', 'siri'];

describe('M25: the second courier legendaries (A15)', () => {
  it('five of them, one per courier, with their own glyph, locked below A15 and open from it', () => {
    expect(STAMP_LOCKS.courier_legendary2).toEqual(SECOND);
    SECOND.forEach((id, i) => {
      const d = getStampDef(id);
      expect(d.rarity).toBe('legendary');
      expect(d.courier).toBe(COURIERS[i]);
      expect(d.art?.glyph).toBe(id);
      expect(levelUnlocks(14)).not.toContain(id);
      expect(levelUnlocks(15)).toContain(id);
      expect(rareLocks()).not.toContain(id);
    });
  });
  it('only their own courier draws them, and only once open', () => {
    const open = levelUnlocks(15);
    for (const [i, id] of SECOND.entries()) {
      const perks = perksFor([]);
      expect(isLocked(id, levelUnlocks(14))).toBe(true);
      expect(legendaryPool(open, perks, COURIERS[i]).map((d) => d.id)).toContain(id);
      expect(legendaryPool(open, perks, COURIERS[(i + 1) % 5]).map((d) => d.id)).not.toContain(id);
    }
  });
  it('save v17 -> v18: a courier already at A15 opens them', () => {
    const old = { ...freshSave(), version: 17, meta: { ...freshSave().meta, couriers: { ronja: { ascension: 15, rounds: 3, wins: 1, bestScore: 5 } }, stampsUnlocked: [] } };
    const m = migrate(old as never);
    expect(m.version).toBe(34);
    for (const id of SECOND) expect(m.meta.stampsUnlocked).toContain(id);
    const low = migrate({ ...old, meta: { ...old.meta, couriers: { ronja: { ascension: 10, rounds: 1, wins: 0, bestScore: 1 } } } } as never);
    expect(low.meta.stampsUnlocked).not.toContain('platinum_post');
  });
});
