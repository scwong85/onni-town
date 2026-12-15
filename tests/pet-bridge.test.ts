import { describe, expect, it } from 'vitest';
import { level } from '../src/sim/level';
import { petBlocked, stepPet } from '../src/sim/world';

/** Play test (free play): a pet heading diagonally across the Grand Bridge jammed at the ramp's ends (the ramp is narrower than the deck). */
describe('pets cross the Grand Bridge from any angle', () => {
  it('every reachable start and goal either side of the canal arrives within 40 s', () => {
    const stuck: string[] = [];
    let n = 0;
    for (const sx of [-16, -12, -9.25, -6, -3]) for (const tx of [-16, -12, -9.25, -6, -3]) for (const [sz, tz] of [[-19, -40], [-40, -19]] as const) {
      if (petBlocked(level, sx, sz, 0) || petBlocked(level, tx, tz, 0)) continue;
      const pet = { pos: { x: sx, y: 0, z: sz }, vel: { x: 0, y: 0, z: 0 } } as Parameters<typeof stepPet>[1];
      const dt = 1 / 20;
      let t = 0;
      for (; t < 40 / dt; t++) {
        const dx = tx - pet.pos.x, dz = tz - pet.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.8) break;
        const sp = Math.min(4, d / dt);
        pet.vel = { x: (dx / d) * sp, y: 0, z: (dz / d) * sp };
        pet.pos = stepPet(level, pet, dt, 0.6, {}, true);
      }
      n++;
      if (t >= 40 / dt) stuck.push(`(${sx},${sz}) -> (${tx},${tz}) stuck at ${pet.pos.x.toFixed(1)},${pet.pos.z.toFixed(1)}`);
    }
    expect(n).toBeGreaterThan(20);
    expect(stuck).toEqual([]);
  }, 60_000);
});
