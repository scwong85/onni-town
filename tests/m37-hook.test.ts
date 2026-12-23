import { beforeAll, describe, expect, it } from 'vitest';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { movementMods } from '../src/sim/carry';
import { perksFor, roundPerks } from '../src/sim/stamps';
import { findHook, HOOK, HOOKS, type HookPoint } from '../src/sim/hook';
import { Button, type InputFrame } from '../src/sim/input';
import { districtAt, districtIds, level, type Box, type Level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, createPhysics, initPhysics, type PhysicsWorld } from '../src/sim/physics';
import { createPlayer, NO_MODS, updatePlayer, type MoveMods, type PlayerState } from '../src/sim/players';

let town: PhysicsWorld;
beforeAll(async () => { await initPhysics(); town = createPhysics(level); });

const DT = 1 / 60;
const rope = { reach: HOOK.reach, keep: HOOK.keep };
const hookMods = (o: Partial<MoveMods> = {}): MoveMods => ({ ...NO_MODS, hook: rope, ...o });
const press = (moveX = 0, moveZ = 0, buttons: number = Button.HOOK): InputFrame => ({ tick: 0, moveX, moveZ, buttons });

/** Run `secs` of one input (the button held from the first tick on: one press). */
function run(phys: PhysicsWorld, p: PlayerState, input: InputFrame, secs: number, mods = hookMods()) {
  const body = phys.addPlayer(p.pos);
  let top = -Infinity, pulled = false;
  for (let t = 0; t < secs; t += DT) {
    updatePlayer(p, input, DT, body, mods);
    phys.step(DT);
    top = Math.max(top, p.pos.y - CAPSULE_CENTER_Y);
    pulled ||= p.mode === 'hooking';
  }
  body.remove();
  return { top, pulled };
}

/** The top of the highest thing under (x, z) that is below `under`: the street the courier stands on. */
const ground = (x: number, z: number, under: number): number => level.boxes.reduce((g, b: Box) => {
  const top = b.pos[1] + b.size[1] / 2;
  return !b.visual && top < under && top > g && Math.abs(x - b.pos[0]) <= b.size[0] / 2 && Math.abs(z - b.pos[2]) <= b.size[2] / 2 ? top : g;
}, 0);

/** From the street in front of a roof hook, can a courier get onto the roof? */
function ontoRoof(h: HookPoint): boolean {
  const [ox, oz] = h.over!, roof = h.pos[1] - 0.6;
  for (const out of [4, 6, 2.5]) {
    const x = h.pos[0] - ox * out, z = h.pos[2] - oz * out;
    const p = createPlayer(0, { x, y: ground(x, z, roof - 1) + CAPSULE_CENTER_Y + 0.05, z });
    p.facing = Math.atan2(ox, oz);
    p.grounded = true;
    run(town, p, press(), 1.6);
    if (p.grounded && Math.abs(p.pos.y - CAPSULE_CENTER_Y - roof) < 0.3) return true;
  }
  return false;
}

describe('M37: the Mail Hook', () => {
  it('every district has 8 to 15 hooks', () => {
    const per = new Map<string, number>();
    for (const h of HOOKS) { const d = districtAt(h.pos[0], h.pos[2]); per.set(d, (per.get(d) ?? 0) + 1); }
    for (const id of districtIds()) {
      expect(per.get(id) ?? 0, id).toBeGreaterThanOrEqual(8);
      expect(per.get(id) ?? 0, id).toBeLessThanOrEqual(15);
    }
  });

  it('in every district a courier can hook from the street onto a roof; most roof hooks work', () => {
    const roofs = HOOKS.filter((h) => h.over);
    const good = roofs.filter(ontoRoof);
    const failed = roofs.filter((h) => !good.includes(h)).map((h) => `${districtAt(h.pos[0], h.pos[2])} ${h.pos.join(',')}`);
    console.log(`roof hooks reached from the street: ${good.length}/${roofs.length}`, failed);
    for (const id of districtIds()) expect(good.filter((h) => districtAt(h.pos[0], h.pos[2]) === id).length, id).toBeGreaterThan(0);
    expect(good.length / roofs.length).toBeGreaterThan(0.75);
  });
});

describe('M37: the Hook\'s rules', () => {
  const open: Box = { pos: [0, -0.5, 0], size: [60, 1, 60], color: '#888' };
  const flat = () => createPhysics({ boxes: [open] } as unknown as Level);
  const me = () => { const p = createPlayer(0, { x: 0, y: CAPSULE_CENTER_Y, z: 0 }); p.facing = Math.PI / 2; p.grounded = true; return p; };
  const loose = (o: object = {}) => ({ uid: 3, defId: 'cake', holder: null, holder2: null, delivered: false, pos: { x: 8, y: 0, z: 0 }, ...o });
  const modsFor = (parcels: object[], perks = perksFor([], 5)) => movementMods({ id: 0, pos: { x: 0, y: CAPSULE_CENTER_Y, z: 0 } }, [], parcels as never, perks);

  it('rounds start without it; the skill, or rank 2 in free play, gives it', () => {
    expect(roundPerks('ronja', [], []).canHook).toBe(0);
    expect(roundPerks('ronja', [], ['skill_hook']).canHook).toBe(1);
    expect(perksFor([], 1).canHook).toBe(0);
    expect(perksFor([], 2).canHook).toBe(1);
  });

  it('reels in a loose parcel in aim, not one still with its sender, and not from behind', () => {
    const cast = (parcels: object[], facing = Math.PI / 2) => {
      const p = me(); p.facing = facing;
      const phys = flat(), body = phys.addPlayer(p.pos);
      updatePlayer(p, press(), DT, body, modsFor(parcels));
      return p.hooked;
    };
    expect(cast([loose()])).toBe(3);
    expect(cast([loose({ withSender: true })])).toBeUndefined();
    expect(cast([loose()], -Math.PI / 2)).toBeUndefined();
    expect(cast([loose({ pos: { x: 20, y: 0, z: 0 } })])).toBeUndefined();
  });

  it('one press is one cast, and hands full of something heavy cannot fly', () => {
    const p = me(), phys = flat(), body = phys.addPlayer(p.pos);
    const mods = modsFor([loose()]);
    updatePlayer(p, press(), DT, body, mods);
    expect(p.hooked).toBe(3);
    updatePlayer(p, press(), DT, body, mods);
    expect(p.hooked).toBeUndefined();
    const heavy = modsFor([loose({ defId: 'sofa', holder: 0 })]);
    expect(heavy.hook).toBeUndefined();
  });

  it('Siri flies on further, Bruno reaches less far but pulls parcels from further', () => {
    const ronja = roundPerks('ronja', [], ['skill_hook']), siri = roundPerks('siri', [], ['skill_hook']), bruno = roundPerks('bruno', [], ['skill_hook']);
    expect(siri.hookKeep).toBeGreaterThan(ronja.hookKeep);
    expect(bruno.hookReach).toBeLessThan(ronja.hookReach);
    expect(bruno.hookPull).toBeGreaterThan(ronja.hookPull);
    expect(roundPerks('kai', [], ['skill_hook']).hookAir).toBe(1);
  });

  it('a jump lets go early', () => {
    const h = HOOKS.find((x) => !x.over && districtAt(x.pos[0], x.pos[2]) === 'harbour')!;
    const p = createPlayer(0, { x: h.pos[0], y: CAPSULE_CENTER_Y + 0.05, z: h.pos[2] + 8 });
    p.facing = Math.PI; p.grounded = true;
    const body = town.addPlayer(p.pos);
    updatePlayer(p, press(), DT, body, hookMods()); town.step(DT);
    expect(p.mode).toBe('hooking');
    updatePlayer(p, press(0, 0, Button.JUMP), DT, body, hookMods()); town.step(DT);
    expect(p.mode).toBe('airborne');
    expect(p.vel.y).toBeGreaterThan(0);
    body.remove();
  });

  /** A post in the Harbour with open ground round it, cast from 9 m away along -z. */
  const sling = (after: (tick: number) => InputFrame, mods = hookMods()) => {
    const h = HOOKS.find((x) => !x.over && districtAt(x.pos[0], x.pos[2]) === 'harbour')!;
    const p = createPlayer(0, { x: h.pos[0], y: CAPSULE_CENTER_Y + 0.05, z: h.pos[2] + 9 });
    p.facing = Math.PI; p.grounded = true;
    const phys = flat(), body = phys.addPlayer(p.pos);
    updatePlayer(p, press(), DT, body, mods);
    let off: { x: number; z: number; speed: number } | undefined;
    for (let i = 0; i < 240 && !(off && p.grounded); i++) {
      updatePlayer(p, after(i), DT, body, mods); phys.step(DT);
      if (!off && p.mode !== 'hooking') off = { x: p.pos.x, z: p.pos.z, speed: Math.hypot(p.vel.x, p.vel.z) };
    }
    return { p, off: off!, carried: Math.hypot(p.pos.x - off!.x, p.pos.z - off!.z) };
  };

  it('slings the courier on, faster than a run, the way the stick points: on, or round the corner', () => {
    const on = sling(() => press(0, -1, 0)), round = sling(() => press(1, 0, 0));
    expect(on.off.speed).toBeCloseTo(HOOK.keep, 1);
    expect(on.carried).toBeGreaterThan(7);
    expect(round.p.pos.x - round.off.x).toBeGreaterThan(7);
    expect(Math.abs(round.p.pos.z - round.off.z)).toBeLessThan(0.5);
  });

  it('with the stick let go, a post only pops the courier up', () => {
    expect(sling(() => press(0, 0, 0)).carried).toBeLessThan(0.5);
  });

  it('an umbrella carries the sling further than the bare arc', () => {
    const bare = sling(() => press(0, -1, 0)).carried, glide = sling((i) => press(0, -1, i > 45 ? Button.JUMP : 0)).carried;
    expect(glide).toBeGreaterThan(bare + 4);
  });

  it('shows what a press would catch, and nothing out of aim or behind a wall', () => {
    const h = HOOKS.find((x) => !x.over && districtAt(x.pos[0], x.pos[2]) === 'harbour')!;
    const look = (facing: number, boxes: Box[] = []) => {
      const phys = createPhysics({ boxes: [open, ...boxes] } as unknown as Level);
      const p = createPlayer(0, { x: h.pos[0], y: CAPSULE_CENTER_Y + 0.05, z: h.pos[2] + 9 });
      p.facing = facing;
      updatePlayer(p, press(0, 0, 0), DT, phys.addPlayer(p.pos), hookMods());
      return p.hookAim;
    };
    expect(look(Math.PI)).toMatchObject({ kind: 'hook', x: h.pos[0], z: h.pos[2] });
    expect(look(0)).toBeUndefined();
    expect(look(Math.PI, [{ pos: [h.pos[0], 5, h.pos[2] + 5], size: [6, 10, 1], color: '#888' }])).toBeUndefined();
  });

  it('hooks chain: slung on from one, the next is often in reach before landing', () => {
    let chained = 0;
    const per = new Map<string, number>();
    HOOKS.forEach((h, i) => {
      const from = { x: h.pos[0], y: h.pos[1] + (h.over ? 0.5 : 0), z: h.pos[2] };
      let ok = false;
      for (let a = 0; a < 8 && !ok; a++) {
        const dx = Math.sin(a * Math.PI / 4), dz = Math.cos(a * Math.PI / 4);
        const p = createPlayer(0, { ...from }), body = town.addPlayer(p.pos);
        p.hookLast = i; p.grounded = false; p.mode = 'airborne'; p.vel = { x: dx * HOOK.keep, y: HOOK.pop, z: dz * HOOK.keep };
        for (let t = 0; t < 150 && !ok; t++) { updatePlayer(p, press(dx, dz, 0), DT, body, hookMods()); if (p.grounded) break; ok = p.hookAim?.kind === 'hook'; }
        body.remove();
      }
      if (ok) { chained++; const d = districtAt(h.pos[0], h.pos[2]); per.set(d, (per.get(d) ?? 0) + 1); }
    });
    expect(chained / HOOKS.length, JSON.stringify([...per])).toBeGreaterThan(0.65);
    for (const id of districtIds()) expect(per.get(id) ?? 0, id).toBeGreaterThanOrEqual(4);
  });

  it('the line travels to guests: its target, time and last hook', () => {
    const player = { id: 0, ack: 1, pos: { x: 1, y: 2, z: 3 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'hooking', grounded: false, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, wallTime: 0, wallNx: 0, wallNz: 1, dashTime: 0, dashUsed: false, dashHeldPrev: false, hookT: 0.5, hookLast: 40, hookHeldPrev: true, hookTo: { x: 4, y: 7.2, z: -3 } };
    const snap = { tick: 5, day: 1, ended: false, players: [player], parcels: [], pets: [] } as unknown as Snapshot;
    const got = decodeSnapshot(encodeSnapshot(snap)).players[0]!;
    expect(got.mode).toBe('hooking');
    expect(got.hookT).toBeCloseTo(0.5, 2);
    expect(got.hookLast).toBe(40);
    expect(got.hookHeldPrev).toBe(true);
    expect(got.hookTo!.y).toBeCloseTo(7.2, 1);
  });
});
