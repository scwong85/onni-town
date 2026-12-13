/**
 * The feel of the menus (graphics PR 4): UI sounds on every button, screens that fade out instead of vanishing, and
 * haptics on touch. UI only; nothing here reads or changes the sim.
 */
import { pageTurn, uiBack, uiTap, uiTick } from './audio';

/* ---- haptics: a short buzz on Android (navigator.vibrate); iOS has no such API and ignores it. */
let hapticsOn = true;
export const setHaptics = (on: boolean): void => { hapticsOn = on; };
const PATTERNS = { pickup: 10, deliver: 20, drop: [12, 40, 12] } as const;
export type Buzz = keyof typeof PATTERNS;
/** The last pattern sent, for the e2e test (it can't feel a phone buzz). */
export let lastBuzz: Buzz | null = null;
export function buzz(kind: Buzz): void {
  if (!hapticsOn || !document.body.classList.contains('touch')) return;
  lastBuzz = kind;
  try { navigator.vibrate?.(PATTERNS[kind] as number | number[]); } catch { /* not allowed before a gesture */ }
}

/* ---- UI sounds: one listener for the whole page, so every button (old and new) sounds the same. */
const BACK = /^\s*(back|close|cancel|leave|done|✕|×|not now|skip)\b/i;
const CLICKABLE = 'button, .btn, .pick, .daycard, .courier-card, .reply, [data-pick], [data-toggle], .row[data-uid]';
let lastTick = 0;
export function installUiSounds(): void {
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement | null)?.closest?.(CLICKABLE) as HTMLElement | null;
    if (!el || (el as HTMLButtonElement).disabled) return;
    if (el.dataset.sound === 'none') return;
    if (el.dataset.sound === 'page') pageTurn();
    else if (el.dataset.sound === 'back' || el.classList.contains('back') || BACK.test(el.textContent ?? '')) uiBack();
    else uiTap();
  }, true);
  // Hover (mouse) and keyboard or pad focus: a tiny tick, at most every 60 ms.
  const tick = (e: Event): void => {
    const el = (e.target as HTMLElement | null)?.closest?.(CLICKABLE) as HTMLElement | null;
    if (!el || (el as HTMLButtonElement).disabled) return;
    const now = performance.now();
    if (now - lastTick < 60) return;
    lastTick = now;
    uiTick();
  };
  document.addEventListener('pointerover', (e) => { if ((e as PointerEvent).pointerType === 'mouse') tick(e); });
  document.addEventListener('focusin', tick);
}

/* ---- screen transitions: in is a CSS animation; out leaves a ghost copy that fades while the real one is gone. */
/** Remove a menu screen with a 120 ms fade. The screen itself goes at once, so code and tests see it gone. */
export function leave(root: HTMLElement): void {
  const reduce = document.body.classList.contains('reduce-motion');
  if (!reduce && root.isConnected && root.classList.contains('screen')) {
    const ghost = root.cloneNode(true) as HTMLElement;
    ghost.className = `ui screen-ghost${root.classList.contains('full') ? ' full' : ''}`;
    ghost.removeAttribute('id');
    ghost.setAttribute('aria-hidden', 'true');
    // Nothing in the ghost can be found or picked: no ids, no data attributes, no focus.
    for (const el of ghost.querySelectorAll('*')) {
      el.removeAttribute('id');
      for (const a of [...el.attributes]) if (a.name.startsWith('data-')) el.removeAttribute(a.name);
      if (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) el.disabled = true;
    }
    root.after(ghost);
    window.setTimeout(() => ghost.remove(), 140);
  }
  root.remove();
}

/**
 * Wrap a click handler on a screen that re-renders itself (UX PR 1): if the click rebuilt the screen and the button
 * that had keyboard focus is gone, focus the new button with the same id, so Tab and Enter carry on from there.
 */
export function keepFocus(f: () => void): () => void {
  return () => {
    const id = (document.activeElement as HTMLElement | null)?.id ?? '';
    f();
    const now = document.activeElement;
    if (id && (!now || now === document.body || !now.isConnected)) document.getElementById(id)?.focus({ preventScroll: true });
  };
}
