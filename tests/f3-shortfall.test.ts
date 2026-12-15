import { describe, expect, it } from 'vitest';
import { shortfallReasons } from '../src/sim/parcels';

const base = { stars: 2, condition: 1, quality: 1, traits: [] as string[], late: false };

describe('why a delivery was not three stars', () => {
  it('says nothing at three stars', () => {
    expect(shortfallReasons({ ...base, stars: 3, condition: 0.2 })).toEqual([]);
  });
  it('names knocks, temperature and lateness', () => {
    expect(shortfallReasons({ ...base, condition: 0.6, traits: ['fragile'] })[0]).toMatch(/Fragile parcel knocked about.*60%/);
    expect(shortfallReasons({ ...base, quality: 0.5, traits: ['hot'] })[0]).toMatch(/cooled off/);
    expect(shortfallReasons({ ...base, quality: 0.5, traits: ['cold'] })[0]).toMatch(/warmed up/);
    expect(shortfallReasons({ ...base, late: true })).toEqual(['Late: it was due earlier in the day (-1 star)']);
  });
  it('lists several causes, and has a fallback when they only add up', () => {
    expect(shortfallReasons({ ...base, condition: 0.7, quality: 0.6, traits: ['hot'], late: true })).toHaveLength(3);
    expect(shortfallReasons({ ...base, condition: 0.9, quality: 0.9 })).toHaveLength(1);
  });
});
