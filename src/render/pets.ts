import * as THREE from 'three';
import type { PetKind } from '../sim/content';
import { bondHas } from '../sim/home';
import type { Kit } from './kit';
import { bakeParts, recolorTints, type Tint } from './bake';
import { paintSculpt, sculptGeometry, type Prim, type V3 } from './petsculpt';

/** M27: sculpted shapes, by their description (shared by every pet of a kind and coat pattern). */
const SCULPTS = new Map<string, THREE.BufferGeometry>();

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
  /** M27: the eyes, kept out of the bake so they can blink. */
  eyes: THREE.Object3D[];
  /** M27: the sculpted body and head, with the coat colours to repaint them in on an art-style change. */
  sculpts: { geo: THREE.BufferGeometry; hexes: string[] }[];
}

/** Gait per kind: steps per second at full trot, leg swing, how much the body bounces and rolls. */
const GAIT: Record<PetKind, { freq: number; swing: number; bounce: number; roll: number; pitch: number }> = {
  corgi: { freq: 13, swing: 0.9, bounce: 0.04, roll: 0.04, pitch: 0.05 },
  cat: { freq: 8, swing: 0.7, bounce: 0.02, roll: 0.03, pitch: 0.02 },
  goat: { freq: 9, swing: 0.75, bounce: 0.09, roll: 0.03, pitch: 0.1 },
  pelican: { freq: 6.5, swing: 0.6, bounce: 0.03, roll: 0.16, pitch: 0.03 },
  seal: { freq: 4.5, swing: 0.8, bounce: 0.06, roll: 0.05, pitch: 0.22 },
  fox: { freq: 11, swing: 0.85, bounce: 0.04, roll: 0.03, pitch: 0.04 },
  otter: { freq: 10, swing: 0.7, bounce: 0.07, roll: 0.06, pitch: 0.16 },
  puffin: { freq: 9, swing: 0.6, bounce: 0.03, roll: 0.2, pitch: 0.04 },
  owl: { freq: 7, swing: 0.5, bounce: 0.05, roll: 0.12, pitch: 0.03 },
  reindeer: { freq: 7.5, swing: 0.7, bounce: 0.06, roll: 0.02, pitch: 0.06 },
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
  /** M41: how far off the ground a flying one is (0 to 1). */
  private air = 0;
  /** M27: seconds to the next blink, and how far into one it is (s). */
  private blinkIn = 2;
  private blinkT = -1;
  private blinkRng = 1;
  /** M27 step 5: the owner's colour, what the bond shows (a bandana, a gold star), and a happy trick's clock. */
  private collarHex: string;
  private bondShown = -1;
  private extras: THREE.Group | null = null;
  private cheerT = 0;
  /** For tests: the bond level shown, the extras worn, and how many happy tricks so far. */
  bond = 0;
  worn: string[] = [];
  cheers = 0;

  /**
   * `coat`: the variant's colours; `collar`: the owner's courier colour, for a collar with a brass tag (Graphics PR 8),
   * so you can tell whose pet it is in co-op.
   */
  constructor(private kit: Kit, readonly kind: PetKind, seed = 0, coat: PetCoat = {}, collar?: string) {
    this.seed = seed;
    this.collarHex = collar ?? '#d9603b';
    this.blinkRng = (Math.floor(Math.abs(seed) * 9973) % 2147483646) + 1;
    this.blinkIn = 1 + (this.blinkRng % 2000) / 1000;
    this.rig = build(kit, kind, this.group, coat);
    if (collar) addCollar(kit, kind, this.rig, collar);
    // Graphics PR 8: one mesh and one outline per moving part (about 30 draw calls became about 8–12).
    const r = this.rig;
    const owners = new Set<THREE.Object3D>([r.body, r.head, ...(r.tail ? [r.tail] : []), ...r.legs.map((l) => l.pivot), ...r.wings, ...r.flippers]);
    this.tints = bakeParts(this.group, owners, kit, true);
    this.tintVersion = kit.styleVersion;
    this.repaint();
  }

  /** M27 step 5: what a bond level shows on the pet: a bandana in the owner's colour (♥5) and a gold star tag (♥8). */
  setBond(level: number): void {
    if (level === this.bondShown) return;
    this.bondShown = level; this.bond = level;
    this.extras?.removeFromParent();
    this.extras = null; this.worn = [];
    const [x, y, z, r, tilt] = COLLAR_AT[this.kind];
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.x = Math.PI / 2 - tilt;
    if (bondHas(level, 'bandana')) {
      const geo = new THREE.ConeGeometry(r * 0.95, r * 1.5, 3, 1).rotateX(Math.PI).scale(1, 1, 0.35);
      const m = new THREE.Mesh(geo, this.kit.variant(this.collarHex));
      m.position.set(0, -r * 1.05, 0.0);
      m.rotation.set(-(Math.PI / 2 - tilt), 0, 0);
      m.add(new THREE.Mesh(this.kit.hull(geo), this.kit.outlineMaterial(0.6)));
      g.add(m); this.worn.push('bandana');
    }
    if (bondHas(level, 'tag')) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0).scale(1, 1, 0.4), this.kit.variant('#ffd34d'));
      star.position.set(r * 0.7, -r * 0.7, 0.02);
      g.add(star); this.worn.push('tag');
    }
    if (g.children.length) { this.rig.body.add(g); this.extras = g; }
  }

  /** M27 step 5 (♥3): a happy hop and spin, when its courier delivers. */
  cheer(): void { this.cheerT = 0.9; this.cheers++; }

  /** M27: the sculpts' colours, toned for the current art style. */
  private repaint(): void {
    for (const sc of this.rig.sculpts) paintSculpt(sc.geo, sc.hexes.map((h) => this.kit.tone(h)));
  }

  /** M27: a blink every 2–5 s (now and then a double), 0.14 s each; lying down, the eyes droop half shut. */
  private blink(dt: number): void {
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      if (this.blinkT > 0.14) {
        this.blinkT = -1;
        this.blinkRng = (this.blinkRng * 16807) % 2147483647;
        this.blinkIn = this.blinkRng % 7 === 0 ? 0.2 : 2 + (this.blinkRng % 3000) / 1000;
      }
    } else if ((this.blinkIn -= dt) <= 0) { this.blinkT = 0; this.blinks++; }
    const shut = this.blinkT >= 0 ? Math.sin((this.blinkT / 0.14) * Math.PI) : 0;
    const open = Math.max(0.08, 1 - Math.max(shut, Math.min(1, Math.max(0, this.lie)) * 0.55));
    for (const e of this.rig.eyes) e.scale.y = open;
  }

  /** How many blinks so far (for tests). */
  blinks = 0;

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
    if (this.cheerT > 0) {
      this.cheerT = Math.max(0, this.cheerT - dt);
      const f = 1 - this.cheerT / 0.9;
      this.group.position.y += Math.sin(f * Math.PI) * 0.35;
      this.group.rotation.y += f * Math.PI * 2;
    }
    if (this.tintVersion !== this.kit.styleVersion) { this.tintVersion = this.kit.styleVersion; recolorTints(this.tints); this.repaint(); }
    this.blink(dt);

    const r = this.rig, w = this.walk, s = Math.sin(this.phase), k = this.seed;
    // Sitting down after standing a while (four-legged pets), else standing tall.
    const sit = this.kind !== 'seal' && !TWO_LEGS.has(this.kind) ? smooth(Math.min(1, Math.max(0, (this.still - 2.5) / 0.6))) * (carrying ? 0 : 1) : 0;
    r.body.position.y = Math.abs(s) * g.bounce * w * (this.kind === 'goat' ? 1.6 : 1) - sit * 0.06;
    r.body.rotation.z = Math.sin(this.phase * 0.5) * g.roll * w - Math.max(-0.25, Math.min(0.25, this.yawRate * 0.06));
    r.body.rotation.x = Math.cos(this.phase) * g.pitch * w - sit * 0.35;
    for (const leg of r.legs) {
      const swing = Math.sin(this.phase + leg.phase) * g.swing * w;
      leg.pivot.rotation.x = swing + (leg.back ? sit * 1.2 : -sit * 0.25);
    }
    // Graphics PR 8: lying down after 6 s (four-legged pets), legs tucked under.
    const four = this.kind !== 'seal' && !TWO_LEGS.has(this.kind);
    const lieTo = four && !carrying && this.still > 6 ? 1 : 0;
    this.lie += (lieTo - this.lie) * Math.min(1, dt * 3);
    const lie = smooth(Math.min(1, Math.max(0, this.lie)));
    if (lie > 0.01) {
      r.body.position.y -= lie * (this.kind === 'goat' ? 0.2 : this.kind === 'reindeer' ? 0.28 : 0.1);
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
    let nod = 0, spin = 0;
    if (trick > 0 && !own) nod = 0.55 * trick + Math.sin(time * 18) * 0.05 * trick; // a sniff along the ground
    if (trick > 0 && own) {
      switch (this.kind) {
        case 'otter': case 'cat': nod = 0.45 * trick; if (r.legs[0]) r.legs[0].pivot.rotation.x = -1.7 * trick + Math.sin(time * 9) * 0.25 * trick; break;
        case 'fox': case 'corgi': r.body.rotation.x += 0.35 * trick; r.body.position.y -= 0.04 * trick; if (r.tail) r.tail.rotation.y = Math.sin(time * 22) * 0.8; break;
        case 'reindeer': case 'goat': nod = 0.1 + Math.sin(time * 11) * 0.08 * trick; break;
        case 'puffin': case 'pelican': r.wings.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * 1.2 * trick; }); break;
        case 'seal': r.flippers.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * Math.abs(Math.sin(time * 12)) * 0.9 * trick; }); nod = -0.3 * trick; break;
        case 'owl': spin = Math.sin(trick * Math.PI / 2) * 2.4 * (Math.floor(cycle) % 4 === 1 ? 1 : -1); break; // all the way round to look behind it
      }
    }
    if (lie > 0.01) nod += lie * (this.kind === 'cat' ? 0.15 : 0.3);
    r.head.rotation.set((carrying ? -0.18 : 0) + Math.sin(this.phase * 2) * 0.06 * w + preen * 0.9 + sit * 0.25 + nod, look + spin + preen * 0.8, 0);
    if (r.tail) {
      const wag = this.kind === 'corgi' ? Math.sin(time * 14) * 0.6 * (1 - 0.6 * w)
        : this.kind === 'cat' || this.kind === 'fox' || this.kind === 'otter' ? Math.sin(time * 1.6 + k) * 0.35
        : this.kind === 'goat' || this.kind === 'reindeer' ? Math.sin(time * 9) * 0.3 * (this.still > 0.5 ? 1 : 0.3)
        : Math.sin(this.phase) * 0.4 * w;
      r.tail.rotation.y = wag;
    }
    // The pelican flaps a little to keep its balance when it hurries; the seal paddles with its fore-flippers.
    if (!(trick > 0 && own)) {
      r.wings.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * (0.05 + Math.max(0, Math.sin(this.phase * 2)) * 0.6 * Math.max(0, w - 0.6)); });
      r.flippers.forEach((f) => { f.rotation.z = 0; });
    }
    // M41: the puffin and the owl take wing when they hurry: up off the ground, beating, legs tucked back.
    if (FLIES.has(this.kind)) {
      this.air += ((moving && speed > 3.6 ? 1 : 0) - this.air) * Math.min(1, dt * 7);
      const a = this.air;
      if (a > 0.01) {
        const beat = Math.sin(time * (this.kind === 'puffin' ? 26 : 13));
        r.body.position.y += a * (0.5 + beat * 0.04);
        r.body.rotation.x += a * 0.55;
        r.body.rotation.z *= 1 - a;
        r.head.rotation.x -= a * 0.5;
        r.wings.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * (0.1 * (1 - a) + a * (1.35 + beat * 0.65)) * -1; });
        for (const leg of r.legs) leg.pivot.rotation.x += (1.2 - leg.pivot.rotation.x) * a;
      }
    }
    r.flippers.forEach((f, i) => { f.rotation.x = Math.sin(this.phase + (i % 2) * 0.4) * 0.7 * w + Math.sin(time * 1.3 + k) * 0.1; });
  }
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Graphics PR 8: each kind's own idle trick (for tests and the idle name). */
const KIND_TRICK: Record<PetKind, string> = { cat: 'wash', corgi: 'bow', goat: 'chew', pelican: 'stretch', seal: 'clap', fox: 'bow', otter: 'wash', puffin: 'stretch', owl: 'turn', reindeer: 'chew' };

/** M41: the kinds that stand on two legs (they never sit or lie down), and the two that fly when they hurry. */
const TWO_LEGS: ReadonlySet<PetKind> = new Set(['pelican', 'puffin', 'owl']);
const FLIES: ReadonlySet<PetKind> = new Set(['puffin', 'owl']);

/** Where a carried parcel rides: body-local (the pelican's: head-local, in the pouch). */
const RIDE: Record<PetKind, [number, number, number]> = {
  corgi: [0, 0.6, -0.04], cat: [0, 0.55, -0.02], goat: [0, 0.9, -0.08], seal: [0, 0.55, -0.08], pelican: [0, -0.12, 0.2],
  fox: [0, 0.55, -0.03], otter: [0, 0.45, -0.05], puffin: [0, 0.82, 0.02], owl: [0, 0.98, 0], reindeer: [0, 1.02, -0.08],
};

/** A collar in the owner's colour with a brass tag, round the neck (body-local; tilted along the neck). */
const COLLAR_AT: Record<PetKind, [number, number, number, number, number]> = { // x, y, z, ring radius, tilt
  corgi: [0, 0.4, 0.25, 0.12, 0.9], cat: [0, 0.4, 0.2, 0.1, 0.8], goat: [0, 0.74, 0.3, 0.1, 0.5],
  pelican: [0, 0.7, 0.14, 0.075, 0.3], seal: [0, 0.32, 0.22, 0.15, 1.0],
  fox: [0, 0.4, 0.21, 0.1, 0.8], otter: [0, 0.32, 0.26, 0.1, 0.9],
  puffin: [0, 0.44, 0.06, 0.12, 0.25], owl: [0, 0.5, 0.03, 0.16, 0.15], reindeer: [0, 0.84, 0.37, 0.12, 0.6],
};
function addCollar(kit: Kit, kind: PetKind, rig: Rig, hex: string): void {
  const [x, y, z, r, tilt] = COLLAR_AT[kind];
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
    part(p, new THREE.CylinderGeometry(r, r * 0.9, len, 10), hex, 0, -len / 2, 0);
    return { pivot: p, phase, back };
  };
  const rig: Rig = { body, head: body, legs: [], wings: [], flippers: [], eyes: [], sculpts: [] };
  /**
   * M27 (to match the couriers' painted faces): a glossy dark eye with a white catch-light, kept out of the bake so
   * it can blink, and a soft blush below it.
   */
  const eye = (parent: THREE.Object3D, sx: number, x: number, y: number, z: number, r0: number, hex = '#241a18', blush = '#f3a0a0') => {
    const r = r0 * 1.25;
    const g = pivot(parent, sx * x, y, z);
    g.userData.noBake = true;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10).scale(1, 1.2, 0.6), kit.variant(hex));
    ball.rotation.y = sx * 0.35;
    g.add(ball);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.36, 8, 6), kit.variant('#ffffff'));
    shine.position.set(sx * r * 0.2, r * 0.45, r * 0.45);
    g.add(shine);
    rig.eyes.push(g);
    if (blush) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 10, 8).scale(1.3, 0.6, 0.3), kit.variant(blush));
      b.position.set(sx * (x + r * 0.5), y - r * 1.6, z - r * 0.3);
      b.rotation.y = sx * 0.5;
      parent.add(b);
    }
  };


  // M27: body and head are sculpts (render/petsculpt.ts): one smooth surface each, markings painted in.
  type P = Prim;
  const E = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col = 0, k = 0.05, rot?: V3): P => ({ t: 'ell', c: [cx, cy, cz], r: [rx, ry, rz], col, k, rot });
  const C = (a: V3, b: V3, ra: number, rb: number, col = 0, k = 0.04): P => ({ t: 'cap', a, b, ra, rb, col, k });
  const paint = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col: number, soft = 0.3, rot?: V3): P => ({ t: 'paint', c: [cx, cy, cz], r: [rx, ry, rz], col, soft, rot });
  /** Both sides of the head or body (x mirrored). */
  const both = (f: (sx: number) => P[]): P[] => [...f(-1), ...f(1)];
  const sculpt = (parent: THREE.Object3D, prims: P[], hexes: string[], step = 0.011) => {
    const key = JSON.stringify([prims, step]);
    let base = SCULPTS.get(key);
    if (!base) { base = sculptGeometry({ prims, step }); SCULPTS.set(key, base); }
    // Its own colours over the shared shape.
    const geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'sheen'] as const) geo.setAttribute(name, base.attributes[name]!);
    geo.setIndex(base.index);
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(base.attributes.position!.count * 3), 3));
    geo.userData.pal = base.userData.pal;
    geo.boundingSphere = base.boundingSphere;
    const m = new THREE.Mesh(geo, kit.characterMaterial());
    m.castShadow = true;
    m.userData.noBake = true;
    const hull = new THREE.Mesh(base, kit.outlineMaterial(0.8));
    hull.userData.hull = true;
    m.add(hull);
    parent.add(m);
    rig.sculpts.push({ geo, hexes });
    return m;
  };
  /** A leg: tapered, rounded, with a paw. */
  const paw = (x: number, hip: number, z: number, len: number, r: number, hex: string, phase: number, back: boolean, hoof?: string): Leg => {
    const p = pivot(body, x, hip, z);
    // One smooth turned shape from inside the body to the ankle: a full thigh narrowing to the ankle (no seams for
    // the outline to ring), then a paw (or a hoof).
    const top = r * 1.6, prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, y = top - (len + top) * t;
      const w = t < 0.08 ? Math.sin((t / 0.08) * Math.PI / 2) : 1; // rounded top
      prof.push(new THREE.Vector2(Math.max(0.001, r * (1.35 - 0.55 * smooth(Math.min(1, t * 1.4))) * w), y));
    }
    part(p, new THREE.LatheGeometry(prof.reverse(), 16), hex, 0, 0, 0); // bottom to top: faces out
    if (hoof) part(p, new THREE.CylinderGeometry(r * 0.8, r * 0.95, r * 1.4, 16, 1), hoof, 0, -len + r * 0.7, 0);
    else part(p, new THREE.SphereGeometry(r * 1.15, 16, 10).scale(1, 0.7, 1.35), hex, 0, -len + r * 0.35, r * 0.25);
    return { pivot: p, phase, back };
  };
  // Diagonal pairs move together (a trot): front-left with back-right.
  const trotPaws = (x: number, hip: number, zf: number, zb: number, len: number, r: number, hex: string, hoof?: string) => {
    rig.legs.push(paw(-x, hip, zf, len, r, hex, 0, false, hoof), paw(x, hip, zb, len, r, hex, 0, true, hoof));
    rig.legs.push(paw(x, hip, zf, len, r, hex, Math.PI, false, hoof), paw(-x, hip, zb, len, r, hex, Math.PI, true, hoof));
  };

  if (kind === 'corgi') {
    const fur = c('fur', '#d98a3d'), light = c('light', '#fff6e6'), patch = coat.patch;
    sculpt(body, [
      E(0, 0.31, 0, 0.17, 0.155, 0.27), E(0, 0.31, 0.19, 0.155, 0.16, 0.13), E(0, 0.32, -0.21, 0.16, 0.15, 0.13),
      C([0, 0.34, 0.2], [0, 0.42, 0.3], 0.115, 0.1, 0, 0.06),
      paint(0, 0.19, 0.08, 0.15, 0.11, 0.34, 1, 0.45), paint(0, 0.33, 0.33, 0.1, 0.15, 0.08, 1, 0.5),
    ], [fur, light]);
    const head = rig.head = pivot(body, 0, 0.4, 0.3);
    sculpt(head, [
      E(0, 0.05, 0.03, 0.15, 0.135, 0.135), ...both((sx) => [E(sx * 0.075, -0.005, 0.09, 0.075, 0.065, 0.075)]),
      E(0, 0.0, 0.17, 0.072, 0.06, 0.1, 1, 0.06), E(0, 0.03, 0.272, 0.032, 0.024, 0.022, 2, 0.012),
      ...both((sx) => [C([sx * 0.075, 0.14, 0], [sx * 0.11, 0.3, -0.01], 0.062, 0.012, 0, 0.035), paint(sx * 0.095, 0.21, 0.02, 0.03, 0.065, 0.03, 3, 0.4)]),
      paint(0, 0.08, 0.14, 0.03, 0.12, 0.09, 1, 0.5), paint(0, -0.04, 0.12, 0.09, 0.05, 0.12, 1, 0.5),
      ...(patch ? both((sx) => [paint(sx * 0.1, 0.0, 0.08, 0.06, 0.05, 0.06, 4, 0.5)]) : []),
    ], [fur, light, '#2a1d1a', '#f2b9a0', patch ?? fur]);
    part(head, new THREE.SphereGeometry(0.012, 8, 6), '#fff6e6', 0.01, 0.042, 0.29); // the nose's shine
    for (const sx of [-1, 1]) eye(head, sx, 0.066, 0.085, 0.15, 0.034);
    trotPaws(0.09, 0.2, 0.2, -0.2, 0.18, 0.045, light);
    const tail = rig.tail = pivot(body, 0, 0.36, -0.33);
    part(tail, new THREE.SphereGeometry(0.065, 14, 10).scale(1, 0.9, 1.2), fur, 0, 0, -0.03);
  } else if (kind === 'cat') {
    const fur = c('fur', '#e8a05a'), light = c('light', '#fff1dc');
    sculpt(body, [
      E(0, 0.27, 0, 0.14, 0.135, 0.23), E(0, 0.29, 0.13, 0.125, 0.14, 0.12), E(0, 0.28, -0.14, 0.14, 0.14, 0.12),
      C([0, 0.32, 0.15], [0, 0.42, 0.24], 0.09, 0.08, 0, 0.06),
      paint(0, 0.16, 0.06, 0.12, 0.1, 0.3, 1, 0.45), paint(0, 0.33, 0.24, 0.08, 0.12, 0.07, 1, 0.5),
      ...(coat.stripe ? [0, 1, 2].map((i) => paint(0, 0.43, -0.13 + i * 0.1, 0.2, 0.13, 0.022, 2, 0.4)) : []),
      ...(coat.patch ? [paint(0.08, 0.4, -0.05, 0.1, 0.07, 0.12, 3, 0.4)] : []),
      ...(coat.patch2 ? [paint(-0.09, 0.38, 0.1, 0.08, 0.07, 0.1, 4, 0.4)] : []),
    ], [fur, light, coat.stripe ?? fur, coat.patch ?? fur, coat.patch2 ?? fur]);
    const head = rig.head = pivot(body, 0, 0.42, 0.24);
    sculpt(head, [
      E(0, 0.03, 0.02, 0.155, 0.135, 0.135), ...both((sx) => [E(sx * 0.07, -0.025, 0.08, 0.08, 0.062, 0.07)]),
      E(0, -0.025, 0.14, 0.058, 0.044, 0.05, 1, 0.04), E(0, 0.005, 0.18, 0.02, 0.015, 0.012, 2, 0.006),
      ...both((sx) => [C([sx * 0.08, 0.1, 0], [sx * 0.11, 0.24, -0.01], 0.062, 0.008, 0, 0.03), paint(sx * 0.1, 0.17, 0.03, 0.025, 0.05, 0.03, 2, 0.4)]),
      ...(coat.stripe ? [paint(0, 0.15, 0.08, 0.025, 0.05, 0.12, 3, 0.4), ...both((sx) => [paint(sx * 0.13, 0.03, 0.04, 0.02, 0.05, 0.06, 3, 0.4)])] : []),
    ], [fur, light, '#f2a0a8', coat.stripe ?? fur]);
    for (const sx of [-1, 1]) eye(head, sx, 0.068, 0.055, 0.135, 0.036, '#22301f');
    trotPaws(0.08, 0.2, 0.15, -0.15, 0.2, 0.04, light);
    const tail = rig.tail = pivot(body, 0, 0.32, -0.26);
    const t = part(tail, new THREE.CylinderGeometry(0.03, 0.042, 0.42, 14, 4), fur, 0, 0.12, -0.14);
    t.rotation.x = -0.6;
    part(t, new THREE.SphereGeometry(0.03, 12, 8), fur, 0, 0.21, 0);
  } else if (kind === 'goat') {
    const fleece = c('coat', '#efe8dc'), dark = c('dark', '#6b5a4a'), headHex = c('head', fleece);
    sculpt(body, [
      E(0, 0.56, 0, 0.2, 0.19, 0.32), E(0, 0.58, 0.21, 0.17, 0.18, 0.15), E(0, 0.6, -0.23, 0.18, 0.17, 0.14),
      C([0, 0.62, 0.24], [0, 0.82, 0.35], 0.1, 0.08, 0, 0.07),
    ], [fleece]);
    const head = rig.head = pivot(body, 0, 0.86, 0.36);
    sculpt(head, [
      E(0, 0.06, 0.03, 0.115, 0.115, 0.125), C([0, 0.03, 0.08], [0, -0.05, 0.2], 0.085, 0.058, 0, 0.05),
      paint(0, -0.05, 0.245, 0.05, 0.035, 0.03, 2, 0.4),
      C([0, -0.09, 0.17], [0, -0.18, 0.15], 0.03, 0.008, 0, 0.02),
      ...both((sx) => [C([sx * 0.045, 0.15, 0.02], [sx * 0.08, 0.31, -0.09], 0.03, 0.009, 1, 0.012), E(sx * 0.14, 0.08, 0.01, 0.08, 0.028, 0.04, 0, 0.02, [0, 0, sx * 0.45])]),
    ], [headHex, dark, '#3a2e2a']);
    for (const sx of [-1, 1]) eye(head, sx, 0.075, 0.095, 0.13, 0.03, '#2a1d1a', '');
    trotPaws(0.12, 0.42, 0.24, -0.24, 0.42, 0.052, fleece, '#4a3a30');
    const tail = rig.tail = pivot(body, 0, 0.66, -0.36);
    part(tail, new THREE.SphereGeometry(0.06, 14, 10).scale(1, 1.3, 0.8), fleece, 0, 0.03, -0.02);
  } else if (kind === 'pelican') {
    const white = c('white', '#f4f1ea'), bill = c('bill', '#f2a33a');
    sculpt(body, [
      E(0, 0.45, 0, 0.2, 0.22, 0.28, 0, 0.05, [-0.2, 0, 0]), E(0, 0.43, -0.27, 0.1, 0.05, 0.1, 0, 0.05),
      C([0, 0.58, 0.14], [0, 0.86, 0.2], 0.085, 0.058, 0, 0.06),
      paint(0, 0.48, -0.2, 0.22, 0.14, 0.14, 1, 0.5),
    ], [white, c('wing', '#cfd4d8')]);
    const head = rig.head = pivot(body, 0, 0.88, 0.2);
    sculpt(head, [
      E(0, 0.04, 0.02, 0.1, 0.1, 0.11), C([0, 0.0, 0.08], [0, -0.015, 0.46], 0.045, 0.018, 1, 0.025),
      E(0, -0.08, 0.22, 0.05, 0.06, 0.16, 2, 0.03), E(0, -0.03, 0.465, 0.02, 0.022, 0.02, 1, 0.01),
    ], [white, bill, '#f6c56a']);
    for (const sx of [-1, 1]) {
      eye(head, sx, 0.072, 0.07, 0.09, 0.028, '#2a1d1a', '');
      const wing = pivot(body, sx * 0.18, 0.58, 0);
      part(wing, new THREE.SphereGeometry(0.16, 16, 12).scale(0.3, 0.7, 1.2), c('wing', '#cfd4d8'), sx * 0.03, -0.1, -0.02);
      rig.wings.push(wing);
      rig.legs.push(leg(sx * 0.08, 0.24, 0, 0.24, 0.025, bill, sx < 0 ? 0 : Math.PI, false));
      part(rig.legs[rig.legs.length - 1]!.pivot, new THREE.SphereGeometry(0.05, 12, 6).scale(1, 0.25, 1.3), bill, 0, -0.235, 0.03); // webbed foot
    }
  } else if (kind === 'fox') {
    const fur = c('fur', '#d9662e'), light = c('light', '#fff1dc'), dark = c('dark', '#4a2c22');
    sculpt(body, [
      E(0, 0.29, 0, 0.13, 0.13, 0.25), E(0, 0.3, 0.15, 0.12, 0.14, 0.12), E(0, 0.29, -0.16, 0.12, 0.12, 0.11),
      C([0, 0.34, 0.16], [0, 0.43, 0.26], 0.09, 0.08, 0, 0.06),
      paint(0, 0.18, 0.08, 0.11, 0.1, 0.3, 1, 0.45), paint(0, 0.34, 0.27, 0.09, 0.13, 0.08, 1, 0.5),
    ], [fur, light]);
    const head = rig.head = pivot(body, 0, 0.43, 0.26);
    sculpt(head, [
      E(0, 0.04, 0.02, 0.14, 0.12, 0.12), ...both((sx) => [E(sx * 0.085, -0.015, 0.05, 0.07, 0.055, 0.06, 1, 0.04)]),
      C([0, -0.01, 0.09], [0, -0.03, 0.23], 0.062, 0.022, 0, 0.04), E(0, -0.04, 0.16, 0.045, 0.035, 0.08, 1, 0.03),
      E(0, -0.025, 0.25, 0.022, 0.018, 0.016, 2, 0.006),
      ...both((sx) => [C([sx * 0.075, 0.11, 0], [sx * 0.12, 0.29, -0.02], 0.065, 0.006, 0, 0.03), paint(sx * 0.115, 0.26, -0.015, 0.035, 0.055, 0.035, 2, 0.4)]),
    ], [fur, light, dark]);
    for (const sx of [-1, 1]) eye(head, sx, 0.062, 0.06, 0.12, 0.03);
    trotPaws(0.075, 0.22, 0.16, -0.16, 0.22, 0.035, dark);
    const tail = rig.tail = pivot(body, 0, 0.3, -0.27);
    sculpt(tail, [C([0, 0, 0], [0, 0.06, -0.3], 0.05, 0.11, 0, 0.04), E(0, 0.07, -0.34, 0.085, 0.085, 0.11, 0, 0.04), paint(0, 0.08, -0.43, 0.1, 0.1, 0.09, 1, 0.4)], [fur, light]);
  } else if (kind === 'otter') {
    const fur = c('fur', '#7a5236'), light = c('light', '#e3c9a6'), dark = c('dark', '#3f2a1c');
    sculpt(body, [
      E(0, 0.2, 0, 0.14, 0.12, 0.3), E(0, 0.23, 0.18, 0.12, 0.13, 0.13), C([0, 0.26, 0.2], [0, 0.36, 0.3], 0.09, 0.08, 0, 0.06),
      paint(0, 0.09, 0.08, 0.12, 0.09, 0.34, 1, 0.45), paint(0, 0.26, 0.32, 0.09, 0.11, 0.08, 1, 0.5),
    ], [fur, light]);
    const head = rig.head = pivot(body, 0, 0.36, 0.3);
    sculpt(head, [
      E(0, 0.02, 0.03, 0.13, 0.105, 0.12), E(0, -0.015, 0.13, 0.08, 0.052, 0.06, 1, 0.04), E(0, 0.005, 0.19, 0.03, 0.022, 0.018, 2, 0.008),
      ...both((sx) => [E(sx * 0.1, 0.1, -0.01, 0.035, 0.035, 0.022, 0, 0.015)]),
    ], [fur, light, dark]);
    for (const sx of [-1, 1]) eye(head, sx, 0.058, 0.05, 0.125, 0.028);
    trotPaws(0.09, 0.14, 0.18, -0.18, 0.13, 0.038, dark);
    const tail = rig.tail = pivot(body, 0, 0.17, -0.3);
    sculpt(tail, [C([0, 0, 0], [0, -0.06, -0.36], 0.085, 0.022, 0, 0.04)], [fur]);
  } else if (kind === 'puffin') {
    const dark = c('dark', '#2b2d36'), white = c('white', '#fbf7ee'), bill = c('bill', '#e8622c'), band = c('band', '#f3c04a');
    sculpt(body, [
      E(0, 0.33, 0, 0.16, 0.19, 0.17, 0, 0.05, [-0.15, 0, 0]), E(0, 0.24, -0.17, 0.07, 0.035, 0.08, 0, 0.05),
      C([0, 0.42, 0.02], [0, 0.5, 0.04], 0.12, 0.11, 0, 0.06),
      paint(0, 0.27, 0.14, 0.135, 0.17, 0.12, 1, 0.3),
    ], [dark, white]);
    const head = rig.head = pivot(body, 0, 0.55, 0.04);
    // The bill is tall and thin, in bands: slate at the root, yellow, then orange.
    sculpt(head, [
      E(0, 0.05, 0.0, 0.125, 0.125, 0.125), ...both((sx) => [paint(sx * 0.1, 0.045, 0.06, 0.07, 0.085, 0.09, 1, 0.25)]),
      E(0, 0.02, 0.14, 0.03, 0.075, 0.05, 2, 0.02), E(0, 0.015, 0.185, 0.027, 0.066, 0.03, 3, 0.012), E(0, 0.0, 0.23, 0.024, 0.052, 0.05, 4, 0.012),
    ], [dark, white, '#5d6472', band, bill]);
    for (const sx of [-1, 1]) {
      eye(head, sx, 0.074, 0.07, 0.092, 0.026, '#241a18', '');
      const wing = pivot(body, sx * 0.145, 0.43, 0);
      part(wing, new THREE.SphereGeometry(0.15, 16, 12).scale(0.24, 0.95, 0.6), dark, sx * 0.015, -0.11, -0.02);
      rig.wings.push(wing);
      rig.legs.push(leg(sx * 0.07, 0.16, 0.02, 0.15, 0.022, bill, sx < 0 ? 0 : Math.PI, false));
      part(rig.legs[rig.legs.length - 1]!.pivot, new THREE.SphereGeometry(0.055, 12, 6).scale(1, 0.25, 1.35), bill, 0, -0.145, 0.04); // webbed foot
    }
  } else if (kind === 'owl') {
    const fur = c('fur', '#a9794d'), light = c('light', '#f0dfc2'), dark = c('dark', '#5f4029');
    sculpt(body, [
      E(0, 0.35, 0, 0.2, 0.25, 0.18), E(0, 0.5, 0.0, 0.17, 0.12, 0.15, 0, 0.06), E(0, 0.17, -0.17, 0.09, 0.04, 0.1, 0, 0.05),
      paint(0, 0.33, 0.15, 0.15, 0.21, 0.1, 1, 0.35),
      // Streaks down its front.
      ...([[-0.07, 0.42], [0.07, 0.42], [0, 0.36], [-0.09, 0.3], [0.09, 0.3], [0, 0.24]] as const).map(([x, y]) => paint(x, y, 0.17, 0.022, 0.04, 0.12, 2, 0.3)),
    ], [fur, light, dark]);
    const head = rig.head = pivot(body, 0, 0.6, 0.01);
    sculpt(head, [
      E(0, 0.07, 0.0, 0.175, 0.145, 0.15),
      ...both((sx) => [paint(sx * 0.07, 0.075, 0.14, 0.078, 0.09, 0.07, 1, 0.18), C([sx * 0.1, 0.17, 0], [sx * 0.135, 0.26, -0.01], 0.045, 0.01, 0, 0.03)]),
      paint(0, 0.19, 0.12, 0.03, 0.08, 0.06, 2, 0.4), C([0, 0.055, 0.145], [0, 0.015, 0.17], 0.022, 0.008, 3, 0.01),
    ], [fur, light, dark, '#e0a63a']);
    for (const sx of [-1, 1]) {
      eye(head, sx, 0.07, 0.085, 0.142, 0.036, '#241a18', '');
      const wing = pivot(body, sx * 0.18, 0.5, 0);
      part(wing, new THREE.SphereGeometry(0.2, 16, 12).scale(0.24, 1, 0.65), dark, sx * 0.015, -0.16, -0.02);
      rig.wings.push(wing);
      rig.legs.push(leg(sx * 0.08, 0.12, 0.03, 0.11, 0.032, light, sx < 0 ? 0 : Math.PI, false));
      part(rig.legs[rig.legs.length - 1]!.pivot, new THREE.SphereGeometry(0.05, 12, 6).scale(1, 0.4, 1.3), light, 0, -0.1, 0.03);
    }
  } else if (kind === 'reindeer') {
    const fleece = c('coat', '#8a6547'), light = c('light', '#eadfce'), dark = c('dark', '#4d382a'), horn = '#c9ae8a';
    sculpt(body, [
      E(0, 0.68, 0, 0.2, 0.19, 0.34), E(0, 0.7, 0.22, 0.17, 0.19, 0.16), E(0, 0.71, -0.25, 0.18, 0.17, 0.14),
      C([0, 0.74, 0.27], [0, 0.93, 0.42], 0.125, 0.095, 0, 0.07),
      paint(0, 0.82, 0.42, 0.12, 0.15, 0.1, 1, 0.45), paint(0, 0.54, 0, 0.13, 0.1, 0.3, 1, 0.45), paint(0, 0.72, -0.4, 0.12, 0.12, 0.05, 1, 0.45),
    ], [fleece, light]);
    const head = rig.head = pivot(body, 0, 0.98, 0.44);
    sculpt(head, [
      E(0, 0.05, 0.03, 0.115, 0.115, 0.125), C([0, 0.02, 0.09], [0, -0.05, 0.24], 0.085, 0.065, 0, 0.05),
      paint(0, -0.05, 0.27, 0.075, 0.07, 0.06, 1, 0.4), E(0, -0.025, 0.3, 0.032, 0.024, 0.018, 2, 0.01),
      ...both((sx) => [E(sx * 0.15, 0.07, -0.01, 0.075, 0.028, 0.04, 0, 0.02, [0, 0, sx * 0.3])]),
    ], [fleece, light, dark]);
    // Antlers: a beam curving back and up, a brow tine and two points at the top.
    const antler = (sx: number) => [
      C([sx * 0.05, 0.14, 0.02], [sx * 0.13, 0.3, -0.09], 0.023, 0.02, 0, 0.012), C([sx * 0.13, 0.3, -0.09], [sx * 0.17, 0.47, -0.03], 0.02, 0.015, 0, 0.012),
      C([sx * 0.17, 0.47, -0.03], [sx * 0.13, 0.57, 0.06], 0.015, 0.009, 0, 0.012), C([sx * 0.07, 0.19, 0.0], [sx * 0.065, 0.26, 0.13], 0.017, 0.01, 0, 0.012),
      C([sx * 0.15, 0.39, -0.06], [sx * 0.23, 0.47, -0.11], 0.015, 0.009, 0, 0.012),
    ];
    sculpt(head, both(antler), [horn], 0.009);
    for (const sx of [-1, 1]) eye(head, sx, 0.077, 0.075, 0.13, 0.03, '#2a1d1a', '');
    trotPaws(0.12, 0.54, 0.25, -0.25, 0.54, 0.05, fleece, dark);
    const tail = rig.tail = pivot(body, 0, 0.78, -0.39);
    part(tail, new THREE.SphereGeometry(0.055, 14, 10).scale(1, 1.3, 0.8), light, 0, 0.02, -0.02);
  } else {
    // The seal pup: a long grey body that humps along on its fore-flippers, the tail flippers trailing.
    const grey = c('grey', '#9aa6ad'), belly = c('belly', '#d8dee0');
    sculpt(body, [
      E(0, 0.23, 0.0, 0.2, 0.19, 0.3, 0, 0.08), C([0, 0.2, -0.1], [0, 0.15, -0.4], 0.17, 0.08, 0, 0.08),
      C([0, 0.28, 0.12], [0, 0.34, 0.28], 0.17, 0.15, 0, 0.08),
      paint(0, 0.08, 0.0, 0.17, 0.12, 0.42, 1, 0.45),
      ...(coat.spots ? ([[0.08, 0.05], [-0.1, -0.12], [0.05, -0.3], [-0.06, 0.18], [0.12, -0.18]] as const).map(([x, z]) => paint(x, 0.41, z, 0.05, 0.05, 0.05, 2, 0.4)) : []),
    ], [grey, belly, coat.spots ?? grey]);
    const head = rig.head = pivot(body, 0, 0.34, 0.3);
    sculpt(head, [
      E(0, 0.04, 0.04, 0.165, 0.145, 0.155), E(0, -0.01, 0.17, 0.085, 0.062, 0.07, 1, 0.05),
      ...both((sx) => [E(sx * 0.035, -0.02, 0.215, 0.04, 0.034, 0.03, 1, 0.02)]), E(0, 0.02, 0.25, 0.03, 0.02, 0.015, 2, 0.006),
    ], [grey, belly, '#2a2a30']);
    for (const sx of [-1, 1]) {
      eye(head, sx, 0.08, 0.085, 0.15, 0.042, '#1c1c22', '#e8b0b4');
      const f = pivot(body, sx * 0.17, 0.12, 0.16);
      part(f, new THREE.SphereGeometry(0.1, 16, 10).scale(0.35, 0.25, 1), grey, sx * 0.04, -0.06, 0.02);
      rig.flippers.push(f);
    }
    const tail = rig.tail = pivot(body, 0, 0.14, -0.42);
    for (const sx of [-1, 1]) part(tail, new THREE.SphereGeometry(0.09, 16, 10).scale(0.4, 0.2, 1), grey, sx * 0.06, 0, -0.08);
  }
  // M27: big heads, like the couriers' (chibi proportions).
  rig.head.scale.setScalar(HEAD_SCALE[kind]);
  return rig;
}

/** M27: how much bigger each kind's head is drawn than its build above (the couriers are chibi). */
const HEAD_SCALE: Record<PetKind, number> = { corgi: 1.3, cat: 1.3, goat: 1.2, pelican: 1.15, seal: 1.15, fox: 1.3, otter: 1.25, puffin: 1.15, owl: 1.15, reindeer: 1.15 };
