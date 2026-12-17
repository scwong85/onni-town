import { describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { darkLamps, lampsOf } from '../src/sim/light';
import { getParcelDef } from '../src/sim/content';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';
import { scenarioProgress } from '../src/sim/scenario';
import { teleportPlayer, townNow, TICK_RATE } from '../src/sim/world';
import { makeRig } from './net-helpers';

const DAY = 30; // seconds
const LINK = { latencyMs: 100, jitterMs: 20, seed: 7, orderedUnreliable: true } as const;
const at = (x: number, z: number) => ({ x, y: CAPSULE_CENTER_Y + 0.02, z });

async function room(scenario: string) {
  const rig = await makeRig(LINK, { dayLength: DAY, started: false });
  const plan = planDay({ seed: 7, players: 2, scenario });
  rig.host.start({ plan });
  rig.run(1);
  return { rig, plan, world: rig.host.world, guest: () => rig.guests[0]!.view(1).state };
}

describe('M26 S5 prep: a guest on a scenario day', () => {
  it('sees the same plan and the manifest for two couriers', async () => {
    const { plan, guest } = await room('blackout');
    const solo = planDay({ seed: 7, players: 1, scenario: 'blackout' });
    expect(plan.scenario!.total).toBe(solo.scenario!.total! + 2);
    expect(guest().plan!.scenario!.total).toBe(plan.scenario!.total);
    expect(guest().plan!.scenario!.gates.filter((g) => g.lamp)).toHaveLength(48);
  });

  it('Blackout: the lamps going out reach the guest, and the guest can relight one for everybody', async () => {
    const { rig, plan, world, guest } = await room('blackout');
    const sc = plan.scenario!;
    const lit = (broken: readonly string[]) => lampsOf(sc, broken).filter((l) => l.lit).length;
    expect(lit(guest().broken ?? [])).toBe(48);
    rig.run(DAY * 0.7);
    const out = darkLamps(sc, world.state.broken).length;
    expect(out).toBeGreaterThan(20);
    rig.run(0.6);
    expect(lit(guest().broken ?? [])).toBe(48 - out);
    // The guest (player 1) stands at a dark lamp and presses Interact.
    const lamp = darkLamps(sc, world.state.broken)[0]!;
    teleportPlayer(world, 1, at(lamp.x + 1, lamp.z));
    rig.run(0.5);
    let n = 0;
    rig.guestPads[0] = () => (n++ === 0 ? { buttons: Button.INTERACT } : {});
    rig.run(1);
    expect(darkLamps(sc, world.state.broken).some((l) => l.id === lamp.id)).toBe(false);
    rig.run(0.5);
    expect(lit(guest().broken ?? [])).toBe(48 - out + 1);
    expect(world.state.events.some((e) => e.type === 'scenario' && e.label === 'lamp' && e.id === lamp.id && e.open && e.playerId === 1)).toBe(true);
  });

  it('Relocation Day: when the old office closes, the guest sees the orders at the new office', async () => {
    const { rig, plan, world, guest } = await room('relocation_day');
    const sc = plan.scenario!;
    const slots = world.level.npcs.find((n) => n.id === 'hilda_sorter')!.handoff!;
    const senderOnes = plan.parcels.slice(sc.haul, sc.total).map((q, i) => ({ uid: sc.haul! + i, hasSender: Boolean(q.senderId) })).filter((x) => x.hasSender);
    expect(senderOnes.length).toBeGreaterThan(0);
    const before = guest().parcels.find((q) => q.uid === senderOnes[0]!.uid)!.pos;
    expect(slots.some((s) => Math.hypot(s[0] - before.x, s[2] - before.z) < 0.5)).toBe(false);
    rig.run(DAY * (sc.timeline.find((e) => e.do === 'relocate')!.at + 0.05));
    rig.run(0.6);
    for (const { uid } of senderOnes) {
      const p = guest().parcels.find((q) => q.uid === uid)!.pos;
      expect(slots.some((s) => Math.hypot(s[0] - p.x, s[2] - p.z) < 0.5)).toBe(true);
    }
    // The haul items stay at the old office on both sides.
    const h = guest().parcels[0]!.pos, hh = world.state.parcels[0]!.pos;
    expect(Math.hypot(h.x - hh.x, h.z - hh.z)).toBeLessThan(0.5);
  });

  it('Relocation Day: a haul item the guest delivers counts on both screens', async () => {
    const { rig, plan, world, guest } = await room('relocation_day');
    const uid = plan.parcels.findIndex((x, i) => i < plan.scenario!.haul! && getParcelDef(x.defId).size !== 'duo'); // a two-person load needs the cart or a partner
    const q = world.state.parcels[uid]!;
    q.holder = 1; q.withSender = false;
    const door = townNow(world.level, plan, world.state.tick / TICK_RATE, world.state.day.dayLength).posOf('hilda_sorter');
    teleportPlayer(world, 1, at(door.x + 1, door.z));
    rig.run(0.5);
    let n = 0;
    rig.guestPads[0] = () => (n++ === 0 ? { buttons: Button.INTERACT } : {});
    rig.run(1);
    expect(world.state.parcels[uid]!.delivered).toBe(true);
    rig.run(0.3);
    const g = scenarioProgress(plan.scenario!, guest().parcels);
    expect(g.hauled).toEqual({ delivered: 1, total: plan.scenario!.haul });
  });

  it('Relocation Day: two couriers carry a two-person haul item together and it counts on both screens', async () => {
    const { rig, plan, world, guest } = await room('relocation_day');
    const uid = plan.parcels.findIndex((x, i) => i < plan.scenario!.haul! && getParcelDef(x.defId).size === 'duo');
    expect(uid).toBeGreaterThanOrEqual(0);
    const q = world.state.parcels[uid]!;
    q.withSender = false;
    // Both stand at the load: the host lifts it (Interact), the guest joins the other end (Interact).
    const spot = { x: q.pos.x, z: q.pos.z };
    teleportPlayer(world, 0, at(spot.x + 0.8, spot.z));
    teleportPlayer(world, 1, at(spot.x - 0.8, spot.z));
    rig.run(0.5);
    let h = 0, g = 0;
    rig.hostPad = () => (h++ === 0 ? { buttons: Button.INTERACT } : {});
    rig.run(0.5);
    rig.guestPads[0] = () => (g++ === 0 ? { buttons: Button.INTERACT } : {});
    rig.run(1);
    expect(q.holder).toBe(0);
    expect(q.holder2).toBe(1);
    // Together they walk it to Hilda's door and hand it over.
    const door = townNow(world.level, plan, world.state.tick / TICK_RATE, world.state.day.dayLength).posOf('hilda_sorter');
    teleportPlayer(world, 0, at(door.x + 1, door.z));
    teleportPlayer(world, 1, at(door.x + 1.5, door.z));
    rig.run(0.5);
    let k = 0;
    rig.hostPad = () => (k++ === 0 ? { buttons: Button.INTERACT } : {});
    rig.run(1);
    expect(world.state.parcels[uid]!.delivered).toBe(true);
    rig.run(0.4);
    expect(scenarioProgress(plan.scenario!, guest().parcels).hauled).toEqual({ delivered: 1, total: plan.scenario!.haul });
  });
});
