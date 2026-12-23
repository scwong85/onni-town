import { Button } from '../sim/input';

/**
 * Rebindable controls. Every action has up to two keyboard/mouse bindings (KeyboardEvent.code, or Mouse0–Mouse4) and
 * one controller button (standard mapping index). The InputManager, the HUD hints, the shortcuts in the UI and the
 * menu navigation all read from here, so a binding changed in Settings → Controls is the same everywhere.
 * Kept in localStorage (a setting, not part of the save), so no save migration.
 */
export type Action =
  | 'up' | 'down' | 'left' | 'right'
  | 'jump' | 'interact' | 'throw' | 'drop' | 'sled' | 'dash' | 'hook' | 'send' | 'ping'
  | 'camLeft' | 'camRight'
  | 'map' | 'quests' | 'follow' | 'seeThrough'
  | 'pick1' | 'pick2' | 'pick3' | 'skip' | 'snack1' | 'snack2';

/**
 * Where an action is used. Two actions may share a key only if they are never live at the same time: the draft picks
 * (shown only while a Stamp offer is up, when the shortcuts are off) may share the D-pad with Follow and Quests.
 */
export type Context = 'world' | 'draft';

export interface ActionDef {
  id: Action; name: string; group: 'Move' | 'Actions' | 'Camera' | 'Menus' | 'Stamps';
  context: Context;
  /** The sim button the action presses, if it is one. */
  bit?: number;
  /** No controller binding (the stick moves, the right stick turns the camera). */
  noPad?: boolean;
  /** Live during a Stamp offer as well (a Snack can be eaten then): it never shares a key with the picks either. */
  always?: boolean;
}

export const ACTIONS: readonly ActionDef[] = [
  { id: 'up', name: 'Move forward', group: 'Move', context: 'world', noPad: true },
  { id: 'down', name: 'Move back', group: 'Move', context: 'world', noPad: true },
  { id: 'left', name: 'Move left', group: 'Move', context: 'world', noPad: true },
  { id: 'right', name: 'Move right', group: 'Move', context: 'world', noPad: true },
  { id: 'jump', name: 'Jump (hold to glide)', group: 'Move', context: 'world', bit: Button.JUMP },
  { id: 'sled', name: 'Kick-sled', group: 'Move', context: 'world', bit: Button.SLED },
  { id: 'dash', name: 'Gale dash', group: 'Move', context: 'world', bit: Button.DASH },
  { id: 'hook', name: 'Mail Hook', group: 'Move', context: 'world', bit: Button.HOOK },
  { id: 'interact', name: 'Interact (pick up, talk, deliver)', group: 'Actions', context: 'world', bit: Button.INTERACT },
  { id: 'throw', name: 'Throw (hold to aim)', group: 'Actions', context: 'world', bit: Button.THROW },
  { id: 'drop', name: 'Drop', group: 'Actions', context: 'world', bit: Button.DROP },
  { id: 'send', name: 'Send (pets, courier moves)', group: 'Actions', context: 'world', bit: Button.SEND },
  { id: 'ping', name: 'Ping a spot', group: 'Actions', context: 'world', bit: Button.PING },
  { id: 'camLeft', name: 'Turn the camera left', group: 'Camera', context: 'world', noPad: true },
  { id: 'camRight', name: 'Turn the camera right', group: 'Camera', context: 'world', noPad: true },
  { id: 'map', name: 'Map', group: 'Menus', context: 'world', bit: Button.MAP },
  { id: 'quests', name: 'Quest log', group: 'Menus', context: 'world' },
  { id: 'follow', name: 'Follow the next parcel (hold: give it back); in the shop, new Stamps', group: 'Menus', context: 'world' },
  { id: 'seeThrough', name: "See-through walls; in the shop, tomorrow's card", group: 'Menus', context: 'world' },
  { id: 'pick1', name: 'Pick the first Stamp / reply', group: 'Stamps', context: 'draft', bit: Button.PICK1 },
  { id: 'pick2', name: 'Pick the second Stamp / reply', group: 'Stamps', context: 'draft', bit: Button.PICK2 },
  { id: 'pick3', name: 'Pick the third Stamp / reply', group: 'Stamps', context: 'draft', bit: Button.PICK3 },
  { id: 'skip', name: 'Skip the Stamps', group: 'Stamps', context: 'draft', bit: Button.SKIP },
  { id: 'snack1', name: 'Eat the first Snack', group: 'Actions', context: 'world', always: true },
  { id: 'snack2', name: 'Eat the second Snack', group: 'Actions', context: 'world', always: true },
];

/** Controller buttons (standard mapping). A, B, Start and the D-pad also drive the menus; Start is settings. */
export const PAD_NAMES: Readonly<Record<number, string>> = {
  0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Back', 9: 'Start', 10: 'L3', 11: 'R3', 12: '▲', 13: '▼', 14: '◀', 15: '▶',
};
/** Start opens settings everywhere: it can't be bound to anything else. */
export const PAD_RESERVED = 9;
/** Esc frees the mouse and opens settings: it can't be bound either. */
export const KEY_RESERVED = 'Escape';

export interface Keymap { keys: Record<Action, [string, string]>; pad: Partial<Record<Action, number>> }

/**
 * The defaults. Keyboard and mouse, made to feel like most PC games:
 * - WASD (or the arrows) move, Space jumps, Shift is the kick-sled, C dashes.
 * - E interacts and Q drops (F and G still work); the left mouse button throws, the middle one pings.
 * - Mouse look turns the camera, so , and . turn it in steps (Q / E used to, and now drop and interact).
 * - Tab is the quest log, M the map, R follows a parcel, T is see-through.
 */
export const DEFAULT_KEYMAP: Keymap = {
  keys: {
    up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    jump: ['Space', ''], sled: ['ShiftLeft', 'ShiftRight'], dash: ['KeyC', ''], hook: ['KeyV', 'Mouse2'],
    interact: ['KeyE', 'KeyF'], throw: ['Mouse0', ''], drop: ['KeyQ', 'KeyG'], send: ['KeyX', ''], ping: ['Mouse1', 'KeyZ'],
    camLeft: ['Comma', ''], camRight: ['Period', ''],
    map: ['KeyM', ''], quests: ['Tab', 'KeyJ'], follow: ['KeyR', ''], seeThrough: ['KeyT', ''],
    pick1: ['Digit1', ''], pick2: ['Digit2', ''], pick3: ['Digit3', ''], skip: ['Digit4', ''], snack1: ['Digit5', ''], snack2: ['Digit6', ''],
  },
  pad: {
    jump: 0, interact: 2, throw: 7, drop: 1, sled: 6, dash: 5, hook: 3, send: 4, ping: 11,
    map: 8, quests: 13, follow: 12, seeThrough: 10,
    pick1: 14, pick2: 12, pick3: 15, skip: 13,
    // The D-pad eats Snacks (◀ first pocket, ▶ second) whenever no Stamp offer is open; an open offer takes it first.
    snack1: 14, snack2: 15,
  },
};

const STORE = 'onni.keys';
/** Can `a` and `b` be live at the same time (so they mustn't share a key)? */
const overlap = (a: ActionDef, b: ActionDef, pad = false): boolean => {
  // On the controller a Snack yields to an open Stamp offer (input drops the Snack press while one is open), so they may share buttons.
  if (pad && a.context !== b.context && (a.always || b.always)) return false;
  return a.context === b.context || Boolean(a.always) || Boolean(b.always);
};
const defOf = (id: Action): ActionDef => ACTIONS.find((a) => a.id === id)!;
const clone = (k: Keymap): Keymap => ({ keys: Object.fromEntries(Object.entries(k.keys).map(([a, v]) => [a, [...v]])) as Keymap['keys'], pad: { ...k.pad } });

/** A keymap from storage, with anything missing or unknown taken from the defaults. */
export function parseKeymap(raw: unknown): Keymap {
  const out = clone(DEFAULT_KEYMAP);
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { keys?: Record<string, unknown>; pad?: Record<string, unknown> };
  for (const a of ACTIONS) {
    const k = r.keys?.[a.id];
    if (Array.isArray(k) && k.length === 2 && k.every((c) => typeof c === 'string' && c.length <= 24 && c !== KEY_RESERVED)) out.keys[a.id] = [k[0], k[1]];
    if (a.noPad) continue;
    const p = r.pad?.[a.id];
    if (p === null) delete out.pad[a.id];
    else if (Number.isInteger(p) && (p as number) >= 0 && (p as number) <= 15 && p !== PAD_RESERVED) out.pad[a.id] = p as number;
  }
  // M37: a keymap saved before the Mail Hook keeps its own bindings; the Hook only takes what is free.
  if (r.keys && !('hook' in r.keys)) out.keys.hook = out.keys.hook.map((c) => (ACTIONS.some((a) => a.id !== 'hook' && out.keys[a.id].includes(c)) ? '' : c)) as [string, string];
  if (r.pad && !('hook' in r.pad)) {
    // Y was Ping's by default: it goes to the Hook, and Ping moves to R3 if that is free.
    if (out.pad.ping === 3) { if (ACTIONS.some((a) => a.id !== 'ping' && out.pad[a.id] === 11)) delete out.pad.ping; else out.pad.ping = 11; }
    if (ACTIONS.some((a) => a.id !== 'hook' && overlap(a, defOf('hook'), true) && out.pad[a.id] === 3)) delete out.pad.hook;
  }
  return out;
}

let current: Keymap = load();
const listeners = new Set<() => void>();
function load(): Keymap {
  try { return parseKeymap(JSON.parse(globalThis.localStorage?.getItem(STORE) ?? 'null')); } catch { return clone(DEFAULT_KEYMAP); }
}
export const keymap = (): Keymap => current;
/** The stored form: an action with no controller button is `null` (missing means "the default"). */
const toStored = (k: Keymap) => ({ keys: k.keys, pad: Object.fromEntries(ACTIONS.filter((a) => !a.noPad).map((a) => [a.id, k.pad[a.id] ?? null])) });
export function setKeymap(k: Keymap): void {
  current = parseKeymap(toStored(k));
  const isDefault = JSON.stringify(toStored(current)) === JSON.stringify(toStored(DEFAULT_KEYMAP));
  try { if (isDefault) globalThis.localStorage?.removeItem(STORE); else globalThis.localStorage?.setItem(STORE, JSON.stringify(toStored(current))); } catch { /* private mode */ }
  for (const f of listeners) f();
}
export function onKeymap(f: () => void): () => void { listeners.add(f); return () => listeners.delete(f); }

/** Bind `code` to `action` in `slot` (0 or 1). The same code anywhere else in the same context is cleared. */
export function bindKey(k: Keymap, action: Action, slot: 0 | 1, code: string): Keymap {
  const out = clone(k);
  const me = defOf(action);
  if (code) for (const a of ACTIONS) {
    if (!overlap(a, me)) continue;
    out.keys[a.id] = out.keys[a.id].map((c, i) => (c === code && !(a.id === action && i === slot) ? '' : c)) as [string, string];
  }
  out.keys[action][slot] = code;
  return out;
}
/** Bind controller button `index` to `action`; another action in the same context on that button loses it. */
export function bindPad(k: Keymap, action: Action, index: number | null): Keymap {
  const out = clone(k);
  const me = defOf(action);
  if (index !== null) for (const a of ACTIONS) if (overlap(a, me, true) && a.id !== action && out.pad[a.id] === index) delete out.pad[a.id];
  if (index === null) delete out.pad[action]; else out.pad[action] = index;
  return out;
}

/** Actions that clash in a keymap (the same key or button twice in one context). Empty: none. */
export function clashes(k: Keymap): { action: Action; with: Action; input: string }[] {
  const out: { action: Action; with: Action; input: string }[] = [];
  for (const a of ACTIONS) for (const b of ACTIONS) {
    if (a.id >= b.id) continue;
    if (overlap(a, b)) for (const c of k.keys[a.id]) if (c && k.keys[b.id].includes(c)) out.push({ action: a.id, with: b.id, input: c });
    const pa = k.pad[a.id];
    if (overlap(a, b, true) && pa !== undefined && pa === k.pad[b.id]) out.push({ action: a.id, with: b.id, input: `pad${pa}` });
  }
  return out;
}

/** The action a keyboard code is bound to (in `context`), if any. */
export function actionOfKey(code: string, context: Context = 'world', k = current): Action | null {
  return ACTIONS.find((a) => a.context === context && k.keys[a.id].includes(code))?.id ?? null;
}
export const keyIs = (code: string, action: Action, k = current): boolean => Boolean(code) && k.keys[action].includes(code);
export const padIs = (index: number, action: Action, k = current): boolean => k.pad[action] === index;

/** Keyboard code / mouse binding → the sim buttons it presses (both contexts: the sim only reads picks in a draft). */
export function keyBits(code: string, k = current): number {
  let bits = code === KEY_RESERVED ? Button.MENU : 0; // Esc is always the menu
  for (const a of ACTIONS) if (a.bit && k.keys[a.id].includes(code)) bits |= a.bit;
  return bits;
}
/** Controller buttons → sim bits, for readPad. */
export function padButtons(k = current): [index: number, bit: number][] {
  // Start is always the menu.
  return [...ACTIONS.filter((a) => a.bit && k.pad[a.id] !== undefined).map((a): [number, number] => [k.pad[a.id]!, a.bit!]), [PAD_RESERVED, Button.MENU]];
}

const KEY_LABELS: Record<string, string> = {
  Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'Alt', AltRight: 'R-Alt',
  Tab: 'Tab', Enter: 'Enter', Backspace: '⌫', CapsLock: 'Caps', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'",
  BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5',
};
/** A code as a player reads it: KeyE → E, Digit1 → 1, Mouse0 → Left click. */
export function keyLabel(code: string): string {
  if (!code) return '';
  if (KEY_LABELS[code]) return KEY_LABELS[code]!;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}
export const padLabel = (index: number | undefined): string => (index === undefined ? '' : PAD_NAMES[index] ?? `Button ${index}`);

/** "E / F" for the keyboard, "X" for the controller: what the HUD prints for an action. */
export function bindingLabel(action: Action, device: 'keyboard' | 'gamepad' | 'touch' = 'keyboard', k = current): string {
  if (device === 'gamepad') return padLabel(k.pad[action]);
  return k.keys[action].filter(Boolean).map(keyLabel).join(' / ');
}

/** Set while Settings → Controls waits for a key or button: the menus and shortcuts leave the controller alone. */
let rebindingNow = false;
export const rebinding = (): boolean => rebindingNow;
export const setRebinding = (on: boolean): void => { rebindingNow = on; };
