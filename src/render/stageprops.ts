import * as THREE from 'three';
import type { StageProp } from '../sim/stage';
import type { Kit } from './kit';

/** The things of a cut scene: the company's little red van, the mail boat that takes back what was not delivered, and a small white box. They face +z. */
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
  } else {
    part(box(0.34, 0.2, 0.26), '#fffdf6', 0, 0, 0);
    part(box(0.12, 0.05, 0.04), '#d8402f', 0, 0.11, 0);
    part(box(0.04, 0.05, 0.12), '#d8402f', 0, 0.11, 0);
  }
  return g;
}
