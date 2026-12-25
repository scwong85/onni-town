import * as THREE from 'three';
import type { Stop, StyleDef } from './styles';

const c1 = new THREE.Color(), c2 = new THREE.Color();
const mix = (out: THREE.Color, a: string, b: string, k: number) => out.set(a).lerp(c2.set(b), k);

const VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FRAG = `
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uDisc; uniform float uGlow; uniform float uNight; uniform vec3 uMoonDir; uniform vec3 uMistCol; uniform float uMist;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y * 1.5 + 0.12, 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(h, 0.65));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSun * (pow(s, 6.0) * 0.18 + pow(s, 48.0) * 0.35);
  // Keep the sky under the bloom threshold: a low camera looks across a lot of horizon, which glowed white.
  col = min(col, vec3(0.8));
  // Graphics PR 10: stars and a moon come out late in the day (under the bloom threshold too).
  if (uNight > 0.0 && d.y > 0.0) {
    vec3 cell = floor(d * 140.0);
    float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    // A round dot in the middle of its cell, a little brighter to make up for the corners.
    float dotted = 1.25 * smoothstep(0.42, 0.12, length(fract(d * 140.0) - 0.5));
    float star = step(0.9965, h) * min(1.0, dotted) * smoothstep(0.0, 0.25, d.y) * (0.55 + 0.45 * fract(h * 97.0));
    col = mix(col, vec3(0.8, 0.78, 0.7), star * uNight);
    float m = dot(d, uMoonDir);
    float moon = smoothstep(0.9989, 0.9993, m);
    col = mix(col, vec3(0.8, 0.79, 0.72), moon * uNight);
    col += vec3(0.08, 0.08, 0.1) * pow(max(m, 0.0), 80.0) * uNight;
  }
  float disc = smoothstep(0.9975, 0.9985, s) * uDisc;
  col = mix(col, uSun * 1.1, disc);
  col = mix(col, uMistCol, uMist * (1.0 - 0.25 * h));
  gl_FragColor = vec4(col, 1.0);
}`;

/** Sky dome, clouds, fog, sun and hemisphere light driven by the style's time-of-day stops. */
export function createSky(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight, initial: StyleDef) {
  let style = initial;
  let snowK = 1;
  const uniforms = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uDisc: { value: 0 }, uGlow: { value: 0 },
    uNight: { value: 0 }, uMoonDir: { value: new THREE.Vector3(-0.5, 0.45, -0.74).normalize() },
    uMistCol: { value: new THREE.Color() }, uMist: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(400, 24, 16),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);
  const fog = new THREE.Fog('#ffffff', 90, 330);
  /** How much of a foggy day it is (0..1): the sky, the sea and the light go grey with the fog, or it glares like snow. */
  let mist = 0;
  const mistCol = new THREE.Color();
  scene.fog = fog;
  scene.background = null;

  // Puffy clouds: clusters of flattened spheres drifting slowly around the town.
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, fog: false });
  const clouds = new THREE.Group();
  const rng = (() => { let a = 11; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32; }; })();
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const n = 4 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), cloudMat);
      const r = 8 + rng() * 9;
      s.scale.set(r, r * (0.55 + rng() * 0.2), r * 0.8);
      s.position.set((k - n / 2) * 10 + rng() * 4, rng() * 4, rng() * 6);
      g.add(s);
    }
    const a = (i / 12) * Math.PI * 2 + rng();
    const rad = 170 + rng() * 80;
    g.position.set(Math.cos(a) * rad, 70 + rng() * 50, Math.sin(a) * rad);
    g.rotation.y = -a + Math.PI / 2;
    clouds.add(g);
  }
  scene.add(clouds);

  let deep = 0;
  const apply = (a: Stop, b: Stop, k: number, f: number) => {
    mix(uniforms.uTop.value, a.top, b.top, k);
    mix(uniforms.uHorizon.value, a.horizon, b.horizon, k);
    mix(sun.color, a.sun, b.sun, k);
    uniforms.uSun.value.copy(sun.color);
    mix(hemi.color, a.hemi, b.hemi, k);
    mix(hemi.groundColor, a.ground, b.ground, k);
    sun.intensity = (a.sunI + (b.sunI - a.sunI) * k) * 0.72 * snowK;
    hemi.intensity = (a.hemiI + (b.hemiI - a.hemiI) * k) * 1.3 * snowK;
    if (deep > 0) {
      // Really night (a walk after dark, in town): moonlight, and not much of it; the lamps do the rest.
      uniforms.uTop.value.lerp(c1.set('#0b1230'), deep * 0.85);
      uniforms.uHorizon.value.lerp(c1.set('#27355f'), deep * 0.8);
      sun.color.lerp(c1.set('#9db4ff'), deep * 0.9);
      uniforms.uSun.value.copy(sun.color);
      hemi.color.lerp(c1.set('#8fa4e6'), deep * 0.8);
      hemi.groundColor.lerp(c1.set('#4a5684'), deep * 0.8);
      sun.intensity *= 1 + 0.6 * deep; hemi.intensity *= 1 + 1.4 * deep; // (blue light reads as darker than it is)
    }
    fog.color.copy(uniforms.uHorizon.value);
    uniforms.uMist.value = mist;
    if (mist > 0) {
      const hor = uniforms.uHorizon.value;
      mistCol.copy(hor).lerp(c2.set('#9fb0b8'), 0.72);
      mistCol.multiplyScalar(Math.min(1, 0.52 / Math.max(mistCol.r, mistCol.g, mistCol.b)));
      fog.color.lerp(mistCol, mist);
      uniforms.uMistCol.value.copyLinearToSRGB(mistCol); // the dome writes its colour as it is, the materials encode theirs
      sun.intensity *= 1 - 0.35 * mist; hemi.intensity *= 1 - 0.12 * mist;
    }
    const elev = THREE.MathUtils.degToRad(26 + 44 * Math.sin(Math.PI * Math.min(1, f)));
    const az = THREE.MathUtils.degToRad(35 + 110 * f);
    const dir = new THREE.Vector3(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az));
    uniforms.uSunDir.value.copy(dir);
    // Stars and the moon: from late golden hour on (the day's last stops have glow near 1).
    uniforms.uNight.value = THREE.MathUtils.smoothstep(a.glow + (b.glow - a.glow) * k, 0.55, 0.95);
    return dir;
  };

  const lightDir = new THREE.Vector3(), lightRight = new THREE.Vector3(), lightUp = new THREE.Vector3(), snapped = new THREE.Vector3();
  return {
    dome, scene,
    /** The sun's direction (for the water's glint) and how far into the night it is (0..1). */
    get sunDir() { return uniforms.uSunDir.value; },
    get mist() { return mist; },
    get fog() { return fog; },
    get night() { return uniforms.uNight.value; },
    /** Fog distance multiplier (sea fog days pull it in). */
    /** Snow day: the white ground throws the light back, so the sun and sky are dimmed a little. */
    setSnowDay(on: boolean) { snowK = on ? 0.85 : 1; },
    /** Town life's nights: darker than any dusk. */
    setDeepNight(on: boolean) { deep = on ? 1 : 0; },
    setFogScale(k: number) { fog.near = 90 * k; fog.far = 330 * k; mist = 1 - THREE.MathUtils.smoothstep(k, 0.45, 0.6); },
    setStyle(s: StyleDef) { style = s; uniforms.uDisc.value = s.sunDisc ? 1 : 0; cloudMat.opacity = s.clouds.opacity; clouds.children.forEach((c, i) => { c.visible = i < s.clouds.count + 2; }); },
    /** Returns the glow (0..1) for windows and lanterns. */
    update(fraction: number, focus: THREE.Vector3, camera: THREE.Camera, dt: number): number {
      const f = Math.min(1, Math.max(0, fraction));
      const st = style.stops;
      let i = 0;
      while (i < st.length - 2 && f > st[i + 1]!.t) i++;
      const a = st[i]!, b = st[i + 1]!;
      const k = Math.min(1, Math.max(0, (f - a.t) / (b.t - a.t)));
      const dir = apply(a, b, k, f);
      // Snap the shadow camera to its own texel grid: a camera that glides with the player makes every shadow edge
      // (and the thin coplanar tops of bridges and stones) shimmer as the texels swim.
      const texel = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x;
      lightDir.copy(dir).normalize();
      lightRight.set(0, 1, 0).cross(lightDir).normalize();
      lightUp.copy(lightDir).cross(lightRight);
      const sx = Math.round(focus.dot(lightRight) / texel) * texel - focus.dot(lightRight);
      const su = Math.round(focus.dot(lightUp) / texel) * texel - focus.dot(lightUp);
      snapped.copy(focus).addScaledVector(lightRight, sx).addScaledVector(lightUp, su);
      sun.position.copy(snapped).addScaledVector(dir, 60);
      sun.target.position.copy(snapped);
      sun.target.updateMatrixWorld();
      dome.position.copy(camera.position);
      clouds.rotation.y += dt * 0.004;
      cloudMat.color.set(style.clouds.tint).lerp(c1.copy(uniforms.uHorizon.value), 0.35 * (a.glow + (b.glow - a.glow) * k));
      cloudMat.color.multiplyScalar(0.84); // under the bloom threshold too
      if (mist > 0) cloudMat.color.lerp(mistCol, mist * 0.9);
      return a.glow + (b.glow - a.glow) * k;
    },
  };
}
