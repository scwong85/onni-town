import { describe, expect, it } from 'vitest';
import { CARRY } from '../src/sim/carry';
import { getNpcDef } from '../src/sim/content';
import { Button, emptyInput, type InputFrame } from '../src/sim/input';
import { level, VOID_Y } from '../src/sim/level';
import { temperatureQuality } from '../src/sim/parcels';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';
import { createWorld, teleportPlayer, update, type World } from '../src/sim/world';

type Pad = Partial<InputFrame>;
const f = (over: Pad = {}): InputFrame => ({ ...emptyInput(), ...over });

async function two(parcels: string[]): Promise<World> {
  const w = await createWorld(1, 2, { parcels });
  stand(w, 0, 0, 0); stand(w, 1, 3, 0);
  step(w, 60);
  return w;
}
const stand = (w: World, id: number, x: number, z: number, y = 0) => teleportPlayer(w, id, { x, y: y + CAPSULE_CENTER_Y + 0.02, z });
/** Run ticks; `pad(tick, id)` gives each player's input. */
function step(w: World, ticks: number, pad: (t: number, id: number) => Pad = () => ({})): void {
  for (let t = 0; t < ticks; t++) update(w, [f(pad(t, 0)), f(pad(t, 1))]);
}
const tap = (w: World, id: number, button: number) => {
  step(w, 1, (_, i) => (i === id ? { buttons: button } : {}));
  step(w, 1);
};
const P = (w: World, id: number) => w.state.players[id]!;
const parcel = (w: World, defId: string) => w.state.parcels.find((p) => p.defId === defId)!;
const near = (w: World, id: number, defId: string) => { const c = level.parcels[defId]!; stand(w, id, c[0] + 0.4, c[2]); step(w, 3); };

describe('throw and catch', () => {
  it('a teammate across the canal catches a thrown hot soup, and it is still hot enough for 3 stars', async () => {
    const w = await two(['soup']);
    near(w, 0, 'soup');
    tap(w, 0, Button.INTERACT);
    expect(parcel(w, 'soup').holder).toBe(0);
    stand(w, 0, 0, -21); stand(w, 1, 0, -37, 0);
    step(w, 5);
    P(w, 0).facing = Math.PI; // facing -z, toward the far bank
    // hold THROW 0.5 s, release
    step(w, 30, (_, i) => (i === 0 ? { buttons: Button.THROW } : {}));
    step(w, 1);
    expect(parcel(w, 'soup').flying).toBe(true);
    // catcher taps Interact every 10 ticks while it is in the air
    let caught = false;
    for (let t = 0; t < 180 && !caught; t++) {
      step(w, 1, (tick, i) => (i === 1 && tick === 0 && t % 10 === 0 ? { buttons: Button.INTERACT } : {}));
      caught = parcel(w, 'soup').holder === 1;
    }
    expect(caught).toBe(true);
    expect(parcel(w, 'soup').temperature).toBeGreaterThan(0.9);
    // walk to Mrs Pip and deliver
    const pip = level.npcs.find((n) => n.id === 'mrs_pip')!;
    stand(w, 1, pip.pos[0] + 1, pip.pos[2] + 1);
    tap(w, 1, Button.INTERACT);
    expect(w.state.deliveries).toHaveLength(1);
    expect(w.state.deliveries[0]!.stars).toBe(3);
    expect(getNpcDef('mrs_pip').name).toBe('Mrs Pip');
  });

  it('holding Interact while the parcel flies in also catches it', async () => {
    const w = await two(['soup']);
    near(w, 0, 'soup');
    tap(w, 0, Button.INTERACT);
    stand(w, 0, 0, -21); stand(w, 1, 0, -37, 0);
    step(w, 5);
    P(w, 0).facing = Math.PI;
    step(w, 30, (_, i) => (i === 0 ? { buttons: Button.THROW } : i === 1 ? { buttons: Button.INTERACT } : {}));
    let caught = false;
    for (let t = 0; t < 180 && !caught; t++) {
      step(w, 1, (_, i) => (i === 1 ? { buttons: Button.INTERACT } : {}));
      caught = parcel(w, 'soup').holder === 1;
    }
    expect(caught).toBe(true);
  });

  it('an uncaught throw lands and damages a fragile parcel; falling into the canal sends the parcel home', async () => {
    const w = await two(['cake', 'soup']);
    near(w, 0, 'cake'); tap(w, 0, Button.INTERACT);
    stand(w, 1, 40, 40); // out of the aim cone
    P(w, 0).facing = 0; // +z, away from the canal
    step(w, 20, () => ({ buttons: Button.THROW }));
    step(w, 1);
    expect(parcel(w, 'cake').flying).toBe(true);
    step(w, 240);
    expect(parcel(w, 'cake').flying).toBe(false);
    expect(parcel(w, 'cake').condition).toBeCloseTo(0.7, 5);

    // soup thrown into the canal returns to its spawn
    stand(w, 0, 0, -21.2); step(w, 3);
    const soup = parcel(w, 'soup'); soup.holder = 0; soup.pos = { x: 0, y: 0, z: -21.2 };
    P(w, 0).facing = Math.PI;
    step(w, 24, () => ({ buttons: Button.THROW }));
    step(w, 1);
    expect(soup.flying).toBe(true);
    step(w, 600);
    const home = level.parcels.soup!;
    expect(soup.flying).toBe(false);
    expect(soup.pos.x).toBeCloseTo(home[0], 5);
    expect(soup.pos.z).toBeCloseTo(home[2], 5);
  });

  it('heavy parcels cannot be thrown', async () => {
    const w = await two(['sofa']);
    near(w, 0, 'sofa'); tap(w, 0, Button.INTERACT);
    step(w, 20, () => ({ buttons: Button.THROW }));
    step(w, 1);
    expect(parcel(w, 'sofa').flying).toBe(false);
    expect(parcel(w, 'sofa').holder).toBe(0);
  });
});

describe('two-person carry', () => {
  async function lifted(): Promise<World> {
    const w = await two(['sofa']);
    near(w, 0, 'sofa'); tap(w, 0, Button.INTERACT);
    stand(w, 1, level.parcels.sofa![0] + 1.5, level.parcels.sofa![2]); step(w, 3);
    tap(w, 1, Button.INTERACT);
    return w;
  }

  it('one carrier alone cannot move; the second joins', async () => {
    const w = await two(['sofa']);
    near(w, 0, 'sofa'); tap(w, 0, Button.INTERACT);
    const before = { ...P(w, 0).pos };
    step(w, 60, (_, i) => (i === 0 ? { moveX: 1 } : {}));
    expect(Math.hypot(P(w, 0).pos.x - before.x, P(w, 0).pos.z - before.z)).toBeLessThan(0.1);
    stand(w, 1, level.parcels.sofa![0] + 1.5, level.parcels.sofa![2]); step(w, 3);
    tap(w, 1, Button.INTERACT);
    expect(parcel(w, 'sofa')).toMatchObject({ holder: 0, holder2: 1 });
  });

  it('walking the same way carries it slowly; walking apart is held by the tether', async () => {
    const w = await lifted();
    const s0 = { ...P(w, 0).pos };
    step(w, 60, () => ({ moveZ: -1 }));
    const walked = s0.z - P(w, 0).pos.z;
    expect(walked).toBeGreaterThan(2);
    expect(walked).toBeLessThan(5); // 6 m/s x 0.65 x 1 s ~ 3.9 m, never full speed
    const sofa = parcel(w, 'sofa');
    expect(sofa.pos.z).toBeCloseTo((P(w, 0).pos.z + P(w, 1).pos.z) / 2, 1);
    // pull in opposite directions for 3 s: they cannot separate
    step(w, 180, (_, i) => ({ moveX: i === 0 ? -1 : 1 }));
    const d = Math.hypot(P(w, 0).pos.x - P(w, 1).pos.x, P(w, 0).pos.z - P(w, 1).pos.z);
    expect(d).toBeLessThanOrEqual(CARRY.tetherMax + 0.3);
  });

  it('cannot glide while carrying, and either player can drop it', async () => {
    const w = await lifted();
    teleportPlayer(w, 0, { x: P(w, 0).pos.x, y: 8, z: P(w, 0).pos.z });
    step(w, 40, () => ({ buttons: Button.JUMP }));
    expect(P(w, 0).mode).not.toBe('gliding');
    stand(w, 0, 0, 12); stand(w, 1, 1.5, 12); step(w, 60);
    tap(w, 1, Button.DROP);
    expect(parcel(w, 'sofa')).toMatchObject({ holder: null, holder2: null });
  });

  it('both carry it to Old Bram and either one delivers', async () => {
    const w = await lifted();
    const bram = level.npcs.find((n) => n.id === 'old_bram')!;
    stand(w, 0, bram.pos[0] + 0.8, bram.pos[2] + 0.5); stand(w, 1, bram.pos[0] + 2.2, bram.pos[2] + 0.5);
    step(w, 5);
    tap(w, 1, Button.INTERACT);
    expect(w.state.deliveries).toHaveLength(1);
    expect(w.state.deliveries[0]).toMatchObject({ npcId: 'old_bram', stars: 3 });
    expect(parcel(w, 'sofa')).toMatchObject({ holder: null, holder2: null, delivered: true });
  });
});

describe('boost', () => {
  const apex = async (boost: boolean): Promise<number> => {
    const w = await two([]);
    stand(w, 0, 20, 30); stand(w, 1, 21, 30);
    step(w, 30);
    let top = 0;
    // player 0 holds Interact (boosting); player 1 jumps
    for (let t = 0; t < 90; t++) {
      step(w, 1, (tick, i) => (i === 0 && boost ? { buttons: Button.INTERACT } : i === 1 && t >= 40 && t < 70 ? { buttons: Button.JUMP } : {}));
      top = Math.max(top, P(w, 1).pos.y);
    }
    return top - (CAPSULE_CENTER_Y + 0.02);
  };
  it('a teammate standing still with Interact held gives a much higher jump', async () => {
    const plain = await apex(false);
    const boosted = await apex(true);
    expect(plain).toBeGreaterThan(1.2);
    expect(plain).toBeLessThan(2);
    expect(boosted).toBeGreaterThan(3.5);
  });
});

describe('temperature and the canal', () => {
  it('hot soup drifts to room temperature over its drift time; three stars while it steams, two once cold (M29)', async () => {
    const w = await two(['soup']);
    expect(parcel(w, 'soup').temperature).toBeCloseTo(1, 1);
    expect(temperatureQuality('soup', 1)).toBe(1);
    expect(temperatureQuality('soup', 0.55)).toBe(1); // a puff left
    expect(temperatureQuality('soup', 0.5)).toBeCloseTo(0.7);
    expect(temperatureQuality('cake', 0.5)).toBe(1);
    step(w, 60 * 52);
    expect(parcel(w, 'soup').temperature).toBeCloseTo(0.5, 5);
  });

  it('cold soup after the drift time earns two stars, not three', async () => {
    const w = await two(['soup']);
    step(w, 60 * 52);
    near(w, 0, 'soup'); tap(w, 0, Button.INTERACT);
    const pip = level.npcs.find((n) => n.id === 'mrs_pip')!;
    stand(w, 0, pip.pos[0] + 1, pip.pos[2] + 1);
    tap(w, 0, Button.INTERACT);
    expect(w.state.deliveries[0]!.stars).toBe(2);
  });

  it('falling into the canal respawns the courier and returns what they held', async () => {
    const w = await two(['cake']);
    near(w, 0, 'cake'); tap(w, 0, Button.INTERACT);
    teleportPlayer(w, 0, { x: 0, y: 0.5, z: -29 }); // over the canal
    step(w, 240);
    expect(P(w, 0).pos.y).toBeGreaterThan(VOID_Y);
    expect(P(w, 0).pos.z).toBeGreaterThan(0);
    expect(parcel(w, 'cake').holder).toBeNull();
    expect(parcel(w, 'cake').condition).toBeCloseTo(0.7, 5);
  });
});
