import { beforeAll, describe, expect, it } from 'vitest';
import { applyDay, freshSave } from '../src/save/save';
import { isDuo } from '../src/sim/carry';
import { DAY_SECONDS } from '../src/sim/day';
import { dayRating, planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { initPhysics } from '../src/sim/physics';
import { createWorld, dayResults } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';
import { makeRig, type Pad } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

/** A guest who wanders, jumps, sleds, throws and grabs whatever is near, and takes the first Stamp offered. */
const wanderer = (k: number): Pad => (t) => {
  const a = t / (40 + k * 7) + k;
  let buttons = 0;
  if (t % 97 === 0) buttons |= Button.JUMP;
  if (t % 53 < 2) buttons |= Button.INTERACT;
  if (t % 211 < 20 && k === 1) buttons |= Button.SLED;
  if (t % 311 < 15 && k === 2) buttons |= Button.THROW;
  if (t % 120 < 2) buttons |= Button.PICK1;
  return { moveX: Math.sin(a), moveZ: Math.cos(a * 0.7), buttons };
};

describe('M7 first playable town', () => {
  it('4 couriers play three 15-minute days online without a crash', async () => {
    expect(DAY_SECONDS).toBe(900);
    const rig = await makeRig({ latencyMs: 70, jitterMs: 15, loss: 0.02 }, { guests: 3, started: false, dayLength: DAY_SECONDS });
    rig.guests.forEach((_, i) => { rig.guestPads[i] = wanderer(i); });
    rig.run(1);
    expect(rig.host.roster).toHaveLength(4);
    let save = freshSave();
    for (let day = 1; day <= 3; day++) {
      const plan = planDay({ seed: 5000 + day, players: 4, dayNumber: day, restored: save.town.restored, lateMail: save.town.lateMail });
      if (day === 1) rig.host.start({ plan }); else await rig.host.nextDay(plan, DAY_SECONDS);
      // The host courier delivers a parcel every so often; guests roam about doing everything at once.
      for (let s = 0; s < DAY_SECONDS + 3; s++) {
        rig.run(1);
        if (s % 45 === 20 && rig.host.world.state.day.phase === 'playing') {
          const w = rig.host.world;
          for (const p of w.state.parcels) if (!p.delivered && p.holder === null && !p.flying && !p.pet && botDeliver(w, 0, p.uid)) break;
          for (let i = 0; i < 4; i++) tickAs(w, 0, { buttons: i % 2 ? 0 : Button.PICK1 });
        }
      }
      rig.run(1);
      const hostState = rig.host.view(1).state;
      expect(hostState.day.phase).toBe('ended');
      expect(hostState.deliveries.length).toBeGreaterThanOrEqual(5);
      for (const g of rig.guests) {
        expect(g.phase).toBe('ended');
        expect(g.day).toBe(day);
        const v = g.view(1).state;
        expect(v.deliveries.map((d) => d.parcelUid)).toEqual(hostState.deliveries.map((d) => d.parcelUid));
        expect(v.plan).toEqual(plan);
        expect(g.resyncs).toBeLessThan(20);
      }
      save = applyDay(save, hostState, 0, true).save;
      expect(save.town.day).toBe(day);
    }
    expect(save.stats.days).toBe(3);
  }, 600_000);

  it('a solo courier can finish a day', async () => {
    const plan = planDay({ seed: 404, players: 1 });
    const w = await createWorld(404, 1, { plan, dayLength: DAY_SECONDS });
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    const dawn = plan.parcels.length; // more mail arrives during the day (M12)
    let delivered = 0;
    for (const p of w.state.parcels.slice(0, dawn)) if (botDeliver(w, 0, p.uid)) {
      delivered++;
      tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    }
    expect(plan.parcels.some((p) => isDuo(p.defId))).toBe(true); // solo days have one, on the hand cart
    expect(delivered).toBe(dawn);
    while (w.state.day.phase === 'playing') tickAs(w, 0);
    const r = dayResults(w.state);
    expect(r.deliveredCount).toBe(dawn);
    expect(r.lateMail).toBe(0); // what arrived and was left at sunset isn't late mail
    expect(dayRating(r.stars, plan.starsForThree)).toBeGreaterThanOrEqual(2);
    expect(w.state.players[0]!.stamps.length).toBeGreaterThanOrEqual(2);
    expect(level.npcs).toHaveLength(60); // M33–M35: seventeen more outlying folk; before that: 17, six more and two ferry visitors (M14), six in Fog Point (M15), six on the Skerries (R2)
  }, 120_000);
});
