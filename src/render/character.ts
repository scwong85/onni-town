import * as THREE from 'three';
import { activityPose, makeActivityProp, type Activity } from './activity';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { ViewPlayer } from '../sim/view';
import { bakeParts, recolorTints, type Tint } from './bake';
import { Animator, type AnimStyle } from './animator';
import type { Assets } from './assets';
import { HAIR_STYLES, makeFigure, type Face, type HairStyle } from './face';
import type { Mood } from '../sim/stage';
import { atlasTexture, DEFAULT_FACE, faceTexture, MOOD_PAINT, moodTexture, showCell, type AtlasCell } from './facepaint';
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
    const n = (name: string) => model.getObjectByName(name)!;
    // The doll carries every hair style and the face extras (tools/blender/courier.py): keep the ones asked for.
    const style = outfit.hairStyle && HAIR_STYLES.includes(outfit.hairStyle) ? outfit.hairStyle : 'default';
    const extras = new Map((outfit.extras ?? []).map((e) => [e.id, e.color] as const));
    for (const o of [...n('Head').children]) {
      if (o.name.startsWith('Hair_') && o.name !== `Hair_${style}`) o.removeFromParent();
      if (o.name.startsWith('Extra_') && !extras.has(o.name.slice(6))) o.removeFromParent();
    }
    // The doll's upright strand would poke through a hat; small headwear leaves it.
    if (outfit.hat && !['goggles', 'hat_flower', 'pigtails', 'bun'].includes(outfit.hat.id)) model.getObjectByName('Ahoge')?.removeFromParent();
    const skin = outfit.skin ?? '#ffd9c0', hair = outfit.hair ?? '#4a3b5c';
    const overrides: Record<string, string> = {};
    if (outfit.coat) overrides.coat = outfit.coat;
    if (outfit.scarf) overrides.scarf = outfit.scarf;
    if (outfit.hair) { overrides.hair = outfit.hair; overrides.hair_light = shadeHex(outfit.hair, 1.22); }
    if (outfit.trim) overrides.coat_trim = outfit.trim;
    if (outfit.skin) { overrides.skin = outfit.skin; overrides.hand = outfit.skin; }
    if (outfit.satchel) overrides.leather = outfit.satchel;
    if (outfit.umbrellaA) overrides.umbrella_a = outfit.umbrellaA;
    if (outfit.umbrellaB) overrides.umbrella_b = outfit.umbrellaB;
    const beard = extras.get('beard') ?? extras.get('moustache');
    if (beard) { overrides.beard = beard; overrides.beard_light = shadeHex(beard, 1.3); }
    Object.assign(overrides, propColours(outfit));
    kit.skin(model, overrides, 1);
    this.group.add(body);
    model.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || o.userData.hull) return;
      if (/^(Hair_[a-z]+|Ahoge)__hair/.test(o.name)) o.userData.sheen = 1;
      // Too small for a line (laces, clasps, buttons, the letter): no hull triangles.
      if (/__(lace|bag_metal|metal|paper)$/.test(o.name)) for (const h of o.children.filter((c) => c.userData.hull)) h.removeFromParent();
    });
    const hide = (names: string[]) => { for (const name of names) { const o = model.getObjectByName(name); if (o) o.visible = false; } };
    if (outfit.noBag) hide(['root__leather', 'root__paper', 'root__bag_metal']);
    // The painted face (render/facepaint.ts) on the head mesh. It keeps its UVs, so it stays out of the bake (one draw
    // call); its outline moves to the Head node and bakes with the rest of the head's.
    const face = outfit.face ?? DEFAULT_FACE;
    this.look = { face, skin, hair };
    const head = model.getObjectByName('Head__face') as THREE.Mesh | undefined;
    if (head) {
      if (outfit.face && outfit.courier) {
        // A courier: an atlas of their expressions and blinks; a texture offset switches between them.
        this.faceMap = atlasTexture(face, skin, hair, (f, e) => faceFor(f, e as Expression)).clone();
        showCell(this.faceMap, 'neutral');
        head.material = kit.faceMaterial(this.faceMap, skin);
        this.blinkSeed = ((outfit.seed ?? 0) * 2654435761 + hashStr(outfit.courier)) >>> 0;
        this.nextBlink = 1 + this.rand() * 3;
      } else {
        const t = faceTexture(face, skin, hair);
        head.material = kit.faceMaterial(t.texture, skin, t.key);
      }
      this.headMesh = head;
      this.ownFace = head.material as THREE.Material;
      if (!this.faceMap) { this.blinkSeed = hashStr(JSON.stringify([face, skin, hair, outfit.coat])); this.nextBlink = 1 + this.rand() * 4; }
      head.userData.noBake = true;
      const hull = head.children.find((c) => c.userData.hull);
      if (hull) { hull.applyMatrix4(head.matrix); n('Head').add(hull); }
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
    // The closed umbrella is hidden, not just shrunk (two draw calls per character saved); it shows while it opens.
    let opener: { scale: { setScalar(s: number): unknown } } = { scale: { setScalar: (s: number) => { umbrella.scale.setScalar(s); umbrella.visible = s > 0.01; } } };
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
    // Bake the rigid pieces of each moving part into one vertex-coloured mesh plus one outline (Graphics PR 7: about
    // 70 draw calls became about 18). The painted head is the one mesh left as it is.
    this.bake(['root', 'Head', 'ArmL', 'ArmR', 'FootL', 'FootR', 'Umbrella', 'ScarfTail'].map(n));
    umbrella.visible = false;
    this.show('neutral');
  }

  /** A courier's own copy of their face atlas (its offset picks the cell); null for one painted face. */
  private faceMap: THREE.Texture | null = null;
  private expression: Expression = 'neutral';
  private exprTime = 0;
  private blinkSeed = 1;
  private nextBlink = 3;
  private blinkLeft = 0;
  private blinking = false;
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
  /** Whether the eyes are shut for a blink this frame (for tests). */
  get blinked(): boolean { return this.blinking; }
  /** Show an expression for `seconds` (happy on a delivery, oops on a scatter); then back to the resting face. */
  express(e: Expression, seconds = 1.6): void {
    if (!this.faceMap) return;
    this.exprTime = seconds;
    this.show(e);
  }
  private show(e: Expression, closed = false): void {
    this.expression = e;
    this.blinking = closed;
    if (this.faceMap) showCell(this.faceMap, closed ? (`${e}_blink` as AtlasCell) : e);
  }
  private look!: { face: Face; skin: string; hair: string };
  private headMesh?: THREE.Mesh;
  private ownFace?: THREE.Material;
  private onFace = '';
  private nod = 0;
  private flap = 0;
  /** The mood on show, if any (for tests). */
  mood: Mood | null = null;
  /**
   * A mood on their face (story mode, or a parcel just handed over), after the frame's placing: the face is painted for
   * it, the head goes with it, the eyes blink and, while `talking`, the mouth moves. Null: their own face again;
   * townsfolk near enough to see still blink.
   */
  feel(mood: Mood | null, talking: boolean, dt: number): void {
    if (!this.headMesh || !this.ownFace) return;
    this.mood = mood;
    const m = mood ? MOOD_PAINT[mood] : undefined;
    this.nod += ((m?.nod ?? 0) - this.nod) * Math.min(1, dt * 6);
    this.rig.head.rotation.x += this.nod;
    this.animator.moodTilt = m?.tilt ?? 0;
    this.animator.moodStill = !!mood && ['sad', 'crying', 'worried', 'shocked', 'wince', 'angry'].includes(mood);
    if (!mood && this.faceMap) { this.wear(''); return; } // a courier's own atlas blinks by itself (tickFace)
    if (!this.faceMap) {
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) { this.blinkLeft = 0.1; this.nextBlink = 2.2 + this.rand() * 3; }
      this.blinking = this.blinkLeft > 0 && this.detail === 2;
      this.blinkLeft = Math.max(0, this.blinkLeft - dt);
    }
    // Syllables: open and shut about four times a second, never quite evenly.
    this.flap = talking ? this.flap + dt : 0;
    const f = this.flap, open = talking && Math.sin(f * 25) + 0.55 * Math.sin(f * 14.3 + 1) > 0.05;
    this.wear(!mood && !this.blinking ? '' : `${mood ?? 'calm'}|${this.blinking ? 1 : 0}|${open ? 1 : 0}`);
  }
  private wear(what: string): void {
    if (what === this.onFace) return;
    this.onFace = what;
    if (!what) { this.headMesh!.material = this.ownFace!; return; }
    const [mood, closed, open] = what.split('|') as [Mood, string, string];
    const t = moodTexture(this.look.face, this.look.skin, this.look.hair, mood, closed === '1', open === '1');
    this.headMesh!.material = this.kit.faceMaterial(t.texture, this.look.skin, t.key);
  }

  /** Blinks, expression timeouts and the sleepy face after a long idle. */
  private tickFace(dt: number): void {
    if (!this.faceMap) return;
    this.idleTime = this.animator.idleWeight > 0.9 ? this.idleTime + dt : 0;
    let want = this.expression;
    if (this.exprTime > 0) {
      this.exprTime -= dt;
      if (this.exprTime <= 0) want = 'neutral';
    } else want = this.effort ? 'effort' : this.idleTime > 8 ? 'sleepy' : 'neutral';
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blinkLeft = 0.09; this.nextBlink = 2.5 + this.rand() * 2.5; }
    const closed = this.blinkLeft > 0 && want !== 'happy' && want !== 'sleepy';
    if (want !== this.expression || closed !== this.blinking) this.show(want, closed);
    this.blinkLeft = Math.max(0, this.blinkLeft - dt);
  }

  /**
   * Merge the rigid pieces of each moving part (body, head, arms, feet, umbrella, scarf) into one vertex-coloured
   * mesh plus one outline: about 85 meshes per townsperson become about 17 draw calls. Colours follow art-style
   * changes (recolor).
   */
  private bake(parts: THREE.Object3D[]): void {
    this.tints = bakeParts(this.group, new Set<THREE.Object3D>(parts), this.kit, true);
    this.tintVersion = this.kit.styleVersion;
  }

  private tints: Tint[] = [];
  private tintVersion = -1;
  /** Copy the source materials' current colours into the baked vertex colours (after an art-style change). */
  private recolor(): void {
    if (this.tintVersion === this.kit.styleVersion) return;
    this.tintVersion = this.kit.styleVersion;
    recolorTints(this.tints);
  }


  private rig: { armL: THREE.Object3D; armR: THREE.Object3D; head: THREE.Object3D; root: THREE.Object3D };
  private kit: Kit;
  private props = new Map<Activity, THREE.Object3D | null>();
  private act: Activity = 'idle';
  private actWeight = 0;
  private actClock = 0;
  private detail = 2;
  private hulls: THREE.Object3D[] | null = null;
  /**
   * Level of detail for townsfolk and passers-by: 2 full, 1 far (no outlines or shadow), 0 hidden.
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

  /** Turn the head left or right (radians), after the frame's placing: the courier select's showcase looks round. */
  lookAround(yaw: number): void { this.rig.head.rotation.y = yaw; }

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
    case 'gloves': // Bruno's work gloves: the mitten hands take the glove colour (propColours); a cuff at the wrist
      for (const [arm, sx] of [['ArmL', -1], ['ArmR', 1]] as const) {
        const cuff = part(kit, new THREE.CylinderGeometry(0.095, 0.1, 0.06, 10), '#e8b84a', sx * 0.06, -0.335, 0.08, false);
        cuff.rotation.x = 0.35;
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
    case 'shoes': shoes(kit, n, SHOES.shoes, 'sock'); break;
    case 'sneakers': shoes(kit, n, { upper: coat, sole: '#fffaf2' }, 'toe'); break;
    case 'wellies': shoes(kit, n, SHOES.wellies, 'tall'); break;
    case 'boots': shoes(kit, n, SHOES.boots, 'chunky'); break;
    case 'runners': shoes(kit, n, { upper: o.scarf ?? '#59d0e6', sole: '#fffaf2' }, 'stripes'); break;
    default: break;
  }
}

/** Each courier's shoes (Graphics PR 7): the doll's own shoe upper and sole take these colours (propColours). */
const SHOES = {
  shoes: { upper: '#3a2f45', sole: '#c23b57' },
  wellies: { upper: '#e0b030', sole: '#8a6a20' },
  boots: { upper: '#5a3a24', sole: '#2a2020' },
} as const;

/** Colours that props give the doll's own parts, as material overrides: shoes recolour the shoe, gloves the hands. */
function propColours(o: Outfit): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of o.props ?? []) {
    const s = id === 'sneakers' ? { upper: o.coat ?? '#2f8fd6', sole: '#fffaf2' } : id === 'runners' ? { upper: o.scarf ?? '#59d0e6', sole: '#fffaf2' } : SHOES[id as keyof typeof SHOES];
    if (s) { out.boot = s.upper; out.sole = s.sole; }
    if (id === 'gloves') out.hand = '#6b4a2e';
  }
  return out;
}

/**
 * The bits each kind of shoe adds to the doll's soled shoes (foot-local: the foot node is 0.1 above the ground, the
 * shoe centred at y -0.02, z 0.05).
 */
function shoes(kit: Kit, n: (name: string) => THREE.Object3D, c: { upper: string; sole: string }, kind: 'sock' | 'toe' | 'tall' | 'chunky' | 'stripes'): void {
  for (const foot of ['FootL', 'FootR']) {
    const f = n(foot);
    if (kind === 'sock') f.add(part(kit, new THREE.CylinderGeometry(0.084, 0.084, 0.06, 10), '#fffaf2', 0, 0.1, 0, false));
    if (kind === 'toe') f.add(part(kit, new THREE.SphereGeometry(0.075, 10, 6).scale(1.15, 0.6, 0.8), c.sole, 0, -0.045, 0.165, false));
    if (kind === 'tall') {
      f.add(part(kit, new THREE.CylinderGeometry(0.108, 0.098, 0.26, 12, 1, true), c.upper, 0, 0.11, 0, true, THREE.DoubleSide));
      f.add(part(kit, new THREE.TorusGeometry(0.11, 0.014, 4, 14).rotateX(Math.PI / 2), c.sole, 0, 0.235, 0, false));
    }
    if (kind === 'chunky') {
      f.add(part(kit, new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12, 1, true), c.upper, 0, 0.06, 0, true, THREE.DoubleSide));
      f.add(part(kit, new THREE.TorusGeometry(0.105, 0.024, 5, 12).rotateX(Math.PI / 2), shadeHex(c.upper, 0.7), 0, 0.12, 0, false));
    }
    if (kind === 'stripes') for (const sx of [-1, 1]) f.add(part(kit, new THREE.BoxGeometry(0.012, 0.035, 0.16), c.sole, sx * 0.092, -0.02, 0.05, false));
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

/**
 * A surface of revolution round y from a [y, r] profile, bottom to top (the courier revamp's hats). `wave(theta)`
 * scales the radius round the axis (knit ribs); `closed` caps the top.
 */
function lathe(profile: [number, number][], segments: number, wave?: (theta: number) => number, closed = true): THREE.BufferGeometry {
  const pts = profile.map(([y, r]) => new THREE.Vector2(Math.max(r, closed ? 0 : 1e-3), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  if (wave) {
    const p = geo.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), k = wave(Math.atan2(x, z));
      p.setXYZ(i, x * k, p.getY(i), z * k);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

/** A cap's peak: a crescent `depth` deep in front of a crown of radius `r`, `span` radians wide, curving down. */
function brim(r: number, depth: number, span: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const a0 = Math.PI / 2 - span / 2, a1 = Math.PI / 2 + span / 2;
  shape.absarc(0, 0, r, a0, a1, false);
  for (let i = 0; i <= 12; i++) {
    const t = a1 + ((a0 - a1) * i) / 12, k = Math.sin(((t - a0) / span) * Math.PI);
    const rr = r + depth * (0.35 + 0.65 * k);
    shape.lineTo(Math.cos(t) * rr, Math.sin(t) * rr);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 8 });
  geo.rotateX(Math.PI / 2); // flat, the crescent toward +z
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)) - r; p.setY(i, p.getY(i) - Math.max(0, d) ** 2 * 0.9); }
  geo.computeVertexNormals();
  return geo;
}

/** A lumpy knit ball (pompoms). */
function lumpy(r: number, detail: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.1 * Math.sin(x * 60 + y * 40) * Math.cos(z * 50);
    p.setXYZ(i, x * k, y * k * 0.92, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/**
 * Wilma's headscarf (after the mock-up): a cloth shell over the skull whose edge runs high over the forehead and low
 * at the nape; below the edge it tucks inside the head. Returns the shell and points along its edge (for the border).
 */
function headscarf(): { cap: THREE.BufferGeometry; edge: THREE.Vector3[] } {
  const R = [0.49, 0.47, 0.485] as const, C0 = new THREE.Vector3(0, 0.08, -0.05);
  const edgeY = (z: number) => 0.1 + z * 0.5;
  const geo = new THREE.SphereGeometry(1, 22, 14);
  const p = geo.attributes.position!, v = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) * R[0], p.getY(i) * R[1], p.getZ(i) * R[2]).add(C0);
    const s = smooth(edgeY(v.z) + 0.03, edgeY(v.z) - 0.03, v.y);
    d.subVectors(v, C0).multiplyScalar(1 - 0.2 * s);
    const az = Math.atan2(d.x, d.z);
    d.multiplyScalar(1 + (0.006 * Math.sin(az * 9 + v.y * 14)) / d.length()); // cloth wrinkles
    v.copy(C0).add(d);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const edge: THREE.Vector3[] = [];
  for (let k = 0; k < 24; k++) {
    const az = (2 * Math.PI * k) / 24;
    let lo = -1.2, hi = 1.4;
    for (let n = 0; n < 30; n++) { // the elevation where the shell meets its edge line
      const el = (lo + hi) / 2;
      v.set(Math.sin(az) * Math.cos(el) * R[0], Math.sin(el) * R[1], Math.cos(az) * Math.cos(el) * R[2]).add(C0);
      if (v.y > edgeY(v.z) + 0.035) hi = el; else lo = el;
    }
    edge.push(v.clone().sub(C0).multiplyScalar(1.012).add(C0));
  }
  return { cap: geo, edge };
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
  // The courier revamp: the couriers' own hats (cap, cap_back, hat_beanie, headscarf) are lathed and shaped like the
  // research mock-ups (tools/blender/mockups/courier_hd.py), to sit on the modelled hair.
  if (id === 'hat_beanie') { // Bruno: a ribbed knit beanie with a turned-up cuff and a pompom
    const rib = (th: number) => 1 + 0.018 * Math.cos(th * 28);
    add(lathe([[0.2, 0.47], [0.34, 0.475], [0.48, 0.455], [0.6, 0.4], [0.68, 0.3], [0.725, 0.17], [0.74, 0]], 20, rib), a, 0, 0, -0.04);
    add(lathe([[0.15, 0.493], [0.17, 0.5], [0.31, 0.5], [0.33, 0.49], [0.33, 0]], 20, rib, false), b, 0, 0, -0.04);
    add(lumpy(0.12, 2), b, 0, 0.81, -0.04);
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
  } else if (id === 'cap_back') { // Kai: a ball cap worn backwards: a six-panel dome, the peak at the back
    const prof: [number, number][] = [[0.24, 0.452], [0.33, 0.462], [0.43, 0.45], [0.52, 0.405], [0.59, 0.33], [0.645, 0.22], [0.68, 0.1], [0.69, 0]];
    add(lathe(prof, 18), a, 0, 0, -0.02);
    add(brim(0.42, 0.2, 1.45), b, 0, 0.255, -0.02).rotation.set(0.06, Math.PI, 0);
    add(new THREE.SphereGeometry(0.045, 8, 6).scale(1, 0.5, 1), b, 0, 0.69, -0.02);
    add(new THREE.BoxGeometry(0.16, 0.05, 0.03), b, 0, 0.3, -0.475);
  } else if (id === 'cap' || id === 'hat_cap') { // Ronja's post cap (and the shop's courier cap): a kepi with a band and a peak
    add(lathe([[0.36, 0.445], [0.4, 0.452], [0.5, 0.462], [0.56, 0.457], [0.6, 0.43], [0.615, 0.3], [0.62, 0]], 18), a, 0, 0, -0.06);
    add(lathe([[0.37, 0.457], [0.38, 0.464], [0.43, 0.464], [0.44, 0.457], [0.44, 0]], 18, undefined, false), b, 0, 0, -0.06);
    add(brim(0.43, 0.2, 1.7), b, 0, 0.37, -0.06).rotation.x = 0.16;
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
  } else if (id === 'headscarf') { // Wilma: tied back off the face, the edge high on the forehead, a knot at the nape
    const { cap, edge } = headscarf();
    add(cap, a, 0, 0, 0);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 48, 0.026, 6, true), b, 0, 0, 0);
    const knot = new THREE.Vector3(0, -0.13, -0.5);
    add(new THREE.SphereGeometry(0.075, 10, 8).scale(1.2, 0.85, 0.8), a, knot.x, knot.y, knot.z);
    for (const sx of [-1, 1]) {
      const tail = add(new THREE.ConeGeometry(0.06, 0.2, 8).scale(1, 1, 0.35), a, knot.x + sx * 0.08, knot.y - 0.11, knot.z - 0.03);
      tail.rotation.set(0.25, 0, Math.PI + sx * 0.45);
    }
  } else if (id === 'bun') {
    add(new THREE.SphereGeometry(0.2, 12, 8), a, 0, 0.5, -0.24);
    add(new THREE.TorusGeometry(0.15, 0.035, 6, 14), b, 0, 0.42, -0.2).rotation.x = Math.PI / 2;
  } else if (id === 'pigtails') {
    for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.16, 10, 8).scale(0.8, 1.3, 0.8), a, sx * 0.48, -0.05, -0.12);
  } else if (id === 'goggles') { // Siri's milestone flight goggles, pushed up onto the hair
    g.add(makeExtra(kit, 'goggles_up', b));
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

/** Face extras (Head-local; the face is on +z, the eyes at about y -0.07, z 0.40). */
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
  }
  // A beard and a moustache are modelled in the doll (Extra_beard, Extra_moustache: the constructor keeps them).
  return g;
}

