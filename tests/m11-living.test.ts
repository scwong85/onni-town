import { beforeAll, describe, expect, it } from 'vitest';
import { getNpcDef, npcDefs } from '../src/sim/content';
import { DAY_SECONDS } from '../src/sim/day';
import { planBoxes, planDay } from '../src/sim/dayplan';
import { NO_ABOUT, pickTalk, talkAt, talks, talkText, type TalkContext } from '../src/sim/dialogue';
import { Button } from '../src/sim/input';
import { districtAt, level, type Box } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { haunts, npcAt, planSchedule, townsfolkAt } from '../src/sim/routines';
import { createWorld, TICK_RATE, teleportPlayer, type World } from '../src/sim/world';
import { applyDay, freshSave } from '../src/save/save';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit: number) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];
const DAY = DAY_SECONDS;
const ALL = ['harbour', 'oldtown', 'hill', 'cliffs', 'island'];

describe('M11 routines', () => {
  it('are the same for everyone who plans the same day, and start at home', () => {
    const a = planDay({ seed: 77, players: 2 }), b = planDay({ seed: 77, players: 2 });
    expect(a.schedule).toBeDefined();
    expect(a.schedule).toEqual(b.schedule);
    for (const id of Object.keys(a.schedule!)) {
      const home = level.npcs.find((n) => n.id === id)!.pos;
      const p = npcAt(level, id, 0, a.schedule, DAY);
      expect([p.x, p.y, p.z]).toEqual([home[0], home[1], home[2]]);
      for (const t of [100, 333.3, 612]) expect(npcAt(level, id, t, a.schedule, DAY)).toEqual(npcAt(level, id, t, b.schedule, DAY));
    }
  });

  it('take people out and about, and some days differ', () => {
    const plans = SEEDS.map((seed) => planDay({ seed, players: 1 }));
    let away = 0;
    for (const p of plans) for (const id of Object.keys(p.schedule!)) {
      const home = level.npcs.find((n) => n.id === id)!.pos;
      const q = npcAt(level, id, DAY * 0.45, p.schedule, DAY);
      if (Math.hypot(q.x - home[0], q.z - home[2]) > 5) away++;
    }
    expect(away).toBeGreaterThan(plans.length * 4);
    expect(new Set(plans.map((p) => JSON.stringify(p.schedule))).size).toBeGreaterThan(3);
  });

  it('never walk through anything solid or off the ground, and everyone is settled for the end of the day', () => {
    const extra = (restored: string[]) => [
      // (schedule: townsfolk who move about are not boxes)
      ...planBoxes({ weather: 'clear', event: 'market', open: ALL, restored, schedule: {} }),
      ...planBoxes({ weather: 'clear', event: 'bridge', open: ALL, restored, schedule: {} }),
    ];
    const restored = Object.keys(level.places);
    const solids = [...level.boxes, ...extra(restored)].filter((b) => !b.visual);
    const inside = (b: Box, x: number, z: number, r: number) => Math.abs(x - b.pos[0]) < b.size[0] / 2 + r && Math.abs(z - b.pos[2]) < b.size[2] / 2 + r;
    const bad: string[] = [];
    for (const seed of SEEDS) {
      const plan = planDay({ seed, players: 1, restored });
      for (const id of Object.keys(plan.schedule!)) {
        for (let t = 0; t < DAY; t += 0.5) {
          const p = npcAt(level, id, t, plan.schedule, DAY);
          if (!p.walking) continue;
          if (t > DAY * 0.9) bad.push(`${id} still walking at ${(t / DAY).toFixed(2)}`);
          const hit = solids.find((b) => b.pos[1] + b.size[1] / 2 > p.y + 0.05 && b.pos[1] - b.size[1] / 2 < p.y + 1.8 && inside(b, p.x, p.z, 0.3));
          if (hit) bad.push(`${id} (seed ${seed}) at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) in box at ${hit.pos.join(',')}`);
          const ground = level.boxes.some((b) => !b.visual && Math.abs(b.pos[1] + b.size[1] / 2 - p.y) < 0.05 && inside(b, p.x, p.z, 0.01));
          if (!ground) bad.push(`${id} (seed ${seed}) off the ground at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
          if (bad.length > 5) break;
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('never leave for a district the team has not opened', () => {
    for (const seed of SEEDS) {
      const plan = planDay({ seed, players: 1, teamRank: 1 });
      for (const stops of Object.values(plan.schedule!)) {
        for (const st of stops) if (st.haunt !== 'home') expect(districtAt(haunts[st.haunt]!.pos[0], haunts[st.haunt]!.pos[2])).toBe('harbour');
      }
      // Nor walk through one on the way.
      for (const id of Object.keys(plan.schedule!)) {
        const home = level.npcs.find((n) => n.id === id)!.pos;
        if (districtAt(home[0], home[2]) !== 'harbour') continue;
        for (let t = 0; t < DAY; t += 1) { const p = npcAt(level, id, t, plan.schedule, DAY); expect(districtAt(p.x, p.z)).toBe('harbour'); }
      }
    }
  });

  it('follow the day: market-day and weather stops only happen on those days', () => {
    const ctx = { seed: 4, restored: [], open: ['harbour', 'oldtown', 'hill', 'cliffs', 'island'], inTown: npcDefs.map((n) => n.id) };
    const market = planSchedule({ ...ctx, weather: 'clear', event: 'market' });
    const plain = planSchedule({ ...ctx, weather: 'clear', event: 'none' });
    expect(market['aino_baker']!.some((s) => s.haunt === 'market_w')).toBe(true);
    expect(plain['aino_baker']!.some((s) => s.haunt === 'market_w')).toBe(false);
  });

  it('recipients take parcels where they are now, not at an empty door', async () => {
    let tested = 0;
    for (const seed of SEEDS) {
      const plan = planDay({ seed, players: 1 });
      const w = await createWorld(seed, 1, { plan, dayLength: DAY });
      // A parcel for someone who is away from home and standing still at some point today.
      for (const parcel of w.state.parcels) {
        const def = plan.parcels[parcel.uid];
        if (!def || parcel.delivered || /sofa|piano|kitten|letter/.test(parcel.defId)) continue;
        const home = level.npcs.find((n) => n.id === parcel.recipientId)!.pos;
        let t = -1;
        for (let s = 60; s < DAY * 0.85; s += 15) {
          const p = npcAt(w.level, parcel.recipientId, s, plan.schedule, DAY);
          if (!p.walking && Math.hypot(p.x - home[0], p.z - home[2]) > 12) { t = s; break; }
        }
        if (t < 0) continue;
        w.state.tick = Math.round(t * TICK_RATE);
        // Pick it up, then try the empty door.
        const me = w.state.players[0]!;
        teleportPlayer(w, 0, { x: parcel.pos.x, y: parcel.pos.y + CAPSULE_CENTER_Y + 0.05, z: parcel.pos.z + 0.5 });
        tickAs(w, 0); tickAs(w, 0);
        press(w, Button.INTERACT);
        if (parcel.holder !== 0) continue;
        teleportPlayer(w, 0, { x: home[0], y: home[1] + CAPSULE_CENTER_Y + 0.05, z: home[2] + 0.9 });
        for (let i = 0; i < 3; i++) tickAs(w, 0);
        press(w, Button.INTERACT);
        if (me.scene?.talk) press(w, Button.DROP);
        expect(parcel.delivered).toBe(false);
        // Where they are now: delivered.
        if (!botDeliver(w, 0, parcel.uid)) continue; // a Secret parcel with someone watching, say
        expect(w.state.deliveries.at(-1)!.npcId).toBe(parcel.recipientId);
        tested++;
        break;
      }
      if (tested >= 2) break;
    }
    expect(tested).toBeGreaterThanOrEqual(2);
  });

  it('a walking townsperson nudges a courier out of the way instead of walking through', async () => {
    const plan = planDay({ seed: 3, players: 1 });
    const w = await createWorld(3, 1, { plan, dayLength: DAY });
    // Someone on a long walk, on the ground level.
    let id = '', t = -1;
    outer: for (const n of Object.keys(plan.schedule!)) {
      for (let s = 30; s < DAY * 0.8; s += 5) {
        const a = npcAt(w.level, n, s, plan.schedule, DAY), b = npcAt(w.level, n, s + 4, plan.schedule, DAY);
        if (a.walking && b.walking && a.y === 0 && Math.hypot(b.x - a.x, b.z - a.z) > 4.5) { id = n; t = s; break outer; }
      }
    }
    expect(id).not.toBe('');
    w.state.tick = Math.round(t * TICK_RATE);
    const ahead = npcAt(w.level, id, t + 1.5, plan.schedule, DAY);
    teleportPlayer(w, 0, { x: ahead.x, y: ahead.y + CAPSULE_CENTER_Y + 0.05, z: ahead.z });
    let closest = Infinity;
    for (let i = 0; i < 4 * TICK_RATE; i++) {
      tickAs(w, 0);
      const p = w.state.players[0]!.pos;
      const q = npcAt(w.level, id, w.state.tick / TICK_RATE, plan.schedule, DAY);
      if (i > 10) closest = Math.min(closest, Math.hypot(p.x - q.x, p.z - q.z));
    }
    expect(closest).toBeGreaterThan(0.45);
  });

  it('every client sees the same townsfolk at the same tick', () => {
    const plan = planDay({ seed: 9, players: 3 });
    const a = townsfolkAt(level, plan.schedule, 401.25, DAY);
    const b = townsfolkAt(level, structuredClone(plan).schedule, 401.25, DAY);
    expect(a).toEqual(b);
  });
});

describe('M11 conversations', () => {
  const ctx = (over: Partial<TalkContext> = {}): TalkContext => ({
    seed: 1, playerId: 0, npcId: 'saga_florist', count: 0, fraction: 0.4, weather: 'clear', event: 'none', restored: [],
    hearts: 0, rank: 1, stop: null, carryingFor: null, inTown: npcDefs.map((n) => n.id), heard: [], ...over,
  });

  it('every townsperson has things to say, and every line fills in', () => {
    for (const n of npcDefs) expect(talks.filter((t) => t.npc === n.id).length).toBeGreaterThanOrEqual(4);
    const plan = planDay({ seed: 2, players: 1 });
    for (let i = 0; i < talks.length; i++) {
      const t = talkText(i, 3, talks[i]!.npc === '*' || talks[i]!.npc === '#quest' ? 'aino_baker' : talks[i]!.npc, { level, schedule: plan.schedule, dayLength: DAY, seconds: 300, name: 'Robin' });
      for (const s of [...t.lines, ...t.choices.flatMap((c) => [c.text, c.reply])]) expect(s).not.toMatch(/[{}]/);
    }
  });

  it('pick lines that fit: market day, hearts, what they are doing', () => {
    const market = pickTalk(ctx({ event: 'market' }));
    expect(talkAt(market.convo)!.id).toBe('saga_market');
    const pick = (hearts: number) => talkAt(pickTalk(ctx({ npcId: 'old_bram', hearts })).convo)!.id;
    expect(pick(3)).toBe('bram_heart');
    expect(pick(0)).not.toBe('bram_heart');
    const fishing = pickTalk(ctx({ npcId: 'old_bram', stop: { at: 0, haunt: 'home', doing: 'fishing' } }));
    expect(talkAt(fishing.convo)!.id).toBe('bram_fish');
  });

  it('tell you where to find the person you carry a parcel for', () => {
    const r = pickTalk(ctx({ carryingFor: 'old_bram' }));
    expect(talkAt(r.convo)!.npc).toBe('*');
    expect(talkAt(r.convo)!.id).toMatch(/^where/);
    expect(npcDefs[r.about]!.id).toBe('old_bram');
    expect(r.about).not.toBe(NO_ABOUT);
  });

  /** A solo courier on a test day, standing next to a townsperson at their door. */
  const nextTo = async (npcId = 'old_bram') => {
    const w = await createWorld(1);
    const n = level.npcs.find((q) => q.id === npcId)!;
    const side = n.pos[0] + 1.3;
    teleportPlayer(w, 0, { x: side, y: n.pos[1] + CAPSULE_CENTER_Y + 0.05, z: n.pos[2] });
    for (let i = 0; i < 20; i++) tickAs(w, 0);
    return w;
  };

  it('Interact with nothing to deliver starts a chat; the first chat of the day is worth friendship, the second is not', async () => {
    const w = await nextTo();
    const p = w.state.players[0]!;
    press(w, Button.INTERACT);
    expect(p.scene?.talk).toBeDefined();
    expect(p.scene!.npcId).toBe('old_bram');
    expect(w.state.events.some((e) => e.type === 'talk' && e.npcId === 'old_bram')).toBe(true);
    expect(w.state.bonds).toEqual([expect.objectContaining({ npcId: 'old_bram', reason: 'chat', points: 1 })]);
    // Walk away (DROP) and chat again.
    press(w, Button.DROP);
    expect(p.scene).toBeNull();
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
    press(w, Button.INTERACT);
    expect(p.scene?.talk).toBeDefined();
    expect(w.state.events.filter((e) => e.type === 'talk')).toHaveLength(2);
    expect(w.state.bonds.filter((b) => b.reason === 'chat')).toHaveLength(1);
    // A chat locks the courier in place like a delivery does.
    const x = p.pos.x;
    for (let i = 0; i < 30; i++) tickAs(w, 0, { moveX: 1 });
    expect(Math.abs(p.pos.x - x)).toBeLessThan(0.05);
  });

  it('a kind reply is worth friendship too, and the townsperson answers it', async () => {
    const w = await nextTo('saga_florist');
    const p = w.state.players[0]!;
    let replied = false;
    for (let k = 0; k < 12 && !replied; k++) {
      press(w, Button.INTERACT);
      const sc = p.scene;
      expect(sc?.talk).toBeDefined();
      const t = talkAt(sc!.talk!.convo)!;
      if (!t.choices?.length) { press(w, Button.DROP); for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0); continue; }
      for (let i = 0; i < t.lines.length - 1; i++) press(w, Button.INTERACT);
      expect(sc!.line).toBe(t.lines.length - 1);
      press(w, Button.INTERACT); // must pick a reply: Interact alone does nothing
      expect(sc!.line).toBe(t.lines.length - 1);
      const good = t.choices.findIndex((c) => c.good);
      press(w, [Button.PICK1, Button.PICK2][good]!);
      expect(sc!.talk!.choice).toBe(good);
      expect(sc!.line).toBe(t.lines.length); // the reply
      expect(w.state.bonds.some((b) => b.reason === 'reply' && b.npcId === 'saga_florist')).toBe(true);
      press(w, Button.INTERACT);
      expect(p.scene).toBeNull();
      replied = true;
    }
    expect(replied).toBe(true);
  });

  it('a parcel handed over in person is worth friendship; one left out for you is not', async () => {
    const plan = planDay({ seed: 6, players: 1 });
    const w = await createWorld(6, 1, { plan, dayLength: DAY });
    const parcel = w.state.parcels.find((q) => q.withSender)!;
    expect(parcel).toBeDefined();
    const sender = plan.parcels[parcel.uid]!.senderId!;
    expect(botDeliver(w, 0, parcel.uid)).toBe(true); // at tick 0 everyone is at home: in person
    const got = w.state.events.find((e) => e.type === 'pickup' && e.parcelUid === parcel.uid);
    expect(got && got.type === 'pickup' && got.inPerson).toBe(true);
    expect(w.state.bonds).toContainEqual(expect.objectContaining({ npcId: sender, reason: 'handover' }));
    // Later, with the sender out: left on the counter.
    let other: typeof parcel | undefined;
    for (const q of w.state.parcels) {
      if (!q.withSender || q.delivered) continue;
      const s = plan.parcels[q.uid]!.senderId!;
      const home = level.npcs.find((n) => n.id === s)!.pos;
      for (let t = 60; t < DAY * 0.8 && !other; t += 15) {
        const pos = npcAt(w.level, s, t, plan.schedule, DAY);
        if (Math.hypot(pos.x - home[0], pos.z - home[2]) > 10) { w.state.tick = Math.round(t * TICK_RATE); other = q; }
      }
      if (other) break;
    }
    if (!other) return; // every other sender stays home today
    const bondsBefore = w.state.bonds.length;
    teleportPlayer(w, 0, { x: other.pos.x, y: other.pos.y + CAPSULE_CENTER_Y + 0.05, z: other.pos.z + 0.5 });
    tickAs(w, 0); tickAs(w, 0);
    press(w, Button.INTERACT);
    expect(other.holder).toBe(0);
    const ev = w.state.events.find((e) => e.type === 'pickup' && e.parcelUid === other!.uid);
    expect(ev && ev.type === 'pickup' && ev.inPerson).toBe(false);
    expect(w.state.bonds.length).toBe(bondsBefore);
  });

  it('chat friendship goes into the save with the day', () => {
    const save = freshSave('Robin');
    const bonds = [
      { playerId: 0, npcId: 'old_bram', points: 1, reason: 'chat' as const, tick: 5 },
      { playerId: 0, npcId: 'old_bram', points: 1, reason: 'reply' as const, tick: 9 },
      { playerId: 1, npcId: 'mrs_pip', points: 1, reason: 'chat' as const, tick: 9 },
    ];
    const r = applyDay(save, { deliveries: [], parcels: [], bonds }, 0, true);
    expect(r.save.friendship['old_bram']).toBe(2);
    expect(r.save.friendship['mrs_pip']).toBeUndefined();
    expect(r.summary.hearts.map((h) => h.npcId)).toEqual(['old_bram']);
    expect(getNpcDef('old_bram').name).toBeTruthy();
  });
});
