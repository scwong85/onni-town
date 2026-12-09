import { describe, expect, it } from 'vitest';
import { Animator, type AnimStyle, type Rig } from '../src/render/animator';

const rig = (): Rig => ({
  root: { position: { y: 0 }, rotation: { x: 0, y: 0, z: 0 } },
  footL: { position: { y: 0, z: 0 } }, footR: { position: { y: 0, z: 0 } },
  umbrella: { scale: { setScalar: () => 0 } },
});

describe('courier gaits', () => {
  it('no courier sinks below the ground on the ground, walking or idle (play test: Bruno sank)', () => {
    for (const style of ['ronja', 'kai', 'wilma', 'bruno', 'siri'] as AnimStyle[]) {
      for (const speed of [0, 2, 6]) {
        const r = rig();
        const a = new Animator(r, style);
        let min = Infinity;
        for (let i = 0; i < 60 * 20; i++) { a.update('grounded', speed, 1 / 60); min = Math.min(min, r.root.position.y); }
        expect(min, `${style} at ${speed}`).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });
});
