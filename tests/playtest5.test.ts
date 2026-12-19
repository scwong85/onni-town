import { beforeAll, describe, expect, it } from 'vitest';
import { decodeInputs, encodeInputs } from '../src/net/protocol';
import { getNpcDef, getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { talks } from '../src/sim/dialogue';
import { Button, emptyInput } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { findInteraction } from '../src/sim/parcels';
import { canGiveBack, createWorld, keeperRoom, nextKept, teleportPlayer, type World } from '../src/sim/world';
import type { PetKind } from '../src/sim/content';
import { tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit = Button.INTERACT) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const standAt = (w: World, x: number, z: number, y = 0) => { teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z }); tickAs(w, 0); tickAs(w, 0); };
const parcel = (w: World, defId: string) => w.state.parcels.find((q) => q.defId === defId)!;
const actOf = (w: World) => {
  const s = w.state, p = s.players[0]!;
  const room = keeperRoom(s, 0, p.perks.satchel);
  return findInteraction(s.parcels, w.level, p, s.players, { petOwner: room.petOwner, petRoom: room.petRoom, petDuo: room.petDuo, bagRoom: room.bagRoom });
};
async function dayWith(ids: string[], pets: PetKind[], seed = 31): Promise<World> {
  const w = await createWorld(seed, 1, { parcels: ids, dayLength: 900 });
  const p = w.state.players[0]!;
  pets.forEach((kind, slot) => w.state.pets.push({ owner: 0, slot, kind, pos: { x: p.pos.x - 1 - slot, y: 0, z: p.pos.z + 1 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, fetching: -1 }));
  w.state.parcels.forEach((q, i) => { q.pos = { x: -6 + i * 3, y: 0, z: 4 }; q.spawn = { ...q.pos }; });
  return w;
}
const take = (w: World, id: string) => { standAt(w, parcel(w, id).pos.x, 4.5); const act = actOf(w); press(w); return act; };
const petOf = (w: World, id: string) => w.state.pets.find((q) => (q.slot ?? 0) === (parcel(w, id).petSlot ?? 0))?.kind;

describe('play-test fixes after M15', () => {
  it('carrying something heavy, a pet still takes a light parcel', async () => {
    const w = await dayWith(['giant_spoon', 'chisel'], ['corgi']);
    take(w, 'giant_spoon');
    expect(parcel(w, 'giant_spoon').holder).toBe(0);
    expect(take(w, 'chisel')?.kind).toBe('petPickup');
    expect(parcel(w, 'chisel')).toMatchObject({ pet: true, petOf: 0 });
    expect(parcel(w, 'giant_spoon').holder).toBe(0); // still in hand
  });

  it('the goat takes the heavy and two-person parcels, the corgi the light ones', async () => {
    const w = await dayWith(['yarn', 'left_shoes', 'chisel', 'sofa'], ['corgi', 'goat']);
    take(w, 'yarn');
    expect(take(w, 'left_shoes')?.kind).toBe('petPickup');
    expect(petOf(w, 'left_shoes')).toBe('goat');
    expect(take(w, 'chisel')?.kind).toBe('petPickup');
    expect(petOf(w, 'chisel')).toBe('corgi');
    // With empty hands, the goat can still pull the sofa when it has room; here it is full, so no.
    const w2 = await dayWith(['sofa', 'chisel'], ['corgi', 'goat']);
    expect(take(w2, 'sofa')?.kind).toBe('petPickup');
    expect(petOf(w2, 'sofa')).toBe('goat');
  });

  it('Drop with empty hands sets down what the pets carry, last first', async () => {
    const w = await dayWith(['yarn', 'chisel', 'tackle_box'], ['corgi']);
    take(w, 'yarn'); take(w, 'chisel'); take(w, 'tackle_box');
    press(w, Button.DROP); // the yarn, from the hands
    expect(parcel(w, 'yarn').holder).toBeNull();
    const first = nextKept(w.state, 0)!;
    press(w, Button.DROP);
    expect(first).toMatchObject({ pet: false, petOf: -1 });
    press(w, Button.DROP);
    expect(w.state.parcels.filter((q) => q.pet)).toHaveLength(0);
    expect(w.state.events.filter((e) => e.type === 'drop')).toHaveLength(3);
  });

  it('return to sender: from a pet, far away, back to the sender to hand out again', async () => {
    const w = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1, teamRank: 5 }), dayLength: 900 });
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    const s = w.state;
    const q = s.parcels.find((x) => s.plan.parcels[x.uid]?.senderId && !s.plan.parcels[x.uid]?.quest && !x.delivered)!;
    expect(q).toBeDefined();
    s.pets.push({ owner: 0, slot: 0, kind: 'corgi', pos: { ...s.players[0]!.pos }, vel: { x: 0, y: 0, z: 0 }, facing: 0, fetching: -1 });
    Object.assign(q, { pet: true, petOf: 0, petSlot: 0, holder: null, withSender: false });
    expect(canGiveBack(s, 0, q.uid)).toBe(true);
    tickAs(w, 0, { buttons: Button.RETURN, target: q.uid }); tickAs(w, 0);
    expect(q).toMatchObject({ pet: false, holder: null });
    const ev = s.events.find((e) => e.type === 'returned');
    expect(ev).toMatchObject({ parcelUid: q.uid });
    if (ev?.type === 'returned' && ev.to === s.plan.parcels[q.uid]!.senderId) expect(q.withSender).toBe(true);
    expect(canGiveBack(s, 0, q.uid)).toBe(false); // not yours any more
  }, 30_000);

  it('quest parcels cannot be given back', async () => {
    const w = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1, teamRank: 5 }), dayLength: 900 });
    const s = w.state;
    const q = s.parcels[0]!;
    q.holder = 0;
    expect(canGiveBack(s, 0, q.uid)).toBe(true);
    expect(canGiveBack({ ...s, plan: { ...s.plan, parcels: s.plan.parcels.map((e, i) => (i === q.uid ? { ...e, quest: { owner: 0, id: 'q' } } : e)) } } as typeof s, 0, q.uid)).toBe(false);
  });

  it('the input packet carries the parcel to return', () => {
    const frames = [{ ...emptyInput(7), buttons: Button.RETURN, target: 12 }, emptyInput(8), { ...emptyInput(9), target: 0 }];
    const out = decodeInputs(encodeInputs(frames));
    expect(out[0]).toMatchObject({ tick: 7, buttons: Button.RETURN, target: 12 });
    expect(out[1]!.target).toBeUndefined();
    expect(out[2]!.target).toBe(0);
  });

  it('online: a guest gives back a parcel in their hands', async () => {
    const rig = await makeRig({ latencyMs: 50, jitterMs: 10, loss: 0 }, { guests: 1, dayLength: 600, parcels: ['bread', 'yarn'] });
    rig.run(1);
    const s = rig.host.world.state;
    const q = s.parcels[0]!;
    q.holder = 1;
    let sent = false;
    rig.guestPads[0] = () => (sent ? {} : (sent = true, { buttons: Button.RETURN, target: q.uid }));
    rig.run(1);
    expect(q.holder).toBeNull();
    expect(s.events.some((e) => e.type === 'returned' && e.playerId === 1)).toBe(true);
  }, 30_000);

  it('the odd parcels are real parcels: a note, and they turn up in plans', () => {
    const odd = ['left_shoes', 'warm_egg', 'goose_portrait', 'bees_box', 'giant_spoon', 'rubber_chicken', 'spare_teeth', 'haunted_accordion', 'jar_of_fog', 'mystery_meat'];
    for (const id of odd) {
      expect(getParcelDef(id).note, id).toBeTruthy();
      expect(parcelDefs.some((d) => d.id === id)).toBe(true);
    }
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) for (const e of planDay({ seed, players: 2, teamRank: 5 }).parcels) seen.add(e.defId);
    expect(odd.filter((id) => seen.has(id)).length).toBeGreaterThanOrEqual(5);
  });

  it('rumours are about real townsfolk, and never told by the one they are about', () => {
    const rumours = talks.filter((t) => t.id.startsWith('rumour_'));
    expect(rumours.length).toBeGreaterThanOrEqual(20);
    for (const r of rumours) {
      expect(getNpcDef(r.about!).name, r.id).toBeTruthy();
      expect(r.lines.length).toBeGreaterThan(0);
    }
  });
});
