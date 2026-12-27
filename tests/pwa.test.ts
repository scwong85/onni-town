import { describe, expect, it } from 'vitest';
import { stripLeft } from '../src/ui/pwa';

describe('the whole screen on a phone', () => {
  it('sees a strip that is kept free, whichever way round the phone reports its screen', () => {
    expect(stripLeft(873, 393, 825, 345)).toBe(true); // black along the top and by the camera
    expect(stripLeft(393, 873, 873, 345)).toBe(true);
  });
  it('sees none when the game has it all, a rounded pixel aside', () => {
    expect(stripLeft(873, 393, 873, 393)).toBe(false);
    expect(stripLeft(393, 873, 873, 392)).toBe(false);
  });
});
