import * as THREE from 'three';
import type { Assets } from './assets';
import { Character, type Outfit } from './character';
import type { Kit } from './kit';
import { Showcase } from './showcase';

/** A live courier on a small canvas of its own: turns slowly, or follows a drag. */
export interface Turntable {
  /** Dress the figure (a new outfit replaces the old one; the same key keeps it). */
  show(key: string, outfit: Outfit): void;
  dispose(): void;
}

export interface TurntableOptions {
  /**
   * 'turn' (the wardrobe): stands and turns slowly, or follows a drag. 'lively' (courier select): a little scripted
   * life on a loop: standing about, looking round, a few steps, a hop, a cheer (render/showcase.ts).
   */
  mode?: 'turn' | 'lively';
}

/**
 * UX: the wardrobe's live 3D courier. Its own small WebGL renderer on the canvas given, so it runs beside the town
 * without touching the game's render state. Idles (blinks, breathes) with the game's animator; drag to turn it.
 */
export function createTurntable(canvas: HTMLCanvasElement, kit: Kit, assets: Assets, opts: TurntableOptions = {}): Turntable {
  const lively = opts.mode === 'lively';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99aabb, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(1.5, 3, 2.5);
  scene.add(sun);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  let char: Character | null = null, key = '', yaw = -0.35, spin = 0.5, dragX: number | null = null, idleFor = 0;
  let show: Showcase | null = null, head = 1.32, build = 1;
  let raf = 0, last = performance.now(), dead = false;
  const reduce = () => document.body.classList.contains('reduce-motion');

  const size = () => {
    const w = canvas.clientWidth || 160, h = canvas.clientHeight || 160;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      frameCam();
    }
  };
  /** Frame the figure: the whole courier, and in lively mode room above for a hop and to the sides for a few steps. */
  const frameCam = () => {
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    if (lively) {
      // Fit the height (feet to the top of a hop) and enough width for the figure itself.
      const tall = head + 1.6, wide = 1.2 + build * 0.2;
      const d = Math.max(tall / 2 / tan, wide / 2 / (tan * cam.aspect)) + 0.6;
      cam.position.set(0, tall * 0.5, d);
      cam.lookAt(0, tall * 0.44, 0);
      // How far a walk may go each way and still stay in the picture.
      show?.setRange(Math.max(0, (d - 0.6) * tan * cam.aspect - 0.45));
    } else {
      cam.position.set(0, head * 0.62, 5.2 + build * 0.4);
      cam.lookAt(0, head * 0.55, 0);
    }
    cam.updateProjectionMatrix();
  };
  const frame = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) return; // re-inserted after each wardrobe redraw; paused while out of the page
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    size();
    if (show && char) {
      show.reduce = reduce();
      show.step(dt);
      shadow.position.x = show.x;
      shadow.scale.setScalar(Math.max(0.55, 1 - show.y * 0.4));
      canvas.dataset.act = show.act;
    } else {
      if (dragX === null) {
        idleFor += dt;
        // After a drag, wait a moment before turning again; none at all with reduced motion.
        if (!reduce() && idleFor > 1.2) yaw += spin * dt;
      }
      char?.placeIdle({ x: 0, y: 0, z: 0 }, yaw, dt);
    }
    renderer.render(scene, cam);
  };

  const down = (e: PointerEvent) => { if (lively) return; dragX = e.clientX; canvas.setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (dragX === null) return;
    yaw += (e.clientX - dragX) * 0.015;
    dragX = e.clientX;
    idleFor = 0;
  };
  const up = () => { dragX = null; idleFor = 0; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.style.touchAction = 'pan-y';
  if (lively) canvas.style.cursor = 'default';
  raf = requestAnimationFrame(frame);

  return {
    show(k, outfit) {
      if (k === key && char) return;
      key = k;
      if (char) scene.remove(char.group);
      char = new Character(kit, assets, outfit);
      scene.add(char.group);
      head = 1.32 * (outfit.height ?? 1);
      build = outfit.build ?? 1;
      // A new courier starts their loop afresh (standing, facing you).
      if (lively) show = new Showcase(char, hashKey(k));
      frameCam();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      if (char) scene.remove(char.group);
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

const hashKey = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
