import { describe, expect, it } from 'vitest';
import { getNpcDef, reactionLines } from '../src/sim/content';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { findInteraction, PARCEL, rewardsFor, scoreDelivery } from '../src/sim/parcels';
import { createWorld, dayResults, teleportPlayer, type World } from '../src/sim/world';
import { dropIt, frame, interact, npcPos, parcelPos, run, standAt } from './helpers';

const player = (w: World) => w.state.players[0]!;
const parcel = (w: World) => w.state.parcels[0]!;

async function carrying(opts = {}): Promise<World> {
  const w = await createWorld(1, 1, opts);
  standAt(w, parcelPos().x + 0.5, parcelPos().z);
  interact(w);
  expect(parcel(w).holder).toBe(0);
  return w;
}

describe('scoring', () => {
  it('maps quality to stars at the thresholds', () => {
    expect(scoreDelivery({ condition: 1 })).toBe(3);
    expect(scoreDelivery({ condition: 0.85 })).toBe(3);
    expect(scoreDelivery({ condition: 0.84 })).toBe(2);
    expect(scoreDelivery({ condition: 0.55 })).toBe(2);
    expect(scoreDelivery({ condition: 0.54 })).toBe(1);
    expect(scoreDelivery({ condition: 0.2 })).toBe(1);
    expect(scoreDelivery({ condition: 0.19 })).toBe(0);
    expect(scoreDelivery({ condition: 1, onTime: false })).toBe(2);
    expect(scoreDelivery({ condition: 1, temperatureQuality: 0.5 })).toBe(1);
  });

  it('doubles tips in golden hour', () => {
    expect(rewardsFor(3, false)).toEqual({ warmth: 3, tip: 12 });
    expect(rewardsFor(3, true)).toEqual({ warmth: 3, tip: 24 });
    expect(rewardsFor(0, true)).toEqual({ warmth: 0, tip: 0 });
  });

  it('every star rating has reaction lines of 2 to 4 lines', () => {
    for (const stars of [0, 1, 2, 3]) {
      const n = reactionLines(getNpcDef('aino_baker'), stars).length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(4);
    }
  });
});

describe('pick up, carry, drop, deliver', () => {
  it('picks up only within range', async () => {
    const w = await createWorld(1);
    standAt(w, parcelPos().x + PARCEL.pickupRadius + 1, parcelPos().z);
    interact(w);
    expect(parcel(w).holder).toBeNull();
    standAt(w, parcelPos().x + PARCEL.pickupRadius - 0.5, parcelPos().z);
    expect(findInteraction(w.state.parcels, level, player(w))?.kind).toBe('pickup');
    interact(w);
    expect(parcel(w).holder).toBe(0);
    expect(w.state.events.map((e) => e.type)).toEqual(['pickup']);
  });

  it('carried parcel follows the player and can be dropped', async () => {
    const w = await carrying();
    standAt(w, 20, 20); // open ground, away from the tower
    expect(parcel(w).pos.x).toBeCloseTo(player(w).pos.x, 1);
    dropIt(w);
    expect(parcel(w).holder).toBeNull();
    expect(parcel(w).pos.x).toBeCloseTo(20, 1);
    expect(parcel(w).pos.y).toBeCloseTo(0, 1);
  });

  it('delivers near the recipient, opens a dialogue and locks movement until it ends', async () => {
    const w = await carrying();
    standAt(w, npcPos().x, npcPos().z + 1.5);
    expect(findInteraction(w.state.parcels, level, player(w))?.kind).toBe('deliver');
    interact(w);
    expect(parcel(w).delivered).toBe(true);
    const scene = player(w).scene!;
    expect(scene.stars).toBe(3);
    expect(scene.lineCount).toBe(reactionLines(getNpcDef('aino_baker'), 3).length);

    const z = player(w).pos.z;
    run(w, 30, frame({ moveZ: 1 }));
    expect(player(w).pos.z).toBeCloseTo(z, 2); // locked during dialogue

    for (let i = 0; i < scene.lineCount; i++) interact(w);
    expect(player(w).scene).toBeNull();
    run(w, 30, frame({ moveZ: 1 }));
    expect(player(w).pos.z).toBeGreaterThan(z + 1); // free again
    expect(dayResults(w.state)).toMatchObject({ deliveredCount: 1, stars: 3, warmth: 3, tips: 20, lateMail: 0 });
  });

  it('does not deliver away from the recipient', async () => {
    const w = await carrying();
    interact(w);
    expect(parcel(w).delivered).toBe(false);
  });

  it('a hard fall damages the fragile cake; with the cake there is no jump or glide (M29), and Dry Bag gives them back', async () => {
    const hard = await carrying();
    teleportPlayer(hard, 0, { x: 0, y: 20, z: 12 });
    run(hard, 120, frame());
    // Cracked, or broken outright and gone back to its sender (M29).
    const hurt = (w: World) => parcel(w).condition < 0.7 || w.state.events.some((e) => e.type === 'broken');
    expect(hurt(hard)).toBe(true);

    // M29 step 4: holding Jump doesn't open the umbrella with a fragile parcel in hand.
    const noGlide = await carrying();
    teleportPlayer(noGlide, 0, { x: 0, y: 20, z: 12 });
    run(noGlide, 20, frame());
    run(noGlide, 600, frame({ buttons: Button.JUMP }));
    expect(hurt(noGlide)).toBe(true);

    const noJump = await carrying();
    const y0 = player(noJump).pos.y;
    run(noJump, 1, frame({ buttons: Button.JUMP }));
    run(noJump, 20, frame());
    expect(player(noJump).pos.y).toBeLessThan(y0 + 0.05);
    expect(noJump.state.events.some((e) => e.type === 'blocked' && e.what === 'jump')).toBe(true);

    // Dry Bag (fragileAir): the umbrella works again, and a glide down is safe.
    const soft = await carrying();
    player(soft).perks = { ...player(soft).perks, fragileAir: 1 };
    teleportPlayer(soft, 0, { x: 0, y: 20, z: 12 });
    run(soft, 20, frame());
    run(soft, 600, frame({ buttons: Button.JUMP }));
    expect(parcel(soft).condition).toBe(1);

    const jumpOnly = await carrying();
    player(jumpOnly).perks = { ...player(jumpOnly).perks, fragileAir: 1 };
    const y1 = player(jumpOnly).pos.y;
    let top = y1;
    run(jumpOnly, 1, frame({ buttons: Button.JUMP }));
    for (let i = 0; i < 90; i++) { run(jumpOnly, 1, frame()); top = Math.max(top, player(jumpOnly).pos.y); }
    expect(top).toBeGreaterThan(y1 + 1);
    expect(parcel(jumpOnly).condition).toBe(1); // a normal jump is safe
  });

  it('a damaged cake earns fewer stars and a funny reaction, never a fail', async () => {
    const w = await carrying();
    parcel(w).condition = 0.3; // two cracks
    standAt(w, npcPos().x, npcPos().z + 1.5);
    interact(w);
    expect(player(w).scene!.stars).toBe(1);
    expect(player(w).scene!.lineCount).toBeGreaterThanOrEqual(2);
    expect(dayResults(w.state)).toMatchObject({ stars: 1, deliveredCount: 1 });
  });

  it('three cracks break it: it goes back to its sender, with no tip (M29)', async () => {
    const w = await carrying();
    parcel(w).condition = 0.1;
    run(w, 2, frame());
    expect(parcel(w).holder).toBe(null);
    expect(parcel(w).delivered).toBe(false);
    expect(parcel(w).condition).toBe(1);
    expect(w.state.events.some((e) => e.type === 'broken' && e.playerId === 0)).toBe(true);
    expect(dayResults(w.state)).toMatchObject({ deliveredCount: 0, tips: 0 });
  });

  it('tips double when delivered in golden hour', async () => {
    const w = await carrying({ dayLength: 10 });
    run(w, 9 * 60 - 30, frame()); // fraction ~0.9
    standAt(w, npcPos().x, npcPos().z + 1.5);
    interact(w);
    // 12 ×1.5 for a fragile cake's care (M29) = 18, doubled (a short trip with small mail: no distance or weight), plus two
    // M16 flourishes at a tenth of the base 18 each.
    expect(w.state.deliveries[0]).toMatchObject({ golden: true, stars: 3, tip: 40, tipParts: { golden: 18, flourish: 4, care: 6 } });
  });

  it('undelivered parcels become late mail at sunset', async () => {
    const w = await createWorld(1, 1, { dayLength: 2 });
    run(w, 2 * 60 + 5, frame());
    expect(dayResults(w.state)).toMatchObject({ deliveredCount: 0, lateMail: 1 });
  });
});
