import { icon } from '../ui/icons';
import { Button } from '../sim/input';
import { applyDeadzone } from './mapping';

/** How a touch drag turns the camera (play test: a drag to the right now turns the view right, as the mouse and
 *  the right stick do). Pure, for tests: pixels in, radians of yaw and pitch out. */
export interface TouchCam { invertX: boolean; invertY: boolean; sens: number }
export const TOUCH_CAM_DEFAULT: TouchCam = { invertX: false, invertY: false, sens: 1 };
export function touchOrbit(dx: number, dy: number, o: TouchCam = TOUCH_CAM_DEFAULT): { yaw: number; pitch: number } {
  const sens = Math.min(2, Math.max(0.5, o.sens || 1));
  return { yaw: -dx * 0.006 * sens * (o.invertX ? -1 : 1), pitch: dy * 0.005 * sens * (o.invertY ? -1 : 1) };
}


/** Is this a touch-first device (phone / tablet), or forced with `?touch=1`? */
export function isTouchDevice(): boolean {
  const q = new URLSearchParams(location.search).get('touch');
  if (q === '1') return true;
  if (q === '0') return false;
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
}

interface Pad { label: string; bit: number; id: string; hold?: boolean }
/** On-screen buttons, bottom right (the jump button is the big one). */
const PADS: Pad[] = [
  { label: 'Jump', bit: Button.JUMP, id: 'jump', hold: true },
  { label: icon('hand'), bit: Button.INTERACT, id: 'interact', hold: true },
  { label: icon('throw'), bit: Button.THROW, id: 'throw', hold: true },
  { label: icon('drop'), bit: Button.DROP, id: 'drop' },
  { label: 'Sled', bit: Button.SLED, id: 'sled', hold: true },
  { label: 'Dash', bit: Button.DASH, id: 'dash' },
  { label: icon('paw'), bit: Button.SEND, id: 'send' },
  { label: 'Hook', bit: Button.HOOK, id: 'hook' },
];

const STICK_RADIUS = 56;

/**
 * Virtual stick (left half of the screen, wherever the thumb lands), action buttons (right) and drag-to-look
 * camera. Produces the same screen-space stick + button bits as a gamepad, so it goes through InputFrame like
 * every other device.
 */
export class TouchControls {
  readonly root = document.createElement('div');
  /** Screen-space stick, y up, length <= 1. */
  move = { x: 0, y: 0 };
  buttons = 0;
  /** Buttons tapped since the last sample (a tap shorter than a tick still counts). */
  tapped = 0;
  /** Drag deltas to orbit the camera with. */
  orbit = { dx: 0, dy: 0 };
  active = false;
  private stickId: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private swipe = new Map<number, { x: number; y: number }>();
  private knob: HTMLDivElement;
  private base: HTMLDivElement;
  private padEls = new Map<string, HTMLDivElement>();

  constructor() {
    this.root.id = 'touch';
    this.root.className = 'ui';
    this.base = document.createElement('div');
    this.base.className = 'stick-base';
    this.knob = document.createElement('div');
    this.knob.className = 'stick-knob';
    this.base.appendChild(this.knob);
    this.root.appendChild(this.base);
    const pads = document.createElement('div');
    pads.className = 'pads';
    for (const p of PADS) {
      const el = document.createElement('div');
      el.className = `pad pad-${p.id}`;
      el.id = `pad-${p.id}`;
      el.innerHTML = p.label;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        el.setPointerCapture?.(e.pointerId);
        this.buttons |= p.bit; this.tapped |= p.bit;
        el.classList.add('down');
      });
      const up = (e: PointerEvent) => { e.preventDefault(); this.buttons &= ~p.bit; el.classList.remove('down'); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', () => { this.buttons &= ~p.bit; el.classList.remove('down'); });
      pads.appendChild(el);
      this.padEls.set(p.id, el);
    }
    this.root.append(pads);
    document.body.appendChild(this.root);

    // The stick: any touch that starts on the left 45% of the screen (outside UI panels).
    window.addEventListener('pointerdown', (e) => this.onDown(e), { passive: false });
    window.addEventListener('pointermove', (e) => this.onMove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', (e) => this.onUp(e));
  }

  /** Show only the buttons that do something for this courier right now (a Trainee has no sled). */
  setAbilities(a: { sled: boolean; dash: boolean; hook?: boolean; hookReady?: boolean; jumpReady?: boolean; send?: boolean; sendIcon?: 'paw' | 'express' | 'route' | 'herd' | 'board' | 'brace' | 'ram' }): void {
    this.padEls.get('sled')!.style.display = a.sled ? '' : 'none';
    this.padEls.get('dash')!.style.display = a.dash ? '' : 'none';
    this.padEls.get('jump')!.classList.toggle('ready', Boolean(a.jumpReady));
    const hook = this.padEls.get('hook')!;
    hook.style.display = a.hook ? '' : 'none';
    // It lights up while there is something to catch.
    hook.classList.toggle('ready', Boolean(a.hookReady)); hook.classList.toggle('idle', !a.hookReady);
    const send = this.padEls.get('send')!;
    send.style.display = a.send ? '' : 'none';
    // M23b: Send is Wilma's pets, Rush's Express ticket, or Postbag's Route; M23c: Shepherd's formation (a long press: the lead).
    const which = a.sendIcon ?? 'paw';
    if (send.dataset.icon !== which) { send.dataset.icon = which; send.innerHTML = icon(which); }
  }

  private overUi(e: PointerEvent): boolean {
    const t = e.target as HTMLElement | null;
    return Boolean(t && t !== document.body && t.closest('.screen, .card, #settings-panel, #settings-btn, #draft, .pad, button, input, a, #deliveries .row, #pin-chip, #prompt, #toast.show, #tip, #dialogue, #map, #questlog, #shop'));
  }

  private onDown(e: PointerEvent): void {
    if (e.pointerType === 'mouse' || this.overUi(e)) return;
    this.active = true;
    if (this.stickId === null && e.clientX < window.innerWidth * 0.45) {
      e.preventDefault();
      this.stickId = e.pointerId;
      this.stickOrigin = { x: e.clientX, y: e.clientY };
      this.base.style.left = `${e.clientX - STICK_RADIUS}px`;
      this.base.style.top = `${e.clientY - STICK_RADIUS}px`;
      this.base.classList.add('on');
      this.knob.style.transform = 'translate(0px, 0px)';
    } else {
      this.swipe.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
  }

  private onMove(e: PointerEvent): void {
    if (e.pointerId === this.stickId) {
      e.preventDefault();
      let dx = e.clientX - this.stickOrigin.x, dy = e.clientY - this.stickOrigin.y;
      const len = Math.hypot(dx, dy);
      if (len > STICK_RADIUS) { dx *= STICK_RADIUS / len; dy *= STICK_RADIUS / len; }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const v = applyDeadzone(dx / STICK_RADIUS, -dy / STICK_RADIUS, 0.12);
      this.move = { x: v.x, y: v.y };
      return;
    }
    const s = this.swipe.get(e.pointerId);
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    s.x = e.clientX; s.y = e.clientY;
    this.orbit.dx += dx; this.orbit.dy += dy;
  }

  private onUp(e: PointerEvent): void {
    if (e.pointerId === this.stickId) {
      this.stickId = null;
      this.move = { x: 0, y: 0 };
      this.base.classList.remove('on');
    }
    this.swipe.delete(e.pointerId);
  }

  takeOrbit(): { dx: number; dy: number } {
    const o = this.orbit;
    this.orbit = { dx: 0, dy: 0 };
    return o;
  }
}
