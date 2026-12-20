/**
 * Play-test QoL: two touch gestures for the HUD.
 * - A tap on an empty bit of the screen moves a chat on and closes an in-play panel (the Dispatch board, the map…).
 * - A tooltip (the prompt, a note, a tip) can be swiped away sideways on a touch screen.
 */

/** Where a tap must not count as "empty screen": controls, panels' own buttons, the Stamp pick and the swipeable tips. */
const NOT_EMPTY = 'button, a, input, select, textarea, label, .pad, [data-press], [data-reply], [data-pick], [data-sender], [data-close], #draft, #settings-panel, #settings-btn, .screen, #prompt, #toast, #tip';

/** How far (px) and how long (ms) a press may go and still be a tap. */
export const TAP = { move: 12, ms: 400 } as const;
/** How far sideways (px) a swipe must go to throw a tooltip away. */
export const SWIPE_AWAY = 60;

export const isEmptyTarget = (t: EventTarget | null): boolean => {
  const el = t as HTMLElement | null;
  return !el || el === document.body || !el.closest?.(NOT_EMPTY);
};

/**
 * Call `onTap` for a tap on an empty bit of the screen. `snapshot` is read when the press starts, so a press that opens
 * a panel (or a chat) is not also the tap that closes it.
 */
export function onEmptyTap<S>(snapshot: () => S, onTap: (before: S, target: HTMLElement | null) => void): void {
  const downs = new Map<number, { x: number; y: number; at: number; before: S; target: EventTarget | null }>();
  window.addEventListener('pointerdown', (e) => {
    // A mouse click while the pointer is captured for the camera is play (a throw), not a tap on the page.
    if (e.pointerType === 'mouse' && (document.pointerLockElement || e.button !== 0)) return;
    downs.set(e.pointerId, { x: e.clientX, y: e.clientY, at: performance.now(), before: snapshot(), target: e.target });
  }, true);
  window.addEventListener('pointercancel', (e) => { downs.delete(e.pointerId); }, true);
  window.addEventListener('pointerup', (e) => {
    const d = downs.get(e.pointerId);
    downs.delete(e.pointerId);
    if (!d || performance.now() - d.at > TAP.ms || Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP.move) return;
    if (!isEmptyTarget(d.target)) return;
    onTap(d.before, d.target as HTMLElement | null);
  }, true);
}

/**
 * Let a touch drag `el` sideways and throw it away past SWIPE_AWAY px (it follows the finger, then slides out);
 * shorter drags spring back. `onGone` hides it for real; `onTap`, if given, runs for a plain tap on it. A press on a
 * button inside it is left alone.
 */
export function swipeAway(el: HTMLElement, onGone: () => void, onTap?: () => void): void {
  let id: number | null = null, x0 = 0, y0 = 0, dx = 0, sideways = false;
  const reset = () => { el.style.translate = ''; el.style.opacity = ''; el.style.transition = ''; };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button, [data-press]')) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; sideways = false;
    el.style.transition = 'none';
    try { el.setPointerCapture?.(e.pointerId); } catch { /* a synthetic or ended pointer */ }
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    dx = e.clientX - x0;
    if (!sideways && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) sideways = true;
    if (!sideways) return;
    e.preventDefault();
    el.style.translate = `${dx}px 0`;
    el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 220));
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    if (sideways && Math.abs(dx) >= SWIPE_AWAY) {
      el.style.transition = 'translate .15s ease-out, opacity .15s ease-out';
      el.style.translate = `${Math.sign(dx) * 320}px 0`;
      el.style.opacity = '0';
      window.setTimeout(() => { onGone(); reset(); }, 160);
    } else {
      if (!sideways && onTap && Math.hypot(e.clientX - x0, e.clientY - y0) <= TAP.move) onTap();
      el.style.transition = 'translate .15s ease-out, opacity .15s ease-out';
      el.style.translate = '';
      el.style.opacity = '';
      window.setTimeout(reset, 160);
    }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
