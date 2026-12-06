import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/sim/rng';

describe('mulberry32', () => {
  it('repeats for the same seed', () => {
    const a = mulberry32(42), b = mulberry32(42);
    expect(Array.from({ length: 10 }, a)).toEqual(Array.from({ length: 10 }, b));
  });
  it('differs for different seeds', () => {
    expect(mulberry32(1)()).not.toEqual(mulberry32(2)());
  });
  it('stays in [0,1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
});
