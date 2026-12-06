import type { StyleDef } from '../render/styles';

export interface SettingsState { freeCam: boolean; seeThrough: boolean; style: string }
export interface SettingsHandlers {
  onFreeCam(on: boolean): void;
  onSeeThrough(on: boolean): void;
  onStyle(id: string): void;
}

const KEY = 'onni.settings';

export function loadSettings(defaults: SettingsState): SettingsState {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return defaults; }
}

/** Small gear button + panel: camera mode, see-through, art style. Shortcuts: C, T, 1/2/3. */
export function createSettings(styles: readonly StyleDef[], init: SettingsState, h: SettingsHandlers) {
  const st = { ...init };
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const btn = document.createElement('button');
  btn.id = 'settings-btn';
  btn.className = 'ui';
  btn.textContent = '⚙';
  btn.title = 'Settings (Esc)';
  const panel = document.createElement('div');
  panel.id = 'settings-panel';
  panel.className = 'ui';
  document.body.append(btn, panel);

  const render = () => {
    panel.innerHTML = `<b>Settings</b>
      <label><input type="checkbox" data-k="free" ${st.freeCam ? 'checked' : ''}> Free camera <span class="muted">(C) right-drag to orbit, wheel to zoom</span></label>
      <label><input type="checkbox" data-k="see" ${st.seeThrough ? 'checked' : ''}> See-through walls <span class="muted">(T)</span></label>
      <div class="muted">Art style (1 / 2 / 3)</div>
      ${styles.map((s, i) => `<label><input type="radio" name="style" value="${s.id}" ${st.style === s.id ? 'checked' : ''}> ${i + 1}. ${s.name} <span class="muted">${s.blurb}</span></label>`).join('')}`;
  };
  render();
  const setFree = (on: boolean) => { st.freeCam = on; h.onFreeCam(on); save(); render(); };
  const setSee = (on: boolean) => { st.seeThrough = on; h.onSeeThrough(on); save(); render(); };
  const setStyle = (id: string) => { st.style = id; h.onStyle(id); save(); render(); };
  panel.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.k === 'free') setFree(el.checked);
    else if (el.dataset.k === 'see') setSee(el.checked);
    else if (el.name === 'style') setStyle(el.value);
    el.blur();
  });
  btn.addEventListener('click', () => { panel.classList.toggle('show'); btn.blur(); });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Escape') panel.classList.toggle('show');
    else if (e.code === 'KeyC') setFree(!st.freeCam);
    else if (e.code === 'KeyT') setSee(!st.seeThrough);
    else {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i >= 0 && i < styles.length) setStyle(styles[i]!.id);
    }
  });
  h.onFreeCam(st.freeCam); h.onSeeThrough(st.seeThrough);
  return { state: st };
}
