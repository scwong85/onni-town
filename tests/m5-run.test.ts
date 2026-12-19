import { beforeAll, describe, expect, it } from 'vitest';
import { MARKET_STALLS, planDay, planBoxes, SCALING, type DayPlan } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { getNpcDef, getParcelDef } from '../src/sim/content';
import { perksFor, personalOffers, sharedOffer, stampDefs } from '../src/sim/stamps';
import { addPlayer, createWorld, teleportPlayer, update, type World } from '../src/sim/world';
import { frame, run } from './helpers';
import { botDeliver } from './bots';

beforeAll(async () => { await initPhysics(); });

const plan = (seed: number, players = 1, extra: Partial<Parameters<typeof planDay>[0]> = {}) => planDay({ seed, players, ...extra });
const fingerprint = (p: DayPlan) => JSON.stringify([p.weather, p.event, p.parcels.map((q) => [q.defId, q.recipientId, q.spawn])]);

describe('M5 day plans', () => {
  it('the same seed gives the same day; different seeds give visibly different days', () => {
    expect(plan(42)).toEqual(plan(42));
    const prints = new Set(Array.from({ length: 12 }, (_, i) => fingerprint(plan(1000 + i))));
    expect(prints.size).toBe(12);
    // Across a handful of seeds every weather and every event shows up.
    const days = Array.from({ length: 60 }, (_, i) => plan(i));
    expect(new Set(days.map((d) => d.weather))).toEqual(new Set(['clear', 'fog', 'snow', 'gale']));
    expect(new Set(days.map((d) => d.event))).toEqual(new Set(['market', 'gulls', 'bridge', 'lanterns']));
  });

  it('scales parcel count, two-person parcels and the 3-star bar with the number of couriers', () => {
    for (const n of [1, 2, 3, 4]) {
      const p = plan(7, n);
      expect(p.parcels).toHaveLength(SCALING[n]!.parcels);
      const duos = p.parcels.filter((q) => getParcelDef(q.defId).size === 'duo');
      expect(duos).toHaveLength(SCALING[n]!.duo);
      expect(p.starsForThree).toBe(SCALING[n]!.starsForThree);
      expect(p.pets.length).toBe(n === 1 ? 1 : 0); // planDay without `pets`: the pre-M13 solo seal pup
    }
  });

  it('sends parcels to people who live away from where they wait, at most three each', () => {
    for (let seed = 0; seed < 20; seed++) {
      const p = plan(seed, 4);
      const per = new Map<string, number>();
      for (const q of p.parcels) per.set(q.recipientId, (per.get(q.recipientId) ?? 0) + 1);
      expect(Math.max(...per.values())).toBeLessThanOrEqual(3);
      for (const q of p.parcels) {
        const home = level.npcs.find((n) => n.id === q.recipientId)!.pos;
        expect(Math.hypot(home[0] - q.spawn[0], home[2] - q.spawn[2])).toBeGreaterThan(12);
      }
    }
  });

  it('keeps the café\'s barista and coffee out until the café is restored', () => {
    for (let seed = 0; seed < 30; seed++) {
      const p = plan(seed, 4);
      expect(p.parcels.some((q) => q.defId === 'coffee' || q.recipientId === 'noora_barista')).toBe(false);
    }
    const open = Array.from({ length: 30 }, (_, s) => plan(s, 4, { restored: ['cafe'] }));
    expect(open.some((p) => p.parcels.some((q) => q.defId === 'coffee'))).toBe(true);
    expect(open.some((p) => p.parcels.some((q) => q.recipientId === 'noora_barista'))).toBe(true);
  });

  it('carries late mail and rank test letters into the day', () => {
    const p = plan(5, 2, { lateMail: [{ defId: 'bread', recipientId: 'old_bram' }], rankTests: [1] });
    expect(p.parcels[0]).toMatchObject({ defId: 'bread', recipientId: 'old_bram', late: true });
    expect(p.parcels[1]).toMatchObject({ defId: 'rank_letter', forPlayer: 1 });
    expect(p.parcels).toHaveLength(SCALING[2]!.parcels + 2);
  });

  it('weather and events change the world: ice on the canal, stalls, barriers, wind, lantern golden hour', () => {
    expect(planBoxes({ weather: 'snow', event: 'gulls' }).some((b) => b.mat === 'ice')).toBe(true);
    const townsfolk = planBoxes({ weather: 'clear', event: 'none' }).length; // their bodies are solid
    expect(townsfolk).toBeGreaterThan(10);
    expect(planBoxes({ weather: 'clear', event: 'market' })).toHaveLength(townsfolk + MARKET_STALLS.length);
    expect(planBoxes({ weather: 'fog', event: 'bridge' })).toHaveLength(townsfolk + 1); // M29: one hoarding on the Grand Bridge
    const gale = plan(1, 1, { weather: 'gale' });
    expect(Math.hypot(gale.wind.x, gale.wind.z)).toBeCloseTo(3.5);
    expect(plan(1, 1, { event: 'lanterns' }).goldenFraction).toBeCloseTo(plan(1, 1, { event: 'market' }).goldenFraction * 2);
  });
});

describe('M5 Stamps', () => {
  it('fold into perks, with a synergy at three of a tag', () => {
    expect(perksFor(['quick_step']).walk).toBeCloseTo(1.12);
    expect(perksFor([], 1).canGlide).toBe(0);
    expect(perksFor([], 2).canGlide).toBe(1);
    expect(perksFor([], 2).canSled).toBe(0);
    const social = stampDefs.filter((s) => s.tags.includes('social')).map((s) => s.id);
    if (social.length >= 3) expect(perksFor(social.slice(0, 3)).tips).toBeGreaterThan(perksFor(social.slice(0, 2)).tips);
  });

  it('offers are seeded per day, round and courier, never repeat owned Stamps, and respect rank', () => {
    expect(personalOffers(9, 1, 0, [], 3)).toEqual(personalOffers(9, 1, 0, [], 3));
    expect(personalOffers(9, 1, 0, [], 3)).not.toEqual(personalOffers(9, 1, 1, [], 3));
    const owned = ['tailwind', 'thermos'];
    expect(personalOffers(9, 2, 0, owned, 3).some((s) => owned.includes(s))).toBe(false);
    for (let seed = 0; seed < 40; seed++) expect(personalOffers(seed, 1, 0, [], 2)).not.toContain('sled_season');
    expect(personalOffers(9, 1, 0, [], 3)).toHaveLength(3);
    expect(typeof sharedOffer(9, 1, [])).toBe('string');
  });

  it('a draft opens as the day starts: a shared Stamp for the team, and keys 1/2/3 pick a personal one', async () => {
    const w = await createWorld(3, 1, { plan: plan(3, 2) });
    addPlayer(w, 'Two', 3);
    // The second courier joined after the draft opened; the first has an offer.
    expect(w.state.shared).toHaveLength(1);
    const me = w.state.players[0]!;
    expect(me.drafts).toHaveLength(1);
    const choice = me.drafts[0]!.offers[1]!;
    update(w, [frame({ buttons: Button.PICK2 })]);
    update(w, [frame()]);
    expect(me.stamps).toEqual([choice]);
    expect(me.drafts).toHaveLength(0);
    expect(w.state.events.some((e) => e.type === 'stamp' && e.stampId === choice)).toBe(true);
  });

  it('a new draft opens after every third team delivery', async () => {
    const w = await createWorld(8, 1, { plan: plan(8, 1, { weather: 'clear', event: 'market' }), dayLength: 900 });
    update(w, [frame({ buttons: Button.PICK1 })]); update(w, [frame()]);
    const before = w.state.events.filter((e) => e.type === 'draft').length;
    let done = 0;
    for (const p of w.state.parcels) {
      if (done === 3) break;
      if (botDeliver(w, 0, p.uid)) done++;
    }
    expect(done).toBe(3);
    expect(w.state.events.filter((e) => e.type === 'draft').length).toBe(before + 1);
    expect(w.state.draftRound).toBe(2);
  });
});

describe('M5 weather, events and parcel traits in the sim', () => {
  async function standOn(w: World, x: number, z: number, ticks = 60) {
    teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.4, z });
    run(w, ticks, frame());
  }

  it('snow freezes the canal: a courier can stand on it', async () => {
    const w = await createWorld(1, 1, { plan: plan(1, 1, { weather: 'snow' }) });
    await standOn(w, 0, -29, 120);
    expect(w.state.players[0]!.pos.y).toBeGreaterThan(-1);
    const clear = await createWorld(1, 1, { plan: plan(1, 1, { weather: 'clear' }) });
    await standOn(clear, 0, -29, 120);
    const p = clear.state.players[0]!;
    expect(Math.hypot(p.pos.x - level.spawn[0], p.pos.z - level.spawn[2])).toBeLessThan(5); // fell in and respawned
  });

  it('snow makes the ground slippery: a courier keeps sliding after letting go', async () => {
    const slide = async (weather: 'snow' | 'clear') => {
      const w = await createWorld(1, 1, { plan: plan(1, 1, { weather, event: 'gulls' }) });
      await standOn(w, 10, 10);
      run(w, 60, frame({ moveX: 1 }));
      const x0 = w.state.players[0]!.pos.x;
      run(w, 20, frame());
      return w.state.players[0]!.pos.x - x0;
    };
    expect(await slide('snow')).toBeGreaterThan((await slide('clear')) * 2);
  });

  it('a gale pushes gliders downwind', async () => {
    const drift = async (weather: 'gale' | 'clear') => {
      const w = await createWorld(1, 1, { plan: { ...plan(1, 1, { weather, event: 'gulls' }), wind: weather === 'gale' ? { x: 3.5, z: 0 } : { x: 0, z: 0 } } });
      await standOn(w, 0, 10);
      teleportPlayer(w, 0, { x: 0, y: 12, z: 10 });
      run(w, 2, frame({ buttons: Button.JUMP }));
      run(w, 60, frame({ buttons: Button.JUMP }));
      return w.state.players[0]!.pos.x;
    };
    expect((await drift('gale')) - (await drift('clear'))).toBeGreaterThan(1); // ~1 s of glide in a 3.5 m/s wind
  });

  it('market stalls and bridge barriers are solid', async () => {
    const w = await createWorld(1, 1, { plan: plan(1, 1, { event: 'bridge', weather: 'clear' }) });
    await standOn(w, -9.25, -19);
    run(w, 300, frame({ moveZ: -1 })); // walk north over the Grand Bridge (M29: the hoarding stands mid-bridge)
    expect(w.state.players[0]!.pos.z).toBeGreaterThan(-29);
    // and a jump does not clear it
    run(w, 30, frame({ moveZ: -1, buttons: Button.JUMP }));
    run(w, 120, frame({ moveZ: -1 }));
    expect(w.state.players[0]!.pos.z).toBeGreaterThan(-29);
  });

  it('seagulls carry off a parcel left lying around', async () => {
    const w = await createWorld(1, 1, { plan: plan(2, 1, { event: 'gulls', weather: 'clear' }) });
    const p = w.state.parcels.find((q) => q.defId !== 'rank_letter' && !['sofa', 'cello', 'wedding_cake'].includes(q.defId))!;
    p.pos = { x: p.spawn.x + 3, y: p.spawn.y, z: p.spawn.z };
    run(w, 7 * 60, frame());
    expect(w.state.events.some((e) => e.type === 'gull' && e.parcelUid === p.uid)).toBe(true);
  });

  it('urgent letters earn a bonus before noon', async () => {
    const pl = plan(4, 1, { event: 'market', weather: 'clear' });
    pl.parcels[0] = { ...pl.parcels[0]!, defId: 'urgent_letter' };
    const w = await createWorld(4, 1, { plan: pl, dayLength: 900 });
    expect(botDeliver(w, 0, 0)).toBe(true);
    expect(w.state.deliveries[0]!.urgentBonus).toBe(true);
  });

  it('the kitten wriggles free while carried', async () => {
    const pl = plan(4, 1, { event: 'market', weather: 'clear' });
    pl.parcels[0] = { ...pl.parcels[0]!, defId: 'kitten' };
    const w = await createWorld(4, 1, { plan: pl, dayLength: 900 });
    const k = w.state.parcels[0]!;
    teleportPlayer(w, 0, { x: k.pos.x, y: k.pos.y + CAPSULE_CENTER_Y + 0.05, z: k.pos.z + 0.6 });
    run(w, 5, frame());
    run(w, 1, frame({ buttons: Button.INTERACT })); run(w, 1, frame());
    expect(k.holder).toBe(0);
    run(w, 14 * 60, frame());
    expect(w.state.events.some((e) => e.type === 'escape')).toBe(true);
  });

  it('Butterfingers Insurance absorbs one breakage', async () => {
    const w = await createWorld(4, 1, { plan: plan(4, 1, { event: 'market', weather: 'clear' }) });
    const me = w.state.players[0]!;
    me.stamps = ['butterfingers'];
    me.perks = perksFor(me.stamps, 3);
    // Drop a fragile parcel from a roof: the first breakage is shielded.
    const cake = w.state.parcels[0]!;
    cake.defId = 'cake';
    cake.flying = true; cake.thrownBy = 0; cake.thrownTick = w.state.tick;
    cake.pos = { x: 10, y: 6, z: 10 }; cake.vel = { x: 0, y: 0, z: 0 };
    run(w, 120, frame());
    expect(w.state.events.some((e) => e.type === 'shielded')).toBe(true);
    expect(cake.condition).toBe(1);
  });

  it('rank 1 cannot glide; rank 3 can kick-sled', async () => {
    const fall = async (rank: number) => {
      const w = await createWorld(1, 1, { plan: plan(1, 1, { weather: 'clear', event: 'market' }) });
      w.state.players[0]!.rank = rank;
      w.state.players[0]!.perks = perksFor([], rank);
      teleportPlayer(w, 0, { x: 0, y: 14, z: 10 });
      run(w, 2, frame({ buttons: Button.JUMP }));
      run(w, 40, frame({ buttons: Button.JUMP }));
      return w.state.players[0]!.mode;
    };
    expect(await fall(1)).not.toBe('gliding');
    expect(await fall(2)).toBe('gliding');
    const w = await createWorld(1, 1, { plan: plan(1, 1, { weather: 'clear', event: 'market' }) });
    await standOn(w, 10, 10);
    run(w, 30, frame({ moveX: 1, buttons: Button.SLED }));
    expect(w.state.players[0]!.mode).toBe('sledding');
  });

  it('springboards launch a jump higher than a normal one', async () => {
    const peak = async (x: number, z: number) => {
      const w = await createWorld(1, 1, { plan: plan(1, 1, { weather: 'clear', event: 'market' }) });
      await standOn(w, x, z);
      let top = -Infinity;
      run(w, 1, frame({ buttons: Button.JUMP }));
      for (let i = 0; i < 90; i++) { run(w, 1, frame()); top = Math.max(top, w.state.players[0]!.pos.y); }
      return top;
    };
    const [sx, , sz] = level.springboards[1]!;
    expect(await peak(sx, sz)).toBeGreaterThan((await peak(sx + 4, sz)) + 1.5);
  });

  it('the solo courier\'s seal pup follows and fetches a parcel thrown and left uncaught', async () => {
    const pl = plan(6, 1, { weather: 'clear', event: 'market' });
    expect(pl.pets).toEqual([{ owner: 0, kind: 'seal' }]);
    pl.parcels[0] = { ...pl.parcels[0]!, defId: 'yarn' }; // not hot: hot mail is hands only (M29)
    const w = await createWorld(6, 1, { plan: pl, dayLength: 900 });
    expect(w.state.pets).toHaveLength(1);
    w.state.pets[0]!.kind = 'cat'; // since M13 only the cat fetches
    const b = w.state.parcels[0]!;
    teleportPlayer(w, 0, { x: b.pos.x, y: b.pos.y + CAPSULE_CENTER_Y + 0.05, z: b.pos.z + 0.6 });
    run(w, 5, frame());
    run(w, 1, frame({ buttons: Button.INTERACT })); run(w, 1, frame());
    expect(b.holder).toBe(0);
    run(w, 1, frame({ buttons: Button.THROW })); run(w, 12, frame({ buttons: Button.THROW })); run(w, 1, frame());
    run(w, 6 * 60, frame());
    expect(w.state.events.some((e) => e.type === 'petFetch' && e.parcelUid === b.uid)).toBe(true);
    expect(b.pet).toBe(true);
    // The owner delivers straight from the pup.
    expect(botDeliver(w, 0, b.uid)).toBe(true);
    expect(getNpcDef(w.state.deliveries[0]!.npcId).id).toBe(b.recipientId);
  });
});

describe('M5 plan layout', () => {
  it('every parcel waits on its own spot (a sender\'s hand-off slots are 1.1 m apart; at most 3 per sender)', () => {
    for (let seed = 0; seed < 40; seed++) for (const n of [1, 2, 3, 4]) {
      const ps = planDay({ seed, players: n }).parcels;
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const d = Math.hypot(ps[i]!.spawn[0] - ps[j]!.spawn[0], ps[i]!.spawn[2] - ps[j]!.spawn[2]);
        expect(d).toBeGreaterThan(1);
        if (d <= 2) expect(ps[i]!.senderId).toBe(ps[j]!.senderId);
      }
      const per = new Map<string, number>();
      for (const pp of ps) if (pp.senderId) per.set(pp.senderId, (per.get(pp.senderId) ?? 0) + 1);
      for (const [id, k] of per) if (id !== 'halla_post') expect(k).toBeLessThanOrEqual(3);
    }
  });
});
