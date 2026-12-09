import { describe, expect, it } from 'vitest';
import { touchOrbit } from '../src/input/touch';
import { deliveryHelp } from '../src/ui/deliveries';

describe('graphics PR 1: mobile controls', () => {
  it('a touch drag to the right turns the view right (yaw down), like the mouse', () => {
    const t = touchOrbit(100, 0);
    expect(t.yaw).toBeLessThan(0);
    // The mouse: orbit(-movementX * 0.005): the same sign.
    expect(Math.sign(t.yaw)).toBe(Math.sign(-100 * 0.005));
    expect(t.pitch).toBe(0);
  });

  it('invert flips each axis; sensitivity scales and is clamped to 0.5–2', () => {
    expect(touchOrbit(100, 0, { invertX: true, invertY: false, sens: 1 }).yaw).toBeGreaterThan(0);
    expect(touchOrbit(0, 50, { invertX: false, invertY: true, sens: 1 }).pitch).toBeLessThan(0);
    expect(touchOrbit(0, 50).pitch).toBeGreaterThan(0);
    const base = touchOrbit(100, 0).yaw;
    expect(touchOrbit(100, 0, { invertX: false, invertY: false, sens: 2 }).yaw).toBeCloseTo(base * 2);
    expect(touchOrbit(100, 0, { invertX: false, invertY: false, sens: 9 }).yaw).toBeCloseTo(base * 2);
    expect(touchOrbit(100, 0, { invertX: false, invertY: false, sens: 0.1 }).yaw).toBeCloseTo(base * 0.5);
  });

  it('the delivery list help uses the device: no keyboard or pad keys on a phone', () => {
    expect(deliveryHelp('touch')).toContain('tap a row');
    expect(deliveryHelp('touch')).not.toMatch(/\bR\b|d-pad/);
    expect(deliveryHelp('gamepad')).toContain('d-pad');
    expect(deliveryHelp('keyboard')).toContain('R: follow');
  });
});
