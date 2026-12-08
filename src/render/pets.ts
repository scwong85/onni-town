import * as THREE from 'three';
import type { PetKind } from '../sim/content';
import type { Kit } from './kit';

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

  constructor(kit: Kit, readonly kind: PetKind, seed = 0) {
    this.seed = seed;
    this.rig = build(kit, kind, this.group);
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
    // The head looks about while idle, bobs with the gait while walking, and stays up while carrying.
    const look = Math.sin(time * 0.37 + k) * 0.6 * (1 - w) * (this.still > 1 ? 1 : 0.4);
    const preen = this.kind === 'pelican' && !carrying && w < 0.1 ? Math.max(0, Math.sin(time * 0.5 + k)) ** 8 : 0;
    r.head.rotation.set((carrying ? -0.18 : 0) + Math.sin(this.phase * 2) * 0.06 * w + preen * 0.9 + sit * 0.25, look + preen * 0.8, 0);
    if (r.tail) {
      const wag = this.kind === 'corgi' ? Math.sin(time * 14) * 0.6 * (1 - 0.6 * w)
        : this.kind === 'cat' ? Math.sin(time * 1.6 + k) * 0.35
        : this.kind === 'goat' ? Math.sin(time * 9) * 0.3 * (this.still > 0.5 ? 1 : 0.3)
        : Math.sin(this.phase) * 0.4 * w;
      r.tail.rotation.y = wag;
    }
    // The pelican flaps a little to keep its balance when it hurries; the seal paddles with its fore-flippers.
    r.wings.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * (0.05 + Math.max(0, Math.sin(this.phase * 2)) * 0.6 * Math.max(0, w - 0.6)); });
    r.flippers.forEach((f, i) => { f.rotation.x = Math.sin(this.phase + (i % 2) * 0.4) * 0.7 * w + Math.sin(time * 1.3 + k) * 0.1; });
  }
}

const smooth = (x: number) => x * x * (3 - 2 * x);

function build(kit: Kit, kind: PetKind, root: THREE.Group): Rig {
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
    const fur = '#d98a3d', light = '#fff6e6';
    part(body, new THREE.CapsuleGeometry(0.17, 0.42, 4, 10).rotateX(Math.PI / 2), fur, 0, 0.3, 0);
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
    const fur = '#e8a05a', light = '#fff1dc';
    part(body, new THREE.SphereGeometry(0.22, 12, 8).scale(0.8, 0.75, 1.3), fur, 0, 0.27, 0);
    const head = rig.head = pivot(body, 0, 0.42, 0.24);
    part(head, new THREE.SphereGeometry(0.17, 12, 8), fur, 0, 0.03, 0.02);
    part(head, new THREE.SphereGeometry(0.08, 8, 6), light, 0, -0.01, 0.16);
    for (const sx of [-1, 1]) { part(head, new THREE.ConeGeometry(0.06, 0.12, 4), fur, sx * 0.09, 0.2, 0); part(head, new THREE.SphereGeometry(0.022, 6, 4), '#2a3a2a', sx * 0.065, 0.06, 0.155); }
    trot(0.08, 0.18, 0.15, -0.15, 0.18, 0.04, light);
    const tail = rig.tail = pivot(body, 0, 0.32, -0.26);
    const t = part(tail, new THREE.CylinderGeometry(0.035, 0.03, 0.42, 6), fur, 0, 0.12, -0.14);
    t.rotation.x = -0.6;
  } else if (kind === 'goat') {
    const coat = '#efe8dc', dark = '#6b5a4a';
    part(body, new THREE.CapsuleGeometry(0.22, 0.42, 4, 10).rotateX(Math.PI / 2), coat, 0, 0.55, 0);
    const neck = part(body, new THREE.CylinderGeometry(0.09, 0.11, 0.3, 8), coat, 0, 0.74, 0.3);
    neck.rotation.x = 0.5;
    const head = rig.head = pivot(body, 0, 0.86, 0.36);
    part(head, new THREE.SphereGeometry(0.14, 10, 8).scale(0.9, 0.9, 1.2), coat, 0, 0.06, 0.06);
    part(head, new THREE.ConeGeometry(0.04, 0.14, 6), coat, 0, -0.12, 0.14);
    for (const sx of [-1, 1]) {
      const horn = part(head, new THREE.ConeGeometry(0.03, 0.18, 6), dark, sx * 0.06, 0.22, 0.02);
      horn.rotation.x = -0.5;
      part(head, new THREE.SphereGeometry(0.05, 6, 4).scale(1.6, 0.5, 0.8), coat, sx * 0.15, 0.1, 0.02);
      part(head, new THREE.SphereGeometry(0.02, 6, 4), '#2a1d1a', sx * 0.07, 0.1, 0.18);
    }
    trot(0.12, 0.38, 0.24, -0.24, 0.38, 0.045, coat);
    const tail = rig.tail = pivot(body, 0, 0.66, -0.36);
    part(tail, new THREE.SphereGeometry(0.06, 8, 6), coat, 0, 0.02, -0.02);
  } else if (kind === 'pelican') {
    const white = '#f4f1ea', bill = '#f2a33a';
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
      part(wing, new THREE.SphereGeometry(0.16, 8, 6).scale(0.3, 0.7, 1.2), '#cfd4d8', sx * 0.03, -0.1, -0.02);
      rig.wings.push(wing);
      rig.legs.push(leg(sx * 0.08, 0.24, 0, 0.24, 0.025, bill, sx < 0 ? 0 : Math.PI, false));
    }
  } else {
    // The seal pup: a long grey body that humps along on its fore-flippers, the tail flippers trailing.
    const grey = '#9aa6ad', belly = '#d8dee0';
    part(body, new THREE.CapsuleGeometry(0.2, 0.5, 4, 12).rotateX(Math.PI / 2), grey, 0, 0.22, -0.05);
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
