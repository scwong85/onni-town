/**
 * M23c PR 1 (docs/plans/M23c-wilma-bruno.md, section 3): Wilma's Shepherd. Send is the Formation verb: a tap cycles
 * Line, Fan and Ring, a hold picks the lead. At rank I every pet at heel hands over what it carries; rank II is a
 * second of chain per pet at heel; rank III doubles every pet job and lends it to teammates close by. No Send and no
 * Fetch!. New Stamps: Wide Berth, Lost Lamb, Pied Piper.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions, settleDay } from '../src/sim/round';
import { roundPerks, roundPool } from '../src/sim/stamps';
import { npcDefs } from '../src/sim/content';
import { dayFraction } from '../src/sim/day';
import { chainWindowOf, createWorld, dialoguePause, dispatchable, heelSpot, HERD, herdOrder, isOut, jobOf, KENNEL, PICKUP, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const SHEPHERD = ['wilma_sub_b', 'pack_leader', 'kennel', 'herding'];
const SHEPHERD5 = [...SHEPHERD, 'toss_to_the_lead', 'bellwether'];
const SHEPHERD7 = [...SHEPHERD5, 'woolly_socks', 'lost_lamb'];

async function wilma(stamps: string[], kinds?: string[], players = 1): Promise<World> {
  const run = { ...newRun(11, { goodwill: true, slots: true }, 'wilma'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), players, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'wilma', stamps: ['wilma_signature', ...stamps], skills: [], gear: [] });
  w.state.players[0]!.drafts = [];
  if (kinds) w.state.pets.filter((q) => q.owner === 0).forEach((q, i) => { q.kind = (kinds[i] ?? q.kind) as typeof q.kind; });
  return w;
}
const stand = (w: World, dx = 20, dz = 20, facing = Math.PI) => {
  const [x, y, z] = w.level.spawn;
  teleportPlayer(w, 0, { x: x + dx, y: y + CAPSULE_CENTER_Y + 0.05, z: z + dz }); w.state.players[0]!.facing = facing;
  tickAs(w, 0); tickAs(w, 0);
};
const wait = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const tap = (w: World) => { tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0); };
const hold = (w: World) => { for (let i = 0; i < 0.4 * TICK_RATE; i++) tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0); };
const lightId = () => parcelDefs.find((d) => d.size === 'small' && !d.traits.some((t) => ['heavy', 'fragile', 'secret', 'alive', 'hot', 'cold', 'urgent'].includes(t)))!.id;
/** A light parcel on the back of her pet in `slot`, its recipient's door moved to `at`. */
const onPet = (w: World, slot: number, at?: { x: number; z: number }) => {
  const q = w.state.parcels.find((p) => !p.delivered && !p.pet && getParcelDef(p.defId).size !== 'duo' && !w.state.parcels.some((o) => o !== p && o.pet && o.recipientId === p.recipientId))!;
  q.defId = lightId(); q.withSender = false; q.holder = null; q.pet = true; q.petOf = 0; q.petSlot = slot; q.condition = 1; q.temperature = 0.5;
  delete w.state.plan.parcels[q.uid]!.due;
  if (at) w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [at.x, 0, at.z] as [number, number, number], yaw: 0 } : n)) };
  return q;
};
const mine = (w: World) => w.state.pets.filter((q) => q.owner === 0);

describe('M23c Shepherd: ranks and restriction', () => {
  it('rank I: Formation, every pet hands over, +1 Warmth; no Send, no Fetch!; rank II the chain per pet; rank III jobs ×2', () => {
    const k = roundPerks('wilma', ['wilma_signature', ...SHEPHERD], []);
    expect([k.formation, k.herdHandOver, k.petBackWarmth, k.noSend, k.noFetch, k.heelChain, k.herdJobs]).toEqual([1, 1, 1, 1, 1, 0, 0]);
    expect(roundPerks('wilma', ['wilma_signature', ...SHEPHERD5], []).heelChain).toBe(1);
    expect(roundPerks('wilma', ['wilma_signature', ...SHEPHERD7], []).herdJobs).toBe(1);
    // The generalist and the Dispatcher have none of it.
    const gen = roundPerks('wilma', ['wilma_signature', 'pack_leader', 'kennel', 'herding'], []);
    expect([gen.formation, gen.herdHandOver, gen.noSend]).toEqual([0, 0, 0]);
  });

  it('the new Stamps are Shepherd\'s; Wide Berth needs Formation, Pied Piper the herd\'s hand-overs', () => {
    const all = ['wide_berth', 'lost_lamb', 'pied_piper'];
    const pool = (stamps: string[]) => roundPool('wilma', all, roundPerks('wilma', ['wilma_signature', ...stamps], [])).map((d) => d.id);
    expect(pool(SHEPHERD)).toEqual(expect.arrayContaining(['wide_berth', 'lost_lamb', 'pied_piper']));
    const gen = pool(['pack_leader']);
    expect(gen).not.toContain('wide_berth');
    expect(gen).not.toContain('pied_piper');
  });
});

describe('M23c Shepherd: Formation', () => {
  it('a tap of Send cycles Line, Fan, Ring; a hold picks the next lead and leaves the formation', async () => {
    const w = await wilma(SHEPHERD);
    stand(w);
    const p = w.state.players[0]!;
    expect(p.formation).toBe(0);
    tap(w); expect(p.formation).toBe(1);
    tap(w); expect(p.formation).toBe(2);
    tap(w); expect(p.formation).toBe(0);
    expect(w.state.events.filter((e) => e.type === 'formation')).toHaveLength(3);
    const lead = p.lead;
    hold(w);
    expect(p.formation).toBe(0);
    expect(p.lead).not.toBe(lead);
    expect(herdOrder(w.state.pets, 0, p.lead)[0]!.slot).toBe(p.lead); // the new lead walks first
  });

  it('where the pets walk: single file, a fan out to 3 m (Wide Berth: 4 m), a ring of 1.5 m', () => {
    expect([0, 1, 2].map((i) => heelSpot(0, i, 3))).toEqual([[1.6, 0], [2.7, 0], [3.8, 0]].map(([b, s]) => [expect.closeTo(b!, 5), s]));
    const fan = [0, 1, 2, 3, 4].map((i) => heelSpot(1, i, 5));
    expect(fan[0]![1]).toBe(0);
    expect(Math.max(...fan.map(([, s]) => Math.abs(s)))).toBeCloseTo(HERD.fan);
    expect(fan[1]![1]).toBeCloseTo(-fan[2]![1]); // one each side
    expect(Math.max(...[0, 1, 2].map((i) => Math.abs(heelSpot(1, i, 3, true)[1])))).toBeCloseTo(HERD.wideFan);
    for (const i of [0, 1, 2, 3]) expect(Math.hypot(...heelSpot(2, i, 4))).toBeCloseTo(HERD.ring);
    expect(heelSpot(2, 0, 4)[0]).toBeLessThan(0); // the lead goes ahead of her
  });

  it('in the world: Fan spreads the herd wider than Line; Ring circles her', async () => {
    const w = await wilma(SHEPHERD);
    stand(w);
    const p = w.state.players[0]!;
    const spread = () => {
      const xs = mine(w).map((q) => q.pos.x - p.pos.x), zs = mine(w).map((q) => q.pos.z - p.pos.z);
      return { side: Math.max(...xs) - Math.min(...xs), far: Math.max(...mine(w).map((q) => Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z))), zs };
    };
    expect(mine(w).length).toBeGreaterThanOrEqual(2);
    wait(w, 4);
    const line = spread();
    tap(w); wait(w, 4);
    const fan = spread();
    expect(fan.side).toBeGreaterThan(line.side + 2);
    tap(w); wait(w, 4);
    const ring = spread();
    expect(ring.far).toBeLessThan(HERD.ring + 0.6);
    expect(ring.zs.some((z) => z < -0.5) && ring.zs.some((z) => z > 0.5)).toBe(true); // ahead and behind her (she faces -z)
  });

  it('Line: a pet left behind hops straight back to her', async () => {
    const w = await wilma(SHEPHERD);
    stand(w);
    const pet = mine(w)[0]!, p = w.state.players[0]!;
    pet.pos = { x: p.pos.x + 9, y: pet.pos.y, z: p.pos.z };
    tickAs(w, 0);
    expect(Math.hypot(pet.pos.x - p.pos.x, pet.pos.z - p.pos.z)).toBeLessThan(5);
    // Not in Fan: the old 18 m.
    tap(w); wait(w, 1);
    pet.pos = { x: p.pos.x + 9, y: pet.pos.y, z: p.pos.z };
    tickAs(w, 0);
    expect(Math.hypot(pet.pos.x - p.pos.x, pet.pos.z - p.pos.z)).toBeGreaterThan(7);
  });

  it('Ring: what the pets carry drifts 40% slower', async () => {
    const drift = async (ring: boolean) => {
      const w = await wilma(SHEPHERD);
      stand(w);
      if (ring) { tap(w); tap(w); }
      const hot = parcelDefs.find((d) => d.traits.includes('hot') && d.size === 'small')!.id;
      const q = onPet(w, mine(w)[0]!.slot);
      q.defId = hot; q.temperature = 1;
      wait(w, 5);
      return 1 - q.temperature;
    };
    const line = await drift(false), ring = await drift(true);
    expect(line).toBeGreaterThan(0);
    // Kennel + Pack Leader in this book is Big Family (M23d): the Ring is 25% stronger.
    const boost = roundPerks('wilma', ['wilma_signature', ...SHEPHERD], []).formationBoost;
    expect(boost).toBeCloseTo(1.25);
    expect(ring / line).toBeCloseTo(1 - (1 - HERD.ringDrift) * boost, 1);
  });
});

describe('M23c Shepherd: the herd hands over', () => {
  it('rank I: any pet at heel hands over what it carries as it passes its recipient; the generalist\'s don\'t', async () => {
    const run = async (stamps: string[]) => {
      const w = await wilma(stamps);
      stand(w);
      wait(w, 3);
      const pet = mine(w).find((q) => q.slot !== w.state.players[0]!.lead)!;
      const q = onPet(w, pet.slot, { x: pet.pos.x + 0.6, z: pet.pos.z });
      wait(w, 1);
      return { q, rec: w.state.deliveries.find((d) => d.parcelUid === q.uid) };
    };
    const shep = await run(SHEPHERD);
    expect(shep.q.delivered).toBe(true);
    expect(shep.rec!.via).toBe('pass');
    const gen = await run(['pack_leader', 'kennel', 'herding']);
    expect(gen.q.delivered).toBe(false);
  });

  it('Toss to the Lead: +1 Warmth when the lead hands over for a Shepherd', async () => {
    const warmth = async (stamps: string[]) => {
      const w = await wilma(stamps);
      stand(w);
      wait(w, 3);
      const lead = mine(w).find((q) => q.slot === w.state.players[0]!.lead)!;
      const q = onPet(w, lead.slot, { x: lead.pos.x + 0.6, z: lead.pos.z });
      wait(w, 1);
      return w.state.deliveries.find((d) => d.parcelUid === q.uid)!.warmth;
    };
    expect(await warmth([...SHEPHERD, 'toss_to_the_lead'])).toBe((await warmth(SHEPHERD)) + 1);
  });

  it('Lost Lamb: late mail on a pet\'s back is not late', async () => {
    const late = async (stamps: string[]) => {
      const w = await wilma(stamps);
      stand(w);
      wait(w, 3);
      const pet = mine(w)[0]!;
      const q = onPet(w, pet.slot, { x: pet.pos.x + 0.6, z: pet.pos.z });
      w.state.plan.parcels[q.uid]!.due = 0; // long past
      wait(w, 1);
      return w.state.deliveries.find((d) => d.parcelUid === q.uid)!.late ?? false;
    };
    expect(await late(SHEPHERD)).toBe(true);
    expect(await late([...SHEPHERD, 'lost_lamb'])).toBe(false);
  });
});

describe('M23c Shepherd: rank II and III', () => {
  it('rank II: a second of chain for every pet at heel', async () => {
    const five = await wilma(SHEPHERD5), three = await wilma(SHEPHERD);
    const heel = mine(five).length;
    expect(chainWindowOf(five.state, five.state.players[0]!) - chainWindowOf(three.state, three.state.players[0]!)).toBeCloseTo(heel, 0);
  });

  it('rank III: every job at heel twice as strong; in co-op it reaches a teammate within 5 m', async () => {
    const w = await wilma(SHEPHERD7, ['corgi', 'pelican', 'goat'], 2);
    const p = w.state.players[0]!;
    p.lead = mine(w)[0]!.slot;
    expect([jobOf(w.state, p, 'corgi'), jobOf(w.state, p, 'pelican')]).toEqual([4, 2]);
    const mate = w.state.players[1]!;
    setCourier(w, 1, { courier: 'ronja', stamps: [], skills: [], gear: [] });
    mate.pos = { ...p.pos, x: p.pos.x + 3 };
    expect(jobOf(w.state, mate, 'pelican')).toBe(2);
    mate.pos = { ...p.pos, x: p.pos.x + 8 };
    expect(jobOf(w.state, mate, 'pelican')).toBe(0);
    // Without rank III, nothing for teammates.
    const r1 = await wilma(SHEPHERD, ['corgi', 'pelican'], 2);
    setCourier(r1, 1, { courier: 'ronja', stamps: [], skills: [], gear: [] });
    r1.state.players[1]!.pos = { ...r1.state.players[0]!.pos };
    expect(jobOf(r1.state, r1.state.players[1]!, 'corgi')).toBe(0);
  });
});

describe('M23c Shepherd: protocol', () => {
  it('the formation travels to guests', async () => {
    const w = await wilma(SHEPHERD);
    w.state.players[0]!.formation = 2;
    const snap = { tick: 1, players: [{ id: 0, ack: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, dashUsed: false, dashHeldPrev: false, dashTime: 0, wallTime: 0, wallNx: 0, wallNz: 0, formation: 2 }], parcels: [], pets: [], broken: [] } as unknown as Snapshot;
    expect(decodeSnapshot(encodeSnapshot(snap)).players[0]!.formation).toBe(2);
  });
});

// ---- M23c PR 2: Dispatcher --------------------------------------------------------------------------------------
const DISPATCH = ['wilma_sub_a', 'good_boy', 'adoption_day', 'long_leash'];
const DISPATCH5 = [...DISPATCH, 'whistle_stop', 'recall_whistle'];
const DISPATCH7 = [...DISPATCH5, 'relay', 'treat_pouch'];
const openBoard = (w: World) => { tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0); }; // M27: a tap
const pickSender = (w: World, id: string) => { tickAs(w, 0, { buttons: Button.SEND, target: npcDefs.findIndex((n) => n.id === id) }); tickAs(w, 0); };
/** A light parcel waiting with its sender, the sender's spot moved `dx` m from her, its recipient `rx` m further. */
const waitingAt = (w: World, dx: number, rx = 6) => {
  const p = w.state.players[0]!;
  const q = w.state.parcels.find((x) => !x.delivered && w.state.plan.parcels[x.uid]?.senderId && getParcelDef(x.defId).size !== 'duo')!;
  const sender = w.state.plan.parcels[q.uid]!.senderId!;
  for (const o of w.state.parcels) if (o !== q && w.state.plan.parcels[o.uid]?.senderId === sender) o.withSender = false;
  q.defId = lightId(); q.withSender = true; q.holder = null; q.pet = false; q.condition = 1; q.temperature = 0.5;
  delete w.state.plan.parcels[q.uid]!.due;
  const sx = p.pos.x + dx, sz = p.pos.z;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === sender ? { ...n, pos: [sx, 0, sz] as [number, number, number], yaw: 0 } : n.id === q.recipientId ? { ...n, pos: [sx + rx, 0, sz] as [number, number, number], yaw: 0 } : n)) };
  q.pos = { x: sx, y: p.pos.y - CAPSULE_CENTER_Y, z: sz - 0.6 };
  return { q, sender };
};

describe('M23c Dispatcher: ranks and restriction', () => {
  it('rank I: the board and 1 more pet; no pet jobs, pet deliveries tip 25% less; rank II home fast; rank III Busy Kennel', () => {
    const k = roundPerks('wilma', ['wilma_signature', ...DISPATCH], []);
    expect([k.dispatch, k.noPetJobs, k.ownTip]).toEqual([1, 1, 1]);
    expect(k.petSlots - roundPerks('wilma', ['wilma_signature', ...DISPATCH.slice(1)], []).petSlots).toBe(1);
    // M23c PR 5 tuning: no faster errands; the errand tip is the cost.
    expect(k.errandTip - roundPerks('wilma', ['wilma_signature'], []).errandTip).toBeCloseTo(-0.25, 5);
    expect(roundPerks('wilma', ['wilma_signature', ...DISPATCH5], []).errandFast).toBe(1);
    expect(roundPerks('wilma', ['wilma_signature', ...DISPATCH7], []).busyKennel).toBe(1);
  });

  it('no pet jobs at heel', async () => {
    const w = await wilma(DISPATCH, ['corgi', 'pelican']);
    expect(jobOf(w.state, w.state.players[0]!, 'corgi')).toBe(0);
    const gen = await wilma(['good_boy', 'adoption_day', 'long_leash'], ['corgi', 'pelican']);
    expect(jobOf(gen.state, gen.state.players[0]!, 'corgi')).toBeGreaterThan(0);
  });

  it('the new Stamps are Dispatcher\'s', () => {
    const all = ['kennel_club', 'night_shift', 'head_office'];
    const pool = (stamps: string[]) => roundPool('wilma', all, roundPerks('wilma', ['wilma_signature', ...stamps], [])).map((d) => d.id);
    expect(pool(DISPATCH)).toEqual(expect.arrayContaining(all));
    expect(pool(['good_boy'])).not.toContain('head_office');
  });
});

describe('M23c Dispatcher: the Dispatch board', () => {
  it('a tap of Send opens it (M27; it was a hold), and solo the day waits; Send alone closes it', async () => {
    const w = await wilma(DISPATCH);
    stand(w);
    const p = w.state.players[0]!;
    openBoard(w);
    expect(p.board).toBe(true);
    expect(dialoguePause(w.state)).toBe(true);
    const tick = w.state.tick;
    wait(w, 1);
    expect(w.state.tick).toBe(tick);
    tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0);
    expect(p.board).toBe(false);
    wait(w, 1);
    expect(w.state.tick).toBeGreaterThan(tick);
  });

  it('a hold sends the pet with the parcel in her hands (M27: a tap did)', async () => {
    const w = await wilma(DISPATCH);
    stand(w);
    const q = onPet(w, 0);
    q.pet = false; q.holder = 0;
    for (let i = 0; i < Math.ceil(HERD.hold * TICK_RATE) + 2; i++) tickAs(w, 0, { buttons: Button.SEND });
    tickAs(w, 0);
    expect(w.state.players[0]!.board).toBe(false);
    expect(mine(w).some((x) => x.errand === q.uid)).toBe(true);
  });

  it('picking a sender sends the next idle pet: it takes their parcel and delivers it', async () => {
    const w = await wilma(DISPATCH);
    stand(w);
    const { q, sender } = waitingAt(w, 8);
    openBoard(w);
    pickSender(w, sender);
    const pet = mine(w).find((x) => x.errand === PICKUP)!;
    expect(pet.job).toBe(sender);
    expect(w.state.events.some((e) => e.type === 'dispatch' && e.senderId === sender)).toBe(true);
    // Nothing left for a second pet at that sender.
    pickSender(w, sender);
    expect(mine(w).filter((x) => x.errand === PICKUP)).toHaveLength(1);
    tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0); // close the board
    for (let i = 0; i < 40 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(q.delivered).toBe(true);
    expect(w.state.deliveries.find((d) => d.parcelUid === q.uid)!.via).toBe('pet');
  });

  it('play test after M29 step 4: hot mail stays off the board (no pet sent there to turn back), unless Hot Pocket', async () => {
    const hotId = parcelDefs.find((d) => d.traits.includes('hot') && d.size !== 'duo' && !d.traits.includes('heavy'))!.id;
    for (const pocket of [false, true]) {
      const w = await wilma(pocket ? [...DISPATCH, 'hot_pocket'] : DISPATCH);
      stand(w);
      const { q, sender } = waitingAt(w, 8);
      q.defId = hotId;
      expect(dispatchable(w.state, sender, w.state.players[0]!.perks.hotStash > 0)).toHaveLength(pocket ? 1 : 0);
      openBoard(w);
      pickSender(w, sender);
      expect(mine(w).some((x) => x.errand === PICKUP)).toBe(pocket);
      tap(w); // close the board
      wait(w, 1);
      expect(mine(w).some((x) => x.errand === PICKUP || x.errand === q.uid)).toBe(pocket); // on its way, or has it
    }
  });
});

describe('M23c Dispatcher: rank III and the Stamps', () => {
  it('Busy Kennel: with 3 pets out, her own deliveries get +1 star', async () => {
    const stars = async (out: boolean) => {
      const w = await wilma(DISPATCH7);
      stand(w);
      while (mine(w).length < 3) w.state.pets.push({ ...mine(w)[0]!, slot: mine(w).length, pos: { ...mine(w)[0]!.pos } });
      if (out) for (const pet of mine(w)) { pet.errand = PICKUP; pet.job = 'nobody'; }
      const q = onPet(w, 0);
      q.pet = false; q.holder = 0; q.condition = 0.55;
      const p = w.state.players[0]!;
      w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === q.recipientId ? { ...n, pos: [p.pos.x, 0, p.pos.z - 1.2] as [number, number, number], yaw: 0 } : n)) };
      // Keep the pets out while she hands it over (no sender called "nobody": they'd come home).
      tickAs(w, 0, { buttons: Button.INTERACT });
      if (out) for (const pet of mine(w)) { pet.errand = PICKUP; pet.job = 'nobody'; }
      tickAs(w, 0);
      return w.state.deliveries.find((d) => d.parcelUid === q.uid)!.stars;
    };
    const home = await stars(false);
    expect(home).toBeLessThan(3);
    expect(await stars(true)).toBe(home + 1);
  });

  it('Kennel Club: errands 20% quicker while 2 or more pets are out', async () => {
    const pace = async (stamps: string[]) => {
      const w = await wilma(stamps);
      stand(w);
      const { sender } = waitingAt(w, 30);
      const [a, b] = mine(w);
      a!.errand = PICKUP; a!.job = sender;
      b!.errand = PICKUP; b!.job = 'nobody';
      tickAs(w, 0);
      return Math.hypot(a!.vel.x, a!.vel.z);
    };
    expect((await pace([...DISPATCH, 'kennel_club'])) / (await pace(DISPATCH))).toBeCloseTo(KENNEL.clubPace, 2);
  });

  it('Night Shift: sunset waits up to 10 s while a pet is out', async () => {
    const ends = async (stamps: string[]) => {
      const w = await wilma(stamps);
      stand(w);
      w.state.tick = Math.ceil(w.state.day.dayLength * TICK_RATE) - 2;
      const pet = mine(w)[0]!;
      const { sender } = waitingAt(w, 400);
      pet.errand = PICKUP; pet.job = sender;
      let t = 0;
      while (w.state.day.phase === 'playing' && t < 30 * TICK_RATE) { tickAs(w, 0); t++; }
      expect(dayFraction(w.state.tick, w.state.day.dayLength)).toBe(1);
      return t / TICK_RATE;
    };
    expect(await ends(DISPATCH)).toBeLessThan(1);
    const night = await ends([...DISPATCH, 'night_shift']);
    expect(night).toBeGreaterThan(KENNEL.nightSecs - 1);
    expect(night).toBeLessThan(KENNEL.nightSecs + 1);
  });

  it('Head Office: every 5 errands today heal 1 Goodwill', () => {
    const heal = (stamps: string[]) => {
      const run = { ...newRun(11, { goodwill: true, slots: true }, 'wilma'), dawnPick: undefined };
      run.stamps = ['wilma_signature', ...stamps];
      run.goodwill = 5;
      settleDay(run, { warmth: 1000, coins: 0, broken: 0, threeStars: 0, leftover: [], errands: 11 });
      return run.goodwill;
    };
    expect(heal([...DISPATCH, 'head_office']) - heal(DISPATCH)).toBe(2);
  });

  it('the board and the pets\' jobs travel to guests', async () => {
    const snap = {
      tick: 1, players: [{ id: 0, ack: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0, airJumpUsed: false, dashUsed: false, dashHeldPrev: false, dashTime: 0, wallTime: 0, wallNx: 0, wallNz: 0, board: true }],
      parcels: [], pets: [{ owner: 0, slot: 1, pos: { x: 0, y: 0, z: 0 }, facing: 0, moving: true, out: true, to: npcDefs[3]!.id }], broken: [],
    } as unknown as Snapshot;
    const back = decodeSnapshot(encodeSnapshot(snap));
    expect(back.players[0]!.board).toBe(true);
    expect(back.pets[0]).toMatchObject({ out: true, to: npcDefs[3]!.id, moving: true });
    expect(isOut({ errand: PICKUP })).toBe(true);
  });
});
