import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { initPhysics } from '../src/sim/physics';
import { scenarioProgress } from '../src/sim/scenario';
import { createWorld, TICK_RATE } from '../src/sim/world';
import { getParcelDef } from '../src/sim/content';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });
const DAY = 100;
const world = async (seed = 4, players = 1) => {
  const plan = planDay({ seed, players, scenario: 'relocation_day' });
  return { plan, w: await createWorld(seed, players, { plan, dayLength: DAY }) };
};

describe('M26 S4b: Relocation Day', () => {
  it('the manifest is the office\'s own things (to the new office) and then four ordinary orders', async () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { plan } = await world(seed);
      const sc = plan.scenario!;
      expect(sc.haul).toBeGreaterThanOrEqual(3);
      expect(sc.total).toBe(sc.haul! + 4);
      const hauled = plan.parcels.slice(0, sc.haul);
      expect(hauled.every((q) => q.recipientId === 'hilda_sorter' && q.senderId === 'halla_post' && getParcelDef(q.defId).special === 'haul')).toBe(true);
      expect(plan.parcels.slice(sc.haul, sc.total).every((q) => getParcelDef(q.defId).special !== 'haul')).toBe(true);
      expect(sc.office).toBe('hilda_sorter');
    }
  });

  it('haul items never turn up as ordinary mail', async () => {
    for (let seed = 1; seed < 12; seed++) {
      const plan = planDay({ seed, players: 1 });
      expect(plan.parcels.some((q) => getParcelDef(q.defId).special === 'haul')).toBe(false);
    }
  });

  it('at the relocation time, orders still waiting with their senders move to the new office; the haul stays', async () => {
    const { plan, w } = await world(4);
    const sc = plan.scenario!;
    const at = sc.timeline.find((e) => e.do === 'relocate')!.at;
    while (w.state.tick < (at - 0.02) * DAY * TICK_RATE) tickAs(w, 0);
    const before = w.state.parcels.map((q) => ({ ...q.pos }));
    while (w.state.tick < (at + 0.02) * DAY * TICK_RATE) tickAs(w, 0);
    const ev = w.state.events.find((e) => e.type === 'scenario' && e.do === 'relocate');
    expect(ev).toBeTruthy();
    const slots = w.level.npcs.find((n) => n.id === 'hilda_sorter')!.handoff!;
    w.state.parcels.forEach((q, i) => {
      if (q.uid < sc.haul!) expect(q.pos).toEqual(before[i]);
      else if (q.uid < sc.total! && plan.parcels[q.uid]!.senderId) {
        expect(q.withSender).toBe(false);
        expect(slots.some((sl) => Math.hypot(sl[0] - q.pos.x, sl[2] - q.pos.z) < 0.01)).toBe(true);
      } else if (q.uid < sc.total!) expect(q.pos).toEqual(before[i]); // lying about with no sender: nobody to move it
    });
    expect((ev as { moved?: number }).moved).toBe(plan.parcels.slice(sc.haul, sc.total).filter((q) => q.senderId).length);
  });

  it('progress counts the haul and the orders apart, the rating counts both', async () => {
    const { plan } = await world(4);
    const sc = plan.scenario!;
    const parcels = Array.from({ length: sc.total! }, (_, uid) => ({ uid, delivered: uid < sc.haul! }));
    const g = scenarioProgress(sc, parcels);
    expect(g.hauled).toEqual({ delivered: sc.haul, total: sc.haul });
    expect(g.delivered).toBe(sc.haul);
  });
});
