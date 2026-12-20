import { describe, expect, it } from 'vitest';
import { getParcelDef } from '../src/sim/content';
import { INTRO, introDay, planDay } from '../src/sim/dayplan';
import { districtAt, level } from '../src/sim/level';

const traitsOf = (p: ReturnType<typeof planDay>) => p.parcels.flatMap((q) => getParcelDef(q.defId).traits);
const day = (n: number, seed: number, rank = 5) => planDay({ seed, players: 1, dayNumber: n, intro: introDay(n), teamRank: rank });

describe('M29 step 7: a new courier\'s first five days', () => {
  it('only days 1–5 are intro days', () => {
    expect([0, 1, 5, 6, 40].map(introDay)).toEqual([undefined, 1, 5, undefined, undefined]);
  });

  it('day 1: plain mail only (no hot, cold, fragile, secret or wriggling parcels, no two-person parcel) and a quiet day', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const p = day(1, seed);
      expect(traitsOf(p).every((t) => INTRO[1]!.allow.includes(t))).toBe(true);
      expect(p.parcels.some((q) => getParcelDef(q.defId).size === 'duo')).toBe(false);
      expect(p.event).toBe('none');
    }
  });

  it('day 2 brings hot and cold mail (at least two), day 3 fragile (at least two), neither brings the next day\'s kind', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const two = traitsOf(day(2, seed));
      expect(two.filter((t) => t === 'hot' || t === 'cold').length).toBeGreaterThanOrEqual(2);
      expect(two).not.toContain('fragile');
      const three = traitsOf(day(3, seed));
      expect(three.filter((t) => t === 'fragile').length).toBeGreaterThanOrEqual(2);
      expect(three).not.toContain('secret');
    }
  });

  it('day 4 closes the Grand Bridge and sends one harbour parcel to Old Town (a throw crosses); before Old Town opens it is a quiet day', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const p = day(4, seed);
      expect(p.event).toBe('bridge');
      const homes = new Map(level.npcs.map((n) => [n.id, n.pos]));
      expect(p.parcels.some((q) => districtAt(q.spawn[0], q.spawn[2]) === 'harbour' && districtAt(homes.get(q.recipientId)![0]!, homes.get(q.recipientId)![2]!) === 'oldtown')).toBe(true);
      expect(day(4, seed, 1).event).toBe('none');
    }
  });

  it('day 5 washes a bottle ashore in an open district; later days run as usual (no bottle in free play)', () => {
    for (const rank of [1, 5]) {
      const p = day(5, 3, rank);
      const h = p.surprises?.happenings.find((x) => x.id === 'bottle');
      expect(h?.parcel).toMatchObject({ defId: 'bottle_message', surprise: 'bottle' });
      expect(rank === 1 ? districtAt(h!.spot![0], h!.spot![2]) : 'any').toBe(rank === 1 ? 'harbour' : 'any');
    }
    expect(day(6, 3).surprises).toBeUndefined();
  });

  it('the intro never changes a round day, and the dawn mail of day 6+ is what it always was', () => {
    expect(day(6, 9)).toEqual(planDay({ seed: 9, players: 1, dayNumber: 6, teamRank: 5 }));
  });
});
