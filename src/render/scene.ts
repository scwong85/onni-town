import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { isDuo } from '../sim/carry';
import { dayFraction } from '../sim/day';
import { level } from '../sim/level';
import type { Vec3 } from '../sim/types';
import type { ViewState } from '../sim/view';
import { FollowCamera } from './camera';
import { Character } from './character';
import { createSky } from './sky';
import { toon } from './toon';

export const PLAYER_COLORS = [0xf2a65a, 0x6fa8dc, 0x93c47d, 0xc27ba0];

/** Reads view state only; never mutates the sim. */
export function createRenderer(container: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  const effect = new OutlineEffect(renderer, { defaultThickness: 0.004, defaultColor: [0.1, 0.08, 0.14] });

  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  scene.add(hemi, sun);
  const sky = createSky(scene, hemi, sun);

  for (const b of level.boxes) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), toon(b.color));
    m.position.set(...b.pos);
    scene.add(m);
  }

  if (level.water) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(...level.water.size), toon(level.water.color));
    w.position.set(...level.water.pos);
    scene.add(w);
  }

  const characters = new Map<number, Character>();
  const rings = new Map<number, THREE.Mesh>();
  const ringFor = (id: number) => {
    let r = rings.get(id);
    if (!r) {
      r = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 24), toon(0xffd34d));
      r.rotation.x = Math.PI / 2;
      scene.add(r);
      rings.set(id, r);
    }
    return r;
  };
  const characterFor = (id: number) => {
    let c = characters.get(id);
    if (!c) { c = new Character(PLAYER_COLORS[id % PLAYER_COLORS.length]); scene.add(c.group); characters.set(id, c); }
    return c;
  };

  const npcs = level.npcs.map((n) => {
    const c = new Character(0x5fb3a8);
    scene.add(c.group);
    return { def: n, character: c };
  });

  // One mesh per parcel (created lazily from its type), plus a bobbing beacon per parcel for the next objective.
  const parcelMeshes = new Map<number, THREE.Group>();
  const beacons = new Map<number, THREE.Mesh>();
  const box = (w: number, h: number, d: number, color: number, y: number, x = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
    m.position.set(x, y, 0);
    return m;
  };
  const makeParcel = (defId: string) => {
    const g = new THREE.Group();
    if (defId === 'soup') {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.3, 14), toon(0xe08a3c));
      pot.position.y = 0.15;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 14), toon(0xf2d3a0));
      lid.position.y = 0.33;
      g.add(pot, lid);
    } else if (defId === 'sofa') {
      g.add(box(1.9, 0.4, 0.8, 0x9b6b8e, 0.3), box(1.9, 0.5, 0.2, 0x84587a, 0.7).translateZ(-0.3), box(0.2, 0.5, 0.8, 0x84587a, 0.55, -0.85), box(0.2, 0.5, 0.8, 0x84587a, 0.55, 0.85));
    } else {
      g.add(box(0.5, 0.4, 0.5, 0xf7d6e0, 0.2), box(0.52, 0.1, 0.12, 0xd9506a, 0.2));
    }
    return g;
  };
  const beaconFor = (uid: number) => {
    let b = beacons.get(uid);
    if (!b) { b = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), toon(0xffd34d)); scene.add(b); beacons.set(uid, b); }
    return b;
  };

  const follow = new FollowCamera();
  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    follow.resize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();

  let time = 0;
  return {
    follow,
    /** `positions` is aligned with `state.players`. */
    draw(positions: readonly Vec3[], state: ViewState, dt: number, localId = 0) {
      time += dt;
      sky.update(dayFraction(state.tick, state.day.dayLength));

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
      effect.render(scene, follow.camera);
    },
  };
}
