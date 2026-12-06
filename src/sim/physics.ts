import RAPIER from '@dimforge/rapier3d-compat';

export const CAPSULE_HALF_HEIGHT = 0.5;
export const CAPSULE_RADIUS = 0.4;
export const GROUND_HALF_EXTENT = 50;

export interface PhysicsWorld {
  step(dt: number): void;
  capsulePosition(): { x: number; y: number; z: number };
}

let ready: Promise<void> | null = null;
export function initPhysics(): Promise<void> {
  return (ready ??= RAPIER.init());
}

/** Requires initPhysics() to have resolved. */
export function createPhysics(startY = 5): PhysicsWorld {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(GROUND_HALF_EXTENT, 0.5, GROUND_HALF_EXTENT).setTranslation(0, -0.5, 0),
  );
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, startY, 0));
  world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS), body);
  return {
    step(dt) {
      world.timestep = dt;
      world.step();
    },
    capsulePosition() {
      const t = body.translation();
      return { x: t.x, y: t.y, z: t.z };
    },
  };
}
