import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Assets } from './assets';
import type { StyleDef } from './styles';

const NO_HULL = new Set(['flower_a', 'flower_b']);

const tmp = new THREE.Color();

const detailCache = new Map<string, THREE.CanvasTexture | null>();
/** Subtle tiling detail (grass blades, cobbles, planks) that multiplies the style's ground colour. */
function groundDetail(name: string): THREE.CanvasTexture | null {
  if (detailCache.has(name)) return detailCache.get(name)!;
  const kind = name === 'grass' ? 'grass' : name === 'path' ? 'cobble' : name === 'plaza' ? 'tile' : name === 'wood2' || name === 'wood' ? 'plank' : null;
  if (!kind || typeof document === 'undefined') { detailCache.set(name, null); return null; }
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  if (kind === 'grass') {
    for (let i = 0; i < 900; i++) {
      const x = rnd() * 256, y = rnd() * 256, h = 4 + rnd() * 7;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(120,150,110,0.45)' : 'rgba(255,255,255,0.9)';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 4, y - h); g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,1)' : 'rgba(200,215,190,0.5)';
      g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 0, 7); g.fill();
    }
  } else if (kind === 'cobble') {
    g.strokeStyle = 'rgba(110,90,70,0.38)';
    g.lineWidth = 3;
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
      for (let col = 0; col < 8; col++) {
        const x = col * 32 + (row % 2) * 16;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
        g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '120,100,80'},${0.1 + rnd() * 0.18})`;
        g.fillRect(x + 3, y + 3, 26, 26);
      }
    }
  } else if (kind === 'tile') {
    g.strokeStyle = 'rgba(120,100,90,0.32)';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
    }
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(120,100,90,${rnd() * 0.12})`; g.fillRect((i % 4) * 64 + 3, Math.floor(i / 4) * 64 + 3, 58, 58); }
  } else {
    g.strokeStyle = 'rgba(70,45,30,0.4)';
    g.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  detailCache.set(name, t);
  return t;
}
const hsl = { h: 0, s: 0, l: 0 };

/** Materials for the current art style: toon materials, outline hulls and static batching by material name. */
const SNOWY = new Set(['grass', 'leaf', 'leaf_alt', 'roof', 'roof_alt', 'pine', 'blossom', 'hill']);
/** Snow is a soft blue-grey, not paper white: pure white blooms into glare under the Storybook sun. */
const SNOW_WHITE = new THREE.Color('#d3deec');

export class Kit {
  style!: StyleDef;
  private gradient!: THREE.DataTexture;
  private mats = new Map<string, THREE.MeshToonMaterial>();
  private variants: { mat: THREE.MeshToonMaterial; hex: string }[] = [];
  private outlines: { mat: THREE.MeshBasicMaterial; uniform: { value: number }; scale: number }[] = [];
  private hullCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
  /** Camera and player positions for the see-through cut-away of buildings and trees between them. */
  readonly occ = { uCam: { value: new THREE.Vector3(0, 100, 0) }, uPlayer: { value: new THREE.Vector3() }, uOn: { value: 1 } };
  /** Glow materials (windows, lanterns): emissive follows the time of day. */
  private glowMats = new Set<THREE.MeshToonMaterial>();

  constructor(private assets: Assets, style: StyleDef) { this.setStyle(style); }

  /** Apply the style's colour grading to a colour. */
  tone(color: THREE.ColorRepresentation): THREE.Color {
    const t = this.style.tone;
    const c = new THREE.Color(color);
    c.getHSL(hsl);
    const h = (hsl.h + t.hue + 1) % 1;
    const s = Math.min(1, hsl.s * t.sat);
    const l = Math.min(0.97, Math.max(0.03, (hsl.l - 0.5) * t.contrast + 0.5 + t.light));
    c.setHSL(h, s, l);
    if (t.tintAmt > 0) c.lerp(tmp.set(t.tint), t.tintAmt);
    return c;
  }

  private colorFor(name: string, fallbackHex?: string): THREE.Color {
    const p = this.style.palette[name];
    if (p) return new THREE.Color(p);
    const base = this.assets.baseColors.get(name);
    if (base) return this.tone(base);
    return this.tone(fallbackHex ?? '#cccccc');
  }

  /** Discard fragments between the camera and the local player (dithered at the rim) so houses never hide the courier. */
  private patchOcclusion(m: THREE.Material): void {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      prev?.call(m, shader, renderer);
      Object.assign(shader.uniforms, this.occ);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vOccPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOccPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vOccPos; uniform vec3 uCam; uniform vec3 uPlayer; uniform float uOn;
bool occluded(vec3 p) {
  if (uOn < 0.5) return false;
  vec3 ab = uPlayer - uCam;
  float t = dot(p - uCam, ab) / dot(ab, ab);
  if (t < 0.0 || t > 0.985) return false;
  if (distance(p, uPlayer) < 1.7) return false;
  if (p.y < uPlayer.y - 0.6) return false; // never cut the ground or anything below the courier's knees
  float d = distance(p, uCam + ab * t);
  float ring = 2.1 + 1.2 * t;
  if (d < ring * 0.62) return true;
  if (d < ring) return mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0;
  return false;
}`)
        .replace('void main() {', 'void main() {\n  if (occluded(vOccPos)) discard;');
    };
    m.customProgramCacheKey = () => 'occ';
  }

  private makeGradient(): THREE.DataTexture {
    const g = this.style.gradient;
    const tex = new THREE.DataTexture(new Uint8Array(g), g.length, 1, THREE.RedFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }

  private snow = 0;
  /** The scene tones the sun and the bloom down on a snow day (snow reflects: the Storybook look blinded). */
  onSnowChange: ((k: number) => void) | null = null;
  /** Snow day: grass, leaves and roofs go white (0..1). */
  setSnow(k: number): void {
    if (k === this.snow) return;
    this.snow = k;
    for (const [name, m] of this.mats) if (SNOWY.has(name)) this.apply(m, name);
    this.onSnowChange?.(k);
  }

  /** Bumped on every art-style change (baked vertex colours check it). */
  styleVersion = 0;
  private vertexMats = new Map<THREE.Side, THREE.MeshToonMaterial>();
  /** A white toon material that takes its colours from the vertices (baked townsfolk, character.ts). */
  vertexMaterial(side: THREE.Side = THREE.FrontSide): THREE.MeshToonMaterial {
    let m = this.vertexMats.get(side);
    if (!m) { m = new THREE.MeshToonMaterial({ gradientMap: this.gradient, side, vertexColors: true }); this.vertexMats.set(side, m); }
    return m;
  }

  private charMats = new Map<THREE.Side, THREE.MeshToonMaterial>();
  /** The vertex-colour material for baked characters (couriers, townsfolk, pets): with the rim light and hair sheen. */
  characterMaterial(side: THREE.Side = THREE.FrontSide): THREE.MeshToonMaterial {
    let m = this.charMats.get(side);
    if (!m) {
      m = new THREE.MeshToonMaterial({ gradientMap: this.gradient, side, vertexColors: true });
      this.patchCharacter(m, true);
      this.charMats.set(side, m);
    }
    return m;
  }

  /** Rim light and hair sheen strengths for the current art style (shared by every character material). */
  private readonly charUniforms = { uRim: { value: 0 }, uRimEdge: { value: 0.6 }, uSheen: { value: 0 } };

  /**
   * Characters (the courier revamp): a banded rim light on the sun side of the silhouette, and with `sheen` an anime
   * highlight band on hair (baked meshes carry a per-vertex `sheen`, bake.ts). A few instructions per pixel; the
   * strengths come from the style (StyleDef.character).
   */
  private patchCharacter(m: THREE.Material, sheen: boolean): void {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.charUniforms);
      if (sheen) {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float sheen;\nvarying float vSheen;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheen = sheen;');
      }
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uRim; uniform float uRimEdge; uniform float uSheen;${sheen ? '\nvarying float vSheen;' : ''}`)
        .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
{
  vec3 vdir = normalize(vViewPosition);
  float ndv = 1.0 - saturate(dot(normal, vdir));
  float sunSide = smoothstep(-0.1, 0.35, dot(normal, directionalLights[0].direction));
  float rim = step(uRimEdge, ndv) * sunSide;
  outgoingLight += diffuseColor.rgb * directionalLights[0].color * rim * uRim;${sheen ? `
  // a broken band where the hair turns up toward the camera
  float band = smoothstep(0.38, 0.46, normal.y) * (1.0 - smoothstep(0.6, 0.68, normal.y));
  band *= step(0.38, fract(normal.x * 7.0 + normal.y * 2.0 + 0.3));
  outgoingLight += mix(diffuseColor.rgb, vec3(1.0), 0.55) * directionalLights[0].color * band * vSheen * uSheen * 0.6;` : ''}
}
#endif
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => (sheen ? 'char-sheen' : 'char');
  }

  /** Weak: a courier's own face material goes when its character is rebuilt (new cosmetics, the wardrobe). */
  private faceMats: { mat: WeakRef<THREE.MeshToonMaterial>; skin: string }[] = [];
  private faceCache = new Map<string, THREE.MeshToonMaterial>();
  /**
   * A painted face (render/facepaint.ts) on the head mesh. The texture is painted in plain colours on the skin; the
   * material's colour is the style's grade of the skin divided by the skin, so the face follows the art style like
   * everything else. With `key`, characters with the same face share one material.
   */
  faceMaterial(texture: THREE.Texture, skin: string, key?: string): THREE.MeshToonMaterial {
    const cached = key ? this.faceCache.get(key) : undefined;
    if (cached) return cached;
    const m = new THREE.MeshToonMaterial({ gradientMap: this.gradient, map: texture });
    this.patchCharacter(m, false);
    this.toneFace(m, skin);
    this.faceMats.push({ mat: new WeakRef(m), skin });
    if (key) this.faceCache.set(key, m);
    return m;
  }

  private toneFace(m: THREE.MeshToonMaterial, skin: string): void {
    const raw = new THREE.Color(skin), toned = this.tone(skin);
    m.color.setRGB(toned.r / Math.max(0.02, raw.r), toned.g / Math.max(0.02, raw.g), toned.b / Math.max(0.02, raw.b));
  }

  setStyle(style: StyleDef): void {
    this.style = style;
    this.styleVersion++;
    this.gradient?.dispose();
    this.gradient = this.makeGradient();
    for (const [name, m] of this.mats) this.apply(m, name);
    for (const v of this.variants) { v.mat.color.copy(this.tone(v.hex)); v.mat.gradientMap = this.gradient; v.mat.needsUpdate = true; }
    for (const m of [...this.vertexMats.values(), ...this.charMats.values()]) { m.gradientMap = this.gradient; m.needsUpdate = true; }
    this.faceMats = this.faceMats.filter((f) => f.mat.deref());
    for (const f of this.faceMats) { const m = f.mat.deref()!; this.toneFace(m, f.skin); m.gradientMap = this.gradient; m.needsUpdate = true; }
    this.charUniforms.uRim.value = style.character.rim;
    this.charUniforms.uRimEdge.value = style.character.rimEdge;
    this.charUniforms.uSheen.value = style.character.sheen;
    for (const o of this.outlines) {
      o.uniform.value = (style.outline?.thickness ?? 0) * o.scale;
      o.mat.color.set(style.outline?.color ?? '#000000');
      o.mat.visible = style.outline !== null;
    }
  }

  private apply(m: THREE.MeshToonMaterial, name: string, fallbackHex?: string): void {
    const detail = groundDetail(name);
    if (detail && m.map !== detail) { m.map = detail; }
    m.color.copy(this.colorFor(name, fallbackHex));
    if (this.snow > 0 && SNOWY.has(name)) m.color.lerp(SNOW_WHITE, this.snow);
    m.gradientMap = this.gradient;
    m.needsUpdate = true;
  }

  /** Shared toon material for a named material role (wall, roof, grass, ...). */
  mat(name: string, fallbackHex?: string): THREE.MeshToonMaterial {
    let m = this.mats.get(name);
    if (!m) {
      m = new THREE.MeshToonMaterial({ gradientMap: this.gradient });
      m.emissive = new THREE.Color('#ffb85c');
      m.emissiveIntensity = 0;
      this.patchOcclusion(m);
      this.apply(m, name, fallbackHex);
      this.mats.set(name, m);
      if (name === 'window' || name === 'lamp') this.glowMats.add(m);
    }
    return m;
  }

  /** A private copy of a material tinted to `hex` (per-character coats, hair, scarves). */
  variant(hex: string, side: THREE.Side = THREE.FrontSide): THREE.MeshToonMaterial {
    const m = new THREE.MeshToonMaterial({ gradientMap: this.gradient, side });
    m.color.copy(this.tone(hex));
    this.variants.push({ mat: m, hex });
    return m;
  }

  /** Window and lantern glow, 0..1. */
  setGlow(g: number): void { for (const m of this.glowMats) { m.emissiveIntensity = g * (m === this.mats.get('lamp') ? 1.6 : 1.3); } }

  outlineMaterial(scale = 1): THREE.MeshBasicMaterial {
    const uniform = { value: (this.style.outline?.thickness ?? 0) * scale };
    const m = new THREE.MeshBasicMaterial({ color: this.style.outline?.color ?? '#000', side: THREE.BackSide, fog: false });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uThick = uniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uThick;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uThick;');
    };
    m.visible = this.style.outline !== null;
    this.patchOcclusion(m);
    this.outlines.push({ mat: m, uniform, scale });
    return m;
  }

  /** Forget an outline material whose meshes were disposed (streamed regions unload, render/regions.ts). */
  releaseOutline(m: THREE.Material): void {
    const i = this.outlines.findIndex((o) => o.mat === m);
    if (i >= 0) this.outlines.splice(i, 1);
  }

  /** Smooth-normal copy of a geometry for the inverted-hull outline (hard edges would otherwise leave gaps). */
  hull(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    let h = this.hullCache.get(geo);
    if (!h) {
      h = geo.clone();
      h.deleteAttribute('normal');
      h.deleteAttribute('uv');
      h = mergeVertices(h, 1e-3);
      h.computeVertexNormals();
      this.hullCache.set(geo, h);
    }
    return h;
  }

  /** Re-skin a loaded model in place (materials by name, optional per-name colour overrides) and add outline hulls. */
  skin(root: THREE.Object3D, overrides: Record<string, string> = {}, outlineScale = 1): void {
    const meshes: THREE.Mesh[] = [];
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    const outline = this.outlineMaterial(outlineScale);
    for (const mesh of meshes) {
      const name = (mesh.material as THREE.Material).name;
      const double = name.startsWith('umbrella');
      mesh.material = overrides[name] ? this.variant(overrides[name], double ? THREE.DoubleSide : THREE.FrontSide) : double ? this.variantFor(name) : this.mat(name);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const hull = new THREE.Mesh(this.hull(mesh.geometry), outline);
      hull.castShadow = false;
      hull.userData.hull = true;
      mesh.add(hull);
    }
  }

  /**
   * Merge a skinned model's meshes into one mesh per material (plus one outline hull each). A bush or a stall is a few
   * dozen small meshes with a hull apiece, and every one is a draw call (twice with shadows); looking over the town from
   * the air shows hundreds of them. The root keeps its place, so moving, hiding or rotating it works as before.
   */
  flatten(root: THREE.Object3D): void {
    root.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const old: THREE.Mesh[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.hull) return;
      old.push(m);
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const list = byMat.get(m.material as THREE.Material) ?? [];
      list.push(g);
      byMat.set(m.material as THREE.Material, list);
    });
    if (!old.length) return;
    const casts = old.some((m) => m.castShadow);
    for (const m of old) m.removeFromParent();
    const outline = this.outlineMaterial(1);
    for (const [mat, geos] of byMat) {
      const geo = mergeGeometries(geos, false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      const hull = new THREE.Mesh(this.hull(geo), outline);
      hull.castShadow = false;
      hull.userData.hull = true;
      mesh.add(hull);
      root.add(mesh);
    }
  }

  private variantFor(name: string): THREE.MeshToonMaterial {
    const base = this.assets.baseColors.get(name)?.getHexString() ?? 'ffffff';
    return this.variant(`#${base}`, THREE.DoubleSide);
  }

  /**
   * Bake placed assets and level boxes into one mesh per material (plus one outline hull per material),
   * so the whole town is a few dozen draw calls.
   */
  buildStatic(
    placements: { asset: THREE.Object3D; matrix: THREE.Matrix4 }[],
    boxes: { pos: number[]; size: number[]; mat: string; color: string }[],
    shadows: boolean,
  ): THREE.Group {
    // One mesh per material per tile (not one for the whole town), so the camera can skip what is out of view.
    // Ground slabs bigger than a tile stay whole.
    const TILE = 32;
    const buckets = new Map<string, { name: string; geos: THREE.BufferGeometry[]; fallback?: string; ground: boolean }>();
    const bucket = (name: string, at: { x: number; z: number } | null, fallback?: string, ground = false) => {
      const key = at ? `${name}|${Math.floor(at.x / TILE)}|${Math.floor(at.z / TILE)}` : `${name}|all`;
      let b = buckets.get(key);
      if (!b) { b = { name, geos: [], fallback, ground }; buckets.set(key, b); }
      return b;
    };
    const clean = (g: THREE.BufferGeometry) => {
      const c = g.index ? g.toNonIndexed() : g.clone();
      for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal') c.deleteAttribute(k);
      return c;
    };
    // Top-down planar UVs (after the transform) so ground materials can carry tiling detail textures.
    const withUv = (g: THREE.BufferGeometry) => {
      const pos = g.attributes.position!;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) * 0.18; uv[i * 2 + 1] = pos.getZ(i) * 0.18; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      return g;
    };
    const m4 = new THREE.Matrix4();
    const at = new THREE.Vector3();
    for (const p of placements) {
      at.setFromMatrixPosition(p.matrix);
      const tile = { x: at.x, z: at.z };
      p.asset.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(p.asset.matrixWorld).invert();
      p.asset.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const g = clean(mesh.geometry);
        m4.multiplyMatrices(p.matrix, inv).multiply(mesh.matrixWorld);
        g.applyMatrix4(m4);
        bucket((mesh.material as THREE.Material).name, tile).geos.push(withUv(g));
      });
    }
    for (const b of boxes) {
      const g = clean(new THREE.BoxGeometry(b.size[0]!, b.size[1]!, b.size[2]!));
      g.translate(b.pos[0]!, b.pos[1]!, b.pos[2]!);
      withUv(g);
      const big = b.size[0]! > TILE || b.size[2]! > TILE;
      bucket(b.mat || `plain${b.color}`, big ? null : { x: b.pos[0]!, z: b.pos[2]! }, b.color, true).geos.push(g);
    }
    const group = new THREE.Group();
    const outline = this.outlineMaterial(1.5);
    for (const b of buckets.values()) {
      const name = b.name;
      const geo = mergeGeometries(b.geos, false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, this.mat(name, b.fallback));
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      group.add(mesh);
      // Flower beds are tiny and countless: an outline adds a third of the town's triangles for no visible line.
      if ((!b.ground || name === 'stone' || name === 'plaza') && !NO_HULL.has(name)) {
        const hull = new THREE.Mesh(this.hull(geo), outline);
        group.add(hull);
      }
    }
    return group;
  }
}
