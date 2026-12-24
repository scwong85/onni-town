import { beforeAll, describe, expect, it } from 'vitest';
import { animalDef, animalDefs, matches, MEET, newPage, owlLooks, PAGE_FULL, TASKS, teachersFor, wildToday, type AnimalPage } from '../src/sim/animals';
import { getParcelDef, getPetDef, parcelDefs, petDefs, type PetKind } from '../src/sim/content';
import { planDay, type Weather } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { findPetPath } from '../src/sim/petpath';
import { challengeDefs, chainReady, CHAIN, taskDef } from '../src/sim/tasks';
import { createWorld, syncPets, teleportPlayer, type World } from '../src/sim/world';
import { TICK_RATE } from '../src/sim/constants';
import { SAVE_VERSION } from '../src/save/types';
import { migrate } from '../src/save/migrate';
import { freshSave, meetAnimal, recordOuting, resetFreePlay, teachTrick, togglePet, tricksOf } from '../src/save/save';
import { cleanTricks } from '../src/net/host';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const NEW = ['puffin', 'owl', 'reindeer'] as const;
const WEATHER: Record<(typeof NEW)[number], Weather> = { puffin: 'clear', owl: 'fog', reindeer: 'snow' };

async function meeting(kind: (typeof NEW)[number], seed = 3) {
  const plan = planDay({ seed, players: 1, teamRank: 5, weather: WEATHER[kind], known: petDefs.map((p) => p.id).filter((k) => k !== kind), pets: [] });
  plan.drafts = false;
  const w = await createWorld(seed, 1, { plan, dayLength: 900 });
  return { w, wild: w.state.wild.find((q) => q.kind === kind)!, met: () => w.state.events.some((e) => e.type === 'befriend' && e.kind === kind) };
}
const me = (w: World) => w.state.players[0]!;
const put = (w: World, x: number, y: number, z: number) => teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z });
const wait = (w: World, ticks: number, input: Parameters<typeof tickAs>[2] = {}) => { for (let i = 0; i < ticks; i++) tickAs(w, 0, input); };
/** One tick of the stick toward a point; true once there. */
function toward(w: World, x: number, z: number, near = 0.4, input: Parameters<typeof tickAs>[2] = {}): boolean {
  const p = me(w).pos, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  if (d <= near) return true;
  tickAs(w, 0, { moveX: dx / d, moveZ: dz / d, ...input });
  return false;
}
/** On foot, plain walking, round whatever stands between. */
function walk(w: World, x: number, z: number, near = 0.6): void {
  for (let legs = 0; legs < 40; legs++) {
    const p = me(w);
    if (Math.hypot(x - p.pos.x, z - p.pos.z) <= near) return;
    for (const q of (findPetPath(w.level, p.pos, p.pos.y - CAPSULE_CENTER_Y, { x, z }) ?? [{ x, z }]).slice(0, 3)) {
      for (let n = 0; n < 600 && !toward(w, q.x, q.z, 0.35); n++) if (Math.hypot(x - me(w).pos.x, z - me(w).pos.z) <= near) return;
    }
  }
}
const press = (w: World) => { tickAs(w, 0, { buttons: Button.INTERACT }); wait(w, 3); };

describe('M41: three more animals', () => {
  it('come in their own weather and place, are never sold, and do as much as the others', () => {
    const all = ['harbour', 'oldtown', 'hill', 'island', 'cliffs', 'fell', 'fogpoint', 'skerries'];
    const out = (w: Weather) => wildToday([], w, all).filter((k) => (NEW as readonly string[]).includes(k));
    expect(out('clear')).toEqual(['puffin']);
    expect(out('gale')).toEqual(['puffin']);
    expect(out('fog')).toEqual(['owl']);
    expect(out('snow')).toEqual(['reindeer']);
    for (const k of NEW) {
      expect(getPetDef(k)).toMatchObject({ wild: true, cost: 0, carry: 1 });
      expect(getPetDef(k).variants!.length).toBeGreaterThan(1);
    }
    expect(new Set(animalDefs.map((a) => a.trick)).size).toBe(animalDefs.length);
  });

  /** From the cliff top over the edge onto its ledge, then the next one down; `glide` holds Jump. */
  async function ledges(glide: boolean) {
    const m = await meeting('puffin');
    const [a, b] = animalDef('puffin')!.points as unknown as [number[], number[]];
    put(m.w, -79, 7.5, a[2]!);
    wait(m.w, 30);
    for (const to of [a, b]) {
      const from = me(m.w).pos.y;
      for (let n = 0; n < 400 && !m.met(); n++) {
        const p = me(m.w), low = p.grounded && p.pos.y < from - 1;
        if (low) break;
        // Hold Jump through the drop: it glides.
        const air = !p.grounded && p.vel.y < -0.5;
        toward(m.w, to[0]! - 0.2, to[2]!, 0.15, air && glide ? { buttons: Button.JUMP } : {}) && wait(m.w, 1, air && glide ? { buttons: Button.JUMP } : {});
      }
      wait(m.w, 90); // it flies on
    }
    return m;
  }
  it('puffin: a soft landing on each ledge wins it over', async () => {
    const m = await ledges(true);
    expect(m.met()).toBe(true);
  });
  it('puffin: dropping down hard does not', async () => {
    const m = await ledges(false);
    expect(m.met()).toBe(false);
    expect(m.wild.step).toBe(0);
  });

  it('owl: creeping up while it looks away wins it over', async () => {
    const m = await meeting('owl');
    put(m.w, m.wild.pos.x, 7.5, m.wild.pos.z + 12);
    wait(m.w, 20);
    for (let n = 0; n < 3600 && !m.met(); n++) {
      const d = Math.hypot(me(m.w).pos.x - m.wild.pos.x, me(m.w).pos.z - m.wild.pos.z);
      // Stop a little before it is round again: a courier takes a moment to stand still.
      const go = d > MEET.owlRange + 1 || (owlLooks(m.wild.t) === 'away') || (owlLooks(m.wild.t) === 'turning' && owlLooks(m.wild.t + 0.25) === 'turning');
      if (go) toward(m.w, m.wild.pos.x, m.wild.pos.z, 1); else wait(m.w, 1);
    }
    expect(m.met()).toBe(true);
    expect(m.wild.step).toBe(0); // never seen
  });
  it('owl: walking straight up to it only sends it to its other perch', async () => {
    const m = await meeting('owl');
    put(m.w, m.wild.pos.x, 7.5, m.wild.pos.z + 12);
    wait(m.w, 20);
    for (let n = 0; n < 1800; n++) toward(m.w, m.wild.pos.x, m.wild.pos.z, 1) && wait(m.w, 1);
    expect(m.met()).toBe(false);
  });

  it('reindeer: treading a path to the lichen wins it over, and it walks where you walked', async () => {
    const m = await meeting('reindeer');
    const [a, b] = animalDef('reindeer')!.points as unknown as [number[], number[]];
    put(m.w, a[0]! + 1.5, a[1]!, a[2]! + 2);
    wait(m.w, 20);
    // A bend on the way: it takes the bend too.
    let widest = 0;
    const way = [[a[0]! + 1.5, a[2]! + 10], [67, -72], [b[0]!, b[2]! + 1]];
    for (const [x, z] of way) for (let n = 0; n < 3000 && !m.met(); n++) {
      widest = Math.max(widest, m.wild.pos.x);
      const d = Math.hypot(me(m.w).pos.x - m.wild.pos.x, me(m.w).pos.z - m.wild.pos.z);
      if (d > 6) wait(m.w, 1);
      else if (toward(m.w, x!, z!)) break;
    }
    wait(m.w, 300);
    expect(m.met()).toBe(true);
    expect(widest).toBeGreaterThan(a[0]! + 0.8);
  });
  it('reindeer: running off leaves it behind', async () => {
    const m = await meeting('reindeer');
    put(m.w, m.wild.pos.x, 1.8, m.wild.pos.z + 2);
    wait(m.w, 30);
    expect(m.wild.step).toBe(1);
    put(m.w, m.wild.pos.x, 1.8, m.wild.pos.z + 14);
    wait(m.w, 60);
    expect(m.wild.step).toBe(0);
    const z = m.wild.pos.z;
    wait(m.w, 120);
    expect(m.wild.pos.z).toBe(z);
  });

  it('the same day with the same steps goes the same way', async () => {
    const once = async () => {
      const m = await meeting('owl', 11);
      put(m.w, m.wild.pos.x, 7.5, m.wild.pos.z + 8);
      for (let n = 0; n < 500; n++) toward(m.w, m.wild.pos.x, m.wild.pos.z, 1) && wait(m.w, 1);
      return JSON.stringify([m.wild, me(m.w).pos]);
    };
    expect(await once()).toBe(await once());
  });
});

describe('M41: what they do at your side', () => {
  const mail = { traits: [] as string[], size: 'small', distance: 10, riddle: false, dropped: false, thrown: false, due: false };
  it('each is good with its own mail', () => {
    expect(matches('puffin', { ...mail, traits: ['fragile'] })).toBe(true);
    expect(matches('reindeer', { ...mail, traits: ['hot'] })).toBe(true);
    expect(matches('owl', { ...mail, night: true })).toBe(true);
    for (const k of NEW) expect(matches(k, mail), k).toBe(false);
  });

  const withPet = async (kind: PetKind | null, weather: Weather) => {
    const plan = planDay({ seed: 5, players: 1, teamRank: 5, weather, pets: kind ? [{ owner: 0, kind }] : [] });
    plan.drafts = false;
    delete plan.schedule;
    const w = await createWorld(5, 1, { plan, dayLength: 900 });
    wait(w, 30);
    const hold = (defId: string) => {
      const q = w.state.parcels[0]!;
      Object.assign(q, { defId, holder: 0, withSender: false, temperature: 1, condition: 1 });
      return q;
    };
    return { w, hold };
  };
  it('puffin: a jump does not crack fragile mail', async () => {
    const jump = async (kind: PetKind | null) => {
      const { w, hold } = await withPet(kind, 'clear');
      const q = hold(parcelDefs.find((d) => d.traits.join() === 'fragile' && d.size === 'small')!.id);
      wait(w, 14, { buttons: Button.JUMP }); // a full jump, let go before it glides
      wait(w, 90);
      return q.condition;
    };
    expect(await jump(null)).toBeLessThan(1);
    expect(await jump('puffin')).toBe(1);
  });
  it('reindeer: hot mail beside it cools half as fast in the snow, and its courier keeps their footing', async () => {
    const cool = async (kind: PetKind | null) => {
      const { w, hold } = await withPet(kind, 'snow');
      const q = hold(parcelDefs.find((d) => d.traits.join() === 'hot' && d.size === 'small')!.id);
      wait(w, 10 * TICK_RATE);
      const lost = 1 - q.temperature;
      // Let go of the stick at a run: how far on it still slides.
      wait(w, 60, { moveX: 1 });
      const x = me(w).pos.x;
      wait(w, 60);
      return { lost, slid: me(w).pos.x - x };
    };
    const alone = await cool(null), beside = await cool('reindeer');
    expect(alone.lost).toBeGreaterThan(0);
    expect(beside.lost / alone.lost).toBeGreaterThan(0.45);
    expect(beside.lost / alone.lost).toBeLessThan(0.55);
    expect(beside.slid).toBeLessThan(alone.slid * 0.7);
  });
});

describe('M41: one animal teaches another', () => {
  const full = (p: AnimalPage): AnimalPage => ({ ...p, done: TASKS.slice(0, PAGE_FULL).map((t) => t.id) });
  const book = () => {
    let s = freshSave();
    for (const k of ['cat', 'goat', 'seal'] as const) s = meetAnimal(s, k, 1, 'harbour') ?? s;
    return s;
  };
  it('only an animal with a full page teaches, never itself, and only one that has a page learns', () => {
    let s = book();
    expect(teachersFor(s.animals, 'cat')).toEqual([]);
    expect(teachTrick(s, 'cat', 'goat')).toBeNull();
    s = { ...s, animals: { ...s.animals, goat: full(s.animals.goat!) } };
    expect(teachersFor(s.animals, 'cat')).toEqual(['goat']);
    expect(teachersFor(s.animals, 'goat')).toEqual([]);
    expect(teachersFor(s.animals, 'owl')).toEqual([]);
    expect(teachTrick(s, 'owl', 'goat')).toBeNull();
    expect(teachTrick(s, 'cat', 'goat')!.animals.cat!.trick).toBe('goat');
  });
  it('it knows one trick at a time: a new one takes its place', () => {
    let s = book();
    s = { ...s, animals: { ...s.animals, goat: full(s.animals.goat!), seal: full(s.animals.seal!) } };
    s = teachTrick(s, 'cat', 'goat')!;
    expect(teachTrick(s, 'cat', 'goat')).toBeNull();
    s = teachTrick(s, 'cat', 'seal')!;
    expect(s.animals.cat!.trick).toBe('seal');
    s = togglePet(s, 'cat') ?? s;
    if (!s.pets.along.includes('cat')) s = togglePet(s, 'cat')!;
    expect(tricksOf(s)).toEqual({ cat: 'seal' });
    // An outing keeps it, and so do a save and a load; a book put back to the start does not.
    s = recordOuting(s, ['cat'], { day: 3, weather: 'fog', golden: false, district: 'oldtown', what: 'Cake', to: 'Bram' });
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(tricksOf(resetFreePlay(s))).toEqual({});
  });
  it('an older save comes over without tricks; one whose teacher cannot teach is dropped', () => {
    const s = book();
    const old = JSON.parse(JSON.stringify({ ...s, version: 29 }));
    expect(migrate(old)).toEqual({ ...s, version: SAVE_VERSION });
    expect(SAVE_VERSION).toBe(30);
    const odd = JSON.parse(JSON.stringify(s));
    odd.animals.cat.trick = 'goat';
    odd.animals.seal.trick = 'dragon';
    expect(migrate(odd).animals.cat!.trick).toBeUndefined();
    expect(migrate(odd).animals.seal!.trick).toBeUndefined();
  });

  it('a taught animal is good with its teacher\'s mail too, and the record says so', async () => {
    const door = async (kind: PetKind, trick: PetKind | undefined, trait: string) => {
      const plan = planDay({ seed: 5, players: 1, teamRank: 5, weather: 'clear', paws: true, pets: [{ owner: 0, kind, ...(trick ? { trick } : {}) }] });
      delete plan.schedule;
      plan.drafts = false;
      const w = await createWorld(5, 1, { plan, dayLength: 900 });
      const [x, , z] = w.level.spawn, q = w.state.parcels[0]!;
      w.state.parcels = [q];
      Object.assign(q, { defId: parcelDefs.find((d) => d.traits.join() === trait && d.size === 'small')!.id, holder: 0, withSender: false });
      w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [x, 0, z + 1.5] as [number, number, number], yaw: 0 } : n)) };
      put(w, x, 0, z);
      me(w).facing = 0;
      wait(w, 30);
      press(w);
      expect(q.delivered).toBe(true);
      const { paws, taught } = w.state.deliveries.at(-1)!;
      return { paws, taught };
    };
    expect(await door('fox', undefined, 'cold')).toEqual({ paws: undefined, taught: undefined });
    expect(await door('fox', 'seal', 'cold')).toEqual({ paws: 'fox', taught: true });
    expect(await door('seal', 'puffin', 'cold')).toEqual({ paws: 'seal', taught: undefined });
  });

  it('taught mid-day it counts at once, and over the net only real animals and tricks come through', async () => {
    const plan = planDay({ seed: 5, players: 1, teamRank: 5, weather: 'clear', pets: [{ owner: 0, kind: 'cat' }] });
    const w = await createWorld(5, 1, { plan, dayLength: 900 });
    syncPets(w, 0, ['cat'], { cat: 'goat' });
    expect(w.state.pets[0]!.trick).toBe('goat');
    syncPets(w, 0, ['cat', 'owl'], { owl: 'cat' });
    expect(w.state.pets.map((q) => [q.kind, q.trick])).toEqual([['cat', undefined], ['owl', 'cat']]);
    expect(cleanTricks({ cat: 'goat', seal: 'seal', dragon: 'cat', fox: 3 })).toEqual({ cat: 'goat' });
    expect(cleanTricks('cat')).toEqual({});
  });
  it('a pet\'s kind reaches a guest, whatever the plan said at dawn', () => {
    const pets = petDefs.map((d, i) => ({ owner: i % 4, slot: i >> 2, kind: d.id, pos: { x: i, y: 0, z: 0 }, facing: 0, moving: i % 2 === 0 }));
    const snap: Snapshot = { tick: 1, day: 1, ended: false, players: [], parcels: [], pets, broken: [] };
    expect(decodeSnapshot(encodeSnapshot(snap)).pets.map((q) => [q.kind, q.moving])).toEqual(pets.map((q) => [q.kind, q.moving]));
  });
});

describe('M41: the five new challenges, on foot', () => {
  const day = async (id: string) => {
    const plan = planDay({ seed: 7, players: 1, teamRank: 5, weather: 'clear', task: id, pets: [] });
    plan.drafts = false;
    const w = await createWorld(7, 1, { plan, dayLength: 600 });
    wait(w, 5);
    return w;
  };
  const mine = (w: World) => w.state.parcels.filter((q) => q.task);
  const settle = (w: World) => { for (let n = 0; n < 8 && me(w).scene; n++) press(w); };

  it('the ones far from the harbour begin where they are, in their own weather', async () => {
    for (const def of challengeDefs) {
      const w = await day(def.id);
      expect(w.state.plan.weather, def.id).toBe(def.weather ?? 'clear');
      if (def.from) expect(Math.hypot(me(w).pos.x - def.from[0], me(w).pos.z - def.from[2]), def.id).toBeLessThan(1.5);
    }
  });

  for (const id of ['mrs_pip', 'maja', 'liisa', 'halla', 'brynja']) {
    it(`${id}: passed with nothing but walking`, async () => {
      const w = await day(id), def = taskDef(id)!;
      const [gx, , gz] = def.goal;
      if (def.kind === 'handover') {
        const [sx, , sz] = def.start!;
        for (const f of [1 / 3, 2 / 3]) { walk(w, sx + (gx - sx) * f, sz + (gz - sz) * f); press(w); }
        expect(chainReady(def, w.state.task!.helpers, CHAIN.link)).toBe(true);
      }
      // Nearest first, as anyone would.
      for (let k = 0; k < (def.need ?? 1); k++) {
        const left = mine(w).filter((q) => !q.delivered).sort((a, b) => Math.hypot(a.pos.x - gx, a.pos.z - gz) - Math.hypot(b.pos.x - gx, b.pos.z - gz));
        const q = left[0]!;
        walk(w, q.pos.x, q.pos.z, 1);
        press(w);
        expect(q.holder === 0 || q.delivered, `${q.defId} taken`).toBe(true);
        if (!q.delivered) { walk(w, gx, gz, 1.6); press(w); settle(w); }
        expect(q.delivered && !q.lost, `${q.defId} brought`).toBe(true);
      }
      if (def.kind === 'storm') wait(w, 60 * TICK_RATE);
      expect(w.state.task!.result).toBe('passed');
    }, 60_000);
    if (taskDef(id)!.kind === 'storm') it(`${id}: left alone, it is lost`, async () => {
      const w = await day(id);
      wait(w, 60 * TICK_RATE);
      expect(w.state.task).toMatchObject({ result: 'failed', saved: 0 });
    });
  }
  it('their mail is what the keeper is about', () => {
    const traits = (id: string) => taskDef(id)!.parcels.map((p) => getParcelDef(p).traits);
    expect(traits('halla').every((t) => t.includes('urgent'))).toBe(true);
    expect(traits('mrs_pip').every((t) => t.includes('secret'))).toBe(true);
    expect(traits('liisa').every((t) => t.includes('heavy'))).toBe(true);
    expect(traits('maja').every((t) => t.includes('cold'))).toBe(true);
    expect(traits('brynja').every((t) => t.includes('fragile'))).toBe(true);
  });
});
