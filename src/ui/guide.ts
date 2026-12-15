import type { Device } from '../input';
import { bindingLabel, keyLabel, keymap, type Action } from '../input/keymap';
import { Button, type InputFrame } from '../sim/input';
import { dueStep, fill, stepDefs, type GuideCtx, type StepAction, type StepId } from './guideflow';

/**
 * F3 guided steps. A step pauses the courier (an AWAY frame goes to the sim, so a solo day waits and a co-op day waits
 * only when everyone is held) until the player does the highlighted action; that action is let through, so it also
 * does its job. The words and keys follow the device the player last used and their own bindings.
 */
const SEEN = 'onni.guide';
const OFF = 'onni.guide.off';
const store = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const readSeen = (): string[] => { try { return JSON.parse(store()?.getItem(SEEN) ?? '[]') as string[]; } catch { return []; } };

const BIT: Record<Exclude<StepAction, 'move'>, number> = { interact: Button.INTERACT, throw: Button.THROW, send: Button.SEND, jump: Button.JUMP, dash: Button.DASH };

/** The word for an action on a device: `<kbd>` of the bound key or pad button; touch names the on-screen button. */
export function actionWord(a: StepAction, device: Device): string {
  if (device === 'touch') return a === 'move' ? '<kbd>the stick</kbd>' : `<kbd>the lit ${a === 'interact' ? 'hand' : a === 'send' ? 'paw' : a} button</kbd>`;
  if (a === 'move') {
    return device === 'gamepad' ? '<kbd>Left stick</kbd>'
      : (['up', 'left', 'down', 'right'] as const).map((x) => `<kbd>${keyLabel(keymap().keys[x].find(Boolean) ?? '') || '·'}</kbd>`).join(' ');
  }
  const label = device === 'gamepad' ? bindingLabel(a as Action, 'gamepad') : keyLabel(keymap().keys[a as Action].find(Boolean) ?? '');
  return `<kbd>${label || '·'}</kbd>`;
}

export class Guide {
  /** Off in tests and e2e (unless asked), and after the player turns it off. */
  enabled = true;
  private seen = new Set<string>(readSeen());
  private current: StepId | null = null;
  private el = document.createElement('div');
  private device: Device = 'keyboard';
  private lit: Element[] = [];

  constructor() {
    this.el.id = 'guide';
    this.el.className = 'ui';
    this.el.style.display = 'none';
    this.el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('#guide-skip')) this.turnOff(); });
    document.body.appendChild(this.el);
  }

  static isOff(): boolean { return store()?.getItem(OFF) === '1'; }
  /** Settings → Game: the switch. */
  static setOn(on: boolean): void { try { if (on) store()?.removeItem(OFF); else store()?.setItem(OFF, '1'); } catch { /* private mode */ } }
  /** Settings → Game: play the steps again. */
  static replay(): void { try { store()?.removeItem(SEEN); store()?.removeItem(OFF); } catch { /* private mode */ } }

  get active(): StepId | null { return this.current; }

  turnOff(): void { Guide.setOn(false); this.enabled = false; this.hide(); }

  /** Call every frame with what the HUD sees (null while the courier is not playing) and whether a menu or draft is up. */
  update(ctx: GuideCtx | null, device: Device, blocked: boolean): void {
    if (!this.enabled || !ctx || blocked) { if (this.current) this.hide(); return; }
    const due = dueStep(ctx, this.seen);
    if (due !== this.current) { this.hide(); if (due) this.show(due, ctx, device); }
    else if (due && device !== this.device) this.show(due, ctx, device);
  }

  /** The frame the sim gets: a held courier while a step is up, until the step's action is in it. */
  filter(f: InputFrame): InputFrame {
    const id = this.current;
    if (!id || !this.enabled) return f;
    const a = stepDefs[id].action;
    const done = a === 'move' ? f.moveX !== 0 || f.moveZ !== 0 : (f.buttons & BIT[a]) !== 0;
    if (done) { this.finish(id); return f; }
    return { tick: f.tick, moveX: 0, moveZ: 0, buttons: Button.AWAY };
  }

  private finish(id: StepId): void {
    this.seen.add(id);
    try { store()?.setItem(SEEN, JSON.stringify([...this.seen])); } catch { /* private mode */ }
    this.hide();
  }

  private show(id: StepId, ctx: GuideCtx, device: Device): void {
    const d = stepDefs[id];
    this.current = id;
    this.device = device;
    const vars: Record<string, string> = { recipient: ctx.recipient || 'them' };
    for (const a of ['move', 'interact', 'throw', 'send', 'jump', 'dash'] as const) vars[a] = actionWord(a, device);
    this.el.innerHTML = `<div class="guide-card"><b class="guide-title">${fill(d.title, vars)}</b><p>${fill(d.body, vars)}</p>
      <div class="guide-foot"><span class="muted">The game waits for you</span><button class="btn tiny secondary" id="guide-skip">Skip guide</button></div></div>`;
    this.el.style.display = 'block';
    this.light(d.target, d.action, device);
  }

  /** Outline the HUD part and, on a phone, the on-screen button. */
  private light(target: string, action: StepAction, device: Device): void {
    for (const n of this.lit) n.classList.remove('coach-target');
    this.lit = [];
    const sels = [target, device === 'touch' && action !== 'move' ? `#pad-${action}` : ''].filter(Boolean);
    for (const s of sels) { const n = document.querySelector(s); if (n) { n.classList.add('coach-target'); this.lit.push(n); } }
  }

  private hide(): void {
    this.current = null;
    this.el.style.display = 'none';
    for (const n of this.lit) n.classList.remove('coach-target');
    this.lit = [];
  }
}
