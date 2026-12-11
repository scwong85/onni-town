/**
 * M23c PR 3 (docs/plans/M23c-wilma-bruno.md, section 4): Bruno's Tower. Balance: the stack's sway has a side, a
 * turn into the lean or easing off steadies it, Send braces. A steady stack tips +5% a parcel left on it. Rank I is
 * Balance and +2 on the stack; rank II Dumbwaiter for the whole stack; rank III +1 star off a steady stack of 6+.
 * No barge and no heave. New Stamps: Low Centre, Crate Stacker, Leaning Tower.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { roundPerks } from '../src/sim/stamps';
import { BALANCE, braced, breakables, createWorld, liveStrips, setCourier, steadyStack, teleportPlayer, throwRule, TICK_RATE, towerHeight, type World } from '../src/sim/world';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const TOWER = ['bruno_sub_a', 'deadlift', 'taller_tower', 'steady'];
const TOWER5 = [...TOWER, 'top_off', 'forklift'];
const TOWER7 = [...TOWER5, 'dumbwaiter', 'low_centre'];

async function bruno(stamps: string[]): Promise<World> {
  const run = { ...newRun(11, { goodwill: true, slots: true }, 'bruno'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'bruno', stamps: ['bruno_signature', ...stamps], skills: [], gear: [] });
  w.state.players[0]!.drafts = [];
  return w;
}
const stand = (w: World, dx = 20, dz = 20, facing = 0) => {
  const [x, y, z] = w.level.spawn;
  teleportPlayer(w, 0, { x: x + dx, y: y + CAPSULE_CENTER_Y + 0.05, z: z + dz }); w.state.players[0]!.facing = facing;
  // Settle (a landing sways the stack to a random side), then start level.
  for (let i = 0; i < 0.5 * TICK_RATE; i++) tickAs(w, 0);
  w.state.players[0]!.sway = 0; w.state.players[0]!.swayRed = false;
};
const wait = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const light = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && !d.traits.some((t) => ['heavy', 'fragile', 'secret', 'alive', 'hot', 'cold', 'urgent'].includes(t)); };
/** `n` light parcels on the stack and one in his hands; the stack's, bottom first. */
const tower = (w: World, n: number, defId?: string) => {
  const s = w.state;
  const qs = s.parcels.filter((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && q.recipientId !== 'halla_post').slice(0, n + 1);
  while (qs.length < n + 1) {
    const src = qs[qs.length - 1]!, uid = s.plan.parcels.length;
    s.plan.parcels.push({ ...s.plan.parcels[src.uid]! });
    const q = { ...structuredClone(src), uid };
    s.parcels.push(q); qs.push(q);
  }
  const id = parcelDefs.find((d) => light(d.id))!.id;
  qs.forEach((q, i) => {
    q.defId = i > 0 && defId ? defId : id; q.withSender = false; q.condition = 1; q.temperature = 0.5;
    delete s.plan.parcels[q.uid]!.due;
    if (i === 0) q.holder = 0; else { q.bag = true; q.stack = true; q.petOf = 0; q.takenAt = i; }
  });
  return qs.slice(1);
};
/** Walk in a circle, turning left (facing up) or right, for `seconds`. */
const circle = (w: World, seconds: number, dir: 1 | -1, rate = 6) => {
  const p = w.state.players[0]!;
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    const a = p.facing + dir * rate / TICK_RATE;
    tickAs(w, 0, { moveX: Math.sin(a), moveZ: Math.cos(a) });
  }
};
/** Move a townsperson's door to where Bruno stands. */
const doorHere = (w: World, npcId: string) => {
  const p = w.state.players[0]!;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === npcId ? { ...n, pos: [p.pos.x + 0.8, p.pos.y - CAPSULE_CENTER_Y, p.pos.z] as [number, number, number], yaw: 0 } : n)) };
};

describe('M23c Tower: ranks and restriction', () => {
  it('rank I: Balance and +2 on the stack; no barge, no heave; rank II the whole stack\'s Dumbwaiter; rank III the steady star', () => {
    const gen = roundPerks('bruno', ['bruno_signature', ...TOWER.slice(1)], []);
    const k = roundPerks('bruno', ['bruno_signature', ...TOWER], []);
    expect([k.balance, k.bargeTime, k.heave, k.stackDumbwaiter, k.steadyStar]).toEqual([1, 0, 0, 0, 0]);
    // +2 on the stack, where the generalist's courier set had given +1.
    expect(k.stack - gen.stack).toBe(1);
    expect(gen.bargeTime).toBeGreaterThan(0);
    expect(gen.heave).toBeGreaterThan(0);
    expect(roundPerks('bruno', ['bruno_signature', ...TOWER5], []).stackDumbwaiter).toBe(1);
    expect(roundPerks('bruno', ['bruno_signature', ...TOWER5], []).steadyStar).toBe(0);
    expect(roundPerks('bruno', ['bruno_signature', ...TOWER7], []).steadyStar).toBe(1);
    // The old capstone ("never sways") is gone: sway stays on.
    expect(roundPerks('bruno', ['bruno_signature', ...TOWER7], []).sway).toBe(1);
  });

  it('no heave: heavy parcels can\'t be thrown, and no barge charge builds', async () => {
    const heavyId = parcelDefs.find((d) => d.traits.includes('heavy') && d.size !== 'duo')!.id;
    expect(throwRule(heavyId, roundPerks('bruno', ['bruno_signature', ...TOWER], []))).toBeNull();
    expect(throwRule(heavyId, roundPerks('bruno', ['bruno_signature'], []))).not.toBeNull();
    const w = await bruno(TOWER);
    stand(w);
    for (let i = 0; i < 2 * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: 1 });
    expect(w.state.players[0]!.charge).toBe(0);
  });
});

describe('M23c Tower: Balance', () => {
  it('the sway has a side: turning left throws the stack right, turning right throws it left', async () => {
    for (const dir of [1, -1] as const) {
      const w = await bruno(TOWER);
      stand(w);
      tower(w, 5);
      circle(w, 0.5, dir);
      expect(Math.sign(w.state.players[0]!.sway)).toBe(dir);
    }
  });

  it('a turn into the lean catches it; a turn away throws it off', async () => {
    const w = await bruno(TOWER);
    stand(w);
    tower(w, 5);
    const p = w.state.players[0]!;
    p.sway = 0.6;
    circle(w, 0.4, -1); // turning right, into a lean to the right
    expect(p.sway).toBeLessThan(0.6 - 0.4 * 0.5);
    const w2 = await bruno(TOWER);
    stand(w2);
    const stack = tower(w2, 5);
    w2.state.players[0]!.sway = 0.6;
    circle(w2, 1, 1, 10); // turning left, away from it
    expect(stack.some((q) => !q.stack)).toBe(true);
  });

  it('easing off steadies it 3x faster than walking on at full tilt', async () => {
    const drop = async (stick: number) => {
      const w = await bruno(TOWER);
      stand(w);
      tower(w, 4);
      const p = w.state.players[0]!;
      p.sway = -0.8;
      for (let i = 0; i < 0.5 * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: stick });
      return -0.8 - p.sway;
    };
    const full = await drop(1), easy = await drop(0.3);
    expect(easy).toBeCloseTo(full * BALANCE.against, 1);
  });

  it('Send braces: he stops dead for half a second, the sway goes to nothing, and there is a 4 s cooldown', async () => {
    const w = await bruno(TOWER);
    stand(w);
    tower(w, 5);
    const p = w.state.players[0]!;
    for (let i = 0; i < 0.5 * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: 1 });
    p.sway = 0.9;
    tickAs(w, 0, { moveX: 0, moveZ: 1, buttons: Button.SEND });
    expect(p.sway).toBe(0);
    expect(braced(w.state, p)).toBe(true);
    const at = { ...p.pos };
    for (let i = 0; i < 0.3 * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: 1 });
    expect(Math.hypot(p.pos.x - at.x, p.pos.z - at.z)).toBeLessThan(0.05);
    expect(w.state.events.some((e) => e.type === 'brace')).toBe(true);
    for (let i = 0; i < 0.5 * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: 1 });
    expect(Math.hypot(p.pos.x - at.x, p.pos.z - at.z)).toBeGreaterThan(0.3);
    // On cooldown: a second Send does nothing.
    p.sway = 0.5;
    tickAs(w, 0, { moveX: 0, moveZ: 1, buttons: Button.SEND }); tickAs(w, 0, { moveX: 0, moveZ: 1 });
    expect(p.sway).toBeGreaterThan(0.4);
    expect(braced(w.state, p)).toBe(false);
  });

  it('a steady stack tips +5% for each parcel left on it; a swaying one doesn\'t', async () => {
    const tipOf = async (sway: number) => {
      const w = await bruno(TOWER);
      stand(w);
      const stack = tower(w, 4);
      const p = w.state.players[0]!;
      p.sway = sway;
      const top = stack.at(-1)!;
      doorHere(w, top.recipientId);
      w.state.parcels.filter((q) => q !== top && q.recipientId === top.recipientId).forEach((q) => { q.recipientId = 'halla_post'; });
      p.perks.stackDumbwaiter = 1;
      p.perks.tips *= 100; // whole coins: big enough to see 5%
      tickAs(w, 0);
      return { d: w.state.deliveries.find((x) => x.parcelUid === top.uid)!, steady: steadyStack(p) };
    };
    const calm = await tipOf(0), wobbly = await tipOf(0.5);
    expect(calm.steady).toBe(true);
    expect(wobbly.steady).toBe(false);
    expect(calm.d.tip / wobbly.d.tip).toBeCloseTo(1 + BALANCE.tip * 3, 1);
  });
});

describe('M23c Tower: rank II and III', () => {
  it('rank II: walking past the recipient of any parcel on the stack hands it over, not only the top', async () => {
    const w = await bruno(TOWER5);
    stand(w);
    const stack = tower(w, 3);
    const mid = stack[0]!;
    w.state.parcels.filter((q) => q !== mid && q.recipientId === mid.recipientId).forEach((q) => { q.recipientId = 'halla_post'; });
    doorHere(w, mid.recipientId);
    tickAs(w, 0);
    expect(mid.delivered).toBe(true);
    expect(w.state.deliveries.at(-1)!.via).toBe('pass');
    expect(stack.at(-1)!.delivered).toBe(false);
  });

  it('rank III: +1 star off a steady stack of 6 or more', async () => {
    const starsOf = async (stamps: string[]) => {
      const w = await bruno(stamps);
      stand(w);
      const stack = tower(w, 6);
      const p = w.state.players[0]!;
      expect(towerHeight(w.state, 0)).toBe(7);
      const top = stack.at(-1)!;
      top.condition = 0.5; // a battered parcel: fewer than 3 stars to start with
      w.state.parcels.filter((q) => q !== top && q.recipientId === top.recipientId).forEach((q) => { q.recipientId = 'halla_post'; });
      doorHere(w, top.recipientId);
      p.sway = 0;
      tickAs(w, 0);
      return w.state.deliveries.find((x) => x.parcelUid === top.uid)!.stars;
    };
    expect(await starsOf(TOWER7)).toBe((await starsOf(TOWER5)) + 1);
  });
});

describe('M23c Tower: new Stamps', () => {
  it('Low Centre: a landing sways the stack half as much', async () => {
    const after = async (stamps: string[]) => {
      const w = await bruno(stamps);
      stand(w);
      tower(w, 5);
      const p = w.state.players[0]!;
      teleportPlayer(w, 0, { x: p.pos.x, y: p.pos.y + 0.4, z: p.pos.z });
      for (let i = 0; i < 2 * TICK_RATE && Math.abs(p.sway) === 0; i++) tickAs(w, 0);
      return Math.abs(p.sway);
    };
    const plain = await after(TOWER), low = await after([...TOWER, 'low_centre']);
    expect(plain).toBeGreaterThan(0.05);
    expect(plain).toBeLessThan(1);
    expect(low).toBeCloseTo(plain / 2, 1);
  });

  it('Crate Stacker: heavy and large parcels count twice for the steady tip', async () => {
    const heavyId = parcelDefs.find((d) => d.traits.includes('heavy') && d.size !== 'duo' && !d.traits.some((t) => ['fragile', 'secret', 'alive', 'hot', 'cold', 'urgent'].includes(t)))!.id;
    const tipOf = async (stamps: string[]) => {
      const w = await bruno(stamps);
      stand(w);
      const stack = tower(w, 4, heavyId);
      const top = stack.at(-1)!;
      w.state.parcels.filter((q) => q !== top && q.recipientId === top.recipientId).forEach((q) => { q.recipientId = 'halla_post'; });
      doorHere(w, top.recipientId);
      w.state.players[0]!.perks.stackDumbwaiter = 1;
      w.state.players[0]!.perks.tips *= 100;
      tickAs(w, 0);
      return w.state.deliveries.find((x) => x.parcelUid === top.uid)!.tip;
    };
    const plain = await tipOf(TOWER), crates = await tipOf([...TOWER, 'crate_stacker']);
    expect(crates / plain).toBeCloseTo((1 + BALANCE.tip * 6) / (1 + BALANCE.tip * 3), 1);
  });

  it('Leaning Tower: a stack saved from red back to green warms the next delivery', async () => {
    const warmthOf = async (stamps: string[]) => {
      const w = await bruno(stamps);
      stand(w);
      const stack = tower(w, 4);
      const p = w.state.players[0]!;
      p.sway = 0.8;
      tickAs(w, 0);
      expect(p.swayRed).toBe(true);
      wait(w, 1.5);
      expect(Math.abs(p.sway)).toBeLessThan(BALANCE.steady);
      const top = stack.at(-1)!;
      w.state.parcels.filter((q) => q !== top && q.recipientId === top.recipientId).forEach((q) => { q.recipientId = 'halla_post'; });
      doorHere(w, top.recipientId);
      p.perks.stackDumbwaiter = 1;
      tickAs(w, 0);
      return w.state.deliveries.find((x) => x.parcelUid === top.uid)!.warmth ?? 0;
    };
    expect(await warmthOf([...TOWER, 'leaning_tower'])).toBe((await warmthOf(TOWER)) + 1);
  });
});

describe('M23c Tower: protocol 25', () => {
  it('carries the signed sway and the brace', () => {
    const snap = { tick: 1, players: [{ id: 0, ack: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, dashUsed: false, dashHeldPrev: false, dashTime: 0, wallTime: 0, wallNx: 0, wallNz: 0, sway: -0.62, braced: true, formation: 1 }], parcels: [], pets: [], broken: [] } as unknown as Snapshot;
    const back = decodeSnapshot(encodeSnapshot(snap));
    expect(back.players[0]!.formation).toBe(1);
    expect(back.players[0]!.sway).toBeCloseTo(-0.62, 1);
    expect(back.players[0]!.braced).toBe(true);
  });
});

// ---- M23c PR 4: Bulldozer ---------------------------------------------------------------------------------------
const DOZER = ['bruno_sub_b', 'shoulder_charge', 'iron_grip', 'sturdy_boots'];
const DOZER5 = [...DOZER, 'warm_hands', 'big_mail_bonus'];
const DOZER7 = [...DOZER5, 'battering_ram', 'clear_the_way'];
/** Bruno at full charge, `back` m in front of a breakable box of `kind`, facing it; returns the box. */
const before = (w: World, kind: string, back = 3) => {
  const b = breakables(w.level).find((q) => q.breakable!.startsWith(`${kind}:`))!;
  teleportPlayer(w, 0, { x: b.pos[0], y: b.pos[1] - b.size[1] / 2 + CAPSULE_CENTER_Y + 0.05, z: b.pos[2] - b.size[2] / 2 - back });
  const p = w.state.players[0]!;
  p.facing = 0;
  for (let i = 0; i < 0.5 * TICK_RATE; i++) tickAs(w, 0);
  p.facing = 0; p.charge = 1;
  return b;
};
const ram = (w: World, seconds = 0.6) => {
  tickAs(w, 0, { buttons: Button.SEND });
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0);
};

describe('M23c Bulldozer: ranks and restriction', () => {
  it('rank I: the Ram (6 m) and walk 5% faster; a stack of 1 and the knock-off; rank II no slips; rank III Ram deliveries', () => {
    const k = roundPerks('bruno', ['bruno_signature', ...DOZER], []);
    expect([k.ram, k.stack, k.bargeKnock, k.chargeGrip, k.ramDeliver]).toEqual([6, 1, 1, 0, 0]);
    expect(roundPerks('bruno', ['bruno_signature', ...DOZER5], []).chargeGrip).toBe(1);
    expect(roundPerks('bruno', ['bruno_signature', ...DOZER7], []).ramDeliver).toBe(1);
    expect(roundPerks('bruno', ['bruno_signature', ...DOZER, 'steamroller'], []).ram).toBe(9);
    expect(roundPerks('bruno', ['bruno_signature', ...TOWER], []).ram).toBe(0);
  });
});

describe('M23c Bulldozer: the Ram', () => {
  it('Send at full charge rams about 6 m straight ahead in half a second; the charge empties; without it, nothing', async () => {
    const w = await bruno(DOZER);
    stand(w);
    const p = w.state.players[0]!;
    const at = { ...p.pos };
    tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0);
    expect(p.ram).toBe(0);
    p.charge = 1; p.facing = 0;
    ram(w);
    expect(w.state.events.some((e) => e.type === 'ram')).toBe(true);
    // Emptied (it builds again from nothing: he is still moving fast for a moment after).
    expect(p.charge).toBeLessThan(0.1);
    expect(p.pos.z - at.z).toBeGreaterThan(4.5);
    expect(p.pos.z - at.z).toBeLessThan(7.5);
    expect(Math.abs(p.pos.x - at.x)).toBeLessThan(0.3);
  });

  it('a Ram breaks crates in its way; fences only with Juggernaut', async () => {
    const w = await bruno(DOZER);
    const crate = before(w, 'crates');
    ram(w);
    expect(w.state.broken[crate.breakable!]).toBeDefined();
    for (const [book, breaks] of [[DOZER, false], [[...DOZER, 'juggernaut'], true]] as const) {
      const w2 = await bruno([...book]);
      const fence = before(w2, 'fence', 2);
      ram(w2);
      expect(w2.state.broken[fence.breakable!] !== undefined).toBe(breaks);
    }
    // A barge at full charge never breaks a fence.
    const w3 = await bruno([...DOZER, 'juggernaut']);
    const fence = before(w3, 'fence', 1.5);
    for (let i = 0; i < TICK_RATE; i++) { w3.state.players[0]!.charge = 1; tickAs(w3, 0, { moveX: 0, moveZ: 1 }); }
    expect(w3.state.broken[fence.breakable!]).toBeUndefined();
  });

  it('Road Works: what a Ram breaks leaves a speed strip, 20% faster for 30 s', async () => {
    const w = await bruno([...DOZER, 'road_works']);
    const crate = before(w, 'crates');
    ram(w);
    expect(liveStrips(w.state)).toHaveLength(1);
    expect(liveStrips(w.state)[0]!.x).toBeCloseTo(crate.pos[0], 1);
    wait(w, 31);
    expect(liveStrips(w.state)).toHaveLength(0);
  });

  it('rank III: a Ram that ends at the door delivers what he holds, a heavy parcel too, +1 star', async () => {
    const heavyId = parcelDefs.find((d) => d.traits.includes('heavy') && d.size !== 'duo' && !d.traits.some((t) => ['fragile', 'secret', 'alive', 'hot', 'cold', 'urgent'].includes(t)))!.id;
    const starsOf = async (stamps: string[]) => {
      const w = await bruno(stamps);
      stand(w);
      const p = w.state.players[0]!;
      const q = w.state.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo')!;
      q.defId = heavyId; q.holder = 0; q.withSender = false; q.condition = 0.6; q.temperature = 0.5;
      delete w.state.plan.parcels[q.uid]!.due;
      w.state.parcels.filter((x) => x !== q && x.recipientId === q.recipientId).forEach((x) => { x.recipientId = 'halla_post'; });
      // The door where the Ram ends: 6 m ahead (9 m with Stampede, M23d: Shoulder Charge + Battering Ram are in DOZER7).
      const far = 6.5 + (p.perks.ramFar - 1) * 6;
      w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [p.pos.x, p.pos.y - CAPSULE_CENTER_Y, p.pos.z + far] as [number, number, number], yaw: 0 } : n)) };
      p.facing = 0; p.charge = 1;
      ram(w);
      return w.state.deliveries.find((x) => x.parcelUid === q.uid)?.stars;
    };
    expect(await starsOf(DOZER5)).toBeUndefined();
    const s7 = await starsOf(DOZER7);
    expect(s7).toBe(3);
  });

  it('protocol 26: the Ram flag and the strips', () => {
    const snap = { tick: 1, players: [{ id: 0, ack: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, dashUsed: false, dashHeldPrev: false, dashTime: 0, wallTime: 0, wallNx: 0, wallNz: 0, ramming: true, formation: 2 }], parcels: [], pets: [], broken: [1], strips: [{ x: 16, y: 0.5, z: -41.5 }] } as unknown as Snapshot;
    const back = decodeSnapshot(encodeSnapshot(snap));
    expect(back.players[0]).toMatchObject({ ramming: true, formation: 2, braced: false });
    expect(back.broken).toEqual([1]);
    expect(back.strips).toEqual([{ x: 16, y: 0.5, z: -41.5 }]);
  });
});
