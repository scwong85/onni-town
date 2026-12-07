import type { InputFrame } from '../sim/input';
import { Button } from '../sim/input';
import { KEY_BUTTONS, readPad, StickStepper, toWorldMove } from './mapping';

export type Device = 'keyboard' | 'gamepad';

/** Keyboard/mouse + Gamepad API -> InputFrame. Call poll() every render frame, sample() once per sim tick. */
export class InputManager {
  lastDevice: Device = 'keyboard';
  private keys = new Set<string>();
  /** Keys pressed since the last sample, so a tap shorter than a frame still counts for one tick. */
  private tapped = new Set<string>();
  private mouse = 0;
  private yawSteps = 0;
  private stepper = new StickStepper();
  private padMove = { x: 0, y: 0 };
  private padButtons = 0;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.tapped.add(e.code);
      this.lastDevice = 'keyboard';
      if (e.code === 'KeyQ') this.yawSteps -= 1;
      if (e.code === 'KeyE') this.yawSteps += 1;
      if (e.code === 'Space') e.preventDefault();
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => { this.keys.clear(); this.tapped.clear(); this.mouse = 0; });
    target.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouse |= Button.THROW;
      if (e.button === 1) { this.mouse |= Button.PING; e.preventDefault(); }
      this.lastDevice = 'keyboard';
    });
    target.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse &= ~Button.THROW;
      if (e.button === 1) this.mouse &= ~Button.PING;
    });
  }

  /** Poll the gamepad (standard mapping). Must run every frame. */
  poll(): void {
    const pads = navigator.getGamepads?.() ?? [];
    const pad = Array.from(pads).find((p) => p && p.connected);
    if (!pad) { this.padMove = { x: 0, y: 0 }; this.padButtons = 0; return; }
    const s = readPad(pad);
    this.padMove = { x: s.moveX, y: s.moveY };
    this.padButtons = s.buttons;
    this.yawSteps += this.stepper.step(s.rightX);
    if (s.buttons !== 0 || s.moveX !== 0 || s.moveY !== 0 || Math.abs(s.rightX) > 0.5) this.lastDevice = 'gamepad';
  }

  /** Camera yaw steps accumulated since the last call (Q/E and right stick). */
  takeYawSteps(): number {
    const n = this.yawSteps;
    this.yawSteps = 0;
    return n;
  }

  /** Build the InputFrame for a sim tick. `cameraYaw` is the camera's snapped target yaw. */
  sample(tick: number, cameraYaw: number): InputFrame {
    let kx = 0, ky = 0, buttons = this.padButtons | this.mouse;
    if (this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('KeyW')) ky += 1;
    if (this.keys.has('KeyS')) ky -= 1;
    for (const code of this.keys) buttons |= KEY_BUTTONS[code] ?? 0;
    for (const code of this.tapped) buttons |= KEY_BUTTONS[code] ?? 0;
    this.tapped.clear();
    const useKeys = kx !== 0 || ky !== 0;
    const x = useKeys ? kx : this.padMove.x;
    const y = useKeys ? ky : this.padMove.y;
    const w = toWorldMove(x, y, cameraYaw);
    return { tick, moveX: w.x, moveZ: w.z, buttons };
  }
}
