import { beforeAll, describe, expect, it } from 'vitest';
import { migrate, upTo5 } from '../src/save/migrate';
import type { PlayerSave } from '../src/save/types';
import { buyGear, freshSave, meetAnimal, noPets, petsOf, togglePet } from '../src/save/save';
import { type PetKind } from '../src/sim/content';
import { planDay, shopFront } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { findInteraction } from '../src/sim/parcels';
import { perksFor } from '../src/sim/stamps';
import { createWorld, keeperRoom, openShops, setCourier, teleportPlayer, type World, type WorldEvent } from '../src/sim/world';
import { tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit = Button.INTERACT) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const standAt = (w: World, x: number, z: number) => { teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z }); tickAs(w, 0); tickAs(w, 0); };
const parcel = (w: World, defId: string) => w.state.parcels.find((q) => q.defId === defId)!;
const npcDoor = (w: World, id: string) => w.level.npcs.find((n) => n.id === id)!.pos;
/** A fixed test day with these parcels and the given pet for courier 0. */
async function dayWith(ids: string[], pet: PetKind | null, gear: string[] = []): Promise<World> {
  const w = await createWorld(31, 1, { parcels: ids, dayLength: 900 });
  if (gear.length) setCourier(w, 0, { gear });
  const p = w.state.players[0]!;
  if (pet) w.state.pets.push({ owner: 0, slot: 0, kind: pet, pos: { x: p.pos.x - 1, y: 0, z: p.pos.z + 1 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, fetching: -1 });
  // Lay the parcels out in a row on the square, a step apart.
  w.state.parcels.forEach((q, i) => { q.pos = { x: -6 + i * 3, y: 0, z: 4 }; q.spawn = { ...q.pos }; });
  return w;
}
const actOf = (w: World) => {
  const s = w.state, p = s.players[0]!;
  const room = keeperRoom(s, 0, p.perks.satchel);
  return findInteraction(s.parcels, w.level, p, s.players, { petOwner: room.petOwner, petRoom: room.petRoom, petDuo: room.petDuo, bagRoom: room.bagRoom });
};
/** Pick up `defId` by hand, then walk to `other` and press Interact. */
const holdThenTake = (w: World, held: string, other: string) => {
  const a = parcel(w, held), b = parcel(w, other);
  standAt(w, a.pos.x, a.pos.z + 0.5); press(w);
  expect(a.holder).toBe(0);
  standAt(w, b.pos.x, b.pos.z + 0.5);
  const act = actOf(w);
  press(w);
  return act;
};
const deliverAt = (w: World, uid: number) => {
  const q = w.state.parcels.find((x) => x.uid === uid)!;
  const [x, , z] = npcDoor(w, q.recipientId);
  standAt(w, x!, z! + 0.9);
  press(w);
  for (let i = 0; i < 8 && w.state.players[0]!.scene; i++) press(w);
  return q.delivered;
};

describe('M13 saves: pets leave the cosmetics, gear and pets are bought', () => {
  it('a v2 save keeps its seal pup (and the cat it bought); a new courier has no pet', () => {
    const v2 = { ...freshSave(), version: 2, coins: 50, cosmetics: { owned: ['coat_mint'], equipped: { outfit: 'coat_mint' } } } as Record<string, unknown>;
    delete v2.gear; delete v2.pets;
    const a = upTo5(v2) as unknown as PlayerSave; // the steps before v6 (M17), which then starts fresh
    expect(a.version).toBe(5); // through v3 (M13), v4 (M14) and v5 (several pets)
    expect(a.pets).toEqual({ owned: ['seal'], along: ['seal'] });
    expect(a.gear).toEqual([]);
    expect(a.cosmetics.equipped).toEqual({ outfit: 'coat_mint' });
    const b = upTo5({ ...v2, cosmetics: { owned: ['pet_cat', 'hat_beret'], equipped: { pet: 'pet_cat', hat: 'hat_beret' } } });
    expect(b.pets).toEqual({ owned: ['seal', 'cat'], along: ['cat'] });
    expect(migrate(b).cosmetics).toEqual({ owned: ['hat_beret'], equipped: { hat: 'hat_beret' }, outfits: {} }); // v6 keeps the looks (v13: no outfit per courier yet)
    expect(b.cosmetics).toEqual({ owned: ['hat_beret'], equipped: { hat: 'hat_beret' } });
    expect(freshSave().pets).toEqual({ owned: [], along: [], coats: {} });
    expect(petsOf(freshSave())).toEqual([]);
    // Junk in a save is dropped.
    const c = migrate({ ...freshSave(), gear: ['shoes', 'rocket'], pets: { owned: ['corgi', 'dragon'], along: ['dragon', 'corgi'] } });
    expect(c.gear).toEqual(['shoes']);
    expect(c.pets).toMatchObject({ owned: ['corgi'], along: ['corgi'] });
  });

  it('gear needs the Coins and the rank; a first animal comes along; it can be swapped or left home', () => {
    const s = { ...freshSave(), coins: 2000 };
    expect(buyGear({ ...s, coins: 10 }, 'shoes')).toBeNull();
    expect(buyGear(s, 'big_satchel')).toBeNull(); // from rank 3
    const g = buyGear(s, 'shoes')!;
    expect(g.coins).toBe(1700);
    expect(buyGear(g, 'shoes')).toBeNull();
    const p = meetAnimal(g, 'seal', 1, 'harbour')!;
    expect(p.pets).toMatchObject({ owned: ['seal'], along: ['seal'] });
    expect(meetAnimal(p, 'seal', 2, 'harbour')).toBeNull(); // met once
    expect(meetAnimal(p, 'cat', 2, 'oldtown')!.pets.along).toEqual(['cat']); // one at a time
    expect(togglePet(p, 'corgi')).toBeNull();
    expect(togglePet(p, 'seal')!.pets.along).toEqual([]);
    expect(noPets(p).pets.along).toEqual([]);
  });

  it('gear adds to what the rank gives', () => {
    expect(perksFor([], 1, ['shoes']).walk).toBeCloseTo(1.06);
    expect(perksFor([], 1, ['insulated_bag']).drift).toBeCloseTo(0.6);
    expect(perksFor([], 2, ['padded_box']).padding).toBeCloseTo(0.5);
    expect(perksFor([], 2, ['storm_umbrella']).glideFall).toBeCloseTo(0.8);
    expect(perksFor([], 3, ['big_satchel']).satchel).toBe(1);
    expect(perksFor([], 1, ['whistle']).petSpeed).toBeCloseTo(1.4);
    expect(perksFor([], 1, ['shoes']).canGlide).toBe(0); // gear never gives rank moves
  });
});

describe('M13 pets and the big satchel', () => {
  it('planned days bring the pets the couriers chose, and none when nobody chose one', async () => {
    const none = planDay({ seed: 5, players: 1, pets: [] });
    expect(none.pets).toEqual([]);
    const w0 = await createWorld(5, 1, { plan: none, dayLength: 900 });
    expect(w0.state.pets).toEqual([]);
    const w1 = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1, pets: [{ owner: 0, kind: 'corgi' }] }), dayLength: 900 });
    expect(w1.state.pets.map((p) => p.kind)).toEqual(['corgi']);
  });

  it('the big satchel takes a second small parcel, and it is delivered from the satchel', async () => {
    const without = await dayWith(['yarn', 'chisel'], null);
    expect(holdThenTake(without, 'yarn', 'chisel')?.kind).not.toBe('bagPickup');
    const w = await dayWith(['yarn', 'chisel', 'fish'], null, ['big_satchel']);
    expect(w.state.players[0]!.perks.satchel).toBe(1);
    expect(holdThenTake(w, 'yarn', 'chisel')?.kind).toBe('bagPickup');
    const bread = parcel(w, 'chisel');
    expect(bread).toMatchObject({ bag: true, petOf: 0, holder: null });
    standAt(w, parcel(w, 'fish').pos.x, parcel(w, 'fish').pos.z + 0.5);
    expect(actOf(w)?.kind).not.toBe('bagPickup'); // full, and a fish is not small anyway
    tickAs(w, 0);
    expect(Math.hypot(bread.pos.x - w.state.players[0]!.pos.x, bread.pos.z - w.state.players[0]!.pos.z)).toBeLessThan(0.1); // rides along
    expect(deliverAt(w, bread.uid)).toBe(true);
  });

  it('the seal pup carries one extra parcel; the cat carries nothing you hand it', async () => {
    const w = await dayWith(['yarn', 'chisel', 'tackle_box'], 'seal');
    expect(holdThenTake(w, 'yarn', 'chisel')?.kind).toBe('petPickup');
    expect(parcel(w, 'chisel')).toMatchObject({ pet: true, petOf: 0 });
    standAt(w, parcel(w, 'tackle_box').pos.x, parcel(w, 'tackle_box').pos.z + 0.5);
    expect(actOf(w)?.kind).not.toBe('petPickup'); // one only
    for (let i = 0; i < 60; i++) tickAs(w, 0);
    expect(deliverAt(w, parcel(w, 'chisel').uid)).toBe(true);
    const cat = await dayWith(['yarn', 'chisel'], 'cat');
    expect(holdThenTake(cat, 'yarn', 'chisel')?.kind).not.toBe('petPickup');
  });

  it('the corgi carries two', async () => {
    const w = await dayWith(['yarn', 'chisel', 'tackle_box', 'flowers'], 'corgi');
    expect(holdThenTake(w, 'yarn', 'chisel')?.kind).toBe('petPickup');
    standAt(w, parcel(w, 'tackle_box').pos.x, parcel(w, 'tackle_box').pos.z + 0.5);
    expect(actOf(w)?.kind).toBe('petPickup');
    press(w);
    standAt(w, parcel(w, 'flowers').pos.x, parcel(w, 'flowers').pos.z + 0.5);
    expect(actOf(w)?.kind).not.toBe('petPickup');
    expect(w.state.parcels.filter((q) => q.pet).map((q) => q.defId).sort()).toEqual(['chisel', 'tackle_box']);
  });

  it('the goat pulls a two-person parcel alone, and it is delivered', async () => {
    const w = await dayWith(['sofa'], 'goat');
    const sofa = parcel(w, 'sofa');
    standAt(w, sofa.pos.x, sofa.pos.z + 0.9);
    expect(actOf(w)?.kind).toBe('petPickup');
    press(w);
    expect(sofa).toMatchObject({ pet: true, petOf: 0, holder: null, cart: false });
    for (let i = 0; i < 60; i++) tickAs(w, 0);
    expect(deliverAt(w, sofa.uid)).toBe(true);
  });

  it('the pelican catches a parcel its courier throws near it', async () => {
    const w = await dayWith(['yarn'], 'pelican');
    const pel = w.state.pets[0]!;
    const q = parcel(w, 'yarn');
    for (let i = 0; i < 30; i++) tickAs(w, 0); // the pelican settles at heel
    Object.assign(q, { flying: true, thrownBy: 0, thrownTick: w.state.tick - 30, pos: { x: pel.pos.x + 0.5, y: pel.pos.y + 1.2, z: pel.pos.z }, vel: { x: 0, y: 0, z: 0 } });
    tickAs(w, 0);
    expect(q).toMatchObject({ pet: true, petOf: 0, flying: false });
    expect(w.state.events.some((e) => e.type === 'petCatch')).toBe(true);
  });

  it('two couriers online each bring their own pet; the guest sees both, and the guest\'s gear works mid-day', async () => {
    const rig = await makeRig({ latencyMs: 50, jitterMs: 10, loss: 0 }, { guests: 1, started: false, dayLength: 600 });
    rig.run(1);
    const plan = planDay({ seed: 77, players: 2, pets: [{ owner: 0, kind: 'seal' }, { owner: 1, kind: 'corgi' }] });
    rig.host.start({ plan });
    rig.run(2);
    const g = rig.guests[0]!;
    expect(g.view(1).state.pets.map((p) => `${p.owner}:${p.kind}`).sort()).toEqual(['0:seal', '1:corgi']);
    const hv = rig.host.view(1).state.pets;
    for (const p of g.view(1).state.pets) {
      const h = hv.find((q) => q.owner === p.owner)!;
      expect(Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z)).toBeLessThan(1);
    }
    expect(rig.host.world.state.players[1]!.perks.walk).toBe(1);
    g.setProfile({ rank: 1, rankTest: false, gear: ['shoes'], pets: ['corgi'] });
    rig.run(1);
    expect(rig.host.world.state.players[1]!.perks.walk).toBeCloseTo(1.06);
    expect(rig.host.profiles.find((p) => p.id === 1)!.profile.pets).toEqual(['corgi']);
  }, 60_000);
});

describe('M13 shops in town', () => {
  it('Interact at a counter opens its shop; the pet shop opens with Old Town', async () => {
    const plan = planDay({ seed: 9, players: 1, teamRank: 1, pets: [] });
    expect(openShops(plan).map((s) => s.id).sort()).toEqual(['outfitter', 'supply']);
    expect(openShops(planDay({ seed: 9, players: 1, teamRank: 2 })).map((s) => s.id)).toContain('pets');
    const w = await createWorld(9, 1, { plan, dayLength: 900 });
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    const front = shopFront({ counter: [18, 0, -4], rot: -90 });
    standAt(w, front.x, front.z);
    press(w);
    const ev = w.state.events.filter((e): e is Extract<WorldEvent, { type: 'shop' }> => e.type === 'shop');
    expect(ev.map((e) => e.shopId)).toEqual(['supply']);
    expect(w.state.players[0]!.scene).toBeNull(); // the day keeps going
  });
});
