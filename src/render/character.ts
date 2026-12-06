import * as THREE from 'three';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { ViewPlayer } from '../sim/view';
import { Animator } from './animator';
import type { Assets } from './assets';
import type { Kit } from './kit';

export interface Outfit { coat?: string; scarf?: string; hair?: string; trim?: string }

/**
 * Anime-style chibi courier built in Blender (tools/blender/courier.py). Only this file and animator.ts
 * know the node names (root, Head, ArmL, ArmR, FootL, FootR, Umbrella, ScarfTail).
 */
export class Character {
  readonly group = new THREE.Group();
  private animator: Animator;
  private yaw = 0;

  constructor(kit: Kit, assets: Assets, outfit: Outfit = {}) {
    const model = assets.courier.clone(true);
    model.position.set(0, -CAPSULE_CENTER_Y, 0); // capsule centre -> feet
    const overrides: Record<string, string> = {};
    if (outfit.coat) overrides.coat = outfit.coat;
    if (outfit.scarf) overrides.scarf = outfit.scarf;
    if (outfit.hair) { overrides.hair = outfit.hair; overrides.hair_light = outfit.hair; }
    if (outfit.trim) overrides.coat_trim = outfit.trim;
    kit.skin(model, overrides, 1);
    this.group.add(model);
    const n = (name: string) => model.getObjectByName(name)!;
    const umbrella = n('Umbrella');
    umbrella.scale.setScalar(0.001);
    this.animator = new Animator({
      root: n('root'), footL: n('FootL'), footR: n('FootR'), umbrella,
      armL: n('ArmL'), armR: n('ArmR'), head: n('Head'), scarf: n('ScarfTail'),
    });
  }

  /** Idle pose for NPCs at a feet-level position. */
  placeIdle(feet: { x: number; y: number; z: number }, yaw: number, dt: number): void {
    this.group.position.set(feet.x, feet.y + CAPSULE_CENTER_Y, feet.z);
    this.group.rotation.y = yaw;
    this.animator.update('grounded', 0, dt);
  }

  /** Walk-style placement for ambient villagers (feet position, yaw, speed in m/s). */
  placeWalking(feet: { x: number; y: number; z: number }, yaw: number, speed: number, dt: number): void {
    this.group.position.set(feet.x, feet.y + CAPSULE_CENTER_Y, feet.z);
    this.group.rotation.y = yaw;
    this.animator.update('grounded', speed, dt);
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
