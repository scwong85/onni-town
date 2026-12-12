import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { finishRound, freshSave } from '../src/save/save';
import { levelFor, planDay } from '../src/sim/dayplan';
import { level as baseLevel } from '../src/sim/level';
import { newRun, type DaySummary, type RunState } from '../src/sim/round';
import { getTrophy, trophiesEarned, trophyBoxes, trophyDefs } from '../src/sim/trophies';

const day = (o: Partial<DaySummary> = {}): DaySummary => ({ day: 1, card: 'sunny_rounds', warmth: 60, target: 50, met: true, goodwill: 1, coins: 20, broken: 0, leftover: 0, ...o });
const round = (courier: string, ascension: number, ended = 'won'): RunState => ({
  ...newRun(7, { goodwill: true, slots: true }, courier), ascension, day: 6, ended, score: 200, delivered: 30, coins: 40,
  history: [1, 2, 3, 4, 5].map((d) => day({ day: d })),
} as RunState);

describe('A7: town trophies', () => {
  it('three trophies at A5, A10 and A15, each with solid parts', () => {
    expect(trophyDefs.map((t) => [t.id, t.level])).toEqual([['bandstand', 5], ['lantern_arch', 10], ['statue', 15]]);
    for (const t of trophyDefs) expect(t.boxes.length).toBeGreaterThan(0);
    expect(trophiesEarned(4, []).length).toBe(0);
    expect(trophiesEarned(12, []).map((t) => t.id)).toEqual(['bandstand', 'lantern_arch']);
    expect(trophiesEarned(15, [{ id: 'bandstand' }]).map((t) => t.id)).toEqual(['lantern_arch', 'statue']);
  });

  it('a won round at the level builds it once, in honour of that courier; a lost one builds nothing', () => {
    const s = freshSave();
    s.meta.couriers.wilma = { ascension: 5, bestScore: 0, wins: 5, rounds: 5, festivalsWon: 5 };
    const lost = finishRound(s, round('wilma', 5, 'goodwill'));
    expect(lost.save.meta.trophies).toEqual([]);
    expect(lost.reward.trophies).toBeUndefined();
    const a = finishRound(s, round('wilma', 5));
    expect(a.save.meta.trophies).toEqual([{ id: 'bandstand', courier: 'wilma', level: 5 }]);
    expect(a.reward.trophies).toEqual(['bandstand']);
    const b = finishRound(a.save, round('kai', 7));
    expect(b.save.meta.trophies).toHaveLength(1);
    expect(b.reward.trophies).toBeUndefined();
  });

  it('built trophies travel in the plan and are solid where they stand', () => {
    const built = [{ id: 'bandstand', courier: 'bruno', level: 5 }, { id: 'statue', courier: 'siri', level: 15 }];
    const plan = planDay({ seed: 3, players: 1, trophies: built });
    expect(plan.trophies).toEqual(built);
    expect(planDay({ seed: 3, players: 1 }).trophies).toBeUndefined();
    const boxes = trophyBoxes(built);
    expect(boxes).toHaveLength(2);
    const lv = levelFor(plan);
    const st = getTrophy('statue')!;
    expect(lv.boxes.some((b) => b.pos[0] === st.pos[0] && b.pos[2] === st.pos[2] && b.size[1] === 1.2)).toBe(true);
    expect(levelFor(planDay({ seed: 3, players: 1 })).boxes.length).toBe(lv.boxes.length - 2);
  });

  it('trophies stand clear of the town: no level box overlaps their footprint', () => {
    for (const t of trophyDefs) for (const b of trophyBoxes([{ id: t.id }])) {
      const hit = baseLevel.boxes.filter((o) => o.pos[1] + o.size[1] / 2 > 0.15
        && Math.abs(o.pos[0] - b.pos[0]) < (o.size[0] + b.size[0]) / 2 && Math.abs(o.pos[2] - b.pos[2]) < (o.size[2] + b.size[2]) / 2
        && o.pos[1] - o.size[1] / 2 < b.pos[1] + b.size[1] / 2);
      expect(hit, t.id).toEqual([]);
    }
  });

  it('a v15 save migrates to v16, building what past wins earned; junk is dropped', () => {
    const v15 = JSON.parse(JSON.stringify({ ...freshSave(), version: 15 })) as Record<string, any>;
    delete v15.meta.trophies;
    v15.meta.couriers = { ronja: { ascension: 6, bestScore: 0, wins: 6, rounds: 6, festivalsWon: 6 }, kai: { ascension: 12, bestScore: 0, wins: 12, rounds: 12, festivalsWon: 12 } };
    const m = migrate(v15);
    expect(m.version).toBe(16);
    expect(m.meta.trophies).toEqual([{ id: 'bandstand', courier: 'kai', level: 11 }, { id: 'lantern_arch', courier: 'kai', level: 11 }]);
    // A won A15 round in the log builds the statue (and the rest) for that courier.
    const v15b = JSON.parse(JSON.stringify(v15));
    v15b.meta.roundLog = [{ at: '', courier: 'siri', ascension: 15, relaxed: false, seed: 1, ended: 'won', score: 1, days: [], stamps: [] }];
    expect(migrate(v15b).meta.trophies.map((t) => `${t.id}:${t.courier}`)).toEqual(['bandstand:siri', 'lantern_arch:siri', 'statue:siri']);
    const fresh = JSON.parse(JSON.stringify({ ...freshSave(), version: 15 }));
    delete fresh.meta.trophies;
    expect(migrate(fresh).meta.trophies).toEqual([]);
    const junk = { ...freshSave(), meta: { ...freshSave().meta, trophies: [{ id: 'nope', courier: 'kai', level: 1 }, { id: 'statue', courier: 'kai', level: 15 }, { id: 'statue', courier: 'ronja', level: 15 }, 'x'] } };
    expect(migrate(JSON.parse(JSON.stringify(junk))).meta.trophies).toEqual([{ id: 'statue', courier: 'kai', level: 15 }]);
  });
});
