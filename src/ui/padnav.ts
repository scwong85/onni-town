import { applyDeadzone } from '../input/mapping';
import { keymap, rebinding } from '../input/keymap';

/**
 * Controller support for everything outside the sim: menus, panels and the camera shortcuts that are keys or
 * clicks elsewhere. While a panel is open, the D-pad or left stick moves a highlighted focus between its
 * buttons, A presses it, B closes the panel, and the game ignores the controller (keyboard play is unaffected).
 *
 * Standard mapping: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 10 L3, 11 R3, 12-15 D-pad.
 */
export interface NavPanel {
  /** The panel's root, when it is showing. */
  root: () => HTMLElement | null;
  /** B: close it (screens that must be answered have none). */
  close?: () => void;
}

export interface PadShortcuts {
  settings: () => void;
  map: () => void;
  questLog: () => void;
  seeThrough: () => void;
  /** Zoom by a factor (> 1: further away). */
  zoom: (factor: number) => void;
  /** D-pad ▲ with no panel open: follow the next parcel in the delivery list (ignored while a Stamp draft waits). */
  follow?: () => void;
  /** D-pad ▲ held for a second: give the followed parcel back to its sender (play test after M15). */
  giveBack?: () => void;
}

const FOCUSABLE = 'button:not([disabled]), input[type=checkbox]:not([disabled]), input[type=radio]:not([disabled]), input[type=range], [data-letter], [data-nav]';
/** The element that scrolls in a panel: the panel itself or the tallest scrolling element inside it. */
function scroller(root: HTMLElement): HTMLElement | null {
  const can = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY);
  if (can(root)) return root;
  let best: HTMLElement | null = null;
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) if (can(el) && (!best || el.clientHeight > best.clientHeight)) best = el;
  return best;
}

const visible = (el: HTMLElement) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed';

export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

/** Seconds to hold Follow (R / D-pad ▲) to give the followed parcel back. */
export const HOLD_TO_RETURN = 1;

export class PadNav {
  private prev: boolean[] = [];
  private focus: HTMLElement | null = null;
  /** The focused element's id: a screen that re-renders after a press gets its highlight back on the same button. */
  private focusKey = '';
  private heldDir = '';
  private repeatAt = 0;
  /** True while a panel takes the controller: the input manager then hands the sim no pad input. */
  captured = false;
  /** True while LB is held: the right stick zooms instead of turning the camera. */
  zooming = false;

  /** `panels` in priority order (the first one showing takes the controller). */
  constructor(private panels: NavPanel[], private shortcuts: PadShortcuts) {}

  private upHeld = 0;
  private upFired = false;

  /** Poll once a frame. */
  poll(now: number, dt: number): void {
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p && p.connected) ?? null;
    if (!pad) { this.captured = false; this.zooming = false; this.prev = []; this.setFocus(null); return; }
    const down = pad.buttons.map((b) => b.pressed || (b.value ?? 0) > 0.5);
    // Settings → Controls is waiting for a button: it has the controller.
    if (rebinding()) { this.prev = down; this.captured = true; return; }
    const hit = (i: number) => Boolean(down[i]) && !this.prev[i];
    const panel = this.panels.map((p) => ({ p, el: p.root() })).find((x) => x.el && visible(x.el)) ?? null;

    // Shortcuts that work everywhere.
    if (hit(PAD.START)) this.shortcuts.settings();
    if (!panel || panel.el?.id === 'map' || panel.el?.id === 'questlog') {
      const km = keymap().pad;
      if (km.map !== undefined && hit(km.map)) this.shortcuts.map();
      if (!panel && km.quests !== undefined && hit(km.quests)) this.shortcuts.questLog();
      // D-pad ▲: a tap follows the next parcel (on release); held for a second, the followed one goes back.
      if (!panel && km.follow !== undefined && down[km.follow]) {
        this.upHeld += dt;
        if (this.upHeld >= HOLD_TO_RETURN && !this.upFired) { this.upFired = true; this.shortcuts.giveBack?.(); }
      } else if (this.upHeld > 0) {
        if (!this.upFired && !panel) this.shortcuts.follow?.();
        this.upHeld = 0; this.upFired = false;
      }
    }
    if (!panel) {
      const see = keymap().pad.seeThrough;
      if (see !== undefined && hit(see)) this.shortcuts.seeThrough();
    }
    this.zooming = Boolean(down[PAD.LB]);
    if (this.zooming) {
      const y = applyDeadzone(pad.axes[2] ?? 0, -(pad.axes[3] ?? 0)).y;
      if (y) this.shortcuts.zoom(Math.pow(1.9, -y * dt));
    }

    this.captured = panel !== null;
    if (!panel) { this.setFocus(null); this.prev = down; return; }
    const items = Array.from(panel.el!.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible);
    if (this.focus && !this.focus.isConnected && this.focusKey) {
      // Rebuilt under us (a courier picked, a Stamp bought): find the same button again by its id.
      const again = items.find((x) => x.id === this.focusKey);
      if (again) { this.focus = null; this.setFocus(again, false); }
    }
    // A screen can say where the highlight starts (UX PR 2: the courier already picked).
    if (!this.focus || !items.includes(this.focus)) this.setFocus(items.find((x) => x.dataset.padStart !== undefined) ?? items[0] ?? null);

    const stick = applyDeadzone(pad.axes[0] ?? 0, -(pad.axes[1] ?? 0), 0.45);
    const dir = down[PAD.UP] || stick.y > 0.5 ? 'up' : down[PAD.DOWN] || stick.y < -0.5 ? 'down'
      : down[PAD.LEFT] || stick.x < -0.5 ? 'left' : down[PAD.RIGHT] || stick.x > 0.5 ? 'right' : '';
    if (dir && (dir !== this.heldDir || now >= this.repeatAt)) {
      this.repeatAt = now + (dir !== this.heldDir ? 380 : 140);
      this.move(dir, items, panel.el!);
    }
    // The right stick scrolls the panel (the results, a long shop or quest log).
    const scroll = this.zooming ? 0 : applyDeadzone(pad.axes[2] ?? 0, -(pad.axes[3] ?? 0)).y;
    if (scroll) { const sc = scroller(panel.el!); if (sc) sc.scrollTop -= scroll * 900 * dt; }
    this.heldDir = dir;
    // LB / RB step through a panel's tabs (a row marked data-pad-tabs, the selected one `.on`).
    const tabRow = panel.el!.querySelector<HTMLElement>('[data-pad-tabs]');
    if (tabRow && (hit(PAD.LB) || hit(PAD.RB))) {
      const tabs = Array.from(tabRow.querySelectorAll<HTMLElement>('button:not([disabled])'));
      const at = tabs.findIndex((t) => t.classList.contains('on'));
      const next = tabs[(Math.max(0, at) + (hit(PAD.RB) ? 1 : tabs.length - 1)) % tabs.length];
      if (next) { next.click(); const again = next.id ? panel.el!.querySelector<HTMLElement>(`#${next.id}`) : null; if (again) this.setFocus(again); }
    }
    if ((hit(PAD.A) || hit(PAD.X)) && this.focus) this.press(this.focus);
    if (hit(PAD.B)) panel.p.close?.();
    this.prev = down;
  }

  private press(el: HTMLElement): void {
    el.click();
    el.blur();
  }

  private move(dir: string, items: HTMLElement[], root: HTMLElement): void {
    const cur = this.focus;
    const sc = dir === 'up' || dir === 'down' ? scroller(root) : null;
    const scrollBy = (dy: number) => { if (!sc) return false; const before = sc.scrollTop; sc.scrollTop += dy; return sc.scrollTop !== before; };
    if (!cur) { if (!scrollBy(dir === 'down' ? 120 : -120)) this.setFocus(items[0] ?? null); return; }
    if (cur instanceof HTMLInputElement && cur.type === 'range' && (dir === 'left' || dir === 'right')) {
      const step = Number(cur.step) || 0.1;
      cur.value = String(Math.min(Number(cur.max), Math.max(Number(cur.min), Number(cur.value) + (dir === 'right' ? step : -step))));
      cur.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best: HTMLElement | null = null, bestScore = Infinity;
    for (const el of items) {
      if (el === cur) continue;
      const b = el.getBoundingClientRect();
      const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
      const across = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
      if (along <= 2) continue;
      const score = along + across * 2.2;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    // Nothing further that way: scroll the panel if it can, else wrap round, so long lists are never a dead end.
    if (!best && (dir === 'down' || dir === 'up')) {
      if (scrollBy(dir === 'down' ? 120 : -120)) return;
      best = dir === 'down' ? items[0]! : items[items.length - 1]!;
    }
    this.setFocus(best ?? cur);
  }

  private setFocus(el: HTMLElement | null, scroll = true): void {
    if (el === this.focus) return;
    this.focus?.classList.remove('pad-focus');
    this.focus = el;
    this.focusKey = el?.id ?? '';
    if (el) {
      el.classList.add('pad-focus');
      if (scroll) el.scrollIntoView?.({ block: 'nearest' });
      // Screens can follow the highlight (UX PR 2: the courier strip picks on move).
      el.dispatchEvent(new Event('padfocus'));
    }
  }
}
