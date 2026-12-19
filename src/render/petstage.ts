import * as THREE from 'three';
import type { PetKind } from '../sim/content';
import type { Kit } from './kit';
import { PetView, type PetCoat } from './pets';

/** How a pet answers a care action in the Home screen: a hop and a wiggle (feed), a slow happy sway (brush), a spin (play). */
export type PetMood = 'feed' | 'brush' | 'play';

export interface PetStage {
  react(mood: PetMood): void;
  dispose(): void;
}

/**
 * The evening at home: one pet, alive on a small canvas of its own (the same idle tricks it does in town: sitting,
 * lying down, sniffing, its kind's own trick). A care action makes it react. Its own small WebGL renderer, like the
 * wardrobe's turntable, so it never touches the game's render state.
 */
export function createPetStage(canvas: HTMLCanvasElement, kit: Kit, kind: PetKind, coat: PetCoat, collar?: string): PetStage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99aabb, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(1.5, 3, 2.5);
  scene.add(sun);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);
  const pet = new PetView(kit, kind, 1.7, coat, collar);
  scene.add(pet.group);
  // Frame it from its bounds (a pelican is tall, a corgi long).
  const box = new THREE.Box3().setFromObject(pet.group);
  const tall = Math.max(0.6, box.max.y - box.min.y), long = Math.max(0.6, box.max.z - box.min.z, box.max.x - box.min.x);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 30);
  const frameCam = () => {
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const d = Math.max((tall + 0.5) / 2 / tan, (long + 0.4) / 2 / (tan * cam.aspect)) + 0.4;
    cam.position.set(d * 0.35, tall * 0.75 + 0.2, d);
    cam.lookAt(0, tall * 0.42 + 0.1, 0);
    cam.updateProjectionMatrix();
  };
  frameCam(); // (also when the canvas already has its size: size() below only reframes on a change)
  const size = () => {
    const w = canvas.clientWidth || 200, h = canvas.clientHeight || 150;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
    }
    if (Math.abs(cam.aspect - w / h) > 1e-3) { cam.aspect = w / h; frameCam(); }
  };
  let raf = 0, last = performance.now(), time = 0, dead = false;
  let mood: PetMood | null = null, moodT = 0;
  const MOOD_SECS = 1.4;
  const reduce = () => document.body.classList.contains('reduce-motion');
  const frame = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) return; // re-inserted after each Home redraw
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    size();
    let facing = 0.5, moving = false, hop = 0, spin = 0, sway = 0;
    if (mood) {
      moodT += dt;
      const f = moodT / MOOD_SECS;
      if (f >= 1) mood = null;
      else if (!reduce()) {
        if (mood === 'feed') { hop = Math.abs(Math.sin(f * Math.PI * 3)) * 0.18 * (1 - f); moving = true; }
        else if (mood === 'play') { hop = Math.sin(f * Math.PI) * 0.35; spin = f * Math.PI * 2; }
        else sway = Math.sin(f * Math.PI * 4) * 0.25 * (1 - f);
      }
    } else facing = 0.5 + Math.sin(time * 0.4) * 0.35;
    pet.update({ x: 0, y: 0, z: 0 }, facing + spin + sway, moving, false, dt, time);
    pet.group.position.y = hop;
    shadow.scale.setScalar(Math.max(0.6, 1 - hop));
    canvas.dataset.mood = mood ?? '';
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(frame);
  return {
    react(m) { mood = m; moodT = 0; },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      scene.remove(pet.group);
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
