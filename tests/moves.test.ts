import { beforeAll, describe, expect, it } from 'vitest';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { Button, type InputFrame } from '../src/sim/input';
import type { Box, Level } from '../src/sim/level';
import { isFineLine, LINE, moveBit, payLine, trackLine } from '../src/sim/lines';
import { CAPSULE_CENTER_Y, createPhysics, initPhysics } from '../src/sim/physics';
import { createPlayer, KEEP, MOVEMENT, NO_MODS, updatePlayer, type MoveMods, type PlayerState } from '../src/sim/players';
import { roundPerks } from '../src/sim/stamps';
import { TICK_DT, TICK_RATE } from '../src/sim/constants';
import { createWorld, dayResults, setCourier, teleportPlayer, type World } from '../src/sim/world';
import { frame, interact, npcPos, run, standAt } from './helpers';

beforeAll(async () => { await initPhysics(); });

const DT = TICK_DT;
const floor: Box = { pos: [0, -0.5, 0], size: [120, 1, 40], color: '#888' };
const crate = (x: number, h = 0.8): Box => ({ pos: [x, h / 2, 0], size: [0.7, h, 3], color: '#888' });
const at = (moveX: number, moveZ = 0, buttons = 0): InputFrame => ({ tick: 0, moveX, moveZ, buttons });
const speed = (p: PlayerState): number => Math.hypot(p.vel.x, p.vel.z);

/** Drive one courier over `boxes`; `input` by time. Returns the moves made and the time it took to pass x = `goal`. */
function drive(boxes: Box[], secs: number, input: (t: number, p: PlayerState) => InputFrame, mods: MoveMods = NO_MODS, set: (p: PlayerState) => void = () => {}, goal = Infinity) {
  const p = createPlayer(0, { x: 0, y: CAPSULE_CENTER_Y + 0.02, z: 0 });
  const phys = createPhysics({ boxes: [floor, ...boxes] } as unknown as Level);
  const body = phys.addPlayer(p.pos);
  const tick = (f: InputFrame) => { updatePlayer(p, f, DT, body, mods); phys.step(DT); };
  for (let i = 0; i < 10; i++) tick(at(0));
  set(p);
  const did: string[] = [];
  let top = 0, passed = Infinity, slowest = Infinity;
  for (let i = 0; i * DT < secs; i++) {
    tick(input(i * DT, p));
    did.push(...p.did ?? []);
    top = Math.max(top, p.pos.y - CAPSULE_CENTER_Y);
    if (i > 20 && (p.vault ?? 0) <= 0) slowest = Math.min(slowest, speed(p));
    if (p.pos.x >= goal && passed === Infinity) passed = i * DT;
  }
  return { p, did, top, passed, slowest };
}

describe('kept speed', () => {
  const fast = (p: PlayerState) => { p.vel.x = 10; };
  it('fades over about a second on the ground while you keep running that way, more slowly in the air', () => {
    const half = drive([], 0.4, () => at(1), NO_MODS, fast).p;
    expect(speed(half)).toBeGreaterThan(7.5);
    expect(speed(drive([], 1.2, () => at(1), NO_MODS, fast).p)).toBeCloseTo(MOVEMENT.walkSpeed, 1);
    const air = drive([], 0.6, (t) => at(1, 0, t < 0.5 ? Button.JUMP : 0), { ...NO_MODS, noGlide: true }, fast).p;
    expect(speed(air)).toBeGreaterThan(9);
  });
  it('letting go of the stick, or turning back, brakes as before', () => {
    expect(speed(drive([], 0.3, () => at(0), NO_MODS, fast).p)).toBeLessThan(0.1);
    expect(drive([], 0.4, () => at(-1), NO_MODS, fast).p.vel.x).toBeLessThan(-5);
  });
  it('steers with the stick and never keeps more than the top', () => {
    const p = drive([], 0.5, () => at(0.8, 0.6), NO_MODS, (q) => { q.vel.x = 17; }).p;
    expect(speed(p)).toBeLessThanOrEqual(KEEP.top + 0.01);
    expect(p.vel.z / speed(p)).toBeCloseTo(0.6, 1);
  });
  it('a push from passers-by is not speed to keep', () => {
    const p = drive([], 1, () => at(1), { ...NO_MODS, push: { x: 3, z: 0 } }).p;
    expect(speed(p)).toBeLessThanOrEqual(MOVEMENT.walkSpeed + 0.05);
  });
  it('running downstairs gains speed; running up does not', () => {
    const stairs = Array.from({ length: 10 }, (_, i): Box => ({ pos: [8 + i * 0.5, (3 - i * 0.3) / 2, 0], size: [0.5, 3 - i * 0.3, 4], color: '#888' }));
    const deck: Box = { pos: [3, 1.5, 0], size: [9.5, 3, 4], color: '#888' };
    const phys = createPhysics({ boxes: [floor, deck, ...stairs] } as unknown as Level);
    const p = createPlayer(0, { x: 0, y: 3 + CAPSULE_CENTER_Y + 0.02, z: 0 });
    const body = phys.addPlayer(p.pos);
    let best = 0;
    for (let i = 0; i < 150; i++) { updatePlayer(p, at(1), DT, body, NO_MODS); phys.step(DT); best = Math.max(best, speed(p)); }
    expect(best).toBeGreaterThan(MOVEMENT.walkSpeed + 0.8);
    expect(best).toBeLessThanOrEqual(KEEP.downTop + 0.01);
  });
});

describe('hop and skip', () => {
  const noGlide = { ...NO_MODS, noGlide: true };
  it('a tap is a hop, a held jump goes the full height', () => {
    const hop = drive([], 1, (t) => at(0, 0, t < 0.05 ? Button.JUMP : 0), noGlide).top;
    const full = drive([], 1, (t) => at(0, 0, t < 0.5 ? Button.JUMP : 0), noGlide).top;
    expect(hop).toBeGreaterThan(0.6); expect(hop).toBeLessThan(1.1);
    expect(full).toBeGreaterThan(1.5); expect(full).toBeLessThan(1.8);
  });
  it('a jump from a springboard or a teammate is not cut', () => {
    expect(drive([], 1, (t) => at(0, 0, t < 0.02 ? Button.JUMP : 0), { ...noGlide, jumpSpeed: MOVEMENT.boostJumpSpeed, boosted: true }).top).toBeGreaterThan(3.5);
  });
  it('jumping again as you land on the move is a skip; a jump from a run, or on the spot, is not', () => {
    const again = (move: number) => { let up = false; return drive([], 1.6, (_, p) => { const near = p.vel.y < 0 && p.pos.y - CAPSULE_CENTER_Y < 0.4; up = p.grounded ? !up : near; return at(move, 0, up ? Button.JUMP : 0); }, noGlide).did; };
    expect(again(1)).toContain('skip');
    expect(again(0)).not.toContain('skip');
    expect(drive([], 1, (t) => at(1, 0, t > 0.3 && t < 0.4 ? Button.JUMP : 0), noGlide).did).not.toContain('skip');
  });
});

describe("Ronja's vault", () => {
  const row = [crate(6), crate(11), crate(16)];
  const vault = { ...NO_MODS, vault: true };
  it('is hers alone: in her signature, not with heavy mail', () => {
    expect(roundPerks('ronja', [], []).vault).toBe(1);
    for (const c of ['kai', 'wilma', 'bruno', 'siri']) expect(roundPerks(c, [], []).vault).toBe(0);
  });
  it('she springs off each crate she meets, far enough to clear the next; others climb and lose time', () => {
    const she = drive(row, 5, () => at(1), vault, undefined, 20), other = drive(row, 5, () => at(1), NO_MODS, undefined, 20);
    expect(she.did.filter((m) => m === 'vault').length).toBeGreaterThanOrEqual(2);
    expect(she.top).toBeGreaterThan(1); // a leap, not a step
    expect(she.slowest).toBeGreaterThan(MOVEMENT.walkSpeed - 0.5);
    expect(she.passed).toBeLessThan(20 / MOVEMENT.walkSpeed + 0.1);
    expect(other.did).toContain('climb');
    expect(other.passed).toBeGreaterThan(she.passed + 1);
  });
  it('goes over anything a climb takes, up to 1.3 m, and not over a wall', () => {
    expect(drive([crate(6, 1.25)], 2, () => at(1), vault).did).toContain('vault');
    const wall = drive([crate(6, 1.7)], 2, () => at(1), vault);
    expect(wall.did).not.toContain('vault');
    expect(wall.p.pos.x).toBeLessThan(6);
  });
});

describe('the line', () => {
  const liner = () => ({ ...createPlayer(0, { x: 0, y: 1, z: 0 }), grounded: true, vel: { x: 6, y: 0, z: 0 } }) as PlayerState;
  const make = (p: PlayerState, ...moves: string[]) => { p.did = moves as PlayerState['did']; trackLine(p, true, DT); p.did = []; };
  it('three different moves make it; the same move again adds nothing', () => {
    const p = liner();
    make(p, 'vault'); make(p, 'vault'); make(p, 'vault');
    expect(isFineLine(p)).toBe(false);
    make(p, 'skip'); make(p, 'hook');
    expect(isFineLine(p)).toBe(true);
  });
  it('standing still for a second, or having no mail, ends it', () => {
    const p = liner();
    make(p, 'vault', 'skip', 'hook');
    p.vel.x = 0;
    for (let i = 0; i < LINE.still * TICK_RATE - 5; i++) trackLine(p, true, DT);
    expect(isFineLine(p)).toBe(true);
    for (let i = 0; i < 10; i++) trackLine(p, true, DT);
    expect(isFineLine(p)).toBe(false);
    make(p, 'vault'); trackLine(p, false, DT);
    expect(p.line).toBe(0);
  });
  it('pays three times a day, each with a move the paid ones did not have', () => {
    const p = liner();
    const go = (...m: string[]) => { make(p, ...m); return payLine(p); };
    expect(go('vault', 'skip', 'hook')).toBe(true);
    expect(go('vault', 'skip', 'hook')).toBe(false);
    expect(go('vault', 'skip', 'glide')).toBe(true);
    expect(go('vault', 'skip', 'climb')).toBe(true);
    expect(go('vault', 'skip', 'dash')).toBe(false);
  });
});

// ---- In the world: Kai's Pass, fragile landings, the star ----

async function carrying(courier: string, defId = 'cake'): Promise<World> {
  const w = await createWorld(1);
  setCourier(w, 0, { courier, stamps: [], skills: [], gear: [] });
  const q = w.state.parcels[0]!;
  q.defId = defId; q.holder = 0; q.withSender = false; q.condition = 1;
  standAt(w, -6, 12);
  return w;
}
const me = (w: World) => w.state.players[0]!;
const mail = (w: World) => w.state.parcels[0]!;
const feet = (w: World) => me(w).pos.y - CAPSULE_CENTER_Y;

describe("Kai's Pass", () => {
  const away = { x: 0, z: 1 }; // run away from the recipient
  const go = (w: World, ticks: number, buttons: number | ((t: number) => number) = 0) =>
    run(w, ticks, (t) => frame({ moveX: away.x, moveZ: away.z, buttons: typeof buttons === 'number' ? buttons : buttons(t) }));
  /** Run, tap Throw; the parcel is in the air, ahead of him. */
  const passed = async (courier = 'kai') => {
    const w = await carrying(courier, 'yarn');
    go(w, 20); go(w, 3, Button.THROW); go(w, 1);
    return w;
  };
  it('a tap of Throw at a run sends the parcel ahead of him; it is his alone', async () => {
    const w = await passed();
    expect(mail(w)).toMatchObject({ flying: true, pass: true, holder: null });
    expect(mail(w).pos.z).toBeGreaterThan(me(w).pos.z);
    expect(Boolean(mail(await passed('siri')).pass)).toBe(false);
  });
  it('caught in the air it throws him up, higher than a jump goes; once until he lands', async () => {
    const w = await passed();
    let top = 0, catches = 0;
    go(w, 90, (t) => { top = Math.max(top, feet(w)); catches += w.state.events.filter((e) => e.type === 'catch' && e.pass).length; return t >= 20 && t < 50 ? Button.JUMP : 0; });
    expect(mail(w).holder).toBe(0);
    expect(catches).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(2.2);
  });
  it('running on under it, it drops back into his hands', async () => {
    const w = await passed();
    go(w, 80);
    expect(mail(w).holder).toBe(0);
    expect(me(w).passUsed).toBeFalsy();
  });
  it('stopping loses it: it lands, and fragile mail cracks', async () => {
    const w = await carrying('kai');
    go(w, 20); go(w, 3, Button.THROW); go(w, 1);
    run(w, 90, frame());
    expect(mail(w).holder).toBeNull();
    expect(mail(w).condition).toBeLessThan(0.85);
  });
  it('a held Throw, or standing still, is the plain throw', async () => {
    const w = await carrying('kai', 'yarn');
    go(w, 20); go(w, 30, Button.THROW); go(w, 1);
    expect(mail(w).flying).toBe(true); expect(mail(w).pass).toBeFalsy();
    const v = await carrying('kai', 'yarn');
    run(v, 3, frame({ buttons: Button.THROW })); run(v, 1, frame());
    expect(mail(v).pass).toBeFalsy();
  });
});

describe('fragile mail and landings', () => {
  /** Run on; Jump held over these tick ranges. */
  const jumps = (w: World, ticks: number, ...held: [number, number][]) =>
    run(w, ticks, (t) => frame({ moveZ: 1, buttons: held.some(([a, b]) => t >= a && t < b) ? Button.JUMP : 0 }));
  it('a full jump cracks it, a hop does not', async () => {
    const full = await carrying('siri');
    jumps(full, 100, [10, 30]);
    expect(mail(full).condition).toBeLessThan(0.85);
    const hop = await carrying('siri');
    jumps(hop, 100, [10, 12]);
    expect(mail(hop).condition).toBe(1);
  });
  it('a skip saves it, and the last landing still counts', async () => {
    const w = await carrying('siri');
    let t = 0;
    const step = (held: boolean) => { run(w, 1, frame({ moveZ: 1, buttons: held ? Button.JUMP : 0 })); t++; };
    for (let i = 0; i < 10; i++) step(false);
    for (let i = 0; i < 20; i++) step(true);
    while (t < 200 && !(me(w).vel.y < 0 && feet(w) < 0.5)) step(false);
    step(true); step(true);
    while (t < 200 && !me(w).did?.includes('skip')) step(true);
    expect(me(w).did).toContain('skip');
    step(false); // a hop: soft
    for (let i = 0; i < 60; i++) step(false);
    expect(mail(w).condition).toBe(1);
  });
  it('the satchel feels a jump too; Featherfall and Sturdy Boots do not mind it', async () => {
    const bag = await carrying('siri');
    Object.assign(mail(bag), { holder: null, bag: true, petOf: 0 });
    jumps(bag, 100, [10, 30]);
    expect(mail(bag).condition).toBeLessThan(0.85);
    for (const perk of ['fragileAir', 'sturdy'] as const) {
      const w = await carrying('siri');
      me(w).perks = { ...me(w).perks, [perk]: 1 };
      jumps(w, 100, [10, 30]);
      expect(mail(w).condition).toBe(1);
    }
  });
});

describe('a fine line pays a star', () => {
  const deliver = async (...moves: ('vault' | 'skip' | 'hook')[]) => {
    const w = await carrying('ronja');
    standAt(w, npcPos().x, npcPos().z + 1.5);
    me(w).line = moves.reduce((m, id) => m | moveBit(id), 0);
    interact(w);
    expect(mail(w).delivered).toBe(true);
    return { w, stars: dayResults(w.state).warmth };
  };
  it('one star more and a word for it, and a new line after', async () => {
    const plain = await deliver('vault', 'skip'), fine = await deliver('vault', 'skip', 'hook');
    expect(fine.stars - plain.stars).toBe(1);
    expect(fine.w.state.deliveries[0]!.flourishes).toContain('line');
    expect(plain.w.state.deliveries[0]!.flourishes ?? []).not.toContain('line');
    expect(me(fine.w)).toMatchObject({ line: 0, lines: 1 });
  });
});

it('the new state travels to guests', () => {
  const player = { id: 0, ack: 1, pos: { x: 1, y: 2, z: 3 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: MOVEMENT.jumpBuffer, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, wallTime: 0, wallNx: 0, wallNz: 1, dashTime: 0, dashUsed: false, dashHeldPrev: false,
    line: 0b100000000101, lineUsed: 7, lines: 2, vault: 7.4, sinceLand: 0.05, hop: true, jumped: true, passUsed: false, downhill: true };
  const got = decodeSnapshot(encodeSnapshot({ tick: 5, day: 1, ended: false, players: [player], parcels: [], pets: [] } as unknown as Snapshot)).players[0]!;
  expect(got).toMatchObject({ line: 0b100000000101, lineUsed: 7, lines: 2, hop: true, jumped: true, passUsed: false, downhill: true });
  expect(got.jumpBuffer).toBeCloseTo(MOVEMENT.jumpBuffer, 3);
  expect(got.vault).toBeCloseTo(7.4, 2);
  expect(got.sinceLand).toBeCloseTo(0.05, 3);
});
