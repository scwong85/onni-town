import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { buyCosmeticWithPostStamps, equipCosmetic, finishRound, freshSave, lookOf, owns } from '../src/save/save';
import type { PlayerSave } from '../src/save/types';
import { winPostStamps } from '../src/sim/ascension';
import { badgeDefs, badgesFor, topBadges } from '../src/sim/badges';
import { cosmeticDefs, milestonesOf } from '../src/sim/content';
import { masterTitle, milestones, milestonesBetween, nextMilestone, sealTier } from '../src/sim/milestones';
import { courierDefs, newRun, postStampsFor, postStampsSplit, type DaySummary, type RunState } from '../src/sim/round';

const day = (o: Partial<DaySummary> = {}): DaySummary => ({ day: 1, card: 'sunny_rounds', warmth: 60, target: 50, met: true, goodwill: 1, coins: 20, broken: 0, leftover: 0, ...o });
/** A finished round: five days, a book, at a level. */
const finished = (o: Partial<RunState> = {}, days: Partial<DaySummary>[] = [{}, {}, {}, {}, {}]): RunState => ({
  ...newRun(7, { goodwill: true, slots: true }, 'bruno'),
  day: 6, ended: 'won', score: 200, delivered: 30, coins: 40, stamps: ['tailwind', 'good_boy+'],
  history: days.map((d, i) => day({ day: i + 1, ...d })), ...o,
});
const withCourier = (s: PlayerSave, id: string, ascension: number): PlayerSave =>
  ({ ...s, meta: { ...s.meta, couriers: { ...s.meta.couriers, [id]: { ascension, bestScore: 0, wins: ascension, rounds: ascension, festivalsWon: 0 } } } });

describe('M24: post stamps grow with the level', () => {
  it('a win pays +10 plus 2 a level; a loss pays only the score', () => {
    expect(winPostStamps(0)).toBe(10);
    expect(winPostStamps(9)).toBe(28);
    const won = finished({ ascension: 9 });
    expect(postStampsSplit(won)).toEqual({ score: Math.round(won.score * 1.45 / 10), win: 28 });
    expect(postStampsFor(won)).toBe(postStampsSplit(won).score + 28);
    expect(postStampsSplit(finished({ ended: 'holiday', ascension: 9 })).win).toBe(0);
  });
});

describe('M24: round badges', () => {
  it('each badge has a rule; a clean round earns the clean ones, rarest first, three shown', () => {
    expect(new Set(badgeDefs.map((b) => b.id)).size).toBe(badgeDefs.length);
    const clean = finished();
    const got = badgesFor(clean);
    expect(got).toEqual(expect.arrayContaining(['no_breakages', 'every_target', 'clean_desk', 'steady_goodwill']));
    expect(got[0]).toBe('steady_goodwill'); // the rarest first
    expect(topBadges(clean)).toHaveLength(3);
    expect(badgesFor(clean)).toEqual(got); // the same run, the same badges
  });

  it('a messy round earns fewer; the stat badges follow their numbers', () => {
    const messy = finished({ delivered: 45, coins: 120, ended: 'lost' }, [{ broken: 2, goodwill: -1 }, { leftover: 3 }, { met: false }, {}, { warmth: 52 }]);
    const got = badgesFor(messy);
    expect(got).not.toContain('no_breakages');
    expect(got).not.toContain('every_target');
    expect(got).not.toContain('clean_desk');
    expect(got).not.toContain('steady_goodwill');
    expect(got).not.toContain('close_call'); // it was lost
    expect(got).toEqual(expect.arrayContaining(['busy_bee', 'full_purse']));
    expect(badgesFor(finished({}, [{}, {}, {}, {}, { warmth: 53, target: 50 }]))).toContain('close_call');
    expect(badgesFor(finished({}, [{ warmth: 80, target: 50 }]))).toContain('overachiever');
    expect(badgesFor(finished({ ascension: 10 }))).toContain('high_climber');
  });
});

describe('M24: courier milestones', () => {
  it('every courier has a coat, hat, satchel and umbrella at A3/6/9/12 and a title at A15', () => {
    for (const c of courierDefs) {
      const ms = milestones(c.id);
      expect(ms.map((m) => m.level)).toEqual([3, 6, 9, 12, 15]);
      expect(milestonesOf(c.id).map((d) => d.slot)).toEqual(['outfit', 'hat', 'satchel', 'umbrella']);
      expect(ms[4]!.title).toBe(c.masterTitle);
    }
    expect(nextMilestone('bruno', 0)!.level).toBe(3);
    expect(nextMilestone('bruno', 6)!.level).toBe(9);
    expect(nextMilestone('bruno', 15)).toBeUndefined();
    expect(milestonesBetween('bruno', 5, 6).map((m) => m.level)).toEqual([6]);
    expect(masterTitle('bruno', 14)).toBeNull();
    expect(masterTitle('bruno', 15)).toBe('Master Hauler');
  });

  it('milestone pieces are owned once the courier is that high, can be worn by anyone, and are never sold', () => {
    const coat = milestonesOf('bruno')[0]!;
    const rich = { ...freshSave(), coins: 9999, meta: { ...freshSave().meta, postStamps: 9999 } };
    expect(owns(rich, coat.id)).toBe(false);
    expect(equipCosmetic(rich, coat.id, 'bruno')).toBeNull();
    expect(buyCosmeticWithPostStamps(rich, coat.id, 'bruno')).toBeNull();
    const high = withCourier(rich, 'bruno', 3);
    expect(owns(high, coat.id)).toBe(true);
    expect(owns(high, milestonesOf('bruno')[1]!.id)).toBe(false);
    const dressed = equipCosmetic(high, coat.id, 'kai')!;
    expect(lookOf(dressed, 'kai').outfit).toBe(coat.id);
    // A save that loses the level (it can't, but a hand-edited one) stops showing the piece.
    expect(lookOf({ ...dressed, meta: { ...dressed.meta, couriers: {} } }, 'kai').outfit).toBeUndefined();
    expect(cosmeticDefs.filter((c) => c.milestone).every((c) => c.cost === 0 && !c.shop)).toBe(true);
  });

  it('a win that opens a milestone level names it in the reward', () => {
    const s = withCourier(freshSave(), 'bruno', 5);
    const { reward, save } = finishRound(s, finished({ ascension: 5 }));
    expect(reward.ascensionOpened).toBe(6);
    expect(reward.milestones!.map((m) => m.level)).toEqual([6]);
    expect(owns(save, milestonesOf('bruno')[1]!.id)).toBe(true);
    expect(finishRound(s, finished({ ascension: 4 })).reward.milestones).toEqual([]);
  });
});

describe('M24: Stamp seals and badges in the save (v14)', () => {
  it('a win seals its book at the level (base ids); a higher win raises a seal, a lower one keeps it; a loss seals nothing', () => {
    const s = withCourier(freshSave(), 'bruno', 9);
    const a = finishRound(s, finished({ ascension: 6 }));
    expect(a.save.meta.stampSeals).toEqual({ tailwind: 6, good_boy: 6 });
    expect(a.reward.seals).toEqual([{ id: 'tailwind', level: 6 }, { id: 'good_boy', level: 6 }]);
    const b = finishRound(a.save, finished({ ascension: 3, stamps: ['tailwind'] }));
    expect(b.save.meta.stampSeals.tailwind).toBe(6);
    expect(b.reward.seals).toEqual([]);
    const c = finishRound(b.save, finished({ ascension: 7, stamps: ['tailwind'] }));
    expect(c.save.meta.stampSeals.tailwind).toBe(7);
    expect(c.reward.seals).toEqual([]); // 7 is still silver
    const d = finishRound(c.save, finished({ ascension: 9, stamps: ['tailwind', 'flock'], ended: 'holiday' }));
    expect(d.save.meta.stampSeals).toEqual(c.save.meta.stampSeals);
    expect(sealTier(0).id).toBe('plain');
    expect(sealTier(10).id).toBe('gold');
    expect(sealTier(15).id).toBe('aurora');
  });

  it('badges go into the round log and the album tally', () => {
    const { save, reward } = finishRound(freshSave(), finished());
    expect(save.meta.roundLog[0]!.badges).toEqual(reward.badges);
    for (const b of badgesFor(finished())) expect(save.album.badges[b]).toBe(1);
  });

  it('v13 → v14 seeds the seals from the Round log’s won rounds and starts the badge tally empty; junk is dropped', () => {
    const log = [
      { at: 'x', courier: 'kai', ascension: 4, relaxed: false, seed: 1, ended: 'won', score: 100, days: [], stamps: ['tailwind', 'flock+'] },
      { at: 'y', courier: 'kai', ascension: 8, relaxed: false, seed: 2, ended: 'won', score: 100, days: [], stamps: ['flock'] },
      { at: 'z', courier: 'kai', ascension: 12, relaxed: false, seed: 3, ended: 'holiday', score: 10, days: [], stamps: ['tailwind'] },
    ];
    const v13 = { ...freshSave(), version: 13, meta: { postStamps: 3, stampsUnlocked: [], couriers: {}, combos: [], roundLog: log }, album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [] } };
    const m = migrate(JSON.parse(JSON.stringify(v13)));
    expect(m.version).toBe(17);
    expect(m.meta.stampSeals).toEqual({ tailwind: 4, flock: 8 });
    expect(m.album.badges).toEqual({});
    const junk = migrate({ ...freshSave(), meta: { ...freshSave().meta, stampSeals: { tailwind: 3, nope: 4, flock: 'x' } }, album: { ...freshSave().album, badges: { busy_bee: 2, bogus: 1 } } });
    expect(junk.meta.stampSeals).toEqual({ tailwind: 3 });
    expect(junk.album.badges).toEqual({ busy_bee: 2 });
    expect(migrate(freshSave())).toEqual(freshSave());
  });
});
