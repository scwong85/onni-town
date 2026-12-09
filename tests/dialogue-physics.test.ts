import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../src/sim/physics';
import { createWorld, dialoguePause, teleportPlayer, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(() => initPhysics());

/**
 * Play test: Bruno sank into the ground and Siri stood in the air after a drop-off. A solo dialogue paused the day before the
 * physics step, so the courier's position kept moving while the body stayed put, and the two never met again.
 */
describe('a dialogue in mid-air (solo)', () => {
  const cases: [string, number, number][] = [['falling', 4, -0.1], ['rising after a jump', 0.5, 6], ['short fall', 1.5, 0]];
  for (const [name, height, vy] of cases) {
    it(`${name}: the courier lands on the ground, not under it or above it`, async () => {
      const w = await createWorld(5, 1);
      for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
      const p = w.state.players[0]!;
      const rest = p.pos.y;
      teleportPlayer(w, 0, { x: p.pos.x, y: rest + height, z: p.pos.z });
      p.vel.y = vy;
      tickAs(w, 0);
      p.scene = { npcId: 'aino_baker', stars: 3, line: 0, lineCount: 99 } as unknown as typeof p.scene;
      expect(dialoguePause(w.state)).toBe(true);
      for (let i = 0; i < 20; i++) tickAs(w, 0);
      p.scene = null;
      for (let i = 0; i < TICK_RATE * 3; i++) tickAs(w, 0);
      expect(p.grounded).toBe(true);
      expect(p.pos.y).toBeCloseTo(rest, 2);
      // And it walks off at the ground's height.
      for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0, { moveX: 1 });
      expect(Math.abs(p.pos.y - rest)).toBeLessThan(0.05);
    });
  }
});
