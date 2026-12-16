import RAPIER from '@dimforge/rapier3d-compat';
import type { Box, Level } from './level';
import type { Vec3 } from './types';

export const CAPSULE_HALF_HEIGHT = 0.5;
export const CAPSULE_RADIUS = 0.4;
/** Distance from the capsule centre to the feet. */
export const CAPSULE_CENTER_Y = CAPSULE_HALF_HEIGHT + CAPSULE_RADIUS;

export interface PlayerBody {
  /** Compute a collision-corrected movement for a desired displacement. Applied on the next step(). */
  move(desired: Vec3): { movement: Vec3; grounded: boolean };
  teleport(p: Vec3): void;
  remove(): void;
}

export interface PhysicsWorld {
  step(dt: number): void;
  addPlayer(spawn: Vec3): PlayerBody;
  /** Extra static colliders (the day's weather and event). */
  addBoxes(boxes: readonly Box[]): void;
  /** M22: switch a breakable box's collider off (broken) or back on. Unknown ids are ignored. */
  setBroken(id: string, broken: boolean): void;
}

let ready: Promise<void> | null = null;
export function initPhysics(): Promise<void> {
  return (ready ??= RAPIER.init());
}

/** Requires initPhysics() to have resolved. Gravity is applied by the sim, not Rapier. */
export function createPhysics(level: Level): PhysicsWorld {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const breakables = new Map<string, RAPIER.Collider>();
  const addBoxes = (boxes: readonly Box[]) => {
    for (const b of boxes) {
      if (b.visual) continue;
      const c = world.createCollider(
        RAPIER.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2).setTranslation(...b.pos),
      );
      if (b.breakable ?? b.gate) breakables.set((b.breakable ?? b.gate)!, c);
    }
    world.step(); // populate the query pipeline
  };
  addBoxes(level.boxes);

  return {
    addBoxes,
    setBroken(id, broken) {
      const c = breakables.get(id);
      if (c && c.isEnabled() === broken) { c.setEnabled(!broken); world.step(); }
    },
    step(dt) {
      world.timestep = dt;
      world.step();
    },
    addPlayer(spawn) {
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y, spawn.z),
      );
      const collider = world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS), body);
      const controller = world.createCharacterController(0.02);
      controller.setUp({ x: 0, y: 1, z: 0 });
      controller.enableAutostep(0.3, 0.1, false);
      controller.enableSnapToGround(0.3);
      controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
      controller.setSlideEnabled(true);
      return {
        remove() {
          world.removeCharacterController(controller);
          world.removeRigidBody(body);
        },
        move(desired) {
          controller.computeColliderMovement(collider, desired);
          const m = controller.computedMovement();
          const t = body.translation();
          body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z });
          return { movement: { x: m.x, y: m.y, z: m.z }, grounded: controller.computedGrounded() };
        },
        teleport(p) {
          body.setTranslation(p, true);
          body.setNextKinematicTranslation(p);
        },
      };
    },
  };
}
