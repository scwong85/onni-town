import { describe, expect, it } from 'vitest';
import { petDefs } from '../src/sim/content';

describe('Graphics PR 8: pet coats', () => {
  it('every pet kind has at least two coats, each with its own name and colours', () => {
    for (const d of petDefs) {
      const v = d.variants ?? [];
      expect(v.length, d.id).toBeGreaterThanOrEqual(2);
      expect(new Set(v.map((x) => x.name)).size).toBe(v.length);
      expect(new Set(v.map((x) => JSON.stringify(x.colors))).size).toBe(v.length);
      for (const x of v) for (const hex of Object.values(x.colors)) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
