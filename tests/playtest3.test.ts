import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { parcelModels } from '../src/render/parcels';
import { parcelDefs, shopDefs } from '../src/sim/content';
import { DAY_SECONDS } from '../src/sim/day';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { createWorld, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { districtAt } from '../src/sim/level';
import town from '../src/data/town.json';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const run = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const startDay = (w: World) => { tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0); };

describe('play-test fixes after M13', () => {
  it('every parcel type has a model of its own (no gift-box stand-ins)', () => {
    const mesh = () => new THREE.Mesh();
    const models = parcelModels({ solid: mesh, box: mesh, cyl: mesh, ball: mesh });
    const missing = parcelDefs.map((d) => d.id).filter((id) => !models[id]);
    expect(missing).toEqual([]);
    // and each builds something
    for (const id of Object.keys(models)) { const g = new THREE.Group(); models[id]!(g, id); expect(g.children.length, id).toBeGreaterThan(0); }
  });

  it('nobody is sent a parcel by themselves: dawn mail across many days', () => {
    for (let seed = 1; seed <= 120; seed++) {
      for (const players of [1, 3]) {
        const plan = planDay({ seed, players, teamRank: 1 + (seed % 5) });
        for (const p of [...plan.parcels, ...(plan.stream ?? [])]) expect(p.senderId === p.recipientId, `${seed} ${p.defId}`).toBe(false);
      }
    }
  });

  it('nobody is sent a parcel by themselves: mail arriving through the day, post office fallback included', async () => {
    for (const seed of [3, 77]) {
      const plan = planDay({ seed, players: 1, teamRank: 5 });
      const w = await createWorld(seed, 1, { plan, dayLength: DAY_SECONDS });
      startDay(w);
      while (w.state.day.phase === 'playing') {
        for (const p of [...w.state.parcels]) if (!p.delivered && p.holder === null && !p.flying && botDeliver(w, 0, p.uid)) startDay(w);
        run(w, 20);
      }
      const arrived = w.state.plan.parcels.filter((p) => p.streamed && !p.quest);
      expect(arrived.length).toBeGreaterThan(10);
      for (const p of arrived) expect(p.senderId === p.recipientId, `${seed} ${p.defId} ${p.recipientId}`).toBe(false);
    }
  }, 120_000);

  it('the Grand Bridge: closed below rank 2, then a straight walk from the harbour to the clock square', async () => {
    const walk = (w: World, x: number, z: number, ticks: number) => { for (let i = 0; i < ticks; i++) tickAs(w, 0, { moveX: x, moveZ: z }); };
    for (const [rank, open] of [[1, false], [2, true]] as const) {
      const w = await createWorld(1, 1, { plan: planDay({ seed: 1, players: 1, teamRank: rank, weather: 'clear', event: 'none' }) });
      teleportPlayer(w, 0, { x: -9.25, y: CAPSULE_CENTER_Y + 0.05, z: -12 });
      walk(w, 0, -1, 60 * 12); // straight north for 12 seconds
      const p = w.state.players[0]!;
      if (open) expect(p.pos.z, 'reached the clock square').toBeLessThan(-72);
      else expect(p.pos.z, 'stopped at the gate').toBeGreaterThan(-23);
      expect(p.pos.y).toBeGreaterThan(-0.2); // never in the canal
    }
  }, 60_000);

  it('the Old Town wall still holds at the heart planks below rank 2', async () => {
    const w = await createWorld(1, 1, { plan: planDay({ seed: 2, players: 1, teamRank: 1, shortcuts: ['bram_plank', 'eino_jetty'], weather: 'clear' }) });
    for (const x of [-34, 21]) {
      teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z: -21 });
      for (let i = 0; i < 200; i++) tickAs(w, 0, { moveX: 0, moveZ: -1 });
      expect(w.state.players[0]!.pos.z, `plank at ${x}`).toBeGreaterThan(-23);
    }
  }, 60_000);

  it('the pet shop is on Old Town Way, just past the Grand Bridge; ducks keep clear of every crossing', () => {
    const pets = shopDefs.find((s) => s.id === 'pets')!;
    expect(districtAt(pets.counter[0], pets.counter[2])).toBe('oldtown');
    expect(Math.hypot(pets.counter[0] + 9.25, pets.counter[2] + 36)).toBeLessThan(12);
    for (const [x, , reach] of town.ducks as number[][]) {
      for (const cx of [-9.25, 42, -42, -34, 21]) expect(Math.abs(x! - cx) - (reach ?? 4), `duck at ${x}`).toBeGreaterThan(1.1);
    }
  });
});
