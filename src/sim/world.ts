import { TICK_DT, TICK_RATE } from './constants';
import { getNpcDef, reactionLines } from './content';
import { dayFraction, GOLDEN_FRACTION, hasEnded, isGoldenHour, TEST_DAY_SECONDS, type DayState } from './day';
import { Button, emptyInput, isDown, type InputFrame } from './input';
import { level } from './level';
import { applyLanding, findInteraction, heldParcel, rewardsFor, scoreDelivery, spawnParcels, type ParcelState } from './parcels';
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

export interface WorldOptions { dayLength?: number }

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
    state: { tick: 0, day, players, parcels: spawnParcels(rng, level), deliveries: [], events: [] },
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
    p.buttonsPrev = raw.buttons;

    const locked = !playing || p.scene !== null;
    updatePlayer(p, locked ? emptyInput(s.tick) : raw, dt, world.bodies[i]!);
    if (!playing) return;

    const held = heldParcel(s.parcels, p.id);
    if (held && p.landed > 0) applyLanding(held, p.landed);

    if (p.scene) {
      if (interact) {
        p.scene.line += 1;
        if (p.scene.line >= p.scene.lineCount) p.scene = null;
      }
    } else if (interact) {
      const act = findInteraction(s.parcels, level, p);
      if (act?.kind === 'pickup') {
        act.parcel.holder = p.id;
        s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: act.parcel.uid });
      } else if (act?.kind === 'deliver') deliver(s, p, act.parcel, act.npcId);
    } else if (drop && held) {
      held.holder = null;
      held.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z };
      s.events.push({ tick: s.tick, type: 'drop', playerId: p.id, parcelUid: held.uid });
    }

    const carried = heldParcel(s.parcels, p.id);
    if (carried) carried.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z };
  });

  world.physics.step(dt);
  s.tick += 1;
  advanceClock(s);
}

function deliver(s: WorldState, p: PlayerState, parcel: ParcelState, npcId: string): void {
  const golden = isGoldenHour(dayFraction(s.tick, s.day.dayLength));
  const stars = scoreDelivery({ condition: parcel.condition, onTime: true });
  const { warmth, tip } = rewardsFor(stars, golden);
  parcel.holder = null;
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
  if (held) { held.holder = null; held.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z }; }
  world.bodies[id]!.remove();
  p.active = false;
  p.scene = null;
}
