import * as THREE from 'three';
import type { PetKind } from '../sim/content';
import type { Kit } from './kit';
import { bakeParts, recolorTints, type Tint } from './bake';

/** Graphics PR 8: a pet's coat colours (pets.json `variants`), by key; anything missing keeps the kind's default. */
export type PetCoat = Record<string, string>;

/**
 * Pets with a body to move (play test after M14): legs that swing with a gait of their own, a head that looks
 * about, a tail that wags, the pelican's wings and waddle, the seal's humping crawl. Built from primitives
 * (feet-level origin, facing +z) and animated from how fast the pet is going. Render only.
 */
interface Leg { pivot: THREE.Object3D; phase: number; back: boolean }
interface Rig {
  body: THREE.Object3D;
  head: THREE.Object3D;
  tail?: THREE.Object3D;
  legs: Leg[];
  wings: THREE.Object3D[];
  flippers: THREE.Object3D[];
}

/** Gait per kind: steps per second at full trot, leg swing, how much the body bounces and rolls. */
const GAIT: Record<PetKind, { freq: number; swing: number; bounce: number; roll: number; pitch: number }> = {
  corgi: { freq: 13, swing: 0.9, bounce: 0.04, roll: 0.04, pitch: 0.05 },
  cat: { freq: 8, swing: 0.7, bounce: 0.02, roll: 0.03, pitch: 0.02 },
  goat: { freq: 9, swing: 0.75, bounce: 0.09, roll: 0.03, pitch: 0.1 },
  pelican: { freq: 6.5, swing: 0.6, bounce: 0.03, roll: 0.16, pitch: 0.03 },
  seal: { freq: 4.5, swing: 0.8, bounce: 0.06, roll: 0.05, pitch: 0.22 },
};

export class PetView {
  readonly group = new THREE.Group();
  private rig: Rig;
  /** Which way it faces (smoothed). */
  yaw = 0;
  private yawRate = 0;
  private walk = 0;
  private phase = 0;
  private still = 0;
  private last: THREE.Vector3 | null = null;
  private seed: number;
  private tints: Tint[];
  private tintVersion: number;
  private lie = 0;

  /**
   * `coat`: the variant's colours; `collar`: the owner's courier colour, for a collar with a brass tag (Graphics PR 8),
   * so you can tell whose pet it is in co-op.
   */
  constructor(private kit: Kit, readonly kind: PetKind, seed = 0, coat: PetCoat = {}, collar?: string) {
    this.seed = seed;
    this.rig = build(kit, kind, this.group, coat);
    if (collar) addCollar(kit, kind, this.rig, collar);
    // Graphics PR 8: one mesh and one outline per moving part (about 30 draw calls became about 8–12).
    const r = this.rig;
    const owners = new Set<THREE.Object3D>([r.body, r.head, ...(r.tail ? [r.tail] : []), ...r.legs.map((l) => l.pivot), ...r.wings, ...r.flippers]);
    this.tints = bakeParts(this.group, owners, kit, true);
    this.tintVersion = kit.styleVersion;
  }

  /** The idle the pet is in (for tests): walk, stand, sit, lie or the kind's own trick. */
  idle = 'stand';

  /**
   * Where the `k`-th parcel it carries rides (world space): stacked on its back, in the pelican's pouch, on the
   * goat's back above the shoulders. Follows the body's bounce and the head's nods.
   */
  ridePoint(k: number, out = new THREE.Vector3()): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    const at = RIDE[this.kind];
    if (this.kind === 'pelican') return this.rig.head.localToWorld(out.set(at[0], at[1], at[2]));
    return this.rig.body.localToWorld(out.set(at[0], at[1] + k * 0.3, at[2]));
  }

  /** Place and animate. `carrying`: something rides on it (head up, a steadier gait). */
  update(pos: { x: number; y: number; z: number }, facing: number, moving: boolean, carrying: boolean, dt: number, time: number): void {
    const g = GAIT[this.kind];
    // Speed from how far it went since last frame (the sim says only whether it moves).
    const here = new THREE.Vector3(pos.x, pos.y, pos.z);
    const speed = this.last && dt > 0 ? Math.min(8, Math.hypot(here.x - this.last.x, here.z - this.last.z) / dt) : 0;
    this.last = here;
    const target = moving ? Math.min(1, Math.max(0.35, speed / 3.5)) : 0;
    this.walk += (target - this.walk) * Math.min(1, dt * 8);
    this.phase += dt * g.freq * (0.45 + 0.55 * this.walk) * (this.walk > 0.02 ? 1 : 0);
    this.still = moving ? 0 : this.still + dt;
    let d = facing - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const turn = d * Math.min(1, dt * 9);
    this.yaw += turn;
    this.yawRate += ((dt > 0 ? turn / dt : 0) - this.yawRate) * Math.min(1, dt * 6);
    this.group.position.copy(here);
    this.group.rotation.y = this.yaw;
    if (this.tintVersion !== this.kit.styleVersion) { this.tintVersion = this.kit.styleVersion; recolorTints(this.tints); }

    const r = this.rig, w = this.walk, s = Math.sin(this.phase), k = this.seed;
    // Sitting down after standing a while (four-legged pets), else standing tall.
    const sit = this.kind === 'corgi' || this.kind === 'cat' || this.kind === 'goat' ? smooth(Math.min(1, Math.max(0, (this.still - 2.5) / 0.6))) * (carrying ? 0 : 1) : 0;
    r.body.position.y = Math.abs(s) * g.bounce * w * (this.kind === 'goat' ? 1.6 : 1) - sit * 0.06;
    r.body.rotation.z = Math.sin(this.phase * 0.5) * g.roll * w - Math.max(-0.25, Math.min(0.25, this.yawRate * 0.06));
    r.body.rotation.x = Math.cos(this.phase) * g.pitch * w - sit * 0.35;
    for (const leg of r.legs) {
      const swing = Math.sin(this.phase + leg.phase) * g.swing * w;
      leg.pivot.rotation.x = swing + (leg.back ? sit * 1.2 : -sit * 0.25);
    }
    // Graphics PR 8: lying down after 6 s (four-legged pets), legs tucked under.
    const four = this.kind === 'corgi' || this.kind === 'cat' || this.kind === 'goat';
    const lieTo = four && !carrying && this.still > 6 ? 1 : 0;
    this.lie += (lieTo - this.lie) * Math.min(1, dt * 3);
    const lie = smooth(Math.min(1, Math.max(0, this.lie)));
    if (lie > 0.01) {
      r.body.position.y -= lie * (this.kind === 'goat' ? 0.2 : 0.1);
      r.body.rotation.x *= 1 - lie;
      for (const leg of r.legs) leg.pivot.rotation.x += ((leg.back ? 1.5 : -1.5) - leg.pivot.rotation.x) * lie;
    }
    // Every so often, when standing or sitting still, a little trick of its own: alternately a sniff of the ground
    // or scratch, and the kind's own (the cat washes, the corgi play-bows, the goat chews, the pelican stretches its
    // wings, the seal claps).
    const cycle = time * 0.14 + (k % 1);
    const trickOn = !carrying && this.still > 1.5 && lie < 0.5 && cycle % 1 < 0.16;
    const trick = trickOn ? Math.sin(((cycle % 1) / 0.16) * Math.PI) : 0;
    const own = Math.floor(cycle) % 2 === 1;
    this.idle = w > 0.1 ? 'walk' : lie > 0.5 ? 'lie' : trickOn ? (own ? KIND_TRICK[this.kind] : 'sniff') : sit > 0.5 ? 'sit' : 'stand';
    // The head looks about while idle, bobs with the gait while walking, and stays up while carrying.
    const look = Math.sin(time * 0.37 + k) * 0.6 * (1 - w) * (this.still > 1 ? 1 : 0.4) * (1 - trick);
    const preen = this.kind === 'pelican' && !carrying && w < 0.1 ? Math.max(0, Math.sin(time * 0.5 + k)) ** 8 : 0;
    let nod = 0;
    if (trick > 0 && !own) nod = 0.55 * trick + Math.sin(time * 18) * 0.05 * trick; // a sniff along the ground
    if (trick > 0 && own) {
      switch (this.kind) {
        case 'cat': nod = 0.45 * trick; if (r.legs[0]) r.legs[0].pivot.rotation.x = -1.7 * trick + Math.sin(time * 9) * 0.25 * trick; break;
        case 'corgi': r.body.rotation.x += 0.35 * trick; r.body.position.y -= 0.04 * trick; if (r.tail) r.tail.rotation.y = Math.sin(time * 22) * 0.8; break;
        case 'goat': nod = 0.1 + Math.sin(time * 11) * 0.08 * trick; break;
        case 'pelican': r.wings.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * 1.2 * trick; }); break;
        case 'seal': r.flippers.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * Math.abs(Math.sin(time * 12)) * 0.9 * trick; }); nod = -0.3 * trick; break;
      }
    }
    if (lie > 0.01) nod += lie * (this.kind === 'cat' ? 0.15 : 0.3);
    r.head.rotation.set((carrying ? -0.18 : 0) + Math.sin(this.phase * 2) * 0.06 * w + preen * 0.9 + sit * 0.25 + nod, look + preen * 0.8, 0);
    if (r.tail) {
      const wag = this.kind === 'corgi' ? Math.sin(time * 14) * 0.6 * (1 - 0.6 * w)
        : this.kind === 'cat' ? Math.sin(time * 1.6 + k) * 0.35
        : this.kind === 'goat' ? Math.sin(time * 9) * 0.3 * (this.still > 0.5 ? 1 : 0.3)
        : Math.sin(this.phase) * 0.4 * w;
      r.tail.rotation.y = wag;
    }
    // The pelican flaps a little to keep its balance when it hurries; the seal paddles with its fore-flippers.
    if (!(trick > 0 && own)) {
      r.wings.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * (0.05 + Math.max(0, Math.sin(this.phase * 2)) * 0.6 * Math.max(0, w - 0.6)); });
      r.flippers.forEach((f) => { f.rotation.z = 0; });
    }
    r.flippers.forEach((f, i) => { f.rotation.x = Math.sin(this.phase + (i % 2) * 0.4) * 0.7 * w + Math.sin(time * 1.3 + k) * 0.1; });
  }
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Graphics PR 8: each kind's own idle trick (for tests and the idle name). */
const KIND_TRICK: Record<PetKind, string> = { cat: 'wash', corgi: 'bow', goat: 'chew', pelican: 'stretch', seal: 'clap' };

/** Where a carried parcel rides: body-local (the pelican's: head-local, in the pouch). */
const RIDE: Record<PetKind, [number, number, number]> = {
  corgi: [0, 0.6, -0.04], cat: [0, 0.55, -0.02], goat: [0, 0.9, -0.08], seal: [0, 0.55, -0.08], pelican: [0, -0.12, 0.2],
};

/** A collar in the owner's colour with a brass tag, round the neck (body-local; tilted along the neck). */
function addCollar(kit: Kit, kind: PetKind, rig: Rig, hex: string): void {
  const at: Record<PetKind, [number, number, number, number, number]> = { // x, y, z, ring radius, tilt
    corgi: [0, 0.4, 0.25, 0.12, 0.9], cat: [0, 0.4, 0.2, 0.1, 0.8], goat: [0, 0.74, 0.3, 0.1, 0.5],
    pelican: [0, 0.7, 0.14, 0.075, 0.3], seal: [0, 0.32, 0.22, 0.15, 1.0],
  };
  const [x, y, z, r, tilt] = at[kind];
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 6, 18), kit.variant(hex));
  ring.position.set(x, y, z);
  ring.rotation.x = Math.PI / 2 - tilt;
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 10).rotateX(Math.PI / 2), kit.variant('#e8b84a'));
  tag.position.set(0, -r - 0.02, 0);
  tag.rotation.x = -(Math.PI / 2 - tilt);
  ring.add(tag);
  rig.body.add(ring);
}

function build(kit: Kit, kind: PetKind, root: THREE.Group, coat: PetCoat = {}): Rig {
  const c = (key: string, hex: string) => coat[key] ?? hex;
  const body = new THREE.Group();
  root.add(body);
  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.8)));
    parent.add(m);
    return m;
  };
  const pivot = (parent: THREE.Object3D, x: number, y: number, z: number) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };
  /** A leg hanging from a hip pivot: swinging the pivot swings the leg. */
  const leg = (x: number, hip: number, z: number, len: number, r: number, hex: string, phase: number, back: boolean): Leg => {
    const p = pivot(body, x, hip, z);
    part(p, new THREE.CylinderGeometry(r, r * 0.9, len, 6), hex, 0, -len / 2, 0);
    return { pivot: p, phase, back };
  };
  const rig: Rig = { body, head: body, legs: [], wings: [], flippers: [] };
  // Diagonal pairs move together (a trot): front-left with back-right.
  const trot = (x: number, hip: number, zf: number, zb: number, len: number, r: number, hex: string) => {
    rig.legs.push(leg(-x, hip, zf, len, r, hex, 0, false), leg(x, hip, zb, len, r, hex, 0, true));
    rig.legs.push(leg(x, hip, zf, len, r, hex, Math.PI, false), leg(-x, hip, zb, len, r, hex, Math.PI, true));
  };

  if (kind === 'corgi') {
    const fur = c('fur', '#d98a3d'), light = c('light', '#fff6e6');
    part(body, new THREE.CapsuleGeometry(0.17, 0.42, 4, 10).rotateX(Math.PI / 2), fur, 0, 0.3, 0);
    if (coat.patch) for (const sx of [-1, 1]) part(body, new THREE.SphereGeometry(0.06, 8, 6), coat.patch, sx * 0.12, 0.38, 0.33); // tan cheeks
    part(body, new THREE.SphereGeometry(0.15, 10, 8).scale(1, 0.7, 1.2), light, 0, 0.25, 0.05);
    const head = rig.head = pivot(body, 0, 0.4, 0.3);
    part(head, new THREE.SphereGeometry(0.16, 12, 8), fur, 0, 0.05, 0.04);
    part(head, new THREE.SphereGeometry(0.08, 8, 6).scale(1, 0.8, 1.3), light, 0, 0.01, 0.18);
    part(head, new THREE.SphereGeometry(0.03, 6, 4), '#2a1d1a', 0, 0.03, 0.28);
    for (const sx of [-1, 1]) { part(head, new THREE.ConeGeometry(0.07, 0.18, 4), fur, sx * 0.09, 0.22, 0.02); part(head, new THREE.SphereGeometry(0.02, 6, 4), '#2a1d1a', sx * 0.06, 0.09, 0.17); }
    trot(0.09, 0.17, 0.2, -0.2, 0.15, 0.045, light);
    const tail = rig.tail = pivot(body, 0, 0.36, -0.33);
    part(tail, new THREE.SphereGeometry(0.06, 8, 6), light, 0, 0, -0.03);
  } else if (kind === 'cat') {
    const fur = c('fur', '#e8a05a'), light = c('light', '#fff1dc');
    part(body, new THREE.SphereGeometry(0.22, 12, 8).scale(0.8, 0.75, 1.3), fur, 0, 0.27, 0);
    if (coat.stripe) for (let i = 0; i < 3; i++) { // tabby stripes over the back
      part(body, new THREE.TorusGeometry(0.16, 0.018, 4, 12, Math.PI), coat.stripe, 0, 0.27, -0.12 + i * 0.1);
    }
    if (coat.patch) part(body, new THREE.SphereGeometry(0.1, 8, 6).scale(1, 0.6, 1.2), coat.patch, 0.08, 0.4, -0.05);
    if (coat.patch2) part(body, new THREE.SphereGeometry(0.08, 8, 6).scale(1, 0.6, 1.2), coat.patch2, -0.09, 0.38, 0.1);
    const head = rig.head = pivot(body, 0, 0.42, 0.24);
    part(head, new THREE.SphereGeometry(0.17, 12, 8), fur, 0, 0.03, 0.02);
    part(head, new THREE.SphereGeometry(0.08, 8, 6), light, 0, -0.01, 0.16);
    for (const sx of [-1, 1]) { part(head, new THREE.ConeGeometry(0.06, 0.12, 4), fur, sx * 0.09, 0.2, 0); part(head, new THREE.SphereGeometry(0.022, 6, 4), '#2a3a2a', sx * 0.065, 0.06, 0.155); }
    trot(0.08, 0.18, 0.15, -0.15, 0.18, 0.04, light);
    const tail = rig.tail = pivot(body, 0, 0.32, -0.26);
    const t = part(tail, new THREE.CylinderGeometry(0.035, 0.03, 0.42, 6), fur, 0, 0.12, -0.14);
    t.rotation.x = -0.6;
  } else if (kind === 'goat') {
    const coat = c('coat', '#efe8dc'), dark = c('dark', '#6b5a4a'), headHex = c('head', coat);
    part(body, new THREE.CapsuleGeometry(0.22, 0.42, 4, 10).rotateX(Math.PI / 2), coat, 0, 0.55, 0);
    const neck = part(body, new THREE.CylinderGeometry(0.09, 0.11, 0.3, 8), coat, 0, 0.74, 0.3);
    neck.rotation.x = 0.5;
    const head = rig.head = pivot(body, 0, 0.86, 0.36);
    part(head, new THREE.SphereGeometry(0.14, 10, 8).scale(0.9, 0.9, 1.2), headHex, 0, 0.06, 0.06);
    part(head, new THREE.ConeGeometry(0.04, 0.14, 6), headHex, 0, -0.12, 0.14);
    for (const sx of [-1, 1]) {
      const horn = part(head, new THREE.ConeGeometry(0.03, 0.18, 6), dark, sx * 0.06, 0.22, 0.02);
      horn.rotation.x = -0.5;
      part(head, new THREE.SphereGeometry(0.05, 6, 4).scale(1.6, 0.5, 0.8), headHex, sx * 0.15, 0.1, 0.02);
      part(head, new THREE.SphereGeometry(0.02, 6, 4), '#2a1d1a', sx * 0.07, 0.1, 0.18);
    }
    trot(0.12, 0.38, 0.24, -0.24, 0.38, 0.045, coat);
    const tail = rig.tail = pivot(body, 0, 0.66, -0.36);
    part(tail, new THREE.SphereGeometry(0.06, 8, 6), coat, 0, 0.02, -0.02);
  } else if (kind === 'pelican') {
    const white = c('white', '#f4f1ea'), bill = c('bill', '#f2a33a');
    part(body, new THREE.SphereGeometry(0.24, 12, 8).scale(0.85, 0.9, 1.25), white, 0, 0.45, 0);
    const neck = part(body, new THREE.CylinderGeometry(0.06, 0.08, 0.32, 8), white, 0, 0.75, 0.16);
    neck.rotation.x = 0.3;
    const head = rig.head = pivot(body, 0, 0.88, 0.2);
    part(head, new THREE.SphereGeometry(0.11, 10, 8), white, 0, 0.04, 0.02);
    const b = part(head, new THREE.ConeGeometry(0.07, 0.42, 6).rotateX(Math.PI / 2), bill, 0, -0.02, 0.26);
    b.scale.set(1, 0.6, 1);
    part(head, new THREE.SphereGeometry(0.07, 8, 6).scale(0.9, 1, 1.6), '#f6c56a', 0, -0.1, 0.2);
    for (const sx of [-1, 1]) {
      part(head, new THREE.SphereGeometry(0.02, 6, 4), '#2a1d1a', sx * 0.07, 0.07, 0.1);
      const wing = pivot(body, sx * 0.18, 0.58, 0);
      part(wing, new THREE.SphereGeometry(0.16, 8, 6).scale(0.3, 0.7, 1.2), c('wing', '#cfd4d8'), sx * 0.03, -0.1, -0.02);
      rig.wings.push(wing);
      rig.legs.push(leg(sx * 0.08, 0.24, 0, 0.24, 0.025, bill, sx < 0 ? 0 : Math.PI, false));
    }
  } else {
    // The seal pup: a long grey body that humps along on its fore-flippers, the tail flippers trailing.
    const grey = c('grey', '#9aa6ad'), belly = c('belly', '#d8dee0');
    part(body, new THREE.CapsuleGeometry(0.2, 0.5, 4, 12).rotateX(Math.PI / 2), grey, 0, 0.22, -0.05);
    if (coat.spots) for (const [x, z] of [[0.08, 0.05], [-0.1, -0.12], [0.05, -0.3], [-0.06, 0.18]] as const) {
      part(body, new THREE.SphereGeometry(0.045, 6, 4).scale(1, 0.4, 1), coat.spots, x, 0.41, z);
    }
    part(body, new THREE.SphereGeometry(0.17, 10, 8).scale(1, 0.6, 1.6), belly, 0, 0.13, 0);
    const head = rig.head = pivot(body, 0, 0.34, 0.3);
    part(head, new THREE.SphereGeometry(0.17, 12, 10), grey, 0, 0.04, 0.04);
    part(head, new THREE.SphereGeometry(0.08, 8, 6).scale(1.1, 0.8, 1), belly, 0, -0.01, 0.18);
    part(head, new THREE.SphereGeometry(0.03, 6, 4), '#2a2a30', 0, 0.02, 0.26);
    for (const sx of [-1, 1]) {
      part(head, new THREE.SphereGeometry(0.035, 8, 6), '#1c1c22', sx * 0.08, 0.09, 0.15);
      const f = pivot(body, sx * 0.17, 0.12, 0.16);
      part(f, new THREE.SphereGeometry(0.1, 8, 6).scale(0.35, 0.25, 1), grey, sx * 0.04, -0.06, 0.02);
      rig.flippers.push(f);
    }
    const tail = rig.tail = pivot(body, 0, 0.14, -0.42);
    for (const sx of [-1, 1]) part(tail, new THREE.SphereGeometry(0.09, 8, 6).scale(0.4, 0.2, 1), grey, sx * 0.06, 0, -0.08);
  }
  return rig;
}
