import { describe, expect, it } from 'vitest';
import { createFixedLoop } from '../src/loop';

describe('fixed loop', () => {
  it('steps by accumulated time and returns alpha', () => {
    let n = 0;
    const loop = createFixedLoop(() => n++, 0.1);
    expect(loop.advance(0.05)).toBeCloseTo(0.5);
    expect(n).toBe(0);
    loop.advance(0.30);
    expect(n).toBe(3);
  });
  it('clamps steps after a long stall', () => {
    let n = 0;
    const loop = createFixedLoop(() => n++, 0.1, 5);
    loop.advance(100);
    expect(n).toBe(5);
    expect(loop.advance(0)).toBe(0);
  });
});
