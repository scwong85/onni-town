import { beforeAll, describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../src/save/types';
import { migrate } from '../src/save/migrate';
import { freshSave } from '../src/save/save';
import { movementMods } from '../src/sim/carry';
import { getParcelDef, parcelDefs, type PetKind } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { findInteraction } from '../src/sim/parcels';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import {
  addPet, buy, courierDefs, daySeed, newRun, openShop, ROUND, roundPlanOptions, runPerks, runPets, shopStock, type RunState,
} from '../src/sim/round';
import { getStampDef, roundPerks, roundPool, stampDefs } from '../src/sim/stamps';
import { CHALLENGES } from '../src/sim/surprises';
import { challengeDone, createWorld, LONG_SHOT, RETURNING, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const COURIERS = ['ronja', 'kai', 'wilma', 'bruno', 'siri'] as const;
const wait = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };
const press = (w: World, bit: number) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const runAs = (courier: string, day = 1, seed = 11): RunState => ({ ...newRun(seed, { goodwill: true, slots: true }, courier), day, dawnPick: undefined });

/** A round day as `courier`, with nobody wandering (everyone at their door) and no surprises unless asked. */
async function courierWorld(courier: string, o: { day?: number; stamps?: string[]; skills?: string[]; run?: RunState; keepSurprises?: boolean } = {}): Promise<World> {
  const run = o.run ?? runAs(courier, o.day ?? 1);
  if (o.stamps) run.stamps = o.stamps;
  if (o.skills) run.skills = o.skills;
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  if (!o.keepSurprises) plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
  return w;
}

/**
 * Bring a recipient out onto the open square south of the spawn (flat for 14 m along +z), so throws and drops have
 * room. Returns where they stand and the open way out from them (+z).
 */
const doorOf = (w: World, npcId: string) => {
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === npcId ? { ...n, pos: [x, 0, z] as [number, number, number] } : n)) };
  return { x, y: 0, z, fx: 0, fz: 1 };
};
const stand = (w: World, x: number, y: number, z: number) => { teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z }); tickAs(w, 0); tickAs(w, 0); };
/** Put a parcel straight into the courier's hands. */
const hand = (w: World, uid: number) => { const q = w.state.parcels.find((x) => x.uid === uid)!; q.holder = 0; q.withSender = false; return q; };
/** A parcel of the day whose recipient has open ground in front of their door, and no tricky traits. */
const plainParcel = (w: World) => w.state.parcels.find((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && !getParcelDef(q.defId).traits.some((t) => ['secret', 'alive', 'heavy'].includes(t)))!;

describe('M18: the couriers', () => {
  it('five couriers, all open: each has a signature, about ten Stamps of their own, a look, an animation and a challenge parcel', () => {
    expect(courierDefs.map((c) => c.id)).toEqual([...COURIERS]);
    for (const c of courierDefs) {
      const sig = stampDefs.filter((s) => s.innate && !s.subclass && s.courier === c.id);
      expect(sig).toHaveLength(1);
      const own = stampDefs.filter((s) => s.courier === c.id && !s.innate);
      expect(own.length).toBeGreaterThanOrEqual(10);
      expect(c.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.anim).toBe(c.id);
      expect(c.signature.length).toBeGreaterThan(10);
      expect(getParcelDef(CHALLENGES[c.id]!).special).toBe('surprise');
      // The new-run screen draws three commons the courier can use.
      expect(newRun(5, { goodwill: true, slots: true }, c.id).dawnPick).toHaveLength(3);
    }
    // every Stamp names stats the perks know
    for (const s of stampDefs) for (const e of s.effects) expect(e.stat in roundPerks('ronja', [], [])).toBe(true);
  });

  it('only usable Stamps are offered: glide Stamps wait for Bruno\'s glide; Siri gets no satchel Stamps', () => {
    const ids = (k: string, skills: string[] = []) => roundPool(k, [], roundPerks(k, [], skills)).map((s) => s.id);
    expect(ids('bruno')).not.toContain('tailwind');
    expect(ids('bruno', ['skill_glide'])).toContain('tailwind');
    expect(ids('siri')).toContain('kite_string');
    expect(ids('kai')).not.toContain('kite_string'); // Siri's own
    expect(roundPerks('siri', [], []).satchel).toBe(0);
    expect(roundPerks('siri', [], [], ['big_satchel']).satchel).toBe(0);
    for (const k of COURIERS) for (const s of roundPool(k)) expect(!s.courier || s.courier === k).toBe(true);
    // The shop's stock follows the same rule.
    const run = runAs('bruno', 2);
    for (let r = 0; r < 20; r++) { run.rerollCount = r; for (const it of shopStock(run)) if (it.kind === 'stamp') expect(getStampDef(it.id).requires).not.toBe('glide'); }
  });
});

describe('M18 Kai: Air Mail', () => {
  it('a parcel thrown into its recipient\'s arms is delivered, with no dialogue; 10 m or more is a Long shot', async () => {
    for (const dist of [6, 11]) {
      const w = await courierWorld('kai');
      const q = plainParcel(w);
      const d = doorOf(w, q.recipientId);
      stand(w, d.x + d.fx * dist, d.y, d.z + d.fz * dist);
      w.state.players[0]!.facing = Math.atan2(-d.fx, -d.fz);
      hand(w, q.uid);
      for (let i = 0; i < Math.round(0.6 * TICK_RATE); i++) tickAs(w, 0, { buttons: Button.THROW });
      tickAs(w, 0);
      expect(q.flying).toBe(true);
      wait(w, 3);
      expect(q.delivered).toBe(true);
      const rec = w.state.deliveries.at(-1)!;
      expect(rec.via).toBe('throw');
      expect(w.state.players[0]!.scene).toBeNull();
      expect(rec.distance!).toBeGreaterThan(dist - 1.5);
      expect(Boolean(rec.flourishes?.includes('longshot'))).toBe(rec.distance! >= LONG_SHOT);
    }
  });

  it('no hand cart: Kai can\'t take a two-person parcel alone; Ronja can (on the cart), and so can Bruno (in his hands)', async () => {
    const opts = (k: string) => {
      const p = roundPerks(k, [], []);
      return { noCart: p.noCart > 0, duoSolo: p.duoSolo > 0, noHeavy: p.noHeavy > 0 };
    };
    const lvl = (await courierWorld('ronja')).level;
    const sofa = { uid: 0, defId: 'sofa', recipientId: 'aino_baker', condition: 1, temperature: 0.5, holder: null, holder2: null, flying: false, delivered: false, pos: { x: 0, y: 0, z: 0 }, pet: false, late: false, forPlayer: -1 };
    const me = { id: 0, pos: { x: 0.3, y: CAPSULE_CENTER_Y, z: 0 } };
    expect(findInteraction([sofa], lvl, me, [me], opts('kai'))).toBeNull();
    expect(findInteraction([sofa], lvl, me, [me], opts('ronja'))?.kind).toBe('pickup');
    expect(findInteraction([sofa], lvl, me, [me], opts('wilma'))).toBeNull(); // no heavy in her own hands
    expect(findInteraction([sofa], lvl, me, [me], opts('bruno'))?.kind).toBe('pickup');
    // But Wilma can take the other end of one a friend has lifted (play test after M20).
    const friend = { id: 1, pos: { x: -0.3, y: CAPSULE_CENTER_Y, z: 0 } };
    const lifted = { ...sofa, holder: 1 };
    expect(findInteraction([lifted], lvl, me, [me, friend], opts('wilma'))?.kind).toBe('join');
  });

  it('alone, Kai\'s days bring a heavy one-person parcel instead of a two-person one; other couriers keep theirs', () => {
    for (let seed = 1; seed <= 6; seed++) {
      for (const day of [2, 3, 4]) {
        const kai = { ...runAs('kai', seed), day };
        const plan = planDay(roundPlanOptions(kai));
        const all = [...plan.parcels, ...(plan.stream ?? [])];
        expect(all.filter((q) => getParcelDef(q.defId).size === 'duo'), `seed ${seed} day ${day}`).toEqual([]);
        expect(plan.parcels.some((q) => getParcelDef(q.defId).traits.includes('heavy')), `seed ${seed} day ${day} heavy`).toBe(true);
      }
    }
    const ronja = { ...runAs('ronja', 3), day: 2 };
    expect(planDay(roundPlanOptions(ronja)).parcels.some((q) => getParcelDef(q.defId).size === 'duo')).toBe(true);
  });

  it('Bullseye adds a star from 8 m; Homing bends the throw', async () => {
    const w = await courierWorld('kai', { stamps: ['bullseye'] });
    const q = plainParcel(w);
    q.condition = 0.6; // 2 stars
    const d = doorOf(w, q.recipientId);
    stand(w, d.x + d.fx * 9, d.y, d.z + d.fz * 9);
    w.state.players[0]!.facing = Math.atan2(-d.fx, -d.fz);
    hand(w, q.uid);
    for (let i = 0; i < Math.round(0.6 * TICK_RATE); i++) tickAs(w, 0, { buttons: Button.THROW });
    tickAs(w, 0);
    wait(w, 3);
    expect(q.delivered).toBe(true);
    expect(w.state.deliveries.at(-1)!.stars).toBe(3);
    expect(roundPerks('kai', ['curveball', 'homing_mail'], []).homing).toBeCloseTo(3.2);
  });
});

describe('M18 Wilma: the pack', () => {
  it('starts with a corgi and a goat; pets join her pack up to four, then replace', () => {
    const run = runAs('wilma');
    expect(run.pet).toBe('corgi');
    expect(runPets(run)).toEqual(['corgi', 'goat']);
    expect(runPerks(run).petSlots).toBe(4);
    for (const k of ['cat', 'pelican'] as PetKind[]) addPet(run, k);
    expect(runPets(run)).toEqual(['corgi', 'goat', 'cat', 'pelican']);
    addPet(run, 'seal');
    expect(runPets(run)).toEqual(['seal', 'goat', 'cat', 'pelican']);
    expect(roundPlanOptions(run).pets).toHaveLength(4);
    run.stamps.push('kennel');
    addPet(run, 'cat');
    expect(runPets(run)).toHaveLength(5);
    // Ronja's shop pet replaces hers.
    const r2 = runAs('ronja', 2);
    r2.coins = 999;
    openShop(r2);
    const i = r2.shop!.stock.findIndex((x) => x.kind === 'pet');
    expect(buy(r2, i)).toBe(true);
    expect(r2.pack).toEqual([]);
    expect(r2.pet).toBe(r2.shop!.stock[i]!.id);
  });

  it('X sends the pet carrying a parcel off: it delivers by itself, with no dialogue, and does not link the chain', async () => {
    const w = await courierWorld('wilma');
    expect(w.state.pets.map((p) => p.kind)).toEqual(['corgi', 'goat']);
    const q = plainParcel(w);
    q.pet = true; q.petOf = 0; q.petSlot = 0; q.withSender = false;
    press(w, Button.SEND);
    const pet = w.state.pets[0]!;
    expect(pet.errand).toBe(q.uid);
    expect(w.state.events.some((e) => e.type === 'petSend')).toBe(true);
    for (let i = 0; i < 60 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(q.delivered).toBe(true);
    const rec = w.state.deliveries.at(-1)!;
    expect(rec.via).toBe('pet');
    expect(rec.pet).toBe('corgi');
    expect(rec.flourishes).toContain('goodpet');
    expect(w.state.players[0]!.scene).toBeNull();
    expect(w.state.players[0]!.chainEnds).toBe(-1);
    // M22: it runs back afterwards, and is at heel again once it reaches her.
    expect(pet.errand).toBe(RETURNING);
    for (let i = 0; i < 60 * TICK_RATE && pet.errand !== -1; i++) tickAs(w, 0);
    expect(pet.errand).toBe(-1);
  });

  it('the goat carries a heavy parcel for her but is not sent off alone with it; a light one still goes (play test after M20)', async () => {
    const w = await courierWorld('wilma');
    const heavy = w.state.parcels.find((q) => !q.delivered && getParcelDef(q.defId).traits.includes('heavy'))
      ?? w.state.parcels.find((q) => !q.delivered)!;
    heavy.defId = parcelDefs.find((d) => d.traits.includes('heavy') && d.size !== 'duo')!.id;
    heavy.pet = true; heavy.petOf = 0; heavy.petSlot = 1; heavy.withSender = false;
    press(w, Button.SEND);
    expect(w.state.pets[1]!.errand).toBe(-1);
    expect(w.state.events.some((e) => e.type === 'petSend')).toBe(false);
    const light = plainParcel(w);
    light.pet = true; light.petOf = 0; light.petSlot = 0; light.withSender = false;
    press(w, Button.SEND);
    expect(w.state.pets[0]!.errand).toBe(light.uid);
  });

  it('Treat Pouch: +1 star for a pet\'s delivery; Sheepdog Trials: it links the chain; Pack Leader: one more each', async () => {
    const w = await courierWorld('wilma', { stamps: ['treat_pouch', 'sheepdog_trials', 'pack_leader'] });
    const q = plainParcel(w);
    q.condition = 0.6;
    q.pet = true; q.petOf = 0; q.petSlot = 0; q.withSender = false;
    press(w, Button.SEND);
    for (let i = 0; i < 60 * TICK_RATE && !q.delivered; i++) tickAs(w, 0);
    expect(w.state.deliveries.at(-1)!.stars).toBe(3);
    expect(w.state.players[0]!.chainEnds).toBeGreaterThan(0);
    expect(w.state.players[0]!.perks.petCarry).toBe(1);
  });
});

describe('M18 Bruno: tower carry', () => {
  it('stacks two parcels on the one in his hands, delivers them in turn, and a Drop scatters the stack', async () => {
    const w = await courierWorld('bruno');
    // Not mail for Halla: the parcels wait at her counter, where an Interact would hand them over.
    const all = w.state.parcels.filter((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && q.recipientId !== 'halla_post');
    // None goes to a sender of the others: an Interact at that sender's counter would deliver it.
    const from = (q: (typeof all)[number]) => w.state.plan.parcels[q.uid]?.senderId;
    const loose: typeof all = [];
    for (const q of all) if (loose.length < 4 && loose.every((o) => o.recipientId !== from(q) && q.recipientId !== from(o))) loose.push(q);
    expect(loose.length).toBeGreaterThanOrEqual(3);
    hand(w, loose[0]!.uid);
    for (const q of loose.slice(1, 3)) {
      stand(w, q.pos.x, q.pos.y, q.pos.z + 0.5);
      press(w, Button.INTERACT);
      expect(q.stack).toBe(true);
      expect(q.bag).toBe(true);
    }
    expect(w.state.parcels.filter((q) => q.stack).length).toBe(2);
    // Full: a third goes nowhere on the stack.
    if (loose[3]) {
      stand(w, loose[3].pos.x, loose[3].pos.y, loose[3].pos.z + 0.5);
      press(w, Button.INTERACT);
      expect(loose[3].stack).toBeFalsy();
    }
    press(w, Button.DROP);
    expect(w.state.parcels.filter((q) => q.stack).length).toBe(0);
    expect(w.state.events.some((e) => e.type === 'scatter' && e.count === 2)).toBe(true);
  });

  it('pulls a two-person parcel alone in his hands at a heavy pace; heavy parcels don\'t slow him; throws stop at 3 m', async () => {
    const k = roundPerks('bruno', [], []);
    const sofa = { defId: 'sofa', holder: 0, holder2: null, delivered: false };
    const me = { id: 0, pos: { x: 0, y: 1, z: 0 } };
    expect(movementMods(me, [{ ...me, boosting: false }], [sofa], k).speedMul).toBeGreaterThan(0.8);
    const heavy = parcelDefs.find((d) => d.traits.includes('heavy') && d.size !== 'duo')!.id;
    expect(movementMods(me, [{ ...me, boosting: false }], [{ ...sofa, defId: heavy }], k).speedMul).toBeCloseTo(k.walk);
    expect(k.canGlide).toBe(0);

    const w = await courierWorld('bruno');
    const duo = w.state.parcels.find((q) => getParcelDef(q.defId).size === 'duo') ?? (() => { const q = plainParcel(w); q.defId = 'sofa'; return q; })();
    stand(w, duo.pos.x, duo.pos.y, duo.pos.z + 0.5);
    press(w, Button.INTERACT);
    expect(duo.holder).toBe(0);
    expect(duo.cart).toBe(false);

    const w2 = await courierWorld('bruno');
    const q = plainParcel(w2);
    stand(w2, w2.level.spawn[0], 0, w2.level.spawn[2] + 12);
    w2.state.players[0]!.facing = Math.PI;
    hand(w2, q.uid);
    const at = { ...w2.state.players[0]!.pos };
    for (let i = 0; i < Math.round(1 * TICK_RATE); i++) tickAs(w2, 0, { buttons: Button.THROW });
    tickAs(w2, 0);
    wait(w2, 2);
    expect(Math.hypot(q.pos.x - at.x, q.pos.z - at.z)).toBeLessThan(4);
  });
});

describe('M18 Siri: drop-off', () => {
  it('every movement skill from the start, and no satchel', () => {
    const k = roundPerks('siri', [], []);
    for (const f of ['canGlide', 'canAirJump', 'canWallKick', 'canDash', 'canGust'] as const) expect(k[f]).toBe(1);
    expect(k.satchel).toBe(0);
    expect(roundPerks('siri', ['cloud_nine'], []).airJumps).toBe(2);
  });

  it('let go in the air above the recipient: delivered, from above, no dialogue; High Dive adds a star from 4 m', async () => {
    const w = await courierWorld('siri', { stamps: ['high_dive'] });
    const q = plainParcel(w);
    q.condition = 0.6;
    const d = doorOf(w, q.recipientId);
    teleportPlayer(w, 0, { x: d.x + d.fx * 0.8, y: d.y + 6 + CAPSULE_CENTER_Y, z: d.z + d.fz * 0.8 });
    hand(w, q.uid);
    tickAs(w, 0);
    expect(w.state.players[0]!.grounded).toBe(false);
    press(w, Button.DROP);
    expect(q.delivered).toBe(true);
    const rec = w.state.deliveries.at(-1)!;
    expect(rec.via).toBe('drop');
    expect(rec.distance!).toBeGreaterThanOrEqual(4);
    expect(rec.stars).toBe(3);
    expect(rec.flourishes).toContain('above');
    expect(w.state.players[0]!.scene).toBeNull();
  });

  it('on the ground, Drop is only a drop', async () => {
    const w = await courierWorld('siri');
    const q = plainParcel(w);
    const d = doorOf(w, q.recipientId);
    stand(w, d.x + d.fx * 1.2, d.y, d.z + d.fz * 1.2);
    hand(w, q.uid);
    press(w, Button.DROP);
    expect(q.delivered).toBe(false);
    expect(q.holder).toBeNull();
  });
});

describe('M18: challenges', () => {
  it('one a round, on a seeded day 2–4, with the courier\'s own parcel', () => {
    for (const c of COURIERS) {
      const run = runAs(c);
      expect(run.challengeDay).toBeGreaterThanOrEqual(2);
      expect(run.challengeDay).toBeLessThanOrEqual(4);
      for (let day = 1; day <= 5; day++) {
        const plan = planDay(roundPlanOptions({ ...run, day }));
        const ch = plan.surprises?.challenge;
        if (day === run.challengeDay) {
          expect(ch?.parcel).toMatchObject({ defId: CHALLENGES[c], surprise: 'challenge' });
          expect(ch!.at).toBeGreaterThanOrEqual(0.2);
          expect(ch!.at).toBeLessThanOrEqual(0.4);
        } else expect(ch).toBeUndefined();
      }
    }
  });

  it('what counts as done, for each courier', () => {
    const base = { condition: 1, distance: 0, byPet: false, onCart: false };
    expect(challengeDone('ronja', base)).toBe(true);
    expect(challengeDone('ronja', { ...base, condition: 0.8 })).toBe(false);
    expect(challengeDone('kai', { ...base, via: 'throw', distance: 13 })).toBe(true);
    expect(challengeDone('kai', { ...base, via: 'throw', distance: 7 })).toBe(false);
    expect(challengeDone('wilma', { ...base, via: 'pet' })).toBe(true);
    expect(challengeDone('wilma', base)).toBe(false);
    expect(challengeDone('bruno', base)).toBe(true);
    expect(challengeDone('bruno', { ...base, onCart: true })).toBe(false);
    expect(challengeDone('siri', { ...base, via: 'drop', distance: 5 })).toBe(true);
    expect(challengeDone('siri', { ...base, via: 'drop', distance: 2 })).toBe(false);
  });

  it('Ronja\'s registered letter, delivered without a scratch, opens an offer of her own rarer Stamps; it is never late mail', async () => {
    const run = runAs('ronja');
    run.day = run.challengeDay!;
    const w = await courierWorld('ronja', { run, keepSurprises: true });
    w.state.plan.surprises!.challenge!.at = 0.005;
    w.state.plan.surprises!.happenings = [];
    delete w.state.plan.surprises!.seal;
    wait(w, 2);
    const q = w.state.parcels.find((x) => x.surprise === 'challenge')!;
    expect(q.defId).toBe('registered_letter');
    expect(w.state.plan.parcels[q.uid]!.due).toBeUndefined();
    expect(botDeliver(w, 0, q.uid)).toBe(true);
    const ev = w.state.events.find((e) => e.type === 'challenge');
    expect(ev).toMatchObject({ done: true });
    const offer = w.state.players[0]!.drafts.at(-1)!.offers;
    expect(offer.every((id) => getStampDef(id).courier === 'ronja' && getStampDef(id).rarity !== 'common')).toBe(true);
  });
});

describe('M18: save v8', () => {
  it('a v7 run gains an empty pack and a challenge day; a v8 run keeps its pack', () => {
    const { pack: _p, challengeDay: _c, ...old } = runAs('ronja', 2);
    const m = migrate(JSON.parse(JSON.stringify({ ...freshSave(), version: 7, run: old })));
    expect(m.version).toBe(SAVE_VERSION);
    expect(m.run?.pack).toEqual([]);
    expect(m.run?.challengeDay).toBe(3);
    const w = runAs('wilma', 2);
    w.pack = ['cat', 'goat'];
    const m2 = migrate(JSON.parse(JSON.stringify({ ...freshSave(), run: { ...w, pack: ['cat', 'dragon', 'goat'], courier: 'wilma' } })));
    expect(m2.run?.pack).toEqual(['cat', 'goat']);
    expect(m2.run?.courier).toBe('wilma');
    const m3 = migrate(JSON.parse(JSON.stringify({ ...freshSave(), run: { ...w, courier: 'nobody' } })));
    expect(m3.run?.courier).toBe('ronja');
  });
});
