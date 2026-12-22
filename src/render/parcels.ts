import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * Parcel models (built from primitives): one per parcel type in src/data/parcels.json. A type without one shows
 * as a pink gift box, which tests/playtest-fixes.test.ts flags.
 */
type Build = (g: THREE.Group, id: string) => void;

export function parcelBuilder(kit: Kit, castShadow: boolean) {
  const parcelOutline = kit.outlineMaterial(0.8);
  const solid = (geo: THREE.BufferGeometry, hex: string, pos: [number, number, number] = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(...pos);
    m.castShadow = castShadow;
    m.add(new THREE.Mesh(kit.hull(geo), parcelOutline));
    return m;
  };
  const box = (w: number, h: number, d: number, hex: string, y: number, x = 0) => solid(new THREE.BoxGeometry(w, h, d), hex, [x, y, 0]);
  const cyl = (r: number, h: number, hex: string, y: number, x = 0, z = 0) => solid(new THREE.CylinderGeometry(r, r, h, 14), hex, [x, y, z]);
  const ball = (r: number, hex: string, y: number, x = 0, z = 0) => solid(new THREE.SphereGeometry(r, 12, 8), hex, [x, y, z]);
  const builders = parcelModels({ solid, box, cyl, ball });
  return (defId: string): THREE.Group => {
    const g = new THREE.Group();
    const b = builders[defId];
    if (b) b(g, defId);
    else g.add(box(0.5, 0.4, 0.5, '#f7d6e0', 0.2), box(0.52, 0.1, 0.12, '#d9506a', 0.2));
    return g;
  };
}

interface Prims {
  solid: (geo: THREE.BufferGeometry, hex: string, pos?: [number, number, number]) => THREE.Mesh;
  box: (w: number, h: number, d: number, hex: string, y: number, x?: number) => THREE.Mesh;
  cyl: (r: number, h: number, hex: string, y: number, x?: number, z?: number) => THREE.Mesh;
  ball: (r: number, hex: string, y: number, x?: number, z?: number) => THREE.Mesh;
}

/** A book lying flat: cover, pages, and a band or clasp. */
const book = (p: Prims, cover: string, w: number, d: number, h: number, band?: string) => {
  const parts = [p.box(w, h, d, cover, h / 2), p.box(w - 0.04, h * 0.7, d + 0.005, '#fff6e6', h / 2, 0.02)];
  if (band) parts.push(p.box(w + 0.01, h + 0.01, 0.06, band, h / 2));
  return parts;
};

export function parcelModels(p: Prims): Record<string, Build> {
  const { solid, box, cyl, ball } = p;
  return {
    ice_cream: (g) => {
      // A waffle cone in a little card stand, two scoops and a cherry.
      g.add(box(0.36, 0.08, 0.36, '#bfe3f2', 0.04));
      g.add(solid(new THREE.ConeGeometry(0.13, 0.42, 12).rotateX(Math.PI), '#d9a35a', [0, 0.29, 0]));
      g.add(ball(0.14, '#f7c6d9', 0.54), ball(0.12, '#fff1dc', 0.71), ball(0.04, '#d9343f', 0.84));
      g.add(solid(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1.6, 1), '#f7c6d9', [0.1, 0.47, 0.06]));
    },
    flowers: (g) => {
      // Brown paper around green stems and leaves, a ribbon, and a crown of flowers.
      g.add(solid(new THREE.CylinderGeometry(0.22, 0.07, 0.45, 10, 1, true), '#e2c89a', [0, 0.25, 0]));
      for (const [x, z] of [[-0.05, 0], [0.05, 0.02], [0, -0.05]] as const) g.add(cyl(0.015, 0.3, '#5a9a4a', 0.12, x, z));
      g.add(solid(new THREE.TorusGeometry(0.1, 0.025, 6, 14).rotateX(Math.PI / 2), '#d9506a', [0, 0.2, 0]));
      for (const [x, z, a] of [[-0.18, 0.05, 0.6], [0.17, -0.05, -0.6], [0.02, 0.18, 0.4]] as const) {
        g.add(solid(new THREE.SphereGeometry(0.09, 8, 6).scale(1.6, 0.3, 0.7).rotateZ(a), '#6aa84f', [x, 0.5, z]));
      }
      const heads: [number, number, number, string][] = [[0, 0.58, 0, '#ffd166'], [-0.11, 0.53, 0.05, '#f28fa5'], [0.11, 0.54, 0.04, '#b9a3e6'], [0.05, 0.55, -0.1, '#ff8a6a'], [-0.06, 0.55, -0.1, '#fffaf0']];
      for (const [x, y, z, c] of heads) g.add(ball(0.065, c, y, x, z), ball(0.025, '#f2a040', y + 0.06, x, z));
    },
    fish: (g) => { g.add(box(0.8, 0.22, 0.4, '#d9e8ef', 0.11), solid(new THREE.SphereGeometry(0.2, 10, 8).scale(1.6, 0.6, 0.7), '#8fb0c8', [0, 0.32, 0])); },
    bread: (g) => { g.add(solid(new THREE.SphereGeometry(0.22, 12, 8).scale(1.5, 0.7, 0.9), '#d99a5a', [0, 0.15, 0]), box(0.5, 0.05, 0.3, '#fff6e6', 0.03)); },
    coffee: (g) => {
      // Two takeaway cups with sleeves and lids in a card tray.
      g.add(box(0.5, 0.06, 0.3, '#c9a06a', 0.03));
      for (const x of [-0.12, 0.12]) {
        g.add(solid(new THREE.CylinderGeometry(0.1, 0.08, 0.28, 14), '#fffaf0', [x, 0.2, 0]), solid(new THREE.CylinderGeometry(0.097, 0.088, 0.1, 14), '#9a6b48', [x, 0.2, 0]));
        g.add(cyl(0.105, 0.04, '#3a2a22', 0.36, x), cyl(0.02, 0.03, '#3a2a22', 0.39, x + 0.05));
      }
      g.add(ball(0.04, '#ffffff', 0.47, -0.1), ball(0.03, '#ffffff', 0.54, -0.08));
    },
    cello: (g) => {
      // A cello standing on its endpin: two bouts and a waist, the fingerboard, strings, bridge and scroll.
      const c = new THREE.Group();
      c.add(solid(new THREE.SphereGeometry(0.38, 16, 10).scale(1.05, 0.3, 1), '#b0643a', [-0.3, 0.13, 0]));
      c.add(solid(new THREE.SphereGeometry(0.3, 16, 10).scale(1.05, 0.3, 0.9), '#b0643a', [0.28, 0.13, 0]));
      c.add(box(0.3, 0.2, 0.42, '#a0582f', 0.13, -0.02));
      c.add(box(1.25, 0.05, 0.09, '#2a2420', 0.25, 0.45));
      for (const z of [-0.03, -0.01, 0.01, 0.03]) c.add(solid(new THREE.BoxGeometry(1.35, 0.01, 0.006), '#e8e0c8', [0.3, 0.285, z]));
      c.add(box(0.03, 0.1, 0.22, '#e8d0a0', 0.27, -0.28));
      c.add(box(0.18, 0.08, 0.07, '#5a3f32', 0.24, 1.12), solid(new THREE.TorusGeometry(0.05, 0.02, 6, 10).rotateY(Math.PI / 2), '#5a3f32', [1.24, 0.26, 0]));
      c.add(solid(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6).rotateZ(Math.PI / 2), '#b8c0c8', [-0.82, 0.13, 0]));
      c.rotation.z = Math.PI / 2;
      c.position.set(0.13, 0.97, 0);
      const front = new THREE.Group(); // the strings face forward
      front.rotation.y = Math.PI / 2;
      front.scale.setScalar(0.65); // about 1.4 m, endpin to scroll
      front.add(c);
      g.add(front);
    },
    wedding_cake: (g) => { g.add(cyl(0.6, 0.35, '#fff6e6', 0.2), cyl(0.42, 0.3, '#fff1dc', 0.5), cyl(0.26, 0.26, '#fff6e6', 0.77), ball(0.08, '#f28fa5', 0.95)); },
    urgent_letter: (g, id) => { g.add(box(0.5, 0.06, 0.34, id === 'rank_letter' ? '#ffe9a8' : '#fffaf0', 0.05), ball(0.06, '#d9506a', 0.1)); },
    // M17b surprises: a corked bottle with a rolled note, and a little iron-banded chest.
    bottle_message: (g) => {
      g.add(solid(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 12).rotateZ(Math.PI / 2), '#7fc8a9', [0, 0.11, 0]));
      g.add(solid(new THREE.CylinderGeometry(0.045, 0.07, 0.14, 10).rotateZ(Math.PI / 2), '#7fc8a9', [0.27, 0.11, 0]), solid(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8).rotateZ(Math.PI / 2), '#b07a4a', [0.36, 0.11, 0]));
      g.add(solid(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 8).rotateZ(Math.PI / 2), '#f4ead0', [-0.02, 0.11, 0]));
    },
    treasure_chest: (g) => {
      g.add(box(0.56, 0.3, 0.38, '#8a5a34', 0.15), solid(new THREE.CylinderGeometry(0.19, 0.19, 0.56, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), '#9a6a3e', [0, 0.3, 0]));
      g.add(box(0.06, 0.5, 0.4, '#4a4a5a', 0.25, -0.2), box(0.06, 0.5, 0.4, '#4a4a5a', 0.25, 0.2), box(0.1, 0.1, 0.42, '#e8c040', 0.3));
    },
    rank_letter: (g, id) => { g.add(box(0.5, 0.06, 0.34, id === 'rank_letter' ? '#ffe9a8' : '#fffaf0', 0.05), ball(0.06, '#d9506a', 0.1)); },
    // M18 challenge parcels, one per courier.
    registered_letter: (g) => {
      // A thick envelope with a red "R" label and a wax seal, tied with string.
      g.add(box(0.52, 0.09, 0.36, '#f6ecd2', 0.045), box(0.16, 0.01, 0.1, '#d9343f', 0.095, -0.12), box(0.54, 0.1, 0.025, '#b08a5a', 0.05));
      g.add(solid(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), '#b03a48', [0.1, 0.1, 0.04]));
    },
    signed_pennant: (g) => {
      // A felt pennant on a stick, team blue with white scribbles.
      g.add(cyl(0.018, 0.7, '#9a6b48', 0.35));
      g.add(solid(new THREE.ConeGeometry(0.16, 0.6, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.12), '#2f8fd6', [0.3, 0.56, 0]));
      g.add(box(0.2, 0.012, 0.03, '#ffffff', 0.58, 0.24), box(0.14, 0.012, 0.03, '#ffffff', 0.53, 0.28));
    },
    lost_lamb: (g) => {
      // A woolly lamb, legs tucked, black face and ears.
      for (const [x, z] of [[-0.12, 0], [0.12, 0.02], [0, 0.1], [0, -0.1], [-0.06, 0.06], [0.06, -0.06]] as const) g.add(ball(0.14, '#f6f2e8', 0.24, x, z));
      g.add(ball(0.1, '#3a3030', 0.3, 0.26), solid(new THREE.SphereGeometry(0.05, 8, 6).scale(1.4, 0.6, 0.6), '#3a3030', [0.24, 0.36, 0.1]), solid(new THREE.SphereGeometry(0.05, 8, 6).scale(1.4, 0.6, 0.6), '#3a3030', [0.24, 0.36, -0.1]));
      for (const [x, z] of [[-0.12, 0.08], [0.12, 0.08], [-0.12, -0.08], [0.12, -0.08]] as const) g.add(cyl(0.03, 0.14, '#3a3030', 0.07, x, z));
    },
    grand_piano: (g) => {
      // A black grand on three legs, lid propped, white keys along the front.
      g.add(solid(new THREE.CylinderGeometry(0.75, 0.75, 0.3, 20, 1, false, 0, Math.PI).scale(1.3, 1, 0.9), '#1e1e26', [0, 0.75, 0]));
      g.add(box(1.95, 0.3, 0.5, '#1e1e26', 0.75).translateZ(-0.2));
      g.add(box(1.7, 0.04, 0.22, '#fffaf0', 0.88).translateZ(-0.36), box(1.7, 0.05, 0.05, '#1e1e26', 0.92).translateZ(-0.36));
      const lid = solid(new THREE.BoxGeometry(1.5, 0.03, 0.9), '#2a2a34', [0, 1.15, 0.15]);
      lid.rotation.x = -0.45;
      g.add(lid);
      for (const [x, z] of [[-0.8, -0.3], [0.8, -0.3], [0, 0.5]] as const) g.add(cyl(0.05, 0.6, '#1e1e26', 0.3, x, z));
    },
    kite_letter: (g) => {
      // A diamond kite with a letter tied to its tail.
      g.add(solid(new THREE.OctahedronGeometry(0.32, 0).scale(0.8, 1, 0.08), '#7b5cd6', [0, 0.5, 0]));
      g.add(box(0.02, 0.62, 0.02, '#ffd166', 0.5), box(0.5, 0.02, 0.02, '#ffd166', 0.52));
      g.add(box(0.3, 0.04, 0.2, '#fffaf0', 0.03, 0.18), cyl(0.008, 0.3, '#59d0e6', 0.2, 0.06));
    },
    kitten: (g) => { g.add(box(0.5, 0.3, 0.4, '#c8a070', 0.15), ball(0.16, '#f2b880', 0.42), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [-0.08, 0.58, 0]), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [0.08, 0.58, 0])); },
    toolbox: (g) => { g.add(box(0.7, 0.35, 0.32, '#d9506a', 0.18), box(0.4, 0.06, 0.06, '#4a4a5a', 0.42)); },
    yarn: (g) => { g.add(cyl(0.28, 0.22, '#c28f5c', 0.11), ball(0.12, '#6aa0c8', 0.28, -0.1), ball(0.12, '#f28fa5', 0.3, 0.1)); },
    clock: (g) => {
      g.add(box(0.5, 0.6, 0.3, '#9a6b48', 0.3), solid(new THREE.SphereGeometry(0.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 0.6), '#9a6b48', [0, 0.6, 0]));
      g.add(cyl(0.18, 0.05, '#fffaf0', 0.36, 0, 0.16).rotateX(Math.PI / 2), solid(new THREE.TorusGeometry(0.18, 0.02, 6, 20), '#c9a040', [0, 0.36, 0.17]));
      g.add(solid(new THREE.BoxGeometry(0.02, 0.13, 0.01), '#2a2a2a', [0, 0.41, 0.2]), solid(new THREE.BoxGeometry(0.1, 0.02, 0.01), '#2a2a2a', [0.04, 0.36, 0.2]));
      g.add(cyl(0.05, 0.04, '#c9a040', 0.04, -0.18, 0.08), cyl(0.05, 0.04, '#c9a040', 0.04, 0.18, 0.08));
    },
    soup: (g) => {
      // An enamel pot with a lid, side handles and steam.
      g.add(cyl(0.24, 0.28, '#e0703c', 0.14), cyl(0.25, 0.03, '#fffaf0', 0.27), solid(new THREE.SphereGeometry(0.25, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1), '#e0703c', [0, 0.29, 0]));
      g.add(ball(0.04, '#3a2a22', 0.38));
      for (const x of [-0.27, 0.27]) g.add(solid(new THREE.TorusGeometry(0.05, 0.015, 6, 10), '#3a2a22', [x, 0.22, 0]));
      g.add(ball(0.05, '#ffffff', 0.48, -0.05), ball(0.04, '#ffffff', 0.56, 0.02), ball(0.03, '#ffffff', 0.63, -0.03));
    },
    love_letter: (g) => { g.add(box(0.46, 0.06, 0.32, '#ffe3ec', 0.05), solid(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 0.5, 1), '#d9506a', [0, 0.1, 0])); },
    secret_gift: (g) => { g.add(box(0.42, 0.36, 0.42, '#4a4a7a', 0.18), box(0.44, 0.38, 0.08, '#ffd166', 0.19), box(0.08, 0.38, 0.44, '#ffd166', 0.19)); },
    telescope: (g) => {
      // A brass telescope, its draw tubes pulled out a little, in a wooden cradle.
      g.add(box(0.2, 0.14, 0.4, '#6b4a3a', 0.07, -0.45), box(0.2, 0.14, 0.4, '#6b4a3a', 0.07, 0.4));
      g.add(solid(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 16).rotateZ(Math.PI / 2), '#c9a040', [-0.2, 0.3, 0]));
      g.add(solid(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 16).rotateZ(Math.PI / 2), '#d8b458', [0.45, 0.3, 0]));
      g.add(solid(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 16).rotateZ(Math.PI / 2), '#c9a040', [0.83, 0.3, 0]));
      g.add(solid(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 16).rotateZ(Math.PI / 2), '#5a3f32', [-0.65, 0.3, 0]), solid(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 16).rotateZ(Math.PI / 2), '#5a8ab0', [-0.685, 0.3, 0]));
      g.add(solid(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10).rotateZ(Math.PI / 2), '#2a2a2a', [1.0, 0.3, 0]));
    },
    cinnamon_buns: (g) => { g.add(box(0.56, 0.06, 0.4, '#9a6b48', 0.03), ball(0.12, '#d99a5a', 0.14, -0.14), ball(0.12, '#d99a5a', 0.14, 0.12), ball(0.12, '#c98a4a', 0.14, 0, 0.1)); },
    sauna_whisk: (g) => { g.add(solid(new THREE.ConeGeometry(0.22, 0.5, 8).rotateZ(Math.PI / 2), '#6aa84f', [0.1, 0.18, 0]), box(0.3, 0.06, 0.06, '#9a6b48', 0.18, -0.3)); },
    ski_wax: (g) => { g.add(box(0.36, 0.2, 0.24, '#6fa8dc', 0.1), box(0.38, 0.05, 0.26, '#ffffff', 0.21)); },
    lantern_oil: (g) => { g.add(cyl(0.16, 0.42, '#e0b040', 0.21), cyl(0.05, 0.12, '#4a4a5a', 0.48)); },
    fish_crate: (g) => { g.add(box(0.8, 0.4, 0.55, '#b08b62', 0.2), solid(new THREE.SphereGeometry(0.16, 8, 6).scale(1.8, 0.6, 0.8), '#8fb0c8', [0, 0.44, 0])); },
    sofa: (g) => { g.add(box(1.9, 0.4, 0.8, '#9b6b8e', 0.3), box(1.9, 0.5, 0.2, '#84587a', 0.7).translateZ(-0.3), box(0.2, 0.5, 0.8, '#84587a', 0.55, -0.85), box(0.2, 0.5, 0.8, '#84587a', 0.55, 0.85)); },
    // ---- added in the play-test round
    cake: (g) => {
      g.add(box(0.56, 0.05, 0.56, '#fffaf0', 0.025), cyl(0.24, 0.24, '#f7c6d9', 0.17), cyl(0.25, 0.05, '#fff6e6', 0.3));
      for (const [x, z, c] of [[-0.1, 0, '#ffd166'], [0.1, 0.04, '#9fd4ee'], [0, -0.1, '#b9e3a0']] as const) g.add(cyl(0.018, 0.12, c, 0.39, x, z));
      g.add(ball(0.05, '#d9506a', 0.36, 0.12, -0.1));
    },
    glasses_case: (g) => {
      // A spectacles case, and the spectacles folded on top of it.
      g.add(solid(new THREE.CapsuleGeometry(0.09, 0.3, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.7, 1), '#3e6e8e', [0, 0.07, 0]));
      for (const x of [-0.09, 0.09]) {
        g.add(solid(new THREE.TorusGeometry(0.07, 0.012, 6, 16).rotateX(Math.PI / 2), '#2a2a2a', [x, 0.145, 0]), solid(new THREE.CylinderGeometry(0.06, 0.06, 0.005, 14), '#dfeef7', [x, 0.145, 0]));
      }
      g.add(box(0.05, 0.015, 0.015, '#2a2a2a', 0.15), box(0.015, 0.015, 0.22, '#2a2a2a', 0.15, -0.16).translateZ(-0.1), box(0.015, 0.015, 0.22, '#2a2a2a', 0.15, 0.16).translateZ(-0.1));
    },
    tackle_box: (g) => {
      g.add(box(0.6, 0.28, 0.34, '#4f8f6a', 0.14), box(0.62, 0.06, 0.36, '#3c7055', 0.3), box(0.26, 0.05, 0.05, '#d9d9d9', 0.37));
      g.add(solid(new THREE.SphereGeometry(0.05, 8, 6), '#e0503c', [0.2, 0.36, 0.1]));
    },
    cog_box: (g) => {
      g.add(box(0.5, 0.22, 0.4, '#b08b62', 0.11));
      for (const [x, z, r] of [[-0.1, 0, 0.11], [0.12, 0.05, 0.08], [0.02, -0.1, 0.07]] as const) {
        g.add(solid(new THREE.CylinderGeometry(r, r, 0.05, 8), '#c9a040', [x, 0.25, z]), cyl(r * 0.35, 0.07, '#6a5a3a', 0.25, x, z));
      }
    },
    honey_jars: (g) => {
      g.add(box(0.56, 0.04, 0.3, '#9a6b48', 0.02));
      for (const x of [-0.17, 0, 0.17]) g.add(cyl(0.075, 0.18, '#f2f4f2', 0.13, x), cyl(0.08, 0.04, '#e0b040', 0.24, x));
    },
    chisel: (g) => {
      g.add(box(0.7, 0.06, 0.22, '#c9b48a', 0.03));
      g.add(solid(new THREE.CylinderGeometry(0.04, 0.045, 0.28, 10).rotateZ(Math.PI / 2), '#a0623c', [-0.14, 0.11, 0]));
      g.add(box(0.26, 0.03, 0.07, '#b8c0c8', 0.1, 0.12));
    },
    odd_parcel: (g) => {
      g.add(box(0.48, 0.32, 0.38, '#c9a06a', 0.16), box(0.5, 0.02, 0.04, '#7a5a3a', 0.33), box(0.04, 0.02, 0.4, '#7a5a3a', 0.33));
      g.add(solid(new THREE.TorusGeometry(0.05, 0.012, 6, 12).rotateX(Math.PI / 2), '#7a5a3a', [0, 0.34, 0]));
      g.add(box(0.14, 0.01, 0.1, '#fffaf0', 0.325, 0.14));
    },
    odd_letter: (g) => {
      g.add(box(0.48, 0.05, 0.32, '#efe3c8', 0.04), solid(new THREE.ConeGeometry(0.17, 0.01, 3).rotateY(Math.PI / 6), '#e2d3b0', [0, 0.07, -0.05]));
      g.add(ball(0.04, '#8a6a9a', 0.08));
    },
    reserved_book: (g) => { g.add(...book(p, '#7a3b4a', 0.36, 0.5, 0.1, '#ffd166')); g.add(box(0.06, 0.02, 0.12, '#fffaf0', 0.11, 0.1).translateZ(0.25)); },
    ragnar_ledger: (g) => { g.add(...book(p, '#3b4a6a', 0.44, 0.56, 0.14, '#9a6b48')); g.add(ball(0.03, '#c9a040', 0.07, 0.23)); },
    boat_logbook: (g) => {
      g.add(...book(p, '#2f5a5a', 0.4, 0.52, 0.12));
      g.add(solid(new THREE.TorusGeometry(0.08, 0.015, 6, 14).rotateX(Math.PI / 2), '#e0b040', [0, 0.125, 0]));
    },
    smoked_herring: (g) => { g.add(box(0.6, 0.05, 0.36, '#c9a06a', 0.03)); for (const z of [-0.1, 0, 0.1]) g.add(solid(new THREE.SphereGeometry(0.1, 8, 6).scale(2.4, 0.6, 0.7), '#b07a3a', [0, 0.1, z])); },
    net_bundle: (g) => { g.add(solid(new THREE.SphereGeometry(0.28, 10, 8).scale(1.3, 0.7, 1), '#5a8a7a', [0, 0.2, 0]), ball(0.06, '#e0b040', 0.36, 0.12), ball(0.06, '#e0b040', 0.33, -0.15, 0.1)); },
    herring_crate: (g) => { g.add(box(1.2, 0.45, 0.6, '#8a6a4a', 0.23), box(1.22, 0.04, 0.62, '#6b4a3a', 0.46)); for (const x of [-0.35, 0, 0.35]) g.add(solid(new THREE.SphereGeometry(0.1, 8, 6).scale(2, 0.5, 0.8), '#c8d8e0', [x, 0.5, 0])); },
    cloudberry_jam: (g) => { g.add(cyl(0.14, 0.24, '#f2a040', 0.12, -0.09), cyl(0.14, 0.24, '#f2a040', 0.12, 0.11), cyl(0.15, 0.05, '#f2e6c8', 0.26, -0.09), cyl(0.15, 0.05, '#f2e6c8', 0.26, 0.11)); },
    tide_table: (g) => { g.add(box(0.5, 0.04, 0.36, '#e6eef2', 0.02), solid(new THREE.BoxGeometry(0.42, 0.01, 0.04), '#4a7a9a', [0, 0.045, -0.08]), solid(new THREE.BoxGeometry(0.3, 0.01, 0.04), '#4a7a9a', [0, 0.045, 0.04])); },
    // R2: the Skerries' own mail.
    ragnar_pouch: (g) => { g.add(solid(new THREE.SphereGeometry(0.2, 10, 8).scale(1.2, 0.9, 0.9), '#7a4a2a', [0, 0.17, 0]), solid(new THREE.TorusGeometry(0.1, 0.015, 6, 12).rotateX(Math.PI / 2), '#c9a040', [0, 0.3, 0]), ball(0.04, '#a02a2a', 0.18, 0.22)); },
    // R3: Fell Valley's own mail.
    bridge_plan: (g) => { g.add(solid(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10).rotateZ(Math.PI / 2), '#e8dcc0', [0, 0.1, 0]), solid(new THREE.TorusGeometry(0.085, 0.012, 6, 12).rotateY(Math.PI / 2), '#a02a2a', [0, 0.1, 0.0])); },
    sawn_planks: (g) => { for (const [z, y] of [[-0.12, 0.05], [0, 0.05], [0.12, 0.05], [-0.06, 0.14], [0.06, 0.14]] as const) g.add(solid(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8).rotateZ(Math.PI / 2), '#8cb860', [0, y, z])); g.add(solid(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10).rotateZ(Math.PI / 2), '#c8321e', [0.15, 0.1, 0])); },
    timber_beam: (g) => { g.add(box(1.1, 0.26, 0.3, '#c8321e', 0.14), box(0.1, 0.28, 0.32, '#f0bd45', 0.14, -0.5), box(0.1, 0.28, 0.32, '#f0bd45', 0.14, 0.5), box(1.12, 0.03, 0.32, '#f0bd45', 0.27)); },
    cheese_wheel: (g) => { g.add(cyl(0.3, 0.12, '#6a4a2a', 0.06), cyl(0.31, 0.08, '#f1dfb8', 0.06), cyl(0.2, 0.02, '#c8321e', 0.13), ball(0.03, '#f0bd45', 0.15)); },
    fresh_curds: (g) => { g.add(cyl(0.17, 0.14, '#f4f0e6', 0.07), cyl(0.175, 0.03, '#3a5a9a', 0.14), cyl(0.15, 0.02, '#fffaf0', 0.16), ball(0.025, '#c8321e', 0.19)); },
    stove_part: (g) => { g.add(cyl(0.24, 0.12, '#3a3a40', 0.22), cyl(0.2, 0.02, '#e8601a', 0.29)); for (const [x, z] of [[-0.16, -0.1], [0.16, -0.1], [0, 0.17]] as const) g.add(cyl(0.025, 0.16, '#2a2a30', 0.08, x, z)); },
    lift_grease: (g) => { g.add(cyl(0.14, 0.16, '#6a6a74', 0.08), cyl(0.145, 0.03, '#e8c040', 0.17)); },
    wool_bundle: (g) => { g.add(solid(new THREE.SphereGeometry(0.28, 10, 8).scale(1.3, 0.8, 1), '#fbf1d8', [0, 0.2, 0]), solid(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10).rotateZ(Math.PI / 2), '#c8321e', [0, 0.2, 0]), ball(0.05, '#f0bd45', 0.4, 0.1)); },
    lamb_bell: (g) => { g.add(solid(new THREE.ConeGeometry(0.12, 0.2, 12), '#c9a040', [0, 0.12, 0]), ball(0.03, '#7a5a20', 0.03), solid(new THREE.TorusGeometry(0.05, 0.012, 6, 10), '#c8321e', [0, 0.26, 0]), box(0.02, 0.12, 0.02, '#c8321e', 0.19, 0.07)); },
    hot_milk: (g) => { g.add(cyl(0.12, 0.26, '#f4f0e6', 0.13), cyl(0.125, 0.03, '#c8321e', 0.27), cyl(0.125, 0.03, '#f0bd45', 0.05)); },
    farm_eggs: (g) => { g.add(cyl(0.22, 0.1, '#9a7a4a', 0.05)); for (const [x, z] of [[-0.08, -0.05], [0.08, -0.05], [0, 0.08]] as const) g.add(solid(new THREE.SphereGeometry(0.07, 8, 6).scale(0.8, 1.1, 0.8), '#b0703a', [x, 0.14, z])); },
    route_book: (g) => { g.add(box(0.4, 0.07, 0.3, '#6a3a2a', 0.04), box(0.36, 0.05, 0.26, '#efe3c8', 0.045), solid(new THREE.BoxGeometry(0.02, 0.075, 0.3), '#c9a040', [-0.17, 0.04, 0])); },
    pass_letters: (g) => { g.add(box(0.4, 0.04, 0.28, '#efe3c8', 0.03), box(0.36, 0.04, 0.26, '#e6d8b8', 0.07), solid(new THREE.BoxGeometry(0.42, 0.02, 0.03), '#4a7a9a', [0, 0.1, 0])); },
    barrel_herring: (g) => { g.add(cyl(0.3, 0.55, '#9a6a44', 0.28), cyl(0.31, 0.05, '#4a4a54', 0.12), cyl(0.31, 0.05, '#4a4a54', 0.44), cyl(0.27, 0.03, '#c8d8e0', 0.56)); },
    smoked_herring_sk: (g) => { g.add(box(0.6, 0.05, 0.36, '#c9a06a', 0.03)); for (const z of [-0.1, 0, 0.1]) g.add(solid(new THREE.SphereGeometry(0.1, 8, 6).scale(2.4, 0.6, 0.7), '#b07a3a', [0, 0.1, z])); },
    net_float: (g) => { g.add(ball(0.2, '#e8803a', 0.2), solid(new THREE.TorusGeometry(0.2, 0.02, 6, 16), '#e8e0c8', [0, 0.2, 0])); },
    mended_net: (g) => { g.add(solid(new THREE.SphereGeometry(0.3, 10, 8).scale(1.4, 0.7, 1.1), '#7a9a8a', [0, 0.2, 0]), ball(0.06, '#e8803a', 0.36, 0.14), ball(0.06, '#e8803a', 0.34, -0.16, 0.1)); },
    lamp_lens: (g) => { g.add(cyl(0.22, 0.05, '#bfe3f2', 0.05), solid(new THREE.TorusGeometry(0.22, 0.02, 6, 18).rotateX(Math.PI / 2), '#c9a040', [0, 0.08, 0]), ball(0.08, '#fff2b0', 0.16)); },
    lamp_oil_sk: (g) => { g.add(cyl(0.14, 0.3, '#5a6a7a', 0.15), cyl(0.05, 0.08, '#c9a040', 0.34), box(0.04, 0.2, 0.05, '#3a3a44', 0.22).translateX(0.17)); },
    chapel_candles: (g) => { g.add(box(0.5, 0.2, 0.34, '#e8e0c8', 0.1)); for (const x of [-0.15, -0.05, 0.05, 0.15]) g.add(cyl(0.035, 0.26, '#fff6e0', 0.33, x), cyl(0.006, 0.04, '#3a2a2a', 0.48, x)); },
    seal_letter: (g) => { g.add(box(0.44, 0.05, 0.3, '#efe3c8', 0.03), solid(new THREE.ConeGeometry(0.16, 0.01, 3).rotateY(Math.PI / 6), '#e2d3b0', [0, 0.06, -0.04]), ball(0.045, '#4a7a9a', 0.08)); },
    school_slates: (g) => { for (const y of [0.04, 0.1]) g.add(box(0.46, 0.04, 0.34, '#3a4a4a', y), box(0.5, 0.02, 0.38, '#9a6b48', y - 0.025)); },
    ferry_bell: (g) => { g.add(solid(new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.2, 1), '#c9a040', [0, 0.1, 0]), ball(0.04, '#3a3a44', 0.1), cyl(0.02, 0.1, '#3a3a44', 0.3)); },
    ferry_rope: (g) => { for (const y of [0.06, 0.14, 0.22]) g.add(solid(new THREE.TorusGeometry(0.26, 0.05, 6, 18).rotateX(Math.PI / 2), '#c9b48a', [0, y, 0])); },
    skerry_stew: (g) => { g.add(cyl(0.22, 0.26, '#4a4a54', 0.13), cyl(0.23, 0.04, '#3a3a44', 0.28), ball(0.04, '#c9a040', 0.33), solid(new THREE.TorusGeometry(0.2, 0.015, 6, 14).rotateX(Math.PI / 2), '#3a3a44', [0, 0.24, 0])); },
    // A4: the Lantern Festival's own parcels.
    paper_lanterns: (g) => {
      // Three folded paper lanterns tied in a bundle: red, gold and white, with dark ribs.
      for (const [x, z, c] of [[-0.14, 0, '#d9343f'], [0.14, 0.02, '#f2b33d'], [0, -0.14, '#fff1dc']] as const) {
        g.add(solid(new THREE.SphereGeometry(0.15, 12, 8).scale(1, 1.25, 1), c, [x, 0.2, z]));
        g.add(solid(new THREE.TorusGeometry(0.15, 0.01, 4, 14).rotateX(Math.PI / 2), '#3a2a2a', [x, 0.2, z]));
        g.add(cyl(0.06, 0.03, '#3a2a2a', 0.39, x, z));
      }
    },
    festival_candles: (g) => { g.add(box(0.5, 0.2, 0.34, '#9a6b48', 0.1)); for (const x of [-0.15, -0.05, 0.05, 0.15]) g.add(cyl(0.035, 0.26, '#fff6e0', 0.33, x), cyl(0.006, 0.04, '#3a2a2a', 0.48, x)); },
    cardamom_buns: (g) => {
      g.add(box(0.48, 0.05, 0.36, '#c9a06a', 0.03));
      for (const [x, z] of [[-0.12, -0.07], [0.12, -0.07], [-0.12, 0.08], [0.12, 0.08]] as const) {
        g.add(solid(new THREE.TorusGeometry(0.07, 0.04, 6, 12).rotateX(Math.PI / 2), '#c8803a', [x, 0.09, z]), ball(0.02, '#fff6e6', 0.13, x, z));
      }
    },
    lingonberry_sorbet: (g) => { g.add(cyl(0.16, 0.2, '#e6f2f7', 0.1), cyl(0.165, 0.03, '#2f6a8a', 0.21), ball(0.13, '#c8243f', 0.27), ball(0.04, '#d9343f', 0.4, 0.04)); },
    wish_letter: (g) => { g.add(box(0.42, 0.05, 0.3, '#fff1dc', 0.03), solid(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), '#d9343f', [0, 0.065, 0])); g.add(solid(new THREE.SphereGeometry(0.08, 10, 8).scale(1, 1.2, 1), '#f2b33d', [0.16, 0.14, 0.1])); },
    dragon_head: (g) => {
      // The parade dragon's papier-mâché head: red snout, gold horns, big eyes and a frill.
      g.add(solid(new THREE.BoxGeometry(0.9, 0.55, 0.6), '#d9343f', [0, 0.3, 0]), solid(new THREE.BoxGeometry(0.4, 0.3, 0.5), '#d9343f', [0.6, 0.2, 0]));
      g.add(ball(0.09, '#fffaf0', 0.55, 0.3, 0.2), ball(0.09, '#fffaf0', 0.55, 0.3, -0.2), ball(0.04, '#2a2a2a', 0.57, 0.37, 0.2), ball(0.04, '#2a2a2a', 0.57, 0.37, -0.2));
      g.add(solid(new THREE.ConeGeometry(0.06, 0.35, 6).rotateZ(0.6), '#f2b33d', [-0.15, 0.7, 0.18]), solid(new THREE.ConeGeometry(0.06, 0.35, 6).rotateZ(0.6), '#f2b33d', [-0.15, 0.7, -0.18]));
      g.add(box(0.1, 0.5, 0.8, '#f2b33d', 0.32, -0.48));
    },
    // A4: the Midwinter Ice Fair's own parcels.
    glogi_flask: (g) => { g.add(cyl(0.12, 0.4, '#8a2a3a', 0.2), cyl(0.06, 0.08, '#c9a040', 0.44), solid(new THREE.TorusGeometry(0.12, 0.015, 6, 14).rotateX(Math.PI / 2), '#c9a040', [0, 0.28, 0])); },
    race_skates: (g) => {
      for (const z of [-0.09, 0.09]) {
        g.add(solid(new THREE.BoxGeometry(0.42, 0.18, 0.12), '#f6f2ea', [0, 0.16, z]), box(0.18, 0.12, 0.12, '#f6f2ea', 0.3, -0.12));
        g.add(solid(new THREE.BoxGeometry(0.5, 0.03, 0.02), '#cfd6dc', [0.02, 0.04, z]));
      }
    },
    star_lantern: (g) => {
      // A seven-pointed paper star: a red heart with points all round.
      g.add(solid(new THREE.SphereGeometry(0.14, 10, 8).scale(1, 1, 0.5), '#d9343f', [0, 0.32, 0]));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g.add(solid(new THREE.ConeGeometry(0.06, 0.18, 4).rotateZ(-a), '#f2b33d', [Math.sin(a) * 0.18, 0.32 + Math.cos(a) * 0.18, 0]));
      }
      g.add(cyl(0.01, 0.12, '#3a2a2a', 0.06));
    },
    midwinter_ham: (g) => { g.add(box(0.56, 0.05, 0.4, '#e6eef2', 0.03), solid(new THREE.SphereGeometry(0.2, 12, 8).scale(1.4, 0.8, 1), '#c86a4a', [0, 0.18, 0]), cyl(0.04, 0.16, '#fff6e6', 0.2, 0.32)); },
    ice_lantern: (g) => { g.add(solid(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 12), '#cfe8f2', [0, 0.14, 0]), cyl(0.05, 0.08, '#fff6e0', 0.24), ball(0.03, '#ffd166', 0.31)); },
    ice_swan: (g) => {
      // A swan carved from ice on a wooden plinth: body, long neck and head.
      g.add(box(1.1, 0.12, 0.6, '#8a6a4a', 0.06));
      g.add(solid(new THREE.SphereGeometry(0.3, 12, 8).scale(1.5, 0.8, 0.9), '#dff1f8', [0, 0.36, 0]));
      g.add(solid(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 8).rotateZ(-0.3), '#dff1f8', [0.32, 0.7, 0]), ball(0.09, '#dff1f8', 0.95, 0.4));
      g.add(solid(new THREE.ConeGeometry(0.03, 0.12, 6).rotateZ(-Math.PI / 2), '#bfe3f2', [0.52, 0.94, 0]));
    },
    // M19a: Lighthouse Night's own parcels.
    lens_case: (g) => { g.add(box(0.5, 0.32, 0.4, '#3a4a6a', 0.16), box(0.52, 0.03, 0.42, '#c9a040', 0.33)); g.add(solid(new THREE.SphereGeometry(0.12, 12, 8).scale(1, 0.5, 1), '#cfe8f2', [0, 0.36, 0])); },
    keeper_supper: (g) => { g.add(cyl(0.2, 0.22, '#7a8a9a', 0.11), cyl(0.21, 0.03, '#5a6a7a', 0.23), solid(new THREE.TorusGeometry(0.07, 0.015, 6, 12), '#3a3a4a', [0, 0.27, 0]), box(0.44, 0.02, 0.06, '#c8423a', 0.15)); },
    lamp_oil: (g) => { g.add(box(0.36, 0.44, 0.24, '#b03a30', 0.22), cyl(0.05, 0.1, '#4a4a5a', 0.49, 0.1), box(0.2, 0.04, 0.04, '#4a4a5a', 0.48, -0.06)); },
    sealed_parcel: (g) => { g.add(box(0.46, 0.3, 0.34, '#c9a06a', 0.15), box(0.48, 0.02, 0.05, '#7a5a3a', 0.31)); g.add(solid(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12), '#b03a48', [0, 0.32, 0])); },
    keeper_oil: (g) => { g.add(cyl(0.18, 0.5, '#d0a030', 0.25), cyl(0.06, 0.12, '#3a3a4a', 0.56), solid(new THREE.TorusGeometry(0.1, 0.015, 6, 12), '#3a3a4a', [0, 0.62, 0])); },
    paint_box: (g) => { g.add(box(0.5, 0.12, 0.34, '#9a6b48', 0.06)); for (const [x, c] of [[-0.15, '#d9506a'], [0, '#ffd166'], [0.15, '#6aa0c8']] as const) g.add(ball(0.05, c, 0.14, x)); },
    left_shoes: (g) => {
      g.add(box(0.9, 0.5, 0.6, '#c9a06a', 0.25));
      for (const [x, z] of [[-0.25, -0.12], [0.05, 0.1], [0.28, -0.08]] as const) g.add(solid(new THREE.SphereGeometry(0.12, 8, 6).scale(2, 0.8, 1), '#6b3a2a', [x, 0.56, z]));
    },
    warm_egg: (g) => { g.add(solid(new THREE.SphereGeometry(0.18, 12, 10).scale(1, 1.3, 1), '#f6ead0', [0, 0.24, 0]), solid(new THREE.TorusGeometry(0.2, 0.06, 6, 14).rotateX(Math.PI / 2), '#e0b040', [0, 0.06, 0])); },
    goose_portrait: (g) => {
      g.add(box(0.7, 0.06, 0.9, '#c9a040', 0.03), box(0.56, 0.07, 0.76, '#dfeef7', 0.035));
      g.add(solid(new THREE.SphereGeometry(0.12, 8, 6).scale(1.3, 0.3, 1), '#fffaf0', [0, 0.08, 0.05]), ball(0.06, '#fffaf0', 0.08, 0, -0.16), solid(new THREE.ConeGeometry(0.03, 0.08, 4).rotateX(-Math.PI / 2), '#f2a040', [0, 0.09, -0.24]));
    },
    bees_box: (g) => { g.add(box(0.45, 0.4, 0.45, '#ffd166', 0.2), box(0.47, 0.06, 0.47, '#2a2a2a', 0.2), box(0.47, 0.06, 0.47, '#2a2a2a', 0.32), ball(0.05, '#2a2a2a', 0.48, 0.12), ball(0.04, '#ffd166', 0.52, -0.1)); },
    giant_spoon: (g) => { g.add(solid(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8).rotateZ(Math.PI / 2), '#cfd6dc', [-0.3, 0.1, 0]), solid(new THREE.SphereGeometry(0.3, 12, 8).scale(1.3, 0.35, 1), '#dfe6ec', [0.7, 0.12, 0])); },
    rubber_chicken: (g) => {
      g.add(solid(new THREE.SphereGeometry(0.14, 10, 8).scale(2.2, 0.8, 0.9), '#ffd84a', [0, 0.12, 0]), ball(0.08, '#ffd84a', 0.2, 0.32));
      g.add(solid(new THREE.ConeGeometry(0.04, 0.12, 4).rotateZ(-Math.PI / 2), '#f2a040', [0.44, 0.2, 0]), box(0.16, 0.02, 0.12, '#ffe3ec', 0.22, 0.48), ball(0.04, '#d9343f', 0.3, 0.3));
    },
    spare_teeth: (g) => {
      // Grandma's dentures on a velvet cushion: pink gums, a row of white teeth.
      g.add(box(0.44, 0.08, 0.34, '#7a3b6a', 0.04));
      g.add(solid(new THREE.TorusGeometry(0.12, 0.04, 8, 16, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.8, 1), '#f28fa5', [0, 0.11, 0.04]));
      for (let i = 0; i < 9; i++) {
        const a = (Math.PI * (i + 0.5)) / 9;
        g.add(solid(new THREE.BoxGeometry(0.035, 0.05, 0.03).rotateY(-a + Math.PI / 2), '#fffaf0', [Math.cos(a) * 0.12, 0.155, 0.04 - Math.sin(a) * 0.12]));
      }
    },
    haunted_accordion: (g) => {
      g.add(box(0.2, 0.4, 0.4, '#b03a48', 0.22, -0.3), box(0.2, 0.4, 0.4, '#b03a48', 0.22, 0.3));
      for (let i = 0; i < 4; i++) g.add(box(0.08, 0.36, 0.38, i % 2 ? '#f6ead0' : '#4a4a5a', 0.22, -0.15 + i * 0.1));
      g.add(ball(0.06, '#dfeef7', 0.6, 0), ball(0.025, '#2a2a2a', 0.62, -0.02, 0.05), ball(0.025, '#2a2a2a', 0.62, 0.02, 0.05));
    },
    jar_of_fog: (g) => {
      // A glass jar full of fog, a label, a corked lid, and a wisp sneaking out.
      g.add(cyl(0.16, 0.36, '#cfe0ea', 0.18), cyl(0.165, 0.12, '#fffaf0', 0.17), cyl(0.12, 0.06, '#9a6b48', 0.39));
      for (const [x, y, z, r] of [[-0.06, 0.12, 0.13, 0.07], [0.07, 0.24, 0.12, 0.06], [0.1, 0.1, 0.1, 0.05]] as const) g.add(ball(r, '#ffffff', y, x, z));
      g.add(ball(0.06, '#f2f6f8', 0.47, 0.05), ball(0.045, '#f2f6f8', 0.54, 0.12), ball(0.035, '#f2f6f8', 0.6, 0.18));
    },
    mystery_meat: (g) => { g.add(box(0.5, 0.05, 0.36, '#fffaf0', 0.03), solid(new THREE.SphereGeometry(0.18, 10, 8).scale(1.5, 0.6, 1), '#c86a6a', [0, 0.13, 0]), box(0.14, 0.01, 0.1, '#fffaf0', 0.22, 0.1)); },
    // M33–M35: the new districts' parcels, each a few primitives.
    tea_tin: (g) => { g.add(cyl(0.16, 0.3, '#2a7a4a', 0.15), cyl(0.165, 0.05, '#e8b84a', 0.32), cyl(0.165, 0.04, '#e8b84a', 0.1)); },
    teacup_set: (g) => { g.add(box(0.5, 0.14, 0.34, '#f2e8d0', 0.07), box(0.52, 0.04, 0.1, '#a8322c', 0.14), cyl(0.07, 0.07, '#fffaf2', 0.18, -0.12), cyl(0.07, 0.07, '#fffaf2', 0.18, 0.12)); },
    noodle_box: (g) => { g.add(solid(new THREE.CylinderGeometry(0.2, 0.14, 0.3, 4).rotateY(Math.PI / 4), '#fff6e6', [0, 0.15, 0]), box(0.34, 0.04, 0.34, '#c8321e', 0.32), cyl(0.01, 0.3, '#8a5a2a', 0.38, 0.1)); },
    chili_jar: (g) => { g.add(cyl(0.12, 0.26, '#c8321e', 0.13), cyl(0.125, 0.05, '#2a2a2a', 0.28), ball(0.03, '#f0bd45', 0.18, 0.12)); },
    prayer_beads: (g) => { g.add(solid(new THREE.TorusGeometry(0.15, 0.04, 8, 16).rotateX(Math.PI / 2), '#7a2a2a', [0, 0.06, 0]), solid(new THREE.TorusGeometry(0.15, 0.015, 6, 16).rotateX(Math.PI / 2), '#e8b84a', [0, 0.1, 0]), ball(0.05, '#e8b84a', 0.08, 0.15)); },
    temple_lantern: (g) => { g.add(ball(0.2, '#c8321e', 0.25), cyl(0.1, 0.04, '#e8b84a', 0.46), cyl(0.1, 0.04, '#e8b84a', 0.04), box(0.03, 0.1, 0.03, '#e8b84a', 0.52)); },
    drum_sticks: (g) => { g.add(solid(new THREE.CylinderGeometry(0.02, 0.014, 0.5, 8).rotateZ(Math.PI / 2.2), '#c8a060', [0, 0.05, -0.04]), solid(new THREE.CylinderGeometry(0.02, 0.014, 0.5, 8).rotateZ(Math.PI / 2.2), '#a07a40', [0, 0.05, 0.04]), ball(0.05, '#c8321e', 0.09, 0.2, -0.04)); },
    dragon_scales: (g) => { g.add(box(0.4, 0.2, 0.3, '#e8b84a', 0.1), cyl(0.11, 0.04, '#c8321e', 0.22, -0.1), cyl(0.11, 0.04, '#2a7a8a', 0.26, 0.05), cyl(0.11, 0.04, '#c8321e', 0.3, -0.02)); },
    cafe_buns: (g) => { g.add(box(0.46, 0.12, 0.34, '#fffaf2', 0.06), ball(0.1, '#d9a35a', 0.2, -0.12), ball(0.1, '#e0b070', 0.2, 0.1), ball(0.09, '#d9a35a', 0.3, 0)); },
    coffee_tin: (g) => { g.add(cyl(0.15, 0.28, '#6a4a2a', 0.14), cyl(0.155, 0.06, '#2a2a2a', 0.3), cyl(0.155, 0.08, '#e8d8a8', 0.14)); },
    float_buoys: (g) => { g.add(ball(0.13, '#c8321e', 0.14, -0.15), ball(0.13, '#fffaf2', 0.14, 0.12, 0.05), ball(0.11, '#c8321e', 0.12, 0, -0.14), solid(new THREE.TorusGeometry(0.2, 0.015, 6, 14).rotateX(Math.PI / 2), '#a07a40', [0, 0.2, 0])); },
    rope_coil: (g) => { g.add(solid(new THREE.TorusGeometry(0.2, 0.06, 8, 16).rotateX(Math.PI / 2), '#c8a060', [0, 0.06, 0]), solid(new THREE.TorusGeometry(0.2, 0.06, 8, 16).rotateX(Math.PI / 2), '#b89050', [0, 0.16, 0]), box(0.04, 0.2, 0.04, '#c8a060', 0.1, 0.2)); },
    boat_lamp: (g) => { g.add(cyl(0.1, 0.05, '#c9a040', 0.03), solid(new THREE.CylinderGeometry(0.08, 0.09, 0.2, 10, 1, true), '#bfe3f2', [0, 0.15, 0]), cyl(0.09, 0.03, '#c9a040', 0.27), ball(0.04, '#f0bd45', 0.14)); },
    egg_carton: (g) => { g.add(box(0.44, 0.08, 0.3, '#c8b890', 0.04)); for (const [x, z] of [[-0.14, -0.06], [0, -0.06], [0.14, -0.06], [-0.14, 0.07], [0, 0.07], [0.14, 0.07]] as const) g.add(solid(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.3, 1), '#fffaf2', [x, 0.12, z])); },
    sea_glass_jar: (g) => { g.add(solid(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 12, 1, true), '#bfe3f2', [0, 0.13, 0]), cyl(0.12, 0.03, '#a0d8c0', 0.03), ball(0.05, '#7fc8a0', 0.08, 0.04), ball(0.04, '#9fc6e6', 0.1, -0.05), ball(0.04, '#fffaf2', 0.14, 0.02), cyl(0.135, 0.04, '#8a5a2a', 0.28)); },
    barometer: (g) => { g.add(cyl(0.2, 0.08, '#c9a040', 0.1), cyl(0.17, 0.02, '#fffaf2', 0.15), box(0.015, 0.14, 0.01, '#2a2a2a', 0.17), box(0.1, 0.1, 0.1, '#8a5a2a', 0.05)); },
    weather_map: (g) => { g.add(solid(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 10).rotateZ(Math.PI / 2), '#f2e8d0', [0, 0.07, 0]), solid(new THREE.TorusGeometry(0.06, 0.01, 6, 10), '#c8321e', [-0.1, 0.07, 0])); },
    herb_bundle: (g) => { g.add(solid(new THREE.ConeGeometry(0.18, 0.4, 10), '#6a9a4a', [0, 0.2, 0]), solid(new THREE.TorusGeometry(0.1, 0.015, 6, 12).rotateX(Math.PI / 2), '#a07a40', [0, 0.12, 0]), ball(0.04, '#b080c8', 0.38, 0.05), ball(0.04, '#f0bd45', 0.36, -0.05)); },
    tea_pouch: (g) => { g.add(solid(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1.1, 0.8), '#8a9a5a', [0, 0.17, 0]), solid(new THREE.TorusGeometry(0.07, 0.015, 6, 10).rotateX(Math.PI / 2), '#a07a40', [0, 0.32, 0])); },
    rope_hank: (g) => { g.add(solid(new THREE.TorusGeometry(0.22, 0.07, 8, 16).rotateX(Math.PI / 2), '#b89050', [0, 0.08, 0]), solid(new THREE.TorusGeometry(0.15, 0.06, 8, 14).rotateX(Math.PI / 2), '#a07a40', [0, 0.2, 0]), box(0.06, 0.06, 0.4, '#8a5a2a', 0.3)); },
    climbing_hooks: (g) => { g.add(box(0.4, 0.14, 0.26, '#3a3a40', 0.07), solid(new THREE.TorusGeometry(0.06, 0.015, 6, 10), '#a0a0a8', [-0.1, 0.18, 0]), solid(new THREE.TorusGeometry(0.06, 0.015, 6, 10), '#a0a0a8', [0.1, 0.18, 0])); },
    sled_wax: (g) => { g.add(box(0.28, 0.1, 0.2, '#2a6aa8', 0.05), box(0.24, 0.02, 0.16, '#fffaf2', 0.11)); },
    racing_flags: (g) => { g.add(cyl(0.012, 0.5, '#8a5a2a', 0.25, -0.1), cyl(0.012, 0.5, '#8a5a2a', 0.25, 0.1), box(0.2, 0.12, 0.01, '#c8321e', 0.42, -0.0)); },
    cocoa_tin: (g) => { g.add(cyl(0.15, 0.26, '#6a3a2a', 0.13), cyl(0.155, 0.05, '#e8b84a', 0.28), cyl(0.155, 0.06, '#fffaf2', 0.13)); },
    wool_scarves: (g) => { g.add(box(0.4, 0.1, 0.3, '#c8321e', 0.05), box(0.4, 0.1, 0.3, '#fffaf2', 0.15), box(0.4, 0.1, 0.3, '#2a6aa8', 0.25), box(0.42, 0.02, 0.05, '#e8b84a', 0.15)); },
    nail_barrel: (g) => { g.add(cyl(0.2, 0.36, '#8a5a2a', 0.18), cyl(0.205, 0.03, '#3a3a40', 0.08), cyl(0.205, 0.03, '#3a3a40', 0.28), cyl(0.18, 0.02, '#a0a0a8', 0.37)); },
    tar_pot: (g) => { g.add(cyl(0.17, 0.2, '#2a2a30', 0.1), cyl(0.15, 0.02, '#3a3a40', 0.21), box(0.04, 0.08, 0.04, '#8a5a2a', 0.22, 0.12)); },
    lamp_glass: (g) => { g.add(box(0.4, 0.2, 0.3, '#c8b890', 0.1), solid(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 10, 1, true), '#bfe3f2', [-0.08, 0.28, 0]), ball(0.05, '#f0bd45', 0.26, 0.08)); },
    knotted_net: (g) => { g.add(solid(new THREE.SphereGeometry(0.26, 10, 8).scale(1.2, 0.8, 1), '#6a8aa8', [0, 0.2, 0]), solid(new THREE.TorusGeometry(0.2, 0.012, 6, 14).rotateX(Math.PI / 2), '#a07a40', [0, 0.22, 0]), ball(0.04, '#c8321e', 0.4, 0.1)); },
    oil_can: (g) => { g.add(box(0.2, 0.26, 0.14, '#c8321e', 0.13), cyl(0.03, 0.1, '#c9a040', 0.31, 0.04), box(0.02, 0.1, 0.1, '#c8321e', 0.3, -0.06)); },
    rye_loaves: (g) => { g.add(solid(new THREE.SphereGeometry(0.2, 10, 8).scale(1.4, 0.7, 1), '#8a5a2a', [0, 0.14, 0]), solid(new THREE.SphereGeometry(0.15, 10, 8).scale(1.4, 0.6, 1), '#9a6a3a', [0.04, 0.26, 0.02]), box(0.5, 0.04, 0.32, '#c8b890', 0.02)); },
    sweet_buns: (g) => { g.add(box(0.48, 0.03, 0.34, '#c8b890', 0.015), ball(0.1, '#e0b070', 0.11, -0.13), ball(0.1, '#e0b070', 0.11, 0.1), ball(0.1, '#d9a35a', 0.11, -0.02, 0.13), ball(0.025, '#c8321e', 0.2, -0.13)); },
    fishing_line: (g) => { g.add(cyl(0.13, 0.04, '#8a5a2a', 0.02), cyl(0.12, 0.1, '#bfe3f2', 0.09), cyl(0.13, 0.04, '#8a5a2a', 0.16), box(0.03, 0.04, 0.2, '#a0a0a8', 0.09, 0.14)); },
    bait_bucket: (g) => { g.add(solid(new THREE.CylinderGeometry(0.17, 0.13, 0.26, 12), '#3a6a8a', [0, 0.13, 0]), solid(new THREE.TorusGeometry(0.15, 0.012, 6, 14).rotateX(Math.PI / 2), '#a0a0a8', [0, 0.27, 0]), ball(0.04, '#c86a6a', 0.28, 0.05)); },
    hilda_letter: (g) => {
      g.add(box(0.46, 0.06, 0.3, '#fff6e6', 0.05), box(0.47, 0.065, 0.05, '#9fc6e6', 0.05));
      g.add(solid(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), '#b03a48', [0.1, 0.09, 0]));
    },
  };
}
