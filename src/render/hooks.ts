import * as THREE from 'three';
import { HOOKS, hookScore } from '../sim/hook';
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
    else { o.position.set(x, y - 0.3, z); o.rotation.set(Math.PI / 2, 0, 0); o.scale.set(1, 1, 0.25); }
    o.updateMatrix();
    arms.setMatrixAt(i, o.matrix);
  });
  rings.computeBoundingSphere(); arms.computeBoundingSphere();
  const aim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 24), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.9, depthTest: false }));
  aim.renderOrder = 6; aim.visible = false;
  const lineGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5).rotateX(Math.PI / 2);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#5a4632' });
  const lines: THREE.Mesh[] = [];
  scene.add(rings, arms, aim);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  return {
    /** `reach` is the local courier's (0: no Hook). */
    update(players: readonly ViewPlayer[], positions: readonly ({ x: number; y: number; z: number } | undefined)[], me: number, reach: number, time: number, camera: THREE.Camera) {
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
      // The ring round the hook you would catch: along the way you face (the sim does the same, plus a line-of-sight check).
      const p = players[me];
      let best = -1, score = Infinity;
      if (p && reach > 0 && !p.scene && p.mode !== 'hooking') {
        const at = positions[me] ?? p.pos;
        for (let i = 0; i < HOOKS.length; i++) {
          const [x, y, z] = HOOKS[i]!.pos;
          if (Math.abs(x - at.x) > reach || Math.abs(z - at.z) > reach) continue;
          const s = hookScore(at, { x, y, z }, Math.sin(p.facing), Math.cos(p.facing), reach);
          if (s !== null && s < score) { score = s; best = i; }
        }
      }
      aim.visible = best >= 0;
      if (best >= 0) {
        const [x, y, z] = HOOKS[best]!.pos;
        aim.position.set(x, y, z);
        aim.quaternion.copy(camera.quaternion);
        aim.scale.setScalar(1 + Math.sin(time * 5) * 0.08);
      }
    },
  };
}
