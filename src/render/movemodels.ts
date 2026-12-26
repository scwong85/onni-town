import * as THREE from 'three';
import { bent, box, cone, lathe, ring, sphere, tube, type V3 } from './propkit';
import { many, type Prop } from './craftmodels';

/** Town life: what is held up in the lessons about moving (story/life/6-moves.txt). */
const WOOD = '#c39a62', DARK = '#8a5f3c', IRON = '#59616b', BRASS = '#d9a93a', PAPER = '#f7efdc', HEMP = '#cdab72', RED = '#c8402f', SAND = '#e2c58a', WATER = '#5fa9c8';
const LIE: V3 = [Math.PI / 2, 0, 0];
/** Points along a path given by a function of 0..1. */
const path = (n: number, f: (t: number) => V3): V3[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const long = (pts: V3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), pts.length * 4, r, 8);

export const MOVING: Record<string, Prop> = {
  // A snake cut out of paper, on a thread, over a candle.
  spiral: (add) => {
    const N = 150, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * Math.PI * 2 * 3.4, r = 0.05 + t * 0.4, y = 1.05 - t * 0.5; for (const w of [0, 0.085]) pos.push(Math.cos(a) * (r + w), y - w * 0.25, Math.sin(a) * (r + w)); if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, '#e2705c'); add(tube(0.004, 0.004, 0.3), IRON, [0, 1.2, 0]);
    add(tube(0.07, 0.075, 0.26), '#f5eccf', [0, 0.17, 0]); add(tube(0.006, 0.006, 0.06), IRON, [0, 0.32, 0]);
    add(lathe([[0.001, 0], [0.028, 0.03], [0.022, 0.08], [0.001, 0.14]]), '#ffc64a', [0, 0.325, 0]); add(lathe([[0.001, 0], [0.18, 0], [0.2, 0.05], [0.18, 0.04], [0.001, 0.03]]), BRASS);
  },
  // Flat from side to side, high from top to bottom, and the hind legs folded for the jump.
  flea: (add) => {
    const B = '#8a4a26', L = '#a5602f', D = '#5e2f18';
    many(7, (i) => add(sphere(0.27, 26), i % 2 ? L : B, [-0.28 + i * 0.095, 0.5 + Math.sin(i / 6 * Math.PI) * 0.03, 0], [0, 0, 0.12], [0.42, 0.72 + Math.sin((i + 0.6) / 7.2 * Math.PI) * 0.5, 0.36]));
    add(sphere(0.14, 22), L, [0.4, 0.44, 0], [0, 0, -0.4], [1, 1.05, 0.55]); add(sphere(0.02, 10), '#15100e', [0.44, 0.48, 0.072]); add(sphere(0.02, 10), '#15100e', [0.44, 0.48, -0.072]);
    for (const s of [-1, 1]) {
      const z = s * 0.1;
      add(bent([[-0.12, 0.4, z], [-0.3, 0.52, z * 1.8], [-0.46, 0.66, z * 2.1]], 0.05), B); add(bent([[-0.46, 0.66, z * 2.1], [-0.4, 0.36, z * 2.3], [-0.52, 0.14, z * 2.4]], 0.026), D); add(bent([[-0.52, 0.14, z * 2.4], [-0.36, 0.05, z * 2.5], [-0.12, 0.0, z * 2.6]], 0.016), D);
      for (const [x, k] of [[0.08, 0], [0.24, 0.08]] as const) add(bent([[x, 0.32, z], [x + 0.1, 0.2, z * 1.9], [x + 0.02 + k, 0.08, z * 2.1], [x + 0.14 + k, 0, z * 2.3]], 0.018), D);
      add(bent([[0.48, 0.36, z * 0.4], [0.54, 0.24, z * 0.6], [0.5, 0.14, z * 0.7]], 0.01), D);
    }
    many(9, (i) => add(bent([[-0.3 + i * 0.08, 0.72 - Math.abs(i - 3.5) * 0.012, 0], [-0.37 + i * 0.08, 0.8 - Math.abs(i - 3.5) * 0.012, 0]], 0.005), D));
  },
  skipstone: (add) => {
    add(box(1.7, 0.05, 0.7), WATER, [0, 0, 0], [0, 0, 0], 1, 0.75);
    [[-0.62, 0.17], [-0.12, 0.13], [0.26, 0.09], [0.52, 0.06]].forEach(([x, r], i) => { add(ring(r!, 0.008, 36), '#eaf6fa', [x!, 0.032, 0], LIE); if (i < 3) add(ring(r! * 0.55, 0.006, 30), '#d3ecf4', [x!, 0.032, 0], LIE); });
    for (const [a, b, h] of [[-0.62, -0.12, 0.34], [-0.12, 0.26, 0.22], [0.26, 0.52, 0.12]] as const) many(7, (_, t) => { const u = (t + 0.07); add(sphere(0.011, 8), '#fff6e4', [a + (b - a) * u, 0.05 + h * 4 * u * (1 - u), 0]); });
    add(sphere(0.15, 26), '#7f878d', [-0.37, 0.42, 0], [0, 0, 0.35], [1, 0.3, 0.8]); add(ring(0.12, 0.007, 30), '#a9b1b6', [-0.37, 0.424, 0], [Math.PI / 2, 0.35, 0], [1, 0.8, 1]);
  },
  // One wheel fixed to the beam, the other on the load: it hangs on two lengths.
  tackle: (add) => {
    add(box(1.1, 0.12, 0.16), DARK, [0, 1.42, 0]);
    for (const [x, y] of [[0.08, 1.12], [0, 0.6]] as const) { for (const z of [-0.055, 0.055]) add(box(0.2, 0.3, 0.02), WOOD, [x, y, z]); add(tube(0.12, 0.12, 0.05), BRASS, [x, y, 0], LIE); add(tube(0.02, 0.02, 0.17), IRON, [x, y, 0], LIE); }
    add(tube(0.018, 0.018, 0.16), IRON, [0.08, 1.3, 0]);
    add(long([[-0.13, 1.36, 0], [-0.125, 0.9, 0], [-0.12, 0.6, 0], [-0.085, 0.5, 0], [0, 0.465, 0], [0.085, 0.5, 0], [0.12, 0.6, 0]], 0.018), HEMP);
    add(long([[0.12, 0.6, 0], [0.04, 0.85, 0], [-0.03, 1.08, 0], [-0.02, 1.2, 0], [0.08, 1.25, 0], [0.18, 1.2, 0], [0.22, 1.1, 0], [0.34, 0.7, 0], [0.5, 0.25, 0]], 0.018), HEMP);
    add(tube(0.014, 0.014, 0.16), IRON, [0, 0.4, 0]); add(box(0.4, 0.3, 0.3), '#4a3a34', [0, 0.17, 0]); add(box(0.41, 0.03, 0.14), '#f5eccf', [0, 0.2, 0.13]); many(7, (i) => add(box(0.018, 0.02, 0.08), '#1c1817', [-0.15 + i * 0.05, 0.218, 0.17]));
  },
  spinletter: (add) => {
    add(box(0.62, 0.42, 0.02), PAPER, [0, 0.55, 0], [-1.15, 0, 0.18]); add(bent([[-0.28, 0.65, -0.19], [0.03, 0.57, 0.02], [0.33, 0.73, -0.17]], 0.006), '#c9b88f'); add(sphere(0.045, 16), RED, [0.02, 0.585, 0.02], [0, 0, 0], [1, 0.4, 1]);
    for (const s of [0, 1]) { add(long(path(16, (t) => { const a = s * Math.PI + 0.3 + t * 2.1; return [Math.cos(a) * 0.56, 0.5 + Math.sin(a) * -0.06, Math.sin(a) * 0.5]; }), 0.012), WATER); const e = s * Math.PI + 2.45; add(cone(0.04, 0.12), WATER, [Math.cos(e) * 0.56, 0.5 - Math.sin(e) * 0.06, Math.sin(e) * 0.5], [Math.PI / 2, 0, e]); }
  },
  kicksled: (add) => {
    for (const z of [-0.2, 0.2]) { add(long([[-0.85, 0.02, z], [-0.2, 0.02, z], [0.42, 0.02, z], [0.62, 0.1, z], [0.6, 0.24, z]], 0.014), '#a9b6be'); add(bent([[-0.22, 0.02, z], [-0.24, 0.5, z], [-0.3, 0.95, z]], 0.024), WOOD); add(bent([[0.28, 0.02, z], [0.26, 0.2, z], [0.22, 0.42, z]], 0.02), WOOD); }
    many(5, (i) => add(box(0.09, 0.02, 0.46), i % 2 ? '#d8b27c' : WOOD, [-0.19 + i * 0.105, 0.43, 0])); many(3, (i) => add(box(0.02, 0.07, 0.4), WOOD, [-0.27 - i * 0.012, 0.58 + i * 0.12, 0])); add(tube(0.02, 0.02, 0.56), RED, [-0.31, 0.95, 0], LIE);
  },
  // The stone man on his sled, the man with the jar, and the sand in front, dark where it is wet.
  stonesled: (add) => {
    add(box(1.8, 0.06, 0.7), SAND, [0, 0, 0]); add(box(0.5, 0.012, 0.42), '#a88450', [0.62, 0.034, 0]);
    for (const z of [-0.2, 0.2]) add(long([[-0.75, 0.07, z], [0.2, 0.07, z], [0.38, 0.12, z], [0.44, 0.2, z]], 0.035), DARK); many(4, (i) => add(box(0.06, 0.04, 0.46), WOOD, [-0.65 + i * 0.27, 0.13, 0]));
    const S = '#d9d0ba'; add(box(0.42, 0.34, 0.32), S, [-0.42, 0.32, 0]); add(box(0.08, 0.5, 0.3), S, [-0.63, 0.5, 0]); add(box(0.22, 0.42, 0.26), S, [-0.46, 0.68, 0]); add(box(0.3, 0.1, 0.24), S, [-0.26, 0.52, 0]); add(box(0.1, 0.36, 0.22), S, [-0.14, 0.34, 0]); add(sphere(0.1, 18), S, [-0.44, 1, 0]); add(cone(0.15, 0.24, 4), '#c9bea4', [-0.47, 1.02, 0], [0, Math.PI / 4, 0], [0.8, 1, 1]);
    add(tube(0.045, 0.06, 0.24), '#f5eccf', [0.24, 0.27, 0]); add(tube(0.045, 0.05, 0.16), '#a5603a', [0.24, 0.46, 0]); add(sphere(0.055, 14), '#a5603a', [0.24, 0.59, 0]); add(sphere(0.057, 14), '#1c1817', [0.235, 0.605, 0], [0, 0, 0], [1, 0.8, 1]);
    add(bent([[0.25, 0.51, 0.03], [0.34, 0.45, 0.02], [0.4, 0.47, 0]], 0.016), '#a5603a'); add(lathe([[0.001, -0.08], [0.05, -0.05], [0.06, 0.02], [0.03, 0.07], [0.04, 0.09]]), '#b8642f', [0.43, 0.46, 0], [0, 0, -1.9]); add(bent([[0.52, 0.43, 0], [0.57, 0.3, 0], [0.59, 0.04, 0]], 0.012), WATER);
  },
  cups: (add) => {
    add(tube(0.03, 0.045, 0.8), IRON, [0, 0.4, 0]); add(tube(0.2, 0.22, 0.05), DARK, [0, 0.025, 0]); add(tube(0.05, 0.05, 0.1), BRASS, [0, 0.84, 0]);
    many(4, (i) => { const a = i * Math.PI / 2 + 0.3, x = Math.cos(a), z = -Math.sin(a); add(tube(0.013, 0.013, 0.44), IRON, [x * 0.23, 0.85, z * 0.23], [0, a, Math.PI / 2]); const cup = new THREE.SphereGeometry(0.13, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2); add(cup, i ? '#e8e4d8' : RED, [x * 0.5, 0.85, z * 0.5], [Math.PI / 2, a, 0]); });
  },
  // The bag on its post by the line, and the iron arm that is coming for it.
  mailcrane: (add) => {
    add(box(1.7, 0.04, 0.8), '#9b9184', [0, 0, 0]); many(9, (i) => add(box(0.08, 0.04, 0.5), DARK, [-0.76 + i * 0.19, 0.04, -0.12])); for (const z of [-0.29, 0.05]) add(box(1.7, 0.05, 0.03), '#a9b6be', [0, 0.085, z]);
    add(tube(0.03, 0.036, 1.2), DARK, [0.35, 0.6, 0.33]); for (const y of [1.16, 0.56]) add(box(0.04, 0.03, 0.34), IRON, [0.35, y, 0.18]);
    add(lathe([[0.001, 0], [0.09, 0.02], [0.11, 0.12], [0.05, 0.25], [0.11, 0.38], [0.09, 0.5], [0.001, 0.52]]), '#b98748', [0.35, 0.6, 0.05]); add(ring(0.055, 0.012, 24), RED, [0.35, 0.85, 0.05], LIE);
    add(box(0.5, 0.62, 0.36), '#a8322a', [-0.58, 0.5, -0.12]); add(box(0.54, 0.05, 0.42), IRON, [-0.58, 0.83, -0.12]); add(box(0.2, 0.36, 0.01), '#2f2a28', [-0.52, 0.42, 0.066]); for (const x of [-0.72, -0.44]) add(tube(0.085, 0.085, 0.04), IRON, [x, 0.17, 0.06], LIE);
    add(bent([[-0.4, 0.6, 0.07], [-0.2, 0.75, 0.12], [-0.05, 0.86, 0.08]], 0.016), BRASS); add(bent([[-0.05, 0.86, 0.08], [0.02, 0.92, 0.07], [0.0, 0.8, 0.07]], 0.016), BRASS);
  },
  lanemap: (add) => {
    add(box(1.3, 0.02, 0.9), PAPER, [0, 0.45, 0], [1.15, 0, 0]);
    const tilt = (x: number, y: number, up = 0.02): V3 => [x, 0.45 + y * Math.sin(1.15) + up * Math.cos(1.15), -y * Math.cos(1.15) + up * Math.sin(1.15)];
    const c: [number, number][] = [[-0.5, 0.3], [-0.12, 0.33], [0.3, 0.28], [0.52, 0.02], [0.24, -0.06], [-0.18, 0.02], [-0.52, -0.08], [-0.3, -0.34], [0.12, -0.32], [0.46, -0.3]], lanes: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [6, 7], [7, 8], [8, 9], [9, 3], [1, 5], [5, 8], [8, 4], [4, 2]];
    lanes.forEach(([a, b], i) => add(bent([tilt(...c[a]!), tilt((c[a]![0] + c[b]![0]) / 2 + (i % 3 - 1) * 0.02, (c[a]![1] + c[b]![1]) / 2 + (i % 2) * 0.02), tilt(...c[b]!)], 0.012), i % 4 ? '#a8322a' : '#d8786a')); for (const q of c) add(sphere(0.024, 12), '#33415c', tilt(...q));
    for (const x of [-0.33, 0, 0.33]) add(box(0.004, 0.004, 0.9), '#d3c39a', tilt(x, 0, 0.012), [1.15, 0, 0]);
  },
  // A cork on a string, and where it has been: closest together where it is slowest.
  swing: (add) => {
    add(box(0.5, 0.05, 0.12), DARK, [0, 1.3, 0]);
    many(11, (i) => { const a = Math.sin((i / 10 - 0.5) * Math.PI) * 0.85, x = Math.sin(a) * 1.05, y = 1.28 - Math.cos(a) * 1.05, now = i === 7; if (now) { add(bent([[0, 1.28, 0], [x / 2, (1.28 + y) / 2, 0], [x, y, 0]], 0.008), HEMP); add(tube(0.075, 0.06, 0.15), '#c08a54', [x, y, 0], [0, 0, a]); } else add(sphere(0.028, 12), '#e2c9a0', [x, y, 0]); });
    add(cone(0.05, 0.13), RED, [0.72, 0.62, 0], [0, 0, -0.75]); add(tube(0.014, 0.014, 0.2), RED, [0.62, 0.53, 0], [0, 0, -0.75]);
  },
};
