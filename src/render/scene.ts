import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { dayFraction } from '../sim/day';
import { level } from '../sim/level';
import type { Vec3, WorldState } from '../sim/world';
import { FollowCamera } from './camera';
import { Character } from './character';
import { createSky } from './sky';
import { toon } from './toon';

/** Reads sim state only; never mutates it. */
export function createRenderer(container: HTMLElement, playerCount: number) {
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

  const characters = Array.from({ length: playerCount }, (_, i) => {
    const c = new Character(i === 0 ? 0xf2a65a : [0x6fa8dc, 0x93c47d, 0xc27ba0][i - 1]);
    scene.add(c.group);
    return c;
  });

  const npcs = level.npcs.map((n) => {
    const c = new Character(0x5fb3a8);
    scene.add(c.group);
    return { def: n, character: c };
  });

  // One parcel mesh per sim parcel (created lazily), plus a bobbing beacon for the next objective.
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
    draw(prev: readonly Vec3[], state: WorldState, alpha: number, dt: number, localId = 0) {
      time += dt;
      sky.update(dayFraction(state.tick, state.day.dayLength));

      state.players.forEach((p, i) => {
        const a = prev[i] ?? p.pos;
        const pos = {
          x: a.x + (p.pos.x - a.x) * alpha,
          y: a.y + (p.pos.y - a.y) * alpha,
          z: a.z + (p.pos.z - a.z) * alpha,
        };
        characters[i]!.update(p, pos, dt);
        if (i === localId) follow.update(pos, p.mode === 'gliding', dt);
      });
      for (const n of npcs) n.character.placeIdle({ x: n.def.pos[0], y: n.def.pos[1], z: n.def.pos[2] }, 0, dt);

      const bob = Math.sin(time * 3) * 0.08;
      beacon.visible = false;
      for (const pr of state.parcels) {
        let mesh = parcelMeshes.get(pr.uid);
        if (!mesh) { mesh = makeParcel(); parcelMeshes.set(pr.uid, mesh); scene.add(mesh); }
        mesh.visible = !pr.delivered;
        if (pr.holder !== null) {
          const holder = state.players[pr.holder]!;
          const c = characters[pr.holder]!.group.position;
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
