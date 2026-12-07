import { describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { makeRig } from './net-helpers';

const LINK = { latencyMs: 60, jitterMs: 10 };

describe('M5 over the network', () => {
  it('host and guests get the identical day from the same seed', async () => {
    const rig = await makeRig(LINK, { guests: 2, started: false });
    rig.run(1);
    const plan = planDay({ seed: 777, players: 3 });
    rig.host.start({ plan });
    rig.run(1);
    for (const g of rig.guests) {
      expect(g.started).toBe(true);
      const v = g.view(1).state;
      expect(v.plan).toEqual(plan);
      expect(v.parcels.map((p) => [p.defId, p.recipientId])).toEqual(rig.host.view(1).state.parcels.map((p) => [p.defId, p.recipientId]));
      expect(v.shared).toEqual(rig.host.world.state.shared);
      // Each guest has their own personal draft.
      expect(v.players.find((p) => p.id === g.localId)!.drafts).toHaveLength(1);
    }
  });

  it('a guest picks a Stamp with key 2 and the host applies it', async () => {
    const rig = await makeRig(LINK, { guests: 1, started: false });
    rig.run(1);
    rig.host.start({ plan: planDay({ seed: 31, players: 2 }) });
    rig.run(1);
    const g = rig.guests[0]!;
    const offer = g.view(1).state.players.find((p) => p.id === g.localId)!.drafts[0]!.offers[1]!;
    rig.guestPads[0] = (t) => (t % 30 < 2 ? { buttons: Button.PICK2 } : {});
    rig.run(1);
    rig.guestPads[0] = () => ({});
    rig.run(0.5);
    expect(rig.host.world.state.players[g.localId]!.stamps).toEqual([offer]);
    expect(g.view(1).state.players.find((p) => p.id === g.localId)!.stamps).toEqual([offer]);
  });

  it('the next day starts for everyone in the same session, with a fresh plan', async () => {
    const rig = await makeRig(LINK, { guests: 2, started: false, dayLength: 5 });
    rig.run(0.5);
    rig.host.start({ plan: planDay({ seed: 1, players: 3 }) });
    rig.run(6);
    expect(rig.guests.every((g) => g.phase === 'ended')).toBe(true);
    const next = planDay({ seed: 2, players: 3, dayNumber: 2 });
    await rig.host.nextDay(next, 5);
    rig.run(1);
    expect(rig.host.day).toBe(2);
    for (const g of rig.guests) {
      expect(g.day).toBe(2);
      expect(g.phase).toBe('playing');
      expect(g.view(1).state.plan).toEqual(next);
      expect(g.view(1).state.deliveries).toEqual([]);
    }
    expect(rig.host.roster.map((r) => r.id)).toEqual([0, 1, 2]);
  });
});
