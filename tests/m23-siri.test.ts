/**
 * M23a PR 3 (docs/plans/M23a-subclasses-kai-siri.md, section 4): Siri's subclasses. Sky Courier soars (a glide over a
 * building loses no height) and pulls out of a dive with a burst; Sprinter power-slides, can't glide or double jump,
 * Long Jumps at rank II, and at rank III her chain holds at full momentum.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button, emptyInput, type InputFrame } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics, type PlayerBody } from '../src/sim/physics';
import { createPlayer, NO_MODS, PULL_OUT, SLIDE, updatePlayer, type MoveMods, type PlayerState } from '../src/sim/players';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { roundPerks, stampDefs } from '../src/sim/stamps';
import { createWorld, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { tickAs } from './bots';

const DT = 1 / TICK_RATE;
const ofStyle = (id: 'a' | 'b') => stampDefs.filter((d) => d.courier === 'siri' && d.style === id && !d.innate && !d.skill).map((d) => d.id);
const SKY = ['siri_signature', 'siri_sub_a', ...ofStyle('a').slice(0, 3)];
const SPRINT = ['siri_signature', 'siri_sub_b', 'running_start', 'hurdler', 'spikes'];

const flat = (p: PlayerState): PlayerBody => ({
  move(d) {
    const y = Math.max(d.y, CAPSULE_CENTER_Y - p.pos.y);
    return { movement: { x: d.x, y, z: d.z }, grounded: p.pos.y + y <= CAPSULE_CENTER_Y + 1e-6 && d.y <= 0 };
  },
  teleport() {}, remove() {}, ledge: () => null, floor: () => null, clear: () => true,
});
const mods = (m: Partial<MoveMods>): MoveMods => ({ ...NO_MODS, airJump: true, dash: true, ...m });
const step = (p: PlayerState, body: PlayerBody, m: MoveMods, f: Partial<InputFrame> = {}) => updatePlayer(p, { ...emptyInput(), ...f }, DT, body, m);
const air = () => { const p = createPlayer(0, { x: 0, y: 20, z: 0 }); p.grounded = false; p.mode = 'airborne'; return p; };
const runner = () => { const p = createPlayer(0, { x: 0, y: CAPSULE_CENTER_Y, z: 0 }); p.grounded = true; p.mode = 'grounded'; return p; };

describe('M23a Siri: the subclasses\' perks', () => {
  it('Sky Courier: Soar, +1 air jump, Dive and the pull-out; walk 20% slower. Sprinter: the slide, no glide, no double jump', () => {
    const sky = roundPerks('siri', SKY, []), gen = roundPerks('siri', ['siri_signature', ...ofStyle('a').slice(0, 3)], []), plain = roundPerks('siri', ['siri_signature'], []);
    expect([sky.soar, sky.dive, sky.pullOut, sky.airJumps - plain.airJumps]).toEqual([1, 1, 1, 1]);
    expect(sky.walk / gen.walk).toBeCloseTo(0.8);
    const run = roundPerks('siri', SPRINT, []);
    expect([run.slide, run.canGlide, run.canAirJump]).toEqual([1, 0, 0]);
    expect(roundPerks('siri', SPRINT.filter((x) => x !== 'siri_sub_b'), []).canGlide).toBe(1); // a generalist glides
  });

  it('ranks II and III', () => {
    const sky = ['siri_signature', 'siri_sub_a', ...ofStyle('a').slice(0, 7)];
    expect([roundPerks('siri', sky, []).airRefreshAll, roundPerks('siri', sky, []).neverLand, roundPerks('siri', sky, []).airChainAdd]).toEqual([1, 1, 2]);
    const run = ['siri_signature', 'siri_sub_b', ...ofStyle('b').slice(0, 7)];
    const k = roundPerks('siri', run, []);
    expect([k.longJump, k.pacer, k.strideKeep]).toEqual([1, 1, 1]);
  });

  it('the generalist\'s Freerunner set (2 + 2)', () => {
    const gen = ['siri_signature', ...ofStyle('a').slice(0, 2), 'running_start', 'hurdler'];
    const without = ['siri_signature', ...ofStyle('a').slice(0, 2), 'running_start'];
    expect(roundPerks('siri', gen, []).airJumps - roundPerks('siri', without, []).airJumps).toBe(1);
  });
});

describe('M23a Siri: moves', () => {
  it('Soar: over a building a glide holds its height; elsewhere it sinks', () => {
    const glide = (soar: boolean) => {
      const p = air(), b = flat(p), m = mods({ soar });
      for (let i = 0; i < 2 * TICK_RATE; i++) step(p, b, m, { moveZ: 1, buttons: Button.JUMP });
      return p.pos.y - 20;
    };
    expect(glide(false)).toBeLessThan(-1);
    expect(glide(true)).toBeGreaterThan(-0.5);
  });

  it('letting go of a dive pulls out with a burst of glide speed', () => {
    const p = air(), b = flat(p), m = mods({ dive: true, pullOut: true });
    step(p, b, m, { buttons: Button.SLED });
    expect(p.diving).toBe(true);
    step(p, b, m, { moveZ: 1, buttons: Button.JUMP });
    expect([p.diving, p.burst > 0]).toEqual([false, true]);
    for (let i = 0; i < 0.6 * TICK_RATE; i++) step(p, b, m, { moveZ: 1, buttons: Button.JUMP });
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeGreaterThan(NO_MODS.glideSpeed * 1.2);
    for (let i = 0; i < (PULL_OUT.time + 0.6) * TICK_RATE; i++) step(p, b, m, { moveZ: 1, buttons: Button.JUMP });
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(NO_MODS.glideSpeed, 0);
  });

  it('power slide: only at full momentum; it lasts 1 s, keeps her momentum, then waits 1.5 s', () => {
    const m = mods({ strideFill: 2, strideMax: 1, strideWalk: 0.2, slide: true, sledSpeed: 8 });
    const p = runner(), b = flat(p);
    step(p, b, m, { moveZ: 1, buttons: Button.SLED });
    expect(p.slide).toBe(0); // no momentum yet
    for (let i = 0; i < 3 * TICK_RATE; i++) step(p, b, m, { moveZ: 1 });
    expect(p.stride).toBe(1);
    step(p, b, m, { buttons: Button.SLED }); // stick let go: a slide doesn't stop
    expect([p.slide > 0, p.mode]).toEqual([true, 'sledding']);
    for (let i = 0; i < SLIDE.time * TICK_RATE - 2; i++) step(p, b, m, { buttons: Button.SLED });
    expect(p.stride).toBe(1);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeGreaterThan(6);
    for (let i = 0; i < 4; i++) step(p, b, m, { moveZ: 1, buttons: Button.SLED });
    expect(p.slide).toBe(0);
    expect(p.slideCd).toBeGreaterThan(1);
  });
});

describe('M23a Siri in town', () => {
  beforeAll(async () => { await initPhysics(); });
  async function siriWorld(stamps: string[]): Promise<World> {
    const run = { ...newRun(11, { slots: true }, 'siri'), day: 2, dawnPick: undefined };
    const plan = planDay(roundPlanOptions(run));
    delete plan.schedule;
    plan.surprises = { happenings: [] };
    const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
    setCourier(w, 0, { courier: 'siri', stamps, skills: [], gear: [] });
    w.state.players[0]!.drafts = [];
    return w;
  }

  it('a power slide hands over what she carries as she slides past', async () => {
    const w = await siriWorld(SPRINT);
    const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo')!;
    q.defId = parcelDefs.find((d) => d.size === 'small' && !d.traits.some((t) => ['heavy', 'fragile', 'secret', 'alive'].includes(t)))!.id;
    q.holder = 0; q.withSender = false;
    const [x, , z] = w.level.spawn;
    w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [x + 1.5, 0, z + 4] as [number, number, number], yaw: 0 } : n)) };
    teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z });
    tickAs(w, 0); tickAs(w, 0);
    const p = w.state.players[0]!;
    p.stride = 1; p.vel = { x: 0, y: 0, z: 7 }; p.facing = 0;
    for (let i = 0; i < 1.2 * TICK_RATE && !q.delivered; i++) tickAs(w, 0, { moveZ: 1, buttons: Button.SLED });
    expect(q.delivered).toBe(true);
    expect(w.state.deliveries.at(-1)!.via).toBe('pass');
  });
});

describe('M23a protocol: the burst and the slide', () => {
  it('round-trips', () => {
    const snap: Snapshot = {
      tick: 5, day: 1, ended: false, pets: [], parcels: [],
      players: [{ id: 0, ack: 0, pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'sledding', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, wallTime: 0, wallNx: 0, wallNz: 1, dashTime: 0, dashUsed: false, dashHeldPrev: false, burst: 0.5, slide: 0.75, slideCd: 2.25 }],
    };
    const back = decodeSnapshot(encodeSnapshot(snap)).players[0]!;
    expect([back.burst, back.slide, back.slideCd]).toEqual([0.5, 0.75, 2.25]);
  });
});
