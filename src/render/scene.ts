import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { level } from '../sim/level';
import type { PlayerState } from '../sim/players';
import { Character } from './character';
import { FollowCamera } from './camera';
import { toon } from './toon';

/** Reads sim state only; never mutates it. */
export function createRenderer(container: HTMLElement, playerCount: number) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  const effect = new OutlineEffect(renderer, { defaultThickness: 0.004, defaultColor: [0.1, 0.08, 0.14] });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe6f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(5, 10, 3);
  scene.add(sun);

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

  const follow = new FollowCamera();
  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    follow.resize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    follow,
    draw(prev: readonly PlayerState['pos'][], curr: readonly PlayerState[], alpha: number, dt: number, localId = 0) {
      curr.forEach((p, i) => {
        const a = prev[i] ?? p.pos;
        const pos = {
          x: a.x + (p.pos.x - a.x) * alpha,
          y: a.y + (p.pos.y - a.y) * alpha,
          z: a.z + (p.pos.z - a.z) * alpha,
        };
        characters[i]!.update(p, pos, dt);
        if (i === localId) follow.update(pos, p.mode === 'gliding', dt);
      });
      effect.render(scene, follow.camera);
    },
  };
}
