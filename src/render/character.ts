import * as THREE from 'three';
import { activityPose, makeActivityProp, type Activity } from './activity';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { ViewPlayer } from '../sim/view';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Animator, type AnimStyle } from './animator';
import type { Assets } from './assets';
import { EYE_Y, FACE_MESHES, HAIR_MESHES, makeFace, makeFigure, makeHair, type Face, type HairStyle } from './face';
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
  /** M18: the courier played, for their own way of moving (animator.ts), and the props they carry. */
  courier?: AnimStyle;
  props?: string[];
  /** No satchel on the back (Siri). */
  noBag?: boolean;
  /** Graphics PR 7: a seed for the courier's own blink rhythm (the player id; render-side only). */
  seed?: number;
}

/** Graphics PR 7: what a courier's face can show. */
export type Expression = 'neutral' | 'happy' | 'oops' | 'effort' | 'sleepy';
export const EXPRESSIONS: Expression[] = ['neutral', 'happy', 'oops', 'effort', 'sleepy'];

/** A courier's base face changed for an expression. */
export function faceFor(f: Face, e: Expression): Face {
  switch (e) {
    case 'happy': return { ...f, eyes: 'smile', mouth: 'grin' };
    case 'oops': return { ...f, eyes: f.eyes === 'narrow' || f.eyes === 'smile' ? 'round' : f.eyes, brows: f.brows === 'none' ? 'none' : 'worried', mouth: 'o' };
    case 'effort': return { ...f, eyes: 'narrow', brows: f.brows === 'none' ? 'none' : 'worried', mouth: 'flat' };
    case 'sleepy': return { ...f, eyes: 'sleepy', mouth: 'flat' };
    default: return f;
  }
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
    if (outfit.noBag) hide(['root__leather', 'root__paper', 'root__metal']);
    if (outfit.face && outfit.courier) {
      // Graphics PR 7: a courier's face is built once per expression, eyes apart from the rest so they can blink.
      hide(FACE_MESHES);
      for (const e of EXPRESSIONS) {
        const f = faceFor(outfit.face, e);
        const pivot = new THREE.Group();
        pivot.position.y = EYE_Y;
        const eyes = makeFace(kit, f, outfit.hair ?? '#4a3b5c', outfit.skin ?? '#ffd9c0', 'eyes');
        eyes.position.y = -EYE_Y;
        pivot.add(eyes);
        const rest = makeFace(kit, f, outfit.hair ?? '#4a3b5c', outfit.skin ?? '#ffd9c0', 'rest');
        n('Head').add(pivot, rest);
        this.expressions.set(e, { eyes: pivot, rest });
      }
      this.blinkSeed = ((outfit.seed ?? 0) * 2654435761 + hashStr(outfit.courier)) >>> 0;
      this.nextBlink = 1 + this.rand() * 3;
    } else if (outfit.face) {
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
    for (const id of outfit.props ?? []) addProp(kit, id, outfit, n);
    // Siri glides on wings, not an umbrella: they open as the umbrella would.
    let opener: { scale: { setScalar(s: number): unknown } } = umbrella;
    if (outfit.courier === 'siri') {
      const wings = [n('ArmL'), n('ArmR')].map((arm, i) => { const w = makeWing(kit, outfit.scarf ?? '#59d0e6', outfit.trim ?? '#ffd166', i ? 1 : -1); w.userData.noBake = true; arm.add(w); return w; });
      opener = { scale: { setScalar: (s: number) => { for (const w of wings) { w.scale.setScalar(s); w.visible = s > 0.01; } } } };
    }
    if (outfit.courier === 'kai') {
      this.hand = new THREE.Object3D();
      this.hand.position.set(0, -0.42, 0.08);
      n('ArmR').add(this.hand);
      this.ball = makeBall(kit);
      this.group.add(this.ball);
    }
    this.animator = new Animator({
      root: n('root'), footL: n('FootL'), footR: n('FootR'), umbrella: opener,
      armL: n('ArmL'), armR: n('ArmR'), head: n('Head'), scarf: n('ScarfTail'),
    }, outfit.courier ?? 'ronja');
    // Townsfolk and passers-by (they have a face of their own) are many on screen at once: bake their rigid pieces.
    // Graphics PR 7: couriers too (about 70 draw calls became about 18); each expression's eyes and rest are parts.
    const faceParts = [...this.expressions.values()].flatMap((x) => [x.eyes, x.rest]);
    if (outfit.face || outfit.courier) this.bake(['root', 'Head', 'ArmL', 'ArmR', 'FootL', 'FootR', 'Umbrella', 'ScarfTail'].map(n), faceParts);
    this.show('neutral');
  }

  private expressions = new Map<Expression, { eyes: THREE.Object3D; rest: THREE.Object3D }>();
  private expression: Expression = 'neutral';
  private exprTime = 0;
  private blinkSeed = 1;
  private nextBlink = 3;
  private blinkLeft = 0;
  private idleTime = 0;
  /** Set each frame by the scene: the courier is straining (a heavy or shared parcel, a throw wind-up). */
  effort = false;
  private rand(): number {
    let t = (this.blinkSeed = (this.blinkSeed + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** The expression on show (for tests). */
  get face(): Expression { return this.expression; }
  /** Show an expression for `seconds` (happy on a delivery, oops on a scatter); then back to the resting face. */
  express(e: Expression, seconds = 1.6): void {
    if (!this.expressions.size) return;
    this.exprTime = seconds;
    this.show(e);
  }
  private show(e: Expression): void {
    this.expression = e;
    for (const [k, x] of this.expressions) { x.eyes.visible = k === e; x.rest.visible = k === e; }
  }
  /** Blinks, expression timeouts and the sleepy face after a long idle. */
  private tickFace(dt: number): void {
    if (!this.expressions.size) return;
    this.idleTime = this.animator.idleWeight > 0.9 ? this.idleTime + dt : 0;
    if (this.exprTime > 0) {
      this.exprTime -= dt;
      if (this.exprTime <= 0) this.show('neutral');
    } else {
      const want: Expression = this.effort ? 'effort' : this.idleTime > 8 ? 'sleepy' : 'neutral';
      if (want !== this.expression) this.show(want);
    }
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blinkLeft = 0.09; this.nextBlink = 2.5 + this.rand() * 2.5; }
    const eyes = this.expressions.get(this.expression)!.eyes;
    const closed = this.blinkLeft > 0 && this.expression !== 'happy' && this.expression !== 'sleepy';
    eyes.scale.y = closed ? 0.1 : 1;
    this.blinkLeft = Math.max(0, this.blinkLeft - dt);
  }

  /**
   * Merge the rigid pieces of each moving part (body, head, arms, feet, umbrella, scarf, face) into one
   * vertex-coloured mesh plus one outline: about 85 meshes per townsperson become about 16 draw calls. The face
   * stays a part of its own, so the level of detail can still hide it. Colours follow art-style changes (recolor).
   */
  private bake(parts: THREE.Object3D[], extra: THREE.Object3D[] = []): void {
    this.group.updateWorldMatrix(true, true);
    const owners = new Set<THREE.Object3D>([...extra, ...parts, ...this.faces]);
    const shown = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== this.group; p = p.parent) if (!p.visible || p.userData.noBake) return false; return true; };
    type Bucket = { owner: THREE.Object3D; side: THREE.Side; hull: THREE.Material | null; shadow: boolean; geos: THREE.BufferGeometry[]; mats: THREE.MeshToonMaterial[]; meshes: THREE.Mesh[] };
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
      if (!b) { b = { owner, side: mat.side, hull: hull ? mat : null, shadow: mesh.castShadow, geos: [], mats: [], meshes: [] }; buckets.set(key, b); }
      b.meshes.push(mesh);
      b.geos.push(g);
      b.mats.push(mat);
    }
    for (const b of buckets.values()) for (const m of b.meshes) m.removeFromParent();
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

  private hand: THREE.Object3D | null = null;
  private ball: THREE.Object3D | null = null;
  private lastVy = 0;
  private lastMode = '';

  /** Place at the interpolated position and animate from sim state. */
  update(p: Pick<ViewPlayer, 'facing' | 'mode' | 'vel'> & { throwCharge?: number }, pos: { x: number; y: number; z: number }, dt: number): void {
    this.group.position.set(pos.x, pos.y, pos.z);
    let d = p.facing - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 14);
    this.group.rotation.y = this.yaw;
    // An air jump: a sharp kick upwards while already in the air.
    if (p.mode === 'airborne' && this.lastMode === 'airborne' && p.vel.y - this.lastVy > 4) this.animator.airJump();
    this.lastVy = p.vel.y; this.lastMode = p.mode;
    this.animator.charge = p.throwCharge ?? 0;
    this.animator.update(p.mode, Math.hypot(p.vel.x, p.vel.z), dt);
    if (this.tints.length) this.recolor();
    this.tickFace(dt);
    if (this.ball && this.hand) {
      // Kai's idle ball: tossed up from the right hand and caught again.
      const w = this.animator.idleWeight;
      this.ball.visible = w > 0.6;
      if (this.ball.visible) {
        this.group.updateWorldMatrix(true, true);
        const v = this.hand.getWorldPosition(BALL_AT);
        this.group.worldToLocal(v);
        this.ball.position.set(v.x, v.y + Math.sin(this.animator.idleBeat * Math.PI) * 0.95, v.z);
        this.ball.rotation.x += dt * 9;
      }
    }
  }
}

const BALL_AT = new THREE.Vector3();
const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** A small mesh with an outline. */
const part = (kit: Kit, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = true, side?: THREE.Side) => {
  const m = new THREE.Mesh(geo, kit.variant(hex, side));
  m.position.set(x, y, z);
  m.castShadow = true;
  if (outline) m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(1)));
  return m;
};

/**
 * A courier's props (M18), on the rig's own parts so they move with it. Arm-local: the hand is at about
 * y -0.38; root-local: the waist at about y 0.42, the shoulders at about 0.85.
 */
function addProp(kit: Kit, id: string, o: Outfit, n: (name: string) => THREE.Object3D): void {
  const trim = o.trim ?? '#fff1dc', coat = o.coat ?? '#d9506a';
  switch (id) {
    case 'mitt': { // Kai's catcher's mitt on the left hand
      const m = part(kit, new THREE.SphereGeometry(0.15, 12, 8).scale(1, 1.15, 0.55), '#a8692e', 0, -0.42, 0.06);
      m.add(part(kit, new THREE.SphereGeometry(0.07, 8, 6).scale(1, 1, 0.5), '#7a4a1e', 0, 0, 0.06, false));
      n('ArmL').add(m);
      break;
    }
    case 'wristband': {
      const m = part(kit, new THREE.TorusGeometry(0.085, 0.035, 6, 14), trim, 0, -0.27, 0.02, false);
      m.rotation.x = Math.PI / 2;
      n('ArmR').add(m);
      break;
    }
    case 'crook': { // Wilma's shepherd's crook in the left hand
      const g = new THREE.Group();
      g.add(part(kit, new THREE.CylinderGeometry(0.025, 0.03, 1.5, 6), '#8a5a3a', 0, -0.55, 0.1));
      const hook = part(kit, new THREE.TorusGeometry(0.11, 0.025, 6, 12, Math.PI * 1.2), '#8a5a3a', 0, 0.2, 0.21);
      hook.rotation.y = Math.PI / 2;
      g.add(hook);
      n('ArmL').add(g);
      break;
    }
    case 'shawl': { // a knitted shawl over her shoulders (her scarf colour), tied at the front
      const wool = o.scarf ?? '#c0614f';
      n('root').add(part(kit, new THREE.CylinderGeometry(0.3, 0.5, 0.26, 18, 1, true), wool, 0, 0.86, 0, true, THREE.DoubleSide));
      n('root').add(part(kit, new THREE.SphereGeometry(0.07, 8, 6), shadeHex(wool, 0.8), 0, 0.76, 0.42, false));
      break;
    }
    case 'gloves': // Bruno's work gloves
      for (const arm of ['ArmL', 'ArmR']) {
        n(arm).add(part(kit, new THREE.SphereGeometry(0.13, 10, 8).scale(1, 1.1, 0.9), '#6b4a2e', 0, -0.4, 0.03));
        const cuff = part(kit, new THREE.CylinderGeometry(0.1, 0.11, 0.08, 10), '#e8b84a', 0, -0.29, 0.02, false);
        n(arm).add(cuff);
      }
      break;
    case 'belt': { // a lifting belt with a big buckle
      n('root').add(part(kit, new THREE.CylinderGeometry(0.44, 0.45, 0.12, 20, 1, true), '#4a3020', 0, 0.44, 0, false, THREE.DoubleSide));
      n('root').add(part(kit, new THREE.BoxGeometry(0.14, 0.11, 0.04), '#ffd166', 0, 0.44, 0.44));
      break;
    }
    case 'longscarf': { // a long scarf streaming behind Siri
      const tail = n('ScarfTail');
      for (let i = 0; i < 3; i++) tail.add(part(kit, new THREE.BoxGeometry(0.16, 0.3, 0.04), i % 2 ? (o.trim ?? '#ffd166') : (o.scarf ?? '#59d0e6'), 0, -0.28 - i * 0.28, -0.02 - i * 0.03, false));
      break;
    }
    case 'kneepads':
      for (const foot of ['FootL', 'FootR']) n(foot).add(part(kit, new THREE.BoxGeometry(0.16, 0.12, 0.06), '#3a3050', 0, 0.22, 0.1));
      break;
    // ---- Graphics PR 7: silhouette pieces, one set per courier, so each reads at a glance from the game camera.
    case 'postbadge': // Ronja: a brass horn badge on the post cap
      if (o.hat?.id === 'cap') {
        const badge = part(kit, new THREE.CylinderGeometry(0.075, 0.075, 0.025, 14), '#e8b84a', 0, 0.5, 0.425, false);
        badge.rotation.x = Math.PI / 2 - 0.12;
        badge.add(part(kit, new THREE.TorusGeometry(0.035, 0.012, 5, 12, Math.PI * 1.4), '#7a4a1e', 0, 0.016, 0, false).rotateX(Math.PI / 2));
        n('Head').add(badge);
      }
      break;
    case 'whistle': { // on a cord round the neck
      const cord = part(kit, new THREE.TorusGeometry(0.2, 0.01, 4, 20, Math.PI), '#3a2a2a', 0, 0.93, 0.05, false);
      cord.rotation.set(Math.PI / 2 + 0.9, 0, Math.PI);
      n('root').add(cord);
      const w = part(kit, new THREE.CylinderGeometry(0.028, 0.022, 0.1, 8), '#d8dce4', 0.02, 0.8, 0.3, true);
      w.rotation.z = 1.2;
      n('root').add(w);
      break;
    }
    case 'letterfan': // envelopes fanned out of the satchel
      if (!o.noBag) for (let i = 0; i < 3; i++) {
        const env = part(kit, new THREE.BoxGeometry(0.15, 0.11, 0.012), i === 1 ? '#fff1dc' : '#fffaf2', 0.36 + (i - 1) * 0.05, 0.75, -0.06 - i * 0.02, true);
        env.rotation.set(0, 0.2, (i - 1) * -0.45);
        n('root').add(env);
      }
      break;
    case 'hemstripe': { // red piping round the coat
      const r = part(kit, new THREE.TorusGeometry(0.362, 0.016, 4, 24).scale(1, 0.88, 1), o.hat?.colors[0] ?? '#c23b57', 0, 0.29, 0, false);
      r.rotation.x = Math.PI / 2;
      n('root').add(r);
      break;
    }
    case 'jersey': { // a number 7 on the back of the coat, in boxes (it bakes with the body)
      const white = trim;
      n('root').add(part(kit, new THREE.BoxGeometry(0.17, 0.04, 0.02), white, -0.01, 0.77, -0.285, false));
      const leg = part(kit, new THREE.BoxGeometry(0.04, 0.21, 0.02), white, -0.035, 0.665, -0.285, false);
      leg.rotation.z = 0.41;
      n('root').add(leg);
      break;
    }
    case 'bell': { // a sheep bell hanging from the crook's hook
      const bell = part(kit, new THREE.CylinderGeometry(0.022, 0.05, 0.08, 10), '#e8b84a', 0, 0.1, 0.31);
      bell.add(part(kit, new THREE.SphereGeometry(0.018, 6, 4), '#7a4a1e', 0, -0.045, 0, false));
      n('ArmL').add(bell);
      break;
    }
    case 'toggles': // a cardigan's toggle row and a lamb-patch pocket
      for (const y of [0.62, 0.42, 0.33]) n('root').add(part(kit, new THREE.CapsuleGeometry(0.014, 0.06, 2, 6).rotateZ(Math.PI / 2), '#8a5a3a', 0, y, y > 0.5 ? 0.275 : 0.325, false));
      n('root').add(part(kit, new THREE.SphereGeometry(0.065, 10, 6).scale(1, 0.85, 0.35), '#fffaf2', 0.17, 0.36, 0.31));
      n('root').add(part(kit, new THREE.SphereGeometry(0.03, 6, 4).scale(1, 1, 0.5), '#3a2a2a', 0.21, 0.38, 0.33, false));
      break;
    case 'straps': // Bruno's overall straps over the coat, front and back, with brass buttons
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const strap = part(kit, new THREE.BoxGeometry(0.075, 0.38, 0.03), '#3a4a6a', sx * 0.13, 0.7, sz * 0.285, false);
        strap.rotation.x = sz * -0.22;
        n('root').add(strap);
        if (sz > 0) n('root').add(part(kit, new THREE.SphereGeometry(0.028, 6, 4), '#e8b84a', sx * 0.13, 0.58, 0.315, false));
      }
      break;
    case 'wingpack': { // Siri's folded wings in a pack on the back
      const pack = part(kit, new THREE.BoxGeometry(0.3, 0.3, 0.12), shadeHex(coat, 0.75), 0, 0.68, -0.32);
      for (const sx of [-1, 1]) {
        const fold = part(kit, new THREE.BoxGeometry(0.06, 0.34, 0.05), o.scarf ?? '#59d0e6', sx * 0.11, 0.12, -0.02);
        fold.rotation.z = sx * -0.35;
        pack.add(fold);
      }
      n('root').add(pack);
      break;
    }
    case 'glint': // a lens glint on the pushed-up goggles
      if (o.extras?.some((e) => e.id === 'goggles_up')) for (const sx of [-1, 1]) {
        const g = part(kit, new THREE.CircleGeometry(0.026, 8), '#ffffff', sx * 0.15, 0.285, 0.405, false);
        g.rotation.set(-0.6, sx * 0.3, 0);
        n('Head').add(g);
      }
      break;
    case 'shoes': shoes(kit, n, '#3a2f45', '#c23b57', 'sock'); break;
    case 'sneakers': shoes(kit, n, coat, '#fffaf2', 'toe'); break;
    case 'wellies': shoes(kit, n, '#e0b030', '#8a6a20', 'tall'); break;
    case 'boots': shoes(kit, n, '#5a3a24', '#2a2020', 'chunky'); break;
    case 'runners': shoes(kit, n, o.scarf ?? '#59d0e6', '#fffaf2', 'stripes'); break;
    default: break;
  }
}

/**
 * Graphics PR 7: shoes over the modelled boots (foot-local: the foot node is 0.1 above the ground, the boot a
 * squashed sphere at z 0.04).
 */
function shoes(kit: Kit, n: (name: string) => THREE.Object3D, upper: string, sole: string, kind: 'sock' | 'toe' | 'tall' | 'chunky' | 'stripes'): void {
  const big = kind === 'chunky' ? 1.18 : 1.06;
  for (const foot of ['FootL', 'FootR']) {
    const f = n(foot);
    f.add(part(kit, new THREE.SphereGeometry(0.118 * big, 12, 8).scale(1, 0.78, 1.45), upper, 0, 0.005, 0.045));
    f.add(part(kit, new THREE.BoxGeometry(0.2 * big, kind === 'chunky' ? 0.07 : 0.045, 0.34 * big), sole, 0, -0.08, 0.05, false));
    if (kind === 'sock') f.add(part(kit, new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), '#fffaf2', 0, 0.1, 0, false));
    if (kind === 'toe') f.add(part(kit, new THREE.SphereGeometry(0.07, 8, 6).scale(1.2, 0.7, 1), sole, 0, -0.02, 0.17, false));
    if (kind === 'tall') f.add(part(kit, new THREE.CylinderGeometry(0.1, 0.095, 0.24, 12), upper, 0, 0.13, 0));
    if (kind === 'chunky') f.add(part(kit, new THREE.TorusGeometry(0.085, 0.025, 5, 12).rotateX(Math.PI / 2), shadeHex(upper, 0.7), 0, 0.08, 0, false));
    if (kind === 'stripes') for (const sx of [-1, 1]) f.add(part(kit, new THREE.BoxGeometry(0.01, 0.03, 0.16), sole, sx * 0.126, 0.0, 0.05, false));
  }
}

const shadeHex = (hex: string, k: number) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

/** One of Siri's glider wings, along the arm (arm-local: down the arm and back). */
function makeWing(kit: Kit, a: string, b: string, side: number): THREE.Object3D {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(0, -0.75); shape.lineTo(-0.5, -0.55); shape.lineTo(-0.45, 0.05); shape.lineTo(0, 0);
  const geo = new THREE.ShapeGeometry(shape).rotateY(-Math.PI / 2); // into the arm's y/z plane, trailing behind
  const m = new THREE.Mesh(geo, kit.variant(a, THREE.DoubleSide));
  m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(1)));
  g.add(m);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.7, 0.05), kit.variant(b));
  stripe.position.set(0, -0.37, -0.02);
  g.add(stripe);
  g.position.set(side * 0.02, 0, 0);
  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

/** Kai's ball (a white ball with red stitching). */
function makeBall(kit: Kit): THREE.Object3D {
  const b = part(kit, new THREE.SphereGeometry(0.09, 12, 8), '#fffaf2', 0, 0, 0);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 4, 18), kit.variant('#d9506a'));
  seam.rotation.y = 0.6;
  b.add(seam);
  b.visible = false;
  return b;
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
  } else if (id === 'cap_back') { // Kai: a ball cap worn backwards
    add(new THREE.CylinderGeometry(0.4, 0.44, 0.2, 18), a, 0, 0.48, -0.02);
    const peak = add(new THREE.BoxGeometry(0.46, 0.04, 0.26), b, 0, 0.44, -0.44);
    peak.rotation.x = -0.2;
    add(new THREE.SphereGeometry(0.05, 8, 6), b, 0, 0.59, -0.02);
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

