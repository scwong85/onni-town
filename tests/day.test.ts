import { describe, expect, it } from 'vitest';
import { dayFraction, GOLDEN_FRACTION, hasEnded, isGoldenHour } from '../src/sim/day';
import { createWorld, TICK_DT } from '../src/sim/world';
import { frame, run } from './helpers';

describe('day clock', () => {
  it('computes fraction and golden hour as the last 20 %', () => {
    const len = 100;
    expect(dayFraction(0, len)).toBe(0);
    expect(dayFraction(50 / TICK_DT, len)).toBeCloseTo(0.5);
    expect(isGoldenHour(0.79)).toBe(false);
    expect(isGoldenHour(1 - GOLDEN_FRACTION)).toBe(true);
    expect(isGoldenHour(0.99)).toBe(true);
    expect(isGoldenHour(1)).toBe(false);
    expect(hasEnded(1)).toBe(true);
    expect(hasEnded(0.999)).toBe(false);
  });

  it('announces golden hour then sunset, once each, and ends the day', async () => {
    const w = await createWorld(1, 1, { dayLength: 5 });
    run(w, 5 * 60 + 30, frame());
    const types = w.state.events.map((e) => e.type);
    expect(types).toEqual(['goldenHour', 'sunset']);
    expect(w.state.day.phase).toBe('ended');
    const golden = w.state.events[0]!.tick, sunset = w.state.events[1]!.tick;
    expect(golden).toBe(Math.ceil(0.8 * 5 * 60));
    expect(sunset).toBe(5 * 60);
  });

  it('freezes player input once the day has ended', async () => {
    const w = await createWorld(1, 1, { dayLength: 3 });
    run(w, 3 * 60 + 90, frame()); // end the day and settle on the ground
    const z = w.state.players[0]!.pos.z;
    run(w, 60, frame({ moveZ: -1 }));
    expect(w.state.players[0]!.pos.z).toBeCloseTo(z, 3);
  });
});
