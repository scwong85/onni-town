import data from '../data/tutorial.json';
import type { Device } from '../input';
import { bindingLabel, keyLabel, keymap, type Action } from '../input/keymap';
import { icon } from './icons';
import { leave } from './feel';
import { swipeAway } from './gestures';

/**
 * Onboarding: a short, replayable guide (controls, the screen, delivering, days, Stamps, subclasses) shown the first
 * time the game opens, plus one-time tips the first time something new happens. The words live in `data/tutorial.json`;
 * the controls come from the player's own bindings, so a rebound key is taught as bound.
 */

const SEEN = 'onni.tutorial';
const TIPS = 'onni.tips';

export interface TutorialPage { id: string; title: string; body: string; kind?: 'controls' | 'screen'; legend?: Record<string, [string, string]> }
export const tutorialPages = data.pages as TutorialPage[];
export const tutorialTips = data.tips as Record<string, string>;
/** The live HUD part a tip points at (it gets a pulsing outline while the tip is up). */
export const tipTargets = data.tipTargets as Record<string, string>;

const store = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export const tutorialSeen = (): boolean => store()?.getItem(SEEN) === '1';
export const markTutorialSeen = (): void => { try { store()?.setItem(SEEN, '1'); } catch { /* private mode */ } };

// ---- Controls, in the player's own words ------------------------------------------------------------

/** The label of an action on a device: the first bound key, or the pad button. */
export const actionLabel = (a: Action, device: Device): string => (device === 'gamepad' ? bindingLabel(a, 'gamepad') : keyLabel(keymap().keys[a].find(Boolean) ?? '')) || '—';
const k = (s: string): string => `<kbd>${s}</kbd>`;

/** What each control does, as [name, how] rows for a device. Pure: used by the page and by the tests. */
export function controlRows(device: Device): [string, string][] {
  if (device === 'touch') {
    return [
      ['Move', 'Hold the left half of the screen and drag: a stick appears under your thumb.'],
      ['Look around', 'Drag on the right half of the screen.'],
      ['Jump', `${k('Jump')} (hold in the air to glide with an umbrella).`],
      ['Interact', `${k(icon('hand'))} picks up, hands over, talks and rides.`],
      ['Throw', `Hold ${k(icon('throw'))}, aim the arc, let go.`],
      ['Drop', `${k(icon('drop'))} puts the parcel down.`],
      ['Sled and dash', `${k('Sled')} downhill, ${k('Dash')} for a burst of speed.`],
      ['Mail Hook', `${k('Hook')} casts the line; it glows when there is something to catch.`],
      ['Pets and special', `${k(icon('paw'))} sends a pet, or uses your subclass's move.`],
      ['Parcels list', 'Tap the parcel chip at the top right to open your deliveries; tap a row to follow it.'],
      ['Map and quests', 'The buttons at the screen edge. The cog is Settings.'],
    ];
  }
  const L = (a: Action) => k(actionLabel(a, device));
  const move = device === 'gamepad' ? k('Left stick') : (['up', 'left', 'down', 'right'] as const).map((a) => k(actionLabel(a, device))).join(' ');
  const look = device === 'gamepad' ? `${k('Right stick')} (${k('LB')} + right stick zooms)` : `Move the mouse (click the game first). ${k('Wheel')} zooms.`;
  return [
    ['Move', move],
    ['Look around', look],
    ['Jump', `${L('jump')} (hold in the air to glide with an umbrella).`],
    ['Interact', `${L('interact')} picks up, hands over, talks and rides.`],
    ['Throw', `Hold ${L('throw')}, aim the arc, let go.`],
    ['Drop', `${L('drop')} puts the parcel down.`],
    ['Sled and dash', `${L('sled')} downhill, ${L('dash')} for a burst of speed.`],
    ['Mail Hook', `${L('hook')} casts the line at a roof, a lamp or a loose parcel.`],
    ['Pets and special', `${L('send')} sends a pet, or uses your subclass's move.`],
    ['Follow a parcel', `${L('follow')} switches which parcel the arrow follows.`],
    ['Map and quests', `${L('map')} map, ${L('quests')} quests and favours.`],
    ['Pick a Stamp', device === 'gamepad' ? `${k(actionLabel('pick1', device))} ${k(actionLabel('pick2', device))} ${k(actionLabel('pick3', device))}` : `${k(actionLabel('pick1', device))} ${k(actionLabel('pick2', device))} ${k(actionLabel('pick3', device))}, or click a card.`],
    ['Settings', `${k(device === 'gamepad' ? 'Start' : 'Esc')}. You can rebind every key there.`],
  ];
}

// ---- The annotated screen --------------------------------------------------------------------------------

/** Where each HUD part sits in the mock-up, in per cent of the screen: [left, top, number]. */
const SPOTS: Record<'desktop' | 'touch', Record<string, [number, number]>> = {
  desktop: { round: [50, 5], clock: [50, 17], deliver: [50, 31], list: [86, 40], coins: [90, 14], book: [50, 90], prompt: [14, 82] },
  touch: { round: [12, 8], clock: [50, 8], deliver: [50, 26], list: [88, 40], coins: [78, 8], book: [10, 30], prompt: [30, 78] },
};
const ORDER = ['round', 'clock', 'deliver', 'list', 'coins', 'book', 'prompt'];

export function screenHtml(device: Device, legend: Record<string, [string, string]>): string {
  const spots = SPOTS[device === 'touch' ? 'touch' : 'desktop'];
  const dots = ORDER.map((id, i) => `<span class="tut-dot${id === 'deliver' || id === 'clock' ? ' hot' : ''}" style="left:${spots[id]![0]}%;top:${spots[id]![1]}%"><b>${i + 1}</b>${legend[id]![0]}</span>`).join('');
  const rows = ORDER.map((id, i) => `<li><b class="tut-n">${i + 1}</b><span><b>${legend[id]![0]}.</b> ${legend[id]![1]}</span></li>`).join('');
  return `<div class="tut-wrap"><div class="tut-screen${device === 'touch' ? ' touch' : ''}"><div class="tut-hero"></div>${dots}</div><ol class="tut-legend">${rows}</ol></div>`;
}

// ---- The guide --------------------------------------------------------------------------------------------

export interface Closable { close: () => void }

/** The guide over whatever screen is up. `onClose` runs once, after Skip, Done or Esc. */
export function showTutorial(device: Device, onClose: () => void = () => undefined, start = 0): Closable {
  let i = Math.max(0, Math.min(start, tutorialPages.length - 1));
  let view: Device = device;
  const root = document.createElement('div');
  root.className = 'ui screen tutorial';
  root.id = 'tutorial';
  root.style.zIndex = '40';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'How to play');
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    markTutorialSeen();
    leave(root);
    onClose();
  };
  const draw = (): void => {
    const p = tutorialPages[i]!;
    const last = i === tutorialPages.length - 1;
    let body = p.body;
    if (p.kind === 'controls') {
      const tabs = (['keyboard', 'touch', 'gamepad'] as const).map((d) => `<button class="tab${view === d ? ' on' : ''}" data-view="${d}" data-nav>${d === 'keyboard' ? 'Keyboard + mouse' : d === 'touch' ? 'Phone / tablet' : 'Controller'}</button>`).join('');
      body = `<div class="tabs tut-tabs">${tabs}</div><table class="tut-controls">${controlRows(view).map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
    } else if (p.kind === 'screen') body = screenHtml(view, p.legend!);
    root.innerHTML = `<div class="card tut-card"><div class="tut-step muted">${i + 1} / ${tutorialPages.length}</div><h2>${p.title}</h2><div class="tut-body">${body}</div>
      <div class="tut-foot"><div class="tut-dots">${tutorialPages.map((_, n) => `<i class="${n === i ? 'on' : ''}" data-go="${n}"></i>`).join('')}</div>
      <div class="tut-nav"><button class="btn small secondary" id="tut-skip" data-nav>${last ? 'Close' : 'Skip'}</button><span class="grow"></span>${i > 0 ? '<button class="btn small secondary" id="tut-prev" data-nav>Back</button>' : ''}<button class="btn" id="tut-next" data-nav>${last ? "Let's go" : 'Next'}</button></div></div></div>`;
    root.querySelector<HTMLElement>('#tut-next')?.focus({ preventScroll: true });
  };
  const go = (n: number): void => { if (n >= tutorialPages.length) { close(); return; } i = Math.max(0, n); draw(); };
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('#tut-next')) go(i + 1);
    else if (t.closest('#tut-prev')) go(i - 1);
    else if (t.closest('#tut-skip')) close();
    else if (t.closest<HTMLElement>('[data-go]')) go(Number(t.closest<HTMLElement>('[data-go]')!.dataset.go));
    else if (t.closest<HTMLElement>('[data-view]')) { view = t.closest<HTMLElement>('[data-view]')!.dataset.view as Device; draw(); }
  });
  function onKey(e: KeyboardEvent): void {
    // The guide owns the keyboard while it is up: the game under it must not move.
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'Enter') { if (e.key === 'Enter' && document.activeElement?.id === 'tut-skip') return; go(i + 1); }
    else if (e.key === 'ArrowLeft') go(i - 1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(root);
  draw();
  return { close };
}

// ---- The quick start (first launch) ---------------------------------------------------------------------

/** The few controls a new courier needs before the first step. */
export const QUICK_ROWS = ['Move', 'Look around', 'Jump', 'Interact', 'Throw'] as const;

/**
 * First launch: one small card with the controls for this device. "More help" opens the full guide; everything else is
 * taught on the live screen by the tips, the first time it matters.
 */
export function showQuickStart(device: Device, onMore: () => void, onClose: () => void = () => undefined): Closable {
  const root = document.createElement('div');
  root.className = 'ui screen tutorial quick';
  root.id = 'tutorial';
  root.style.zIndex = '40';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Quick start');
  const rows = controlRows(device).filter(([n]) => (QUICK_ROWS as readonly string[]).includes(n));
  root.innerHTML = `<div class="card tut-card"><h2>Quick start</h2><table class="tut-controls">${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>
    <p class="tut-goal">Pick up mail, then follow the <b>Deliver to</b> card at the top of the screen. We will point out the rest as you play.</p>
    <div class="tut-nav"><button class="btn small secondary" id="tut-more" data-nav>More help</button><span class="grow"></span><button class="btn" id="tut-next" data-nav>Got it</button></div></div>`;
  let closed = false;
  const finish = (more: boolean): void => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    markTutorialSeen();
    leave(root);
    onClose();
    if (more) onMore();
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape' || e.key === 'Enter') { if (e.key === 'Enter' && document.activeElement?.id === 'tut-more') return; finish(false); e.preventDefault(); e.stopPropagation(); }
  }
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('#tut-next')) finish(false);
    else if (t.closest('#tut-more')) finish(true);
  });
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(root);
  root.querySelector<HTMLElement>('#tut-next')?.focus({ preventScroll: true });
  return { close: () => finish(false) };
}

// ---- One-time tips -------------------------------------------------------------------------------------------

const seenTips = (): string[] => { try { return JSON.parse(store()?.getItem(TIPS) ?? '[]') as string[]; } catch { return []; } };

/** A small card at the bottom of the screen the first time something new happens. Never blocks play. */
export class Tips {
  private el = document.createElement('div');
  private done = new Set<string>(seenTips());
  private timer = 0;
  private current = '';
  private queue: string[] = [];
  /** When false (tests, e2e, or after the player turned the guide off) no tip is shown. */
  enabled = true;

  constructor() {
    this.el.id = 'tip';
    this.el.className = 'ui';
    this.el.style.display = 'none';
    // A click (or a tap on ✕) closes it; on a touch screen a tap or a sideways swipe does.
    this.el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest('.tip-ok')) return;
      e.preventDefault(); this.hide();
    });
    swipeAway(this.el, () => this.hide(), () => this.hide());
    document.body.appendChild(this.el);
  }

  /** Show tip `id` if it has not been shown before (and one is not already up: it waits its turn). */
  show(id: string, vars: Record<string, string> = {}): void {
    if (!this.enabled || this.done.has(id) || !tutorialTips[id] || this.queue.includes(id) || this.current === id) return;
    if (document.getElementById('title')) return; // the title page is a picture and a menu: the tip comes in the day
    if (this.current) { this.queue.push(id); return; }
    this.current = id;
    this.done.add(id);
    try { store()?.setItem(TIPS, JSON.stringify([...this.done])); } catch { /* private mode */ }
    const text = tutorialTips[id]!.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
    this.el.innerHTML = `<span class="tip-ico">${icon('star')}</span><span class="tip-text">${text}</span><button class="tip-ok" aria-label="Got it">${icon('close')}</button>`;
    this.el.style.display = 'flex';
    this.point(tipTargets[id]);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), 12000);
  }

  /** Outline the HUD part a tip is about, until the tip goes. */
  private point(selector: string | undefined): void {
    document.querySelectorAll('.coach-target').forEach((n) => n.classList.remove('coach-target'));
    if (selector) document.querySelector(selector)?.classList.add('coach-target');
  }

  hide(): void {
    if (!this.current) { this.el.style.display = 'none'; return; }
    this.point(undefined);
    window.clearTimeout(this.timer);
    this.el.style.display = 'none';
    this.current = '';
    const next = this.queue.shift();
    if (next) window.setTimeout(() => this.show(next), 600);
  }

  /** Forget which tips were shown (Settings → replay). */
  static reset(): void { try { store()?.removeItem(TIPS); } catch { /* private mode */ } }
}
