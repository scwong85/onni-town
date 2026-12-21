import { describe, expect, it } from 'vitest';
import { INPUT_BUFFER_MAX, InputQueue } from '../src/net/inputQueue';
import { decodeInputs, decodeSnapshot, encodeInputs, encodeSnapshot, packetKind, type Snapshot } from '../src/net/protocol';
import { Button } from '../src/sim/input';

const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  tick: 123456, day: 3, ended: false, pets: [{ owner: 2, slot: 3, pos: { x: 3.5, y: 0.2, z: -7.25 }, facing: 1.1, moving: true }, { owner: 0, slot: 0, pos: { x: 1, y: 0, z: 1 }, facing: 0, moving: false }],
  players: [0, 1, 2, 3].map((id) => ({
    id, ack: id * 1000 + 7, pos: { x: -12.34 + id, y: 3.21, z: 45.67 }, vel: { x: 5.5, y: -2, z: -3.25 }, facing: -1.2 + id * 0.7,
    mode: (['grounded', 'airborne', 'gliding', 'dashing'] as const)[id]!, grounded: id % 2 === 0, jumpHeldPrev: id === 2,
    airJumpUsed: id === 1, wallTime: id === 2 ? 0.12 : 0, wallNx: 0.6, wallNz: -0.8, dashTime: id === 3 ? 0.15 : -0.3, dashUsed: id === 3, dashHeldPrev: id === 3,
    coyote: 0.05, jumpBuffer: 0.02, boosting: id === 3, throwCharge: id === 2 ? 0.5 : 0, scene: id === 1 ? { npcId: 'aino_baker', stars: 2, line: 1, lineCount: 3 } : id === 2 ? { npcId: 'old_bram', stars: 0, line: 2, lineCount: 3, talk: { convo: 41, about: 3, choice: 1 } } : id === 3 ? { npcId: 'mrs_pip', stars: 0, line: 0, lineCount: 2, talk: { convo: 0, about: 255, choice: -1 } } : null,
  })),
  parcels: [{ uid: 0, holder: 2, holder2: 3, delivered: false, flying: false, pet: false, cart: true, withSender: true, condition: 0.75, temperature: 0.9, pos: { x: 1, y: 2, z: 3 } }, { uid: 1, holder: null, holder2: null, delivered: true, flying: true, pet: true, cart: false, withSender: false, condition: 0, temperature: 0.5, pos: { x: -4.5, y: 0, z: 9.25 } }],
  ...over,
});

describe('snapshot encoding', () => {
  it('round-trips within quantisation error', () => {
    const a = snap();
    const b = decodeSnapshot(encodeSnapshot(a));
    expect(b.tick).toBe(a.tick);
    expect(b.ended).toBe(false);
    a.players.forEach((p, i) => {
      const q = b.players[i]!;
      expect(q.id).toBe(p.id); expect(q.ack).toBe(p.ack);
      expect(q.pos.x).toBeCloseTo(p.pos.x, 1); expect(q.pos.y).toBeCloseTo(p.pos.y, 1); expect(q.pos.z).toBeCloseTo(p.pos.z, 1);
      expect(q.vel.z).toBeCloseTo(p.vel.z, 1);
      expect(Math.abs(Math.atan2(Math.sin(q.facing - p.facing), Math.cos(q.facing - p.facing)))).toBeLessThan(0.001);
      expect(q.mode).toBe(p.mode); expect(q.grounded).toBe(p.grounded); expect(q.jumpHeldPrev).toBe(p.jumpHeldPrev);
      expect(q.coyote).toBeCloseTo(p.coyote, 2); expect(q.jumpBuffer).toBeCloseTo(p.jumpBuffer, 2);
      expect(q.airJumpUsed).toBe(p.airJumpUsed); expect(q.dashUsed).toBe(p.dashUsed); expect(q.dashHeldPrev).toBe(p.dashHeldPrev);
      expect(q.dashTime).toBeCloseTo(p.dashTime, 2); expect(q.wallTime).toBeCloseTo(p.wallTime, 2);
      if (p.wallTime > 0) { expect(q.wallNx).toBeCloseTo(p.wallNx, 1); expect(q.wallNz).toBeCloseTo(p.wallNz, 1); }
      expect(q.scene).toEqual(p.scene);
      expect(q.boosting).toBe(p.boosting); expect(q.throwCharge).toBeCloseTo(p.throwCharge, 2);
    });
    expect(b.parcels[0]).toMatchObject({ uid: 0, holder: 2, holder2: 3, delivered: false, flying: false });
    expect(b.parcels[0]!.temperature).toBeCloseTo(0.9, 2);
    expect(b.parcels[0]!.condition).toBeCloseTo(0.75, 2);
    expect(b.parcels[1]).toMatchObject({ uid: 1, holder: null, holder2: null, delivered: true, flying: true });
    expect(b.parcels[1]!.pos.x).toBeCloseTo(-4.5, 1);
    expect(b.parcels[1]!.pet).toBe(true);
    expect(b.day).toBe(3);
    expect(b.pets).toHaveLength(2);
    expect(b.pets[0]!.owner).toBe(2);
    expect(b.pets[0]!.pos.z).toBeCloseTo(-7.25, 1);
    expect(b.pets[0]!.moving).toBe(true);
    expect(decodeSnapshot(encodeSnapshot(snap({ pets: [] }))).pets).toEqual([]);
  });

  it('M22: carries Bruno\'s sway and charge, the pouch flag and what he has broken', () => {
    const a = snap({ broken: [0, 3] });
    a.players[0] = { ...a.players[0]!, sway: 0.5, charge: 1, lead: 5, ride: 1, stride: 1.75, leap: true, diving: false, dashCount: 2 };
    a.parcels[0] = { ...a.parcels[0]!, bag: true, petOf: 1, pouch: true };
    const b = decodeSnapshot(encodeSnapshot(a));
    expect(b.players[0]!.sway).toBeCloseTo(0.5, 2);
    expect([b.players[0]!.lead, b.players[0]!.ride]).toEqual([5, 1]); // M22 Wilma: the lead slot shares a byte with the bus flag
    expect(b.players[0]).toMatchObject({ stride: 1.75, leap: true, diving: false, dashCount: 2 }); // M22 Siri
    expect(b.players[0]!.charge).toBe(1);
    expect(b.players[1]!.charge).toBe(0);
    expect(b.parcels[0]).toMatchObject({ bag: true, petOf: 1, pouch: true });
    expect(b.parcels[1]!.pouch).toBeUndefined();
    expect(b.broken).toEqual([0, 3]);
    expect(decodeSnapshot(encodeSnapshot(snap())).broken).toEqual([]);
  });

  it('M31: a climbing player carries the climb (8 more bytes); the others do not', () => {
    const a = snap();
    a.players[1] = { ...a.players[1]!, mode: 'mantling', mantle: 0.3, mantleLen: 0.45, mantleTo: { x: 2.25, y: 1.5, z: -3.75 } };
    const bytes = encodeSnapshot(a).byteLength;
    expect(bytes - encodeSnapshot(snap()).byteLength).toBe(8);
    const b = decodeSnapshot(encodeSnapshot(a));
    expect(b.players[1]).toMatchObject({ mode: 'mantling', mantle: 0.3, mantleLen: 0.45, mantleTo: { x: 2.25, y: 1.5, z: -3.75 } });
    expect(b.players[0]!.mantle).toBeUndefined();
    expect(b.players[2]!.mode).toBe('gliding');
    expect(b.parcels[1]!.pos.z).toBeCloseTo(9.25, 1); // the reads after it stay aligned
  });

  it('stays well inside the ~5 KB/s per guest budget at 20 Hz', () => {
    const bytes = encodeSnapshot(snap()).byteLength;
    expect(bytes * 20).toBeLessThan(5000);
  });

  it('input packets round-trip and fit 60 Hz well under budget', () => {
    const frames = [1, 2, 3].map((tick) => ({ tick, moveX: -0.5 * tick / 3, moveZ: 1, buttons: Button.JUMP | Button.INTERACT }));
    const buf = encodeInputs(frames);
    const out = decodeInputs(buf);
    expect(out.map((f) => f.tick)).toEqual([1, 2, 3]);
    expect(out[0]!.moveX).toBeCloseTo(-1 / 6, 3);
    expect(out[2]!.moveZ).toBeCloseTo(1, 3);
    expect(out[1]!.buttons).toBe(Button.JUMP | Button.INTERACT);
    expect(buf.byteLength * 60).toBeLessThan(5000);
    expect(packetKind(buf)).toBe('input');
    expect(packetKind(encodeSnapshot(snap()))).toBe('snapshot');
  });
});

describe('InputQueue', () => {
  const f = (tick: number) => ({ tick, moveX: 0, moveZ: 0, buttons: 0 });

  it('consumes frames in order, one per call, and ignores duplicates from redundant packets', () => {
    const q = new InputQueue();
    q.push([f(1), f(2), f(3)]);
    q.push([f(2), f(3), f(4)]);
    const seen = [q.next(), q.next(), q.next(), q.next()].map((n) => n.frame.tick);
    expect(seen).toEqual([1, 2, 3, 4]);
    expect(q.ack).toBe(4);
  });

  it('waits for a small buffer, repeats the last frame when starved and re-primes', () => {
    const q = new InputQueue();
    q.push([f(1)]);
    expect(q.next().fresh).toBe(false); // not primed yet (needs 2 queued)
    q.push([f(2)]);
    expect(q.next()).toMatchObject({ fresh: true, frame: { tick: 1 } });
    expect(q.next()).toMatchObject({ fresh: true, frame: { tick: 2 } });
    const starved = q.next();
    expect(starved.fresh).toBe(false);
    expect(starved.frame.tick).toBe(2);
    expect(q.starved).toBeGreaterThan(0);
  });

  it('drops the oldest frames when far behind', () => {
    const q = new InputQueue();
    q.push(Array.from({ length: 100 }, (_, i) => f(i + 1)));
    const n = q.next();
    // A 100-frame dump counts as a burst: the target grows to its cap and the queue keeps twice that.
    expect(q.target).toBe(INPUT_BUFFER_MAX - 2);
    expect(n.frame.tick).toBe(100 - 2 * (INPUT_BUFFER_MAX - 2) + 1);
    expect(q.dropped).toBeGreaterThan(0);
  });

  it('keeps a 2-frame buffer for a steady guest, and grows it for a guest whose frames arrive in bursts', () => {
    const steady = new InputQueue();
    for (let t = 1; t <= 300; t++) { steady.push([f(t)]); steady.next(); }
    expect(steady.target).toBe(2);
    const bursty = new InputQueue();
    let sent = 0;
    for (let frame = 0; frame < 40; frame++) {
      bursty.push(Array.from({ length: 12 }, () => f(++sent)));
      for (let k = 0; k < 12; k++) bursty.next();
    }
    expect(bursty.target).toBeGreaterThanOrEqual(12);
    const starvedBefore = bursty.starved;
    for (let frame = 0; frame < 40; frame++) {
      for (let k = 0; k < 12; k++) bursty.next(); // the host's frame runs first...
      bursty.push(Array.from({ length: 12 }, () => f(++sent))); // ...then the guest's burst lands
    }
    expect(bursty.starved - starvedBefore).toBeLessThanOrEqual(12);
  });
});
