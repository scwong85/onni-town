import * as THREE from 'three';
import town from '../data/town.json';
import dressingData from '../data/dressing.json';
import { level } from '../sim/level';
import { allCrowdDefs, crowdAt, crowdLive, type CrowdDay } from '../sim/crowd';
import type { EyeStyle, HairStyle, MouthStyle } from './face';
import type { Assets } from './assets';
import { Character } from './character';
import type { Kit } from './kit';
import { nearRegion } from './regions';

interface Prop { type: string; pos: number[]; rot: number; scale: number }
const props = town.props as Prop[];
const emitters = town.emitters as number[][];
const ducks = town.ducks as number[][];
const scatter = town.scatter as number[][];
/** Drawn by the day dressing instead (they change with the save or the day). */
/** M22: crate stacks and stalls too, so a broken one can be hidden (render/dressing.ts); M23c fences and hedges. */
const DYNAMIC = new Set(['boat', 'cafe_boarded', 'crate_stack', 'stall', 'fence', 'bush']);
const FLOWER_HEX = ['#f28fa5', '#ffd166', '#fff6e6', '#b9a3e6', '#ff9f68'];

const WATER_FRAG = `
uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uFoam; uniform float uCel; uniform vec4 uRects[8]; uniform vec3 uSunDir; uniform vec3 uSun; uniform float uGlint; uniform vec3 uFogCol; uniform vec3 uFog; // near, far, how much
varying vec3 vWorld;
float rectDist(vec2 p, vec4 r){ vec2 d = max(abs(p - r.xy) - r.zw, 0.0); return length(d); }
void main(){
  vec2 p = vWorld.xz;
  float w = sin(p.x * 0.45 + uTime * 0.9) * sin(p.y * 0.38 - uTime * 0.7) + 0.5 * sin((p.x + p.y) * 0.9 + uTime * 1.6);
  float t = 0.5 + 0.5 * w;
  t = mix(t, floor(t * 3.0) / 3.0, uCel);
  vec3 col = mix(uA, uB, t * 0.7);
  float lines = smoothstep(0.93, 0.98, sin(p.x * 1.3 + w * 2.0 + uTime * 0.8) * 0.5 + 0.5);
  col = mix(col, uB, lines * 0.55);
  float d = 99.0;
  for (int i = 0; i < 8; i++) d = min(d, rectDist(p, uRects[i]));
  float foam = smoothstep(0.95 + 0.25 * sin(p.x * 2.0 + uTime * 1.5), 0.2, d);
  col = mix(col, uFoam, foam * 0.85);
  // A second, thinner ring of foam drifts out from every shore, pier and bridge (Graphics PR 10).
  float ring = fract(uTime * 0.22 + p.x * 0.013 + p.y * 0.011);
  col = mix(col, uFoam, smoothstep(0.18, 0.0, abs(d - 0.6 - ring * 1.6)) * (1.0 - ring) * 0.5);
  // The sun's glint: a streak of sparkle towards the sun, strongest when it is low.
  vec3 v = normalize(vWorld - cameraPosition);
  vec3 r = reflect(v, vec3(0.0, 1.0, 0.0));
  float g = pow(max(dot(r, uSunDir), 0.0), 40.0) * smoothstep(0.55, 0.85, sin(p.x * 2.1 + uTime * 1.7) * sin(p.y * 1.7 - uTime * 1.3) * 0.5 + 0.5);
  col += uSun * g * uGlint;
  col = mix(col, uFogCol, smoothstep(uFog.x, uFog.y, distance(vWorld, cameraPosition)) * uFog.z);
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * The town: baked level + props, water with foam, distant hills, boats and ducks, smoke, birds, petals or
 * fireflies, and ambient villagers. Everything here is decoration; the sim never reads it.
 */
export function buildTown(scene: THREE.Scene, kit: Kit, assets: Assets, opts: { shadows: boolean }) {
  // ---- static: level boxes + props (boats animate, so they are separate)
  const placements = props.filter((p) => !DYNAMIC.has(p.type) && assets.town.has(p.type)).map((p) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(p.rot), 0)),
      new THREE.Vector3(p.scale, p.scale, p.scale),
    );
    return { asset: assets.town.get(p.type)!, matrix: m };
  });
  // The grey-box hop blocks dressed as a woodpile and a hay stack (dressing.json, drawn by dressing.ts) keep their collider only.
  const skinned = new Set(Object.keys(dressingData.blocks).map(Number).map((i) => level.boxes[i]));
  const boxes = level.boxes.filter((b) => !b.hidden && !b.region && !skinned.has(b)).map((b) => ({ pos: b.pos, size: b.size, mat: b.mat ?? '', color: b.color }));
  scene.add(kit.buildStatic(placements, boxes, opts.shadows));

  // ---- water: one big plane under the island; foam hugs the ground slabs
  // Foam hugs the big ground slabs at sea level and the three canal bridges (whose sides stand in the water).
  const grounds = level.boxes.filter((b) => !b.region && b.pos[1] - b.size[1] / 2 <= -0.4 && b.pos[1] + b.size[1] / 2 >= -0.05 && b.size[0] * b.size[2] >= 60)
    .sort((a, b) => b.size[0] * b.size[2] - a.size[0] * a.size[2]);
  const rects = grounds.slice(0, 8).map((b) => new THREE.Vector4(b.pos[0], b.pos[2], b.size[0] / 2, b.size[2] / 2));
  while (rects.length < 8) rects.push(new THREE.Vector4(1e4, 1e4, 0, 0));
  const waterUniforms = {
    uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uFoam: { value: new THREE.Color('#ffffff') },
    uCel: { value: 0 }, uRects: { value: rects },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color('#fff0d0') }, uGlint: { value: 0 },
    uFogCol: { value: new THREE.Color() }, uFog: { value: new THREE.Vector3(90, 330, 0) },
  };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms, fog: false,
      vertexShader: `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: WATER_FRAG,
    }),
  );
  water.position.y = -0.4;
  scene.add(water);

  // ---- hills on the horizon
  const hills = new THREE.Group();
  const hillMat = kit.mat('hill');
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const r = 150 + ((i * 37) % 40);
    const s = 28 + ((i * 53) % 30);
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), hillMat);
    h.scale.set(s * 1.5, s * 0.55, s);
    h.position.set(Math.cos(a) * r, -s * 0.12, Math.sin(a) * r);
    h.rotation.y = a;
    if (nearRegion(h.position.x, h.position.z, s * 1.5 + 10)) continue; // the coast road and Fog Point are there
    hills.add(h);
  }
  scene.add(hills);

  // ---- lawn tufts and wildflowers (instanced)
  const tufts = scatter.filter((q) => q[2] === 0);
  const flowers = scatter.filter((q) => q[2] === 1);
  const tuftMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.42, 5), kit.mat('leaf_alt'), tufts.length * 2);
  const dm = new THREE.Object3D();
  tufts.forEach((q, i) => {
    for (let k = 0; k < 2; k++) {
      dm.position.set(q[0]! + k * 0.12, 0.2, q[1]! + k * 0.07);
      dm.rotation.set((k - 0.5) * 0.3, (i * 1.7) % 6.28, (k - 0.5) * 0.25);
      dm.scale.setScalar(0.8 + ((i * 7 + k) % 5) * 0.12);
      dm.updateMatrix();
      tuftMesh.setMatrixAt(i * 2 + k, dm.matrix);
    }
  });
  tuftMesh.receiveShadow = false;
  scene.add(tuftMesh);
  const flowerMat = kit.variant('#ffffff');
  const flowerMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), flowerMat, flowers.length);
  const stemMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 4), kit.mat('leaf'), flowers.length);
  flowers.forEach((q, i) => {
    dm.position.set(q[0]!, 0.3, q[1]!); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); dm.updateMatrix();
    flowerMesh.setMatrixAt(i, dm.matrix);
    dm.position.y = 0.15; dm.updateMatrix(); stemMesh.setMatrixAt(i, dm.matrix);
  });
  const tintFlowers = () => flowers.forEach((q, i) => flowerMesh.setColorAt(i, kit.tone(FLOWER_HEX[(q[3] ?? 0) % FLOWER_HEX.length]!)));
  tintFlowers();
  scene.add(flowerMesh, stemMesh);

  // ---- boats (bob on the water) and ducks
  const boats: { obj: THREE.Object3D; base: THREE.Vector3; phase: number }[] = [];
  for (const p of props.filter((q) => q.type === 'boat')) {
    const obj = assets.town.get('boat')!.clone(true);
    obj.position.set(p.pos[0]!, p.pos[1]!, p.pos[2]!);
    obj.rotation.y = THREE.MathUtils.degToRad(p.rot);
    kit.skin(obj, {}, 1.2);
    scene.add(obj);
    boats.push({ obj, base: obj.position.clone(), phase: p.pos[0]! });
  }
  const duckGroup: { g: THREE.Group; x: number; z: number; reach: number; ph: number }[] = [];
  for (const [x, z, reach] of ducks) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), kit.mat('trim'));
    body.scale.set(1, 0.7, 1.3);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), kit.mat('trim'));
    head.position.set(0, 0.32, 0.38);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 6), kit.mat('flower_b'));
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.3, 0.6);
    g.add(body, head, beak);
    scene.add(g);
    duckGroup.push({ g, x: x!, z: z!, reach: reach ?? 4, ph: x! });
  }

  // ---- chimney smoke: one instanced mesh, each puff rises, swells and fades by shrinking
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, fog: false, depthWrite: false });
  const PUFFS = 4;
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), smokeMat, emitters.length * PUFFS);
  smoke.frustumCulled = false;
  scene.add(smoke);
  const dummy = new THREE.Object3D();

  // ---- birds
  const birdMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, fog: false });
  const birds: { g: THREE.Group; a: number; r: number; h: number; sp: number; wings: THREE.Mesh[] }[] = [];
  const wingGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.1, 0, -0.25, 0.1, 0, 0.35], 3));
  wingGeo.computeVertexNormals();
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const wl = new THREE.Mesh(wingGeo, birdMat), wr = new THREE.Mesh(wingGeo, birdMat);
    wr.scale.x = -1;
    g.add(wl, wr);
    g.scale.setScalar(0.9);
    scene.add(g);
    birds.push({ g, a: i * 0.7, r: 18 + (i % 4) * 8, h: 20 + (i % 3) * 5, sp: 0.18 + (i % 3) * 0.04, wings: [wl, wr] });
  }

  // ---- floating petals or fireflies around the camera focus
  const N = 160;
  const pPos = new Float32Array(N * 3);
  const pSeed = Array.from({ length: N }, (_, i) => ({ x: ((i * 97) % 100) / 100, y: ((i * 53) % 100) / 100, z: ((i * 31) % 100) / 100 }));
  const pGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  // A soft round dot (points are square without a texture, which read as stray lights from afar).
  const dot = (() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.45, 'rgba(255,255,255,0.8)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();
  const pMat = new THREE.PointsMaterial({ size: 0.22, sizeAttenuation: true, transparent: true, depthWrite: false, fog: false, map: dot });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  scene.add(points);

  // ---- villagers
  const coats = ['#e9788f', '#6fa8dc', '#93c47d', '#f6b26b', '#b4a7d6', '#ffd966', '#76a5af', '#e06666'];
  const hairs = ['#3b2f2f', '#6b4423', '#c27c3c', '#2c2c3c', '#8b5e83', '#d9a066'];
  const scarves = ['#fff1dc', '#d9506a', '#5b8fc9', '#ffd166', '#7fb069'];
  const skins = ['#ffe0c8', '#f0c8a8', '#e8b898', '#d8a888', '#c08a68', '#f6d2b8'];
  const irises = ['#5a4a3a', '#3d85c6', '#4f9a5a', '#6b4423', '#8b5e83'];
  const herHair: HairStyle[] = ['long', 'bob', 'ponytail', 'braids', 'curly'];
  const hisHair: HairStyle[] = ['short', 'crop', 'swept', 'spiky', 'bald', 'curly'];
  const eyes: EyeStyle[] = ['round', 'smile', 'wide', 'narrow', 'dot', 'sleepy'];
  const mouths: MouthStyle[] = ['smile', 'grin', 'flat', 'smirk', 'cat', 'o'];
  const villagers = allCrowdDefs.map((d, i) => {
    // Every passer-by looks different: alternate women and men, then vary hair, face and build by index.
    const f = i % 2 === 0;
    const c = new Character(kit, assets, {
      coat: coats[i % coats.length], hair: hairs[(i * 5) % hairs.length], scarf: scarves[(i * 3) % scarves.length], skin: skins[(i * 7) % skins.length],
      figure: f ? 'f' : 'm', skirt: f ? scarves[(i * 2 + 1) % scarves.length] : undefined,
      hairStyle: f ? herHair[(i >> 1) % herHair.length] : hisHair[(i >> 1) % hisHair.length],
      face: {
        eyes: eyes[(i * 5) % eyes.length]!, iris: irises[i % irises.length], mouth: mouths[(i * 3) % mouths.length],
        brows: f ? (i % 3 ? 'thin' : 'arched') : i % 3 ? 'thick' : 'bushy', lashes: f, lips: f && i % 4 === 0 ? '#c0405a' : undefined,
        freckles: i % 5 === 1, blush: f && i % 3 !== 1, nose: !f, stubble: !f && i % 4 === 1, wrinkles: i % 6 === 3,
      },
      height: (f ? 0.95 : 1.05) + ((i * 37) % 11) / 100 - 0.05, build: (f ? 0.95 : 1.08) + ((i * 53) % 9) / 100 - 0.04,
    });
    scene.add(c.group);
    return { c, d, yaw: 0 };
  });

  const tmpV = new THREE.Vector3();
  let t = 0;
  return {
    setStyle(s: import('./styles').StyleDef) {
      waterUniforms.uA.value.set(s.palette.water_a ?? '#3a9ad9');
      waterUniforms.uB.value.set(s.palette.water_b ?? '#9ad6f0');
      waterUniforms.uCel.value = s.sunDisc ? 1 : 0;
      birdMat.color.set(s.id === 'cel' ? '#ffffff' : s.id === 'diorama' ? '#3a2c3c' : '#fffaf0');
      pMat.color.set(s.particles === 'fireflies' ? '#ffe28a' : '#ffc6d6');
      pMat.blending = s.particles === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending;
      pMat.needsUpdate = true;
      points.visible = s.particles !== 'none';
      smokeMat.color.set(s.id === 'diorama' ? '#e8d6c8' : '#ffffff');
      tintFlowers();
      if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    },
    /** On a foggy day the sea goes into the fog like everything else. */
    setFog(fog: THREE.Fog, mist: number) { waterUniforms.uFogCol.value.copyLinearToSRGB(fog.color); waterUniforms.uFog.value.set(fog.near, fog.far, mist); },
    /** The water's sun glint (Graphics PR 10): the sun's direction and colour, and how strong (0..1). */
    setSun(dir: THREE.Vector3, color: THREE.Color, strength: number) {
      waterUniforms.uSunDir.value.copy(dir);
      waterUniforms.uSun.value.copy(color);
      waterUniforms.uGlint.value = strength;
    },
    update(dt: number, focus: THREE.Vector3, glow: number, style: import('./styles').StyleDef, simSeconds?: number, crowdDay?: CrowdDay, noCrowd = false) {
      t += dt;
      waterUniforms.uTime.value = t;
      for (const b of boats) {
        b.obj.position.y = b.base.y + Math.sin(t * 1.1 + b.phase) * 0.06;
        b.obj.rotation.z = Math.sin(t * 0.9 + b.phase) * 0.03;
      }
      for (const d of duckGroup) {
        const x = d.x + Math.sin(t * 0.25 + d.ph) * d.reach; // never under a bridge (tools/layout.py)
        d.g.position.set(x, -0.3 + Math.sin(t * 2 + d.ph) * 0.02, d.z + Math.sin(t * 0.4 + d.ph) * 1.2);
        d.g.rotation.y = Math.cos(t * 0.25 + d.ph) > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      emitters.forEach((e, i) => {
        for (let k = 0; k < PUFFS; k++) {
          const life = ((t * 0.28 + k / PUFFS + i * 0.173) % 1);
          const s = Math.sin(Math.PI * life) * (0.35 + life * 0.9);
          dummy.position.set(e[0]! + life * 1.6 + Math.sin(life * 6 + i) * 0.2, e[1]! + life * 3.4, e[2]!);
          dummy.scale.setScalar(Math.max(0.001, s));
          dummy.updateMatrix();
          smoke.setMatrixAt(i * PUFFS + k, dummy.matrix);
        }
      });
      smoke.instanceMatrix.needsUpdate = true;
      for (const b of birds) {
        b.a += dt * b.sp;
        b.g.position.set(Math.cos(b.a) * b.r, b.h + Math.sin(b.a * 3) * 1.5, Math.sin(b.a) * b.r);
        b.g.rotation.y = -b.a;
        const f = Math.sin(t * 9 + b.a * 5) * 0.55;
        b.wings[0]!.rotation.z = f; b.wings[1]!.rotation.z = -f;
      }
      // particles
      if (style.particles !== 'none') {
        const fire = style.particles === 'fireflies';
        // Fireflies only come out at dusk, and only close by: spread over 70 m they looked like stray lights
        // across the whole town from a low camera.
        const spread = fire ? 26 : 70;
        for (let i = 0; i < N; i++) {
          const s = pSeed[i]!;
          const x = focus.x + (((s.x + (fire ? Math.sin(t * 0.3 + i) * 0.03 : t * 0.015)) % 1) - 0.5) * spread;
          const y = fire ? 0.6 + s.y * 4 + Math.sin(t * 0.8 + i) * 0.4 : 14 - (((s.y + t * 0.05) % 1) * 14);
          const z = focus.z + (((s.z + (fire ? Math.cos(t * 0.27 + i) * 0.03 : t * 0.008)) % 1) - 0.5) * spread;
          pPos[i * 3] = x + (fire ? 0 : Math.sin(t * 0.9 + i) * 0.8); pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
        }
        pGeo.attributes.position!.needsUpdate = true;
        pMat.opacity = fire ? Math.min(1, Math.max(0, glow - 0.15) * 1.6) : 0.9;
        points.visible = !fire || pMat.opacity > 0.02;
        pMat.size = fire ? 0.22 : 0.2;
      }
      // villagers: positions come from the sim's clock (Secret parcels care who is watching)
      // M24: the Lantern Market's extra walkers (and its dragon parade) only on a market day.
      const live = new Set(noCrowd ? [] : crowdLive(crowdDay)); // (a film has its own cast)
      villagers.forEach((v, i) => {
        if (!live.has(i)) { v.c.setDetail(0); return; }
        const c = crowdAt(i, simSeconds ?? t);
        let dy = c.yaw - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); v.yaw += dy * Math.min(1, dt * 8);
        const d = Math.hypot(c.x - focus.x, c.z - focus.z);
        v.c.setDetail(d > 75 ? 0 : d > 18 ? 1 : 2);
        if (v.c.shown) v.c.placeWalking(tmpV.set(c.x, v.d.y ?? 0, c.z), v.yaw, v.d.speed * 2.6, dt);
      });
    },
  };
}
