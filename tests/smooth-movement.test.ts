import { describe, expect, it } from 'vitest';
import { MOVEMENT } from '../src/sim/players';
import { teleportPlayer } from '../src/sim/world';
import { frame, run, settled } from './helpers';

// Regression: pushing the character controller into the floor every tick made horizontal movement
// stall to 0 m/s for a tick roughly every 0.45 s, which showed up as running stutter.
describe('running is smooth', () => {
  const paths = {
    forward: () => ({ moveZ: -1 }),
    diagonal: () => ({ moveX: 0.7071, moveZ: -0.7071 }),
    sideways: () => ({ moveX: 1 }),
    weaving: (t: number) => ({ moveX: 0.3 * Math.sin(t / 7), moveZ: -1 }),
    circling: (t: number) => ({ moveX: Math.sin(t / 25), moveZ: Math.cos(t / 25) }),
  };

  // Open ground for each path (the town has houses and props around; tools/layout.py places them).
  const starts: Record<string, [number, number]> = {
    forward: [-44, 22], diagonal: [-32, 34], sideways: [-44, -12.5], weaving: [-44, 22], circling: [-44, -6],
  };
  for (const [name, input] of Object.entries(paths)) {
    it(`never stalls while running ${name} on flat ground`, async () => {
      const w = await settled();
      const p = w.state.players[0]!;
      teleportPlayer(w, 0, { x: starts[name]![0], y: 0.92, z: starts[name]![1] });
      run(w, 30, frame());
      let px = p.pos.x, pz = p.pos.z;
      let slowest = Infinity;
      for (let t = 0; t < 250; t++) {
        run(w, 1, frame(input(t)));
        if (t >= 15) slowest = Math.min(slowest, Math.hypot(p.pos.x - px, p.pos.z - pz) * 60);
        px = p.pos.x; pz = p.pos.z;
        expect(p.grounded).toBe(true);
      }
      expect(slowest).toBeGreaterThan(MOVEMENT.walkSpeed * 0.9);
    });
  }
});
