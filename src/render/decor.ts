import * as THREE from 'three';
import decor from '../data/decor.json';
import town from '../data/town.json';
import fogpoint from '../data/regions/fogpoint.json';
import { regionAt } from '../sim/level';
import dressingData from '../data/dressing.json';
import { bakeParts, recolorTints, type Tint } from './bake';
import type { Assets } from './assets';
import type { Kit } from './kit';

/**
 * Graphics PR 10: each district's dressing (decor.json, placed and checked by tools/decor.py), kerbs along the
 * path edges, and the lamps' glow (a halo on each lamp head and a pool of light on the ground under it).
 * Render only: nothing here has a collider and the sim never reads it.
 *
 * Every kind is built once from primitives, baked to one vertex-coloured geometry, and drawn as one instanced mesh
 * (plus one instanced outline), so the whole set is about 70 draw calls.
 */
type Item = [string, number, number, number, number, number];
type Part = (g: THREE.Group) => void;

const items = decor.items as Item[];
const kerbs = decor.kerbs as [number, number, number][];

// ---- tiny builders (y is up from the ground)
let target: THREE.Group;
let kitRef: Kit;
const add = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, kitRef.variant(hex));
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  target.add(m);
  return m;
};
const box = (w: number, h: number, d: number, hex: string, x = 0, y = h / 2, z = 0, ry = 0, rx = 0, rz = 0) => add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
const cyl = (rt: number, rb: number, h: number, hex: string, x = 0, y = h / 2, z = 0, seg = 10, rx = 0, rz = 0) => add(new THREE.CylinderGeometry(rt, rb, h, seg), hex, x, y, z, rx, 0, rz);
const ball = (r: number, hex: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, detail = 1) => {
  const m = add(new THREE.IcosahedronGeometry(r, detail), hex, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
const cone = (r: number, h: number, hex: string, x = 0, y = h / 2, z = 0, seg = 8, rx = 0, rz = 0) => add(new THREE.ConeGeometry(r, h, seg), hex, x, y, z, rx, 0, rz);
const rock = (r: number, hex: string, x: number, y: number, z: number, sy = 0.65) => {
  const m = add(new THREE.DodecahedronGeometry(r, 0), hex, x, y, z, 0.3, x * 7 + z * 3, 0.2);
  m.scale.set(1, sy, 0.9);
  return m;
};
/** Tiny, countless ground clutter: an outline would double its draw calls for no visible line. */
const NO_OUTLINE = new Set(['sand', 'shells', 'dune_grass', 'thrift', 'heather', 'stones', 'wildflowers']);
const FLOWERS = ['#f28fa5', '#ffd166', '#fff6e6', '#b9a3e6', '#ff9f68', '#e05a6a'];
const CLOTHES = ['#d9506a', '#5aa0d9', '#fff6e6', '#ffd166', '#7cc27a'];

const KINDS: Record<string, Part> = {
  hay_bale: () => {
    cyl(0.45, 0.45, 1.1, '#e8c25a', 0, 0.45, 0, 12, 0, Math.PI / 2);
    for (const x of [-0.3, 0.3]) cyl(0.46, 0.46, 0.05, '#c99a3a', x, 0.45, 0, 12, 0, Math.PI / 2);
  },
  wattle: () => {
    for (const x of [-1.1, 0, 1.1]) cyl(0.06, 0.07, 1.05, '#7a5636', x);
    for (let i = 0; i < 4; i++) box(2.3, 0.12, 0.07, i % 2 ? '#a8784e' : '#8f6640', 0, 0.22 + i * 0.2, i % 2 ? 0.03 : -0.03);
  },
  beehive: () => {
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]] as const) box(0.06, 0.3, 0.06, '#7a5636', x, 0.15, z);
    box(0.6, 0.08, 0.6, '#8a5c3a', 0, 0.34);
    box(0.52, 0.26, 0.52, '#f3e3b0', 0, 0.51);
    box(0.52, 0.26, 0.52, '#e8b84a', 0, 0.78);
    box(0.66, 0.08, 0.66, '#b03a30', 0, 0.95);
  },
  apple_tree: () => {
    cyl(0.1, 0.15, 1.5, '#7a5636');
    ball(0.95, '#6fae4f', 0, 2.05, 0, 1, 0.85, 1);
    ball(0.6, '#7cc27a', 0.5, 2.4, 0.2);
    for (const [x, y, z] of [[0.7, 1.9, 0.5], [-0.6, 2.0, 0.6], [0.2, 1.7, -0.85], [-0.75, 2.3, -0.3], [0.4, 2.6, 0.6]] as const) ball(0.09, '#e0443a', x, y, z, 1, 1, 1, 0);
  },
  boulder: () => { rock(0.75, '#9a9a92', 0, 0.3, 0); rock(0.35, '#a8a8a0', 0.6, 0.15, 0.3); },
  stones: () => { rock(0.3, '#9a9a92', 0, 0.12, 0); rock(0.22, '#a8a8a0', 0.28, 0.08, 0.15); rock(0.18, '#8a8a84', -0.2, 0.07, 0.22); },
  drystone: () => {
    box(2.25, 0.55, 0.5, '#a8a49a', 0, 0.275);
    for (let i = 0; i < 5; i++) rock(0.2, i % 2 ? '#b8b4aa' : '#96928a', -0.9 + i * 0.45, 0.62, (i % 2) * 0.06 - 0.03, 0.6);
  },
  cart: () => {
    box(1.6, 0.12, 1.0, '#a8784e', 0, 0.6);
    for (const z of [-0.5, 0.5]) box(1.6, 0.3, 0.06, '#8f6640', 0, 0.8, z);
    box(0.06, 0.3, 1.0, '#8f6640', -0.8, 0.8);
    for (const z of [-0.58, 0.58]) cyl(0.38, 0.38, 0.08, '#6a4a2e', 0.1, 0.38, z, 12, Math.PI / 2);
    for (const z of [-0.35, 0.35]) box(1.4, 0.06, 0.06, '#8f6640', 1.4, 0.45, z, 0, 0, -0.25);
    cyl(0.4, 0.4, 0.7, '#e8c25a', 0.1, 0.95, 0, 10, 0, Math.PI / 2);
  },
  washing_line: () => {
    for (const x of [-1.5, 1.5]) cyl(0.05, 0.06, 2.0, '#8a6a4a', x);
    box(3.0, 0.02, 0.02, '#e8e0d0', 0, 1.88);
    for (let i = 0; i < 5; i++) box(0.38, 0.5 + (i % 2) * 0.2, 0.03, CLOTHES[i % CLOTHES.length]!, -1.1 + i * 0.55, 1.6 - (i % 2) * 0.1);
  },
  ski_rack: () => {
    for (const x of [-0.7, 0.7]) box(0.08, 1.2, 0.08, '#7a5636', x, 0.6);
    box(1.5, 0.08, 0.1, '#8f6640', 0, 1.1);
    for (let i = 0; i < 4; i++) box(0.1, 1.7, 0.04, ['#d9506a', '#5aa0d9', '#ffd166', '#7cc27a'][i]!, -0.45 + i * 0.3, 0.85, 0.08, 0, -0.08);
  },
  rock: () => { rock(0.9, '#8e9094', 0, 0.35, 0, 0.7); rock(0.45, '#a0a2a6', -0.7, 0.2, 0.4); },
  cairn: () => { for (let i = 0; i < 4; i++) rock(0.42 - i * 0.08, i % 2 ? '#b0b2b6' : '#8e9094', (i % 2) * 0.05, 0.15 + i * 0.26, 0, 0.55); },
  thrift: () => {
    ball(0.3, '#6a9a5a', 0, 0.08, 0, 1, 0.35, 1, 0);
    for (let i = 0; i < 5; i++) { const a = i * 1.3; ball(0.08, i % 2 ? '#f28fa5' : '#e86a90', Math.cos(a) * 0.18, 0.2 + (i % 3) * 0.04, Math.sin(a) * 0.18, 1, 1, 1, 0); }
  },
  rope_post: () => { box(0.12, 0.95, 0.12, '#8a6a4a'); box(0.04, 0.04, 3.0, '#d8c8a0', 0, 0.78, 1.5); },
  telescope: () => {
    for (const a of [0, 2.1, 4.2]) box(0.04, 1.2, 0.04, '#5a4a3a', Math.cos(a) * 0.2, 0.58, Math.sin(a) * 0.2, 0, Math.sin(a) * 0.18, -Math.cos(a) * 0.18);
    cyl(0.07, 0.1, 0.8, '#c9a24a', 0, 1.25, 0, 10, 0, Math.PI / 2 - 0.25);
  },
  bent_pine: () => {
    cyl(0.1, 0.16, 1.6, '#6a4a2e', 0.15, 0.78, 0, 8, 0, -0.2);
    cone(0.9, 1.4, '#3f7a4a', 0.5, 1.9, 0, 8, 0, -0.35);
    cone(0.65, 1.1, '#4a8a54', 0.75, 2.6, 0, 8, 0, -0.45);
  },
  gull_nest: () => {
    add(new THREE.TorusGeometry(0.22, 0.08, 6, 10), '#8a6a4a', 0, 0.08, 0, Math.PI / 2);
    ball(0.16, '#fafafa', 0, 0.22, 0, 1.3, 0.9, 1);
    ball(0.09, '#fafafa', 0.2, 0.36, 0);
    cone(0.03, 0.1, '#ffb13b', 0.31, 0.36, 0, 5, 0, -Math.PI / 2);
  },
  lobster_pots: () => {
    for (const [x, y, z] of [[-0.35, 0, 0], [0.35, 0, 0], [0, 0.42, 0]] as const) {
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 8, 1, false, 0, Math.PI), '#7a8a6a', x, y + 0.02, z, 0, 0, Math.PI / 2).scale.set(1, 1, 1);
      box(0.6, 0.04, 0.62, '#8a6a4a', x, y + 0.02, z);
    }
  },
  rowboat: () => {
    const hull = new THREE.CylinderGeometry(0.6, 0.6, 2.6, 10, 1, false, 0, Math.PI);
    add(hull, '#d9506a', 0, 0.62, 0, 0, 0, Math.PI / 2).scale.set(1, 1, 0.75);
    box(2.4, 0.06, 0.9, '#e8dcc8', 0, 0.6);
    box(0.08, 0.06, 1.8, '#a8784e', 0.3, 0.75, 0.6, 0.5);
  },
  driftwood: () => {
    cyl(0.12, 0.16, 1.8, '#b8a890', 0, 0.12, 0, 7, 0, Math.PI / 2);
    cyl(0.06, 0.08, 0.6, '#a89880', 0.4, 0.22, 0.2, 6, 0.6, 1.2);
  },
  beach_hut: () => {
    const stripe = ['#fff6e6', '#5aa0d9'];
    for (let i = 0; i < 6; i++) box(0.3, 2.0, 1.8, stripe[i % 2]!, -0.75 + i * 0.3, 1.1);
    box(1.9, 0.2, 1.9, '#a8784e', 0, 0.1);
    add(new THREE.CylinderGeometry(1.15, 1.15, 2.0, 3), '#d9506a', 0, 2.45, 0, 0, 0, Math.PI / 2).scale.set(0.6, 1, 1);
    box(0.7, 1.4, 0.04, '#ffd166', 0, 0.95, 0.92);
  },
  deck_chair: () => {
    for (const x of [-0.28, 0.28]) { box(0.05, 0.05, 1.0, '#a8784e', x, 0.35, 0, 0, -0.5); box(0.05, 0.5, 0.05, '#a8784e', x, 0.25, 0.35); }
    for (let i = 0; i < 3; i++) box(0.18, 0.02, 0.95, ['#d9506a', '#fff6e6', '#d9506a'][i]!, -0.18 + i * 0.18, 0.4, 0, 0, -0.5);
  },
  bonfire: () => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; rock(0.16, '#8e9094', Math.cos(a) * 0.75, 0.08, Math.sin(a) * 0.75); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; box(0.1, 0.9, 0.1, '#7a5636', Math.cos(a) * 0.15, 0.35, Math.sin(a) * 0.15, 0, Math.sin(a) * 0.35, -Math.cos(a) * 0.35); }
    ball(0.22, '#ff9f40', 0, 0.12, 0, 1.2, 0.7, 1.2, 0);
  },
  flag: () => {
    cyl(0.05, 0.06, 4.0, '#e8e0d0');
    box(1.2, 0.7, 0.03, '#d9506a', 0.62, 3.55);
    box(1.2, 0.2, 0.035, '#fff6e6', 0.62, 3.55);
  },
  dune_grass: () => { for (let i = 0; i < 6; i++) { const a = i * 1.1; cone(0.05, 0.55 + (i % 3) * 0.12, i % 2 ? '#b8c27a' : '#a0b06a', Math.cos(a) * 0.15, 0.3, Math.sin(a) * 0.15, 4, Math.sin(a) * 0.25, Math.cos(a) * 0.25); } },
  shells: () => { ball(0.08, '#f8d8d0', 0, 0.03, 0, 1, 0.4, 1.3, 0); ball(0.06, '#fff6e6', 0.2, 0.02, 0.1, 1.3, 0.4, 1, 0); ball(0.05, '#f0b8a8', -0.15, 0.02, 0.12, 1, 0.4, 1, 0); },
  sand: () => { add(new THREE.CircleGeometry(1.6, 14).rotateX(-Math.PI / 2), '#efdcae', 0, 0.02, 0).scale.set(1, 1, 0.7); },
  milestone: () => { box(0.36, 0.5, 0.18, '#d8d4ca', 0, 0.25); cyl(0.18, 0.18, 0.18, '#d8d4ca', 0, 0.5, 0, 10, Math.PI / 2); box(0.2, 0.04, 0.19, '#5a5a66', 0, 0.38); },
  net_post: () => {
    cyl(0.06, 0.07, 1.3, '#7a5636');
    ball(0.12, '#e8553f', 0, 1.0, 0.1, 1, 1.2, 1, 0);
    ball(0.22, '#3e5a4a', 0, 0.55, 0.12, 0.8, 1.6, 0.5, 0);
  },
  heather: () => { for (let i = 0; i < 5; i++) { const a = i * 1.4; ball(0.18, i % 2 ? '#a070b8' : '#8a5aa8', Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2, 1, 0.7, 1, 0); } },
  sheep: () => {
    ball(0.42, '#f4f0e6', 0, 0.62, 0, 1.3, 0.9, 0.95);
    box(0.24, 0.26, 0.3, '#2e2a2a', 0.58, 0.72, 0);
    for (const [x, z] of [[-0.3, -0.18], [0.3, -0.18], [-0.3, 0.18], [0.3, 0.18]] as const) box(0.08, 0.36, 0.08, '#2e2a2a', x, 0.18, z);
  },
  barrel: () => { cyl(0.33, 0.3, 0.85, '#9a6a44', 0, 0.425, 0, 12); for (const y of [0.15, 0.7]) cyl(0.34, 0.34, 0.05, '#4a4a54', 0, y, 0, 12); },
  nets: () => { ball(0.6, '#3e5a4a', 0, 0.15, 0, 1.2, 0.35, 0.9); for (let i = 0; i < 4; i++) ball(0.07, '#e8c25a', -0.5 + i * 0.33, 0.3, 0.3, 1, 1, 1, 0); },
  cafe_table: () => {
    cyl(0.4, 0.4, 0.05, '#fff6e6', 0, 0.74, 0, 14); cyl(0.04, 0.04, 0.72, '#4a4a54', 0, 0.36);
    for (const x of [-0.65, 0.65]) { box(0.38, 0.05, 0.38, '#5aa0d9', x, 0.45); box(0.05, 0.45, 0.38, '#5aa0d9', x + Math.sign(x) * 0.18, 0.67); for (const z of [-0.15, 0.15]) box(0.04, 0.45, 0.04, '#4a4a54', x, 0.22, z); }
  },
  parasol: () => { cyl(0.03, 0.03, 2.1, '#e8e0d0'); cone(1.0, 0.45, '#d9506a', 0, 2.1, 0, 8); cone(1.02, 0.2, '#fff6e6', 0, 1.95, 0, 8); },
  wildflowers: () => {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, r = 0.1 + (i % 3) * 0.1;
      box(0.02, 0.22, 0.02, '#5a8a4a', Math.cos(a) * r, 0.11, Math.sin(a) * r);
      ball(0.06, FLOWERS[i % FLOWERS.length]!, Math.cos(a) * r, 0.24, Math.sin(a) * r, 1, 0.7, 1, 0);
    }
  },
  // R2/R3: Chinatown's street furniture and the Skerries' harbour clutter.
  paper_lantern: () => {
    cyl(0.05, 0.06, 2.6, '#5a3a2a');
    box(0.7, 0.05, 0.05, '#5a3a2a', 0, 2.5);
    for (const x of [-0.32, 0.32]) { cyl(0.03, 0.03, 0.2, '#3a2a22', x, 2.38, 0, 5); ball(0.2, '#e8453c', x, 2.15, 0, 1, 1.15, 1, 1); box(0.2, 0.04, 0.04, '#f2b705', x, 2.15); }
  },
  bamboo: () => {
    for (let i = 0; i < 6; i++) { const a = i * 1.05, h = 1.8 + (i % 3) * 0.45; cyl(0.045, 0.05, h, i % 2 ? '#8aae5a' : '#74a04a', Math.cos(a) * 0.22, h / 2, Math.sin(a) * 0.22, 6); ball(0.14, '#6a9a44', Math.cos(a) * 0.22, h, Math.sin(a) * 0.22, 1.4, 0.7, 1, 0); }
    cyl(0.4, 0.34, 0.3, '#b8654a', 0, 0.15, 0, 10);
  },
  tea_bush: () => { for (let i = 0; i < 4; i++) ball(0.3, i % 2 ? '#4f8a4a' : '#5d9a54', -0.45 + i * 0.3, 0.26, (i % 2) * 0.05, 1, 0.8, 1.1, 0); },
  planter_pot: () => { cyl(0.34, 0.26, 0.5, '#c0573e', 0, 0.25, 0, 10); cyl(0.36, 0.36, 0.06, '#d8805a', 0, 0.5, 0, 10); ball(0.3, '#5d9a54', 0, 0.72, 0, 1, 0.9, 1, 1); ball(0.1, '#f28fa5', 0.12, 0.9, 0.08, 1, 1, 1, 0); ball(0.09, '#ffd166', -0.14, 0.86, -0.05, 1, 1, 1, 0); },
  stone_lion: () => {
    box(0.8, 0.3, 0.8, '#b8b2a6', 0, 0.15); box(0.5, 0.5, 0.7, '#cfc9bc', 0, 0.55, 0); ball(0.26, '#cfc9bc', 0, 1.05, 0.22, 1, 1, 1, 1);
    ball(0.1, '#a8a296', -0.2, 1.2, 0.1, 1, 1, 1, 0); ball(0.1, '#a8a296', 0.2, 1.2, 0.1, 1, 1, 1, 0);
  },
  banner_pole: () => { cyl(0.05, 0.06, 3.4, '#6a3a2a'); box(0.06, 1.7, 0.6, '#e8453c', 0.03, 2.4, 0.33); box(0.07, 0.16, 0.6, '#f2b705', 0.03, 3.2, 0.33); box(0.07, 0.16, 0.6, '#f2b705', 0.03, 1.6, 0.33); },
  buoy_post: () => { cyl(0.07, 0.08, 1.1, '#7a6a52'); ball(0.3, '#e8453c', 0, 1.2, 0, 1, 1.05, 1, 1); cyl(0.31, 0.31, 0.12, '#fff6e6', 0, 1.2, 0, 10); },
  fish_crate: () => {
    for (const [x, y] of [[-0.3, 0], [0.3, 0], [0, 0.36]] as const) { box(0.56, 0.34, 0.44, '#a8784e', x, y + 0.17); ball(0.1, '#9ab0c0', x - 0.1, y + 0.36, 0, 1.6, 0.5, 0.7, 0); ball(0.09, '#b8c8d0', x + 0.1, y + 0.36, 0.05, 1.5, 0.5, 0.7, 0); }
  },
  piling: () => { cyl(0.15, 0.17, 1.4, '#6a5a48', 0, 0.7, 0, 8); cyl(0.16, 0.16, 0.06, '#8a7a62', 0, 1.4, 0, 8); box(0.3, 0.2, 0.25, '#e8e4dc', 0, 1.55); },
  window_box: () => {
    box(1.3, 0.22, 0.3, '#8a5c3a', 0, 0);
    for (let i = 0; i < 6; i++) ball(0.1, i % 2 ? '#7cc27a' : FLOWERS[(i / 2) % FLOWERS.length | 0]!, -0.5 + i * 0.2, 0.16, 0, 1, 0.9, 1, 0);
  },
};

/** Lamp-head height of the lamp model (its top less the cap). */
function lampHead(assets: Assets): number {
  const lamp = assets.town.get('lamp');
  if (!lamp) return 3.0;
  return new THREE.Box3().setFromObject(lamp).max.y - 0.45;
}

function radial(inner: string, size = 64): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)'));
  grad.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Decor {
  /** Glow 0..1 (the sky's), and which streamed regions are built (a region's decor shows with it). */
  update(glow: number, built: (region: string) => boolean, blackout?: boolean): void;
  /** For the E2E hook: item counts by kind and the lamp count. */
  info(): { kinds: Record<string, number>; kerbs: number; lamps: number; drawn: number; regionDrawn: number; tris: Record<string, number> };
}

export function createDecor(scene: THREE.Scene, kit: Kit, assets: Assets, opts: { shadows: boolean }): Decor { // the coast: decor inside a streamed region (R0: regionAt), shown while it is built
  const root = new THREE.Group();
  /** A group per streamed region: its decor shows while the region is built. */
  const regionGroups = new Map<string, THREE.Group>();
  const groupFor = (id: string | null): THREE.Group => {
    if (id === null) return root;
    let g = regionGroups.get(id);
    if (!g) { g = new THREE.Group(); regionGroups.set(id, g); root.add(g); }
    return g;
  };
  root.name = 'decor';
  scene.add(root);
  kitRef = kit;
  const tints: Tint[] = [];
  const outline = kit.outlineMaterial(1);
  const byKind = new Map<string, Item[]>();
  for (const it of items) { const l = byKind.get(it[0]) ?? []; l.push(it); byKind.set(it[0], l); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const triCount: Record<string, number> = {};
  let drawn = 0, regionDrawn = 0; // the town's always-drawn calls, and those of streamed regions (drawn only while one is built)
  for (const [kind, list] of byKind) {
    const build = KINDS[kind];
    if (!build) { console.warn(`decor: no model for ${kind}`); continue; }
    const ids = [...new Set(list.map((i) => regionAt(i[1], i[3])))];
    for (const [group, part] of ids.map((id) => [groupFor(id), list.filter((i) => regionAt(i[1], i[3]) === id)] as const)) {
      if (!part.length) continue;
      const proto = new THREE.Group();
      target = proto;
      build(proto);
      tints.push(...bakeParts(proto, new Set([proto]), kit));
      const baked = proto.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
      if (!baked) continue;
      triCount[kind] = (triCount[kind] ?? 0) + ((baked.geometry.index?.count ?? baked.geometry.attributes.position!.count) / 3) * part.length;
      // A streamed region is long (Chinatown 260 m): split its instances into 64 m cells, so the camera culls the far ones
      // (one mesh over the whole region would always be drawn, and shadow-cast, in full).
      const cells = new Map<string, Item[]>();
      for (const it of part) {
        const key = group === root ? '' : `${Math.floor(it[1] / 64)},${Math.floor(it[3] / 64)}`;
        const l = cells.get(key) ?? [];
        l.push(it);
        cells.set(key, l);
      }
      const hulled = !NO_OUTLINE.has(kind);
      for (const cell of cells.values()) {
        const mesh = new THREE.InstancedMesh(baked.geometry, baked.material, cell.length);
        const hull = new THREE.InstancedMesh(kit.hull(baked.geometry), outline, cell.length);
        cell.forEach((it, i) => {
          m4.compose(v.set(it[1], it[2], it[3]), q.setFromEuler(e.set(0, THREE.MathUtils.degToRad(it[4]), 0)), s.setScalar(it[5]));
          mesh.setMatrixAt(i, m4);
          hull.setMatrixAt(i, m4);
        });
        mesh.castShadow = opts.shadows && !NO_OUTLINE.has(kind) && kind !== 'tea_bush'; // low clutter throws no shadow worth drawing a second time
        mesh.receiveShadow = opts.shadows;
        mesh.computeBoundingSphere();
        hull.computeBoundingSphere();
        group.add(mesh);
        if (hulled) group.add(hull);
        const calls = hulled ? 2 : 1;
        if (group === root) drawn += calls; else regionDrawn += calls;
      }
    }
  }

  // ---- kerbs: one instanced strip of 1 m stones
  const kerbGeo = new THREE.BoxGeometry(0.98, 0.07, 0.16);
  const kerbMesh = new THREE.InstancedMesh(kerbGeo, kit.variant('#cfc8b8'), kerbs.length);
  kerbs.forEach(([x, z, yaw], i) => {
    m4.compose(v.set(x, 0.035, z), q.setFromEuler(e.set(0, THREE.MathUtils.degToRad(yaw), 0)), s.setScalar(1));
    kerbMesh.setMatrixAt(i, m4);
  });
  kerbMesh.receiveShadow = opts.shadows;
  kerbMesh.computeBoundingSphere();
  root.add(kerbMesh);
  drawn++;

  // ---- lamp glow: a halo on every lamp head and a pool of warm light under it (no real lights: cheap on phones)
  const head = lampHead(assets);
  const lamps = (town.props as { type: string; pos: number[] }[]).filter((p) => p.type === 'lamp').map((p) => p.pos);
  const fogLamps = (fogpoint.props as { type: string; pos: number[] }[]).filter((p) => p.type === 'lamp').map((p) => p.pos);
  const wall = (dressingData.wallLanterns as number[][]).map(([x, y, z, yaw]) => {
    const a = THREE.MathUtils.degToRad(yaw!);
    return [x! + Math.sin(a) * 0.34, y!, z! + Math.cos(a) * 0.34];
  });
  const haloTex = radial('rgba(255,214,140,1)'), poolTex = radial('rgba(255,190,110,0.9)');
  const haloMat = new THREE.PointsMaterial({ map: haloTex, size: 2.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, color: '#ffd9a0' });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, color: '#ffc98a', polygonOffset: true, polygonOffsetFactor: -2 });
  const glows: { points: THREE.Points; pools: THREE.InstancedMesh }[] = [];
  const makeGlow = (posts: number[][], hung: number[][], parent: THREE.Group) => {
    const heads = [...posts.map((p) => [p[0]!, p[1]! + head, p[2]!]), ...hung];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(heads.flat(), 3));
    const points = new THREE.Points(geo, haloMat);
    const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(2.4, 20).rotateX(-Math.PI / 2), poolMat, posts.length + hung.length);
    [...posts, ...hung.map((h) => [h[0]!, 0, h[2]!])].forEach((p, i) => { m4.makeTranslation(p[0]!, p[1]! + 0.04, p[2]!); pools.setMatrixAt(i, m4); });
    pools.computeBoundingSphere();
    points.renderOrder = pools.renderOrder = 2;
    parent.add(points, pools);
    glows.push({ points, pools });
    drawn += 2;
  };
  makeGlow(lamps, wall, root);
  makeGlow(fogLamps, [], groupFor('fogpoint'));

  let version = kit.styleVersion;
  return {
    update(glow, built, blackout = false) {
      if (version !== kit.styleVersion) { version = kit.styleVersion; recolorTints(tints); }
      for (const [id, g] of regionGroups) g.visible = built(id);
      const k = THREE.MathUtils.smoothstep(glow, 0.15, 0.75);
      haloMat.opacity = k * 0.85;
      poolMat.opacity = k * 0.5;
      for (const g of glows) { g.points.visible = g.pools.visible = k > 0.01 && !(blackout && g === glows[0]); }
    },
    info() {
      const kinds: Record<string, number> = {};
      for (const [k, l] of byKind) kinds[k] = l.length;
      return { kinds, kerbs: kerbs.length, lamps: lamps.length + wall.length + fogLamps.length, drawn, regionDrawn, tris: triCount };
    },
  };
}
