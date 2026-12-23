import type { InputFrame } from '../sim/input';
import { Button } from '../sim/input';
import { readPad, StickStepper, toWorldMove } from './mapping';
import { keyBits, keyIs, keymap } from './keymap';
import type { TouchControls } from './touch';

export type Device = 'keyboard' | 'gamepad' | 'touch';

/** Keyboard/mouse + Gamepad API -> InputFrame. Call poll() every render frame, sample() once per sim tick. */
/** The controller button that zooms with the right stick (LB), and how long (ms) Send on it waits for the stick. */
const ZOOM_BUTTON = 4, SEND_WAIT = 200;

export class InputManager {
  lastDevice: Device = 'keyboard';
  private keys = new Set<string>();
  /** Keys pressed since the last sample, so a tap shorter than a frame still counts for one tick. */
  private tapped = new Set<string>();
  private mouseDown = new Set<string>();
  private mouseTapped = new Set<string>();
  private yawSteps = 0;
  private stepper = new StickStepper();
  private padMove = { x: 0, y: 0 };
  /** Right stick (free camera): continuous look instead of 45° steps. */
  padLook = { x: 0, y: 0 };
  /** Set while the free camera is on: the right stick looks around instead of stepping. */
  freeLook = false;
  private padButtons = 0;
  /** What the controller held at the last poll, and the presses that belong to a menu: made while it had the controller, until let go. */
  private padHeld = 0;
  private menuPress = 0;
  /** When the Send button went down (ms; -1: up), and whether the right stick has made that press a zoom. */
  private sendAt = -1;
  private sendZoom = false;
  /** Set each frame by the menu navigation: a panel has the controller. */
  padCaptured = false;
  /** A Stamp offer is open: the D-pad picks then, and eats no Snack. */
  draftOpen = false;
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
  private padSnackPrev = [false, false];

  constructor(target: Window = window) {
    target.addEventListener('onni:button', (e) => { this.uiTapped |= Number((e as CustomEvent).detail) || 0; });
    target.addEventListener('onni:return', (e) => { const uid = Number((e as CustomEvent).detail); if (Number.isInteger(uid) && uid >= 0) this.returnUid = uid; });
    target.addEventListener('onni:dispatch', (e) => { const i = Number((e as CustomEvent).detail); if (Number.isInteger(i) && i >= -1) this.dispatch = i; });
    target.addEventListener('onni:snack', (e) => { const i = Number((e as CustomEvent).detail); if (Number.isInteger(i) && i >= 0) this.snackPocket = i; });
    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      // A key typed into a text box (the room code, a name) is not a game key.
      if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
      if (keyIs(e.code, 'snack1')) this.snackPocket = 0;
      else if (keyIs(e.code, 'snack2')) this.snackPocket = 1;
      this.keys.add(e.code);
      this.tapped.add(e.code);
      this.lastDevice = 'keyboard';
      if (keyIs(e.code, 'camLeft')) this.yawSteps -= 1;
      if (keyIs(e.code, 'camRight')) this.yawSteps += 1;
      // Keys the browser would use (scroll the page) while they play the game.
      if (e.code === 'Space' || (e.code.startsWith('Arrow') && !(e.target instanceof HTMLElement && e.target.closest('.ui')))) e.preventDefault();
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => { this.keys.clear(); this.tapped.clear(); this.mouseDown.clear(); this.mouseTapped.clear(); });
    // Phones fire emulated mouse events after a tap: they are not a mouse (graphics PR 1: no keyboard keys on phones).
    target.addEventListener('touchstart', () => { this.lastTouchAt = performance.now(); }, { passive: true });
    // Mouse buttons are bindings like keys (Mouse0 = left … Mouse4), so any action can sit on one.
    target.addEventListener('mousedown', (e) => {
      if (this.emulatedMouse()) return;
      const code = `Mouse${e.button}`;
      this.mouseDown.add(code);
      this.mouseTapped.add(code);
      if (e.button === 1) e.preventDefault();
      this.lastDevice = 'keyboard';
    });
    target.addEventListener('mouseup', (e) => { this.mouseDown.delete(`Mouse${e.button}`); });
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
    if (!pad) { this.padMove = { x: 0, y: 0 }; this.padLook = { x: 0, y: 0 }; this.padButtons = this.padHeld = this.menuPress = 0; this.sendAt = -1; return; }
    const s = readPad(pad);
    // Snacks on the controller (default: D-pad ◀ ▶, which a Stamp offer takes first; rebind in Settings → Controls). A press, not a hold.
    const km = keymap().pad;
    const snackDown = [km.snack1, km.snack2].map((i) => i !== undefined && Boolean(pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.5));
    if (!this.padCaptured && !this.draftOpen) snackDown.forEach((d, i) => { if (d && !this.padSnackPrev[i]) { this.snackPocket = i; this.lastDevice = 'gamepad'; } });
    this.padSnackPrev = snackDown;
    // A menu has the controller (ui/padnav.ts): the game gets none of it.
    const blocked = this.padCaptured;
    this.padMove = blocked ? { x: 0, y: 0 } : { x: s.moveX, y: s.moveY };
    // Nor the rest of a press made in it: B shuts a panel and is also Drop, and it is still down when the panel is gone.
    if (blocked) this.menuPress |= s.buttons & ~this.padHeld;
    this.menuPress &= s.buttons;
    this.padHeld = s.buttons;
    this.padButtons = blocked ? 0 : this.sendOrZoom(s.buttons & ~this.menuPress, s.look.x !== 0 || s.look.y !== 0);
    if (blocked) this.sendAt = -1;
    this.padLook = blocked || this.padZooming ? { x: 0, y: 0 } : s.look;
    if (s.buttons !== 0 || s.moveX !== 0 || s.moveY !== 0 || Math.abs(s.rightX) > 0.5) this.lastDevice = 'gamepad';
    if (blocked || this.padZooming || this.freeLook) this.stepper.step(0);
    else this.yawSteps += this.stepper.step(s.rightX);
  }

  /**
   * LB is Send, and with the right stick it zooms (ui/padnav.ts). So Send waits to see which it is: a tap counts as the
   * button comes up, a hold after `SEND_WAIT` ms, and a press during which the stick moves is a zoom and sends nothing.
   */
  private sendOrZoom(buttons: number, stick: boolean): number {
    if (keymap().pad.send !== ZOOM_BUTTON) return buttons;
    const now = performance.now(), waiting = this.sendAt >= 0 && now - this.sendAt < SEND_WAIT;
    if (!(buttons & Button.SEND)) {
      if (waiting && !this.sendZoom) this.uiTapped |= Button.SEND;
      this.sendAt = -1;
      return buttons;
    }
    if (this.sendAt < 0) { this.sendAt = now; this.sendZoom = stick; return buttons & ~Button.SEND; }
    if (waiting && stick) this.sendZoom = true;
    return waiting || this.sendZoom ? buttons & ~Button.SEND : buttons;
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
    let kx = 0, ky = 0, buttons = this.padButtons | this.uiTapped | (t ? t.buttons | t.tapped : 0);
    this.uiTapped = 0;
    if (t) t.tapped = 0;
    const k = keymap().keys;
    const held = (a: readonly string[]) => a.some((c) => c && (this.keys.has(c) || this.mouseDown.has(c)));
    if (held(k.right)) kx += 1;
    if (held(k.left)) kx -= 1;
    if (held(k.up)) ky += 1;
    if (held(k.down)) ky -= 1;
    for (const set of [this.keys, this.tapped, this.mouseDown, this.mouseTapped]) for (const code of set) buttons |= keyBits(code);
    this.tapped.clear();
    this.mouseTapped.clear();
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
