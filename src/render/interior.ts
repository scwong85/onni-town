import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Character } from './character';
import type { Kit } from './kit';
import { lifeModel, modelFor } from './lifemodels';
import type { V3 } from './propkit';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import { comeIn, standsAt } from '../sim/roomwalk';

/**
 * Town life: inside a house of the town (docs/plans/L4-doors-and-hands.md). One shell, open to the camera like the room
 * at home, and what is in it by `art`: the café, the bakery, the post office, the clock tower, the school library and
 * the honey kitchen. Whoever is in stands about in it, and so do you. Its own small renderer, like homeroom.ts.
 */
export interface Interior {
  /** Who is in, the first of them behind the counter. */
  people(ids: readonly string[]): void;
  /** Who you are talking to: the view comes closer. */
  talkTo(id: string | null): void;
  /** What stands ready on the counter (a model of lifemodels.ts). */
  serve(model: string | undefined): void;
  /** What the panel at the right covers (CSS px). */
  inset(px: number): void;
  /** Where you are, and how fast you walk. */
  you(at: { x: number; z: number; face: number; speed: number }): void;
  /** Which way the view looks (0: straight at the back wall), so that "up" on a stick is away from you. */
  yaw(): number;
  /** A place in the room on the screen (CSS px), and a place on the screen on the floor. */
  project(x: number, y: number, z: number): { x: number; y: number };
  tapped(f: (at: { x: number; z: number }) => void): void;
  info(): { art: string; people: string[]; meshes: number };
  dispose(): void;
}
const ROOM = { w: 6.6, d: 5, h: 3 } as const;
interface Theme { wall: string; low: string; floor: [string, string]; trim: string; sky: [string, string]; lamp: number }
const THEMES: Record<string, Theme> = {
  cafe: { wall: '#e9dcc0', low: '#3f7f78', floor: ['#a97a52', '#b98a5e'], trim: '#6b4a34', sky: ['#9fd0ea', '#dff1f4'], lamp: 0xffc27a },
  bakery: { wall: '#f6e3c2', low: '#d98f5e', floor: ['#c9a487', '#bb9374'], trim: '#8a5f3c', sky: ['#bfe0ea', '#fbe6c4'], lamp: 0xffa85a },
  post: { wall: '#e6e3d4', low: '#5a7fae', floor: ['#9c7550', '#a88058'], trim: '#5a4030', sky: ['#9fd0ea', '#eef4ea'], lamp: 0xffd9a0 },
  clock: { wall: '#b9ae9c', low: '#8f8574', floor: ['#7d6248', '#886b4f'], trim: '#4f3a2a', sky: ['#7fb5dc', '#e9f1ea'], lamp: 0xffc98a },
  library: { wall: '#dfe6cf', low: '#7f9a62', floor: ['#c39a62', '#b88f58'], trim: '#6b5236', sky: ['#a8d8ea', '#f2f4dc'], lamp: 0xffe0a8 },
  lamp: { wall: '#dfe8ea', low: '#8f3f36', floor: ['#8a7a68', '#7f7060'], trim: '#59616b', sky: ['#6fa8cf', '#e6f0ee'], lamp: 0xfff0c8 },
  smoke: { wall: '#7a5a42', low: '#5a4030', floor: ['#6b5038', '#745840'], trim: '#3f2c20', sky: ['#8fb8cf', '#e8dcc0'], lamp: 0xff9a4a },
  school: { wall: '#f4ead0', low: '#5f9aa8', floor: ['#c8a070', '#bd9464'], trim: '#7a5a3c', sky: ['#8fcbe6', '#eef6ee'], lamp: 0xffe2b0 },
  honey: { wall: '#f8e6b4', low: '#e0a63f', floor: ['#b98a5e', '#ad7f54'], trim: '#8a5f2c', sky: ['#a8d8ea', '#e2f0c4'], lamp: 0xffcf6a },
};
const WIN = { x: 1.75, y0: 1.2, y1: 2.3, w: 1.5 } as const;

export function createInterior(canvas: HTMLCanvasElement, kit: Kit, art: string, keeper: string, figure: (id: string) => Character): Interior {
  const theme = THEMES[art] ?? THEMES.cafe!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2f2a36');
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };
  const anim: ((t: number) => void)[] = [];

  scene.add(new THREE.HemisphereLight(0xfff6e6, 0x7a6754, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.5);
  sun.position.set(3.5, 5.5, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5 });
  sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const lamp = new THREE.PointLight(theme.lamp, 5, 7, 1.6);
  lamp.position.set(-0.6, 2.2, -0.4);
  scene.add(lamp);

  let meshes = 0;
  const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = 1, mat?: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat ?? kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (outline) m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(outline)));
    parent.add(m);
    meshes++;
    return m;
  };
  const rbox = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const cyl = (a: number, b: number, h: number, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
  const glow = (hex: string, opacity = 1) => keep(new THREE.MeshBasicMaterial({ color: hex, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }));
  const room = new THREE.Group();
  scene.add(room);
  const put = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = 1, mat?: THREE.Material) => mesh(room, geo, hex, x, y, z, outline, mat);
  /** One of the things of Town life, standing somewhere. */
  const thing = (id: string, x: number, y: number, z: number, size = 0.3, turn = 0) => { const g = lifeModel(modelFor(id) ?? id); g.scale.multiplyScalar(size); g.position.set(x, y, z); g.rotation.y = turn; room.add(g); g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; meshes++; } }); return g; };

  // ---- The shell: planks, a wall at the back with a window in it, a wall at the left with the door.
  const bz = -ROOM.d / 2, lx = -ROOM.w / 2;
  for (let i = 0; i < 13; i++) put(new THREE.BoxGeometry(ROOM.w, 0.1, ROOM.d / 13 - 0.012), theme.floor[i % 2]!, 0, -0.05, bz + (i + 0.5) * (ROOM.d / 13), 0).castShadow = false;
  const back = (x0: number, x1: number, y0: number, y1: number, hex: string) => put(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.1), hex, (x0 + x1) / 2, (y0 + y1) / 2, bz - 0.05, 0);
  back(lx, -lx, 0, 0.95, theme.low); back(lx, -lx, 0.95, WIN.y0, theme.wall); back(lx, -lx, WIN.y1, ROOM.h, theme.wall);
  back(lx, WIN.x - WIN.w / 2, WIN.y0, WIN.y1, theme.wall); back(WIN.x + WIN.w / 2, -lx, WIN.y0, WIN.y1, theme.wall);
  put(rbox(ROOM.w, 0.05, 0.07), theme.trim, 0, 0.95, bz + 0.03, 0.6);
  const sky = document.createElement('canvas');
  sky.width = 8; sky.height = 64;
  const g2 = sky.getContext('2d')!, grad = g2.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, theme.sky[0]); grad.addColorStop(0.8, theme.sky[1]); grad.addColorStop(0.81, '#7fae6a'); grad.addColorStop(1, '#5f8f52');
  g2.fillStyle = grad; g2.fillRect(0, 0, 8, 64);
  const skyTex = keep(new THREE.CanvasTexture(sky));
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const out = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w + 0.6, WIN.y1 - WIN.y0 + 0.6), keep(new THREE.MeshBasicMaterial({ map: skyTex })));
  out.position.set(WIN.x, (WIN.y0 + WIN.y1) / 2, bz - 0.5);
  room.add(out);
  for (const x of [-1, 0, 1]) put(rbox(x ? 0.09 : 0.045, WIN.y1 - WIN.y0 + 0.08, 0.14), '#fbf4e6', WIN.x + (x * WIN.w) / 2, (WIN.y0 + WIN.y1) / 2, bz - 0.03, x ? 1 : 0.5);
  for (const y of [WIN.y0, (WIN.y0 + WIN.y1) / 2, WIN.y1]) put(rbox(WIN.w + 0.1, y === WIN.y0 || y === WIN.y1 ? 0.09 : 0.045, 0.14), '#fbf4e6', WIN.x, y, bz - 0.03, 0.6);
  put(rbox(WIN.w + 0.3, 0.06, 0.3), theme.trim, WIN.x, WIN.y0 - 0.06, bz + 0.12);
  const DZ = 1.45, side = (z0: number, z1: number, y0: number, y1: number, hex: string) => put(new THREE.BoxGeometry(0.1, y1 - y0, z1 - z0), hex, lx - 0.05, (y0 + y1) / 2, (z0 + z1) / 2, 0);
  side(bz - 0.1, DZ - 0.5, 0, 0.95, theme.low); side(bz - 0.1, DZ - 0.5, 0.95, ROOM.h, theme.wall); side(DZ + 0.5, -bz, 0, 0.95, theme.low); side(DZ + 0.5, -bz, 0.95, ROOM.h, theme.wall); side(DZ - 0.5, DZ + 0.5, 2.1, ROOM.h, theme.wall);
  for (const z of [-0.55, 0.55]) put(rbox(0.14, 2.2, 0.1), theme.trim, lx, 1.1, DZ + z);
  put(rbox(0.14, 0.12, 1.2), theme.trim, lx, 2.15, DZ);
  for (let i = 0; i < 4; i++) put(rbox(0.06, 2.06, 0.24, 0.01), i % 2 ? '#4f8f86' : '#57998f', lx - 0.02, 1.04, DZ - 0.375 + i * 0.25, 0.5);
  put(new THREE.SphereGeometry(0.045, 12, 8), '#e2b44a', lx + 0.05, 1.02, DZ - 0.36);
  put(rbox(0.8, 0.02, 1), '#8a6f5a', lx + 0.75, 0.012, DZ, 0.5); // a doormat
  put(rbox(ROOM.w, 0.18, 0.2), theme.trim, 0, ROOM.h - 0.09, bz + 0.12, 0.6);

  // ---- Bits that several houses have.
  const counter = (x: number, w: number, hex: string, top: string, z = -0.95) => {
    put(rbox(w, 0.86, 0.6), hex, x, 0.44, z);
    const n = Math.max(2, Math.round(w / 0.55));
    for (let i = 0; i < n; i++) put(rbox(w / n - 0.09, 0.56, 0.03), top, x - w / 2 + (w / n) * (i + 0.5), 0.45, z + 0.305, 0.4);
    put(rbox(w + 0.14, 0.07, 0.74), top, x, 0.905, z);
  };
  const shelf = (x: number, y: number, w: number, hex = theme.trim) => { put(rbox(w, 0.05, 0.32), hex, x, y, bz + 0.18); for (const s of [-1, 1]) put(rbox(0.05, 0.16, 0.22), hex, x + s * (w / 2 - 0.14), y - 0.1, bz + 0.13, 0.5); };
  const table = (x: number, z: number, hex: string, stools: readonly number[]) => {
    put(cyl(0.44, 0.44, 0.06, 32), hex, x, 0.68, z); put(cyl(0.05, 0.07, 0.62, 12), '#4f4a52', x, 0.35, z); put(cyl(0.24, 0.27, 0.05), '#4f4a52', x, 0.03, z, 0.6);
    for (const a of stools) { const sx = x + Math.cos(a) * 0.76, sz = z + Math.sin(a) * 0.76; put(cyl(0.2, 0.2, 0.07), '#d9786a', sx, 0.42, sz); for (const k of [0, 2.1, 4.2]) put(cyl(0.022, 0.028, 0.4, 8), theme.trim, sx + Math.cos(k) * 0.13, 0.2, sz + Math.sin(k) * 0.13, 0); }
  };
  const hang = (x: number, z: number, hex: string, y = 2.62) => { put(cyl(0.008, 0.008, ROOM.h - y, 6), '#3a2e2a', x, (ROOM.h + y) / 2, z, 0); put(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hex, x, y - 0.04, z).material = kit.variant(hex, THREE.DoubleSide); put(new THREE.SphereGeometry(0.075, 12, 10), '#fff4d6', x, y - 0.05, z, 0, glow('#fff1c8')); };
  const steam = (x: number, y: number, z: number) => { for (let i = 0; i < 3; i++) { const mat = glow('#ffffff', 0.3), m = put(new THREE.SphereGeometry(0.05, 10, 8), '#ffffff', x, y, z, 0, mat); m.castShadow = false; anim.push((t) => { const k = (t * 0.35 + i / 3) % 1; m.position.set(x + Math.sin(t + i * 2) * 0.03, y + k * 0.45, z); m.scale.setScalar(0.5 + k * 1.3); mat.opacity = 0.32 * (1 - k); }); } };
  const board = (x: number, y: number, w: number, h: number) => { put(rbox(w, h, 0.05), theme.trim, x, y, bz + 0.03); put(rbox(w - 0.1, h - 0.1, 0.03), '#2f3b38', x, y, bz + 0.055, 0); for (let i = 0; i < 4; i++) { put(rbox(w * (0.3 + ((i * 3) % 4) * 0.07), 0.028, 0.01, 0.004), i ? '#e9e4d4' : '#ffd98a', x - w * 0.12, y + h * 0.28 - i * h * 0.17, bz + 0.075, 0); put(rbox(0.12, 0.028, 0.01, 0.004), '#ffd98a', x + w * 0.33, y + h * 0.28 - i * h * 0.17, bz + 0.075, 0); } };
  const gear = (r: number, teeth: number, hex: string, x: number, y: number, z: number, speed: number, face = 0) => {
    const w = new THREE.Group(); w.position.set(x, y, z); room.add(w);
    if (face) w.rotation.y = face;
    const turn = new THREE.Group(); w.add(turn);
    mesh(turn, new THREE.TorusGeometry(r * 0.84, r * 0.13, 10, 44), hex, 0, 0, 0); mesh(turn, cyl(r * 0.18, r * 0.18, 0.14).rotateX(Math.PI / 2), hex, 0, 0, 0);
    for (let i = 0; i < 3; i++) mesh(turn, rbox(r * 1.6, r * 0.12, 0.05), hex, 0, 0, 0, 0.5).rotation.z = (i * Math.PI) / 3;
    for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; mesh(turn, new THREE.BoxGeometry(r * 0.2, r * 0.14, 0.09), hex, Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, 0, 0).rotation.z = a; }
    anim.push((t) => { turn.rotation.z = t * speed; });
  };

  const TOP = 0.94;
  let ready: V3 = [0.45, TOP, -0.9];
  if (art === 'bakery') {
    counter(-0.35, 2.7, '#f2d8ac', '#a86f43');
    // The oven: a brick arch with the fire in it.
    put(rbox(1.5, 1.9, 0.8, 0.08), '#c9805e', -2.4, 0.95, -2.05);
    for (let i = 0; i < 16; i++) put(rbox(0.26, 0.1, 0.03, 0.01), i % 3 ? '#b56f50' : '#d9977a', -3 + (i % 4) * 0.38 + (Math.floor(i / 4) % 2) * 0.12, 0.25 + Math.floor(i / 4) * 0.16 + (i > 7 ? 0.75 : 0), -1.64, 0);
    put(cyl(0.42, 0.42, 0.06, 32).rotateX(Math.PI / 2), '#5a3a2c', -2.4, 0.98, -1.64); put(new THREE.CircleGeometry(0.34, 30), '#ff8a3c', -2.4, 0.98, -1.6, 0, glow('#ff9a4a')).castShadow = false;
    for (let i = 0; i < 4; i++) { const f = put(new THREE.ConeGeometry(0.07, 0.26, 10), '#ffd06a', -2.6 + i * 0.13, 0.83, -1.57, 0, glow(i % 2 ? '#ffd06a' : '#ffb04a')); f.castShadow = false; anim.push((t) => { f.scale.y = 0.8 + Math.sin(t * 7 + i * 2) * 0.25; }); }
    put(cyl(0.2, 0.24, 1.2), '#b56f50', -2.4, 2.45, -2.1);
    const fire = new THREE.PointLight(0xff8a3c, 5, 4, 1.7); fire.position.set(-2.3, 1.0, -1.1); scene.add(fire); anim.push((t) => { fire.intensity = 4.6 + Math.sin(t * 9) * 0.5; });
    for (const y of [1.45, 1.95]) shelf(-0.45, y, 1.9);
    ['loaf', 'ryeloaf', 'bun', 'cake'].forEach((id, i) => { thing(id, -1.1 + i * 0.44, 1.48, bz + 0.2, 0.3); thing(['ryeloaf', 'fishpie', 'loaf', 'bun'][i]!, -1.1 + i * 0.44, 1.98, bz + 0.2, 0.3, 0.4); });
    thing('fishpie', -1.3, TOP, -0.9, 0.42); thing('bun', -0.72, TOP, -0.95, 0.42);
    for (const [x, z] of [[2.6, -1.95], [2.15, -2.05]] as const) { put(new THREE.SphereGeometry(0.28, 20, 16).scale(1, 1.25, 0.9), '#efe2c8', x, 0.34, z); put(new THREE.TorusGeometry(0.1, 0.035, 8, 18).rotateX(Math.PI / 2), '#a87f4c', x, 0.67, z, 0.5); }
    table(1.95, 1.2, '#e6c9a0', [2.6, 5.7]); thing('loaf', 1.95, 0.71, 1.2, 0.3);
    hang(-0.4, -0.3, '#d98f5e'); board(0.1, 2.52, 1.1, 0.5);
  } else if (art === 'post') {
    counter(-0.5, 2.9, '#6f93bd', '#c39a62');
    // Forty-one pigeonholes, and one.
    put(rbox(3.6, 1.5, 0.34, 0.03), theme.trim, -1.25, 1.75, bz + 0.17);
    for (let i = 0; i < 42; i++) { const x = -2.86 + (i % 10) * 0.357, y = 1.17 + Math.floor(i / 10) * 0.29; if (y > 2.4) continue; put(new THREE.BoxGeometry(0.3, 0.23, 0.02), i === 27 ? '#3a2430' : '#2f2620', x, y, bz + 0.35, 0); if (i % 3 !== 1 && i !== 27) { const e = put(rbox(0.2, 0.13, 0.02, 0.005), ['#fff6e4', '#cfe0f0', '#f6e0b8', '#f2cfc4'][i % 4]!, x + ((i % 5) - 2) * 0.012, y - 0.03, bz + 0.365, 0); e.rotation.z = ((i * 7) % 5 - 2) * 0.09; } }
    put(rbox(0.44, 0.04, 0.32), '#8a5f3c', -1.35, TOP + 0.02, -0.92); put(cyl(0.03, 0.03, 0.16), '#8a5f3c', -1.35, TOP + 0.12, -0.92, 0.5); put(new THREE.SphereGeometry(0.05, 14, 10), '#c0392b', -1.35, TOP + 0.21, -0.92);
    put(cyl(0.17, 0.2, 0.05), '#59616b', -0.8, TOP + 0.02, -0.95); put(rbox(0.5, 0.03, 0.05), '#59616b', -0.8, TOP + 0.22, -0.95); put(cyl(0.02, 0.02, 0.2), '#59616b', -0.8, TOP + 0.12, -0.95, 0.5); for (const s of [-1, 1]) put(cyl(0.12, 0.08, 0.04), '#d9a93a', -0.8 + s * 0.23, TOP + 0.17, -0.95, 0.6);
    // Parcels, and the postbox for the town.
    const box = (x: number, y: number, z: number, s: number, hex: string, turn: number) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; room.add(g); mesh(g, rbox(s * 1.2, s, s), hex, 0, s / 2, 0); mesh(g, rbox(s * 1.22, s * 1.02, s * 0.1, 0.01), '#f2e3c8', 0, s / 2, 0, 0); mesh(g, rbox(s * 0.1, s * 1.02, s * 1.02, 0.01), '#f2e3c8', 0, s / 2, 0, 0); };
    box(2.6, 0, -1.8, 0.62, '#c39a62', 0.1); box(2.5, 0.62, -1.85, 0.4, '#8fb5a8', -0.3); box(1.8, 0, -1.95, 0.45, '#d9786a', 0.4); box(2.75, 0, 0.1, 0.4, '#b98a5e', 0.5);
    put(rbox(0.6, 1.2, 0.5, 0.12), '#c0392b', -2.75, 0.62, -0.25); put(rbox(0.05, 0.05, 0.3, 0.01), '#2a1f1f', -2.44, 0.95, -0.25, 0); put(rbox(0.02, 0.2, 0.26, 0.01), '#fff6e4', -2.44, 0.7, -0.25, 0);
    // The list on its nail: what the town is putting together for.
    put(rbox(0.05, 1.0, 0.8), '#c98f5e', lx + 0.06, 1.75, 0.35); for (let i = 0; i < 5; i++) put(rbox(0.02, 0.26, 0.2, 0.004), ['#fff6e4', '#f6e0b8', '#cfe0f0', '#fff6e4', '#f2cfc4'][i]!, lx + 0.1, 1.98 - Math.floor(i / 3) * 0.42, 0.08 + (i % 3) * 0.27, 0.4).rotation.x = ((i * 3) % 4 - 1.5) * 0.06;
    hang(-0.5, -0.2, '#5a7fae');
  } else if (art === 'clock') {
    // Every wheel turns because of another one: neighbours in opposite directions, at the speed of their teeth.
    const W = 0.32, big = 0.98, z = bz + 0.32;
    gear(big, 32, '#c9942f', -1.05, 1.75, z, W); gear(big / 2, 16, '#a86a4a', -1.05 + big * 1.53, 1.72, z, -W * 2, 0); gear(big / 4, 8, '#8f979c', -1.05 - big * 1.05, 1.75 + big * 0.78, z, -W * 4, 0); gear(0.62, 20, '#7f8a92', -2.6, 0.95, z + 0.12, -W * 1.6);
    // The pendulum.
    const swing = new THREE.Group(); swing.position.set(0.95, 2.9, bz + 0.62); room.add(swing);
    mesh(swing, cyl(0.018, 0.018, 1.7, 8), '#59616b', 0, -0.85, 0, 0.5); mesh(swing, cyl(0.24, 0.24, 0.07, 32).rotateX(Math.PI / 2), '#e2b44a', 0, -1.72, 0); anim.push((t) => { swing.rotation.z = Math.sin(t * Math.PI) * 0.16; });
    // The workbench, with a clock open on it, and the stairs up.
    put(rbox(2.5, 0.09, 0.8), '#a87f4c', -0.55, 0.88, -0.95); for (const x of [-1.65, 0.55]) for (const dz of [-0.3, 0.3]) put(rbox(0.1, 0.84, 0.1), '#7a5636', x, 0.42, -0.95 + dz);
    thing('cogwheel', -1.35, 0.93, -0.85, 0.3); thing('music_box', -0.75, 0.93, -0.95, 0.42, 0.3); for (let i = 0; i < 5; i++) put(cyl(0.025, 0.025, 0.02, 10), ['#d9a93a', '#8f979c'][i % 2]!, -0.25 + i * 0.09, 0.935, -0.75 + (i % 3) * 0.06, 0.4);
    ready = [0.35, 0.93, -0.9];
    for (let i = 0; i < 9; i++) put(rbox(0.9, 0.09, 0.32), i % 2 ? '#8a6a4a' : '#977553', 2.75, 0.18 + i * 0.3, 1.1 - i * 0.36);
    put(cyl(0.025, 0.025, 4.2, 8), '#59616b', 2.28, 2.2, -0.35, 0.5).rotation.x = -0.84;
    for (const [y, dz, r, hex] of [[1.75, -0.9, 0.3, '#f8f2e2'], [1.55, -0.1, 0.2, '#cfe0f0'], [2.25, -0.25, 0.22, '#f6e0b8']] as const) { put(cyl(r, r, 0.07, 32).rotateZ(Math.PI / 2), theme.trim, lx + 0.05, y, dz); put(cyl(r * 0.85, r * 0.85, 0.08, 32).rotateZ(Math.PI / 2), hex, lx + 0.06, y, dz, 0); const hand = new THREE.Group(); hand.position.set(lx + 0.115, y, dz); room.add(hand); mesh(hand, new THREE.BoxGeometry(0.012, r * 0.66, 0.02), '#3a2e2a', 0, r * 0.33, 0, 0); anim.push((t) => { hand.rotation.x = Math.floor(t + r * 10) * 0.105; }); }
    hang(-0.4, -0.1, '#c9942f');
  } else if (art === 'library') {
    // Books to the ceiling, chairs for very small people, a globe.
    const hues = ['#b5533c', '#3f6f8a', '#e2b44a', '#5f8f6a', '#8a6fae', '#f2e3c8', '#d9786a', '#4a5270'];
    const cases = (x: number, w: number) => { put(rbox(w, 2.5, 0.36), theme.trim, x, 1.25, bz + 0.18); for (let r = 0; r < 5; r++) { put(new THREE.BoxGeometry(w - 0.1, 0.4, 0.02), '#4f3a26', x, 0.32 + r * 0.47, bz + 0.365, 0); let b = x - w / 2 + 0.09, i = 0; while (b < x + w / 2 - 0.16) { const bw = 0.055 + ((i * 7 + r * 3) % 4) * 0.014, h = 0.24 + ((i * 5 + r) % 5) * 0.025; if ((i + r * 4) % 11 !== 7) put(rbox(bw, h, 0.1, 0.008), hues[(i * 3 + r) % 8]!, b + bw / 2, 0.13 + r * 0.47 + h / 2, bz + 0.4, 0.3); b += bw + 0.008; i++; } } };
    cases(-2.35, 1.6); cases(-0.72, 1.5);
    counter(-1.6, 1.5, '#a87f4c', '#8a6239', -0.95); ready = [-1.2, TOP, -0.9]; thing('almanac', -2.05, TOP, -0.95, 0.4, 0.4);
    put(rbox(1.8, 0.06, 0.9), '#e6c48e', 0.75, 0.52, -0.55); for (const x of [0, 1.5]) for (const z of [-0.85, -0.25]) put(cyl(0.035, 0.03, 0.5, 10), '#8a6239', x, 0.25, z, 0.6);
    for (const [x, z, hex] of [[0.3, 0.15, '#d9786a'], [1.1, 0.2, '#7fb0d8'], [0.75, -1.3, '#e2b44a']] as const) { put(rbox(0.36, 0.05, 0.34), hex, x, 0.3, z); for (const s of [-1, 1]) { put(cyl(0.02, 0.02, 0.29, 8), theme.trim, x + s * 0.13, 0.14, z + 0.11, 0); put(cyl(0.02, 0.02, 0.29, 8), theme.trim, x + s * 0.13, 0.14, z - 0.11, 0); } put(rbox(0.36, 0.24, 0.04), hex, x, 0.5, z + (z < -1 ? -0.16 : 0.16)); }
    for (const [x, t] of [[0.4, 0.2], [1.15, -0.3]] as const) { const o = new THREE.Group(); o.position.set(x, 0.56, -0.55); o.rotation.y = t; room.add(o); for (const s of [-1, 1]) { const q = mesh(o, rbox(0.2, 0.025, 0.28, 0.008), '#fffaf0', s * 0.1, 0.015, 0, 0.5); q.rotation.z = s * 0.12; for (let i = 0; i < 4; i++) mesh(o, new THREE.BoxGeometry(0.13, 0.003, 0.012), '#a89a86', s * 0.1, 0.035, -0.08 + i * 0.05, 0).rotation.z = s * 0.12; } }
    put(cyl(0.2, 0.24, 0.06), theme.trim, 2.7, 0.03, -1.9); put(cyl(0.03, 0.03, 0.62, 10), theme.trim, 2.7, 0.35, -1.9, 0.5); const globe = new THREE.Group(); globe.position.set(2.7, 0.98, -1.9); globe.rotation.z = -0.41; room.add(globe); mesh(globe, new THREE.SphereGeometry(0.33, 28, 20), '#5f9fd0', 0, 0, 0); for (const [a, b, r] of [[0, 0.3, 0.17], [1.3, -0.2, 0.2], [2.6, 0.5, 0.15], [4, 0.1, 0.19], [5.2, -0.5, 0.13]] as const) mesh(globe, new THREE.SphereGeometry(r, 16, 12).scale(1, 0.8, 1), '#8fb86a', Math.cos(a) * Math.cos(b) * 0.2, Math.sin(b) * 0.24, Math.sin(a) * Math.cos(b) * 0.2, 0); anim.push((t) => { globe.rotation.y = t * 0.25; });
    put(rbox(1.7, 0.018, 1.2, 0.01), '#c2603f', 0.75, 0.012, -0.45, 0.4); put(rbox(1.45, 0.02, 0.95, 0.01), '#e8b06a', 0.75, 0.014, -0.45, 0);
    hang(0.7, -0.4, '#7f9a62');
  } else if (art === 'lamp') {
    // Stairs of glass round one small flame, turning on a brass table; and eleven of you.
    const X = 0.85, Z = -0.75;
    put(cyl(0.72, 0.8, 0.12, 40), '#59616b', X, 0.06, Z); put(cyl(0.3, 0.42, 0.55, 30), '#8f3f36', X, 0.4, Z); put(cyl(0.62, 0.62, 0.07, 40), '#d9a93a', X, 0.71, Z);
    const lens = new THREE.Group(); lens.position.set(X, 1.42, Z); room.add(lens);
    const glass = glow('#8fcfd6', 0.62);
    for (let r = 0; r < 11; r++) { const y = (r - 5) * 0.115, k = Math.cos((r - 5) * 0.235) * 0.56; const g = mesh(lens, new THREE.TorusGeometry(k, r === 5 ? 0.07 : 0.042, 8, 40).rotateX(Math.PI / 2), '#cfeeee', 0, y, 0, r % 2 ? 0 : 0.5, r % 2 ? glass : undefined); g.castShadow = false; }
    for (const a of [0, Math.PI]) { const eye = mesh(lens, new THREE.SphereGeometry(0.2, 24, 16).scale(1, 1, 0.35), '#f4fffc', Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6, 0, glow('#fff6d0', 0.75)); eye.rotation.y = a; eye.castShadow = false; for (const q of [0.29, 0.38]) mesh(lens, new THREE.TorusGeometry(q, 0.022, 8, 36), '#c9e8e6', Math.sin(a) * 0.57, 0, Math.cos(a) * 0.57, 0, glass).castShadow = false; }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; mesh(lens, cyl(0.014, 0.014, 1.36, 8), '#d9a93a', Math.cos(a) * 0.63, 0, Math.sin(a) * 0.63, 0.5); }
    for (const y of [-0.68, 0.68]) mesh(lens, new THREE.TorusGeometry(y < 0 ? 0.6 : 0.42, 0.03, 8, 40).rotateX(Math.PI / 2), '#d9a93a', 0, y, 0, 0.6);
    anim.push((t) => { lens.rotation.y = t * 0.35; });
    put(new THREE.SphereGeometry(0.09, 16, 12), '#fff4d6', X, 1.42, Z, 0, glow('#fff1c8')).castShadow = false;
    const beam = new THREE.PointLight(0xfff0c0, 2.4, 5, 1.7); beam.position.set(X, 1.5, Z); scene.add(beam); anim.push((t) => { beam.intensity = 2.2 + Math.sin(t * 0.7) * 0.7; });
    counter(-1.75, 1.5, '#a8504a', '#8f979c'); ready = [-1.3, TOP, -0.9];
    // The log, the cloths in a row, oil in a can; two cups on the sill, one without a handle.
    put(rbox(0.42, 0.05, 0.3, 0.01), '#3f4f6a', -2.05, TOP + 0.03, -0.95); put(rbox(0.38, 0.02, 0.27, 0.005), '#fffaf0', -2.05, TOP + 0.065, -0.95, 0.4); put(cyl(0.012, 0.012, 0.24, 8).rotateZ(1.4), '#2f3a48', -1.98, TOP + 0.09, -0.85, 0);
    shelf(-1.9, 1.55, 2.2); shelf(-1.9, 2.05, 2.2);
    for (let i = 0; i < 6; i++) put(rbox(0.22, 0.07, 0.2, 0.02), ['#f4f0e6', '#cfe0f0', '#f6e0b8'][i % 3]!, -2.75 + i * 0.3, 1.61, bz + 0.2, 0.6);
    for (let i = 0; i < 5; i++) { put(cyl(0.09, 0.11, 0.2), i % 2 ? '#d9a93a' : '#a8504a', -2.7 + i * 0.36, 2.17, bz + 0.2, 0.6); put(cyl(0.02, 0.03, 0.12), '#59616b', -2.7 + i * 0.36, 2.32, bz + 0.2, 0.4); }
    for (const [x, hex] of [[1.5, '#fff6e4'], [1.75, '#7fb0d8']] as const) put(cyl(0.065, 0.05, 0.09), hex, x, WIN.y0 + 0.02, bz + 0.14, 0.5);
    put(new THREE.TorusGeometry(0.035, 0.01, 6, 14), '#fff6e4', 1.57, WIN.y0 + 0.02, bz + 0.14, 0);
    // The hatch in the floor with its rail, and a telescope that looks out.
    put(rbox(0.6, 0.5, 0.8), '#59616b', 2.95, 0.25, 1.05); put(rbox(0.64, 0.06, 0.84), '#8f979c', 2.95, 0.53, 1.05); thing('telescope', 2.95, 0.56, 1.05, 0.55, -0.6);
    hang(-1.8, 0.4, '#8f3f36');
  } else if (art === 'smoke') {
    // Fish in rows like washing, over a fire that is kept small.
    counter(-0.7, 2.6, '#6b4a34', '#a87f4c'); ready = [-0.3, TOP, -0.9];
    const fish = (x: number, y: number, z: number, hex: string, s = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); room.add(g); mesh(g, cyl(0.006, 0.006, 0.12, 6), '#cdab72', 0, 0.2, 0, 0); mesh(g, new THREE.SphereGeometry(0.09, 16, 12).scale(0.55, 2.0, 0.9), hex, 0, 0, 0, 0.7); const tail = mesh(g, new THREE.ConeGeometry(0.075, 0.12, 4).scale(0.35, 1, 1), hex, 0, 0.19, 0, 0.5); tail.rotation.x = Math.PI; mesh(g, new THREE.SphereGeometry(0.012, 8, 6), '#1c1412', 0.045, -0.12, 0.03, 0); anim.push((t) => { g.rotation.z = Math.sin(t * 0.8 + x * 3 + z) * 0.05; }); };
    for (const [y, z] of [[2.62, -1.5], [2.62, -2.0]] as const) { put(cyl(0.022, 0.022, 1.9, 10).rotateZ(Math.PI / 2), '#8a5f3c', 2.33, y, z, 0.6); for (let i = 0; i < 6; i++) fish(1.55 + i * 0.31, y - 0.27, z, ['#e0a23f', '#c9822f', '#eab75a'][(i + (z < -1.8 ? 1 : 0)) % 3]!); }
    put(rbox(1.9, 0.42, 1.3, 0.05), '#6f6a66', 2.32, 0.21, -1.82); for (let i = 0; i < 10; i++) put(rbox(0.34, 0.17, 0.05, 0.03), i % 3 ? '#827c76' : '#918a82', 1.56 + (i % 5) * 0.38 + (i > 4 ? 0.06 : 0), 0.12 + (i > 4 ? 0.19 : 0), -1.16, 0.3);
    put(rbox(1.6, 0.02, 1.0, 0.01), '#2a1c16', 2.32, 0.43, -1.82, 0);
    for (let i = 0; i < 5; i++) { const g = put(cyl(0.055, 0.06, 0.9, 10).rotateZ(Math.PI / 2), i % 2 ? '#6b4a34' : '#50382a', 2.32, 0.5, -2.1 + i * 0.14, 0.5); g.rotation.y = (i - 2) * 0.22; }
    for (let i = 0; i < 4; i++) { const f = put(new THREE.ConeGeometry(0.06, 0.24, 10), '#ff9a3c', 2.05 + i * 0.18, 0.66, -1.78, 0, glow(i % 2 ? '#ffc65a' : '#ff8a3c')); f.castShadow = false; anim.push((t) => { f.scale.y = 0.75 + Math.sin(t * 6 + i * 2) * 0.22; }); }
    const fire = new THREE.PointLight(0xff8a3c, 6, 5, 1.6); fire.position.set(2.2, 0.95, -1.4); scene.add(fire); anim.push((t) => { fire.intensity = 5.4 + Math.sin(t * 8) * 0.6; });
    for (let i = 0; i < 9; i++) { const mat = glow('#e8dccb', 0.2), m = put(new THREE.SphereGeometry(0.17, 12, 10), '#e8dccb', 2.3, 1, -1.8, 0, mat); m.castShadow = false; anim.push((t) => { const k = (t * 0.12 + i / 9) % 1; m.position.set(2.3 + Math.sin(t * 0.7 + i * 2) * 0.4, 0.8 + k * 2, -1.8 + Math.cos(i * 3) * 0.3); m.scale.setScalar(0.6 + k * 1.6); mat.opacity = 0.2 * Math.sin(k * Math.PI); }); }
    // Juniper from the beam, salt in a tub, a chopping block for a chair.
    for (const y of [1.5, 2.0]) shelf(-1.4, y, 2.3);
    for (let i = 0; i < 12; i++) { const x = -2.35 + (i % 6) * 0.38, y = i < 6 ? 1.525 : 2.025; if (i % 3 === 1) thing('salt', x, y, bz + 0.2, 0.26); else { put(cyl(0.1, 0.1, 0.2), ['#c9822f', '#8fb5a8', '#d9786a'][i % 4 % 3]!, x, y + 0.1, bz + 0.2, 0.6); put(cyl(0.105, 0.105, 0.04), '#e6d3a8', x, y + 0.22, bz + 0.2, 0.4); } }
    for (let i = 0; i < 3; i++) thing('juniper', -2.2 + i * 0.75, 2.5, -0.15, 0.4, i);
    thing('smoked_mackerel', -1.35, TOP, -0.95, 0.44, 0.3); put(rbox(0.6, 0.035, 0.36), '#e6c48e', -1.35, TOP - 0.01, -0.95, 0.6);
    put(cyl(0.34, 0.3, 0.52, 28), '#a87f4c', 2.3, 0.26, 1.15); for (const y of [0.14, 0.42]) put(new THREE.TorusGeometry(0.335, 0.018, 8, 32).rotateX(Math.PI / 2), '#59616b', 2.3, y, 1.15, 0.4); put(cyl(0.3, 0.3, 0.03, 28), '#fbfaf4', 2.3, 0.51, 1.15, 0);
    put(cyl(0.2, 0.22, 0.42, 20), '#8a6239', 1.55, 0.21, 1.45); put(cyl(0.18, 0.18, 0.01, 20), '#d8b27c', 1.55, 0.425, 1.45, 0);
    hang(-0.6, -0.1, '#c9822f');
  } else if (art === 'school') {
    // Four desks for five people, a stove, a blackboard, and the sky as they have seen it.
    counter(-1.6, 1.5, '#c39a62', '#8a6239', -0.95); ready = [-1.2, TOP, -0.9];
    put(cyl(0.14, 0.14, 0.02), '#fff6e4', -2.05, TOP + 0.01, -0.95, 0.4); thing('apple', -2.05, TOP + 0.02, -0.95, 0.3); put(cyl(0.05, 0.08, 0.1), '#d9a93a', -1.6, TOP + 0.05, -0.9, 0.5); put(cyl(0.012, 0.012, 0.1), '#8a5f3c', -1.6, TOP + 0.14, -0.9, 0.3);
    put(rbox(1.75, 0.95, 0.06), theme.trim, -1.75, 1.85, bz + 0.03); put(rbox(1.63, 0.83, 0.03, 0.01), '#2f4a42', -1.75, 1.85, bz + 0.06, 0);
    // (The seven, and the line on from the last two to the one that stays.)
    const star = (x: number, y: number, r: number, hex = '#fff6d0') => { put(new THREE.SphereGeometry(r, 10, 8), hex, x, y, bz + 0.085, 0, glow(hex)).castShadow = false; };
    const seven = [[-2.35, 1.75], [-2.18, 1.83], [-2.05, 1.8], [-1.92, 1.76], [-1.88, 1.62], [-1.66, 1.62], [-1.62, 1.8]] as const;
    for (const [x, y] of seven) star(x, y, 0.024); star(-1.44, 2.16, 0.034, '#ffd98a');
    for (let i = 1; i < 5; i++) put(rbox(0.03, 0.008, 0.008, 0.002), '#cfe0d4', -1.62 + 0.036 * i, 1.8 + 0.072 * i, bz + 0.082, 0).rotation.z = 1.1;
    put(rbox(0.5, 0.02, 0.008, 0.002), '#e9e4d4', -1.3, 1.6, bz + 0.082, 0); put(rbox(0.36, 0.02, 0.008, 0.002), '#e9e4d4', -1.3, 1.53, bz + 0.082, 0);
    put(rbox(0.9, 1.0, 0.36), theme.trim, -0.36, 0.5, bz + 0.18); for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) if ((i + r * 4) % 8 !== 6) put(rbox(0.075, 0.24 + ((i * 5 + r) % 4) * 0.03, 0.1, 0.008), ['#b5533c', '#3f6f8a', '#e2b44a', '#5f8f6a', '#8a6fae'][(i * 3 + r) % 5]!, -0.72 + i * 0.09, 0.2 + r * 0.45, bz + 0.4, 0.3);
    for (const [i, x, z, hex] of [[0, 0.37, -0.74, '#d9786a'], [1, 1.57, -0.74, '#7fb0d8'], [2, 0.37, 0.46, '#e2b44a'], [3, 1.57, 0.46, '#8fb86a']] as const) {
      put(rbox(0.68, 0.05, 0.44), '#e6c48e', x, 0.56, z); for (const a of [-0.28, 0.28]) for (const b of [-0.16, 0.16]) put(cyl(0.022, 0.022, 0.54, 8), '#59616b', x + a, 0.27, z + b, 0);
      put(rbox(0.36, 0.05, 0.28), hex, x, 0.34, z + 0.42); for (const a of [-0.12, 0.12]) put(cyl(0.018, 0.018, 0.32, 8), '#59616b', x + a, 0.16, z + 0.42, 0); put(rbox(0.36, 0.2, 0.04), hex, x, 0.52, z + 0.55);
      put(rbox(0.26, 0.008, 0.2, 0.002), i % 2 ? '#2f3f5f' : '#fffaf0', x - 0.08, 0.592, z, 0.3).rotation.y = (i - 1.5) * 0.12; for (let k = 0; k < 5; k++) put(new THREE.SphereGeometry(0.012, 8, 6), i % 2 ? '#fff6d0' : '#3f6f8a', x - 0.17 + ((k * 7) % 5) * 0.045, 0.6, z - 0.06 + ((k * 3) % 4) * 0.04, 0); put(cyl(0.035, 0.03, 0.07), hex, x + 0.24, 0.62, z - 0.1, 0.5);
    }
    // The stove, with wet mittens over it.
    put(cyl(0.28, 0.32, 0.78, 26), '#3f444c', 2.8, 0.45, -1.85); put(cyl(0.31, 0.31, 0.05, 26), '#59616b', 2.8, 0.86, -1.85); put(cyl(0.075, 0.075, 2.1), '#3f444c', 2.8, 1.92, -1.95); put(rbox(0.22, 0.16, 0.03), '#ff9a4a', 2.78, 0.46, -1.54, 0.4, glow('#ff9a4a')).castShadow = false;
    const warm = new THREE.PointLight(0xff9a4a, 2.4, 3, 1.7); warm.position.set(2.6, 0.7, -1.2); scene.add(warm);
    put(cyl(0.006, 0.006, 1.1, 6).rotateX(Math.PI / 2), '#cdab72', lx + 0.12, 1.9, -0.55, 0); for (let i = 0; i < 5; i++) { put(rbox(0.03, 0.15, 0.1, 0.03), ['#d9786a', '#7fb0d8', '#e2b44a', '#8fb86a', '#8a6fae'][i]!, lx + 0.12, 1.8, -0.98 + i * 0.21, 0.5); }
    hang(0.95, -0.1, '#5f9aa8');
  } else if (art === 'honey') {
    counter(-0.5, 2.6, '#f2cf7a', '#a87233');
    for (const y of [1.45, 1.95]) shelf(-1.0, y, 3.0);
    for (let i = 0; i < 14; i++) { const x = -2.35 + (i % 7) * 0.45, y = i < 7 ? 1.475 : 1.975, h = ['#e8a52f', '#c9782a', '#f2c25a', '#a8561f'][(i * 3) % 4]!; put(cyl(0.13, 0.13, 0.24), h, x, y + 0.13, bz + 0.2, 0.7); put(cyl(0.135, 0.135, 0.05), i % 2 ? '#fff6e4' : '#d9786a', x, y + 0.27, bz + 0.2, 0.5); put(rbox(0.13, 0.09, 0.02, 0.005), '#fffaf0', x, y + 0.12, bz + 0.33, 0); }
    // The spinner, with its crank going round, and the tap.
    put(cyl(0.42, 0.42, 0.95, 36), '#c6ccd0', 2.35, 0.75, -1.75); for (const y of [0.35, 1.18]) put(new THREE.TorusGeometry(0.42, 0.025, 8, 40).rotateX(Math.PI / 2), '#8f979c', 2.35, y, -1.75, 0.5); for (const k of [0, 2.1, 4.2]) put(cyl(0.035, 0.035, 0.32, 8), '#8f979c', 2.35 + Math.cos(k) * 0.32, 0.15, -1.75 + Math.sin(k) * 0.32, 0.5);
    const crank = new THREE.Group(); crank.position.set(2.35, 1.26, -1.75); room.add(crank); mesh(crank, rbox(0.5, 0.04, 0.05), '#59616b', 0.2, 0, 0); mesh(crank, cyl(0.03, 0.03, 0.16), '#c0392b', 0.42, 0.08, 0); anim.push((t) => { crank.rotation.y = -t * 1.6; });
    put(cyl(0.03, 0.03, 0.16, 10).rotateX(Math.PI / 2), '#d9a93a', 2.35, 0.42, -1.27, 0.6); const drip = put(cyl(0.016, 0.022, 0.2, 10), '#f2b53a', 2.35, 0.3, -1.2, 0, glow('#f2b53a')); anim.push((t) => { drip.scale.x = drip.scale.z = 1 + Math.sin(t * 2) * 0.15; }); put(cyl(0.17, 0.13, 0.18), '#fff6e4', 2.35, 0.1, -1.2);
    // Frames of comb against the wall, a hive waiting for paint.
    for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.position.set(lx + 0.35 + i * 0.13, 0.36, -0.9); f.rotation.set(0, Math.PI / 2, 0); f.rotation.x = -0.12; room.add(f); mesh(f, rbox(0.74, 0.62, 0.06), '#c39a62', 0, 0, 0); mesh(f, rbox(0.62, 0.48, 0.07, 0.01), '#f2b53a', 0, 0, 0, 0); for (let k = 0; k < 20; k++) mesh(f, cyl(0.045, 0.045, 0.08, 6).rotateX(Math.PI / 2), k % 4 ? '#e09a2a' : '#f8d98a', -0.24 + (k % 5) * 0.12 + (Math.floor(k / 5) % 2) * 0.05, -0.17 + Math.floor(k / 5) * 0.115, 0.002, 0); }
    thing('jam', -1.35, TOP, -0.95, 0.42); thing('wax', -0.7, TOP, -0.9, 0.4, 0.4);
    for (let i = 0; i < 3; i++) put(rbox(0.62 - i * 0.02, 0.24, 0.5), ['#fff6e4', '#8fc4d0', '#f2cf7a'][i]!, 2.55, 0.13 + i * 0.25, 1.35); put(rbox(0.7, 0.07, 0.58), '#a87233', 2.55, 0.8, 1.35);
    hang(-0.4, -0.2, '#e0a63f');
  } else {
    // The café.
    counter(-0.55, 2.8, '#3f7f78', '#8a5a3a');
    put(rbox(0.86, 0.5, 0.44, 0.06), '#c0463a', -1.4, TOP + 0.28, -1.0); put(rbox(0.9, 0.06, 0.48), '#e9e4da', -1.4, TOP + 0.56, -1.0); for (const s of [-1, 1]) { put(cyl(0.045, 0.045, 0.1), '#59616b', -1.4 + s * 0.2, TOP + 0.24, -0.75, 0.5); put(rbox(0.05, 0.03, 0.2), '#3a2e2a', -1.4 + s * 0.2, TOP + 0.2, -0.64, 0.4); } for (let i = 0; i < 5; i++) put(cyl(0.065, 0.05, 0.08), ['#fff6e4', '#7fb0d8', '#e8b84a'][i % 3]!, -1.7 + i * 0.15, TOP + 0.64, -1.0, 0.5); steam(-1.2, TOP + 0.3, -0.7);
    put(new THREE.SphereGeometry(0.24, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#dff2f0', 0.42, TOP + 0.06, -1.0, 0.6, glow('#dff2f0', 0.28)); thing('bun', 0.42, TOP + 0.03, -1.0, 0.36); put(cyl(0.26, 0.2, 0.04), '#fff6e4', 0.42, TOP + 0.02, -1.0, 0.6); ready = [-0.45, TOP, -0.85];
    for (const y of [1.5, 2.0]) shelf(-1.35, y, 2.4);
    for (let i = 0; i < 16; i++) { const x = -2.4 + (i % 8) * 0.3, y = i < 8 ? 1.525 : 2.025; if (i % 3 === 2) { put(cyl(0.09, 0.09, 0.24), ['#6b4a34', '#8a6fae', '#5f8f6a'][i % 4 % 3]!, x, y + 0.12, bz + 0.2, 0.6); put(cyl(0.095, 0.095, 0.04), '#c39a62', x, y + 0.26, bz + 0.2, 0.4); } else put(cyl(0.085, 0.06, 0.11), ['#fff6e4', '#7fb0d8', '#d9786a', '#e8b84a'][i % 4]!, x, y + 0.055, bz + 0.2, 0.6); }
    board(0.35, 1.85, 0.8, 0.95);
    table(2.0, -0.55, '#fff6e4', [0.4, 3.6]); thing('espresso', 1.9, 0.71, -0.5, 0.26); thing('cake', 2.15, 0.71, -0.65, 0.26); table(-0.9, 1.75, '#fff6e4', [0, Math.PI]); thing('teapot', -0.9, 0.71, 1.75, 0.26);
    put(cyl(0.24, 0.17, 0.36), '#c2703f', 2.95, 0.18, -2.1); for (let i = 0; i < 9; i++) { const a = i * 2.4, l = put(new THREE.SphereGeometry(0.2, 14, 10).scale(0.32, 1, 0.14), i % 2 ? '#5f9a52' : '#78b062', 2.95 + Math.cos(a) * 0.14, 0.62 + (i % 3) * 0.13, -2.1 + Math.sin(a) * 0.14, 0.5); l.rotation.set(Math.sin(a) * 0.6, -a, Math.cos(a) * 0.6); }
    hang(-0.5, -0.2, '#d9786a'); hang(2.0, -0.4, '#3f7f78', 2.5);
  }

  // ---- People.
  const folk = new Map<string, Character>();
  let here: readonly string[] = [], talking: string | null = null;
  const spotOf = (id: string): readonly [number, number, number] => {
    if (id === 'you') return [me.x, me.z, me.face];
    return standsAt(art, keeper, here, id);
  };
  let me: { x: number; z: number; face: number; speed: number } = comeIn();
  const show = (id: string) => { let c = folk.get(id); if (!c) { c = figure(id); folk.set(id, c); scene.add(c.group); } c.group.visible = true; };
  show('you');
  let served: THREE.Object3D | null = null, servedId: string | undefined;

  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  const wide = new THREE.Vector3(-0.1, 1.05, -0.5), look = wide.clone(), goal = new THREE.Vector3();
  let near = 0, insetPx = 0, onTap: ((at: { x: number; z: number }) => void) | null = null;
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  let yaw = 0, yawGoal = 0, down: { x: number; yaw: number } | null = null;
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, yaw: yawGoal }; };
  const onMove = (e: PointerEvent) => { if (down) yawGoal = Math.max(-0.4, Math.min(0.45, down.yaw - (e.clientX - down.x) * 0.004)); };
  const onUp = (e: PointerEvent) => {
    // A tap, not a turn of the view: that is where you want to go.
    if (down && onTap && Math.abs(e.clientX - down.x) < 7) {
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam);
      if (ray.ray.intersectPlane(floor, hit)) onTap({ x: hit.x, z: hit.z });
    }
    down = null;
  };
  canvas.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
  let raf = 0, last = performance.now(), time = 0, dead = false;
  const frame = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const still = document.body.classList.contains('reduce-motion');
    time += dt;
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 400, pr = renderer.getPixelRatio();
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) renderer.setSize(w, h, false);
    cam.aspect = w / h;
    yaw += (yawGoal - yaw) * Math.min(1, dt * 6);
    near += ((talking ? 1 : 0) - near) * Math.min(1, dt * 3.5);
    if (talking) { const [x, z] = spotOf(talking); goal.set(x * 0.8 + 0.05, 1.05, z * 0.75); } else goal.set(wide.x + me.x * 0.42, wide.y, wide.z + me.z * 0.3);
    look.lerp(goal, Math.min(1, dt * 4));
    const free = Math.max(0.6, (w - insetPx) / h), a = 0.34 + yaw, dist = 7.6 + Math.max(0, 1.5 - free) * 3.4 - near * 3.7;
    cam.position.set(look.x + Math.sin(a) * dist, look.y + 2.7 - near * 1.7 + Math.max(0, 1.5 - free), look.z + Math.cos(a) * dist);
    cam.lookAt(look);
    if (insetPx > 0) cam.setViewOffset(w, h, insetPx / 2, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    for (const f of anim) f(still ? 0 : time);
    [...here, 'you'].forEach((id, i) => {
      const c = folk.get(id), [x, z, turn] = spotOf(id);
      if (!c) return;
      let face: number = turn;
      const other = talking && (id === talking ? 'you' : id === 'you' ? talking : null);
      if (other) { const [ox, oz] = spotOf(other); face = Math.atan2(ox - x, oz - z); }
      if (id === 'you') c.update({ facing: face, mode: 'grounded', vel: { x: other ? 0 : me.speed, y: 0, z: 0 } }, { x, y: CAPSULE_CENTER_Y, z }, dt);
      else c.placeActivity({ x, y: 0, z }, face, 'idle', dt, i + 3);
    });
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(frame);
  return {
    people(ids) {
      if (ids.join() === here.join()) return;
      for (const [id, c] of folk) c.group.visible = id === 'you' || ids.includes(id);
      here = [...ids];
      for (const id of ids) show(id);
    },
    talkTo(id) { talking = id; },
    serve(id) {
      if (id === servedId) return;
      served?.removeFromParent();
      servedId = id;
      served = id ? thing(id, ready[0], ready[1], ready[2] + 0.1, 0.42, 0.3) : null;
    },
    inset(px) { insetPx = Math.max(0, px); },
    you(at) { me = at; },
    yaw: () => 0.34 + yaw,
    project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(cam); return { x: ((v.x + 1) / 2) * (canvas.clientWidth || 1), y: ((1 - v.y) / 2) * (canvas.clientHeight || 1) }; },
    tapped(f) { onTap = f; },
    info: () => ({ art, people: [...here], meshes }),
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
