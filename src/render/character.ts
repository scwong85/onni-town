import * as THREE from 'three';
import { activityPose, makeActivityProp, type Activity } from './activity';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { ViewPlayer } from '../sim/view';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Animator } from './animator';
import type { Assets } from './assets';
import { FACE_MESHES, HAIR_MESHES, makeFace, makeFigure, makeHair, type Face, type HairStyle } from './face';
import type { Kit } from './kit';

export interface Outfit {
  coat?: string; scarf?: string; hair?: string; trim?: string;
  /** Cosmetics: satchel leather, umbrella panels, a hat (cosmetic id + colours). */
  satchel?: string; umbrellaA?: string; umbrellaB?: string; hat?: { id: string; colors: string[] };
  skin?: string;
  /** Face extras (townsfolk): glasses, beard, moustache, goggles. */
  extras?: { id: string; color?: string }[];
  /** Body proportions: height and width multipliers (1 = the courier). */
  height?: number; build?: number;
  /** Townsfolk and passers-by: their own face, hair style and figure (see face.ts); the courier keeps the modelled ones. */
  face?: Face; hairStyle?: HairStyle; figure?: 'f' | 'm';
  /** Skirt colour (figure 'f'). */
  skirt?: string;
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
    // Scale about the feet, so taller or broader townsfolk still stand on the ground.
    const body = new THREE.Group();
    body.position.set(0, -CAPSULE_CENTER_Y, 0); // capsule centre -> feet
    body.scale.set(outfit.build ?? 1, outfit.height ?? 1, outfit.build ?? 1);
    body.add(model);
    const overrides: Record<string, string> = {};
    if (outfit.coat) overrides.coat = outfit.coat;
    if (outfit.scarf) overrides.scarf = outfit.scarf;
    if (outfit.hair) { overrides.hair = outfit.hair; overrides.hair_light = outfit.hair; }
    if (outfit.trim) overrides.coat_trim = outfit.trim;
    if (outfit.skin) overrides.skin = outfit.skin;
    if (outfit.satchel) overrides.leather = outfit.satchel;
    if (outfit.umbrellaA) overrides.umbrella_a = outfit.umbrellaA;
    if (outfit.umbrellaB) overrides.umbrella_b = outfit.umbrellaB;
    kit.skin(model, overrides, 1);
    this.group.add(body);
    const n = (name: string) => model.getObjectByName(name)!;
    const hide = (names: string[]) => { for (const name of names) { const o = model.getObjectByName(name); if (o) o.visible = false; } };
    // The modelled blush read as artificial on the courier (play test 3): townsfolk opt into their own.
    hide(['Head__blush']);
    if (outfit.face) {
      hide(FACE_MESHES);
      const face = makeFace(kit, outfit.face, outfit.hair ?? '#4a3b5c', outfit.skin ?? '#ffd9c0');
      this.faces.push(face);
      n('Head').add(face);
    }
    if (outfit.hairStyle) {
      hide(HAIR_MESHES);
      n('Head').add(makeHair(kit, outfit.hairStyle, outfit.hair ?? '#4a3b5c'));
    }
    if (outfit.figure) n('root').add(makeFigure(kit, outfit.figure, outfit.coat ?? '#f2a65a', outfit.skirt));
    if (outfit.hat) n('Head').add(makeHat(kit, outfit.hat.id, outfit.hat.colors));
    for (const e of outfit.extras ?? []) n('Head').add(makeExtra(kit, e.id, e.color));
    this.rig = { armL: n('ArmL'), armR: n('ArmR'), head: n('Head'), root: n('root') };
    this.kit = kit;
    const umbrella = n('Umbrella');
    umbrella.scale.setScalar(0.001);
    this.animator = new Animator({
      root: n('root'), footL: n('FootL'), footR: n('FootR'), umbrella,
      armL: n('ArmL'), armR: n('ArmR'), head: n('Head'), scarf: n('ScarfTail'),
    });
    // Townsfolk and passers-by (they have a face of their own) are many on screen at once: bake their rigid pieces.
    if (outfit.face) this.bake(['root', 'Head', 'ArmL', 'ArmR', 'FootL', 'FootR', 'Umbrella', 'ScarfTail'].map(n));
  }

  /**
   * Merge the rigid pieces of each moving part (body, head, arms, feet, umbrella, scarf, face) into one
   * vertex-coloured mesh plus one outline: about 85 meshes per townsperson become about 16 draw calls. The face
   * stays a part of its own, so the level of detail can still hide it. Colours follow art-style changes (recolor).
   */
  private bake(parts: THREE.Object3D[]): void {
    this.group.updateWorldMatrix(true, true);
    const owners = new Set<THREE.Object3D>([...parts, ...this.faces]);
    const shown = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== this.group; p = p.parent) if (!p.visible) return false; return true; };
    type Bucket = { owner: THREE.Object3D; side: THREE.Side; hull: THREE.Material | null; shadow: boolean; geos: THREE.BufferGeometry[]; mats: THREE.MeshToonMaterial[] };
    const buckets = new Map<string, Bucket>();
    const meshes: THREE.Mesh[] = [];
    this.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4();
    for (const mesh of meshes) {
      let owner: THREE.Object3D | null = mesh.parent;
      while (owner && !owners.has(owner)) owner = owner.parent;
      const mat = mesh.material as THREE.MeshToonMaterial;
      if (!owner || Array.isArray(mesh.material) || !shown(mesh)) continue;
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.morphAttributes = {};
      g.applyMatrix4(m4.multiplyMatrices(inv.copy(owner.matrixWorld).invert(), mesh.matrixWorld));
      const hull = !!mesh.userData.hull;
      const key = `${owner.uuid}|${hull ? 'hull' : mat.side}`;
      let b = buckets.get(key);
      if (!b) { b = { owner, side: mat.side, hull: hull ? mat : null, shadow: mesh.castShadow, geos: [], mats: [] }; buckets.set(key, b); }
      b.geos.push(g);
      b.mats.push(mat);
    }
    for (const mesh of meshes) mesh.removeFromParent();
    for (const b of buckets.values()) {
      const geo = mergeGeometries(b.geos, false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, b.hull ?? this.kit.vertexMaterial(b.side));
      mesh.castShadow = b.shadow;
      mesh.receiveShadow = !b.hull;
      if (b.hull) mesh.userData.hull = true;
      else {
        geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count * 3), 3));
        this.tints.push({ attr: geo.attributes.color as THREE.BufferAttribute, spans: b.geos.map((g, k) => ({ mat: b.mats[k]!, count: g.attributes.position!.count })) });
      }
      b.owner.add(mesh);
    }
    this.recolor();
  }

  private tints: { attr: THREE.BufferAttribute; spans: { mat: THREE.MeshToonMaterial; count: number }[] }[] = [];
  private tintVersion = -1;
  /** Copy the source materials' current colours into the baked vertex colours (after an art-style change). */
  private recolor(): void {
    if (this.tintVersion === this.kit.styleVersion) return;
    this.tintVersion = this.kit.styleVersion;
    for (const t of this.tints) {
      const a = t.attr.array as Float32Array;
      let i = 0;
      for (const sp of t.spans) for (let v = 0; v < sp.count; v++, i += 3) { a[i] = sp.mat.color.r; a[i + 1] = sp.mat.color.g; a[i + 2] = sp.mat.color.b; }
      t.attr.needsUpdate = true;
    }
  }

  private rig: { armL: THREE.Object3D; armR: THREE.Object3D; head: THREE.Object3D; root: THREE.Object3D };
  private kit: Kit;
  private props = new Map<Activity, THREE.Object3D | null>();
  private act: Activity = 'idle';
  private actWeight = 0;
  private actClock = 0;
  private detail = 2;
  private hulls: THREE.Object3D[] | null = null;
  private faces: THREE.Object3D[] = [];
  /**
   * Level of detail for townsfolk and passers-by: 2 full, 1 far (no outlines, face or shadow), 0 hidden.
   * Animation is skipped while hidden.
   */
  setDetail(level: 0 | 1 | 2): void {
    if (level === this.detail) return;
    this.detail = level;
    this.group.visible = level > 0;
    if (level === 0) return;
    if (!this.hulls) {
      this.hulls = [];
      this.group.traverse((o) => { if (o.userData.hull) this.hulls!.push(o); });
    }
    for (const h of this.hulls) h.visible = level === 2;
    for (const f of this.faces) f.visible = level === 2;
    this.group.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.hull) o.castShadow = level === 2; });
  }
  get shown(): boolean { return this.detail > 0; }

  /**
   * A townsperson at their stop, busy with something (render/activity.ts): the idle animation with the arms,
   * head and lean of the activity blended over it, and its prop in the right hand.
   */
  placeActivity(feet: { x: number; y: number; z: number }, yaw: number, act: Activity, dt: number, seed: number): void {
    this.idle(feet, yaw, dt);
    if (act !== this.act) {
      this.props.get(this.act)?.removeFromParent();
      this.act = act;
      this.actWeight = 0;
    }
    if (!this.props.has(act)) this.props.set(act, makeActivityProp(this.kit, act));
    const prop = this.props.get(act);
    if (prop && !prop.parent) this.rig.armR.add(prop);
    this.actClock += dt;
    this.actWeight = Math.min(1, this.actWeight + dt * 2.5);
    this.applyPose(activityPose(act, this.actClock, seed), this.actWeight);
  }

  /** Walking or standing without an activity: put the prop away. */
  private dropActivity(): void {
    this.props.get(this.act)?.removeFromParent();
    this.actWeight = 0;
  }

  private applyPose(p: ReturnType<typeof activityPose>, w: number): void {
    const mix = (o: THREE.Object3D, x: number, z: number) => { o.rotation.x += (x - o.rotation.x) * w; o.rotation.z += (z - o.rotation.z) * w; };
    mix(this.rig.armL, p.armL[0], p.armL[1]);
    mix(this.rig.armR, p.armR[0], p.armR[1]);
    this.rig.head.rotation.x += (p.head[0] - this.rig.head.rotation.x) * w;
    this.rig.head.rotation.y = p.head[1] * w;
    this.rig.root.rotation.x += (p.lean - this.rig.root.rotation.x) * w;
  }

  /**
   * Holding a parcel just delivered to them, and reacting to it (M16, render/reactions.ts): blended by `w` over the
   * pose already placed this frame.
   */
  holdPose(pose: string, t: number, w: number): void {
    const s = Math.sin;
    let ax = -1.15, az = 0.3, lean = 0, sway = 0, hop = 0, turn = 0, back = 0;
    switch (pose) {
      case 'lift': ax = -2.7; az = 0.12; hop = t < 1.4 ? Math.max(0, s(t * 8)) * 0.16 : 0; break;
      case 'hug': ax = -1.3; az = 0.6; sway = s(t * 3) * 0.12; break;
      case 'cradle': ax = -1.0; az = 0.5; sway = s(t * 1.7) * 0.1; lean = 0.08; break;
      case 'blow': ax = -1.9; az = 0.35; lean = -0.06; break;
      case 'shiver': ax = -1.1; az = 0.55; sway = s(t * 45) * 0.04; break;
      case 'recoil': { const k = Math.min(1, t * 5) * Math.min(1, Math.max(0, 2.2 - t)); ax = -1.6 - k * 0.6; az = 0.1; lean = -0.3 * k; back = 0.35 * k; break; }
      case 'play': ax = -1.2; az = 0.3; sway = s(t * 5) * 0.08; hop = Math.abs(s(t * 5)) * 0.05; break;
      case 'peek': ax = -1.0; az = 0.4; turn = s(t * 4) * 0.6; break;
      default: break;
    }
    const mix = (o: THREE.Object3D, x: number, z: number) => { o.rotation.x += (x - o.rotation.x) * w; o.rotation.z += (z - o.rotation.z) * w; };
    mix(this.rig.armL, ax, -az);
    mix(this.rig.armR, ax, az);
    this.rig.root.rotation.x += (lean - this.rig.root.rotation.x) * w;
    this.rig.root.rotation.z = sway * w;
    this.rig.head.rotation.y += (turn - this.rig.head.rotation.y) * w;
    this.group.position.y += hop * w;
    if (back) { this.group.position.x -= Math.sin(this.group.rotation.y) * back * w; this.group.position.z -= Math.cos(this.group.rotation.y) * back * w; }
  }

  /** Idle pose for NPCs at a feet-level position. */
  placeIdle(feet: { x: number; y: number; z: number }, yaw: number, dt: number): void {
    if (this.actWeight > 0) { this.dropActivity(); this.rig.head.rotation.y = 0; }
    this.idle(feet, yaw, dt);
  }

  private idle(feet: { x: number; y: number; z: number }, yaw: number, dt: number): void {
    if (this.tints.length) this.recolor();
    this.group.position.set(feet.x, feet.y + CAPSULE_CENTER_Y, feet.z);
    this.group.rotation.y = yaw;
    this.animator.update('grounded', 0, dt);
  }

  /** Walk-style placement for ambient villagers (feet position, yaw, speed in m/s). */
  placeWalking(feet: { x: number; y: number; z: number }, yaw: number, speed: number, dt: number): void {
    if (this.tints.length) this.recolor();
    this.dropActivity();
    this.rig.head.rotation.y = 0;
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
  } else if (id === 'chef') {
    add(new THREE.CylinderGeometry(0.34, 0.3, 0.42, 16), a, 0, 0.62, -0.04);
    add(new THREE.SphereGeometry(0.4, 16, 10).scale(1, 0.55, 1), a, 0, 0.88, -0.04);
  } else if (id === 'cap') {
    add(new THREE.CylinderGeometry(0.4, 0.44, 0.2, 18), a, 0, 0.48, -0.06);
    const peak = add(new THREE.BoxGeometry(0.5, 0.04, 0.3), b, 0, 0.42, 0.32);
    peak.rotation.x = 0.15;
  } else if (id === 'captain') {
    add(new THREE.CylinderGeometry(0.48, 0.42, 0.18, 18), b, 0, 0.55, -0.04);
    add(new THREE.CylinderGeometry(0.43, 0.43, 0.1, 18), a, 0, 0.44, -0.04);
    const peak = add(new THREE.BoxGeometry(0.46, 0.04, 0.26), a, 0, 0.42, 0.34);
    peak.rotation.x = 0.2;
    add(new THREE.SphereGeometry(0.06, 8, 6), '#ffd166', 0, 0.5, 0.42);
  } else if (id === 'tophat') {
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 18), a, 0, 0.78, -0.04);
    add(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 20), a, 0, 0.5, -0.04);
    add(new THREE.CylinderGeometry(0.305, 0.305, 0.1, 18), b, 0, 0.56, -0.04);
  } else if (id === 'straw') {
    add(new THREE.CylinderGeometry(0.75, 0.78, 0.05, 22), a, 0, 0.42, -0.04);
    add(new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), a, 0, 0.42, -0.04);
    add(new THREE.CylinderGeometry(0.405, 0.405, 0.08, 18), b, 0, 0.48, -0.04);
  } else if (id === 'hat_souwester') {
    // An oilskin sou'wester (M15): a round crown and a brim that dips long at the back.
    add(new THREE.SphereGeometry(0.47, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), a, 0, 0.24, -0.04);
    add(new THREE.CylinderGeometry(0.6, 0.66, 0.05, 20).scale(1, 1, 1.18), a, 0, 0.25, -0.16).rotation.x = -0.18;
    add(new THREE.CylinderGeometry(0.475, 0.475, 0.06, 18), b, 0, 0.3, -0.04);
  } else if (id === 'rainhat') {
    add(new THREE.SphereGeometry(0.47, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), a, 0, 0.22, -0.04);
    add(new THREE.CylinderGeometry(0.62, 0.7, 0.06, 20), a, 0, 0.24, -0.1);
  } else if (id === 'headscarf') {
    // tied back off the face: tilt the cap backwards so its front edge sits on the hairline
    add(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.95, 1.02), a, 0, 0.1, -0.08).rotation.x = -0.55;
    add(new THREE.SphereGeometry(0.12, 8, 6), b, 0, -0.02, -0.52);
  } else if (id === 'bun') {
    add(new THREE.SphereGeometry(0.2, 12, 8), a, 0, 0.5, -0.24);
    add(new THREE.TorusGeometry(0.15, 0.035, 6, 14), b, 0, 0.42, -0.2).rotation.x = Math.PI / 2;
  } else if (id === 'pigtails') {
    for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.16, 10, 8).scale(0.8, 1.3, 0.8), a, sx * 0.48, -0.05, -0.12);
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

/** Face extras for townsfolk (Head-local; the face is on +z, eyes at about y -0.085, z 0.41). */
function makeExtra(kit: Kit, id: string, color = '#3a2a2a'): THREE.Object3D {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = true) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    if (outline) m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(1)));
    g.add(m);
    return m;
  };
  if (id === 'glasses' || id === 'goggles') {
    const goggles = id === 'goggles';
    for (const sx of [-1, 1]) {
      const r = add(new THREE.TorusGeometry(goggles ? 0.12 : 0.095, goggles ? 0.035 : 0.018, 6, 16), color, sx * 0.19, -0.075, 0.44, false);
      if (goggles) add(new THREE.CircleGeometry(0.1, 14), '#9fd3f0', sx * 0.19, -0.075, 0.445, false);
      r.rotation.y = sx * 0.12;
    }
    add(new THREE.BoxGeometry(0.12, 0.022, 0.02), color, 0, -0.07, 0.445, false);
    if (goggles) add(new THREE.TorusGeometry(0.45, 0.03, 6, 28), color, 0, -0.075, 0, false).rotation.x = Math.PI / 2;
  } else if (id === 'goggles_up') { // ski goggles pushed up onto the forehead
    for (const sx of [-1, 1]) {
      add(new THREE.TorusGeometry(0.1, 0.035, 6, 16), color, sx * 0.17, 0.25, 0.37, false).rotation.set(-0.6, sx * 0.3, 0);
      add(new THREE.CircleGeometry(0.085, 14), '#9fd3f0', sx * 0.17, 0.255, 0.375, false).rotation.set(-0.6, sx * 0.3, 0);
    }
    add(new THREE.TorusGeometry(0.47, 0.028, 6, 28), color, 0, 0.2, 0, false).rotation.x = Math.PI / 2 - 0.25;
  } else if (id === 'beard') {
    add(new THREE.SphereGeometry(0.3, 14, 10).scale(1.1, 0.85, 0.6), color, 0, -0.33, 0.26);
    add(new THREE.BoxGeometry(0.26, 0.06, 0.06), color, 0, -0.2, 0.42, false);
  } else if (id === 'moustache') {
    for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.075, 8, 6).scale(1.5, 0.6, 0.7), color, sx * 0.07, -0.17, 0.42, false);
  }
  return g;
}

