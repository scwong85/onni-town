import { Button } from '../sim/input';

export const DEADZONE = 0.15;

/** Radial deadzone with rescaling; output length is in [0, 1]. */
export function applyDeadzone(x: number, y: number, dz = DEADZONE): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len < dz) return { x: 0, y: 0 };
  const scaled = Math.min(1, (len - dz) / (1 - dz));
  return { x: (x / len) * scaled, y: (y / len) * scaled };
}

/**
 * Convert a screen-space stick vector (x right, y up/forward) into a world-space move vector for a
 * camera orbiting at `yaw` (yaw 0 = camera on +z looking toward -z).
 */
export function toWorldMove(x: number, y: number, yaw: number): { x: number; z: number } {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 0, z: 0 };
  const k = Math.min(1, len) / len;
  // right = (cos, -sin), forward = (-sin, -cos)
  return { x: (x * c - y * s) * k, z: (-x * s - y * c) * k };
}

/** Gamepad standard mapping -> sim button bits. */
export const GAMEPAD_BUTTONS: readonly [index: number, bit: number][] = [
  [0, Button.JUMP], [2, Button.INTERACT], [7, Button.THROW], [1, Button.DROP],
  [6, Button.SLED], [8, Button.MAP], [3, Button.PING], [9, Button.MENU],
  [14, Button.PICK1], [12, Button.PICK2], [15, Button.PICK3], [5, Button.DASH], [13, Button.SKIP], [4, Button.SEND],
];

/** Keyboard (KeyboardEvent.code) -> sim button bits. Mouse is handled separately. */
export const KEY_BUTTONS: Readonly<Record<string, number>> = {
  Space: Button.JUMP, KeyF: Button.INTERACT, KeyG: Button.DROP,
  ShiftLeft: Button.SLED, ShiftRight: Button.SLED, KeyM: Button.MAP, Escape: Button.MENU,
  Digit1: Button.PICK1, Digit2: Button.PICK2, Digit3: Button.PICK3, Digit4: Button.SKIP, KeyC: Button.DASH, KeyX: Button.SEND,
};

export interface PadSnapshot {
  moveX: number; moveY: number; // screen space, y up
  buttons: number;
  rightX: number;
  /** Right stick with a deadzone, x right, y up (free-camera look). */
  look: { x: number; y: number };
}

export interface PadLike {
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value?: number }[];
}

export function readPad(pad: PadLike): PadSnapshot {
  const dz = applyDeadzone(pad.axes[0] ?? 0, -(pad.axes[1] ?? 0));
  let buttons = 0;
  for (const [i, bit] of GAMEPAD_BUTTONS) {
    const b = pad.buttons[i];
    if (b && (b.pressed || (b.value ?? 0) > 0.5)) buttons |= bit;
  }
  return { moveX: dz.x, moveY: dz.y, buttons, rightX: pad.axes[2] ?? 0, look: applyDeadzone(pad.axes[2] ?? 0, -(pad.axes[3] ?? 0)) };
}

/** Right-stick flick -> -1 / 0 / +1 camera steps, with hysteresis so one flick is one step. */
export class StickStepper {
  private armed = true;
  constructor(private hi = 0.6, private lo = 0.3) {}
  step(x: number): -1 | 0 | 1 {
    if (this.armed && Math.abs(x) > this.hi) { this.armed = false; return x > 0 ? 1 : -1; }
    if (!this.armed && Math.abs(x) < this.lo) this.armed = true;
    return 0;
  }
}
