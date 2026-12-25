import * as THREE from 'three';
import type { PetKind } from '../sim/content';
import type { DayPlan } from '../sim/dayplan';
import type { Kit } from './kit';
import { PetView } from './pets';

/**
 * Town life, outdoors: your own front door (a mat, a lantern that is lit towards evening), a Hook in the water on its
 * line, something that glints down in the canal, and an animal that is nobody's. Reads sim state only.
 */
export function createTownLife(scene: THREE.Scene, kit: Kit) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = 1) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (outline) m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(outline)));
    parent.add(m);
    return m;
  };
  // The door: it stands against the house front, just behind the spot where you go in.
  const door = new THREE.Group();
  part(door, new THREE.BoxGeometry(1.12, 2.1, 0.08), '#6b4a34', 0, 1.05, -0.72);
  part(door, new THREE.BoxGeometry(0.92, 1.96, 0.1), '#4f7f86', 0, 0.98, -0.69, 0.6);
  part(door, new THREE.BoxGeometry(0.5, 0.5, 0.04), '#ffe3a3', 0, 1.5, -0.64, 0.5);
  part(door, new THREE.SphereGeometry(0.05, 10, 8), '#e2b44a', 0.36, 0.95, -0.61, 0);
  part(door, new THREE.BoxGeometry(1.0, 0.04, 0.56), '#a5633f', 0, 0.02, -0.2, 0.5);
  part(door, new THREE.BoxGeometry(0.72, 0.045, 0.32), '#d8a86a', 0, 0.022, -0.2, 0);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#8a7a5a' });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), lampMat);
  lamp.position.set(0.78, 1.95, -0.55);
  part(door, new THREE.BoxGeometry(0.05, 0.05, 0.3), '#3a2e2a', 0.78, 2.1, -0.66, 0);
  door.add(lamp);
  root.add(door);
  const unlit = new THREE.Color('#9a8a66'), lit = new THREE.Color('#ffdf8a');

  // The line and what is on the end of it: the brass hook hangs under a cork.
  const float = new THREE.Group();
  part(float, new THREE.SphereGeometry(0.13, 14, 10), '#e8583c', 0, 0.04, 0);
  part(float, new THREE.SphereGeometry(0.1, 14, 8), '#fff6e4', 0, 0.12, 0, 0);
  root.add(float);
  const cord = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3)), new THREE.LineBasicMaterial({ color: '#5a4632' }));
  cord.frustumCulled = false;
  root.add(cord);
  const ringGeo = new THREE.RingGeometry(0.8, 0.9, 28).rotateX(-Math.PI / 2);
  const rings = [0, 1].map(() => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); root.add(m); return m; });
  const bang = part(root, new THREE.ConeGeometry(0.09, 0.34, 10).rotateX(Math.PI), '#ffcf4a', 0, 0, 0);
  const dot = part(bang, new THREE.SphereGeometry(0.07, 10, 8), '#ffcf4a', 0, -0.28, 0);
  dot.castShadow = false;

  // Something down there catches the light: a small four-pointed star that comes and goes.
  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 0.05 : 0.28; if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(r, 0); }
  const starGeo = new THREE.ShapeGeometry(star), glints: THREE.Mesh[] = [];

  let animal: PetView | null = null;
  const at = new THREE.Vector3();
  return {
    /** Where the stray is on screen, for tests. */
    get stray() { return animal?.group.visible ? animal.group.position : null; },
    update(plan: DayPlan | null | undefined, hand: { x: number; y: number; z: number } | undefined, camera: THREE.Camera, evening: number, dt: number, time: number) {
      const s = plan?.story;
      root.visible = Boolean(s?.door) && !s?.stage?.film;
      if (animal) animal.group.visible = false;
      if (!root.visible || !s?.door) return;
      door.position.set(s.door[0], s.door[1], s.door[2]);
      lampMat.color.lerpColors(unlit, lit, evening);
      const l = s.line;
      float.visible = cord.visible = Boolean(l);
      bang.visible = Boolean(l?.bite);
      for (const r of rings) r.visible = Boolean(l);
      if (l) {
        const dip = l.bite ? -0.16 + Math.sin(time * 26) * 0.06 : Math.sin(time * 2.2) * 0.025;
        float.position.set(l.x, l.y + dip, l.z);
        float.rotation.set(Math.sin(time * 1.7) * 0.12, 0, l.bite ? Math.sin(time * 21) * 0.4 : 0.1);
        bang.position.set(l.x, l.y + 1.05 + Math.abs(Math.sin(time * 9)) * 0.12, l.z);
        rings.forEach((r, i) => {
          const f = (time * (l.bite ? 1.8 : 0.45) + i * 0.5) % 1;
          r.position.set(l.x, l.y + 0.02, l.z);
          r.scale.setScalar(0.25 + f * (l.bite ? 1.5 : 0.9));
          (r.material as THREE.MeshBasicMaterial).opacity = (1 - f) * (l.bite ? 0.8 : 0.35);
        });
        if (hand) {
          const p = cord.geometry.getAttribute('position') as THREE.BufferAttribute, sag = l.bite ? 0.05 : 0.55;
          for (let i = 0; i <= 12; i++) { const f = i / 12; p.setXYZ(i, hand.x + (l.x - hand.x) * f, hand.y + 0.25 + (l.y + dip - hand.y - 0.25) * f - Math.sin(f * Math.PI) * sag, hand.z + (l.z - hand.z) * f); }
          p.needsUpdate = true;
        }
      }
      const spots = s.glints ?? [];
      while (glints.length < spots.length) { const g = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, depthWrite: false })); glints.push(g); root.add(g); }
      glints.forEach((g, i) => {
        const q = spots[i];
        g.visible = Boolean(q);
        if (!q) return;
        const f = Math.max(0, Math.sin(time * 1.1 + i * 2.1));
        g.position.set(q[0], -0.22, q[1]);
        g.quaternion.copy(camera.quaternion);
        g.rotateZ(time * 0.4 + i);
        g.scale.setScalar(0.4 + f * 1.1);
        (g.material as THREE.MeshBasicMaterial).opacity = f * 0.95;
      });
      const a = s.stray;
      if (a && a.mood !== 'away') {
        if (!animal) { animal = new PetView(kit, a.kind as PetKind, 5.1); scene.add(animal.group); }
        animal.group.visible = true;
        at.set(a.x, a.y, a.z);
        animal.update(at, a.yaw, a.mood === 'flee' || a.mood === 'come', false, dt, time);
      }
    },
  };
}
