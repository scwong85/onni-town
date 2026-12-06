import { describe, expect, it } from 'vitest';
import { applyDeadzone, readPad, StickStepper, toWorldMove } from '../src/input/mapping';
import { Button } from '../src/sim/input';

const pad = (axes: number[], pressed: number[] = []) => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});

describe('input mapping', () => {
  it('applies a radial deadzone', () => {
    expect(applyDeadzone(0.1, 0.1)).toEqual({ x: 0, y: 0 });
    const full = applyDeadzone(1, 0);
    expect(full.x).toBeCloseTo(1); expect(full.y).toBeCloseTo(0);
  });

  it('rotates the move vector by camera yaw', () => {
    const f = toWorldMove(0, 1, 0); // forward at yaw 0 is -z
    expect(f.x).toBeCloseTo(0); expect(f.z).toBeCloseTo(-1);
    const r = toWorldMove(1, 0, 0); // right is +x
    expect(r.x).toBeCloseTo(1); expect(r.z).toBeCloseTo(0);
    // camera orbited 90° to +x: forward is -x, right is -z... (right = (cos,-sin) = (0,-1))
    const f90 = toWorldMove(0, 1, Math.PI / 2);
    expect(f90.x).toBeCloseTo(-1); expect(f90.z).toBeCloseTo(0);
    const r90 = toWorldMove(1, 0, Math.PI / 2);
    expect(r90.x).toBeCloseTo(0); expect(r90.z).toBeCloseTo(-1);
  });

  it('normalises diagonals to length 1', () => {
    const d = toWorldMove(1, 1, 0.3);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(1);
  });

  it('maps standard gamepad buttons to bits and inverts the y axis', () => {
    const s = readPad(pad([0, -1, 0, 0], [0, 2, 9]));
    expect(s.buttons).toBe(Button.JUMP | Button.INTERACT | Button.MENU);
    expect(s.moveY).toBeCloseTo(1);
  });

  it('steps the camera once per right-stick flick', () => {
    const s = new StickStepper();
    expect([s.step(0), s.step(0.9), s.step(0.95), s.step(0.2), s.step(-0.9)]).toEqual([0, 1, 0, 0, -1]);
  });
});
