/**
 * M23d PR 1–3 (docs/plans/M23d-combos-and-close.md): combos for all ten subclasses, and the hybrid sets for Ronja,
 * Wilma and Bruno. A subclass combo needs two of that subclass's own Stamps; a generalist finds it too, and the
 * other subclass can't (its Stamps are dormant).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button, emptyInput, type InputFrame } from '../src/sim/input';
import { createPlayer, FLOW_SLIDE, NO_MODS, SLIDE, updatePlayer, type MoveMods, type PlayerState } from '../src/sim/players';
import { CAPSULE_CENTER_Y, initPhysics, type PlayerBody } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { comboDefs, combosIn, getStampDef, hybridSets, roundPerks, styleDefs } from '../src/sim/stamps';
import { createWorld, heelSpot, keeperRoom, petFor, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const ids = (stamps: string[]) => combosIn(stamps).map((c) => c.id);
const NEW = ['same_day', 'curtain_call', 'big_bag', 'paper_round', 'around_the_corner', 'eagle_eye', 'flurry', 'safe_hands',
  'round_trip', 'fetch_champion', 'heavy_herd', 'big_family', 'steady_hands', 'penthouse', 'stampede', 'moving_day',
  'kingfisher', 'jet', 'flying_hand_off', 'flow_state'];

describe('M23d: combos for subclasses, the data', () => {
  it('each new combo pairs two Stamps of the subclass it names, has a hint and a glyph', () => {
    for (const id of NEW) {
      const c = comboDefs.find((x) => x.id === id)!;
      expect(c, id).toBeTruthy();
      const [courier, style] = c.subclass!.split('.');
      expect(styleDefs.some((d) => d.courier === courier && d.id === style), id).toBe(true);
      for (const n of c.needs) expect([getStampDef(n).courier, getStampDef(n).style], `${id} ${n}`).toEqual([courier, style]);
      expect(c.hint).toBeTruthy();
      expect(c.art?.glyph).toBe(`combo-${id}`);
    }
    // The M19a combos stay general; every subclass has two of its own.
    expect(comboDefs.filter((c) => !c.subclass && c.needs.length === 2)).toHaveLength(10);
    for (const st of styleDefs) expect(comboDefs.filter((c) => c.subclass === `${st.courier}.${st.id}`), `${st.courier}.${st.id}`).toHaveLength(2);
  });

  it('a generalist and the same subclass find them; the other subclass does not (dormant Stamps)', () => {
    expect(ids(['hand_off', 'quick_sort'])).toContain('same_day');
    expect(ids(['ronja_sub_a', 'hand_off', 'quick_sort', 'encore'])).toContain('same_day');
    expect(ids(['ronja_sub_b', 'pigeonholes', 'envelope_folding', 'letterbox_spree', 'hand_off', 'quick_sort'])).not.toContain('same_day');
    expect(ids(['ronja_sub_b', 'pigeonholes', 'envelope_folding', 'letterbox_spree'])).toContain('big_bag');
    expect(ids(['kai_sub_b', 'quick_release', 'juggler', 'soft_hands', 'curveball', 'bank_shot'])).not.toContain('around_the_corner');
  });
});

describe('M23d: what each combo does to the perks', () => {
  const diff = (courier: string, pair: string[], other: string[] = []) => [roundPerks(courier, [...other, pair[0]!], []), roundPerks(courier, [...other, ...pair], [])] as const;

  it('Ronja: Curtain Call, Big Bag, Paper Round, Same-day', () => {
    const [a, b] = diff('ronja', ['encore', 'second_wind']);
    expect([b.secondWind, b.encoreFrom]).toEqual([2, 1.5]);
    expect(roundPerks('ronja', ['second_wind'], []).secondWind).toBe(1);
    expect(a.encoreFrom).toBe(2);
    const [c, d] = diff('ronja', ['pigeonholes', 'envelope_folding']);
    expect(d.satchel - c.satchel).toBe(2);
    expect(diff('ronja', ['letterbox_spree', 'the_round'])[1].paperRound).toBe(1);
    expect(diff('ronja', ['hand_off', 'quick_sort'])[1].sameDay).toBe(1);
  });

  it('Kai: Around the Corner, Eagle Eye, Flurry, Safe Hands', () => {
    expect(diff('kai', ['curveball', 'bank_shot'])[1].bankStar).toBe(1);
    const [e0, e] = diff('kai', ['bullseye', 'crows_nest']);
    expect([e0.bullseyeMin, e0.crowsNestMin, e.bullseyeMin, e.crowsNestMin]).toEqual([8, 3, 6, 2]);
    expect(diff('kai', ['quick_release', 'juggler'])[1].juggleSecs).toBe(2.5);
    const [s0, s] = diff('kai', ['catchers_mitt', 'soft_hands']);
    expect(s.catchReach / s0.catchReach).toBeCloseTo(1.2);
    expect(s.mendCatch).toBe(1);
  });
});

describe('M23d PR 2: Wilma\'s and Bruno\'s combos', () => {
  const diff = (courier: string, pair: string[]) => [roundPerks(courier, [pair[0]!], []), roundPerks(courier, pair, [])] as const;

  it('the perks', () => {
    const [r0, r] = diff('wilma', ['recall_whistle', 'relay']);
    expect([r0.relayReach, r.relayReach]).toEqual([2.5, 5]);
    expect(r.recall - r0.recall).toBeCloseTo(0.25);
    expect(diff('wilma', ['long_leash', 'good_boy'])[1].fetchChampion).toBe(1);
    expect(diff('wilma', ['flock', 'bellwether'])[1].heavyHerd).toBe(1);
    expect(diff('wilma', ['kennel', 'pack_leader'])[1].formationBoost).toBeCloseTo(1.25);
    const [s0, s] = diff('bruno', ['taller_tower', 'balancing_act']);
    expect([s0.braceCd, s.braceCd, s0.lowCentre, s.lowCentre]).toEqual([4, 2, 0, 1]);
    expect(diff('bruno', ['forklift', 'skyscraper'])[1].penthouse).toBe(1);
    const dozer = ['bruno_sub_b', 'shoulder_charge', 'iron_grip', 'sturdy_boots'];
    expect([roundPerks('bruno', dozer, []).ramFar, roundPerks('bruno', [...dozer, 'battering_ram'], []).ramFar]).toEqual([1, 1.5]);
    expect(diff('bruno', ['big_mail_bonus', 'removals_van'])[1].movingDay).toBe(1);
  });

  it('Heavy Herd: the seal pup takes a heavy parcel, and one more', () => {
    const heavy = parcelDefs.find((d) => d.traits.includes('heavy') && d.size !== 'duo')!.id;
    const state = { pets: [{ owner: 0, slot: 0, kind: 'seal' as const, errand: -1 }], parcels: [] };
    expect(petFor(state, 0, heavy, 0)).toBeUndefined();
    expect(petFor(state, 0, heavy, 0, true)?.kind).toBe('seal');
    expect(keeperRoom(state, 0, 0, 0).petDuo).toBe(false);
    expect(keeperRoom(state, 0, 0, 0, true)).toMatchObject({ petDuo: true, petRoom: keeperRoom(state, 0, 0, 0).petRoom + 1 });
  });

  it('Big Family: the Fan spreads 25% wider', () => {
    expect(heelSpot(1, 1, 3, false, 1.25)[1] / heelSpot(1, 1, 3)[1]).toBeCloseTo(1.25);
    expect(heelSpot(0, 1, 3, false, 1.25)).toEqual(heelSpot(0, 1, 3));
  });
});

describe('M23d PR 3: Siri\'s combos', () => {
  it('the perks', () => {
    expect(roundPerks('siri', ['dive', 'high_dive'], []).kingfisher).toBe(1);
    expect(roundPerks('siri', ['second_dash', 'slipstream'], []).dashMul / roundPerks('siri', ['slipstream'], []).dashMul).toBeCloseTo(1.25);
    expect(roundPerks('siri', ['long_jump', 'slide_by'], []).flyingHandOff).toBe(1);
    expect(roundPerks('siri', ['cornering', 'steady_pace'], []).flowState).toBe(1);
  });

  // Movement on flat ground, as in m22-siri.test.ts; `wall` (x) stops her.
  const DT = 1 / TICK_RATE;
  const flat = (p: PlayerState, wall?: number): PlayerBody => ({
    move(d) {
      let x = d.x;
      if (wall !== undefined && p.pos.x + x > wall) x = Math.max(0, wall - p.pos.x);
      const y = Math.max(d.y, CAPSULE_CENTER_Y - p.pos.y);
      return { movement: { x, y, z: d.z }, grounded: p.pos.y + y <= CAPSULE_CENTER_Y + 1e-6 && d.y <= 0 };
    },
    teleport() {}, remove() {}, ledge: () => null, floor: () => null, clear: () => true,
  });
  const mods = (m: Partial<MoveMods>): MoveMods => ({ ...NO_MODS, airJump: true, dash: true, strideFill: 3, strideMax: 1, strideWalk: 0.2, ...m });
  const step = (p: PlayerState, body: PlayerBody, m: MoveMods, f: Partial<InputFrame> = {}) => updatePlayer(p, { ...emptyInput(), ...f }, DT, body, m);
  const runner = () => { const p = createPlayer(0, { x: 0, y: CAPSULE_CENTER_Y, z: 0 }); p.grounded = true; p.mode = 'grounded'; return p; };

  it('Flow State: running into a wall at full momentum keeps half while she holds a direction', () => {
    for (const flow of [false, true]) {
      const p = runner(), body = flat(p, 25), m = mods({ flow });
      for (let i = 0; i < 3.5 * TICK_RATE; i++) step(p, body, m, { moveX: 1 });
      expect(p.stride).toBe(1);
      for (let i = 0; i < 2 * TICK_RATE; i++) step(p, body, m, { moveX: 1 });
      expect(p.pos.x).toBeCloseTo(25, 0);
      expect(p.stride, `flow ${flow}`).toBe(flow ? 0.5 : 0);
    }
  });

  it('Flow State: the power slide lasts 50% longer', () => {
    for (const flow of [false, true]) {
      const p = runner(), body = flat(p), m = mods({ flow, slide: true });
      for (let i = 0; i < 3.5 * TICK_RATE; i++) step(p, body, m, { moveZ: 1 });
      step(p, body, m, { moveZ: 1, buttons: Button.SLED });
      expect(p.slide).toBeCloseTo(SLIDE.time * (flow ? FLOW_SLIDE : 1), 1);
    }
  });
});

describe('M23d: hybrid sets for Ronja, Wilma and Bruno', () => {
  const cases: [string, string[], string[], string][] = [
    ['ronja', ['quick_sort', 'encore'], ['pigeonholes', 'envelope_folding'], 'Village Post'],
    ['wilma', ['recall_whistle', 'good_boy'], ['flock', 'kennel'], 'Whole Pack'],
    ['bruno', ['taller_tower', 'balancing_act'], ['shoulder_charge', 'battering_ram'], 'Removal Man'],
  ];
  it('2 Stamps of each subclass bring the set; 2 + 1 or a converted courier does not', () => {
    for (const [courier, a, b, name] of cases) {
      expect(hybridSets([...a, ...b]).map((h) => h.name), courier).toEqual([name]);
      expect(hybridSets([...a, b[0]!]), courier).toEqual([]);
      expect(hybridSets([`${courier}_sub_a`, ...a, 'x', ...b].filter((x) => x !== 'x')), courier).toEqual([]);
    }
  });
  it('they do what they say', () => {
    const with_ = (c: (typeof cases)[number]) => roundPerks(c[0], [...c[1], ...c[2]], []);
    const without = (c: (typeof cases)[number]) => roundPerks(c[0], [...c[1], c[2][0]!], []);
    const [r, w, b] = cases;
    expect(with_(r!).chainSecs - without(r!).chainSecs).toBe(2);
    expect(with_(r!).slotReach).toBe(1);
    // Wilma: Kennel's pet is in one and not the other, so compare speed and jobs only.
    expect(with_(w!).petSpeed / roundPerks('wilma', [...w![1], 'flock', 'pack_leader'], []).petSpeed).toBeCloseTo(1, 5);
    expect(with_(w!).herdJob - roundPerks('wilma', [...w![1], 'flock'], []).herdJob).toBeCloseTo(0.25);
    const bw = roundPerks('bruno', [...b![1], b![2][0]!], []);
    expect(with_(b!).bargeTime / roundPerks('bruno', [...b![1], 'battering_ram'], []).bargeTime).toBeCloseTo(0.8);
    expect(with_(b!).sway / bw.sway).toBeCloseTo(0.75);
  });
});

// ---- In the world: Same-day and Curtain Call ----
async function ronjaWorld(stamps: string[]): Promise<World> {
  const run = { ...newRun(12, { slots: true }, 'ronja'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'ronja', stamps, skills: [], gear: [] });
  w.state.players[0]!.drafts = [];
  const [x, , z] = w.level.spawn;
  teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z }); w.state.players[0]!.facing = Math.PI; tickAs(w, 0); tickAs(w, 0);
  return w;
}
const light = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && !d.traits.some((t) => ['heavy', 'fragile', 'secret', 'alive', 'hot', 'cold', 'urgent'].includes(t)); };
const parcels = (w: World, n: number) => {
  const def = parcelDefs.find((d) => light(d.id))!.id;
  const seen = new Set<string>();
  const out = w.state.parcels.filter((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && !seen.has(q.recipientId) && seen.add(q.recipientId)).slice(0, n);
  for (const q of out) { q.defId = def; q.withSender = false; q.condition = 1; q.temperature = 0.5; delete w.state.plan.parcels[q.uid]!.due; }
  return out;
};
const handOver = (w: World, q: { holder: number | null; recipientId: string; uid: number; takenAt?: number }, takenAgo = 0) => {
  q.holder = 0;
  q.takenAt = w.state.tick - takenAgo;
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [x, 0, z - 1.2] as [number, number, number], yaw: 0 } : n)) };
  tickAs(w, 0, { buttons: Button.INTERACT }); tickAs(w, 0);
  w.state.players[0]!.scene = null;
  return w.state.deliveries.find((d) => d.parcelUid === q.uid)!;
};

describe('M23d in the world', () => {
  it('Same-day: a delivery within 3 s of taking it adds a link more', async () => {
    const links = async (stamps: string[]) => {
      const w = await ronjaWorld(stamps);
      const [a, b] = parcels(w, 2);
      handOver(w, a!, 600);
      handOver(w, b!, 0);
      return w.state.players[0]!.chainLinks;
    };
    const plain = await links(['hand_off']);
    expect(await links(['hand_off', 'quick_sort'])).toBe(plain + 1);
  });

  it('Curtain Call: Second Wind saves the chain twice in a day', async () => {
    const saves = async (stamps: string[]) => {
      const w = await ronjaWorld(stamps);
      const p = w.state.players[0]!;
      const qs = parcels(w, 3);
      handOver(w, qs[0]!, 600);
      let n = 0;
      for (const q of qs.slice(1)) {
        p.chainEnds = w.state.tick - 2; // just run out
        const before = p.chainLinks;
        handOver(w, q, 600);
        if (p.chainLinks > before) n++;
      }
      return n;
    };
    expect(await saves(['second_wind'])).toBe(1);
    expect(await saves(['second_wind', 'encore'])).toBe(2);
  });
});

// ---- In the world: Moving Day ----
const DOZER5 = ['bruno_sub_b', 'shoulder_charge', 'iron_grip', 'sturdy_boots', 'warm_hands', 'big_mail_bonus'];
async function bruno(stamps: string[]): Promise<World> {
  const run = { ...newRun(11, { slots: true }, 'bruno'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'bruno', stamps: ['bruno_signature', ...stamps], skills: [], gear: [] });
  w.state.players[0]!.drafts = [];
  const [x, y, z] = w.level.spawn;
  teleportPlayer(w, 0, { x: x + 20, y: y + CAPSULE_CENTER_Y + 0.05, z: z + 20 }); w.state.players[0]!.facing = 0;
  for (let i = 0; i < 0.5 * TICK_RATE; i++) tickAs(w, 0);
  return w;
}

describe('M23d in the world: Moving Day', () => {
  it('a Ram that stops within 4 m of the door delivers a large parcel, without rank III', async () => {
    const large = parcelDefs.find((d) => d.size === 'large' && !d.traits.some((t) => ['fragile', 'secret', 'alive', 'hot', 'cold', 'urgent'].includes(t)))!.id;
    const delivered = async (stamps: string[], defId = large) => {
      const w = await bruno(stamps);
      const p = w.state.players[0]!;
      const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo')!;
      q.defId = defId; q.holder = 0; q.withSender = false; q.condition = 1; q.temperature = 0.5;
      delete w.state.plan.parcels[q.uid]!.due;
      w.state.parcels.filter((x) => x !== q && x.recipientId === q.recipientId).forEach((x) => { x.recipientId = 'halla_post'; });
      // The door 9.3 m ahead: a 6 m Ram stops about 3 m short, inside Moving Day's 4 m and outside the usual 2.5 m.
      w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [p.pos.x, p.pos.y - CAPSULE_CENTER_Y, p.pos.z + 9.3] as [number, number, number], yaw: 0 } : n)) };
      p.facing = 0; p.charge = 1;
      tickAs(w, 0, { buttons: Button.SEND });
      for (let i = 0; i < Math.round(0.6 * TICK_RATE); i++) tickAs(w, 0);
      return w.state.deliveries.some((x) => x.parcelUid === q.uid);
    };
    expect(await delivered(DOZER5)).toBe(false);
    expect(await delivered([...DOZER5, 'removals_van'])).toBe(true);
    // Only large and two-person mail.
    expect(await delivered([...DOZER5, 'removals_van'], parcelDefs.find((d) => light(d.id))!.id)).toBe(false);
  });
});
