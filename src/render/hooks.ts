import * as THREE from 'three';
import { HOOKS, WIRES } from '../sim/hook';
import type { ViewPlayer } from '../sim/view';

/**
 * M37 Mail Hook: a brass ring on every hook (with a little bracket back to the roof or down the post), a bright one round
 * the hook you would catch now, and the line while a courier is being pulled. Reads sim state only.
 */
export function createHooks(scene: THREE.Scene) {
  const brass = new THREE.MeshLambertMaterial({ color: '#f2c14e', emissive: '#8a6414', emissiveIntensity: 0.55 });
  const iron = new THREE.MeshLambertMaterial({ color: '#4a5270' });
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.22, 0.05, 6, 16), brass, HOOKS.length);
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), iron, HOOKS.length);
  const o = new THREE.Object3D();
  HOOKS.forEach((h, i) => {
    const [x, y, z] = h.pos;
    // The ring faces out from its roof; a post's faces up the street.
    o.position.set(x, y, z); o.scale.set(1, 1, 1); o.rotation.set(0, h.over ? Math.atan2(h.over[0], h.over[1]) : 0, 0); o.updateMatrix();
    rings.setMatrixAt(i, o.matrix);
    if (h.over) { o.position.set(x + h.over[0] * 0.3, y + 0.2, z + h.over[1] * 0.3); o.scale.set(1, 1, 0.6); }
    else { const foot = h.foot ?? y - 0.6; o.position.set(x, (y - 0.2 + foot) / 2, z); o.rotation.set(Math.PI / 2, 0, 0); o.scale.set(1, 1, y - 0.2 - foot); }
    o.updateMatrix();
    arms.setMatrixAt(i, o.matrix);
  });
  rings.computeBoundingSphere(); arms.computeBoundingSphere();
  // The routes: a wire from each hook to the next shows the way.
  const span = WIRES.flatMap(([a, b]) => [...HOOKS[a]!.pos, ...HOOKS[b]!.pos]);
  const wireGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(span, 3));
  scene.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.8 })));
  const aim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 24), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.9, depthTest: false }));
  aim.renderOrder = 6; aim.visible = false;
  const lineGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5).rotateX(Math.PI / 2);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#5a4632' });
  const lines: THREE.Mesh[] = [];
  scene.add(rings, arms, aim);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  return {
    update(players: readonly ViewPlayer[], positions: readonly ({ x: number; y: number; z: number } | undefined)[], me: number, time: number, camera: THREE.Camera) {
      let used = 0;
      players.forEach((p, i) => {
        const at = positions[i] ?? p.pos;
        if (p.mode !== 'hooking' || !p.hookTo) return;
        let line = lines[used];
        if (!line) { line = new THREE.Mesh(lineGeo, lineMat); lines.push(line); scene.add(line); }
        used++;
        from.set(at.x, at.y + 0.25, at.z); to.set(p.hookTo.x, p.hookTo.y, p.hookTo.z);
        line.position.lerpVectors(from, to, 0.5);
        line.scale.set(1, 1, Math.max(0.01, from.distanceTo(to)));
        line.lookAt(to);
        line.visible = true;
      });
      for (let i = used; i < lines.length; i++) lines[i]!.visible = false;
      // The ring round what the Hook would catch now, as the sim works it out (reach, aim and a clear line).
      const at = players[me]?.scene ? undefined : players[me]?.hookAim;
      aim.visible = Boolean(at);
      if (at) {
        aim.position.set(at.x, at.y, at.z);
        aim.quaternion.copy(camera.quaternion);
        aim.scale.setScalar(1 + Math.sin(time * 6) * 0.15);
      }
    },
  };
}
