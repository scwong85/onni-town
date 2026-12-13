import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { buyCosmeticWithPostStamps, finishRound, freshSave, owns } from '../src/save/save';
import type { PlayerSave } from '../src/save/types';
import { badgeDefs } from '../src/sim/badges';
import { commissionDefs, commissionMet, commissionsEarned, commissionState, getCommission } from '../src/sim/commissions';
import { cosmeticDefs, getCosmetic, isEarned } from '../src/sim/content';
import { courierDefs, dayCards, festivalDefs, newRun, type DaySummary, type RunState } from '../src/sim/round';

const day = (o: Partial<DaySummary> = {}): DaySummary => ({ day: 1, card: 'sunny_rounds', warmth: 60, target: 50, met: true, goodwill: 1, coins: 20, broken: 0, leftover: 0, ...o });
const run = (courier: string, o: Partial<RunState> = {}, days: Partial<DaySummary>[] = [{}, {}, {}, {}, {}]): RunState => ({
  ...newRun(7, { goodwill: true, slots: true }, courier), day: 6, ended: 'won', score: 200, delivered: 30, coins: 40,
  history: days.map((d, i) => day({ day: i + 1, broken: 1, ...d })), ...o,
});
const job = (id: string) => getCommission(id)!;

describe('A5: commissions', () => {
  it('the data refers to real cards, Festivals, badges, couriers and earned cosmetics', () => {
    expect(new Set(commissionDefs.map((c) => c.id)).size).toBe(commissionDefs.length);
    for (const c of commissionDefs) {
      if (c.courier) expect(courierDefs.map((d) => d.id)).toContain(c.courier);
      const t = c.test;
      if (t.kind === 'card') expect(dayCards.map((d) => d.id)).toContain(t.card);
      if (t.kind === 'festival') expect(festivalDefs.map((d) => d.id)).toContain(t.festival);
      if (t.kind === 'badge') expect(badgeDefs.map((d) => d.id)).toContain(t.badge);
      if (c.reward.cosmetic) expect(getCosmetic(c.reward.cosmetic)?.commission).toBe(c.id);
      expect(c.reward.postStamps).toBeGreaterThan(0);
    }
    for (const p of cosmeticDefs.filter((x) => x.commission)) expect(job(p.commission!).reward.cosmetic).toBe(p.id);
    // Every courier has their own commissions.
    for (const d of courierDefs) expect(commissionDefs.filter((c) => c.courier === d.id).length).toBeGreaterThanOrEqual(2);
  });

  it('a card commission needs that card met, by that courier, at its level or higher', () => {
    const j = job('bruno_market');
    const days = [{}, { card: 'lantern_market' }, {}, {}, {}];
    expect(commissionMet(j, run('bruno', { ascension: 2 }, days))).toBe(true);
    expect(commissionMet(j, run('bruno', { ascension: 1 }, days))).toBe(false); // too low
    expect(commissionMet(j, run('kai', { ascension: 2 }, days))).toBe(false); // someone else
    expect(commissionMet(j, run('bruno', { ascension: 2 }, [{}, { card: 'lantern_market', met: false }, {}, {}, {}]))).toBe(false);
    // Lost rounds count: only the day matters.
    expect(commissionMet(j, run('bruno', { ascension: 2, ended: 'holiday' }, days))).toBe(true);
  });

  it('Festival, tough-day, badge and every-courier tests', () => {
    expect(commissionMet(job('bruno_lantern'), run('bruno', { ascension: 4, festival: 'lantern_festival' }))).toBe(true);
    expect(commissionMet(job('bruno_lantern'), run('bruno', { ascension: 4, festival: 'lantern_festival', ended: 'holiday' }))).toBe(false);
    expect(commissionMet(job('bruno_lantern'), run('bruno', { ascension: 4, festival: 'wedding' }))).toBe(false);
    // Wilma: Kite Hill is tough for her.
    expect(commissionMet(job('wilma_tough'), run('wilma', { ascension: 3 }, [{}, { card: 'kite_hill' }, {}, {}, {}]))).toBe(true);
    expect(commissionMet(job('wilma_tough'), run('wilma', { ascension: 3 }, [{}, { card: 'sunny_rounds' }, {}, {}, {}]))).toBe(false);
    expect(commissionMet(job('tough_two'), run('wilma', { ascension: 5 }, [{}, { card: 'kite_hill' }, { card: 'ice_fair' }, {}, {}]))).toBe(true);
    expect(commissionMet(job('tough_two'), run('wilma', { ascension: 5 }, [{}, { card: 'kite_hill' }, {}, {}, {}]))).toBe(false);
    // Steady Hands: nothing broken.
    const clean = [{ broken: 0 }, { broken: 0 }, { broken: 0 }, { broken: 0 }, { broken: 0 }];
    expect(commissionMet(job('steady_six'), run('kai', { ascension: 6 }, clean))).toBe(true);
    expect(commissionMet(job('steady_six'), run('kai', { ascension: 6 }))).toBe(false);
    const all = Object.fromEntries(courierDefs.map((c) => [c.id, 1]));
    expect(commissionMet(job('every_courier'), run('kai'), all)).toBe(true);
    expect(commissionMet(job('every_courier'), run('kai'), { ...all, siri: 0 })).toBe(false);
  });

  it('a round pays each new commission once: post stamps, the record, and its wardrobe piece', () => {
    const s0 = freshSave();
    const r = run('bruno', { ascension: 4, festival: 'lantern_festival' }, [{}, { card: 'lantern_market' }, {}, {}, {}]);
    const a = finishRound(s0, r);
    expect(a.reward.commissions).toEqual(['bruno_market', 'bruno_lantern']);
    expect(a.save.meta.commissions).toEqual(['bruno_market', 'bruno_lantern']);
    expect(a.save.meta.postStamps).toBe(s0.meta.postStamps + a.reward.postStamps + 15 + 25);
    expect(owns(a.save, 'satchel_lantern')).toBe(true);
    expect(owns(s0, 'satchel_lantern')).toBe(false);
    // The same round again pays nothing new.
    const b = finishRound(a.save, r);
    expect(b.reward.commissions).toBeUndefined();
    expect(b.save.meta.postStamps).toBe(a.save.meta.postStamps + b.reward.postStamps);
    expect(commissionsEarned(r, a.save.meta.commissions)).toEqual([]);
  });

  it('the last courier to win completes The Whole Post Office', () => {
    const s = freshSave();
    s.meta.couriers = Object.fromEntries(courierDefs.filter((c) => c.id !== 'siri').map((c) => [c.id, { ascension: 1, bestScore: 1, wins: 1, rounds: 1, festivalsWon: 1 }]));
    expect(finishRound(s, run('siri', { ended: 'holiday' })).reward.commissions ?? []).not.toContain('every_courier');
    const won = finishRound(s, run('siri'));
    expect(won.reward.commissions).toContain('every_courier');
    expect(owns(won.save, 'hat_postmaster')).toBe(true);
  });

  it('commission pieces are earned, never sold', () => {
    const s: PlayerSave = { ...freshSave(), meta: { ...freshSave().meta, postStamps: 999 } };
    for (const p of cosmeticDefs.filter((x) => x.commission)) {
      expect(isEarned(p)).toBe(true);
      expect(buyCosmeticWithPostStamps(s, p.id)).toBeNull();
    }
  });

  it('the board: done, open, or locked until the courier opens the level', () => {
    const j = job('siri_market');
    expect(commissionState(j, [], { siri: 2 })).toBe('locked');
    expect(commissionState(j, [], { siri: 3 })).toBe('open');
    expect(commissionState(j, ['siri_market'], {})).toBe('done');
    // A general one opens with any courier's level.
    expect(commissionState(job('tough_two'), [], { kai: 5 })).toBe('open');
    expect(commissionState(job('tough_two'), [], { kai: 4, ronja: 2 })).toBe('locked');
  });

  it('a v14 save migrates to v15 with no commissions; junk ids are dropped', () => {
    const v14 = { ...freshSave(), version: 14, meta: { ...freshSave().meta } } as Record<string, unknown>;
    delete (v14.meta as Record<string, unknown>).commissions;
    const m = migrate(JSON.parse(JSON.stringify(v14)));
    expect(m.version).toBe(18);
    expect(m.meta.commissions).toEqual([]);
    const junk = { ...freshSave(), meta: { ...freshSave().meta, commissions: ['kai_kites', 'nope', 'kai_kites'] } };
    expect(migrate(JSON.parse(JSON.stringify(junk))).meta.commissions).toEqual(['kai_kites']);
  });
});
