import { beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { freshSave } from '../src/save/save';
import { planDay } from '../src/sim/dayplan';
import { initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions, type RunState } from '../src/sim/round';
import { roundWords } from '../src/sim/stamps';
import { createWorld, setCourier, type World } from '../src/sim/world';
import { botDeliver } from './bots';

beforeAll(async () => { await initPhysics(); });

async function dayWorld(run: RunState, edit: (w: World) => void = () => {}): Promise<World> {
  const plan = planDay(roundPlanOptions(run));
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
  edit(w);
  return w;
}

/** Delivers the first few parcels at dawn and returns their records. */
function deliverSome(w: World, n: number) {
  for (const q of w.state.parcels.slice(0, n)) botDeliver(w, 0, q.uid);
  return w.state.deliveries;
}

describe('M30: stars are the round score', () => {
  it('a delivery scores its 1–3 ★; extras are bonus ★ on the record', async () => {
    const run = newRun(21, { slots: true });
    const w = await dayWorld(run);
    const ds = deliverSome(w, 3);
    expect(ds.length).toBeGreaterThan(0);
    for (const d of ds) {
      expect(d.warmth).toBeGreaterThanOrEqual(d.stars);
      expect(d.bonus ?? 0).toBe(d.warmth - d.stars);
    }
  });

  it('a card\'s starEvery adds +1 ★ on every Nth delivery; starMul (the Wedding) doubles the lot', async () => {
    const run = newRun(21, { slots: true });
    const plain = deliverSome(await dayWorld(run), 4);
    const every = deliverSome(await dayWorld(run, (w) => { w.state.plan.round!.starEvery = 2; }), 4);
    const doubled = deliverSome(await dayWorld(run, (w) => { w.state.plan.round!.starMul = 2; }), 4);
    expect(every.length).toBe(plain.length);
    let n = 0;
    plain.forEach((d, i) => {
      if (d.stars > 0) n++;
      expect(every[i]!.warmth - d.warmth).toBe(d.stars > 0 && n % 2 === 0 ? 1 : 0);
      expect(doubled[i]!.warmth).toBe(d.warmth * 2);
    });
  });

  it('round Stamp blurbs read in stars', () => {
    expect(roundWords('+2 Warmth for each favour')).toBe('+2 bonus ★ for each favour');
    expect(roundWords('Heals 1 Warmth')).toBe('Heals 1 bonus ★');
    expect(roundWords('More Warmth')).toBe('More stars');
  });

  it('a saved Relaxed run with Goodwill loads as a plain run', () => {
    const s = freshSave();
    const run = { ...newRun(4, { slots: true }), options: { goodwill: false, slots: true }, goodwill: 6 };
    const m = migrate(JSON.parse(JSON.stringify({ ...s, run })));
    expect(m.run!.options).toEqual({ slots: true });
    expect('goodwill' in m.run!).toBe(false);
  });
});
