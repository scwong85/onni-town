import * as THREE from 'three';
import { bent, box, cone, lathe, leafShape, ring, sphere, tube, type V3 } from './propkit';
import { many, round, type Prop } from './craftmodels';

/** Town life: the furniture in Halla's catalogue (docs/plans/L6-what-a-coin-is-for.md). Each stands on the floor or a shelf at y = 0, or hangs with its middle there. */
const OAK = '#c39a62', DARK = '#7a5236', WALNUT = '#5f3c28', BRASS = '#d9a93a', IRON = '#4d535c', CREAM = '#fbf3df', RED = '#c2503f', GREEN = '#5f9a52', BLUE = '#4f82a8', PAPER = '#f1e4c2', GLASS = '#cfe9ee';
const LIE: V3 = [Math.PI / 2, 0, 0], SIDE: V3 = [0, 0, Math.PI / 2];
const legs = (add: Parameters<Prop>[0], x: number, z: number, h: number, hex: string, r = 0.03) => { for (const a of [-1, 1]) for (const b of [-1, 1]) add(tube(r, r * 0.7, h, 12), hex, [a * x, h / 2, b * z]); };

export const HOME: Record<string, Prop> = {
  snow_globe: (add) => {
    add(lathe([[0.001, 0], [0.34, 0], [0.36, 0.05], [0.29, 0.16], [0.28, 0.2], [0.001, 0.2]]), WALNUT); add(ring(0.285, 0.022, 36), BRASS, [0, 0.2, 0], LIE);
    add(sphere(0.28, 24), '#ffffff', [0, 0.27, 0], [0, 0, 0], [0.98, 0.3, 0.98]);
    for (const [x, z, h, hex] of [[-0.1, 0.02, 0.17, RED], [0.03, -0.07, 0.24, '#e8b84a'], [0.14, 0.04, 0.14, BLUE]] as const) { add(box(0.1, h, 0.1), hex, [x, 0.33 + h / 2, z]); add(cone(0.09, 0.09, 4), '#ffffff', [x, 0.37 + h, z], [0, Math.PI / 4, 0]); }
    add(cone(0.06, 0.18), GREEN, [-0.02, 0.43, 0.13]);
    many(34, (i) => { const a = i * 2.4, r = 0.27 * Math.sqrt((i % 11) / 11); add(sphere(0.011, 6), '#ffffff', [Math.cos(a) * r, 0.42 + ((i * 0.37) % 0.34), Math.sin(a) * r * 0.9]); });
    add(sphere(0.35, 32), '#dff3fb', [0, 0.5, 0], [0, 0, 0], 1, 0.22);
  },
  floor_lamp: (add) => {
    add(lathe([[0.001, 0], [0.24, 0], [0.24, 0.03], [0.06, 0.07], [0.001, 0.07]]), DARK); add(tube(0.022, 0.026, 1.5), DARK, [0, 0.8, 0]); add(sphere(0.045, 14), BRASS, [0, 0.62, 0]);
    add(lathe([[0.34, 1.32], [0.2, 1.72], [0.19, 1.72], [0.33, 1.32]]), '#f3d08a'); for (const [r, y] of [[0.34, 1.32], [0.197, 1.72]] as const) add(ring(r, 0.012, 40), RED, [0, y, 0], LIE);
    round(24, 0.338, (x, z) => add(tube(0.006, 0.01, 0.07, 6), RED, [x, 1.28, z])); add(sphere(0.075, 16), '#fffbe6', [0, 1.42, 0]); add(tube(0.004, 0.004, 0.2, 6), BRASS, [0.1, 1.28, 0.05]); add(sphere(0.014, 8), BRASS, [0.1, 1.17, 0.05]);
  },
  mirror: (add) => {
    add(tube(0.4, 0.4, 0.03, 48), BRASS, [0, 0, 0.015], LIE); add(ring(0.4, 0.045, 48), BRASS, [0, 0, 0.035]); add(tube(0.36, 0.36, 0.01, 48), '#dcecf2', [0, 0, 0.036], LIE);
    for (const [x, w] of [[-0.12, 0.035], [-0.04, 0.09]] as const) add(box(w, 0.52, 0.002), '#ffffff', [x, 0.04, 0.044], [0, 0, -0.7], 1, 0.7);
    round(16, 0.45, (x, y, a) => add(leafShape(0.12, 0.05), i16(a), [x * 0.97, y * 0.97, 0.03], [0, 0, a - Math.PI / 2]));
  },
  radio: (add) => {
    add(box(1.0, 0.56, 0.34), WALNUT, [0, 0.31, 0]); add(tube(0.17, 0.17, 1.0, 28), WALNUT, [0, 0.58, 0], SIDE); add(box(1.03, 0.05, 0.38), DARK, [0, 0.025, 0]);
    add(box(0.52, 0.4, 0.012), '#e6d2a4', [-0.18, 0.33, 0.172]); many(7, (i) => add(box(0.014, 0.4, 0.02), DARK, [-0.4 + i * 0.073, 0.33, 0.18]));
    add(box(0.28, 0.14, 0.014), '#ffe9a8', [0.27, 0.46, 0.174]); many(6, (i) => add(box(0.006, i % 2 ? 0.04 : 0.07, 0.004), DARK, [0.17 + i * 0.04, 0.46, 0.183])); add(box(0.008, 0.12, 0.004), RED, [0.24, 0.46, 0.185]);
    for (const x of [0.18, 0.36]) { add(tube(0.055, 0.06, 0.05), CREAM, [x, 0.22, 0.2], LIE); add(box(0.008, 0.045, 0.01), DARK, [x, 0.235, 0.226]); }
  },
  paint_chest: (add) => {
    add(box(1.1, 0.5, 0.56), BLUE, [0, 0.33, 0]); add(box(1.18, 0.07, 0.64), '#3d6a8c', [0, 0.05, 0]);
    const lid = new THREE.CylinderGeometry(0.29, 0.29, 1.14, 28, 1, false, 0, Math.PI); add(lid, BLUE, [0, 0.58, 0], SIDE, [0.7, 1, 1]);
    for (const x of [-0.38, 0.38]) { add(box(0.05, 0.52, 0.575), IRON, [x, 0.33, 0]); add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 28, 1, false, 0, Math.PI), IRON, [x, 0.58, 0], SIDE, [0.72, 1, 1]); }
    add(box(0.12, 0.14, 0.02), BRASS, [0, 0.53, 0.29]); add(box(0.02, 0.05, 0.01), '#2a2019', [0, 0.51, 0.302]);
    for (const x of [-0.19, 0.19]) { round(7, 0.07, (a, b) => add(sphere(0.042, 12), '#e8788a', [x + a, 0.32 + b, 0.285], [0, 0, 0], [1, 1, 0.3])); add(sphere(0.04, 12), '#ffd166', [x, 0.32, 0.292], [0, 0, 0], [1, 1, 0.4]); for (const s of [-1, 1]) add(leafShape(0.14, 0.06), '#8fbf6a', [x + s * 0.03, 0.22, 0.283], [0, 0, s * 2.1]); }
  },
  stained_glass: (add) => {
    add(ring(0.42, 0.035, 48), DARK, [0, 0, 0.03]); const wedge = (r0: number, r1: number, a: number, b: number) => new THREE.RingGeometry(r0, r1, 14, 1, a, b - a), hue = ['#3f78c8', '#5fb0e0', '#3f78c8', '#7fd1c7'];
    many(12, (i) => add(wedge(0.27, 0.41, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2), hue[i % 4]!, [0, 0, 0.03])); many(6, (i) => add(wedge(0.12, 0.27, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2), i % 2 ? '#ffd166' : '#f08a5a', [0, 0, 0.03])); add(tube(0.12, 0.12, 0.006, 32), '#fff1c2', [0, 0, 0.03], LIE);
    many(12, (i) => { const a = (i / 12) * Math.PI * 2; add(box(0.14, 0.012, 0.014), '#3a3a40', [Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.034], [0, 0, a]); }); many(6, (i) => { const a = (i / 6) * Math.PI * 2; add(box(0.15, 0.012, 0.014), '#3a3a40', [Math.cos(a) * 0.195, Math.sin(a) * 0.195, 0.034], [0, 0, a]); });
    for (const r of [0.12, 0.27]) add(ring(r, 0.007, 40), '#3a3a40', [0, 0, 0.034]);
    // A gull across it, in white glass.
    for (const s of [-1, 1]) add(bent([[0, 0.02, 0.045], [s * 0.1, 0.09, 0.045], [s * 0.24, 0.05, 0.045]], 0.016), '#ffffff'); add(sphere(0.035, 14), '#ffffff', [0, 0.01, 0.045], [0, 0, 0], [1, 0.8, 0.5]);
  },
  hat_rack: (add) => {
    add(box(1.0, 0.16, 0.035), OAK, [0, 0, 0.02]); many(5, (i) => { const x = -0.4 + i * 0.2; add(tube(0.016, 0.02, 0.13), DARK, [x, 0, 0.1], [1.25, 0, 0]); add(sphere(0.032, 14), DARK, [x, 0.022, 0.165]); });
    add(sphere(0.12, 24), '#3f5f8a', [-0.4, 0.0, 0.17], [0, 0, 0], [1, 0.8, 0.75]); add(tube(0.13, 0.13, 0.03, 28), '#2f4a70', [-0.4, -0.06, 0.18], [0.2, 0, 0], [1, 1, 0.9]); add(box(0.15, 0.012, 0.09), '#24242c', [-0.4, -0.075, 0.27], [0.25, 0, 0]);
    add(box(0.09, 0.42, 0.03), RED, [0.18, -0.2, 0.14]); add(box(0.09, 0.3, 0.03), RED, [0.24, -0.14, 0.16]); for (const y of [-0.1, -0.22, -0.34]) add(box(0.092, 0.035, 0.034), CREAM, [0.18, y, 0.14]);
  },
  palm: (add) => {
    add(lathe([[0.001, 0], [0.2, 0], [0.27, 0.32], [0.3, 0.33], [0.3, 0.38], [0.25, 0.38], [0.001, 0.34]]), BLUE); round(12, 0.265, (x, z) => add(sphere(0.022, 8), CREAM, [x * 0.93, 0.2, z * 0.93]));
    many(9, (i) => add(lathe([[0.001, 0], [0.055 - i * 0.002, 0], [0.043, 0.09], [0.001, 0.09]]), i % 2 ? '#8f6b42' : '#7a5836', [Math.sin(i * 0.3) * 0.02, 0.35 + i * 0.075, 0]));
    many(11, (i) => { const a = i * 2.399, up = 0.32 - (i % 3) * 0.12, L = 0.62, p = (t: number): V3 => [Math.cos(a) * L * t, 1.02 + up * Math.sin(t * 2.2) - t * t * 0.32, Math.sin(a) * L * t]; add(bent([p(0), p(0.35), p(0.7), p(1)], 0.012), '#4f8a48');
      many(9, (k) => { const t = 0.2 + k * 0.09, q = p(t); for (const s of [-1, 1]) add(leafShape(0.24 * (1.15 - t * 0.6), 0.035), k % 2 ? '#5fa552' : '#6fb860', q, [1.95, -a + s * 1.0 + Math.PI / 2, 0]); }); });
  },
  globe: (add) => {
    add(lathe([[0.001, 0], [0.24, 0], [0.24, 0.035], [0.07, 0.07], [0.035, 0.18], [0.001, 0.18]]), WALNUT);
    const half = new THREE.TorusGeometry(0.39, 0.02, 10, 36, Math.PI); add(half, BRASS, [0, 0.58, 0], [0, 0, -Math.PI / 2 - 0.41]); add(sphere(0.35, 36), '#6fb0d6', [0, 0.58, 0]);
    // Land, more or less where it ought to be.
    const land = (la: number, lo: number, w: number, h: number, hex = '#8fbf6a') => { const y = Math.sin(la), r = Math.cos(la), g = new THREE.SphereGeometry(0.1, 14, 10); g.scale(w, h, 0.14); g.lookAt(new THREE.Vector3(r * Math.sin(lo), y, r * Math.cos(lo))); add(g, hex, [0.347 * r * Math.sin(lo), 0.58 + 0.347 * y, 0.347 * r * Math.cos(lo)]); };
    land(0.75, 0.25, 1.1, 0.7); land(0.95, 0.9, 1.9, 0.85); land(0.1, 0.35, 1.0, 1.5, '#d9c06a'); land(0.55, 1.35, 1.2, 0.9, '#b7c46a'); land(-0.45, 2.3, 1.0, 0.7, '#d9a95a'); land(0.8, -1.7, 1.6, 1.0); land(-0.25, -1.05, 0.9, 1.5); land(1.2, -0.7, 0.8, 0.6, '#ffffff'); land(1.52, 0, 1.0, 1.0, '#ffffff'); land(-1.5, 0, 1.6, 1.6, '#ffffff'); land(0.45, -2.6, 0.5, 0.4);
    add(ring(0.353, 0.004, 48), CREAM, [0, 0.58, 0], [Math.PI / 2 - 0.0, 0.41, 0]);
  },
  ship_wheel: (add) => {
    add(ring(0.32, 0.035, 44), DARK, [0, 0, 0.05]); add(ring(0.32, 0.012, 44), BRASS, [0, 0, 0.085]); add(tube(0.09, 0.09, 0.09, 28), DARK, [0, 0, 0.05], LIE); add(tube(0.055, 0.055, 0.1, 28), BRASS, [0, 0, 0.055], LIE);
    many(8, (i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 2, at = (r: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, 0.05], turn: V3 = [0, 0, a - Math.PI / 2]; add(tube(0.016, 0.02, 0.26), OAK, at(0.2), turn); add(lathe([[0.001, 0], [0.018, 0], [0.032, 0.06], [0.026, 0.12], [0.001, 0.14]]), i ? OAK : RED, at(0.34), turn); });
  },
  gramophone: (add) => {
    add(box(0.62, 0.22, 0.56), WALNUT, [0, 0.13, 0]); add(box(0.68, 0.04, 0.62), DARK, [0, 0.02, 0]); add(tube(0.235, 0.235, 0.02, 40), '#1f1c22', [0.02, 0.26, 0.03]); add(tube(0.075, 0.075, 0.024, 28), RED, [0.02, 0.261, 0.03]); for (const r of [0.12, 0.16, 0.2]) add(ring(r, 0.002, 40), '#54505c', [0.02, 0.272, 0.03], LIE);
    add(bent([[-0.02, 0.29, 0.1], [-0.16, 0.36, 0.0], [-0.24, 0.46, -0.16], [-0.2, 0.62, -0.22]], 0.022), BRASS);
    add(lathe([[0.03, 0], [0.05, 0.16], [0.11, 0.32], [0.24, 0.46], [0.36, 0.52], [0.355, 0.535], [0.23, 0.475], [0.1, 0.335], [0.04, 0.165], [0.02, 0]]), BRASS, [-0.2, 0.6, -0.22], [0.85, 0.35, 0]); 
    add(bent([[0.31, 0.14, 0], [0.42, 0.14, 0], [0.42, 0.05, 0.06]], 0.013), IRON); add(sphere(0.028, 12), DARK, [0.42, 0.05, 0.08]);
  },
  tall_clock: (add) => {
    add(box(0.52, 0.4, 0.36), WALNUT, [0, 0.24, 0]); add(box(0.58, 0.07, 0.42), DARK, [0, 0.035, 0]); add(box(0.38, 0.92, 0.28), WALNUT, [0, 0.88, 0]); add(box(0.28, 0.76, 0.012), '#2c1d16', [0, 0.88, 0.142]);
    add(box(0.012, 0.5, 0.01), BRASS, [0.02, 1.0, 0.152], [0, 0, 0.06]); add(tube(0.07, 0.07, 0.02, 28), BRASS, [0.035, 0.73, 0.158], LIE); for (const x of [-0.08, 0.09]) add(tube(0.022, 0.022, 0.13), '#e8c25a', [x, 1.05, 0.155]);
    add(box(0.52, 0.48, 0.36), WALNUT, [0, 1.56, 0]); add(tube(0.19, 0.19, 0.014, 40), CREAM, [0, 1.56, 0.182], LIE); add(ring(0.19, 0.014, 40), BRASS, [0, 1.56, 0.186]);
    many(12, (i) => { const a = (i / 12) * Math.PI * 2; add(box(0.01, i % 3 ? 0.02 : 0.036, 0.004), '#2a2019', [Math.sin(a) * 0.155, 1.56 + Math.cos(a) * 0.155, 0.192], [0, 0, -a]); }); add(box(0.014, 0.1, 0.005), '#2a2019', [0.034, 1.59, 0.196], [0, 0, -0.85]); add(box(0.01, 0.14, 0.005), '#2a2019', [-0.03, 1.62, 0.198], [0, 0, 0.45]);
    add(new THREE.CylinderGeometry(0.29, 0.29, 0.38, 32, 1, false, Math.PI / 2, Math.PI), DARK, [0, 1.79, 0], LIE, [1, 1, 0.55]); for (const x of [-0.24, 0, 0.24]) add(sphere(0.04, 14), BRASS, [x, x ? 1.84 : 1.98, 0.06]);
  },
  tea_set: (add) => {
    add(tube(0.56, 0.52, 0.03, 44), OAK, [0, 0.015, 0], [0, 0, 0], [1, 1, 0.72]); const pot = (hex: string) => { add(lathe([[0.001, 0], [0.11, 0], [0.19, 0.1], [0.19, 0.2], [0.1, 0.29], [0.001, 0.3]]), hex, [0, 0.03, -0.12]); };
    pot('#6f9fc8'); add(ring(0.194, 0.008, 40), CREAM, [0, 0.18, -0.12], LIE); add(sphere(0.03, 14), BRASS, [0, 0.35, -0.12]); add(bent([[0.17, 0.14, -0.12], [0.26, 0.2, -0.12], [0.31, 0.3, -0.12]], 0.024), '#6f9fc8'); add(bent([[-0.16, 0.26, -0.12], [-0.3, 0.27, -0.12], [-0.28, 0.12, -0.12], [-0.17, 0.12, -0.12]], 0.016), '#6f9fc8');
    many(7, (i) => { const a = Math.PI * (0.02 + i * 0.16), x = Math.cos(a) * 0.43, z = 0.02 + Math.sin(a) * 0.27, hex = i === 3 ? '#e8788a' : '#6f9fc8'; add(tube(0.085, 0.06, 0.012, 24), CREAM, [x, 0.038, z]); add(lathe([[0.001, 0], [0.032, 0], [0.058, 0.07], [0.052, 0.07], [0.028, 0.012], [0.001, 0.012]]), hex, [x, 0.045, z]); add(tube(0.047, 0.047, 0.004, 20), '#a8642c', [x, 0.103, z]); });
  },
  rocking_chair: (add) => {
    for (const s of [-1, 1]) { add(bent([[s * 0.27, 0.12, 0.44], [s * 0.27, 0.03, 0.2], [s * 0.27, 0.015, -0.04], [s * 0.27, 0.05, -0.3], [s * 0.27, 0.16, -0.52]], 0.022), DARK); add(tube(0.02, 0.022, 0.62), DARK, [s * 0.27, 0.34, 0.2]); add(tube(0.02, 0.024, 1.04), DARK, [s * 0.26, 0.57, -0.28], [-0.18, 0, 0]); add(box(0.06, 0.03, 0.52), DARK, [s * 0.27, 0.66, -0.03], [0.05, 0, 0]); }
    add(box(0.58, 0.045, 0.52), OAK, [0, 0.4, -0.02], [-0.08, 0, 0]); add(box(0.5, 0.07, 0.44), RED, [0, 0.45, 0], [-0.08, 0, 0]); many(5, (i) => add(tube(0.012, 0.012, 0.56), OAK, [-0.17 + i * 0.085, 0.72, -0.305], [-0.18, 0, 0])); add(box(0.56, 0.14, 0.035), DARK, [0, 1.05, -0.365], [-0.18, 0, 0]);
    add(box(0.4, 0.4, 0.05), '#8fae9c', [0.02, 0.68, -0.25], [-0.22, 0, 0.06]);
  },
  sea_map: (add) => {
    add(box(1.1, 0.78, 0.03), DARK, [0, 0, 0.015]); add(box(1.0, 0.68, 0.01), '#cfe2e4', [0, 0, 0.032]);
    const isle = (x: number, y: number, w: number, h: number, k: number) => { const s = new THREE.Shape(); many(14, (i, t) => { const a = t * Math.PI * 2, r = 1 + 0.24 * Math.sin(a * 3 + k) + 0.12 * Math.cos(a * 5 + k * 2), q: [number, number] = [Math.cos(a) * w * r, Math.sin(a) * h * r]; if (i) s.lineTo(...q); else s.moveTo(...q); }); add(new THREE.ShapeGeometry(s), PAPER, [x, y, 0.039]); };
    isle(-0.36, 0.2, 0.17, 0.13, 1); isle(0.36, -0.22, 0.15, 0.1, 2); isle(0.02, -0.02, 0.07, 0.05, 4); isle(0.2, 0.2, 0.05, 0.035, 5);
    many(26, (i) => add(box(0.018 + (i % 3) * 0.008, 0.012, 0.002), '#5f7f8c', [-0.46 + ((i * 0.377) % 0.92), -0.3 + ((i * 0.231) % 0.6), 0.038])); add(bent([[-0.2, 0.1, 0.042], [-0.05, 0.12, 0.042], [0.1, 0.06, 0.042], [0.24, -0.12, 0.042]], 0.004), RED);
    many(8, (i) => add(cone(0.014, i % 2 ? 0.07 : 0.12, 4), i % 2 ? '#8fb0b8' : RED, [-0.34 + Math.sin((i / 8) * Math.PI * 2) * 0.05, -0.2 + Math.cos((i / 8) * Math.PI * 2) * 0.05, 0.042], [0, 0, -(i / 8) * Math.PI * 2], [1, 1, 0.2]));
  },
  writing_desk: (add) => {
    legs(add, 0.5, 0.24, 0.62, WALNUT, 0.035); add(box(1.16, 0.05, 0.62), OAK, [0, 0.645, 0]); add(box(1.08, 0.12, 0.54), WALNUT, [0, 0.57, 0]); for (const x of [-0.34, 0, 0.34]) { add(box(0.3, 0.09, 0.012), OAK, [x, 0.57, 0.272]); add(sphere(0.016, 10), BRASS, [x, 0.57, 0.286]); }
    add(box(1.12, 0.3, 0.2), WALNUT, [0, 0.82, -0.2]); many(4, (c) => many(2, (r) => { add(box(0.24, 0.11, 0.012), OAK, [-0.405 + c * 0.27, 0.76 + r * 0.13, -0.094]); add(sphere(0.012, 8), BRASS, [-0.405 + c * 0.27, 0.76 + r * 0.13, -0.084]); }));
    add(box(0.44, 0.006, 0.28), '#4f7f6a', [0, 0.674, 0.1]); add(box(0.24, 0.004, 0.18), CREAM, [0.02, 0.68, 0.1], [0, 0.15, 0]); many(4, (i) => add(box(0.16, 0.002, 0.006), '#6f7f9c', [0.02, 0.684, 0.05 + i * 0.03], [0, 0.15, 0])); add(tube(0.035, 0.045, 0.06), '#25324a', [0.36, 0.7, 0.08]); add(leafShape(0.26, 0.05), '#ffffff', [0.36, 0.73, 0.08], [0.3, 0, -0.35]);
  },
  telescope: (add) => {
    for (const a of [0.5, 2.6, 4.7]) add(tube(0.018, 0.014, 0.62), WALNUT, [Math.cos(a) * 0.15, 0.28, Math.sin(a) * 0.15], [-Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5]); add(sphere(0.05, 16), BRASS, [0, 0.57, 0]);
    const t: V3 = [0, 0, -1.02], along = (d: number): V3 => [d * Math.sin(1.02), 0.64 + d * Math.cos(1.02), 0]; add(tube(0.07, 0.07, 0.5), BRASS, along(0.12), t); add(tube(0.082, 0.082, 0.05), DARK, along(0.36), t); add(tube(0.06, 0.06, 0.006), GLASS, along(0.386), t); add(tube(0.052, 0.052, 0.26), DARK, along(-0.22), t); add(tube(0.036, 0.036, 0.16), BRASS, along(-0.4), t); add(tube(0.048, 0.04, 0.04), '#2a2019', along(-0.49), t);
  },
  piano: (add) => {
    add(box(1.4, 0.62, 0.34), WALNUT, [0, 0.42, -0.1]); add(box(1.4, 0.5, 0.26), WALNUT, [0, 0.92, -0.14]); add(box(1.48, 0.045, 0.34), DARK, [0, 1.19, -0.13]); add(box(1.42, 0.09, 0.56), DARK, [0, 0.05, 0]);
    add(box(1.4, 0.07, 0.32), WALNUT, [0, 0.66, 0.2]); for (const s of [-1, 1]) { add(box(0.06, 0.16, 0.32), WALNUT, [s * 0.67, 0.75, 0.2]); add(lathe([[0.001, 0], [0.05, 0], [0.032, 0.12], [0.05, 0.34], [0.034, 0.56], [0.001, 0.56]]), DARK, [s * 0.64, 0.08, 0.3]); }
    many(28, (i) => add(box(0.042, 0.03, 0.2), '#fffdf4', [-0.6 + i * 0.0446, 0.71, 0.24])); many(28, (i) => { if (![2, 6].includes(i % 7) && i < 27) add(box(0.024, 0.026, 0.12), '#1c181c', [-0.578 + i * 0.0446, 0.735, 0.2]); });
    add(box(0.5, 0.26, 0.02), DARK, [0, 0.94, 0.05], [-0.18, 0, 0]); for (const s of [-1, 1]) add(box(0.2, 0.24, 0.006), CREAM, [s * 0.105, 0.95, 0.068], [-0.18, s * 0.06, 0]); many(8, (i) => add(box(0.15, 0.004, 0.004), '#4a4652', [i % 2 ? 0.105 : -0.105, 0.87 + Math.floor(i / 2) * 0.045, 0.085 - Math.floor(i / 2) * 0.008]));
    for (const s of [-1, 1]) { add(bent([[s * 0.52, 0.98, 0], [s * 0.52, 0.96, 0.1], [s * 0.52, 1.03, 0.12]], 0.009), BRASS); add(tube(0.018, 0.018, 0.1), CREAM, [s * 0.52, 1.09, 0.12]); add(sphere(0.015, 10), '#ffc24a', [s * 0.52, 1.155, 0.12], [0, 0, 0], [0.8, 1.5, 0.8]); }
    for (const x of [-0.06, 0.06]) add(box(0.04, 0.012, 0.12), BRASS, [x, 0.12, 0.3]);
  },
};
function i16(a: number): string { return Math.round((a / Math.PI) * 8) % 2 ? BRASS : '#c08f2c'; }
/** How big a piece is in the room (m, along its longest side): the rest of what stands there is a hand's work, and small. */
export const ROOMY: Readonly<Record<string, number>> = { floor_lamp: 1.7, paint_chest: 1.05, palm: 1.5, tall_clock: 2.05, rocking_chair: 1.1, writing_desk: 1.15, piano: 1.4, mirror: 0.75, stained_glass: 0.8, hat_rack: 0.8, ship_wheel: 0.8, sea_map: 0.95, radio: 0.44, gramophone: 0.55, globe: 0.46, telescope: 0.55, tea_set: 0.5, snow_globe: 0.32 };
