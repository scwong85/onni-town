import type { HookAim } from '../sim/hook';
import type { Vec3 } from '../sim/types';

/** A thing to point at: what the Hook would catch, Kai's Pass or Wilma's pet to jump for, Siri's wall to kick, what Bruno rolls through (no key). */
export type Mark = HookAim | (Vec3 & { kind: 'jump' | 'kick' | 'through' });
import type { Device } from '../input';
import { bindingLabel, keyLabel, keymap } from '../input/keymap';

const WORDS: Record<Mark['kind'], string> = { hook: 'Hook', mail: 'Pull it in', hand: 'Hand over', jump: 'Jump!', kick: 'Kick!', through: 'Roll through!' };

/** A marker by whatever the Mail Hook would catch now, or by a passed parcel: its key (or a ring, on touch) and what it does, kept on screen with an arrow when the hook is out of view. */
export class HookMark {
  private el = document.createElement('div');
  private last = '';
  constructor(id = 'hook-mark') { this.el.id = id; this.el.className = 'ui mark'; document.body.appendChild(this.el); }

  update(aim: Mark | undefined, project: (x: number, y: number, z: number) => { x: number; y: number; behind: boolean }, device: Device): void {
    this.el.classList.toggle('on', Boolean(aim));
    if (!aim) return;
    const s = project(aim.x, aim.y, aim.z), w = window.innerWidth, h = window.innerHeight, touch = device === 'touch';
    // Below the clock and the Deliver-to card, above the bottom edge.
    const top = touch ? 128 : 190, side = touch ? 70 : 90;
    const x = Math.max(side, Math.min(w - side, s.behind ? w - s.x : s.x)), y = Math.max(top, Math.min(h - 90, s.behind ? h : s.y - 34));
    const arrow = s.behind ? '▼' : s.y - 34 < top ? '▲' : s.x < side ? '◀' : s.x > w - side ? '▶' : '';
    const action = aim.kind === 'jump' || aim.kind === 'kick' ? 'jump' : 'hook';
    const key = touch || aim.kind === 'through' ? '' : (device === 'gamepad' ? bindingLabel(action, 'gamepad') : keyLabel(keymap().keys[action].find(Boolean) ?? '')) || '·';
    const html = `${arrow ? `<i>${arrow}</i>` : ''}${key ? `<kbd>${key}</kbd>` : ''}${WORDS[aim.kind]}`;
    if (html !== this.last) { this.el.innerHTML = html; this.last = html; }
    this.el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`;
  }
}
