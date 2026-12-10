import * as THREE from 'three';

/**
 * M21: pictures of every parcel model for the Album, rendered once with the game's own renderer. Each parcel is a
 * strip of `frames` views turning around it, side by side, so the Album can turn the one in focus with a CSS
 * `steps()` animation instead of a live 3D view per card (too heavy for 63 cards on a phone).
 */
export function renderParcelStrips(
  renderer: THREE.WebGLRenderer, makeParcel: (defId: string) => THREE.Group, ids: readonly string[], size = 96, frames = 8,
): Record<string, string> {
  const out: Record<string, string> = {};
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99aabb, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const px = new Uint8Array(size * size * 4);
  const canvas = document.createElement('canvas');
  canvas.width = size * frames;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const prevTarget = renderer.getRenderTarget();
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  const box = new THREE.Box3();
  const sphere = new THREE.Sphere();
  try {
    for (const id of ids) {
      const g = makeParcel(id);
      scene.add(g);
      box.setFromObject(g).getBoundingSphere(sphere);
      const r = Math.max(0.15, sphere.radius);
      const dist = r / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.05;
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let f = 0; f < frames; f++) {
        const a = -0.6 + (f / frames) * Math.PI * 2;
        cam.position.set(sphere.center.x + Math.sin(a) * dist * 0.9, sphere.center.y + dist * 0.42, sphere.center.z + Math.cos(a) * dist * 0.9);
        cam.lookAt(sphere.center);
        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, cam);
        renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
        if (!ctx) continue;
        const img = ctx.createImageData(size, size);
        for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
        ctx.putImageData(img, f * size, 0);
      }
      scene.remove(g);
      if (ctx) out[id] = canvas.toDataURL('image/png');
    }
  } finally {
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClear, prevAlpha);
    rt.dispose();
  }
  return out;
}
