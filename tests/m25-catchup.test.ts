import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { finishRound, freshSave, pityDue, PITY_AFTER } from '../src/save/save';
import { nearMiss, newRun, takeDawnSafety, type DaySummary, type RunState } from '../src/sim/round';
import { winPostStamps } from '../src/sim/ascension';

const day = (o: Partial<DaySummary> = {}): DaySummary => ({ day: 1, card: 'sunny_rounds', warmth: 60, target: 50, met: true, goodwill: 1, coins: 20, broken: 0, leftover: 0, ...o });
const lostAt = (level: number, festivalWarmth: number, over: Partial<DaySummary> = {}): RunState => ({
  ...newRun(9, { goodwill: true, slots: true }, 'kai'), ascension: level, day: 5, ended: 'lost', score: 100, delivered: 20, coins: 10,
  history: [day({ day: 1 }), day({ day: 2 }), day({ day: 3 }), day({ day: 4 }), day({ day: 5, warmth: festivalWarmth, target: 100, met: false, ...over })],
} as RunState);

describe('M25 near-miss pay', () => {
  it('a Festival lost within a fifth of its target pays half a win bonus and says why', () => {
    const miss = nearMiss(lostAt(6, 85, { leftover: 3 }))!;
    expect(miss.postStamps).toBe(Math.floor(winPostStamps(6) / 2));
    expect(miss.why).toMatch(/3 parcels were still waiting/);
    expect(nearMiss(lostAt(6, 75))).toBeNull();
    expect(nearMiss({ ...lostAt(6, 85), ended: 'won' })).toBeNull();
  });
  it('finishRound adds it to the post stamps', () => {
    const near = finishRound(freshSave(), lostAt(6, 85));
    const far = finishRound(freshSave(), lostAt(6, 40));
    expect(near.reward.nearMiss).toBeTruthy();
    expect(far.reward.nearMiss).toBeUndefined();
    expect(near.save.meta.postStamps - far.save.meta.postStamps).toBe(near.reward.nearMiss!.postStamps + (near.reward.postSplit!.score - far.reward.postSplit!.score));
  });
});

describe('M25 pity pick', () => {
  it('three lost rounds in a row at a level, a win clears it, other levels are separate', () => {
    let s = freshSave();
    for (let i = 0; i < PITY_AFTER - 1; i++) s = finishRound(s, lostAt(4, 10)).save;
    expect(pityDue(s, 'kai', 4)).toBe(false);
    s = finishRound(s, lostAt(4, 10)).save;
    expect(pityDue(s, 'kai', 4)).toBe(true);
    expect(pityDue(s, 'kai', 5)).toBe(false);
    expect(pityDue(s, 'ronja', 4)).toBe(false);
    const won = finishRound(s, { ...lostAt(4, 120), ended: 'won' } as RunState).save;
    expect(pityDue(won, 'kai', 4)).toBe(false);
  });
  it('the next round opens with three Safety Stamps to take free', () => {
    const run = newRun(3, { goodwill: true, slots: true }, 'kai', [], [], 4, true);
    expect(run.dawnSafety).toHaveLength(3);
    const id = run.dawnSafety![0]!;
    takeDawnSafety(run, 0);
    expect(run.stamps).toContain(id);
    expect(run.dawnSafety).toBeUndefined();
    expect(newRun(3, { goodwill: true, slots: true }, 'kai', [], [], 4).dawnSafety).toBeUndefined();
  });
});

describe('M25 save v17', () => {
  it('v16 saves migrate: couriers at A6 open their legendaries', () => {
    const v16 = { ...freshSave(), version: 16, meta: { ...freshSave().meta, couriers: { kai: { ascension: 6, bestScore: 1, wins: 6, rounds: 6, festivalsWon: 6 } } } };
    const m = migrate(JSON.parse(JSON.stringify(v16)));
    expect(m.version).toBe(17);
    expect(m.meta.stampsUnlocked).toContain('hall_of_fame_arm');
    expect(m.meta.couriers.kai!.lossStreak).toBeUndefined();
  });
  it('loss streaks survive a load and junk is dropped', () => {
    const s = freshSave();
    s.meta.couriers.kai = { ascension: 3, bestScore: 0, wins: 0, rounds: 3, festivalsWon: 0, lossStreak: { '3': 2 } };
    const raw = JSON.parse(JSON.stringify(s));
    raw.meta.couriers.kai.lossStreak = { '3': 2, '99': 4, x: 1, '2': -1 };
    expect(migrate(raw).meta.couriers.kai!.lossStreak).toEqual({ '3': 2 });
  });
});
