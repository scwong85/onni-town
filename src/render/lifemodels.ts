import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FAR } from './farmodels';
import { HOME } from './homemodels';
import { CRAFTS } from './craftmodels';
import { MOVING } from './movemodels';
import { SEAWARD } from './seamodels';
import { bent, box, lathe, leafShape, sphere, tube, type Kit, type V3 } from './propkit';

/**
 * Town life: what a teacher holds up in a lesson, and what the collection book shows. Everything is made here from
 * numbers (no files): the fish are lofted from their own outline and painted by a small function each, so that a
 * perch has a perch's stripes and a salmon its little fin near the tail. The nose of a fish points along +x, one unit long.
 */

// ---- Fish ----------------------------------------------------------------------------------------------------

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const step = (a: number, b: number, x: number): number => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** The same speckle at the same place, always. */
const speck = (x: number, y: number): number => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Round spots of about `r` on a grid of `n`: 1 in the middle of one, 0 between. `x` along, `a` round the body. */
const spots = (x: number, a: number, nx: number, na: number, r: number, much = 1): number => {
  const gx = x * nx, ga = a * na, ix = Math.floor(gx), ia = Math.floor(ga);
  if (speck(ix, ia) > much) return 0;
  const cx = ix + 0.3 + 0.4 * speck(ix + 9, ia), ca = ia + 0.3 + 0.4 * speck(ix, ia + 7);
  return 1 - step(r * 0.7, r, Math.hypot(gx - cx, ga - ca));
};

/** A fin in the plane of the body: from `x0` to `x1` along the back (or the belly), `h` high, leaning back by `lean`. */
interface Fin { x: [number, number]; h: number; lean?: number; shape?: 'sail' | 'spiny' | 'low' | 'lobe'; color?: string }
interface FishLook {
  /** From the nose (0) to the root of the tail (1): how far up the back and down the belly go, and how wide it is. */
  line: [at: number, up: number, down: number, wide: number][];
  /** How long the body is without the tail, of 1. */ body?: number;
  back: string; side: string; belly: string;
  /** `k`: 0 along the back, 1 under the belly; `x`: 0 at the nose, 1 at the tail; `a`: the way round, 0 to 1. */
  paint?: (c: Rgb, x: number, k: number, a: number) => Rgb;
  fin: string; tail: { kind: 'fork' | 'straight' | 'round' | 'point'; h: number; l: number };
  dorsal: Fin[]; anal: Fin[]; pelvic?: number | false; pectoral?: number;
  eye: { x: number; y: number; r: number; color?: string }; lip?: [x: number, y: number, l: number];
  more?: (add: (g: THREE.BufferGeometry, hex: string) => void) => void;
}

/** Each corner of a shape gets a colour, so that a whole animal is one mesh. */
const painted = (g: THREE.BufferGeometry, c: Rgb | ((x: number, y: number, z: number) => Rgb)): THREE.BufferGeometry => {
  const out = g.index ? g.toNonIndexed() : g, p = out.getAttribute('position'), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) col.set(typeof c === 'function' ? c(p.getX(i), p.getY(i), p.getZ(i)) : c, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.deleteAttribute('uv');
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  return out;
};
const flat = (pts: [number, number][], thick = 0.006): THREE.BufferGeometry => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
};
const lerpLine = (line: FishLook['line'], t: number): [number, number, number] => {
  let i = 0;
  while (i < line.length - 2 && line[i + 1]![0] < t) i++;
  const a = line[i]!, b = line[i + 1]!, k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), m = (1 - Math.cos(k * Math.PI)) / 2, q = i === 0 ? Math.sqrt(k) : m;
  return [a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, a[3] + (b[3] - a[3]) * q];
};

function fishGeometry(f: FishLook): THREE.BufferGeometry {
  const L = f.body ?? 0.82, N = 64, R = 30, parts: THREE.BufferGeometry[] = [], at = (t: number) => 0.5 - t * L;
  const back = rgb(f.back), side = rgb(f.side), belly = rgb(f.belly);
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, [up, down, wide] = lerpLine(f.line, t);
    for (let j = 0; j <= R; j++) {
      const a = (j / R) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (1 - c) / 2;
      pos.push(at(t), c > 0 ? c * up : c * down, s * wide);
      let q = k < 0.5 ? mix(back, side, step(0.16, 0.42, k)) : mix(side, belly, step(0.58, 0.85, k));
      if (f.paint) q = f.paint(q, t, k, j / R);
      col.push(...q);
      if (i < N && j < R) { const n = i * (R + 1) + j; idx.push(n, n + 1, n + R + 1, n + 1, n + R + 2, n + R + 1); }
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  parts.push(body.toNonIndexed());
  const add = (g: THREE.BufferGeometry, hex: string) => { parts.push(painted(g, rgb(hex))); };
  const finned = (q: Fin, sign: 1 | -1) => {
    const [a, b] = q.x, n = 9, top: [number, number][] = [], root: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, t = a + (b - a) * u, l = lerpLine(f.line, t), y = sign > 0 ? l[0] : l[1];
      const kind = q.shape ?? 'sail', h = kind === 'low' ? Math.min(1, u * 6) * Math.min(1, (1 - u) * 6) : kind === 'lobe' ? Math.sin(u * Math.PI) : kind === 'spiny' ? Math.min(1, u * 5) * (1 - u * 0.75) * (i % 2 ? 0.86 : 1) : Math.min(1, u * 4) * (1 - u * 0.72);
      root.push([at(t), sign * y * 0.85]);
      top.push([at(t) - (q.lean ?? 0.05) * h, sign * (y * 0.97 + q.h * h)]);
    }
    add(flat([...root, ...top.reverse()]), q.color ?? f.fin);
  };
  f.dorsal.forEach((q) => finned(q, 1));
  f.anal.forEach((q) => finned(q, -1));
  const x = at(1), { h, l, kind } = f.tail, w = lerpLine(f.line, 1), r = Math.max(0.012, w[0]);
  const tail: [number, number][] = kind === 'fork' ? [[x + 0.02, r], [x - l * 0.45, h * 0.62], [x - l, h], [x - l * 0.62, h * 0.3], [x - l * 0.5, 0], [x - l * 0.62, -h * 0.3], [x - l, -h], [x - l * 0.45, -h * 0.62], [x + 0.02, -r]]
    : kind === 'straight' ? [[x + 0.02, r], [x - l * 0.5, h * 0.72], [x - l, h], [x - l * 0.93, 0], [x - l, -h], [x - l * 0.5, -h * 0.72], [x + 0.02, -r]]
      : [[x + 0.02, r], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = ((i + 0.5) / 9 - 0.5) * Math.PI; return [x - l * (0.35 + 0.65 * Math.cos(a)), -h * Math.sin(a)]; }), [x + 0.02, -r]];
  add(flat(tail, 0.008), f.fin);
  for (const s of [-1, 1]) {
    const p = f.pectoral ?? 0.11, [, , wide] = lerpLine(f.line, 0.27);
    add(flat([[0, 0.012], [-p * 0.7, p * 0.32], [-p, 0.02], [-p * 0.75, -p * 0.22], [0, -0.014]]).rotateX(0.35 * s).rotateY(0.5 * s).translate(at(0.27), -0.02, s * wide * 0.93), f.fin);
    if (f.pelvic !== false) { const [, d] = lerpLine(f.line, f.pelvic ?? 0.45); add(flat([[0, 0], [-0.075, -0.055], [-0.09, -0.012]]).rotateX(-0.45 * s).translate(at(f.pelvic ?? 0.45), -d * 0.88, s * 0.02), f.fin); }
    const [, , ew] = lerpLine(f.line, f.eye.x), [eu] = lerpLine(f.line, f.eye.x), z = ew * Math.sqrt(Math.max(0.05, 1 - (f.eye.y / Math.max(0.01, eu)) ** 2));
    add(new THREE.SphereGeometry(f.eye.r, 16, 12).scale(1, 1, 0.5).translate(at(f.eye.x), f.eye.y, s * z), f.eye.color ?? '#e9dfb0');
    add(new THREE.SphereGeometry(f.eye.r * 0.58, 12, 10).scale(1, 1, 0.5).translate(at(f.eye.x) + f.eye.r * 0.05, f.eye.y, s * (z + f.eye.r * 0.3)), '#11151a');
    // Where the cheek ends.
    const [gu, gd, gw] = lerpLine(f.line, 0.22), arc = new THREE.TorusGeometry(1, 0.012, 5, 14, 1.9).rotateZ(Math.PI - 0.95).scale(0.035, (gu + gd) * 0.42, 1);
    add(arc.translate(at(0.215), (gu - gd) * 0.35, s * gw * 0.93), '#' + new THREE.Color(...mix(side, back, 0.55)).getHexString());
    const [mx, my, ml] = f.lip ?? [0.012, -0.012, 0.05], [, , mw] = lerpLine(f.line, mx + ml * 0.6);
    add(new THREE.CapsuleGeometry(0.0045, ml, 3, 6).rotateZ(Math.PI / 2 - 0.25).translate(at(mx + ml / 2), my, s * mw * 0.95), '#' + new THREE.Color(...mix(back, [0.1, 0.08, 0.08], 0.5)).getHexString());
  }
  f.more?.(add);
  for (const g of parts) for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n);
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

const SILVER = { back: '#3f6b8c', side: '#cfdbe2', belly: '#f6f8f8' };
/** Dark bars down from the back. */
const bars = (n: number, hex: string, from = 0.25, to = 0.92, low = 0.72) => { const d = rgb(hex); return (c: Rgb, x: number, k: number): Rgb => { const u = (x - from) / (to - from) * n, on = u > 0 && u < n ? 1 - step(0.2, 0.33, Math.abs(u % 1 - 0.5)) : 0; return mix(c, d, on * (1 - step(low - 0.2, low, k)) * 0.85); }; };
const FISH: Record<string, FishLook> = {
  herring: { ...SILVER, line: [[0, 0.008, 0.012, 0.008], [0.2, 0.075, 0.085, 0.05], [0.45, 0.1, 0.12, 0.06], [0.75, 0.065, 0.07, 0.038], [1, 0.022, 0.022, 0.012]], fin: '#9fb3c0', tail: { kind: 'fork', h: 0.13, l: 0.18 }, dorsal: [{ x: [0.45, 0.6], h: 0.075 }], anal: [{ x: [0.76, 0.92], h: 0.03, shape: 'low' }], pelvic: 0.55, eye: { x: 0.09, y: 0.02, r: 0.024 }, lip: [0, -0.002, 0.05] },
  sprat: { back: '#4f8a83', side: '#dbe5e5', belly: '#fafbfa', line: [[0, 0.008, 0.012, 0.008], [0.22, 0.075, 0.1, 0.045], [0.45, 0.095, 0.145, 0.055], [0.78, 0.058, 0.075, 0.032], [1, 0.022, 0.022, 0.012]], fin: '#b5c7c9', tail: { kind: 'fork', h: 0.13, l: 0.18 }, dorsal: [{ x: [0.5, 0.64], h: 0.07 }], anal: [{ x: [0.75, 0.93], h: 0.03, shape: 'low' }], pelvic: 0.48, eye: { x: 0.095, y: 0.018, r: 0.028 }, lip: [0, 0, 0.05],
    // The keel of little hooks under its belly: you can feel it with a finger.
    more: (add) => { for (let i = 0; i < 13; i++) { const t = 0.24 + i * 0.045, d = 0.1 + 0.045 * Math.sin(Math.min(1, (t - 0.2) * 2.4) * Math.PI) ** 0.6; add(new THREE.ConeGeometry(0.008, 0.024, 5).rotateZ(2.6).translate(0.5 - t * 0.82, -d + 0.004, 0), '#8fa7aa'); } } },
  smelt: { back: '#8a9a72', side: '#dfe7dd', belly: '#fbfcf8', line: [[0, 0.01, 0.014, 0.01], [0.2, 0.06, 0.06, 0.04], [0.45, 0.075, 0.08, 0.045], [0.78, 0.048, 0.05, 0.028], [1, 0.02, 0.02, 0.011]], paint: (c, x, k) => mix(c, rgb('#f7fbff'), (1 - step(0.03, 0.09, Math.abs(k - 0.5))) * step(0.2, 0.3, x) * 0.9), fin: '#c4cdb8', tail: { kind: 'fork', h: 0.12, l: 0.17 }, dorsal: [{ x: [0.46, 0.58], h: 0.075 }, { x: [0.83, 0.87], h: 0.03, shape: 'lobe' }], anal: [{ x: [0.7, 0.86], h: 0.045 }], pelvic: 0.48, eye: { x: 0.1, y: 0.018, r: 0.022 }, lip: [0, -0.012, 0.08] },
  roach: { back: '#5a6f63', side: '#cfd6cf', belly: '#f4f3ea', line: [[0, 0.012, 0.014, 0.01], [0.2, 0.11, 0.09, 0.055], [0.42, 0.16, 0.135, 0.07], [0.78, 0.065, 0.065, 0.034], [1, 0.032, 0.032, 0.014]], fin: '#c9512f', tail: { kind: 'fork', h: 0.14, l: 0.18 }, dorsal: [{ x: [0.42, 0.57], h: 0.11, color: '#8d5a44' }], anal: [{ x: [0.68, 0.82], h: 0.075 }], pelvic: 0.42, eye: { x: 0.1, y: 0.025, r: 0.026, color: '#d8452c' }, paint: (c, x, k, a) => mix(c, rgb('#8c9a92'), spots(x, a, 34, 30, 0.42) * 0.16 * step(0.18, 0.26, x)) },
  perch: { back: '#4c6b34', side: '#b7b463', belly: '#f2ead0', line: [[0, 0.012, 0.014, 0.012], [0.18, 0.09, 0.08, 0.06], [0.38, 0.165, 0.115, 0.08], [0.76, 0.07, 0.065, 0.04], [1, 0.036, 0.036, 0.016]], paint: bars(6, '#2c3a22', 0.22, 0.95, 0.78), fin: '#dd5a2b', tail: { kind: 'fork', h: 0.13, l: 0.17 }, dorsal: [{ x: [0.27, 0.56], h: 0.13, shape: 'spiny', color: '#6d7553' }, { x: [0.59, 0.76], h: 0.085, color: '#7d8455' }], anal: [{ x: [0.67, 0.8], h: 0.07 }], pelvic: 0.36, eye: { x: 0.1, y: 0.028, r: 0.025, color: '#e4a93a' } },
  flounder: { back: '#7d6a4b', side: '#8d7955', belly: '#f4efe4', line: [[0, 0.03, 0.03, 0.01], [0.2, 0.19, 0.19, 0.028], [0.45, 0.255, 0.255, 0.036], [0.8, 0.1, 0.1, 0.022], [1, 0.04, 0.04, 0.012]], body: 0.84, fin: '#75623f', tail: { kind: 'round', h: 0.1, l: 0.15 }, dorsal: [{ x: [0.1, 0.95], h: 0.085, shape: 'lobe', lean: 0.02 }], anal: [{ x: [0.22, 0.95], h: 0.085, shape: 'lobe', lean: 0.02 }], pelvic: false, pectoral: 0.09, eye: { x: 0.2, y: 0.4, r: 0.001 }, lip: [0.004, 0, 0.045],
    // (Seen from above, lying on its side: brown where the light is, white below, and both eyes on the top.)
    paint: (_, x, k, a) => (a > 0.5 ? rgb('#f6f1e6') : mix(mix(rgb('#8d7955'), rgb('#6b5838'), spots(x, a, 13, 16, 0.44) * 0.8), rgb('#d9772f'), spots(x + 0.31, a, 9, 9, 0.24, 0.6) * 0.9)),
    more: (add) => { for (const [x, y] of [[0.375, 0.052], [0.4, -0.012]] as const) { add(new THREE.SphereGeometry(0.03, 14, 10).translate(x, y, 0.026), '#a08a5e'); add(new THREE.SphereGeometry(0.017, 12, 8).translate(x, y, 0.047), '#15181a'); } } },
  pike: { back: '#4a5d33', side: '#74854a', belly: '#f0ecd2', body: 0.86, line: [[0, 0.006, 0.02, 0.03], [0.14, 0.03, 0.042, 0.036], [0.26, 0.06, 0.06, 0.048], [0.55, 0.075, 0.075, 0.052], [0.82, 0.058, 0.058, 0.036], [1, 0.03, 0.03, 0.015]], paint: (c, x, k, a) => mix(c, rgb('#e8e3a6'), spots(x, a, 22, 22, 0.36, 0.75) * step(0.2, 0.28, x) * 0.85 * step(0.12, 0.2, k)), fin: '#a9743c', tail: { kind: 'fork', h: 0.11, l: 0.14 }, dorsal: [{ x: [0.78, 0.93], h: 0.085 }], anal: [{ x: [0.8, 0.93], h: 0.075 }], pelvic: 0.55, eye: { x: 0.155, y: 0.02, r: 0.017, color: '#e8c542' }, lip: [0.004, -0.01, 0.11] },
  garfish: { back: '#2f7a72', side: '#dfe9ea', belly: '#ffffff', body: 0.68, line: [[0, 0.02, 0.022, 0.014], [0.12, 0.028, 0.03, 0.022], [0.4, 0.034, 0.038, 0.027], [0.8, 0.026, 0.028, 0.018], [1, 0.012, 0.012, 0.008]], fin: '#8fb8b0', tail: { kind: 'fork', h: 0.075, l: 0.1 }, dorsal: [{ x: [0.76, 0.95], h: 0.045 }], anal: [{ x: [0.74, 0.95], h: 0.045 }], pelvic: 0.62, pectoral: 0.06, eye: { x: 0.07, y: 0.004, r: 0.015 }, lip: [0.01, -0.02, 0.01],
    more: (add) => { for (const [y, l] of [[0.007, 0.2], [-0.009, 0.22]] as const) add(new THREE.ConeGeometry(0.009, l, 8).rotateZ(-Math.PI / 2).translate(0.49 + l / 2, y, 0), y > 0 ? '#3b8a80' : '#c9dbd8'); } },
  mackerel: { back: '#1f7a86', side: '#dfe6e4', belly: '#ffffff', body: 0.84, line: [[0, 0.008, 0.01, 0.01], [0.2, 0.068, 0.068, 0.055], [0.42, 0.088, 0.09, 0.07], [0.76, 0.045, 0.045, 0.034], [1, 0.012, 0.012, 0.01]], fin: '#5f7f86', tail: { kind: 'fork', h: 0.13, l: 0.13 }, dorsal: [{ x: [0.32, 0.46], h: 0.085, shape: 'spiny' }, { x: [0.62, 0.72], h: 0.05 }, ...[0.76, 0.81, 0.86, 0.91].map((x): Fin => ({ x: [x, x + 0.03], h: 0.018 }))], anal: [{ x: [0.64, 0.73], h: 0.05 }, ...[0.77, 0.82, 0.87, 0.92].map((x): Fin => ({ x: [x, x + 0.03], h: 0.018 }))], pelvic: 0.35, eye: { x: 0.1, y: 0.016, r: 0.022 },
    paint: (c, x, k) => { const w = Math.sin(x * 88 + Math.sin(k * 26) * 1.5); return mix(c, rgb('#0e2b38'), step(0.05, 0.4, w) * (1 - step(0.36, 0.44, k)) * step(0.16, 0.22, x) * 0.95); } },
  eel: { back: '#3f4427', side: '#66683b', belly: '#e3d79a', body: 0.97, line: [[0, 0.01, 0.012, 0.012], [0.08, 0.03, 0.03, 0.026], [0.3, 0.036, 0.036, 0.032], [0.7, 0.032, 0.032, 0.02], [1, 0.01, 0.01, 0.004]], fin: '#4d5230', tail: { kind: 'point', h: 0.016, l: 0.035 }, dorsal: [{ x: [0.3, 1], h: 0.02, shape: 'low', lean: 0.01 }], anal: [{ x: [0.42, 1], h: 0.02, shape: 'low', lean: 0.01 }], pelvic: false, pectoral: 0.05, eye: { x: 0.035, y: 0.012, r: 0.0095 }, lip: [0.003, -0.004, 0.028] },
  cod: { back: '#7a7440', side: '#b0a76e', belly: '#f3efe0', line: [[0, 0.02, 0.022, 0.02], [0.2, 0.105, 0.105, 0.075], [0.4, 0.125, 0.125, 0.085], [0.76, 0.055, 0.055, 0.036], [1, 0.026, 0.026, 0.013]], fin: '#8a8250', tail: { kind: 'straight', h: 0.1, l: 0.15 }, dorsal: [{ x: [0.28, 0.42], h: 0.1 }, { x: [0.45, 0.65], h: 0.08 }, { x: [0.69, 0.86], h: 0.06 }], anal: [{ x: [0.5, 0.67], h: 0.065 }, { x: [0.7, 0.86], h: 0.055 }], pelvic: 0.27, eye: { x: 0.12, y: 0.04, r: 0.026 }, lip: [0.01, -0.03, 0.07],
    paint: (c, x, k, a) => { const line = 0.44 - 0.1 * (1 - step(0.3, 0.6, x)); return mix(mix(c, rgb('#5d5426'), spots(x, a, 26, 26, 0.4, 0.8) * (1 - step(0.55, 0.75, k)) * 0.6), rgb('#f7f3d8'), (1 - step(0.008, 0.022, Math.abs(k - line))) * step(0.2, 0.25, x)); },
    more: (add) => add(new THREE.ConeGeometry(0.008, 0.075, 6).rotateZ(Math.PI - 0.5).translate(0.436, -0.092, 0), '#cfc592') },
  salmon: { back: '#4b6172', side: '#cdd6db', belly: '#fafafa', line: [[0, 0.012, 0.016, 0.014], [0.2, 0.082, 0.08, 0.06], [0.45, 0.112, 0.115, 0.075], [0.8, 0.052, 0.052, 0.034], [1, 0.032, 0.032, 0.015]], fin: '#71828e', tail: { kind: 'straight', h: 0.125, l: 0.17 }, dorsal: [{ x: [0.44, 0.57], h: 0.09 }, { x: [0.83, 0.87], h: 0.035, shape: 'lobe' }], anal: [{ x: [0.71, 0.81], h: 0.07 }], pelvic: 0.54, eye: { x: 0.105, y: 0.024, r: 0.018 }, lip: [0.004, -0.016, 0.09], paint: (c, x, k, a) => mix(c, rgb('#1d2830'), spots(x, a, 22, 22, 0.24, 0.55) * (1 - step(0.42, 0.52, k)) * 0.95) },
  trout: { back: '#6a5a2e', side: '#c39b4b', belly: '#f5e6b8', line: [[0, 0.014, 0.018, 0.015], [0.2, 0.09, 0.085, 0.062], [0.42, 0.12, 0.12, 0.076], [0.8, 0.062, 0.062, 0.036], [1, 0.042, 0.042, 0.017]], fin: '#a8793a', tail: { kind: 'straight', h: 0.115, l: 0.15 }, dorsal: [{ x: [0.42, 0.57], h: 0.09 }, { x: [0.83, 0.87], h: 0.035, shape: 'lobe', color: '#d05a2a' }], anal: [{ x: [0.71, 0.82], h: 0.075 }], pelvic: 0.54, eye: { x: 0.105, y: 0.024, r: 0.021 }, lip: [0.004, -0.016, 0.085],
    paint: (c, x, k, a) => { const dark = spots(x, a, 20, 20, 0.3, 0.55), red = spots(x + 0.4, a + 0.05, 13, 14, 0.24, 0.5) * step(0.3, 0.38, k) * (1 - step(0.58, 0.66, k)); return mix(mix(c, rgb('#33260f'), dark * (1 - step(0.5, 0.6, k)) * step(0.05, 0.1, x)), rgb('#d8341f'), red); } },
  lumpfish: { back: '#4f7f86', side: '#6fa3a3', belly: '#e58a5c', body: 0.8, line: [[0, 0.05, 0.04, 0.05], [0.18, 0.16, 0.13, 0.13], [0.42, 0.235, 0.17, 0.175], [0.76, 0.13, 0.11, 0.09], [1, 0.045, 0.045, 0.025]], fin: '#e08a57', tail: { kind: 'round', h: 0.09, l: 0.14 }, dorsal: [{ x: [0.72, 0.9], h: 0.085, shape: 'lobe' }], anal: [{ x: [0.74, 0.9], h: 0.075, shape: 'lobe' }], pelvic: false, pectoral: 0.17, eye: { x: 0.13, y: 0.06, r: 0.03, color: '#f1d58a' }, lip: [0.004, -0.012, 0.07],
    more: (add) => {
      const look = FISH.lumpfish!;
      // Rows of knobs, and under the belly the cup it holds on to stones with.
      for (const s of [-1, 1]) for (const [k, n] of [[0.26, 8], [0.5, 9], [0.74, 7]] as const) for (let i = 0; i < n; i++) { const t = 0.24 + (i / n) * 0.62, [up, down, w] = lerpLine(look.line, t), a = k * Math.PI, c = Math.cos(a); add(new THREE.SphereGeometry(0.014, 8, 6).translate(0.5 - t * 0.8, c > 0 ? c * up : c * down, s * Math.sin(a) * w), '#a9cfca'); }
      for (let i = 0; i < 7; i++) { const t = 0.24 + i * 0.075; add(new THREE.SphereGeometry(0.018, 8, 6).translate(0.5 - t * 0.8, lerpLine(look.line, t)[0], 0), '#a9cfca'); }
      add(new THREE.TorusGeometry(0.06, 0.018, 8, 18).rotateX(Math.PI / 2).translate(0.2, -0.155, 0), '#f3b08a');
    } },
  // The sea at Fog Point's pier.
  haddock: { back: '#5d5a63', side: '#c3c7ca', belly: '#fbfbfa', line: [[0, 0.016, 0.018, 0.018], [0.2, 0.105, 0.09, 0.07], [0.4, 0.125, 0.11, 0.078], [0.76, 0.05, 0.05, 0.032], [1, 0.024, 0.024, 0.012]], fin: '#6c6a73', tail: { kind: 'fork', h: 0.11, l: 0.15 }, dorsal: [{ x: [0.27, 0.41], h: 0.15 }, { x: [0.45, 0.65], h: 0.08 }, { x: [0.69, 0.86], h: 0.06 }], anal: [{ x: [0.5, 0.67], h: 0.065 }, { x: [0.7, 0.86], h: 0.055 }], pelvic: 0.27, eye: { x: 0.115, y: 0.04, r: 0.028 }, lip: [0.01, -0.03, 0.05],
    // A dark line along the side, and the thumb mark over the fin.
    paint: (c, x, k) => mix(mix(c, rgb('#2a2830'), (1 - step(0.006, 0.02, Math.abs(k - 0.41))) * step(0.2, 0.25, x)), rgb('#2a2830'), 1 - step(0.7, 1.15, Math.hypot((x - 0.32) / 0.045, (k - 0.47) / 0.075))) },
  eelpout: { back: '#7a6a44', side: '#a8925e', belly: '#ecdfae', body: 0.95, line: [[0, 0.02, 0.022, 0.022], [0.12, 0.06, 0.055, 0.05], [0.3, 0.062, 0.062, 0.045], [0.7, 0.038, 0.038, 0.022], [1, 0.012, 0.012, 0.005]], paint: (c, x, k) => bars(11, '#4d4128', 0.16, 0.98, 0.6)(c, x, k), fin: '#94804f', tail: { kind: 'point', h: 0.018, l: 0.04 }, dorsal: [{ x: [0.2, 1], h: 0.035, shape: 'low', lean: 0.01 }], anal: [{ x: [0.42, 1], h: 0.03, shape: 'low', lean: 0.01 }], pelvic: 0.18, pectoral: 0.1, eye: { x: 0.07, y: 0.03, r: 0.016 }, lip: [0.004, -0.014, 0.06] },
  ling: { back: '#6b6a45', side: '#a59a6a', belly: '#f0ead2', body: 0.92, line: [[0, 0.014, 0.018, 0.018], [0.14, 0.062, 0.062, 0.05], [0.35, 0.068, 0.07, 0.052], [0.75, 0.044, 0.044, 0.028], [1, 0.018, 0.018, 0.009]], fin: '#7d7650', tail: { kind: 'round', h: 0.055, l: 0.08 }, dorsal: [{ x: [0.24, 0.33], h: 0.055 }, { x: [0.36, 0.96], h: 0.045, shape: 'low' }], anal: [{ x: [0.5, 0.96], h: 0.042, shape: 'low' }], pelvic: 0.2, eye: { x: 0.08, y: 0.026, r: 0.017 }, lip: [0.006, -0.014, 0.065], paint: (c, x, k, a) => mix(c, rgb('#4a4a2c'), spots(x, a, 16, 12, 0.45, 0.6) * (1 - step(0.4, 0.6, k)) * 0.6),
    more: (add) => add(new THREE.ConeGeometry(0.007, 0.095, 6).rotateZ(Math.PI - 0.45).translate(0.448, -0.075, 0), '#cfc592') },
  wolffish: { back: '#56616b', side: '#8a959c', belly: '#c9cdc6', body: 0.93, line: [[0, 0.06, 0.055, 0.05], [0.1, 0.12, 0.115, 0.1], [0.25, 0.125, 0.12, 0.09], [0.7, 0.065, 0.065, 0.036], [1, 0.02, 0.02, 0.009]], paint: bars(10, '#2f383f', 0.18, 0.96, 0.7), fin: '#5f6b74', tail: { kind: 'round', h: 0.05, l: 0.07 }, dorsal: [{ x: [0.16, 0.97], h: 0.075, shape: 'low', lean: 0.01 }], anal: [{ x: [0.46, 0.96], h: 0.05, shape: 'low', lean: 0.01 }], pelvic: false, pectoral: 0.18, eye: { x: 0.075, y: 0.062, r: 0.02 }, lip: [0.0, -0.03, 0.09],
    // The teeth it cracks mussels with.
    more: (add) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { add(new THREE.ConeGeometry(0.009, 0.036, 7).rotateZ(Math.PI).translate(0.503 - i * 0.017, -0.012, s * (0.012 + i * 0.012)), '#f7f2de'); add(new THREE.ConeGeometry(0.008, 0.03, 7).translate(0.498 - i * 0.017, -0.045, s * (0.018 + i * 0.012)), '#f7f2de'); } } },
  halibut: { back: '#54573f', side: '#5f6248', belly: '#f7f4ea', line: [[0, 0.03, 0.03, 0.012], [0.2, 0.13, 0.13, 0.036], [0.45, 0.19, 0.19, 0.046], [0.8, 0.075, 0.075, 0.026], [1, 0.035, 0.035, 0.014]], body: 0.84, fin: '#4b4e38', tail: { kind: 'fork', h: 0.14, l: 0.14 }, dorsal: [{ x: [0.14, 0.94], h: 0.075, shape: 'lobe', lean: 0.02 }], anal: [{ x: [0.24, 0.94], h: 0.075, shape: 'lobe', lean: 0.02 }], pelvic: false, pectoral: 0.09, eye: { x: 0.2, y: 0.3, r: 0.001 }, lip: [0.004, 0, 0.07],
    paint: (_, x, k, a) => (a > 0.5 ? rgb('#f7f4ea') : mix(mix(rgb('#5f6248'), rgb('#3d402d'), spots(x, a, 11, 12, 0.46) * 0.75), rgb('#b9b894'), spots(x + 0.2, a, 17, 15, 0.22, 0.5) * 0.7)),
    more: (add) => { for (const [x, y] of [[0.385, 0.05], [0.405, -0.01]] as const) { add(new THREE.SphereGeometry(0.024, 14, 10).translate(x, y, 0.028), '#8f8a62'); add(new THREE.SphereGeometry(0.013, 12, 8).translate(x, y, 0.046), '#15181a'); } } },
};

/** A swimmer's body bends more towards the tail: done on the graphics card, one clock for all of them. */
const clock = { value: 0 };
const skin = (bend: number, stiff = 1): THREE.MeshPhongMaterial => {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 46, specular: new THREE.Color(0x55606a), side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSwim = clock;
    s.vertexShader = `uniform float uSwim;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float b = clamp(0.62 - position.x, 0.0, 1.4); transformed.z += sin(uSwim * 4.2 + position.x * ${(5.5 * stiff).toFixed(2)}) * b * b * ${bend.toFixed(3)}; }`);
  };
  m.customProgramCacheKey = () => `fish${bend}:${stiff}`;
  return m;
};

// ---- Props ----------------------------------------------------------------------------------------------------

const cup = (add: Kit, drink: string, china = '#f3ece0', x = 0) => {
  add(lathe([[0.001, 0], [0.13, 0], [0.16, 0.03], [0.21, 0.17], [0.225, 0.3], [0.205, 0.3], [0.19, 0.17], [0.13, 0.04], [0.001, 0.035]]), china, [x, 0.03, 0]);
  add(tube(0.198, 0.198, 0.01), drink, [x, 0.285, 0]);
  add(new THREE.TorusGeometry(0.08, 0.018, 8, 20), china, [x + 0.25, 0.19, 0]);
  add(tube(0.32, 0.26, 0.03), china, [x, 0.015, 0]);
};
const bread = (add: Kit, hex: string, cuts: number, size: V3) => { add(sphere(0.4, 28), hex, [0, 0.2, 0], [0, 0, 0], size); for (let i = 0; i < cuts; i++) add(new THREE.CapsuleGeometry(0.018, 0.22, 4, 8), '#f4dfb4', [(i - (cuts - 1) / 2) * 0.17, 0.2 + 0.4 * size[1] * (0.985 - Math.abs(i - (cuts - 1) / 2) * 0.035), 0], [Math.PI / 2, 0, 0.5]); };
const petals = (add: Kit, n: number, hex: string, r: number, l: number, y: number, tilt: number, w = 0.09) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; add(sphere(l / 2, 12), hex, [Math.cos(a) * r, y, Math.sin(a) * r], [0, -a, tilt], [1, 0.22, (w * 2) / l]); } };
const PROPS: Record<string, (add: Kit, g: THREE.Group) => void> = {
  crab: (add) => {
    add(sphere(0.3, 26), '#7d8a4a', [0, 0.2, 0], [0, 0, 0], [1.15, 0.42, 0.85]);
    for (let i = 0; i < 7; i++) add(new THREE.ConeGeometry(0.025, 0.06, 6), '#64703a', [(i - 3) * 0.095, 0.21, 0.24 - Math.abs(i - 3) * 0.024], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { const z = 0.1 - i * 0.12; add(bent([[s * 0.3, 0.18, z], [s * 0.48, 0.3, z * 1.4 - 0.02], [s * 0.64, 0.02, z * 1.9 - 0.04]], 0.026), '#8f9a58'); }
      add(bent([[s * 0.28, 0.18, 0.16], [s * 0.45, 0.22, 0.26], [s * 0.36, 0.2, 0.4]], 0.04), '#8f9a58');
      add(sphere(0.095, 16), '#a5a860', [s * 0.32, 0.21, 0.45], [0, s * -0.4, 0], [0.85, 0.7, 1.3]);
      add(new THREE.ConeGeometry(0.036, 0.19, 8), '#d8d2a0', [s * 0.27, 0.235, 0.57], [Math.PI / 2, 0, s * 0.35]);
      add(new THREE.ConeGeometry(0.03, 0.17, 8), '#d8d2a0', [s * 0.34, 0.195, 0.57], [Math.PI / 2, 0, s * 0.1]);
      add(tube(0.012, 0.014, 0.08), '#64703a', [s * 0.09, 0.31, 0.22]); add(sphere(0.028), '#15181a', [s * 0.09, 0.36, 0.22]);
    }
  },
  letter: (add) => { add(box(0.9, 0.58, 0.03), '#f6efdf'); for (const s of [-1, 1]) add(box(0.52, 0.008, 0.004), '#c9b994', [s * 0.225, 0.13, 0.017], [0, 0, s * 0.56]); add(tube(0.075, 0.075, 0.025), '#b3372c', [0, 0, 0.02], [Math.PI / 2, 0, 0]); add(new THREE.TorusGeometry(0.035, 0.008, 6, 16), '#8c241c', [0, 0, 0.034]); },
  stamp: (add) => {
    add(box(0.66, 0.8, 0.02), '#f6f1e4'); add(box(0.56, 0.7, 0.024), '#17171b');
    add(sphere(0.155, 24), '#ddd8c8', [0, 0.05, 0.012], [0, 0, 0], [0.82, 1.1, 0.1]); add(sphere(0.12, 18), '#c7c1ae', [-0.03, 0.19, 0.014], [0, 0, 0.3], [1, 0.7, 0.1]); add(sphere(0.12, 18), '#ddd8c8', [0, -0.17, 0.012], [0, 0, 0], [1.2, 0.8, 0.1]);
    for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.018, 0.06, 5), '#ddd8c8', [-0.08 + i * 0.04, 0.265, 0.016]);
    add(box(0.46, 0.05, 0.028), '#ddd8c8', [0, -0.3, 0]); add(box(0.4, 0.035, 0.028), '#ddd8c8', [0, 0.315, 0]);
  },
  posthorn: (add) => { add(new THREE.TorusGeometry(0.27, 0.032, 12, 44), '#d9a93a'); add(new THREE.TorusGeometry(0.25, 0.026, 12, 44), '#c4922a', [0.015, 0.01, 0.05]); add(lathe([[0.03, 0], [0.045, 0.16], [0.08, 0.28], [0.17, 0.36], [0.155, 0.36], [0.07, 0.285], [0.03, 0.16]]), '#e6b94c', [0.05, 0.26, 0], [0, 0, -1.75]); add(tube(0.024, 0.024, 0.34), '#d9a93a', [-0.17, 0.26, 0.03], [0, 0, 1.45]); add(tube(0.05, 0.024, 0.05), '#e6b94c', [-0.36, 0.28, 0.03], [0, 0, 1.45]); add(bent([[-0.2, -0.18, 0.05], [-0.1, -0.42, 0.06], [0.1, -0.42, 0.06], [0.2, -0.18, 0.05]], 0.014), '#b3372c'); },
  postboat: (add) => { add(sphere(0.5, 28), '#8a5a34', [0, 0.05, 0], [0, 0, 0], [1.05, 0.34, 0.36]); add(box(1.1, 0.2, 0.5), '#8a5a34', [0, 0.13, 0], [0, 0, 0], [0.72, 0.4, 0.62]); add(box(0.86, 0.02, 0.27), '#d8bd8c', [0, 0.18, 0]); add(tube(0.014, 0.02, 0.9), '#6b4226', [0.05, 0.6, 0]); add(flat([[0, 0], [-0.42, 0.06], [-0.05, 0.72]], 0.012), '#f4ecd8', [0.03, 0.28, 0]); add(flat([[0, 0], [0.36, 0], [0, 0.6]], 0.012), '#e9ddc0', [0.09, 0.3, 0]); add(box(0.16, 0.1, 0.2), '#b3372c', [-0.3, 0.24, 0]); for (const x of [-0.1, 0.12]) add(bent([[x, 0.2, 0.12], [x - 0.12, 0.1, 0.34], [x - 0.22, -0.06, 0.5]], 0.01), '#c9a36a'); },
  crate: (add) => { for (const y of [0.09, 0.25, 0.41]) { for (const z of [-0.3, 0.3]) add(box(0.9, 0.13, 0.035), '#c89a5e', [0, y, z]); for (const x of [-0.44, 0.44]) add(box(0.035, 0.13, 0.6), '#b98a50', [x, y, 0]); } for (const x of [-0.42, 0.42]) for (const z of [-0.31, 0.31]) add(box(0.07, 0.52, 0.05), '#96683a', [x, 0.26, z]); add(box(0.86, 0.03, 0.56), '#a87a46', [0, 0.03, 0]); add(tube(0.09, 0.09, 0.01), '#2f6f8f', [0, 0.25, 0.32], [Math.PI / 2, 0, 0]); },
  seed: (add) => { for (const [x, z, a] of [[-0.24, 0.05, 0.4], [0.08, -0.16, 1.3], [0.24, 0.14, -0.5], [-0.02, 0.2, 2.2]] as const) { add(sphere(0.13, 16), '#8a6242', [x, 0.07, z], [0, a, 0], [1.25, 0.55, 0.72]); add(sphere(0.04, 10), '#e9dcc0', [x + Math.cos(a) * 0.15, 0.08, z - Math.sin(a) * 0.15], [0, 0, 0], [1, 0.7, 0.7]); } },
  sprout: (add) => { add(sphere(0.4, 24), '#5b4030', [0, 0, 0], [0, 0, 0], [1, 0.32, 1]); add(bent([[0, 0.08, 0], [0.03, 0.3, 0], [0, 0.55, 0]], 0.024), '#8fc46a'); for (const s of [-1, 1]) add(leafShape(0.34, 0.16), '#6fb552', [0, 0.54, 0], [0, 0, -s * 1.05]); add(leafShape(0.12, 0.05), '#a4d67c', [0, 0.55, 0]); for (let i = 0; i < 5; i++) add(bent([[0, -0.02, 0], [Math.cos(i * 1.3) * 0.12, -0.18, Math.sin(i * 1.3) * 0.12], [Math.cos(i * 1.3) * 0.2, -0.34, Math.sin(i * 1.3) * 0.2]], 0.01), '#e8dcc2'); },
  wateringcan: (add) => { add(tube(0.24, 0.27, 0.42, 30), '#5f9aa8', [0, 0.22, 0]); add(tube(0.2, 0.2, 0.01), '#2f5560', [0, 0.432, 0]); add(tube(0.035, 0.055, 0.56), '#5f9aa8', [0.41, 0.33, 0], [0, 0, -0.85]); add(tube(0.1, 0.045, 0.07), '#7fb8c4', [0.635, 0.53, 0], [0, 0, -0.85]); add(new THREE.TorusGeometry(0.19, 0.022, 8, 24, Math.PI * 1.25), '#7fb8c4', [-0.24, 0.32, 0], [0, 0, 0.7]); for (let i = 0; i < 7; i++) add(sphere(0.018, 8), '#a9ddf0', [0.7 + (i % 3) * 0.05, 0.4 - i * 0.07, ((i * 7) % 5 - 2) * 0.03], [0, 0, 0], [0.8, 1.4, 0.8]); },
  strawberry: (add) => { add(lathe([[0.001, -0.34], [0.12, -0.24], [0.25, -0.02], [0.27, 0.12], [0.2, 0.23], [0.001, 0.25]]), '#e0392f'); for (let i = 0; i < 46; i++) { const y = -0.24 + (i / 46) * 0.42, a = i * 2.4, r = y < -0.02 ? 0.12 + ((y + 0.24) / 0.22) * 0.13 : y < 0.12 ? 0.262 : 0.24; add(sphere(0.014, 6), '#f7d76a', [Math.cos(a) * r, y, Math.sin(a) * r], [0, 0, 0], [0.7, 1.2, 0.7]); } for (let i = 0; i < 7; i++) add(leafShape(0.22, 0.07), '#4f9a42', [0, 0.245, 0], [1.75, (i / 7) * Math.PI * 2, 0], 1); add(bent([[0, 0.24, 0], [0.02, 0.36, 0], [0.09, 0.44, 0]], 0.016), '#6fb552'); },
  roots: (add) => { add(bent([[0, 0.45, 0], [0.01, 0.1, 0], [0, -0.45, 0]], 0.026), '#e2d2ae'); for (let i = 0; i < 9; i++) { const a = i * 2.2, y = 0.25 - i * 0.07; add(bent([[0, y, 0], [Math.cos(a) * 0.15, y - 0.08, Math.sin(a) * 0.15], [Math.cos(a) * 0.33, y - 0.2, Math.sin(a) * 0.33]], 0.013), '#e2d2ae'); for (const k of [0.4, 0.75]) add(sphere(0.042, 10), '#e59a86', [Math.cos(a) * 0.33 * k, y - 0.2 * k, Math.sin(a) * 0.33 * k + 0.02]); } for (const s of [-1, 1]) add(leafShape(0.3, 0.13), '#6fb552', [0, 0.44, 0], [0, 0, -s * 0.9]); },
  sunflower: (add) => { add(tube(0.024, 0.03, 0.62), '#5f9a42', [0, -0.42, -0.03]); add(sphere(0.2, 24), '#5a3a1e', [0, 0, 0], [0, 0, 0], [1, 1, 0.28]); for (let i = 0; i < 90; i++) { const a = i * 2.39996, r = 0.019 * Math.sqrt(i); add(sphere(0.012, 6), i % 2 ? '#7a5228' : '#3f2812', [Math.cos(a) * r, Math.sin(a) * r, 0.056 * Math.sqrt(Math.max(0.1, 1 - (r / 0.2) ** 2))]); } for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, k = i % 2; add(leafShape(0.24, 0.05), k ? '#ffc62e' : '#f2a71c', [Math.cos(a) * 0.17, Math.sin(a) * 0.17, -0.01 - k * 0.012], [0, 0, a - Math.PI / 2]); } for (const s of [-1, 1]) add(leafShape(0.28, 0.13), '#6fb552', [0, -0.5, -0.02], [0, 0, -s * 1.1]); },
  compost: (add) => { add(lathe([[0.001, 0.34], [0.12, 0.3], [0.3, 0.14], [0.46, 0], [0.001, 0]]), '#4c3425'); const bits = ['#d8772f', '#7fae4e', '#e9dcc0', '#a8552f', '#c9b27a']; for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 0.42 * Math.sqrt(i / 34); add(i % 3 ? box(0.07, 0.02, 0.04) : sphere(0.03, 8), bits[i % 5]!, [Math.cos(a) * r, 0.35 - r * 0.76, Math.sin(a) * r], [i, i * 2, i]); } add(bent([[0.2, 0.2, 0.18], [0.27, 0.19, 0.24], [0.32, 0.12, 0.22], [0.38, 0.1, 0.27]], 0.018), '#d98a7a'); },
  flowerhead: (add) => { petals(add, 8, '#f3b6d2', 0.2, 0.34, 0, 0.35, 0.09); petals(add, 6, '#e88fb8', 0.11, 0.22, 0.05, 0.6, 0.07); add(sphere(0.085, 16), '#ffd23f', [0, 0.06, 0], [0, 0, 0], [1, 0.7, 1]); for (let i = 0; i < 10; i++) { const a = i * 0.63; add(tube(0.005, 0.005, 0.13), '#f6e4a0', [Math.cos(a) * 0.09, 0.12, Math.sin(a) * 0.09]); add(sphere(0.014, 8), '#c98a1e', [Math.cos(a) * 0.09, 0.19, Math.sin(a) * 0.09]); } add(bent([[0, -0.04, 0], [0.03, -0.3, 0], [0, -0.6, 0]], 0.022), '#6fb552'); },
  carrot: (add) => { add(lathe([[0.001, -0.5], [0.04, -0.36], [0.1, -0.05], [0.14, 0.2], [0.11, 0.29], [0.001, 0.3]]), '#ea7a2c'); for (let i = 0; i < 7; i++) add(new THREE.TorusGeometry(0.052 + i * 0.013, 0.004, 5, 20), '#c95f1c', [0, -0.3 + i * 0.075, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 7; i++) { const a = i * 0.9; add(bent([[0, 0.28, 0], [Math.cos(a) * 0.08, 0.46, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, 0.62, Math.sin(a) * 0.2]], 0.012), '#5fa644'); for (const k of [0.5, 0.8, 1]) add(sphere(0.045, 8), '#74bb54', [Math.cos(a) * 0.2 * k, 0.3 + 0.32 * k, Math.sin(a) * 0.2 * k], [0, 0, 0], [1, 0.6, 1]); } },
  lily: (add) => { for (let i = 0; i < 5; i++) { const y = 0.34 - i * 0.15, s = i % 2 ? 1 : -1; add(bent([[0, y + 0.1, 0], [s * 0.1, y + 0.13, 0.02], [s * 0.15, y + 0.04, 0.03]], 0.007), '#8fc46a'); add(lathe([[0.001, 0.08], [0.05, 0.06], [0.066, 0], [0.08, -0.04], [0.07, -0.035], [0.05, 0.02], [0.001, 0.04]]), '#ffffff', [s * 0.15, y, 0.03]); } add(bent([[0, -0.5, 0], [0.02, 0, 0], [0, 0.48, 0]], 0.012), '#7fb85c'); for (const s of [-1, 1]) add(leafShape(0.85, 0.2), '#4f9a4a', [s * 0.03, -0.52, -0.05], [-0.1, 0, -s * 0.33]); },
  flour: (add) => { add(sphere(0.34, 24), '#e8dcc2', [0, 0.28, 0], [0, 0, 0], [0.9, 1, 0.62]); add(tube(0.15, 0.2, 0.12), '#dccba8', [0, 0.62, 0], [0, 0, 0], [1, 1, 0.7]); add(new THREE.TorusGeometry(0.13, 0.022, 8, 20), '#a8552f', [0, 0.58, 0], [Math.PI / 2, 0, 0], [1, 0.7, 1]); add(lathe([[0.001, 0.13], [0.09, 0.09], [0.24, 0], [0.001, 0]]), '#fffaf0', [0.4, 0, 0.12]); for (let k = -3; k <= 3; k++) if (k) add(sphere(0.045, 10), '#c98f3a', [Math.sign(k) * 0.045, 0.2 + Math.abs(k) * 0.07, 0.225 - Math.abs(k) * 0.006], [0, 0, Math.sign(k) * -0.6], [0.55, 1, 0.4]); },
  yeast: (add) => { const at: [V3, number][] = [[[0, 0, 0], 0.24], [[0.27, 0.13, 0.05], 0.16], [[-0.26, 0.05, 0.1], 0.18], [[-0.36, 0.22, 0.12], 0.1], [[0.08, -0.29, 0], 0.17], [[0.38, 0.28, 0.06], 0.09], [[-0.02, 0.3, -0.1], 0.13]]; for (const [p, r] of at) { add(sphere(r, 24), '#f0ddb0', p, [0, 0, 0], [1.08, 1, 1]); add(sphere(r * 0.32, 14), '#d2b272', [p[0] - r * 0.2, p[1] + r * 0.2, p[2] + r * 0.78]); } for (let i = 0; i < 8; i++) add(sphere(0.02 + (i % 3) * 0.012, 10), '#ffffff', [Math.cos(i * 2.1) * 0.5, 0.3 + (i % 4) * 0.08, Math.sin(i * 2.1) * 0.25], [0, 0, 0], 1, 0.55); },
  dough: (add) => { add(lathe([[0.001, 0], [0.24, 0], [0.42, 0.22], [0.47, 0.32], [0.44, 0.32], [0.38, 0.22], [0.001, 0.04]]), '#5f9aa8'); add(sphere(0.41, 28), '#f3e0b8', [0, 0.27, 0], [0, 0, 0], [1, 0.62, 1]); for (const [x, z] of [[0.1, 0.1], [-0.14, 0.05], [0.02, -0.16]] as const) add(sphere(0.05, 12), '#f9edd0', [x, 0.5, z], [0, 0, 0], [1, 0.45, 1]); },
  bun: (add) => { for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.09 + i * 0.055, 0.05, 10, 34), i % 2 ? '#b8742f' : '#dba255', [0, 0.16 + (4 - i) * 0.035, 0], [Math.PI / 2, 0, i]); add(sphere(0.08, 14), '#e8b86a', [0, 0.33, 0]); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.06 * Math.sqrt(i); add(sphere(0.02, 8), '#fffdf4', [Math.cos(a) * r, 0.37 - r * 0.44, Math.sin(a) * r]); } },
  sourdough: (add) => { add(lathe([[0.001, 0], [0.24, 0], [0.25, 0.05], [0.25, 0.6], [0.22, 0.64], [0.21, 0.6], [0.21, 0.05], [0.001, 0.04]]), '#cfe6ea', [0, 0, 0], [0, 0, 0], 1, 0.35); add(tube(0.205, 0.205, 0.36), '#c9ad7a', [0, 0.23, 0]); add(sphere(0.205, 20), '#d8c092', [0, 0.41, 0], [0, 0, 0], [1, 0.28, 1]); for (let i = 0; i < 26; i++) { const a = i * 2.4; add(sphere(0.012 + (i % 3) * 0.008, 8), '#f1e3c2', [Math.cos(a) * 0.2, 0.08 + ((i * 7) % 26) / 26 * 0.34, Math.sin(a) * 0.2]); } add(new THREE.TorusGeometry(0.252, 0.014, 6, 30), '#b3372c', [0, 0.25, 0], [Math.PI / 2, 0, 0]); add(sphere(0.25, 20), '#efe4cc', [0, 0.63, 0], [0, 0, 0], [1.05, 0.14, 1.05]); },
  ryeloaf: (add) => { add(new THREE.TorusGeometry(0.29, 0.155, 16, 40), '#5a3a22', [0, 0.14, 0], [Math.PI / 2, 0, 0], [1, 1, 0.82]); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 + (i % 3) * 0.04, r = 0.22 + (i % 4) * 0.045; add(sphere(0.012, 6), '#e8d9b8', [Math.cos(a) * r, 0.262, Math.sin(a) * r]); } },
  loaf: (add) => bread(add, '#d39a4e', 4, [1.12, 0.52, 0.62]),
  cake: (add) => { add(tube(0.36, 0.36, 0.24, 36), '#c07f37', [0, 0.14, 0]); add(tube(0.37, 0.37, 0.05, 36), '#e9a63c', [0, 0.27, 0]); for (let i = 0; i < 9; i++) { const a = i * 0.7; add(new THREE.CapsuleGeometry(0.03, 0.04 + (i % 3) * 0.04, 4, 8), '#e9a63c', [Math.cos(a) * 0.355, 0.22 - (i % 3) * 0.02, Math.sin(a) * 0.355]); } add(tube(0.46, 0.4, 0.03, 36), '#f3ece0', [0, 0.015, 0]); for (let i = 0; i < 7; i++) add(sphere(0.045, 10), '#fff6e0', [Math.cos(i * 0.9) * 0.24, 0.32, Math.sin(i * 0.9) * 0.24], [0, i, 0], [1.2, 0.5, 0.6]); },
  fishpie: (add) => { bread(add, '#8a5a30', 0, [1.12, 0.58, 0.78]); add(box(0.32, 0.18, 0.03), '#f3e4c8', [0.12, 0.24, 0.3], [-0.25, 0, 0]); for (let i = 0; i < 4; i++) { add(new THREE.CapsuleGeometry(0.024, 0.1, 4, 8), '#b9cbd4', [0.02 + i * 0.065, 0.225 + (i % 2) * 0.045, 0.322], [0, 0, 1.2]); add(sphere(0.007, 6), '#15181a', [0.065 + i * 0.065, 0.245 + (i % 2) * 0.045, 0.345]); } for (let i = 0; i < 14; i++) add(sphere(0.012, 6), '#d8bd8c', [Math.cos(i * 2.4) * 0.03 * i * 0.5, 0.425 - i * 0.004, Math.sin(i * 2.4) * 0.02 * i * 0.5]); },
  cherry: (add) => { for (const [x, y] of [[-0.17, -0.12], [0.16, -0.18]] as const) { add(sphere(0.16, 22), '#c4242c', [x, y, 0]); add(bent([[x, y + 0.14, 0], [x * 0.7, y + 0.35, 0.02], [0, 0.4, 0]], 0.012), '#7a9a42'); } add(leafShape(0.36, 0.14), '#4f9a42', [0, 0.39, 0], [0, 0, -1.2]); add(sphere(0.1, 16), '#e9dcae', [0.5, -0.24, 0.05], [0, 0, 0.3], [0.72, 1, 0.5]); add(sphere(0.1, 16), '#dccb92', [0.62, -0.26, -0.1], [0, 0.6, -0.4], [0.72, 1, 0.5]); },
  greenbean: (add) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i), p: V3 = [Math.cos(a) * r, 0.06 + (i % 2) * 0.03, Math.sin(a) * r]; add(sphere(0.13, 16), i % 2 ? '#a9b67c' : '#b9c48c', p, [0, i, 0], [1, 0.52, 0.68]); add(new THREE.CapsuleGeometry(0.009, 0.15, 3, 6), '#7d8a52', [p[0], p[1] + 0.066, p[2]], [0, i, Math.PI / 2]); } },
  coffeebean: (add) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.14 * Math.sqrt(i), p: V3 = [Math.cos(a) * r, 0.06 + (i % 2) * 0.03, Math.sin(a) * r]; add(sphere(0.14, 16), i % 3 ? '#5a3520' : '#6b4226', p, [0, i, 0], [1, 0.58, 0.7]); add(new THREE.CapsuleGeometry(0.011, 0.17, 3, 6), '#2f190d', [p[0], p[1] + 0.078, p[2]], [0, i, Math.PI / 2]); } },
  tealeaf: (add) => { add(bent([[0, -0.4, 0], [0.02, -0.05, 0], [0, 0.18, 0]], 0.018), '#8aa84e'); add(leafShape(0.42, 0.11), '#8fc65a', [0, 0.12, 0], [0, 0, 0.12]); for (const [s, y, l] of [[1, 0.04, 0.44], [-1, -0.08, 0.48], [1, -0.24, 0.4]] as const) { add(leafShape(l, 0.17), '#4f9a42', [0, y, 0], [0, 0, -s * 0.95]); add(new THREE.CapsuleGeometry(0.006, l * 0.72, 3, 6), '#a9d67c', [s * Math.sin(0.95) * l * 0.45, y + Math.cos(0.95) * l * 0.45, 0.016], [0, 0, -s * 0.95]); } },
  teapot: (add) => { add(sphere(0.32, 28), '#5f7fae', [0, 0.3, 0], [0, 0, 0], [1, 0.84, 1]); add(bent([[0.26, 0.24, 0], [0.42, 0.3, 0], [0.5, 0.5, 0]], 0.042), '#5f7fae'); add(new THREE.TorusGeometry(0.16, 0.026, 8, 22, Math.PI * 1.1), '#5f7fae', [-0.33, 0.32, 0], [0, 0, 1.45]); add(sphere(0.15, 20), '#7f9cc6', [0, 0.545, 0], [0, 0, 0], [1, 0.35, 1]); add(sphere(0.035), '#f3ece0', [0, 0.62, 0]); add(tube(0.17, 0.2, 0.05), '#4f6c98', [0, 0.04, 0]); for (let i = 0; i < 8; i++) add(sphere(0.026, 8), '#f3ece0', [Math.cos(i * 0.785) * 0.318, 0.31, Math.sin(i * 0.785) * 0.318]); },
  dripper: (add) => { add(lathe([[0.001, 0], [0.24, 0], [0.26, 0.05], [0.2, 0.3], [0.1, 0.38], [0.09, 0.37], [0.18, 0.29], [0.24, 0.05], [0.001, 0.02]]), '#cfe6ea', [0, 0, 0], [0, 0, 0], 1, 0.4); add(tube(0.2, 0.235, 0.14), '#4a2a14', [0, 0.09, 0]); add(lathe([[0.05, 0.38], [0.09, 0.4], [0.27, 0.7], [0.25, 0.7], [0.07, 0.42], [0.05, 0.4]]), '#f3ece0'); add(tube(0.2, 0.1, 0.17), '#5a3520', [0, 0.54, 0]); add(sphere(0.2, 16), '#8a5a34', [0, 0.62, 0], [0, 0, 0], [1, 0.25, 1]); for (let i = 0; i < 3; i++) add(sphere(0.012, 8), '#4a2a14', [0, 0.34 - i * 0.06, 0], [0, 0, 0], [0.8, 1.5, 0.8]); },
  mint: (add) => { add(bent([[0, -0.45, 0], [0.02, 0, 0], [0, 0.4, 0]], 0.018), '#7a9a5a'); for (let i = 0; i < 6; i++) for (const s of [0, 1]) { const y = -0.3 + i * 0.13, a = i * 1.57 + s * Math.PI, l = 0.3 - i * 0.03; add(leafShape(l, l * 0.42), i % 2 ? '#5fae62' : '#4b9a55', [0, y, 0], [0.95, a, 0]); } },
  milkjug: (add) => { add(lathe([[0.001, 0], [0.2, 0], [0.24, 0.08], [0.23, 0.3], [0.16, 0.46], [0.18, 0.54], [0.165, 0.54], [0.145, 0.46], [0.21, 0.3], [0.001, 0.03]]), '#c6ccd0'); add(sphere(0.155, 20), '#fffdf6', [0, 0.485, 0], [0, 0, 0], [1, 0.35, 1]); add(new THREE.TorusGeometry(0.13, 0.02, 8, 20, Math.PI * 1.1), '#c6ccd0', [-0.24, 0.28, 0], [0, 0, 1.4]); add(new THREE.ConeGeometry(0.05, 0.12, 10), '#c6ccd0', [0.19, 0.52, 0], [0, 0, -1.9]); for (let i = 0; i < 12; i++) add(sphere(0.02 + (i % 3) * 0.008, 8), '#ffffff', [Math.cos(i * 2.4) * 0.035 * Math.sqrt(i), 0.545, Math.sin(i * 2.4) * 0.035 * Math.sqrt(i)]); },
  espresso: (add) => { cup(add, '#b8742f'); add(tube(0.12, 0.12, 0.012), '#8a4f20', [0, 0.287, 0]); add(new THREE.CapsuleGeometry(0.014, 0.2, 4, 8), '#c6ccd0', [0.08, 0.045, 0.26], [0, 0, Math.PI / 2]); },
  oolong: (add) => { add(lathe([[0.001, 0], [0.1, 0], [0.12, 0.04], [0.2, 0.2], [0.23, 0.26], [0.215, 0.26], [0.18, 0.19], [0.001, 0.05]]), '#f3ece0'); add(tube(0.19, 0.17, 0.02), '#d9912e', [0, 0.215, 0]); add(tube(0.3, 0.24, 0.03), '#dfe9df', [0, 0, 0]); for (let i = 0; i < 9; i++) add(new THREE.TorusKnotGeometry(0.03, 0.014, 24, 6), '#3f5a34', [0.34 + (i % 3) * 0.075, 0.03 + (i > 5 ? 0.05 : 0), -0.12 + Math.floor(i / 3) * 0.09], [i, i, 0]); },
  lavendertea: (add) => { cup(add, '#b08fd0'); for (let i = 0; i < 3; i++) { const z = -0.12 + i * 0.12; add(bent([[-0.55, 0.04, z], [-0.35, 0.07, z], [-0.1, 0.1 + i * 0.02, 0.27 + z * 0.4]], 0.008), '#7a9a5a'); for (let k = 0; k < 9; k++) add(sphere(0.026, 8), k % 2 ? '#8f6fc4' : '#a98ad8', [-0.56 - k * 0.026, 0.045 + (k % 3) * 0.02, z + ((k % 2) - 0.5) * 0.035]); } },
  wing: (add) => { add(bent([[-0.1, 0.1, 0], [0.12, 0.3, 0], [0.45, 0.24, 0], [0.75, 0.06, 0]], 0.03), '#e8eaec'); for (let i = 0; i < 17; i++) { const t = i / 16, x = -0.08 + t * 0.8, y = 0.12 + Math.sin(t * 2.6) * 0.16, l = 0.36 + t * 0.2, tip = t > 0.72; add(leafShape(l, 0.09), tip ? '#3d434a' : i % 2 ? '#c8d0d6' : '#dde3e7', [x, y, -0.006 * i], [0, 0, Math.PI - 0.05 + t * 1.15]); } for (let i = 0; i < 11; i++) { const t = i / 10, x = -0.06 + t * 0.62, y = 0.15 + Math.sin(t * 2.5) * 0.15; add(leafShape(0.2, 0.07), '#f4f6f7', [x, y, 0.02], [0, 0, Math.PI + t * 0.9]); } },
  feather: (add) => { add(bent([[0, -0.5, 0], [0.03, -0.1, 0], [-0.04, 0.45, 0]], 0.011), '#f6efdf'); for (let i = 0; i < 26; i++) { const t = i / 25, y = -0.28 + t * 0.66, w = (Math.min(1, t * 5 + 0.3) * (1 - t ** 3 * 0.8)) * 0.15; for (const s of [-1, 1]) add(leafShape(w * 1.5, 0.028), t > 0.75 ? '#5b636b' : i % 2 ? '#cfd6db' : '#e6eaec', [0.02 - t * 0.05, y, 0], [0, 0, -s * 0.85]); } },
  spring: (add) => { const pts: V3[] = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2 * 6; pts.push([Math.cos(a) * 0.2, i / 96 * 0.72, Math.sin(a) * 0.2]); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 260, 0.026, 8), '#a9b6be'); add(tube(0.27, 0.27, 0.05), '#b3372c', [0, -0.03, 0]); add(tube(0.27, 0.27, 0.05), '#b3372c', [0, 0.75, 0]); },
  sail: (add) => { add(tube(0.02, 0.026, 1.2), '#6b4226', [0, 0.1, 0]); add(tube(0.016, 0.016, 0.62), '#8a5a34', [0.29, -0.32, 0], [0, 0, Math.PI / 2]); const g = new THREE.PlaneGeometry(1, 1, 12, 14), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, u = p.getX(i) + 0.5, w = 0.6 * (1 - v * 0.95); p.setXYZ(i, 0.02 + u * w, -0.3 + v * 0.95, Math.sin(u * Math.PI) * 0.2 * (1 - v * 0.6)); } g.computeVertexNormals(); add(g, '#f4ecd8'); add(flat([[0, 0], [0.18, 0.05], [0, 0.1]], 0.01), '#b3372c', [0.01, 0.6, 0]); },
};
Object.assign(PROPS, CRAFTS, FAR, HOME, MOVING, SEAWARD);
/** Things in the book that look like something above. */
const SAME: Record<string, string> = {
  brown_cheese: 'browncheese', wind_vane: 'windvane', hand_drum: 'handdrum', rowboat: 'clinker', jasmine: 'jasmineflower', small_cups: 'gaiwan', dried_haddock: 'smokedfish',
  jar: 'emptyjar', wire: 'wirecoil', cog: 'cogwheel', sugar: 'sugarbag', salt: 'saltheap', pigment: 'pigmentjar', paper: 'papersheets', paint: 'paintbox', ink: 'inkbottle', paper_lantern: 'paperlantern', nettleleaf: 'nettle',
  glass_bell: 'glassbell', reading_lamp: 'readinglamp', wind_chime: 'windchime', scarf: 'longscarf', cat_bed: 'softbed', rag_rug: 'roundrug', flower_jar: 'jarflowers',
  smoked_herring: 'smokedfish', smoked_mackerel: 'smokedfish', smoked_salmon: 'salmonside', strawberry_jam: 'jam', pickled_radish: 'pickles', mint_bundle: 'herbbunch', cordial: 'cordial',
  cardamom_buns: 'bun', rye_loaf: 'ryeloaf', honey_cake: 'cake', fish_pie: 'fishpie', rolls: 'loaf', potato_bread: 'loaf', coffee: 'dripper', latte: 'milkjug', black_tea: 'teapot', green_tea: 'tealeaf', mint_tea: 'mint', oolong: 'oolong', lavender_tea: 'lavendertea', sweet_peas: 'flowerhead', lily: 'lily', flower: 'flowerhead',
};
export const modelFor = (id: string): string | undefined => (id in FISH || id in PROPS ? id : SAME[id]);

const phong = new Map<string, THREE.MeshPhongMaterial>();
const surface = (hex: string, soft?: number) => { const k = `${hex}:${soft ?? 1}`; let m = phong.get(k); if (!m) { m = new THREE.MeshPhongMaterial({ color: hex, shininess: 24, specular: new THREE.Color(0x2c2c2c), side: THREE.DoubleSide, ...(soft ? { transparent: true, opacity: soft, depthWrite: false } : {}) }); phong.set(k, m); } return m; };
/** One of them, standing in its own space, about a unit across. */
export function lifeModel(id: string): THREE.Group {
  const g = new THREE.Group(), f = FISH[id];
  if (f) {
    const m = new THREE.Mesh(fishGeometry(f), skin(id === 'eel' || id === 'eelpout' ? 0.12 : id === 'flounder' || id === 'halibut' || id === 'lumpfish' ? 0.045 : 0.085, id === 'eel' ? 1.7 : 1));
    if (id === 'flounder' || id === 'halibut') m.rotation.x = -0.95; // from above, where its face is
    g.add(m);
    return g;
  }
  const add: Kit = (geo, hex, at = [0, 0, 0], turn = [0, 0, 0], size = 1, soft) => { const m = new THREE.Mesh(geo, surface(hex, soft)); m.position.set(...at); m.rotation.set(...turn, 'YXZ'); if (typeof size === 'number') m.scale.setScalar(size); else m.scale.set(...size); g.add(m); return m; };
  (PROPS[id] ?? PROPS.letter!)(add, g);
  return g;
}
export const MODELS: readonly string[] = [...Object.keys(FISH), ...Object.keys(PROPS)];
const isFish = (id: string) => id in FISH;
const free = (g: THREE.Object3D) => g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });

function studio(r: THREE.WebGLRenderer): { scene: THREE.Scene; cam: THREE.PerspectiveCamera; frame: (g: THREE.Group, fish: boolean) => void } {
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 30), sun = new THREE.DirectionalLight(0xfff4e2, 1.9), rim = new THREE.DirectionalLight(0x9fd0ff, 1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb4bcc4, 2.3), sun, rim);
  sun.position.set(1.5, 3, 3); rim.position.set(-3, 1, -2);
  const bounds = new THREE.Box3(), ball = new THREE.Sphere();
  return { scene, cam, frame(g, fish) {
    bounds.setFromObject(g).getBoundingSphere(ball);
    g.children.forEach((c) => c.position.sub(ball.center));
    // A fish is long and low: it may fill the width.
    const tan = Math.tan(THREE.MathUtils.degToRad(13)), d = fish ? Math.max(ball.radius / tan / cam.aspect, ball.radius * 0.5 / tan) * 1.12 : ball.radius / tan / Math.min(1, cam.aspect) * 1.05;
    cam.position.set(0, d * (fish ? 0.16 : 0.42), d * (fish ? 1 : 0.92)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  } };
}

export interface Viewer { show(id: string): void; dispose(): void }
/** A thing held up to look at: it turns (a fish swims on the spot, and sways), on a canvas of its own. */
export function createViewer(canvas: HTMLCanvasElement): Viewer {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const { scene, cam, frame } = studio(r);
  let g: THREE.Group | null = null, id = '', raf = 0, last = performance.now(), t = 0, dead = false, w0 = 0, h0 = 0;
  const go = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(go);
    const dt = Math.min(0.05, (now - last) / 1000), w = canvas.clientWidth, h = canvas.clientHeight, still = document.body.classList.contains('reduce-motion');
    last = now;
    if (!w || !h || !g) return;
    if (w !== w0 || h !== h0) { w0 = w; h0 = h; r.setSize(w, h, false); cam.aspect = w / h; g.children.forEach((c) => c.position.set(...(c.userData.home as V3))); frame(g, isFish(id)); }
    t += dt;
    if (!still) clock.value += dt;
    // Its better side first; a fish is looked at from the side, so it only sways.
    g.rotation.y = still ? -0.35 : isFish(id) ? -0.3 + Math.sin(t * 0.55) * 0.75 : -0.4 + t * 0.6;
    g.scale.setScalar(Math.min(1, 0.6 + t * 1.6));
    r.render(scene, cam);
  };
  raf = requestAnimationFrame(go);
  return {
    show(next) {
      next = modelFor(next) ?? next;
      if (next === id && g) return;
      if (g) { scene.remove(g); free(g); }
      id = next; g = lifeModel(id); t = 0; w0 = 0;
      g.children.forEach((c) => { c.userData.home = c.position.toArray(); });
      scene.add(g);
    },
    dispose() { dead = true; cancelAnimationFrame(raf); if (g) free(g); r.dispose(); r.forceContextLoss(); },
  };
}

const shots = new Map<string, string>();
/** Small pictures for the book, made once each. */
export function lifePictures(ids: readonly string[], size = 160): Map<string, string> {
  const want = ids.filter((id) => modelFor(id) && !shots.has(modelFor(id)!)).map((id) => modelFor(id)!);
  if (want.length) {
    const canvas = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size * 1.4, size, false);
    const { scene, cam, frame } = studio(r);
    cam.aspect = 1.4;
    for (const id of new Set(want)) {
      const g = lifeModel(id);
      frame(g, isFish(id));
      g.rotation.y = isFish(id) ? -0.3 : -0.4;
      scene.add(g);
      r.render(scene, cam);
      shots.set(id, canvas.toDataURL('image/png'));
      scene.remove(g); free(g);
    }
    r.dispose(); r.forceContextLoss();
  }
  return new Map(ids.flatMap((id) => { const m = modelFor(id), s = m && shots.get(m); return s ? [[id, s]] : []; }));
}
