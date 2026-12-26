import * as THREE from 'three';
import { bent, box, cone, lathe, ring, sphere, tube, type V3 } from './propkit';
import { many, type Prop } from './craftmodels';

/** Town life: what comes from the Skerries: things to make, things you are given, and what is held up in the lessons there (story/life/a-skerries.txt). */
const WOOD = '#c39a62', DARK = '#8a5f3c', IRON = '#59616b', BRASS = '#d9a93a', PAPER = '#f7efdc', RED = '#c8402f', SEA = '#4f93bd', NIGHT = '#26365a', STAR = '#fff2b8', GLASS = '#d8f0ee';
const LIE: V3 = [Math.PI / 2, 0, 0];
/** The Plough as it stands in the sky, and the one star it points at (x, y). */
const PLOUGH: [number, number][] = [[-0.62, 0.1], [-0.4, 0.2], [-0.24, 0.14], [-0.06, 0.06], [-0.02, -0.14], [0.27, -0.15], [0.3, 0.06]];
const POLE: [number, number] = [0.42, 0.62];
const line = (a: readonly [number, number], b: readonly [number, number], z: number, r = 0.006) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return { geo: tube(r, r, Math.hypot(dx, dy)), at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z] as V3, turn: [0, 0, Math.atan2(dy, dx) - Math.PI / 2] as V3 }; };

export const SEAWARD: Record<string, Prop> = {
  // ---- Lessons.
  tideglobe: (add) => {
    add(sphere(0.36, 34), '#6aa86a', [-0.2, 0.5, 0]); add(sphere(0.2, 24), '#d8c48a', [-0.12, 0.6, 0.2], [0, 0, 0], [1, 0.7, 0.8]);
    add(sphere(0.4, 38), SEA, [-0.2, 0.5, 0], [0, 0, 0], [1.42, 0.98, 0.98], 0.45);
    add(sphere(0.13, 26), '#e9e6da', [0.86, 0.5, 0]); for (const [x, y, r] of [[0.79, 0.55, 0.03], [0.82, 0.45, 0.022], [0.85, 0.6, 0.02]] as const) add(sphere(r, 12), '#c9c5b6', [x, y, 0.1], [0, 0, 0], [1, 1, 0.4]);
    for (const y of [0.42, 0.5, 0.58]) { add(tube(0.006, 0.006, 0.18), '#f4eccf', [0.56, y, 0], [0, 0, Math.PI / 2]); add(cone(0.02, 0.05), '#f4eccf', [0.45, y, 0], [0, 0, Math.PI / 2]); }
    add(tube(0.01, 0.01, 1.2), IRON, [-0.2, 0.5, 0], [0, 0, 0.41]);
  },
  // Two lamps on their posts, one over the other, and the boat on the line.
  leadmarks: (add) => {
    add(box(1.5, 0.04, 0.9), SEA, [0, 0, 0], [0, 0, 0], 1, 0.8);
    add(sphere(0.24, 20), '#7f878d', [0, 0.02, -0.36], [0, 0, 0], [1.3, 0.4, 0.5]); add(sphere(0.2, 20), '#8f979c', [0, 0.02, -0.12], [0, 0, 0], [1, 0.35, 0.5]);
    for (const [z, h] of [[-0.36, 0.92], [-0.12, 0.52]] as const) { add(tube(0.022, 0.03, h), '#f7efdc', [0, h / 2, z]); add(tube(0.024, 0.027, 0.12), RED, [0, h * 0.55, z]); add(box(0.13, 0.13, 0.1), IRON, [0, h + 0.05, z]); add(sphere(0.05, 16), '#ffd86a', [0, h + 0.05, z + 0.05]); add(cone(0.1, 0.07), RED, [0, h + 0.15, z]); }
    many(6, (i) => add(sphere(0.012, 8), '#fff2b8', [0, 0.04, 0.0 + i * 0.05]));
    add(sphere(0.1, 18), DARK, [0, 0.06, 0.36], [0, 0, 0], [0.7, 0.5, 1.5]); add(box(0.08, 0.02, 0.2), WOOD, [0, 0.11, 0.36]); add(tube(0.008, 0.008, 0.26), DARK, [0, 0.22, 0.34]); add(cone(0.09, 0.2), PAPER, [0.01, 0.25, 0.33], [0, 0, 0], [0.9, 1, 0.12]);
    for (const [x, z] of [[-0.5, 0.18], [0.46, 0.12], [-0.42, -0.2], [0.55, 0.36]] as const) add(sphere(0.1, 14), '#6f777d', [x, 0.02, z], [0, 0, 0], [1.2, 0.7, 0.9]);
  },
  // Rings cut like stairs, each a little steeper than the last, and a flame behind them.
  lens: (add) => {
    add(sphere(0.17, 26), '#f4fffc', [0, 0.62, 0.05], [0, 0, 0], [1, 1, 0.45], 0.75);
    many(5, (i) => { const r = 0.23 + i * 0.075; add(lathe([[r - 0.032, -0.03], [r + 0.03, -0.03], [r + 0.03, 0.0], [r - 0.02, 0.05 - i * 0.004], [r - 0.032, 0.02]]), i % 2 ? GLASS : '#bfe2e2', [0, 0.62, 0], LIE, 1, 0.72); });
    add(ring(0.585, 0.024, 44), BRASS, [0, 0.62, 0]); add(tube(0.03, 0.05, 0.12), BRASS, [0, 0.03, 0]); add(box(0.46, 0.04, 0.24), DARK, [0, -0.03, 0]);
    add(tube(0.04, 0.045, 0.16), '#f5eccf', [0, 0.45, -0.32]); add(lathe([[0.001, 0], [0.026, 0.03], [0.02, 0.07], [0.001, 0.13]]), '#ffc64a', [0, 0.54, -0.32]); add(tube(0.01, 0.01, 0.4), IRON, [0, 0.18, -0.32]);
    for (const y of [0.34, 0.62, 0.9]) add(tube(0.007, 0.007, 0.34), '#ffe9a0', [0, y, 0.3], LIE);
  },
  // Its page in the book of lights: two short ones, and a long dark.
  flashes: (add) => {
    add(box(1.4, 0.62, 0.03), NIGHT, [0, 0.42, 0]); add(box(1.46, 0.68, 0.02), WOOD, [0, 0.42, -0.02]);
    many(2, (i) => { add(sphere(0.075, 18), '#ffe07a', [-0.5 + i * 0.24, 0.5, 0.03], [0, 0, 0], [1, 1, 0.4]); many(8, (k) => { const a = (k / 8) * Math.PI * 2; add(tube(0.006, 0.006, 0.05), '#ffe07a', [-0.5 + i * 0.24 + Math.cos(a) * 0.115, 0.5 + Math.sin(a) * 0.115, 0.03], [0, 0, a - Math.PI / 2]); }); });
    many(9, (i) => add(sphere(0.018, 10), '#8fa3cf', [-0.08 + i * 0.085, 0.5, 0.025], [0, 0, 0], [1, 1, 0.4])); add(tube(0.006, 0.006, 1.24), '#8fa3cf', [0, 0.26, 0.02], [0, 0, Math.PI / 2]); many(12, (i) => add(box(0.008, 0.05, 0.008), '#8fa3cf', [-0.6 + i * 0.109, 0.26, 0.022]));
  },
  plough: (add) => {
    add(box(1.62, 1.3, 0.03), NIGHT, [0, 0.16, -0.03]); add(box(1.7, 1.38, 0.02), WOOD, [0, 0.16, -0.05]);
    PLOUGH.forEach(([x, y]) => add(sphere(0.036, 16), STAR, [x, y, 0.01])); add(sphere(0.05, 18), '#ffd86a', [POLE[0], POLE[1], 0.01]);
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] as const) { const q = line(PLOUGH[a]!, PLOUGH[b]!, 0); add(q.geo, '#9fb4e0', q.at, q.turn); }
    many(6, (i) => { const t = (i + 1) / 7; add(sphere(0.011, 8), '#ffd86a', [PLOUGH[6]![0] + (POLE[0] - PLOUGH[6]![0]) * t, PLOUGH[6]![1] + (POLE[1] - PLOUGH[6]![1]) * t, 0]); });
    many(14, (i) => add(sphere(0.009, 6), '#c8d4f0', [-0.74 + ((i * 37) % 100) / 68, -0.38 + ((i * 53) % 100) / 92, -0.005]));
  },
  // From the star to the window: a string of light, and what was going on when it set off.
  lightway: (add) => {
    add(box(1.7, 0.05, 0.34), DARK, [0, 0, 0]);
    add(sphere(0.12, 22), '#ffd86a', [-0.72, 0.5, 0]); many(8, (i) => { const a = (i / 8) * Math.PI * 2; add(cone(0.03, 0.09), '#ffe9a0', [-0.72 + Math.cos(a) * 0.17, 0.5 + Math.sin(a) * 0.17, 0], [0, 0, a - Math.PI / 2]); });
    many(20, (i) => { const t = i / 19; add(sphere(0.015, 8), i % 5 ? '#fff2b8' : '#ffc64a', [-0.52 + t * 1.04, 0.5 - t * 0.1 + Math.sin(t * Math.PI * 4) * 0.03, 0]); });
    add(box(0.3, 0.36, 0.2), '#d98f5e', [0.68, 0.2, 0]); add(box(0.4, 0.05, 0.28), RED, [0.68, 0.41, 0], [0, 0, 0.0]); add(box(0.02, 0.13, 0.11), '#ffe9a0', [0.525, 0.24, 0]);
    // (A ship with square sails: that is how long ago.)
    add(sphere(0.1, 16), DARK, [-0.12, 0.09, 0.02], [0, 0, 0], [1.6, 0.5, 0.6]); for (const x of [-0.2, -0.04]) { add(tube(0.007, 0.007, 0.24), DARK, [x, 0.22, 0.02]); add(box(0.11, 0.1, 0.02), PAPER, [x, 0.24, 0.02]); }
  },

  // ---- Things to make, and things you are given.
  tide_table: (add) => {
    add(box(0.7, 0.9, 0.04), DARK, [0, 0.45, 0]); add(box(0.62, 0.8, 0.02), PAPER, [0, 0.43, 0.03]); add(box(0.22, 0.07, 0.05), BRASS, [0, 0.88, 0.03]);
    many(7, (r) => { add(box(0.5, 0.006, 0.006), '#b9a88a', [0, 0.14 + r * 0.095, 0.042]); if (r < 6) { add(box(0.09, 0.02, 0.006), NIGHT, [-0.18, 0.18 + r * 0.095, 0.043]); add(box(0.09, 0.02, 0.006), NIGHT, [-0.03, 0.18 + r * 0.095, 0.043]); add(sphere(0.024, 12), r % 2 ? SEA : '#e2c58a', [0.14, 0.186 + r * 0.095, 0.042], [0, 0, 0], [1, 1, 0.3]); add(box(0.05 + (r % 3) * 0.02, 0.016, 0.006), RED, [0.23, 0.18 + r * 0.095, 0.043]); } });
    add(box(0.5, 0.04, 0.006), SEA, [0, 0.77, 0.043]);
  },
  tide_clock: (add) => {
    add(lathe([[0.001, 0], [0.46, 0], [0.48, 0.04], [0.46, 0.09], [0.4, 0.09], [0.39, 0.05], [0.001, 0.05]]), DARK, [0, 0, 0], LIE); add(tube(0.39, 0.39, 0.02), PAPER, [0, 0, 0.05], LIE);
    add(sphere(0.38, 30), SEA, [0, -0.02, 0.055], [0, 0, 0], [1, 0.5, 0.03], 0.8); add(sphere(0.055, 18), '#fff2b8', [0, 0.3, 0.065], [0, 0, 0], [1, 1, 0.4]); add(sphere(0.045, 16), PAPER, [0.022, 0.31, 0.078], [0, 0, 0], [1, 1, 0.4]); add(sphere(0.05, 16), '#e2c58a', [0, -0.3, 0.065], [0, 0, 0], [1.4, 0.6, 0.4]);
    many(12, (i) => { const a = (i / 12) * Math.PI * 2; add(box(0.012, i % 6 ? 0.035 : 0.06, 0.01), NIGHT, [Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0.067], [0, 0, -a]); });
    add(box(0.024, 0.27, 0.012), RED, [0.075, 0.105, 0.09], [0, 0, -0.62]); add(sphere(0.03, 16), BRASS, [0, 0, 0.09]);
  },
  storm_lantern: (add) => {
    add(tube(0.2, 0.23, 0.09), IRON, [0, 0.05, 0]); add(tube(0.15, 0.18, 0.1), BRASS, [0, 0.14, 0]);
    many(5, (i) => add(ring(0.165 + Math.sin(((i + 0.5) / 5) * Math.PI) * 0.045, 0.03, 34), GLASS, [0, 0.25 + i * 0.065, 0], LIE, 1, 0.55));
    add(lathe([[0.001, 0], [0.035, 0.04], [0.026, 0.1], [0.001, 0.18]]), '#ffc64a', [0, 0.24, 0]); add(tube(0.12, 0.17, 0.08), BRASS, [0, 0.6, 0]); add(cone(0.15, 0.13), IRON, [0, 0.7, 0]);
    for (const s of [-1, 1]) add(tube(0.012, 0.012, 0.5), IRON, [s * 0.22, 0.36, 0]); add(bent([[-0.22, 0.6, 0], [-0.18, 0.84, 0], [0, 0.95, 0], [0.18, 0.84, 0], [0.22, 0.6, 0]], 0.012), IRON);
  },
  lens_ring: (add) => {
    many(6, (i) => add(ring(0.28 + Math.cos((i - 2.5) * 0.36) * 0.12, i === 2 || i === 3 ? 0.04 : 0.028, 44), i % 2 ? GLASS : '#c4e6e4', [0, 0.14 + i * 0.075, 0], LIE, 1, 0.62));
    many(4, (i) => { const a = (i / 4) * Math.PI * 2 + 0.4; add(bent([[Math.cos(a) * 0.36, 0.06, Math.sin(a) * 0.36], [Math.cos(a) * 0.43, 0.33, Math.sin(a) * 0.43], [Math.cos(a) * 0.36, 0.58, Math.sin(a) * 0.36]], 0.012), BRASS); });
    add(tube(0.4, 0.42, 0.05), BRASS, [0, 0.03, 0]); add(tube(0.06, 0.065, 0.2), '#f5eccf', [0, 0.15, 0]); add(lathe([[0.001, 0], [0.032, 0.035], [0.024, 0.09], [0.001, 0.16]]), '#ffc64a', [0, 0.26, 0]);
  },
  star_map: (add) => {
    add(box(1.0, 0.8, 0.02), NIGHT, [0, 0, 0]); for (const s of [-1, 1]) add(tube(0.028, 0.028, 1.12), DARK, [0, s * 0.41, 0], [0, 0, Math.PI / 2]);
    PLOUGH.forEach(([x, y]) => add(sphere(0.022, 12), STAR, [x * 0.62 - 0.08, y * 0.62 - 0.12, 0.014], [0, 0, 0], [1, 1, 0.5]));
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] as const) { const f = (q: readonly [number, number]): [number, number] => [q[0] * 0.62 - 0.08, q[1] * 0.62 - 0.12], q = line(f(PLOUGH[a]!), f(PLOUGH[b]!), 0.012, 0.004); add(q.geo, '#9fb4e0', q.at, q.turn); }
    add(sphere(0.032, 14), '#ffd86a', [0.2, 0.27, 0.014], [0, 0, 0], [1, 1, 0.5]); for (const r of [0.1, 0.19]) add(ring(r, 0.003, 40), '#5f77b0', [0.2, 0.2, 0.011], [0, 0, 0], [1, 0.6, 1]);
    many(16, (i) => add(sphere(0.007, 6), '#c8d4f0', [-0.45 + ((i * 37) % 100) / 111, -0.34 + ((i * 53) % 100) / 147, 0.012]));
  },
  planisphere: (add) => {
    add(tube(0.44, 0.44, 0.02), PAPER, [0, 0.46, 0], LIE); add(ring(0.43, 0.014, 50), BRASS, [0, 0.46, 0.012]); add(tube(0.36, 0.36, 0.02), NIGHT, [0, 0.46, 0.018], LIE);
    many(24, (i) => { const a = (i / 24) * Math.PI * 2; add(box(0.008, i % 2 ? 0.02 : 0.036, 0.006), '#8a6239', [Math.cos(a) * 0.4, 0.46 + Math.sin(a) * 0.4, 0.013], [0, 0, a - Math.PI / 2]); });
    many(26, (i) => { const a = i * 2.4, r = Math.sqrt((i + 1) / 27) * 0.33; add(sphere(i % 6 ? 0.008 : 0.016, 8), i % 6 ? '#dfe6fa' : STAR, [Math.cos(a) * r, 0.46 + Math.sin(a) * r, 0.032]); });
    add(ring(0.24, 0.012, 40), BRASS, [0, 0.38, 0.034], [0, 0, 0], [1, 0.82, 1]); add(sphere(0.022, 14), BRASS, [0, 0.46, 0.04]); add(box(0.5, 0.05, 0.24), WOOD, [0, 0.0, 0]);
  },
  souwester: (add) => {
    add(lathe([[0.001, 0.36], [0.12, 0.35], [0.23, 0.28], [0.28, 0.14], [0.29, 0.02], [0.27, 0.02], [0.25, 0.14], [0.2, 0.25], [0.001, 0.32]]), '#e8b52f', [0, 0.14, 0], [0, 0, 0], [1, 0.72, 1]);
    add(lathe([[0.27, 0.02], [0.4, -0.03], [0.42, -0.02], [0.3, 0.06]]), '#e8b52f', [0, 0.14, 0.02], [0, 0, 0], [1, 1, 1.0]); add(sphere(0.3, 24), '#d9a326', [0, 0.1, -0.32], [0.5, 0, 0], [0.95, 0.12, 0.85]);
    many(4, (i) => { const a = i * Math.PI / 2 + 0.78; add(bent([[Math.cos(a) * 0.05, 0.402, Math.sin(a) * 0.05], [Math.cos(a) * 0.23, 0.342, Math.sin(a) * 0.23], [Math.cos(a) * 0.292, 0.183, Math.sin(a) * 0.292]], 0.006), '#b9861c'); });
    add(bent([[-0.28, 0.14, 0], [-0.3, 0.0, 0.12], [-0.22, -0.02, 0.28]], 0.012), '#f2e3c8'); add(bent([[0.28, 0.14, 0], [0.32, 0.0, 0.1], [0.3, -0.02, 0.26]], 0.012), '#f2e3c8');
  },
  spare_lens: (add) => {
    add(sphere(0.32, 34), GLASS, [0, 0.5, 0], [0, 0, 0], [1, 1, 0.3], 0.55); add(ring(0.325, 0.028, 44), BRASS, [0, 0.5, 0]); for (const r of [0.2, 0.27]) add(ring(r, 0.007, 40), '#a9d2d2', [0, 0.5, 0.085], [0, 0, 0], 1, 0.8);
    add(bent([[-0.33, 0.5, 0], [-0.3, 0.2, 0], [0, 0.1, 0], [0.3, 0.2, 0], [0.33, 0.5, 0]], 0.018), BRASS); add(tube(0.03, 0.04, 0.1), BRASS, [0, 0.07, 0]); add(lathe([[0.001, 0], [0.2, 0], [0.19, 0.03], [0.001, 0.05]]), DARK);
  },
  hand_bell: (add) => {
    add(lathe([[0.001, 0.36], [0.1, 0.35], [0.15, 0.27], [0.18, 0.12], [0.27, 0.02], [0.28, 0], [0.24, 0], [0.15, 0.12], [0.12, 0.27], [0.001, 0.31]]), BRASS, [0, 0.04, 0]); add(ring(0.262, 0.014, 40), '#b9861c', [0, 0.065, 0], LIE); add(ring(0.165, 0.008, 36), '#b9861c', [0, 0.24, 0], LIE);
    add(sphere(0.055, 16), IRON, [0.03, 0.05, 0.02]); add(lathe([[0.001, 0], [0.035, 0], [0.05, 0.1], [0.035, 0.2], [0.05, 0.27], [0.001, 0.31]]), DARK, [0, 0.4, 0]); add(ring(0.045, 0.02, 20), '#4a78a8', [0, 0.46, 0], LIE); add(box(0.05, 0.16, 0.01), '#4a78a8', [0.06, 0.4, 0.03], [0, 0, 0.3]);
  },
  star_picture: (add) => {
    add(box(1.02, 0.76, 0.03), WOOD, [0, 0, -0.01]); add(box(0.92, 0.66, 0.02), '#2f4574', [0, 0, 0.012]);
    many(34, (i) => add(sphere(0.012 + (i % 4) * 0.004, 8), ['#fff2b8', '#ffd0a0', '#ffffff', '#ffb0a0'][(i * 5) % 4]!, [-0.42 + ((i * 41) % 100) / 119, -0.1 + ((i * 67) % 100) / 250, 0.024], [0, 0, 0], [1, 1, 0.5]));
    // (Five hands along the bottom, and Olle.)
    ['#d9786a', '#7fb0d8', '#e2b44a', '#8fb86a', '#b08fd0'].forEach((hex, i) => { const x = -0.34 + i * 0.17, k = 0.8 + (i % 3) * 0.14; add(sphere(0.036 * k, 14), hex, [x, -0.24, 0.024], [0, 0, 0], [1, 1.1, 0.3]); many(5, (f) => { const a = Math.PI * (0.12 + f * 0.19); add(sphere(0.011 * k, 8), hex, [x + Math.cos(a) * 0.056 * k, -0.24 + Math.sin(a) * 0.066 * k, 0.026], [0, 0, a - Math.PI / 2], [1, 2.2, 0.4]); }); });
    add(sphere(0.07, 16), '#c9c5d6', [0.3, 0.2, 0.024], [0, 0, 0.3], [1.7, 0.8, 0.2]); add(sphere(0.05, 14), '#c9c5d6', [0.22, 0.24, 0.026], [0, 0, 0], [1.2, 0.9, 0.2]);
  },
};
