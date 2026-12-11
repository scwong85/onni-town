/**
 * M23a PR 2 (docs/plans/M23a-subclasses-kai-siri.md, section 3): Kai's subclasses. Sharpshooter aims (a pulse whose
 * top is a Perfect), can't throw on the run, and at rank III gets In the Zone; Strongarm juggles 3 parcels, Throw picks the
 * one whose recipient is ahead and lobs it into their arms, throws reach 6 m, and Air Mail in quick succession streaks.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions, settleDay, type DayOutcome } from '../src/sim/round';
import { roundPerks, stampDefs } from '../src/sim/stamps';
import { AIM, aimPulse, createWorld, jugglePick, lobTo, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../src/net/protocol';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const ofStyle = (id: 'a' | 'b') => stampDefs.filter((d) => d.courier === 'kai' && d.style === id && !d.innate && !d.skill).map((d) => d.id);
const STRONG = ['kai_sub_b', 'quick_release', 'catchers_mitt', 'soft_hands'];
const wait = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) tickAs(w, 0); };

async function kaiWorld(stamps: string[]): Promise<World> {
  const run = { ...newRun(11, { goodwill: true, slots: true }, 'kai'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'kai', stamps, skills: [], gear: [] });
  w.state.players[0]!.drafts = [];
  return w;
}
/** Put a townsperson's home on the open square, `dx`/`dz` metres from the spawn. */
const placeAt = (w: World, npcId: string, dx: number, dz: number) => {
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === npcId ? { ...n, pos: [x + dx, 0, z + dz] as [number, number, number], yaw: 0 } : n)) };
};
/** Stand at the spawn, facing -z (toward smaller z) unless told. */
const stand = (w: World, facing = Math.PI) => {
  const [x, , z] = w.level.spawn;
  teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z }); w.state.players[0]!.facing = facing; tickAs(w, 0); tickAs(w, 0);
};
const light = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && !d.traits.some((t) => ['heavy', 'fragile', 'secret', 'alive', 'hot', 'cold'].includes(t)); };
/** `n` light parcels for different townsfolk, taken out of the day's mail. */
const parcels = (w: World, n: number) => {
  const def = parcelDefs.find((d) => light(d.id))!.id;
  const seen = new Set<string>();
  const out = w.state.parcels.filter((q) => !q.delivered && getParcelDef(q.defId).size !== 'duo' && !seen.has(q.recipientId) && seen.add(q.recipientId)).slice(0, n);
  for (const q of out) { q.defId = def; q.withSender = false; q.condition = 1; q.temperature = 0.5; }
  return out;
};
const inHands = (q: { holder: number | null }) => { q.holder = 0; };
const onJuggle = (w: World, q: { bag?: boolean; stack?: boolean; petOf?: number; takenAt?: number }) => { q.bag = true; q.stack = true; q.petOf = 0; q.takenAt = w.state.tick; };
const tap = (w: World) => { tickAs(w, 0, { buttons: Button.THROW }); tickAs(w, 0); };

describe('M23a Strongarm: Juggle', () => {
  it('rank I brings the juggle (3 parcels), the 6 m cap and the restriction', () => {
    const k = roundPerks('kai', STRONG, []);
    expect([k.juggle, k.stack, k.throwCap]).toEqual([1, 2, 6]);
    expect(roundPerks('kai', STRONG.slice(1), []).juggle).toBe(0); // a generalist
  });

  it('Throw picks the parcel whose recipient is ahead, lobs it into their arms, and the next one comes to hand', async () => {
    const w = await kaiWorld(STRONG);
    const [a, b, c] = parcels(w, 3);
    placeAt(w, a!.recipientId, 0, 4); // behind him
    placeAt(w, b!.recipientId, 1, -4); // ahead, a little to the side
    placeAt(w, c!.recipientId, 0, -20); // ahead, too far
    stand(w);
    inHands(a!); onJuggle(w, b!); onJuggle(w, c!);
    const p = w.state.players[0]!;
    expect(jugglePick(w.state, p, (id) => w.state.parcels.length ? { x: w.level.npcs.find((n) => n.id === id)!.pos[0], y: 0, z: w.level.npcs.find((n) => n.id === id)!.pos[2] } : { x: 0, y: 0, z: 0 })?.parcel).toBe(b);
    tap(w);
    expect(b!.flying).toBe(true);
    wait(w, 1.5);
    expect(b!.delivered).toBe(true);
    expect(w.state.deliveries.at(-1)?.via).toBe('throw');
    expect([a!.holder, c!.stack]).toEqual([0, true]); // the rest still juggled
    // Nobody ahead now: Throw sends nothing by itself (a charged throw would go along his facing as ever).
    p.facing = 0; // turn to face the one behind him
    tap(w);
    wait(w, 1.5);
    expect(a!.delivered).toBe(true);
    wait(w, 0.1);
    expect(c!.holder).toBe(0); // off the juggle into his hands
  });

  it('No-look Pass finds a recipient behind him', async () => {
    const w = await kaiWorld([...STRONG, 'no_look_pass']);
    const [a] = parcels(w, 1);
    placeAt(w, a!.recipientId, 0, 4);
    stand(w);
    inHands(a!);
    tap(w);
    wait(w, 1.5);
    expect(a!.delivered).toBe(true);
  });

  it('with full hands, a pickup goes on the juggle (before the satchel)', async () => {
    const w = await kaiWorld(STRONG);
    const [a, b] = parcels(w, 2);
    placeAt(w, a!.recipientId, 0, 30); placeAt(w, b!.recipientId, 0, 32);
    stand(w);
    inHands(a!);
    const p = w.state.players[0]!;
    b!.holder = null; b!.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z - 0.5 };
    tickAs(w, 0, { buttons: Button.INTERACT }); tickAs(w, 0);
    expect([b!.stack, b!.petOf, a!.holder]).toEqual([true, 0, 0]);
  });

  it('a lob from 5 m lands in the arms', () => {
    const from = { x: 0, y: 1.1, z: 0 }, to = { x: 0, y: 1.2, z: -5 };
    const v = lobTo(from, to);
    const pos = { ...from }, vel = { ...v };
    let closest = Infinity;
    for (let i = 0; i < 3 * TICK_RATE; i++) {
      vel.y -= 22 / TICK_RATE;
      pos.x += vel.x / TICK_RATE; pos.y += vel.y / TICK_RATE; pos.z += vel.z / TICK_RATE;
      closest = Math.min(closest, Math.hypot(pos.x - to.x, pos.y - to.y, pos.z - to.z));
    }
    expect(closest).toBeLessThan(0.3);
  });

  it('rank II: Air Mail in quick succession streaks (+tip, every 3rd +1 star); rank III heals once a day', async () => {
    const book = ['kai_sub_b', ...ofStyle('b').slice(0, 7)];
    const w = await kaiWorld(book);
    const qs = parcels(w, 3);
    qs.forEach((q, i) => placeAt(w, q.recipientId, i - 1, -4));
    stand(w);
    inHands(qs[0]!); onJuggle(w, qs[1]!); onJuggle(w, qs[2]!);
    for (let i = 0; i < 3; i++) { tap(w); wait(w, 0.9); }
    expect(qs.every((q) => q.delivered)).toBe(true);
    const mine = w.state.deliveries.slice(-3);
    expect(mine.map((d) => d.juggle)).toEqual([undefined, 2, 3]);
    expect(mine[1]!.tip).toBeGreaterThan(mine[0]!.tip);
    expect(w.state.players[0]!.perks.streakHeal).toBe(1);
    const run = { ...newRun(11, { goodwill: true, slots: true }, 'kai'), day: 2, stamps: book };
    run.goodwill = 5;
    const o: DayOutcome = { warmth: 0, coins: 0, broken: 0, threeStars: 0, leftover: [], bestJuggle: 5 };
    const before = run.goodwill;
    const sum = settleDay(run, o);
    expect(run.goodwill - before - sum.goodwill).toBe(1);
  });
});

describe('M23a Sharpshooter: Aim', () => {
  const SHARP = ['kai_sub_a', ...ofStyle('a').slice(0, 3)];
  it('the pulse rises to full and falls back every 0.8 s', () => {
    expect(aimPulse(0)).toBe(0);
    expect(aimPulse(Math.round(0.4 * TICK_RATE))).toBeCloseTo(1, 1);
    expect(aimPulse(Math.round(0.8 * TICK_RATE))).toBeCloseTo(0, 1);
  });

  /** Hold Throw standing still until the pulse is at `want` (rising: false = any), then let go. */
  const aimAndRelease = (w: World, test: (charge: number) => boolean) => {
    const p = w.state.players[0]!;
    for (let i = 0; i < 3 * TICK_RATE; i++) {
      tickAs(w, 0, { buttons: Button.THROW });
      if (p.aimStart >= 0 && test(p.throwCharge)) break;
    }
    expect(p.aimStart).toBeGreaterThanOrEqual(0);
    tickAs(w, 0);
  };

  it('a Perfect release (top of the pulse) adds a star; a weak one does not', async () => {
    const stars: number[] = [];
    for (const perfect of [false, true]) {
      const w = await kaiWorld(SHARP);
      const [a] = parcels(w, 1);
      a!.condition = 0.55; // a battered parcel: fewer than 3 stars by itself
      placeAt(w, a!.recipientId, 0, -6);
      stand(w);
      inHands(a!);
      aimAndRelease(w, (c) => (perfect ? c >= AIM.perfect : c > 0.3 && c < 0.6));
      expect(a!.perfect ?? false).toBe(perfect);
      wait(w, 2);
      expect(a!.delivered).toBe(true);
      stars.push(w.state.deliveries.at(-1)!.stars);
    }
    expect(stars[1]).toBe(stars[0]! + 1);
  });

  it('rank III In the Zone: after a Perfect Long shot, his next throw is a Perfect however late or loose', async () => {
    const w = await kaiWorld(['kai_sub_a', ...ofStyle('a').slice(0, 7)]);
    expect(w.state.players[0]!.perks.inTheZone).toBe(1);
    const [a, b, c] = parcels(w, 3);
    // Along +z: the square is open that way.
    placeAt(w, a!.recipientId, 0, 9);
    placeAt(w, b!.recipientId, 0, 9.5);
    placeAt(w, c!.recipientId, 0, 10);
    stand(w, 0);
    inHands(a!);
    aimAndRelease(w, (x) => x >= AIM.perfect);
    wait(w, 2);
    expect(a!.delivered).toBe(true);
    const p = w.state.players[0]!;
    expect(p.inZone).toBe(true);
    // No time limit: much later, a loose release is still a Perfect, and spends it.
    wait(w, 30);
    expect(p.inZone).toBe(true);
    inHands(b!);
    aimAndRelease(w, (x) => x > 0.1 && x < 0.5);
    expect(b!.perfect).toBe(true);
    expect(p.inZone).toBe(false);
    // b lands as a Perfect Long shot, but one In the Zone gave: it doesn't arm it again, so c is an ordinary throw.
    wait(w, 2);
    expect(b!.delivered).toBe(true);
    expect(p.inZone).toBe(false);
    inHands(c!);
    aimAndRelease(w, (x) => x > 0.1 && x < 0.5);
    expect(c!.perfect ?? false).toBe(false);
  });
});

describe('M23a protocol: aim, streak, In the Zone and the juggle stack', () => {
  it('round-trips', () => {
    const snap: Snapshot = {
      tick: 5, day: 1, ended: false, pets: [],
      players: [{ id: 0, ack: 0, pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'grounded', grounded: true, jumpHeldPrev: false, coyote: 0, jumpBuffer: 0, scene: null, boosting: false, throwCharge: 0.5, airJumpUsed: false, wallTime: 0, wallNx: 0, wallNz: 1, dashTime: 0, dashUsed: false, dashHeldPrev: false, aiming: true, streak: 4, zone: true }],
      parcels: [{ uid: 3, holder: null, holder2: null, delivered: false, flying: false, pet: false, bag: true, stack: true, petOf: 0, cart: false, withSender: false, condition: 1, temperature: 0.5, pos: { x: 0, y: 0, z: 0 } }],
    };
    const back = decodeSnapshot(encodeSnapshot(snap));
    expect([back.players[0]!.aiming, back.players[0]!.streak, back.players[0]!.zone]).toEqual([true, 4, true]);
    expect(back.parcels[0]!.stack).toBe(true);
  });
});
