import * as THREE from 'three';
import type { Kit } from './kit';

/** M41: a patch of pale lichen showing through the snow: where the reindeer wants to go. */
export function createLichen(kit: Kit, at: readonly number[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(at[0]!, at[1]!, at[2]!);
  const bare = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24).rotateX(-Math.PI / 2), kit.variant('#8b9a6b'));
  bare.position.y = 0.03;
  bare.receiveShadow = true;
  g.add(bare);
  // Cushions in a loose ring: laid out by hand, so they look the same every day.
  const puffs: [number, number, number][] = [[0, 0, 0.3], [0.7, 0.3, 0.24], [-0.6, 0.5, 0.26], [0.2, -0.8, 0.22], [-0.8, -0.4, 0.2], [0.9, -0.5, 0.18], [-0.1, 0.95, 0.2]];
  puffs.forEach(([x, z, r], i) => {
    const geo = new THREE.IcosahedronGeometry(r, 1).scale(1, 0.65, 1);
    const m = new THREE.Mesh(geo, kit.variant(i % 2 ? '#d9e0b4' : '#c3cf96'));
    m.position.set(x, r * 0.4, z);
    m.rotation.y = i * 1.7;
    m.castShadow = true;
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.6)));
    g.add(m);
  });
  return g;
}
