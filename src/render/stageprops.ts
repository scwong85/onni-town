import * as THREE from 'three';
import type { StoryBlock } from '../sim/dayplan';
import type { StageProp } from '../sim/stage';
import type { Kit } from './kit';
import { paintSculpt, sculptGeometry, type Prim, type V3 } from './petsculpt';

/** The things of a cut scene: the company's little red van, the mail boat that takes back what was not delivered, a small white box, a gull, an old envelope, a lantern,
 * a doorway that was bricked up, its little iron door shut (`wall`) or open (`hole`), and the company's board with the days on it. They face +z. */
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
  } else if (id === 'board') {
    makeBoard(kit, g);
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

/** What the company puts up on a road it closes: the days that are left, large; and under them, once somebody has chalked it there, the question. */
function makeBoard(kit: Kit, g: THREE.Group): void {
  const part = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.9)));
    g.add(m);
  };
  for (const x of [-0.66, 0.66]) part(new THREE.BoxGeometry(0.12, 2.5, 0.12), '#6d5138', x, 1.25, -0.05);
  part(new THREE.BoxGeometry(1.7, 1.9, 0.08), '#c8402f', 0, 1.65, 0);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 576;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.755), new THREE.MeshBasicMaterial({ map }));
  face.position.set(0, 1.65, 0.05);
  g.add(face);
  let shown = '';
  g.userData.paint = (left: number, asked: boolean) => {
    const key = `${left} ${asked}`;
    if (key === shown) return;
    shown = key;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#26302f'; c.fillRect(0, 0, 512, 576);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const say = (text: string, y: number, font: string, fill: string, tilt = 0) => { c.save(); c.translate(256, y); c.rotate(tilt); c.font = font; c.fillStyle = fill; c.fillText(text, 0, 0, 480); c.restore(); };
    say('ROAD 11 CLOSES', 46, "44px 'Lilita One', sans-serif", '#fff6e4');
    say(left > 0 ? String(left) : 'NOON', left > 0 ? 218 : 230, `${left > 0 ? 300 : 170}px 'Lilita One', sans-serif`, left > 1 ? '#fff6e4' : '#ff8a6a');
    say(left > 1 ? 'DAYS LEFT' : left ? 'DAY LEFT' : 'TODAY', left > 0 ? 382 : 370, "50px 'Lilita One', sans-serif", '#fff6e4');
    if (asked) { say('WHY DID THE', 462, "italic 700 50px 'Segoe Print', 'Comic Sans MS', cursive", '#ffd27a', -0.05); say('POST STOP?', 522, "italic 700 50px 'Segoe Print', 'Comic Sans MS', cursive", '#ffd27a', -0.05); }
    map.needsUpdate = true;
  };
  g.userData.paint(4, false);
}

/** Something to run and jump over on one day of a story: fish crates, a raft of planks on barrels, a flat fishing boat at anchor. */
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
