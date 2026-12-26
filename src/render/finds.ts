import * as THREE from 'three';
import type { PlannedFind } from '../sim/home';

/**
 * The evening at home: route finds lying on the ground (a shell, sea glass, driftwood, wild flowers, wool). Each bobs
 * gently over a faint glow; one taken is hidden. Reads sim state only. Drawn on host and solo (a guest has no `found`).
 */
const LOOK: Record<string, { color: string; geo: () => THREE.BufferGeometry }> = {
  shell: { color: '#f4c9b0', geo: () => new THREE.SphereGeometry(0.2, 10, 8).scale(1, 0.6, 1) },
  sea_glass: { color: '#7fd6c4', geo: () => new THREE.OctahedronGeometry(0.2) },
  driftwood: { color: '#b89a72', geo: () => new THREE.CylinderGeometry(0.07, 0.09, 0.6, 7).rotateZ(Math.PI / 2.4) },
  flower: { color: '#ffd23f', geo: () => new THREE.IcosahedronGeometry(0.2, 0) },
  feather: { color: '#dfe6ea', geo: () => new THREE.SphereGeometry(0.24, 10, 6).scale(0.35, 1.2, 0.1) },
  wool: { color: '#f1ece2', geo: () => new THREE.SphereGeometry(0.24, 10, 8) },
};

export function createFinds(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fff0b0', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const glowGeo = new THREE.CircleGeometry(0.75, 20).rotateX(-Math.PI / 2);
  const mats = new Map<string, THREE.MeshLambertMaterial>();
  let built: readonly PlannedFind[] | undefined;
  const items: { id: number; g: THREE.Group; mesh: THREE.Object3D; phase: number }[] = [];
  const clear = () => { for (const it of items) root.remove(it.g); items.length = 0; };
  return {
    update(finds: readonly PlannedFind[] | undefined, found: readonly number[] | undefined, t: number) {
      if (finds !== built) {
        built = finds; clear();
        for (const f of finds ?? []) {
          const look = LOOK[f.kind] ?? LOOK.shell!;
          let m = mats.get(look.color);
          if (!m) { m = new THREE.MeshLambertMaterial({ color: look.color, emissive: look.color, emissiveIntensity: 0.35 }); mats.set(look.color, m); }
          const g = new THREE.Group();
          const mesh = new THREE.Mesh(look.geo(), m);
          mesh.position.y = 0.45;
          const glow = new THREE.Mesh(glowGeo, glowMat);
          glow.position.y = 0.06;
          g.add(mesh, glow);
          g.position.set(f.pos[0], f.pos[1], f.pos[2]);
          root.add(g);
          items.push({ id: f.id, g, mesh, phase: f.id * 1.7 });
        }
      }
      const taken = new Set(found ?? []);
      for (const it of items) {
        it.g.visible = found !== undefined && !taken.has(it.id);
        it.mesh.position.y = 0.45 + Math.sin(t * 2 + it.phase) * 0.08;
        it.mesh.rotation.y = t * 0.9 + it.phase;
      }
    },
  };
}
