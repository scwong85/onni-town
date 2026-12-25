import RAPIER from '@dimforge/rapier3d-compat';
import type { Box, Level } from './level';
import { findRamps } from './stairs';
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
  /**
   * M31 Mantle: the top of a ledge just ahead of the capsule centred at `pos`, along (dirX, dirZ) (a unit vector),
   * if it lies `min` (else MANTLE.min) to MANTLE.max above the feet and the capsule fits standing on it; otherwise null.
   */
  ledge(pos: Vec3, dirX: number, dirZ: number, min?: number): number | null;
  /** M31: the height of the ground straight below the capsule centred at `pos` (within 4 m), or null. */
  floor(pos: Vec3): number | null;
  /** M37: is there a clear line from `from` to just short of `to`? */
  clear(from: Vec3, to: Vec3): boolean;
}

/** M31 Mantle: ledge heights above the feet (below `min` the controller's autostep climbs), and how far ahead to look. */
export const MANTLE = { min: 0.35, max: 1.3, reach: 0.7 } as const;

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
      if (b.breakable) breakables.set(b.breakable, c);
    }
    world.step(); // populate the query pipeline
  };
  addBoxes(level.boxes);
  // Play test: an unseen ramp up each flight of steps, so the courier walks up instead of hopping riser by riser.
  for (const r of findRamps(level.boxes)) {
    const half = r.axis === 'x' ? r.half : [r.half[2], r.half[1], r.half[0]] as const;
    const t = r.axis === 'x' ? r.tilt : -r.tilt; // about +z, +x tips up; about +x, +z tips down
    const q = r.axis === 'x' ? { x: 0, y: 0, z: Math.sin(t / 2), w: Math.cos(t / 2) } : { x: Math.sin(t / 2), y: 0, z: 0, w: Math.cos(t / 2) };
    world.createCollider(RAPIER.ColliderDesc.cuboid(half[0], half[1], half[2]).setTranslation(...r.pos).setRotation(q));
  }
  world.step();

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
          // M32: the collider and the scene queries follow at once (a day now starts by teleporting the courier to its district).
          world.propagateModifiedBodyPositionsToColliders();
        },
        floor(pos) {
          const feet = pos.y - CAPSULE_CENTER_Y;
          const hit = world.castRay(new RAPIER.Ray({ x: pos.x, y: feet + 0.05, z: pos.z }, { x: 0, y: -1, z: 0 }), 4, true, undefined, undefined, collider);
          return hit ? feet + 0.05 - hit.timeOfImpact : null;
        },
        clear(from, to) {
          const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
          const len = Math.hypot(d.x, d.y, d.z);
          if (len <= 0.6) return true;
          const ray = new RAPIER.Ray(from, { x: d.x / len, y: d.y / len, z: d.z / len });
          return !world.castRay(ray, len - 0.6, true, undefined, undefined, collider);
        },
        ledge(pos, dirX, dirZ, min = MANTLE.min) {
          const feet = pos.y - CAPSULE_CENTER_Y;
          const x = pos.x + dirX * MANTLE.reach, z = pos.z + dirZ * MANTLE.reach;
          // Straight down from just above the highest ledge we'd climb.
          const top0 = feet + MANTLE.max + 0.05;
          const hit = world.castRay(new RAPIER.Ray({ x, y: top0, z }, { x: 0, y: -1, z: 0 }), MANTLE.max - min + 0.1, true, undefined, undefined, collider);
          if (!hit) return null;
          const top = top0 - hit.timeOfImpact;
          const rise = top - feet;
          if (rise < min || rise > MANTLE.max) return null;
          // The ray started inside something taller (a wall): not a ledge.
          if (hit.timeOfImpact < 1e-3) return null;
          // Room to stand on it, and no ceiling in the way of the climb.
          const stand = new RAPIER.Capsule(CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS * 0.9);
          const rot = { x: 0, y: 0, z: 0, w: 1 };
          if (world.intersectionWithShape({ x, y: top + CAPSULE_CENTER_Y + 0.05, z }, rot, stand, undefined, undefined, collider)) return null;
          if (world.intersectionWithShape({ x: pos.x, y: top + CAPSULE_CENTER_Y + 0.05, z: pos.z }, rot, stand, undefined, undefined, collider)) return null;
          return top;
        },
      };
    },
  };
}
