/**
 * M23a PR 1: subclasses. Converting (a badge in the book), dormant Stamps, ranks, reverting, the offer mid-day and
 * in the shop, and the pause while a pick or an offer is open.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { convert, daySeed, newRun, removalReverts, removeStamp, ROUND, roundPlanOptions, type RunState } from '../src/sim/round';
import { activeSynergies, convertible, isDormant, liveStamps, roundPerks, subclassOf, subclassRank, styleDefs, tidySubclass } from '../src/sim/stamps';
import { createWorld, isSubclassOffer, setCourier, TICK_RATE, type World } from '../src/sim/world';
import { tickAs } from './bots';

const SHARP = ['fastball', 'curveball', 'bullseye', 'trick_shot', 'long_ball', 'steady_aim', 'bank_shot'];
const STRONG = ['quick_release', 'catchers_mitt', 'soft_hands'];

describe('M23 subclasses: the book', () => {
  it('a generalist gets no style parts; converting brings rank I and the restriction, and sends the other side to sleep', () => {
    const book = [...SHARP.slice(0, 3), ...STRONG];
    expect(subclassOf(book)).toBeUndefined();
    expect(convertible(book).map((d) => d.name).sort()).toEqual(['Sharpshooter', 'Strongarm']);
    const gen = roundPerks('kai', book, []);
    expect([gen.noRunThrow, gen.chargeRate > 1]).toEqual([0, true]); // Quick Release still works
    const conv = ['kai_sub_a', ...book];
    expect(subclassOf(conv)?.name).toBe('Sharpshooter');
    expect(subclassRank(conv)).toBe(1);
    expect(convertible(conv)).toEqual([]);
    expect(isDormant('quick_release', subclassOf(conv))).toBe(true);
    expect(liveStamps(conv)).not.toContain('quick_release');
    const k = roundPerks('kai', conv, []);
    expect(k.noRunThrow).toBe(1); // the restriction
    expect(k.chargeRate).toBe(1); // Quick Release asleep
    expect(subclassRank(['kai_sub_a', ...SHARP])).toBe(3);
  });

  it('the courier set is a generalist\'s; converted, the ranks replace it', () => {
    const book = [...SHARP.slice(0, 3)];
    expect(activeSynergies(book).map((s) => s.name)).toContain('Golden Arm');
    expect(activeSynergies(['kai_sub_a', ...book]).map((s) => s.name)).not.toContain('Golden Arm');
  });

  it('a badge short of 3 Stamps comes out: back to generalist', () => {
    expect(tidySubclass(['kai_sub_a', 'fastball', 'curveball'])).toEqual(['fastball', 'curveball']);
    expect(tidySubclass(['kai_sub_a', ...SHARP.slice(0, 3)])).toContain('kai_sub_a');
    expect(styleDefs.filter((d) => d.courier === 'kai')).toHaveLength(2);
  });
});

describe('M23 subclasses: the shop', () => {
  const run = (): RunState => ({ ...newRun(5, { goodwill: true, slots: true }, 'kai'), coins: 500, dawnPick: undefined });

  it('converts with 3 Stamps, warns before a removal that reverts, and reverts', () => {
    const r = run();
    r.stamps = SHARP.slice(0, 2);
    expect(convert(r, 'a')).toBe(false);
    r.stamps.push(SHARP[2]!);
    expect(convert(r, 'b')).toBe(false); // no Strongarm Stamps
    expect(convert(r, 'a')).toBe(true);
    expect(subclassOf(r.stamps)?.name).toBe('Sharpshooter');
    expect(convert(r, 'a')).toBe(false); // once
    expect(removalReverts(r, 'fastball')).toBe(true);
    expect(removeStamp(r, 'fastball')).toBe(true);
    expect(subclassOf(r.stamps)).toBeUndefined();
    expect(r.stamps).not.toContain('kai_sub_a');
  });
});

describe('M23 subclasses: the day', () => {
  beforeAll(async () => { await initPhysics(); });

  async function kaiWorld(stamps: string[], players = 1): Promise<World> {
    const run = { ...newRun(11, { goodwill: true, slots: true }, 'kai'), day: 2, dawnPick: undefined };
    const plan = planDay(roundPlanOptions(run));
    delete plan.schedule;
    plan.surprises = { happenings: [] };
    const w = await createWorld(daySeed(run), players, { plan, dayLength: ROUND.dayLength });
    setCourier(w, 0, { courier: 'kai', stamps: ['kai_signature', ...stamps], skills: [], gear: [] });
    return w;
  }

  it('the 3rd Sharpshooter Stamp brings the offer; picking it converts', async () => {
    const w = await kaiWorld(SHARP.slice(0, 2));
    const p = w.state.players[0]!;
    expect(p.drafts).toEqual([]);
    p.drafts.push({ round: 0, offers: [SHARP[2]!, 'fastball', 'curveball'] });
    tickAs(w, 0, { buttons: Button.PICK1 });
    expect(p.drafts).toHaveLength(1);
    expect(isSubclassOffer(p.drafts[0]!)).toBe(true);
    expect(p.drafts[0]!.offers).toEqual(['kai_sub_a']);
    tickAs(w, 0);
    tickAs(w, 0, { buttons: Button.PICK1 });
    expect(p.stamps).toContain('kai_sub_a');
    expect(p.perks.noRunThrow).toBe(1);
    expect(p.drafts).toEqual([]);
  });

  it('"Not now" pays nothing; the next Stamp of that subclass asks again; the day opens with the offer', async () => {
    const w = await kaiWorld(SHARP.slice(0, 3));
    const p = w.state.players[0]!;
    expect(p.drafts.map(isSubclassOffer)).toEqual([true]); // asked at dawn
    tickAs(w, 0, { buttons: Button.SKIP });
    expect(p.drafts).toEqual([]);
    expect(w.state.events.filter((e) => e.type === 'skip').map((e) => (e as { coins: number }).coins)).toEqual([0]);
    tickAs(w, 0);
    p.drafts.push({ round: 0, offers: [SHARP[3]!] });
    tickAs(w, 0, { buttons: Button.PICK1 });
    expect(p.drafts.map(isSubclassOffer)).toEqual([true]);
  });

  it('solo: the day waits while an offer is open, and she stands still', async () => {
    const w = await kaiWorld(SHARP.slice(0, 3));
    const p = w.state.players[0]!;
    const t0 = w.state.tick, x0 = p.pos.x;
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0, { moveX: 1 });
    expect(w.state.tick).toBe(t0);
    expect(Math.abs(p.pos.x - x0)).toBeLessThan(0.05);
    tickAs(w, 0, { buttons: Button.SKIP });
    for (let i = 0; i < 10; i++) tickAs(w, 0, { moveX: 1 });
    expect(w.state.tick).toBeGreaterThan(t0);
  });

  it('co-op: the day runs, but the chooser\'s chain waits for them', async () => {
    const w = await kaiWorld(SHARP.slice(0, 3), 2);
    setCourier(w, 1, { courier: 'siri', stamps: ['siri_signature'], skills: [], gear: [] });
    const p = w.state.players[0]!;
    expect(p.drafts).toHaveLength(1);
    const t0 = w.state.tick;
    p.chainEnds = t0 + 3; p.chainLinks = 2;
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
    expect(w.state.tick).toBeGreaterThan(t0 + TICK_RATE - 2);
    expect(p.chainEnds).toBeGreaterThanOrEqual(w.state.tick);
    expect(p.chainLinks).toBe(2);
  });
});
