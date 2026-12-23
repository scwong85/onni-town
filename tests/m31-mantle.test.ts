import { beforeAll, describe, expect, it } from 'vitest';
import { movementMods } from '../src/sim/carry';
import type { InputFrame } from '../src/sim/input';
import type { Box, Level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, createPhysics, initPhysics, MANTLE, type PhysicsWorld } from '../src/sim/physics';
import { CLIMB, createPlayer, NO_MODS, updatePlayer, type MoveMods, type PlayerState } from '../src/sim/players';

beforeAll(async () => { await initPhysics(); });

const DT = 1 / 60;
const floor: Box = { pos: [0, -0.5, 0], size: [40, 1, 40], color: '#888' };
/** A box 6 m long (x) and 4 m wide, its near face at x = 2, `h` tall. */
const wall = (h: number): Box => ({ pos: [5, h / 2, 0], size: [6, h, 4], color: '#888' });
const scene = (h: number): PhysicsWorld => createPhysics({ boxes: [floor, wall(h)] } as unknown as Level);
const toward: InputFrame = { tick: 0, moveX: 1, moveZ: 0, buttons: 0 };
const withMantle = (o: Partial<MoveMods> = {}): MoveMods => ({ ...NO_MODS, mantle: CLIMB.time, ...o });

/** Walk +x into the wall for `secs`; returns the player and the highest feet height seen. */
function walk(h: number, secs: number, mods: MoveMods, p: PlayerState = createPlayer(0, { x: 0, y: CAPSULE_CENTER_Y, z: 0 })) {
  const phys = scene(h);
  const body = phys.addPlayer(p.pos);
  let top = -Infinity, mantled = false;
  for (let t = 0; t < secs; t += DT) {
    updatePlayer(p, toward, DT, body, mods);
    phys.step(DT);
    top = Math.max(top, p.pos.y - CAPSULE_CENTER_Y);
    mantled ||= !!p.mantled;
  }
  return { p, top, mantled };
}

describe('M31: Mantle', () => {
  it('the probe finds a 1 m ledge ahead, not a 1.6 m wall or a step the autostep takes', () => {
    for (const [h, want] of [[1, 1], [1.6, null], [0.2, null]] as const) {
      const phys = scene(h);
      const body = phys.addPlayer({ x: 1.45, y: CAPSULE_CENTER_Y, z: 0 });
      const got = body.ledge({ x: 1.45, y: CAPSULE_CENTER_Y, z: 0 }, 1, 0);
      if (want === null) expect(got).toBeNull();
      else expect(got).toBeCloseTo(want, 1);
    }
    expect(MANTLE.max).toBeLessThan(1.6);
  });

  it('walking into a 1 m box climbs onto it, in about the climb time', () => {
    const { p, mantled } = walk(1, 1.5, withMantle());
    expect(mantled).toBe(true);
    expect(p.pos.y - CAPSULE_CENTER_Y).toBeCloseTo(1, 1);
    expect(p.pos.x).toBeGreaterThan(2);
    expect(p.grounded).toBe(true);
  });

  it('a 1.6 m wall stops you; mantle 0 (a two-person parcel) stops you at a 1 m box; everyone climbs by default', () => {
    expect(walk(1.6, 3, withMantle()).top).toBeLessThan(0.2);
    expect(walk(1, 3, withMantle({ mantle: 0 })).top).toBeLessThan(0.2);
    expect(walk(1, 3, NO_MODS).mantled).toBe(true);
  });

  it('a grab in the air: a hop at the box catches the ledge at once', () => {
    const p = createPlayer(0, { x: 1.4, y: CAPSULE_CENTER_Y + 0.3, z: 0 });
    p.grounded = false; p.mode = 'airborne'; p.vel.y = 0;
    const { mantled, p: after } = walk(1, 1.5, withMantle(), p);
    expect(mantled).toBe(true);
    expect(after.pos.y - CAPSULE_CENTER_Y).toBeCloseTo(1, 1);
  });

  it('a grab in the air only takes a ledge a single jump nearly reaches from the ground (cliffs stay gated)', () => {
    expect(CLIMB.airReach).toBeLessThan(2.5); // the Lighthouse cliff steps
    for (const [h, want] of [[2, true], [2.5, false]] as const) {
      const p = createPlayer(0, { x: 0.8, y: CAPSULE_CENTER_Y, z: 0 });
      const phys = scene(h);
      const body = phys.addPlayer(p.pos);
      let mantled = false;
      for (let i = 0; i < 10; i++) { updatePlayer(p, { tick: 0, moveX: 0, moveZ: 0, buttons: 0 }, DT, body, withMantle()); phys.step(DT); }
      updatePlayer(p, { ...toward, buttons: 1 }, DT, body, withMantle()); phys.step(DT);
      for (let t = 0; t < 1.5; t += DT) { updatePlayer(p, t < 0.4 ? { ...toward, buttons: 1 } : toward, DT, body, withMantle()); phys.step(DT); mantled ||= !!p.mantled; }
      expect(mantled, `${h} m`).toBe(want);
    }
  });

  it('a climb gives back the air jump and the dash', () => {
    const p = createPlayer(0, { x: 0, y: CAPSULE_CENTER_Y, z: 0 });
    p.airJumpUsed = true; p.dashUsed = true;
    const { p: after } = walk(1, 3, withMantle(), p);
    expect(after.airJumpUsed).toBe(false);
    expect(after.dashUsed).toBe(false);
  });
});

describe('M31: Mantle and what you carry', () => {
  const self = createPlayer(0, { x: 0, y: 0, z: 0 });
  const parcel = (o: Record<string, unknown>) => ({ uid: 1, defId: 'bread', holder: 0, holder2: null, delivered: false, ...o });
  it('fragile mail still climbs; a two-person parcel or the cart does not; a stack climbs slower', () => {
    expect(movementMods(self, [], [parcel({ defId: 'clock' })] as never).mantle).toBe(CLIMB.time);
    expect(movementMods(self, [], [parcel({ defId: 'sofa' })] as never).mantle).toBe(0);
    expect(movementMods(self, [], [parcel({ cart: true })] as never).mantle).toBe(0);
    expect(movementMods(self, [], [parcel({ holder: null, petOf: 0, stack: true })] as never).mantle).toBe(CLIMB.stackTime);
    expect(CLIMB.stackTime).toBeGreaterThan(CLIMB.time);
  });
});

describe('M31: Mantle in the real town', () => {
  it('climbs onto low walls and crates in the town itself', async () => {
    const { createWorld } = await import('../src/sim/world');
    const { planDay } = await import('../src/sim/dayplan');
    const { tickAs } = await import('./bots');
    const { teleportPlayer } = await import('../src/sim/world');
    const w = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1 }) });
    const low = w.level.boxes.filter((b) => !b.visual && !b.region && b.pos[1] - b.size[1] / 2 < 0.05 && b.pos[1] - b.size[1] / 2 > -0.6
      && b.pos[1] + b.size[1] / 2 >= 0.5 && b.pos[1] + b.size[1] / 2 <= 1.2 && b.size[0] >= 1.4 && b.size[2] >= 1.4);
    expect(low.length).toBeGreaterThan(0);
    let climbed = 0, tried = 0;
    for (const b of low.slice(0, 20)) {
      const top = b.pos[1] + b.size[1] / 2;
      teleportPlayer(w, 0, { x: b.pos[0] - b.size[0] / 2 - 1.2, y: CAPSULE_CENTER_Y + 0.05, z: b.pos[2] });
      for (let i = 0; i < 10; i++) tickAs(w, 0);
      const p = w.state.players[0]!;
      if (!p.grounded || Math.abs(p.pos.y - CAPSULE_CENTER_Y) > 0.1) continue; // not on open ground beside it
      tried++;
      let up = false;
      for (let i = 0; i < 120 && !up; i++) { tickAs(w, 0, { moveX: 1 }); up = p.grounded && Math.abs(p.pos.y - CAPSULE_CENTER_Y - top) < 0.1; }
      if (up) climbed++;
    }
    expect(tried).toBeGreaterThan(0);
    expect(climbed).toBeGreaterThan(0);
  });
});
