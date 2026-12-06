import * as THREE from 'three';
import { isDuo } from '../sim/carry';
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
const NPC_OUTFITS: Record<string, Outfit> = {
  aino_baker: { coat: '#fff1dc', scarf: '#d9506a', hair: '#8b5e83', trim: '#f2a65a' },
  old_bram: { coat: '#6f8fb0', scarf: '#c9b27a', hair: '#d8d8e0', trim: '#fff1dc' },
  mrs_pip: { coat: '#b4a7d6', scarf: '#7fb069', hair: '#c27c3c', trim: '#fff1dc' },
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
    const c = new Character(kit, opts.assets, NPC_OUTFITS[n.id] ?? { coat: '#5fb3a8' });
    scene.add(c.group);
    return { def: n, character: c };
  });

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
  const makeParcel = (defId: string) => {
    const g = new THREE.Group();
    if (defId === 'soup') {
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
      for (const [id, c] of characters) if (!present.has(id)) c.group.visible = false;
      for (const n of npcs) n.character.placeIdle({ x: n.def.pos[0], y: n.def.pos[1], z: n.def.pos[2] }, 0, dt);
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
        if (a && b) {
          const ca = characterFor(a.id).group.position, cb = characterFor(b.id).group.position;
          mesh.position.set((ca.x + cb.x) / 2, (ca.y + cb.y) / 2 - 0.85, (ca.z + cb.z) / 2);
          mesh.rotation.y = Math.atan2(-(cb.z - ca.z), cb.x - ca.x);
          // Mismatched walking makes it wobble.
          const wob = Math.min(1, Math.hypot(a.vel.x - b.vel.x, a.vel.z - b.vel.z) / 6);
          mesh.rotation.z = Math.sin(time * 14) * 0.12 * wob;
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
        if (!pr.delivered && pr.holder === null && pr.holder2 === null && !pr.flying) {
          beacon.visible = true;
          beacon.position.set(pr.pos.x, pr.pos.y + (isDuo(pr.defId) ? 1.6 : 1.1) + bob, pr.pos.z);
        } else if (!pr.delivered && heldByLocal) {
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
