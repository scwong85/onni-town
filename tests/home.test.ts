import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { initPhysics, CAPSULE_CENTER_Y } from '../src/sim/physics';
import { createWorld, teleportPlayer } from '../src/sim/world';
import { careWish, fetchTonight, fetchWish, give, pickGiftGivers, pinnedProject, stillNeeds, addMaterials, beginEvening, BOND_LEVELS, bondHas, bondLevel, bondOf, bondProgress, bondSpeed, canPay, care, CARE, caredTonight, cook, craft, emptyHome, FURNITURE, giftFor, HOME, KITCHEN, MATERIALS, MAX_BOND, MAX_LEVEL, nextUnlock, piecesPlaced, place, planFinds, pointsFor, rescaleBond, souvenirs, spare, clear, wishOf } from '../src/sim/home';
import { finishRound } from '../src/save/save';
import { newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { HostSession } from '../src/net/host';
import { level } from '../src/sim/level';
import { freshSave } from '../src/save/types';
import { migrate, sanitizeHome } from '../src/save/migrate';
import { tickAs } from './bots';
import { questDefs } from '../src/sim/quests';

beforeAll(async () => { await initPhysics(); });

describe('the evening at home: data', () => {
  it('every recipe uses known materials, and every furniture kind has a slot', () => {
    const ids = new Set(MATERIALS.map((m) => m.id));
    for (const f of FURNITURE) for (const k of Object.keys(f.cost)) expect(ids.has(k), `${f.id} needs ${k}`).toBe(true);
    for (const k of KITCHEN) for (const m of Object.keys(k.cost)) expect(ids.has(m), `${k.id} needs ${m}`).toBe(true);
    for (const kind of new Set(FURNITURE.map((f) => f.kind))) expect(['floor', 'wall', 'shelf']).toContain(kind);
  });
});

describe('route finds and gifts', () => {
  it('a day plans a fixed set of finds from its seed, off by default', () => {
    expect(planDay({ seed: 5, players: 1 }).finds).toBeUndefined();
    const a = planDay({ seed: 5, players: 1, finds: true }).finds!, b = planDay({ seed: 5, players: 1, finds: true }).finds!;
    expect(a).toHaveLength(8);
    expect(b).toEqual(a);
    expect(planFinds(6, level.spots)).not.toEqual(a);
    // Asking for finds changes nothing else about the day.
    const plain = planDay({ seed: 5, players: 1 }), withFinds = planDay({ seed: 5, players: 1, finds: true });
    expect({ ...withFinds, finds: undefined, giftGivers: undefined }).toEqual({ ...plain, finds: undefined, giftGivers: undefined });
  });

  it('walking over a find picks it up once, and it goes in the bag', async () => {
    const plan = planDay({ seed: 5, players: 1, finds: true });
    const w = await createWorld(5, 1, { plan, dayLength: 100 });
    const f = plan.finds![0]!;
    tickAs(w, 0);
    teleportPlayer(w, 0, { x: f.pos[0], y: f.pos[1] + CAPSULE_CENTER_Y + 0.05, z: f.pos[2] });
    for (let i = 0; i < 5; i++) tickAs(w, 0);
    expect(w.state.found[f.id]).toBe(0);
    expect(w.state.bag.filter((b) => b.why === 'find')).toEqual([{ playerId: 0, kind: f.kind, why: 'find' }]);
    expect(w.state.events.some((e) => e.type === 'gather' && e.kind === f.kind)).toBe(true);
    for (let i = 0; i < 20; i++) tickAs(w, 0);
    expect(w.state.bag).toHaveLength(1);
  });

  it('gifts only follow 2+ stars, and are seeded', () => {
    expect(giftFor(9, 3, 1)).toBeNull();
    const rolls = Array.from({ length: 200 }, (_, i) => giftFor(9, i, 3));
    const got = rolls.filter(Boolean);
    expect(got.length).toBeGreaterThan(40);
    expect(got.length).toBeLessThan(110);
    expect(rolls).toEqual(Array.from({ length: 200 }, (_, i) => giftFor(9, i, 3)));
    for (const g of got) expect(MATERIALS.find((m) => m.id === g)?.kind).toBe('gift');
  });
});

describe('the evening', () => {
  const stocked = () => { const h = emptyHome(); addMaterials(h, ['driftwood', 'driftwood', 'driftwood', 'wool', 'wool', 'wool', 'jam', 'honey', 'sea_glass', 'shell']); return h; };

  it('a new evening gives 3 points, the same one keeps what is left, and a cosy room gives more', () => {
    const h = stocked();
    beginEvening(h, 'a:1');
    expect(h.points).toBe(3);
    craft(h, 'bench');
    beginEvening(h, 'a:1');
    expect(h.points).toBe(2);
    beginEvening(h, 'a:2');
    expect(h.points).toBe(3);
    h.placed = { floor1: 'x', floor2: 'x', floor3: 'x', floor4: 'x' };
    expect(pointsFor(h)).toBe(4);
    h.placed = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`s${i}`, 'x']));
    expect(pointsFor(h)).toBe(5);
  });

  it('crafting spends materials and a point; you cannot craft what you cannot pay for', () => {
    const h = stocked(); beginEvening(h, 'a:1');
    expect(craft(h, 'bench').ok).toBe(true);
    expect(h.mats.driftwood).toBeUndefined();
    expect(h.owned.bench).toBe(1);
    expect(craft(h, 'bench').ok).toBe(false);
    expect(canPay(h, { wool: 3 })).toBe(true);
    expect(h.points).toBe(2);
  });

  it('placing needs a spare piece of the right kind, and swapping keeps the count honest', () => {
    const h = stocked(); beginEvening(h, 'a:1');
    craft(h, 'bench'); craft(h, 'rug');
    expect(place(h, 'wall1', 'bench').ok).toBe(false);
    expect(place(h, 'floor1', 'bench').ok).toBe(true);
    expect(place(h, 'floor2', 'bench').ok).toBe(false); // only one
    expect(spare(h, 'bench')).toBe(0);
    expect(place(h, 'floor1', 'rug').ok).toBe(true); // swap: the bench goes back to spare
    expect(spare(h, 'bench')).toBe(1);
    clear(h, 'floor1');
    expect(piecesPlaced(h)).toBe(0);
  });

  it('cooking makes the existing snacks, needs pocket room, and costs a point', () => {
    const h = stocked(); beginEvening(h, 'a:1');
    const pockets: string[] = [];
    expect(cook(h, 'jambun', pockets, 2).ok).toBe(true);
    expect(pockets).toEqual(['bun']);
    expect(cook(h, 'honeytea', pockets, 2).ok).toBe(true);
    expect(cook(h, 'chart', pockets, 2).ok).toBe(false); // pockets full
    expect(h.points).toBe(1);
  });

  it('pet care grows the bond (Wilma twice as fast; the wish is worth more) and a bond walks faster, with a cap', () => {
    const h = emptyHome(); beginEvening(h, 'a:1');
    const plain = CARE.map((c) => c.id).find((id) => id !== wishOf(h, 'cat'))!;
    expect(care(h, 'cat', plain, 'ronja').ok).toBe(true);
    expect(h.bonds.cat).toBe(1);
    const w = emptyHome(); beginEvening(w, 'a:1');
    care(w, 'cat', plain, 'wilma');
    expect(w.bonds.cat).toBe(2);
    // The wish: one more care's worth and then some.
    const before = h.bonds.cat!;
    expect(care(h, 'cat', wishOf(h, 'cat'), 'ronja').note).toContain('wished');
    expect(h.bonds.cat).toBe(before + 1 + HOME.bond.wishBonus);
    expect(bondSpeed(5)).toBeCloseTo(1.15);
    expect(bondSpeed(10)).toBeCloseTo(1.15); // the speed bonus stops growing at ♥5
  });

  it('only the first care of each kind counts each evening; a new evening greets you at the door', () => {
    const h = emptyHome();
    expect(beginEvening(h, 'e:1', ['cat', 'cat'])).toEqual(['cat']); // a free cuddle at the door
    expect(h.bonds.cat).toBe(HOME.bond.greet);
    expect(beginEvening(h, 'e:1', ['cat'])).toEqual([]); // the same evening: no second greeting
    h.points = 9;
    expect(care(h, 'cat', 'feed', 'ronja').ok).toBe(true);
    expect(care(h, 'cat', 'feed', 'ronja').ok).toBe(false); // already fed tonight
    expect(caredTonight(h, 'cat', 'feed')).toBe(true);
    expect(care(h, 'corgi', 'feed', 'ronja').ok).toBe(true); // another pet is its own
    beginEvening(h, 'e:2');
    expect(caredTonight(h, 'cat', 'feed')).toBe(false);
  });

  it('ten levels, each dearer; unlocks by level', () => {
    expect(MAX_LEVEL).toBe(10);
    const steps = BOND_LEVELS.map((n, i) => n - (BOND_LEVELS[i - 1] ?? 0));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThanOrEqual(steps[i - 1]!);
    expect(bondLevel(0)).toBe(0); expect(bondLevel(BOND_LEVELS[0]!)).toBe(1); expect(bondLevel(MAX_BOND + 99)).toBe(10);
    expect(bondProgress(BOND_LEVELS[2]! + 1)).toEqual({ level: 3, into: 1, need: BOND_LEVELS[3]! - BOND_LEVELS[2]! });
    expect(bondHas(2, 'trick')).toBe(false); expect(bondHas(3, 'trick')).toBe(true);
    expect(bondHas(4, 'bandana')).toBe(false); expect(bondHas(5, 'bandana')).toBe(true);
    expect(bondHas(6, 'sniff')).toBe(true); expect(bondHas(8, 'tag')).toBe(true); expect(bondHas(10, 'friends')).toBe(true);
    expect(nextUnlock(0)?.key).toBe('speed'); expect(nextUnlock(10)).toBeUndefined();
    // A long bond: caring every evening (three cares, one a wish, plus the greeting) takes weeks of evenings to max.
    const h = emptyHome(); let evenings = 0;
    while ((h.bonds.cat ?? 0) < MAX_BOND && evenings < 200) { beginEvening(h, `long:${evenings++}`, ['cat']); for (const c of CARE) care(h, 'cat', c.id, 'ronja'); }
    expect(evenings).toBeGreaterThanOrEqual(7);
    expect(evenings).toBeLessThan(15);
  });

  it('v22 bonds keep their level on the new scale (a migration)', () => {
    for (let old = 0; old <= 15; old++) expect(bondLevel(rescaleBond(old)), `old ${old}`).toBe(Math.min(5, Math.floor(old / 3)));
    const f = freshSave() as unknown as Record<string, unknown>;
    const m = migrate({ ...f, version: 22, home: { ...emptyHome(), bonds: { cat: 9, corgi: 15 } } });
    expect(m.version).toBe(23);
    expect(bondLevel(m.home.bonds.cat!)).toBe(3);
    expect(bondLevel(m.home.bonds.corgi!)).toBe(5);
    expect(m.home.cared).toEqual([]);
  });

  it('the plan carries each pet\'s bond', () => {
    expect(planDay({ seed: 3, players: 1 }).pets[0]!.bond).toBeUndefined();
    expect(planDay({ seed: 3, players: 1, bonds: { seal: 4 } }).pets[0]!.bond).toBe(4);
  });

  it('a bonded pet really runs faster when its courier is away', async () => {
    const runSpeed = async (bond: number) => {
      const base = planDay({ seed: 3, players: 1 });
      const kind = base.pets[0]!.kind;
      const plan = planDay({ seed: 3, players: 1, bonds: bond ? { [kind]: bond } : {} });
      const w = await createWorld(3, 1, { plan, dayLength: 100 });
      const pet = w.state.pets[0]!;
      const me = w.state.players[0]!;
      teleportPlayer(w, 0, { x: me.pos.x + 9, y: me.pos.y + 0.05, z: me.pos.z });
      let top = 0;
      // M27: it speeds up over a moment, so watch it for a second.
      for (let i = 0; i < 120; i++) { tickAs(w, 0); top = Math.max(top, Math.hypot(pet.vel.x, pet.vel.z)); }
      return top;
    };
    const plain = await runSpeed(0), bonded = await runSpeed(5);
    expect(plain).toBeGreaterThan(0);
    expect(bonded / plain).toBeCloseTo(bondSpeed(5), 2);
  });
});

describe('saving the house', () => {
  it('a v20 save gains an empty house; a house round-trips; nonsense is dropped', () => {
    const f = freshSave() as unknown as Record<string, unknown>;
    const old: Record<string, unknown> = { ...f, version: 20 }; delete old.home;
    const m = migrate(old);
    expect(m.version).toBe(23);
    expect(m.home).toEqual(emptyHome());
    const h = emptyHome(); addMaterials(h, ['shell']); h.owned.bench = 1; h.placed.floor1 = 'bench'; h.bonds.cat = 4;
    expect(sanitizeHome(JSON.parse(JSON.stringify(h)))).toEqual(h);
    const bad = sanitizeHome({ mats: { nope: 3, shell: -1 }, owned: { bench: 1 }, placed: { floor1: 'bench', floor2: 'bench', wall1: 'bench', zzz: 'rug' }, bonds: { dragon: 9, cat: 99 }, points: 99 });
    expect(bad.mats).toEqual({});
    expect(bad.placed).toEqual({ floor1: 'bench' }); // one owned, one placed, right kind only
    expect(bad.bonds).toEqual({ cat: MAX_BOND });
    expect(bad.points).toBe(9);
  });
});

describe('M27: Home moves to free play', () => {
  it('a v21 save keeps its house and gains empty free-play pockets; pockets round-trip and drop unknown Snacks', () => {
    const f = freshSave() as unknown as Record<string, unknown>;
    const h = emptyHome(); h.mats.shell = 3; h.owned.rug = 1; h.placed.floor1 = 'rug'; h.bonds.corgi = 5;
    const { snacks: _s, ...oldHome } = h;
    const m = migrate({ ...f, version: 21, home: oldHome });
    expect(m.version).toBe(23);
    expect(m.home).toEqual({ ...h, snacks: [], bonds: { corgi: rescaleBond(5) }, cared: [] });
    expect(sanitizeHome({ ...h, snacks: ['coffee', 'nope', 'bun'] }).snacks).toEqual(['coffee', 'bun']);
  });

  it('from the title screen, making furniture costs only the materials', () => {
    const h = emptyHome(); h.mats = { driftwood: 9, wool: 9, shell: 9, flower: 9, sea_glass: 9 };
    expect(h.points).toBe(0);
    expect(craft(h, 'rug').ok).toBe(false); // the evening needs a point
    expect(craft(h, 'rug', true).ok).toBe(true);
    expect(h.owned.rug).toBe(1);
  });

  it('a finished round sends 2-3 seeded souvenirs home, 2 more for a win', () => {
    for (let seed = 1; seed < 40; seed++) {
      const lost = souvenirs(seed, false), won = souvenirs(seed, true);
      expect(lost.length).toBeGreaterThanOrEqual(2); expect(lost.length).toBeLessThanOrEqual(3);
      expect(won.length).toBe(lost.length + 2);
      expect(souvenirs(seed, false)).toEqual(lost);
      for (const k of won) expect(MATERIALS.some((m) => m.id === k)).toBe(true);
    }
    const run = { ...newRun(7, { goodwill: true, slots: true }, 'kai', [], [], 3), day: ROUND.days + 1, ended: 'won' as const, score: 200 };
    const done = finishRound(freshSave(), run);
    expect(done.reward.souvenirs).toEqual(souvenirs(7, true));
    expect(Object.values(done.save.home.mats).reduce((a, b) => a + b, 0)).toBe(souvenirs(7, true).length);
  });

  it('round days plan no finds; a free-play courier brings the Snacks from home into the day', async () => {
    expect(planDay({ ...roundPlanOptions(newRun(3, { goodwill: true, slots: true }, 'ronja', [], [], 0), []) }).finds).toBeUndefined();
    const world = await createWorld(11, 1, { dayLength: 60 });
    const host = new HostSession(world, { name: 'A', profile: { rank: 1, rankTest: false, free: { couriers: [], stamps: [], equipped: [], slots: 8, snacks: ['coffee', 'bun'] } } });
    await host.nextDay(planDay({ seed: 11, players: 1, finds: true }), 60);
    expect(world.state.players[0]!.snacks).toEqual(['coffee', 'bun']);
  });
});

describe('M27 step 6: pinned projects and gift-givers', () => {
  it('picks 2-3 distinct gift-givers from the day’s recipients, the same for the same seed', () => {
    const rec = ['a', 'b', 'c', 'd', 'a', 'e'];
    for (let seed = 1; seed < 40; seed++) {
      const g = pickGiftGivers(seed, rec);
      expect(g.length).toBeGreaterThanOrEqual(2);
      expect(g.length).toBeLessThanOrEqual(3);
      expect(new Set(g).size).toBe(g.length);
      for (const id of g) expect(rec).toContain(id);
      expect(pickGiftGivers(seed, rec)).toEqual(g);
    }
    expect(pickGiftGivers(3, ['solo'])).toEqual(['solo']);
  });

  it('free-play plans name their gift-givers among the day’s mail; rounds have none', () => {
    const p = planDay({ seed: 77, players: 1, dayNumber: 3, finds: true });
    expect(p.giftGivers!.length).toBeGreaterThanOrEqual(2);
    const recips = new Set([...p.parcels.map((q) => q.recipientId), ...(p.stream ?? []).map((q) => q.recipientId)]);
    for (const id of p.giftGivers!) expect(recips.has(id)).toBe(true);
    expect(planDay({ seed: 77, players: 1, dayNumber: 3 }).giftGivers).toBeUndefined();
  });

  it('a 2-star delivery to a gift-giver always gives a gift; 1 star never does', () => {
    for (let uid = 0; uid < 30; uid++) {
      expect(giftFor(5, uid, 2, true)).not.toBeNull();
      expect(giftFor(5, uid, 1, true)).toBeNull();
    }
    // Without the promise, some 2-star deliveries give nothing.
    expect(Array.from({ length: 30 }, (_, uid) => giftFor(5, uid, 2)).some((g) => g === null)).toBe(true);
  });

  it('a pinned project says what it still needs; the pin survives the save only if it names a project', () => {
    const f = FURNITURE[0]!;
    const [mat, need] = Object.entries(f.cost)[0]!;
    expect(pinnedProject(f.id)!.name).toBe(f.name);
    expect(pinnedProject(KITCHEN[0]!.id)!.name).toBe(KITCHEN[0]!.name);
    expect(pinnedProject('nope')).toBeUndefined();
    const n = stillNeeds(f.id, { [mat]: need + 5 });
    expect(n.find(([k]) => k === mat)).toEqual([mat, need, need]);
    expect(stillNeeds(f.id, {}).every(([, h]) => h === 0)).toBe(true);
    expect(sanitizeHome({ ...emptyHome(), pinned: f.id }).pinned).toBe(f.id);
    expect(sanitizeHome({ ...emptyHome(), pinned: 'nope' }).pinned).toBe('');
    expect(sanitizeHome({ ...emptyHome(), pinned: 7 }).pinned).toBe('');
  });
});

describe('M28: fetch wishes and favour materials', () => {
  const pets = ['cat', 'corgi', 'goat'];
  it('one pet a night wishes for a thing from its list, the same in the morning and the evening', () => {
    const seen = new Set<string>();
    for (let day = 1; day <= 40; day++) {
      const w = fetchWish(day, pets)!;
      expect(pets).toContain(w.pet);
      expect((HOME.fetch as unknown as Record<string, string[]>)[w.pet]).toContain(w.mat);
      expect(fetchWish(day, pets)).toEqual(w);
      const h = { ...emptyHome(), evening: `free:${day}` };
      expect(fetchTonight(h, pets)).toEqual(w);
      if (MATERIALS.find((m) => m.id === w.mat)!.kind === 'find') expect(w.where).not.toBe('');
      seen.add(w.pet);
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(fetchWish(3, [])).toBeNull();
    expect(fetchTonight({ ...emptyHome(), evening: '' }, pets)).toBeNull(); // the title screen
  });

  it('a wished find is always on the day; a wished gift is what a gift-giver gives', () => {
    for (const mat of ['wool', 'shell', 'flower', 'sea_glass', 'driftwood']) for (let seed = 1; seed <= 8; seed++) {
      const p = planDay({ seed, players: 1, dayNumber: 3, finds: true, fetch: mat });
      expect(p.fetch).toBe(mat);
      expect(p.finds!.some((f) => f.kind === mat), `${mat} on seed ${seed}`).toBe(true);
    }
    for (let uid = 0; uid < 10; uid++) expect(giftFor(9, uid, 2, true, 'fish')).toBe('fish');
    expect(giftFor(9, 0, 1, true, 'fish')).toBeNull();
  });

  it('giving the wished thing uses it, pays the big bonus once, costs no evening point; that pet has no care wish', () => {
    let day = 1;
    while (fetchWish(day, pets)!.pet !== 'cat') day++;
    const w = fetchWish(day, pets)!;
    const h = { ...emptyHome(), evening: `free:${day}`, points: 0 };
    expect(careWish(h, 'cat', pets)).toBe('');
    expect(careWish(h, 'corgi', pets)).not.toBe('');
    expect(give(h, 'cat', pets, 'ronja').ok).toBe(false); // nothing in the bag yet
    h.mats[w.mat] = 2;
    expect(give(h, 'corgi', pets, 'ronja').ok).toBe(false); // not the corgi's wish
    const a = give(h, 'cat', pets, 'ronja');
    expect(a.ok).toBe(true);
    expect(a.note).toContain('wished');
    expect(h.bonds.cat).toBe(HOME.bond.fetchBonus);
    expect(h.mats[w.mat]).toBe(1);
    expect(give(h, 'cat', pets, 'ronja').ok).toBe(false); // once a night
    expect(h.bonds.cat).toBe(HOME.bond.fetchBonus);
    expect(h.points).toBe(0);
  });

  it('every favour material is a real material', () => {
    const ids = new Set(MATERIALS.map((m) => m.id));
    for (const q of questDefs) for (const m of q.reward.mats ?? []) expect(ids.has(m), `${q.id}: ${m}`).toBe(true);
    expect(questDefs.filter((q) => q.reward.mats?.length).length).toBeGreaterThanOrEqual(10);
    for (const list of Object.values(HOME.fetch as unknown as Record<string, unknown>)) if (Array.isArray(list)) for (const m of list) expect(ids.has(m)).toBe(true);
  });
});
