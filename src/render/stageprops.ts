import * as THREE from 'three';
import type { StoryBlock } from '../sim/dayplan';
import type { StageProp } from '../sim/stage';
import type { Kit } from './kit';
import { paintSculpt, sculptGeometry, type Prim, type V3 } from './petsculpt';

type Part = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, rot?: number) => unknown;
/** Lumi's kite, up over the roofs, with a yellow patch where a clock went through it. */
function kiteAt(part: Part, w: number): void {
  const box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);
  const sail = new THREE.CylinderGeometry(w / 2, w / 2, 0.05, 4).rotateX(Math.PI / 2);
  sail.scale(1, 1.3, 1);
  part(sail, '#e0605a', 0, 0, 0);
  part(box(w * 0.3, w * 0.26, 0.08), '#ffd166', w * 0.16, -w * 0.1, 0);
  for (let i = 0; i < 6; i++) part(box(0.34, 0.12, 0.04).rotateZ(i % 2 ? 0.5 : -0.5), i % 2 ? '#ffd166' : '#5f9fd0', Math.sin(i * 1.3) * 0.3, -w * 0.8 - i * 0.5, 0);
}
/** A small black post office stove, one leg shorter than the others and half a slate under it. */
function stoveAt(part: Part, x: number, z: number): void {
  const iron = '#33323a';
  part(new THREE.BoxGeometry(0.52, 0.62, 0.46), iron, x, 0.52, z);
  part(new THREE.BoxGeometry(0.6, 0.07, 0.54), '#45444d', x, 0.86, z);
  part(new THREE.BoxGeometry(0.28, 0.24, 0.03), '#e8894a', x, 0.5, z + 0.24);
  part(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 10), iron, x, 1.32, z - 0.1);
  for (const sx of [-0.2, 0.2]) for (const sz of [-0.17, 0.17]) part(new THREE.BoxGeometry(0.07, 0.24, 0.07), iron, x + sx, 0.12, z + sz);
  part(new THREE.BoxGeometry(0.2, 0.04, 0.16), '#7d8894', x + 0.2, 0.03, z + 0.17);
}
/** The waiting board of a post office: a painted board with names on it in chalk, some of them crossed out. */
function boardAt(part: Part, x: number, y: number, z: number, size: number): void {
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w * size, h * size, d * size);
  part(box(1.2, 0.92, 0.05), '#8a5a34', x, y, z);
  part(box(1.08, 0.8, 0.03), '#2f4a40', x, y, z + 0.03 * size);
  for (let k = 0; k < 6; k++) {
    const w = 0.5 + ((k * 7) % 4) * 0.1, ly = y + (0.28 - k * 0.115) * size;
    part(box(w, 0.04, 0.012), '#f4efe2', x - (0.46 - w / 2) * size, ly, z + 0.05 * size);
    if (k % 3 !== 2) part(box(w + 0.08, 0.014, 0.012), '#e0a060', x - (0.46 - w / 2) * size, ly, z + 0.06 * size);
  }
}

/** The things of a cut scene: the company's little red van, the mail boat that takes back what was not delivered, a small white box, a gull, an old envelope, a new letter (`mail`), a lantern, a lighthouse lamp (`flash`), its lens,
 * and a doorway that was bricked up, its little iron door shut (`wall`) or open (`hole`). They face +z. */
export function makeStageProp(kit: Kit, id: StageProp): THREE.Group {
  const g = new THREE.Group();
  const part = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, rot = 0) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.rotation.y = rot;
    m.castShadow = true;
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.9)));
    g.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  if (id === 'van') {
    part(box(2, 1.45, 2.9), '#c8402f', 0, 1.2, -0.55);
    part(box(1.96, 0.75, 1.2), '#c8402f', 0, 0.85, 1.45);
    part(box(1.8, 0.62, 0.7), '#bfe0ec', 0, 1.5, 1.08);
    part(box(2.06, 0.3, 2.4), '#fff6e4', 0, 1.35, -0.6);
    part(box(0.72, 0.42, 0.03), '#c8402f', 0, 1.35, -2.02);
    for (const x of [-0.65, 0.65]) part(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12).rotateX(Math.PI / 2), '#ffe9a8', x, 0.85, 2.07);
    part(box(1.9, 0.16, 0.12), '#5a5f6c', 0, 0.5, 2.08);
    for (const x of [-0.95, 0.95]) for (const z of [-1.2, 1.3]) part(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 16).rotateZ(Math.PI / 2), '#33323a', x, 0.4, z);
  } else if (id === 'boat') {
    const hull = new THREE.CylinderGeometry(1.35, 0.95, 1.3, 18).scale(1, 1, 2.5);
    part(hull, '#2f5d7c', 0, 0.35, 0);
    part(new THREE.CylinderGeometry(1.42, 1.38, 0.16, 18).scale(1, 1, 2.5), '#fff6e4', 0, 1.02, 0);
    part(box(1.5, 1.35, 1.7), '#fff6e4', 0, 1.75, -0.7);
    part(box(1.75, 0.14, 2), '#c8402f', 0, 2.48, -0.7);
    part(box(1.1, 0.5, 0.05), '#bfe0ec', 0, 1.95, 0.17);
    part(new THREE.CylinderGeometry(0.2, 0.24, 1, 12), '#c8402f', 0, 3, -1);
    for (const [x, z] of [[-0.4, 1.5], [0.35, 1.7], [0, 2.3]] as const) part(box(0.62, 0.5, 0.62), '#b88a54', x, 1.3, z, x);
  } else if (id === 'gull') {
    makeGull(kit, g);
  } else if (id === 'envelope') {
    part(box(0.42, 0.04, 0.28), '#b08a5c', 0, 0, 0);
    part(box(0.08, 0.05, 0.08), '#a83a2c', 0.13, 0.005, -0.06);
  } else if (id === 'mail') {
    part(box(0.5, 0.05, 0.34), '#fffdf6', 0, 0, 0).rotation.x = 0.25;
    part(box(0.09, 0.06, 0.1), '#c8402f', 0.16, -0.015, -0.08).rotation.x = 0.25;
  } else if (id === 'flash') {
    // A lighthouse lamp, seen from far off.
    for (const [r, opacity] of [[0.95, 1], [1.7, 0.4], [3, 0.16]] as const) g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshBasicMaterial({ color: '#ffeaa0', transparent: opacity < 1, opacity, depthWrite: opacity === 1, fog: false })));
  } else if (id === 'lens') {
    // The lens of a lighthouse: rings of thick glass in a brass frame.
    for (const [y, r] of [[0.16, 0.34], [0.32, 0.43], [0.5, 0.48], [0.68, 0.43], [0.84, 0.34]] as const) part(new THREE.TorusGeometry(r * 0.72, 0.1, 10, 22).rotateX(Math.PI / 2), '#a8dce8', 0, y, 0);
    part(new THREE.CylinderGeometry(0.24, 0.24, 0.8, 16), '#dff6fa', 0, 0.5, 0);
    for (const y of [0.04, 0.97]) part(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 18), '#d9a441', 0, y, 0);
    for (let k = 0; k < 4; k++) part(box(0.06, 0.94, 0.06), '#d9a441', Math.cos(k * Math.PI / 2 + 0.78) * 0.43, 0.5, Math.sin(k * Math.PI / 2 + 0.78) * 0.43);
  } else if (id === 'bluedoor') {
    // What was under the plaster: a blue door in its frame, the brass slot in the middle of it, and the lintel's old lamp lit.
    part(box(1.72, 2.4, 0.16), '#fff6e4', 0, 1.2, 0);
    part(box(1.34, 2.16, 0.18), '#1766d6', 0, 1.08, 0.03);
    for (const y of [0.52, 1.72]) for (const x of [-0.32, 0.32]) part(box(0.46, y > 1 ? 0.62 : 0.6, 0.05), '#2f86f2', x, y, 0.12);
    part(box(0.52, 0.18, 0.05), '#e2b44a', 0, 1.16, 0.14); part(box(0.36, 0.05, 0.03), '#3a2e2a', 0, 1.16, 0.17);
    part(new THREE.SphereGeometry(0.06, 12, 10), '#e2b44a', 0.54, 1.02, 0.16);
    part(box(1.9, 0.12, 0.6), '#a89a86', 0, 0.06, 0.3);
    g.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffdf8a' }))));
    g.children[g.children.length - 1]!.position.set(0, 2.56, 0.22);
  } else if (id === 'kite') {
    kiteAt(part, 2.6);
  } else if (id === 'tin') {
    // A biscuit tin, full to the lid with letters standing on edge.
    part(box(0.62, 0.3, 0.42), '#a83a2c', 0, 0.15, 0); part(box(0.64, 0.05, 0.44), '#e2b44a', 0, 0.29, 0);
    for (let k = 0; k < 9; k++) part(box(0.5, 0.2, 0.022), k % 3 ? '#fffdf6' : '#f2e6c8', 0, 0.36 + (k % 2) * 0.02, -0.16 + k * 0.04);
  } else if (id === 'sack') {
    // A mail sack, flat from forty years of waiting, tied at the neck, with its label.
    part(new THREE.SphereGeometry(0.42, 20, 14).scale(1.15, 0.42, 0.8), '#8d8a80', 0, 0.17, 0);
    part(new THREE.CylinderGeometry(0.17, 0.09, 0.2, 14).rotateZ(Math.PI / 2), '#8d8a80', 0.55, 0.2, 0);
    part(new THREE.TorusGeometry(0.1, 0.03, 8, 16).rotateY(Math.PI / 2), '#a83a2c', 0.47, 0.2, 0);
    part(box(0.26, 0.02, 0.17), '#f2e6c8', -0.02, 0.35, 0.1).rotation.x = 0.2;
  } else if (id === 'table') {
    part(box(2.1, 0.1, 1.1), '#a9764a', 0, 0.85, 0);
    part(box(0.8, 0.02, 1.16), '#fff6e4', 0, 0.91, 0);
    for (const x of [-0.9, 0.9]) for (const z of [-0.42, 0.42]) part(box(0.1, 0.8, 0.1), '#8a5c38', x, 0.4, z);
  } else if (id === 'chair') {
    // A kitchen chair with an old cushion on it, facing +z.
    part(box(0.66, 0.07, 0.62), '#8a5c38', 0, 0.44, 0);
    part(new THREE.SphereGeometry(0.33, 18, 12).scale(1, 0.3, 0.92), '#a8506a', 0, 0.54, 0.01);
    for (const x of [-0.27, 0.27]) { part(box(0.07, 0.44, 0.07), '#7a4f30', x, 0.22, 0.25); part(box(0.07, 1.16, 0.07), '#7a4f30', x, 0.58, -0.27); }
    for (const y of [0.76, 1.04]) part(box(0.5, 0.12, 0.05), '#8a5c38', 0, y, -0.27);
  } else if (id === 'rowboat') {
    // A small open boat, tarred outside: two benches, a pair of oars, and a number burned into the side.
    part(new THREE.CylinderGeometry(0.8, 0.52, 0.72, 22, 1).scale(1, 1, 2.6), '#4a3a30', 0, 0.36, 0);
    part(new THREE.TorusGeometry(0.8, 0.055, 8, 30).rotateX(Math.PI / 2).scale(1, 1, 2.6), '#d9b27c', 0, 0.74, 0);
    part(new THREE.CylinderGeometry(0.72, 0.72, 0.03, 22).scale(1, 1, 2.6), '#a97f50', 0, 0.725, 0);
    for (const z of [-0.75, 0.55]) part(box(1.36, 0.07, 0.32), '#c9a06a', 0, 0.86, z);
    for (const x of [-1, 1]) {
      const oar = new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8).rotateZ(Math.PI / 2 - x * 0.28);
      part(oar, '#d9b27c', x * 1.35, 0.72, 0.1);
      part(box(0.42, 0.04, 0.17), '#d9b27c', x * 2.35, 0.42, 0.1);
      part(box(0.03, 0.26, 0.07), '#ffe9a8', x * 0.72, 0.5, 0.5);
    }
  } else if (id === 'ledger') {
    // A big account book, open, with a red ribbon.
    part(box(1.02, 0.06, 0.7), '#6b2f2a', 0, 0.03, 0);
    for (const x of [-0.24, 0.24]) part(box(0.46, 0.07, 0.62), '#f7edd2', x, 0.09, 0);
    for (const x of [-0.24, 0.24]) for (let k = 0; k < 5; k++) part(box(0.34, 0.006, 0.02), '#8a7a66', x, 0.128, -0.2 + k * 0.1);
    part(box(0.04, 0.012, 0.86), '#c8402f', 0.02, 0.13, 0.08);
  } else if (id === 'urn') {
    // The box they vote in: oak, with a slot, and a brass lock.
    part(box(0.84, 0.62, 0.62), '#8a5c38', 0, 0.31, 0);
    part(box(0.92, 0.09, 0.7), '#6e4526', 0, 0.66, 0);
    part(box(0.36, 0.012, 0.06), '#14121a', 0, 0.71, 0);
    part(box(0.16, 0.2, 0.03), '#d9a441', 0, 0.46, 0.325);
  } else if (id === 'plaque') {
    part(box(1.3, 1.5, 0.46), '#9a958c', 0, 0.75, 0);
    part(box(1.02, 0.86, 0.05), '#d9a441', 0, 0.88, 0.24);
    for (let k = 0; k < 5; k++) part(box(0.72 - (k % 2) * 0.16, 0.045, 0.02), '#6e4a1c', 0, 1.18 - k * 0.14, 0.27);
  } else if (id === 'goat') {
    // Mrs Lindgren: white, a brown patch, a beard, horns, a bell, and something white in her mouth.
    part(box(0.42, 0.44, 0.86), '#f2ece0', 0, 0.66, 0);
    part(box(0.44, 0.2, 0.34), '#8a5c38', 0, 0.79, -0.18);
    for (const x of [-0.14, 0.14]) for (const z of [-0.32, 0.32]) { part(box(0.1, 0.46, 0.1), '#f2ece0', x, 0.25, z); part(box(0.11, 0.08, 0.11), '#3a3030', x, 0.04, z); }
    part(box(0.24, 0.42, 0.24).rotateX(0.5), '#f2ece0', 0, 0.98, 0.48);
    part(box(0.26, 0.24, 0.42), '#f2ece0', 0, 1.2, 0.68);
    part(box(0.2, 0.12, 0.1), '#d8a89a', 0, 1.15, 0.92);
    part(box(0.1, 0.2, 0.05), '#d9d0c0', 0, 1, 0.82);
    for (const x of [-1, 1]) {
      part(new THREE.ConeGeometry(0.05, 0.3, 8).rotateX(-0.6), '#6a5a4a', x * 0.08, 1.44, 0.54);
      part(box(0.2, 0.05, 0.1).rotateZ(x * -0.3), '#f2ece0', x * 0.22, 1.26, 0.56);
      part(new THREE.SphereGeometry(0.035, 10, 8), '#14121a', x * 0.13, 1.25, 0.74);
    }
    part(box(0.08, 0.16, 0.06).rotateX(-0.5), '#f2ece0', 0, 0.94, -0.46);
    part(new THREE.CylinderGeometry(0.04, 0.08, 0.12, 12), '#d9a441', 0, 0.84, 0.64);
    part(box(0.26, 0.015, 0.16), '#ffffff', 0.12, 1.09, 0.98);
  } else if (id === 'gate' || id === 'opengate') {
    // The old gate by the river: two stone posts, iron bars, a lock with a big keyhole, and a birch that has grown up through it.
    for (const x of [-2.4, 2.4]) { part(box(0.7, 3, 0.7), '#8d877e', x, 1.5, 0); part(box(0.9, 0.22, 0.9), '#a59e92', x, 3.1, 0); }
    for (const s of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(s * 2.05, 0, 0);
      if (id === 'opengate') wing.rotation.y = s * 1.25;
      g.add(wing);
      const bar = (w: number, h: number, d: number, x: number, y: number, hex = '#4c5a63') => wing.add(part(box(w, h, d), hex, x, y, 0));
      for (const y of [0.35, 1.45, 2.35]) bar(1.98, 0.12, 0.1, -s * 1.02, y);
      for (let k = 0; k < 7; k++) bar(0.07, 2.35, 0.07, -s * (0.12 + k * 0.3), 1.35);
      if (s > 0) { bar(0.34, 0.42, 0.16, -1.86, 1.42, '#37424a'); bar(0.07, 0.14, 0.18, -1.86, 1.4, '#14121a'); }
    }
    part(new THREE.CylinderGeometry(0.07, 0.11, 3.6, 10), '#eee8dc', -1.5, 1.8, 0.24);
    for (const [y, r] of [[0.7, 0.3], [1.3, 1.9], [2.1, 0.9], [2.7, 2.6]] as const) part(box(0.12, 0.05, 0.2), '#3a3030', -1.5, y, 0.26, r);
    for (const [x, y, z, r] of [[-1.5, 3.7, 0.24, 0.7], [-1.95, 3.3, 0.4, 0.46], [-1.05, 3.4, 0.1, 0.5]] as const) part(new THREE.IcosahedronGeometry(r, 1), '#8fae5a', x, y, z);
  } else if (id === 'stove') {
    stoveAt(part, 0, 0);
  } else if (id === 'board') {
    for (const x of [-0.5, 0.5]) part(box(0.08, 1.5, 0.08), '#6e4a2c', x, 0.75, 0);
    boardAt(part, 0, 1.25, 0.06, 1);
  } else if (id === 'barn' || id === 'fullbarn') {
    // An old sledge barn with the roof gone, and in it the insides of post offices, side by side: stove, counter, clock and waiting board. The twelfth bay is empty (`barn`) or not (`fullbarn`).
    part(box(18.6, 3.4, 0.16), '#7a5636', 0, 1.7, -1.9);
    for (const x of [-9.3, 9.3]) part(box(0.16, 3.4, 3.8), '#7a5636', x, 1.7, 0);
    part(box(18.8, 0.2, 0.24), '#5a3f28', 0, 3.45, -1.85);
    part(box(18.4, 0.06, 3.7), '#a5845c', 0, 0.03, 0);
    for (let k = 0; k < 12; k++) {
      const x = -8.52 + k * 1.55;
      if (k) part(box(0.1, 2.6, 1.6), '#5a3f28', x - 0.775, 1.3, -1.1);
      if (k === 11 && id === 'barn') continue;
      part(box(1.4, 2.5, 0.04), ['#d9cba6', '#a9bfae', '#c9a58e', '#b4bccb'][k % 4]!, x, 1.3, -1.78);
      stoveAt(part, x - 0.36, -1.3);
      part(box(0.72, 0.8, 0.5), '#8a5a34', x + 0.3, 0.46, -0.75);
      part(box(0.8, 0.07, 0.58), '#c08a54', x + 0.3, 0.9, -0.75);
      part(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 18).rotateX(Math.PI / 2), '#fffaf0', x - 0.36, 2.3, -1.7);
      part(box(0.025, 0.12, 0.02), '#2a2622', x - 0.36, 2.35, -1.66);
      boardAt(part, x + 0.25, 1.75, -1.7, 0.72);
    }
  } else if (id === 'suitcase') {
    // An old brown suitcase with two straps, brass corners, and a label tied to the handle.
    part(box(0.96, 0.62, 0.3), '#8a5a34', 0, 0.31, 0);
    for (const x of [-0.27, 0.27]) { part(box(0.08, 0.65, 0.33), '#4a2f1c', x, 0.32, 0); part(box(0.1, 0.07, 0.03), '#d9a441', x, 0.4, 0.17); }
    for (const x of [-0.45, 0.45]) for (const y of [0.05, 0.57]) part(box(0.1, 0.1, 0.33), '#d9a441', x, y, 0);
    part(box(0.26, 0.05, 0.06), '#4a2f1c', 0, 0.72, 0);
    for (const x of [-0.12, 0.12]) part(box(0.04, 0.1, 0.05), '#4a2f1c', x, 0.66, 0);
    part(box(0.24, 0.15, 0.015), '#f7edd2', 0.02, 0.52, 0.17);
  } else if (id === 'wall' || id === 'hole') {
    for (const x of [-0.95, 0.95]) part(box(0.34, 2.4, 0.36), '#8d877e', x, 1.2, 0);
    part(box(2.4, 0.36, 0.4), '#8d877e', 0, 2.5, 0);
    part(box(1.6, 2.36, 0.2), '#e6dcc6', 0, 1.18, 0);
    for (const [x, y] of [[-0.45, 1.75], [0.3, 1.95], [0.42, 1.5]] as const) part(box(0.42, 0.18, 0.05), '#a8604a', x, y, 0.1);
    part(box(1.1, 1.06, 0.06), '#5a544c', 0, 0.55, 0.1);
    if (id === 'wall') {
      part(box(0.94, 0.94, 0.08), '#4c5a63', 0, 0.52, 0.12);
      for (const y of [0.22, 0.82]) part(box(0.94, 0.07, 0.04), '#37424a', 0, y, 0.17);
      part(box(0.07, 0.16, 0.05), '#14121a', 0.3, 0.52, 0.17);
    } else {
      part(box(0.94, 0.94, 0.02), '#14121a', 0, 0.52, 0.14);
      part(box(0.94, 0.94, 0.08), '#4c5a63', 1.02, 0.52, 0.26);
    }
  } else if (id === 'lantern') {
    part(new THREE.CylinderGeometry(0.1, 0.13, 0.05, 12), '#4a4038', 0, 0, 0);
    part(new THREE.CylinderGeometry(0.03, 0.12, 0.1, 12), '#4a4038', 0, 0.3, 0);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
    glow.position.y = 0.14;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffb84a', transparent: true, opacity: 0.22, depthWrite: false }));
    halo.position.y = 0.14;
    g.add(glow, halo);
  } else {
    part(box(0.34, 0.2, 0.26), '#fffdf6', 0, 0, 0);
    part(box(0.12, 0.05, 0.04), '#d8402f', 0, 0.11, 0);
    part(box(0.04, 0.05, 0.12), '#d8402f', 0, 0.11, 0);
  }
  return g;
}

/** Something to run and jump over on one day of a story: fish crates, a raft of planks on barrels, mooring poles, a flat fishing boat at anchor, planks up the side of a tower, white stones, the tide. */
export function storyBlock(kit: Kit, b: StoryBlock): THREE.Group {
  const g = new THREE.Group(), [w, h, d] = b.size;
  g.position.set(...b.pos);
  const part = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(1)));
    g.add(m);
  };
  const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  if (b.kind === 'crate') {
    const n = Math.max(1, Math.round(d / 1.1));
    for (let i = 0; i < n; i++) {
      const z = -d / 2 + (d / n) * (i + 0.5);
      part(box(w * 0.96, h, (d / n) * 0.94), i % 2 ? '#c39a62' : '#b88a54', 0, -h / 2, z);
      for (const y of [0.22, 0.78]) part(box(w, h * 0.1, (d / n) * 0.98), '#8a6239', 0, -h * y, z);
    }
  } else if (b.kind === 'raft') {
    const n = Math.max(2, Math.round(d / 0.55));
    for (let i = 0; i < n; i++) part(box(w, 0.14, (d / n) * 0.9), i % 2 ? '#b98f5e' : '#a97f50', 0, -0.07, -d / 2 + (d / n) * (i + 0.5));
    for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) for (const z of [-d / 4, d / 4]) part(new THREE.CylinderGeometry(0.3, 0.3, d * 0.44, 14).rotateX(Math.PI / 2), '#c8402f', x, -0.4, z);
  } else if (b.kind === 'plank') {
    // A landing on a scaffold: boards on two beams, with a rope round the front.
    const n = Math.max(3, Math.round(d / 0.45));
    for (let i = 0; i < n; i++) part(box(w, 0.12, (d / n) * 0.9), i % 2 ? '#c9a06a' : '#b58a55', 0, -0.06, -d / 2 + (d / n) * (i + 0.5));
    for (const x of [-w * 0.36, w * 0.36]) part(box(0.16, 0.18, d), '#8a6239', x, -0.2, 0);
  } else if (b.kind === 'stone') {
    part(new THREE.SphereGeometry(0.5, 14, 10).scale(w, h * 1.7, d), '#f6f3ea', 0, -h * 0.84, 0);
  } else if (b.kind === 'tide') {
    const water = new THREE.Mesh(box(w, 0.04, d), new THREE.MeshStandardMaterial({ color: '#3f8fbf', transparent: true, opacity: 0.72, roughness: 0.35, depthWrite: false }));
    water.name = 'tide';
    water.visible = false;
    g.add(water);
  } else if (b.kind === 'backwall') {
    part(box(w, h, d), '#cbbca3', 0, -h / 2, 0);
    part(box(w + 0.06, 0.14, d + 0.12), '#b0553f', 0, -0.07, 0);
    for (let i = 0; i < 7; i++) part(box(0.42, 0.17, 0.03), i % 3 ? '#bfae94' : '#b3967f', ((i * 0.618) % 1 - 0.5) * (w - 0.7), -0.4 - ((i * 0.37) % 1) * (h - 0.8), -d / 2 - 0.01);
  } else if (b.kind === 'backdoor' || b.kind === 'openback') {
    // A narrow door at the back, gone grey, with blue left in the grain; shut, or standing open.
    const shut = b.kind === 'backdoor';
    for (const x of [-1, 1]) part(box((w - 1.1) / 2, h, d), '#cbbca3', x * (w + 1.1) / 4, -h / 2, 0);
    part(box(w + 0.06, 0.14, d + 0.12), '#b0553f', 0, -0.07, 0);
    const leaf = new THREE.Group();
    leaf.position.set(-0.55, -h, -d / 2 + 0.06);
    leaf.rotation.y = shut ? 0 : 1.9;
    const on = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, kit.variant(hex)); m.position.set(x, y, z); m.castShadow = true; m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.8))); leaf.add(m); };
    on(box(1.08, h - 0.2, 0.09), '#8b98a2', 0.55, (h - 0.2) / 2, 0);
    for (const [x, y, k] of [[0.25, 0.5, 0.5], [0.72, 0.9, 0.7], [0.4, 1.3, 0.6]] as const) on(box(0.1, k, 0.01), '#5f9fd0', x, y, -0.05);
    on(new THREE.SphereGeometry(0.05, 10, 8), '#e2b44a', 0.94, 0.85, -0.07);
    g.add(leaf);
  } else if (b.kind === 'nook') {
    // Behind the wall: a chair, a lantern on a nail, a shelf under the slot with a tea towel on it, and a biscuit tin.
    part(box(0.9, 0.05, 0.36), '#8a5c38', 0, 0.98, 1.7); part(box(0.6, 0.03, 0.3), '#fff6e4', 0, 1.02, 1.7);
    part(box(0.5, 0.06, 0.48), '#8a5c38', -1.3, 0.45, 0.9);
    for (const x of [-0.2, 0.2]) { part(box(0.06, 0.45, 0.06), '#7a4f30', -1.3 + x, 0.22, 1.08); part(box(0.06, 1, 0.06), '#7a4f30', -1.3 + x, 0.5, 0.68); }
    part(box(0.46, 0.12, 0.05), '#8a5c38', -1.3, 0.86, 0.68);
    part(box(0.56, 0.26, 0.38), '#a83a2c', -0.3, 0.13, 1.1); part(box(0.58, 0.05, 0.4), '#e2b44a', -0.3, 0.27, 1.1);
    part(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 12), '#ffe9a8', -2.3, 1.35, 1.6); part(new THREE.ConeGeometry(0.13, 0.12, 12), '#3a3a46', -2.3, 1.54, 1.6);
    part(box(0.12, 2.0, 0.12), '#fff6e4', 2.6, 1, 0.4);
    for (let k = 0; k < 9; k++) part(box(0.02, 0.012, k % 3 ? 0.05 : 0.08), '#3a2e2a', 2.535, 0.95 + k * 0.095, 0.4);
  } else if (b.kind === 'seat') {
    // A bench Eino made: no two boards the same colour.
    const pale = ['#c9a06a', '#b98f5e', '#d9b27c'];
    for (let i = 0; i < 3; i++) part(box(w, 0.07, d / 3.4), pale[i]!, 0, -0.04, (i - 1) * (d / 3));
    for (const x of [-w * 0.4, w * 0.4]) part(box(0.12, h - 0.08, d * 0.8), '#8a6239', x, -h / 2 - 0.04, 0);
  } else if (b.kind === 'awning') {
    // Striped canvas on four driftwood posts. It is solid on top.
    const n = Math.round(w / 0.55);
    for (let i = 0; i < n; i++) part(box(w / n, h, d), i % 2 ? '#fff6e4' : '#2a8a7a', -w / 2 + (w / n) * (i + 0.5), -h / 2, 0);
    for (let i = 0; i < n; i++) part(box((w / n) * 0.96, 0.26, 0.05), i % 2 ? '#fff6e4' : '#2a8a7a', -w / 2 + (w / n) * (i + 0.5), -h - 0.1, -d / 2);
    for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) part(new THREE.CylinderGeometry(0.06, 0.08, b.pos[1] - h, 10), '#b98f5e', x, -h - (b.pos[1] - h) / 2, z);
  } else if (b.kind === 'greenlamp') {
    // The lamp in a window: a frame, warm green panes, and a little of it on the ledge.
    part(box(0.08, h, d), '#fff6e4', 0, -h / 2, 0);
    g.add(Object.assign(new THREE.Mesh(box(0.04, h * 0.84, d * 0.84), new THREE.MeshBasicMaterial({ color: '#a8f0bc' })), {}));
    g.children[g.children.length - 1]!.position.set(0.05, -h / 2, 0);
    part(box(0.02, h * 0.84, 0.05), '#fff6e4', 0.08, -h / 2, 0); part(box(0.02, 0.05, d * 0.84), '#fff6e4', 0.08, -h / 2, 0);
    part(box(0.26, 0.06, d + 0.2), '#8a5c38', 0.1, -h - 0.02, 0);
  } else if (b.kind === 'rosepot' || b.kind === 'rosebell') {
    // Saga's rose on its stool: in a bad wind, or in bloom under a glass bell.
    const open = b.kind === 'rosebell', y = -h * 0.42;
    part(new THREE.CylinderGeometry(w * 0.5, w * 0.42, 0.07, 18), '#b98f5e', 0, y - 0.24, 0);
    for (const a of [0, 2.1, 4.2]) part(new THREE.CylinderGeometry(0.035, 0.04, h * 0.58 - 0.24, 8), '#8a6239', Math.cos(a) * w * 0.3, y - 0.27 - (h * 0.58 - 0.24) / 2, Math.sin(a) * w * 0.3);
    part(new THREE.CylinderGeometry(0.15, 0.11, 0.2, 16), '#c2703f', 0, y - 0.1, 0);
    part(new THREE.CylinderGeometry(0.016, 0.02, 0.24, 8), '#5f9a52', 0, y + 0.1, 0);
    part(new THREE.IcosahedronGeometry(open ? 0.12 : 0.065, 1), '#b8263f', 0, y + 0.27, 0);
    if (open) for (let k = 0; k < 5; k++) part(new THREE.SphereGeometry(0.06, 10, 8).scale(1, 0.5, 1), '#d8405a', Math.cos(k * 1.257) * 0.11, y + 0.24, Math.sin(k * 1.257) * 0.11);
    if (open) { const bell = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 16).scale(1, 1.35, 1), new THREE.MeshStandardMaterial({ color: '#c8f4ec', transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false })); bell.position.y = y + 0.18; g.add(bell); part(new THREE.SphereGeometry(0.035, 10, 8), '#a77e58', 0, y + 0.57, 0); }
  } else if (b.kind === 'kite') {
    kiteAt(part, w);
  } else if (b.kind === 'cuptable') {
    // The little table by the wall, and the cup that nobody uses.
    part(new THREE.CylinderGeometry(w / 2, w / 2, 0.06, 22), '#fff6e4', 0, -0.03, 0);
    part(new THREE.CylinderGeometry(0.05, 0.07, h - 0.08, 10), '#5a5f6c', 0, -h / 2 - 0.02, 0);
    part(new THREE.CylinderGeometry(w * 0.32, w * 0.36, 0.05, 16), '#5a5f6c', 0, -h + 0.03, 0);
    part(new THREE.CylinderGeometry(0.11, 0.08, 0.12, 16), '#2f7fe6', 0.08, 0.08, 0.05); part(new THREE.TorusGeometry(0.05, 0.016, 8, 14), '#2f7fe6', -0.05, 0.08, 0.05);
  } else if (b.kind === 'bunting') {
    // A line right across the square: flags, and wild flowers where there was a gap.
    const n = Math.round(w / 0.9), hues = ['#d9506a', '#ffd166', '#5f9fd0', '#fff6e4', '#6fae6a'], sag = (x: number) => -h * (1 - (2 * x / w) ** 2);
    for (const x of [-w / 2, w / 2]) part(new THREE.CylinderGeometry(0.08, 0.1, b.pos[1] + 0.2, 10), '#b98f5e', x, -b.pos[1] / 2 + 0.1, 0);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w / n) * (i + 0.5), y = sag(x);
      part(box(w / n + 0.04, 0.03, 0.03).rotateZ(Math.atan(8 * h * x / (w * w))), '#6a5a4a', x, y, 0);
      part(new THREE.ConeGeometry(0.26, 0.5, 3).rotateX(Math.PI).scale(1, 1, 0.12), hues[i % 5]!, x, y - 0.27, 0);
    }
  } else if (b.kind === 'feast') {
    // A long table for the whole town: a cloth, soup, loaves, cups, and a bench on either side.
    part(box(w, 0.08, d), '#8a6239', 0, h - 0.04 - h, 0); part(box(w * 0.98, 0.03, d + 0.12), '#fff6e4', 0, 0.02, 0); for (const s of [-1, 1]) { part(box(w * 0.98, 0.26, 0.03), '#fff6e4', 0, -0.1, s * (d / 2 + 0.05)); part(box(w * 0.98, 0.05, 0.035), '#d9506a', 0, -0.18, s * (d / 2 + 0.052)); }
    for (const x of [-w * 0.42, 0, w * 0.42]) for (const s of [-1, 1]) part(box(0.09, h * 1.9, 0.09), '#8a6239', x, -h, s * d * 0.36);
    for (const s of [-1, 1]) { part(box(w * 0.92, 0.07, 0.3), '#b98f5e', 0, -h * 0.85, s * (d / 2 + 0.55)); for (const x of [-w * 0.38, w * 0.38]) part(box(0.08, h * 1.1, 0.24), '#8a6239', x, -h * 1.45, s * (d / 2 + 0.55)); }
    for (const x of [-w * 0.27, w * 0.2]) { part(new THREE.CylinderGeometry(0.24, 0.2, 0.26, 22), '#4a5270', x, 0.16, 0); part(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 22), '#f0a24a', x, 0.29, 0); }
    for (let i = 0; i < 5; i++) part(new THREE.SphereGeometry(0.15, 16, 10).scale(1.5, 0.75, 0.9), i % 2 ? '#c98a4a' : '#a9683a', -w * 0.42 + i * w * 0.21, 0.12, (i % 2 ? 1 : -1) * 0.2);
    for (let i = 0; i < 12; i++) { const x = -w * 0.44 + Math.floor(i / 2) * w * 0.176, z = (i % 2 ? 1 : -1) * d * 0.38; part(new THREE.CylinderGeometry(0.11, 0.07, 0.06, 16), ['#7fb0d8', '#ffd166', '#e8788a'][i % 3]!, x, 0.07, z); }
    part(new THREE.CylinderGeometry(0.07, 0.09, 0.2, 14), '#7fb0d8', w * 0.02, 0.13, 0.1); for (let k = 0; k < 6; k++) part(new THREE.IcosahedronGeometry(0.06, 1), ['#ffd166', '#f28fb0', '#ffffff'][k % 3]!, w * 0.02 + Math.cos(k) * 0.09, 0.3 + (k % 2) * 0.05, 0.1 + Math.sin(k) * 0.09);
  } else if (b.kind === 'band') {
    // A low stage, a drum, a tuba on its stand, a fiddle on a chair, and a stand with the notes.
    part(box(w, h * 2, d), '#b98f5e', 0, -h, 0); for (let i = 0; i < 9; i++) part(box(w / 9 - 0.03, 0.03, d - 0.04), i % 2 ? '#c9a06a' : '#d3ac78', -w / 2 + (i + 0.5) * (w / 9), 0.01, 0);
    part(new THREE.CylinderGeometry(0.42, 0.42, 0.4, 30).rotateX(Math.PI / 2), '#d9506a', -w * 0.32, 0.45, -0.3); for (const s of [-1, 1]) { part(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 30).rotateX(Math.PI / 2), '#fff6e4', -w * 0.32, 0.45, -0.3 + s * 0.205); part(new THREE.TorusGeometry(0.42, 0.03, 8, 30), '#e2b44a', -w * 0.32, 0.45, -0.3 + s * 0.2); }
    part(new THREE.LatheGeometry([[0.05, 0], [0.09, 0.4], [0.16, 0.65], [0.36, 0.86], [0.34, 0.88], [0.13, 0.67], [0.04, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 26), '#e2b44a', 0.12, 0.45, -0.5); part(new THREE.TorusGeometry(0.24, 0.05, 10, 26), '#e2b44a', 0.02, 0.42, -0.46); part(new THREE.TorusGeometry(0.15, 0.035, 10, 22), '#c8962e', 0.2, 0.36, -0.42);
    part(box(0.42, 0.05, 0.4), '#8a6239', w * 0.32, 0.45, -0.2); for (const x of [-0.17, 0.17]) for (const z of [-0.16, 0.16]) part(box(0.05, 0.44, 0.05), '#8a6239', w * 0.32 + x, 0.23, -0.2 + z); part(box(0.42, 0.5, 0.05), '#8a6239', w * 0.32, 0.72, -0.4);
    part(new THREE.SphereGeometry(0.12, 18, 12).scale(1, 1.1, 0.35), '#b5632c', w * 0.32, 0.6, -0.26); part(new THREE.SphereGeometry(0.095, 18, 12).scale(1, 1.1, 0.35), '#b5632c', w * 0.32, 0.75, -0.29); part(box(0.03, 0.34, 0.03), '#2a2019', w * 0.32, 0.95, -0.33);
    part(new THREE.CylinderGeometry(0.02, 0.03, 0.9, 8), '#3a3f4c', 0.05, 0.46, 0.7); part(box(0.5, 0.34, 0.03).rotateX(-0.4), '#3a3f4c', 0.05, 1.0, 0.7); part(box(0.4, 0.26, 0.012).rotateX(-0.4), '#fff6e4', 0.05, 1.005, 0.677);
  } else if (b.kind === 'nestbox') {
    // On a post of its own, with a hole of forty-five millimetres (a little more, so that you can see it).
    part(new THREE.CylinderGeometry(0.05, 0.07, b.pos[1] - h, 10), '#8a6239', 0, -h - (b.pos[1] - h) / 2, 0);
    part(box(w, h, d), '#d9b27c', 0, -h / 2, 0);
    for (const s of [-1, 1]) part(box(w * 0.72, 0.05, d + 0.16).rotateZ(-s * 0.6), '#b5533c', s * w * 0.27, 0.08, 0);
    for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16).rotateX(Math.PI / 2), '#2a1f1a', 0, -h * 0.36, (s * d) / 2);
    part(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8).rotateX(Math.PI / 2), '#8a6239', 0, -h * 0.6, d / 2 + 0.06);
  } else if (b.kind === 'lanterns') {
    // Paper lanterns on a line, lit day and night: the canal has never looked so pleased with itself.
    const n = Math.round(w / 1.8), hues = ['#ffb347', '#ff7f5a', '#ffd98a', '#8fd8cc'], sag = (x: number) => -h * (1 - (2 * x / w) ** 2);
    for (const x of [-w / 2, w / 2]) part(new THREE.CylinderGeometry(0.07, 0.1, b.pos[1] + 0.2, 10), '#8a6239', x, -b.pos[1] / 2 + 0.1, 0);
    for (let i = 0; i < n * 2; i++) { const x = -w / 2 + (w / (n * 2)) * (i + 0.5); part(box(w / (n * 2) + 0.04, 0.025, 0.025).rotateZ(Math.atan((8 * h * x) / (w * w))), '#4a3f38', x, sag(x), 0); }
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w / n) * (i + 0.5), y = sag(x) - 0.34, m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14).scale(1, 0.85, 1), new THREE.MeshBasicMaterial({ color: hues[i % 4]! }));
      m.position.set(x, y, 0); m.add(new THREE.Mesh(kit.hull(m.geometry), kit.outlineMaterial(1))); g.add(m);
      for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), '#8a2a20', x, y + s * 0.2, 0);
    }
  } else if (b.kind === 'glasshouse') {
    // White ribs and green panes, tomatoes on strings, and a door that Saga props open with a boot.
    const pane = new THREE.MeshStandardMaterial({ color: '#bfeee2', transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false }), wall = h * 0.66, glass = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, pane); m.position.set(x, y, z); g.add(m); };
    part(box(w, 0.36, d), '#c9805e', 0, -h + 0.18, 0); part(box(w - 0.24, 0.05, d - 0.24), '#5a3f2e', 0, -h + 0.38, 0);
    glass(box(w - 0.08, wall - 0.36, d - 0.08), 0, -h + 0.36 + (wall - 0.36) / 2, 0);
    for (const x of [-w / 2, -w / 6, w / 6, w / 2]) for (const s of [-1, 1]) { part(box(0.07, wall, 0.07), '#fbf6ea', x, -h + wall / 2, (s * d) / 2); const l = Math.hypot(d / 2, h - wall); part(box(0.06, 0.06, l).rotateX(s * Math.atan2(h - wall, d / 2)), '#fbf6ea', x, -h + wall + (h - wall) / 2, (s * d) / 4); }
    for (const s of [-1, 1]) { const l = Math.hypot(d / 2, h - wall); glass(box(w, 0.02, l).rotateX(s * Math.atan2(h - wall, d / 2)), 0, -h + wall + (h - wall) / 2, (s * d) / 4); part(box(w + 0.08, 0.07, 0.07), '#fbf6ea', 0, -h + wall, (s * d) / 2); }
    part(box(w + 0.1, 0.08, 0.1), '#fbf6ea', 0, 0, 0);
    for (let i = 0; i < 6; i++) { const x = -w / 2 + (w / 6) * (i + 0.5), z = (i % 2 ? 1 : -1) * d * 0.2; part(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), '#5f9a52', x, -h + 0.8, z); for (let k = 0; k < 4; k++) { part(new THREE.SphereGeometry(0.15, 10, 8).scale(1, 0.5, 1), k % 2 ? '#5f9a52' : '#78b062', x + Math.cos(k * 2.2 + i) * 0.12, -h + 0.55 + k * 0.2, z + Math.sin(k * 2.2 + i) * 0.12); if ((k + i) % 2) part(new THREE.SphereGeometry(0.06, 10, 8), '#e0452f', x + Math.cos(k * 3) * 0.16, -h + 0.5 + k * 0.2, z + Math.sin(k * 3) * 0.16); } }
  } else if (b.kind === 'bandstand') {
    // A round floor two steps up, eight posts, and a roof like a hat.
    const r = w / 2, H = 2.9;
    part(new THREE.CylinderGeometry(r, r + 0.06, h, 8), '#d9cdb8', 0, -h / 2, 0); part(new THREE.CylinderGeometry(r - 0.12, r - 0.12, 0.05, 8), '#c9a06a', 0, 0.01, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, x = Math.sin(a) * (r - 0.25), z = Math.cos(a) * (r - 0.25);
      part(new THREE.CylinderGeometry(0.06, 0.08, H, 12), '#fbf6ea', x, H / 2, z); part(new THREE.SphereGeometry(0.1, 12, 10), '#e2b44a', x, H, z);
      const b2 = ((i + 0.5) / 8) * Math.PI * 2, R = (r - 0.25) * Math.cos(Math.PI / 8), side = 2 * (r - 0.25) * Math.sin(Math.PI / 8);
      if (i !== 1 && i !== 5) { part(box(side, 0.06, 0.06).rotateY(b2), '#5a9a8a', Math.sin(b2) * R, 0.82, Math.cos(b2) * R); for (let k = -2; k <= 2; k++) part(box(0.035, 0.76, 0.035), '#fbf6ea', Math.sin(b2) * R + Math.cos(b2) * k * side * 0.19, 0.42, Math.cos(b2) * R - Math.sin(b2) * k * side * 0.19); }
      part(box(side + 0.1, 0.2, 0.05).rotateY(b2), i % 2 ? '#d9786a' : '#fff6e4', Math.sin(b2) * R, H - 0.06, Math.cos(b2) * R);
    }
    part(new THREE.ConeGeometry(r + 0.25, 1.2, 8).rotateY(Math.PI / 8), '#5a9a8a', 0, H + 0.62, 0); part(new THREE.SphereGeometry(0.16, 14, 10), '#e2b44a', 0, H + 1.3, 0);
    // What the band leaves there when it goes home.
    part(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 24).rotateX(Math.PI / 2), '#c0392b', 0.5, 0.45, -0.5); for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 24).rotateX(Math.PI / 2), '#fff6e4', 0.5, 0.45, -0.5 + s * 0.16); part(new THREE.ConeGeometry(0.2, 0.42, 18, 1, true).rotateZ(1.2), '#e2b44a', -0.6, 0.25, 0.3); part(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 10).rotateZ(1.2), '#e2b44a', -0.98, 0.1, 0.3);
  } else if (b.kind === 'slot' || b.kind === 'wetslot') {
    // A length of old wall between two houses, with a brass letter slot in it and no door.
    const front = d / 2;
    part(box(w, h, d), '#d9cdb8', 0, -h / 2, 0);
    part(box(w + 0.06, 0.16, d + 0.14), '#b0553f', 0, -0.08, 0);
    part(box(w, 0.42, d + 0.06), '#a89a86', 0, -h + 0.21, 0);
    for (let i = 0; i < 9; i++) part(box(0.42, 0.17, 0.03), i % 3 ? '#cbbca3' : '#c2a58d', ((i * 0.618) % 1 - 0.5) * (w - 0.7), -0.5 - ((i * 0.37) % 1) * (h - 1.2), front + 0.01);
    // Wet through, the whitewash lets go of what is under it.
    if (b.kind === 'wetslot') for (const [x, y, bw, bh] of [[-0.02, 0.62, 0.86, 0.5], [0.22, 1.02, 0.5, 0.34], [-0.3, 1.66, 0.44, 0.62], [0.14, 1.9, 0.7, 0.3], [0.36, 1.5, 0.2, 0.4]] as const) part(box(bw, bh, 0.012), y > 1.2 ? '#4f8fc4' : '#5f9fd0', x, -h + y, front + 0.012);
    part(box(0.52, 0.2, 0.05), '#e2b44a', 0, -h + 1.25, front + 0.02);
    part(box(0.36, 0.05, 0.03), '#3a2e2a', 0, -h + 1.25, front + 0.05);
  } else if (b.kind === 'pole') {
    // Mooring poles: three posts lashed together, planks on top for the nets.
    for (const [x, z] of [[-0.3, -0.24], [0.32, -0.2], [0, 0.34]] as const) part(new THREE.CylinderGeometry(0.17, 0.2, h + 1.2, 12), '#8a6239', x * w * 0.6, -(h + 1.2) / 2 - 0.1, z * d * 0.6);
    for (let i = 0; i < 3; i++) part(box(w, 0.14, d / 3.3), i % 2 ? '#b98f5e' : '#a97f50', 0, -0.07, (i - 1) * (d / 3));
    for (const y of [0.45, 0.62]) part(new THREE.CylinderGeometry(w * 0.33, w * 0.33, 0.12, 14), '#e8dcc0', 0, -y, 0);
  } else {
    part(box(w, h * 0.72, d), '#3f7d6e', 0, -h * 0.64, 0);
    part(box(w + 0.12, h * 0.16, d + 0.12), '#fff6e4', 0, -h * 0.2, 0);
    part(box(w * 0.96, h * 0.12, d * 0.96), '#c39a62', 0, -h * 0.06, 0);
    part(new THREE.CylinderGeometry(d / 2, d / 2 - 0.25, h * 0.72, 18, 1, false, 0, Math.PI).scale(0.6, 1, 1), '#3f7d6e', w / 2, -h * 0.64, 0);
  }
  return g;
}

/**
 * The gull: a big herring gull, sculpted like the animals (render/petsculpt.ts). White, with a grey mantle, black wing
 * tips, a hooked yellow bill with its red spot, pink webbed feet and a scowl. On the ground the wings lie folded and it
 * looks about; in the air they are spread and beat. `userData.pose` moves it.
 */
function makeGull(kit: Kit, g: THREE.Group): void {
  const pivot = (parent: THREE.Object3D, x: number, y: number, z: number) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
  const E = (c: V3, r: V3, col = 0, k = 0.05, rot?: V3): Prim => ({ t: 'ell', c, r, col, k, rot });
  const C = (a: V3, b: V3, ra: number, rb: number, col = 0, k = 0.04): Prim => ({ t: 'cap', a, b, ra, rb, col, k });
  const P = (c: V3, r: V3, col: number, soft = 0.3): Prim => ({ t: 'paint', c, r, col, soft });
  const sculpt = (parent: THREE.Object3D, prims: Prim[], hexes: string[]) => {
    const geo = sculptGeometry({ prims, step: 0.012 });
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count * 3), 3));
    paintSculpt(geo, hexes.map((h) => kit.tone(h)));
    const m = new THREE.Mesh(geo, kit.characterMaterial());
    m.castShadow = true;
    m.add(new THREE.Mesh(geo, kit.outlineMaterial(0.8)));
    parent.add(m);
    return m;
  };
  const solid = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, line = true) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    if (line) m.add(new THREE.Mesh(geo, kit.outlineMaterial(0.6)));
    parent.add(m);
    return m;
  };
  const WHITE = '#fbf8f0', GREY = '#8e9dab', BLACK = '#2a2d36', BILL = '#f5b12e', RED = '#d8402f', FEET = '#e79a92';
  const bird = pivot(g, 0, 0, 0);
  bird.scale.setScalar(1.25);
  const body = pivot(bird, 0, 0.3, 0);
  // Body: deep breast, tapering to the tail.
  sculpt(body, [
    E([0, 0, 0.03], [0.15, 0.15, 0.22]), E([0, 0.03, 0.13], [0.125, 0.14, 0.12]), C([0, 0.02, -0.12], [0, 0.04, -0.34], 0.1, 0.045),
    E([0, 0.045, -0.4], [0.075, 0.018, 0.1], 0, 0.04), C([0, 0.08, 0.15], [0, 0.2, 0.2], 0.09, 0.075, 0, 0.06),
    P([0, 0.17, -0.07], [0.13, 0.1, 0.2], 1, 0.35),
  ], [WHITE, GREY]);
  const head = pivot(body, 0, 0.25, 0.21);
  sculpt(head, [
    E([0, 0.02, 0.01], [0.092, 0.088, 0.105]), C([0, 0, 0.09], [0, -0.005, 0.21], 0.036, 0.024, 1, 0.02),
    C([0, -0.002, 0.205], [0, -0.034, 0.228], 0.022, 0.009, 1, 0.012), E([0, -0.028, 0.175], [0.017, 0.013, 0.024], 2, 0.008),
  ], [WHITE, BILL, RED]);
  for (const sx of [-1, 1]) {
    // A pale eye with a dark middle, under a brow that has made up its mind.
    const eye = pivot(head, sx * 0.079, 0.042, 0.058);
    eye.rotation.y = sx * 0.75;
    solid(eye, new THREE.SphereGeometry(0.026, 12, 10).scale(1, 1, 0.5), '#ffd94a', 0, 0, 0, false);
    solid(eye, new THREE.SphereGeometry(0.015, 10, 8).scale(1, 1, 0.5), '#17151c', 0, 0, 0.009, false);
    const brow = solid(eye, new THREE.CapsuleGeometry(0.008, 0.046, 4, 8).rotateZ(Math.PI / 2), BLACK, 0, 0.026, 0.006, false);
    brow.rotation.z = sx * 0.42;
  }
  // Legs and webbed feet.
  const legs = pivot(body, 0, -0.11, 0.02);
  for (const sx of [-1, 1]) {
    solid(legs, new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8), FEET, sx * 0.065, -0.08, 0, true);
    const web = new THREE.Shape();
    web.moveTo(0, -0.03); web.lineTo(-0.065, 0.085); web.lineTo(-0.028, 0.07); web.lineTo(0, 0.1); web.lineTo(0.028, 0.07); web.lineTo(0.065, 0.085); web.closePath();
    solid(legs, new THREE.ExtrudeGeometry(web, { depth: 0.014, bevelEnabled: false }).rotateX(Math.PI / 2), FEET, sx * 0.065, -0.172, 0, true);
  }
  // Wings folded along the back, the black tips crossed over the tail.
  const folded = pivot(body, 0, 0, 0);
  for (const sx of [-1, 1]) sculpt(folded, [
    E([sx * 0.125, 0.045, -0.02], [0.042, 0.095, 0.2], 0, 0.04, [0.12, 0, 0]), C([sx * 0.12, 0.05, -0.15], [sx * 0.035, 0.075, -0.46], 0.052, 0.014, 0, 0.05),
    P([sx * 0.05, 0.07, -0.42], [0.09, 0.08, 0.13], 1, 0.15), P([sx * 0.13, -0.045, -0.04], [0.05, 0.022, 0.17], 2, 0.2),
  ], [GREY, BLACK, WHITE]);
  // Wings spread: an arm and a hand that beats a little after it.
  const wings = [-1, 1].map((sx) => {
    const arm = pivot(body, sx * 0.09, 0.09, 0.05);
    sculpt(arm, [E([sx * 0.2, 0, -0.02], [0.22, 0.026, 0.115], 0, 0.03), P([sx * 0.2, 0, -0.13], [0.24, 0.05, 0.045], 1, 0.15)], [GREY, WHITE]);
    const hand = pivot(arm, sx * 0.37, 0, 0);
    sculpt(hand, [C([0, 0, -0.01], [sx * 0.42, 0, -0.13], 0.1, 0.02, 0, 0.03), P([sx * 0.4, 0, -0.12], [0.17, 0.12, 0.14], 1, 0.12)].map((q) => q), [GREY, BLACK]).scale.y = 0.3;
    return { sx, arm, hand };
  });
  let air = 0;
  g.userData.pose = (flying: boolean, t: number, dt: number) => {
    air += ((flying ? 1 : 0) - air) * Math.min(1, dt * 9);
    const up = air > 0.4;
    folded.visible = !up; legs.rotation.x = up ? 1.3 : 0;
    for (const w of wings) {
      w.arm.visible = up;
      const beat = Math.sin(t * 13), late = Math.sin(t * 13 - 0.9);
      w.arm.rotation.z = w.sx * (0.12 + beat * 0.55);
      w.hand.rotation.z = w.sx * (-0.08 + late * 0.5);
    }
    body.rotation.x = up ? 0.18 : -0.12;
    body.position.y = 0.3 + (up ? -Math.sin(t * 13) * 0.035 : 0);
    // On the ground: a look to one side, a look to the other, and a peck now and then.
    const look = Math.sin(t * 0.9) + Math.sin(t * 2.3) * 0.5, peck = up ? 0 : Math.max(0, Math.sin(t * 1.15)) ** 14;
    head.rotation.set(0.12 + peck * 0.9, up ? 0 : Math.sign(look) * Math.min(1, Math.abs(look) * 2) * 0.55, 0);
    body.rotation.x += peck * 0.45;
  };
  (g.userData.pose as (f: boolean, t: number, dt: number) => void)(false, 0, 0);
}
