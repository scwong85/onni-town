import { beforeAll, describe, expect, it } from 'vitest';
import { HostSession } from '../src/net/host';
import { buyCosmetic, equipCosmetic, freshSave, lookOf, unlocksOf } from '../src/save/save';
import { CARRY, movementMods } from '../src/sim/carry';
import { heartStampsOf, npcDefs, shortcutsOf } from '../src/sim/content';
import { watched } from '../src/sim/crowd';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { personalOffers, stampDefs } from '../src/sim/stamps';
import { TICK_RATE } from '../src/sim/constants';
import { addPlayer, createWorld, teleportPlayer, type World } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, id: number, bit: number) => { tickAs(w, id, { buttons: bit }); tickAs(w, id); };
const walk = (w: World, id: number, x: number, z: number, ticks: number) => { for (let i = 0; i < ticks; i++) tickAs(w, id, { moveX: x, moveZ: z }); };

describe('M8 Secret parcels', () => {
  it('a Secret parcel is refused while a villager is near the door, and accepted when nobody is', async () => {
    // Old Bram's door is on a villager's loop; Aino's is quiet.
    const seen = (id: string, t: number) => watched(level, id, t, []);
    const busy = Array.from({ length: 600 }, (_, i) => i / 5).find((t) => [0, 0.5, 1, 1.5, 2].every((d) => seen('old_bram', t + d)));
    expect(busy).toBeDefined();
    expect(Array.from({ length: 600 }, (_, i) => i / 5).some((t) => seen('aino_baker', t))).toBe(false);

    const w = await createWorld(3, 1, { parcels: ['love_letter', 'love_letter'] });
    w.state.parcels[0]!.recipientId = 'old_bram';
    w.state.parcels[1]!.recipientId = 'aino_baker';
    while (w.state.tick / TICK_RATE < busy!) tickAs(w, 0);
    expect(botDeliver(w, 0, 0)).toBe(false);
    expect(w.state.events.some((e) => e.type === 'watched' && e.npcId === 'old_bram')).toBe(true);
    press(w, 0, Button.DROP);
    expect(botDeliver(w, 0, 1)).toBe(true);
  });
});

describe('M8 solo hand cart', () => {
  it('alone, a two-person parcel goes on a cart: slower, no jumping, deliverable by one courier', async () => {
    const w = await createWorld(5, 1, { parcels: ['sofa'] });
    const sofa = w.state.parcels[0]!;
    teleportPlayer(w, 0, { x: sofa.pos.x, y: sofa.pos.y + CAPSULE_CENTER_Y + 0.05, z: sofa.pos.z + 0.5 });
    tickAs(w, 0); tickAs(w, 0);
    press(w, 0, Button.INTERACT);
    expect(sofa.holder).toBe(0);
    expect(sofa.cart).toBe(true);
    const p = w.state.players[0]!;
    const mods = movementMods(p, w.state.players, w.state.parcels, p.perks, w.env, w.level);
    expect(mods.speedMul).toBeCloseTo(CARRY.cartSpeed, 5);
    expect(mods.jumpSpeed).toBe(0);
    expect(mods.noGlide).toBe(true);
    for (let i = 0; i < 20; i++) tickAs(w, 0);
    press(w, 0, Button.JUMP);
    tickAs(w, 0);
    expect(p.vel.y).toBeLessThanOrEqual(0);
    press(w, 0, Button.DROP);
    expect(sofa.cart).toBe(false);
    expect(botDeliver(w, 0, 0)).toBe(true);
  });

  it('with a friend in the room there is no cart: it waits for a partner', async () => {
    const w = await createWorld(5, 1, { parcels: ['sofa'] });
    addPlayer(w, 'Friend');
    const sofa = w.state.parcels[0]!;
    teleportPlayer(w, 0, { x: sofa.pos.x, y: sofa.pos.y + CAPSULE_CENTER_Y + 0.05, z: sofa.pos.z + 0.5 });
    tickAs(w, 0); tickAs(w, 0);
    press(w, 0, Button.INTERACT);
    expect(sofa.holder).toBe(0);
    expect(sofa.cart).toBe(false);
  });

  it('solo days plan one two-person parcel (for the cart)', () => {
    for (let s = 0; s < 10; s++) expect(planDay({ seed: s, players: 1 }).parcels.filter((p) => p.defId === 'sofa' || p.defId === 'cello' || p.defId === 'wedding_cake' || p.defId === 'telescope').length).toBe(1);
  });
});

describe('M8 districts open by rank', () => {
  it('a Trainee team only gets Harbour mail; a Wind Rider team gets the whole map', () => {
    const homes = new Map(level.npcs.map((n) => [n.id, n.pos]));
    for (let s = 0; s < 15; s++) {
      const p = planDay({ seed: s, players: 2, teamRank: 1 });
      expect(p.open).toEqual(['harbour']);
      for (const pp of p.parcels) {
        expect(districtAt(pp.spawn[0], pp.spawn[2])).toBe('harbour');
        const h = homes.get(pp.recipientId)!;
        expect(districtAt(h[0], h[2])).toBe('harbour');
      }
    }
    const all = Array.from({ length: 20 }, (_, s) => planDay({ seed: s, players: 4, teamRank: 5 }));
    expect(all[0]!.open).toEqual(['harbour', 'oldtown', 'hill', 'cliffs', 'island']);
    const reached = new Set(all.flatMap((p) => p.parcels.map((pp) => districtAt(pp.spawn[0], pp.spawn[2]))));
    expect([...reached].sort()).toEqual(['cliffs', 'harbour', 'hill', 'island', 'oldtown']);
    expect(planDay({ seed: 1, players: 1, teamRank: 3 }).open).toEqual(['harbour', 'oldtown', 'hill']);
  });

  it('every NPC home lies in its own district', () => {
    for (const n of npcDefs) {
      const h = level.npcs.find((q) => q.id === n.id)!;
      expect(districtAt(h.pos[0], h.pos[2]), n.id).toBe(n.district);
    }
  });

  it('a closed district is walled off; an open one is not', async () => {
    for (const [rank, crossed] of [[1, false], [2, true]] as const) {
      const w = await createWorld(1, 1, { plan: planDay({ seed: 1, players: 1, teamRank: rank, event: 'market' }) });
      // walk north across the Grand Bridge into Old Town
      teleportPlayer(w, 0, { x: -9.25, y: CAPSULE_CENTER_Y + 0.05, z: -21.7 });
      walk(w, 0, 0, -1, 240);
      expect(w.state.players[0]!.pos.z < -24, `rank ${rank}`).toBe(crossed);
    }
  });
});

describe('M8 hearts: shortcuts and heart Stamps', () => {
  it('3 hearts with Bram open his plank across the canal; without it you fall in', async () => {
    const s = { ...freshSave(), friendship: { old_bram: 12, aino_baker: 20 } };
    const unlocks = unlocksOf(s);
    expect(unlocks).toContain('shortcut:bram_plank');
    expect(unlocks).not.toContain('stamp:sea_legs'); // that one needs 5 hearts
    expect(unlocks).toContain('stamp:aino_buns');
    expect(shortcutsOf(unlocks)).toEqual(['bram_plank']);
    for (const [shortcuts, dry] of [[[], false], [['bram_plank'], true]] as const) {
      const w = await createWorld(1, 1, { plan: planDay({ seed: 2, players: 1, shortcuts: [...shortcuts], weather: 'clear' }) });
      teleportPlayer(w, 0, { x: -34, y: CAPSULE_CENTER_Y + 0.05, z: -21 });
      walk(w, 0, 0, -1, 200);
      const p = w.state.players[0]!;
      expect(p.pos.z < -37 && p.pos.y > 0, `shortcut ${shortcuts.join()}`).toBe(dry);
    }
  });

  it('heart Stamps are only offered to couriers who unlocked them', () => {
    const heart = stampDefs.filter((d) => d.heart).map((d) => d.id);
    expect(heart.length).toBeGreaterThanOrEqual(5);
    const offered = (hearts: string[]) => new Set(Array.from({ length: 200 }, (_, r) => personalOffers(9, r, 0, [], 5, hearts)).flat());
    const none = offered([]);
    expect(heart.some((h) => none.has(h))).toBe(false);
    const some = offered(heartStampsOf(['stamp:aino_buns', 'shortcut:bram_plank']));
    expect(some.has('aino_buns')).toBe(true);
    expect(some.has('sea_legs')).toBe(false);
  });
});

describe('M8 cosmetics', () => {
  it('buy with Coins, wear, take off; the look travels with the courier', () => {
    let s = { ...freshSave(), coins: 50 };
    expect(buyCosmetic(s, 'coat_navy')).toMatchObject({ coins: 0 });
    s = buyCosmetic(s, 'hat_beret')!;
    expect(s.coins).toBe(25);
    expect(buyCosmetic(s, 'hat_beret')).toBeNull(); // already owned
    expect(buyCosmetic(s, 'coat_rose')).toBeNull(); // too dear
    expect(lookOf(s)).toEqual({ hat: 'hat_beret' });
    expect(lookOf(equipCosmetic(s, 'hat_beret')!)).toEqual({}); // taking it off
    expect(equipCosmetic(s, 'coat_mint')).toBeNull(); // not owned
    // An equipped item that is not owned (a hand-edited save) is not worn.
    expect(lookOf({ ...s, cosmetics: { owned: [], equipped: { hat: 'hat_flower' }, outfits: {} } })).toEqual({});
  });

  it('the host shares each courier\'s look in the roster, and the cat comes along on solo days', async () => {
    const w = await createWorld(1, 1);
    const host = new HostSession(w, { name: 'Onni', profile: { rank: 2, rankTest: false, look: { hat: 'hat_sailor', outfit: 'coat_plum' }, unlocks: ['stamp:clockwork'] } });
    expect(host.roster[0]).toMatchObject({ rank: 2, look: { hat: 'hat_sailor', outfit: 'coat_plum' } });
    expect(w.state.players[0]!.heartStamps).toEqual(['clockwork']);
    expect(planDay({ seed: 1, players: 1, petKind: 'cat' }).pets).toEqual([{ owner: 0, kind: 'cat' }]);
  });
});
