import { createPhysics, initPhysics, type PhysicsWorld } from './physics';
import { mulberry32 } from './rng';

export const TICK_RATE = 60;
export const TICK_DT = 1 / TICK_RATE;

export interface Vec3 { x: number; y: number; z: number }

/** Plain data the renderer reads. No engine objects. */
export interface WorldState {
  seed: number;
  tick: number;
  capsule: Vec3;
}

export interface World {
  state: WorldState;
  physics: PhysicsWorld;
  rng: () => number;
}

// InputFrame arrives in M1; the signature is in place so callers don't change.
export type Inputs = readonly unknown[];

export async function createWorld(seed: number): Promise<World> {
  await initPhysics();
  const physics = createPhysics();
  return { state: { seed, tick: 0, capsule: physics.capsulePosition() }, physics, rng: mulberry32(seed) };
}

export function update(world: World, _inputs: Inputs, dt: number = TICK_DT): void {
  world.physics.step(dt);
  world.state.tick += 1;
  world.state.capsule = world.physics.capsulePosition();
}
