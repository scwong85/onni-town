import { describe, expect, it } from 'vitest';
import { finishRound, freshSave } from '../src/save/save';
import { courierLetters, lettersArrived, lettersBetween, lettersOf } from '../src/sim/letters';
import { courierDefs, newRun, type DaySummary, type RunState } from '../src/sim/round';

const day = (o: Partial<DaySummary> = {}): DaySummary => ({ day: 1, card: 'sunny_rounds', warmth: 60, target: 50, met: true, goodwill: 1, coins: 20, broken: 0, leftover: 0, ...o });
const won = (courier: string, ascension: number): RunState => ({
  ...newRun(7, { goodwill: true, slots: true }, courier), ascension, day: 6, ended: 'won', score: 200, delivered: 30, coins: 40,
  history: [1, 2, 3, 4, 5].map((d) => day({ day: d })),
});

describe('A6: courier story letters', () => {
  it('five letters per courier, at A2, A5, A8, A11 and A14, with unique ids and some text', () => {
    expect(new Set(courierLetters.map((l) => l.id)).size).toBe(courierLetters.length);
    for (const c of courierDefs) {
      const ls = lettersOf(c.id);
      expect(ls.map((l) => l.level)).toEqual([2, 5, 8, 11, 14]);
      expect(new Set(ls.map((l) => l.from)).size).toBe(1); // one correspondent each
      for (const l of ls) expect(l.text.length).toBeGreaterThan(150);
    }
  });

  it('letters arrive with the opened level', () => {
    expect(lettersArrived('bruno', 0)).toEqual([]);
    expect(lettersArrived('bruno', 5).map((l) => l.id)).toEqual(['bruno_1', 'bruno_2']);
    expect(lettersArrived('bruno', 15)).toHaveLength(5);
    expect(lettersBetween('ronja', 1, 2).map((l) => l.id)).toEqual(['ronja_1']);
    expect(lettersBetween('ronja', 2, 3)).toEqual([]);
  });

  it('the win that opens A2 brings the first letter to the round end; other wins bring none', () => {
    const s = freshSave();
    s.meta.couriers.kai = { ascension: 1, bestScore: 0, wins: 1, rounds: 1, festivalsWon: 1 };
    const a = finishRound(s, won('kai', 1));
    expect(a.save.meta.couriers.kai!.ascension).toBe(2);
    expect(a.reward.letters).toEqual(['kai_1']);
    const b = finishRound(a.save, won('kai', 2)); // opens A3: no letter
    expect(b.reward.letters).toBeUndefined();
    const c = finishRound(a.save, won('kai', 0)); // below the top level: opens nothing
    expect(c.reward.letters).toBeUndefined();
  });
});
