import * as THREE from 'three';
import { MARKET_STALLS, planBoxes, type DayPlan } from '../sim/dayplan';
import { level } from '../sim/level';
import type { Assets } from './assets';
import type { Kit } from './kit';

/**
 * Everything that changes with the day or the save: weather (snow, fog, wind), the event's props, the café
 * (boarded up or restored), and the occasional seagull. Render only.
 */
export function createDressing(scene: THREE.Scene, kit: Kit, assets: Assets) {
  const root = new THREE.Group();
  scene.add(root);
  const place = (type: string, x: number, y: number, z: number, rot = 0, parent: THREE.Object3D = root) => {
    const src = assets.town.get(type);
    if (!src) return null;
    const o = src.clone(true);
    kit.skin(o, {}, 1);
    o.position.set(x, y, z);
    o.rotation.y = THREE.MathUtils.degToRad(rot);
    parent.add(o);
    return o;
  };

  // The café on the far bank: boarded up until the host's save restores it.
  const cafePos = level.places.cafe ?? [14, 0, -57.5];
  const boarded = place('cafe_boarded', cafePos[0], cafePos[1], cafePos[2])!;
  const cafe = place('cafe', cafePos[0], cafePos[1], cafePos[2])!;
  const cafeExtras = new THREE.Group();
  root.add(cafeExtras);
  for (const [dx, dz] of [[-3.2, 5.2], [3.2, 5.2]] as const) place('planter', cafePos[0] + dx, 0, cafePos[2] + dz, 0, cafeExtras);
  place('bench', cafePos[0] - 5.5, 0, cafePos[2] + 4.5, 90, cafeExtras);

  // Day group: rebuilt whenever the plan changes.
  let day = new THREE.Group();
  root.add(day);
  let key = '';

  // Snow: falling flakes around the camera focus.
  const FLAKES = 1400;
  const flakeGeo = new THREE.BufferGeometry();
  const flakePos = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i++) {
    flakePos[i * 3] = (Math.random() - 0.5) * 70; flakePos[i * 3 + 1] = Math.random() * 30; flakePos[i * 3 + 2] = (Math.random() - 0.5) * 70;
  }
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
  flakes.visible = false;
  flakes.frustumCulled = false;
  scene.add(flakes);

  // Gale: pale streaks blowing downwind.
  const STREAKS = 90;
  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(STREAKS * 6);
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }));
  streaks.visible = false;
  streaks.frustumCulled = false;
  scene.add(streaks);
  const streakSeed = Array.from({ length: STREAKS }, () => [Math.random() * 60 - 30, 0.5 + Math.random() * 6, Math.random() * 60 - 30, Math.random()]);

  // Seagulls that carry parcels away (seagull raid).
  const gullMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const gullGeo = new THREE.BufferGeometry();
  gullGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.6, 0.15, 0, 0, 0, 0.1, 0, 0, -0.1, 0.6, 0.15, 0, 0, 0, 0.1, 0, 0, -0.1]), 3));
  gullGeo.computeVertexNormals();
  const gulls: { mesh: THREE.Mesh; t: number; from: THREE.Vector3; to: THREE.Vector3 }[] = [];
  let wind = { x: 0, z: 0 };

  return {
    /** Lay out the day's look. Cheap to call every frame: it only rebuilds when the plan changes. */
    setPlan(plan: DayPlan | null, sky: { setFogScale(k: number): void }) {
      const k = plan ? `${plan.seed}:${plan.dayNumber}:${plan.weather}:${plan.event}:${plan.restored.join(',')}` : 'none';
      if (k === key) return;
      key = k;
      root.remove(day);
      day = new THREE.Group();
      root.add(day);
      const restored = plan?.restored.includes('cafe') ?? false;
      boarded.visible = !restored;
      cafe.visible = restored;
      cafeExtras.visible = restored;
      wind = plan?.wind ?? { x: 0, z: 0 };
      kit.setSnow(plan?.weather === 'snow' ? 0.88 : 0);
      sky.setFogScale(plan?.weather === 'fog' ? 0.22 : 1);
      flakes.visible = plan?.weather === 'snow';
      streaks.visible = plan?.weather === 'gale';
      if (!plan) return;
      for (const b of planBoxes(plan)) {
        if (b.mat !== 'ice') continue;
        const ice = new THREE.Mesh(new THREE.BoxGeometry(...b.size), kit.variant('#dfeef7'));
        ice.position.set(...b.pos);
        ice.receiveShadow = true;
        day.add(ice);
      }
      if (plan.event === 'market') {
        for (const [x, z] of MARKET_STALLS) place('stall', x, 0, z, z > 30 ? 180 : 0, day);
        for (const [x, z] of [[-9, 28], [9, 28], [0, 22], [0, 36]] as const) place('bunting', x, 3.4, z, x === 0 ? 0 : 90, day);
      }
      if (plan.event === 'bridge') {
        for (const z of [-22.6, -35.4]) place('barrier', 42, 0, z, 0, day);
      }
      if (plan.event === 'lanterns') {
        for (let x = -40; x <= 40; x += 8) { place('lamp', x, 0, -22.9, 0, day); place('lamp', x + 4, 0, -35.1, 0, day); }
        for (const [x, z] of [[-14, 28], [14, 28], [0, -76], [-20, -64.5], [20, -64.5]] as const) place('bunting', x, 3.6, z, 0, day);
      }
    },

    gull(from: { x: number; y: number; z: number }) {
      const mesh = new THREE.Mesh(gullGeo, gullMat);
      scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      gulls.push({ mesh, t: 0, from: new THREE.Vector3(from.x, from.y + 0.6, from.z), to: new THREE.Vector3(from.x + Math.cos(a) * 30, from.y + 18, from.z + Math.sin(a) * 30) });
    },

    update(dt: number, time: number, focus: THREE.Vector3) {
      if (flakes.visible) {
        for (let i = 0; i < FLAKES; i++) {
          let y = flakePos[i * 3 + 1]! - dt * (1.4 + (i % 5) * 0.2);
          if (y < 0) y += 30;
          flakePos[i * 3 + 1] = y;
          flakePos[i * 3] = flakePos[i * 3]! + Math.sin(time * 0.7 + i) * dt * 0.3;
        }
        flakeGeo.attributes.position!.needsUpdate = true;
        flakes.position.set(focus.x, focus.y - 4, focus.z);
      }
      if (streaks.visible) {
        const len = Math.hypot(wind.x, wind.z) || 1;
        const ux = wind.x / len, uz = wind.z / len;
        streakSeed.forEach((s, i) => {
          s[3] = (s[3]! + dt * 0.5) % 1;
          const x = s[0]! + ux * (s[3]! * 40 - 20), z = s[2]! + uz * (s[3]! * 40 - 20);
          streakPos.set([x, s[1]!, z, x + ux * 2.2, s[1]!, z + uz * 2.2], i * 6);
        });
        streakGeo.attributes.position!.needsUpdate = true;
        streaks.position.set(focus.x, focus.y - 1, focus.z);
      }
      for (let i = gulls.length - 1; i >= 0; i--) {
        const g = gulls[i]!;
        g.t += dt / 2.2;
        g.mesh.position.lerpVectors(g.from, g.to, g.t);
        g.mesh.lookAt(g.to);
        g.mesh.scale.set(1, 1 + Math.sin(time * 18) * 0.6, 1);
        if (g.t >= 1) { scene.remove(g.mesh); gulls.splice(i, 1); }
      }
    },
  };
}
