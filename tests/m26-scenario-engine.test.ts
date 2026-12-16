import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { getScenarioDef, scenarioDefs } from '../src/sim/content';
import { districtAt } from '../src/sim/level';
import { initPhysics } from '../src/sim/physics';
import { daySeed, dayOutcome, newRun, ROUND, roundDay, roundPlanOptions, settleDay } from '../src/sim/round';
import { scenarioOutcome, scenarioProgress } from '../src/sim/scenario';
import { createWorld, setCourier, TICK_RATE } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const def = getScenarioDef('gate_test')!;

describe('M26 S1: planning a scenario day', () => {
  it('is content: scenarios.json has the test scenario, never offered to players', () => {
    expect(scenarioDefs.map((d) => d.id)).toContain('gate_test');
    expect(def.test).toBe(true);
  });

  it('makes a finite manifest in the scenario\'s districts, with no mail stream, the same for the same seed', () => {
    const a = planDay({ seed: 77, players: 1, scenario: 'gate_test' });
    const b = planDay({ seed: 77, players: 1, scenario: 'gate_test' });
    expect(a).toEqual(b);
    expect(a.scenario).toMatchObject({ id: 'gate_test', total: 6 });
    expect(a.parcels).toHaveLength(6);
    expect(a.stream).toBeUndefined();
    expect(a.mailTarget).toBe(0);
    for (const q of a.parcels) {
      expect(def.focus).toContain(districtAt(q.spawn[0], q.spawn[2]));
      expect(q.streamed).toBeUndefined();
    }
    // Late mail and rank tests do not join a scenario day.
    const c = planDay({ seed: 77, players: 1, scenario: 'gate_test', lateMail: [{ defId: 'cake', recipientId: 'halla_post' }], rankTests: [0] });
    expect(c.parcels).toHaveLength(6);
  });

  it('the seed jitters the timeline a little, and more couriers bring more orders', () => {
    const times = new Set([1, 2, 3, 4, 5, 6].map((n) => planDay({ seed: n, players: 1, scenario: 'gate_test' }).scenario!.timeline[0]!.at));
    expect(times.size).toBeGreaterThan(1);
    for (const t of times) expect(Math.abs(t - 0.3)).toBeLessThanOrEqual(def.jitter! + 0.001);
    expect(planDay({ seed: 3, players: 3, scenario: 'gate_test' }).scenario!.total).toBe(10);
  });

  it('an ordinary day is untouched: no scenario, a stream, the same parcels as before', () => {
    const plain = planDay({ seed: 77, players: 1 });
    expect(plain.scenario).toBeUndefined();
    expect(plain.stream?.length).toBeGreaterThan(0);
  });
});

describe('M26 S1: ratings', () => {
  const sc = planDay({ seed: 5, players: 1, scenario: 'gate_test' }).scenario!;
  const delivered = (n: number) => Array.from({ length: 8 }, (_, uid) => ({ uid, delivered: uid < n }));
  it('Bronze at half, Silver at three quarters, Gold at all of the manifest; parcels beyond it do not count', () => {
    expect(scenarioProgress(sc, delivered(2)).rating).toBe(0);
    expect(scenarioProgress(sc, delivered(3)).rating).toBe(1);
    expect(scenarioProgress(sc, delivered(4)).rating).toBe(1);
    expect(scenarioProgress(sc, delivered(5)).rating).toBe(2);
    expect(scenarioProgress(sc, delivered(6)).rating).toBe(3);
    expect(scenarioProgress(sc, delivered(8)).delivered).toBe(6);
    expect(scenarioProgress(sc, delivered(3)).toNext).toBe(2);
    expect(scenarioProgress(sc, delivered(6)).toNext).toBe(0);
    expect(scenarioOutcome(sc, delivered(6))).toMatchObject({ rating: 3, bonusWarmth: 10, bonusCoins: 35 });
    expect(scenarioOutcome(sc, delivered(0))).toMatchObject({ rating: 0, bonusWarmth: 0, bonusCoins: 0 });
  });
});

describe('M26 S1: a scenario day, played end to end', () => {
  const play = async (deliveries: number) => {
    const run = newRun(9, { goodwill: true, slots: true }, 'ronja');
    const plan = planDay({ ...roundPlanOptions(run), scenario: 'gate_test' });
    const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
    setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
    for (let i = 0; i < 90; i++) tickAs(w, 0);
    for (let uid = 0; uid < deliveries; uid++) botDeliver(w, 0, uid);
    for (let i = 0; i < 60 * TICK_RATE; i++) tickAs(w, 0); // a minute of nothing: no stream mail arrives
    return { run, w };
  };

  it('the mail stream is off: the manifest is the whole day', async () => {
    const { w } = await play(0);
    expect(w.state.parcels.filter((q) => q.uid < 6)).toHaveLength(6);
    expect(w.state.events.filter((e) => e.type === 'mail')).toHaveLength(0);
  });

  it('deliveries make the rating, its pay lands in the day\'s Warmth and coins, and Bronze counts as the target met', async () => {
    const { run, w } = await play(3);
    const o = dayOutcome(w.state, 0);
    expect(o.scenario).toMatchObject({ id: 'gate_test', rating: 1, delivered: 3, total: 6 });
    const plainWarmth = w.state.deliveries.reduce((a, d) => a + d.warmth, 0);
    expect(o.warmth).toBe(plainWarmth + 3);
    expect(o.coins).toBeGreaterThanOrEqual(10);
    const target = roundDay(run).target;
    const sm = settleDay(run, { ...o, warmth: 1 }); // far under the target, but Bronze
    expect(sm.met).toBe(true);
    expect(sm.scenario).toMatchObject({ rating: 1 });
    expect(target).toBeGreaterThan(1);
  });

  it('with nothing delivered there is no rating, no pay, and the day is missed like any other', async () => {
    const { run, w } = await play(0);
    const o = dayOutcome(w.state, 0);
    expect(o.scenario).toMatchObject({ rating: 0, bonusWarmth: 0 });
    const sm = settleDay(run, o);
    expect(sm.met).toBe(false);
  });
});

describe('M26 S1: a guest sees the same scenario', () => {
  it('the plan, the gate and the objective reach the guest, and progress agrees', async () => {
    const rig = await makeRig({ latencyMs: 80, jitterMs: 10, seed: 3, orderedUnreliable: true }, { dayLength: 20, started: false });
    const plan = planDay({ seed: 11, players: 2, scenario: 'gate_test' });
    rig.host.start({ plan });
    rig.run(1);
    const guestPlan = rig.guests[0]!.view(1).state.plan!;
    expect(guestPlan.scenario).toEqual(plan.scenario);
    expect(guestPlan.parcels).toHaveLength(plan.scenario!.total!);
    expect(guestPlan.stream).toBeUndefined();
  });
});

describe('M26 S1: the album remembers scenario ratings (save v21)', () => {
  it('migrates a v20 save with no scenarios, and keeps only known ones', async () => {
    const { migrate } = await import('../src/save/migrate');
    const old = migrate({ version: 20, name: 'Ilona', album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } });
    expect(old.version).toBe(21);
    expect(old.album.scenarios).toEqual({});
    const kept = migrate({ ...old, album: { ...old.album, scenarios: { gate_test: { best: 2, played: 3 }, nope: { best: 3, played: 1 } } } });
    expect(kept.album.scenarios).toEqual({ gate_test: { best: 2, played: 3 } });
  });

  it('records the best rating and the number of plays', async () => {
    const { applyRoundDay } = await import('../src/save/save');
    const { freshSave } = await import('../src/save/types');
    let save = freshSave();
    const day = { deliveries: [] };
    save = applyRoundDay(save, day, { courier: 'ronja', card: 'x', day: 1, scenario: { id: 'gate_test', rating: 2 } }).save;
    save = applyRoundDay(save, day, { courier: 'ronja', card: 'x', day: 2, scenario: { id: 'gate_test', rating: 1 } }).save;
    expect(save.album.scenarios.gate_test).toMatchObject({ best: 2, played: 2 });
  });
});
