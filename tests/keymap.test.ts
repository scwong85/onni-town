import { describe, expect, it } from 'vitest';
import { Button } from '../src/sim/input';
import {
  ACTIONS, actionOfKey, keymap, setKeymap, bindingLabel, bindKey, bindPad, clashes, DEFAULT_KEYMAP, keyBits, keyLabel, padButtons, parseKeymap,
} from '../src/input/keymap';

describe('Key mapping', () => {
  it('the defaults have no clashes, and every action can be reached by keyboard', () => {
    expect(clashes(DEFAULT_KEYMAP)).toEqual([]);
    for (const a of ACTIONS) expect(DEFAULT_KEYMAP.keys[a.id].some(Boolean), a.id).toBe(true);
  });

  it('the new keyboard defaults: E interacts, Q drops (F and G still do), left click throws, , and . turn the camera', () => {
    const k = DEFAULT_KEYMAP;
    expect(keyBits('KeyE', k)).toBe(Button.INTERACT);
    expect(keyBits('KeyF', k)).toBe(Button.INTERACT);
    expect(keyBits('KeyQ', k)).toBe(Button.DROP);
    expect(keyBits('KeyG', k)).toBe(Button.DROP);
    expect(keyBits('Mouse0', k)).toBe(Button.THROW);
    expect(keyBits('Mouse1', k)).toBe(Button.PING);
    expect(actionOfKey('Comma', 'world', k)).toBe('camLeft');
    expect(actionOfKey('Tab', 'world', k)).toBe('quests');
    expect(bindingLabel('interact', 'keyboard', k)).toBe('E / F');
    expect(bindingLabel('interact', 'gamepad', k)).toBe('X');
  });

  it('the controller defaults are as before', () => {
    const bits = new Map(padButtons(DEFAULT_KEYMAP).map(([i, b]) => [b, i]));
    expect(bits.get(Button.JUMP)).toBe(0);
    expect(bits.get(Button.INTERACT)).toBe(2);
    expect(bits.get(Button.THROW)).toBe(7);
    expect(bits.get(Button.DROP)).toBe(1);
    expect(bits.get(Button.SEND)).toBe(4);
    expect(bits.get(Button.PICK2)).toBe(12);
  });

  it('binding a key used elsewhere in the same context moves it; the draft picks may share keys with the world', () => {
    let k = bindKey(DEFAULT_KEYMAP, 'jump', 1, 'KeyE');
    expect(k.keys.jump).toEqual(['Space', 'KeyE']);
    expect(k.keys.interact).toEqual(['', 'KeyF']);
    expect(clashes(k)).toEqual([]);
    k = bindKey(k, 'pick1', 0, 'KeyQ'); // Q is Drop, but picks live in the draft
    expect(k.keys.drop[0]).toBe('KeyQ');
    expect(k.keys.pick1[0]).toBe('KeyQ');
    // Clearing.
    k = bindKey(k, 'jump', 1, '');
    expect(k.keys.jump).toEqual(['Space', '']);
  });

  it('controller buttons move the same way; Start cannot be bound', () => {
    const k = bindPad(DEFAULT_KEYMAP, 'dash', 2);
    expect(k.pad.dash).toBe(2);
    expect(k.pad.interact).toBeUndefined();
    expect(bindPad(k, 'dash', null).pad.dash).toBeUndefined();
    expect(parseKeymap({ pad: { jump: 9 } }).pad.jump).toBe(0);
  });

  it('a stored keymap is cleaned: unknown actions dropped, bad values replaced by defaults, Esc refused', () => {
    const k = parseKeymap({ keys: { jump: ['KeyJ', ''], interact: ['Escape', ''], nope: ['KeyN', ''], drop: 'KeyQ' }, pad: { throw: 99, map: null } });
    expect(k.keys.jump).toEqual(['KeyJ', '']);
    expect(k.keys.interact).toEqual(DEFAULT_KEYMAP.keys.interact);
    expect(k.keys.drop).toEqual(DEFAULT_KEYMAP.keys.drop);
    expect(k.pad.throw).toBe(7);
    expect(k.pad.map).toBeUndefined();
    expect(parseKeymap('junk')).toEqual(DEFAULT_KEYMAP);
  });

  it('labels read like keys', () => {
    expect(keyLabel('KeyE')).toBe('E');
    expect(keyLabel('Digit3')).toBe('3');
    expect(keyLabel('Mouse0')).toBe('Left click');
    expect(keyLabel('ShiftLeft')).toBe('Shift');
    expect(keyLabel('Comma')).toBe(',');
  });

  it('Snacks default to the D-pad ◀ ▶, which a Stamp offer takes first: no clash, picks keep their buttons', () => {
    expect(DEFAULT_KEYMAP.pad.snack1).toBe(14);
    expect(DEFAULT_KEYMAP.pad.snack2).toBe(15);
    expect(DEFAULT_KEYMAP.pad.pick1).toBe(14);
    expect(DEFAULT_KEYMAP.pad.pick3).toBe(15);
    expect(clashes(DEFAULT_KEYMAP)).toEqual([]);
    // Another world button on a Snack's button still takes it.
    const k = bindPad(DEFAULT_KEYMAP, 'dash', 14);
    expect(k.pad.snack1).toBeUndefined();
    expect(k.pad.pick1).toBe(14);
    // The keyboard is unchanged: 1 for the Snack takes it from the first pick.
    const kb = bindKey(DEFAULT_KEYMAP, 'snack1', 0, 'Digit1');
    expect(kb.keys.pick1[0]).toBe('');
    expect(parseKeymap({ pad: { snack2: 11 } }).pad.snack2).toBe(11);
    expect(parseKeymap(null).pad.snack1).toBe(14);
  });

  it('a controller button taken from one action stays taken once the keymap is stored (no button comes back as the default)', () => {
    setKeymap(bindPad(DEFAULT_KEYMAP, 'jump', 14));
    expect(keymap().pad.jump).toBe(14);
    expect(keymap().pad.snack1).toBeUndefined();
    setKeymap(bindPad(DEFAULT_KEYMAP, 'dash', 2));
    expect(keymap().pad.interact).toBeUndefined();
    expect(clashes(keymap())).toEqual([]);
    setKeymap(DEFAULT_KEYMAP);
    expect(keymap()).toEqual(DEFAULT_KEYMAP);
  });
});
