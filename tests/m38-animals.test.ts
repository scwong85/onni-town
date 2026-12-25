import { beforeAll, describe, expect, it } from 'vitest';
import { animalDef, animalDefs, matches, MEET, newPage, PAGE_FULL, pageFull, TASKS, together, wildToday, FIRST_CHOICE, type Outing } from '../src/sim/animals';
import { getParcelDef, parcelDefs, petDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { createWorld, teleportPlayer, type World } from '../src/sim/world';
import { migrate } from '../src/save/migrate';
import { freshSave, meetAnimal, nameAnimal, recordOuting } from '../src/save/save';
import { openShop, newRun } from '../src/sim/round';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const WEATHER = { corgi: 'clear', cat: 'fog', seal: 'snow', pelican: 'gale', goat: 'clear', fox: 'clear', otter: 'fog' } as const; // M41's three have their own file

async function meeting(kind: keyof typeof WEATHER): Promise<{ w: World; wild: World['state']['wild'][number]; met: () => boolean }> {
  const plan = planDay({ seed: 3, players: 1, teamRank: 5, weather: WEATHER[kind], known: petDefs.map((p) => p.id).filter((k) => k !== kind), pets: [] });
  delete plan.schedule;
  const w = await createWorld(3, 1, { plan, dayLength: 900 });
  if (animalDef(kind)!.from > 0) w.state.tick = Math.ceil((animalDef(kind)!.from + 0.02) * 900 * 60);
  return { w, wild: w.state.wild.find((q) => q.kind === kind)!, met: () => w.state.events.some((e) => e.type === 'befriend' && e.kind === kind) };
}
/** Put the courier at a distance south of the animal and let the tick settle. */
const beside = (w: World, at: { x: number; y: number; z: number }, away: number) => teleportPlayer(w, 0, { x: at.x, y: at.y + CAPSULE_CENTER_Y + 0.05, z: at.z - away });
const wait = (w: World, ticks: number, input: Parameters<typeof tickAs>[2] = {}) => { for (let i = 0; i < ticks; i++) tickAs(w, 0, input); };

describe('M38: animals', () => {
  it('each has a place in its own district, on clear ground, and words for it', () => {
    expect(animalDefs.map((a) => a.id).sort()).toEqual(petDefs.map((p) => p.id).sort());
    for (const a of animalDefs) {
      for (const [x, y, z] of a.points) {
        expect(districtAt(x, z), a.id).toBe(a.district);
        const solid = level.boxes.some((b) => Math.abs(x - b.pos[0]) < b.size[0] / 2 && Math.abs(z - b.pos[2]) < b.size[2] / 2 && b.pos[1] + b.size[1] / 2 > y + 0.3 && b.pos[1] - b.size[1] / 2 < y + 1);
        expect(solid, `${a.id} at ${x},${z}`).toBe(false);
      }
      expect(a.hint.length).toBeGreaterThan(20);
      expect(a.how.length).toBeGreaterThan(10);
    }
  });

  it('only animals not yet met are out, in their weather and open districts; rounds hold none', () => {
    expect(wildToday([], 'snow', ['harbour', 'hill'])).toEqual(['seal', 'goat', 'fox', 'reindeer']);
    expect(wildToday(['seal'], 'snow', ['harbour'])).toEqual([]);
    expect(planDay({ seed: 1, players: 1, weather: 'fog', teamRank: 5, known: [] }).wild).toContain('cat');
    expect(planDay({ seed: 1, players: 1 }).wild).toBeUndefined();
  });

  it('cat: sit quietly beside it', async () => {
    const m = await meeting('cat');
    beside(m.w, m.wild.pos, 1.5);
    wait(m.w, (MEET.stillSecs + 1.5) * 60);
    expect(m.met()).toBe(true);
    expect(m.w.state.wild.some((q) => q.kind === 'cat')).toBe(false);
  });

  it('seal: jump beside it three times', async () => {
    const m = await meeting('seal');
    beside(m.w, m.wild.pos, 2);
    wait(m.w, 30);
    for (let j = 0; j < 3; j++) { wait(m.w, 4, { buttons: Button.JUMP }); wait(m.w, 80); }
    expect(m.met()).toBe(true);
  });

  it('pelican: a parcel landing by it', async () => {
    const m = await meeting('pelican');
    beside(m.w, m.wild.pos, 4);
    const q = m.w.state.parcels[0]!;
    q.defId = parcelDefs.find((d) => d.size === 'small' && !d.traits.length)!.id;
    q.flying = true; q.thrownBy = 0; q.thrownTick = m.w.state.tick; q.holder = null; q.withSender = false;
    q.pos = { x: m.wild.pos.x, y: m.wild.pos.y + 1.5, z: m.wild.pos.z - 1 }; q.vel = { x: 0, y: 0, z: 1 };
    wait(m.w, 5);
    expect(m.met()).toBe(true);
  });

  it('otter: catch it three times; corgi: follow it round; goat: walk it home; fox: keep it company', async () => {
    const chase = async (kind: 'otter' | 'corgi' | 'goat' | 'fox') => {
      const m = await meeting(kind);
      for (let step = 0; step < 900 && !m.met(); step++) {
        const at = m.w.state.wild.find((q) => q.kind === kind);
        if (!at) break;
        // Stay where the meeting wants you: on it for a chase, a few steps off for company.
        if (kind === 'fox') {
          // Five metres behind it, on the way it is walking.
          const next = animalDef('fox')!.points[(at.step + 1) % 4]!;
          const d = Math.hypot(next[0] - at.pos.x, next[2] - at.pos.z) || 1;
          if (step % 20 === 0) teleportPlayer(m.w, 0, { x: at.pos.x - ((next[0] - at.pos.x) / d) * 5, y: at.pos.y + CAPSULE_CENTER_Y + 0.6, z: at.pos.z - ((next[2] - at.pos.z) / d) * 5 });
        } else if (step % (kind === 'goat' ? 20 : 45) === 0) beside(m.w, at.pos, kind === 'goat' ? 3.5 : kind === 'corgi' ? 2 : 0.8);
        wait(m.w, 2);
      }
      return m.met();
    };
    for (const kind of ['otter', 'corgi', 'goat', 'fox'] as const) expect(await chase(kind), kind).toBe(true);
  }, 60_000);

  it('running up to the fox starts the walk again', async () => {
    const m = await meeting('fox');
    beside(m.w, m.wild.pos, 5);
    wait(m.w, 70);
    expect(m.wild.t).toBeGreaterThan(1);
    beside(m.w, m.wild.pos, 1);
    wait(m.w, 1);
    expect(m.wild.t).toBe(0);
  });
});

describe('M38: matchups and the field book', () => {
  const mail = { traits: [] as string[], size: 'small', distance: 10, riddle: false, dropped: false, thrown: false, due: false };
  it('each animal suits one kind of mail and no other suits all', () => {
    expect(matches('seal', { ...mail, traits: ['cold'] })).toBe(true);
    expect(matches('goat', { ...mail, size: 'duo' })).toBe(true);
    expect(matches('fox', { ...mail, traits: ['secret'] })).toBe(true);
    expect(matches('pelican', { ...mail, thrown: true })).toBe(true);
    expect(matches('cat', { ...mail, dropped: true })).toBe(true);
    expect(matches('otter', { ...mail, due: true })).toBe(true);
    expect(matches('corgi', { ...mail, distance: 70 })).toBe(true);
    for (const a of animalDefs) expect(matches(a.id, mail), a.id).toBe(false);
    expect(parcelDefs.some((d) => getParcelDef(d.id).traits.includes('secret'))).toBe(true);
  });

  it('five of eight tasks fill a page, and the book writes its own notes', () => {
    let page = newPage(3, 'harbour');
    const o = (over: Partial<Outing>): Outing => ({ day: 4, weather: 'clear', golden: false, district: 'harbour', matched: false, what: 'Cake', to: 'Bram', ...over });
    expect(TASKS).toHaveLength(8);
    page = together('seal', page, o({ matched: true, weather: 'snow' }));
    page = together('seal', page, o({ golden: true, district: 'hill', weather: 'fog' }));
    page = together('seal', page, o({ district: 'island', weather: 'gale' }));
    expect(page.done.length).toBeGreaterThanOrEqual(PAGE_FULL);
    expect(pageFull(page)).toBe(true);
    expect(page.moments[0]).toBe('Day 4: carried Cake to Bram.');
    expect(page.count).toBe(3);
  });

  it('meeting, naming and an outing are kept by the save, and an old save gets pages for its pets', () => {
    let s = meetAnimal(freshSave(), FIRST_CHOICE[0]!, 0, '')!;
    s = nameAnimal(s, 'cat', '  Misu <b> ');
    s = recordOuting(s, ['cat'], { day: 1, weather: 'fog', golden: false, district: 'oldtown', what: 'Cake', to: 'Bram' });
    expect(s.animals.cat).toMatchObject({ name: 'Misu b', count: 1 });
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const old = JSON.parse(JSON.stringify({ ...freshSave(), version: 25, animals: undefined, pets: { owned: ['goat'], along: ['goat'], coats: {} } }));
    expect(migrate(old).animals.goat).toMatchObject({ day: 0, count: 0 });
  });

  it('the matchup pays one star at the door, three times a day at most', async () => {
    const plan = planDay({ seed: 5, players: 1, teamRank: 5, weather: 'clear', paws: true, pets: [{ owner: 0, kind: 'seal' }] });
    delete plan.schedule;
    const w = await createWorld(5, 1, { plan, dayLength: 900 });
    const cold = parcelDefs.find((d) => d.traits.includes('cold') && d.size === 'small' && !d.traits.includes('fragile'))!.id;
    const [x, , z] = w.level.spawn;
    const paid: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const base = w.state.parcels[0]!;
      const q = { ...base, uid: 80 + i, defId: cold, holder: 0, withSender: false, delivered: false, pos: { ...base.pos }, vel: { ...base.vel }, spawn: { ...base.spawn } };
      w.state.parcels = [q];
      w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [x, 0, z + 1.5] as [number, number, number], yaw: 0 } : n)) };
      teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z });
      w.state.players[0]!.facing = 0;
      w.state.players[0]!.scene = null;
      wait(w, 30);
      tickAs(w, 0, { buttons: Button.INTERACT });
      wait(w, 5);
      expect(q.delivered).toBe(true);
      paid.push(w.state.deliveries.at(-1)!.paws === 'seal');
    }
    expect(paid).toEqual([true, true, true, false]);
  });

  it('round shops never sell an animal only met in the town', () => {
    for (let seed = 1; seed < 60; seed++) {
      const run = newRun(seed, { slots: true }, 'wilma'); run.day = 2;
      for (const it of openShop(run).stock) if (it.kind === 'pet') expect(['fox', 'otter', 'puffin', 'owl', 'reindeer']).not.toContain(it.id);
    }
  });

  it('wild animals reach a guest', () => {
    const snap: Snapshot = { tick: 1, day: 1, ended: false, players: [], parcels: [], pets: [], broken: [], wild: [{ kind: 'fox', pos: { x: 1.5, y: 3.6, z: -54 }, facing: 1, moving: true, progress: 0.5 }] };
    const back = decodeSnapshot(encodeSnapshot(snap)).wild![0]!;
    expect(back).toMatchObject({ kind: 'fox', moving: true });
    expect(back.pos.x).toBeCloseTo(1.5, 1);
    expect(back.progress).toBeCloseTo(0.5, 2);
  });
});
