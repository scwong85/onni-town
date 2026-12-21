/**
 * M23b (docs/plans/M23b-ronja.md): Ronja's subclasses. Rush stamps one parcel at a time Express with Send: it keeps
 * half the time it had left (or is due in 40 s), and on time it gets +1 star and adds 2 links; she carries 1 in the
 * satchel and makes no street runs. Rank II keeps the chain open twice as long, rank III makes every delivery Express
 * at ×2.0.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { dayFraction } from '../src/sim/day';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { isDormant, roundPerks, roundPool, subclassOf } from '../src/sim/stamps';
import { chainWindowOf, createWorld, EXPRESS, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const RUSH = ['ronja_sub_a', 'rounds', 'quick_sort', 'momentum'];
const RUSH5 = [...RUSH, 'encore', 'gold_standard'];
const RUSH7 = [...RUSH5, 'second_wind', 'rush_slot'];

async function ronjaWorld(stamps: string[]): Promise<World> {
  const run = { ...newRun(15, { slots: true }, 'ronja'), day: 3, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'ronja', stamps, skills: [], gear: [] });
  w.state.players[0]!.drafts = [];
  return w;
}
const placeAt = (w: World, npcId: string, dx: number, dz: number) => {
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === npcId ? { ...n, pos: [x + dx, 0, z + dz] as [number, number, number], yaw: 0 } : n)) };
};
const stand = (w: World) => {
  const [x, , z] = w.level.spawn;
  teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z }); w.state.players[0]!.facing = Math.PI; tickAs(w, 0); tickAs(w, 0);
};
const light = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && !d.traits.some((t) => ['heavy', 'fragile', 'secret', 'alive', 'hot', 'cold', 'urgent'].includes(t)); };
/** `n` light parcels for different townsfolk, with no due time of their own; `condition` sets their base stars. */
const parcels = (w: World, n: number, condition = 1) => {
  const def = parcelDefs.find((d) => light(d.id))!.id;
  const seen = new Set<string>();
  const out = w.state.parcels.filter((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && q.recipientId !== 'halla_post' && !seen.has(q.recipientId) && seen.add(q.recipientId)).slice(0, n);
  for (const q of out) { q.defId = def; q.withSender = false; q.condition = condition; q.temperature = 0.5; delete w.state.plan.parcels[q.uid]!.due; }
  return out;
};
const now = (w: World) => dayFraction(w.state.tick, w.state.day.dayLength);
const send = (w: World) => { tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0); };
/** Hand `q` over to its recipient, a step ahead, and return the delivery record. */
const handOver = (w: World, q: { holder: number | null; recipientId: string; uid: number }) => {
  q.holder = 0;
  placeAt(w, q.recipientId, 0, -1.2);
  tickAs(w, 0, { buttons: Button.INTERACT }); tickAs(w, 0);
  const rec = w.state.deliveries.find((d) => d.parcelUid === q.uid);
  expect(rec).toBeTruthy();
  w.state.players[0]!.scene = null;
  return rec!;
};

describe('M23b Rush: the ranks and the restriction', () => {
  it('rank I brings the ticket, a pouch slot and due-mail chain time; the satchel holds 1 and there are no street runs', () => {
    const k = roundPerks('ronja', RUSH, []);
    expect([k.express, k.pouch, k.dueChain, k.satchel, k.streetRun]).toEqual([1, 2, 2, 1, 0]);
    const gen = roundPerks('ronja', RUSH.slice(1), []);
    expect([gen.express, gen.satchel, gen.streetRun]).toEqual([0, 3, 1]); // the signature's 2, and Postmistress
    expect(roundPerks('ronja', RUSH5, []).expressRefill).toBe(1);
    expect(roundPerks('ronja', RUSH7, []).expressAll).toBe(1);
  });
});

describe('M23b Rush: the Express ticket', () => {
  it('Send stamps the parcel in her hands: due in 40 s without a time of its own, or half of what was left', async () => {
    const w = await ronjaWorld(RUSH);
    const [a, b] = parcels(w, 2);
    stand(w);
    a!.holder = 0;
    send(w);
    expect(a!.expressDue! - now(w)).toBeCloseTo(EXPRESS.fresh / w.state.day.dayLength, 2);
    expect(w.state.events.some((e) => e.type === 'express')).toBe(true);
    // The ticket moves: a parcel with 60 s left keeps 30, and the first goes back to no due time.
    a!.holder = null; a!.bag = true; a!.petOf = 0; b!.holder = 0;
    w.state.plan.parcels[b!.uid]!.due = now(w) + 60 / w.state.day.dayLength;
    send(w);
    expect(a!.expressDue).toBeUndefined();
    expect((b!.expressDue! - now(w)) * w.state.day.dayLength).toBeCloseTo(30, 0);
  });

  it('Send does nothing for a generalist', async () => {
    const w = await ronjaWorld(RUSH.slice(1));
    const [a] = parcels(w, 1);
    stand(w);
    a!.holder = 0;
    send(w);
    expect(a!.expressDue).toBeUndefined();
  });

  it('on time it gets +1 star and starts the chain at 2 links; late it is spent with no bonus', async () => {
    const w = await ronjaWorld(RUSH);
    const [a, b, c] = parcels(w, 3, 0.3); // one star each, plain
    stand(w);
    const plain = handOver(w, c!);
    expect([plain.stars, plain.streak, plain.express]).toEqual([1, 0, undefined]);
    w.state.players[0]!.chainEnds = -1; w.state.players[0]!.chainLinks = 0;
    a!.holder = 0; send(w);
    const rec = handOver(w, a!);
    expect([rec.stars, rec.streak, rec.express]).toEqual([2, 1, true]);
    // Late: the ticket is spent and the usual late rule applies.
    b!.holder = 0; send(w);
    b!.expressDue = now(w) - 0.01;
    const late = handOver(w, b!);
    expect([late.express, late.late]).toEqual([undefined, true]);
  });

  it('rank II: an Express delivery keeps the chain open twice as long', async () => {
    const w = await ronjaWorld(RUSH5);
    const [a] = parcels(w, 1);
    stand(w);
    a!.holder = 0; send(w);
    handOver(w, a!);
    const p = w.state.players[0]!;
    expect(p.chainWindow).toBeCloseTo((chainWindowOf(w.state, p) + 2) * 2, 5); // on time, so with rank I's 2 s
  });

  it('rank III: at chain ×2.0 every delivery that isn\'t late is Express', async () => {
    const w = await ronjaWorld(RUSH7);
    const [a] = parcels(w, 1, 0.3);
    stand(w);
    const p = w.state.players[0]!;
    p.chainLinks = 5; p.chainEnds = w.state.tick + 10 * TICK_RATE;
    const rec = handOver(w, a!);
    expect([rec.express, rec.stars, rec.streak]).toEqual([true, 2, 7]);
  });

  it('Photo Finish adds two stars in the last 5 s; Stopwatch warms mail beaten by 30 s', async () => {
    const w = await ronjaWorld([...RUSH, 'photo_finish', 'stopwatch']);
    const [a, b] = parcels(w, 2, 0.3);
    stand(w);
    a!.holder = 0; send(w);
    a!.expressDue = now(w) + 3 / w.state.day.dayLength;
    expect(handOver(w, a!).stars).toBe(3);
    // Stopwatch: due in 2 minutes, delivered now; compared with the same delivery without the Stamp.
    w.state.plan.parcels[b!.uid]!.due = now(w) + 120 / w.state.day.dayLength;
    const warm = handOver(w, b!).warmth;
    const w2 = await ronjaWorld([...RUSH, 'photo_finish']);
    const [, b2] = parcels(w2, 2, 0.3);
    stand(w2);
    w2.state.plan.parcels[b2!.uid]!.due = now(w2) + 120 / w2.state.day.dayLength;
    expect(warm - handOver(w2, b2!).warmth).toBeGreaterThan(0); // +1, times the day card's Warmth
  });

  it('Make Way: walkers don\'t block her while she carries an Express parcel', async () => {
    const w = await ronjaWorld([...RUSH, 'make_way']);
    expect(roundPerks('ronja', [...RUSH, 'make_way'], []).makeWay).toBe(1);
    const [a] = parcels(w, 1);
    stand(w);
    a!.holder = 0; send(w);
    expect(a!.expressDue).toBeDefined();
  });

  it('the Express time reaches guests', () => {
    const base = { holder: null, holder2: null, delivered: false, flying: false, pet: false, cart: false, withSender: false, condition: 1, temperature: 0.5, pos: { x: 0, y: 0, z: 0 } };
    const snap: Snapshot = { tick: 5, day: 1, ended: false, pets: [], players: [], parcels: [{ uid: 3, ...base, expressDue: 0.4321 }, { uid: 4, ...base }] };
    const back = decodeSnapshot(encodeSnapshot(snap));
    expect(back.parcels[0]!.expressDue).toBeCloseTo(0.4321, 4);
    expect(back.parcels[1]!.expressDue).toBeUndefined();
  });
});

const POSTBAG = ['ronja_sub_b', 'pigeonholes', 'envelope_folding', 'bulk_rate'];
const POSTBAG5 = [...POSTBAG, 'round_robin', 'registered_post'];
const POSTBAG7 = [...POSTBAG5, 'signature_required', 'letterbox_spree'];
/** Carry these: the first in hand, the rest in the satchel. */
const carry = (w: World, qs: { holder: number | null; bag?: boolean; petOf?: number; takenAt?: number }[]) => {
  qs.forEach((q, i) => { if (i === 0) q.holder = 0; else { q.bag = true; q.petOf = 0; q.takenAt = w.state.tick + i; } });
};

describe('M23b Postbag: the ranks and the restriction', () => {
  it('rank I brings the Route (4), 2 more in the satchel and the run heal; no chain; ranks II and III', () => {
    const k = roundPerks('ronja', POSTBAG, []);
    expect([k.route, k.noChain, k.runHeal, k.bagWeight]).toEqual([4, 1, 1, 0]);
    expect(k.satchel).toBe(roundPerks('ronja', POSTBAG.slice(1), []).satchel + 1); // +2, less the generalist's Postmistress
    const k5 = roundPerks('ronja', POSTBAG5, []);
    expect([k5.slotPair, k5.postSlot]).toEqual([1, 6]);
    const k7 = roundPerks('ronja', POSTBAG7, []);
    expect([k7.route, k7.routeDouble]).toEqual([6, 1]);
  });

  it('chain Stamps are dormant for her, and never offered', () => {
    const sub = subclassOf(POSTBAG)!;
    expect(['brass_bell', 'overtime', 'express_bag'].map((id) => isDormant(id, sub))).toEqual([true, true, true]);
    expect(isDormant('pigeonholes', sub)).toBe(false);
    const pool = roundPool('ronja', [], roundPerks('ronja', POSTBAG, [])).map((d) => d.id);
    expect(pool).not.toContain('express_bag');
    expect(pool).toContain('pigeonholes');
    expect(roundPool('ronja', [], roundPerks('ronja', RUSH, [])).map((d) => d.id)).toContain('express_bag');
    // Brass Bell adds nothing to a Postbag's chain (she has none).
    expect(roundPerks('ronja', [...POSTBAG, 'brass_bell'], []).chainSecs).toBe(roundPerks('ronja', POSTBAG, []).chainSecs);
  });
});

describe('M23b Postbag: the Route', () => {
  it('Send marks what she carries, nearest recipient first', async () => {
    const w = await ronjaWorld(POSTBAG);
    const [a, b, c] = parcels(w, 3);
    placeAt(w, a!.recipientId, 0, -20); placeAt(w, b!.recipientId, 0, -6); placeAt(w, c!.recipientId, 0, -12);
    stand(w);
    carry(w, [a!, b!, c!]);
    send(w);
    expect([b!.route, c!.route, a!.route]).toEqual([1, 2, 3]);
    const p = w.state.players[0]!;
    expect([p.routeNext, p.routeLen]).toEqual([1, 3]);
    expect(w.state.events.some((e) => e.type === 'route' && e.phase === 'marked')).toBe(true);
  });

  it('one parcel makes no Route, and a generalist has none', async () => {
    const w = await ronjaWorld(POSTBAG);
    const [a] = parcels(w, 1);
    stand(w); carry(w, [a!]); send(w);
    expect(a!.route).toBeUndefined();
    const g = await ronjaWorld(POSTBAG.slice(1));
    const [x, y] = parcels(g, 2);
    stand(g); carry(g, [x!, y!]); send(g);
    expect(x!.route).toBeUndefined();
  });

  it('in order: +1 Warmth each, the last +2 stars, and no chain at all', async () => {
    const w = await ronjaWorld(POSTBAG);
    const [a, b] = parcels(w, 2, 0.3); // one star each, plain
    placeAt(w, a!.recipientId, 0, -6); placeAt(w, b!.recipientId, 0, -12);
    stand(w); carry(w, [a!, b!]); send(w);
    const first = handOver(w, a!);
    expect([first.route, first.stars, first.streak]).toEqual([1, 1, 0]);
    b!.bag = false;
    const last = handOver(w, b!);
    expect([last.route, last.stars, last.streak]).toEqual([2, 3, 0]);
    const p = w.state.players[0]!;
    expect([p.routeNext, p.chainEnds]).toEqual([0, -1]);
    expect(w.state.events.some((e) => e.type === 'route' && e.phase === 'done')).toBe(true);
  });

  it('out of order breaks the Route: the numbers clear, with no bonus', async () => {
    const w = await ronjaWorld(POSTBAG);
    const [a, b, c] = parcels(w, 3, 0.3);
    placeAt(w, a!.recipientId, 0, -6); placeAt(w, b!.recipientId, 0, -12); placeAt(w, c!.recipientId, 0, -18);
    stand(w); carry(w, [a!, b!, c!]); send(w);
    a!.holder = null; a!.bag = true; a!.petOf = 0; b!.bag = false;
    const rec = handOver(w, b!);
    expect([rec.route, rec.stars]).toEqual([undefined, 1]);
    expect([a!.route, c!.route, w.state.players[0]!.routeNext]).toEqual([undefined, undefined, 0]);
    expect(w.state.events.some((e) => e.type === 'route' && e.phase === 'broken')).toBe(true);
  });

  it('rank III: a finished Route of 6 doubles the next Route\'s tips', async () => {
    const w = await ronjaWorld(POSTBAG7);
    // The day starts with only a few parcels: copies make up six (some for the same people).
    const seed = parcels(w, 3);
    const copies = (n: number) => Array.from({ length: n }, (_, i) => {
      const from = seed[i % seed.length]!, uid = Math.max(...w.state.parcels.map((q) => q.uid)) + 1;
      const q = { ...from, uid, delivered: false, holder: null, bag: false, petOf: -1, pos: { ...from.pos }, vel: { ...from.vel } };
      w.state.plan.parcels[uid] = { ...w.state.plan.parcels[from.uid]! };
      w.state.parcels.push(q);
      return q;
    });
    const qs = [...seed, ...copies(3)];
    stand(w); carry(w, qs); send(w);
    const p = w.state.players[0]!;
    expect(p.routeLen).toBe(6);
    for (const q of [...qs].sort((x, y) => x.route! - y.route!)) { q.bag = false; handOver(w, q); }
    expect(p.routeDoubleNext).toBe(true);
    const [x, y] = copies(2);
    stand(w); carry(w, [x!, y!]); send(w);
    expect([p.routeMul, p.routeDoubleNext]).toEqual([2, false]);
  });

  it('Sorting Office: the sender hands over the rest of their waiting mail', async () => {
    const w = await ronjaWorld([...POSTBAG, 'sorting_office']);
    const [a, b] = parcels(w, 2);
    stand(w);
    const p = w.state.players[0]!;
    for (const q of [a!, b!]) { q.withSender = true; q.holder = null; w.state.plan.parcels[q.uid]!.senderId = 'onni'; q.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z - 0.6 }; }
    tickAs(w, 0, { buttons: Button.INTERACT }); tickAs(w, 0);
    const took = [a!, b!].filter((q) => q.holder === 0), bagged = [a!, b!].filter((q) => q.bag && q.petOf === 0);
    expect([took.length, bagged.length]).toEqual([1, 1]);
  });

  it('a Route\'s stops reach guests', () => {
    const base = { holder: null, holder2: null, delivered: false, flying: false, pet: false, cart: false, withSender: false, condition: 1, temperature: 0.5, pos: { x: 0, y: 0, z: 0 } };
    const snap: Snapshot = { tick: 5, day: 1, ended: false, pets: [], players: [], parcels: [{ uid: 3, ...base, route: 5, routeOf: 2 }, { uid: 4, ...base }] };
    const back = decodeSnapshot(encodeSnapshot(snap));
    expect([back.parcels[0]!.route, back.parcels[0]!.routeOf, back.parcels[1]!.route]).toEqual([5, 2, undefined]);
  });
});
