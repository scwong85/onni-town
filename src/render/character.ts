import * as THREE from 'three';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { ViewPlayer } from '../sim/view';
import { Animator } from './animator';
import type { Assets } from './assets';
import type { Kit } from './kit';

export interface Outfit {
  coat?: string; scarf?: string; hair?: string; trim?: string;
  /** Cosmetics: satchel leather, umbrella panels, a hat (cosmetic id + colours). */
  satchel?: string; umbrellaA?: string; umbrellaB?: string; hat?: { id: string; colors: string[] };
}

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
    if (outfit.satchel) overrides.leather = outfit.satchel;
    if (outfit.umbrellaA) overrides.umbrella_a = outfit.umbrellaA;
    if (outfit.umbrellaB) overrides.umbrella_b = outfit.umbrellaB;
    kit.skin(model, overrides, 1);
    this.group.add(model);
    const n = (name: string) => model.getObjectByName(name)!;
    if (outfit.hat) n('Head').add(makeHat(kit, outfit.hat.id, outfit.hat.colors));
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

/** A small hat on top of the head (Head-local: y up, the hair top is about 0.5 above the head centre). */
function makeHat(kit: Kit, id: string, colors: string[]): THREE.Object3D {
  const g = new THREE.Group();
  const [a = '#d9506a', b = '#fff1dc'] = colors;
  const add = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(1)));
    g.add(m);
    return m;
  };
  if (id === 'hat_beanie') {
    add(new THREE.SphereGeometry(0.47, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.02, 0.85, 1.02), a, 0, 0.18, -0.04);
    add(new THREE.CylinderGeometry(0.49, 0.49, 0.12, 18), b, 0, 0.2, -0.04);
    add(new THREE.SphereGeometry(0.12, 10, 8), b, 0, 0.64, -0.04);
  } else if (id === 'hat_beret') {
    const m = add(new THREE.CylinderGeometry(0.42, 0.4, 0.1, 18), a, 0.05, 0.5, -0.02);
    m.rotation.z = -0.25;
    add(new THREE.SphereGeometry(0.04, 6, 4), a, 0.1, 0.57, -0.02);
  } else if (id === 'hat_sailor') {
    add(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 18), a, 0, 0.5, -0.04);
    add(new THREE.CylinderGeometry(0.405, 0.405, 0.06, 18), b, 0, 0.43, -0.04);
  } else {
    const ring = add(new THREE.TorusGeometry(0.4, 0.05, 6, 20), a, 0, 0.42, -0.04);
    ring.rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) {
      const t = (i / 7) * Math.PI * 2;
      add(new THREE.SphereGeometry(0.075, 8, 6), i % 2 ? b : '#ffd166', Math.cos(t) * 0.4, 0.45, Math.sin(t) * 0.4 - 0.04);
    }
  }
  return g;
}
