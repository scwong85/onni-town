import { beforeAll, describe, expect, it } from 'vitest';
import { upTo5 } from '../src/save/migrate';
import { freshSave, PROJECTS, RANK_COST, restore } from '../src/save/save';
import { movementMods } from '../src/sim/carry';
import { envFor, planDay, SKI_ZONE } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { AIR, DASH, SLED } from '../src/sim/players';
import { createWorld, setRank, teleportPlayer, type World } from '../src/sim/world';
import { tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const at = async (rank: number, x: number, z: number, y = 0, plan = planDay({ seed: 4, players: 1, weather: 'clear', event: 'market' })) => {
  const w = await createWorld(4, 1, { plan });
  setRank(w, 0, rank);
  teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z });
  for (let i = 0; i < 10; i++) tickAs(w, 0);
  return w;
};
const P = (w: World) => w.state.players[0]!;

/** Jump (held to the top), then press jump again; returns the highest feet height reached above the start. */
function jumpTwice(w: World, move: { x: number; z: number } = { x: 0, z: 0 }): number {
  const y0 = P(w).pos.y;
  let top = y0;
  tickAs(w, 0, { buttons: Button.JUMP, moveX: move.x, moveZ: move.z });
  for (let i = 0; i < 25; i++) { tickAs(w, 0, { buttons: i < 22 ? Button.JUMP : 0, moveX: move.x, moveZ: move.z }); top = Math.max(top, P(w).pos.y); }
  tickAs(w, 0, { buttons: Button.JUMP, moveX: move.x, moveZ: move.z });
  for (let i = 0; i < 60; i++) { tickAs(w, 0, { moveX: move.x, moveZ: move.z }); top = Math.max(top, P(w).pos.y); }
  return top - y0;
}

describe('M9 rank 4: double jump and wall kick', () => {
  it('a Postmaster\'s Pick jumps again in mid-air; a Senior Courier cannot', async () => {
    const h4 = jumpTwice(await at(4, 0, 20));
    const h3 = jumpTwice(await at(3, 0, 20));
    expect(h3).toBeLessThan(1.8);
    expect(h4).toBeGreaterThan(2.6);
  });

  it('kicks off a wall: up and away from it', async () => {
    // Against the cliff face (x = -76) south of the ledges.
    const w = await at(4, -74.8, -62);
    const p = P(w);
    tickAs(w, 0, { buttons: Button.JUMP, moveX: -1 });
    for (let i = 0; i < 18; i++) tickAs(w, 0, { moveX: -1 });
    tickAs(w, 0, { moveX: -1, buttons: Button.JUMP }); // the double jump goes first
    expect(p.airJumpUsed).toBe(true);
    for (let i = 0; i < 6; i++) tickAs(w, 0, { moveX: -1 });
    expect(p.wallTime).toBeGreaterThan(0);
    expect(p.wallNx).toBeGreaterThan(0.9);
    tickAs(w, 0, { moveX: -1, buttons: Button.JUMP });
    expect(p.vel.x).toBeGreaterThan(AIR.wallKickSpeed * 0.5);
    expect(p.vel.y).toBeGreaterThan(5);
    expect(p.airJumpUsed).toBe(false);
  });

  it('climbs the cliff ledges with double jumps; a Senior Courier is stuck at the bottom', async () => {
    const climb = async (rank: number) => {
      const w = await at(rank, -68.3, -52);
      for (let k = 0; k < 2; k++) {
        jumpTwice(w, { x: -1, z: 0 });
        for (let i = 0; i < 30; i++) tickAs(w, 0, { moveX: -0.4 });
      }
      return P(w).pos.y - CAPSULE_CENTER_Y;
    };
    expect(await climb(4)).toBeGreaterThan(4.9);
    expect(await climb(3)).toBeLessThan(0.1);
  });
});

describe('M9 rank 5: gale dash and wind gusts', () => {
  it('a Wind Rider dashes a few metres in a blink, once per jump; rank 4 cannot dash', async () => {
    const w = await at(5, 0, 20);
    const x0 = P(w).pos.x;
    tickAs(w, 0, { buttons: Button.DASH, moveX: 1 });
    expect(P(w).mode).toBe('dashing');
    for (let i = 0; i < 20; i++) tickAs(w, 0, { moveX: 1 });
    expect(P(w).pos.x - x0).toBeGreaterThan(DASH.speed * DASH.time * 0.8);
    // in the air: one dash only
    for (let i = 0; i < 30; i++) tickAs(w, 0);
    tickAs(w, 0, { buttons: Button.JUMP });
    tickAs(w, 0);
    tickAs(w, 0, { buttons: Button.DASH | Button.JUMP, moveZ: -1 });
    expect(P(w).mode).toBe('dashing');
    for (let i = 0; i < 16; i++) tickAs(w, 0, { buttons: Button.JUMP });
    tickAs(w, 0, { buttons: Button.DASH | Button.JUMP });
    expect(P(w).mode).not.toBe('dashing');

    const w4 = await at(4, 0, 20);
    tickAs(w4, 0, { buttons: Button.DASH, moveX: 1 });
    expect(P(w4).mode).not.toBe('dashing');
  });

  it('a gust lifts a gliding Wind Rider; a rank-4 glider just glides', async () => {
    const g = level.gusts[1]!;
    for (const [rank, rises] of [[5, true], [4, false]] as const) {
      const w = await at(rank, g.pos[0], g.pos[2]);
      tickAs(w, 0, { buttons: Button.JUMP });
      const y0 = P(w).pos.y;
      for (let i = 0; i < 120; i++) tickAs(w, 0, { buttons: Button.JUMP });
      expect(P(w).pos.y - y0 > 3, `rank ${rank}`).toBe(rises);
    }
  });
});

describe('M9 districts and restoration projects', () => {
  it('ranks 4 and 5 cost Warmth; saves from v1 keep their rank and may now reach 5', () => {
    expect(RANK_COST[4]).toBeGreaterThan(RANK_COST[3]!);
    expect(RANK_COST[5]).toBeGreaterThan(RANK_COST[4]!);
    expect(upTo5({ ...freshSave(), version: 1, rank: 3 }).rank).toBe(3);
    expect(upTo5({ ...freshSave(), version: 2, rank: 5 }).rank).toBe(5);
  });

  it('six projects; each needs its district\'s rank', () => {
    expect(PROJECTS.filter((p) => p.district !== 'Fog Point' && !p.route).map((p) => p.id).sort()).toEqual(['bakery', 'cafe', 'ferry_pier', 'lighthouse', 'sauna', 'ski_hill']);
    const rich = { ...freshSave(), warmth: 999 };
    expect(restore({ ...rich, rank: 1 }, 'bakery')).not.toBeNull();
    expect(restore({ ...rich, rank: 4 }, 'ferry_pier')).toBeNull();
    expect(restore({ ...rich, rank: 5 }, 'ferry_pier')).not.toBeNull();
    for (const p of PROJECTS.filter((q) => !q.route)) expect(level.places[p.id], p.id).toBeDefined();
  });

  it('project parcels only appear once restored, and go to whoever asked for them', () => {
    const plans = (restored: string[]) => Array.from({ length: 40 }, (_, s) => planDay({ seed: s, players: 4, restored }));
    const ids = (ps: ReturnType<typeof plans>) => new Set(ps.flatMap((p) => p.parcels.map((q) => q.defId)));
    expect(ids(plans([])).has('cinnamon_buns')).toBe(false);
    const all = plans(['bakery', 'sauna', 'ski_hill', 'lighthouse', 'ferry_pier']);
    for (const id of ['cinnamon_buns', 'sauna_whisk', 'ski_wax', 'lantern_oil', 'fish_crate']) expect(ids(all).has(id), id).toBe(true);
    for (const p of all.flatMap((q) => q.parcels)) {
      if (p.defId === 'ski_wax') expect(p.recipientId).toBe('tove_skier');
      if (p.defId === 'lantern_oil') expect(p.recipientId).toBe('aarne_keeper');
    }
  });

  it('the restored ski hill makes the kick-sled fast on the Hill', async () => {
    const plan = planDay({ seed: 4, players: 1, weather: 'clear', restored: ['ski_hill'] });
    expect(envFor(plan).snowZones).toEqual([SKI_ZONE]);
    const w = await at(3, 70, -40, 1.8, plan);
    const m = movementMods(P(w), w.state.players, [], P(w).perks, w.env, w.level);
    expect(m.sledSpeed).toBe(SLED.snowSpeed);
    const plain = await at(3, 70, -40, 1.8);
    expect(movementMods(P(plain), [], [], P(plain).perks, plain.env, plain.level).sledSpeed).toBe(SLED.speed);
  });

  it('the restored ferry pier is a boardwalk to the Island', async () => {
    for (const [restored, dry] of [[[], false], [['ferry_pier'], true]] as const) {
      const w = await at(1, 26, 48, 0, planDay({ seed: 4, players: 1, weather: 'clear', event: 'market', restored: [...restored] }));
      for (let i = 0; i < 260; i++) tickAs(w, 0, { moveZ: 1 });
      expect(P(w).pos.z > 66 && P(w).pos.y > 0, `pier ${restored.join()}`).toBe(dry);
    }
  });

  it('a guest predicts its own double jumps and dashes without hard corrections piling up', async () => {
    const rig = await makeRig({ latencyMs: 60, jitterMs: 10 }, { guests: 1, parcels: ['cake'] });
    rig.run(1);
    rig.guestPads[0] = (t) => {
      const k = t % 90;
      return { moveX: Math.sin(t / 40), moveZ: Math.cos(t / 40), buttons: (k === 1 || k === 22 ? Button.JUMP : 0) | (k === 40 ? Button.DASH : 0) | (k > 22 && k < 35 ? Button.JUMP : 0) };
    };
    rig.run(12);
    const pr = rig.guests[0]!.prediction!;
    const modes = new Set(rig.host.world.state.events.length ? [] : []);
    void modes;
    expect(pr.hardCorrections).toBeLessThan(8);
    expect(pr.maxError).toBeLessThan(3);
  });
});
