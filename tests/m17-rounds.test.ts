import { beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { applyRoundDay, buyCosmeticWithPostStamps, finishRound, freshSave, nextRestoration, postStampCost } from '../src/save/save';
import { getNpcDef, getParcelDef } from '../src/sim/content';
import { REWARDS, scoreDelivery, temperatureQuality } from '../src/sim/parcels';
import { planDay, TIER_TIPS, tipTierOf } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, level } from '../src/sim/level';
import { initPhysics } from '../src/sim/physics';
import {
  buy, cardChoices, chooseCard, dayOutcome, daySeed, DAY_CURVE, festivalDefs, getCard, newRun, openShop, overSlots, PRICES,
  postStampsFor, removePrice, removeStamp, reroll, rerollPrice, ROUND, roundDay, roundPlanOptions, runPerks, settleDay, shopStock, slotsOf, sunsetStars, takeDawnPick, type RunState,
} from '../src/sim/round';
import { getStampDef, roundPerks } from '../src/sim/stamps';
import { chainWindowOf, CHAIN_SECONDS, createWorld, setCourier, TICK_RATE, type World } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const wait = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const press = (w: World, bit: number) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };

async function dayWorld(run: RunState): Promise<World> {
  const plan = planDay(roundPlanOptions(run));
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
  return w;
}

/** Plays a day: one delivery every `pace` seconds (a stand-in for walking), taking the first offer each time. */
async function playDay(run: RunState, pace: number): Promise<World> {
  const w = await dayWorld(run);
  while (w.state.day.phase === 'playing') {
    const next = w.state.parcels.find((q) => !q.delivered && q.holder === null && !q.flying && !q.bag);
    if (next) botDeliver(w, 0, next.uid);
    while (w.state.players[0]!.drafts.length) press(w, Button.PICK1);
    // A chat waiting for a reply holds a solo day (M19): the bot walks away from it (Drop leaves a chat).
    if (w.state.players[0]!.scene) press(w, w.state.players[0]!.scene!.talk ? Button.DROP : Button.INTERACT);
    wait(w, pace);
  }
  return w;
}

describe('M17 rounds: the run', () => {
  it('a new run is seeded: same seed, same cards, Festival and dawn pick', () => {
    const a = newRun(42, { slots: true }), b = newRun(42, { slots: true });
    expect(a).toEqual(b);
    expect(getCard(a.card)).toMatchObject({ gentle: true });
    expect(festivalDefs.map((f) => f.id)).toContain(a.festival);
    expect(a.dawnPick).toHaveLength(3);
    // M22: Ronja's two style starters, then one general common.
    expect(a.dawnPick!.slice(0, 2)).toEqual(['rounds', 'pigeonholes']);
    expect(getStampDef(a.dawnPick![2]!)).toMatchObject({ rarity: 'common' });
    expect(getStampDef(a.dawnPick![2]!).courier).toBeUndefined();
    takeDawnPick(a, 1);
    expect(a.stamps).toEqual([b.dawnPick![1]]);
    expect(a.dawnPick).toBeUndefined();
  });

  it('round days follow the curve: dawn parcels, mail waiting, tiers, focus districts', () => {
    const run = newRun(7, { slots: true });
    for (let day = 1; day <= 5; day++) {
      run.day = day;
      const plan = planDay(roundPlanOptions(run));
      const R = roundDay(run);
      // (plus the districts this courier can't reach yet: play test after M19a)
      // (and, on the first two days, the starter pair of districts: the Harbour and one neighbour, which the briefing shows as the focus)
      const early = day <= 2;
      expect(plan.round).toEqual({ ...R, ...(early ? { focus: plan.round!.limit!, limit: plan.round!.limit } : {}), ...(plan.round?.unreachable ? { unreachable: plan.round.unreachable } : {}) });
      // M39: day three's task brings its own mail on top.
      expect(plan.parcels.filter((p) => !p.task)).toHaveLength(DAY_CURVE[day - 1]!.dawn);
      expect(plan.task !== undefined).toBe(day === 3);
      expect(plan.mailTarget).toBe(R.mailTarget);
      expect(plan.goldenFraction).toBeCloseTo((1 / 6) * (plan.event === 'lanterns' ? 2 : 1));
      expect(plan.parcels.filter((p) => !p.task).every((p) => p.tier! >= 1 && p.tier! <= 4)).toBe(true);
      // Most stream mail goes to the card's districts.
      const homes = new Map(level.npcs.map((n) => [n.id, n.pos]));
      const stream = plan.stream!.filter((e) => homes.has(e.recipientId));
      const focused = stream.filter((e) => plan.round!.focus.includes(districtAt(homes.get(e.recipientId)![0]!, homes.get(e.recipientId)![2]!)));
      expect(focused.length / stream.length).toBeGreaterThan(0.6);
      if (R.onlyTrait) expect(plan.parcels.every((p) => getParcelDef(p.defId).traits.includes(R.onlyTrait as never))).toBe(true);
    }
    expect(roundDay(run).target).toBe((getCard(run.festival) as { target: number }).target);
  });

  it('M30 sunset stars: Stamps add bonus ★, A4 breaks and A13 waiting parcels take some off', () => {
    const none = { signature: 0, runHeal: 0, streakHeal: 0, headOffice: 0, midas: 0 };
    const o = { broken: 2, threeStars: 7, bestRun: 4, bestJuggle: 5, errands: 10, tips: 85, waiting: 5 };
    expect(sunsetStars(o, none, 0)).toEqual({ extra: 0, lost: 0 });
    expect(sunsetStars(o, { signature: 1, runHeal: 1, streakHeal: 1, headOffice: 1, midas: 1 }, 0)).toEqual({ extra: 2 + 2 + 2 + 4 + 2, lost: 0 });
    expect(sunsetStars(o, none, 4).lost).toBe(4);
    expect(sunsetStars(o, none, 13).lost).toBe(4 + 3);
  });

  it('M30: days 1–4 never end the round; a met goal pays the card; the Festival target decides it', () => {
    const run = newRun(3, { slots: true });
    const s1 = settleDay(run, { warmth: DAY_CURVE[0]!.target + 5, coins: 40, broken: 0, threeStars: 0, leftover: [{ defId: 'cake', recipientId: 'aino' }], overdue: 1 });
    expect(s1).toMatchObject({ day: 1, met: true, warmth: DAY_CURVE[0]!.target + 5 });
    expect(s1.goodwill).toBeUndefined();
    expect(run.day).toBe(2);
    expect(run.coins).toBe(40 + (getCard(s1.card) as { reward: number }).reward);
    expect(run.lateMail).toHaveLength(1);
    expect(run.nextCards).toHaveLength(2);
    chooseCard(run, 1);
    expect(run.card).toBe(run.nextCards![1]);
    const coins = run.coins;
    for (let i = 0; i < 3; i++) expect(settleDay(run, { warmth: 0, coins: 0, broken: 3, threeStars: 0, leftover: [] }).met).toBe(false);
    expect(run.ended).toBeUndefined();
    expect(run.coins).toBe(coins);
    expect(run.day).toBe(5);
    const target = roundDay(run).target;
    const lost = structuredClone(run);
    settleDay(lost, { warmth: target - 1, coins: 0, broken: 0, threeStars: 0, leftover: [] });
    expect(lost.ended).toBe('lost');
    settleDay(run, { warmth: target, coins: 0, broken: 0, threeStars: 0, leftover: [] });
    expect(run.ended).toBe('won');
    expect(run.history).toHaveLength(5);
  });

  it("M30: the Postmaster's Cap takes 4 ★ off the Festival target only", () => {
    const run = newRun(8, { slots: true });
    run.day = 5; run.card = run.festival;
    const plain = roundDay(run).target;
    run.stamps.push('postmasters_cap');
    expect(roundDay(run).target).toBe(plain - 4);
    run.day = 2; run.card = 'quiet_sunday';
    expect(roundDay(run).target).toBe(roundDay({ ...run, stamps: [] }).target);
  });

  it('cards for tomorrow are seeded, and none is offered on the Festival eve', () => {
    const run = newRun(11, { slots: true });
    expect(cardChoices(run)).toEqual(cardChoices(newRun(11, { slots: true })));
    expect(new Set(cardChoices(run)).size).toBe(2);
    run.day = 4;
    expect(cardChoices(run)).toBeUndefined();
    expect(cardChoices({ ...run, day: 1 }, [])!.every((id) => getCard(id).id !== 'fogpoint_run')).toBe(true);
  });
});

describe('M17 rounds: the shop', () => {
  it('stock is seeded per day and reroll; prices follow the table', () => {
    const run = newRun(9, { slots: true });
    run.day = 2;
    const a = shopStock(run), b = shopStock({ ...run });
    expect(a).toEqual(b);
    expect(a.filter((i) => i.kind === 'stamp' && !getStampDef(i.id).bargain)).toHaveLength(5);
    // M37: and one Bargain beside them.
    expect(a.filter((i) => i.kind === 'stamp' && getStampDef(i.id).bargain)).toHaveLength(1);
    for (const i of a) if (i.kind === 'stamp') expect(i.price).toBe(PRICES[getStampDef(i.id).rarity]);
    expect(a.find((i) => i.kind === 'skill')?.price).toBe(PRICES.skill);
    // Ronja glides from the start: the glide is never for sale.
    expect(a.some((i) => i.id === 'skill_glide')).toBe(false);
    expect(shopStock({ ...run, rerollCount: 1 })).not.toEqual(a);
  });

  it('buying, rerolling and removing cost coins; reroll and remove prices rise', () => {
    const run = newRun(9, { slots: true });
    run.coins = 1000;
    const shop = openShop(run);
    expect(openShop(run)).toBe(shop); // reopening keeps the table
    expect(buy(run, 0)).toBe(true);
    expect(buy(run, 0)).toBe(false); // already bought
    expect(run.stamps).toEqual([shop.stock[0]!.id]);
    expect(run.coins).toBe(1000 - shop.stock[0]!.price);
    const before = run.coins;
    expect(rerollPrice(run)).toBe(15);
    expect(reroll(run)).toBe(true);
    expect(rerollPrice(run)).toBe(25);
    expect(run.coins).toBe(before - 15);
    expect(run.shop!.bought).toEqual([]); // the bought Stamp went with the old table
    expect(removePrice(run)).toBe(50);
    expect(removeStamp(run, run.stamps[0]!)).toBe(true);
    expect(removePrice(run)).toBe(75);
    expect(run.stamps).toEqual([]);
  });

  it('pages (M19a: 6 to start, commons take 1), Pigeonholes adds one, a full book makes removal free', () => {
    const run = newRun(1, { slots: true });
    const BASE_SLOTS = 6;
    expect(slotsOf(run)).toBe(BASE_SLOTS);
    run.stamps = Array(6).fill('rounds');
    expect(overSlots(run)).toBe(0);
    run.stamps.push('lucky_penny');
    expect(overSlots(run)).toBe(1);
    run.coins = 0;
    expect(removeStamp(run, 'lucky_penny')).toBe(true); // free while over
    expect(run.removeCount).toBe(0);
    run.stamps.push('pigeonholes');
    expect(slotsOf(run)).toBe(BASE_SLOTS + 1);
    expect(overSlots(run)).toBe(0);
    run.skills.push('skill_sled'); // skills take no slot
    expect(overSlots(run)).toBe(0);
    expect(slotsOf({ ...run, options: { slots: false } })).toBe(Infinity);
  });
});

describe('M17 rounds: Stamps and Ronja', () => {
  it('Ronja starts with the glide and a satchel of 2; skills add verbs; copies stack', () => {
    const k = roundPerks('ronja', [], []);
    expect(k).toMatchObject({ canGlide: 1, canSled: 0, canAirJump: 0, canDash: 0, satchel: 2, firstClass: 1 });
    expect(roundPerks('ronja', [], ['skill_sled', 'skill_dash'])).toMatchObject({ canSled: 1, canDash: 1, canGust: 1 });
    expect(roundPerks('ronja', ['rounds', 'rounds'], []).chainSecs).toBe(20);
    const run = newRun(1, { slots: true });
    run.stamps = ['pigeonholes'];
    expect(runPerks(run).satchel).toBe(3);
  });

  it('in a round the Stamp book lasts: picks may repeat; skipping pays coins', async () => {
    const run = newRun(21, { slots: true });
    run.stamps = ['rounds'];
    const w = await dayWorld(run);
    const p = w.state.players[0]!;
    expect(p.courier).toBe('ronja');
    expect(p.drafts).toHaveLength(0); // no dawn draft on round days
    expect(p.perks.chainSecs).toBe(10);
    p.drafts.push({ round: 0, offers: ['rounds', 'lucky_penny', 'overarm'] });
    press(w, Button.PICK1);
    expect(p.stamps).toEqual(['rounds', 'rounds']);
    expect(p.perks.chainSecs).toBe(20);
    p.drafts.push({ round: 1, offers: ['rounds', 'lucky_penny', 'overarm'] });
    press(w, Button.SKIP);
    expect(p.drafts).toHaveLength(0);
    expect(w.state.events.filter((e) => e.type === 'skip')).toEqual([expect.objectContaining({ coins: 10 })]);
    expect(dayOutcome(w.state).coins).toBe(10);
  });

  it('tier tips and the chain time: Rounds stretches it, every 3rd link gets First-class', async () => {
    const run = newRun(33, { slots: true });
    run.stamps = ['rounds'];
    const w = await dayWorld(run);
    const p = w.state.players[0]!;
    expect(chainWindowOf(w.state, p)).toBe(CHAIN_SECONDS + 10);
    const uids = w.state.parcels.filter((q) => !q.delivered).map((q) => q.uid);
    // Damage the third so it would be a 2-star delivery: First-class lifts it back to 3.
    const third = w.state.parcels.find((q) => q.uid === uids[2])!;
    third.condition = 0.3;
    for (const uid of uids.slice(0, 3)) { expect(botDeliver(w, 0, uid)).toBe(true); while (p.drafts.length) press(w, Button.SKIP); }
    const ds = w.state.deliveries;
    expect(ds.map((d) => d.streak)).toEqual([0, 1, 2]);
    expect(p.chainLinks).toBe(2);
    expect(p.chainEnds).toBe(ds[2]!.tick + (CHAIN_SECONDS + 10) * TICK_RATE);
    const base = scoreDelivery({ condition: third.condition, temperatureQuality: temperatureQuality(third.defId, third.temperature), onTime: true });
    expect(base).toBeLessThan(3);
    expect(ds[2]!.stars).toBe(base + 1);
    // The tip carries the parcel's tier (less the step heavy gives it: weight pays its own tip).
    const d0 = ds[0]!, pp0 = w.state.plan.parcels[d0.parcelUid]!;
    const tier = tipTierOf(pp0.tier!, getParcelDef(d0.defId).traits, Boolean(pp0.far), pp0.due !== undefined);
    expect(d0.tip).toBeGreaterThanOrEqual(Math.round(d0.stars * REWARDS.tipPerStar * (TIER_TIPS[tier] ?? 1) * ROUND.tipScale));
    // The chain lapses after its time.
    wait(w, CHAIN_SECONDS + 11);
    expect(p.chainLinks).toBe(0);
    expect(p.chainEnds).toBe(-1);
  });
});

describe('M17 rounds: a bot plays a whole round', () => {
  it('decent and lazy bots: the decent one meets day 1, the lazy one misses; runs resume from saved state', async () => {
    const decent = newRun(2024, { slots: true });
    takeDawnPick(decent, 0);
    const lazy = structuredClone(decent);
    const w1 = await playDay(decent, 8);
    const o1 = dayOutcome(w1.state);
    expect(o1.warmth).toBeGreaterThanOrEqual(roundDay(decent).target);
    const wl = await playDay(lazy, 120);
    expect(dayOutcome(wl.state).warmth).toBeLessThan(roundDay(lazy).target);
    settleDay(decent, o1);
    decent.stamps = [...w1.state.players[0]!.stamps];
    // The run round-trips through JSON (the save) at each shop visit and dawn, and plays the same.
    while (!decent.ended) {
      openShop(decent);
      for (let i = 0; i < decent.shop!.stock.length; i++) buy(decent, i);
      while (overSlots(decent) > 0) removeStamp(decent, decent.stamps[0]!);
      if (decent.nextCards) chooseCard(decent, 1);
      const saved = JSON.parse(JSON.stringify(decent)) as RunState;
      expect(saved).toEqual(decent);
      const w = await playDay(decent, 8);
      const again = await playDay(saved, 8);
      expect(dayOutcome(again.state)).toEqual(dayOutcome(w.state));
      settleDay(decent, dayOutcome(w.state));
      decent.stamps = [...w.state.players[0]!.stamps];
    }
    expect(decent.history).toHaveLength(5);
    expect(decent.day).toBe(6);
    expect(['won', 'lost']).toContain(decent.ended);
  }, 600_000);
});

describe('M17 save v6', () => {
  it('a v5 save starts fresh, keeping the name and looks, with a one-time notice (M30: friendship is gone)', () => {
    const v5 = {
      version: 5, name: 'Ilona', rank: 4, rankTest: false, warmth: 120, coins: 900, friendship: { aino_baker: 9 },
      cosmetics: { owned: ['hat_beret'], equipped: { hat: 'hat_beret' } }, gear: ['shoes'], pets: { owned: ['seal'], along: ['seal'] },
      quests: { done: ['hilda_1'] }, letters: [], town: { restored: ['cafe'], day: 12, lateMail: [] }, stats: { days: 12, deliveries: 80, stars: 200 },
    };
    const s = migrate(v5);
    expect(s).toMatchObject({
      version: 33, name: 'Ilona', rank: 1, warmth: 0, coins: 0, notice: 'fresh',
      cosmetics: { owned: ['hat_beret'], equipped: { hat: 'hat_beret' } }, gear: [], town: { restored: [], day: 0 },
    });
    expect(s.run).toBeUndefined();
    expect('friendship' in s).toBe(false);
    expect(migrate(freshSave())).toEqual(freshSave());
  });

  it('M29: a v23 round saved on the Gull season card plays Storm over the harbour', () => {
    const run = newRun(77, { slots: true });
    takeDawnPick(run, 0);
    const old = JSON.parse(JSON.stringify({ ...freshSave(), version: 23, run: { ...run, card: 'gull_season', nextCards: ['gull_season', 'quiet_sunday'], history: [] }, album: { ...freshSave().album, cards: ['gull_season', 'storm_harbour'] } }));
    const s = migrate(old);
    expect(s.version).toBe(33);
    expect(s.run?.card).toBe('storm_harbour');
    expect(s.run?.nextCards).toEqual(['storm_harbour', 'quiet_sunday']);
    expect(s.album.cards).toEqual(['storm_harbour']);
  });

  it('a run round-trips through the save; a broken one is dropped', () => {
    const run = newRun(77, { slots: true });
    takeDawnPick(run, 0);
    openShop(run);
    const s = migrate(JSON.parse(JSON.stringify({ ...freshSave(), run })));
    expect(s.run).toEqual(run);
    expect(migrate({ ...freshSave(), run: { ...run, card: 'nope' } }).run).toBeUndefined();
    expect(migrate({ ...freshSave(), run: { ...run, day: 9 } }).run).toBeUndefined();
    expect(migrate({ ...freshSave(), run: { ...run, stamps: ['rounds', 'bogus'] } }).run!.stamps).toEqual(['rounds']);
  });

  it('round days fill the album; a won round pays post stamps, raises ascension and restores the next place', () => {
    const run = newRun(5, { slots: true });
    const day = { deliveries: [{ parcelUid: 0, npcId: 'aino_baker', stars: 3, warmth: 3, tip: 15, golden: false, tick: 10, playerId: 0, defId: 'cake', urgentBonus: false, forPlayer: -1 }] };
    const { save, stories } = applyRoundDay(freshSave(), day, run);
    expect(save.album.parcels.cake).toEqual({ delivered: 1, bestStars: 3, first: { courier: 'ronja', round: 1, day: 1 } });
    expect(save.album.cards).toEqual([run.card]);
    expect(save.coins).toBe(0); // coins belong to the run
    expect(stories).toEqual([{ npcId: 'aino_baker', text: getNpcDef('aino_baker').stories[0] }]);
    run.score = 130; run.ended = 'won';
    const done = finishRound({ ...save, run }, run);
    expect(done.save.run).toBeUndefined();
    expect(done.reward).toMatchObject({ postStamps: postStampsFor(run), restored: nextRestoration(save)!.id, ascensionOpened: 1 });
    expect(done.save.meta.couriers.ronja).toEqual({ ascension: 1, bestScore: 130, wins: 1, rounds: 1, festivalsWon: 1 });
    expect(done.save.meta.postStamps).toBe(23);
    expect(done.save.album.festivals).toEqual([run.festival]);
    const lost = finishRound(save, { ...run, ended: 'lost', score: 40 });
    expect(lost.reward.restored).toBeNull();
    expect(lost.save.meta.couriers.ronja!.ascension).toBe(0);
  });

  it('cosmetics cost post stamps in the wardrobe', () => {
    const s = { ...freshSave(), meta: { ...freshSave().meta, postStamps: 10 } };
    expect(postStampCost('hat_beret')).toBe(3);
    const b = buyCosmeticWithPostStamps(s, 'hat_beret')!;
    expect(b.meta.postStamps).toBe(7);
    expect(b.cosmetics.equipped.hat).toBe('hat_beret');
    expect(buyCosmeticWithPostStamps(b, 'hat_beret')).toBeNull();
    expect(buyCosmeticWithPostStamps(s, 'coat_rose')).toBeNull(); // 24
  });
});

describe('balancing phase 2: waiting mail carries over (M30: it costs stars only from A13)', () => {
  it('fresh mail waiting at sunset carries over; late mail left again is counted', () => {
    const mail = (late: boolean) => ({ delivered: false, condition: 1, defId: 'cake', recipientId: 'aino', late });
    const o = dayOutcome({ deliveries: [], events: [], parcels: [mail(false), mail(false), mail(true)] }, 0);
    expect(o.leftover).toHaveLength(3);
    expect(o.overdue).toBe(1);
    const run = newRun(3, { slots: true });
    const s = settleDay(run, { ...o, warmth: DAY_CURVE[0]!.target + 5 });
    expect(s.leftover).toBe(1);
    expect(s.lost).toBeUndefined();
    expect(s.warmth).toBe(DAY_CURVE[0]!.target + 5);
    expect(run.lateMail).toHaveLength(3);
  });
});

describe('balancing phase 2: Fair Wind (was the Slipstream combo)', () => {
  it('a save that found the old combo keeps it under its new name', () => {
    const s = freshSave();
    const old = migrate(JSON.parse(JSON.stringify({ ...s, meta: { ...s.meta, combos: ['slipstream', 'kite'] } })));
    expect(old.meta.combos).toEqual(['fair_wind', 'kite']);
  });
});
