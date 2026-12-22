import { beforeAll, describe, expect, it } from 'vitest';
import { freshSave, PROJECTS, projectLock, restore } from '../src/save/save';
import { isDuo } from '../src/sim/carry';
import { getNpcDef, isAvailable, npcDefs, parcelDefs } from '../src/sim/content';
import { FAR_DUE_SECONDS, levelFor, planBoxes, planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, level, regionAt, regions } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { getQuestDef, questDefs } from '../src/sim/quests';
import { npcAt } from '../src/sim/routines';
import {
  awaitingReply, beginDay, BUS_SECONDS, createWorld, openStops, setCourier, stopFront, teleportPlayer, TICK_RATE, type World,
} from '../src/sim/world';
import { botDeliver, tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit = Button.INTERACT, id = 0) => { tickAs(w, id, { buttons: bit }); tickAs(w, id); };
const wait = (w: World, s: number, f: Parameters<typeof tickAs>[2] = {}) => { for (let i = 0; i < Math.round(s * TICK_RATE); i++) tickAs(w, 0, f); };
const FOG_FOLK = npcDefs.filter((n) => n.district === 'fogpoint').map((n) => n.id);
const open = (seed: number, players = 1, rank = 3) => planDay({ seed, players, teamRank: rank, restored: ['coast_road'] });
const closed = (seed: number, players = 1, rank = 5) => planDay({ seed, players, teamRank: rank, restored: [] });
/** A started day on a real plan. */
async function dayOn(plan: ReturnType<typeof planDay>, players = 1): Promise<World> {
  const w = await createWorld(plan.seed, players, { dayLength: 900 });
  beginDay(w, plan);
  for (let i = 0; i < players; i++) setCourier(w, i, { rank: 3 });
  return w;
}

describe('M15 region data', () => {
  it('Fog Point: its ground, colliders and props lie beyond the coast road gate, inside its bounds', () => {
    const fp = regions.find((r) => r.id === 'fogpoint')!;
    const [x0, z0, x1, z1] = fp.bounds;
    for (const b of [...fp.boxes, ...fp.colliders]) {
      expect(regionAt(b.pos[0]!, b.pos[2]!), JSON.stringify(b)).toBe('fogpoint');
      expect(b.pos[0]!).toBeGreaterThanOrEqual(x0); expect(b.pos[0]!).toBeLessThanOrEqual(x1);
      expect(b.pos[2]!).toBeGreaterThanOrEqual(z0); expect(b.pos[2]!).toBeLessThanOrEqual(z1);
    }
    for (const p of fp.props) expect(regionAt(p.pos[0], p.pos[2]), p.type).toBe('fogpoint');
    // The sim has every region's colliders, streamed or not (tagged so the town renderer leaves them out).
    expect(level.boxes.filter((b) => b.region === 'fogpoint').length).toBe(fp.boxes.length + fp.colliders.length);
    expect(regionAt(level.busStops.town![0], level.busStops.town![2])).toBeNull();
    expect(regionAt(level.busStops.fogpoint![0], level.busStops.fogpoint![2])).toBe('fogpoint');
  });

  it('eight villagers live in Fog Point (six, then two more in M35), and only come out once the coast road is restored', () => {
    expect(FOG_FOLK.sort()).toEqual(['edvin_nets', 'greta_smoke', 'ingrid_bakes', 'maja_market', 'pastor_leo', 'rolf_angler', 'tilda_point', 'torsti_light']);
    for (const id of FOG_FOLK) {
      const home = level.npcs.find((n) => n.id === id)!;
      expect(districtAt(home.pos[0], home.pos[2]), id).toBe('fogpoint');
      expect(isAvailable(getNpcDef(id), []), id).toBe(false);
      expect(isAvailable(getNpcDef(id), ['coast_road']), id).toBe(true);
    }
    // Fog Point mail needs the road too.
    for (const d of parcelDefs.filter((p) => ['smoked_herring', 'net_bundle', 'herring_crate', 'cloudberry_jam', 'tide_table', 'lamp_oil'].includes(p.id))) {
      expect(d.requires, d.id).toBeDefined();
    }
  });
});

describe('M15 the coast road opens', () => {
  it('rank 3, 80 Warmth and the end of Hilda\'s story restore it; then the Fog Point light can be', () => {
    const road = PROJECTS.find((p) => p.id === 'coast_road')!;
    expect(road).toMatchObject({ cost: 80, rank: 3, route: true });
    const rich = { ...freshSave(), warmth: 999 };
    expect(projectLock({ ...rich, rank: 2 }, road)).toMatch(/rank/);
    expect(projectLock({ ...rich, rank: 3 }, road)).toBeTruthy(); // Hilda's story is not done yet
    expect(restore({ ...rich, rank: 3 }, 'coast_road')).toBeNull();
    const ready = { ...rich, rank: 3, quests: { done: ['hilda_1', 'hilda_2', 'hilda_3', 'hilda_4'] } };
    expect(projectLock(ready, road)).toBeNull();
    const after = restore(ready, 'coast_road')!;
    expect(after.warmth).toBe(999 - 80);
    expect(after.town.restored).toContain('coast_road');
    const light = PROJECTS.find((p) => p.id === 'fog_light')!;
    expect(projectLock({ ...ready, rank: 4 }, light)).toMatch(/Restore/);
    expect(restore({ ...after, rank: 4 }, 'fog_light')!.town.restored).toEqual(['coast_road', 'fog_light']);
  });

  it('until then the road is walled off at the gate; after, it is open from rank 3', () => {
    const wallAt = (boxes: ReturnType<typeof planBoxes>) => boxes.some((b) => b.hidden && Math.abs(b.pos[2] - -116) < 0.5 && b.size[0] >= 50);
    expect(closed(4).open).not.toContain('fogpoint');
    expect(wallAt(planBoxes(closed(4)))).toBe(true);
    expect(open(4, 1, 2).open).not.toContain('fogpoint');
    expect(open(4).open).toContain('fogpoint');
    expect(wallAt(planBoxes(open(4)))).toBe(false);
    expect(openStops(closed(4))).toEqual([]);
    expect(openStops(open(4)).map((s) => `${s.id}>${s.to}`).sort()).toEqual(['fogpoint>town', 'town>fogpoint']);
  });

  it('a courier cannot walk through the closed gate', async () => {
    const w = await dayOn(closed(6, 1, 5));
    teleportPlayer(w, 0, { x: -30, y: CAPSULE_CENTER_Y + 0.05, z: -108 });
    wait(w, 4, { moveZ: -1 });
    expect(w.state.players[0]!.pos.z).toBeGreaterThan(-116);
  });
});

describe('M15 mail across regions', () => {
  it('no Fog Point folk send or receive anything while the road is closed; with it open, they do', () => {
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      for (const players of [1, 3]) {
        const c = closed(seed, players);
        for (const p of [...c.parcels, ...(c.stream ?? [])]) {
          expect(FOG_FOLK.includes(p.recipientId), `${seed} ${p.defId}`).toBe(false);
          expect(FOG_FOLK.includes(p.senderId ?? ''), `${seed} ${p.defId}`).toBe(false);
        }
        const o = open(seed, players);
        seen += [...o.parcels, ...(o.stream ?? [])].filter((p) => FOG_FOLK.includes(p.recipientId)).length;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('mail between the town and Fog Point is far mail: more time to deliver it', () => {
    let far = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const o = open(seed, 2);
      for (const p of [...o.parcels, ...(o.stream ?? [])]) {
        if (!p.far) continue;
        far++;
        const to = level.npcs.find((n) => n.id === p.recipientId)!;
        const where = p.streamed ? level.npcs.find((n) => n.id === (p.senderId ?? 'halla_post'))!.pos : p.spawn;
        expect(regionAt(where[0]!, where[2]!) === regionAt(to.pos[0], to.pos[2]), `${seed} ${p.defId}`).toBe(false);
      }
      for (const s of o.stream ?? []) if (s.far && s.dueIn !== undefined) expect(s.dueIn).toBeGreaterThanOrEqual(FAR_DUE_SECONDS);
    }
    expect(far).toBeGreaterThan(10);
  });

  it('a courier delivers a parcel from town to Fog Point (and earns the far tip)', async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const plan = open(seed);
      const uid = plan.parcels.findIndex((p) => p.far && !p.quest && !getNpcDef(p.recipientId).visitor);
      if (uid < 0) continue;
      const w = await dayOn(plan);
      const q = w.state.parcels.find((x) => x.uid === uid)!;
      if (!botDeliver(w, 0, uid)) continue;
      expect(q.delivered).toBe(true);
      const rec = w.state.deliveries.find((d) => d.parcelUid === uid)!;
      expect(rec.tipParts?.far ?? 0).toBeGreaterThan(0);
      return;
    }
    throw new Error('no deliverable far parcel found');
  });
});

describe('M15 the post bus', () => {
  it('is instant: you, your parcel and your pet are at the other stop at once, and the day moves on 10 s', async () => {
    const plan = open(9);
    const w = await dayOn(plan);
    const p = w.state.players[0]!;
    // Something to carry along: a parcel waiting in town.
    const q = w.state.parcels.find((x) => !x.pet && !isDuo(x.defId) && !plan.parcels[x.uid]?.quest && regionAt(x.pos.x, x.pos.z) === null)!;
    teleportPlayer(w, 0, { x: q.pos.x, y: q.pos.y + CAPSULE_CENTER_Y + 0.05, z: q.pos.z + 0.5 });
    wait(w, 0.1);
    press(w);
    expect(q.holder).toBe(0);
    const from = stopFront(level.busStops.town!, 2.0);
    teleportPlayer(w, 0, { x: from.x, y: from.y + CAPSULE_CENTER_Y + 0.05, z: from.z });
    wait(w, 0.2);
    const tick0 = w.state.tick;
    press(w);
    expect(w.state.events.some((e) => e.type === 'bus' && e.to === 'fogpoint')).toBe(true);
    expect(p.ride).toBe(0); // nothing to wait out
    wait(w, 0.1);
    expect(w.state.tick - tick0).toBeGreaterThanOrEqual(BUS_SECONDS * TICK_RATE); // the clock moved on
    expect(w.state.tick - tick0).toBeLessThan((BUS_SECONDS + 1) * TICK_RATE);
    expect(regionAt(p.pos.x, p.pos.z)).toBe('fogpoint');
    expect(Math.hypot(p.pos.x - level.busStops.fogpoint![0], p.pos.z - level.busStops.fogpoint![2])).toBeLessThan(4);
    expect(q.holder).toBe(0);
    for (const pet of w.state.pets.filter((x) => x.owner === 0)) expect(regionAt(pet.pos.x, pet.pos.z)).toBe('fogpoint');
    expect(w.state.events.some((e) => e.type === 'busArrive' && e.at === 'fogpoint')).toBe(true);
  });

  it('no bus while the road is closed', async () => {
    const w = await dayOn(closed(9));
    const from = stopFront(level.busStops.town!, 2.0);
    teleportPlayer(w, 0, { x: from.x, y: from.y + CAPSULE_CENTER_Y + 0.05, z: from.z });
    wait(w, 0.2);
    press(w);
    expect(w.state.players[0]!.ride).toBe(0);
  });
});

describe('M15 host and guest', () => {
  const hash = (boxes: readonly { pos: readonly number[]; size: readonly number[] }[]) => {
    let h = 2166136261;
    for (const b of boxes) for (const v of [...b.pos, ...b.size]) { h ^= Math.round(v * 1000); h = Math.imul(h, 16777619) >>> 0; }
    return `${boxes.length}:${h}`;
  };

  it('agree on every collider, the region included, on a day the road is open', async () => {
    const rig = await makeRig({ latencyMs: 40, jitterMs: 5 }, { started: false });
    const plan = open(12, 2);
    rig.host.start({ plan });
    rig.run(2);
    const g = rig.guests[0]! as unknown as { level: { boxes: { pos: number[]; size: number[] }[] } };
    expect(hash(g.level.boxes)).toBe(hash(rig.host.world.level.boxes));
    expect(g.level.boxes.some((b) => (b as { region?: string }).region === 'fogpoint')).toBe(true);
    // And the same from a plan sent as JSON (what the guest receives).
    expect(hash(levelFor(JSON.parse(JSON.stringify(plan))).boxes)).toBe(hash(levelFor(plan).boxes));
  });
});

describe('M15 Torsti\'s story', () => {
  it('chains after Hilda\'s, and every step names real folk, parcels and spots in Fog Point', () => {
    const chain = questDefs.filter((q) => q.chain === 'torsti').map((q) => q.id);
    expect(chain).toEqual(['torsti_1', 'torsti_2', 'torsti_3', 'torsti_4']);
    expect(getQuestDef('torsti_1')!.when?.after).toBe('hilda_4');
    for (let i = 1; i < chain.length; i++) expect(getQuestDef(chain[i]!)!.when?.after).toBe(chain[i - 1]);
    for (const id of chain) {
      for (const st of getQuestDef(id)!.steps) for (const s of st.visit?.spots ?? []) expect(regionAt(s[0], s[2]), id).toBe('fogpoint');
    }
    expect(getQuestDef('torsti_4')!.reward.letter).toBe('ragnar_4');
  });

  it('Torsti asks for Ragnar\'s three marks, and the quest is done when you come back', async () => {
    const w = await dayOn(open(14));
    setCourier(w, 0, { rank: 3, questsDone: ['hilda_1', 'hilda_2', 'hilda_3', 'hilda_4'] });
    const p = w.state.players[0]!;
    const talk = () => {
      const t = npcAt(w.level, 'torsti_light', w.state.tick / TICK_RATE, w.state.plan.schedule, w.state.day.dayLength);
      for (const [dx, dz] of [[0, 1.2], [1.2, 0], [-1.2, 0], [0, -1.2]] as const) {
        teleportPlayer(w, 0, { x: t.x + dx, y: t.y + CAPSULE_CENTER_Y + 0.05, z: t.z + dz });
        wait(w, 1);
        press(w);
        if (p.scene?.talk) return;
      }
    };
    const finish = () => { for (let i = 0; i < 12 && p.scene; i++) { if (awaitingReply(p)) press(w, Button.PICK1); else press(w); } };
    talk();
    expect(p.scene?.talk).toBeTruthy();
    finish();
    expect(p.quests.map((q) => q.id)).toContain('torsti_1');
    for (const [x, y, z] of getQuestDef('torsti_1')!.steps[0]!.visit!.spots) {
      teleportPlayer(w, 0, { x: x + 0.6, y: y + CAPSULE_CENTER_Y + 0.05, z });
      wait(w, 0.2);
    }
    talk();
    finish();
    expect(w.state.questLog.map((r) => r.questId)).toContain('torsti_1');
  });
});
