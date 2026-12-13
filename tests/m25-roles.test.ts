import { describe, expect, it } from 'vitest';
import { gapNote, missingRoles } from '../src/ui/stacking';

describe('M25: the shop highlights roles a book lacks', () => {
  it('judges a book only once it holds a few Stamps', () => {
    expect(missingRoles([])).toEqual([]);
    expect(missingRoles(['thermos', 'tailwind'])).toEqual([]);
  });
  it('lists the key roles no Stamp plays (Utility never counts)', () => {
    // thermos: safety, lucky_penny: scaler, tailwind: utility.
    expect(missingRoles(['thermos', 'lucky_penny', 'tailwind']).sort()).toEqual(['engine', 'multiplier']);
  });
  it('marks an offer that fills a missing role, and nothing else', () => {
    const book = ['thermos', 'lucky_penny', 'tailwind'];
    expect(gapNote('errand_runner', book)).toContain('data-gap="multiplier"');
    expect(gapNote('errand_runner', book)).toContain('no Multiplier Stamp');
    expect(gapNote('strong_arms', book)).toBe(''); // safety: already there
    expect(gapNote('gossip', book)).toBe(''); // utility: never a gap
    expect(gapNote('errand_runner', ['thermos'])).toBe(''); // book too small to judge
  });
});
