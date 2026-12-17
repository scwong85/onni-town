import { beforeAll, describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../src/save/types';
import { migrate } from '../src/save/migrate';
import { finishRound, freshSave } from '../src/save/save';
import { asc, ascRules, ascScore, ASCENSION, MAX_ASCENSION } from '../src/sim/ascension';
import { getParcelDef, heartStampsOf } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { initPhysics } from '../src/sim/physics';
import {
  BOOK, buy, cardChoices, dayCards, getCard, festivalDefs, festivalPool, finalScore, goodwillChange, newRun, openShop, overSlots, removePrice, rerollPrice,
  ROUND, roundDay, roundPlanOptions, settleDay, shopStock, slotsOf, daySeed, type RunState,
} from '../src/sim/round';
import {
  activeSynergies, bookPages, combosIn, comboDefs, getStampDef, isLocked, nextLocked, pageCost, perksFor, rareLocks, roundPool, STAMP_LOCKS, stampDefs, synergyDefs,
} from '../src/sim/stamps';
import { createWorld, dialoguePause, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const OPTS = { goodwill: true, slots: true };
const at = (level: number, courier = 'ronja', seed = 5): RunState => newRun(seed, OPTS, courier, [], [], level);
const outcome = (o: Partial<Parameters<typeof settleDay>[1]> = {}) => ({ warmth: 0, coins: 0, broken: 0, threeStars: 0, leftover: [], ...o });

describe('M19a: ascension', () => {
  it('fifteen levels, one rule each, read from data; each level keeps the ones below', () => {
    expect(MAX_ASCENSION).toBe(15);
    expect(ASCENSION.levels.map((l) => l.level)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(new Set(ASCENSION.levels.map((l) => l.rule)).size).toBe(15);
    expect(ascRules(0)).toEqual([]);
    expect(ascRules(5).map((l) => l.level)).toEqual([5, 4, 3, 2, 1]);
    expect(asc(0, 'targets', 1)).toBe(1);
    expect(asc(1, 'targets', 1)).toBe(1.1);
    expect(asc(15, 'targets', 1)).toBe(1.1);
    expect(ascScore(100, 0)).toBe(100);
    expect(ascScore(100, 10)).toBe(150);
  });

  it('A0 plays as before; A1 raises targets, A3 shifts tiers, A5 shortens due times, A6/A11/A12 harden drift, damage and escapes', () => {
    const a0 = roundDay(at(0)), a1 = roundDay(at(1)), a3 = roundDay(at(3)), a5 = roundDay(at(5)), a12 = roundDay(at(12));
    expect(a1.target).toBe(Math.round(a0.target * 1.1));
    expect(a0.tierWeights).not.toEqual(a3.tierWeights);
    expect(a3.tierWeights[0]).toBe(0);
    expect(a3.tierWeights.reduce((a, b) => a + b, 0)).toBeCloseTo(a0.tierWeights.reduce((a, b) => a + b, 0));
    expect(a0.dueMul).toBeUndefined();
    expect(a5.dueMul).toBe(0.8);
    expect(a5.dueShare).toBeCloseTo(Math.min(0.9, (a0.dueShare ?? 0) + 0.1));
    expect(a12.weatherShift).toBe(2);
    expect(a12.bumpy).toBe(0.03);
    expect(a12.runaway).toBe(3.5);
    // The day plan carries them, and due times are shorter.
    const p0 = planDay(roundPlanOptions(at(0))), p5 = planDay(roundPlanOptions(at(5)));
    const due = (p: typeof p0) => Object.values(p.parcels).map((q) => q.due).filter((d): d is number => d !== undefined);
    expect(p5.round?.dueMul).toBe(0.8);
    if (due(p0).length && due(p5).length) expect(Math.min(...due(p5))).toBeLessThanOrEqual(Math.max(...due(p0)));
  });

  it('A4 starts Goodwill lower; A13 a miss costs more; A14 no longer doubles waiting mail (it turns grumpy instead)', () => {
    expect(at(0).goodwill).toBe(ROUND.goodwill);
    expect(at(4).goodwill).toBe(8);
    const miss = { warmth: 0, target: 10, broken: 0, leftover: 0 };
    expect(goodwillChange({ ...miss, ascension: 13 })).toBe(-4);
    expect(goodwillChange({ ...miss, ascension: 12 })).toBe(-ROUND.missCost);
    const left = { warmth: 50, target: 10, broken: 0, leftover: 1 };
    expect(goodwillChange({ ...left, ascension: 14 })).toBe(goodwillChange({ ...left, ascension: 13 }));
    expect(at(14).options && roundDay(at(14)).grumpy).toBe(120);
    expect(roundDay(at(13)).grumpy).toBeUndefined();
  });

  it('A2 prices +10%; A8 two Stamps in the shop; A10 no dawn pick; A9 a hard first day and hard cards', () => {
    const r0 = { ...at(0), day: 2 }, r2 = { ...at(2), day: 2 };
    const s0 = shopStock(r0), s2 = shopStock(r2);
    const snack = (s: typeof s0) => s.find((i) => i.kind === 'snack')!.price;
    expect(snack(s2)).toBeGreaterThan(snack(s0));
    const busy = { rerollCount: 4, removeCount: 4 };
    expect(rerollPrice({ ...r2, ...busy })).toBeGreaterThan(rerollPrice({ ...r0, ...busy }));
    expect(removePrice({ ...r2, ...busy })).toBeGreaterThan(removePrice({ ...r0, ...busy }));
    expect(shopStock({ ...at(8), day: 2 }).filter((i) => i.kind === 'stamp')).toHaveLength(2);
    expect(shopStock({ ...at(7), day: 2 }).filter((i) => i.kind === 'stamp')).toHaveLength(3);
    expect(at(9).dawnPick).toBeDefined();
    expect(at(10).dawnPick).toBeUndefined();
    for (let seed = 1; seed < 20; seed++) {
      const r = newRun(seed, OPTS, 'ronja', [], [], 9);
      expect(dayCards.find((c) => c.id === r.card)?.hard).toBe(true);
      expect(newRun(seed, OPTS, 'ronja', [], [], 0).card).toSatisfy((id: string) => dayCards.find((c) => c.id === id)?.gentle === true);
      const choices = cardChoices({ ...r, day: 2 });
      for (const id of choices ?? []) expect((getCard(id) as { hard?: boolean }).hard).toBe(true);
    }
  });

  it('A7 opens Lighthouse Night; its day has only the lighthouse parcels; A15 raises the Festival target', () => {
    expect(festivalPool(0).map((f) => f.id)).not.toContain('lighthouse');
    expect(festivalPool(6).map((f) => f.id)).not.toContain('lighthouse');
    expect(festivalPool(7).map((f) => f.id)).toContain('lighthouse');
    const lh = festivalDefs.find((f) => f.id === 'lighthouse')!;
    expect(lh.minAscension).toBe(7);
    for (const id of lh.onlyParcels ?? []) expect(getParcelDef(id)).toBeTruthy();
    const run: RunState = { ...at(15), festival: 'lighthouse', day: ROUND.days };
    const R = roundDay(run);
    expect(R.target).toBe(Math.round(lh.target * 1.2 * 1.1));
    const plan = planDay(roundPlanOptions(run));
    const ids = Object.values(plan.parcels).map((q) => q.defId);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(lh.onlyParcels).toContain(id);
  });

  it('a win at the highest open level opens the next; a win below it or a loss does not; the score shows the bonus', () => {
    const won = (level: number): RunState => ({ ...at(level), ended: 'won', score: 200 });
    let s = freshSave();
    s = finishRound(s, won(0)).save;
    expect(s.meta.couriers.ronja!.ascension).toBe(1);
    const again = finishRound(s, won(0));
    expect(again.save.meta.couriers.ronja!.ascension).toBe(1);
    expect(again.reward.ascensionOpened).toBeNull();
    const up = finishRound(s, won(1));
    expect(up.save.meta.couriers.ronja!.ascension).toBe(2);
    expect(up.reward.ascensionOpened).toBe(2);
    const lost = finishRound(s, { ...at(1), ended: 'holiday', score: 50 });
    expect(lost.save.meta.couriers.ronja!.ascension).toBe(1);
    expect(finalScore({ score: 200, ascension: 10 })).toBe(300);
    expect(up.save.meta.couriers.ronja!.bestScore).toBe(finalScore(won(1)));
    // Other couriers are on their own ladders.
    expect(up.save.meta.couriers.kai).toBeUndefined();
  });
});

describe('M19a: rare Stamps unlocked by finishing rounds', () => {
  it('locked rares are out of the pool until unlocked; a few rares are open from the start', () => {
    const all = rareLocks();
    for (const id of all) expect(getStampDef(id).rarity).toBe('rare');
    const pool = roundPool('ronja', []).map((d) => d.id);
    for (const id of all) expect(pool).not.toContain(id);
    expect(pool.filter((id) => getStampDef(id).rarity === 'rare').length).toBeGreaterThanOrEqual(3);
    expect(isLocked('franking', [])).toBe(true);
    expect(isLocked('franking', ['franking'])).toBe(false);
    expect(roundPool('ronja', ['franking']).map((d) => d.id)).toContain('franking');
    // A round passes unlocks as `stamp:` ids, like heart Stamps.
    expect(heartStampsOf(['stamp:franking', 'shortcut:x'])).toEqual(['franking']);
  });

  it('each finished round unlocks the next common rare; a win also the courier\'s next; a locked Stamp in the book stays', () => {
    let s = freshSave();
    const first = finishRound(s, { ...at(0), ended: 'holiday' });
    expect(first.reward.unlocked).toEqual([STAMP_LOCKS.common![0]]);
    s = first.save;
    const win = finishRound(s, { ...at(0), ended: 'won' });
    expect(win.reward.unlocked).toEqual([STAMP_LOCKS.common![1], STAMP_LOCKS.ronja![0]]);
    expect(nextLocked('ronja', win.save.meta.stampsUnlocked)).toBe(STAMP_LOCKS.ronja![1]);
    const early = STAMP_LOCKS.kai![0]!;
    const kept = finishRound(freshSave(), { ...at(0, 'kai'), ended: 'holiday', stamps: [early] });
    expect(kept.reward.unlocked).toContain(early);
    expect(kept.save.meta.stampsUnlocked).toContain(early);
  });

  it('a v8 save that has finished rounds gets every locked rare; a new one gets none', () => {
    const v8 = { ...freshSave(), version: 8, stats: { days: 5, deliveries: 20, stars: 40, rounds: 2 }, meta: { postStamps: 3, stampsUnlocked: [], couriers: {} } };
    const m = migrate(v8);
    expect(m.version).toBe(SAVE_VERSION);
    for (const id of rareLocks()) expect(m.meta.stampsUnlocked).toContain(id);
    expect(m.meta.combos).toEqual([]);
    const fresh = migrate({ ...v8, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 } });
    expect(fresh.meta.stampsUnlocked).toEqual([]);
    const withRun = migrate({ ...v8, run: { ...at(0), bindings: undefined, delivered: undefined } });
    expect(withRun.run?.bindings).toBe(0);
    expect(withRun.run?.delivered).toBe(0);
  });
});

describe('M19a: the book has pages', () => {
  it('a Stamp takes pages by rarity; signatures and skills take none', () => {
    const by = (r: string) => stampDefs.find((d) => d.rarity === r && !d.innate && !d.skill)!.id;
    expect(pageCost(by('common'))).toBe(1);
    expect(pageCost(by('uncommon'))).toBe(2);
    expect(pageCost(by('rare'))).toBe(3);
    const sig = stampDefs.find((d) => d.innate)!.id;
    expect(pageCost(sig)).toBe(0);
    expect(bookPages([by('common'), by('rare')])).toBe(4);
  });

  it('6 pages to start; Bookbinding adds 2 and costs more each time; every 6 deliveries add 1; over the limit shows', () => {
    const run: RunState = { ...at(0), day: 2, coins: 1000 };
    expect(slotsOf(run)).toBe(BOOK.start);
    expect(slotsOf({ ...run, options: { ...OPTS, slots: false } })).toBe(Infinity);
    const shop = openShop(run);
    const i = shop.stock.findIndex((it) => it.kind === 'binding');
    expect(i).toBeGreaterThanOrEqual(0);
    const price = shop.stock[i]!.price;
    expect(buy(run, i)).toBe(true);
    expect(run.bindings).toBe(1);
    expect(slotsOf(run)).toBe(BOOK.start + BOOK.binding);
    expect(buy(run, i)).toBe(false); // one a visit
    expect(shopStock({ ...run, day: 3 }).find((it) => it.kind === 'binding')!.price).toBeGreaterThan(price);
    settleDay(run, outcome({ warmth: 999, deliveries: 13 }));
    expect(run.delivered).toBe(13);
    expect(slotsOf(run)).toBe(BOOK.start + BOOK.binding + 2);
    const rare = stampDefs.find((d) => d.rarity === 'rare' && !d.courier && !d.skill)!.id;
    run.stamps = [rare, rare, rare, rare];
    expect(overSlots(run)).toBe(bookPages(run.stamps) - slotsOf(run));
    expect(overSlots(run)).toBeGreaterThan(0);
    // No Bookbinding with the page limit off.
    expect(shopStock({ ...at(0), day: 2, options: { ...OPTS, slots: false } }).some((it) => it.kind === 'binding')).toBe(false);
  });
});

describe('M19a: masteries, tier-2 sets and combos', () => {
  it('three of a courier\'s own Stamps make a mastery (signature and skills do not count)', () => {
    for (const c of ['ronja', 'kai', 'wilma', 'bruno', 'siri']) {
      const m = synergyDefs.find((s) => s.courier === c)!;
      expect(m).toBeTruthy();
      const own = stampDefs.filter((d) => d.courier === c && !d.innate && !d.skill).map((d) => d.id);
      const sig = stampDefs.find((d) => d.courier === c && d.innate)!.id;
      expect(activeSynergies([sig, ...own.slice(0, 2)])).not.toContainEqual(m);
      expect(activeSynergies(own.slice(0, 3))).toContainEqual(m);
    }
    const p = perksFor(stampDefs.filter((d) => d.courier === 'bruno' && !d.innate && !d.skill).slice(0, 3).map((d) => d.id));
    expect(p.steady).toBe(1);
  });

  it('five Stamps of one tag make the tier-2 set on top of the first', () => {
    const tier2 = synergyDefs.filter((s) => s.count === 5);
    expect(tier2).toHaveLength(5);
    for (const t of tier2) {
      // Copies stack in a round, so a common's copies count too.
      const one = stampDefs.filter((d) => d.tags.includes(t.tag!) && !d.courier).map((d) => d.id);
      const tagged = [...one, ...one, ...one];
      expect(activeSynergies(tagged.slice(0, 4)).map((s) => s.name)).not.toContain(t.name);
      expect(activeSynergies(tagged.slice(0, 5)).map((s) => s.name)).toContain(t.name);
    }
  });

  it('combos are pairs of real Stamps, found when both are in the book, and recorded at the round end', () => {
    expect(comboDefs.length).toBeGreaterThanOrEqual(10);
    for (const c of comboDefs) for (const id of c.needs) expect(getStampDef(id)).toBeTruthy();
    const c = comboDefs.find((x) => x.id === 'pigeon_post')!;
    expect(combosIn([c.needs[0]!])).toEqual([]);
    expect(combosIn([...c.needs])).toContainEqual(c);
    expect(perksFor([...c.needs]).homing).toBeGreaterThan(perksFor([c.needs[0]!, c.needs[0]!]).homing);
    const end = finishRound(freshSave(), { ...at(0), ended: 'holiday', stamps: [...c.needs] });
    expect(end.reward.combos).toContain('pigeon_post');
    expect(end.save.meta.combos).toContain('pigeon_post');
    expect(finishRound(end.save, { ...at(0), ended: 'holiday', stamps: [...c.needs] }).reward.combos).toEqual([]);
  });
});

describe('M19a: the clock stops in a dialogue (solo)', () => {
  it('solo: a scene holds the clock and the mail; co-op keeps running', async () => {
    const run = at(0);
    const w = await createWorld(daySeed(run), 1, { plan: planDay(roundPlanOptions(run)), dayLength: ROUND.dayLength });
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
    const p = w.state.players[0]!;
    p.scene = { npcId: 'aino_baker', line: 0, lineCount: 99 } as unknown as typeof p.scene;
    expect(dialoguePause(w.state)).toBe(true);
    const tick = w.state.tick;
    for (let i = 0; i < TICK_RATE * 2; i++) tickAs(w, 0);
    expect(w.state.tick).toBe(tick);
    p.scene = null;
    tickAs(w, 0);
    expect(w.state.tick).toBe(tick + 1);
    expect(dialoguePause({ players: [{ active: true, scene: {} }, { active: true, scene: null }] })).toBe(false);
    expect(dialoguePause({ players: [{ active: true, scene: {} }, { active: false, scene: null }] })).toBe(true);
  });
});
