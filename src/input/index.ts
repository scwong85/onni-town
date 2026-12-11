import type { InputFrame } from '../sim/input';
import { Button } from '../sim/input';
import { KEY_BUTTONS, readPad, StickStepper, toWorldMove } from './mapping';
import type { TouchControls } from './touch';

export type Device = 'keyboard' | 'gamepad' | 'touch';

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
  /** Right stick (free camera): continuous look instead of 45° steps. */
  padLook = { x: 0, y: 0 };
  /** Set while the free camera is on: the right stick looks around instead of stepping. */
  freeLook = false;
  private padButtons = 0;
  /** Set each frame by the menu navigation: a panel has the controller. */
  padCaptured = false;
  /** LB held: the right stick zooms instead. */
  padZooming = false;
  /** Bits fired by the UI (Stamp cards) or touch taps, latched until the next sample. */
  private uiTapped = 0;
  /** A parcel the UI asked to give back (delivery list ✕), latched until the next sample. */
  private returnUid: number | null = null;
  /** A Snack pocket to eat from (keys 5 / 6, the pocket buttons; M17b), latched until the next sample. */
  private snackPocket: number | null = null;
  /** M23c Dispatch board: a sender picked (townsperson index), or -1 to close it; latched until the next sample. */
  private dispatch: number | null = null;
  private touch: TouchControls | null = null;

  constructor(target: Window = window) {
    target.addEventListener('onni:button', (e) => { this.uiTapped |= Number((e as CustomEvent).detail) || 0; });
    target.addEventListener('onni:return', (e) => { const uid = Number((e as CustomEvent).detail); if (Number.isInteger(uid) && uid >= 0) this.returnUid = uid; });
    target.addEventListener('onni:dispatch', (e) => { const i = Number((e as CustomEvent).detail); if (Number.isInteger(i) && i >= -1) this.dispatch = i; });
    target.addEventListener('onni:snack', (e) => { const i = Number((e as CustomEvent).detail); if (Number.isInteger(i) && i >= 0) this.snackPocket = i; });
    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Digit5' || e.code === 'Digit6') this.snackPocket = e.code === 'Digit5' ? 0 : 1;
      this.keys.add(e.code);
      this.tapped.add(e.code);
      this.lastDevice = 'keyboard';
      if (e.code === 'KeyQ') this.yawSteps -= 1;
      if (e.code === 'KeyE') this.yawSteps += 1;
      if (e.code === 'Space') e.preventDefault();
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => { this.keys.clear(); this.tapped.clear(); this.mouse = 0; });
    // Phones fire emulated mouse events after a tap: they are not a mouse (graphics PR 1: no keyboard keys on phones).
    target.addEventListener('touchstart', () => { this.lastTouchAt = performance.now(); }, { passive: true });
    target.addEventListener('mousedown', (e) => {
      if (this.emulatedMouse()) return;
      if (e.button === 0) this.mouse |= Button.THROW;
      if (e.button === 1) { this.mouse |= Button.PING; e.preventDefault(); }
      this.lastDevice = 'keyboard';
    });
    target.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse &= ~Button.THROW;
      if (e.button === 1) this.mouse &= ~Button.PING;
    });
  }

  private lastTouchAt = -Infinity;
  /** A mouse event that a touch made (within 800 ms of one, with touch controls on). */
  private emulatedMouse(): boolean { return this.touch !== null && performance.now() - this.lastTouchAt < 800; }

  /** Use on-screen touch controls as another device. */
  attachTouch(t: TouchControls): void {
    this.touch = t;
    this.lastDevice = 'touch';
  }

  /** Poll the gamepad (standard mapping). Must run every frame. */
  poll(): void {
    const t = this.touch;
    if (t) {
      if (t.buttons || t.move.x || t.move.y) this.lastDevice = 'touch';
    }
    const pads = navigator.getGamepads?.() ?? [];
    const pad = Array.from(pads).find((p) => p && p.connected);
    if (!pad) { this.padMove = { x: 0, y: 0 }; this.padLook = { x: 0, y: 0 }; this.padButtons = 0; return; }
    const s = readPad(pad);
    // A menu has the controller (ui/padnav.ts): the game gets none of it.
    const blocked = this.padCaptured;
    this.padMove = blocked ? { x: 0, y: 0 } : { x: s.moveX, y: s.moveY };
    this.padButtons = blocked ? 0 : s.buttons;
    this.padLook = blocked || this.padZooming ? { x: 0, y: 0 } : s.look;
    if (s.buttons !== 0 || s.moveX !== 0 || s.moveY !== 0 || Math.abs(s.rightX) > 0.5) this.lastDevice = 'gamepad';
    if (blocked || this.padZooming || this.freeLook) this.stepper.step(0);
    else this.yawSteps += this.stepper.step(s.rightX);
  }

  /** Camera yaw steps accumulated since the last call (Q/E and right stick). */
  takeYawSteps(): number {
    const n = this.yawSteps;
    this.yawSteps = 0;
    return n;
  }

  /** Build the InputFrame for a sim tick. `cameraYaw` is the camera's snapped target yaw. */
  sample(tick: number, cameraYaw: number): InputFrame {
    const t = this.touch;
    let kx = 0, ky = 0, buttons = this.padButtons | this.mouse | this.uiTapped | (t ? t.buttons | t.tapped : 0);
    this.uiTapped = 0;
    if (t) t.tapped = 0;
    if (this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('KeyW')) ky += 1;
    if (this.keys.has('KeyS')) ky -= 1;
    for (const code of this.keys) buttons |= KEY_BUTTONS[code] ?? 0;
    for (const code of this.tapped) buttons |= KEY_BUTTONS[code] ?? 0;
    this.tapped.clear();
    const useKeys = kx !== 0 || ky !== 0;
    const useTouch = !useKeys && t !== null && (t.move.x !== 0 || t.move.y !== 0);
    const x = useKeys ? kx : useTouch ? t!.move.x : this.padMove.x;
    const y = useKeys ? ky : useTouch ? t!.move.y : this.padMove.y;
    const w = toWorldMove(x, y, cameraYaw);
    // Return to sender (delivery list ✕, or holding Follow): the RETURN bit with the parcel's uid.
    const ret = this.returnUid;
    this.returnUid = null;
    if (ret !== null) return { tick, moveX: w.x, moveZ: w.z, buttons: buttons | Button.RETURN, target: ret };
    // A Snack (M17b): the SNACK bit with the pocket (one at a time with RETURN, which also uses `target`).
    const snack = this.snackPocket;
    this.snackPocket = null;
    if (snack !== null) return { tick, moveX: w.x, moveZ: w.z, buttons: buttons | Button.SNACK, target: snack };
    // The Dispatch board (M23c): Send with the sender picked, or Send alone to close it.
    const job = this.dispatch;
    this.dispatch = null;
    if (job !== null) return { tick, moveX: w.x, moveZ: w.z, buttons: buttons | Button.SEND, ...(job >= 0 ? { target: job } : {}) };
    return { tick, moveX: w.x, moveZ: w.z, buttons };
  }
}
