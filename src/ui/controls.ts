/**
 * Settings → Controls: every action with two keyboard/mouse bindings and a controller button. Click (or press A on)
 * a binding, then press the key, mouse button or controller button you want; Esc cancels, Backspace clears.
 * A binding already used by another action in the same context moves here (and the line says so). Reset puts back
 * the defaults.
 */
import {
  ACTIONS, bindKey, bindPad, DEFAULT_KEYMAP, KEY_RESERVED, keyLabel, keymap, PAD_RESERVED, padLabel, setKeymap, setRebinding, type Action,
} from '../input/keymap';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const nameOf = (a: Action) => ACTIONS.find((d) => d.id === a)!.name;

export function controlsHtml(note = ''): string {
  const k = keymap();
  const groups = [...new Set(ACTIONS.map((a) => a.group))];
  return `<p class="muted">Click a binding, then press the key, mouse button or controller button you want. Esc cancels; Backspace clears it.</p>
    <p class="ctl-note" id="ctl-note" aria-live="polite">${esc(note)}</p>
    <table class="ctl"><thead><tr><th></th><th>Key</th><th>Also</th><th>Controller</th></tr></thead>
    ${groups.map((g) => `<tbody><tr><th colspan="4" class="ctl-group">${g}</th></tr>${ACTIONS.filter((a) => a.group === g).map((a) => `<tr>
      <td>${esc(a.name)}</td>
      ${([0, 1] as const).map((i) => `<td><button class="ctl-bind${k.keys[a.id][i] ? '' : ' empty'}" id="bind-${a.id}-${i}" data-bind="${a.id}" data-slot="${i}" data-nav>${esc(keyLabel(k.keys[a.id][i]) || '—')}</button></td>`).join('')}
      <td>${a.noPad ? '<span class="muted">stick</span>' : `<button class="ctl-bind${k.pad[a.id] === undefined ? ' empty' : ''}" id="bind-${a.id}-pad" data-bind="${a.id}" data-slot="pad" data-nav>${esc(padLabel(k.pad[a.id]) || '—')}</button>`}</td>
    </tr>`).join('')}</tbody>`).join('')}</table>
    <p><button class="btn small" id="ctl-reset" data-nav>Reset to defaults</button> <span class="muted">Esc / Start always opens settings, and A / B / the D-pad still move around the menus.</span></p>`;
}

/** Wire the table in `root`. `redraw(note)` redraws the tab with a line of feedback. */
export function bindControls(root: HTMLElement, redraw: (note?: string) => void): void {
  root.querySelector('#ctl-reset')?.addEventListener('click', () => { setKeymap(DEFAULT_KEYMAP); redraw('Back to the defaults.'); });
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-bind]')) {
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const action = b.dataset.bind as Action, slot = b.dataset.slot!;
      if (slot === 'pad') listenPad(b, action, redraw); else listenKey(b, action, Number(slot) as 0 | 1, redraw);
    });
  }
}

/** Who had `input` before (another action in the same context): it lost it. */
function moved(before: ReturnType<typeof keymap>, action: Action, has: (k: ReturnType<typeof keymap>, a: Action) => boolean): string {
  const lost = ACTIONS.filter((a) => a.id !== action && has(before, a.id) && !has(keymap(), a.id));
  return lost.length ? ` (taken from ${lost.map((a) => nameOf(a.id)).join(', ')}, which needs a new one)` : '';
}

function listenKey(b: HTMLButtonElement, action: Action, slot: 0 | 1, redraw: (note?: string) => void): void {
  b.textContent = 'Press a key…';
  b.classList.add('listening');
  setRebinding(true);
  const done = (note?: string) => {
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('mousedown', mouse, true);
    window.removeEventListener('contextmenu', menu, true);
    setTimeout(() => setRebinding(false), 0);
    redraw(note);
  };
  const take = (code: string) => {
    const before = keymap();
    const prev = before.keys[action][slot];
    setKeymap(bindKey(before, action, slot, code));
    done(code ? `${nameOf(action)}: ${keyLabel(code)}${moved(before, action, (k, a) => k.keys[a].includes(code))}.` : `${nameOf(action)}: ${keyLabel(prev) || 'nothing'} cleared.`);
  };
  const key = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === KEY_RESERVED) { done('Cancelled.'); return; }
    if (e.code === 'Backspace' || e.code === 'Delete') { take(''); return; }
    take(e.code);
  };
  // The click that started listening has gone by; the next mouse press is the binding.
  const mouse = (e: MouseEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    take(`Mouse${e.button}`);
  };
  const menu = (e: Event) => e.preventDefault();
  // At once: a quick press right after the click must not slip by.
  window.addEventListener('keydown', key, true);
  window.addEventListener('mousedown', mouse, true);
  window.addEventListener('contextmenu', menu, true);
}

function listenPad(b: HTMLButtonElement, action: Action, redraw: (note?: string) => void): void {
  b.textContent = 'Press a button…';
  b.classList.add('listening');
  setRebinding(true);
  const pressed = (): boolean[] => {
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p && p.connected);
    return pad ? pad.buttons.map((x) => x.pressed || (x.value ?? 0) > 0.5) : [];
  };
  // What is held as this opens (the A that opened it) doesn't count until it is let go; any other press does, at once.
  let held = pressed();
  const start = performance.now();
  const finish = (note: string) => { window.removeEventListener('keydown', key, true); setTimeout(() => setRebinding(false), 0); redraw(note); };
  const key = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === 'Backspace' || e.code === 'Delete') {
      const before = keymap();
      setKeymap(bindPad(before, action, null));
      done = true; finish(`${nameOf(action)}: controller button cleared.`);
    } else { done = true; finish('Cancelled.'); }
  };
  let done = false;
  window.addEventListener('keydown', key, true);
  const tick = () => {
    if (done) return;
    if (!b.isConnected || performance.now() - start > 8000) { done = true; finish('No button pressed.'); return; }
    const down = pressed();
    held = held.map((h, i) => h && Boolean(down[i]));
    const i = down.findIndex((d, i) => d && !held[i]);
    if (i < 0) { requestAnimationFrame(tick); return; }
    done = true;
    if (i === PAD_RESERVED) { finish('Start always opens settings: pick another.'); return; }
    if (i > 15) { finish('That button isn\'t on a standard controller: pick another.'); return; }
    const before = keymap();
    setKeymap(bindPad(before, action, i));
    finish(`${nameOf(action)}: ${padLabel(i)}${moved(before, action, (k, a) => k.pad[a] === i)}.`);
  };
  requestAnimationFrame(tick);
}
