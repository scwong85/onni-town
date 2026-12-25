import { describe, expect, it } from 'vitest';
import type { Level } from '../src/sim/level';
import { findInteraction, HAIL_RADIUS, TALK_RADIUS, type InteractOpts } from '../src/sim/parcels';
import type { ViewParcel } from '../src/sim/view';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';

const level = (boxes: Level['boxes'] = []) => ({ boxes, npcs: [{ id: 'old_bram', pos: [0, 0, 0] }] }) as unknown as Level;
const bram = { id: 'old_bram', x: 0, y: 0, z: 0 };
const at = (x: number) => ({ id: 0, pos: { x, y: CAPSULE_CENTER_Y, z: 0 } });
const parcel = (o: Partial<ViewParcel>) => ({ uid: 0, defId: 'cake', recipientId: 'old_bram', holder: null, holder2: null, delivered: false, pos: { x: 9, y: 0, z: 9 }, ...o }) as ViewParcel;
const act = (x: number, o: InteractOpts = {}, parcels: ViewParcel[] = [], l = level()) => findInteraction(parcels, l, at(x), [at(x)], { talkable: [bram], ...o })?.kind;
const wall = (h: number) => level([{ pos: [1.5, h / 2, 0], size: [0.4, h, 4], color: '' }]);

describe('starting a conversation', () => {
  it('works from a few steps away, and a little further for someone walking past', () => {
    expect(act(3.2)).toBe('talk');
    expect(act(HAIL_RADIUS + 0.2)).toBeUndefined();
    expect(act(HAIL_RADIUS + 0.2, { talkable: [{ ...bram, walking: true }] })).toBe('talk');
  });
  it('not through a house, but over a stall', () => {
    expect(act(3, {}, [], wall(4))).toBeUndefined();
    expect(act(3, {}, [], wall(1.1))).toBe('talk');
  });
  it('gives way to a shop or a bus stop in reach, unless you stand right next to them', () => {
    const shops = (x: number) => ({ shops: [{ id: 'gear', x, y: 0, z: 0 }] }) as unknown as InteractOpts;
    expect(act(2.8, shops(2.8))).toBe('shop');
    expect(act(TALK_RADIUS - 0.2, shops(1.6))).toBe('talk');
  });
  it('with mail to give them or to get from them, you walk up first', () => {
    expect(act(3, {}, [parcel({ holder: 0 })])).toBeUndefined();
    expect(act(3, { handFar: true }, [parcel({ holder: 0 })])).toBe('deliver'); // story days: a letter begins a conversation
    expect(act(3, { handFar: true }, [parcel({ holder: 0 })], wall(4))).toBeUndefined();
    expect(act(2, {}, [parcel({ holder: 0 })])).toBe('deliver');
    expect(act(3, {}, [parcel({ recipientId: 'x', pos: { x: 0.9, y: 0, z: 0 } })])).toBeUndefined();
    expect(act(2.2, {}, [parcel({ recipientId: 'x', pos: { x: 0.9, y: 0, z: 0 } })])).toBe('pickup');
    expect(act(3, {}, [parcel({ recipientId: 'x', holder: 0 })])).toBe('talk'); // somebody else's mail is no matter
  });
});
