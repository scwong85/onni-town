import * as THREE from 'three';

interface Stop { t: number; bg: string; hemi: string; ground: string; sun: string; sunI: number; hemiI: number }

// Cold blues and whites by day, warm orange and pink at golden hour, dusk at sunset.
const STOPS: Stop[] = [
  { t: 0.0, bg: '#cfe6f5', hemi: '#ffffff', ground: '#8899aa', sun: '#ffffff', sunI: 1.2, hemiI: 1.5 },
  { t: 0.5, bg: '#bfe0f7', hemi: '#ffffff', ground: '#8fa3b5', sun: '#fffaf0', sunI: 1.6, hemiI: 1.6 },
  { t: 0.78, bg: '#e6dcd9', hemi: '#fff1e0', ground: '#a39aa0', sun: '#ffe0b0', sunI: 1.4, hemiI: 1.5 },
  { t: 0.88, bg: '#f4b183', hemi: '#ffd2a8', ground: '#9a7f86', sun: '#ffa45c', sunI: 1.3, hemiI: 1.4 },
  { t: 0.96, bg: '#e58fa6', hemi: '#f5a6b5', ground: '#7a6a85', sun: '#ff8a70', sunI: 1.0, hemiI: 1.2 },
  { t: 1.0, bg: '#5a5a8c', hemi: '#8a8ec0', ground: '#4a4a68', sun: '#c07a90', sunI: 0.6, hemiI: 1.0 },
];

const tmp = new THREE.Color();
const lerpColor = (out: THREE.Color, a: string, b: string, k: number) => out.set(a).lerp(tmp.set(b), k);

/** Drives background, lights and sun angle from the day fraction (0..1). */
export function createSky(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight) {
  const bg = new THREE.Color();
  scene.background = bg;
  return {
    update(fraction: number): void {
      const f = Math.min(1, Math.max(0, fraction));
      let i = 0;
      while (i < STOPS.length - 2 && f > STOPS[i + 1]!.t) i++;
      const a = STOPS[i]!, b = STOPS[i + 1]!;
      const k = Math.min(1, Math.max(0, (f - a.t) / (b.t - a.t)));
      lerpColor(bg, a.bg, b.bg, k);
      lerpColor(hemi.color, a.hemi, b.hemi, k);
      lerpColor(hemi.groundColor, a.ground, b.ground, k);
      lerpColor(sun.color, a.sun, b.sun, k);
      sun.intensity = a.sunI + (b.sunI - a.sunI) * k;
      hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * k;
      const elev = THREE.MathUtils.degToRad(8 + 62 * Math.sin(Math.PI * f));
      const az = THREE.MathUtils.degToRad(40 + 100 * f);
      sun.position.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az)).multiplyScalar(20);
    },
  };
}
