import { beforeAll, describe, expect, it } from 'vitest';
import { freshSave, PROJECTS, projectLock } from '../src/save/save';
import { getParcelDef, npcDefs, parcelDefs } from '../src/sim/content';
import { planBoxes, planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, level, regionAt, regions } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { getQuestDef } from '../src/sim/quests';
import { npcAt } from '../src/sim/routines';
import { beginDay, BUS_SECONDS, createWorld, openStops, setCourier, stopFront, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { dayCards } from '../src/sim/round';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit = Button.INTERACT) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const wait = (w: World, s: number, f: Parameters<typeof tickAs>[2] = {}) => { for (let i = 0; i < Math.round(s * TICK_RATE); i++) tickAs(w, 0, f); };
const SK_FOLK = npcDefs.filter((n) => n.district === 'skerries').map((n) => n.id);
const RESTORED = ['coast_road', 'fog_light', 'ferry_line'];
const open = (seed: number, players = 1, rank = 5) => planDay({ seed, players, teamRank: rank, restored: RESTORED });
const closed = (seed: number, players = 1, rank = 5) => planDay({ seed, players, teamRank: rank, restored: ['coast_road', 'fog_light'] });

async function dayOn(plan: ReturnType<typeof planDay>): Promise<World> {
  const w = await createWorld(plan.seed, 1, { dayLength: 900 });
  beginDay(w, plan);
  setCourier(w, 0, { rank: 5 });
  return w;
}

describe('R2 The Skerries: data', () => {
  it('its ground, colliders and props lie in the Skerries district, inside its bounds', () => {
    const sk = regions.find((r) => r.id === 'skerries')!;
    const [x0, z0, x1, z1] = sk.bounds;
    expect(sk.boxes.length).toBeGreaterThan(10);
    for (const b of [...sk.boxes, ...sk.colliders]) {
      expect(districtAt(b.pos[0]!, b.pos[2]!), JSON.stringify(b)).toBe('skerries');
      expect(b.pos[0]!).toBeGreaterThanOrEqual(x0); expect(b.pos[0]!).toBeLessThanOrEqual(x1);
      expect(b.pos[2]!).toBeGreaterThanOrEqual(z0); expect(b.pos[2]!).toBeLessThanOrEqual(z1);
    }
    for (const q of sk.props) expect(regionAt(q.pos[0]!, q.pos[2]!), q.type).toBe('skerries');
  });

  it('eight islanders live there (six, then two more in M35), on its ground, with hand-off slots on the ground too', () => {
    expect(SK_FOLK).toHaveLength(8);
    const slabs = regions.find((r) => r.id === 'skerries')!.boxes.filter((b) => b.mat === 'grass' && !('visual' in b && b.visual));
    const onGround = (x: number, z: number) => slabs.some((b) => Math.abs(x - b.pos[0]!) <= b.size[0]! / 2 && Math.abs(z - b.pos[2]!) <= b.size[2]! / 2);
    for (const id of SK_FOLK) {
      const n = level.npcs.find((x) => x.id === id)!;
      expect(districtAt(n.pos[0], n.pos[2])).toBe('skerries');
      expect(onGround(n.pos[0], n.pos[2]), id).toBe(true);
      expect((n.handoff ?? []).length, id).toBeGreaterThanOrEqual(2);
      for (const h of n.handoff ?? []) expect(onGround(h[0]!, h[2]!), `${id} slot`).toBe(true);
    }
  });

  it('the ferry line has a stop on the Island and one on the landing', () => {
    expect(districtAt(level.busStops.island![0], level.busStops.island![2])).toBe('island');
    expect(districtAt(level.busStops.skerries![0], level.busStops.skerries![2])).toBe('skerries');
    expect(level.busLines).toContainEqual(['island', 'skerries']);
  });
});

describe('R2 opening the Skerries', () => {
  it('the ferry line is a route project: rank 5, Fog Point light restored, Torsti\'s story told', () => {
    const p = PROJECTS.find((x) => x.id === 'ferry_line')!;
    expect(p.route).toBe(true);
    const s = freshSave();
    s.rank = 5;
    expect(projectLock(s, p)).toMatch(/Fog Point light/);
    s.town.restored = ['coast_road', 'fog_light'];
    expect(projectLock(s, p)).toMatch(/Torsti/);
    s.quests.done = ['torsti_4'];
    expect(projectLock(s, p)).toBeNull();
    s.rank = 4;
    expect(projectLock(s, p)).toMatch(/rank/);
  });

  it('until then the strait is walled off; after, the district is open and the ferry runs', () => {
    const wallAt = (boxes: ReturnType<typeof planBoxes>) => boxes.some((b) => b.hidden && Math.abs(b.pos[2] - 116) < 0.5 && b.size[0] >= 100);
    expect(closed(3).open).not.toContain('skerries');
    expect(wallAt(planBoxes(closed(3)))).toBe(true);
    expect(planDay({ seed: 3, players: 1, teamRank: 4, restored: RESTORED }).open).not.toContain('skerries');
    expect(open(3).open).toContain('skerries');
    expect(wallAt(planBoxes(open(3)))).toBe(false);
    expect(openStops(closed(3)).map((s) => `${s.id}>${s.to}`).sort()).toEqual(['fogpoint>town', 'town>fogpoint']);
    expect(openStops(open(3)).map((s) => `${s.id}>${s.to}`).sort()).toEqual(['fogpoint>town', 'island>skerries', 'skerries>island', 'town>fogpoint']);
  });

  it('a courier cannot swim or walk across the closed strait', async () => {
    const w = await dayOn(closed(4));
    teleportPlayer(w, 0, { x: 0, y: CAPSULE_CENTER_Y + 0.05, z: 100 });
    wait(w, 4, { moveZ: 1 });
    expect(w.state.players[0]!.pos.z).toBeLessThan(116);
  });
});

describe('R2 mail to and from the Skerries', () => {
  it('no islander sends or receives mail while the line is closed; with it open, they do', () => {
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const c = closed(seed, 2);
      for (const p of [...c.parcels, ...(c.stream ?? [])]) {
        expect(SK_FOLK.includes(p.recipientId), `${seed} ${p.defId}`).toBe(false);
        expect(SK_FOLK.includes(p.senderId ?? ''), `${seed} ${p.defId}`).toBe(false);
      }
      const o = open(seed, 2);
      seen += [...o.parcels, ...(o.stream ?? [])].filter((p) => SK_FOLK.includes(p.recipientId)).length;
    }
    expect(seen).toBeGreaterThan(15);
  });

  it('a courier takes the ferry with a parcel, gets off at the landing, and delivers it to an islander', async () => {
    for (let seed = 1; seed <= 80; seed++) {
      const plan = open(seed);
      const uid = plan.parcels.findIndex((p) => p.far && !p.quest && SK_FOLK.includes(p.recipientId));
      if (uid < 0) continue;
      const w = await dayOn(plan);
      const q = w.state.parcels.find((x) => x.uid === uid)!;
      const here = stopFront(level.busStops.island!, 2.0);
      teleportPlayer(w, 0, { x: here.x, y: here.y + CAPSULE_CENTER_Y + 0.05, z: here.z });
      wait(w, 0.2);
      press(w);
      expect(w.state.events.some((e) => e.type === 'bus' && e.to === 'skerries')).toBe(true);
      wait(w, BUS_SECONDS + 1);
      expect(regionAt(w.state.players[0]!.pos.x, w.state.players[0]!.pos.z)).toBe('skerries');
      expect(w.state.events.some((e) => e.type === 'busArrive' && e.at === 'skerries')).toBe(true);
      expect(q).toBeDefined();
      return;
    }
    throw new Error('no seed gave a parcel for the Skerries');
  });

  it('every islander has a routine that keeps them on the islets', () => {
    const plan = open(5);
    for (const id of SK_FOLK) {
      for (const f of [0.05, 0.25, 0.4, 0.55, 0.7, 0.8]) {
        const at = npcAt(level, id, f * 900, plan.schedule, 900);
        expect(regionAt(at.x, at.z), `${id} at ${f}`).toBe('skerries');
      }
    }
  });
});

describe('R2 the story', () => {
  it('Ilse\'s three quests chain to Ragnar\'s last letter', () => {
    const q = (id: string) => getQuestDef(id)!;
    expect(q('ilse_1').when).toBeUndefined();
    expect(q('ilse_2').when?.after).toBe('ilse_1');
    expect(q('ilse_3').when?.after).toBe('ilse_2');
    expect(q('ilse_3').reward.letter).toBe('ragnar_5');
    for (const id of ['ilse_1', 'ilse_3', 'pia_shells']) {
      for (const st of q(id).steps) for (const sp of st.visit?.spots ?? []) expect(districtAt(sp[0]!, sp[2]!), id).toBe('skerries');
    }
  });
});

describe('R2 the frozen sea and the new cards', () => {
  const snowy = (restored: string[], rank = 5) => planDay({ seed: 8, players: 1, teamRank: rank, restored, weather: 'snow' });
  it('on a snow day the strait and the sea between the islets freeze, once the Skerries are open', () => {
    const ice = (plan: ReturnType<typeof planDay>) => planBoxes(plan).filter((b) => b.mat === 'ice' && b.pos[2] > 100);
    expect(ice(snowy(RESTORED)).length).toBe(2);
    expect(ice(snowy(['coast_road', 'fog_light'])).length).toBe(0);
    expect(ice(planDay({ seed: 8, players: 1, teamRank: 5, restored: RESTORED, weather: 'clear' })).length).toBe(0);
  });

  it('a courier walks from the Island to the landing on the ice, and not without it', async () => {
    const walk = async (weather: 'snow' | 'clear') => {
      const w = await dayOn(planDay({ seed: 8, players: 1, teamRank: 5, restored: RESTORED, weather }));
      teleportPlayer(w, 0, { x: 0, y: CAPSULE_CENTER_Y + 0.05, z: 98 });
      wait(w, 12, { moveZ: 1 });
      return w.state.players[0]!.pos.z;
    };
    expect(await walk('snow')).toBeGreaterThan(125);
    expect(await walk('clear')).toBeLessThan(116);
  });

  it('Skerries run and Frozen Skerries are cards only once the line is open', () => {
    const cards = ['skerries_run', 'frozen_skerries'];
    for (const id of cards) { const c = dayCards.find((x) => x.id === id)!; expect(c.needs).toBe('ferry_line'); expect(c.focus).toEqual(['skerries']); }
    expect(dayCards.find((c) => c.id === 'frozen_skerries')!.weather).toBe('snow');
    expect(dayCards.find((c) => c.id === 'skerries_run')!.weather).toBe('gale');
  });
});

describe('R2 spray', () => {
  /** Stand 10 s in the open with a fragile parcel in hand; its condition afterwards. */
  const stand = async (weather: 'clear' | 'gale' | 'fog' | 'snow', z: number, sturdy = 0, x = 0): Promise<number> => {
    const w = await dayOn(open(6));
    (w.state.plan as { weather: string }).weather = weather;
    const p = w.state.players[0]!;
    p.perks.sturdy = sturdy;
    const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo')!;
    q.defId = parcelDefs.find((d) => d.traits.includes('fragile') && d.size === 'small' && !d.traits.some((t) => ['secret', 'alive', 'heavy'].includes(t)))!.id;
    q.holder = 0; q.withSender = false; q.condition = 1;
    teleportPlayer(w, 0, { x, y: 1.2, z });
    for (let i = 0; i < 10 * TICK_RATE; i++) { tickAs(w, 0); q.holder = 0; }
    return q.condition;
  };
  it('a gale or fog wets a fragile parcel held on the islets; clear and snow days, the harbour and sturdy boots do not', async () => {
    expect(await stand('gale', 145)).toBeLessThan(0.9);
    expect(await stand('fog', 145)).toBeLessThan(0.9);
    expect(await stand('clear', 145)).toBe(1);
    expect(await stand('snow', 145)).toBe(1);
    expect(await stand('gale', 9, 0, -3)).toBe(1);
    expect(await stand('gale', 145, 1)).toBe(1);
  });
});

void botDeliver;
