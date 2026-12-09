import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * Faces, hair and figures for townsfolk, passers-by and (Graphics PR 7) the couriers, who get one face per expression.
 * Everything here is Head-local or root-local: the head is a sphere of radius 0.44 (scaled 1, 0.95, 0.96)
 * at the Head node, its face looks along +z; the body's root has the feet at y 0 and the head at y 1.32.
 */
export type EyeStyle = 'round' | 'wide' | 'smile' | 'narrow' | 'dot' | 'sleepy';
export type BrowStyle = 'thin' | 'thick' | 'bushy' | 'arched' | 'worried' | 'none';
export type MouthStyle = 'smile' | 'grin' | 'flat' | 'o' | 'smirk' | 'cat';
export type HairStyle = 'short' | 'crop' | 'bald' | 'swept' | 'spiky' | 'bob' | 'long' | 'ponytail' | 'braids' | 'curly';

export interface Face {
  eyes: EyeStyle;
  /** Iris colour (round / wide eyes). */
  iris?: string;
  brows?: BrowStyle;
  mouth?: MouthStyle;
  /** Upper lashes with a flick at the outer corner. */
  lashes?: boolean;
  /** Lip colour (otherwise the mouth is a dark line). */
  lips?: string;
  freckles?: boolean;
  blush?: boolean;
  nose?: boolean;
  /** Laugh lines and crow's feet: an older face. */
  wrinkles?: boolean;
  /** Stubble on the jaw (a shade of the hair colour). */
  stubble?: boolean;
}

/** The parts of the courier model's head that a custom face replaces. */
export const FACE_MESHES = ['Head__iris', 'Head__eye', 'Head__eye_white', 'Head__blush'];
/** The parts that a custom hair style replaces (the hair clip and the brows go with the hair mesh). */
export const HAIR_MESHES = ['Head__hair', 'Head__hair_light', 'Head__metal'];

const HEAD_R = 0.44, SY = 0.95, SZ = 0.96;
/** Depth of the face surface at (x, y), plus `lift` outwards. */
const surf = (x: number, y: number, lift = 0.004) => {
  const k = 1 - (x / HEAD_R) ** 2 - (y / (HEAD_R * SY)) ** 2;
  return HEAD_R * SZ * Math.sqrt(Math.max(0, k)) + lift;
};

const shade = (hex: string, f: number) => {
  const c = new THREE.Color(hex);
  return `#${c.multiplyScalar(f).getHexString()}`;
};
const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

class Builder {
  readonly g = new THREE.Group();
  constructor(private kit: Kit) {}
  add(geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = false): THREE.Mesh {
    const m = new THREE.Mesh(geo, this.kit.variant(hex));
    m.position.set(x, y, z);
    if (outline) m.add(new THREE.Mesh(this.kit.hull(geo), this.kit.outlineMaterial(1)));
    this.g.add(m);
    return m;
  }
  /** A flat decal on the face at (x, y), turned to follow the curve of the head. */
  decal(geo: THREE.BufferGeometry, hex: string, x: number, y: number, lift = 0.004, roll = 0): THREE.Mesh {
    const z = surf(x, y, lift);
    const m = this.add(geo, hex, x, y, z);
    m.rotation.set(-Math.atan2(y, z) * 0.9, Math.atan2(x, z) * 0.9, roll, 'YXZ');
    return m;
  }
}

/** The height of the eyes on the face (Head-local): the pivot a blink squashes towards. */
export const EYE_Y = -0.07;

/**
 * Eyes, brows, mouth and the rest of a face (Head-local). `only` builds just the eyes (with their lashes), for a
 * part that blinks, or just the rest (brows, mouth, cheeks).
 */
export function makeFace(kit: Kit, f: Face, hair: string, skin: string, only?: 'eyes' | 'rest'): THREE.Object3D {
  const b = new Builder(kit);
  const eyes = only !== 'rest', rest = only !== 'eyes';
  const ink = '#2a2236';
  const EX = 0.175, EY = EYE_Y;
  for (const sx of [-1, 1]) {
    const x = sx * EX;
    if (eyes) switch (f.eyes) {
      case 'round':
      case 'wide': {
        const big = f.eyes === 'wide' ? 1.18 : 1;
        b.decal(new THREE.CircleGeometry(0.06 * big, 18).scale(0.8, 1.05, 1), f.iris ?? '#5a4a3a', x, EY, 0.004);
        b.decal(new THREE.CircleGeometry(0.036 * big, 14).scale(0.8, 1.05, 1), ink, x, EY - 0.012, 0.007);
        b.decal(new THREE.CircleGeometry(0.017 * big, 10), '#ffffff', x - sx * 0.012, EY + 0.025 * big, 0.01);
        if (f.eyes === 'wide') b.decal(new THREE.CircleGeometry(0.009, 8), '#ffffff', x + sx * 0.02, EY - 0.03, 0.01);
        break;
      }
      case 'smile': { // closed, happy arcs
        const arc = b.decal(new THREE.TorusGeometry(0.05, 0.011, 5, 14, Math.PI), ink, x, EY - 0.02, 0.006);
        arc.scale.set(1, 0.8, 0.3);
        break;
      }
      case 'sleepy': { // half-closed: a lid line over a sliver of iris
        b.decal(new THREE.CircleGeometry(0.05, 16, Math.PI, Math.PI).scale(0.9, 0.7, 1), f.iris ?? ink, x, EY - 0.005, 0.004);
        b.decal(new THREE.PlaneGeometry(0.11, 0.016), ink, x, EY, 0.008);
        break;
      }
      case 'narrow':
        b.decal(new THREE.CircleGeometry(0.05, 14).scale(1.1, 0.32, 1), ink, x, EY - 0.01, 0.005);
        break;
      case 'dot':
        b.decal(new THREE.CircleGeometry(0.028, 12), ink, x, EY - 0.01, 0.005);
        break;
    }
    if (eyes && f.lashes) {
      const top = f.eyes === 'smile' ? EY + 0.03 : EY + 0.055;
      b.decal(new THREE.PlaneGeometry(0.12, 0.02), ink, x, top, 0.01, sx * -0.12);
      b.decal(new THREE.PlaneGeometry(0.045, 0.016), ink, x + sx * 0.066, top + 0.012, 0.011, sx * 0.7);
    }
    if (!rest) continue;
    const brows = f.brows ?? 'thin';
    if (brows !== 'none') {
      const w = brows === 'bushy' ? 0.15 : brows === 'thick' ? 0.13 : 0.11;
      const h = brows === 'bushy' ? 0.05 : brows === 'thick' ? 0.032 : 0.017;
      const roll = brows === 'arched' ? sx * 0.28 : brows === 'worried' ? sx * 0.35 * -1 : sx * -0.08;
      const by = EY + (brows === 'arched' ? 0.15 : 0.13);
      const geo = brows === 'bushy' ? new THREE.CircleGeometry(0.5, 14).scale(w, h, 1) : new THREE.PlaneGeometry(w, h);
      b.decal(geo, hair, x, by, 0.012, roll);
    }
    if (f.blush) b.decal(new THREE.CircleGeometry(0.055, 14).scale(1.2, 0.7, 1), '#ff9fa8', sx * 0.27, -0.17, 0.003);
    if (f.freckles) {
      for (const [dx, dy] of [[0, 0], [0.04, 0.02], [0.03, -0.025], [0.07, -0.005]] as const) {
        b.decal(new THREE.CircleGeometry(0.009, 6), shade(skin, 0.62), sx * (0.2 + dx), -0.15 + dy, 0.006);
      }
    }
    if (f.wrinkles) {
      for (const k of [-1, 1]) b.decal(new THREE.PlaneGeometry(0.04, 0.008), shade(skin, 0.7), sx * 0.27, EY + k * 0.018, 0.005, sx * k * 0.5);
      b.decal(new THREE.PlaneGeometry(0.008, 0.07), shade(skin, 0.75), sx * 0.11, -0.22, 0.005, sx * 0.35);
    }
  }
  if (!rest) return b.g;
  if (f.nose) b.add(new THREE.SphereGeometry(0.034, 10, 8).scale(1, 0.9, 0.8), shade(skin, 0.9), 0, -0.135, surf(0, -0.135, 0.0));
  if (f.stubble) {
    const st = b.add(new THREE.SphereGeometry(0.36, 18, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.3), mix(skin, hair, 0.35), 0, -0.04, 0.035);
    st.scale.set(1.08, 1, 1.07);
  }
  const mouth = f.mouth ?? 'smile';
  const lip = f.lips ?? '#6a3a3a';
  const MY = -0.215;
  if (mouth === 'smile') {
    const m = b.decal(new THREE.TorusGeometry(0.04, 0.009, 5, 12, Math.PI), lip, 0, MY + 0.015, 0.006);
    m.rotation.z += Math.PI;
    m.scale.set(1, 0.7, 0.3);
  } else if (mouth === 'grin') {
    const m = b.decal(new THREE.CircleGeometry(0.05, 16, Math.PI, Math.PI).scale(1, 0.75, 1), '#8a3040', 0, MY + 0.01, 0.005);
    void m;
    b.decal(new THREE.PlaneGeometry(0.07, 0.016), '#ffffff', 0, MY + 0.0, 0.008);
  } else if (mouth === 'flat') {
    b.decal(new THREE.PlaneGeometry(0.075, f.lips ? 0.022 : 0.014), lip, 0, MY, 0.006);
  } else if (mouth === 'o') {
    b.decal(new THREE.CircleGeometry(0.024, 12).scale(0.9, 1.1, 1), '#8a3040', 0, MY, 0.006);
  } else if (mouth === 'smirk') {
    b.decal(new THREE.PlaneGeometry(0.075, 0.014), lip, 0.012, MY + 0.004, 0.006, 0.22);
  } else if (mouth === 'cat') {
    for (const sx of [-1, 1]) {
      const m = b.decal(new THREE.TorusGeometry(0.022, 0.007, 4, 10, Math.PI), lip, sx * 0.022, MY + 0.008, 0.006);
      m.rotation.z += Math.PI;
    }
  }
  if (f.lips && mouth !== 'grin' && mouth !== 'o') {
    b.decal(new THREE.CircleGeometry(0.03, 12).scale(1.2, 0.45, 1), f.lips, 0, MY - 0.016, 0.004);
  }
  return b.g;
}

/** A hair style (Head-local). Hats sit on top of the hair, about 0.5 above the head centre. */
export function makeHair(kit: Kit, style: HairStyle, hair: string): THREE.Object3D {
  const b = new Builder(kit);
  const light = shade(hair, 1.25);
  const cap = (r: number, y: number, z: number, sy = 0.9) => b.add(new THREE.SphereGeometry(r, 24, 16).scale(1, sy, 1), hair, 0, y, z, true);
  const fringe = (n: number, len: number) => {
    for (let i = 0; i < n; i++) {
      const x = -0.28 + (0.56 * i) / Math.max(1, n - 1);
      const m = b.add(new THREE.ConeGeometry(0.1, len * (i % 2 ? 0.85 : 1), 8), hair, x, 0.2 - Math.abs(x) * 0.25, 0.37 - Math.abs(x) * 0.18, true);
      m.rotation.set(Math.PI + 0.35, 0, -x * 0.7);
    }
  };
  const sideLocks = (len: number, hex = hair) => {
    for (const sx of [-1, 1]) {
      const m = b.add(new THREE.ConeGeometry(0.11, len, 8), hex, sx * 0.41, 0.05 - len / 2, 0.1, true);
      m.rotation.set(Math.PI, 0, sx * 0.1);
    }
  };
  switch (style) {
    case 'short':
      cap(0.47, 0.07, -0.08);
      fringe(4, 0.18);
      for (const sx of [-1, 1]) b.add(new THREE.BoxGeometry(0.05, 0.16, 0.09), hair, sx * 0.425, -0.08, 0.1);
      break;
    case 'crop':
      cap(0.455, 0.1, -0.08, 0.86);
      break;
    case 'bald': { // a horseshoe of hair round the back and sides
      const ring = b.add(new THREE.TorusGeometry(0.43, 0.07, 8, 24, Math.PI * 1.25), hair, 0, -0.02, -0.02, true);
      ring.rotation.set(Math.PI / 2, 0, -Math.PI * 1.125); // the arc runs round the back, from ear to ear
      break;
    }
    case 'swept': {
      cap(0.47, 0.08, -0.08);
      const swoop = b.add(new THREE.SphereGeometry(0.22, 14, 10).scale(1.4, 0.55, 0.9), light, -0.12, 0.32, 0.26, true);
      swoop.rotation.z = 0.35;
      break;
    }
    case 'spiky':
      cap(0.46, 0.06, -0.08);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, r = 0.25;
        const m = b.add(new THREE.ConeGeometry(0.09, 0.3, 6), hair, Math.cos(a) * r, 0.42, Math.sin(a) * r - 0.06, true);
        m.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      }
      break;
    case 'curly':
      cap(0.47, 0.07, -0.08);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        b.add(new THREE.SphereGeometry(0.12, 10, 8), i % 2 ? hair : light, Math.cos(a) * 0.4, 0.22 + Math.sin(a * 3) * 0.05, Math.sin(a) * 0.36 - 0.1, true);
      }
      break;
    case 'bob':
      cap(0.48, 0.06, -0.08);
      b.add(new THREE.SphereGeometry(0.5, 20, 12).scale(1.05, 0.95, 0.9), hair, 0, -0.08, -0.14, true);
      fringe(5, 0.24);
      sideLocks(0.36);
      break;
    case 'long':
      cap(0.48, 0.06, -0.08);
      b.add(new THREE.CapsuleGeometry(0.36, 0.5, 6, 16).scale(1.15, 1, 0.55), hair, 0, -0.38, -0.24, true);
      fringe(5, 0.26);
      sideLocks(0.62, light);
      break;
    case 'ponytail': {
      cap(0.475, 0.07, -0.08);
      fringe(5, 0.22);
      b.add(new THREE.TorusGeometry(0.06, 0.025, 6, 12), shade(hair, 0.6), 0, 0.22, -0.48);
      const tail = b.add(new THREE.ConeGeometry(0.13, 0.65, 10), hair, 0, -0.08, -0.56, true);
      tail.rotation.x = Math.PI + 0.25;
      break;
    }
    case 'braids':
      cap(0.475, 0.07, -0.08);
      fringe(5, 0.2);
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 5; k++) b.add(new THREE.SphereGeometry(0.075 - k * 0.006, 8, 6), k % 2 ? light : hair, sx * (0.4 - k * 0.012), -0.18 - k * 0.11, 0.08 + k * 0.035, true);
        b.add(new THREE.SphereGeometry(0.035, 6, 4), '#d9506a', sx * 0.34, -0.74, 0.25);
      }
      break;
  }
  return b.g;
}

/**
 * Figure cues on the body (root-local, under the coat): a flared skirt below the coat for 'f', broader
 * shoulders and a shirt collar for 'm'.
 */
export function makeFigure(kit: Kit, figure: 'f' | 'm', coat: string, skirt?: string): THREE.Object3D {
  const b = new Builder(kit);
  if (figure === 'f') {
    b.add(new THREE.CylinderGeometry(0.37, 0.47, 0.3, 20, 1, true).scale(1, 1, 0.9), skirt ?? shade(coat, 0.8), 0, 0.22, 0, true)
      .material = kit.variant(skirt ?? shade(coat, 0.8), THREE.DoubleSide);
    b.add(new THREE.TorusGeometry(0.47, 0.022, 6, 24).scale(1, 0.9, 1), shade(skirt ?? coat, 1.25), 0, 0.075, 0).rotation.x = Math.PI / 2;
  } else {
    for (const sx of [-1, 1]) b.add(new THREE.SphereGeometry(0.15, 12, 8).scale(1.1, 0.75, 1), coat, sx * 0.27, 0.86, 0, true);
    for (const sx of [-1, 1]) {
      const c = b.add(new THREE.BoxGeometry(0.12, 0.09, 0.03), '#fffaf2', sx * 0.07, 1.0, 0.2);
      c.rotation.set(-0.3, 0, sx * 0.6);
    }
  }
  return b.g;
}
