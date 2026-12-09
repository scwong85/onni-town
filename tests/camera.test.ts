import { describe, expect, it } from 'vitest';
import { FollowCamera, smoothDamp } from '../src/render/camera';

describe('smoothDamp', () => {
  it('converges to the target without overshoot', () => {
    let v = 0, vel = 0, max = 0;
    for (let i = 0; i < 120; i++) { [v, vel] = smoothDamp(v, 10, vel, 0.15, 1 / 60); max = Math.max(max, v); }
    expect(v).toBeCloseTo(10, 2);
    expect(max).toBeLessThanOrEqual(10.0001);
  });
  it('is mostly there after ~1 s for a 0.15 s smooth time', () => {
    let v = 0, vel = 0;
    for (let i = 0; i < 60; i++) [v, vel] = smoothDamp(v, 1, vel, 0.15, 1 / 60);
    expect(v).toBeGreaterThan(0.99);
  });
});

describe('free camera', () => {
  it('always orbits continuously, and Q/E still step it 45°', () => {
    const c = new FollowCamera();
    expect(c.free).toBe(true);
    c.orbit(0.3, 0.2);
    expect(c.yawTarget).toBeCloseTo(0.3);
    c.stepYaw(1);
    expect(c.yawTarget).toBeCloseTo(0.3 + Math.PI / 4);
  });
});
