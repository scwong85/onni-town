import { emptyInput, type InputFrame } from './input';
import { level } from './level';
import { createPhysics, initPhysics, type PhysicsWorld, type PlayerBody } from './physics';
import { createPlayer, updatePlayer, type PlayerState } from './players';
import { mulberry32 } from './rng';
import type { Vec3 } from './types';

export type { Vec3 };

export const TICK_RATE = 60;
export const TICK_DT = 1 / TICK_RATE;

/** Plain data the renderer reads. No engine objects. */
export interface WorldState {
  seed: number;
  tick: number;
  players: PlayerState[];
}

export interface World {
  state: WorldState;
  physics: PhysicsWorld;
  bodies: PlayerBody[];
  rng: () => number;
}

export async function createWorld(seed: number, playerCount = 1): Promise<World> {
  await initPhysics();
  const physics = createPhysics(level);
  const bodies: PlayerBody[] = [];
  const players: PlayerState[] = [];
  for (let i = 0; i < playerCount; i++) {
    const spawn = { x: level.spawn[0] + i * 1.5, y: level.spawn[1], z: level.spawn[2] };
    bodies.push(physics.addPlayer(spawn));
    players.push(createPlayer(i, spawn));
  }
  return { state: { seed, tick: 0, players }, physics, bodies, rng: mulberry32(seed) };
}

/** Inputs are indexed by player id; a missing entry means no input. */
export function update(world: World, inputs: readonly (InputFrame | undefined)[], dt: number = TICK_DT): void {
  const tick = world.state.tick;
  world.state.players.forEach((p, i) => {
    updatePlayer(p, inputs[i] ?? emptyInput(tick), dt, world.bodies[i]!);
  });
  world.physics.step(dt);
  world.state.tick += 1;
}

export function teleportPlayer(world: World, id: number, pos: Vec3): void {
  const p = world.state.players[id]!;
  p.pos = { ...pos };
  p.vel = { x: 0, y: 0, z: 0 };
  world.bodies[id]!.teleport(pos);
}
