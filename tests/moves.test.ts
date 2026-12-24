import { beforeAll, describe, expect, it } from 'vitest';
import { decodeSnapshot, encodeSnapshot, type Profile, type Snapshot } from '../src/net/protocol';
import { Button, type InputFrame } from '../src/sim/input';
import type { Box, Level } from '../src/sim/level';
import { movementMods, perched } from '../src/sim/carry';
import { planDay } from '../src/sim/dayplan';
import { PET_KINDS, type PetKind } from '../src/sim/content';
import { isFineLine, LINE, moveBit, movesIn, payLine, trackLine } from '../src/sim/lines';
import { CAPSULE_CENTER_Y, createPhysics, initPhysics } from '../src/sim/physics';
import { createPlayer, AIR, KEEP, MOVEMENT, NO_MODS, ROLL, STAY, updatePlayer, type MoveMods, type PlayerState } from '../src/sim/players';
import { perksFor, roundPerks, stampDefs } from '../src/sim/stamps';
import { TICK_DT, TICK_RATE } from '../src/sim/constants';
import { createWorld, dayResults, setCourier, syncPets, smashAhead, teleportPlayer, type World } from '../src/sim/world';
import { frame, interact, npcPos, run, standAt } from './helpers';
import { makeRig } from './net-helpers';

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

// ---- Slice 2: Wilma's Leapfrog, Bruno's Roll on, Siri's Stay up ----

/** One courier in the real town, free to run anywhere: positions by time. */
async function runner(courier: string, x: number, z: number, y = 0): Promise<World> {
  const w = await createWorld(1);
  setCourier(w, 0, { courier, stamps: [], skills: [], gear: [] });
  standAt(w, x, z, y);
  return w;
}
const slice2 = ['leapfrog', 'rollOn', 'stayUp'] as const;
it('each of the three moves is in its own courier\'s signature, from day one', () => {
  for (const [who, perk] of [['wilma', 'leapfrog'], ['bruno', 'rollOn'], ['siri', 'stayUp']] as const) {
    for (const c of ['ronja', 'kai', 'wilma', 'bruno', 'siri']) expect(roundPerks(c, [], [])[perk], `${c} ${perk}`).toBe(c === who ? 1 : 0);
  }
});

describe("Bruno's Roll on", () => {
  const roll = (hold: number = ROLL.hold): MoveMods => ({ ...NO_MODS, noGlide: true, roll: { time: ROLL.time, hold } });
  it('keeps building past a run to 10 m/s, and 40 m take a third less time', () => {
    const he = drive([], 7, () => at(1), roll(), undefined, 40), plain = drive([], 7, () => at(1), NO_MODS, undefined, 40);
    expect(speed(he.p)).toBeCloseTo(ROLL.top, 1);
    expect(he.did.filter((m) => m === 'roll')).toHaveLength(1);
    expect(plain.passed).toBeGreaterThan(6.5);
    expect(he.passed).toBeLessThan(plain.passed * 0.7);
  });
  it('is slow to get going, never slower than a run', () => {
    const he = drive([], 0.5, () => at(1), roll()), plain = drive([], 0.5, () => at(1), NO_MODS);
    expect(speed(he.p)).toBeLessThan(7);
    expect(he.p.pos.x).toBeGreaterThanOrEqual(plain.p.pos.x);
  });
  it('turns wide', () => {
    const corner = (mods: MoveMods, before: number) => { const r = drive([], before + 1.5, (t) => (t < before ? at(1) : at(0.5, 0.87)), mods); return r.p; };
    const x0 = drive([], 3, () => at(1), roll()).p.pos.x, he = corner(roll(), 3);
    const x1 = drive([], 3, () => at(1), NO_MODS).p.pos.x, plain = corner(NO_MODS, 3);
    // How far past the plain corner he swings before he runs the new way.
    expect((he.pos.x - x0) - he.pos.z / 1.74).toBeGreaterThan((plain.pos.x - x1) - plain.pos.z / 1.74 + 1);
    expect(speed(he)).toBeGreaterThan(9.5);
  });
  it('stops when he lets go; the more he carries the longer the roll waits for him', () => {
    const stop = (hold: number, still: number) => drive([], 3 + still, (t) => at(t < 3 ? 1 : 0), roll(hold)).p;
    expect(speed(stop(4, 0.4))).toBeLessThan(0.1);
    expect(stop(0.8, 1).roll).toBe(0);
    expect(stop(2.8, 1).roll).toBeGreaterThan(0.5);
    const q = (over: object) => ({ defId: 'yarn', holder: null, holder2: null, delivered: false, ...over });
    const hold = (...l: object[]) => movementMods({ id: 0, pos: { x: 0, y: 1, z: 0 } }, [], l as never, roundPerks('bruno', [], [])).roll!.hold;
    expect(hold()).toBe(ROLL.hold);
    expect(hold(q({ holder: 0 }))).toBeGreaterThan(hold());
    expect(hold(q({ holder: 0 }), q({ bag: true, stack: true, petOf: 0 }))).toBeGreaterThan(hold(q({ holder: 0 })));
    expect(hold(q({ holder: 0, defId: 'sofa' }))).toBeGreaterThan(hold(q({ holder: 0 })));
  });
  it('not on the hand cart, nor at one end of a shared parcel', () => {
    const k = roundPerks('bruno', [], []), me0 = { id: 0, pos: { x: 0, y: 1, z: 0 }, boosting: false };
    const sofa = { defId: 'sofa', holder: 0, holder2: null, delivered: false };
    expect(movementMods(me0, [], [sofa], k).roll).toBeDefined();
    expect(movementMods(me0, [], [{ ...sofa, cart: true }], k).roll).toBeUndefined();
    expect(movementMods(me0, [me0, { ...me0, id: 1 }], [{ ...sofa, holder2: 1 }], k).roll).toBeUndefined();
  });
  it('goes through a row of crates without slowing, where a run climbs each; the mail and Bulldozer\'s stack stay whole', async () => {
    // The Harbour's row along z at x = -24.5: 9, 14, 19.
    const course = async (perk: number) => {
      const w = await runner('bruno', -24.5, -1);
      me(w).perks = { ...me(w).perks, rollOn: perk, ...(perk ? {} : { bargeTime: 0 }) };
      Object.assign(mail(w), { defId: 'cake', holder: 0, withSender: false, condition: 1 });
      let t = 0, smashed = 0;
      while (me(w).pos.z < 21 && t < 900) { run(w, 1, frame({ moveZ: 1 })); t++; }
      smashed = w.state.events.filter((e) => e.type === 'smash').length;
      return { secs: t / TICK_RATE, smashed, v: speed(me(w)), whole: mail(w).condition };
    };
    const he = await course(1), plain = await course(0);
    expect(he.smashed).toBe(3);
    expect(he.v).toBeGreaterThan(9.5);
    expect(he.whole).toBe(1);
    expect(plain.smashed).toBe(0);
    expect(he.secs).toBeLessThan(plain.secs * 0.7);
  });
  it('garden fences and hedges stay for Juggernaut\'s Ram, and Tower (no barge) rolls but breaks nothing', () => {
    const list = [{ pos: [0, 0.5, 1], size: [3, 1, 0.4], color: '', breakable: 'fence:0,1' }] as Box[];
    const p = { pos: { x: 0, y: CAPSULE_CENTER_Y, z: 0.2 }, facing: 0 };
    expect(smashAhead(list, () => false, p, true)).toBeUndefined();
    expect(smashAhead(list, () => false, p, true, true)).toBeDefined();
    const tower = perksFor(['bruno_signature', 'bruno_sub_a', ...stampDefs.filter((d) => d.courier === 'bruno' && d.style === 'a' && !d.innate).map((d) => d.id)]);
    expect(tower.rollOn).toBe(1);
    expect(tower.bargeTime).toBe(0);
  });
});

describe("Siri's Stay up", () => {
  const roof = (x: number, w = 4, h = 2): Box => ({ pos: [x, h / 2, 0], size: [w, h, 4], color: '#888', hidden: true });
  /** Runs along the roofs, jumping at each edge. */
  const roofs = [roof(2, 8), roof(12), roof(20), roof(28), roof(36), roof(44, 8)];
  const hop = (perk: boolean) => {
    const boxes = [floor, ...roofs], p = createPlayer(0, { x: 0, y: 2 + CAPSULE_CENTER_Y + 0.02, z: 0 });
    const phys = createPhysics({ boxes } as unknown as Level), body = phys.addPlayer(p.pos);
    let t = 0, low = Infinity, ups = 0;
    const did: string[] = [];
    for (; p.pos.x < 46 && t < 900; t++) {
      // Jump when the roof ends within half a metre; keep it held for the full height.
      const ends = p.grounded && !roofs.some((b) => Math.abs(p.pos.x + 0.6 - b.pos[0]) < b.size[0] / 2);
      updatePlayer(p, at(1, 0, ends || p.vel.y > 0 ? Button.JUMP : 0), DT, body, { ...NO_MODS, noGlide: true, ...(perk ? { stay: { perch: perched(p.pos, boxes), kick: STAY.kick } } : {}) });
      phys.step(DT);
      did.push(...p.did ?? []); low = Math.min(low, p.pos.y - CAPSULE_CENTER_Y); ups = Math.max(ups, p.up ?? 0);
    }
    return { secs: t * DT, low, ups, did, v: speed(p), p };
  };
  it('over the roofs she gets faster with every one she touches: 46 m in a quarter less time', () => {
    const she = hop(true), plain = hop(false);
    expect(she.low).toBeGreaterThan(1.9); expect(plain.low).toBeGreaterThan(1.9);
    expect(she.ups).toBe(STAY.most);
    expect(she.v).toBeGreaterThan(9.5); expect(plain.v).toBeLessThan(6.1);
    expect(she.did).toContain('stayUp');
    expect(she.secs).toBeLessThan(plain.secs * 0.75);
  });
  it('the first touch is the one you feel, and three add up to 4.5 m/s', () => {
    const after = (n: number) => speed(drive([], 1, () => at(1), { ...NO_MODS, stay: { perch: true, kick: STAY.kick } }, (q) => { q.up = n; }).p);
    const run = after(0);
    expect(after(1) - run).toBeGreaterThan(2.3);
    expect(after(2)).toBeGreaterThan(after(1) + 0.7);
    expect(after(3)).toBeLessThanOrEqual(STAY.top + 0.01);
    expect(STAY.steps.reduce((a, b) => a + b, 0)).toBe(4.5);
  });
  it('the street ends it', () => {
    const mods = (perch: boolean) => ({ ...NO_MODS, stay: { perch, kick: STAY.kick } });
    const p = drive([], 0.3, () => at(1), mods(false), (q) => { q.up = 3; }).p;
    expect(p.up).toBe(0);
    const on = drive([], 0.3, () => at(1), mods(true), (q) => { q.up = 3; }).p;
    expect(on.up).toBe(3);
  });
  it('a wall is a way up: in 2.5 s of kicks she is much higher than without', () => {
    const wall: Box = { pos: [6, 10, 0], size: [2, 20, 10], color: '#888', hidden: true };
    const climbUp = (mods: Partial<MoveMods>) => {
      let was = false;
      return drive([wall], 3, (_, p) => { const press = !was && (p.grounded ? p.pos.x > 4 : p.wallTime > 0 && p.vel.y < 4); was = press; return at(1, 0, press ? Button.JUMP : 0); }, { ...NO_MODS, noGlide: true, airJump: true, wallKick: true, ...mods });
    };
    const she = climbUp({ stay: { perch: false, kick: STAY.kick } }), plain = climbUp({});
    expect(she.did).toContain('kick');
    expect(she.top).toBeGreaterThan(plain.top + 1);
  });
  it('what is above the street: roofs, crates and stalls, not terraces, and not with heavy mail', () => {
    const terrace: Box = { pos: [0, 1.8, 0], size: [10, 3.6, 10], color: '' }, crates: Box = { pos: [0, 4, 0], size: [1.5, 0.9, 1], color: '', hidden: true };
    const y = (feet: number) => ({ x: 0, y: feet + CAPSULE_CENTER_Y, z: 0 });
    expect(perched(y(3.6), [terrace])).toBe(false);
    expect(perched(y(4.45), [terrace, crates])).toBe(true);
    expect(perched({ ...y(3.6), x: 3 }, [terrace, crates])).toBe(false);
    const k = roundPerks('siri', [], []), mods = (defId: string) => movementMods({ id: 0, pos: y(0) }, [], [{ defId, holder: 0, holder2: null, delivered: false }], k, undefined, { springboards: [], boxes: [] });
    expect(mods('yarn').stay).toBeDefined();
    expect(mods('toolbox').stay).toBeUndefined();
    // Fragile mail: the wall kick is no higher than before, so its landing cracks nothing new.
    expect(mods('yarn').stay!.kick).toBe(STAY.kick); expect(mods('cake').stay!.kick).toBe(AIR.wallKickUp);
  });
});

describe("Wilma's Leapfrog", () => {
  const petsOf = (w: World, kinds: PetKind[]) => { syncPets(w, 0, kinds); for (const q of w.state.pets) q.pos = { x: me(w).pos.x, y: feet(w), z: me(w).pos.z - 1 - q.slot * 0.6 }; };
  /** She runs along +z on a clear lane; Jump at 0.5 s, then again as told. */
  const hopOff = async (kind: PetKind | null, press: 'again' | 'never', over: object = {}, defId = 'yarn') => {
    const w = await runner('wilma', -13.5, -20);
    Object.assign(mail(w), { defId, holder: 0, withSender: false, condition: 1 });
    me(w).perks = { ...me(w).perks, ...over };
    petsOf(w, kind ? [kind] : []);
    let top = 0, jumped = 0, seen = false;
    const z0 = me(w).pos.z;
    const go = (b: number) => { run(w, 1, frame({ moveZ: 1, buttons: b })); top = Math.max(top, feet(w)); seen ||= Boolean(w.state.pets[0]?.frog); };
    for (let t = 0; t < 30; t++) go(0);
    for (let t = 0; t < 20; t++) go(Button.JUMP);
    for (let t = 0; t < 4; t++) go(0);
    for (let t = 0; t < 100; t++) { go(press === 'again' && t >= 2 && t < 6 ? Button.JUMP : 0); jumped += me(w).did?.includes('leapfrog') ? 1 : 0; }
    return { w, top, jumped, seen, far: me(w).pos.z - z0, secs: 154 / TICK_RATE };
  };
  it('a pet runs ahead of her jump; Jump again bounces her off its back, the goat higher than the corgi', async () => {
    const goat = await hopOff('goat', 'again'), corgi = await hopOff('corgi', 'again'), plain = await hopOff(null, 'again');
    for (const r of [goat, corgi]) { expect(r.seen).toBe(true); expect(r.jumped).toBe(1); }
    expect(plain.jumped).toBe(0);
    expect(plain.top).toBeLessThan(1.8);
    expect(corgi.top).toBeGreaterThan(3);
    expect(goat.top).toBeGreaterThan(corgi.top + 0.7);
    // And further on in the same time.
    expect(corgi.far).toBeGreaterThan(plain.far + 3);
  });
  it('works with every animal', async () => {
    for (const kind of PET_KINDS) { const r = await hopOff(kind, 'again'); expect(r.jumped, kind).toBe(1); expect(r.top, kind).toBeGreaterThan(2.8); }
  });
  it('without the press it is a plain jump, and the pet goes back to heel', async () => {
    const r = await hopOff('corgi', 'never');
    expect(r.seen).toBe(true); expect(r.jumped).toBe(0); expect(r.top).toBeLessThan(1.8);
    run(r.w, 60, frame());
    expect(r.w.state.pets[0]!.frog).toBeFalsy();
  });
  it('held Jump goes from pet to pet: she keeps near 9.5 m/s', async () => {
    const w = await runner('wilma', -13.5, -20);
    petsOf(w, ['corgi', 'goat']);
    let n = 0;
    const z0 = me(w).pos.z;
    for (let t = 0; t < 240; t++) { run(w, 1, frame({ moveZ: 1, buttons: t > 20 ? Button.JUMP : 0 })); n += me(w).did?.includes('leapfrog') ? 1 : 0; }
    expect(n).toBeGreaterThanOrEqual(2);
    expect((me(w).pos.z - z0) / 4).toBeGreaterThan(MOVEMENT.walkSpeed * 0.9 * 1.3);
  });
  it('not with fragile mail (the drop would crack it), unless it cannot crack', async () => {
    const r = await hopOff('goat', 'again', {}, 'cake');
    expect(r.seen).toBe(false); expect(r.jumped).toBe(0);
    expect((await hopOff('goat', 'again', { sturdy: 1 }, 'cake')).jumped).toBe(1);
  });
  it('a double jump going up stays a double jump; Send is not touched', async () => {
    const w = await runner('wilma', -13.5, -20);
    me(w).perks = { ...me(w).perks, canAirJump: 1 };
    petsOf(w, ['goat']);
    run(w, 30, frame({ moveZ: 1 })); run(w, 6, frame({ moveZ: 1, buttons: Button.JUMP })); run(w, 2, frame({ moveZ: 1 }));
    run(w, 1, frame({ moveZ: 1, buttons: Button.JUMP }));
    expect(me(w).did).toContain('double');
    expect(w.state.pets[0]!.errand ?? -1).toBe(-1);
  });
});

it('slice 2 travels to guests in one byte, only while in use', () => {
  const base = { ack: 1, pos: { x: 1, y: 2, z: 3 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, wallTime: 0, wallNx: 0, wallNz: 1, dashTime: 0, dashUsed: false, dashHeldPrev: false };
  const pet = { owner: 0, slot: 1, pos: { x: 1, y: 0, z: 1 }, facing: 0, moving: true };
  const snap = (over: object, frog = false) => encodeSnapshot({ tick: 5, day: 1, ended: false, players: [{ id: 0, ...base, ...over }], parcels: [], pets: [{ ...pet, ...(frog ? { frog } : {}) }] } as unknown as Snapshot);
  const idle = snap({ roll: 0, up: 0, frogWant: false }), busy = snap({ roll: 0.7, up: 3, frogWant: true, line: moveBit('stayUp') | moveBit('roll') | moveBit('leapfrog') }, true);
  expect(busy.byteLength - idle.byteLength).toBe(1 + 4);
  const got = decodeSnapshot(busy);
  expect(got.players[0]).toMatchObject({ up: 3, frogWant: true });
  expect(got.players[0]!.roll).toBeCloseTo(0.7, 1);
  expect(movesIn(got.players[0]!.line!)).toEqual(['Leapfrog', 'Roll on', 'Stay up']);
  expect(got.pets[0]!.frog).toBe(true);
  expect(decodeSnapshot(idle).pets[0]!.frog).toBeUndefined();
});

describe('a guest predicts the three moves like the host plays them', () => {
  /** The host stays home; the guest plays `courier` on a 100 ms line (free play, as online). */
  const play = async (courier: string, x: number, z: number, pad: (t: number) => Partial<InputFrame>, secs: number, pets: PetKind[] = []) => {
    const rig = await makeRig({ latencyMs: 50, jitterMs: 5, seed: 5, orderedUnreliable: true }, {
      parcels: [], started: false, profile: { rank: 1, pets, free: { couriers: [courier], stamps: [], equipped: [], slots: 6 } } as unknown as Profile,
    });
    rig.run(1);
    rig.host.start({ plan: { ...planDay({ seed: 1, players: 2 }), weather: 'clear', wind: { x: 0, z: 0 }, drafts: false, pets: pets.map((kind) => ({ owner: 1, kind })) } });
    rig.run(2);
    const w = rig.host.world, p = w.state.players[1]!;
    teleportPlayer(w, 1, { x, y: CAPSULE_CENTER_Y + 0.02, z });
    for (const q of w.state.pets) if (q.owner === 1) q.pos = { x, y: 0, z: z - 1 };
    rig.run(1);
    const pr = rig.guests[0]!.prediction!, hard = pr.hardCorrections, did: string[] = [], own: string[] = [];
    let t0 = -1;
    rig.guestPads[0] = (t) => { if (t0 < 0) t0 = t; return pad(t - t0); };
    for (let i = 0; i < secs * 60; i++) { rig.step(); did.push(...p.did ?? []); own.push(...pr.state.did ?? []); }
    return { hard: pr.hardCorrections - hard, did, own, w, me: pr.state };
  };
  it('Bruno rolls through the crates without being pulled back', async () => {
    const r = await play('bruno', -24.5, -1, () => ({ moveZ: 1 }), 3);
    expect(r.did).toContain('roll');
    expect(Object.keys(r.w.state.broken).length).toBeGreaterThanOrEqual(3);
    expect(speed(r.me)).toBeGreaterThan(9.5);
    expect(r.hard).toBe(0);
  });
  it('Siri kicks off a wall', async () => {
    const r = await play('siri', -13.5, -20, (t) => (t < 30 ? { moveX: -1 } : { moveX: -1, buttons: t % 24 < 6 ? Button.JUMP : 0 }), 3);
    expect(r.did).toContain('kick');
    expect(r.hard).toBeLessThanOrEqual(1);
  });
  it('Wilma bounces off her pet', async () => {
    const r = await play('wilma', -13.5, -20, (t) => ({ moveZ: 1, buttons: (t > 30 && t < 50) || (t > 58 && t < 64) ? Button.JUMP : 0 }), 2.5, ['corgi']);
    expect(r.w.state.pets.filter((q) => q.owner === 1)).toHaveLength(1);
    expect(r.did).toContain('leapfrog');
    expect(r.own).toContain('leapfrog');
    expect(r.hard).toBeLessThanOrEqual(1);
  });
});
