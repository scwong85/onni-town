import { beforeAll, describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../src/save/types';
import { migrate } from '../src/save/migrate';
import { freshSave } from '../src/save/save';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planBoxes, planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { initPhysics, CAPSULE_CENTER_Y } from '../src/sim/physics';
import { scoreDelivery } from '../src/sim/parcels';
import {
  answerEvent, buy, dayOutcome, daySeed, eventChoices, newRun, openShop, PRICES, ROUND, roundDay, roundPlanOptions, settleDay, type RunState,
} from '../src/sim/round';
import { getStampDef } from '../src/sim/stamps';
import { BEACHES, eventFor, happeningsOn, planHappenings, POCKETS, SEAL, SHIFT, SNACK_PRICE, TREASURE_COINS, type HappeningId } from '../src/sim/surprises';
import { bottleStories, findsLying, nearestFind } from '../src/sim/finds';
import { createWorld, openShops, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const wait = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const press = (w: World, bit: number, target?: number) => { tickAs(w, 0, { buttons: bit, ...(target !== undefined ? { target } : {}) }); tickAs(w, 0); };
const runAt = (day: number, seed = 11): RunState => ({ ...newRun(seed, { slots: true }), day, dawnPick: undefined });

async function dayWorld(run: RunState, edit?: (w: World) => void, snacks: string[] = []): Promise<World> {
  const plan = planDay(roundPlanOptions(run));
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear, snacks });
  edit?.(w);
  return w;
}
/** A day whose only happening is `id`, a moment after dawn. */
const withHappening = (run: RunState, id: HappeningId) => dayWorld(run, (w) => {
  const planned = planHappenings(daySeed(run), 5, w.level.spots).find((h) => h.id === id);
  const spot = id === 'bottle' ? BEACHES[0]! : w.level.spots[2]!;
  const base = planned ?? { id, at: 0 };
  const bottle = id === 'bottle' ? { parcel: { defId: 'bottle_message', recipientId: 'halla_post', spawn: spot, tier: 3, surprise: 'bottle' as const, story: 1, streamed: true } } : {};
  w.state.plan.surprises = { happenings: [{ ...base, id, at: 0.005, spot: [...spot] as [number, number, number], ...bottle }] };
});
const coinsFor = (w: World, why?: string) => w.state.events.filter((e) => e.type === 'coins' && (!why || e.why === why)).reduce((a, e) => a + (e.type === 'coins' ? e.coins : 0), 0);
const standOn = (w: World, p: { x: number; y: number; z: number }) => { teleportPlayer(w, 0, { x: p.x, y: p.y + CAPSULE_CENTER_Y + 0.05, z: p.z }); tickAs(w, 0); tickAs(w, 0); };

describe('M17b: planning the surprises', () => {
  it('a gold seal on days 2–4 only, arriving at 30–50% of the day, tier 4, due in a minute; seeded', () => {
    for (let day = 1; day <= 5; day++) {
      const run = runAt(day);
      const a = planDay(roundPlanOptions(run)), b = planDay(roundPlanOptions(run));
      expect(a.surprises).toEqual(b.surprises);
      const seal = a.surprises?.seal;
      if (day >= 2 && day <= 4) {
        expect(seal).toBeDefined();
        expect(seal!.at).toBeGreaterThanOrEqual(SEAL.from);
        expect(seal!.at).toBeLessThanOrEqual(SEAL.to);
        expect(seal!.parcel).toMatchObject({ surprise: 'seal', tier: 4, dueIn: 60 });
        expect(getParcelDef(seal!.parcel.defId).traits.length).toBeGreaterThan(0);
      } else expect(seal).toBeUndefined();
    }
  });

  it('happenings: 1 a day on days 1–2, 2 on days 3–5, different ones, between 15% and 75% of the day, seeded', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      for (let day = 1; day <= 5; day++) {
        const plan = planDay(roundPlanOptions(runAt(day, seed)));
        const hs = plan.surprises!.happenings;
        expect(hs).toHaveLength(happeningsOn(day));
        expect(new Set(hs.map((h) => h.id)).size).toBe(hs.length);
        for (const h of hs) {
          seen.add(h.id);
          expect(h.at).toBeGreaterThanOrEqual(0.15);
          expect(h.at).toBeLessThanOrEqual(0.75);
          if (h.id === 'postbox' || h.id === 'mailbag' || h.id === 'bottle') expect(h.spot).toBeDefined();
          if (h.id === 'bottle') expect(h.parcel).toMatchObject({ defId: 'bottle_message', tier: 3, surprise: 'bottle' });
        }
        if (hs.length === 2) expect(hs[0]!.at).toBeLessThan(hs[1]!.at);
      }
    }
    expect(seen.size).toBe(6);
    expect(happeningsOn(1)).toBe(1);
    expect(happeningsOn(3)).toBe(2);
  });

  it('the endless days have no surprises', () => {
    expect(planDay({ seed: 3, players: 1 }).surprises).toBeUndefined();
  });
});

describe('M17b: the gold seal', () => {
  const sealDay = async () => dayWorld(runAt(2), (w) => { w.state.plan.surprises!.seal!.at = 0.005; w.state.plan.surprises!.happenings = []; });

  it('arrives with a sender, due a minute later; 2+ stars opens an offer of three rares', async () => {
    const w = await sealDay();
    wait(w, 2);
    const uid = w.state.parcels.findIndex((q) => q.surprise === 'seal');
    expect(uid).toBeGreaterThanOrEqual(0);
    const planned = w.state.plan.parcels[uid]!;
    expect(planned.due! * ROUND.dayLength - w.state.tick / TICK_RATE).toBeGreaterThan(55);
    expect(planned.due! * ROUND.dayLength - w.state.tick / TICK_RATE).toBeLessThanOrEqual(61);
    expect(w.state.parcels[uid]!.withSender).toBe(true);
    expect(botDeliver(w, 0, uid)).toBe(true);
    const offer = w.state.players[0]!.drafts.at(-1)!;
    expect(offer.offers).toHaveLength(3);
    expect(offer.offers.every((id) => getStampDef(id).rarity === 'rare')).toBe(true);
  });

  it('one star opens nothing; left at sunset it is not late mail', async () => {
    const w = await sealDay();
    wait(w, 2);
    const seal = w.state.parcels.find((q) => q.surprise === 'seal')!;
    seal.condition = 0.3;
    const before = w.state.players[0]!.drafts.length;
    expect(botDeliver(w, 0, seal.uid)).toBe(true);
    expect(w.state.deliveries.at(-1)!.stars).toBe(1);
    expect(w.state.players[0]!.drafts.length).toBe(before);
    const w2 = await sealDay();
    wait(w2, 2);
    expect(w2.state.parcels.some((q) => q.surprise === 'seal')).toBe(true);
    expect(dayOutcome(w2.state).leftover).toHaveLength(w2.state.parcels.filter((q) => !q.delivered && !q.surprise).length);
  });
});

describe('M17b: happenings', () => {
  it('rainbow: +1 star for 40 s, with a banner event', async () => {
    const w = await withHappening(runAt(1), 'rainbow');
    wait(w, 2);
    expect(w.state.events.some((e) => e.type === 'happening' && e.id === 'rainbow' && e.phase === 'start')).toBe(true);
    expect(w.state.surprise.live.map((h) => h.id)).toEqual(['rainbow']);
    const q = w.state.parcels.find((x) => !x.delivered && !getParcelDef(x.defId).traits.some((t) => t === 'hot' || t === 'cold'))!;
    q.condition = 0.6;
    expect(scoreDelivery({ condition: 0.6 })).toBe(2);
    expect(botDeliver(w, 0, q.uid)).toBe(true);
    expect(w.state.deliveries.at(-1)!.stars).toBe(3);
    wait(w, 40);
    expect(w.state.surprise.live).toHaveLength(0);
    expect(w.state.events.some((e) => e.type === 'happening' && e.id === 'rainbow' && e.phase === 'end')).toBe(true);
  });

  it('downpour: hot parcels cool twice as fast', async () => {
    const drift = async (rain: boolean) => {
      const w = rain ? await withHappening(runAt(1), 'downpour') : await dayWorld(runAt(1), (x) => { x.state.plan.surprises = { happenings: [] }; });
      wait(w, 1);
      const q = w.state.parcels[0]!;
      q.defId = 'soup';
      q.temperature = 1;
      wait(w, 5);
      return 1 - q.temperature;
    };
    const dry = await drift(false), wet = await drift(true);
    expect(dry).toBeGreaterThan(0);
    expect(wet / dry).toBeGreaterThan(1.8);
    expect(wet / dry).toBeLessThan(2.1);
  });

  it('lucky postbox: walk into it and the next Stamp offer is all rares', async () => {
    const w = await withHappening(runAt(1), 'postbox');
    wait(w, 2);
    const h = w.state.surprise.live[0]!;
    expect(h.spot).toBeDefined();
    standOn(w, h.spot!);
    const p = w.state.players[0]!;
    expect(p.lucky).toBe(true);
    expect(w.state.surprise.live).toHaveLength(0);
    // The third delivery opens the next offer.
    for (let i = 0; i < 3; i++) {
      const q = w.state.parcels.find((x) => !x.delivered && x.holder === null)!;
      botDeliver(w, 0, q.uid);
      if (i < 2) wait(w, 1);
    }
    expect(w.state.deliveries.length).toBe(3);
    expect(p.drafts[0]!.offers.every((id) => getStampDef(id).rarity === 'rare')).toBe(true);
    expect(p.lucky).toBe(false);
  });

  it('gull heist: a waiting parcel goes up nearby; fetched in time it pays 15, else it goes back to its sender', async () => {
    const w = await withHappening(runAt(1), 'gulls');
    wait(w, 2);
    const h = w.state.surprise.live[0]!;
    const q = w.state.parcels.find((x) => x.uid === h.uid)!;
    expect(q.withSender).toBe(false);
    expect(Math.hypot(q.pos.x - q.spawn.x, q.pos.z - q.spawn.z)).toBeGreaterThan(2);
    standOn(w, { ...q.pos, z: q.pos.z + 0.5 });
    press(w, Button.INTERACT);
    expect(q.holder).toBe(0);
    expect(coinsFor(w, 'heist')).toBe(15);
    expect(w.state.surprise.live).toHaveLength(0);

    const w2 = await withHappening(runAt(1), 'gulls');
    wait(w2, 2);
    const q2 = w2.state.parcels.find((x) => x.uid === w2.state.surprise.live[0]!.uid)!;
    wait(w2, 31);
    expect(q2.pos).toEqual(q2.spawn);
    expect(q2.withSender).toBe(true);
    expect(w2.state.events.some((e) => e.type === 'happening' && e.id === 'gulls' && e.missed)).toBe(true);
    expect(coinsFor(w2)).toBe(0);
  });

  it('mailbag burst: 3 coins a letter, 10 more for all six, and the day counts them', async () => {
    const w = await withHappening(runAt(1), 'mailbag');
    wait(w, 2);
    const h = w.state.surprise.live[0]!;
    expect(h.letters).toHaveLength(6);
    for (const l of [...h.letters!]) standOn(w, l);
    expect(coinsFor(w, 'letter')).toBe(18);
    expect(coinsFor(w, 'letters')).toBe(10);
    expect(w.state.surprise.live).toHaveLength(0);
    expect(dayOutcome(w.state).coins).toBe(28);
  });

  it('message in a bottle: a tier-3 parcel washes up on the beach; never late mail', async () => {
    const w = await withHappening(runAt(1), 'bottle');
    wait(w, 2);
    const q = w.state.parcels.find((x) => x.defId === 'bottle_message')!;
    expect(q).toBeDefined();
    expect(q.surprise).toBe('bottle');
    expect([q.pos.x, q.pos.y, q.pos.z]).toEqual(BEACHES[0]);
    expect(w.state.plan.parcels[q.uid]).toMatchObject({ tier: 3, story: 1 });
    expect(dayOutcome(w.state).leftover.some((l) => l.defId === 'bottle_message')).toBe(false);
  });
});

describe('M29 step 6: surprises with a place', () => {
  it('a bottle lying on the beach is a find; once picked up it is not; delivered, its story goes on the postcard', async () => {
    const w = await withHappening(runAt(1), 'bottle');
    expect(findsLying(w.state)).toEqual([]);
    wait(w, 2);
    const q = w.state.parcels.find((x) => x.defId === 'bottle_message')!;
    expect(findsLying(w.state)).toEqual([{ kind: 'bottle', pos: q.pos, uid: q.uid }]);
    const near = nearestFind(findsLying(w.state), { x: q.pos.x + 3, y: 0, z: q.pos.z + 4 });
    expect(near?.dist).toBeCloseTo(5);
    standOn(w, { ...q.pos, z: q.pos.z + 0.5 });
    press(w, Button.INTERACT);
    expect(q.holder).toBe(0);
    expect(findsLying(w.state)).toEqual([]);
    expect(bottleStories(w.state)).toEqual([]);
    expect(botDeliver(w, 0, w.state.parcels.indexOf(q))).toBe(true);
    expect(bottleStories(w.state)).toHaveLength(1);
    expect(bottleStories(w.state)[0]!.length).toBeGreaterThan(10);
  });

  it("the gull's parcel on its roof and the postbox are finds while they last", async () => {
    const g = await withHappening(runAt(1), 'gulls');
    wait(g, 2);
    const uid = g.state.surprise.live[0]!.uid;
    expect(findsLying(g.state).map((f) => [f.kind, f.uid])).toEqual([['heist', uid]]);
    const b = await withHappening(runAt(1), 'postbox');
    wait(b, 2);
    expect(findsLying(b.state).map((f) => f.kind)).toEqual(['postbox']);
    b.state.day.phase = 'results' as typeof b.state.day.phase;
    expect(findsLying(b.state)).toEqual([]);
  });
});

describe('M17b: Snacks', () => {
  it('coffee: eaten with SNACK (pocket in target), 30% faster for 30 s, gone from the pocket', async () => {
    const speed = async (coffee: boolean) => {
      const w = await dayWorld(runAt(1), (x) => { x.state.plan.surprises = { happenings: [] }; }, coffee ? ['bun', 'coffee'] : []);
      if (coffee) press(w, Button.SNACK, 1);
      for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0, { moveX: 1 });
      return { v: Math.hypot(w.state.players[0]!.vel.x, w.state.players[0]!.vel.z), p: w.state.players[0]! };
    };
    const plain = await speed(false), fast = await speed(true);
    expect(fast.v / plain.v).toBeCloseTo(1.3, 1);
    expect(fast.p.snacks).toEqual(['bun']);
    expect(fast.p.coffeeEnds).toBeGreaterThan(0);
  });

  it('bun: +1 star on the next delivery; map: all waiting mail; D-pad down with no offer eats the first pocket', async () => {
    const w = await dayWorld(runAt(1), (x) => { x.state.plan.surprises = { happenings: [] }; }, ['bun', 'map']);
    press(w, Button.SKIP);
    const p = w.state.players[0]!;
    expect(p.bun).toBe(true);
    expect(p.snacks).toEqual(['map']);
    const q = w.state.parcels.find((x) => !x.delivered && !getParcelDef(x.defId).traits.some((t) => t === 'hot' || t === 'cold'))!;
    q.condition = 0.6;
    botDeliver(w, 0, q.uid);
    expect(w.state.deliveries.at(-1)!.stars).toBe(3);
    expect(p.bun).toBe(false);
    press(w, Button.SNACK, 0);
    expect(p.mapAll).toBe(true);
    expect(p.snacks).toEqual([]);
    expect(w.state.events.filter((e) => e.type === 'snack').map((e) => e.type === 'snack' && e.snack)).toEqual(['bun', 'map']);
  });

  it('ice pack: the parcel in hand goes back to its best temperature; with nothing hot in hand it is kept', async () => {
    const w = await dayWorld(runAt(1), (x) => { x.state.plan.surprises = { happenings: [] }; }, ['icepack']);
    press(w, Button.SNACK, 0);
    expect(w.state.players[0]!.snacks).toEqual(['icepack']);
    const q = w.state.parcels[0]!;
    q.defId = 'soup';
    q.holder = 0;
    q.temperature = 0.6;
    press(w, Button.SNACK, 0);
    expect(q.temperature).toBeCloseTo(getParcelDef('soup').startTemp!, 2);
    expect(w.state.players[0]!.snacks).toEqual([]);
  });
});

describe('M17b: between days', () => {
  it('an event on about half the shop visits, never after day 1 or after the Festival; seeded', () => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      expect(eventFor(seed, 1, ROUND.days)).toBeUndefined();
      expect(eventFor(seed, ROUND.days, ROUND.days)).toBeUndefined();
      for (const day of [2, 3, 4]) {
        expect(eventFor(seed, day, ROUND.days)).toBe(eventFor(seed, day, ROUND.days));
        if (eventFor(seed, day, ROUND.days)) n++;
      }
    }
    expect(n / 600).toBeGreaterThan(0.4);
    expect(n / 600).toBeLessThan(0.6);
  });

  const atShop = (id: RunState['event'] extends infer E ? E extends { id: infer I } ? I : never : never, patch: Partial<RunState> = {}): RunState => {
    const run = { ...runAt(3), coins: 100, stamps: ['tailwind', 'tailwind'], ...patch };
    run.nextCards = ['market_rush', 'fog_morning'];
    run.card = 'market_rush';
    run.event = { id, done: false };
    return run;
  };

  it('fortune teller: 15 coins redraw tomorrow\'s cards', () => {
    const run = atShop('fortune');
    const before = run.nextCards;
    expect(answerEvent(run, 'pay')).toBe(true);
    expect(run.coins).toBe(85);
    expect(run.nextCards).not.toEqual(before);
    expect(run.card).toBe(run.nextCards![0]);
    expect(run.event).toMatchObject({ done: true });
    expect(answerEvent(run, 'pay')).toBe(false);
  });

  it('night market trades up a rarity; the collector buys at the shop price', () => {
    const m = atShop('market');
    const common = m.stamps[0]!;
    expect(getStampDef(common).rarity).toBe('common');
    expect(answerEvent(m, 'trade', common)).toBe(true);
    expect(m.stamps).toHaveLength(2);
    expect(m.stamps.filter((id) => getStampDef(id).rarity === 'uncommon')).toHaveLength(1);
    const c = atShop('collector');
    expect(answerEvent(c, 'sell', common)).toBe(true);
    expect(c.coins).toBe(100 + PRICES.common);
    expect(c.stamps).toEqual([common]);
    const none = atShop('collector', { stamps: [] });
    expect(eventChoices(none).find((x) => x.choice === 'sell')!.ok).toBe(false);
    expect(answerEvent(none, 'sell', common)).toBe(false);
  });

  it('a stray: adopt (a new pet) or feed it (a bun); the sauna bets 20; the treasure map hides a parcel tomorrow', () => {
    const a = atShop('stray');
    expect(answerEvent(a, 'adopt')).toBe(true);
    expect(a.pet).toBeDefined();
    const f = atShop('stray');
    expect(answerEvent(f, 'feed')).toBe(true);
    expect(f.snacks).toEqual(['bun']);
    const full = atShop('stray', { snacks: ['coffee', 'map'] });
    expect(eventChoices(full).find((x) => x.choice === 'feed')!.ok).toBe(false);
    const s = atShop('sauna');
    expect(answerEvent(s, 'bet')).toBe(true);
    expect([80, 120]).toContain(s.coins);
    const s2 = atShop('sauna');
    answerEvent(s2, 'bet');
    expect(s2.coins).toBe(s.coins); // seeded
    const t = atShop('treasure');
    expect(answerEvent(t, 'leave')).toBe(true);
    expect(t.treasure).toBeUndefined();
    const t2 = atShop('treasure');
    expect(answerEvent(t2, 'take')).toBe(true);
    expect(roundDay(t2).treasure).toBe(true);
    const plan = planDay(roundPlanOptions(t2));
    expect(plan.parcels.find((q) => q.surprise === 'treasure')).toMatchObject({ defId: 'treasure_chest', tier: 4, bonus: TREASURE_COINS });
  });

  it('buried treasure pays its coins on delivery, and settling the day clears the map', async () => {
    const run = { ...runAt(2), treasure: true };
    const w = await dayWorld(run);
    const q = w.state.parcels.find((x) => x.surprise === 'treasure')!;
    expect(botDeliver(w, 0, q.uid)).toBe(true);
    expect(coinsFor(w, 'treasure')).toBe(TREASURE_COINS);
    settleDay(run, dayOutcome(w.state));
    expect(run.treasure).toBeUndefined();
  });

  it('the shop sells one Snack for 25; two pockets at most; opening the shop may draw an event', () => {
    const run = { ...runAt(3), coins: 200 };
    const shop = openShop(run);
    const i = shop.stock.findIndex((x) => x.kind === 'snack');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(shop.stock[i]!.price).toBe(SNACK_PRICE);
    run.snacks = ['coffee', 'bun'];
    expect(buy(run, i)).toBe(false);
    run.snacks = ['coffee'];
    expect(buy(run, i)).toBe(true);
    expect(run.snacks).toHaveLength(POCKETS);
    expect(run.event?.id).toBe(eventFor(run.seed, 2, ROUND.days, run.nextCards ? [] : ['fortune']));
  });
});

describe('M17b: save v7', () => {
  it('a v6 save with a run gains empty pockets; a v7 run keeps its Snacks, event and treasure', () => {
    const { snacks: _s, ...oldRun } = runAt(2);
    const v6 = { ...freshSave(), version: 6, run: oldRun };
    const m = migrate(JSON.parse(JSON.stringify(v6)));
    expect(m.version).toBe(SAVE_VERSION);
    expect(m.run?.snacks).toEqual([]);
    const v7 = { ...freshSave(), run: { ...runAt(3), snacks: ['bun', 'nope', 'map', 'coffee'], event: { id: 'sauna', done: true, result: 'You won 20 coins!' }, treasure: true } };
    const m2 = migrate(JSON.parse(JSON.stringify(v7)));
    expect(m2.run?.snacks).toEqual(['bun', 'map']);
    expect(m2.run?.event).toEqual({ id: 'sauna', done: true, result: 'You won 20 coins!' });
    expect(m2.run?.treasure).toBe(true);
    const bad = migrate(JSON.parse(JSON.stringify({ ...v7, run: { ...v7.run, event: { id: 'dragon', done: false } } })));
    expect(bad.run?.event).toBeUndefined();
  });
});

describe('play test after M17a', () => {
  it('rounds are five minutes; targets scale with them', () => {
    expect(ROUND.dayLength).toBe(300);
    expect(roundDay(runAt(1)).target).toBe(16); // M30: a star goal
  });

  it('holding a light parcel, Interact by a heavy one puts the light one in the satchel or on a pet and picks the heavy one up', async () => {
    const w = await dayWorld(runAt(1), (x) => { x.state.plan.surprises = { happenings: [] }; });
    const p = w.state.players[0]!;
    p.perks.satchel = Math.max(1, p.perks.satchel);
    const flat = w.state.parcels.filter((q) => q.pos.y < 0.5); // on the ground (a seed's first mail can wait on a terrace)
    const [light, heavy] = [flat[0]!, flat[1]!];
    light.defId = 'yarn'; light.holder = 0; light.withSender = false;
    heavy.defId = 'toolbox'; heavy.withSender = false;
    standOn(w, { ...heavy.pos, z: heavy.pos.z + 0.4 });
    press(w, Button.INTERACT);
    expect(heavy.holder).toBe(0);
    expect(light.holder).toBeNull();
    expect(light.bag || light.pet).toBe(true);
    expect(light.petOf).toBe(0);
  });

  it('no shop stalls in town on round days (the shop is between days)', () => {
    const round = planDay(roundPlanOptions(runAt(1)));
    expect(round.round).toBeDefined();
    const endless = planDay({ seed: 1, players: 1 });
    expect(planBoxes(round).length).toBeLessThan(planBoxes({ ...round, round: undefined }).length);
    expect(openShops(round)).toEqual([]);
    expect(openShops(endless).length).toBeGreaterThan(0);
  });
});

describe('M25 A6: the weather shift', () => {
  const lvl = (day: number, ascension: number): RunState => ({ ...runAt(day), ascension });
  it('is planned once a day from A6 only, seeded, and is not in the ordinary draw', () => {
    expect(planDay(roundPlanOptions(lvl(2, 5))).surprises?.shift).toBeUndefined();
    for (let day = 1; day <= 5; day++) {
      const a = planDay(roundPlanOptions(lvl(day, 6))).surprises?.shift, b = planDay(roundPlanOptions(lvl(day, 6))).surprises?.shift;
      expect(a).toEqual(b);
      expect(['heatwave', 'coldsnap']).toContain(a!.id);
      expect(a!.at).toBeGreaterThanOrEqual(SHIFT.from);
      expect(a!.at).toBeLessThanOrEqual(SHIFT.to);
      for (const h of planHappenings(11, day, [[0, 0, 0]])) expect(['heatwave', 'coldsnap']).not.toContain(h.id);
    }
  });
  it('warns 30 s ahead, then a cold snap cools a hot parcel twice as fast', async () => {
    const run = lvl(2, 6);
    const w = await dayWorld(run);
    const shift = w.state.plan.surprises!.shift!;
    w.state.plan.surprises = { happenings: [], shift: { id: 'coldsnap', at: 0.2 } };
    expect(shift).toBeDefined();
    let warnTick = -1, startTick = -1;
    for (let i = 0; i < Math.round(0.3 * w.state.day.dayLength * TICK_RATE); i++) {
      tickAs(w, 0);
      for (const e of w.state.events) if (e.type === 'happening') { if (e.phase === 'warn' && warnTick < 0) warnTick = e.tick; if (e.phase === 'start' && startTick < 0) startTick = e.tick; }
    }
    expect(warnTick).toBeGreaterThan(0);
    expect(startTick - warnTick).toBeGreaterThanOrEqual(Math.round((SHIFT.warnSecs - 1) * TICK_RATE));
  });
  it('a cold snap doubles the drift of hot parcels, and leaves cold ones alone', async () => {
    const drop = async (live: boolean) => {
      const w = await dayWorld(lvl(2, 6));
      w.state.plan.surprises = { happenings: [] };
      // M33: which types a seed draws shifts when content grows: make sure there is one hot and one cold parcel to watch.
      w.state.parcels[0]!.defId = parcelDefs.find((d) => d.traits.includes('hot'))!.id;
      w.state.parcels[1]!.defId = parcelDefs.find((d) => d.traits.includes('cold'))!.id;
      for (const q of w.state.parcels.slice(0, 2)) { q.withSender = false; q.holder = null; }
      w.state.parcels[0]!.temperature = 1; w.state.parcels[1]!.temperature = 0;
      if (live) w.state.surprise.live.push({ id: 'coldsnap', start: 0, end: 1e9 });
      const hot = w.state.parcels.filter((q) => getParcelDef(q.defId).traits.includes('hot'));
      const cold = w.state.parcels.filter((q) => getParcelDef(q.defId).traits.includes('cold'));
      const before = [...hot, ...cold].map((q) => q.temperature);
      wait(w, 10);
      return [...hot, ...cold].map((q, i) => before[i]! - q.temperature);
    };
    const calm = await drop(false), snap = await drop(true);
    expect(calm.some((d) => d > 0)).toBe(true);
    calm.forEach((d, i) => { if (d > 0) expect(snap[i]!).toBeGreaterThan(d * 1.5); });
  });
});

describe('M25 A11: bumpy streets', () => {
  const lvl = (ascension: number): RunState => ({ ...runAt(2), ascension });
  /** Run (or walk) for 8 s with a fragile parcel in hand, around z; the parcel's condition afterwards. */
  const runFor = async (ascension: number, z: number, strideWalk: number, sturdy = 0): Promise<number> => {
    const w = await dayWorld(lvl(ascension));
    const p = w.state.players[0]!;
    p.perks.stride = 1; p.perks.strideFill = 3; p.perks.strideMax = 1; p.perks.strideWalk = strideWalk; p.perks.sturdy = sturdy;
    const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo')!;
    q.defId = parcelDefs.find((d) => d.traits.includes('fragile') && d.size === 'small' && !d.traits.some((t) => ['secret', 'alive', 'heavy'].includes(t)))!.id;
    q.holder = 0; q.withSender = false; q.condition = 1;
    teleportPlayer(w, 0, { x: 0, y: 1.2, z });
    for (let i = 0; i < 8 * TICK_RATE; i++) { w.state.plan.round!.dueMul = 0; tickAs(w, 0, { moveX: 1 }); q.holder = 0; }
    return q.condition;
  };
  it('running fast on Old Town cobbles shakes a fragile parcel; walking, the harbour, A10 and sturdy boots do not', async () => {
    expect(await runFor(11, -60, 0.5)).toBeLessThan(0.995);
    expect(await runFor(11, -60, 0)).toBe(1);
    expect(await runFor(11, 0, 0.5)).toBe(1);
    expect(await runFor(10, -60, 0.5)).toBe(1);
    expect(await runFor(11, -60, 0.5, 1)).toBe(1);
  });
});

describe('M25 A12: runaway parcels', () => {
  it('from A12 a parcel that wriggles free scampers for a roof; before A12 it just hops', async () => {
    const trial = async (ascension: number) => {
      const w = await dayWorld({ ...runAt(2), ascension });
      const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo')!;
      q.defId = parcelDefs.find((d) => d.traits.includes('alive') && d.size !== 'duo')!.id;
      q.holder = 0; q.withSender = false; q.wiggle = 0.01;
      teleportPlayer(w, 0, { x: 0, y: 1.2, z: 0 });
      tickAs(w, 0); tickAs(w, 0);
      const escaped = w.state.events.some((e) => e.type === 'escape');
      let moved = 0, last = { ...q.pos };
      for (let i = 0; i < 6 * TICK_RATE; i++) { tickAs(w, 0, { moveX: 0 }); if (q.holder === null && !q.flying) { moved += Math.hypot(q.pos.x - last.x, q.pos.z - last.z); } last = { ...q.pos }; }
      return { escaped, moved, running: Boolean(q.runTo) };
    };
    const a11 = await trial(11), a12 = await trial(12);
    expect(a11.escaped).toBe(true);
    expect(a12.escaped).toBe(true);
    expect(a12.moved).toBeGreaterThan(a11.moved + 2);
  });
});

describe('M25 A14: grumpy mail', () => {
  const deliverAfter = async (ascension: number, secs: number) => {
    const w = await dayWorld({ ...runAt(2), ascension });
    w.state.plan.surprises = { happenings: [] };
    for (let i = 0; i < Math.round(secs * TICK_RATE); i++) tickAs(w, 0);
    const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo' && !getParcelDef(x.defId).traits.some((t) => ['secret', 'alive'].includes(t)))!;
    q.defId = 'wool_bundle'; delete w.state.plan.parcels[q.uid]!.due; // a plain medium parcel with no due time: a small one's tip rounds to the same coin with or without the 40% cut
    expect(botDeliver(w, 0, q.uid)).toBe(true);
    const d = w.state.deliveries[w.state.deliveries.length - 1]!;
    return { tip: d.tip, rescue: w.state.events.filter((e) => e.type === 'coins' && e.why === 'rescue').length };
  };
  it('after 2 minutes waiting mail tips 40% less but pays a rescue bonus; only from A14', async () => {
    const fresh = await deliverAfter(14, 1), old = await deliverAfter(14, 125), calm = await deliverAfter(13, 125);
    expect(fresh.rescue).toBe(0);
    expect(old.rescue).toBe(1);
    expect(calm.rescue).toBe(0);
    expect(old.tip).toBeLessThan(calm.tip);
  }, 30_000); // three day worlds, over four minutes of sim time: past the 5 s default on a slow CI runner
});
