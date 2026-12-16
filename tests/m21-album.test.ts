import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { applyRoundDay, finishRound, freshSave, recordEventSeen, recordFavour } from '../src/save/save';
import { newRun } from '../src/sim/round';

const delivery = (defId: string, stars: number) => ({
  parcelUid: 0, npcId: 'aino_baker', stars, warmth: stars, tip: 0, golden: false, tick: 10, playerId: 0, defId, urgentBonus: false, forPlayer: -1,
});

describe('M21: album records (save v12)', () => {
  it('a parcel\'s first delivery records the courier, the round and the day; later ones only count', () => {
    const run = newRun(5, { goodwill: true, slots: true });
    let s = applyRoundDay(freshSave(), { deliveries: [delivery('cake', 2)] }, { courier: 'kai', card: run.card, day: 3 }).save;
    s = applyRoundDay(s, { deliveries: [delivery('cake', 3)] }, { courier: 'ronja', card: run.card, day: 4 }).save;
    expect(s.album.parcels.cake).toEqual({ delivered: 2, bestStars: 3, first: { courier: 'kai', round: 1, day: 3 } });
  });

  it('events are recorded once, when first seen on the shop table', () => {
    const s0 = freshSave();
    expect(recordEventSeen(s0, {})).toBe(s0);
    const s1 = recordEventSeen(s0, { event: { id: 'sauna', done: false } });
    expect(s1.album.events).toEqual(['sauna']);
    expect(recordEventSeen(s1, { event: { id: 'sauna', done: true } }).album.events).toEqual(['sauna']);
  });

  it('favours count, and keep who did them first', () => {
    let s = recordFavour(freshSave(), 'aino_glasses', { courier: 'wilma', round: 2, day: 3 });
    s = recordFavour(s, 'aino_glasses', { courier: 'bruno', round: 4, day: 2 });
    expect(s.album.favours.aino_glasses).toEqual({ done: 2, first: { courier: 'wilma', round: 2, day: 3 } });
  });

  it('a won round counts a Festival won for its courier; a lost one does not', () => {
    const run = newRun(9, { goodwill: true, slots: true });
    run.ended = 'won';
    const won = finishRound(freshSave(), run).save;
    expect(won.meta.couriers.ronja!.festivalsWon).toBe(1);
    const lost = finishRound(won, { ...run, ended: 'holiday' }).save;
    expect(lost.meta.couriers.ronja!.festivalsWon).toBe(1);
  });

  it('v11 → v12 keeps the old album, fills the new fields and drops junk', () => {
    const v11 = {
      ...freshSave(), version: 11,
      meta: { ...freshSave().meta, couriers: { siri: { ascension: 3, bestScore: 200, wins: 3, rounds: 5 } } },
      album: { parcels: { cake: { delivered: 4, bestStars: 3, first: { courier: 'siri', round: 1 } } }, cards: ['market_day'], festivals: ['midsummer'] },
    } as unknown;
    const m = migrate(v11);
    expect(m.version).toBe(21);
    expect(m.album).toEqual({ parcels: { cake: { delivered: 4, bestStars: 3, first: { courier: 'siri', round: 1 } } }, cards: ['market_day'], festivals: ['midsummer'], favours: {}, events: [], badges: {}, scenarios: {} });
    expect(m.meta.couriers.siri).toEqual({ ascension: 3, bestScore: 200, wins: 3, rounds: 5, festivalsWon: 0 });
    const junk = migrate({ ...freshSave(), album: { ...freshSave().album, favours: { nope: { done: 1 }, aino_glasses: { done: 2, first: { courier: 'kai', round: 1, day: 2 } } }, events: ['sauna', 'bogus'] } });
    expect(junk.album.favours).toEqual({ aino_glasses: { done: 2, first: { courier: 'kai', round: 1, day: 2 } } });
    expect(junk.album.events).toEqual(['sauna']);
    expect(migrate(freshSave())).toEqual(freshSave());
  });
});
