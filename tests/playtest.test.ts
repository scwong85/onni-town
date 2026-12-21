import { beforeAll, describe, expect, it } from 'vitest';
import town from '../src/data/town.json';
import { TICK_RATE } from '../src/sim/constants';
import { getNpcDef, getParcelDef, isAvailable } from '../src/sim/content';
import { CROWD_RADIUS, crowdAt, crowdPush } from '../src/sim/crowd';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { createWorld, teleportPlayer, type World } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const walk = (w: World, id: number, x: number, z: number, ticks: number) => { for (let i = 0; i < ticks; i++) tickAs(w, id, { moveX: x, moveZ: z }); };
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('play test: parcels come from a sender', () => {
  it('every planned parcel waits with a townsperson who is in town, at one of their hand-off slots, for someone else', () => {
    for (let seed = 0; seed < 30; seed++) for (const players of [1, 4]) {
      const plan = planDay({ seed, players, restored: seed % 2 ? ['cafe', 'bakery'] : [] });
      for (const pp of plan.parcels) {
        expect(pp.senderId).toBeDefined();
        expect(pp.recipientId).not.toBe(pp.senderId);
        expect(isAvailable(getNpcDef(pp.senderId!), plan.restored)).toBe(true);
        const slots = level.npcs.find((n) => n.id === pp.senderId)!.handoff!;
        expect(slots.some((s) => s[0] === pp.spawn[0] && s[2] === pp.spawn[2])).toBe(true);
      }
    }
  });

  it('senders fit the parcel: bread from Aino the baker, flowers from Saga, yarn from Kaisu', () => {
    const plans = Array.from({ length: 40 }, (_, s) => planDay({ seed: s, players: 2 }));
    const from = (defId: string) => new Set(plans.flatMap((p) => p.parcels.filter((q) => q.defId === defId).map((q) => q.senderId)));
    expect([...from('bread')].every((id) => id === 'aino_baker' || id === 'halla_post')).toBe(true);
    expect(from('bread').has('aino_baker')).toBe(true);
    expect(from('flowers').has('saga_florist')).toBe(true);
    expect(from('yarn').has('kaisu_knit')).toBe(true);
    for (const p of plans) for (const q of p.parcels) {
      const senders = [...(getParcelDef(q.defId).senders ?? []), 'halla_post'];
      expect(senders).toContain(q.senderId);
    }
  });

  it('a courier receives a parcel from its sender (the event says who), then delivers it to the recipient', async () => {
    const plan = planDay({ seed: 21, players: 1 });
    const w = await createWorld(21, 1, { plan, dayLength: 600 });
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    const parcel = w.state.parcels.find((q) => getParcelDef(q.defId).size !== 'duo')!;
    expect(parcel.withSender).toBe(true);
    const sender = plan.parcels[parcel.uid]!.senderId!;
    expect(botDeliver(w, 0, parcel.uid)).toBe(true);
    expect(parcel.withSender).toBe(false);
    const got = w.state.events.find((e) => e.type === 'pickup' && e.parcelUid === parcel.uid);
    expect(got && got.type === 'pickup' && got.from).toBe(sender);
  });
});

describe('play test: solid town', () => {
  it('a courier cannot walk through a townsperson', async () => {
    const w = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1 }) });
    const aino = level.npcs.find((n) => n.id === 'aino_baker')!.pos;
    // Approach Aino from the side (her hand-off slots are in front of her).
    teleportPlayer(w, 0, { x: aino[0] + 3, y: aino[1] + CAPSULE_CENTER_Y + 0.05, z: aino[2] });
    walk(w, 0, -1, 0, 120);
    const p = w.state.players[0]!.pos;
    expect(p.x - aino[0]).toBeGreaterThan(0.7);
  });

  it('lamp posts, benches and trees block the way (M31: a bench is climbed, not walked through)', async () => {
    const w = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1 }) });
    const props = town.props as { type: string; pos: number[] }[];
    for (const type of ['lamp', 'bench', 'tree_pine']) {
      const it = props.find((q) => q.type === type && q.pos[1] === 0 && Math.abs(q.pos[2]!) < 45 && Math.abs(q.pos[0]!) < 45 && q.pos[2]! > -22)!;
      expect(it, type).toBeDefined();
      // Walk at it from 3 m away on whichever side is open.
      let blocked = false;
      for (const [dx, dz] of [[0, 3], [0, -3], [3, 0], [-3, 0]] as const) {
        teleportPlayer(w, 0, { x: it.pos[0]! + dx, y: CAPSULE_CENTER_Y + 0.05, z: it.pos[2]! + dz });
        tickAs(w, 0); tickAs(w, 0);
        const start = { ...w.state.players[0]!.pos };
        if (flat(start, { x: it.pos[0]! + dx, z: it.pos[2]! + dz }) > 0.2) continue; // started somewhere blocked
        let climbed = false;
        for (let i = 0; i < 90; i++) { walk(w, 0, -Math.sign(dx), -Math.sign(dz), 1); climbed ||= w.state.players[0]!.mode === 'mantling'; }
        const end = w.state.players[0]!.pos;
        const past = dx ? Math.sign(dx) * (end.x - it.pos[0]!) : Math.sign(dz) * (end.z - it.pos[2]!);
        if (past > 0.2 || climbed) { blocked = true; break; }
      }
      expect(blocked, type).toBe(true);
    }
  });

  it('passers-by nudge a courier aside instead of walking through them', async () => {
    expect(crowdPush({ x: 999, y: 1, z: 999 }, 0)).toEqual({ x: 0, z: 0, normals: [] });
    const c = crowdAt(0, 10);
    const push = crowdPush({ x: c.x + 0.2, y: 0.92, z: c.z }, 10);
    expect(push.x).toBeGreaterThan(0);

    const w = await createWorld(7, 1, { plan: planDay({ seed: 7, players: 1 }), dayLength: 600 });
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    // Stand where walker 0 will be in a second, and wait.
    const t = w.state.tick / TICK_RATE + 1;
    const ahead = crowdAt(0, t);
    teleportPlayer(w, 0, { x: ahead.x, y: CAPSULE_CENTER_Y + 0.05, z: ahead.z });
    let closest = Infinity;
    for (let i = 0; i < TICK_RATE * 2; i++) {
      tickAs(w, 0);
      const now = crowdAt(0, w.state.tick / TICK_RATE);
      closest = Math.min(closest, flat(now, w.state.players[0]!.pos));
    }
    expect(closest).toBeGreaterThan(CROWD_RADIUS * 0.4);
  });
});
