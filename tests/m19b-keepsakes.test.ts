import { beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { finishRound, freshSave } from '../src/save/save';
import { getParcelDef } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, level } from '../src/sim/level';
import { initPhysics } from '../src/sim/physics';
import {
  answerEvent, blackSealDays, borrowedCouriers, daySeed, eventChoices, ghostOffers, newRun, openShop, overSlots, removeStamp, reroll, rerollPrice,
  ROUND, roundDay, roundPlanOptions, runPerks, settleDay, shopStock, tradeable, type RunState,
} from '../src/sim/round';
import {
  combosIn, comboDefs, getStampDef, personalOffers, keepsakeDefs, levelUnlocks, pageCost, perksFor, roundPerks, roundPool, STAMP_LOCKS, stampDefs, upgradable,
} from '../src/sim/stamps';
import { createWorld, setCourier, TICK_RATE, type World } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const OPTS = { slots: true };
const runAs = (courier = 'ronja', o: Partial<RunState> = {}, level = 0): RunState => ({ ...newRun(7, OPTS, courier, [], [], level), dawnPick: undefined, ...o });
const outcome = (o: Partial<Parameters<typeof settleDay>[1]> = {}) => ({ warmth: 999, coins: 0, broken: 0, threeStars: 0, leftover: [], ...o });

async function worldFor(run: RunState): Promise<World> {
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
  return w;
}

describe('M19b: black seals', () => {
  it('odds by ascension: some rounds below A5, one a round from A5, days 3 and 4 from A12', () => {
    const below = Array.from({ length: 200 }, (_, i) => blackSealDays({ seed: i, ascension: 0 }));
    const share = below.filter((d) => d.length).length / below.length;
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.55);
    for (const d of below) for (const x of d) expect([3, 4]).toContain(x);
    for (let seed = 0; seed < 50; seed++) {
      expect(blackSealDays({ seed, ascension: 5 })).toHaveLength(1);
      expect(blackSealDays({ seed, ascension: 12 })).toEqual([3, 4]);
    }
  });

  it('the trickiest parcel, for someone outside the day\'s districts, due 40 s after it arrives; 2+ stars: a pick of two Keepsakes', async () => {
    const run = runAs('ronja', { day: 3 }, 12);
    const plan = planDay(roundPlanOptions(run));
    const b = plan.surprises!.black!;
    expect(b.parcel.surprise).toBe('black');
    expect(b.parcel.dueIn).toBe(40);
    const most = Math.max(...Object.values(plan.parcels).concat(plan.stream ?? []).map((q) => getParcelDef(q.defId).traits.length));
    expect(getParcelDef(b.parcel.defId).traits.length).toBeGreaterThanOrEqual(Math.min(2, most));
    const home = level.npcs.find((n) => n.id === b.parcel.recipientId)!;
    expect(plan.round!.focus).not.toContain(districtAt(home.pos[0], home.pos[2]));
    // It arrives, and delivered well it offers two Keepsakes.
    const w = await worldFor(run);
    w.state.plan.surprises!.happenings = [];
    w.state.plan.surprises!.black!.at = 0;
    tickAs(w, 0);
    const q = w.state.parcels.find((x) => w.state.plan.parcels[x.uid]?.surprise === 'black')!;
    expect(q).toBeTruthy();
    expect(w.state.plan.parcels[q.uid]!.due).toBeCloseTo((w.state.tick - 1 + 40 * TICK_RATE) / (ROUND.dayLength * TICK_RATE), 2);
    const npc = w.level.npcs.find((n) => n.id === q.recipientId)!;
    q.holder = 0; q.withSender = false; q.condition = 1;
    const { teleportPlayer } = await import('../src/sim/world');
    teleportPlayer(w, 0, { x: npc.pos[0] + 1.2, y: npc.pos[1] + 1, z: npc.pos[2] });
    for (let i = 0; i < 20 && !q.delivered; i++) { tickAs(w, 0, { buttons: Button.INTERACT }); tickAs(w, 0); }
    expect(q.delivered).toBe(true);
    const d = w.state.players[0]!.drafts.find((x) => x.offers.every((id) => getStampDef(id).keepsake));
    if (w.state.deliveries.at(-1)!.stars >= 2) {
      expect(d?.offers).toHaveLength(2);
    }
  });
});

describe('M19b: Keepsakes', () => {
  it('ten of them; no page, never removed, sold or traded; on the shelf, not in the book', () => {
    expect(keepsakeDefs).toHaveLength(10);
    const run = runAs('ronja', { stamps: ['lucky_horseshoe', 'tailwind'], day: 2, coins: 999 });
    expect(pageCost('lucky_horseshoe')).toBe(0);
    expect(removeStamp(run, 'lucky_horseshoe')).toBe(false);
    expect(tradeable(run)).not.toContain('lucky_horseshoe');
    // Never offered as a Stamp.
    expect(roundPool('ronja').some((d) => d.keepsake)).toBe(false);
    // Siri has no satchel, so she is never offered the strap.
    expect(ghostOffers({ ...runAs('siri', { day: 3 }), event: { id: 'ghost', done: false } })).not.toContain('satchel_strap');
  });

  it('each one works', async () => {
    const k = (id: string) => roundPerks('ronja', [id], []);
    expect(k('lucky_horseshoe').shield).toBe(roundPerks('ronja', [], []).shield + 1);
    expect(k('brass_bell').chainSecs).toBe(roundPerks('ronja', [], []).chainSecs + 2);
    expect(k('satchel_strap').satchel).toBe(roundPerks('ronja', [], []).satchel + 1);
    // Grandfather's Watch and the Seal Ring change the plan.
    const watch = planDay(roundPlanOptions(runAs('ronja', { stamps: ['grandfathers_watch', 'seal_ring'], day: 2 })));
    const plain = planDay(roundPlanOptions(runAs('ronja', { day: 2 })));
    expect(watch.goldenFraction).toBeCloseTo(plain.goldenFraction + 30 / ROUND.dayLength);
    expect(watch.surprises!.seal!.parcel.dueIn).toBe(plain.surprises!.seal!.parcel.dueIn! + 30);
    // The Piggy Bank pays at dawn; the Postmaster's Cap on the Festival's morning.
    const pig = runAs('ronja', { stamps: ['piggy_bank'], day: 2 });
    settleDay(pig, outcome());
    expect(pig.coins).toBe(10 + (pig.history[0]!.coins));
    const cap = runAs('ronja', { stamps: ['postmasters_cap'], day: ROUND.days - 1 });
    const capless = runAs('ronja', { day: ROUND.days - 1 });
    settleDay(cap, outcome()); settleDay(capless, outcome());
    expect(roundDay(cap).target).toBe(roundDay(capless).target - 4);
    // The Wishbone: the first reroll a visit is free.
    const wish = runAs('ronja', { stamps: ['wishbone'], day: 2, coins: 0 });
    openShop(wish);
    expect(rerollPrice(wish)).toBe(0);
    expect(reroll(wish)).toBe(true);
    expect(rerollPrice(wish)).toBeGreaterThan(0);
    // The Thermos Flask: a hot parcel in hand doesn't cool.
    const w = await worldFor(runAs('ronja', { stamps: ['thermos_flask'], day: 2 }));
    const hot = w.state.parcels.find((q) => getParcelDef(q.defId).traits.includes('hot') || getParcelDef(q.defId).traits.includes('cold'));
    if (hot) {
      hot.holder = 0; hot.withSender = false;
      const t0 = hot.temperature;
      for (let i = 0; i < 5 * TICK_RATE; i++) tickAs(w, 0);
      expect(hot.temperature).toBe(t0);
    }
    // The Pocket Compass is a map flag.
    expect(k('pocket_compass').compass).toBe(1);
  });

  it('the ghost: 25 coins for a pick of two Keepsakes', () => {
    const run = runAs('ronja', { day: 3, coins: 30, event: { id: 'ghost', done: false } });
    const poor = runAs('ronja', { day: 3, coins: 24, event: { id: 'ghost', done: false } });
    expect(eventChoices(poor).find((c) => c.choice === 'ghost')?.ok).toBe(false);
    const offers = ghostOffers(run);
    expect(offers).toHaveLength(2);
    expect(eventChoices(run).find((c) => c.choice === 'ghost')?.ok).toBe(true);
    expect(answerEvent(run, 'ghost', 'not_a_keepsake')).toBe(false);
    expect(answerEvent(run, 'ghost', offers[1])).toBe(true);
    expect(run.coins).toBe(5);
    expect(run.stamps).toContain(offers[1]);
  });
});

describe('M19b: legendaries and borrowed badges', () => {
  it('legendaries open with any courier at A5, badges at A8; never in the ordinary pool', () => {
    expect(levelUnlocks(4)).toEqual([]);
    expect(levelUnlocks(5)).toEqual(STAMP_LOCKS.legendary);
    expect(levelUnlocks(8)).toEqual([...STAMP_LOCKS.legendary!, ...STAMP_LOCKS.courier_legendary!, ...STAMP_LOCKS.badges!]);
    const all = [...STAMP_LOCKS.legendary!, ...STAMP_LOCKS.courier_legendary!, ...STAMP_LOCKS.badges!];
    expect(roundPool('ronja', all).some((d) => d.rarity === 'legendary')).toBe(false);
    expect(roundPool('ronja', all).map((d) => d.id)).toContain('pen_pal');
    // Reaching A5 in a round end opens them.
    let s = freshSave();
    s.meta.couriers.kai = { ascension: 4, bestScore: 0, wins: 4, rounds: 4, festivalsWon: 0 };
    const done = finishRound(s, { ...runAs('kai', {}, 4), ended: 'won' });
    for (const id of STAMP_LOCKS.legendary!) expect(done.save.meta.stampsUnlocked).toContain(id);
    // A v9 save at A8 gets them all in the migration.
    s = freshSave();
    const m = migrate({ ...s, version: 9, meta: { ...s.meta, couriers: { siri: { ascension: 8, bestScore: 1, wins: 8, rounds: 8 } } } });
    for (const id of all) expect(m.meta.stampsUnlocked).toContain(id);
  });

  it('Air Mail (for all) gives Ronja Kai\'s signature; Overtime holds sunset for a chain; Midas Post pays Goodwill', async () => {
    expect(roundPerks('ronja', ['air_mail_all'], []).airMail).toBe(1);
    // Overtime.
    const w = await worldFor(runAs('ronja', { stamps: ['overtime'], day: 2 }));
    const p = w.state.players[0]!;
    w.state.tick = ROUND.dayLength * TICK_RATE - 2;
    p.chainEnds = w.state.tick + 10 * TICK_RATE;
    for (let i = 0; i < 5 * TICK_RATE; i++) tickAs(w, 0);
    expect(w.state.day.phase).toBe('playing');
    for (let i = 0; i < 10 * TICK_RATE; i++) tickAs(w, 0);
    expect(w.state.day.phase).toBe('ended');
    // Midas Post: 80 coins of tips, +2 bonus ★ at sunset.
    const a = runAs('ronja', { stamps: ['midas_post'], day: 2 });
    const b = runAs('ronja', { day: 2 });
    const sa = settleDay(a, outcome({ tips: 80, coins: 80 }));
    const sb = settleDay(b, outcome({ tips: 80, coins: 80 }));
    expect(sa.warmth - sb.warmth).toBe(2);
    expect(sa.extra).toBe(2);
    // Chain Letter: each link lighter.
    expect(perksFor(['chain_letter']).chainLight).toBeCloseTo(0.1);
  });

  it('the badges borrow only Stamps that work without their courier\'s signature', () => {
    expect(borrowedCouriers({ seed: 3, courier: 'ronja' }, { penPal: 1, unionCard: 0 })).toHaveLength(1);
    expect(borrowedCouriers({ seed: 3, courier: 'ronja' }, { penPal: 0, unionCard: 1 })).toEqual(['kai', 'wilma', 'bruno', 'siri']);
    const k = roundPerks('ronja', ['union_card'], []);
    const pool = roundPool('ronja', [], k, ['kai', 'wilma', 'bruno', 'siri']).map((d) => d.id);
    expect(pool).toContain('fastball');
    expect(pool).not.toContain('pitch_perfect'); // needs Air Mail
    expect(pool).not.toContain('taller_tower'); // needs Bruno's stack
    // With Air Mail (for all), Pitch Perfect works.
    const k2 = roundPerks('ronja', ['union_card', 'air_mail_all'], []);
    expect(roundPool('ronja', ['pitch_perfect'], k2, ['kai']).map((d) => d.id)).toContain('pitch_perfect');
    // The shop really offers them.
    const borrowed = Array.from({ length: 30 }, (_, i) => shopStock(runAs('ronja', { stamps: ['union_card'], day: 2, seed: i })))
      .flat().filter((it) => it.kind === 'stamp' && getStampDef(it.id).courier && getStampDef(it.id).courier !== 'ronja');
    expect(borrowed.length).toBeGreaterThan(0);
  });
});

describe('M19b: Veikko\'s workbench and the chain letter', () => {
  it('Stamp+: effects 50% stronger, one more page, the same Stamp for combos; once only', () => {
    const plus = getStampDef('fastball+');
    expect(plus.name).toContain('✚');
    expect(plus.effects[0]!.value).toBeCloseTo(1 + (getStampDef('fastball').effects[0]!.value - 1) * 1.5);
    expect(pageCost('tailwind+')).toBe(pageCost('tailwind') + 1);
    expect(upgradable('tailwind')).toBe(true);
    expect(upgradable('tailwind+')).toBe(false);
    const c = comboDefs[0]!;
    expect(combosIn([`${c.needs[0]!}+`, c.needs[1]!])).toContainEqual(c);
    const run = runAs('ronja', { day: 3, stamps: ['tailwind', 'quick_step'], coins: 100, event: { id: 'workbench', done: false } });
    expect(answerEvent(run, 'upgrade', 'tailwind')).toBe(true);
    expect(run.stamps).toEqual(['tailwind+', 'quick_step']);
    const two = runAs('ronja', { day: 3, stamps: ['tailwind', 'quick_step'], coins: 100, event: { id: 'workbench', done: false } });
    expect(answerEvent(two, 'upgrade2', 'tailwind,quick_step')).toBe(true);
    expect(two.stamps).toEqual(['tailwind+', 'quick_step+']);
    expect(two.coins).toBe(60);
    // A Stamp+ survives a save.
    const m = migrate({ ...freshSave(), run: { ...two, event: undefined } });
    expect(m.run?.stamps).toEqual(['tailwind+', 'quick_step+']);
    expect(overSlots(two)).toBe(0);
  });

  it('a chain letter: keep the promise (3 in a row) for a pick of rares at dawn; break it and nothing happens', () => {
    const run = runAs('ronja', { day: 3, event: { id: 'chainletter', done: false } });
    expect(answerEvent(run, 'promise')).toBe(true);
    expect(run.promise).toBe('chain3');
    const broken = structuredClone(run);
    settleDay(run, outcome({ bestChain: 3 }));
    expect(run.promise).toBeUndefined();
    expect(run.dawnPick).toHaveLength(3);
    for (const id of run.dawnPick!) expect(getStampDef(id).rarity).toBe('rare');
    settleDay(broken, outcome({ bestChain: 2 }));
    expect(broken.dawnPick).toBeUndefined();
    expect(broken.promise).toBeUndefined();
    expect(runPerks(run)).toBeTruthy();
  });

  it('legendaries and Keepsakes are kept out of the old endless-day drafts', () => {
    for (let i = 0; i < 40; i++) for (const id of personalOffers(i, 1, 0, [])) {
      const d = getStampDef(id);
      expect(d.keepsake).toBeFalsy();
      expect(d.rarity).not.toBe('legendary');
    }
    expect(stampDefs.filter((d) => d.rarity === 'legendary')).toHaveLength(15);
  });
});
