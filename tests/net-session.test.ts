import { describe, expect, it } from 'vitest';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { dayResults } from '../src/sim/world';
import { circle, FRAME_MS, idle, makeRig, type Pad } from './net-helpers';

/** Clicking on after a delivery starts a chat with the recipient (M11): not what these tests are about. */
const CHAT_EVENTS: string[] = ['talk', 'reply', 'bond'];

const LATENCY = { latencyMs: 150, jitterMs: 30, seed: 5, orderedUnreliable: true } as const;
const stats = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return { mean, std: Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length), min: Math.min(...xs), max: Math.max(...xs) };
};

describe('handshake and lobby', () => {
  it('guest joins, gets a player id and roster, and starts when the host starts', async () => {
    const rig = await makeRig({ latencyMs: 150 }, { started: false });
    const g = rig.guests[0]!;
    rig.run(1);
    expect(g.phase).toBe('lobby');
    expect(g.localId).toBe(1);
    expect(g.roster.map((r) => r.name)).toEqual(['Host', 'G1']);
    expect(g.started).toBe(false);
    rig.host.start();
    rig.run(1);
    expect(g.phase).toBe('playing');
  });

  it('a guest who joins a day in progress goes straight to playing', async () => {
    const rig = await makeRig({ latencyMs: 80 }, { guests: 0 });
    rig.run(2);
    const g = rig.addGuest('Late');
    rig.run(2);
    expect(g.phase).toBe('playing');
    expect(g.snapshotsReceived).toBeGreaterThan(10);
    expect(g.localId).toBe(1);
  });

  it('refuses a 5th player and reuses the slot of a guest who leaves', async () => {
    const rig = await makeRig({ latencyMs: 50 }, { guests: 4 });
    rig.run(2);
    expect(rig.guests.slice(0, 3).map((g) => g.localId)).toEqual([1, 2, 3]);
    expect(rig.guests[3]!.phase).toBe('rejected');
    expect(rig.guests[3]!.rejectReason).toBe('full');
    expect(rig.host.roster).toHaveLength(4);

    // guest 2 (id 2) leaves; their slot is free again
    (rig.guests[1] as unknown as { transport: { close(): void } }).transport.close();
    rig.run(1);
    expect(rig.host.world.state.players[2]!.active).toBe(false);
    expect(rig.host.roster.map((r) => r.id)).toEqual([0, 1, 3]);
    const again = rig.addGuest('Back');
    rig.run(2);
    expect(again.localId).toBe(2);
    expect(again.phase).toBe('playing');
  });

  it('tells guests when the host leaves', async () => {
    const rig = await makeRig({ latencyMs: 100 });
    rig.run(1);
    (rig.host as unknown as { transport: { close(): void } }).transport.close();
    rig.run(1);
    expect(rig.guests[0]!.hostLeft).toBe(true);
    expect(rig.guests[0]!.phase).toBe('hostLeft');
  });
});

describe('150 ms one-way latency (300 ms round trip) with jitter', () => {
  it("the guest's own courier is predicted: no visible jumps, host agrees", async () => {
    const rig = await makeRig(LATENCY);
    rig.guestPads[0] = circle;
    rig.run(3); // warm up
    rig.views.length = 0;
    rig.run(12);
    const g = rig.guests[0]!;
    const p = g.prediction!;
    const pos = rig.views.map((v) => v.get(1)!);
    const steps = pos.slice(1).map((q, i) => Math.hypot(q.x - pos[i]!.x, q.y - pos[i]!.y, q.z - pos[i]!.z));
    const s = stats(steps);
    // 6 m/s at 60 fps = 0.1 m per frame; no frame may move more than a fraction beyond that
    expect(s.max).toBeLessThan(0.14);
    expect(p.hardCorrections).toBe(0);
    expect(p.maxError).toBeLessThan(0.3);
    // and the host really did move the guest's courier along the same path
    const hostPos = rig.host.world.state.players[1]!.pos;
    const guestPos = p.state.pos;
    expect(Math.hypot(hostPos.x - guestPos.x, hostPos.z - guestPos.z)).toBeLessThan(2); // host is ~one latency behind (6 m/s * 0.15 s ~ 0.9 m)
    // eslint-disable-next-line no-console
    console.log(`own courier: step max ${s.max.toFixed(3)} m, std ${s.std.toFixed(4)}, soft ${p.softCorrections}, hard ${p.hardCorrections}, max err ${p.maxError.toFixed(3)} m, host starved ${JSON.stringify(rig.host.queueStats)}`);
  }, 30_000);

  it("the host's courier looks smooth on the guest, about latency + buffer behind", async () => {
    const rig = await makeRig(LATENCY);
    rig.hostPad = circle;
    rig.run(4);
    rig.views.length = 0;
    const lags: number[] = [];
    for (let i = 0; i < 12 * 60; i++) {
      rig.step();
      const v = rig.guests[0]!.view(1).state;
      lags.push(rig.host.world.state.tick - v.tick);
    }
    const pos = rig.views.map((v) => v.get(0)!);
    const steps = pos.slice(1).map((q, i) => Math.hypot(q.x - pos[i]!.x, q.z - pos[i]!.z));
    const s = stats(steps);
    const lag = stats(lags);
    expect(s.min).toBeGreaterThan(0.05); // never freezes (ideal is 0.1 m per frame)
    expect(s.max).toBeLessThan(0.15);
    expect(s.std / s.mean).toBeLessThan(0.12);
    expect(rig.guests[0]!.resyncs).toBe(0);
    // (150 ms latency + >=100 ms buffer) * 60 ticks/s = 15..25 ticks
    expect(lag.mean).toBeGreaterThan(13);
    expect(lag.mean).toBeLessThan(28);
    expect(lag.max - lag.min).toBeLessThan(8); // the delay itself is steady
    // eslint-disable-next-line no-console
    console.log(`remote courier: step ${s.min.toFixed(3)}..${s.max.toFixed(3)} m (std/mean ${(s.std / s.mean).toFixed(3)}), view lag ${(lag.mean * FRAME_MS).toFixed(0)} ms (range ${(lag.min * FRAME_MS).toFixed(0)}..${(lag.max * FRAME_MS).toFixed(0)})`);
  }, 30_000);

  it('stays usable with 5 % packet loss and unordered delivery', async () => {
    const rig = await makeRig({ latencyMs: 150, jitterMs: 30, loss: 0.05, seed: 9 });
    rig.guestPads[0] = circle;
    rig.hostPad = circle;
    rig.run(3);
    rig.views.length = 0;
    rig.run(15);
    const p = rig.guests[0]!.prediction!;
    const mine = rig.views.map((v) => v.get(1)!);
    const jump = Math.max(...mine.slice(1).map((q, i) => Math.hypot(q.x - mine[i]!.x, q.z - mine[i]!.z)));
    expect(jump).toBeLessThan(0.3);
    expect(p.maxError).toBeLessThan(1.5);
    expect(rig.host.world.state.players[1]!.pos.y).toBeGreaterThan(0.8);
  }, 30_000);

  it('keeps predicting through jumps and glides without drifting from the host', async () => {
    const rig = await makeRig(LATENCY);
    const pad: Pad = (t) => ({ ...circle(t), buttons: t % 150 < 100 && t > 30 ? Button.JUMP : 0 }); // circles on open ground, jumping and gliding
    rig.guestPads[0] = pad;
    rig.run(14);
    const p = rig.guests[0]!.prediction!;
    expect(p.hardCorrections).toBeLessThan(3);
    // let the courier come to rest and check both sides agree where it is
    rig.guestPads[0] = idle;
    rig.run(3);
    const h = rig.host.world.state.players[1]!.pos;
    expect(Math.hypot(h.x - p.state.pos.x, h.y - p.state.pos.y, h.z - p.state.pos.z)).toBeLessThan(0.1);
  }, 30_000);
});

describe('gameplay over the network', () => {
  it('a guest picks up and delivers the parcel; both sides see events, results and sunset', async () => {
    const rig = await makeRig({ latencyMs: 150, jitterMs: 20, seed: 4, orderedUnreliable: true }, { dayLength: 60 });
    const g = rig.guests[0]!;
    const waypoints: [number, number][] = [
      [level.parcels.cake![0], level.parcels.cake![2] + 0.5], [-14, 10], [-14, -9], [level.npcs[0]!.pos[0] - 0.5, level.npcs[0]!.pos[2] + 1],
    ];
    let wp = 0, phase: 'walk' | 'pressed' = 'walk', pressTick = 0, pressedWp = -1;
    let interactions = 0;
    rig.guestPads[0] = (seq) => {
      const me = g.prediction!.state.pos;
      const [x, z] = waypoints[Math.min(wp, waypoints.length - 1)]!;
      const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
      if (d > 0.5 && wp < waypoints.length) return { moveX: dx / d, moveZ: dz / d };
      if (wp < waypoints.length && pressedWp !== wp) {
        if (phase === 'walk') { phase = 'pressed'; pressTick = seq; }
        if (seq - pressTick < 3) return { buttons: Button.INTERACT };
        phase = 'walk';
        pressedWp = wp;
        if (wp === 0 || wp === waypoints.length - 1) interactions++;
        wp++;
      }
      return {};
    };
    // after delivering, click through the dialogue
    let clicked = 0;
    const walker = rig.guestPads[0]!;
    rig.guestPads[0] = (seq) => {
      if (wp >= waypoints.length) { clicked++; return clicked % 20 < 3 ? { buttons: Button.INTERACT } : {}; }
      return walker(seq);
    };
    // the generic walker presses interact at every waypoint; that's harmless away from parcel/NPC
    rig.run(70);
    const s = rig.host.world.state;
    expect(interactions).toBe(2);
    expect(s.deliveries).toHaveLength(1);
    expect(s.deliveries[0]!.stars).toBe(3);
    expect(s.day.phase).toBe('ended');
    expect(g.phase).toBe('ended');
    expect(g.events.map((e) => e.type).filter((t) => !CHAT_EVENTS.includes(t))).toEqual(['pickup', 'delivered', 'goldenHour', 'sunset']);
    const v = g.view(1).state;
    expect(dayResults(v)).toEqual({ deliveredCount: 1, stars: 3, warmth: 3, tips: 17, lateMail: 0 });
    expect(v.day.phase).toBe('ended');
  }, 60_000);
});
