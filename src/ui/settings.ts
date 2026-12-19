import type { StyleDef } from '../render/styles';
import { icon } from './icons';
import { bindingLabel, keyIs } from '../input/keymap';
import { bindControls, controlsHtml } from './controls';

export interface SettingsState {
  seeThrough: boolean; /** Set once the see-through default (on) has been applied to a stored setting. */ seeDefault?: boolean; style: string; volume: number; reduceMotion: boolean;
  /** Touch camera (graphics PR 1): flip the drag's turn or tilt, and how fast it turns (0.5–2). */
  camInvertX?: boolean; camInvertY?: boolean; camSens?: number;
  /** Graphics PR 4: sound effects and UI sounds (0–1), and a buzz on touch screens that can. */
  sfx?: number; haptics?: boolean;
  /** Graphics PR 9: menus and HUD at 90 / 100 / 115 %, and delivery tints safe for colour-blind players. */
  uiScale?: number; colourSafe?: boolean;
  /** M29: keep the secondary HUD bright while walking (it fades by default). */
  hudAlways?: boolean;
}
export interface SettingsHandlers {
  onSeeThrough(on: boolean): void;
  onStyle(id: string): void;
  onVolume(v: number): void;
  onSfx?(v: number): void;
  onHaptics?(on: boolean): void;
  onUiScale?(k: number): void;
  onColourSafe?(on: boolean): void;
  /** M16: no hit-stop, camera punch-in or stamp slam. */
  onReduceMotion(on: boolean): void;
  /** Balancing pass: open the Round log. */
  onRoundLog?(): void;
  /** Quit to title during a round (the run stays saved from its last dawn or shop visit). Only offered while `canQuit()`. */
  onQuitToTitle?(): void;
  /** Onboarding: reopen the How to play guide. */
  onTutorial?(): void;
  /** F3: the guided steps switch (on/off) and Replay. */
  guideOn?(): boolean;
  onGuide?(on: boolean): void;
  onGuideReplay?(): void;
  canQuit?(): boolean;
  /** PWA: an Install button (or how to install) for Settings → Game, and its click. */
  installHtml?(): string;
  onInstall?(): void;
}

const KEY = 'onni.settings';

export function loadSettings(defaults: SettingsState): SettingsState {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return defaults; }
}

/** Gear button + a tabbed settings panel (Game, Camera, Audio, Display, Accessibility). Shortcuts: T, Esc. */
export function createSettings(styles: readonly StyleDef[], init: SettingsState, h: SettingsHandlers) {
  const st = { ...init };
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const btn = document.createElement('button');
  btn.id = 'settings-btn';
  btn.className = 'ui';
  btn.innerHTML = icon('settings');
  btn.title = 'Settings (Esc)';
  const panel = document.createElement('div');
  panel.id = 'settings-panel';
  panel.className = 'ui';
  document.body.append(btn, panel);

  /** Graphics PR 9: a full panel with tabs instead of the little corner box; UX: front and centre, with a ✕. */
  const TABS = [['game', 'Game'], ['controls', 'Controls'], ['camera', 'Camera'], ['audio', 'Audio'], ['display', 'Display'], ['access', 'Accessibility']] as const;
  let tab: (typeof TABS)[number][0] = 'game';
  let ctlNote = '';
  let quitAsk = false;
  const render = () => {
    const sec = (id: string, html: string) => `<section data-sec="${id}"${tab === id ? '' : ' hidden'}>${html}</section>`;
    panel.innerHTML = `<div class="set-head"><b>Settings</b> <span class="muted">(Esc / Start)</span></div>
      <div class="tabs" role="tablist">${TABS.map(([id, name]) => `<button class="tab${tab === id ? ' on' : ''}" data-tab="${id}" role="tab" aria-selected="${tab === id}" data-nav>${name}</button>`).join('')}</div>
      ${sec('game', `<label><input type="checkbox" data-k="see" ${st.seeThrough ? 'checked' : ''}> See-through walls <span class="muted">(${bindingLabel('seeThrough') || '—'}${bindingLabel('seeThrough', 'gamepad') ? `, ${bindingLabel('seeThrough', 'gamepad')}` : ''})</span></label>
      ${h.onTutorial ? '<p><button class="btn small" id="tutorial-btn">How to play</button> <span class="muted">controls, the screen, delivering, Stamps and subclasses</span></p>' : ''}${h.onGuide ? `<p><label><input type="checkbox" data-k="guide" ${h.guideOn?.() ? 'checked' : ''}> Guided steps</label> <button class="btn small secondary" id="guide-replay">Replay</button> <span class="muted">first-play steps that pause the game until you do the highlighted action</span></p>` : ''}<p><button class="btn small" id="round-log-btn">Round log</button> <span class="muted">your last rounds, to copy into a play-test report</span></p>${h.installHtml?.() ?? ''}${h.canQuit?.() ? `<p><button class="btn small" id="quit-title-btn">${quitAsk ? 'Quit? Tap again to confirm' : 'Quit to title'}</button> <span class="muted">${quitAsk ? 'this day starts over when you continue' : 'your run is kept; today restarts'}</span></p>` : ''}`)}
      ${sec('controls', controlsHtml(ctlNote))}
      ${sec('camera', `<p class="muted">Click the game, then move the mouse to look (Esc frees the mouse), or right-drag; right stick; drag on a touch screen. Wheel or LB + right stick to zoom; ${bindingLabel('camLeft') || '(unbound)'} and ${bindingLabel('camRight') || '(unbound)'} turn it 45° (Settings → Controls).</p>
      <div class="muted cam-touch">Touch camera</div>
      <label class="cam-touch"><input type="checkbox" data-k="invx" ${st.camInvertX ? 'checked' : ''}> Invert left / right <span class="muted">(a drag to the right turns the view left)</span></label>
      <label class="cam-touch"><input type="checkbox" data-k="invy" ${st.camInvertY ? 'checked' : ''}> Invert up / down</label>
      <label class="cam-touch">Drag speed <input type="range" data-k="sens" min="0.5" max="2" step="0.1" value="${st.camSens ?? 1}" style="vertical-align:middle"></label>`)}
      ${sec('audio', `<label>Music <input type="range" data-k="vol" min="0" max="1" step="0.05" value="${st.volume}" style="vertical-align:middle"></label>
      <label>Sounds <input type="range" data-k="sfx" min="0" max="1" step="0.05" value="${st.sfx ?? 0.8}" style="vertical-align:middle"></label>
      <label class="cam-touch"><input type="checkbox" data-k="haptics" ${st.haptics !== false ? 'checked' : ''}> Vibrate on pick-up, delivery and drops <span class="muted">(Android)</span></label>`)}
      ${sec('display', `<div class="muted">Menu and HUD size</div>
      <div class="seg">${[0.9, 1, 1.15].map((k) => `<label><input type="radio" name="uiscale" value="${k}" ${(st.uiScale ?? 1) === k ? 'checked' : ''}> ${Math.round(k * 100)}%</label>`).join('')}</div>
      <div class="muted">Art style</div>
      ${styles.map((s) => `<label><input type="radio" name="style" value="${s.id}" ${st.style === s.id ? 'checked' : ''}> ${s.name} <span class="muted">${s.blurb}</span></label>`).join('')}`)}
      ${sec('access', `<label><input type="checkbox" data-k="motion" ${st.reduceMotion ? 'checked' : ''}> Reduce motion <span class="muted">(no hit-stop, camera punch-in, stamp slam or screen fades)</span></label>
      <label><input type="checkbox" data-k="cbsafe" ${st.colourSafe ? 'checked' : ''}> Colour-blind-safe delivery colours <span class="muted">(and numbers on the arrows)</span></label>
      <label><input type="checkbox" data-k="hudalways" ${st.hudAlways ? 'checked' : ''}> Keep the HUD bright while walking <span class="muted">(coins, day info and the wish chip fade while you move)</span></label>`)}
      <button class="btn tiny secondary" id="settings-close" aria-label="Close settings" title="Close (Esc)" data-sound="back">✕</button>`;
  };
  const draw = () => {
    render();
    panel.classList.toggle('wide', tab === 'controls');
    if (tab === 'controls') {
      const sec = panel.querySelector<HTMLElement>('[data-sec="controls"]');
      if (sec) bindControls(sec, (note) => { ctlNote = note ?? ''; const focus = document.activeElement?.id; draw(); if (focus) panel.querySelector<HTMLElement>(`#${focus}`)?.focus(); });
    }
  };
  draw();
  const setSee = (on: boolean) => { st.seeThrough = on; h.onSeeThrough(on); save(); draw(); };
  const setStyle = (id: string) => { st.style = id; h.onStyle(id); save(); draw(); };
  panel.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.k === 'see') setSee(el.checked);
    else if (el.dataset.k === 'motion') { st.reduceMotion = el.checked; h.onReduceMotion(el.checked); save(); }
    else if (el.dataset.k === 'hudalways') { st.hudAlways = el.checked; document.body.classList.toggle('hud-always', el.checked); save(); }
    else if (el.name === 'style') setStyle(el.value);
    else if (el.dataset.k === 'vol') { st.volume = Number(el.value); h.onVolume(st.volume); save(); }
    else if (el.dataset.k === 'invx') { st.camInvertX = el.checked; save(); }
    else if (el.dataset.k === 'invy') { st.camInvertY = el.checked; save(); }
    else if (el.dataset.k === 'sens') { st.camSens = Number(el.value); save(); }
    else if (el.dataset.k === 'sfx') { st.sfx = Number(el.value); h.onSfx?.(st.sfx); save(); }
    else if (el.dataset.k === 'guide') h.onGuide?.(el.checked);
    else if (el.dataset.k === 'haptics') { st.haptics = el.checked; h.onHaptics?.(el.checked); save(); }
    else if (el.name === 'uiscale') { st.uiScale = Number(el.value); h.onUiScale?.(st.uiScale); save(); }
    else if (el.dataset.k === 'cbsafe') { st.colourSafe = el.checked; h.onColourSafe?.(el.checked); save(); }
    el.blur();
  });
  const flip = () => { quitAsk = false; if (!panel.classList.contains('show')) draw(); panel.classList.toggle('show'); };
  btn.addEventListener('click', () => { flip(); btn.blur(); });
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.id === 'tutorial-btn') { panel.classList.remove('show'); h.onTutorial?.(); }
    if (t.id === 'guide-replay') { h.onGuideReplay?.(); panel.classList.remove('show'); }
    if (t.id === 'round-log-btn') { panel.classList.remove('show'); h.onRoundLog?.(); }
    if (t.id === 'quit-title-btn') {
      if (!quitAsk) { quitAsk = true; draw(); panel.querySelector<HTMLElement>('#quit-title-btn')?.focus(); return; }
      quitAsk = false; panel.classList.remove('show'); h.onQuitToTitle?.(); return;
    }
    if (t.id === 'install-app') h.onInstall?.();
    if (t.closest('#settings-close')) { panel.classList.remove('show'); return; }
    const tb = t.closest<HTMLElement>('[data-tab]');
    if (tb) { tab = tb.dataset.tab as typeof tab; ctlNote = ''; draw(); panel.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.focus(); }
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Escape') flip();
    else if (keyIs(e.code, 'seeThrough') && !(e.target instanceof HTMLInputElement && e.target.type === 'text')) setSee(!st.seeThrough);
  });
  h.onSeeThrough(st.seeThrough); h.onVolume(st.volume); h.onReduceMotion(st.reduceMotion); h.onSfx?.(st.sfx ?? 0.8); h.onHaptics?.(st.haptics !== false);
  h.onUiScale?.(st.uiScale ?? 1); h.onColourSafe?.(Boolean(st.colourSafe));
  document.body.classList.toggle('hud-always', Boolean(st.hudAlways));
  return {
    state: st, panel,
    toggle: flip,
    close: () => panel.classList.remove('show'),
    toggleSee: () => setSee(!st.seeThrough),
    redraw: () => draw(),
  };
}
