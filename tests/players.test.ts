import { describe, expect, it } from 'vitest';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';
import { MOVEMENT } from '../src/sim/players';
import { createWorld, teleportPlayer, setRank } from '../src/sim/world';
import { frame, run, settled } from './helpers';

describe('players', () => {
  it('lands on the ground and rests', async () => {
    const w = await settled();
    const p = w.state.players[0]!;
    expect(p.mode).toBe('grounded');
    expect(p.pos.y).toBeCloseTo(CAPSULE_CENTER_Y, 1);
  });

  it('walks at walk speed', async () => {
    const w = await settled();
    teleportPlayer(w, 0, { x: -20, y: CAPSULE_CENTER_Y + 0.02, z: 35 }); // open ground
    run(w, 10, frame());
    const z0 = w.state.players[0]!.pos.z;
    run(w, 60, frame({ moveZ: -1 }));
    const p = w.state.players[0]!;
    expect(-p.vel.z).toBeCloseTo(MOVEMENT.walkSpeed, 1);
    expect(z0 - p.pos.z).toBeGreaterThan(4.5);
    expect(z0 - p.pos.z).toBeLessThan(MOVEMENT.walkSpeed);
  });

  it('jumps to the expected height', async () => {
    const w = await settled();
    const y0 = w.state.players[0]!.pos.y;
    let peak = y0;
    // Held to the top: letting go on the way up cuts it to a hop.
    for (let i = 0; i < 60; i++) { run(w, 1, frame(i < 24 ? { buttons: Button.JUMP } : {})); peak = Math.max(peak, w.state.players[0]!.pos.y); }
    const expected = (MOVEMENT.jumpSpeed ** 2) / (2 * MOVEMENT.gravity);
    expect(peak - y0).toBeGreaterThan(expected * 0.85);
    expect(peak - y0).toBeLessThan(expected * 1.1);
  });

  it('allows a jump shortly after walking off a ledge (coyote time)', async () => {
    const w = await settled();
    teleportPlayer(w, 0, { x: 0, y: 3.6 + CAPSULE_CENTER_Y + 0.02, z: 1.9 });
    run(w, 5, frame()); // settle on the top step
    expect(w.state.players[0]!.mode).toBe('grounded');
    // walk off the edge (top step spans z in [-2, 2]) then press jump a few ticks later
    run(w, 20, frame({ moveZ: 1 }));
    expect(w.state.players[0]!.mode).not.toBe('grounded');
    const vyBefore = w.state.players[0]!.vel.y;
    run(w, 1, frame({ moveZ: 1, buttons: Button.JUMP }));
    expect(w.state.players[0]!.vel.y).toBeGreaterThan(vyBefore);
  });

  it('buffers a jump pressed just before landing', async () => {
    const w = await settled();
    run(w, 1, frame({ buttons: Button.JUMP }));
    run(w, 1, frame());
    // fall back down; press jump slightly before touching down
    for (let i = 0; i < 120 && !(w.state.players[0]!.vel.y < 0 && w.state.players[0]!.pos.y < CAPSULE_CENTER_Y + 0.12); i++) run(w, 1, frame());
    run(w, 1, frame({ buttons: Button.JUMP }));
    run(w, 3, frame());
    expect(w.state.players[0]!.vel.y).toBeGreaterThan(0);
  });

  it('glides: caps fall speed while jump is held, ends on release', async () => {
    const w = await settled();
    setRank(w, 0, 3); // from rank 4 the press in mid-air would be a double jump first
    teleportPlayer(w, 0, { x: 0, y: 30, z: 12 });
    run(w, 30, frame()); // free fall
    expect(w.state.players[0]!.vel.y).toBeLessThan(-MOVEMENT.glideFall);
    run(w, 30, frame({ buttons: Button.JUMP }));
    let p = w.state.players[0]!;
    expect(p.mode).toBe('gliding');
    expect(p.vel.y).toBeCloseTo(-MOVEMENT.glideFall, 5);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(MOVEMENT.glideSpeed, 1);
    run(w, 30, frame());
    p = w.state.players[0]!;
    expect(p.mode).toBe('airborne');
    expect(p.vel.y).toBeLessThan(-MOVEMENT.glideFall);
  });

  it('holding jump glides only in the air and does not re-jump on landing', async () => {
    const w = await settled();
    let minVy = 0, glided = false;
    for (let i = 0; i < 240; i++) {
      run(w, 1, frame({ buttons: Button.JUMP }));
      const p = w.state.players[0]!;
      minVy = Math.min(minVy, p.vel.y);
      glided ||= p.mode === 'gliding';
    }
    const p = w.state.players[0]!;
    expect(glided).toBe(true);
    expect(minVy).toBeGreaterThanOrEqual(-MOVEMENT.glideFall - 1e-6);
    expect(p.mode).toBe('grounded');
    expect(p.vel.y).toBe(0);
  });

  it('is repeatable', async () => {
    const script = (t: number) => frame({ moveZ: t % 40 < 20 ? -1 : 0.5, moveX: 0.3, buttons: t % 50 === 0 ? Button.JUMP : t % 50 < 30 ? Button.JUMP : 0 });
    const a = await createWorld(1); run(a, 400, script);
    const b = await createWorld(1); run(b, 400, script);
    expect(a.state.players[0]).toEqual(b.state.players[0]);
  });
});
