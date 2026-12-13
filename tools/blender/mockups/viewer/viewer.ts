/**
 * Courier mock-up viewer (research only, not part of the game build).
 *
 * Renders either the game's CURRENT courier (the real Character class, Kit toon materials and outline hulls) or a
 * mock-up .glb from tools/blender/mockups/out/ with the same toon materials and outlines, so the two can be compared
 * side by side. Driven by URL parameters; tools/blender/mockups/render_three.mjs screenshots it with Playwright.
 *
 *   ?model=current|hd  &id=kai  &yaw=-0.35  &cam=full|face|town  &shader=game|hd  &file=kai_lod1  &w=600&h=800
 *   ?model=lineup&set=folk|npcs|expr  (since the courier revamp: rows of the game's townsfolk, the named NPCs, or
 *   each courier's expressions, all with the real Character class)
 *
 * shader=hd adds what docs/research/courier-graphics.md proposes: baked AO from vertex colours, a banded rim light,
 * a softer 5-step ramp and a thinner, tinted outline.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadAssets } from '../../../../src/render/assets';
import { Kit } from '../../../../src/render/kit';
import { styleById } from '../../../../src/render/styles';
import { Character, type Outfit } from '../../../../src/render/character';
import { courierDefs } from '../../../../src/sim/round';
import npcData from '../../../../src/data/npcs.json';
import type { Expression } from '../../../../src/render/character';
import { CAPSULE_CENTER_Y } from '../../../../src/sim/physics';

const q = new URLSearchParams(location.search);
const model = q.get('model') ?? 'current';
const id = q.get('id') ?? 'ronja';
const yaw = Number(q.get('yaw') ?? -0.35);
const camMode = q.get('cam') ?? 'full';
const shader = q.get('shader') ?? 'game';
const W = Number(q.get('w') ?? 600), H = Number(q.get('h') ?? 800);
const styleId = q.get('style') ?? 'diorama';

const outfitFor = (courier: string): Outfit => {
  const def = courierDefs.find((c) => c.id === courier)!;
  const l = def.look;
  return {
    coat: l.coat, trim: l.trim, scarf: l.scarf, hair: l.hair, skin: l.skin, hat: l.hat, extras: l.extras, build: l.build, height: l.height,
    hairStyle: l.hairStyle as Outfit['hairStyle'], figure: l.figure, skirt: l.skirt, props: l.props, noBag: l.noBag,
    courier: def.id as Outfit['courier'], face: l.face as Outfit['face'], seed: 0,
  };
};

/** Banded rim light and baked AO on top of the game's MeshToonMaterial. */
function upgrade(m: THREE.MeshToonMaterial, ao: boolean, hair = false): void {
  m.vertexColors = ao;
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = { value: new THREE.Color('#fff2d8') };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <opaque_fragment>', `
        float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        float rimBand = smoothstep(0.62, 0.68, 1.0 - ndv);
        // only on the lit side (the sun is up and to the right of the camera)
        float side = smoothstep(-0.2, 0.4, dot(normalize(normal), normalize(vec3(0.6, 0.7, 0.2))));
        outgoingLight += uRim * rimBand * side * 0.22;
        ${hair ? `
        // anime hair sheen: a broken band across the upper hair, where the surface tilts up toward the camera
        vec3 hn = normalize(normal);
        float zig = 0.06 * sin(gl_FragCoord.x * 0.35) + 0.03 * sin(gl_FragCoord.x * 0.11 + 1.7);
        float band = smoothstep(0.30 + zig, 0.36 + zig, hn.y) * (1.0 - smoothstep(0.50 + zig, 0.56 + zig, hn.y));
        band *= smoothstep(0.35, 0.6, ndv);
        outgoingLight = mix(outgoingLight, outgoingLight * 1.28 + vec3(0.05), band * 0.85);` : ''}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `hdrim${ao ? 1 : 0}${hair ? 'h' : ''}`;
  m.needsUpdate = true;
}

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const assets = await loadAssets();
  const style = { ...styleById(styleId) };
  if (shader === 'hd') {
    style.gradient = [96, 140, 186, 226, 255];
    style.outline = { thickness: (style.outline?.thickness ?? 0.012) * 0.8, color: '#4a3040' };
  }
  const kit = new Kit(assets, style);
  kit.occ.uOn.value = 0;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99aabb, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(1.5, 3, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = -2; sc.right = 2; sc.top = 3; sc.bottom = -1; sc.near = 0.1; sc.far = 10;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40), new THREE.ShadowMaterial({ opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  let height = 1, build = 1;
  const stats = { model, id, meshes: 0, hulls: 0, trisBody: 0, trisHull: 0, calls: 0, trisRendered: 0 };
  const holder = new THREE.Group();
  scene.add(holder);

  if (model === 'lineup') {
    // Rows of characters facing the camera, five to a row.
    const set = q.get('set') ?? 'folk';
    const outfits: { o: Outfit; e?: Expression }[] = [];
    if (set === 'folk') {
      // The passers-by, as render/town.ts dresses them.
      const coats = ['#e9788f', '#6fa8dc', '#93c47d', '#f6b26b', '#b4a7d6', '#ffd966', '#76a5af', '#e06666'];
      const hairs = ['#3b2f2f', '#6b4423', '#c27c3c', '#2c2c3c', '#8b5e83', '#d9a066'];
      const scarves = ['#fff1dc', '#d9506a', '#5b8fc9', '#ffd166', '#7fb069'];
      const skins = ['#ffe0c8', '#f0c8a8', '#e8b898', '#d8a888', '#c08a68', '#f6d2b8'];
      const irises = ['#5a4a3a', '#3d85c6', '#4f9a5a', '#6b4423', '#8b5e83'];
      const herHair = ['long', 'bob', 'ponytail', 'braids', 'curly'] as const;
      const hisHair = ['short', 'crop', 'swept', 'spiky', 'bald', 'curly'] as const;
      const eyes = ['round', 'smile', 'wide', 'narrow', 'dot', 'sleepy'] as const;
      const mouths = ['smile', 'grin', 'flat', 'smirk', 'cat', 'o'] as const;
      const from = Number(q.get('from') ?? 0);
      for (let i = from; i < from + 15; i++) {
        const f = i % 2 === 0;
        outfits.push({ o: {
          coat: coats[i % coats.length], hair: hairs[(i * 5) % hairs.length], scarf: scarves[(i * 3) % scarves.length], skin: skins[(i * 7) % skins.length],
          figure: f ? 'f' : 'm', skirt: f ? scarves[(i * 2 + 1) % scarves.length] : undefined,
          hairStyle: f ? herHair[(i >> 1) % herHair.length] : hisHair[(i >> 1) % hisHair.length],
          face: {
            eyes: eyes[(i * 5) % eyes.length]!, iris: irises[i % irises.length], mouth: mouths[(i * 3) % mouths.length],
            brows: f ? (i % 3 ? 'thin' : 'arched') : i % 3 ? 'thick' : 'bushy', lashes: f, lips: f && i % 4 === 0 ? '#c0405a' : undefined,
            freckles: i % 5 === 1, blush: f && i % 3 !== 1, nose: !f, stubble: !f && i % 4 === 1, wrinkles: i % 6 === 3,
          },
          height: (f ? 0.95 : 1.05) + ((i * 37) % 11) / 100 - 0.05, build: (f ? 0.95 : 1.08) + ((i * 53) % 9) / 100 - 0.04,
        } });
      }
    } else if (set === 'npcs') {
      const from = Number(q.get('from') ?? 0);
      for (const n of (npcData as { look: Record<string, unknown> }[]).slice(from, from + 15)) {
        const look = n.look as Outfit & { face?: Outfit['face'] };
        outfits.push({ o: { coat: look.coat, hair: look.hair, skin: look.skin, scarf: look.scarf ?? '#fff1dc', trim: '#fff6e6', hat: look.hat, extras: look.extras, height: look.height, build: look.build, face: look.face, hairStyle: look.hairStyle, figure: look.figure, skirt: look.skirt } });
      }
    } else if (set === 'hats') {
      const hats = ['cap', 'hat_cap', 'cap_back', 'hat_beanie', 'hat_beret', 'hat_sailor', 'hat_souwester', 'straw', 'hat_flower', 'goggles', 'chef', 'tophat', 'rainhat', 'headscarf', 'captain', 'bun', 'pigtails'];
      const from = Number(q.get('from') ?? 0);
      for (const h of hats.slice(from, from + 15)) outfits.push({ o: { ...outfitFor(id), hat: { id: h, colors: ['#5b8fc9', '#ffd166'] } } });
    } else {
      for (const c of courierDefs) for (const e of ['neutral', 'happy', 'oops', 'effort', 'sleepy'] as Expression[]) outfits.push({ o: outfitFor(c.id), e });
    }
    outfits.forEach(({ o, e }, i) => {
      const c = new Character(kit, assets, o);
      const x = ((i % 5) - 2) * 1.3 + (Math.floor(i / 5) % 2) * 0.3, z = -Math.floor(i / 5) * 3.2;
      c.placeIdle({ x, y: 0, z }, 0, 0.016);
      if (e) { c.express(e, 99); c.update({ facing: 0, mode: 'grounded', vel: { x: 0, y: 0, z: 0 } }, { x, y: CAPSULE_CENTER_Y, z }, 0.016); }
      holder.add(c.group);
    });
    sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -8; sc.far = 30;
    ground.visible = false;
  } else if (model === 'current') {
    const o = outfitFor(id);
    height = o.height ?? 1; build = o.build ?? 1;
    const c = new Character(kit, assets, o);
    c.placeIdle({ x: 0, y: 0, z: 0 }, 0, 0.016);
    holder.add(c.group);
  } else {
    const file = q.get('file') ?? `${id}_lod1`;
    const gltf = await new GLTFLoader().loadAsync(`/tools/blender/mockups/out/${file}.glb`);
    const root = gltf.scene;
    const meshes: THREE.Mesh[] = [];
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    const outline = kit.outlineMaterial(1);
    // The painted face texture is in raw colours; tint it so its skin matches the toned flat skin beside it.
    let skinTint = kit.tone('#ffffff');
    for (const mesh of meshes) {
      const sm = mesh.material as THREE.MeshStandardMaterial;
      if (sm.name === 'skin') {
        const toned = kit.tone('#' + sm.color.getHexString());
        skinTint = new THREE.Color(toned.r / Math.max(1e-3, sm.color.r), toned.g / Math.max(1e-3, sm.color.g), toned.b / Math.max(1e-3, sm.color.b));
      }
    }
    for (const mesh of meshes) {
      const src = mesh.material as THREE.MeshStandardMaterial;
      const name = src.name || '';
      const hasAO = !!mesh.geometry.attributes.color && shader === 'hd';
      let m: THREE.MeshToonMaterial;
      if (src.map) {
        const k = Number(q.get('expr') ?? 0);
        src.map.offset.set((k % 2) * 0.5, Math.floor(k / 2) * 0.5);
        m = new THREE.MeshToonMaterial({ gradientMap: (kit.variant('#ffffff').gradientMap), map: src.map, transparent: src.transparent, alphaTest: src.alphaTest || 0 });
        m.color.copy(skinTint);
      } else {
        m = kit.variant('#' + src.color.getHexString(), src.side);
      }
      if (shader === 'hd') upgrade(m, hasAO, /^hair/.test(name));
      else if (mesh.geometry.attributes.color) mesh.geometry.deleteAttribute('color');
      mesh.material = m;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (!/noline|decal/i.test(name) && !/noline|decal/i.test(mesh.name)) {
        const hull = new THREE.Mesh(kit.hull(mesh.geometry), outline);
        hull.userData.hull = true;
        mesh.add(hull);
      }
    }
    const e = root.getObjectByName('Umbrella');
    if (e) e.visible = false;
    const cr = root.getObjectByName('Courier');
    height = cr ? cr.scale.y : 1; build = cr ? cr.scale.x : 1;
    holder.add(root);
  }
  if (model !== 'lineup') holder.rotation.y = yaw;

  const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 60);
  const head = 1.32 * height;
  if (model === 'lineup') {
    const rows = Math.ceil(holder.children.length / 5);
    cam.fov = 30;
    cam.aspect = W / H;
    cam.position.set(0, 2.2 + rows * 1.1, 5.5 + rows * 1.6);
    cam.lookAt(0, 0.6, -(rows - 1) * 1.6);
  } else if (camMode === 'face') {
    cam.position.set(0, head + 0.02, 3.4 + build * 0.3);
    cam.lookAt(0, head - 0.04, 0);
  } else if (camMode === 'town') {
    // the game's follow camera: about 9 m away and 35 degrees down
    cam.fov = 50;
    cam.position.set(0, 5.5, 7.6);
    cam.lookAt(0, 0.7, 0);
  } else {
    cam.position.set(0, head * 0.64, 6.3 + build * 0.4);
    cam.lookAt(0, head * 0.6, 0);
  }
  cam.updateProjectionMatrix();

  scene.updateMatrixWorld(true);
  holder.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    let vis = true;
    for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) vis = false;
    const mat = m.material as THREE.Material;
    if (!vis || !mat.visible) return;
    const g = m.geometry;
    const t = (g.index ? g.index.count : g.attributes.position!.count) / 3;
    if (m.userData.hull) { stats.hulls++; stats.trisHull += t; } else { stats.meshes++; stats.trisBody += t; }
  });
  renderer.info.autoReset = false;
  renderer.info.reset();
  renderer.render(scene, cam);
  stats.calls = renderer.info.render.calls;
  stats.trisRendered = renderer.info.render.triangles;
  (window as unknown as { __stats: unknown }).__stats = stats;
  (window as unknown as { __done: boolean }).__done = true;
}

main().catch((e) => { (window as unknown as { __error: string }).__error = String(e?.stack ?? e); });
