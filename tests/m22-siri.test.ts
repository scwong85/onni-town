/**
 * M22 PR 5: Siri's Sky Courier and Sprinter. Movement rules run against a flat stub body (no level), the
 * world rules on a round day.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button, emptyInput, type InputFrame } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics, type PlayerBody } from '../src/sim/physics';
import { createPlayer, DASH, NO_MODS, STRIDE, updatePlayer, type MoveMods, type PlayerState } from '../src/sim/players';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { roundPerks } from '../src/sim/stamps';
import { createWorld, RUNNING_DROP, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { tickAs } from './bots';

const DT = 1 / TICK_RATE;
/** Flat ground at feet height 0; nothing else to bump into, unless `wall` (x) is set. */
const flat = (p: PlayerState, wall?: number): PlayerBody => ({
  move(d) {
    let x = d.x;
    if (wall !== undefined && p.pos.x + x > wall) x = Math.max(0, wall - p.pos.x);
    const y = Math.max(d.y, CAPSULE_CENTER_Y - p.pos.y);
    return { movement: { x, y, z: d.z }, grounded: p.pos.y + y <= CAPSULE_CENTER_Y + 1e-6 && d.y <= 0 };
  },
  teleport() {}, remove() {}, ledge: () => null, floor: () => null, clear: () => true,
});
const mods = (m: Partial<MoveMods>): MoveMods => ({ ...NO_MODS, airJump: true, dash: true, ...m });
const step = (p: PlayerState, body: PlayerBody, m: MoveMods, f: Partial<InputFrame> = {}) => updatePlayer(p, { ...emptyInput(), ...f }, DT, body, m);
const runner = () => { const p = createPlayer(0, { x: 0, y: CAPSULE_CENTER_Y, z: 0 }); p.grounded = true; p.mode = 'grounded'; return p; };
const SPRINT = { strideFill: 3, strideMax: 1, strideWalk: 0.2 };

describe('M22 PR 5: Siri\'s moves', () => {
  it('momentum fills over 3 s of running on, speeds her up, and empties on a stop, a hard turn or a bump', () => {
    const p = runner(), body = flat(p), m = mods(SPRINT);
    for (let i = 0; i < 2.9 * TICK_RATE; i++) step(p, body, m, { moveZ: 1 });
    expect(p.stride).toBeGreaterThan(0.85);
    expect(p.stride).toBeLessThan(1);
    for (let i = 0; i < 0.5 * TICK_RATE; i++) step(p, body, m, { moveZ: 1 });
    expect(p.stride).toBe(1);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(6 * 1.2, 1);
    step(p, body, m, { moveX: 1 }); // a hard turn
    expect(p.stride).toBe(0);
    for (let i = 0; i < 4 * TICK_RATE; i++) step(p, body, m, { moveZ: 1 });
    step(p, body, m);
    expect(p.stride).toBe(0); // a stop
    // A gentle curve keeps it.
    for (let i = 0; i < 4 * TICK_RATE; i++) { const a = i * DT * 1.2; step(p, body, m, { moveX: Math.sin(a), moveZ: Math.cos(a) }); }
    expect(p.stride).toBe(1);
    // A bump empties it, but not with Hurdler.
    const bumpy = (hurdler: boolean) => {
      const q = runner(), b = flat(q, 3), mm = mods({ ...SPRINT, hurdler });
      q.stride = 1; q.vel = { x: 5.4, y: 0, z: 2.6 }; q.facing = Math.atan2(0.9, 0.44);
      for (let i = 0; i < 0.6 * TICK_RATE; i++) step(q, b, mm, { moveX: 0.9, moveZ: 0.44 });
      return q.stride;
    };
    expect(bumpy(false)).toBe(0);
    expect(bumpy(true)).toBeGreaterThan(0);
    // Without the Stamp, no momentum at all.
    const plain = runner();
    for (let i = 0; i < 4 * TICK_RATE; i++) step(plain, flat(plain), mods({}), { moveZ: 1 });
    expect(plain.stride).toBe(0);
  });

  it('Long Jump: a jump at full momentum goes 50% further', () => {
    const jump = (longJump: boolean) => {
      const p = runner(), body = flat(p), m = mods({ ...SPRINT, longJump });
      for (let i = 0; i < 3.5 * TICK_RATE; i++) step(p, body, m, { moveZ: 1 });
      const z0 = p.pos.z;
      step(p, body, m, { moveZ: 1, buttons: Button.JUMP });
      for (let i = 0; i < 3 * TICK_RATE && !p.grounded; i++) step(p, body, m, { moveZ: 1 });
      return p.pos.z - z0;
    };
    expect(jump(true) / jump(false)).toBeCloseTo(STRIDE.leap, 1);
  });

  it('Second Dash, Dive and Thermals', () => {
    const air = () => { const p = runner(); p.pos.y = 20; p.grounded = false; p.mode = 'airborne'; return p; };
    // Two dashes in one jump.
    const dashes = (n: number) => {
      const p = air(), body = flat(p), m = mods({ dashes: n });
      let count = 0;
      for (let k = 0; k < 3; k++) {
        step(p, body, m, { buttons: Button.DASH });
        if (p.mode === 'dashing') count++;
        for (let i = 0; i < (DASH.time + DASH.cooldown) * TICK_RATE + 2; i++) step(p, body, m);
      }
      return count;
    };
    expect([dashes(1), dashes(2)]).toEqual([1, 2]);
    // Hold Sled in the air: a fast drop, and the landing is no harder than a long drop.
    const p = air(), body = flat(p), m = mods({ dive: true });
    step(p, body, m, { buttons: Button.SLED });
    expect(p.diving).toBe(true);
    expect(p.vel.y).toBeLessThanOrEqual(-STRIDE.dive);
    for (let i = 0; i < 3 * TICK_RATE && !p.grounded; i++) step(p, body, m);
    expect(p.grounded && !p.diving).toBe(true);
    // Gliding over a roof (thermal > 0) rises; plain gliding sinks.
    const glide = (thermal: number) => {
      const q = air(), b = flat(q), mm = mods({ thermal });
      for (let i = 0; i < 2 * TICK_RATE; i++) step(q, b, mm, { moveZ: 1, buttons: Button.JUMP });
      return q.pos.y - 20;
    };
    expect(glide(0)).toBeLessThan(-1);
    expect(glide(STRIDE.thermal)).toBeGreaterThan(0.5);
  });
});

describe('M22 play-test: Sprinter\'s new moves', () => {
  const full = (m: MoveMods) => { const p = runner(), body = flat(p); for (let i = 0; i < 3.5 * TICK_RATE; i++) step(p, body, m, { moveZ: 1 }); return { p, body }; };

  it('Cornering keeps three quarters through a hard turn, and she keeps it as she speeds back up', () => {
    for (const strideTurn of [false, true]) {
      const m = mods({ ...SPRINT, strideTurn }), { p, body } = full(m);
      step(p, body, m, { moveX: 1 });
      for (let i = 0; i < 0.3 * TICK_RATE; i++) step(p, body, m, { moveX: 1 });
      if (strideTurn) expect(p.stride).toBeGreaterThan(0.8); // 3/4, filling again
      else expect(p.stride).toBeLessThan(0.15);
    }
  });

  it('Steady Pace keeps half through a stop', () => {
    for (const strideStop of [false, true]) {
      const m = mods({ ...SPRINT, strideStop }), { p, body } = full(m);
      for (let i = 0; i < TICK_RATE; i++) step(p, body, m);
      expect(p.stride).toBe(strideStop ? 0.5 : 0);
      for (let i = 0; i < 0.5 * TICK_RATE; i++) step(p, body, m, { moveZ: 1 });
      expect(p.stride).toBeGreaterThan(strideStop ? 0.6 : 0.1);
    }
  });

  it('Flying Start: a gale dash on the ground fills it', () => {
    for (const dashStride of [false, true]) {
      const p = runner(), body = flat(p), m = mods({ ...SPRINT, dashStride });
      step(p, body, m, { moveZ: 1, buttons: Button.DASH });
      expect(p.stride).toBe(dashStride ? 1 : 0);
    }
  });
});

async function siriWorld(stamps: string[]): Promise<World> {
  const run = { ...newRun(11, { slots: true }, 'siri'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'siri', stamps: ['siri_signature', ...stamps], skills: [], gear: [] });
  return w;
}
const doorOf = (w: World, npcId: string) => {
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === npcId ? { ...n, pos: [x, 0, z] as [number, number, number], yaw: 0 } : n)) };
  return { x, y: 0, z };
};
const light = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && !d.traits.includes('heavy') && !d.traits.includes('fragile'); };
const parcelIn = (w: World) => {
  const q = w.state.parcels.find((p) => !p.delivered && getParcelDef(p.defId).size !== 'duo' && !getParcelDef(p.defId).traits.some((t) => ['secret', 'alive'].includes(t)))!;
  q.defId = parcelDefs.find((d) => light(d.id) && !d.traits.some((t) => ['secret', 'alive'].includes(t)))!.id;
  q.holder = 0; q.withSender = false;
  return q;
};

describe('M22 PR 5: Siri in town', () => {
  beforeAll(async () => { await initPhysics(); });

  it('Running Start, Second Gear and Sprinter\'s style parts', () => {
    const b = roundPerks('siri', ['siri_sub_b', 'running_start', 'hurdler', 'long_jump'], []); // M23: converted
    expect([b.stride, b.runningDrop]).toEqual([1, 1]);
    expect(b.strideWalk).toBeCloseTo(0.5); // +40%, and the bonus's +10%
    expect(b.strideFill).toBeCloseTo(2); // the bonus
    expect(roundPerks('siri', ['running_start', 'second_gear'], []).strideMax).toBe(2);
    expect(roundPerks('siri', ['second_dash'], []).dashes).toBe(2);
  });

  it('Slide-by: at full momentum she hands over what she carries as she runs past', async () => {
    const run = async (stamps: string[]) => {
      const w = await siriWorld(stamps);
      const q = parcelIn(w);
      const d = doorOf(w, q.recipientId);
      teleportPlayer(w, 0, { x: d.x, y: d.y + CAPSULE_CENTER_Y + 0.05, z: d.z - 4 });
      tickAs(w, 0); tickAs(w, 0);
      const p = w.state.players[0]!;
      p.stride = 1; p.vel = { x: 0, y: 0, z: 6 }; p.facing = 0;
      for (let i = 0; i < 1.2 * TICK_RATE && !q.delivered; i++) tickAs(w, 0, { moveZ: 1 });
      return q.delivered ? w.state.deliveries.at(-1)!.via : null;
    };
    expect(await run(['running_start'])).toBeNull();
    expect(await run(['running_start', 'slide_by'])).toBe('pass');
  });

  it('the running drop reaches 4 m at full momentum', async () => {
    const run = async (stride: number) => {
      const w = await siriWorld(['running_start']);
      const q = parcelIn(w);
      const d = doorOf(w, q.recipientId);
      teleportPlayer(w, 0, { x: d.x, y: d.y + CAPSULE_CENTER_Y + 2, z: d.z - (RUNNING_DROP - 0.4) });
      const p = w.state.players[0]!;
      p.grounded = false; p.stride = stride;
      tickAs(w, 0, { buttons: Button.DROP });
      return q.delivered;
    };
    expect(await run(0)).toBe(false);
    expect(await run(1)).toBe(true);
  });

  it('Never Land: the chain holds while she is in the air', async () => {
    const hold = async (stamps: string[]) => {
      const w = await siriWorld(stamps);
      const [x, y, z] = w.level.spawn;
      teleportPlayer(w, 0, { x, y: y + 40, z });
      const p = w.state.players[0]!;
      tickAs(w, 0);
      p.chainEnds = w.state.tick + 3; p.chainLinks = 2;
      for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
      return p.chainEnds >= w.state.tick;
    };
    expect(await hold([])).toBe(false);
    expect(await hold(['never_land'])).toBe(true);
  });

  it('Pacer holds the chain at full momentum; Hot Streak tips more', async () => {
    const hold = async (stamps: string[], stride: number) => {
      const w = await siriWorld(['running_start', ...stamps]);
      const p = w.state.players[0]!;
      tickAs(w, 0);
      p.chainEnds = w.state.tick + 3; p.chainLinks = 2;
      for (let i = 0; i < TICK_RATE; i++) { p.stride = stride; tickAs(w, 0); }
      return p.chainEnds >= w.state.tick;
    };
    expect(await hold(['pacer'], 0.5)).toBe(false);
    expect(await hold(['pacer'], 1)).toBe(true);
    expect(roundPerks('siri', ['running_start', 'hot_streak'], []).strideTip).toBeCloseTo(0.4);
  });
});
