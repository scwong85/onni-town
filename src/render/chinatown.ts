import * as THREE from 'three';
import type { Assets } from './assets';

/**
 * Chinatown (the old Fell Valley's look): traditional Chinese buildings with red walls, orange glazed-tile roofs and gold trim,
 * built from code (there is no Blender in the cloud build). Each model is a group of plain meshes whose material names
 * (`cn_*`, plus the town's own `window` and `lamp`) pick the toon materials in `Kit.buildStatic`, so a region bakes
 * them like any other kit asset. Feet-level origin, the door on local +z. Footprints match `FOOT` in tools/layout.py.
 */
const COLORS: Record<string, string> = {
  cn_red: '#d02a18', cn_orange: '#f08a22', cn_roof: '#ee8416', cn_gold: '#f0bd45', cn_wood: '#7d2a1a', cn_stone: '#b9ab98', cn_cream: '#f1dfb8',
};

/** Register the colours the first time (the kit reads a material's base colour from this map by name). */
function register(assets: Assets) {
  for (const [name, hex] of Object.entries(COLORS)) if (!assets.baseColors.has(name)) assets.baseColors.set(name, new THREE.Color(hex));
}

const mats = new Map<string, THREE.Material>();
const mat = (name: string) => {
  let m = mats.get(name);
  if (!m) { m = new THREE.MeshStandardMaterial({ name, color: COLORS[name] ?? '#ffffff' }); mats.set(name, m); }
  return m;
};

const box = (g: THREE.Group, name: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(name));
  m.position.set(x, y, z);
  g.add(m);
  return m;
};
const cyl = (g: THREE.Group, name: string, r: number, h: number, x: number, y: number, z: number, seg = 10) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat(name));
  m.position.set(x, y, z);
  g.add(m);
  return m;
};
/** A hip roof: a four-sided frustum from (w, d) at the eaves to `top` of that at the ridge, with gold tips curling up at the corners. */
function hipRoof(g: THREE.Group, w: number, d: number, y: number, h: number, top = 0.3) {
  const geo = new THREE.CylinderGeometry(top * 0.7071, 0.7071, h, 4, 1).rotateY(Math.PI / 4).scale(w, 1, d);
  const roof = new THREE.Mesh(geo, mat('cn_roof'));
  roof.position.y = y + h / 2;
  g.add(roof);
  // a thin eave fascia in red under the tiles, then the upswept gold corner tips
  box(g, 'cn_red', w * 0.96, 0.14, d * 0.96, 0, y + 0.05, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.75, 6), mat('cn_gold'));
    tip.position.set(sx * (w / 2 - 0.05), y + 0.22, sz * (d / 2 - 0.05));
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(sx * 0.7, 1, sz * 0.7).normalize());
    g.add(tip);
  }
  const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 6), mat('cn_gold'));
  ridge.position.y = y + h + 0.3;
  g.add(ridge);
}
const lantern = (g: THREE.Group, x: number, y: number, z: number, r = 0.3) => {
  const orb = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8).scale(1, 1.15, 1), mat('lamp'));
  orb.position.set(x, y, z);
  g.add(orb);
  cyl(g, 'cn_gold', r * 0.45, 0.1, x, y + r * 1.2, z, 8);
  cyl(g, 'cn_gold', r * 0.35, 0.1, x, y - r * 1.2, z, 8);
};

interface Spec { w: number; d: number; tiers: number; h: number; wall?: string; upper?: string }

/** A one-to-three storey building: stone plinth, red (or orange) walls, a hip roof over each storey, a gold-framed door, lattice windows. */
function building({ w, d, tiers, h, wall = 'cn_red', upper = 'cn_orange' }: Spec): THREE.Group {
  const g = new THREE.Group();
  box(g, 'cn_stone', w, 0.5, d, 0, 0.25, 0);
  const storey = (h - 0.5 - 1.1 * tiers - 0.7) / tiers; // wall height of each storey
  let y = 0.5, bw = w - 1.0, bd = d - 1.0;
  for (let t = 0; t < tiers; t++) {
    const name = t === 0 ? wall : upper;
    box(g, name, bw, storey, bd, 0, y + storey / 2, 0);
    // timber frame: a cream band under the eave and dark corner posts
    box(g, 'cn_wood', bw + 0.1, 0.16, bd + 0.1, 0, y + storey - 0.08, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 'cn_wood', 0.17, storey, sx * (bw / 2), y + storey / 2, sz * (bd / 2));
    // lattice windows, lit at night, on the street face
    const wins = t === 0 ? 2 : 3;
    for (let i = 0; i < wins; i++) {
      const x = t === 0 ? (i === 0 ? -1 : 1) * bw * 0.3 : (i - 1) * bw * 0.28;
      if (t === 0 && Math.abs(x) < 0.9) continue;
      box(g, 'cn_gold', 0.95, 0.95, 0.06, x, y + storey * 0.55, bd / 2 + 0.03);
      box(g, 'window', 0.75, 0.75, 0.08, x, y + storey * 0.55, bd / 2 + 0.05);
      box(g, 'cn_wood', 0.06, 0.75, 0.1, x, y + storey * 0.55, bd / 2 + 0.07);
      box(g, 'cn_wood', 0.75, 0.06, 0.1, x, y + storey * 0.55, bd / 2 + 0.07);
    }
    if (t === 0) {
      // the door: dark leaves in a gold frame, with a lantern each side
      box(g, 'cn_gold', 1.7, 2.3, 0.1, 0, y + 1.15, bd / 2 + 0.04);
      box(g, 'cn_wood', 1.4, 2.05, 0.12, 0, y + 1.03, bd / 2 + 0.06);
      box(g, 'cn_gold', 0.06, 2.05, 0.14, 0, y + 1.03, bd / 2 + 0.08);
      lantern(g, -1.5, y + storey - 0.55, bd / 2 + 0.55);
      lantern(g, 1.5, y + storey - 0.55, bd / 2 + 0.55);
    }
    const reach = 1.0 + 0.55 * (tiers - t - 1) * 0; // eaves overhang the wall by half a metre or so
    const top = t === tiers - 1 ? 0.28 : 0.55;
    hipRoof(g, bw + 2 * reach, bd + 2 * reach, y + storey, 1.1 + (t === tiers - 1 ? 0.6 : 0), top);
    y += storey + 1.1 + (t === tiers - 1 ? 0.6 : 0) - 0.15;
    bw *= 0.72; bd *= 0.72;
  }
  return g;
}

/** A paifang: the ceremonial gate over the road into Chinatown (spans local x; the road runs along local z). */
function paifang(): THREE.Group {
  const g = new THREE.Group();
  const span = 9;
  for (const sx of [-1, 1]) {
    box(g, 'cn_stone', 1.3, 0.6, 1.3, sx * span / 2, 0.3, 0);
    cyl(g, 'cn_red', 0.4, 5.2, sx * span / 2, 3.2, 0, 12);
    box(g, 'cn_gold', 0.95, 0.3, 0.95, sx * span / 2, 5.9, 0);
  }
  box(g, 'cn_red', span + 1.6, 0.7, 0.7, 0, 5.2, 0);
  box(g, 'cn_gold', span + 1.8, 0.14, 0.82, 0, 5.62, 0);
  box(g, 'cn_wood', 5.2, 1.1, 0.35, 0, 6.35, 0);   // the name board
  box(g, 'cn_gold', 4.6, 0.7, 0.4, 0, 6.35, 0);
  hipRoof(g, span + 3.2, 2.6, 6.9, 1.3, 0.2);
  for (const sx of [-1, 1]) lantern(g, sx * (span / 2 - 1.4), 4.5, 0.55, 0.38);
  return g;
}

/** A lamp post: a red post with a gold cap and an orange lantern. */
function lampPost(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 'cn_red', 0.13, 3.0, 0, 1.5, 0, 8);
  cyl(g, 'cn_gold', 0.2, 0.2, 0, 0.1, 0, 8);
  box(g, 'cn_red', 0.9, 0.1, 0.1, 0.3, 2.85, 0);
  lantern(g, 0.65, 2.55, 0, 0.3);
  return g;
}

/** The models that stand in for the old valley's kit pieces, by the prop type the layout places. */
const built = new WeakMap<Assets, Map<string, THREE.Object3D>>();
export function chinaKit(assets: Assets): Map<string, THREE.Object3D> {
  const have = built.get(assets);
  if (have) return have; // built once: the models are shared and small, so they stay when the region unloads
  register(assets);
  const out = new Map<string, THREE.Object3D>();
  out.set('house_a', building({ w: 7.3, d: 6.3, tiers: 2, h: 6 }));
  out.set('house_b', building({ w: 8.3, d: 6.3, tiers: 1, h: 6 }));
  out.set('house_c', building({ w: 5.8, d: 5.8, tiers: 3, h: 8.5 }));
  out.set('house_d', building({ w: 7.3, d: 6.3, tiers: 1, h: 4, wall: 'cn_orange' }));
  out.set('net_loft', building({ w: 7.2, d: 6.2, tiers: 2, h: 7, wall: 'cn_orange', upper: 'cn_red' }));
  out.set('smokehouse', building({ w: 8.3, d: 6.3, tiers: 2, h: 7 }));
  out.set('cafe', building({ w: 9.3, d: 6.8, tiers: 2, h: 5, wall: 'cn_orange', upper: 'cn_red' })); // M33: the tea house
  out.set('cn_gate', paifang());
  out.set('lamp', lampPost());
  const blossom = assets.town.get('tree_blossom'); // plum blossom instead of the valley's pines
  if (blossom) out.set('tree_pine', blossom);
  built.set(assets, out);
  return out;
}
