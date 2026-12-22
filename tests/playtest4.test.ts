import { beforeAll, describe, expect, it } from 'vitest';
import { upTo5 } from '../src/save/migrate';
import { freshSave, meetAnimal, petsAllowed, petsOf, togglePet } from '../src/save/save';
import { petLimit } from '../src/sim/content';
import { TICK_RATE } from '../src/sim/constants';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { findInteraction } from '../src/sim/parcels';
import { beginDay, createWorld, keeperRoom, teleportPlayer, townNow, type World } from '../src/sim/world';
import { tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit = Button.INTERACT) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const standAt = (w: World, x: number, z: number, y = 0) => { teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z }); tickAs(w, 0); tickAs(w, 0); };
const parcel = (w: World, defId: string) => w.state.parcels.find((q) => q.defId === defId)!;
const now = (w: World) => townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength);
const actOf = (w: World) => {
  const s = w.state, p = s.players[0]!;
  const room = keeperRoom(s, 0, p.perks.satchel);
  return findInteraction(s.parcels, w.level, p, s.players, { ...room, talkable: now(w).talkable, npcPos: now(w).posOf });
};

describe('play-test fixes after M14', () => {
  it('pushing a cart, you can still stop for a chat', async () => {
    const w = await createWorld(31, 1, { parcels: ['sofa'], dayLength: 900 });
    const sofa = parcel(w, 'sofa');
    standAt(w, sofa.pos.x, sofa.pos.z + 0.9, sofa.pos.y);
    press(w);
    expect(sofa).toMatchObject({ holder: 0, cart: true });
    const npc = w.level.npcs.find((n) => n.id !== sofa.recipientId && now(w).talkable.some((t) => t.id === n.id))!;
    standAt(w, npc.pos[0]!, npc.pos[2]! + 1.2, npc.pos[1]!);
    expect(actOf(w)).toMatchObject({ kind: 'talk', npcId: npc.id });
    press(w);
    expect(w.state.players[0]!.scene?.npcId).toBe(npc.id);
    expect(sofa).toMatchObject({ holder: 0, cart: true }); // still on the cart
  });

  it('a townsperson walking past can be stopped for a chat', async () => {
    const w = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1, teamRank: 5 }), dayLength: 900 });
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    let walker = now(w).folk.find((f) => f.walking);
    for (let i = 0; i < 60 * 120 && !walker; i++) { tickAs(w, 0); walker = now(w).folk.find((f) => f.walking); }
    expect(walker, 'someone walks within two minutes').toBeDefined();
    expect(now(w).talkable.find((t) => t.id === walker!.id)).toMatchObject({ walking: true });
    teleportPlayer(w, 0, { x: walker!.x + 1.6, y: walker!.y + CAPSULE_CENTER_Y + 0.05, z: walker!.z });
    tickAs(w, 0);
    expect(actOf(w)).toMatchObject({ kind: 'talk', npcId: walker!.id });
    press(w);
    expect(w.state.players[0]!.scene?.npcId).toBe(walker!.id);
  }, 60_000);

  it('one animal comes along, whatever the rank, and the harness brings one more; a v4 save keeps its chosen pet', () => {
    expect([1, 2, 3, 4, 5].map((r) => petLimit(r))).toEqual([1, 1, 1, 1, 1]);
    expect(petLimit(5, 1)).toBe(2);
    const v4 = { ...freshSave(), version: 4, pets: { owned: ['seal', 'corgi'], chosen: 'corgi' } } as Record<string, unknown>;
    expect(upTo5(v4).pets).toEqual({ owned: ['seal', 'corgi'], along: ['corgi'] });
    let s = { ...freshSave(), rank: 3 };
    s = meetAnimal(s, 'seal', 1, 'harbour')!; s = meetAnimal(s, 'corgi', 2, 'oldtown')!;
    expect(petsAllowed(s)).toBe(1);
    expect(s.pets.along).toEqual(['corgi']); // the newest friend walks with you
    s = togglePet(s, 'seal')!; // full: the earlier choice stays home
    expect(petsOf(s)).toEqual(['seal']);
    expect(petsAllowed({ ...s, gear: ['pet_harness'] })).toBe(2);
  });

  it('a corgi and a seal together: the corgi takes two, the seal a third, each follows at its own place', async () => {
    const plan = planDay({ seed: 31, players: 1, pets: [{ owner: 0, kind: 'corgi' }, { owner: 0, kind: 'seal' }] });
    const w = await createWorld(31, 1, { parcels: ['yarn', 'chisel', 'tackle_box', 'flowers', 'cinnamon_buns'], dayLength: 900 });
    beginDay(w, { ...w.state.plan, pets: plan.pets });
    w.state.parcels.forEach((q, i) => { q.pos = { x: -6 + i * 3, y: 0, z: 4 }; q.spawn = { ...q.pos }; });
    expect(w.state.pets.map((p) => `${p.kind}:${p.slot}`)).toEqual(['corgi:0', 'seal:1']);
    standAt(w, parcel(w, 'yarn').pos.x, 4.5); press(w);
    for (const id of ['chisel', 'tackle_box', 'flowers']) {
      standAt(w, parcel(w, id).pos.x, 4.5);
      expect(actOf(w)?.kind, id).toBe('petPickup');
      press(w);
    }
    standAt(w, parcel(w, 'cinnamon_buns').pos.x, 4.5);
    expect(actOf(w)?.kind).not.toBe('petPickup'); // all three places taken
    expect(['chisel', 'tackle_box', 'flowers'].map((id) => parcel(w, id).petSlot ?? 0)).toEqual([0, 0, 1]);
    // 4 s: a pet held up by the hedge east of here hops back to heel after 2 s (pets stop at walls now).
    for (let i = 0; i < 240; i++) tickAs(w, 0, { moveX: 0, moveZ: -0.4 });
    const [a, b] = w.state.pets;
    expect(Math.hypot(a!.pos.x - b!.pos.x, a!.pos.z - b!.pos.z), 'side by side, not on top of each other').toBeGreaterThan(0.8);
    expect(parcel(w, 'flowers').pos).toEqual(b!.pos); // rides the seal
  });

  it('online: a guest\'s two pets show on the guest with their own slots', async () => {
    const rig = await makeRig({ latencyMs: 50, jitterMs: 10, loss: 0 }, { guests: 1, started: false, dayLength: 600 });
    rig.run(1);
    rig.host.start({ plan: planDay({ seed: 77, players: 2, pets: [{ owner: 0, kind: 'seal' }, { owner: 1, kind: 'corgi' }, { owner: 1, kind: 'pelican' }] }) });
    rig.run(2);
    const g = rig.guests[0]!.view(1).state.pets.map((p) => `${p.owner}:${p.slot ?? 0}:${p.kind}`).sort();
    expect(g).toEqual(['0:0:seal', '1:0:corgi', '1:1:pelican']);
  }, 60_000);
});
