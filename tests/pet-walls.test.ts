import { describe, expect, it } from 'vitest';
import { level } from '../src/sim/level';
import { petBlocked } from '../src/sim/world';

describe('play test after M24: pets stop at walls', () => {
  // The test island's hedge: a 3 m bush, 1.8 m tall, at (9, 7).
  it('a bush blocks a pet beside it, but not one on top or clear of it; a broken stall lets it through', () => {
    expect(petBlocked(level, 9, 7, 0)).toBe(true);
    expect(petBlocked(level, 7.3, 7, 0)).toBe(true); // within its half-width of the bush's side
    expect(petBlocked(level, 6.5, 7, 0)).toBe(false);
    expect(petBlocked(level, 9, 7, 1.8)).toBe(false); // standing on top
    const stall = { pos: [0, 0.55, 0] as [number, number, number], size: [3, 1.1, 1.6] as [number, number, number], color: '#000', breakable: 'lmarket:0' };
    const lv = { ...level, boxes: [level.boxes[0]!, stall] }; // the island's ground and the stall
    expect(petBlocked(lv, 0, 1, 0)).toBe(true);
    expect(petBlocked(lv, 0, 1, 0, 0.6, { 'lmarket:0': 100 })).toBe(false);
  });
});
