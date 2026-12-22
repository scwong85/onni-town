import { beforeAll, describe, expect, it } from 'vitest';
import { freshSave, PROJECTS, projectLock } from '../src/save/save';
import { getParcelDef, npcDefs } from '../src/sim/content';
import { planBoxes, planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { coldAt, districtAt, level, regionAt, regions } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { getQuestDef } from '../src/sim/quests';
import { npcAt } from '../src/sim/routines';
import { BASE_PERKS, getStampDef } from '../src/sim/stamps';
import { beginDay, BUS_SECONDS, createWorld, openStops, setCourier, stopFront, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { dayCards } from '../src/sim/round';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit = Button.INTERACT) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const wait = (w: World, s: number, f: Parameters<typeof tickAs>[2] = {}) => { for (let i = 0; i < Math.round(s * TICK_RATE); i++) tickAs(w, 0, f); };
const FV_FOLK = npcDefs.filter((n) => n.district === 'fell').map((n) => n.id);
const BASE = ['coast_road', 'fog_light', 'ferry_line'];
const RESTORED = [...BASE, 'pass_road'];
const open = (seed: number, players = 1, rank = 5) => planDay({ seed, players, teamRank: rank, restored: RESTORED });
const closed = (seed: number, players = 1, rank = 5) => planDay({ seed, players, teamRank: rank, restored: BASE });

async function dayOn(plan: ReturnType<typeof planDay>): Promise<World> {
  const w = await createWorld(plan.seed, 1, { dayLength: 900 });
  beginDay(w, plan);
  setCourier(w, 0, { rank: 5 });
  return w;
}

describe('R3 Fell Valley: data', () => {
  it('its ground, colliders and props lie in the Fell Valley district, inside its bounds', () => {
    const fv = regions.find((r) => r.id === 'fell')!;
    const [x0, z0, x1, z1] = fv.bounds;
    expect(fv.boxes.length).toBeGreaterThan(10);
    for (const b of [...fv.boxes, ...fv.colliders]) {
      expect(districtAt(b.pos[0]!, b.pos[2]!), JSON.stringify(b)).toBe('fell');
      expect(b.pos[0]!).toBeGreaterThanOrEqual(x0); expect(b.pos[0]!).toBeLessThanOrEqual(x1);
      expect(b.pos[2]!).toBeGreaterThanOrEqual(z0); expect(b.pos[2]!).toBeLessThanOrEqual(z1);
    }
    for (const q of fv.props) expect(regionAt(q.pos[0]!, q.pos[2]!), q.type).toBe('fell');
  });

  it('ten folk live in the valley (six, then four more in M33), one tier each as their hand-off slots, with a routine on the same tier', () => {
    expect(FV_FOLK).toHaveLength(10);
    const plan = open(5);
    for (const id of FV_FOLK) {
      const n = level.npcs.find((x) => x.id === id)!;
      expect(districtAt(n.pos[0], n.pos[2])).toBe('fell');
      expect((n.handoff ?? []).length, id).toBeGreaterThanOrEqual(2);
      for (const h of n.handoff ?? []) expect(h[1], `${id} slot`).toBe(n.pos[1]);
      for (const f of [0.05, 0.25, 0.4, 0.55, 0.7, 0.8]) {
        const at = npcAt(level, id, f * 900, plan.schedule, 900);
        expect(regionAt(at.x, at.z), `${id} at ${f}`).toBe('fell');
        expect(at.y, `${id} at ${f}`).toBeCloseTo(n.pos[1], 1);
      }
    }
  });

  it('the lift runs between a station on the village street and one by the high farm', () => {
    expect(level.busLines).toContainEqual(['fell_high', 'fell']);
    expect(level.busStops.fell![1]).toBe(0);
    expect(level.busStops.fell_high![1]).toBeCloseTo(7.2, 1);
    for (const id of ['fell', 'fell_high']) expect(districtAt(level.busStops[id]![0], level.busStops[id]![2])).toBe('fell');
  });

  it('the air is twice as cold in the valley and ordinary everywhere else', () => {
    expect(coldAt(150, 6)).toBe(2);
    expect(coldAt(300, 0)).toBe(2);
    for (const [x, z] of [[0, 0], [75, -40], [-60, -300], [0, 200]] as const) expect(coldAt(x, z)).toBe(1);
  });
});

describe('R3 opening the valley', () => {
  it('the pass road is a route project: rank 4, the ferry line, and Ilse\'s story told', () => {
    const p = PROJECTS.find((x) => x.id === 'pass_road')!;
    expect(p.route).toBe(true);
    const s = freshSave();
    s.rank = 4;
    expect(projectLock(s, p)).toMatch(/ferry/i);
    s.town.restored = [...BASE];
    expect(projectLock(s, p)).toMatch(/Ilse/);
    s.quests.done = ['ilse_3'];
    expect(projectLock(s, p)).toBeNull();
    s.rank = 3;
    expect(projectLock(s, p)).toMatch(/rank/);
  });

  it('until then the pass is walled off; after, the district is open and the lift runs', () => {
    const wallAt = (boxes: ReturnType<typeof planBoxes>) => boxes.some((b) => b.hidden && Math.abs(b.pos[0] - 100.2) < 0.5 && b.size[2] >= 90);
    expect(closed(3).open).not.toContain('fell');
    expect(wallAt(planBoxes(closed(3)))).toBe(true);
    expect(planDay({ seed: 3, players: 1, teamRank: 3, restored: RESTORED }).open).not.toContain('fell');
    expect(open(3).open).toContain('fell');
    expect(wallAt(planBoxes(open(3)))).toBe(false);
    expect(openStops(closed(3)).map((s) => s.id)).not.toContain('fell');
    expect(openStops(open(3)).map((s) => `${s.id}>${s.to}`)).toEqual(expect.arrayContaining(['fell>fell_high', 'fell_high>fell']));
  });

  it('a courier cannot walk through the closed gate, and can walk up the stairs to the high farm once it is open', async () => {
    const shut = await dayOn(closed(4));
    teleportPlayer(shut, 0, { x: 94, y: CAPSULE_CENTER_Y + 0.05, z: 6 });
    wait(shut, 5, { moveX: 1 });
    expect(shut.state.players[0]!.pos.x).toBeLessThan(100);
    const w = await dayOn(open(4));
    teleportPlayer(w, 0, { x: 186, y: CAPSULE_CENTER_Y + 0.05, z: 6 });
    let top = 0;
    for (let i = 0; i < 50 * TICK_RATE; i++) { tickAs(w, 0, { moveX: 1 }); top = Math.max(top, w.state.players[0]!.pos.y); }
    expect(top).toBeGreaterThan(CAPSULE_CENTER_Y + 7);   // both flights of stairs, to the farm terrace (7.2 m)
    expect(w.state.players[0]!.pos.x).toBeGreaterThan(275);
  }, 60_000);
});

describe('R3 mail and the lift', () => {
  it('no valley mail while the pass is closed; with it open, folk send and receive', () => {
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      for (const p of [...closed(seed, 2).parcels, ...(closed(seed, 2).stream ?? [])]) {
        expect(FV_FOLK.includes(p.recipientId), `${seed} ${p.defId}`).toBe(false);
        expect(FV_FOLK.includes(p.senderId ?? ''), `${seed} ${p.defId}`).toBe(false);
      }
      const o = open(seed, 2);
      seen += [...o.parcels, ...(o.stream ?? [])].filter((p) => FV_FOLK.includes(p.recipientId)).length;
    }
    expect(seen).toBeGreaterThan(15);
  });

  it('the valley\'s parcels are all gated by the pass road', () => {
    for (const id of ['sawn_planks', 'timber_beam', 'cheese_wheel', 'fresh_curds', 'stove_part', 'lift_grease', 'wool_bundle', 'lamb_bell', 'hot_milk', 'farm_eggs', 'route_book', 'pass_letters'])
      expect(getParcelDef(id).requires, id).toBe('pass_road');
  });

  it('a courier takes the lift up with a parcel and gets off by the high farm, and rides back down', async () => {
    const w = await dayOn(open(7));
    const here = stopFront(level.busStops.fell!, 2.0);
    teleportPlayer(w, 0, { x: here.x, y: here.y + CAPSULE_CENTER_Y + 0.05, z: here.z });
    wait(w, 0.2);
    press(w);
    expect(w.state.events.some((e) => e.type === 'bus' && e.to === 'fell_high')).toBe(true);
    wait(w, BUS_SECONDS + 1);
    const p = w.state.players[0]!;
    expect(regionAt(p.pos.x, p.pos.z)).toBe('fell');
    expect(p.pos.x).toBeGreaterThan(270);
    expect(p.pos.y).toBeGreaterThan(CAPSULE_CENTER_Y + 7);
    press(w);
    expect(w.state.events.some((e) => e.type === 'bus' && e.to === 'fell')).toBe(true);
  });
});

describe('R3 the deep cold', () => {
  /** A hot parcel in the hands for 20 s at (x, z): how much of its heat is left (1 = full, 0.5 = room). */
  const heat = async (x: number, z: number, cold = 1): Promise<number> => {
    const w = await dayOn(open(6));
    const p = w.state.players[0]!;
    p.perks.cold = cold;
    const q = w.state.parcels.find((o) => !o.delivered && getParcelDef(o.defId).size === 'small' && !getParcelDef(o.defId).traits.includes('secret'))!;
    q.defId = 'soup'; q.holder = 0; q.withSender = false; q.temperature = 1;
    teleportPlayer(w, 0, { x, y: 1.2, z });
    for (let i = 0; i < 20 * TICK_RATE; i++) { tickAs(w, 0); q.holder = 0; }
    return q.temperature;
  };
  it('hot mail cools faster in the valley than in town, and Stove Warm and its kin take the edge off', async () => {
    const town = await heat(0, 6);
    const fell = await heat(150, 6);
    const warm = await heat(150, 6, 0.5);
    expect(town).toBeGreaterThan(fell + 0.03);
    expect(warm).toBeGreaterThan(fell);
    expect(warm).toBeLessThan(town);
  }, 60_000);

  it('Stove Warm halves the valley\'s chill', () => {
    const s = getStampDef('stove_warm');
    expect(s.effects).toEqual([{ stat: 'cold', op: 'mul', value: 0.5 }]);
    expect(BASE_PERKS.cold).toBe(1);
  });
});

describe('R3 the story and the cards', () => {
  it('Marta\'s three quests chain to Ragnar\'s last letter, with the valley\'s six Stamps', () => {
    const q = (id: string) => getQuestDef(id)!;
    expect(q('marta_1').when).toBeUndefined();
    expect(q('marta_2').when?.after).toBe('marta_1');
    expect(q('marta_3').when?.after).toBe('marta_2');
    expect(q('marta_3').reward.letter).toBe('ragnar_6');
    const stamps = ['marta_1', 'marta_2', 'marta_3'].flatMap((id) => q(id).reward.stamps ?? []);
    expect(stamps.sort()).toEqual(['cheese_wheel_express', 'crampons', 'downhill_run', 'pass_keeper', 'sheepdog_slope', 'stove_warm']);
    for (const id of ['marta_1', 'marta_3', 'birgit_herbs']) {
      for (const st of q(id).steps) for (const sp of st.visit?.spots ?? []) expect(districtAt(sp[0]!, sp[2]!), id).toBe('fell');
    }
  });

  it('Fell Valley run and Powder day are cards only once the pass is open', () => {
    for (const id of ['fell_run', 'powder_day']) {
      const c = dayCards.find((x) => x.id === id)!;
      expect(c.needs).toBe('pass_road');
      expect(c.weather).toBe('snow');
      expect(c.focus).toContain('fell');
    }
  });
});
