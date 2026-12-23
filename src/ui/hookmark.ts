import type { HookAim } from '../sim/hook';
import type { Device } from '../input';
import { bindingLabel, keyLabel, keymap } from '../input/keymap';

const WORDS: Record<HookAim['kind'], string> = { hook: 'Hook', mail: 'Pull it in', hand: 'Hand over' };

/** The marker by whatever the Mail Hook would catch now: its key (or a ring, on touch) and what it does, kept on screen with an arrow when the hook is out of view. */
export class HookMark {
  private el = document.createElement('div');
  private last = '';
  constructor() { this.el.id = 'hook-mark'; this.el.className = 'ui'; document.body.appendChild(this.el); }

  update(aim: HookAim | undefined, project: (x: number, y: number, z: number) => { x: number; y: number; behind: boolean }, device: Device): void {
    this.el.classList.toggle('on', Boolean(aim));
    if (!aim) return;
    const s = project(aim.x, aim.y, aim.z), w = window.innerWidth, h = window.innerHeight, touch = device === 'touch';
    // Below the clock and the Deliver-to card, above the bottom edge.
    const top = touch ? 128 : 190, side = touch ? 70 : 90;
    const x = Math.max(side, Math.min(w - side, s.behind ? w - s.x : s.x)), y = Math.max(top, Math.min(h - 90, s.behind ? h : s.y - 34));
    const arrow = s.behind ? '▼' : s.y - 34 < top ? '▲' : s.x < side ? '◀' : s.x > w - side ? '▶' : '';
    const key = touch ? '' : (device === 'gamepad' ? bindingLabel('hook', 'gamepad') : keyLabel(keymap().keys.hook.find(Boolean) ?? '')) || '·';
    const html = `${arrow ? `<i>${arrow}</i>` : ''}${key ? `<kbd>${key}</kbd>` : ''}${WORDS[aim.kind]}`;
    if (html !== this.last) { this.el.innerHTML = html; this.last = html; }
    this.el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`;
  }
}
