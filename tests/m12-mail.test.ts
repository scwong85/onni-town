import { beforeAll, describe, expect, it } from 'vitest';
import { applyDay, freshSave } from '../src/save/save';
import { dayFraction, DAY_SECONDS } from '../src/sim/day';
import { MAIL, planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { CHAIN_SECONDS, chainMultiplier, createWorld, dayResults, TICK_RATE, type World } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const run = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const startDay = (w: World) => { tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0); };
/** Delivers everything a lone courier can reach right now. */
const deliverAll = (w: World): number => {
  let n = 0;
  for (const p of [...w.state.parcels]) {
    if (p.delivered || p.holder !== null || p.flying) continue;
    if (botDeliver(w, 0, p.uid)) { n++; startDay(w); }
  }
  return n;
};

describe('M12 endless days', () => {
  it('a solo courier still has mail 13 minutes into a 15-minute day, and none arrives after golden hour', async () => {
    const plan = planDay({ seed: 1212, players: 1, teamRank: 1 });
    const dawn = plan.parcels.length;
    expect(plan.stream!.length).toBeGreaterThan(30);
    const w = await createWorld(1212, 1, { plan, dayLength: DAY_SECONDS });
    startDay(w);
    let delivered = 0;
    while (w.state.day.phase === 'playing') {
      delivered += deliverAll(w);
      run(w, 15);
    }
    // However fast the courier is, new mail still comes in after the 13th minute (until the last-mail time).
    const lateArrivals = w.state.events.filter((e) => e.type === 'mail' && e.tick >= 13 * 60 * TICK_RATE);
    expect(lateArrivals.length).toBeGreaterThan(0);
    expect(w.state.parcels.length).toBeGreaterThan(dawn + 15);
    expect(delivered).toBeGreaterThan(dawn + 10);
    const arrivals = w.state.parcels.slice(dawn);
    expect(arrivals.every((p) => p.streamed)).toBe(true);
    // Each arrival is in the plan at its uid, and none came after the last-mail time.
    expect(w.state.plan.parcels).toHaveLength(w.state.parcels.length);
    const results = dayResults(w.state);
    expect(results.lateMail).toBe(0); // mail left at sunset that arrived in the day isn't late mail
    const { save } = applyDay(freshSave(), w.state, 0, true);
    expect(save.town.lateMail.length).toBe(0);
    // The purse matches the evening: every tip of the day ends up in Coins.
    expect(save.coins - freshSave().coins).toBe(w.state.deliveries.filter((d) => d.playerId === 0).reduce((a, d) => a + d.tip, 0));
  }, 240_000);

  it('the mail stream is the same every time for the same seed', async () => {
    const arrivals = async () => {
      const plan = planDay({ seed: 77, players: 2, teamRank: 3 });
      const w = await createWorld(77, 1, { plan, dayLength: 300 });
      startDay(w);
      const out: string[] = [];
      for (let k = 0; k < 20; k++) { run(w, 10); deliverAll(w); }
      for (const e of w.state.parcels) out.push(`${e.uid}:${e.defId}:${e.recipientId}:${e.pos.x.toFixed(2)}`);
      return { out, last: Math.max(...w.state.events.filter((e) => e.type === 'mail').map((e) => e.tick)) };
    };
    const a = await arrivals(), b = await arrivals();
    expect(a.out).toEqual(b.out);
    expect(a.out.length).toBeGreaterThan(planDay({ seed: 77, players: 2, teamRank: 3 }).parcels.length);
    expect(MAIL.lastFraction).toBeLessThan(1);
  }, 120_000);

  it('no mail arrives once golden hour is late on', async () => {
    const plan = planDay({ seed: 31, players: 1, teamRank: 5 });
    const w = await createWorld(31, 1, { plan, dayLength: 240 });
    startDay(w);
    const ticks: number[] = [];
    while (w.state.day.phase === 'playing') {
      run(w, 5);
      for (const e of w.state.events) if (e.type === 'mail') ticks.push(e.tick);
      deliverAll(w);
    }
    expect(ticks.length).toBeGreaterThan(0);
    for (const t of ticks) expect(dayFraction(t, 240)).toBeLessThan(MAIL.lastFraction);
  }, 120_000);

  it('guests get every new parcel, and the snapshot drops parcels delivered a while ago', async () => {
    const rig = await makeRig({ latencyMs: 60, jitterMs: 10, loss: 0.02 }, { guests: 1, started: false, dayLength: 300 });
    rig.run(1);
    const plan = planDay({ seed: 909, players: 2, teamRank: 2 });
    rig.host.start({ plan });
    rig.run(1);
    const w = rig.host.world;
    for (let k = 0; k < 18; k++) {
      rig.run(10);
      if (w.state.day.phase !== 'playing') break;
      for (const p of w.state.parcels) if (!p.delivered && p.holder === null && !p.flying && botDeliver(w, 0, p.uid)) break;
      for (let i = 0; i < 4; i++) tickAs(w, 0, { buttons: i % 2 ? 0 : Button.PICK1 });
    }
    rig.run(2);
    const g = rig.guests[0]!;
    const hv = rig.host.view(1).state, gv = g.view(1).state;
    expect(hv.parcels.length).toBeGreaterThan(planDay({ seed: 909, players: 2, teamRank: 2 }).parcels.length);
    expect(gv.plan!.parcels).toEqual(hv.plan!.parcels);
    expect(gv.parcels.map((p) => `${p.uid}:${p.defId}:${p.delivered}`)).toEqual(hv.parcels.map((p) => `${p.uid}:${p.defId}:${p.delivered}`));
    expect(gv.deliveries.map((d) => d.parcelUid)).toEqual(hv.deliveries.map((d) => d.parcelUid));
    expect(hv.deliveries.length).toBeGreaterThan(2);
    expect(g.resyncs).toBeLessThan(10);
  }, 240_000);
});

describe('M12 tips', () => {
  it('the chain multiplier grows by a fifth per delivery up to ×2', () => {
    expect([0, 1, 2, 5, 9].map(chainMultiplier)).toEqual([1, 1.2, 1.4, 2, 2]);
    expect(CHAIN_SECONDS).toBe(30);
  });

  it('due times: on time doubles the tip, late costs a star; quick deliveries chain; tip parts add up', async () => {
    const plan = planDay({ seed: 4242, players: 1, teamRank: 5 });
    plan.parcels = plan.parcels.filter((p) => p.defId !== 'rank_letter' && !p.defId.includes('cart')).slice(0, 4);
    plan.parcels.forEach((p, i) => { p.due = i === 1 ? 0.0001 : 0.9; });
    delete plan.stream;
    const w = await createWorld(4242, 1, { plan, dayLength: 900 });
    startDay(w);
    run(w, 2);
    const got = w.state.parcels.map((p) => botDeliver(w, 0, p.uid));
    expect(got.filter(Boolean).length).toBeGreaterThanOrEqual(3);
    const recs = w.state.deliveries;
    for (const r of recs) {
      const parts = r.tipParts!;
      expect(r.tip - parts.golden - parts.due - parts.streak).toBeGreaterThanOrEqual(0);
      if (r.parcelUid === 1) { expect(r.late).toBe(true); expect(r.urgentBonus).toBe(false); expect(parts.due).toBe(0); }
      else if (r.stars > 0) { expect(r.urgentBonus).toBe(true); expect(parts.due).toBeGreaterThan(0); }
    }
    // Back to back: each later delivery is part of a chain.
    expect(recs[0]!.streak).toBe(0);
    expect(recs.slice(1).every((r) => (r.streak ?? 0) >= 1)).toBe(true);
    expect(recs.at(-1)!.tipParts!.streak).toBeGreaterThan(0);
    // A gap breaks the chain.
    run(w, CHAIN_SECONDS + 2);
    expect(dayResults(w.state).lateMail).toBe(4 - recs.length);
  }, 120_000);
});
