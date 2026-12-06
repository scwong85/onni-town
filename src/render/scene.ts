import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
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

  const characters = new Map<number, Character>();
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

  // One parcel mesh per parcel (created lazily), plus a bobbing beacon for the next objective.
  const parcelMeshes = new Map<number, THREE.Group>();
  const makeParcel = () => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), toon(0xf7d6e0));
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.12), toon(0xd9506a));
    box.position.y = 0.2; ribbon.position.y = 0.2;
    g.add(box, ribbon);
    return g;
  };
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), toon(0xffd34d));
  scene.add(beacon);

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
        if (p.id === localId) follow.update(pos, p.mode === 'gliding', dt);
      });
      for (const [id, c] of characters) if (!present.has(id)) c.group.visible = false;
      for (const n of npcs) n.character.placeIdle({ x: n.def.pos[0], y: n.def.pos[1], z: n.def.pos[2] }, 0, dt);

      const bob = Math.sin(time * 3) * 0.08;
      beacon.visible = false;
      for (const pr of state.parcels) {
        let mesh = parcelMeshes.get(pr.uid);
        if (!mesh) { mesh = makeParcel(); parcelMeshes.set(pr.uid, mesh); scene.add(mesh); }
        mesh.visible = !pr.delivered;
        const holder = pr.holder === null ? undefined : state.players.find((p) => p.id === pr.holder);
        if (holder) {
          const c = characterFor(holder.id).group.position;
          mesh.position.set(c.x + Math.sin(holder.facing) * 0.5, c.y - 0.75, c.z + Math.cos(holder.facing) * 0.5);
          mesh.rotation.y = holder.facing;
        } else {
          mesh.position.set(pr.pos.x, pr.pos.y, pr.pos.z);
          mesh.rotation.y = 0;
        }
        if (!pr.delivered && pr.holder === null) {
          beacon.visible = true;
          beacon.position.set(pr.pos.x, pr.pos.y + 1.1 + bob, pr.pos.z);
        } else if (!pr.delivered && pr.holder === localId) {
          const npc = npcs.find((n) => n.def.id === pr.recipientId);
          if (npc) {
            beacon.visible = true;
            beacon.position.set(npc.def.pos[0], npc.def.pos[1] + 2.6 + bob, npc.def.pos[2]);
          }
        }
      }
      beacon.rotation.y = time * 2;
      effect.render(scene, follow.camera);
    },
  };
}
