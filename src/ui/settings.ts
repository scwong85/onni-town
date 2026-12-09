import type { StyleDef } from '../render/styles';
import { icon } from './icons';

export interface SettingsState {
  seeThrough: boolean; style: string; volume: number; reduceMotion: boolean;
  /** Touch camera (graphics PR 1): flip the drag's turn or tilt, and how fast it turns (0.5–2). */
  camInvertX?: boolean; camInvertY?: boolean; camSens?: number;
  /** Graphics PR 4: sound effects and UI sounds (0–1), and a buzz on touch screens that can. */
  sfx?: number; haptics?: boolean;
}
export interface SettingsHandlers {
  onSeeThrough(on: boolean): void;
  onStyle(id: string): void;
  onVolume(v: number): void;
  onSfx?(v: number): void;
  onHaptics?(on: boolean): void;
  /** M16: no hit-stop, camera punch-in or stamp slam. */
  onReduceMotion(on: boolean): void;
  /** Balancing pass: open the Round log. */
  onRoundLog?(): void;
}

const KEY = 'onni.settings';

export function loadSettings(defaults: SettingsState): SettingsState {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return defaults; }
}

/** Small gear button + panel: see-through, motion, music, art style. Shortcuts: T, Esc. */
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

  const render = () => {
    panel.innerHTML = `<b>Settings</b> <span class="muted">(Esc / Start)</span>
      <p class="muted">Camera: click the game, then move the mouse to look (Esc frees the mouse), or right-drag; right stick; drag on a touch screen. Wheel or LB + right stick to zoom; Q / E turn it 45°.</p>
      <label><input type="checkbox" data-k="see" ${st.seeThrough ? 'checked' : ''}> See-through walls <span class="muted">(T, L3)</span></label>
      <div class="muted cam-touch">Touch camera</div>
      <label class="cam-touch"><input type="checkbox" data-k="invx" ${st.camInvertX ? 'checked' : ''}> Invert left / right <span class="muted">(a drag to the right turns the view left)</span></label>
      <label class="cam-touch"><input type="checkbox" data-k="invy" ${st.camInvertY ? 'checked' : ''}> Invert up / down</label>
      <label class="cam-touch">Drag speed <input type="range" data-k="sens" min="0.5" max="2" step="0.1" value="${st.camSens ?? 1}" style="vertical-align:middle"></label>
      <label><input type="checkbox" data-k="motion" ${st.reduceMotion ? 'checked' : ''}> Reduce motion <span class="muted">(no hit-stop, camera punch-in or stamp slam)</span></label>
      <p><button class="btn small" id="round-log-btn">Round log</button> <span class="muted">your last rounds, to copy into a play-test report</span></p>
      <label>Music <input type="range" data-k="vol" min="0" max="1" step="0.05" value="${st.volume}" style="vertical-align:middle"></label>
      <label>Sounds <input type="range" data-k="sfx" min="0" max="1" step="0.05" value="${st.sfx ?? 0.8}" style="vertical-align:middle"></label>
      <label class="cam-touch"><input type="checkbox" data-k="haptics" ${st.haptics !== false ? 'checked' : ''}> Vibrate on pick-up, delivery and drops <span class="muted">(Android)</span></label>
      <div class="muted">Art style</div>
      ${styles.map((s, i) => `<label><input type="radio" name="style" value="${s.id}" ${st.style === s.id ? 'checked' : ''}> ${s.name} <span class="muted">${s.blurb}</span></label>`).join('')}`;
  };
  render();
  const setSee = (on: boolean) => { st.seeThrough = on; h.onSeeThrough(on); save(); render(); };
  const setStyle = (id: string) => { st.style = id; h.onStyle(id); save(); render(); };
  panel.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.k === 'see') setSee(el.checked);
    else if (el.dataset.k === 'motion') { st.reduceMotion = el.checked; h.onReduceMotion(el.checked); save(); }
    else if (el.name === 'style') setStyle(el.value);
    else if (el.dataset.k === 'vol') { st.volume = Number(el.value); h.onVolume(st.volume); save(); }
    else if (el.dataset.k === 'invx') { st.camInvertX = el.checked; save(); }
    else if (el.dataset.k === 'invy') { st.camInvertY = el.checked; save(); }
    else if (el.dataset.k === 'sens') { st.camSens = Number(el.value); save(); }
    else if (el.dataset.k === 'sfx') { st.sfx = Number(el.value); h.onSfx?.(st.sfx); save(); }
    else if (el.dataset.k === 'haptics') { st.haptics = el.checked; h.onHaptics?.(el.checked); save(); }
    el.blur();
  });
  btn.addEventListener('click', () => { panel.classList.toggle('show'); btn.blur(); });
  panel.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).id === 'round-log-btn') { panel.classList.remove('show'); h.onRoundLog?.(); }
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Escape') panel.classList.toggle('show');
    else if (e.code === 'KeyT') setSee(!st.seeThrough);
  });
  h.onSeeThrough(st.seeThrough); h.onVolume(st.volume); h.onReduceMotion(st.reduceMotion); h.onSfx?.(st.sfx ?? 0.8); h.onHaptics?.(st.haptics !== false);
  return {
    state: st, panel,
    toggle: () => panel.classList.toggle('show'),
    close: () => panel.classList.remove('show'),
    toggleSee: () => setSee(!st.seeThrough),
  };
}
