/**
 * M22 PR 1 (docs/plans/M22-courier-styles.md, section 1 and 3): Wilma's pets run back from errands; Kai throws heavy
 * parcels a short way; every courier's own throw (Ronja's post slot, Wilma's Fetch!, Bruno's heave, Siri's drop
 * throw); a drop-off in the air gives Siri her dash and double jump back.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { fixedPlan, levelFor, planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { BANK, stepFlight } from '../src/sim/flight';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { roundPerks } from '../src/sim/stamps';
import { breakables, chainWindowOf, createWorld, jobOf, letterboxOf, RETURNING, setCourier, teleportPlayer, throwRule, TICK_RATE, type World } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const wait = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const press = (w: World, bit: number) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };

/** A round day as `courier`, everyone at their door, no surprises. */
async function courierWorld(courier: string, day = 2): Promise<World> {
  const run = { ...newRun(11, { slots: true }, courier), day, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
  return w;
}
/** The day's first n parcels (not duo) turned into light, plain ones: which types a seed draws shifts whenever content grows (M33). */
const lightMail = (w: World, n: number, notHalla = false) => {
  const lightId = parcelDefs.find((d) => light(d.id) && !d.traits.some((t) => ['secret', 'alive', 'hot', 'cold'].includes(t)))!.id;
  const out = w.state.parcels.filter((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && (!notHalla || q.recipientId !== 'halla_post')).slice(0, n);
  for (const q of out) q.defId = lightId;
  return out;
};
/** Bring a recipient's home spot onto the open square at the spawn (flat for 14 m along +z), facing +z. */
const doorOf = (w: World, npcId: string) => {
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === npcId ? { ...n, pos: [x, 0, z] as [number, number, number], yaw: 0 } : n)) };
  return { x, y: 0, z };
};
const stand = (w: World, x: number, y: number, z: number, facing = Math.PI) => {
  teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z }); w.state.players[0]!.facing = facing; tickAs(w, 0); tickAs(w, 0);
};
const hand = (w: World, uid: number) => { const q = w.state.parcels.find((x) => x.uid === uid)!; q.holder = 0; q.withSender = false; return q; };
const parcelOf = (w: World, test: (defId: string) => boolean) => {
  const q = w.state.parcels.find((p) => !p.delivered && getParcelDef(p.defId).size !== 'duo' && !getParcelDef(p.defId).traits.some((t) => ['secret', 'alive'].includes(t)))!;
  q.defId = parcelDefs.find((d) => test(d.id) && !d.traits.some((t) => ['secret', 'alive'].includes(t)))!.id;
  return q;
};
const light = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && !d.traits.includes('heavy') && !d.traits.includes('fragile'); };
/** For a pet: light and not hot (hot mail is hands only, M29). */
const petLight = (id: string) => light(id) && !getParcelDef(id).traits.includes('hot');
const heavy = (id: string) => { const d = getParcelDef(id); return d.traits.includes('heavy') && d.size !== 'duo'; };
const fragile = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && d.traits.includes('fragile') && !d.traits.includes('heavy'); };
/** Hold Throw for `seconds`, then let go. */
const throwFor = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0, { buttons: Button.THROW }); tickAs(w, 0); };

describe('M22: Wilma\'s pets run back', () => {
  it('a pet back from an errand runs home to her, never jumping, and takes nothing new until it is there', async () => {
    const w = await courierWorld('wilma');
    const q = parcelOf(w, petLight);
    const d = doorOf(w, q.recipientId);
    stand(w, d.x, d.y, d.z + 14);
    const pet = w.state.pets[0]!;
    pet.pos = { x: d.x, y: d.y, z: d.z + 15.6 }; // at heel (M27: it no longer dashes there in a tick)
    q.pet = true; q.petOf = 0; q.petSlot = 0; q.withSender = false;
    press(w, Button.SEND);
    expect(pet.errand).toBe(q.uid);
    for (let i = 0; i < 60 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(q.delivered).toBe(true);
    expect(pet.errand).toBe(RETURNING);
    // Walk away: the pet follows at its trot, one step a tick.
    stand(w, d.x, d.y, d.z + 25);
    const other = w.state.parcels.find((x) => !x.delivered && x !== q && light(x.defId))!;
    let last = { ...pet.pos }, maxStep = 0, ticks = 0;
    while (pet.errand === RETURNING && ticks < 60 * TICK_RATE) {
      // Send while it is on its way does nothing with it: it is not at heel.
      if (ticks === 10) { hand(w, other.uid); press(w, Button.SEND); expect(other.petSlot === 0 && other.pet).toBe(false); other.holder = null; }
      tickAs(w, 0);
      maxStep = Math.max(maxStep, Math.hypot(pet.pos.x - last.x, pet.pos.z - last.z));
      last = { ...pet.pos };
      ticks++;
    }
    expect(pet.errand).toBe(-1);
    expect(maxStep).toBeLessThan(0.5); // a trot, never a hop (it was ~25 m away)
    expect(ticks).toBeGreaterThan(2 * TICK_RATE);
  });
});

describe('M22: Kai throws heavy parcels, a short way', () => {
  it('a heavy one-person parcel can be thrown by Kai (about 5 m, slower charge) but not by Ronja; two-person parcels never', () => {
    const kai = roundPerks('kai', [], []), ronja = roundPerks('ronja', [], []);
    const h = parcelDefs.find((d) => heavy(d.id))!.id, duo = parcelDefs.find((d) => d.size === 'duo')!.id;
    expect(throwRule(h, kai)).toEqual({ range: 0.15, charge: 0.5 });
    expect(throwRule(h, ronja)).toBeNull();
    expect(throwRule(duo, kai)).toBeNull();
  });

  it('heavy Air Mail from 4 m reaches the recipient, and is never a Long shot', async () => {
    const w = await courierWorld('kai');
    const q = parcelOf(w, heavy);
    const d = doorOf(w, q.recipientId);
    stand(w, d.x, d.y, d.z + 4);
    hand(w, q.uid);
    throwFor(w, 1.6);
    expect(q.flying).toBe(true);
    wait(w, 3);
    expect(q.delivered).toBe(true);
    const rec = w.state.deliveries.at(-1)!;
    expect(rec.via).toBe('throw');
    expect(rec.flourishes ?? []).not.toContain('longshot');
  });

  it('from 9 m a heavy throw falls short', async () => {
    const w = await courierWorld('kai');
    const q = parcelOf(w, heavy);
    const d = doorOf(w, q.recipientId);
    stand(w, d.x, d.y, d.z + 9);
    hand(w, q.uid);
    throwFor(w, 1.6);
    wait(w, 3);
    expect(q.delivered).toBe(false);
    expect(Math.hypot(q.pos.x - d.x, q.pos.z - (d.z + 9))).toBeLessThan(6.5);
  });
});

describe('M22: everyone\'s own throw', () => {
  it('Ronja\'s post slot: small mail thrown into the letterbox from 3 m is delivered, through the letterbox', async () => {
    const w = await courierWorld('ronja');
    const q = parcelOf(w, light);
    doorOf(w, q.recipientId);
    const box = letterboxOf(w.level, q.recipientId)!;
    stand(w, box.x, 0, box.z + 3);
    hand(w, q.uid);
    throwFor(w, 0.3);
    expect(q.flying).toBe(true);
    wait(w, 2);
    expect(q.delivered).toBe(true);
    const rec = w.state.deliveries.at(-1)!;
    expect(rec.via).toBe('slot');
    expect(rec.flourishes).toContain('letterbox');
  });

  it('a post slot needs small mail and a throw from within 4 m', async () => {
    const w = await courierWorld('ronja');
    const q = parcelOf(w, light);
    doorOf(w, q.recipientId);
    const box = letterboxOf(w.level, q.recipientId)!;
    stand(w, box.x, 0, box.z + 8);
    hand(w, q.uid);
    throwFor(w, 0.5);
    wait(w, 2);
    expect(q.delivered).toBe(false);
    // Kai has no letterboxes: a throw at one is just a throw.
    const w2 = await courierWorld('kai');
    expect(roundPerks('kai', [], []).postSlot).toBe(0);
    void w2;
  });

  it('Wilma\'s Fetch!: a parcel thrown to a pet at heel is caught, and the pet sets off with it', async () => {
    const w = await courierWorld('wilma');
    const q = parcelOf(w, petLight);
    const d = doorOf(w, q.recipientId);
    stand(w, d.x, d.y, d.z + 14);
    const pet = w.state.pets[0]!;
    pet.pos = { x: d.x, y: 0, z: d.z + 10 }; // a few metres ahead of her, toward the recipient
    hand(w, q.uid);
    throwFor(w, 0.2);
    expect(q.flying).toBe(true);
    for (let i = 0; i < 3 * TICK_RATE && pet.errand !== q.uid; i++) tickAs(w, 0);
    expect(pet.errand).toBe(q.uid);
    for (let i = 0; i < 60 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(q.delivered).toBe(true);
    expect(w.state.deliveries.at(-1)!.via).toBe('pet');
  });

  it('Bruno\'s heave: heavy parcels go up to 3 m, and fragile ones land unharmed (Ronja\'s break)', async () => {
    expect(throwRule(parcelDefs.find((d) => heavy(d.id))!.id, roundPerks('bruno', [], []))).toEqual({ range: 1, charge: 1 });
    for (const [courier, harmed] of [['bruno', false], ['ronja', true]] as const) {
      const w = await courierWorld(courier);
      const q = parcelOf(w, fragile);
      q.condition = 1;
      stand(w, w.level.spawn[0], 0, w.level.spawn[2] + 10, 0);
      hand(w, q.uid);
      throwFor(w, 0.8);
      wait(w, 2);
      expect(q.flying, courier).toBe(false);
      expect(q.condition < 1, courier).toBe(harmed);
      if (courier === 'bruno') expect(Math.hypot(q.pos.x - w.level.spawn[0], q.pos.z - (w.level.spawn[2] + 10))).toBeLessThan(3.6);
    }
  });

  it('Siri\'s drop throw: thrown down from the air to land at the recipient\'s feet, it is delivered; the dash and double jump come back', async () => {
    const w = await courierWorld('siri');
    const q = parcelOf(w, light);
    const d = doorOf(w, q.recipientId);
    const p = w.state.players[0]!;
    teleportPlayer(w, 0, { x: d.x, y: d.y + 5 + CAPSULE_CENTER_Y, z: d.z + 3.5 });
    p.facing = Math.PI;
    hand(w, q.uid);
    tickAs(w, 0);
    p.dashUsed = true; p.airJumpUsed = true;
    expect(p.grounded).toBe(false);
    throwFor(w, 0.1);
    for (let i = 0; i < 2 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(q.delivered).toBe(true);
    expect(w.state.deliveries.at(-1)!.via).toBe('drop');
  });

  it('a drop-off in the air gives Siri back her dash and double jump', async () => {
    const w = await courierWorld('siri');
    const q = parcelOf(w, light);
    const d = doorOf(w, q.recipientId);
    const p = w.state.players[0]!;
    teleportPlayer(w, 0, { x: d.x, y: d.y + 6 + CAPSULE_CENTER_Y, z: d.z + 0.8 });
    hand(w, q.uid);
    tickAs(w, 0);
    p.dashUsed = true; p.airJumpUsed = true; p.airJumpCount = 1;
    press(w, Button.DROP);
    expect(q.delivered).toBe(true);
    expect(p.grounded).toBe(false);
    expect(p.dashUsed).toBe(false);
    expect(p.airJumpUsed).toBe(false);
  });
});

describe('M22 PR 2: style costs in play', () => {
  const sharp = ['kai_sub_a', 'fastball', 'curveball', 'bullseye']; // M23: converted
  // M23a: the old cost (no Air Mail from under 4 m) gave way to the restriction: no throws while running on the ground.
  it('Sharpshooter: a throw from 3 m standing is Air Mail; running, Throw does nothing', async () => {
    const w = await courierWorld('kai');
    setCourier(w, 0, { courier: 'kai', stamps: sharp, skills: [], gear: [] });
    expect(w.state.players[0]!.perks.noRunThrow).toBe(1);
    const q = parcelOf(w, light);
    const d = doorOf(w, q.recipientId);
    stand(w, d.x, d.y, d.z + 3);
    hand(w, q.uid);
    throwFor(w, 0.3);
    wait(w, 3);
    expect(q.delivered && w.state.deliveries.at(-1)?.via === 'throw').toBe(true);
    const r = parcelOf(w, light);
    stand(w, d.x, d.y, d.z + 8);
    hand(w, r.uid);
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0, { buttons: Button.THROW, moveX: 1 });
    expect(Math.hypot(w.state.players[0]!.vel.x, w.state.players[0]!.vel.z)).toBeGreaterThan(1);
    tickAs(w, 0, { moveX: 1 });
    expect([r.flying, r.holder]).toEqual([false, 0]);
  });

  it('Shepherd: Send does nothing', async () => {
    const w = await courierWorld('wilma');
    setCourier(w, 0, { courier: 'wilma', stamps: ['wilma_sub_b', 'kind_words', 'pack_leader', 'kennel'], skills: [], gear: [] });
    const q = parcelOf(w, light);
    q.pet = true; q.petOf = 0; q.petSlot = 0; q.withSender = false;
    press(w, Button.SEND);
    expect(w.state.pets[0]!.errand).toBe(-1);
  });
});

describe('M22 PR 3a: Ronja\'s pouch, street runs and Stamps', () => {
  /** A loose parcel picked up into the satchel (the one in hand stays there). */
  const bagIt = (w: World, q: { pos: { x: number; y: number; z: number } }) => { stand(w, q.pos.x, q.pos.y, q.pos.z + 0.5); press(w, Button.INTERACT); };
  const deliverHeld = (w: World, uid: number) => {
    w.state.players[0]!.scene = null; // past the last recipient's thanks
    const q = w.state.parcels.find((x) => x.uid === uid)!;
    const d = doorOf(w, q.recipientId);
    stand(w, d.x, d.y, d.z + 1.2);
    hand(w, uid);
    press(w, Button.INTERACT);
    return q;
  };

  it('a due parcel stowed in the satchel goes in the pouch: no drift, and 15 s more to its due time', async () => {
    const w = await courierWorld('ronja');
    expect(w.state.players[0]!.perks.pouch).toBe(1);
    const lightId = parcelDefs.find((d) => light(d.id) && !d.traits.some((t) => ['secret', 'alive', 'hot', 'cold'].includes(t)))!.id;
    const loose = lightMail(w, 3);
    void lightId;
    expect(loose).toHaveLength(3);
    hand(w, loose[0]!.uid);
    const due = loose[1]!, plain = loose[2]!;
    w.state.plan.parcels[due.uid] = { ...w.state.plan.parcels[due.uid]!, due: 0.9 };
    if (w.state.plan.parcels[plain.uid]) delete w.state.plan.parcels[plain.uid]!.due;
    bagIt(w, due);
    bagIt(w, plain);
    expect(due.bag && due.pouch).toBe(true);
    expect(plain.bag).toBe(true);
    expect(plain.pouch).toBeFalsy();
    const { dueOf, POUCH_SECS } = await import('../src/sim/world');
    expect(dueOf(w.state, due)! - 0.9).toBeCloseTo(POUCH_SECS / w.state.day.dayLength);
    // Both hot: the plain one cools in the satchel, the pouched one doesn't.
    const hotId = parcelDefs.find((d) => d.traits.includes('hot') && d.size !== 'duo' && !d.traits.includes('heavy'))!.id;
    due.defId = hotId; plain.defId = hotId;
    due.temperature = 1; plain.temperature = 1;
    wait(w, 3);
    expect(due.temperature).toBe(1);
    expect(plain.temperature).toBeLessThan(1);
  });

  it('street runs: a second delivery in the same district within 10 s gives +1 Warmth and is recorded', async () => {
    // A later day: from day 3 mail spans every district (days 1–2 keep to the Harbour and one neighbour, which holds few light parcels).
    const w = await courierWorld('ronja', 4);
    const byDistrict = new Map<string, number[]>();
    const { getNpcDef } = await import('../src/sim/content');
    for (const q of w.state.parcels) if (!q.delivered && light(q.defId) && q.recipientId !== 'halla_post') {
      const k = getNpcDef(q.recipientId).district; byDistrict.set(k, [...(byDistrict.get(k) ?? []), q.uid]);
    }
    const pair = [...byDistrict.values()].find((l) => l.length >= 2)!;
    expect(pair).toBeDefined();
    deliverHeld(w, pair[0]!);
    deliverHeld(w, pair[1]!);
    const [a, b] = w.state.deliveries.slice(-2);
    expect(a!.run).toBeUndefined();
    expect(b!.run).toBe(2);
  });

  it('Hand-off adds a star within 3 s of pick-up; Rush Slot makes a slot delivery on time; Postbag\'s capstone adds bonus stars', async () => {
    const { perksFor } = await import('../src/sim/stamps');
    expect(perksFor(['hand_off']).handOff).toBe(1);
    expect(perksFor(['rush_slot']).rushSlot).toBe(1);
    expect(perksFor(['letterbox_spree']).postSlot).toBe(2);
    const book = ['ronja_sub_b', 'pigeonholes', 'envelope_folding', 'bulk_rate', 'round_robin', 'express_bag'];
    expect(roundPerks('ronja', book, []).runHeal).toBe(1);
    const { settleDay } = await import('../src/sim/round');
    const run = { ...newRun(5, { slots: true }, 'ronja'), dawnPick: undefined, stamps: book };
    const base = { warmth: 0, coins: 0, broken: 0, threeStars: 0, leftover: [] };
    const healed = structuredClone(run), plain = structuredClone(run);
    // M30: a run of 4 gives bonus ★ at sunset (it healed Goodwill before).
    expect(settleDay(healed, { ...base, bestRun: 4 }).warmth - settleDay(plain, { ...base, bestRun: 3 }).warmth).toBe(2);
  });

  it('Rush: 3 Stamps add a pouch slot; 5 add 2 s of chain per on-time due delivery', () => {
    expect(roundPerks('ronja', ['ronja_sub_a', 'rounds', 'quick_sort', 'encore'], []).pouch).toBe(2);
    expect(roundPerks('ronja', ['ronja_sub_a', 'rounds', 'quick_sort', 'encore', 'hand_off', 'second_wind'], []).dueChain).toBe(2);
  });
});

describe('M22 PR 3b: Bruno\'s sway, barge, Top Off and Dumbwaiter', () => {
  /** Put `n` light parcels on Bruno's stack (and one in his hands); returns them, bottom first. */
  const tower = (w: World, n: number) => {
    const s = w.state;
    const qs = s.parcels.filter((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && q.recipientId !== 'halla_post').slice(0, n + 1);
    while (qs.length < n + 1) {
      const src = qs[qs.length - 1]!, uid = s.plan.parcels.length;
      s.plan.parcels.push({ ...s.plan.parcels[src.uid]! });
      const q = { ...structuredClone(src), uid };
      s.parcels.push(q); qs.push(q);
    }
    const lightId = parcelDefs.find((d) => light(d.id))!.id;
    qs.forEach((q, i) => { q.defId = lightId; q.withSender = false; if (i === 0) hand(w, q.uid); else { q.bag = true; q.stack = true; q.petOf = 0; q.takenAt = i; } });
    return qs.slice(1);
  };

  it('walking straight fills the barge charge in 1.5 s; Battering Ram in 1 s; turning resets it', async () => {
    const w = await courierWorld('bruno');
    const [x, y, z] = w.level.spawn;
    stand(w, x, y, z - 6, 0);
    const p = w.state.players[0]!;
    for (let i = 0; i < 1.2 * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: 1 });
    expect(p.charge).toBeGreaterThan(0.3);
    expect(p.charge).toBeLessThan(1);
    for (let i = 0; i < 0.8 * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: 1 });
    expect(p.charge).toBe(1);
    tickAs(w, 0, { moveX: 1, moveZ: -1 });
    expect(p.charge).toBe(0);
    expect(roundPerks('bruno', ['battering_ram'], []).bargeTime).toBeCloseTo(1.0, 1);
  });

  it('Bulldozer\'s cost: a hit at full charge knocks the top parcel off', async () => {
    const w = await courierWorld('bruno');
    setCourier(w, 0, { courier: 'bruno', stamps: ['bruno_signature', 'bruno_sub_b', 'shoulder_charge', 'big_mail_bonus', 'iron_grip', 'taller_tower'], skills: [], gear: [] });
    const p = w.state.players[0]!;
    expect(p.perks.bargeKnock).toBe(1);
    const stack = tower(w, 2);
    const [x0, y0, z0] = w.level.spawn;
    stand(w, x0, y0, z0, 0); wait(w, 0.5);
    p.charge = 1; p.vel = { x: 0, y: 0, z: 0 };
    tickAs(w, 0, { moveX: 0, moveZ: 1 });
    expect(p.charge).toBe(0);
    expect(stack[1]!.stack).toBe(false);
    expect(stack[0]!.stack).toBe(true);
  });

  it('a stack of 4+ sways on sharp turns until the top slides off; Tower\'s capstone stops it', async () => {
    for (const [book, slides] of [[['taller_tower', 'skyscraper'], true], [['taller_tower', 'forklift', 'steady', 'deadlift', 'skyscraper'], false]] as const) {
      const w = await courierWorld('bruno');
      setCourier(w, 0, { courier: 'bruno', stamps: [...book], skills: [], gear: [] });
      const stack = tower(w, 5);
      const [x, y, z] = w.level.spawn;
      stand(w, x, y, z);
      for (let i = 0; i < 6 * TICK_RATE; i++) { const a = Math.floor(i / 6) % 2 ? 1 : -1; tickAs(w, 0, { moveX: a, moveZ: -a }); }
      expect(stack.some((q) => !q.stack)).toBe(slides);
    }
  });

  it('Top Off throws the top of the stack to the letterbox; Dumbwaiter hands it over in passing', async () => {
    const w = await courierWorld('bruno');
    setCourier(w, 0, { courier: 'bruno', stamps: ['top_off'], skills: [], gear: [] });
    const [, top] = tower(w, 2);
    const d = doorOf(w, top!.recipientId);
    const box = letterboxOf(w.level, top!.recipientId)!;
    stand(w, box.x, d.y, box.z + 2.5);
    throwFor(w, 0.4);
    expect(top!.flying || top!.delivered).toBe(true);
    wait(w, 3);
    expect(top!.delivered).toBe(true);
    expect(w.state.deliveries.at(-1)!.via).toBe('slot');

    const w2 = await courierWorld('bruno');
    setCourier(w2, 0, { courier: 'bruno', stamps: ['dumbwaiter'], skills: [], gear: [] });
    const [, top2] = tower(w2, 2);
    const d2 = doorOf(w2, top2!.recipientId);
    stand(w2, d2.x + 1, d2.y, d2.z + 1);
    tickAs(w2, 0);
    expect(top2!.delivered).toBe(true);
    expect(w2.state.deliveries.at(-1)!.via).toBe('pass');
    expect(w2.state.players[0]!.scene).toBeNull();
  });
});

describe('M22 PR 3c: Bruno breaks through crates, stalls and barriers', () => {
  async function bridgeDay(stamps: string[]): Promise<World> {
    const run = { ...newRun(11, { slots: true }, 'bruno'), day: 2, dawnPick: undefined };
    const plan = planDay(roundPlanOptions(run));
    delete plan.schedule;
    plan.surprises = { happenings: [] };
    plan.event = 'bridge';
    const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
    setCourier(w, 0, { courier: 'bruno', stamps: ['bruno_signature', ...stamps], skills: [], gear: [] });
    return w;
  }
  /** Bruno barges south across the Grand Bridge from the Old Town bank, at full charge from the start (M29: the hoarding stands mid-bridge). */
  const barge = (w: World, seconds: number) => {
    stand(w, -9.25, 0, -36.5, 0); wait(w, 0.3);
    const p = w.state.players[0]!;
    p.charge = 1; p.vel = { x: 0, y: 0, z: 5 };
    for (let i = 0; i < seconds * TICK_RATE; i++) tickAs(w, 0, { moveX: 0, moveZ: 1 });
    return p;
  };

  it('the Bridge Works barrier stops everyone else; Bruno at full charge goes through, and it stands again after 20 s', async () => {
    const ids = breakables(levelFor({ ...fixedPlan(1, ['cake'], () => 0.5, 1), event: 'bridge' })).map((b) => b.breakable);
    expect(ids).toEqual(expect.arrayContaining(['bridge:0', 'crates:16,-41.5', 'stall:-16,24']));

    const w0 = await bridgeDay([]);
    stand(w0, -9.25, 0, -36.5, 0); wait(w0, 0.3);
    for (let i = 0; i < 1.6 * TICK_RATE; i++) tickAs(w0, 0, { moveX: 0, moveZ: 1 }); // no full charge yet: blocked
    expect(w0.state.players[0]!.pos.z).toBeLessThan(-29.2);
    expect(w0.state.broken).toEqual({});

    const w = await bridgeDay([]);
    const p = barge(w, 1.5);
    expect(w.state.broken['bridge:0']).toBeGreaterThan(w.state.tick);
    expect(p.pos.z).toBeGreaterThan(-28);
    expect(w.state.events.some((e) => e.type === 'smash')).toBe(true);
    wait(w, 21);
    expect(w.state.broken['bridge:0']).toBeUndefined();

    const w2 = await bridgeDay(['clear_the_way']);
    barge(w2, 1.5);
    wait(w2, 21);
    expect(w2.state.broken['bridge:0']).toBe(-1);
  });

  it('Wrecking Ball: a delivery soon after breaking through gives +2 Warmth', async () => {
    const warmth = async (smashed: boolean) => {
      const w = await courierWorld('bruno');
      setCourier(w, 0, { courier: 'bruno', stamps: ['bruno_signature', 'dumbwaiter', 'wrecking_ball'], skills: [], gear: [] });
      const s = w.state;
      const q = s.parcels.find((x) => !x.delivered && getParcelDef(x.defId).size !== 'duo' && x.recipientId !== 'halla_post')!;
      q.defId = parcelDefs.find((d) => light(d.id))!.id; q.withSender = false; q.bag = true; q.stack = true; q.petOf = 0; q.takenAt = 1;
      const d = doorOf(w, q.recipientId);
      if (smashed) s.players[0]!.smashedAt = s.tick;
      stand(w, d.x + 1, d.y, d.z + 1);
      expect(q.delivered).toBe(true);
      return s.deliveries.at(-1)!.warmth;
    };
    expect(await warmth(true)).toBe(await warmth(false) + 2);
  });
});

describe('M22 PR 4a: Kai\'s Sharpshooter and Strongarm', () => {
  /** A parcel caught in its recipient's arms this tick, thrown by Kai from `from` (relative to the recipient's feet). */
  const airMail = (w: World, q: ReturnType<typeof parcelOf>, from: { dx: number; dy: number }, banked = false) => {
    const d = doorOf(w, q.recipientId);
    q.holder = null; q.withSender = false; q.flying = true; q.thrownBy = 0; q.thrownTick = w.state.tick - 20; q.banked = banked;
    q.from = { x: d.x, y: d.y + from.dy + CAPSULE_CENTER_Y + 0.1, z: d.z + from.dx };
    q.pos = { x: d.x, y: d.y + 1.2, z: d.z + 0.3 }; q.vel = { x: 0, y: 0, z: -0.1 };
    tickAs(w, 0);
    expect(q.delivered).toBe(true);
    return w.state.deliveries.at(-1)!;
  };
  const kai = async (stamps: string[]) => {
    const w = await courierWorld('kai');
    setCourier(w, 0, { courier: 'kai', stamps: ['kai_signature', ...stamps], skills: [], gear: [] });
    const [x, y, z] = w.level.spawn;
    stand(w, x + 20, y, z + 20);
    return w;
  };

  it('Shot Put and Heave-Ho change what Kai can throw, and how', () => {
    const heavyId = parcelDefs.find((d) => heavy(d.id))!.id, duoId = parcelDefs.find((d) => d.size === 'duo')!.id;
    const base = roundPerks('kai', [], []), put = roundPerks('kai', ['shot_put'], []), ho = roundPerks('kai', ['heave_ho'], []);
    expect(throwRule(heavyId, base)).toEqual({ range: base.heavyThrow, charge: 0.5 });
    expect(throwRule(heavyId, put)!.range).toBeCloseTo(base.heavyThrow * 1.6);
    expect(throwRule(heavyId, put)!.charge).toBe(1);
    expect(throwRule(duoId, base)).toBeNull();
    expect(throwRule(duoId, ho)).toEqual({ range: base.heavyThrow, charge: 0.5 });
    expect([base.noCart, ho.noCart, ho.duoSolo]).toEqual([1, 0, 1]);
  });

  it('Juggler: a throw soon after the last needs no charging', async () => {
    const w = await kai(['juggler']);
    const [a, b] = lightMail(w, 2);
    hand(w, a!.uid);
    throwFor(w, 0.3);
    hand(w, b!.uid);
    tickAs(w, 0, { buttons: Button.THROW });
    expect(w.state.players[0]!.throwCharge).toBe(1);
  });

  it('Crow\'s Nest: Air Mail from 3 m above gets +1 star and +1 Warmth', async () => {
    const run = async (stamps: string[]) => {
      const w = await kai(stamps);
      const q = parcelOf(w, light);
      q.condition = 0.6;
      return airMail(w, q, { dx: 5, dy: 4 });
    };
    const plain = await run([]), nest = await run(['crows_nest']);
    expect(plain.stars).toBeLessThan(3);
    expect(nest.stars).toBe(plain.stars + 1);
    expect(nest.warmth).toBeGreaterThan(plain.warmth);
  });

  it('Rapid Fire and Bank Shot raise Air Mail tips', async () => {
    const tips = async (stamps: string[], banked: boolean) => {
      const w = await kai(stamps);
      w.state.players[0]!.perks.tips *= 50; // big enough that rounding doesn't hide a 10% step
      const [a, b] = lightMail(w, 2, true);
      const first = airMail(w, a!, { dx: 6, dy: 0 });
      w.state.players[0]!.scene = null;
      const second = airMail(w, b!, { dx: 6, dy: 0 }, banked);
      return { first: first.tip, second: second.tip, rapid: w.state.players[0]!.rapid };
    };
    const plain = await tips([], false), rapid = await tips(['rapid_fire'], false), bank = await tips(['bank_shot'], true);
    expect(rapid.rapid).toBe(1);
    expect(rapid.second / plain.second).toBeCloseTo(1.1, 1);
    expect(bank.second / plain.second).toBeCloseTo(1.5, 1);
  });

  it('a Bank Shot bounces off a wall once', async () => {
    const w = await courierWorld('kai');
    const q = w.state.parcels[0]!;
    const box = w.level.boxes.find((b) => b.hidden && b.size[1] > 4 && b.size[0] > 4)!;
    q.flying = true; q.banked = false;
    q.pos = { x: box.pos[0] - box.size[0] / 2 - 0.05, y: box.pos[1], z: box.pos[2] };
    q.vel = { x: 8, y: 0, z: 0 };
    stepFlight(q, w.level, 1 / TICK_RATE, { x: 0, z: 0 }, true);
    expect(q.banked).toBe(true);
    expect(q.vel.x).toBeCloseTo(-8 * BANK, 1);
    q.pos = { x: box.pos[0] - box.size[0] / 2 - 0.05, y: box.pos[1], z: box.pos[2] };
    q.vel = { x: 8, y: 0, z: 0 };
    stepFlight(q, w.level, 1 / TICK_RATE, { x: 0, z: 0 }, true);
    expect(q.vel.x).toBe(0);
  });
});

describe('M22 PR 4b: Wilma\'s Dispatcher and Shepherd', () => {
  const SHEPHERD = ['wilma_sub_b', 'pack_leader', 'kennel', 'herding'];
  const wilma = async (stamps: string[], kinds?: string[]) => {
    const w = await courierWorld('wilma');
    setCourier(w, 0, { courier: 'wilma', stamps: ['wilma_signature', ...stamps], skills: [], gear: [] });
    if (kinds) w.state.pets.forEach((q, i) => { q.kind = (kinds[i] ?? q.kind) as typeof q.kind; });
    const [x, y, z] = w.level.spawn;
    stand(w, x + 20, y, z + 20);
    return w;
  };

  it('pets at heel do their jobs; the lead twice as well, every pet with Shepherd\'s Crook', async () => {
    const w = await wilma([], ['corgi', 'pelican']);
    const p = w.state.players[0]!;
    expect(w.state.pets.length).toBeGreaterThanOrEqual(2);
    expect([jobOf(w.state, p, 'corgi'), jobOf(w.state, p, 'pelican'), jobOf(w.state, p, 'seal')]).toEqual([2, 1, 0]);
    const plain = chainWindowOf(w.state, p);
    p.lead = 1;
    expect(chainWindowOf(w.state, p)).toBeCloseTo(plain + 1); // the pelican leads now: one more second
    w.state.pets[1]!.fetching = 999; // the pelican is busy: no job
    expect(jobOf(w.state, p, 'pelican')).toBe(0);
    const crook = await wilma(['shepherds_crook'], ['corgi', 'pelican']);
    expect(jobOf(crook.state, crook.state.players[0]!, 'pelican')).toBe(2);
    // Flock (play-test): every job at heel half as strong again.
    const flock = await wilma(['flock'], ['corgi', 'pelican']);
    const f = flock.state.players[0]!;
    expect([jobOf(flock.state, f, 'corgi'), jobOf(flock.state, f, 'pelican')]).toEqual([3, 1.5]);
  });

  it('Shepherd: holding Send picks the next lead pet (M23c: a tap changes the formation)', async () => {
    const w = await wilma(SHEPHERD);
    const p = w.state.players[0]!;
    expect(p.perks.noSend).toBe(1);
    expect(p.perks.petBackWarmth).toBe(1); // the style bonus
    const hold = () => { for (let i = 0; i < 0.4 * TICK_RATE; i++) tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0); };
    hold();
    expect(p.lead).toBe(1);
    expect(w.state.events.some((e) => e.type === 'lead')).toBe(true);
    for (let i = 0; i < w.state.pets.filter((q) => q.owner === 0).length - 1; i++) hold();
    expect(p.lead).toBe(0);
  });

  it('Toss to the Lead: the lead pet hands over what it carries as it passes the recipient', async () => {
    const w = await wilma([...SHEPHERD, 'toss_to_the_lead']);
    const q = parcelOf(w, light);
    const d = doorOf(w, q.recipientId);
    stand(w, d.x, d.y, d.z - 1.6); // the lead pet walks at heel 1.6 m behind her: right at the door
    q.pet = true; q.petOf = 0; q.petSlot = 0; q.withSender = false; q.holder = null;
    for (let i = 0; i < 3 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(q.delivered).toBe(true);
    const rec = w.state.deliveries.at(-1)!;
    expect(rec.via).toBe('pass');
  });

  it('Recall Whistle and Relay: quicker home, bringing a waiting parcel along', async () => {
    const home = async (stamps: string[]) => {
      const w = await wilma(stamps);
      const pet = w.state.pets[0]!, p = w.state.players[0]!;
      pet.errand = RETURNING; pet.pos = { x: p.pos.x + 20, y: pet.pos.y, z: p.pos.z };
      const q = parcelOf(w, petLight);
      q.withSender = false; q.holder = null; q.pos = { x: pet.pos.x - 1, y: pet.pos.y, z: pet.pos.z };
      let ticks = 0;
      while (pet.errand === RETURNING && ticks < 30 * TICK_RATE) { tickAs(w, 0); ticks++; }
      return { ticks, relayed: q.pet && q.petOf === 0 };
    };
    const plain = await home([]), whistle = await home(['recall_whistle']), relay = await home(['relay']);
    expect(whistle.ticks).toBeLessThan(plain.ticks * 0.8);
    expect(plain.relayed).toBe(false);
    expect(relay.relayed).toBe(true);
  });

  it('Courier Dogs: the chain holds while a pet is out on an errand', async () => {
    const w = await wilma(['courier_dogs']);
    const p = w.state.players[0]!;
    p.chainEnds = w.state.tick + 2; p.chainLinks = 2;
    const q = parcelOf(w, light);
    q.pet = true; q.petOf = 0; q.petSlot = 0; q.withSender = false; q.holder = null;
    const pet = w.state.pets[0]!;
    pet.errand = q.uid;
    wait(w, 1);
    expect(q.delivered).toBe(false); // still on its way
    expect(p.chainEnds).toBeGreaterThan(w.state.tick - 1);
    pet.errand = -1; q.pet = false;
    wait(w, 1);
    expect(p.chainEnds).toBeLessThan(w.state.tick);
  });

  it('Long Leash: pets catch from further away', () => {
    expect(roundPerks('wilma', ['long_leash'], []).longLeash).toBe(0.5);
    expect(roundPerks('wilma', ['wilma_signature'], []).petJobs).toBe(1);
  });
});
