import { describe, expect, it } from 'vitest';
import { createWorld, update } from '../src/sim/world';
import { CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS } from '../src/sim/physics';

async function run(ticks: number) {
  const w = await createWorld(1);
  for (let i = 0; i < ticks; i++) update(w, []);
  return w;
}

describe('world', () => {
  it('capsule comes to rest on the ground', async () => {
    const w = await run(300);
    expect(w.state.tick).toBe(300);
    expect(w.state.capsule.y).toBeCloseTo(CAPSULE_HALF_HEIGHT + CAPSULE_RADIUS, 1);
  });
  it('is repeatable', async () => {
    expect((await run(120)).state.capsule).toEqual((await run(120)).state.capsule);
  });
});
