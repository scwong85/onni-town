import * as THREE from 'three';
import { isDuo } from '../sim/carry';
import { getNpcDef, isAvailable } from '../sim/content';
import { perksFor } from '../sim/stamps';
import type { WorldEvent } from '../sim/world';
import { createDressing } from './dressing';
import { dayFraction } from '../sim/day';
import { level } from '../sim/level';
import type { Vec3 } from '../sim/types';
import type { ViewState } from '../sim/view';
import type { Assets } from './assets';
import { FollowCamera } from './camera';
import { Character, type Outfit } from './character';
import { Kit } from './kit';
import { Post } from './post';
import { createSky } from './sky';
import { styleById, type StyleDef } from './styles';
import { buildTown } from './town';

export const PLAYER_COLORS = ['#f2a65a', '#6fa8dc', '#93c47d', '#c27ba0'];
const PLAYER_SCARVES = ['#d9506a', '#fff1dc', '#d9506a', '#fff1dc'];
const npcOutfit = (id: string): Outfit => {
  const look = getNpcDef(id).look;
  return { coat: look.coat, hair: look.hair, scarf: '#fff1dc', trim: '#fff6e6' };
};

export interface RendererOptions {
  assets: Assets;
  style: string;
  /** Shadows and post-processing (bloom, tilt-shift, grade). Off for the software-GL test runs. */
  quality: 'high' | 'low';
}

/** Reads view state only; never mutates the sim. */
export function createRenderer(container: HTMLElement, opts: RendererOptions) {
  const high = opts.quality === 'high';
  const renderer = new THREE.WebGLRenderer({ antialias: !high, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  let style: StyleDef = styleById(opts.style);
  const kit = new Kit(opts.assets, style);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.4);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = high;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -34; cam.right = 34; cam.top = 34; cam.bottom = -34; cam.near = 1; cam.far = 140;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);
  const sky = createSky(scene, hemi, sun, style);
  const town = buildTown(scene, kit, opts.assets, { shadows: high });

  const characters = new Map<number, Character>();
  const characterFor = (id: number) => {
    let c = characters.get(id);
    if (!c) {
      c = new Character(kit, opts.assets, { coat: PLAYER_COLORS[id % PLAYER_COLORS.length], scarf: PLAYER_SCARVES[id % PLAYER_SCARVES.length] });
      scene.add(c.group);
      characters.set(id, c);
    }
    return c;
  };
  const rings = new Map<number, THREE.Mesh>();
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', fog: false });
  const ringFor = (id: number) => {
    let r = rings.get(id);
    if (!r) {
      r = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 24), ringMat);
      r.rotation.x = Math.PI / 2;
      scene.add(r);
      rings.set(id, r);
    }
    return r;
  };

  const npcs = level.npcs.map((n) => {
    const c = new Character(kit, opts.assets, npcOutfit(n.id));
    scene.add(c.group);
    // Face the street: toward the nearest open side (most homes have their door facing +z).
    const yaw = n.id === 'eino_fisher' ? Math.PI : n.id === 'vesa_teacher' ? -Math.PI / 2 : 0;
    return { def: n, character: c, yaw };
  });
  const dressing = createDressing(scene, kit, opts.assets);

  // The solo courier's seal pup.
  const petSrc = opts.assets.town.get('seal');
  const pet = petSrc ? petSrc.clone(true) : new THREE.Group();
  if (petSrc) kit.skin(pet, {}, 0.8);
  pet.visible = false;
  scene.add(pet);
  let petYaw = 0;

  // Kick-sled under a courier who is sledding.
  const sledGeo = new THREE.BoxGeometry(0.7, 0.08, 1.5);
  const sledMat = kit.variant('#9a6b48');
  const sleds = new Map<number, THREE.Mesh>();
  const sledFor = (id: number) => {
    let s = sleds.get(id);
    if (!s) { s = new THREE.Mesh(sledGeo, sledMat); s.add(new THREE.Mesh(kit.hull(sledGeo), kit.outlineMaterial(0.8))); scene.add(s); sleds.set(id, s); }
    return s;
  };

  // One mesh per parcel (created lazily from its type), plus a bobbing beacon per parcel for the next objective.
  const parcelMeshes = new Map<number, THREE.Group>();
  const beacons = new Map<number, THREE.Mesh>();
  const parcelOutline = kit.outlineMaterial(0.8);
  const solid = (geo: THREE.BufferGeometry, hex: string, pos: [number, number, number] = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(...pos);
    m.castShadow = high;
    m.add(new THREE.Mesh(kit.hull(geo), parcelOutline));
    return m;
  };
  const box = (w: number, h: number, d: number, hex: string, y: number, x = 0) => solid(new THREE.BoxGeometry(w, h, d), hex, [x, y, 0]);
  void box;
  const cyl = (r: number, h: number, hex: string, y: number, x = 0, z = 0) => solid(new THREE.CylinderGeometry(r, r, h, 14), hex, [x, y, z]);
  const ball = (r: number, hex: string, y: number, x = 0, z = 0) => solid(new THREE.SphereGeometry(r, 12, 8), hex, [x, y, z]);
  const makeParcel = (defId: string) => {
    const g = new THREE.Group();
    if (defId === 'ice_cream') {
      g.add(box(0.42, 0.34, 0.42, '#bfe3f2', 0.17), ball(0.14, '#f7c6d9', 0.42, -0.06), ball(0.13, '#fff1dc', 0.44, 0.08));
    } else if (defId === 'flowers') {
      g.add(solid(new THREE.ConeGeometry(0.2, 0.5, 10).rotateX(Math.PI), '#9fd4a0', [0, 0.25, 0]), ball(0.1, '#f28fa5', 0.55, -0.08), ball(0.1, '#ffd166', 0.58, 0.07), ball(0.09, '#b9a3e6', 0.52, 0, 0.09));
    } else if (defId === 'fish') {
      g.add(box(0.8, 0.22, 0.4, '#d9e8ef', 0.11), solid(new THREE.SphereGeometry(0.2, 10, 8).scale(1.6, 0.6, 0.7), '#8fb0c8', [0, 0.32, 0]));
    } else if (defId === 'bread') {
      g.add(solid(new THREE.SphereGeometry(0.22, 12, 8).scale(1.5, 0.7, 0.9), '#d99a5a', [0, 0.15, 0]), box(0.5, 0.05, 0.3, '#fff6e6', 0.03));
    } else if (defId === 'coffee') {
      g.add(cyl(0.12, 0.26, '#fff1dc', 0.13, -0.1), cyl(0.12, 0.26, '#fff1dc', 0.13, 0.12), box(0.5, 0.04, 0.3, '#9a6b48', 0.02));
    } else if (defId === 'cello') {
      g.add(solid(new THREE.SphereGeometry(0.4, 14, 10).scale(1.8, 0.45, 1), '#b0643a', [0, 0.3, 0]), box(1.4, 0.12, 0.12, '#5a3f32', 0.38, 0.7));
    } else if (defId === 'wedding_cake') {
      g.add(cyl(0.6, 0.35, '#fff6e6', 0.2), cyl(0.42, 0.3, '#fff1dc', 0.5), cyl(0.26, 0.26, '#fff6e6', 0.77), ball(0.08, '#f28fa5', 0.95));
    } else if (defId === 'urgent_letter' || defId === 'rank_letter') {
      g.add(box(0.5, 0.06, 0.34, defId === 'rank_letter' ? '#ffe9a8' : '#fffaf0', 0.05), ball(0.06, '#d9506a', 0.1));
    } else if (defId === 'kitten') {
      g.add(box(0.5, 0.3, 0.4, '#c8a070', 0.15), ball(0.16, '#f2b880', 0.42), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [-0.08, 0.58, 0]), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [0.08, 0.58, 0]));
    } else if (defId === 'toolbox') {
      g.add(box(0.7, 0.35, 0.32, '#d9506a', 0.18), box(0.4, 0.06, 0.06, '#4a4a5a', 0.42));
    } else if (defId === 'yarn') {
      g.add(cyl(0.28, 0.22, '#c28f5c', 0.11), ball(0.12, '#6aa0c8', 0.28, -0.1), ball(0.12, '#f28fa5', 0.3, 0.1));
    } else if (defId === 'clock') {
      g.add(box(0.5, 0.6, 0.3, '#9a6b48', 0.3), cyl(0.18, 0.05, '#fffaf0', 0.36, 0, 0.16).rotateX(Math.PI / 2));
    } else if (defId === 'soup') {
      g.add(solid(new THREE.CylinderGeometry(0.24, 0.2, 0.3, 14), '#e08a3c', [0, 0.15, 0]), solid(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 14), '#f2d3a0', [0, 0.33, 0]));
    } else if (defId === 'sofa') {
      g.add(box(1.9, 0.4, 0.8, '#9b6b8e', 0.3), box(1.9, 0.5, 0.2, '#84587a', 0.7).translateZ(-0.3), box(0.2, 0.5, 0.8, '#84587a', 0.55, -0.85), box(0.2, 0.5, 0.8, '#84587a', 0.55, 0.85));
    } else {
      g.add(box(0.5, 0.4, 0.5, '#f7d6e0', 0.2), box(0.52, 0.1, 0.12, '#d9506a', 0.2));
    }
    return g;
  };
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', fog: false });
  const beaconFor = (uid: number) => {
    let b = beacons.get(uid);
    if (!b) { b = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), beaconMat); scene.add(b); beacons.set(uid, b); }
    return b;
  };

  const follow = new FollowCamera();
  follow.zoom = Math.max(0.5, Math.min(6, Number(new URLSearchParams(location.search).get('zoom')) || 1));
  const post = high ? new Post(renderer, scene, follow.camera, style) : null;
  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    follow.resize(window.innerWidth, window.innerHeight);
    post?.resize(window.innerWidth, window.innerHeight);
  }
  const applyStyle = (s: StyleDef) => {
    style = s;
    kit.setStyle(s);
    sky.setStyle(s);
    post?.setStyle(s);
    town.setStyle(s);
    ringMat.color.set('#ffd34d');
  };
  applyStyle(style);
  window.addEventListener('resize', resize);
  resize();

  let time = 0;
  const focus = new THREE.Vector3();
  const todParam = Number(new URLSearchParams(location.search).get('tod'));
  const forcedTod = (import.meta.env.DEV || import.meta.env.VITE_E2E) && todParam > 0 ? Math.min(1, todParam) : null;
  return {
    follow,
    setSeeThrough(on: boolean) { kit.occ.uOn.value = on ? 1 : 0; },
    get style() { return style; },
    onEvent(e: WorldEvent, state: ViewState) {
      if (e.type === 'gull') { const pr = state.parcels.find((q) => q.uid === e.parcelUid); if (pr) dressing.gull(pr.pos); }
    },
    setStyle(id: string) { applyStyle(styleById(id)); },
    /** `positions` is aligned with `state.players`. */
    draw(positions: readonly Vec3[], state: ViewState, dt: number, localId = 0) {
      time += dt;

      const present = new Set<number>();
      state.players.forEach((p, i) => {
        const pos = positions[i] ?? p.pos;
        present.add(p.id);
        const c = characterFor(p.id);
        c.group.visible = true;
        c.update(p, pos, dt);
        const sled = sledFor(p.id);
        sled.visible = p.mode === 'sledding';
        if (sled.visible) { sled.position.set(pos.x, pos.y - 0.86, pos.z); sled.rotation.y = c.group.rotation.y; }
        if (p.id === localId) {
          const duo = state.parcels.some((q) => !q.delivered && (q.holder === localId || q.holder2 === localId) && isDuo(q.defId));
          follow.update(pos, p.mode === 'gliding' || duo, dt);
        }
      });
      const me = state.players.findIndex((p) => p.id === localId);
      const mp = positions[me] ?? state.players[me]?.pos;
      if (mp) focus.set(mp.x, mp.y, mp.z);
      const glow = sky.update(forcedTod ?? dayFraction(state.tick, state.day.dayLength), focus, follow.camera, dt);
      kit.setGlow(glow);
      kit.occ.uCam.value.copy(follow.camera.position);
      kit.occ.uPlayer.value.set(focus.x, focus.y + 0.3, focus.z);
      town.update(dt, focus, glow, style);
      dressing.setPlan(state.plan, sky);
      dressing.update(dt, time, focus);
      if (state.pet) {
        pet.visible = true;
        const hop = state.pet.moving ? Math.abs(Math.sin(time * 12)) * 0.12 : 0;
        pet.position.set(state.pet.pos.x, state.pet.pos.y + hop, state.pet.pos.z);
        let d = state.pet.facing - petYaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        petYaw += d * Math.min(1, dt * 10);
        pet.rotation.y = petYaw;
      } else pet.visible = false;
      const restored = state.plan?.restored ?? [];
      for (const [id, c] of characters) if (!present.has(id)) c.group.visible = false;
      for (const n of npcs) {
        n.character.group.visible = isAvailable(getNpcDef(n.def.id), restored);
        if (n.character.group.visible) n.character.placeIdle({ x: n.def.pos[0], y: n.def.pos[1], z: n.def.pos[2] }, n.yaw, dt);
      }
      const meP = state.players.find((p) => p.id === localId);
      const gossip = !state.plan?.drafts || (meP ? perksFor([...state.shared, ...meP.stamps], meP.rank).gossip >= 1 : false);
      state.players.forEach((p, i) => {
        const r = ringFor(p.id);
        r.visible = p.boosting;
        const pos = positions[i] ?? p.pos;
        r.position.set(pos.x, pos.y - 0.85, pos.z);
      });

      const bob = Math.sin(time * 3) * 0.08;
      for (const pr of state.parcels) {
        let mesh = parcelMeshes.get(pr.uid);
        if (!mesh) { mesh = makeParcel(pr.defId); parcelMeshes.set(pr.uid, mesh); scene.add(mesh); }
        mesh.visible = !pr.delivered;
        const a = pr.holder === null ? undefined : state.players.find((p) => p.id === pr.holder);
        const b = pr.holder2 === null ? undefined : state.players.find((p) => p.id === pr.holder2);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.setScalar(1);
        if (a && b) {
          const ca = characterFor(a.id).group.position, cb = characterFor(b.id).group.position;
          mesh.position.set((ca.x + cb.x) / 2, (ca.y + cb.y) / 2 - 0.85, (ca.z + cb.z) / 2);
          mesh.rotation.y = Math.atan2(-(cb.z - ca.z), cb.x - ca.x);
          // Mismatched walking makes it wobble.
          const wob = Math.min(1, Math.hypot(a.vel.x - b.vel.x, a.vel.z - b.vel.z) / 6);
          mesh.rotation.z = Math.sin(time * 14) * 0.12 * wob;
        } else if (pr.pet && state.pet) {
          mesh.position.set(state.pet.pos.x, state.pet.pos.y + 0.95, state.pet.pos.z);
          mesh.scale.setScalar(0.8);
        } else if (a ?? b) {
          const holder = (a ?? b)!;
          const c = characterFor(holder.id).group.position;
          mesh.position.set(c.x + Math.sin(holder.facing) * 0.5, c.y - 0.75, c.z + Math.cos(holder.facing) * 0.5);
          mesh.rotation.y = holder.facing;
        } else {
          mesh.position.set(pr.pos.x, pr.pos.y, pr.pos.z);
          if (pr.flying) { mesh.rotation.x = time * 9; mesh.position.y += 0.2; }
        }
        const beacon = beaconFor(pr.uid);
        beacon.visible = false;
        beacon.rotation.y = time * 2;
        const heldByLocal = pr.holder === localId || pr.holder2 === localId;
        if (!pr.delivered && pr.holder === null && pr.holder2 === null && !pr.flying && !pr.pet) {
          beacon.visible = true;
          beacon.position.set(pr.pos.x, pr.pos.y + (isDuo(pr.defId) ? 1.6 : 1.1) + bob, pr.pos.z);
        } else if (!pr.delivered && (heldByLocal || (pr.pet && localId === 0)) && gossip) {
          const npc = npcs.find((n) => n.def.id === pr.recipientId);
          if (npc) {
            beacon.visible = true;
            beacon.position.set(npc.def.pos[0], npc.def.pos[1] + 2.6 + bob, npc.def.pos[2]);
          }
        }
      }
      if (post) post.render(time); else renderer.render(scene, follow.camera);
    },
  };
}
