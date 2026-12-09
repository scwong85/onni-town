import { Button } from '../sim/input';
import { applyDeadzone } from './mapping';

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
  { label: '✋', bit: Button.INTERACT, id: 'interact', hold: true },
  { label: '➶', bit: Button.THROW, id: 'throw', hold: true },
  { label: '⤓', bit: Button.DROP, id: 'drop' },
  { label: 'Sled', bit: Button.SLED, id: 'sled', hold: true },
  { label: 'Dash', bit: Button.DASH, id: 'dash' },
  { label: '🐾', bit: Button.SEND, id: 'send' },
];

const STICK_RADIUS = 56;
/** Horizontal swipe distance (px) on the open screen that turns the camera one step. */
const SWIPE_STEP = 70;

/**
 * Virtual stick (left half of the screen, wherever the thumb lands), action buttons (right) and swipe-to-turn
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
  yawSteps = 0;
  /** Free camera: drag deltas to orbit with. */
  orbit = { dx: 0, dy: 0 };
  active = false;
  private stickId: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private swipe = new Map<number, { x: number; y: number; acc: number }>();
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
      el.textContent = p.label;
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
    const cam = document.createElement('div');
    cam.className = 'cam';
    for (const [label, step] of [['⟲', -1], ['⟳', 1]] as const) {
      const b = document.createElement('div');
      b.className = 'pad pad-cam';
      b.textContent = label;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.yawSteps += step; });
      cam.appendChild(b);
    }
    this.root.append(pads, cam);
    document.body.appendChild(this.root);

    // The stick: any touch that starts on the left 45% of the screen (outside UI panels).
    window.addEventListener('pointerdown', (e) => this.onDown(e), { passive: false });
    window.addEventListener('pointermove', (e) => this.onMove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', (e) => this.onUp(e));
  }

  /** Show only the buttons that do something for this courier right now (a Trainee has no sled). */
  setAbilities(a: { sled: boolean; dash: boolean; send?: boolean }): void {
    this.padEls.get('sled')!.style.display = a.sled ? '' : 'none';
    this.padEls.get('dash')!.style.display = a.dash ? '' : 'none';
    this.padEls.get('send')!.style.display = a.send ? '' : 'none';
  }

  private overUi(e: PointerEvent): boolean {
    const t = e.target as HTMLElement | null;
    return Boolean(t && t !== document.body && t.closest('.screen, .card, #settings-panel, #settings-btn, #draft, .pad, button, input, a'));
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
      this.swipe.set(e.pointerId, { x: e.clientX, y: e.clientY, acc: 0 });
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
    s.acc += dx;
    while (s.acc > SWIPE_STEP) { this.yawSteps -= 1; s.acc -= SWIPE_STEP; }
    while (s.acc < -SWIPE_STEP) { this.yawSteps += 1; s.acc += SWIPE_STEP; }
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
