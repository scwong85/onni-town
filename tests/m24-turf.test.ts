import { describe, expect, it } from 'vitest';
import { sanitizeRun } from '../src/save/migrate';
import { movementMods } from '../src/sim/carry';
import { allCrowdDefs, crowdAt, crowdCount, crowdDefs, crowdPush, marketCrowdDefs } from '../src/sim/crowd';
import { CLEAR_ENV, envFor, isMarketDay, LANTERN_ZONES, planBoxes, planDay } from '../src/sim/dayplan';
import {
  cardChoices, dayCards, getCard, localTip, newRun, roundDay, roundPlanOptions, settleDay, TURF, turfOf, type DayCard, type RunState,
} from '../src/sim/round';
import { roundPerks } from '../src/sim/stamps';
import { snackDefs } from '../src/sim/surprises';

const run = (courier: string, card: string, o: Partial<RunState> = {}): RunState => ({
  ...newRun(11, { goodwill: true, slots: true }, courier), day: 2, card, ...o,
});
const outcome = (warmth: number) => ({ warmth, coins: 0, broken: 0, threeStars: 0, leftover: [] });

describe('M24: courier turf', () => {
  it('every turf and tough tag names a courier, and a tough card has a real Snack and a hint', () => {
    const ids = ['ronja', 'kai', 'wilma', 'bruno', 'siri'];
    for (const c of dayCards) {
      for (const id of [...(c.turf ?? []), ...(c.tough ?? [])]) expect(ids).toContain(id);
      if (c.tough?.length) {
        expect(snackDefs.some((s) => s.id === c.tipSnack)).toBe(true);
        expect(c.tipText).toBeTruthy();
      }
    }
    // Every courier has at least one turf card and one tough card.
    for (const id of ids) {
      expect(dayCards.some((c) => c.turf?.includes(id))).toBe(true);
      expect(dayCards.some((c) => c.tough?.includes(id))).toBe(true);
    }
  });

  it('resolves turf, tough or neither for the courier', () => {
    const lm = getCard('lantern_market') as DayCard;
    expect(turfOf(lm, 'bruno')).toBe('turf');
    expect(turfOf(lm, 'siri')).toBe('tough');
    expect(turfOf(lm, 'kai')).toBeNull();
    expect(turfOf(undefined, 'kai')).toBeNull();
  });

  it('on turf, tips are ×1.15', () => {
    const base = roundDay(run('kai', 'lantern_market')).tipMul ?? 1;
    expect(roundDay(run('bruno', 'lantern_market')).tipMul).toBeCloseTo(base * TURF.tipMul);
    expect(roundDay(run('siri', 'lantern_market')).tipMul).toBeCloseTo(base);
  });

  it('a tough card pays its reward ×1.5 when the target is met', () => {
    const target = roundDay(run('siri', 'lantern_market')).target;
    const tough = run('siri', 'lantern_market', { coins: 0 });
    const plain = run('kai', 'lantern_market', { coins: 0 });
    const a = settleDay(tough, outcome(target + 1));
    const b = settleDay(plain, outcome(target + 1));
    expect(b.coins).toBe(25);
    expect(a.coins).toBe(Math.round(25 * TURF.toughReward));
    // A miss pays nothing either way.
    expect(settleDay(run('siri', 'lantern_market'), outcome(0)).coins).toBe(0);
  });

  it("the local tip puts the card's Snack in a pocket once a day, and only for a tough courier", () => {
    const r = run('siri', 'lantern_market', { snacks: [] });
    expect(localTip(r)).toBe('coffee');
    expect(r.snacks).toEqual(['coffee']);
    expect(localTip(r)).toBeUndefined(); // once a day
    expect(r.snacks).toEqual(['coffee']);
    const full = run('siri', 'lantern_market', { snacks: ['bun', 'map'] });
    expect(localTip(full)).toBeUndefined();
    expect(full.snacks).toEqual(['bun', 'map']);
    const turf = run('bruno', 'lantern_market', { snacks: [] });
    expect(localTip(turf)).toBeUndefined();
    expect(turf.snacks).toEqual([]);
    // The day it was given survives a reload.
    expect(sanitizeRun(JSON.parse(JSON.stringify(r)))?.tipped).toBe(2);
  });

  it("tomorrow's two cards include one marked for the courier, the same every time", () => {
    for (const courier of ['ronja', 'kai', 'wilma', 'bruno', 'siri']) {
      for (let seed = 1; seed <= 25; seed++) {
        const r = { ...newRun(seed, { goodwill: true, slots: true }, courier), day: 2 };
        const pick = cardChoices(r)!;
        expect(pick[0]).not.toBe(pick[1]);
        expect(pick.some((id) => turfOf(getCard(id) as DayCard, courier))).toBe(true);
        expect(cardChoices(r)).toEqual(pick);
      }
    }
  });
});

describe('M24: the Lantern Market', () => {
  const plan = planDay(roundPlanOptions(run('bruno', 'lantern_market')));

  it('is a market day: more walkers, stalls Bruno can break, strings that stop gliding', () => {
    expect(isMarketDay(plan)).toBe(true);
    expect(crowdCount('market')).toBe(crowdDefs.length + marketCrowdDefs.length);
    expect(crowdCount('market')).toBeGreaterThanOrEqual(crowdDefs.length * 2);
    expect(crowdCount()).toBe(crowdDefs.length);
    expect(allCrowdDefs.length).toBeGreaterThan(crowdCount('market'));
    expect(planBoxes(plan).filter((b) => b.breakable?.startsWith('lmarket:')).length).toBeGreaterThan(0);
    expect(envFor(plan).crowd).toBe('market');
    expect(envFor(plan).noGlideZones).toHaveLength(LANTERN_ZONES.length);
    expect(isMarketDay(planDay(roundPlanOptions(run('bruno', 'market_rush'))))).toBe(false);
  });

  it('market walkers are deterministic and push only on a market day', () => {
    const i = crowdDefs.length; // the first market walker
    expect(crowdAt(i, 42)).toEqual(crowdAt(i, 42));
    const c = crowdAt(i, 42);
    const at = { x: c.x + 0.3, y: 0.92, z: c.z };
    const on = crowdPush(at, 42, [], 'market'), off = crowdPush(at, 42, [], undefined);
    expect(Math.hypot(on.x, on.z)).toBeGreaterThan(Math.hypot(off.x, off.z));
  });

  it('under a lantern string a glider cannot glide; outside it they can', () => {
    const siri = roundPerks('siri', [], []);
    const z = LANTERN_ZONES[0]!;
    const under = { id: 0, pos: { x: z.pos[0], y: 2, z: z.pos[2] } };
    const away = { id: 0, pos: { x: 60, y: 2, z: 60 } };
    const env = { ...CLEAR_ENV, noGlideZones: [...LANTERN_ZONES] };
    expect(movementMods(under, [{ ...under, boosting: false }], [], siri, env).noGlide).toBe(true);
    expect(movementMods(away, [{ ...away, boosting: false }], [], siri, env).noGlide).toBe(false);
    expect(movementMods(under, [{ ...under, boosting: false }], [], siri, CLEAR_ENV).noGlide).toBe(false);
  });
});

describe('Ice Fair skaters stay off the canal obstacles', () => {
  it('no skater passes through the bridge or a moored boat', async () => {
    const { iceCrowdDefs } = await import('../src/sim/crowd');
    const boats: [number, number][] = [[-22, -27], [2, -31], [14, -26], [28, -30]];
    for (const d of iceCrowdDefs) for (const [x, z] of d.path as [number, number][]) {
      expect(x < -14.5 || x > -4.4, `bridge at ${x}`).toBe(true);
      for (const [bx, bz] of boats) expect(Math.hypot(x - bx, z - bz) > 3.3, `boat at ${bx},${bz} vs ${x},${z}`).toBe(true);
    }
  });
});
