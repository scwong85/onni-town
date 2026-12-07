import * as THREE from 'three';
import { isDuo } from '../sim/carry';
import { getCosmetic, getNpcDef, isAvailable, type Look } from '../sim/content';
import { perksFor } from '../sim/stamps';
import { HANDOVER_RADIUS, type WorldEvent } from '../sim/world';
import { createDressing } from './dressing';
import { dayFraction } from '../sim/day';
import { TICK_RATE } from '../sim/constants';
import { level } from '../sim/level';
import { crowdAt, crowdDefs } from '../sim/crowd';
import { greetings, pairChats } from '../sim/dialogue';
import { describeStop, npcAt, NPC_WALK_SPEED } from '../sim/routines';
import type { Vec3 } from '../sim/types';
import type { ViewState } from '../sim/view';
import type { Assets } from './assets';
import { FollowCamera } from './camera';
import { Character, type Outfit } from './character';
import { Kit } from './kit';
import { Post } from './post';
import { createSky } from './sky';
import { styleById, type StyleDef } from './styles';
import { buildTown } from './town';
import { Labels } from './labels';
import { RANK_COST, RANK_NAMES } from '../save/save';
import { shopDefs, type PetKind } from '../sim/content';
import { districtAt } from '../sim/level';
import { parcelRiddle, type VisitItem } from '../sim/quests';
import type { QuestMark, VisitSpot } from '../ui/quests';

/** What opens a closed district, for the sign at its gate. */
export const gateRule = (rank: number): string =>
  `opens at rank ${rank} · ${RANK_NAMES[rank] ?? ''} (${RANK_COST[rank] ?? '?'} Warmth + evening test)`;

export const PLAYER_COLORS = ['#f2a65a', '#6fa8dc', '#93c47d', '#c27ba0'];
const PLAYER_SCARVES = ['#d9506a', '#fff1dc', '#d9506a', '#fff1dc'];
const npcOutfit = (id: string): Outfit => {
  const look = getNpcDef(id).look;
  return {
    coat: look.coat, hair: look.hair, skin: look.skin, scarf: look.scarf ?? '#fff1dc', trim: '#fff6e6', hat: look.hat, extras: look.extras, height: look.height, build: look.build,
    face: look.face as Outfit['face'], hairStyle: look.hairStyle as Outfit['hairStyle'], figure: look.figure, skirt: look.skirt,
  };
};

/** A courier's outfit: their player colour, with cosmetics on top. */
const lookOutfit = (id: number, look: Look | undefined): Outfit => {
  const o: Outfit = { coat: PLAYER_COLORS[id % PLAYER_COLORS.length], scarf: PLAYER_SCARVES[id % PLAYER_SCARVES.length] };
  const coat = getCosmetic(look?.outfit), hat = getCosmetic(look?.hat), bag = getCosmetic(look?.satchel), umb = getCosmetic(look?.umbrella);
  if (coat) { o.coat = coat.colors[0]; o.trim = coat.colors[1]; }
  if (hat) o.hat = { id: hat.id, colors: hat.colors };
  if (bag) o.satchel = bag.colors[0];
  if (umb) { o.umbrellaA = umb.colors[0]; o.umbrellaB = umb.colors[1]; }
  return o;
};
const lookKey = (look: Look | undefined) => (look ? Object.entries(look).sort().map((e) => e.join('=')).join(',') : '');

export interface RendererOptions {
  assets: Assets;
  style: string;
  /** Shadows and post-processing (bloom, tilt-shift, grade). Off for the software-GL test runs. */
  quality: 'high' | 'low';
  /** Device pixel ratio cap (phones render at a lower one). */
  maxPixelRatio?: number;
}

/** Reads view state only; never mutates the sim. */
export function createRenderer(container: HTMLElement, opts: RendererOptions) {
  const high = opts.quality === 'high';
  const renderer = new THREE.WebGLRenderer({ antialias: !high, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.maxPixelRatio ?? 2));
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  let style: StyleDef = styleById(opts.style);
  const kit = new Kit(opts.assets, style);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.4);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = high;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -34; cam.right = 34; cam.top = 34; cam.bottom = -34; cam.near = 1; cam.far = 140;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);
  const sky = createSky(scene, hemi, sun, style);
  const town = buildTown(scene, kit, opts.assets, { shadows: high });

  const characters = new Map<number, Character>();
  const characterKeys = new Map<number, string>();
  /** A courier's character, rebuilt when their cosmetics change. */
  const characterFor = (id: number, look?: Look) => {
    let c = characters.get(id);
    const k = lookKey(look);
    if (c && look !== undefined && characterKeys.get(id) !== k) { scene.remove(c.group); c = undefined; }
    if (!c) {
      c = new Character(kit, opts.assets, lookOutfit(id, look));
      scene.add(c.group);
      characters.set(id, c);
      characterKeys.set(id, k);
    }
    return c;
  };
  const rings = new Map<number, THREE.Mesh>();
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', fog: false });
  const ringFor = (id: number) => {
    let r = rings.get(id);
    if (!r) {
      r = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 24), ringMat);
      r.rotation.x = Math.PI / 2;
      scene.add(r);
      rings.set(id, r);
    }
    return r;
  };

  const npcs = level.npcs.map((n) => {
    const c = new Character(kit, opts.assets, npcOutfit(n.id));
    scene.add(c.group);
    // Facing comes from the layout (most face the street in front of their door, +z).
    return { def: n, character: c, yaw: n.yaw ?? 0, head: 2.2 * (getNpcDef(n.id).look.height ?? 1), pose: undefined as ReturnType<typeof npcAt> | undefined };
  });
  const labels = new Labels(scene);
  const dressing = createDressing(scene, kit, opts.assets);

  // Every courier's pet (M13): the seal pup is modelled in Blender, the others are built here.
  const petSrc = opts.assets.town.get('seal');
  const makePet = (kind: PetKind): THREE.Object3D => {
    if (kind === 'seal') {
      const seal = petSrc ? petSrc.clone(true) : new THREE.Group();
      if (petSrc) kit.skin(seal, {}, 0.8);
      return seal;
    }
    return kind === 'cat' ? makeCat(kit) : kind === 'corgi' ? makeCorgi(kit) : kind === 'pelican' ? makePelican(kit) : makeGoat(kit);
  };
  const petViews = new Map<number, { kind: PetKind; group: THREE.Object3D; yaw: number }>();
  const petFor = (owner: number, kind: PetKind) => {
    let v = petViews.get(owner);
    if (v && v.kind !== kind) { scene.remove(v.group); v = undefined; }
    if (!v) { v = { kind, group: makePet(kind), yaw: 0 }; scene.add(v.group); petViews.set(owner, v); }
    return v;
  };
  // The corgi's nose: an arrow on the ground toward whoever its parcel is for.
  const sniff = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 3).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.85 }));
  sniff.visible = false;
  scene.add(sniff);

  // Quests (M14): ! / ? over townsfolk, and the letterboxes, flowers, shells and feathers of visit steps.
  let questMarks = new Map<string, QuestMark>();
  let questStory = new Set<string>();
  let visitSpots: VisitSpot[] = [];
  const spotViews = new Map<string, THREE.Object3D>();
  const spotFor = (sp: VisitSpot) => {
    let o = spotViews.get(sp.key);
    if (!o) { o = makeVisitItem(kit, sp.item); o.position.set(sp.pos[0], sp.pos[1], sp.pos[2]); scene.add(o); spotViews.set(sp.key, o); }
    return o;
  };

  // Kick-sled under a courier who is sledding (coloured by their sled cosmetic).
  const sledGeo = new THREE.BoxGeometry(0.7, 0.08, 1.5);
  const sleds = new Map<number, { mesh: THREE.Mesh; key: string }>();
  const sledFor = (id: number, look?: Look) => {
    const hex = getCosmetic(look?.sled)?.colors[0] ?? '#9a6b48';
    let s = sleds.get(id);
    if (s && s.key !== hex) { scene.remove(s.mesh); s = undefined; }
    if (!s) {
      const mesh = new THREE.Mesh(sledGeo, kit.variant(hex));
      mesh.add(new THREE.Mesh(kit.hull(sledGeo), kit.outlineMaterial(0.8)));
      scene.add(mesh);
      s = { mesh, key: hex };
      sleds.set(id, s);
    }
    return s.mesh;
  };
  // The solo courier's hand cart (two-person parcels).
  const carts = new Map<number, THREE.Group>();
  const cartFor = (uid: number) => {
    let c = carts.get(uid);
    if (!c) { c = makeCart(kit); scene.add(c); carts.set(uid, c); }
    return c;
  };
  // Gale dash: a short wind trail behind the courier.
  const trailMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
  const trails = new Map<number, THREE.Mesh>();
  const trailFor = (id: number) => {
    let t = trails.get(id);
    if (!t) { t = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 10, 1, true).rotateX(-Math.PI / 2), trailMat); scene.add(t); trails.set(id, t); }
    return t;
  };

  // One mesh per parcel (created lazily from its type), plus a bobbing beacon per parcel for the next objective.
  const parcelMeshes = new Map<number, THREE.Group>();
  const beacons = new Map<number, THREE.Mesh>();
  const parcelOutline = kit.outlineMaterial(0.8);
  const solid = (geo: THREE.BufferGeometry, hex: string, pos: [number, number, number] = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(...pos);
    m.castShadow = high;
    m.add(new THREE.Mesh(kit.hull(geo), parcelOutline));
    return m;
  };
  const box = (w: number, h: number, d: number, hex: string, y: number, x = 0) => solid(new THREE.BoxGeometry(w, h, d), hex, [x, y, 0]);
  void box;
  const cyl = (r: number, h: number, hex: string, y: number, x = 0, z = 0) => solid(new THREE.CylinderGeometry(r, r, h, 14), hex, [x, y, z]);
  const ball = (r: number, hex: string, y: number, x = 0, z = 0) => solid(new THREE.SphereGeometry(r, 12, 8), hex, [x, y, z]);
  const makeParcel = (defId: string) => {
    const g = new THREE.Group();
    if (defId === 'ice_cream') {
      g.add(box(0.42, 0.34, 0.42, '#bfe3f2', 0.17), ball(0.14, '#f7c6d9', 0.42, -0.06), ball(0.13, '#fff1dc', 0.44, 0.08));
    } else if (defId === 'flowers') {
      g.add(solid(new THREE.ConeGeometry(0.2, 0.5, 10).rotateX(Math.PI), '#9fd4a0', [0, 0.25, 0]), ball(0.1, '#f28fa5', 0.55, -0.08), ball(0.1, '#ffd166', 0.58, 0.07), ball(0.09, '#b9a3e6', 0.52, 0, 0.09));
    } else if (defId === 'fish') {
      g.add(box(0.8, 0.22, 0.4, '#d9e8ef', 0.11), solid(new THREE.SphereGeometry(0.2, 10, 8).scale(1.6, 0.6, 0.7), '#8fb0c8', [0, 0.32, 0]));
    } else if (defId === 'bread') {
      g.add(solid(new THREE.SphereGeometry(0.22, 12, 8).scale(1.5, 0.7, 0.9), '#d99a5a', [0, 0.15, 0]), box(0.5, 0.05, 0.3, '#fff6e6', 0.03));
    } else if (defId === 'coffee') {
      g.add(cyl(0.12, 0.26, '#fff1dc', 0.13, -0.1), cyl(0.12, 0.26, '#fff1dc', 0.13, 0.12), box(0.5, 0.04, 0.3, '#9a6b48', 0.02));
    } else if (defId === 'cello') {
      g.add(solid(new THREE.SphereGeometry(0.4, 14, 10).scale(1.8, 0.45, 1), '#b0643a', [0, 0.3, 0]), box(1.4, 0.12, 0.12, '#5a3f32', 0.38, 0.7));
    } else if (defId === 'wedding_cake') {
      g.add(cyl(0.6, 0.35, '#fff6e6', 0.2), cyl(0.42, 0.3, '#fff1dc', 0.5), cyl(0.26, 0.26, '#fff6e6', 0.77), ball(0.08, '#f28fa5', 0.95));
    } else if (defId === 'urgent_letter' || defId === 'rank_letter') {
      g.add(box(0.5, 0.06, 0.34, defId === 'rank_letter' ? '#ffe9a8' : '#fffaf0', 0.05), ball(0.06, '#d9506a', 0.1));
    } else if (defId === 'kitten') {
      g.add(box(0.5, 0.3, 0.4, '#c8a070', 0.15), ball(0.16, '#f2b880', 0.42), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [-0.08, 0.58, 0]), solid(new THREE.ConeGeometry(0.05, 0.1, 4), '#f2b880', [0.08, 0.58, 0]));
    } else if (defId === 'toolbox') {
      g.add(box(0.7, 0.35, 0.32, '#d9506a', 0.18), box(0.4, 0.06, 0.06, '#4a4a5a', 0.42));
    } else if (defId === 'yarn') {
      g.add(cyl(0.28, 0.22, '#c28f5c', 0.11), ball(0.12, '#6aa0c8', 0.28, -0.1), ball(0.12, '#f28fa5', 0.3, 0.1));
    } else if (defId === 'clock') {
      g.add(box(0.5, 0.6, 0.3, '#9a6b48', 0.3), cyl(0.18, 0.05, '#fffaf0', 0.36, 0, 0.16).rotateX(Math.PI / 2));
    } else if (defId === 'soup') {
      g.add(solid(new THREE.CylinderGeometry(0.24, 0.2, 0.3, 14), '#e08a3c', [0, 0.15, 0]), solid(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 14), '#f2d3a0', [0, 0.33, 0]));
    } else if (defId === 'love_letter') {
      g.add(box(0.46, 0.06, 0.32, '#ffe3ec', 0.05), solid(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 0.5, 1), '#d9506a', [0, 0.1, 0]));
    } else if (defId === 'secret_gift') {
      g.add(box(0.42, 0.36, 0.42, '#4a4a7a', 0.18), box(0.44, 0.38, 0.08, '#ffd166', 0.19), box(0.08, 0.38, 0.44, '#ffd166', 0.19));
    } else if (defId === 'telescope') {
      g.add(solid(new THREE.CylinderGeometry(0.16, 0.24, 1.8, 14).rotateZ(Math.PI / 2), '#c9a06a', [0, 0.35, 0]), box(1.2, 0.12, 0.5, '#6b4a3a', 0.08));
    } else if (defId === 'cinnamon_buns') {
      g.add(box(0.56, 0.06, 0.4, '#9a6b48', 0.03), ball(0.12, '#d99a5a', 0.14, -0.14), ball(0.12, '#d99a5a', 0.14, 0.12), ball(0.12, '#c98a4a', 0.14, 0, 0.1));
    } else if (defId === 'sauna_whisk') {
      g.add(solid(new THREE.ConeGeometry(0.22, 0.5, 8).rotateZ(Math.PI / 2), '#6aa84f', [0.1, 0.18, 0]), box(0.3, 0.06, 0.06, '#9a6b48', 0.18, -0.3));
    } else if (defId === 'ski_wax') {
      g.add(box(0.36, 0.2, 0.24, '#6fa8dc', 0.1), box(0.38, 0.05, 0.26, '#ffffff', 0.21));
    } else if (defId === 'lantern_oil') {
      g.add(cyl(0.16, 0.42, '#e0b040', 0.21), cyl(0.05, 0.12, '#4a4a5a', 0.48));
    } else if (defId === 'fish_crate') {
      g.add(box(0.8, 0.4, 0.55, '#b08b62', 0.2), solid(new THREE.SphereGeometry(0.16, 8, 6).scale(1.8, 0.6, 0.8), '#8fb0c8', [0, 0.44, 0]));
    } else if (defId === 'sofa') {
      g.add(box(1.9, 0.4, 0.8, '#9b6b8e', 0.3), box(1.9, 0.5, 0.2, '#84587a', 0.7).translateZ(-0.3), box(0.2, 0.5, 0.8, '#84587a', 0.55, -0.85), box(0.2, 0.5, 0.8, '#84587a', 0.55, 0.85));
    } else {
      g.add(box(0.5, 0.4, 0.5, '#f7d6e0', 0.2), box(0.52, 0.1, 0.12, '#d9506a', 0.2));
    }
    return g;
  };
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', fog: false });
  const beaconFor = (uid: number) => {
    let b = beacons.get(uid);
    if (!b) { b = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), beaconMat); scene.add(b); beacons.set(uid, b); }
    return b;
  };

  const follow = new FollowCamera();
  follow.zoom = Math.max(0.5, Math.min(6, Number(new URLSearchParams(location.search).get('zoom')) || 1));
  const post = high ? new Post(renderer, scene, follow.camera, style) : null;
  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    follow.resize(window.innerWidth, window.innerHeight);
    post?.resize(window.innerWidth, window.innerHeight);
  }
  const applyStyle = (s: StyleDef) => {
    style = s;
    kit.setStyle(s);
    sky.setStyle(s);
    post?.setStyle(s);
    town.setStyle(s);
    ringMat.color.set('#ffd34d');
  };
  applyStyle(style);
  window.addEventListener('resize', resize);
  resize();

  let time = 0;
  const focus = new THREE.Vector3();
  const todParam = Number(new URLSearchParams(location.search).get('tod'));
  const forcedTod = (import.meta.env.DEV || import.meta.env.VITE_E2E) && todParam > 0 ? Math.min(1, todParam) : null;
  return {
    follow,
    setSeeThrough(on: boolean) { kit.occ.uOn.value = on ? 1 : 0; },
    get style() { return style; },
    onEvent(e: WorldEvent, state: ViewState) {
      if (e.type === 'gull') { const pr = state.parcels.find((q) => q.uid === e.parcelUid); if (pr) dressing.gull(pr.pos); }
    },
    setStyle(id: string) { applyStyle(styleById(id)); },
    /** The local courier's quest marks and spots to visit (ui/quests.ts questView). */
    setQuests(v: { marks: Map<string, QuestMark>; spots: VisitSpot[]; story: Set<string> }) { questMarks = v.marks; questStory = v.story; visitSpots = v.spots; },
    /** `positions` is aligned with `state.players`. */
    draw(positions: readonly Vec3[], state: ViewState, dt: number, localId = 0) {
      time += dt;

      const present = new Set<number>();
      state.players.forEach((p, i) => {
        const pos = positions[i] ?? p.pos;
        present.add(p.id);
        const c = characterFor(p.id, p.look ?? {});
        c.group.visible = true;
        c.update(p, pos, dt);
        const sled = sledFor(p.id, p.look);
        sled.visible = p.mode === 'sledding';
        if (sled.visible) { sled.position.set(pos.x, pos.y - 0.86, pos.z); sled.rotation.y = c.group.rotation.y; }
        const trail = trailFor(p.id);
        trail.visible = p.mode === 'dashing';
        if (trail.visible) { trail.position.set(pos.x - Math.sin(p.facing) * 1.3, pos.y, pos.z - Math.cos(p.facing) * 1.3); trail.rotation.y = p.facing; }
        if (p.id === localId) {
          const duo = state.parcels.some((q) => !q.delivered && (q.holder === localId || q.holder2 === localId) && isDuo(q.defId));
          follow.update(pos, p.mode === 'gliding' || duo, dt);
        }
      });
      const me = state.players.findIndex((p) => p.id === localId);
      const mp = positions[me] ?? state.players[me]?.pos;
      if (mp) focus.set(mp.x, mp.y, mp.z);
      const glow = sky.update(forcedTod ?? dayFraction(state.tick, state.day.dayLength), focus, follow.camera, dt);
      kit.setGlow(glow);
      kit.occ.uCam.value.copy(follow.camera.position);
      kit.occ.uPlayer.value.set(focus.x, focus.y + 0.3, focus.z);
      town.update(dt, focus, glow, style, state.plan ? state.tick / TICK_RATE : undefined);
      dressing.setPlan(state.plan, sky);
      dressing.update(dt, time, focus);
      for (const v of petViews.values()) v.group.visible = false;
      sniff.visible = false;
      for (const pet of state.pets ?? []) {
        const v = petFor(pet.owner, pet.kind);
        v.group.visible = true;
        const hop = pet.moving ? Math.abs(Math.sin(time * (pet.kind === 'goat' ? 9 : 12))) * 0.12 : 0;
        v.group.position.set(pet.pos.x, pet.pos.y + hop, pet.pos.z);
        let d = pet.facing - v.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        v.yaw += d * Math.min(1, dt * 10);
        v.group.rotation.y = v.yaw;
        if (pet.kind === 'corgi' && pet.owner === localId) {
          const q = state.parcels.find((x) => x.pet && !x.delivered && x.petOf === pet.owner);
          const npc = q ? npcs.find((n) => n.def.id === q.recipientId) : undefined;
          if (npc) {
            const at = npc.pose ?? { x: npc.def.pos[0], y: npc.def.pos[1], z: npc.def.pos[2] };
            const a = Math.atan2(at.x - pet.pos.x, at.z - pet.pos.z);
            sniff.visible = Math.hypot(at.x - pet.pos.x, at.z - pet.pos.z) > 3;
            sniff.position.set(pet.pos.x + Math.sin(a) * 1.1, pet.pos.y + 0.08, pet.pos.z + Math.cos(a) * 1.1);
            sniff.rotation.set(0, a, 0);
            (sniff.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(time * 5);
          }
        }
      }
      const restored = state.plan?.restored ?? [];
      for (const [id, c] of characters) if (!present.has(id)) c.group.visible = false;
      for (const [id, t] of trails) if (!present.has(id)) t.visible = false;
      const meP = state.players.find((p) => p.id === localId);
      const gossip = Boolean(state.plan?.drafts) && (meP ? perksFor([...state.shared, ...meP.stamps], meP.rank).gossip >= 1 : false);
      // Name tags: who you are carrying for (always), who has parcels to hand over, Gossip's waiting list, and
      // everyone's name up close.
      // (A riddle parcel's recipient stays a riddle until someone in town says who it is.)
      const carrying = new Set(state.parcels.filter((q) => !q.delivered && (q.holder === localId || q.holder2 === localId || ((q.pet || q.bag) && keeperOf(q) === localId)) &&
        !parcelRiddle(state.plan?.parcels[q.uid]?.quest, state.quests)).map((q) => q.recipientId));
      const sending = new Map<string, number>();
      const sentFrom = new Map<string, { x: number; z: number }>();
      for (const q of state.parcels) {
        const from = q.withSender && !q.delivered && q.holder === null ? state.plan?.parcels[q.uid]?.senderId : undefined;
        if (from) { sending.set(from, (sending.get(from) ?? 0) + 1); sentFrom.set(from, q.pos); }
      }
      const waiting = new Set(gossip ? state.parcels.filter((q) => !q.delivered).map((q) => q.recipientId) : []);
      labels.begin();
      const tagBob = Math.sin(time * 3) * 0.06;
      // Townsfolk go about their day (M11): where they are is a pure function of the sim clock.
      const secs = state.tick / TICK_RATE;
      const schedule = state.plan?.schedule;
      const talkingTo = new Map<string, { x: number; z: number; local: boolean }>();
      state.players.forEach((p, i) => {
        if (!p.scene?.talk) return;
        const pos = positions[i] ?? p.pos;
        talkingTo.set(p.scene.npcId, { x: pos.x, z: pos.z, local: p.id === localId });
      });
      for (const n of npcs) n.pose = npcAt(level, n.def.id, secs, schedule, state.day.dayLength);
      // Pairs chatting together: a line each, taking turns (render only).
      const chatLine = new Map<string, string>();
      const listening = new Set<string>();
      for (const pc of pairChats) {
        const a = npcs.find((n) => n.def.id === pc.a)?.pose, b = npcs.find((n) => n.def.id === pc.b)?.pose;
        if (!schedule || !a || !b || a.walking || b.walking || Math.hypot(a.x - b.x, a.z - b.z) > 3.5) continue;
        const k = Math.floor(secs / 3.4) % (pc.lines.length + 2);
        const line = pc.lines[k];
        if (line) { chatLine.set(line[0] === 'a' ? pc.a : pc.b, line[1]); listening.add(line[0] === 'a' ? pc.b : pc.a); }
      }
      for (const n of npcs) {
        const def = getNpcDef(n.def.id);
        n.character.group.visible = isAvailable(def, restored);
        if (!n.character.group.visible) continue;
        const pose = n.pose!;
        const at = { x: pose.x, y: pose.y, z: pose.z };
        const listener = talkingTo.get(def.id);
        let want = pose.yaw;
        if (listener) want = Math.atan2(listener.x - at.x, listener.z - at.z);
        else if (!pose.walking && chatLine.size) {
          const pc = pairChats.find((q) => (q.a === def.id || q.b === def.id) && (chatLine.has(q.a) || chatLine.has(q.b)));
          const other = pc ? npcs.find((m) => m.def.id === (pc.a === def.id ? pc.b : pc.a))?.pose : undefined;
          if (other) want = Math.atan2(other.x - at.x, other.z - at.z);
        }
        let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        n.yaw += dy * Math.min(1, dt * (pose.walking ? 10 : 5));
        if (pose.walking) n.character.placeWalking(at, n.yaw, NPC_WALK_SPEED * 2.6, dt);
        else n.character.placeIdle(at, n.yaw, dt);
        if (!state.plan) continue;
        const d = Math.hypot(at.x - focus.x, at.z - focus.z);
        const top = { x: at.x, y: at.y + n.head, z: at.z };
        const k = sending.get(def.id) ?? 0;
        const doing = schedule ? describeStop(pose.stop, pose.walking) : '';
        if (listener?.local) continue; // the dialogue panel says it all
        const mark = questMarks.get(def.id);
        if (carrying.has(def.id)) labels.show(def.id, top, `✉ ${def.name}`, doing ? `deliver here · ${doing}` : 'deliver here', 'to', tagBob);
        else if (mark && d < (mark === '?' ? 70 : 40)) labels.show(def.id, top, `${mark} ${def.name}`, mark === '?' ? 'bring it back here' : questStory.has(def.id) ? 'has something to ask you' : 'has a favour to ask', 'quest', tagBob);
        else if (chatLine.has(def.id) && d < 22) labels.show(def.id, top, chatLine.get(def.id)!, def.name, 'speech');
        else if (listening.has(def.id) && d < 22) continue; // their friend has the floor (tags would overlap)
        else if (k > 0 && d < 45) {
          // Out and about: the parcel waits on their counter at home.
          const q = sentFrom.get(def.id)!;
          const away = Math.hypot(q.x - at.x, q.z - at.z) > HANDOVER_RADIUS;
          labels.show(def.id, top, def.name, away ? `left ${k === 1 ? 'a parcel' : `${k} parcels`} out at home` : `has ${k === 1 ? 'a parcel' : `${k} parcels`} to send`, 'from');
        }
        else if (listener && d < 40) labels.show(def.id, top, '…', 'chatting', 'speech');
        else if (waiting.has(def.id) && d < 70) labels.show(def.id, top, def.name, doing ? `waiting for mail · ${doing}` : 'waiting for mail', 'wait');
        else if (d < 14) labels.show(def.id, top, def.name, doing || def.title, 'plain');
      }
      // Spots to visit for a quest: hidden once reached; a little tag from afar so they can be found.
      const wanted = new Set(visitSpots.map((sp) => sp.key));
      for (const [k, o] of spotViews) if (!wanted.has(k)) o.visible = false;
      for (const sp of visitSpots) {
        const o = spotFor(sp);
        o.visible = true;
        const bob = sp.item === 'letterbox' ? 0 : 0.12 + Math.sin(time * 2.4 + sp.pos[0]) * 0.08;
        o.position.y = sp.pos[1] + bob;
        if (sp.item !== 'letterbox') o.rotation.y = time * 0.8;
        const d = Math.hypot(sp.pos[0] - focus.x, sp.pos[2] - focus.z);
        if (d < 45 && d > 2) labels.show(`spot-${sp.key}`, { x: sp.pos[0], y: sp.pos[1] + 1.7, z: sp.pos[2] }, VISIT_ICONS[sp.item], '', 'quest');
      }
      // Shop counters (M13): a sign over each; the pet shop opens with Old Town.
      if (state.plan?.drafts) {
        const open = state.plan.open ?? [];
        for (const sh of shopDefs) {
          const d = Math.hypot(sh.counter[0] - focus.x, sh.counter[2] - focus.z);
          if (d > 32 || !open.includes(districtAt(sh.counter[0], sh.counter[2]))) continue;
          labels.show(`shop-${sh.id}`, { x: sh.counter[0], y: sh.counter[1] + 3.1, z: sh.counter[2] }, `${sh.icon} ${sh.name}`, d < 8 ? 'Interact at the counter to shop' : '', 'from');
        }
      }
      // Closed districts: the sign on each path in says how to open it.
      if (state.plan) {
        const open = state.plan.open ?? [];
        for (const dd of level.districts) {
          if (open.includes(dd.id)) continue;
          dd.gates.forEach(([x, y, z, rot], gi) => {
            const sx = x + (rot ? 0 : 2.2), sz = z + (rot ? 2.2 : 0);
            if (Math.hypot(sx - focus.x, sz - focus.z) > 18) return;
            labels.show(`gate-${dd.id}-${gi}`, { x: sx, y: y + 2.4, z: sz }, `🔒 ${dd.name}`, gateRule(dd.rank), 'wait');
          });
        }
      }
      // Passers-by greet a courier who walks close.
      if (state.plan && state.day.phase === 'playing') {
        for (let i = 0; i < crowdDefs.length; i++) {
          const c = crowdAt(i, secs);
          if (Math.hypot(c.x - focus.x, c.z - focus.z) > 2.6 || Math.abs(focus.y) > 2.5) continue;
          const g = greetings[(i * 7 + Math.floor(secs / 40)) % greetings.length] ?? '';
          labels.show(`crowd-${i}`, { x: c.x, y: 2.05, z: c.z }, g, '', 'speech');
        }
      }
      if (state.players.length > 1) {
        state.players.forEach((p, i) => {
          if (p.id === localId) return;
          const pos = positions[i] ?? p.pos;
          labels.show(`player-${p.id}`, { x: pos.x, y: pos.y + 1.35, z: pos.z }, p.name, '', 'player');
        });
      }
      labels.end();
      state.players.forEach((p, i) => {
        const r = ringFor(p.id);
        r.visible = p.boosting;
        const pos = positions[i] ?? p.pos;
        r.position.set(pos.x, pos.y - 0.85, pos.z);
      });

      const bob = Math.sin(time * 3) * 0.08;
      for (const pr of state.parcels) {
        let mesh = parcelMeshes.get(pr.uid);
        if (!mesh) { mesh = makeParcel(pr.defId); parcelMeshes.set(pr.uid, mesh); scene.add(mesh); }
        mesh.visible = !pr.delivered;
        const a = pr.holder === null ? undefined : state.players.find((p) => p.id === pr.holder);
        const b = pr.holder2 === null ? undefined : state.players.find((p) => p.id === pr.holder2);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.setScalar(1);
        if (a && b) {
          const ca = characterFor(a.id).group.position, cb = characterFor(b.id).group.position;
          mesh.position.set((ca.x + cb.x) / 2, (ca.y + cb.y) / 2 - 0.85, (ca.z + cb.z) / 2);
          mesh.rotation.y = Math.atan2(-(cb.z - ca.z), cb.x - ca.x);
          // Mismatched walking makes it wobble.
          const wob = Math.min(1, Math.hypot(a.vel.x - b.vel.x, a.vel.z - b.vel.z) / 6);
          mesh.rotation.z = Math.sin(time * 14) * 0.12 * wob;
        } else if (pr.pet && petViews.get(keeperOf(pr))?.group.visible) {
          const g = petViews.get(keeperOf(pr))!;
          // Stacked on its back (the corgi carries two), in its beak for the pelican, on a little sledge for the goat.
          const k = state.parcels.filter((x) => x.pet && !x.delivered && keeperOf(x) === keeperOf(pr) && x.uid < pr.uid).length;
          const duo = isDuo(pr.defId);
          mesh.position.set(g.group.position.x, g.group.position.y + (duo ? 0.35 : g.kind === 'pelican' ? 0.75 : 0.62 + k * 0.32), g.group.position.z);
          if (duo) { mesh.position.x -= Math.sin(g.yaw) * 1.1; mesh.position.z -= Math.cos(g.yaw) * 1.1; mesh.rotation.y = g.yaw; }
          mesh.scale.setScalar(duo ? 0.7 : 0.6);
        } else if (pr.bag) {
          const owner = state.players.find((p) => p.id === keeperOf(pr));
          if (owner) {
            const c = characterFor(owner.id).group.position;
            mesh.position.set(c.x - Math.sin(owner.facing) * 0.32, c.y - 0.35, c.z - Math.cos(owner.facing) * 0.32);
            mesh.rotation.y = owner.facing;
          }
          mesh.scale.setScalar(0.5);
        } else if ((a ?? b) && pr.cart) {
          // Pushed on the hand cart in front of the courier.
          const holder = (a ?? b)!;
          const c = characterFor(holder.id).group.position;
          const cart = cartFor(pr.uid);
          cart.visible = true;
          cart.position.set(c.x + Math.sin(holder.facing) * 1.25, c.y - 0.86, c.z + Math.cos(holder.facing) * 1.25);
          cart.rotation.y = holder.facing;
          mesh.position.set(cart.position.x, cart.position.y + 0.5, cart.position.z);
          mesh.rotation.y = holder.facing + Math.PI / 2;
          mesh.scale.setScalar(0.75);
        } else if (a ?? b) {
          const holder = (a ?? b)!;
          const c = characterFor(holder.id).group.position;
          mesh.position.set(c.x + Math.sin(holder.facing) * 0.5, c.y - 0.75, c.z + Math.cos(holder.facing) * 0.5);
          mesh.rotation.y = holder.facing;
        } else {
          mesh.position.set(pr.pos.x, pr.pos.y, pr.pos.z);
          if (pr.flying) { mesh.rotation.x = time * 9; mesh.position.y += 0.2; }
        }
        const cart = carts.get(pr.uid);
        if (cart && !(pr.cart && !pr.delivered)) cart.visible = false;
        const beacon = beaconFor(pr.uid);
        beacon.visible = false;
        beacon.rotation.y = time * 2;
        const heldByLocal = pr.holder === localId || pr.holder2 === localId;
        if (!pr.delivered && pr.holder === null && pr.holder2 === null && !pr.flying && !pr.pet && !pr.bag) {
          beacon.visible = true;
          beacon.position.set(pr.pos.x, pr.pos.y + (isDuo(pr.defId) ? 1.6 : 1.1) + bob, pr.pos.z);
        } else if (!pr.delivered && (heldByLocal || ((pr.pet || pr.bag) && keeperOf(pr) === localId))) {
          const npc = npcs.find((n) => n.def.id === pr.recipientId);
          if (npc) {
            beacon.visible = true;
            const at = npc.pose ?? { x: npc.def.pos[0], y: npc.def.pos[1], z: npc.def.pos[2] };
            beacon.position.set(at.x, at.y + npc.head + 1.0 + bob, at.z);
          }
        }
      }
      if (post) post.render(time); else renderer.render(scene, follow.camera);
    },
  };
}

/** Whose pet or satchel a parcel is in (older plans: the solo courier's). */
const keeperOf = (q: { petOf?: number }): number => q.petOf ?? 0;

type PartFn = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => THREE.Mesh;
const parts = (kit: Kit, g: THREE.Group): PartFn => (geo, hex, x, y, z) => {
  const m = new THREE.Mesh(geo, kit.variant(hex));
  m.position.set(x, y, z);
  m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.8)));
  g.add(m);
  return m;
};

/** The corgi: long, low, big ears, built from primitives. */
const VISIT_ICONS: Record<VisitItem, string> = { letterbox: '📮', flower: '🌼', shell: '🐚', feather: '🪶', herb: '🌿' };

/** A quest's spot to visit: a red letterbox on a post, or a flower, shell, feather or sprig to pick up. */
function makeVisitItem(kit: Kit, item: VisitItem): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, hex: string, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.8)));
    g.add(m);
    return m;
  };
  if (item === 'letterbox') {
    add(new THREE.BoxGeometry(0.12, 0.9, 0.12), '#5a4a3a', 0, 0.45, 0);
    add(new THREE.BoxGeometry(0.5, 0.42, 0.36), '#d9343f', 0, 1.1, 0);
    add(new THREE.BoxGeometry(0.3, 0.04, 0.02), '#2a2a2a', 0, 1.2, 0.19);
  } else if (item === 'flower') {
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 5), '#4f8f3f', 0, 0.25, 0);
    add(new THREE.SphereGeometry(0.16, 8, 6).scale(1, 0.45, 1), '#6f8fe8', 0, 0.52, 0);
    add(new THREE.SphereGeometry(0.07, 6, 5), '#ffd166', 0, 0.58, 0);
  } else if (item === 'shell') {
    add(new THREE.ConeGeometry(0.2, 0.22, 7).rotateX(-Math.PI / 2.6), '#f2c6b8', 0, 0.12, 0);
  } else if (item === 'feather') {
    add(new THREE.SphereGeometry(0.2, 6, 4).scale(0.25, 0.06, 1), '#f4f4f0', 0, 0.12, 0);
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 4).rotateX(Math.PI / 2), '#b8b0a0', 0, 0.12, 0);
  } else {
    add(new THREE.ConeGeometry(0.16, 0.36, 5), '#5f9f4f', 0, 0.18, 0);
  }
  // A soft ring on the ground so it stands out from the scenery.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.6, depthWrite: false }));
  ring.position.y = 0.03;
  g.add(ring);
  return g;
}

function makeCorgi(kit: Kit): THREE.Group {
  const g = new THREE.Group();
  const part = parts(kit, g);
  const fur = '#d98a3d', light = '#fff6e6';
  part(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10).rotateX(Math.PI / 2), fur, 0, 0.3, 0);
  part(new THREE.SphereGeometry(0.15, 10, 8).scale(1, 0.7, 1.2), light, 0, 0.25, 0.05);
  part(new THREE.SphereGeometry(0.16, 12, 8), fur, 0, 0.45, 0.34);
  part(new THREE.SphereGeometry(0.08, 8, 6).scale(1, 0.8, 1.3), light, 0, 0.41, 0.48);
  part(new THREE.SphereGeometry(0.03, 6, 4), '#2a1d1a', 0, 0.43, 0.58);
  for (const sx of [-1, 1]) {
    part(new THREE.ConeGeometry(0.07, 0.18, 4), fur, sx * 0.09, 0.62, 0.32);
    part(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 6), light, sx * 0.09, 0.08, 0.2);
    part(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 6), light, sx * 0.09, 0.08, -0.2);
  }
  part(new THREE.SphereGeometry(0.06, 8, 6), light, 0, 0.36, -0.36);
  return g;
}

/** The pelican: white body, big orange bill, built from primitives. */
function makePelican(kit: Kit): THREE.Group {
  const g = new THREE.Group();
  const part = parts(kit, g);
  part(new THREE.SphereGeometry(0.24, 12, 8).scale(0.85, 0.9, 1.25), '#f4f1ea', 0, 0.45, 0);
  const neck = part(new THREE.CylinderGeometry(0.06, 0.08, 0.32, 8), '#f4f1ea', 0, 0.75, 0.16);
  neck.rotation.x = 0.3;
  part(new THREE.SphereGeometry(0.11, 10, 8), '#f4f1ea', 0, 0.92, 0.22);
  const bill = part(new THREE.ConeGeometry(0.07, 0.42, 6).rotateX(Math.PI / 2), '#f2a33a', 0, 0.86, 0.46);
  bill.scale.set(1, 0.6, 1);
  part(new THREE.SphereGeometry(0.07, 8, 6).scale(0.9, 1, 1.6), '#f6c56a', 0, 0.78, 0.4);
  for (const sx of [-1, 1]) {
    part(new THREE.SphereGeometry(0.16, 8, 6).scale(0.3, 0.7, 1.2), '#cfd4d8', sx * 0.2, 0.48, -0.02);
    part(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 6), '#f2a33a', sx * 0.08, 0.12, 0);
    part(new THREE.SphereGeometry(0.02, 6, 4), '#2a1d1a', sx * 0.07, 0.95, 0.3);
  }
  return g;
}

/** The goat: shaggy white, short horns, a beard, built from primitives. */
function makeGoat(kit: Kit): THREE.Group {
  const g = new THREE.Group();
  const part = parts(kit, g);
  const coat = '#efe8dc', dark = '#6b5a4a';
  part(new THREE.CapsuleGeometry(0.22, 0.42, 4, 10).rotateX(Math.PI / 2), coat, 0, 0.55, 0);
  const neck = part(new THREE.CylinderGeometry(0.09, 0.11, 0.3, 8), coat, 0, 0.78, 0.3);
  neck.rotation.x = 0.5;
  part(new THREE.SphereGeometry(0.14, 10, 8).scale(0.9, 0.9, 1.2), coat, 0, 0.92, 0.42);
  part(new THREE.ConeGeometry(0.04, 0.14, 6), coat, 0, 0.74, 0.5);
  for (const sx of [-1, 1]) {
    const horn = part(new THREE.ConeGeometry(0.03, 0.18, 6), dark, sx * 0.06, 1.08, 0.38);
    horn.rotation.x = -0.5;
    part(new THREE.SphereGeometry(0.05, 6, 4).scale(1.6, 0.5, 0.8), coat, sx * 0.15, 0.96, 0.38);
    part(new THREE.CylinderGeometry(0.045, 0.04, 0.36, 6), coat, sx * 0.12, 0.18, 0.24);
    part(new THREE.CylinderGeometry(0.045, 0.04, 0.36, 6), coat, sx * 0.12, 0.18, -0.24);
    part(new THREE.SphereGeometry(0.02, 6, 4), '#2a1d1a', sx * 0.07, 0.96, 0.54);
  }
  part(new THREE.SphereGeometry(0.06, 8, 6), coat, 0, 0.66, -0.36);
  return g;
}

/** The harbour cat, built from primitives. */
function makeCat(kit: Kit): THREE.Group {
  const g = new THREE.Group();
  const fur = '#e8a05a', light = '#fff1dc';
  const part = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.8)));
    g.add(m);
    return m;
  };
  part(new THREE.SphereGeometry(0.22, 12, 8).scale(0.8, 0.75, 1.3), fur, 0, 0.26, 0);
  part(new THREE.SphereGeometry(0.17, 12, 8), fur, 0, 0.45, 0.26);
  part(new THREE.SphereGeometry(0.08, 8, 6), light, 0, 0.41, 0.4);
  for (const sx of [-1, 1]) {
    part(new THREE.ConeGeometry(0.06, 0.12, 4), fur, sx * 0.09, 0.62, 0.24);
    part(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 6), light, sx * 0.08, 0.09, 0.15);
    part(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 6), light, sx * 0.08, 0.09, -0.15);
  }
  const tail = part(new THREE.CylinderGeometry(0.035, 0.03, 0.42, 6), fur, 0, 0.42, -0.32);
  tail.rotation.x = -0.6;
  return g;
}

/** A wooden hand cart (two wheels, a handle). Feet-level origin, facing +z. */
function makeCart(kit: Kit): THREE.Group {
  const g = new THREE.Group();
  const part = (geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.8)));
    g.add(m);
    return m;
  };
  part(new THREE.BoxGeometry(1.1, 0.1, 1.3), '#b08b62', 0, 0.45, 0);
  for (const sx of [-1, 1]) {
    part(new THREE.BoxGeometry(0.06, 0.25, 1.3), '#9a6b48', sx * 0.55, 0.6, 0);
    const w = part(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 14).rotateZ(Math.PI / 2), '#6b4a3a', sx * 0.62, 0.3, 0.1);
    void w;
    part(new THREE.BoxGeometry(0.06, 0.06, 0.7), '#9a6b48', sx * 0.35, 0.7, -0.95);
  }
  part(new THREE.BoxGeometry(0.76, 0.06, 0.06), '#9a6b48', 0, 0.7, -1.3);
  return g;
}
