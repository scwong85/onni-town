import { describe, expect, it } from 'vitest';
import { roundLogText } from '../src/save/roundlog';
import { migrate } from '../src/save/migrate';
import { finishRound } from '../src/save/save';
import { freshSave, ROUND_LOG_MAX } from '../src/save/types';
import { newRun, settleDay, type RunState } from '../src/sim/round';

const finished = (seed: number): RunState => {
  const run: RunState = { ...newRun(seed, { slots: true }, 'kai', [], [], 2), dawnPick: undefined, stamps: ['tailwind'] };
  settleDay(run, { warmth: 30, coins: 50, broken: 1, threeStars: 2, leftover: [] });
  return { ...run, ended: 'won' };
};

describe('balancing pass: the Round log (save v11)', () => {
  it('a finished round is logged, newest first, at most 20', () => {
    let s = freshSave();
    for (let i = 0; i < ROUND_LOG_MAX + 3; i++) s = finishRound(s, finished(i), `2026-12-09T10:${String(i).padStart(2, '0')}:00Z`).save;
    expect(s.meta.roundLog).toHaveLength(ROUND_LOG_MAX);
    const top = s.meta.roundLog[0]!;
    expect(top).toMatchObject({ courier: 'kai', ascension: 2, relaxed: false, seed: ROUND_LOG_MAX + 2, ended: 'won', stamps: ['tailwind'] });
    expect(top.days[0]).toMatchObject({ day: 1, warmth: 30, broken: 1 });
    // It survives a save and a load.
    expect(migrate(JSON.parse(JSON.stringify(s))).meta.roundLog).toEqual(s.meta.roundLog);
  });

  it('as text: one block a round, a line a day, and the book', () => {
    const s = finishRound(freshSave(), finished(7), '2026-12-09T10:00:00Z').save;
    const text = roundLogText(s.meta.roundLog);
    expect(text).toContain('2026-12-09 10:00 · kai A2 · seed 7 · won');
    expect(text).toMatch(/Day 1 .*: stars 30\/\d+ met, coins \+\d+, broken 1, late mail left 0/);
    expect(text).toContain('Book: Tailwind');
    expect(roundLogText([])).toBe('No rounds finished yet.');
    // M30: a day played with Goodwill still reads as it was.
    const old = migrate(JSON.parse(JSON.stringify({ ...s, meta: { ...s.meta, roundLog: [{ ...s.meta.roundLog[0]!, days: [{ ...s.meta.roundLog[0]!.days[0]!, goodwill: -2 }] }] } })));
    expect(roundLogText(old.meta.roundLog)).toMatch(/warmth 30\/\d+ met, coins \+\d+, Goodwill -2/);
  });

  it('a v10 save gets an empty log; junk in the log is dropped', () => {
    const v10 = { ...freshSave(), version: 10, meta: { postStamps: 1, stampsUnlocked: [], couriers: {}, combos: [] } };
    const m = migrate(v10);
    expect(m.version).toBe(34);
    expect(m.meta.roundLog).toEqual([]);
    const junk = migrate({ ...freshSave(), meta: { ...freshSave().meta, roundLog: [null, 3, { courier: 'siri', days: [{ day: 'x' }], stamps: ['nope', 'tailwind'] }] } });
    expect(junk.meta.roundLog).toHaveLength(1);
    expect(junk.meta.roundLog[0]).toMatchObject({ courier: 'siri', stamps: ['tailwind'], days: [{ day: 0 }] });
  });
});
