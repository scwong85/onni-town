import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PetKind } from '../sim/content';
import type { Kit } from './kit';
import { PetView, type PetCoat } from './pets';
import type { PetMood } from './petstage';
import type { Character } from './character';
import { lifeModel, modelFor } from './lifemodels';
import { ROOMY } from './homemodels';

/**
 * M27 step 3b: the Home screen's room, a small cottage interior in the town's toon style. Crafted furniture stands
 * in the slots of home.json as real models (built here in code, like the pets), the pets wander about, nap and
 * answer care, and the free spots glow while you arrange. Its own small WebGL renderer behind the Home panels, so
 * it never touches the game's render state. Render only: the UI says what is placed and what was picked.
 */
export interface RoomSlot { id: string; kind: 'floor' | 'wall' | 'shelf'; at: readonly [number, number, number]; face: number }
export interface RoomPet { kind: PetKind; coat: PetCoat; collar?: string }

export interface HomeRoom {
  /** What stands in each slot (furniture id by slot id). */
  setPlaced(placed: Readonly<Record<string, string | undefined>>): void;
  /** Show the spots (arranging), and which one is being filled. */
  setSpots(show: boolean, picking: string | null): void;
  /** A spot (or what stands on it) was clicked or tapped. */
  onPick(f: (slot: string) => void): void;
  /** A pet answers care: it stops, looks at you and hops, sways or spins. */
  react(pet: number, mood: PetMood): void;
  /** M27 step 5: a pet greets you: it comes in at the door and hops for joy. */
  greet(pet: number): void;
  /** Where a pet's head is on the canvas (CSS px), for the emotes over it. */
  petScreen(pet: number): { x: number; y: number } | null;
  /** Room on screen the panels cover at the right (CSS px): the view centres on what is left. */
  inset(right: number): void;
  /** Turn the view a little (the controller's right stick): -1..1 per second. */
  turn(rate: number): void;
  /** For tests: the models standing, the pets and what they are doing. */
  info(): { pieces: Record<string, string>; pets: { kind: string; idle: string; x: number; z: number }[]; spots: boolean; screen: Record<string, { x: number; y: number }> };
  /** Town life: who sits at the table with you (`null`: nobody), and what is on it. */
  /** Who sits down with you: one guest, or two. */
  table(guests: readonly string[], laid: boolean): void;
  /** Another colour on the walls: above, and below the rail. */
  paint(wall: string, low: string): void;
  dispose(): void;
}

/** The room's size: the floor spans x -3..3 and z -2.5..2.5; the walls stand at the back (z -2.5) and the left (x -3). */
const ROOM = { w: 6, d: 5, h: 2.9 } as const;
const WINDOW = { x: 0.15, y0: 1.15, y1: 2.15, w: 1.3 } as const;
const DOOR = { z: 1.15, w: 1.0, h: 2.1 } as const;

export function createHomeRoom(canvas: HTMLCanvasElement, kit: Kit, slots: readonly RoomSlot[], pets: readonly RoomPet[], figure?: (id: string) => Character, /** Town life: the work done on the house. */ works: readonly string[] = []): HomeRoom {
  const attic = works.includes('attic'), RIGHT = attic ? 6 : ROOM.w / 2, WIDE = RIGHT + ROOM.w / 2, MID = (RIGHT - ROOM.w / 2) / 2;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2f2a36');
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };

  // Warm evening light: a soft fill, the last of the day through the window, and a lamp's glow.
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x6b5a4a, 1.35));
  const sun = new THREE.DirectionalLight(0xffd7a0, 1.1);
  sun.position.set(1.5, 4.5, -6);
  sun.target.position.set(0, 0, 0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -4; sun.shadow.camera.right = attic ? 7.5 : 4; sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -4;
  sun.shadow.bias = -0.002;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xffffff, 0.55);
  fill.position.set(4, 5, 6);
  scene.add(fill);
  const lampLight = new THREE.PointLight(0xffc27a, 6, 7, 1.6);
  lampLight.position.set(-0.7, 2.2, 0.3);
  scene.add(lampLight);

  /** A toon mesh with an outline (`outline` 0 for none), shadows on. */
  const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = 1, mat?: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat ?? kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (outline) m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(outline)));
    parent.add(m);
    return m;
  };
  const rbox = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

  // ---- The shell: floor, walls, window, door, skirting, a beam.
  const shell = new THREE.Group();
  scene.add(shell);
  for (let i = 0; i < 12; i++) { // planks along x, alternating a touch
    const z = -ROOM.d / 2 + (i + 0.5) * (ROOM.d / 12);
    const p = mesh(shell, new THREE.BoxGeometry(WIDE, 0.1, ROOM.d / 12 - 0.012), i % 2 ? '#b98a5e' : '#c4956a', MID, -0.05, z, 0);
    p.castShadow = false;
  }
  const wallHex = '#f1e3c8', lowHex = '#c9a07a', walls: THREE.Mesh[] = [], lows: THREE.Mesh[] = [];
  const painted = (m: THREE.Mesh, hex: string) => { (hex === lowHex ? lows : walls).push(m); return m; };
  // Back wall, round the window: below, above, left and right.
  const backZ = -ROOM.d / 2 - 0.05;
  const wl = WINDOW.x - WINDOW.w / 2, wr = WINDOW.x + WINDOW.w / 2;
  const wallPiece = (x0: number, x1: number, y0: number, y1: number, hex = wallHex) => painted(mesh(shell, new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.1), hex, (x0 + x1) / 2, (y0 + y1) / 2, backZ, 0), hex);
  wallPiece(-ROOM.w / 2, RIGHT, 0.9, WINDOW.y0);
  wallPiece(-ROOM.w / 2, RIGHT, WINDOW.y1, ROOM.h);
  wallPiece(-ROOM.w / 2, wl, WINDOW.y0, WINDOW.y1);
  wallPiece(wr, RIGHT, WINDOW.y0, WINDOW.y1);
  wallPiece(-ROOM.w / 2, RIGHT, 0, 0.9, lowHex); // wainscot
  mesh(shell, new THREE.BoxGeometry(WIDE, 0.05, 0.06), '#a77e58', MID, 0.9, backZ + 0.07, 0.6); // its rail
  // Left wall, round the door.
  const leftX = -ROOM.w / 2 - 0.05;
  const dz0 = DOOR.z - DOOR.w / 2, dz1 = DOOR.z + DOOR.w / 2;
  const sidePiece = (z0: number, z1: number, y0: number, y1: number, hex = wallHex) => painted(mesh(shell, new THREE.BoxGeometry(0.1, y1 - y0, z1 - z0), hex, leftX, (y0 + y1) / 2, (z0 + z1) / 2, 0), hex);
  sidePiece(-ROOM.d / 2 - 0.1, dz0, 0.9, ROOM.h); sidePiece(dz1, ROOM.d / 2, 0.9, ROOM.h); sidePiece(dz0, dz1, DOOR.h, ROOM.h);
  sidePiece(-ROOM.d / 2 - 0.1, dz0, 0, 0.9, lowHex); sidePiece(dz1, ROOM.d / 2, 0, 0.9, lowHex);
  mesh(shell, new THREE.BoxGeometry(0.06, 0.05, dz0 + ROOM.d / 2), '#a77e58', leftX + 0.07, 0.9, (dz0 - ROOM.d / 2) / 2, 0.6);
  // The door: a frame, a planked door ajar a crack, a brass knob.
  for (const z of [dz0 - 0.05, dz1 + 0.05]) mesh(shell, rbox(0.14, DOOR.h + 0.1, 0.1), '#8a5f3c', leftX + 0.04, (DOOR.h + 0.1) / 2, z);
  mesh(shell, rbox(0.14, 0.12, DOOR.w + 0.2), '#8a5f3c', leftX + 0.04, DOOR.h + 0.05, DOOR.z);
  const door = new THREE.Group();
  door.position.set(leftX + 0.02, 0, dz0);
  door.rotation.y = -0.12;
  shell.add(door);
  for (let i = 0; i < 4; i++) mesh(door, rbox(0.06, DOOR.h - 0.02, DOOR.w / 4 - 0.01, 0.01), i % 2 ? '#9b6b45' : '#a6764d', 0, DOOR.h / 2, (i + 0.5) * (DOOR.w / 4), 0.5);
  mesh(door, new THREE.SphereGeometry(0.045, 12, 8), '#e2b44a', 0.07, 1.0, DOOR.w - 0.12);
  // The window: the view outside (dusk over the harbour), a frame with a cross, a sill.
  const view = document.createElement('canvas');
  view.width = 128; view.height = 128;
  const g = view.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#5b6fa8'); sky.addColorStop(0.55, '#f2a46a'); sky.addColorStop(0.75, '#ffd59a'); sky.addColorStop(0.76, '#4d6b8a'); sky.addColorStop(1, '#2d4660');
  g.fillStyle = sky; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#3b4f45';
  g.beginPath(); g.moveTo(0, 98); g.quadraticCurveTo(30, 78, 64, 92); g.quadraticCurveTo(100, 82, 128, 95); g.lineTo(128, 128); g.lineTo(0, 128); g.fill();
  g.fillStyle = '#fff2c4'; for (const [x, y] of [[20, 20], [50, 12], [96, 26], [110, 10]] as const) g.fillRect(x, y, 2, 2);
  const viewTex = keep(new THREE.CanvasTexture(view));
  viewTex.colorSpace = THREE.SRGBColorSpace;
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(WINDOW.w + 0.6, WINDOW.y1 - WINDOW.y0 + 0.6), keep(new THREE.MeshBasicMaterial({ map: viewTex })));
  outside.position.set(WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, backZ - 0.5);
  shell.add(outside);
  const frameHex = '#f7efe2';
  for (const x of [wl, wr]) mesh(shell, rbox(0.08, WINDOW.y1 - WINDOW.y0 + 0.08, 0.14), frameHex, x, (WINDOW.y0 + WINDOW.y1) / 2, backZ);
  for (const y of [WINDOW.y0, WINDOW.y1]) mesh(shell, rbox(WINDOW.w + 0.08, 0.08, 0.14), frameHex, WINDOW.x, y, backZ);
  mesh(shell, rbox(0.04, WINDOW.y1 - WINDOW.y0, 0.06), frameHex, WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, backZ, 0.5);
  mesh(shell, rbox(WINDOW.w, 0.04, 0.06), frameHex, WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, backZ, 0.5);
  mesh(shell, rbox(WINDOW.w + 0.3, 0.06, 0.32), '#d9c3a0', WINDOW.x, WINDOW.y0 - 0.15, backZ + 0.14); // the windowsill (a slot)
  // Curtains, tied back.
  for (const sx of [-1, 1]) {
    const c = mesh(shell, new THREE.CylinderGeometry(0.1, 0.2, WINDOW.y1 - WINDOW.y0 + 0.4, 12, 1, true), '#d9786a', WINDOW.x + sx * (WINDOW.w / 2 + 0.2), (WINDOW.y0 + WINDOW.y1) / 2 + 0.05, backZ + 0.12, 0.6);
    c.scale.z = 0.4;
    (c.material as THREE.Material).side = THREE.DoubleSide;
  }
  // The shelf on the left wall (a slot) and a beam across the ceiling.
  const shelfSlot = slots.find((s) => s.id === 'shelf1');
  if (shelfSlot) {
    mesh(shell, rbox(0.32, 0.06, 1.1), '#a77e58', leftX + 0.2, shelfSlot.at[1] - 0.03, shelfSlot.at[2]);
    for (const dz of [-0.4, 0.4]) mesh(shell, rbox(0.2, 0.18, 0.05), '#8a5f3c', leftX + 0.12, shelfSlot.at[1] - 0.14, shelfSlot.at[2] + dz, 0.6);
  }
  mesh(shell, rbox(WIDE, 0.18, 0.2), '#8a5f3c', MID, ROOM.h - 0.1, -1.2);
  if (works.includes('shelves')) {
    mesh(shell, rbox(0.32, 0.06, 2.0), '#a77e58', leftX + 0.2, 2.07, -0.35);
    for (const z of [-1.2, 0.5]) mesh(shell, rbox(0.2, 0.18, 0.05), '#8a5f3c', leftX + 0.12, 1.96, z, 0.6);
    // The ladder for it, leaning where nobody walks.
    for (const z of [-1.62, -1.34]) mesh(shell, rbox(0.05, 2.3, 0.06), '#c39a62', leftX + 0.36, 1.12, z, 0.6).rotation.z = 0.16;
    for (let i = 0; i < 6; i++) mesh(shell, rbox(0.05, 0.035, 0.3), '#8a5f3c', leftX + 0.51 - i * 0.055, 0.3 + i * 0.34, -1.48, 0.4);
  }
  if (attic) {
    // Where the wall was: two posts and a beam that hold up the roof now.
    mesh(shell, rbox(0.18, ROOM.h, 0.18), '#8a5f3c', ROOM.w / 2 + 0.1, ROOM.h / 2, backZ + 0.14);
    mesh(shell, rbox(0.18, 0.2, 2.6), '#8a5f3c', ROOM.w / 2 + 0.1, ROOM.h - 0.1, -1.2);
    const glow = new THREE.PointLight(0xffdcae, 2.6, 6, 1.4);
    glow.position.set(4.3, 1.9, 0.9);
    scene.add(glow);
    mesh(shell, new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), '#3a2e2a', 4.6, ROOM.h - 0.25, 0.2, 0);
    mesh(shell, new THREE.SphereGeometry(0.2, 20, 14), '#fff0c8', 4.6, ROOM.h - 0.62, 0.2, 1, keep(new THREE.MeshBasicMaterial({ color: '#ffe9b0' })));
  }
  if (works.includes('bath')) {
    // Copper, on four feet, full to the brim, and a towel over the edge.
    const tub = new THREE.Group(), copper = '#cf7f4c';
    tub.position.set(4.75, 0, 1.45); tub.rotation.y = -0.12;
    shell.add(tub);
    const shape = new THREE.LatheGeometry([[0.001, 0.12], [0.3, 0.14], [0.38, 0.3], [0.42, 0.62], [0.47, 0.66], [0.47, 0.7], [0.4, 0.68], [0.36, 0.3], [0.001, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)), 40).scale(1.75, 1, 1);
    mesh(tub, shape, copper, 0, 0, 0).material = kit.variant(copper, THREE.DoubleSide);
    mesh(tub, new THREE.CylinderGeometry(0.39, 0.39, 0.02, 40).scale(1.75, 1, 1), '#bfe6ee', 0, 0.6, 0, 0);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.34 * Math.sqrt(i / 16); mesh(tub, new THREE.SphereGeometry(0.07 + (i % 3) * 0.02, 12, 8), '#ffffff', -0.2 + Math.cos(a) * r, 0.63, Math.sin(a) * r * 0.8, 0.4); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(tub, new THREE.SphereGeometry(0.06, 12, 10), '#d9a93a', sx * 0.42, 0.06, sz * 0.2, 0.6);
    mesh(tub, new THREE.CylinderGeometry(0.02, 0.02, 0.36, 10), '#d9a93a', 0.86, 0.8, 0, 0.6); mesh(tub, new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10).rotateZ(Math.PI / 2), '#d9a93a', 0.77, 0.97, 0, 0.6);
    mesh(tub, rbox(0.34, 0.05, 0.16, 0.02), '#f2e3c8', 0.2, 0.71, 0.42, 0.6); mesh(tub, rbox(0.34, 0.42, 0.04, 0.02), '#f2e3c8', 0.2, 0.5, 0.5, 0.6); mesh(tub, rbox(0.345, 0.05, 0.045, 0.01), '#d9786a', 0.2, 0.4, 0.501, 0);
    mesh(shell, rbox(1.0, 0.03, 0.55, 0.01), '#7fa8a0', 4.6, 0.015, 2.22, 0.5);
  }
  let hearth: THREE.PointLight | null = null, blaze: THREE.Mesh | null = null;
  if (works.includes('tiles')) {
    // A round stove of white and blue tiles, as high as the room, and the fire behind two brass doors that stand open.
    const st = new THREE.Group();
    st.position.set(5.42, 0, -1.92);
    shell.add(st);
    mesh(st, new THREE.CylinderGeometry(0.56, 0.6, 0.26, 32), '#e9e2d2', 0, 0.13, 0); mesh(st, new THREE.CylinderGeometry(0.48, 0.48, 2.2, 32), '#fbf6ea', 0, 1.35, 0);
    for (const y of [0.32, 1.1, 2.32]) mesh(st, new THREE.CylinderGeometry(0.52, 0.52, 0.08, 32), '#5f86b8', 0, y, 0, 0.7);
    mesh(st, new THREE.CylinderGeometry(0.54, 0.48, 0.14, 32), '#fbf6ea', 0, 2.5, 0); mesh(st, new THREE.SphereGeometry(0.44, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1), '#5f86b8', 0, 2.57, 0, 0.7);
    for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + (r % 2) * 0.26, y = r < 2 ? 0.55 + r * 0.32 : 1.3 + (r - 2) * 0.27; if (r < 2 && Math.abs(Math.atan2(Math.sin(a - Math.PI / 2 - 0.3), Math.cos(a - Math.PI / 2 - 0.3))) < 0.75) continue; const f = mesh(st, new THREE.CircleGeometry(0.055, 6), '#5f86b8', Math.cos(a) * 0.485, y, Math.sin(a) * 0.485, 0); f.rotation.y = -a + Math.PI / 2; f.castShadow = false; }
    const mouth = new THREE.Group(); mouth.rotation.y = -0.3; st.add(mouth);
    mesh(mouth, rbox(0.44, 0.5, 0.08, 0.03), '#d9a93a', 0, 0.72, 0.45, 0.7); mesh(mouth, rbox(0.34, 0.4, 0.04, 0.02), '#2a1a16', 0, 0.72, 0.48, 0);
    blaze = mesh(mouth, new THREE.ConeGeometry(0.12, 0.3, 14), '#ff9a3c', 0, 0.7, 0.5, 0, keep(new THREE.MeshBasicMaterial({ color: '#ffa63c' }))); mesh(blaze, new THREE.ConeGeometry(0.06, 0.18, 12), '#ffe08a', 0, -0.04, 0.05, 0, keep(new THREE.MeshBasicMaterial({ color: '#ffe59a' })));
    for (const s of [-1, 1]) mesh(mouth, rbox(0.03, 0.48, 0.2, 0.01), '#e2b44a', s * 0.24, 0.72, 0.57, 0.6);
    hearth = new THREE.PointLight(0xff9a4a, 2.4, 4, 1.4); hearth.position.set(5.0, 0.7, -0.7); scene.add(hearth);
    for (let i = 0; i < 5; i++) mesh(shell, new THREE.CylinderGeometry(0.06, 0.06, 0.4, 12).rotateX(Math.PI / 2), i % 2 ? '#a77e58' : '#8a5f3c', 4.62 + (i % 3) * 0.13 + (i > 2 ? 0.06 : 0), 0.07 + (i > 2 ? 0.11 : 0), -2.2, 0.6);
  }
  // A hanging lamp in the middle of the room.
  mesh(shell, new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), '#3a2e2a', -0.7, ROOM.h - 0.25, 0.3, 0);
  mesh(shell, new THREE.SphereGeometry(0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#e8a05a', -0.7, ROOM.h - 0.55, 0.3).material = kit.variant('#e8a05a', THREE.DoubleSide);
  mesh(shell, new THREE.SphereGeometry(0.07, 12, 8), '#fff4d6', -0.7, ROOM.h - 0.58, 0.3, 0, keep(new THREE.MeshBasicMaterial({ color: '#fff4d6' })));

  // ---- Town life: you live here, so there is a bed, a stove and a table with two stools.
  const TABLE = { x: 1.25, z: -0.75 } as const;
  const sitters = new Map<string, Character>();
  let atTable: readonly string[] = [];
  const laidOut = new THREE.Group(), extra = new THREE.Group(); // `extra`: a crate to sit on, for a third
  if (figure) {
    const at = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = 1) => mesh(parent, geo, hex, x, y, z, outline);
    const bed = new THREE.Group();
    bed.position.set(2.35, 0, 1.3);
    shell.add(bed);
    at(bed, rbox(1.06, 0.26, 2.0, 0.04), '#a77e58', 0, 0.2, 0);
    at(bed, rbox(1.06, 0.62, 0.1, 0.04), '#8a5f3c', 0, 0.42, -1.0);
    at(bed, rbox(0.98, 0.2, 1.9, 0.08), '#fff6e4', 0, 0.4, 0);
    at(bed, rbox(1.04, 0.16, 1.3, 0.07), '#5f8f9a', 0, 0.48, 0.32);
    at(bed, rbox(1.05, 0.17, 0.22, 0.07), '#f2e3c8', 0, 0.485, -0.3, 0.6);
    at(bed, rbox(0.62, 0.16, 0.34, 0.08), '#ffffff', 0, 0.55, -0.68, 0.6);
    if (slots.some((s) => s.id === 'side1')) { // a sideboard under the wall, for more of what you make
      at(shell, rbox(1.3, 0.72, 0.42, 0.03), '#a77e58', 2.32, 0.46, -2.24);
      at(shell, rbox(1.38, 0.05, 0.48, 0.02), '#8a5f3c', 2.32, 0.835, -2.24);
      for (const sx of [-1, 1]) { at(shell, rbox(0.56, 0.54, 0.03, 0.02), '#c39a62', 2.32 + sx * 0.31, 0.46, -2.02, 0.6); at(shell, new THREE.SphereGeometry(0.03, 10, 8), '#e2b44a', 2.32 + sx * 0.08, 0.48, -1.99, 0.5); }
    }
    const stove = new THREE.Group();
    stove.position.set(-2.3, 0, -2.05);
    shell.add(stove);
    if (works.includes('range')) {
      // Cream enamel, two ovens, a brass rail with a cloth on it, and copper pans over it.
      at(stove, rbox(1.24, 0.8, 0.7, 0.05), '#fbf0d8', 0, 0.46, 0.02); at(stove, rbox(1.3, 0.07, 0.78, 0.02), '#343a52', 0, 0.88, 0.02);
      for (const x of [-0.3, 0.3]) { at(stove, rbox(0.5, 0.42, 0.04, 0.03), '#f7e3b8', x, 0.44, 0.375, 0.7); at(stove, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20).rotateX(Math.PI / 2), '#fff6e4', x, 0.52, 0.4, 0.5); }
      at(stove, new THREE.CylinderGeometry(0.018, 0.018, 1.2, 10).rotateZ(Math.PI / 2), '#d9a93a', 0, 0.76, 0.46, 0.6); at(stove, rbox(0.24, 0.3, 0.03, 0.01), '#d9786a', 0.32, 0.62, 0.47, 0.6);
      at(stove, new THREE.CylinderGeometry(0.17, 0.15, 0.14, 24), '#cf7f4c', 0.33, 0.98, 0.1, 0.7); at(stove, new THREE.CylinderGeometry(0.175, 0.175, 0.02, 24), '#d9a93a', 0.33, 1.06, 0.1, 0.5);
    } else at(stove, rbox(0.9, 0.78, 0.64, 0.05), '#4a5270', 0, 0.45, 0);
    if (!works.includes('range')) { at(stove, rbox(0.98, 0.07, 0.72, 0.02), '#343a52', 0, 0.87, 0); at(stove, rbox(0.46, 0.34, 0.04, 0.03), '#2d3246', -0.12, 0.46, 0.33, 0.6); }
    const ember = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.14), keep(new THREE.MeshBasicMaterial({ color: '#ff9a3c' })));
    ember.position.set(-0.12, 0.44, 0.356);
    if (works.includes('range')) { ember.scale.set(0.7, 0.5, 1); ember.position.set(-0.3, 0.34, 0.4); }
    stove.add(ember);
    at(stove, new THREE.CylinderGeometry(0.09, 0.09, 2.0, 14), '#343a52', 0.24, 1.9, -0.12, 0.6);
    at(stove, new THREE.CylinderGeometry(0.2, 0.17, 0.24, 20), '#d9603b', -0.18, 1.03, 0.05);
    at(stove, new THREE.CylinderGeometry(0.215, 0.215, 0.03, 20), '#e8b84a', -0.18, 1.16, 0.05, 0.5);
    at(stove, new THREE.SphereGeometry(0.03, 8, 6), '#343a52', -0.18, 1.2, 0.05, 0);
    const table = new THREE.Group();
    table.position.set(TABLE.x, 0, TABLE.z);
    shell.add(table);
    at(table, new THREE.CylinderGeometry(0.56, 0.56, 0.07, 32), '#c39a62', 0, 0.62, 0);
    at(table, new THREE.CylinderGeometry(0.08, 0.1, 0.58, 14), '#8a5f3c', 0, 0.31, 0);
    at(table, new THREE.CylinderGeometry(0.28, 0.32, 0.06, 20), '#8a5f3c', 0, 0.03, 0, 0.6);
    for (const sx of [-1, 1]) {
      at(table, new THREE.CylinderGeometry(0.23, 0.23, 0.07, 20), '#d9786a', sx * 0.86, 0.36, 0);
      for (const [lx, lz] of [[-0.12, -0.12], [0.12, -0.12], [0, 0.15]] as const) at(table, new THREE.CylinderGeometry(0.025, 0.03, 0.34, 8), '#8a5f3c', sx * 0.86 + lx, 0.17, lz, 0);
    }
    at(extra, rbox(0.46, 0.38, 0.4, 0.03), '#c39a62', 0.05, 0.19, -0.84);
    at(extra, new THREE.CylinderGeometry(0.11, 0.08, 0.07, 20), '#7fb0d8', 0.05, 0.69, -0.32, 0.6);
    extra.visible = false;
    table.add(extra);
    laidOut.visible = false;
    table.add(laidOut);
    for (const sx of [-1, 1]) {
      at(laidOut, new THREE.CylinderGeometry(0.15, 0.09, 0.07, 20), '#fff6e4', sx * 0.3, 0.69, 0.05, 0.6);
      at(laidOut, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), '#e8a05a', sx * 0.3, 0.72, 0.05, 0);
    }
    at(laidOut, new THREE.CylinderGeometry(0.035, 0.04, 0.16, 10), '#fff6e4', 0, 0.74, -0.2, 0.5);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8).scale(1, 1.7, 1), keep(new THREE.MeshBasicMaterial({ color: '#ffcf4a' })));
    flame.position.set(0, 0.87, -0.2);
    laidOut.add(flame);
  }
  /** They sit across from each other: legs under the table, so sitting is a matter of height. */
  const seat = (id: string, dt: number) => {
    const c = sitters.get(id);
    if (!c) return;
    if (id !== 'you' && id !== atTable[0]) { c.placeActivity({ x: TABLE.x + 0.05, y: 0.06, z: TABLE.z - 0.84 }, 0, 'idle', dt, 5); return; }
    const side = id === 'you' ? -1 : 1;
    c.placeActivity({ x: TABLE.x + side * 0.84, y: 0.06, z: TABLE.z }, -side * (Math.PI / 2 - 0.35), 'idle', dt, side + 3);
  };

  // ---- The spots: a soft ring on the floor, a rounded frame on a wall or shelf; brighter on the one being filled.
  const spotMat = keep(new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.6, depthWrite: false }));
  const pickMat = keep(new THREE.MeshBasicMaterial({ color: '#ffb84d', transparent: true, opacity: 0.9, depthWrite: false }));
  const hitMat = keep(new THREE.MeshBasicMaterial({ visible: false }));
  const spots = new Map<string, { marker: THREE.Mesh; hit: THREE.Mesh; group: THREE.Group }>();
  for (const s of slots) {
    const group = new THREE.Group();
    group.position.set(s.at[0], s.at[1], s.at[2]);
    group.rotation.y = s.face;
    scene.add(group);
    const floor = s.kind === 'floor';
    const marker = new THREE.Mesh(floor ? keep(new THREE.RingGeometry(0.42, 0.52, 40)) : keep(new THREE.RingGeometry(0.26, 0.32, 4, 1, Math.PI / 4)), spotMat);
    if (floor) { marker.rotation.x = -Math.PI / 2; marker.position.y = 0.012; } else marker.position.set(0, s.kind === 'shelf' ? 0.25 : 0, 0.07);
    marker.renderOrder = 2;
    group.add(marker);
    const hit = new THREE.Mesh(keep(floor ? new THREE.BoxGeometry(1.1, 1.1, 1.1) : new THREE.BoxGeometry(0.75, 0.75, 0.3)), hitMat);
    hit.position.y = floor ? 0.5 : s.kind === 'shelf' ? 0.25 : 0;
    hit.userData.slot = s.id;
    group.add(hit);
    spots.set(s.id, { marker, hit, group });
  }
  let showSpots = false, picking: string | null = null;

  // ---- Furniture.
  const pieces = new Map<string, { id: string; obj: THREE.Object3D }>();
  const anim: ((t: number) => void)[] = [];
  let placedNow: Readonly<Record<string, string | undefined>> = {};
  const build = (id: string, slotId: string): THREE.Object3D => {
    const o = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = 1, mat?: THREE.Material) => mesh(o, geo, hex, x, y, z, outline, mat);
    switch (id) {
      case 'bench': {
        add(rbox(1.15, 0.09, 0.42, 0.035), '#cdb89c', 0, 0.44, 0);
        for (const sx of [-1, 1]) add(rbox(0.1, 0.42, 0.36, 0.03), '#b29d80', sx * 0.45, 0.21, 0);
        add(rbox(1.15, 0.26, 0.07, 0.03), '#c4ae90', 0, 0.68, -0.18).rotation.x = -0.12;
        for (const sx of [-1, 1]) add(rbox(0.07, 0.36, 0.06, 0.02), '#b29d80', sx * 0.45, 0.58, -0.18);
        break;
      }
      case 'rug': {
        add(new THREE.CylinderGeometry(0.85, 0.85, 0.03, 48).scale(1, 1, 0.62), '#e9dcc4', 0, 0.015, 0, 0.5);
        add(new THREE.CylinderGeometry(0.72, 0.72, 0.035, 48).scale(1, 1, 0.6), '#e08a4a', 0, 0.018, 0, 0);
        add(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 40).scale(1, 1, 0.58), '#f2c47a', 0, 0.02, 0, 0);
        add(new THREE.CylinderGeometry(0.26, 0.26, 0.045, 32).scale(1, 1, 0.56), '#d9603b', 0, 0.022, 0, 0);
        break;
      }
      case 'armchair': {
        const cloth = '#c2603f', dark = '#5a3a2a';
        add(rbox(0.86, 0.32, 0.78, 0.08), cloth, 0, 0.3, 0);
        add(rbox(0.66, 0.14, 0.62, 0.06), '#d9785a', 0, 0.52, 0.05);
        add(rbox(0.86, 0.66, 0.2, 0.09), cloth, 0, 0.72, -0.3).rotation.x = -0.12;
        for (const sx of [-1, 1]) add(rbox(0.16, 0.36, 0.74, 0.07), cloth, sx * 0.39, 0.6, 0.02);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.035, 0.025, 0.14, 10), dark, sx * 0.34, 0.07, sz * 0.3, 0.6);
        add(rbox(0.3, 0.26, 0.1, 0.05), '#f2e3c8', 0.12, 0.72, -0.16).rotation.set(-0.3, 0, 0.25); // a cushion
        break;
      }
      case 'petbed': {
        add(new THREE.TorusGeometry(0.34, 0.11, 14, 36).rotateX(Math.PI / 2).scale(1, 1, 0.82), '#c8955a', 0, 0.12, 0);
        add(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 32).scale(1, 1, 0.82), '#b58450', 0, 0.05, 0, 0.6);
        add(new THREE.SphereGeometry(0.32, 24, 12).scale(1, 0.22, 0.8), '#f2e6d8', 0, 0.11, 0, 0.5);
        add(new THREE.TorusGeometry(0.34, 0.035, 8, 36).rotateX(Math.PI / 2).scale(1, 1, 0.82), '#a8743f', 0, 0.21, 0, 0);
        break;
      }
      case 'plant': {
        add(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 20), '#c7663e', 0, 0.16, 0);
        add(new THREE.TorusGeometry(0.2, 0.03, 8, 24).rotateX(Math.PI / 2), '#b5552f', 0, 0.32, 0, 0.6);
        add(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 20), '#5a3f2e', 0, 0.31, 0, 0);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2, r = 0.09 + (i % 2) * 0.05;
          const leaf = add(new THREE.SphereGeometry(0.11, 12, 8).scale(0.45, 1, 0.22), i % 2 ? '#5f9a52' : '#78b062', Math.cos(a) * r, 0.5 + (i % 3) * 0.06, Math.sin(a) * r, 0.6);
          leaf.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
        }
        for (const [x, y, z, c] of [[0.06, 0.66, 0.04, '#ffd166'], [-0.08, 0.62, -0.02, '#f28fb0'], [0.0, 0.7, -0.08, '#ffffff']] as const) add(new THREE.SphereGeometry(0.04, 10, 8), c, x, y, z, 0.6);
        break;
      }
      case 'mobile': {
        add(rbox(0.7, 0.04, 0.04, 0.015), '#b29d80', 0, 0.38, 0.08);
        add(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 6), '#6b5a4a', 0, 0.5, 0.08, 0);
        const sway = new THREE.Group();
        sway.position.set(0, 0.38, 0.08);
        o.add(sway);
        const shells = ['#f6d6c8', '#f2e6d8', '#e9c9a8', '#d8e6ea', '#f6d6c8'];
        shells.forEach((hex, i) => {
          const x = -0.3 + i * 0.15, len = 0.18 + (i % 2) * 0.12;
          mesh(sway, new THREE.CylinderGeometry(0.004, 0.004, len, 4), '#6b5a4a', x, -len / 2, 0, 0);
          mesh(sway, new THREE.ConeGeometry(0.045, 0.08, 10).rotateX(Math.PI), hex, x, -len - 0.03, 0, 0.6);
        });
        anim.push((t) => { sway.rotation.z = Math.sin(t * 1.3) * 0.06; sway.rotation.x = Math.sin(t * 0.9) * 0.05; });
        break;
      }
      case 'sunwindow': {
        add(new THREE.TorusGeometry(0.34, 0.05, 10, 40), '#f7efe2', 0, 0, 0.06);
        const colours = ['#7fd1c7', '#9ad08a', '#f2c47a', '#a8c8f0', '#d8a8e0', '#7fd1c7'];
        colours.forEach((hex, i) => {
          const seg = new THREE.Mesh(new THREE.CircleGeometry(0.31, 12, (i / 6) * Math.PI * 2, Math.PI / 3), keep(new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.85 })));
          seg.position.z = 0.055;
          o.add(seg);
        });
        for (let i = 0; i < 3; i++) add(rbox(0.62, 0.025, 0.03, 0.01), '#f7efe2', 0, 0, 0.065, 0).rotation.z = (i / 3) * Math.PI;
        // Coloured light on the floor below.
        const pool = new THREE.Group();
        colours.slice(0, 4).forEach((hex, i) => {
          const spot = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), keep(new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.22, depthWrite: false })));
          spot.rotation.x = -Math.PI / 2;
          spot.position.set(-0.25 + i * 0.17, -1.74, 0.9 + (i % 2) * 0.12);
          pool.add(spot);
        });
        o.add(pool);
        break;
      }
      case 'kite': {
        const kite = new THREE.Shape();
        kite.moveTo(0, 0.36); kite.lineTo(0.24, 0.04); kite.lineTo(0, -0.34); kite.lineTo(-0.24, 0.04); kite.closePath();
        add(new THREE.ExtrudeGeometry(kite, { depth: 0.015, bevelEnabled: false }), '#e0605a', 0, 0, 0.04);
        const half = new THREE.Shape();
        half.moveTo(0, 0.36); half.lineTo(0.24, 0.04); half.lineTo(0, 0.04); half.closePath();
        add(new THREE.ExtrudeGeometry(half, { depth: 0.017, bevelEnabled: false }), '#ffd166', 0, 0, 0.042, 0);
        add(rbox(0.02, 0.7, 0.02, 0.008), '#b29d80', 0, 0.01, 0.062, 0);
        add(rbox(0.48, 0.02, 0.02, 0.008), '#b29d80', 0, 0.04, 0.062, 0);
        for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.04, 0.07, 4).rotateZ(Math.PI / 2), ['#5ab0e0', '#ffd166', '#78b062', '#f28fb0'][i]!, 0.02 + Math.sin(i) * 0.04, -0.42 - i * 0.12, 0.06, 0.5);
        break;
      }
      case 'lamp': {
        add(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 18), '#b29d80', 0, 0.03, 0);
        add(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), '#8a6a4a', 0, 0.12, 0, 0.5);
        add(new THREE.SphereGeometry(0.12, 20, 14), '#9fe0b4', 0, 0.3, 0, 1, keep(new THREE.MeshBasicMaterial({ color: '#b8f0c8', transparent: true, opacity: 0.88 })));
        add(new THREE.CylinderGeometry(0.06, 0.04, 0.05, 14), '#b29d80', 0, 0.43, 0, 0.5);
        const glow = new THREE.PointLight(0x9fffc0, 1.6, 2.6, 1.8);
        glow.position.set(0, 0.32, 0.05);
        o.add(glow);
        anim.push((t) => { glow.intensity = 1.5 + Math.sin(t * 2.1) * 0.12; });
        break;
      }
      case 'aquarium': {
        add(rbox(0.5, 0.04, 0.26, 0.015), '#8a6a4a', 0, 0.02, 0);
        add(new THREE.BoxGeometry(0.48, 0.3, 0.24), '#a8d8f0', 0, 0.19, 0, 0.6, keep(new THREE.MeshBasicMaterial({ color: '#9fd6ee', transparent: true, opacity: 0.38, depthWrite: false })));
        add(new THREE.BoxGeometry(0.46, 0.04, 0.22), '#f2dfb0', 0, 0.06, 0, 0);
        for (const [x, c] of [[-0.14, '#f6d6c8'], [0.12, '#e9c9a8']] as const) add(new THREE.ConeGeometry(0.03, 0.05, 10).rotateX(Math.PI), c, x, 0.095, 0.03, 0);
        const weed = add(new THREE.ConeGeometry(0.025, 0.2, 8), '#5f9a52', 0.15, 0.17, -0.05, 0);
        const fish = new THREE.Group();
        o.add(fish);
        mesh(fish, new THREE.SphereGeometry(0.035, 14, 10).scale(1.5, 1, 0.7), '#f28a3a', 0, 0, 0, 0.5);
        mesh(fish, new THREE.ConeGeometry(0.028, 0.05, 8).rotateZ(Math.PI / 2), '#f2a65a', -0.065, 0, 0, 0.4);
        anim.push((t) => {
          const x = Math.sin(t * 0.6) * 0.15;
          fish.position.set(x, 0.2 + Math.sin(t * 1.7) * 0.03, Math.cos(t * 0.6) * 0.05);
          fish.rotation.y = Math.cos(t * 0.6) > 0 ? 0 : Math.PI;
          weed.rotation.z = Math.sin(t * 1.1) * 0.15;
        });
        break;
      }
      // Town life: things found, mended and made.
      case 'reel': {
        for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 24).rotateZ(Math.PI / 2), '#b88a54', sx * 0.09, 0.16, 0);
        add(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 20).rotateZ(Math.PI / 2), '#f2e3c8', 0, 0.16, 0, 0.5);
        for (const [sx, hex] of [[-1, '#8a6239'], [1, '#e0605a']] as const) add(new THREE.CylinderGeometry(0.025, 0.03, 0.14, 10).rotateZ(Math.PI / 2), hex, sx * 0.17, 0.2, 0, 0.6);
        break;
      }
      case 'bell': {
        add(new THREE.CylinderGeometry(0.17, 0.18, 0.04, 24), '#a77e58', 0, 0.02, 0);
        add(new THREE.SphereGeometry(0.15, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), '#8fd8cc', 0, 0.05, 0, 0.8, keep(new THREE.MeshBasicMaterial({ color: '#a8ece0', transparent: true, opacity: 0.6 })));
        add(new THREE.SphereGeometry(0.028, 10, 8), '#a77e58', 0, 0.22, 0, 0.6);
        break;
      }
      case 'jar': {
        add(new THREE.CylinderGeometry(0.08, 0.075, 0.2, 18), '#bfe6ee', 0, 0.1, 0, 0.8, keep(new THREE.MeshBasicMaterial({ color: '#c8eef4', transparent: true, opacity: 0.6 })));
        for (const [x, y, z, hex] of [[-0.07, 0.36, 0.02, '#ffd166'], [0.08, 0.34, 0.03, '#f28fb0'], [0, 0.42, -0.02, '#ffffff'], [0.03, 0.33, 0.07, '#ffd166']] as const) {
          add(new THREE.CylinderGeometry(0.008, 0.008, y - 0.08, 6), '#5f9a52', x * 0.6, y / 2 + 0.02, z * 0.6, 0);
          add(new THREE.IcosahedronGeometry(0.05, 1), hex, x, y, z, 0.6);
        }
        break;
      }
      case 'peas': {
        add(new THREE.CylinderGeometry(0.08, 0.06, 0.18, 18), '#e8d8b8', 0, 0.09, 0);
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.06, y = 0.32 + (i % 3) * 0.06;
          add(new THREE.CylinderGeometry(0.006, 0.006, y - 0.12, 6), '#5f9a52', x * 0.6, y / 2 + 0.06, z * 0.6, 0);
          add(new THREE.IcosahedronGeometry(0.045, 1), ['#f28fb0', '#b58fe0', '#ffd6e6'][i % 3]!, x, y, z, 0.6);
        }
        break;
      }
      case 'flyjar': {
        add(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 18), '#bfe6ee', 0, 0.12, 0, 0.8, keep(new THREE.MeshBasicMaterial({ color: '#c8eef4', transparent: true, opacity: 0.45, depthWrite: false })));
        add(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 18), '#b98f5e', 0, 0.26, 0, 0.7);
        const glow = new THREE.PointLight(0xffe27a, 1, 2.2, 1.8);
        glow.position.set(0, 0.14, 0.08);
        o.add(glow);
        const lights = [0, 1, 2, 3].map((i) => { const m = keep(new THREE.MeshBasicMaterial({ color: '#ffee8a' })), at = [Math.sin(i * 1.9) * 0.05, 0.07 + i * 0.04, Math.cos(i * 1.9) * 0.05] as const; add(new THREE.SphereGeometry(0.018, 8, 6), '#ffee8a', at[0], at[1], at[2], 0, m); return m; });
        const dark = new THREE.Color('#4a4a34'), lit = new THREE.Color('#ffee8a');
        anim.push((t) => { let sum = 0; lights.forEach((m, i) => { const k = Math.max(0, Math.sin(t * 1.4 + i * 1.57)); sum += k; m.color.lerpColors(dark, lit, k); }); glow.intensity = 0.4 + sum * 0.5; });
        break;
      }
      case 'sunflower': {
        add(new THREE.CylinderGeometry(0.2, 0.15, 0.28, 18), '#c2703f', 0, 0.14, 0);
        add(new THREE.CylinderGeometry(0.022, 0.026, 1.15, 8), '#5f9a52', 0, 0.8, 0, 0.6);
        for (const [x, y] of [[-0.12, 0.6], [0.13, 0.85]] as const) add(new THREE.IcosahedronGeometry(0.1, 1), '#6fb05c', x, y, 0, 0.6).scale.set(1.3, 0.45, 0.8);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, m = add(new THREE.IcosahedronGeometry(0.075, 1), '#ffc93c', Math.cos(a) * 0.18, 1.4 + Math.sin(a) * 0.18, 0.06, 0.6); m.scale.set(1.3, 0.8, 0.4); m.rotation.z = a; }
        add(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 18).rotateX(Math.PI / 2), '#6b4226', 0, 1.4, 0.09, 0.7);
        break;
      }
      case 'gold_tooth': {
        add(rbox(0.3, 0.06, 0.2, 0.03), '#7a4a6a', 0, 0.03, 0);
        const tooth = add(rbox(0.12, 0.12, 0.1, 0.04), '#f2c14e', 0, 0.15, 0);
        for (const sx of [-1, 1]) mesh(tooth, new THREE.ConeGeometry(0.03, 0.08, 10).rotateX(Math.PI), '#f2c14e', sx * 0.032, -0.08, 0, 0.6);
        break;
      }
      case 'sandwich_tin': {
        add(rbox(0.34, 0.15, 0.24, 0.03), '#5a8ac0', 0, 0.08, 0);
        add(rbox(0.36, 0.05, 0.26, 0.02), '#7aa8d8', 0, 0.17, 0, 0.6);
        add(rbox(0.1, 0.03, 0.02, 0.01), '#e8e2d4', 0, 0.14, 0.13, 0);
        break;
      }
      case 'odd_boot': {
        add(new THREE.CylinderGeometry(0.075, 0.08, 0.24, 16), '#5f7a4a', -0.05, 0.18, 0);
        add(rbox(0.26, 0.11, 0.14, 0.05), '#5f7a4a', 0.03, 0.07, 0);
        add(new THREE.TorusGeometry(0.076, 0.018, 8, 20).rotateX(Math.PI / 2), '#8aa86a', -0.05, 0.3, 0, 0);
        break;
      }
      case 'blue_key': {
        add(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6).rotateX(Math.PI / 2), '#6b5a4a', 0, 0.2, 0.05, 0);
        for (const sx of [-1, 1]) add(rbox(0.015, 0.24, 0.01, 0.004), '#7fb0d8', sx * 0.03, 0.08, 0.07, 0).rotation.z = sx * 0.24;
        add(new THREE.TorusGeometry(0.055, 0.016, 8, 20), '#e2b44a', 0, -0.06, 0.07, 0.6);
        add(rbox(0.024, 0.2, 0.024, 0.006), '#e2b44a', 0, -0.2, 0.07, 0.6);
        for (const y of [-0.24, -0.29]) add(rbox(0.07, 0.022, 0.02, 0.005), '#e2b44a', 0.04, y, 0.07, 0);
        break;
      }
      case 'bookmark': {
        add(rbox(0.16, 0.44, 0.012, 0.004), '#d9506a', 0, 0, 0.05, 0.6);
        add(rbox(0.11, 0.02, 0.014, 0.003), '#fff6e4', 0, 0.08, 0.052, 0); add(rbox(0.11, 0.02, 0.014, 0.003), '#fff6e4', 0, 0.02, 0.052, 0);
        add(new THREE.CylinderGeometry(0.012, 0.03, 0.12, 8), '#ffd166', 0, -0.28, 0.05, 0.5);
        break;
      }
      case 'books': {
        const hexes = ['#c2603f', '#5a8ac0', '#e8b84a', '#6aa060', '#a86ab0', '#d9786a'];
        let x = -0.3;
        hexes.forEach((hex, i) => {
          const h = 0.22 + ((i * 37) % 9) / 100, w = 0.06 + ((i * 13) % 3) / 100;
          const b = add(rbox(w, h, 0.16, 0.008), hex, x + w / 2, h / 2, 0, 0.6);
          if (i === hexes.length - 1) { b.rotation.z = -0.35; b.position.x += 0.05; b.position.y -= 0.01; }
          x += w + 0.008;
        });
        add(rbox(0.04, 0.2, 0.14, 0.01), '#8a6a4a', x + 0.12, 0.1, 0, 0.6); // a bookend
        break;
      }
      case 'cup': {
        const blue = '#5f9fd0', gold = '#f2c14e';
        add(new THREE.CylinderGeometry(0.17, 0.12, 0.03, 24), '#fff6e4', 0, 0.02, 0, 0.6);
        add(new THREE.CylinderGeometry(0.12, 0.08, 0.15, 24), blue, 0, 0.11, 0);
        add(new THREE.CylinderGeometry(0.105, 0.105, 0.01, 24), '#fff6e4', 0, 0.186, 0, 0);
        add(new THREE.TorusGeometry(0.05, 0.016, 8, 20), '#8fd8cc', -0.13, 0.12, 0, 0.6);
        for (const [x, r] of [[-0.03, 0.5], [0.02, -0.35], [0.05, 0.45]] as const) add(rbox(0.012, 0.08, 0.01, 0.003), gold, x, 0.1 + x, 0.105, 0).rotation.z = r;
        break;
      }
      case 'kite': {
        const k = add(new THREE.CylinderGeometry(0.27, 0.27, 0.012, 4).rotateX(Math.PI / 2), '#e0605a', 0, 0.04, 0.06);
        k.scale.y = 1.25;
        add(rbox(0.012, 0.66, 0.012, 0.003), '#8a6239', 0, 0.04, 0.075, 0); add(rbox(0.52, 0.012, 0.012, 0.003), '#8a6239', 0, 0.08, 0.075, 0);
        add(rbox(0.16, 0.14, 0.014, 0.004), '#ffd166', 0.09, -0.06, 0.07, 0);
        for (let i = 0; i < 3; i++) add(rbox(0.09, 0.03, 0.012, 0.004), i % 2 ? '#ffd166' : '#5f9fd0', Math.sin(i * 2) * 0.05, -0.36 - i * 0.07, 0.06, 0).rotation.z = i % 2 ? 0.4 : -0.4;
        break;
      }
      case 'sign': {
        add(rbox(0.7, 0.36, 0.025, 0.02), '#5f9fd0', 0, 0, 0.04);
        add(rbox(0.62, 0.28, 0.01, 0.01), '#fff6e4', 0, 0, 0.056, 0);
        for (const [y, w] of [[0.06, 0.44], [-0.05, 0.3]] as const) add(rbox(w, 0.05, 0.008, 0.003), '#3f6f98', 0, y, 0.063, 0);
        break;
      }
      case 'watch': {
        add(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 28).rotateX(Math.PI / 2), '#d9a441', 0, 0.15, 0);
        add(new THREE.CylinderGeometry(0.108, 0.108, 0.01, 28).rotateX(Math.PI / 2), '#fff6e4', 0, 0.15, 0.018, 0);
        add(rbox(0.012, 0.075, 0.006, 0.002), '#3a2e2a', 0, 0.185, 0.026, 0); add(rbox(0.055, 0.012, 0.006, 0.002), '#3a2e2a', 0.025, 0.15, 0.026, 0);
        add(new THREE.TorusGeometry(0.03, 0.009, 8, 16), '#d9a441', 0, 0.31, 0, 0.5);
        break;
      }
      case 'harmonica': {
        add(rbox(0.34, 0.09, 0.09, 0.02), '#c9ced4', 0, 0.06, 0); add(rbox(0.35, 0.03, 0.095, 0.004), '#a83a2c', 0, 0.06, 0, 0);
        for (let i = 0; i < 7; i++) add(rbox(0.022, 0.018, 0.004, 0.001), '#2a2630', -0.12 + i * 0.04, 0.06, 0.049, 0);
        break;
      }
      case 'cake_figure': {
        add(new THREE.CylinderGeometry(0.13, 0.14, 0.04, 22), '#fff6e4', 0, 0.02, 0);
        for (const [x, hex] of [[-0.05, '#ffffff'], [0.05, '#3a3f56']] as const) { add(new THREE.ConeGeometry(x < 0 ? 0.06 : 0.04, 0.17, 14), hex, x, 0.125, 0, 0.6); add(new THREE.SphereGeometry(0.032, 12, 10), '#f0c8a8', x, 0.225, 0, 0.5); }
        break;
      }
      case 'scarf': {
        add(rbox(0.11, 0.56, 0.03, 0.02), '#d9786a', -0.05, -0.04, 0.07); add(rbox(0.11, 0.4, 0.03, 0.02), '#d9786a', 0.07, 0.04, 0.08);
        for (const [x, y] of [[-0.05, 0.08], [-0.05, -0.12], [0.07, 0.06], [0.07, -0.08]] as const) add(rbox(0.112, 0.045, 0.034, 0.01), '#ffe3a3', x, y, x > 0 ? 0.081 : 0.071, 0);
        break;
      }
      default: {
        // Whatever you made with your hands: the same model as in the book (render/craftmodels.ts).
        if (!modelFor(id)) { add(rbox(0.3, 0.3, 0.3, 0.05), '#cdb89c', 0, 0.15, 0); break; }
        const m = lifeModel(id), kind = slots.find((s) => s.id === slotId)?.kind, box = new THREE.Box3().setFromObject(m), at = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
        const k = (ROOMY[id] ?? (kind === 'floor' ? 0.92 : kind === 'wall' ? 0.62 : 0.42)) / Math.max(size.x, size.y, size.z);
        m.position.set(-at.x * k, (kind === 'wall' ? -at.y : -box.min.y) * k, (kind === 'wall' ? -box.min.z : -at.z) * k + (kind === 'wall' ? 0.05 : 0));
        m.scale.multiplyScalar(k);
        m.traverse((x) => { if ((x as THREE.Mesh).isMesh) x.castShadow = x.receiveShadow = true; });
        o.add(m);
      }
    }
    o.userData.slot = slotId;
    return o;
  };
  const setPlaced = (placed: Readonly<Record<string, string | undefined>>) => {
    placedNow = { ...placed };
    for (const s of slots) {
      const want = placed[s.id], have = pieces.get(s.id);
      if (have?.id === want) continue;
      if (have) { have.obj.removeFromParent(); pieces.delete(s.id); }
      if (want) {
        const obj = build(want, s.id);
        spots.get(s.id)!.group.add(obj);
        pieces.set(s.id, { id: want, obj });
      }
    }
    for (const p of pets3) p.target = null; // they find their way round the new things
  };

  // ---- The pets: wander between free spots of floor, nap on the pet bed or the rug, answer care.
  const pets3 = pets.map((p, i) => {
    const view = new PetView(kit, p.kind, 2.3 + i, p.coat, p.collar);
    scene.add(view.group);
    view.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    return { view, pos: new THREE.Vector3(-0.6 + i * 0.9, 0, 1.2), facing: 0.4, target: null as THREE.Vector3 | null, wait: 0.5 + i, mood: null as PetMood | null, moodT: 0, naps: 0, greeting: false };
  });
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const floorPiece = (id: string) => slots.find((s) => s.id === id && s.kind === 'floor');
  const blocked = (x: number, z: number) => {
    for (const s of slots) {
      const f = placedNow[s.id];
      if (s.kind !== 'floor' || !f || f === 'rug' || f === 'petbed') continue;
      if (Math.hypot(x - s.at[0], z - s.at[2]) < 0.75) return true;
    }
    return false;
  };
  const pickTarget = (i: number): THREE.Vector3 => {
    // Now and then a nap: on the pet bed, else the rug.
    const nap = Object.entries(placedNow).find(([, f]) => f === 'petbed') ?? Object.entries(placedNow).find(([, f]) => f === 'rug');
    if (nap && rand() < 0.35) { const s = floorPiece(nap[0]); if (s) return new THREE.Vector3(s.at[0] + (i % 2 ? 0.15 : -0.1), 0, s.at[2] + 0.05); }
    for (let k = 0; k < 12; k++) {
      const x = -2.4 + rand() * (WIDE - 1.2), z = -1.7 + rand() * 3.8;
      if (!blocked(x, z)) return new THREE.Vector3(x, 0, z);
    }
    return new THREE.Vector3(0, 0, 1.4);
  };

  // ---- The camera: a three-quarter view from the front right, turned a little by a drag or the right stick.
  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  const look = new THREE.Vector3(attic ? 1.5 : -0.1, attic ? 1.15 : 0.95, -0.35), wide = look.clone(), close = new THREE.Vector3(TABLE.x, 1.0, TABLE.z);
  let near = 0;
  let yaw = 0, yawGoal = 0, turnRate = 0, insetPx = 0;
  const YAW = { base: 0.42, span: 0.4 } as const;
  const frameCam = () => {
    const a = YAW.base + yaw;
    // Far enough back to fit the room's width on a narrow screen as well as a wide one.
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 400;
    const free = Math.max(0.6, (w - insetPx) / h); // the aspect of the part the panels leave
    const dist = (attic ? 11.2 : 7.4) + Math.max(0, 1.5 - free) * 3.4 - near * 3.9;
    look.lerpVectors(wide, close, near);
    cam.position.set(look.x + Math.sin(a) * dist, look.y + 2.9 - near * 1.9 + Math.max(0, 1.5 - free) * 1.0, look.z + Math.cos(a) * dist);
    cam.lookAt(look);
    if (insetPx > 0) cam.setViewOffset(w, h, insetPx / 2, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  };
  const size = () => {
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 400;
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) renderer.setSize(w, h, false);
    if (Math.abs(cam.aspect - w / h) > 1e-3) { cam.aspect = w / h; }
  };
  size();
  frameCam();

  // Drag to turn; a click without a drag picks a spot.
  let down: { x: number; y: number; yaw: number; moved: boolean } | null = null;
  let pickCb: ((slot: string) => void) | null = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, yaw: yawGoal, moved: false }; };
  const onMove = (e: PointerEvent) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 6 || Math.abs(e.clientY - down.y) > 6) down.moved = true;
    if (down.moved) yawGoal = Math.max(-YAW.span, Math.min(YAW.span, down.yaw - dx * 0.004));
  };
  const onUp = (e: PointerEvent) => {
    const was = down;
    down = null;
    if (!was || was.moved || !pickCb) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const targets: THREE.Object3D[] = [];
    for (const s of spots.values()) targets.push(s.hit);
    for (const p of pieces.values()) targets.push(p.obj);
    const hit = ray.intersectObjects(targets, true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && o.userData.slot === undefined) o = o.parent;
    if (o) pickCb(o.userData.slot as string);
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  let raf = 0, last = performance.now(), time = 0, dead = false;
  const reduce = () => document.body.classList.contains('reduce-motion');
  const MOOD_SECS = 1.4;
  const tmp = new THREE.Vector3();
  const frame = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    size();
    yawGoal = Math.max(-YAW.span, Math.min(YAW.span, yawGoal + turnRate * dt));
    yaw += (yawGoal - yaw) * Math.min(1, dt * 6);
    near += ((atTable.length ? 1 : 0) - near) * Math.min(1, dt * 3);
    if (near < 0.002) near = 0;
    frameCam();
    if (atTable.length) for (const id of [...atTable, 'you']) seat(id, dt);
    // Spots: shown while arranging, pulsing; the one being filled brighter.
    const pulse = 0.45 + Math.sin(time * 3.2) * 0.2;
    spotMat.opacity = pulse;
    for (const [id, s] of spots) {
      s.marker.visible = showSpots && (picking === id || !pieces.has(id));
      s.marker.material = picking === id ? pickMat : spotMat;
      s.marker.scale.setScalar(picking === id ? 1.08 + Math.sin(time * 5) * 0.05 : 1);
    }
    for (const a of anim) a(reduce() ? 0 : time);
    if (hearth && blaze) { const k = reduce() ? 1 : 1 + Math.sin(time * 9) * 0.08 + Math.sin(time * 23) * 0.05; hearth.intensity = 2.4 * k; blaze.scale.set(1, k, 1); }
    // Pets.
    pets3.forEach((p, i) => {
      let moving = false, hop = 0, spin = 0, sway = 0;
      if (p.mood) {
        p.moodT += dt;
        const f = p.moodT / MOOD_SECS;
        // Turn to face the camera.
        tmp.copy(cam.position).sub(p.pos);
        const want = Math.atan2(tmp.x, tmp.z);
        let d = want - p.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
        p.facing += d * Math.min(1, dt * 8);
        if (f >= 1) { p.mood = null; p.wait = 1.5; }
        else if (!reduce()) {
          if (p.mood === 'feed') { hop = Math.abs(Math.sin(f * Math.PI * 3)) * 0.16 * (1 - f); moving = true; }
          else if (p.mood === 'play') { hop = Math.sin(f * Math.PI) * 0.3; spin = f * Math.PI * 2; }
          else sway = Math.sin(f * Math.PI * 4) * 0.25 * (1 - f);
        }
      } else if (p.target) {
        tmp.copy(p.target).sub(p.pos);
        const d = Math.hypot(tmp.x, tmp.z);
        if (d < 0.05) { p.target = null; p.wait = 3 + rand() * 6; if (p.greeting) { p.greeting = false; p.mood = 'play'; p.moodT = 0; } }
        else {
          const sp = Math.min(0.75, d * 2) * dt;
          p.pos.x += (tmp.x / d) * sp; p.pos.z += (tmp.z / d) * sp;
          const want = Math.atan2(tmp.x, tmp.z);
          let a = want - p.facing; a = Math.atan2(Math.sin(a), Math.cos(a));
          p.facing += a * Math.min(1, dt * 6);
          moving = true;
        }
      } else if ((p.wait -= dt) <= 0) p.target = pickTarget(i);
      // Standing on the pet bed or the rug: a little higher.
      let floorY = 0;
      for (const s of slots) {
        const f = placedNow[s.id];
        if (s.kind === 'floor' && (f === 'petbed' || f === 'rug') && Math.hypot(p.pos.x - s.at[0], p.pos.z - s.at[2]) < (f === 'petbed' ? 0.3 : 0.6)) floorY = Math.max(floorY, f === 'petbed' ? 0.12 : 0.03);
      }
      p.view.update({ x: p.pos.x, y: floorY, z: p.pos.z }, p.facing + spin + sway, moving, false, dt, time);
      p.view.group.position.y = floorY + hop;
    });
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(frame);

  return {
    setPlaced,
    setSpots(show, pick) { showSpots = show; picking = pick; },
    onPick(f) { pickCb = f; },
    greet(i) {
      const p = pets3[i];
      if (!p) return;
      p.pos.set(-ROOM.w / 2 + 0.35, 0, DOOR.z + i * 0.3); p.facing = Math.PI / 2;
      p.target = new THREE.Vector3(-1.1 + i * 0.5, 0, 1.3); p.mood = null; p.greeting = true;
    },
    react(i, mood) { const p = pets3[i]; if (p) { p.mood = mood; p.moodT = 0; p.target = null; } },
    petScreen(i) {
      const p = pets3[i];
      if (!p) return null;
      tmp.set(p.pos.x, 0.75, p.pos.z).project(cam);
      return { x: ((tmp.x + 1) / 2) * canvas.clientWidth, y: ((1 - tmp.y) / 2) * canvas.clientHeight };
    },
    inset(px) { insetPx = Math.max(0, px); },
    turn(rate) { turnRate = rate * 0.8; },
    info() {
      return {
        pieces: Object.fromEntries([...pieces].map(([s, p]) => [s, p.id])),
        pets: pets3.map((p) => ({ kind: p.view.kind, idle: p.view.idle, x: p.pos.x, z: p.pos.z })),
        spots: showSpots,
        // Where each spot is on the canvas (CSS px), so a test can click it.
        screen: Object.fromEntries([...spots].map(([id, sp]) => {
          sp.hit.getWorldPosition(tmp).project(cam);
          return [id, { x: ((tmp.x + 1) / 2) * canvas.clientWidth, y: ((1 - tmp.y) / 2) * canvas.clientHeight }];
        })),
      };
    },
    table(guests, laid) {
      laidOut.visible = laid;
      if (guests.join() === atTable.join() || !figure) return;
      extra.visible = guests.length > 1;
      for (const c of sitters.values()) c.group.visible = false;
      atTable = [...guests];
      for (const id of guests.length ? [...guests, 'you'] : []) {
        let c = sitters.get(id);
        if (!c) { c = figure(id); sitters.set(id, c); scene.add(c.group); }
        c.group.visible = true;
      }
    },
    paint(wall, low) { for (const m of walls) m.material = kit.variant(wall); for (const m of lows) m.material = kit.variant(low); },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
