import movesJson from '../data/moves.json';
import type { Device } from '../input';
import type { Action } from '../input/keymap';
import type { Look } from '../sim/content';
import type { MoveButton, MoveClip, MovePress } from '../render/movetrack';
import type { MoveStage } from '../render/movestage';
import { courierTheme } from '../sim/round';
import { stylesOf } from '../sim/stamps';
import { leave } from './feel';
import { icon, type IconName } from './icons';
import { actionLabel } from './tutorial';

/**
 * "How Wilma moves": a dialog with a live little scene for each of a courier's moves, and one for what a subclass
 * changes. It opens by itself the first time a courier is picked for a round (or hired in free play) and the first
 * time a subclass is taken; after that from the See moves buttons. The scenes are data (src/data/moves.json), played by
 * render/movestage.ts.
 */
export interface MoveSet { clips: MoveClip[]; /** What a subclass gives up, in a line. */ cost?: string }
const SETS = movesJson as unknown as Record<string, MoveSet>;
/** `wilma`, or `wilma.a` for a subclass. */
export const movesId = (courier: string, sub?: string): string => (sub ? `${courier}.${sub}` : courier);
export const movesOf = (courier: string, sub?: string): MoveSet | undefined => SETS[movesId(courier, sub)];
export const allMoves: Readonly<Record<string, MoveSet>> = SETS;

// ---- Once only ------------------------------------------------------------------------------------------------------
const SEEN = 'onni.moves';
const store = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
/** Kept in memory too, so that without storage (private mode) it still opens once a visit, not every time. */
const thisVisit = new Set<string>();
const seen = (): string[] => { try { const v: unknown = JSON.parse(store()?.getItem(SEEN) ?? '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
export const movesSeen = (id: string): boolean => thisVisit.has(id) || seen().includes(id);
export function markMovesSeen(id: string): void {
  if (movesSeen(id)) return;
  thisVisit.add(id);
  try { store()?.setItem(SEEN, JSON.stringify([...seen(), id])); } catch { /* private mode */ }
}
/** Settings' "play the guided steps again" brings these back too. */
export function forgetMoves(): void { thisVisit.clear(); try { store()?.removeItem(SEEN); } catch { /* private mode */ } }
/** Whether it may open by itself: off in browser tests unless they ask (`?moves=1`). The buttons always work. */
let auto = true;
export const setMovesAuto = (on: boolean): void => { auto = on; };

// ---- What main.ts lends -----------------------------------------------------------------------------------------------
type StageFactory = (canvas: HTMLCanvasElement, courier: string, look: Look, onPress: (down: readonly MovePress[]) => void) => MoveStage;
let stageFactory: StageFactory | null = null;
let deviceNow: () => Device = () => 'keyboard';
let lookNow: (courier: string) => Look = () => ({});
export function setMoveStage(f: StageFactory | null, device: () => Device, look: (courier: string) => Look): void { stageFactory = f; deviceNow = device; lookNow = look; }
/** The scene now up (for tests and screenshots). */
let stageUp: MoveStage | null = null;
export const movesStage = (): MoveStage | null => stageUp;

const TOUCH: Partial<Record<Action, IconName>> = { interact: 'hand', throw: 'throw', drop: 'drop', send: 'paw' };
const WORD: Partial<Record<Action, string>> = { jump: 'Jump', sled: 'Sled', dash: 'Dash', hook: 'Hook' };
const NAMES: Partial<Record<Action | 'move', string>> = { move: 'Move', jump: 'Jump', interact: 'Interact', throw: 'Throw', drop: 'Drop', send: 'Send', sled: 'Sled', dash: 'Dash', hook: 'Hook' };
/** A scene's button as it is on the device in use: the bound keys, the controller's button, or the button on the screen. */
export function buttonHtml(b: MoveButton, device: Device): string {
  if (b.action === 'move') {
    if (device === 'touch') return '<kbd>Stick</kbd>';
    if (device === 'gamepad') return '<kbd>Left stick</kbd>';
    return (['up', 'left', 'down', 'right'] as const).map((a) => `<kbd>${actionLabel(a, device)}</kbd>`).join('');
  }
  if (device === 'touch') { const pic = (b.touch as IconName | undefined) ?? TOUCH[b.action]; return `<kbd class="pic">${pic ? icon(pic) : WORD[b.action] ?? b.action}</kbd>`; }
  return `<kbd>${actionLabel(b.action, device)}</kbd>`;
}

// ---- The dialog ---------------------------------------------------------------------------------------------------------
export interface MovesDialog { close: () => void }
const reduced = (): boolean => document.body.classList.contains('reduce-motion');
let open: MovesDialog | null = null;

/** Opens over whatever is up. `onClose` runs once, however it is closed. */
export function showMoves(courier: string, sub?: string, onClose: () => void = () => undefined): MovesDialog | null {
  const found = movesOf(courier, sub);
  if (!found) return null;
  open?.close();
  markMovesSeen(movesId(courier, sub));
  const theme = courierTheme(courier), style = sub ? stylesOf(courier).find((s) => s.id === sub) : undefined, clips = found.clips;
  const before = document.activeElement as HTMLElement | null;
  const root = document.createElement('div');
  root.className = 'ui screen moves';
  root.id = 'moves';
  root.style.zIndex = '40';
  root.style.setProperty('--c', style?.color ?? theme.color);
  root.style.setProperty('--cs', theme.soft);
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'mv-title');
  let i = 0, still = 0, device = deviceNow(), closed = false, calm = reduced();
  const canvas = document.createElement('canvas');
  canvas.className = 'mv-canvas';
  canvas.id = 'mv-canvas';
  canvas.setAttribute('role', 'img');
  const lone = clips.length === 1;
  root.innerHTML = `<div class="card mv-card">
    <div class="mv-head"><h2 id="mv-title">${style ? `${theme.name} · ${style.name}` : `How ${theme.name} moves`}</h2><button class="btn tiny secondary" id="mv-x" data-sound="back" aria-label="Close">✕</button></div>
    <div class="mv-main"><div class="mv-stage" id="mv-stage"></div>
      <div class="mv-text"><div class="mv-words" id="mv-words" aria-live="polite"></div>
        ${found.cost ? `<p class="mv-cost" id="mv-cost"><b>Gives up:</b> ${found.cost}</p>` : ''}</div></div>
    <div class="mv-foot">
      <button class="btn small secondary" id="mv-skip" data-sound="back"${lone ? ' hidden' : ''}>Skip</button>
      <button class="btn small secondary" id="mv-step" hidden>Next moment</button>
      <span class="mv-dots" aria-hidden="true"${lone ? ' hidden' : ''}>${clips.map((_, n) => `<i data-go="${n}"></i>`).join('')}</span>
      <button class="btn small secondary" id="mv-prev"${lone ? ' hidden' : ''}>Back</button>
      <button class="btn small" id="mv-next" data-pad-start></button></div></div>`;
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  let stage: MoveStage | null = null;
  /** The buttons light up as the scene presses them. */
  const press = (down: readonly MovePress[]): void => {
    root.querySelectorAll<HTMLElement>('.mv-btn').forEach((el, n) => el.classList.toggle('down', down.some((d) => d.action === el.dataset.action && (d.row ?? n) === n)));
  };
  if (stageFactory) {
    try { stage = stageFactory(canvas, courier, lookNow(courier), press); } catch (err) { console.warn('moves stage', err); }
  }
  stageUp = stage;
  if (stage) $('#mv-stage').append(canvas); else $('.mv-main').classList.add('plain');

  const words = (): void => {
    const c = clips[i]!;
    $('#mv-words').innerHTML = `<h3 id="mv-name">${c.title}</h3>
      <div class="mv-btns">${c.buttons.map((b) => `<div class="mv-btn" data-action="${b.action}"><span class="mv-keys">${buttonHtml(b, device)}</span><span><b>${NAMES[b.action] ?? b.action}</b> ${b.how}</span></div>`).join('')}</div>
      <p id="mv-caption">${c.caption}</p>`;
    canvas.setAttribute('aria-label', `${c.title}: ${c.caption}`);
  };
  const pose = (): void => {
    const c = clips[i]!;
    stage?.still(calm ? c.stills[still % c.stills.length]! : null);
    $('#mv-step').hidden = !calm || !stage;
  };
  const draw = (): void => {
    const last = i === clips.length - 1;
    words();
    stage?.play(clips[i]!);
    pose();
    root.querySelectorAll('.mv-dots i').forEach((d, n) => d.classList.toggle('on', n === i));
    $<HTMLButtonElement>('#mv-prev').disabled = i === 0;
    $('#mv-next').textContent = last ? 'Got it' : 'Next';
    root.dataset.clip = clips[i]!.id;
    if (i === 0 && document.activeElement?.id === 'mv-prev') $('#mv-next').focus({ preventScroll: true }); // (Back just went dead under the focus)
  };
  const go = (n: number): void => { if (n >= clips.length) { close(); return; } if (n < 0 || n === i) return; i = n; still = 0; draw(); };
  const close = (): void => {
    if (closed) return;
    closed = true;
    open = null;
    window.clearInterval(watch);
    window.removeEventListener('keydown', onKey, true);
    stage?.dispose();
    if (stageUp === stage) stageUp = null;
    leave(root);
    if (before?.isConnected) before.focus({ preventScroll: true });
    onClose();
  };
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('#mv-next')) go(i + 1);
    else if (t.closest('#mv-prev')) go(i - 1);
    else if (t.closest('#mv-skip, #mv-x')) close();
    else if (t.closest('#mv-step')) { still++; pose(); }
    else if (t.closest<HTMLElement>('[data-go]')) go(Number(t.closest<HTMLElement>('[data-go]')!.dataset.go));
  });
  function onKey(e: KeyboardEvent): void {
    // The dialog has the keyboard while it is up: nothing under it (the shop's keys, the game) may answer.
    e.stopPropagation();
    if (e.key === 'Escape') { close(); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { if (i < clips.length - 1) go(i + 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { go(i - 1); e.preventDefault(); }
    else if (e.key === 'Tab') {
      const all = [...root.querySelectorAll<HTMLButtonElement>('button:not([disabled]):not([hidden])')], at = all.indexOf(document.activeElement as HTMLButtonElement);
      all[(at + (e.shiftKey ? all.length - 1 : 1) + (at < 0 && e.shiftKey ? 1 : 0)) % all.length]?.focus();
      e.preventDefault();
    }
  }
  window.addEventListener('keydown', onKey, true);
  // The words follow the hands: pick up a controller and the buttons change. So does the reduce-motion setting.
  const watch = window.setInterval(() => {
    const d = deviceNow(), r = reduced();
    if (d !== device) { device = d; words(); }
    if (r !== calm) { calm = r; pose(); }
  }, 200);
  document.body.appendChild(root);
  draw();
  $('#mv-next').focus({ preventScroll: true });
  open = { close };
  return open;
}

/** The first time only: a courier picked (or hired), a subclass taken. True when it opened. */
export function firstMoves(courier: string, sub?: string, onClose?: () => void): boolean {
  if (!auto || movesSeen(movesId(courier, sub))) return false;
  return Boolean(showMoves(courier, sub, onClose));
}
