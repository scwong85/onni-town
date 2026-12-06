import * as THREE from 'three';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { ViewPlayer } from '../sim/view';
import { Animator } from './animator';
import { toon } from './toon';

const mesh = (g: THREE.BufferGeometry, color: number, parent: THREE.Object3D) => {
  const m = new THREE.Mesh(g, toon(color));
  parent.add(m);
  return m;
};

/**
 * Procedural chibi courier (head ~1/3 of height). Placeholder until a rigged KayKit model is
 * loaded: only this file and animator.ts need to change for the swap.
 */
export class Character {
  readonly group = new THREE.Group();
  private animator: Animator;
  private yaw = 0;

  constructor(coat = 0xf2a65a) {
    const model = new THREE.Group();
    model.position.y = -CAPSULE_CENTER_Y; // capsule centre -> feet
    this.group.add(model);
    const root = new THREE.Group();
    model.add(root);

    mesh(new THREE.CapsuleGeometry(0.3, 0.3, 4, 12), coat, root).position.y = 0.62;
    const head = new THREE.Group(); head.position.y = 1.32; root.add(head);
    mesh(new THREE.SphereGeometry(0.44, 20, 14), 0xffd9b8, head);
    const hair = mesh(new THREE.SphereGeometry(0.47, 20, 14), 0x4a3b5c, head);
    hair.scale.set(1, 0.85, 1); hair.position.set(0, 0.07, -0.07);
    for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.05, 8, 8), 0x1d1a24, head).position.set(sx * 0.16, -0.02, 0.4);
    mesh(new THREE.BoxGeometry(0.34, 0.3, 0.14), 0x8a5a3c, root).position.set(0.34, 0.6, -0.1);
    const footL = mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), 0x4a3b5c, model); footL.position.set(-0.14, 0.1, 0);
    const footR = mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), 0x4a3b5c, model); footR.position.set(0.14, 0.1, 0);

    const umbrella = new THREE.Group(); umbrella.position.y = 2.35; root.add(umbrella);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      toon(0xd9506a, { side: THREE.DoubleSide }),
    );
    umbrella.add(canopy);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), 0x6b4a3a, umbrella).position.y = -0.45;
    umbrella.scale.setScalar(0.001);

    this.animator = new Animator({ root, footL, footR, umbrella });
  }

  /** Idle pose for NPCs at a feet-level position. */
  placeIdle(feet: { x: number; y: number; z: number }, yaw: number, dt: number): void {
    this.group.position.set(feet.x, feet.y + CAPSULE_CENTER_Y, feet.z);
    this.group.rotation.y = yaw;
    this.animator.update('grounded', 0, dt);
  }

  /** Place at the interpolated position and animate from sim state. */
  update(p: Pick<ViewPlayer, 'facing' | 'mode' | 'vel'>, pos: { x: number; y: number; z: number }, dt: number): void {
    this.group.position.set(pos.x, pos.y, pos.z);
    let d = p.facing - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 14);
    this.group.rotation.y = this.yaw;
    this.animator.update(p.mode, Math.hypot(p.vel.x, p.vel.z), dt);
  }
}
