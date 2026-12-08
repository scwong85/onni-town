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
    ice_cream: (g) => { g.add(box(0.42, 0.34, 0.42, '#bfe3f2', 0.17), ball(0.14, '#f7c6d9', 0.42, -0.06), ball(0.13, '#fff1dc', 0.44, 0.08)); },
    flowers: (g) => { g.add(solid(new THREE.ConeGeometry(0.2, 0.5, 10).rotateX(Math.PI), '#9fd4a0', [0, 0.25, 0]), ball(0.1, '#f28fa5', 0.55, -0.08), ball(0.1, '#ffd166', 0.58, 0.07), ball(0.09, '#b9a3e6', 0.52, 0, 0.09)); },
    fish: (g) => { g.add(box(0.8, 0.22, 0.4, '#d9e8ef', 0.11), solid(new THREE.SphereGeometry(0.2, 10, 8).scale(1.6, 0.6, 0.7), '#8fb0c8', [0, 0.32, 0])); },
    bread: (g) => { g.add(solid(new THREE.SphereGeometry(0.22, 12, 8).scale(1.5, 0.7, 0.9), '#d99a5a', [0, 0.15, 0]), box(0.5, 0.05, 0.3, '#fff6e6', 0.03)); },
    coffee: (g) => { g.add(cyl(0.12, 0.26, '#fff1dc', 0.13, -0.1), cyl(0.12, 0.26, '#fff1dc', 0.13, 0.12), box(0.5, 0.04, 0.3, '#9a6b48', 0.02)); },
    cello: (g) => { g.add(solid(new THREE.SphereGeometry(0.4, 14, 10).scale(1.8, 0.45, 1), '#b0643a', [0, 0.3, 0]), box(1.4, 0.12, 0.12, '#5a3f32', 0.38, 0.7)); },
    wedding_cake: (g) => { g.add(cyl(0.6, 0.35, '#fff6e6', 0.2), cyl(0.42, 0.3, '#fff1dc', 0.5), cyl(0.26, 0.26, '#fff6e6', 0.77), ball(0.08, '#f28fa5', 0.95)); },
    urgent_letter: (g, id) => { g.add(box(0.5, 0.06, 0.34, id === 'rank_letter' ? '#ffe9a8' : '#fffaf0', 0.05), ball(0.06, '#d9506a', 0.1)); },
    rank_letter: (g, id) => { g.add(box(0.5, 0.06, 0.34, id === 'rank_letter' ? '#ffe9a8' : '#fffaf0', 0.05), ball(0.06, '#d9506a', 0.1)); },
    kitten: (g) => { g.add(box(0.5, 0.3, 0.4, '#c8a070', 0.15), ball(0.16, '#f2b880', 0.42), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [-0.08, 0.58, 0]), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [0.08, 0.58, 0])); },
    toolbox: (g) => { g.add(box(0.7, 0.35, 0.32, '#d9506a', 0.18), box(0.4, 0.06, 0.06, '#4a4a5a', 0.42)); },
    yarn: (g) => { g.add(cyl(0.28, 0.22, '#c28f5c', 0.11), ball(0.12, '#6aa0c8', 0.28, -0.1), ball(0.12, '#f28fa5', 0.3, 0.1)); },
    clock: (g) => { g.add(box(0.5, 0.6, 0.3, '#9a6b48', 0.3), cyl(0.18, 0.05, '#fffaf0', 0.36, 0, 0.16).rotateX(Math.PI / 2)); },
    soup: (g) => { g.add(solid(new THREE.CylinderGeometry(0.24, 0.2, 0.3, 14), '#e08a3c', [0, 0.15, 0]), solid(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 14), '#f2d3a0', [0, 0.33, 0])); },
    love_letter: (g) => { g.add(box(0.46, 0.06, 0.32, '#ffe3ec', 0.05), solid(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 0.5, 1), '#d9506a', [0, 0.1, 0])); },
    secret_gift: (g) => { g.add(box(0.42, 0.36, 0.42, '#4a4a7a', 0.18), box(0.44, 0.38, 0.08, '#ffd166', 0.19), box(0.08, 0.38, 0.44, '#ffd166', 0.19)); },
    telescope: (g) => { g.add(solid(new THREE.CylinderGeometry(0.16, 0.24, 1.8, 14).rotateZ(Math.PI / 2), '#c9a06a', [0, 0.35, 0]), box(1.2, 0.12, 0.5, '#6b4a3a', 0.08)); },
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
      g.add(solid(new THREE.CapsuleGeometry(0.1, 0.3, 4, 10).rotateZ(Math.PI / 2), '#3e6e8e', [0, 0.1, 0]));
      g.add(solid(new THREE.TorusGeometry(0.06, 0.012, 6, 14), '#d8c27a', [-0.08, 0.22, 0]), solid(new THREE.TorusGeometry(0.06, 0.012, 6, 14), '#d8c27a', [0.08, 0.22, 0]));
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
    spare_teeth: (g) => { g.add(box(0.4, 0.14, 0.3, '#9fc6e6', 0.07), solid(new THREE.TorusGeometry(0.1, 0.035, 6, 12, Math.PI).rotateX(-Math.PI / 2), '#fffaf0', [0, 0.17, 0]), ball(0.05, '#f28fa5', 0.16, 0, 0.05)); },
    haunted_accordion: (g) => {
      g.add(box(0.2, 0.4, 0.4, '#b03a48', 0.22, -0.3), box(0.2, 0.4, 0.4, '#b03a48', 0.22, 0.3));
      for (let i = 0; i < 4; i++) g.add(box(0.08, 0.36, 0.38, i % 2 ? '#f6ead0' : '#4a4a5a', 0.22, -0.15 + i * 0.1));
      g.add(ball(0.06, '#dfeef7', 0.6, 0), ball(0.025, '#2a2a2a', 0.62, -0.02, 0.05), ball(0.025, '#2a2a2a', 0.62, 0.02, 0.05));
    },
    jar_of_fog: (g) => { g.add(cyl(0.16, 0.36, '#dfe8ee', 0.18), cyl(0.17, 0.06, '#9a6b48', 0.39), ball(0.1, '#ffffff', 0.2, -0.03), ball(0.08, '#f2f6f8', 0.25, 0.04)); },
    mystery_meat: (g) => { g.add(box(0.5, 0.05, 0.36, '#fffaf0', 0.03), solid(new THREE.SphereGeometry(0.18, 10, 8).scale(1.5, 0.6, 1), '#c86a6a', [0, 0.13, 0]), box(0.14, 0.01, 0.1, '#fffaf0', 0.22, 0.1)); },
    hilda_letter: (g) => {
      g.add(box(0.46, 0.06, 0.3, '#fff6e6', 0.05), box(0.47, 0.065, 0.05, '#9fc6e6', 0.05));
      g.add(solid(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), '#b03a48', [0.1, 0.09, 0]));
    },
  };
}
