const NOMOVE = { airJumpUsed: false, wallTime: 0, wallNx: 0, wallNz: 1, dashTime: -0.3, dashUsed: false, dashHeldPrev: false };
import { describe, expect, it } from 'vitest';
import { SnapshotInterpolator } from '../src/net/interpolation';
import type { Snapshot } from '../src/net/protocol';
import { mulberry32 } from '../src/sim/rng';

/** Host moves along +x at 6 m/s; snapshots every 3 ticks (20 Hz); arrival = latency + jitter. */
function run(latency: number, jitter: number, seconds = 12, seed = 3) {
  const rng = mulberry32(seed);
  const interp = new SnapshotInterpolator();
  const arrivals: { at: number; s: Snapshot }[] = [];
  let lastAt = 0;
  for (let tick = 0; tick < seconds * 60; tick += 3) {
    const hostMs = (tick * 1000) / 60;
    // reliable-ordered delivery: a packet never arrives before the one before it
    const at = Math.max(lastAt, hostMs + latency + (rng() * 2 - 1) * jitter);
    lastAt = at;
    arrivals.push({ at, s: {
      tick, day: 1, pets: [], ended: false, parcels: [],
      players: [{ id: 0, ack: 0, pos: { x: (hostMs / 1000) * 6, y: 0, z: 0 }, vel: { x: 6, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, ...NOMOVE }],
    } });
  }
  const dt = 1000 / 60;
  const xs: number[] = [];
  let k = 0;
  for (let now = 0; now < seconds * 1000 + 500; now += dt) {
    while (k < arrivals.length && arrivals[k]!.at <= now) interp.push(arrivals[k++]!.s, arrivals[k - 1]!.at);
    interp.advance(now, dt);
    const s = interp.sample();
    if (s) xs.push(s.players[0]!.pos.x);
  }
  return { xs, interp };
}

describe('SnapshotInterpolator', () => {
  for (const [latency, jitter] of [[150, 0], [150, 30], [75, 20], [200, 40]] as const) {
    it(`renders smooth motion at ${latency} ms latency +/-${jitter} ms jitter`, () => {
      const { xs, interp } = run(latency, jitter);
      const steps = xs.slice(180, 12 * 60 - 20).map((x, i, a) => (i === 0 ? NaN : x - a[i - 1]!)).slice(1);
      const perFrame = 6 / 60;
      const worst = Math.max(...steps.map((d) => Math.abs(d - perFrame)));
      expect(interp.hardResyncs).toBe(0);
      expect(Math.min(...steps)).toBeGreaterThan(0); // never goes backwards or freezes
      expect(worst).toBeLessThan(perFrame * 0.35); // within 35 % of the ideal per-frame step
    });
  }

  it('holds the last position instead of extrapolating when snapshots stop', () => {
    const { xs } = run(150, 0, 2);
    const tail = xs.slice(-10);
    expect(new Set(tail.map((x) => x.toFixed(3))).size).toBe(1);
  });

  it('interpolates facing along the shortest arc', () => {
    const interp = new SnapshotInterpolator(0);
    const base = { day: 1, pets: [] as Snapshot['pets'], ended: false, parcels: [] as Snapshot['parcels'] };
    const mk = (tick: number, facing: number): Snapshot => ({ ...base, tick, players: [{ id: 0, ack: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, facing, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, ...NOMOVE }] });
    interp.push(mk(0, 3.0), 0);
    interp.push(mk(6, -3.0), 100);
    interp.advance(0, 50); // render time ~ halfway between tick 0 and tick 6 (0..100 ms)
    const f = interp.sample()!.players[0]!.facing;
    expect(Math.abs(Math.abs(f) - Math.PI)).toBeLessThan(0.2);
  });
});
