import * as THREE from 'three';
import { courierDefs } from '../sim/round';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { Trophy, TrophyDef } from '../sim/trophies';
import type { Assets } from './assets';
import { Character, type Outfit } from './character';
import type { Kit } from './kit';

/**
 * A7: the town trophies, built from primitives (plus the courier model for the statue, cast in bronze).
 * Each group sits at the trophy's `pos`; its solid parts match `trophies.json`'s boxes.
 */
export function buildTrophy(kit: Kit, assets: Assets, def: TrophyDef, built: Trophy): THREE.Group {
  const g = new THREE.Group();
  g.name = `trophy:${def.id}`;
  g.position.set(...def.pos);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  if (def.id === 'bandstand') {
    const wood = kit.variant('#f4ead5'), roof = kit.variant('#c8463d'), deck = kit.variant('#b07a4f');
    add(new THREE.CylinderGeometry(2.2, 2.3, 0.4, 8), deck, 0, 0.2, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      add(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), wood, Math.cos(a) * 1.95, 1.6, Math.sin(a) * 1.95);
    }
    add(new THREE.CylinderGeometry(2.25, 2.25, 0.14, 8), wood, 0, 2.85, 0);
    add(new THREE.ConeGeometry(2.5, 1.2, 8), roof, 0, 3.5, 0).rotation.y = Math.PI / 8;
    add(new THREE.SphereGeometry(0.14, 8, 6), kit.variant('#ffd166'), 0, 4.15, 0);
    // Bunting: little flags in turn round the eaves.
    const flags = ['#ffd166', '#59d0e6', '#ef476f', '#06d6a0'].map((c) => kit.variant(c, THREE.DoubleSide));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const f = add(new THREE.ConeGeometry(0.12, 0.26, 3), flags[i % flags.length]!, Math.cos(a) * 2.3, 2.62, Math.sin(a) * 2.3);
      f.rotation.x = Math.PI;
    }
  } else if (def.id === 'lantern_arch') {
    const stone = kit.variant('#b9b2a6'), cap = kit.variant('#8e877c'), cord = kit.variant('#5a4632');
    for (const x of [-1.6, 1.6]) {
      add(new THREE.BoxGeometry(0.5, 3.6, 0.5), stone, x, 1.8, 0);
      add(new THREE.BoxGeometry(0.66, 0.22, 0.66), cap, x, 3.71, 0);
    }
    add(new THREE.BoxGeometry(3.9, 0.3, 0.42), stone, 0, 3.97, 0);
    add(new THREE.BoxGeometry(1.2, 0.36, 0.46), cap, 0, 4.3, 0);
    const glow = kit.mat('lamp', '#ffcf6b');
    const red = kit.variant('#d64545');
    for (let i = 0; i < 5; i++) {
      const x = -1.1 + i * 0.55, drop = 0.35 + 0.18 * Math.sin((i / 4) * Math.PI);
      add(new THREE.CylinderGeometry(0.012, 0.012, drop, 4), cord, x, 3.82 - drop / 2, 0);
      add(new THREE.SphereGeometry(0.16, 10, 8), i % 2 ? red : glow, x, 3.82 - drop - 0.14, 0).scale.set(1, 1.25, 1);
    }
  } else if (def.id === 'statue') {
    const granite = kit.variant('#8a8d93'), bronze = kit.variant('#a9783f');
    add(new THREE.BoxGeometry(1.4, 1.2, 1.4), granite, 0, 0.6, 0);
    add(new THREE.BoxGeometry(1.6, 0.14, 1.6), granite, 0, 1.27, 0);
    const c = courierDefs.find((x) => x.id === built.courier);
    const outfit: Outfit = {};
    if (c) {
      const l = c.look;
      Object.assign(outfit, { hat: l.hat, build: l.build, height: l.height, hairStyle: l.hairStyle as Outfit['hairStyle'], figure: l.figure, props: l.props, noBag: l.noBag, courier: c.id as Outfit['courier'] });
    }
    const figure = new Character(kit, assets, outfit);
    figure.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.hull) m.material = bronze;
    });
    const stand = new THREE.Group();
    stand.position.y = 1.34;
    stand.scale.setScalar(1.15);
    // The figure's origin is its capsule centre: lift it so the feet stand on the plinth.
    figure.group.position.y = CAPSULE_CENTER_Y;
    stand.add(figure.group);
    stand.rotation.y = -Math.PI / 2; // facing the square
    g.add(stand);
    g.userData.courier = built.courier;
  }
  return g;
}
