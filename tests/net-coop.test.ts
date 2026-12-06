import { describe, expect, it } from 'vitest';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';
import { teleportPlayer } from '../src/sim/world';
import { makeRig, type Pad } from './net-helpers';

const LATENCY = { latencyMs: 150, jitterMs: 30, seed: 5, orderedUnreliable: true } as const;
const at = (x: number, z: number) => ({ x, y: CAPSULE_CENTER_Y + 0.02, z });
const tapEvery = (n: number, bit: number): Pad => (t) => (t % n === 0 ? { buttons: bit } : {});

describe('co-op verbs online (150 ms each way, 30 ms jitter)', () => {
  it('relays a hot soup across the canal: host throws, the guest catches and delivers for 3 stars', async () => {
    const rig = await makeRig(LATENCY, { parcels: ['soup'] });
    const world = rig.host.world, s = world.state;
    const soup = s.parcels[0]!;
    rig.run(2);
    // host picks up the soup
    teleportPlayer(world, 0, at(level.parcels.soup![0] + 0.4, level.parcels.soup![2]));
    rig.hostPad = tapEvery(20, Button.INTERACT);
    rig.run(0.5);
    rig.hostPad = () => ({});
    expect(soup.holder).toBe(0);
    // host on the near bank facing the canal, the guest on the far bank
    teleportPlayer(world, 0, at(0, -21));
    teleportPlayer(world, 1, at(0, -37));
    rig.run(1.5);
    s.players[0]!.facing = Math.PI;
    rig.hostPad = () => ({ buttons: Button.THROW });
    rig.run(0.5);
    rig.hostPad = () => ({});
    // the guest taps Interact repeatedly while it is in the air
    rig.guestPads[0] = tapEvery(8, Button.INTERACT);
    rig.run(3);
    rig.guestPads[0] = () => ({});
    expect(soup.holder).toBe(1);
    expect(soup.condition).toBe(1);
    expect(soup.temperature).toBeGreaterThan(0.85);
    // the guest's view agrees
    const gv = rig.guests[0]!.view(1).state.parcels[0]!;
    expect(gv.holder).toBe(1);
    // deliver to Mrs Pip
    const pip = level.npcs.find((n) => n.id === 'mrs_pip')!;
    teleportPlayer(world, 1, at(pip.pos[0] + 1, pip.pos[2] + 1));
    rig.guestPads[0] = tapEvery(30, Button.INTERACT);
    rig.run(2);
    expect(s.deliveries).toHaveLength(1);
    expect(s.deliveries[0]!.stars).toBe(3);
    expect(rig.guests[0]!.view(1).state.deliveries).toHaveLength(1);
  });

  it('carries a sofa together to Old Bram without hard prediction corrections', async () => {
    const rig = await makeRig(LATENCY, { parcels: ['sofa'] });
    const world = rig.host.world, s = world.state;
    const sofa = s.parcels[0]!;
    rig.run(2);
    const [sx, , sz] = level.parcels.sofa!;
    teleportPlayer(world, 0, at(sx - 0.5, sz));
    teleportPlayer(world, 1, at(sx + 1.2, sz));
    rig.run(1);
    rig.hostPad = tapEvery(30, Button.INTERACT);
    rig.guestPads[0] = tapEvery(30, Button.INTERACT);
    rig.run(1);
    rig.hostPad = () => ({});
    rig.guestPads[0] = () => ({});
    expect(sofa).toMatchObject({ holder: 0, holder2: 1 });
    // walk together toward the open ground, both heading -x
    const pr = rig.guests[0]!.prediction!;
    const hard0 = pr.hardCorrections;
    rig.hostPad = () => ({ moveX: -1 });
    rig.guestPads[0] = () => ({ moveX: -1 });
    rig.run(4);
    rig.hostPad = () => ({}); rig.guestPads[0] = () => ({});
    rig.run(1);
    const [a, b] = [s.players[0]!.pos, s.players[1]!.pos];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(3);
    expect(sx - a.x).toBeGreaterThan(8);
    expect(pr.hardCorrections - hard0).toBeLessThanOrEqual(1);
    // deliver
    const bram = level.npcs.find((n) => n.id === 'old_bram')!;
    teleportPlayer(world, 0, at(bram.pos[0] + 0.8, bram.pos[2] + 0.5));
    teleportPlayer(world, 1, at(bram.pos[0] + 2.2, bram.pos[2] + 0.5));
    rig.run(1);
    rig.hostPad = tapEvery(30, Button.INTERACT);
    rig.run(1);
    expect(s.deliveries).toHaveLength(1);
    expect(s.deliveries[0]!.npcId).toBe('old_bram');
    rig.run(1);
    expect(rig.guests[0]!.view(1).state.parcels[0]!.delivered).toBe(true);
  });

  it('a boosted jump on the guest matches the host (no hard correction)', async () => {
    const rig = await makeRig(LATENCY, { parcels: [] });
    const world = rig.host.world;
    rig.run(2);
    teleportPlayer(world, 0, at(20, 30));
    teleportPlayer(world, 1, at(21, 30));
    rig.run(1.5);
    const pr = rig.guests[0]!.prediction!;
    const hard0 = pr.hardCorrections;
    rig.hostPad = () => ({ buttons: Button.INTERACT });
    rig.run(1.5);
    let top = 0;
    rig.guestPads[0] = (t) => (t % 120 === 0 ? { buttons: Button.JUMP } : {});
    for (let i = 0; i < 120; i++) { rig.step(); top = Math.max(top, world.state.players[1]!.pos.y); }
    expect(top - CAPSULE_CENTER_Y).toBeGreaterThan(3.5);
    expect(pr.hardCorrections - hard0).toBeLessThanOrEqual(1);
  });
});
