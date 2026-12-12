import * as THREE from 'three';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { Assets } from './assets';
import { Character, type Outfit } from './character';
import type { Kit } from './kit';

/**
 * Graphics PR 7: a head-and-shoulders picture of each courier for the new-run screen, rendered once with the game's
 * own renderer into a small render target, then read back into a PNG data URL. `full`: the whole figure (the wardrobe's
 * try-on).
 */
export function renderPortraits(renderer: THREE.WebGLRenderer, kit: Kit, assets: Assets, outfits: { id: string; outfit: Outfit }[], size = 160, full = false): Record<string, string> {
  const out: Record<string, string> = {};
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99aabb, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(1.5, 3, 2.5);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const px = new Uint8Array(size * size * 4);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const prevTarget = renderer.getRenderTarget();
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  try {
    for (const { id, outfit } of outfits) {
      const c = new Character(kit, assets, outfit);
      c.group.position.set(0, CAPSULE_CENTER_Y, 0);
      c.group.rotation.y = -0.35;
      c.update({ facing: -0.35, mode: 'grounded', vel: { x: 0, y: 0, z: 0 } }, { x: 0, y: CAPSULE_CENTER_Y, z: 0 }, 0.016);
      scene.add(c.group);
      const h = outfit.height ?? 1;
      const head = 1.32 * h; // the Head node, above the feet
      if (full) {
        // UX PR 5 try-on: the whole courier, feet to hat, so coats and satchels show.
        cam.position.set(0.5, head * 0.62, 5.2 + (outfit.build ?? 1) * 0.4);
        cam.lookAt(0, head * 0.55, 0);
      } else {
        cam.position.set(0.2, head + 0.2, 2.5 + (outfit.build ?? 1) * 0.3);
        cam.lookAt(0, head + 0.06, 0);
      }
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
      scene.remove(c.group);
      if (!ctx) continue;
      const img = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
      ctx.putImageData(img, 0, 0);
      out[id] = canvas.toDataURL('image/png');
    }
  } finally {
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClear, prevAlpha);
    rt.dispose();
  }
  return out;
}
