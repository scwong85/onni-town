import { TICK_DT, TICK_RATE } from './constants';
import { getNpcDef, getParcelDef, reactionLines } from './content';
import { dayFraction, GOLDEN_FRACTION, hasEnded, isGoldenHour, TEST_DAY_SECONDS, type DayState } from './day';
import { Button, emptyInput, isDown, type InputFrame } from './input';
import { level, VOID_Y } from './level';
import { CARRY, isDuo, isThrowable, movementMods } from './carry';
import { aimThrow, stepFlight, THROW } from './flight';
import {
  applyLanding, carryPoint, driftTemperature, findInteraction, heldParcel, resetParcel, rewardsFor, scoreDelivery, spawnParcels,
  temperatureQuality, type ParcelState,
} from './parcels';
import { createPhysics, initPhysics, type PhysicsWorld, type PlayerBody, CAPSULE_CENTER_Y } from './physics';
import { createPlayer, updatePlayer, type PlayerState } from './players';
import { mulberry32 } from './rng';
import type { Vec3 } from './types';
import type { ViewState } from './view';

export { TICK_DT, TICK_RATE };
export type { Vec3 };

export interface DeliveryRecord {
  parcelUid: number; npcId: string; stars: number; warmth: number; tip: number; golden: boolean; tick: number;
}

export type WorldEvent =
  | { tick: number; type: 'pickup'; playerId: number; parcelUid: number }
  | { tick: number; type: 'drop'; playerId: number; parcelUid: number }
  | { tick: number; type: 'throw'; playerId: number; parcelUid: number }
  | { tick: number; type: 'catch'; playerId: number; parcelUid: number }
  | { tick: number; type: 'splash'; parcelUid: number }
  | { tick: number; type: 'delivered'; playerId: number; record: DeliveryRecord }
  | { tick: number; type: 'goldenHour' }
  | { tick: number; type: 'sunset' };

/** Plain data the renderer and UI read. No engine objects. Events are append-only. */
export interface WorldState {
  tick: number;
  day: DayState;
  players: PlayerState[];
  parcels: ParcelState[];
  deliveries: DeliveryRecord[];
  events: WorldEvent[];
}

export interface World {
  state: WorldState;
  physics: PhysicsWorld;
  bodies: PlayerBody[];
  rng: () => number;
}

export interface WorldOptions { dayLength?: number; parcels?: readonly string[] }

export async function createWorld(seed: number, playerCount = 1, opts: WorldOptions = {}): Promise<World> {
  await initPhysics();
  const physics = createPhysics(level);
  const rng = mulberry32(seed);
  const bodies: PlayerBody[] = [];
  const players: PlayerState[] = [];
  for (let i = 0; i < playerCount; i++) {
    const spawn = spawnFor(i);
    bodies.push(physics.addPlayer(spawn));
    players.push(createPlayer(i, spawn));
  }
  const day: DayState = { seed, dayLength: opts.dayLength ?? TEST_DAY_SECONDS, phase: 'playing', goldenAnnounced: false };
  return {
    state: { tick: 0, day, players, parcels: spawnParcels(rng, level, opts.parcels), deliveries: [], events: [] },
    physics, bodies, rng,
  };
}

/** Inputs are indexed by player id; a missing entry means no input. */
export function update(world: World, inputs: readonly (InputFrame | undefined)[], dt: number = TICK_DT): void {
  const s = world.state;
  const playing = s.day.phase === 'playing';

  s.players.forEach((p, i) => {
    if (!p.active) return;
    const raw = inputs[i] ?? emptyInput(s.tick);
    const edge = (bit: number) => isDown(raw, bit) && (p.buttonsPrev & bit) === 0;
    const interact = edge(Button.INTERACT);
    const drop = edge(Button.DROP);
    const throwHeld = isDown(raw, Button.THROW);
    const throwReleased = p.throwPrev && !throwHeld;
    p.throwPrev = throwHeld;
    p.buttonsPrev = raw.buttons;
    p.interactBuf = interact ? CATCH_BUFFER : Math.max(0, p.interactBuf - dt);

    const locked = !playing || p.scene !== null;
    const active = s.players.filter((q) => q.active);
    const mods = movementMods(p, active, s.parcels);
    updatePlayer(p, locked ? emptyInput(s.tick) : raw, dt, world.bodies[i]!, mods);
    if (p.pos.y < VOID_Y) respawn(world, p);
    if (!playing) return;

    const held = heldParcel(s.parcels, p.id);
    if (held && p.landed > 0) applyLanding(held, p.landed);

    // Throw: charge while THROW is held, throw on release.
    const throwable = held && isThrowable(held.defId);
    if (throwable && throwHeld) p.throwCharge = Math.min(1, p.throwCharge + dt / THROW.chargeTime);
    if (throwable && throwReleased && !p.scene) throwParcel(s, p, held);
    if (!throwHeld || !throwable) p.throwCharge = 0;

    const act = p.scene ? null : findInteraction(s.parcels, level, p, active);
    if (p.scene) {
      if (interact) {
        p.scene.line += 1;
        if (p.scene.line >= p.scene.lineCount) p.scene = null;
      }
    } else if (act?.kind === 'catch' && p.interactBuf > 0 && !(act.parcel.thrownBy === p.id && s.tick - act.parcel.thrownTick < THROW.selfCatchDelay)) {
      act.parcel.flying = false;
      act.parcel.vel = { x: 0, y: 0, z: 0 };
      act.parcel.holder = p.id;
      p.interactBuf = 0;
      s.events.push({ tick: s.tick, type: 'catch', playerId: p.id, parcelUid: act.parcel.uid });
    } else if (interact && act) {
      if (act.kind === 'pickup') {
        act.parcel.holder = p.id;
        s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: act.parcel.uid });
      } else if (act.kind === 'join') {
        act.parcel.holder2 = p.id;
        s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: act.parcel.uid });
      } else if (act.kind === 'deliver') deliver(s, p, act.parcel, act.npcId, active);
    } else if (drop && held) {
      release(s, held, p.id, active);
    }

    // Boost: stand still holding Interact with nothing else to do.
    const still = Math.hypot(p.vel.x, p.vel.z) < 0.6;
    const idleHold = isDown(raw, Button.INTERACT) && !p.scene && !heldParcel(s.parcels, p.id) && !act && still && p.grounded;
    p.boostHold = idleHold ? p.boostHold + dt : 0;
    p.boosting = p.boostHold >= CARRY.boostHold;
  });

  for (const parcel of s.parcels) {
    if (parcel.delivered) continue;
    driftTemperature(parcel, dt);
    if (parcel.flying) {
      const r = stepFlight(parcel, level, dt);
      if (r === 'landed') landUncaught(parcel);
      else if (r === 'lost') { resetParcel(parcel, level, THROW.lostDamage); s.events.push({ tick: s.tick, type: 'splash', parcelUid: parcel.uid }); }
    } else if (parcel.holder !== null || parcel.holder2 !== null) {
      const at = carryPoint(parcel, s.players);
      if (at) parcel.pos = at;
    }
  }

  world.physics.step(dt);
  s.tick += 1;
  advanceClock(s);
}

const CATCH_BUFFER = 0.25;

const feetOf = (p: PlayerState): Vec3 => ({ x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z });

function landUncaught(parcel: ParcelState): void {
  parcel.flying = false;
  if (getParcelDef(parcel.defId).traits.includes('fragile')) parcel.condition = Math.max(0, parcel.condition - THROW.landingDamage);
}

function throwParcel(s: WorldState, p: PlayerState, parcel: ParcelState): void {
  const others = s.players.filter((q) => q.active && q.id !== p.id).map((q) => ({ id: q.id, pos: q.pos, vel: q.vel }));
  const v = aimThrow(p, p.throwCharge, others);
  parcel.holder = null;
  parcel.flying = true;
  parcel.vel = v;
  parcel.thrownBy = p.id;
  parcel.thrownTick = s.tick;
  parcel.pos = { x: p.pos.x + Math.sin(p.facing) * 0.6, y: p.pos.y + 0.1, z: p.pos.z + Math.cos(p.facing) * 0.6 };
  s.events.push({ tick: s.tick, type: 'throw', playerId: p.id, parcelUid: parcel.uid });
}

/** Let go of a parcel (both ends of a two-person parcel). It lands where it was carried. */
function release(s: WorldState, parcel: ParcelState, playerId: number, active: readonly PlayerState[]): void {
  const at = carryPoint(parcel, active) ?? feetOf(s.players[playerId]!);
  parcel.holder = null;
  parcel.holder2 = null;
  parcel.pos = at;
  s.events.push({ tick: s.tick, type: 'drop', playerId, parcelUid: parcel.uid });
}

/** A courier fell into the canal: back to the spawn point; whatever they held returns to its spawn. */
function respawn(world: World, p: PlayerState): void {
  const held = heldParcel(world.state.parcels, p.id);
  if (held) { resetParcel(held, level, THROW.lostDamage); world.state.events.push({ tick: world.state.tick, type: 'splash', parcelUid: held.uid }); }
  teleportPlayer(world, p.id, spawnFor(p.id));
}

function deliver(s: WorldState, p: PlayerState, parcel: ParcelState, npcId: string, active: readonly PlayerState[]): void {
  const golden = isGoldenHour(dayFraction(s.tick, s.day.dayLength));
  const stars = scoreDelivery({ condition: parcel.condition, temperatureQuality: temperatureQuality(parcel.defId, parcel.temperature), onTime: true });
  const { warmth, tip } = rewardsFor(stars, golden);
  parcel.holder = null;
  parcel.holder2 = null;
  parcel.delivered = true;
  const record: DeliveryRecord = { parcelUid: parcel.uid, npcId, stars, warmth, tip, golden, tick: s.tick };
  s.deliveries.push(record);
  s.events.push({ tick: s.tick, type: 'delivered', playerId: p.id, record });
  p.scene = { npcId, stars, line: 0, lineCount: Math.max(1, reactionLines(getNpcDef(npcId), stars).length) };
}

function advanceClock(s: WorldState): void {
  if (s.day.phase !== 'playing') return;
  const f = dayFraction(s.tick, s.day.dayLength);
  if (!s.day.goldenAnnounced && f >= 1 - GOLDEN_FRACTION) {
    s.day.goldenAnnounced = true;
    s.events.push({ tick: s.tick, type: 'goldenHour' });
  }
  if (hasEnded(f)) {
    s.day.phase = 'ended';
    s.players.forEach((p) => { p.scene = null; });
    s.events.push({ tick: s.tick, type: 'sunset' });
  }
}

export interface DayResults {
  deliveredCount: number; stars: number; warmth: number; tips: number; lateMail: number;
}

export function dayResults(s: Pick<ViewState, 'deliveries' | 'parcels'>): DayResults {
  return {
    deliveredCount: s.deliveries.length,
    stars: s.deliveries.reduce((a, d) => a + d.stars, 0),
    warmth: s.deliveries.reduce((a, d) => a + d.warmth, 0),
    tips: s.deliveries.reduce((a, d) => a + d.tip, 0),
    lateMail: s.parcels.filter((p) => !p.delivered).length,
  };
}

export function teleportPlayer(world: World, id: number, pos: Vec3): void {
  const p = world.state.players[id]!;
  p.pos = { ...pos };
  p.vel = { x: 0, y: 0, z: 0 };
  world.bodies[id]!.teleport(pos);
}

export const MAX_PLAYERS = 4;

const spawnFor = (i: number): Vec3 => ({ x: level.spawn[0] + i * 1.5, y: level.spawn[1], z: level.spawn[2] });

/** Add a player in the first free slot (ids stay within 0..MAX_PLAYERS-1). Returns the id, or -1 if full. */
export function addPlayer(world: World, name?: string): number {
  const s = world.state;
  let id = s.players.findIndex((p) => !p.active);
  if (id === -1) {
    if (s.players.length >= MAX_PLAYERS) return -1;
    id = s.players.length;
  }
  const spawn = spawnFor(id);
  world.bodies[id] = world.physics.addPlayer(spawn);
  s.players[id] = createPlayer(id, spawn, name);
  return id;
}

/** Remove a player: any parcel they carried drops where they stood. */
export function removePlayer(world: World, id: number): void {
  const p = world.state.players[id];
  if (!p || !p.active) return;
  const held = heldParcel(world.state.parcels, id);
  if (held) { held.holder = null; held.holder2 = null; held.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z }; }
  world.bodies[id]!.remove();
  p.active = false;
  p.scene = null;
}

/** Choose the day's parcels (before the first tick). */
export function setParcels(world: World, ids: readonly string[]): void {
  world.state.parcels = spawnParcels(world.rng, level, ids);
}
