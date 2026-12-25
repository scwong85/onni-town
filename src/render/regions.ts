import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { level, regions, type RegionData } from '../sim/level';
import type { Assets } from './assets';
import type { Kit } from './kit';
import { chinaKit } from './chinatown';

/**
 * Streamed regions (M15). The sim always has a region's colliders (its JSON is bundled); only the meshes stream.
 * Distances are measured to the region's heart (the village, not the road out to it). Far away a region is a silhouette (its boxes and collider blocks, merged into one draw call); inside the load
 * radius its kit (fogpoint.glb) is fetched and the region is built one 32 m tile per frame; past the unload radius
 * everything built is disposed again and the silhouette comes back. Render only: nothing here touches the sim.
 */
export type RegionState = 'silhouette' | 'loading' | 'loaded';

/** Each region's extra kit of models, fetched on demand (code-split by Vite). */
const KITS: Record<string, () => Promise<{ default: string }>> = {
  fogpoint: () => import('../assets/models/fogpoint.glb?url'),
  // R2: the Skerries reuse Fog Point's fishing kit (smokehouse, net loft, chapel, boats, racks); no model of its own yet.
  skerries: () => import('../assets/models/fogpoint.glb?url'),
  // R3: Fell Valley too (houses and the net loft as the sawmill); its own timber kit is a Blender job for later.
  fell: () => import('../assets/models/fogpoint.glb?url'),
};

const TILE = 32;
const CHECK_EVERY = 0.5;
const PUFFS = 4;

interface Built {
  group: THREE.Group;
  /** Geometries and materials this region made itself (kit materials are shared, so they stay). */
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  boats: { obj: THREE.Object3D; base: number; phase: number }[];
  smoke: THREE.InstancedMesh | null;
  lamp: THREE.Object3D | null;
  beam: THREE.Object3D | null;
  dark?: THREE.Object3D;
}

interface Slot {
  data: RegionData;
  /** Where the region's heart is (its biggest ground slab: the village), for the load and unload distances. */
  core: [number, number, number, number];
  state: RegionState;
  silhouette: THREE.Mesh;
  /** Distance from the camera focus to the region's bounds (m). */
  dist: number;
  built: Built | null;
  jobs: (() => void)[];
  kit: Map<string, THREE.Object3D> | null;
  /** Bumped on unload, so a fetch that finishes late is thrown away. */
  gen: number;
}

/** Distance from a point to an [minX, minZ, maxX, maxZ] rectangle (0 inside). */
const rectDist = (b: readonly number[], x: number, z: number) =>
  Math.hypot(Math.max(b[0]! - x, 0, x - b[2]!), Math.max(b[1]! - z, 0, z - b[3]!));

/** True when a point is within `pad` metres of any region (the town keeps its horizon hills out of the way). */
export const nearRegion = (x: number, z: number, pad: number) => regions.some((r) => rectDist(r.bounds, x, z) < pad);

/** Whether the place around the camera is still being built: a film keeps the picture black until it stands. */
export const streaming = { busy: false };

export class RegionStreamer {
  private slots: Slot[];
  private timer = 0;
  private t = 0;
  private readonly loadR: number;
  private readonly unloadR: number;
  private fogLight = false;

  constructor(private scene: THREE.Scene, private kit: Kit, private assets: Assets, private opts: { shadows: boolean; mobile?: boolean }) {
    this.loadR = opts.mobile ? 70 : 90;
    this.unloadR = opts.mobile ? 120 : 150;
    this.slots = regions.map((data) => {
      const silhouette = makeSilhouette(kit, data);
      scene.add(silhouette);
      const big = data.boxes.reduce((a, b) => (b.size[0] * b.size[2] > a.size[0] * a.size[2] ? b : a));
      const core: Slot['core'] = [big.pos[0] - big.size[0] / 2, big.pos[2] - big.size[2] / 2, big.pos[0] + big.size[0] / 2, big.pos[2] + big.size[2] / 2];
      return { data, core, state: 'silhouette' as RegionState, silhouette, dist: Infinity, built: null, jobs: [], kit: null, gen: 0 };
    });
    // The town's own stop is always there (the bus stop is drawn in code: it is in no model kit).
    // So is the Island's ferry stop (it sits in the base level, not in a region's kit): a shelter, not just a ring.
    for (const id of ['town', 'island']) {
      const [x, y, z, rot] = level.busStops[id]!;
      const stop = makeBusStop(kit);
      stop.position.set(x, y, z);
      stop.rotation.y = THREE.MathUtils.degToRad(rot);
      scene.add(stop);
    }
  }

  /** Fog Point light restored: its lamp burns and a beam sweeps the sea. */
  setFogLight(on: boolean) { this.fogLight = on; }

  /** Whether a region's own geometry is built (not just its silhouette). */
  built(id: string): boolean { return this.slots.some((s) => s.data.id === id && s.state !== 'silhouette'); }

  /** Which region the camera focus is inside, if any. */
  inside(x: number, z: number): string | null {
    for (const s of this.slots) if (rectDist(s.data.bounds, x, z) === 0) return s.data.id;
    return null;
  }

  update(dt: number, focus: THREE.Vector3) {
    this.t += dt;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = CHECK_EVERY;
      for (const s of this.slots) {
        s.dist = rectDist(s.core, focus.x, focus.z);
        if (s.state === 'silhouette' && s.dist < this.loadR) this.load(s);
        else if (s.state !== 'silhouette' && s.dist > this.unloadR) this.unload(s);
      }
    }
    // One tile a frame while loading: no single long stall.
    for (const s of this.slots) {
      if (s.state !== 'loading' || !s.built) continue;
      const job = s.jobs.shift();
      if (job) job();
      if (!s.jobs.length) { s.state = 'loaded'; s.silhouette.visible = false; }
    }
    for (const s of this.slots) if (s.built) this.animate(s.built, focus);
    streaming.busy = this.slots.some((s) => s.state !== 'loaded' && s.dist < 5);
  }

  /** For the E2E hook and the dev overlay. */
  info() { return this.slots.map((s) => ({ id: s.data.id, state: s.state, dist: Math.round(s.dist), pending: s.jobs.length, held: s.built ? new Set(s.built.geos).size : 0 })); }

  private load(s: Slot) {
    s.state = 'loading';
    const gen = ++s.gen;
    const fetchKit = s.kit ? Promise.resolve(s.kit) : (KITS[s.data.id]?.() ?? Promise.resolve({ default: '' })).then(async (m) => {
      const map = new Map<string, THREE.Object3D>();
      if (!m.default) return map;
      const gltf = await new GLTFLoader().loadAsync(m.default);
      gltf.scene.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (mat?.name && mat.color && !this.assets.baseColors.has(mat.name)) this.assets.baseColors.set(mat.name, mat.color.clone());
      });
      for (const c of gltf.scene.children) map.set(c.name, c);
      return map;
    });
    void fetchKit.then((kit) => {
      if (gen !== s.gen) { disposeKit(kit); return; }
      s.kit = kit;
      this.plan(s);
    }).catch((err) => { console.warn(`region ${s.data.id}: kit failed to load`, err); if (gen === s.gen) s.state = 'silhouette'; });
  }

  /** Queue the region's build: one job per tile, then the moving bits. */
  private plan(s: Slot) {
    const b: Built = { group: new THREE.Group(), geos: [], mats: [], boats: [], smoke: null, lamp: null, beam: null };
    b.group.name = `region:${s.data.id}`;
    this.scene.add(b.group);
    s.built = b;
    // Chinatown (the old Fell Valley) is drawn with its own code-built models; anything it has none of falls back to the kit.
    const china = s.data.id === 'fell' ? chinaKit(this.assets) : null;
    const find = (type: string) => china?.get(type) ?? s.kit!.get(type) ?? this.assets.town.get(type);
    const tiles = new Map<string, { placements: { asset: THREE.Object3D; matrix: THREE.Matrix4 }[]; boxes: { pos: number[]; size: number[]; mat: string; color: string }[] }>();
    const tile = (x: number, z: number) => {
      const k = `${Math.floor(x / TILE)}|${Math.floor(z / TILE)}`;
      let t = tiles.get(k);
      if (!t) { t = { placements: [], boxes: [] }; tiles.set(k, t); }
      return t;
    };
    const dynamic: RegionData['props'] = [];
    for (const p of s.data.props) {
      if (p.type === 'boat' || p.type === 'bus_stop' || p.type === 'fog_light') { dynamic.push(p); if (p.type !== 'fog_light') continue; }
      const asset = find(p.type);
      if (!asset) continue;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(p.rot), 0)),
        new THREE.Vector3(p.scale, p.scale, p.scale),
      );
      tile(p.pos[0], p.pos[2]).placements.push({ asset, matrix: m });
    }
    for (const bx of s.data.boxes) tile(bx.pos[0], bx.pos[2]).boxes.push({ pos: bx.pos, size: bx.size, mat: bx.mat ?? '', color: bx.color });
    for (const t of tiles.values()) {
      s.jobs.push(() => {
        const g = this.kit.buildStatic(t.placements, t.boxes, this.opts.shadows);
        g.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          b.geos.push(mesh.geometry);
          const mat = mesh.material as THREE.Material;
          if (mat.side === THREE.BackSide) b.mats.push(mat); // the tile's own outline material
        });
        b.group.add(g);
      });
    }
    s.jobs.push(() => {
      for (const p of dynamic) {
        if (p.type === 'boat') {
          const src = this.assets.town.get('boat');
          if (!src) continue;
          const obj = src.clone(true);
          obj.position.set(...p.pos);
          obj.rotation.y = THREE.MathUtils.degToRad(p.rot);
          const before = new Set<THREE.Material>();
          this.kit.skin(obj, {}, 1.2);
          obj.traverse((o) => { if ((o as THREE.Mesh).userData.hull) before.add((o as THREE.Mesh).material as THREE.Material); });
          b.mats.push(...before);
          b.group.add(obj);
          b.boats.push({ obj, base: p.pos[1], phase: p.pos[0] + p.pos[2] });
        } else if (p.type === 'bus_stop') {
          const stop = makeBusStop(this.kit, b);
          stop.position.set(...p.pos);
          stop.rotation.y = THREE.MathUtils.degToRad(p.rot);
          b.group.add(stop);
        } else if (p.type === 'fog_light') {
          // The lantern room sits at 12.1 m (tools/blender/fogpoint.py).
          const y = p.pos[1] + 12.1 * p.scale;
          const lampGeo = new THREE.SphereGeometry(1, 14, 10);
          const lampMat = new THREE.MeshBasicMaterial({ color: '#fff2b0' });
          const lamp = new THREE.Mesh(lampGeo, lampMat);
          lamp.position.set(p.pos[0], y, p.pos[2]);
          const beamGeo = new THREE.ConeGeometry(3, 40, 16, 1, true).translate(0, -20, 0).rotateZ(Math.PI / 2);
          const beamMat = new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
          const beam = new THREE.Mesh(beamGeo, beamMat);
          beam.position.copy(lamp.position);
          b.group.add(lamp, beam);
          b.geos.push(lampGeo, beamGeo);
          b.mats.push(lampMat, beamMat);
          b.lamp = lamp; b.beam = beam;
          // Until it is mended the lantern room is dark: its panes are of the material that glows at night.
          const paneGeo = new THREE.CylinderGeometry(1.23, 1.23, 1.62, 16);
          b.dark = new THREE.Mesh(paneGeo, this.kit.variant('#4a525c'));
          b.dark.position.copy(lamp.position);
          b.group.add(b.dark);
          b.geos.push(paneGeo);
        }
      }
      // Grass tufts and wildflowers, and chimney smoke.
      const tufts = s.data.scatter.filter((q) => q[2] === 0), flowers = s.data.scatter.filter((q) => q[2] === 1);
      const dm = new THREE.Object3D();
      const tuftGeo = new THREE.ConeGeometry(0.13, 0.42, 5);
      const tuftMesh = new THREE.InstancedMesh(tuftGeo, this.kit.mat('leaf_alt'), Math.max(1, tufts.length));
      tufts.forEach((q, i) => {
        dm.position.set(q[0]!, 0.2, q[1]!); dm.rotation.set(0, (i * 1.7) % 6.28, 0); dm.scale.setScalar(0.8 + (i % 5) * 0.12); dm.updateMatrix();
        tuftMesh.setMatrixAt(i, dm.matrix);
      });
      tuftMesh.count = tufts.length;
      const flowerGeo = new THREE.SphereGeometry(0.11, 8, 6);
      const flowerMesh = new THREE.InstancedMesh(flowerGeo, this.kit.mat('flower_a'), Math.max(1, flowers.length));
      flowers.forEach((q, i) => { dm.position.set(q[0]!, 0.3, q[1]!); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); dm.updateMatrix(); flowerMesh.setMatrixAt(i, dm.matrix); });
      flowerMesh.count = flowers.length;
      b.group.add(tuftMesh, flowerMesh);
      b.geos.push(tuftGeo, flowerGeo);
      if (s.data.emitters.length) {
        const smokeGeo = new THREE.IcosahedronGeometry(0.5, 1);
        const smokeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, fog: false, depthWrite: false });
        const smoke = new THREE.InstancedMesh(smokeGeo, smokeMat, s.data.emitters.length * PUFFS);
        smoke.frustumCulled = false;
        smoke.userData.emitters = s.data.emitters;
        b.group.add(smoke);
        b.geos.push(smokeGeo); b.mats.push(smokeMat);
        b.smoke = smoke;
      }
    });
  }

  private unload(s: Slot) {
    s.gen++;
    s.jobs = [];
    s.state = 'silhouette';
    s.silhouette.visible = true;
    const b = s.built;
    s.built = null;
    if (b) {
      this.scene.remove(b.group);
      for (const g of b.geos) g.dispose();
      for (const m of b.mats) { m.dispose(); this.kit.releaseOutline(m); }
    }
    // The kit's own models go too: they come back from the HTTP cache next time.
    if (s.kit) { disposeKit(s.kit); s.kit = null; }
  }

  private animate(b: Built, focus: THREE.Vector3) {
    const t = this.t;
    for (const bt of b.boats) {
      bt.obj.position.y = bt.base + Math.sin(t * 1.1 + bt.phase) * 0.06;
      bt.obj.rotation.z = Math.sin(t * 0.9 + bt.phase) * 0.03;
    }
    if (b.lamp && b.beam) {
      b.lamp.visible = b.beam.visible = this.fogLight;
      if (b.dark) b.dark.visible = !this.fogLight;
      b.beam.rotation.y = t * 0.6;
    }
    const smoke = b.smoke;
    if (smoke && rectDistToFocus(smoke, focus) < 120) {
      const emitters = smoke.userData.emitters as number[][];
      const dummy = TMP;
      emitters.forEach((e, i) => {
        for (let k = 0; k < PUFFS; k++) {
          const life = (t * 0.28 + k / PUFFS + i * 0.173) % 1;
          const sc = Math.sin(Math.PI * life) * (0.35 + life * 0.9);
          dummy.position.set(e[0]! + life * 1.6 + Math.sin(life * 6 + i) * 0.2, e[1]! + life * 3.4, e[2]!);
          dummy.scale.setScalar(Math.max(0.001, sc));
          dummy.updateMatrix();
          smoke.setMatrixAt(i * PUFFS + k, dummy.matrix);
        }
      });
      smoke.instanceMatrix.needsUpdate = true;
    }
  }
}

const TMP = new THREE.Object3D();
/** Smoke is only worth animating when it could be seen. */
const rectDistToFocus = (smoke: THREE.InstancedMesh, focus: THREE.Vector3) => {
  const e = (smoke.userData.emitters as number[][])[0];
  return e ? Math.hypot(e[0]! - focus.x, e[2]! - focus.z) : Infinity;
};

function disposeKit(kit: Map<string, THREE.Object3D>) {
  for (const o of kit.values()) o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of [m.material].flat()) mat.dispose();
  });
}

/**
 * The region from afar: its ground and every building or prop collider as plain blocks, one draw call. The fog
 * softens it into a coastline with a village on it until the real thing streams in.
 */
function makeSilhouette(kit: Kit, data: RegionData): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  const add = (pos: readonly number[], size: readonly number[], hex: string) => {
    const g = new THREE.BoxGeometry(size[0], size[1], size[2]).toNonIndexed();
    g.deleteAttribute('uv');
    g.translate(pos[0]!, pos[1]!, pos[2]!);
    const c = kit.tone(hex);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(g);
  };
  const ground: Record<string, string> = { grass: '#8fc07a', path: '#d8c8a8', stone: '#a8a8a0', wood: '#a07850', plaza: '#d8ccb8', sand: '#e8d8a8' };
  for (const b of data.boxes) add(b.pos, b.size, ground[b.mat ?? ''] ?? b.color ?? '#a8a8a0');
  // Building-sized colliders read as houses; small ones (posts, pots) are not worth the triangles, and long ones are invisible edge walls.
  for (const c of data.colliders) if (c.size[0]! * c.size[2]! > 6 && c.size[1]! > 2 && Math.max(c.size[0]!, c.size[2]!) < 40) add(c.pos, c.size, data.id === 'fell' ? '#c4503a' : '#b8aca0');
  const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, kit.vertexMaterial());
  for (const g of geos) g.dispose();
  mesh.name = `silhouette:${data.id}`;
  mesh.receiveShadow = false;
  return mesh;
}

/** A post bus stop: a yellow sign with a horn on a post, a bench and a small roof. Feet-level origin, facing +z. */
export function makeBusStop(kit: Kit, own?: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] }): THREE.Group {
  const g = new THREE.Group();
  const outline = kit.outlineMaterial(0.8);
  own?.mats.push(outline);
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    const hull = kit.hull(geo);
    m.add(new THREE.Mesh(hull, outline));
    own?.geos.push(geo, hull);
    g.add(m);
    return m;
  };
  part(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 8), kit.mat('dark', '#4a4a5a'), 0.9, 1.3, 0.6);
  part(new THREE.BoxGeometry(0.75, 0.75, 0.08), kit.mat('post_yellow', '#f2c230'), 0.9, 2.55, 0.6);
  part(new THREE.TorusGeometry(0.17, 0.05, 6, 14), kit.mat('dark', '#4a4a5a'), 0.9, 2.55, 0.66);
  // shelter: back wall, roof and a bench
  part(new THREE.BoxGeometry(2.2, 2.2, 0.1), kit.mat('wood', '#a07850'), -0.4, 1.1, -0.55);
  part(new THREE.BoxGeometry(2.5, 0.12, 1.4), kit.mat('roof', '#b04a40'), -0.4, 2.26, -0.05);
  part(new THREE.BoxGeometry(1.8, 0.1, 0.45), kit.mat('wood', '#a07850'), -0.4, 0.5, -0.25);
  for (const x of [-1.1, 0.3]) part(new THREE.BoxGeometry(0.1, 0.5, 0.4), kit.mat('wood', '#a07850'), x, 0.25, -0.25);
  return g;
}
