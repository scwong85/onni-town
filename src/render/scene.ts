import { chainPoints, taskDef } from '../sim/tasks';
import * as THREE from 'three';
import { isDuo, isHeavy } from '../sim/carry';
import { renderParcelStrips } from './parcelshots';
import { createTurntable } from './turntable';
import { createMoveStage } from './movestage';
import type { MovePress } from './movetrack';
import { createPetStage } from './petstage';
import { createHomeRoom, type RoomSlot } from './homeroom';
import { createInterior } from './interior';
import { bondHas } from '../sim/home';
import { renderPortraits } from './portraits';
import { getCosmetic, getNpcDef, getParcelDef, isAvailable, type Look } from '../sim/content';
import { puffsOf } from '../sim/parcels';
import { perksFor } from '../sim/stamps';
import { openStops, braced, HANDOVER_RADIUS, letterboxOf, stackedBy, SWAY, perksOf, throwAim, throwRule, throwVelocity, type WorldEvent } from '../sim/world';
import { THROW } from '../sim/flight';
import { createDressing } from './dressing';
import { createFinds } from './finds';
import { createHooks } from './hooks';
import { createTownLife } from './townlife';
import { dayFraction, isGoldenHour } from '../sim/day';
import { TICK_RATE } from '../sim/constants';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import { level } from '../sim/level';

/** Where each stop goes, in words. */
const STOP_NAMES: Record<string, string> = { town: 'town', harbour: 'the Harbour', oldtown: 'Old Town', hill: 'the Hill', island: 'the Island', fogpoint: 'Fog Point', skerries: 'the Skerries', fell: 'the lower street', fell_high: 'the high tea garden' };
import { crowdAt, crowdLive } from '../sim/crowd';
import { crowdDayOf } from '../sim/dayplan';
import { greetings, pairChats, talkAt } from '../sim/dialogue';
import { describeStop, npcAt, NPC_WALK_SPEED, type NpcPose } from '../sim/routines';
import type { Vec3 } from '../sim/types';
import type { ViewState } from '../sim/view';
import type { Assets } from './assets';
import { closeShot, eyeOf, FollowCamera, LENS, talkShot } from './camera';
import { makeStageProp } from './stageprops';
import { actorPose, isProp, type Actor, type Mood, type View } from '../sim/stage';
import { Character, type Outfit } from './character';
import { Kit } from './kit';
import { Post } from './post';
import { createSky } from './sky';
import { styleById, type StyleDef } from './styles';
import { buildTown } from './town';
import { createDecor } from './decor';
import { RegionStreamer } from './regions';
import { Labels } from './labels';
import { LABEL_NEAR, LABEL_RANK } from './labelpick';
import { BalanceMeter } from './meter';
import { parcelBuilder } from './parcels';
import { createHandoffFx } from './reactions';
import { reactionFor, type ReactionPose } from '../ui/reactions';
import { courierDefs } from '../sim/round';
import { PetView } from './pets';
import { animalDef } from '../sim/animals';
import { createLichen } from './lichen';
import { activityOf, WANDER, type Activity } from './activity';
import { RANK_COST, RANK_NAMES } from '../save/save';
import { getPetDef, parcelDefs, shopDefs, type PetKind } from '../sim/content';
import { districtAt } from '../sim/level';
import type { VisitItem } from '../sim/quests';
import { riddleFor } from '../ui/quests';
import { findsLying } from '../sim/finds';
import type { QuestMark, VisitSpot } from '../ui/quests';

/** What opens a closed district, for the sign at its gate. */
export const gateRule = (rank: number): string =>
  `opens at rank ${rank} · ${RANK_NAMES[rank] ?? ''} (${RANK_COST[rank] ?? '?'} Warmth + evening test)`;

const hashStr = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
export const PLAYER_COLORS = ['#f2a65a', '#6fa8dc', '#93c47d', '#c27ba0'];
const PLAYER_SCARVES = ['#d9506a', '#fff1dc', '#d9506a', '#fff1dc'];
const npcOutfit = (id: string): Outfit => {
  const look = getNpcDef(id).look;
  return {
    coat: look.coat, hair: look.hair, skin: look.skin, scarf: look.scarf ?? '#fff1dc', trim: '#fff6e6', hat: look.hat, extras: look.extras, height: look.height, build: look.build,
    face: look.face as Outfit['face'], hairStyle: look.hairStyle as Outfit['hairStyle'], figure: look.figure, skirt: look.skirt,
  };
};

/** A courier's outfit: their player colour (or, in a round, the courier played: M18), with cosmetics on top. */
const lookOutfit = (id: number, look: Look | undefined, courier?: string): Outfit => {
  const o: Outfit = { coat: PLAYER_COLORS[id % PLAYER_COLORS.length], scarf: PLAYER_SCARVES[id % PLAYER_SCARVES.length] };
  const def = courier ? courierDefs.find((c) => c.id === courier) : undefined;
  if (def) {
    const l = def.look;
    Object.assign(o, {
      coat: l.coat, trim: l.trim, scarf: l.scarf, hair: l.hair, skin: l.skin, hat: l.hat, extras: l.extras, build: l.build, height: l.height,
      hairStyle: l.hairStyle as Outfit['hairStyle'], figure: l.figure, skirt: l.skirt, props: l.props, noBag: l.noBag, courier: def.id as Outfit['courier'],
      face: l.face as Outfit['face'], seed: id,
    });
  }
  const coat = getCosmetic(look?.outfit), hat = getCosmetic(look?.hat), bag = getCosmetic(look?.satchel), umb = getCosmetic(look?.umbrella);
  if (coat) { o.coat = coat.colors[0]; o.trim = coat.colors[1]; }
  if (hat) o.hat = { id: hat.model ?? hat.id, colors: hat.colors };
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
  /** Phones and tablets: streamed regions load closer and unload sooner. */
  mobile?: boolean;
}

/** Reads view state only; never mutates the sim. */
/** M29 step 4: a soft round puff for the steam over hot mail (made once). */
let wispTex: THREE.Texture | null = null;
function wispTexture(): THREE.Texture {
  if (wispTex) return wispTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (wispTex = new THREE.CanvasTexture(c));
}

/** The face for each way of holding a parcel just delivered (render/reactions.ts). */
const HELD_MOOD: Record<ReactionPose, Mood> = { lift: 'happy', hug: 'warm', cradle: 'warm', blow: 'warm', shiver: 'wince', recoil: 'shocked', play: 'happy', peek: 'thinking' };

export function createRenderer(container: HTMLElement, opts: RendererOptions) {
  const high = opts.quality === 'high';
  const renderer = new THREE.WebGLRenderer({ antialias: !high, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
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
  const streamer = new RegionStreamer(scene, kit, opts.assets, { shadows: high, mobile: opts.mobile });
  const decor = createDecor(scene, kit, opts.assets, { shadows: high });
  // Sea fog: the day's weather sets a base (dressing.ts); Fog Point lives up to its name on top of that.
  let baseFog = 1, regionFog = 1;
  const fogSky = { setFogScale(k: number) { baseFog = k; } };

  const characters = new Map<number, Character>();
  const characterKeys = new Map<number, string>();
  /** A courier's character, rebuilt when their cosmetics change. */
  const characterFor = (id: number, look?: Look, courier?: string) => {
    let c = characters.get(id);
    const k = `${lookKey(look)}|${courier ?? ''}`;
    if (c && look !== undefined && characterKeys.get(id) !== k) { scene.remove(c.group); c = undefined; }
    if (!c) {
      c = new Character(kit, opts.assets, lookOutfit(id, look, courier));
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
    return {
      def: n, character: c, yaw: n.yaw ?? 0, head: 2.2 * (getNpcDef(n.id).look.height ?? 1), pose: undefined as ReturnType<typeof npcAt> | undefined,
      // Pottering about in front of their spot (render only): where they are now, relative to it.
      off: { x: 0, z: 0 }, seed: n.id.length * 7 + n.id.charCodeAt(0),
      /** Stopped mid-walk for a chat (render only): where they stand, then hurry back to their route from. */
      hold: null as { x: number; y: number; z: number } | null, last: null as { x: number; y: number; z: number } | null,
    };
  });
  // M22 (Ronja's post slot): a letterbox on a post beside each townsperson's home spot. (Not in films: they'd stand in front of faces.)
  const letterboxes: THREE.Object3D[] = [];
  {
    const spots = level.npcs.map((n) => ({ at: letterboxOf(level, n.id)!, yaw: n.yaw ?? 0 })).filter((q) => q.at);
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1, 0.08), new THREE.MeshLambertMaterial({ color: '#6b4a32' }), spots.length);
    const box = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.26, 0.22), new THREE.MeshLambertMaterial({ color: '#c8463c' }), spots.length);
    const slot = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: '#2a1a14' }), spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    spots.forEach(({ at, yaw }, i) => {
      q.setFromAxisAngle(up, yaw);
      post.setMatrixAt(i, m.compose(new THREE.Vector3(at.x, at.y - 0.6, at.z), q, one));
      box.setMatrixAt(i, m.compose(new THREE.Vector3(at.x, at.y, at.z), q, one));
      const f = new THREE.Vector3(Math.sin(yaw) * 0.115, 0.04, Math.cos(yaw) * 0.115);
      slot.setMatrixAt(i, m.compose(new THREE.Vector3(at.x + f.x, at.y + f.y, at.z + f.z), q, one));
    });
    for (const mesh of [post, box, slot]) { mesh.castShadow = true; scene.add(mesh); letterboxes.push(mesh); }
  }
  const labels = new Labels(scene);
  const meter = new BalanceMeter(scene);
  const strips = new Map<string, THREE.Mesh>();
  const stripGeo = new THREE.CircleGeometry(2, 24);
  const stripMat = new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.55, depthWrite: false });
  const dressing = createDressing(scene, kit, opts.assets);
  const finds = createFinds(scene);
  const hooks = createHooks(scene);
  const townLife = createTownLife(scene, kit);

  // Every courier's pet (M13), with legs, head and tail that move (render/pets.ts).
  const petViews = new Map<number, PetView>();
  /** One view per pet: a courier may bring several (keyed by owner and slot). */
  const petKey = (owner: number, slot = 0) => owner * 8 + slot;
  const petLooks = new Map<number, string>();
  /** M38: one view per wild animal: the animal, a faint ring under it and the part of the ring you have filled. */
  const RING_SEGMENTS = 32;
  /** M41: where the reindeer wants to go. */
  let lichen: THREE.Group | null = null;
  const wildViews = new Map<PetKind, { view: PetView; ring: THREE.Mesh; back: THREE.Mesh }>();
  const wildFor = (kind: PetKind) => {
    let w = wildViews.get(kind);
    if (!w) {
      const coat = getPetDef(kind).variants?.[0]?.colors ?? {};
      const view = new PetView(kit, kind, kind.length * 1.3, coat, '#c9d1db');
      const flat = (color: string, opacity: number) => new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, RING_SEGMENTS).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      const ring = flat('#f5c04a', 0.95), back = flat('#fffaf2', 0.35);
      scene.add(view.group, back, ring);
      w = { view, ring, back };
      wildViews.set(kind, w);
    }
    w.view.group.visible = true; w.ring.visible = true;
    return w;
  };
  /** M39: neighbours in a hand-over: a body, a head and a scarf, with the line they make drawn over the ground. */
  const neighbours: THREE.Group[] = [];
  const chainLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#f5c04a' }));
  chainLine.frustumCulled = false;
  scene.add(chainLine);
  const neighbour = (i: number): THREE.Group => {
    let g = neighbours[i];
    if (!g) {
      g = new THREE.Group();
      const part = (geo: THREE.BufferGeometry, color: string, y: number) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); m.position.y = y; m.castShadow = true; g!.add(m); };
      part(new THREE.CapsuleGeometry(0.3, 0.6, 4, 10), ['#7a9cc6', '#c98f6b', '#8fae7e'][i % 3]!, 0.62);
      part(new THREE.SphereGeometry(0.24, 12, 10), '#f1d3b8', 1.42);
      part(new THREE.TorusGeometry(0.22, 0.07, 6, 14).rotateX(Math.PI / 2), '#c0504d', 1.17);
      scene.add(g);
      neighbours[i] = g;
    }
    return g;
  };
  const showLine = (state: ViewState): void => {
    const def = taskDef(state.task?.id);
    const helpers = def?.kind === 'handover' && state.task!.result === 'open' ? state.task!.helpers : [];
    for (const g of neighbours) g.visible = false;
    helpers.forEach((h, i) => { const g = neighbour(i); g.visible = true; g.position.set(h.x, h.y, h.z); });
    chainLine.visible = def?.kind === 'handover' && state.task!.result === 'open';
    if (chainLine.visible) {
      const y = def!.start![1];
      chainLine.geometry.setFromPoints(chainPoints(def!, helpers).map((q) => new THREE.Vector3(q.x, y + 0.25, q.z)));
    }
  };
  /**
   * Graphics PR 8: the coat comes from a hash of the owner's courier, the owner and the slot (deterministic, no sim
   * change), and the collar is in the owner's courier colour.
   */
  const petFor = (owner: number, slot: number, kind: PetKind, courier = '', chosen?: string) => {
    const key = petKey(owner, slot), look = `${kind}|${courier}|${chosen ?? ''}`;
    let v = petViews.get(key);
    if (v && petLooks.get(key) !== look) { scene.remove(v.group); v = undefined; }
    if (!v) {
      // UX PR 5: the coat the owner chose in the wardrobe (look `coat_<kind>`), else the hash as before.
      const variants = getPetDef(kind).variants ?? [];
      const coat = variants.find((x) => x.name === chosen)?.colors
        ?? (variants.length ? variants[hashStr(`${courier}|${owner}|${slot}|${kind}`) % variants.length]!.colors : {});
      const collar = courierDefs.find((d) => d.id === courier)?.color ?? PLAYER_COLORS[owner % PLAYER_COLORS.length];
      v = new PetView(kit, kind, owner * 3.1 + slot * 1.7, coat, collar);
      scene.add(v.group);
      petViews.set(key, v);
      petLooks.set(key, look);
    }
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
  const upWas = new Map<number, number>();
  const trailFor = (id: number) => {
    let t = trails.get(id);
    if (!t) { t = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 10, 1, true).rotateX(-Math.PI / 2), trailMat); scene.add(t); trails.set(id, t); }
    return t;
  };

  // One mesh per parcel (created lazily from its type), plus a bobbing beacon per parcel for the next objective.
  const parcelMeshes = new Map<number, THREE.Group>();
  const beacons = new Map<number, THREE.Mesh>();
  const makeParcel = parcelBuilder(kit, high);
  // Dev gallery (?gallery=1): every parcel type in a row near the spawn with its name, to check models.
  const gallery = (import.meta.env.DEV || import.meta.env.VITE_E2E) && new URLSearchParams(location.search).has('gallery')
    ? parcelDefs.map((d, i) => {
      const g = makeParcel(d.id);
      g.position.set(-14 + (i % 12) * 2.6, 0, 2 + Math.floor(i / 12) * 4);
      scene.add(g);
      return { id: `gallery:${d.id}`, name: d.name, pos: { x: g.position.x, y: 1.3, z: g.position.z - 0.6 } };
    })
    : [];
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', fog: false });
  const beaconFor = (uid: number) => {
    let b = beacons.get(uid);
    if (!b) { b = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), beaconMat); scene.add(b); beacons.set(uid, b); }
    return b;
  };

  // Round surprises (M17b): a gold glow under special parcels, the lucky postbox, the mailbag's letters.
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const blackMat = new THREE.MeshBasicMaterial({ color: '#1d1d26', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  const silverMat = new THREE.MeshBasicMaterial({ color: '#d8dde6', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const glows = new Map<number, THREE.Mesh>();
  const glowFor = (uid: number) => {
    let g = glows.get(uid);
    if (!g) { g = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.8, 28).rotateX(-Math.PI / 2), glowMat); scene.add(g); glows.set(uid, g); }
    return g;
  };
  // M29 step 6: a glint over each surprise lying in town (a bottle, the gull's parcel, the postbox, the letters): a
  // four-point star that twinkles, kept a readable size on screen from afar, so a find has a place to go to.
  const glintTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,240,1)'); grad.addColorStop(0.25, 'rgba(255,230,140,0.7)'); grad.addColorStop(1, 'rgba(255,210,90,0)');
    g.fillStyle = grad;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 6 : 31; g.lineTo(32 + Math.sin(a) * r, 32 - Math.cos(a) * r); }
    g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glintMat = new THREE.SpriteMaterial({ map: glintTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const glints: THREE.Sprite[] = [];
  const postbox = new THREE.Group();
  {
    const red = new THREE.MeshLambertMaterial({ color: '#d9a22a', emissive: '#6a4a08' });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.1, 16), red);
    body.position.y = 0.55;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), red);
    cap.position.y = 1.1;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#2a2420' }));
    slot.position.set(0, 0.85, 0.31);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.0, 28).rotateX(-Math.PI / 2), glowMat);
    ring.position.y = 0.04;
    postbox.add(body, cap, slot, ring);
    postbox.visible = false;
    scene.add(postbox);
  }
  const letterMat = new THREE.MeshLambertMaterial({ color: '#fffaf0', emissive: '#4a4030' });
  const letters: THREE.Mesh[] = [];
  const letterAt = (i: number) => {
    while (letters.length <= i) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.28), letterMat); scene.add(m); letters.push(m); }
    return letters[i]!;
  };

  // The hand-off (M16): confetti, recipients reacting, a beat of hit-stop and a camera punch-in; render only.
  const fx = createHandoffFx(scene, makeParcel);
  let hitStop = 0;
  let reduceMotion = false;
  /** Who the conversation shot is on, if anyone. */
  let talkWith = '';
  /** Is nothing solid of the town between two points? (Low things don't count: kerbs, steps, benches.) */
  const inView = (a: Vec3, b: Vec3): boolean => {
    for (let k = 0; k <= 12; k++) {
      const t = (k / 12) * 0.85, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      if (level.boxes.some((q) => !q.visual && Math.abs(x - q.pos[0]) < q.size[0] / 2 + 0.2 && Math.abs(y - q.pos[1]) < q.size[1] / 2 + 0.1 && Math.abs(z - q.pos[2]) < q.size[2] / 2 + 0.2)) return false;
    }
    return true;
  };
  // Cut scenes (sim/stage.ts): the things on the stage, and where the camera has got to.
  const stageProps = new Map<string, THREE.Group>();
  let filmShot = -1;
  let chainGlow = false;
  // Kai's aim arc (M18): dots along the throw he is charging, in his colour.
  const ARC_DOTS = 18;
  const arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#2f8fd6', fog: false, transparent: true, opacity: 0.85 }), ARC_DOTS);
  arc.frustumCulled = false;
  arc.visible = false;
  scene.add(arc);
  const arcM = new THREE.Matrix4();
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grd.addColorStop(0, 'rgba(255,230,140,1)'); grd.addColorStop(0.4, 'rgba(255,190,80,0.55)'); grd.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const scarfGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  scarfGlow.visible = false;
  scene.add(scarfGlow);
  const follow = new FollowCamera();
  follow.zoom = Math.max(0.5, Math.min(6, Number(new URLSearchParams(location.search).get('zoom')) || 1));
  const post = high ? new Post(renderer, scene, follow.camera, style) : null;
  // Snow day: the sun, sky and bloom come down a notch so the white ground does not blind.
  kit.onSnowChange = (k) => { sky.setSnowDay(k > 0); post?.setSnowDay(k > 0); };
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
  let castLine: number | undefined, castFor = 0, turned = false;
  let portraitCache: Record<string, string> | undefined;
  const dressedCache = new Map<string, string>();
  const parcelShotCache: Record<string, string> = {};
  let parcelWarm = 0;
  // The post bus ride (M15): the view veils over while your courier is on board, and clears at the other stop.
  const veil = document.createElement('div');
  veil.id = 'bus-veil';
  veil.innerHTML = '<span>🚌 On the post bus…</span>';
  container.appendChild(veil);
  const focus = new THREE.Vector3();
  const projV = new THREE.Vector3();
  const todParam = Number(new URLSearchParams(location.search).get('tod'));
  let drawn = 0; // pictures of the town so far (dev hook)
  const forcedTod = (import.meta.env.DEV || import.meta.env.VITE_E2E) && todParam > 0 ? Math.min(1, todParam) : null;
  return {
    follow,
    /** Town life: how many rockets have burst. */
    get fireworks() { return townLife.bursts; },
    /** A world point on screen, in CSS pixels (the delivery list's edge arrows). */
    project(x: number, y: number, z: number) {
      const v = projV.set(x, y, z).project(follow.camera);
      const behind = v.z > 1;
      return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, behind };
    },
    /** Graphics PR 9: the town as it is now, as a small JPEG (the results postcard). Drawn straight after a render. */
    snapshot(width = 420): string {
      renderer.render(scene, follow.camera);
      const src = renderer.domElement, c = document.createElement('canvas');
      c.width = width;
      c.height = Math.max(1, Math.round((width * src.height) / Math.max(1, src.width)));
      c.getContext('2d')?.drawImage(src, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.8);
    },
    /** Graphics PR 7: a picture of each courier (data URLs by courier id), rendered on first use. */
    portraits(): Record<string, string> {
      portraitCache ??= renderPortraits(renderer, kit, opts.assets, courierDefs.map((d) => ({ id: d.id, outfit: lookOutfit(0, undefined, d.id) })));
      return portraitCache;
    },
    /** UX PR 5: a courier wearing a look, whole figure, for the wardrobe's try-on (a data URL, cached by look). */
    dressed(courier: string, look: Look): string {
      const key = `${courier}|${lookKey(look)}`;
      let url = dressedCache.get(key);
      if (!url) {
        url = renderPortraits(renderer, kit, opts.assets, [{ id: 'x', outfit: lookOutfit(0, look, courier) }], 240, true).x ?? '';
        if (dressedCache.size > 64) dressedCache.clear();
        dressedCache.set(key, url);
      }
      return url;
    },
    /** UX: a live courier on the canvas given (the wardrobe stage); dress it with setLook, dispose when the screen closes. */
    turntable(canvas: HTMLCanvasElement, o: { lively?: boolean } = {}) {
      const t = createTurntable(canvas, kit, opts.assets, { mode: o.lively ? 'lively' : 'turn' });
      return {
        setLook: (courier: string | undefined, look: Look) => t.show(`${courier ?? ''}|${lookKey(look)}`, lookOutfit(0, look, courier)),
        dispose: () => t.dispose(),
      };
    },
    /** The evening at home: one live pet on the canvas given, in its usual coat and the courier's collar; react() to care. */
    petStage(canvas: HTMLCanvasElement, kind: PetKind, courier: string, slot = 0) {
      const variants = getPetDef(kind).variants ?? [];
      const coat = variants.length ? variants[hashStr(`${courier}|0|${slot}|${kind}`) % variants.length]!.colors : {};
      return createPetStage(canvas, kit, kind, coat, courierDefs.find((d) => d.id === courier)?.color);
    },
    /** "How Wilma moves": the courier's moves played as little scenes on the canvas given (ui/moves.ts). */
    moveStage(canvas: HTMLCanvasElement, courier: string, look: Look, onPress?: (down: readonly MovePress[]) => void) {
      const collar = courierDefs.find((d) => d.id === courier)?.color;
      return createMoveStage(canvas, kit, opts.assets, {
        courier: lookOutfit(0, look, courier), npc: npcOutfit, parcel: parcelBuilder(kit, false), ...(onPress ? { onPress } : {}),
        pet: (kind, slot) => {
          const variants = getPetDef(kind).variants ?? [];
          return { coat: variants.length ? variants[hashStr(`${courier}|0|${slot}|${kind}`) % variants.length]!.colors : {}, ...(collar ? { collar } : {}) };
        },
      });
    },
    /** M27: the Home screen's room on the canvas given, with the courier's pets in their usual coats and collar. */
    homeRoom(canvas: HTMLCanvasElement, slots: readonly RoomSlot[], pets: readonly { kind: PetKind; courier: string; slot: number }[], lived?: { you: Look; courier: string; works?: readonly string[] }) {
      return createHomeRoom(canvas, kit, slots, pets.map((p) => {
        const variants = getPetDef(p.kind).variants ?? [];
        const coat = variants.length ? variants[hashStr(`${p.courier}|0|${p.slot}|${p.kind}`) % variants.length]!.colors : {};
        return { kind: p.kind, coat, collar: courierDefs.find((d) => d.id === p.courier)?.color };
      }), lived ? (id) => new Character(kit, opts.assets, id === 'you' ? lookOutfit(0, lived.you, lived.courier) : npcOutfit(id)) : undefined, lived?.works);
    },
    /** Town life: inside one of the houses (`you` as you look now). */
    interior(canvas: HTMLCanvasElement, art: string, keeper: string, lived: { you: Look; courier: string }) {
      return createInterior(canvas, kit, art, keeper, (id) => new Character(kit, opts.assets, id === 'you' ? lookOutfit(0, lived.you, lived.courier) : npcOutfit(id)));
    },
    /** M21: every parcel as a strip of eight turning views (data URLs by parcel id) for the Album, rendered on first use. */
    parcelShots(): Record<string, string> {
      const missing = parcelDefs.map((d) => d.id).filter((id) => !parcelShotCache[id]);
      if (missing.length) Object.assign(parcelShotCache, renderParcelStrips(renderer, makeParcel, missing));
      return parcelShotCache;
    },
    /** Fix after M25: draw the pictures a few at a time while the title is idle, so opening the Album does not freeze the screen. */
    warmParcelShots() {
      if (parcelWarm) return;
      const step = () => {
        const missing = parcelDefs.map((d) => d.id).filter((id) => !parcelShotCache[id]).slice(0, 3);
        if (!missing.length) { parcelWarm = 0; return; }
        try { Object.assign(parcelShotCache, renderParcelStrips(renderer, makeParcel, missing)); } catch (err) { console.warn('parcel pictures', err); parcelWarm = 0; return; }
        parcelWarm = window.setTimeout(step, 40);
      };
      parcelWarm = window.setTimeout(step, 1200);
    },
    /** Graphics PR 10 (E2E hook): decor counts, and the night sky. */
    decorInfo() { return { ...decor.info(), night: sky.night }; },
    /** A7: the town trophies standing in the scene (id -> the statue's courier, or ''). */
    trophyInfo() { return dressing.trophyInfo(); },
    /** Graphics PR 8 (E2E hook): each shown pet's kind, idle, mesh count and where it stands. */
    petInfo() {
      return [...petViews.values()].filter((v) => v.group.visible).map((v) => {
        let meshes = 0;
        v.group.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
        return { kind: v.kind, idle: v.idle, blinks: v.blinks, bond: v.bond, worn: v.worn, cheers: v.cheers, meshes, pos: { x: v.group.position.x, y: v.group.position.y, z: v.group.position.z } };
      });
    },
    /** Graphics PR 7 (E2E hook): a courier's face on show and how many meshes draw for them. */
    courierInfo(id: number) {
      const c = characters.get(id);
      if (!c) return null;
      let meshes = 0;
      c.group.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
      return { face: c.face, mood: c.mood, meshes };
    },
    /** The mood on a townsperson's face (E2E hook). */
    moodOf: (npcId: string): string | null => npcs.find((n) => n.def.id === npcId)?.character.mood ?? null,
    /** Draw calls and triangles of the last frame (dev hook). */
    /** Dev: what the scene holds, by top-level group (visible meshes and their triangles), to find what costs the frame. */
    breakdown: () => scene.children.map((c, i) => {
      let meshes = 0, tris = 0, inst = 0;
      const seen = new Set<string>();
      c.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh && !(o as THREE.Points).isPoints) return;
        meshes++;
        if (seen.size < 4) seen.add(`${o.parent?.name || o.parent?.type}>${o.name || (o as THREE.Mesh).geometry?.type}`);
        const g = m.geometry as THREE.BufferGeometry | undefined;
        const n = (g?.index ? g.index.count : g?.attributes.position?.count ?? 0) / 3;
        const k = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
        if (k > 1) inst += k;
        tris += n * k;
      });
      return { i, name: c.name || c.type, kids: c.children.length, meshes, tris: Math.round(tris), inst, sample: [...seen].join(' | ') };
    }).filter((r) => r.meshes > 0).sort((a, b) => b.tris - a.tris),
    /** Dev: show or hide a top-level scene child (by the index `breakdown` reports), and shadows, to see what a frame costs. */
    toggle: (i: number, on: boolean) => { const c = scene.children[i]; if (c) c.visible = on; },
    shadows: (on: boolean) => { renderer.shadowMap.enabled = on; sun.castShadow = on; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, drawn }),
    /** Streamed regions and GPU memory (E2E hook). */
    regions: () => ({ regions: streamer.info(), memory: { ...renderer.info.memory } }),
    setSeeThrough(on: boolean) { kit.occ.uOn.value = on ? 1 : 0; },
    /** M16 comfort option: no hit-stop or camera punch-in. */
    setReduceMotion(on: boolean) { reduceMotion = on; },
    /** The local courier's chain is at ×2.0: their scarf glows. */
    setChainGlow(on: boolean) { chainGlow = on; },
    get style() { return style; },
    onEvent(e: WorldEvent, state: ViewState, localId = 0) {
      if (e.type === 'delivered') {
        // M27 step 5 (♥3): the courier's bonded pets do a happy trick.
        for (const pet of state.pets ?? []) if (pet.owner === e.record.playerId) { const v = petViews.get(petKey(pet.owner, pet.slot ?? 0)); if (v && bondHas(v.bond, 'trick')) v.cheer(); }
        const npc = npcs.find((n) => n.def.id === e.record.npcId);
        const at = npc?.character.shown ? npc.character.group.position : state.parcels.find((q) => q.uid === e.record.parcelUid)?.pos;
        const mine = e.record.playerId === localId;
        if (at && (mine || e.record.stars > 0)) fx.burst({ x: at.x, y: at.y + 0.6, z: at.z }, e.record.defId, mine ? 44 : 24);
        if (npc) fx.react(npc.def.id, e.record.defId, reactionFor(getParcelDef(e.record.defId)));
        if (mine && !reduceMotion) { hitStop = 0.07; follow.punch(); }
      }
      // Graphics PR 7: the courier's face answers: happy on a hand-off, oops on a scatter or a dropped stack.
      if (e.type === 'delivered') characters.get(e.record.playerId)?.express('happy', 1.8);
      if (e.type === 'scatter') characters.get(e.playerId)?.express('oops', 1.4);
      // M22 Bruno broke through: splinters, and a beat of hit-stop if it was you.
      if (e.type === 'smash') {
        fx.burst({ x: e.pos.x, y: e.pos.y + 0.4, z: e.pos.z }, 'fish_crate', 30);
        if (e.playerId === localId && !reduceMotion) { hitStop = 0.05; follow.punch(); }
      }
      // M23c Bulldozer's Ram: a puff of dust behind him, and a camera punch if it was you.
      if (e.type === 'ram') {
        const c = characters.get(e.playerId)?.group.position;
        if (c) fx.burst({ x: c.x, y: c.y + 0.2, z: c.z }, 'fish_crate', 18);
        if (e.playerId === localId && !reduceMotion) follow.punch();
      }
      // Gull heist (M17b): a gull flies off from the roof it left the parcel on.
      if (e.type === 'happening' && e.id === 'gulls' && e.phase === 'start') { const h = state.surprise?.live.find((x) => x.id === 'gulls'); const pr = h && state.parcels.find((q) => q.uid === h.uid); if (pr) dressing.gull(pr.pos); }
    },
    setStyle(id: string) { applyStyle(styleById(id)); },
    /** The local courier's quest marks and spots to visit (ui/quests.ts questView). */
    setQuests(v: { marks: Map<string, QuestMark>; spots: VisitSpot[]; story: Set<string> }) { questMarks = v.marks; questStory = v.story; visitSpots = v.spots; },
    /** `positions` is aligned with `state.players`. */
    draw(positions: readonly Vec3[], state: ViewState, frameDt: number, localId = 0) {
      // Hit-stop (M16): for a beat after your hand-off the animation clocks and particles hold still. The sim runs on.
      const dt = hitStop > 0 ? 0 : frameDt;
      hitStop = Math.max(0, hitStop - frameDt);
      time += dt;

      const present = new Set<number>();
      const stage = state.plan?.story?.stage, filming = Boolean(stage?.film && stage.view);
      const tickNow = stage?.t ?? 0;
      // Story mode: everybody's face, and whose mouth moves for the line showing.
      const cast = state.plan?.story?.cast;
      if (cast?.n !== castLine) { castLine = cast?.n; castFor = 0; } else castFor += dt;
      const speaking = (who: string) => Boolean(cast && cast.who === who && castFor < cast.secs);
      for (const [id, g] of stageProps) g.visible = Boolean(stage?.actors[id]);
      for (const [id, a] of Object.entries(stage?.actors ?? {})) {
        if (!isProp(id)) continue;
        let g = stageProps.get(id);
        if (!g) { g = makeStageProp(kit, id); scene.add(g); stageProps.set(id, g); }
        const q = actorPose(a, tickNow), afloat = id === 'boat';
        g.visible = true;
        g.position.lerp(tmpStage.set(q.x, q.y + (afloat ? Math.sin(time * 1.3) * 0.06 : q.moving && id === 'van' ? Math.abs(Math.sin(time * 14)) * 0.05 : 0), q.z), g.position.distanceTo(tmpStage) > 4 ? 1 : Math.min(1, dt * 18));
        g.rotation.y += Math.atan2(Math.sin(q.yaw - g.rotation.y), Math.cos(q.yaw - g.rotation.y)) * Math.min(1, dt * (afloat ? 1.5 : 7));
        if (afloat) g.rotation.z = Math.sin(time * 0.9) * 0.04;
        (g.userData.pose as ((moving: boolean, t: number, dt: number) => void) | undefined)?.(q.moving || q.y > 5, time, dt);
        if (id === 'box' && q.moving) g.rotation.x += dt * 7; else g.rotation.x = 0;
      }
      state.players.forEach((p, i) => {
        const pos = positions[i] ?? p.pos;
        present.add(p.id);
        const c = characterFor(p.id, p.look ?? {}, p.courier || undefined);
        // On the post bus (M15): out of sight until it pulls in at the other stop.
        c.group.visible = !p.ride && !stage?.gone.includes('you');
        // Graphics PR 7: straining under a heavy or shared parcel, or winding up a throw.
        c.effort = (p.throwCharge ?? 0) > 0.05 || state.parcels.some((q) => !q.delivered && (q.holder === p.id || q.holder2 === p.id) && isHeavy(q.defId));
        c.update(p, pos, dt);
        c.feel(p.id === localId && cast ? cast.moods.you ?? 'calm' : null, p.id === localId && speaking('you'), dt);
        const sled = sledFor(p.id, p.look);
        sled.visible = p.mode === 'sledding';
        if (sled.visible) { sled.position.set(pos.x, pos.y - 0.86, pos.z); sled.rotation.y = c.group.rotation.y; }
        const trail = trailFor(p.id);
        // Siri's Stay up: a wind trail while she is on the move, longer with every touch, and a puff at each.
        const up = p.up ?? 0, gust = up > 0 && Math.hypot(p.vel.x, p.vel.z) > 3;
        if (up > (upWas.get(p.id) ?? 0)) fx.puff({ x: pos.x, y: pos.y - 0.6, z: pos.z });
        upWas.set(p.id, up);
        trail.visible = p.mode === 'dashing' || (p.roll ?? 0) >= 1 || gust;
        const long = gust && p.mode !== 'dashing' ? 0.45 + up * 0.25 : 1;
        trail.scale.set(0.6 + long * 0.4, 0.6 + long * 0.4, long);
        if (trail.visible) { const back = 0.1 + 1.2 * long; trail.position.set(pos.x - Math.sin(p.facing) * back, pos.y, pos.z - Math.cos(p.facing) * back); trail.rotation.y = p.facing; }
        if (p.id === localId) {
          const duo = state.parcels.some((q) => !q.delivered && (q.holder === localId || q.holder2 === localId) && isDuo(q.defId));
          // A conversation with something to answer is seen from over the courier's shoulder, the two face to face.
          const talk = !stage?.film && p.scene && (p.scene.story || (p.scene.talk && talkAt(p.scene.talk.convo)?.choices?.length)) ? p.scene : null;
          const other = talk ? npcs.find((n) => n.def.id === talk.npcId) : undefined, them = other?.pose?.walking ? other.hold ?? other.last ?? other.pose : other?.pose; // (they step back to their spot to talk)
          const near = them && other!.character.group.visible && Math.hypot(them.x - pos.x, them.z - pos.z) < 5; // someone else may be speaking from afar
          // Town life: with the Hook in the water, the camera comes round to the open side, out of the houses.
          const cast_ = near || stage?.film ? undefined : state.plan?.story?.line;
          if (near) c.group.rotation.y = Math.atan2(them.x - pos.x, them.z - pos.z);
          if (cast_ && !reduceMotion) { if (talkWith !== 'line') { talkWith = 'line'; follow.setShot(talkShot(pos, { x: cast_.x, y: cast_.y + 0.4, z: cast_.z }, follow.yawTarget, inView)); } }
          else if (!near || reduceMotion) { if (talkWith) { talkWith = ''; follow.setShot(null); } }
          else if (talkWith !== talk!.npcId) { talkWith = talk!.npcId; follow.setShot(talkShot(pos, { x: them.x, y: them.y + CAPSULE_CENTER_Y, z: them.z }, follow.yawTarget, inView)); }
          // A film has the camera: a new shot is a cut, or a glide from the one before.
          if (!filming) { if (follow.filming) follow.setFilm(null); filmShot = -1; turned = false; } else {
            const v = stage!.view!, cut = stage!.shot !== filmShot;
            // Over the shoulder of the one who listens: when the other answers, the camera is behind the first, on the same side of the two.
            const turn = 'a' in v ? (cast?.who === v.a ? true : cast?.who === v.b || cut ? false : turned) : false;
            if (cut || turn !== turned) {
              filmShot = stage!.shot; turned = turn;
              const where = (who: string) => {
                if (who === 'you') return { x: pos.x, y: pos.y - CAPSULE_CENTER_Y, z: pos.z, yaw: p.facing };
                const a = stage!.actors[who];
                if (a) return actorPose(a, tickNow);
                const n = npcs.find((m) => m.def.id === who);
                return n?.pose ?? { x: 0, y: 0, z: 0, yaw: 0 };
              };
              const folk = new Set(['you', ...Object.keys(stage!.actors).filter((id) => !isProp(id)), ...npcs.filter((m) => m.pose && !stage!.gone.includes(m.def.id)).map((m) => m.def.id)]);
              const others = (who: string) => [...folk].filter((id) => id !== who).map(where);
              const viewOf = (view: View, back = false) => filmView(view, where, inView, others, back);
              const over = reduceMotion ? 0 : stage!.over;
              if (over && stage!.prev) follow.setFilm({ ...viewOf(stage!.prev), over: 0 });
              follow.setFilm({ ...viewOf(v, turn), over });
            }
          }
          kit.occ.uOn.value = filming ? 0 : 1; // no hole through the houses towards the courier
          follow.update(pos, p.mode === 'gliding' || duo, frameDt);
          scarfGlow.visible = chainGlow && !p.ride;
          if (scarfGlow.visible) { scarfGlow.position.set(pos.x, pos.y + 0.42, pos.z); scarfGlow.scale.setScalar(1.1 + Math.sin(time * 6) * 0.12); }
        }
      });
      const me = state.players.findIndex((p) => p.id === localId);
      arc.visible = false;
      const aimer = state.players[me];
      if (aimer && aimer.throwCharge > 0 && aimer.courier) {
        const perks = perksOf(state.shared, aimer);
        const held = state.parcels.find((q) => !q.delivered && q.holder === aimer.id && q.holder2 === null && !q.cart);
        // The aim arc (M18 Kai; M22: every courier's own throw).
        const ownThrow = perks.airMail || perks.postSlot || perks.heave || perks.dropThrow || perks.fetchThrow;
        const rule = held ? throwRule(held.defId, perks) : null;
        if (ownThrow && held && rule) {
          const posOf = (id: string) => { const n = npcs.find((q) => q.def.id === id); return n ? (n.pose ?? { x: n.def.pos[0], y: n.def.pos[1], z: n.def.pos[2] }) : { x: 0, y: -999, z: 0 }; };
          const airborne = aimer.mode !== 'grounded' && aimer.mode !== 'sledding';
          const at = throwAim(level, perks, held, { posOf }, airborne);
          const mates = state.players.map((q) => ({ id: q.id, pos: q.pos, vel: q.vel }));
          if (perks.fetchThrow) for (const pet of state.pets ?? []) if (pet.owner === aimer.id && (pet.errand ?? -1) === -1) mates.push({ id: 100 + (pet.slot ?? 0), pos: { ...pet.pos, y: pet.pos.y + 0.5 }, vel: { x: 0, y: 0, z: 0 } });
          const v = throwVelocity({ ...aimer, perks }, mates, at, rule.range, airborne);
          const from = positions[me] ?? aimer.pos;
          let x = from.x + Math.sin(aimer.facing) * 0.6, y = from.y + 0.1, z = from.z + Math.cos(aimer.facing) * 0.6, vy = v.y;
          const step = 0.07;
          let n = 0;
          for (; n < ARC_DOTS && y > from.y - 2; n++) {
            arcM.makeTranslation(x, y, z);
            arc.setMatrixAt(n, arcM.scale(new THREE.Vector3().setScalar(1 - n / (ARC_DOTS * 1.4))));
            x += v.x * step; z += v.z * step; y += vy * step; vy -= THROW.gravity * step;
          }
          arc.count = n;
          arc.instanceMatrix.needsUpdate = true;
          arc.visible = n > 0;
        }
      }
      veil.classList.toggle('on', Boolean(state.players[me]?.ride));
      const mp = positions[me] ?? state.players[me]?.pos;
      if (mp) focus.set(mp.x, mp.y, mp.z);
      // In a film the picture is somewhere else: shadows and detail go along with it.
      if (filming) { const c = follow.camera, d = c.getWorldDirection(tmpStage); focus.set(c.position.x + d.x * 7, 0.9, c.position.z + d.z * 7); }
      const restored = state.plan?.restored ?? [];
      sky.setDeepNight(Boolean(state.plan?.story?.night) && !stage);
      const glow = sky.update(forcedTod ?? stage?.light ?? (state.plan?.story?.night ? 1 : state.plan?.story?.late ? STORY_EVENING : dayFraction(state.tick, state.day.dayLength)), focus, follow.camera, dt);
      kit.setGlow(glow);
      kit.occ.uCam.value.copy(follow.camera.position);
      kit.occ.uPlayer.value.set(focus.x, focus.y + 0.3, focus.z);
      town.update(dt, focus, glow, style, state.plan ? state.tick / TICK_RATE : undefined, crowdDayOf(state.plan), filming);
      town.setSun(sky.sunDir, sun.color, (0.25 + 0.55 * glow) * (1 - sky.night) * (1 - sky.mist));
      town.setFog(sky.fog, sky.mist);
      dressing.setPlan(state.plan, fogSky);
      dressing.setTide(state.plan?.story?.tide ?? 0, time);
      streamer.setFogLight(restored.includes('fog_light'));
      streamer.update(dt, focus, sky.night);
      const wantFog = streamer.inside(focus.x, focus.z) === 'fogpoint' ? (restored.includes('fog_light') ? 0.8 : 0.6) : 1;
      const storyFog = state.plan?.story && !state.plan.story.late && state.plan.weather === 'fog' ? STORY_FOG : 1; // it lifts towards evening
      // M41: an owl along sees further in fog.
      const owl = state.pets?.some((q) => q.owner === localId && getPetDef(q.kind).sees) ? OWL_FOG : 1;
      regionFog += (Math.min(1 / baseFog, wantFog * owl) * storyFog - regionFog) * Math.min(1, dt * 0.8);
      sky.setFogScale(baseFog * regionFog);
      dressing.update(dt, time, focus, sky.night);
      dressing.setBroken(state.broken ?? []);
      finds.update(state.plan?.finds, state.found, time);
      hooks.update(state.players, positions, me, time, follow.camera);
      townLife.update(state.plan, positions[me] ?? state.players[me]?.pos, follow.camera, Math.max(0, Math.min(1, (dayFraction(state.tick, state.day.dayLength) - 0.62) / 0.15)), dt, time);
      follow.skyward = townLife.skyward;
      // M23c Road Works: a striped speed strip where a Ram broke something.
      {
        const live = new Set<string>();
        for (const q of state.strips ?? []) {
          const key = `${q.x},${q.z}`;
          live.add(key);
          if (!strips.has(key)) {
            const m = new THREE.Mesh(stripGeo, stripMat);
            m.rotation.x = -Math.PI / 2;
            m.position.set(q.x, q.y + 0.03, q.z);
            scene.add(m);
            strips.set(key, m);
          }
        }
        for (const [key, m] of strips) if (!live.has(key)) { scene.remove(m); strips.delete(key); }
      }
      decor.update(glow, (id) => streamer.built(id));
      for (const v of petViews.values()) v.group.visible = false;
      sniff.visible = false;
      // M38: animals out in town, each with a ring that fills as you win it over.
      for (const [k, w] of wildViews) { const on = state.wild?.some((x) => x.kind === k) ?? false; w.view.group.visible = on; w.ring.visible = on; }
      for (const w of state.wild ?? []) {
        const v = wildFor(w.kind);
        v.view.update(w.pos, w.facing, w.moving, false, dt, time);
        v.ring.position.set(w.pos.x, w.pos.y + 0.05, w.pos.z);
        v.ring.geometry.setDrawRange(0, Math.round(w.progress * RING_SEGMENTS) * 6);
        v.back.position.copy(v.ring.position);
      }
      for (const [k, w] of wildViews) w.back.visible = w.view.group.visible && Boolean(state.wild?.some((x) => x.kind === k));
      {
        const out = state.wild?.some((x) => x.kind === 'reindeer') ?? false;
        if (out && !lichen) scene.add(lichen = createLichen(kit, animalDef('reindeer')!.points.at(-1)!));
        if (lichen) lichen.visible = out;
      }
      // M39 hand-over: the neighbours who came to stand, and the line between them.
      showLine(state);
      for (const pet of state.pets ?? []) {
        const slot = pet.slot ?? 0;
        const owner = state.players.find((p) => p.id === pet.owner);
        const v = petFor(pet.owner, slot, pet.kind, owner?.courier ?? '', owner?.look?.[`coat_${pet.kind}`]);
        v.group.visible = true;
        const loaded = state.parcels.some((x) => x.pet && !x.delivered && x.petOf === pet.owner && (x.petSlot ?? 0) === slot);
        v.setBond(state.plan?.pets.find((x) => x.owner === pet.owner && x.kind === pet.kind)?.bond ?? 0);
        // In a film the animal keeps to its courier's side, wherever the film has put them.
        const lead = filming && pet.owner === localId ? stage!.actors.you : undefined;
        if (filming && pet.owner === localId && stage!.gone.includes('you')) v.group.visible = false;
        if (lead) {
          const q = actorPose(lead, tickNow), side = 0.75 + slot * 0.5;
          v.update({ x: q.x - Math.cos(q.yaw) * side - Math.sin(q.yaw) * 0.1, y: q.y, z: q.z + Math.sin(q.yaw) * side - Math.cos(q.yaw) * 0.1 }, q.yaw, q.moving, loaded, dt, time);
        } else v.update(pet.pos, pet.facing, pet.moving, loaded, dt, time);
        const dark = getPetDef(pet.kind).sees && (state.plan?.weather === 'fog' || isGoldenHour(dayFraction(state.tick, state.day.dayLength), state.plan?.goldenFraction));
        if ((pet.kind === 'corgi' || dark) && pet.owner === localId) {
          // The corgi's own parcel; for an owl, the one in its courier's hands (a secret letter stays a riddle).
          const q = dark ? state.parcels.find((x) => x.holder === localId && !x.delivered && !getParcelDef(x.defId).traits.includes('secret')) : state.parcels.find((x) => x.pet && !x.delivered && x.petOf === pet.owner && (x.petSlot ?? 0) === slot);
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
      for (const [id, c] of characters) if (!present.has(id)) c.group.visible = false;
      for (const [id, t] of trails) if (!present.has(id)) t.visible = false;
      const meP = state.players.find((p) => p.id === localId);
      const gossip = Boolean(state.plan?.drafts) && (meP ? perksFor([...state.shared, ...meP.stamps], meP.rank).gossip >= 1 : false);
      // Name tags: who you are carrying for (always), who has parcels to hand over, Gossip's waiting list, and
      // everyone's name up close.
      // (A riddle parcel's recipient stays a riddle until someone in town says who it is.)
      const carrying = new Set(state.parcels.filter((q) => !q.delivered && (q.holder === localId || q.holder2 === localId || ((q.pet || q.bag) && keeperOf(q) === localId)) &&
        !riddleFor(state, q.uid)).map((q) => q.recipientId));
      // Postbag (M23b): a recipient on her Route shows their stop number.
      const stopOf = new Map<string, number>();
      for (const q of state.parcels) if (!q.delivered && q.route && q.routeOf === localId && !stopOf.has(q.recipientId)) stopOf.set(q.recipientId, q.route);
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
        if (!p.scene?.talk && !p.scene?.story) return;
        const pos = positions[i] ?? p.pos;
        talkingTo.set(p.scene.npcId, { x: pos.x, z: pos.z, local: p.id === localId });
      });
      for (const n of npcs) {
        const a = stage?.actors[n.def.id];
        n.pose = a ? stagePose(a, tickNow) : npcAt(level, n.def.id, secs, schedule, state.day.dayLength);
      }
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
        n.character.group.visible = isAvailable(def, restored) && (!(state.plan?.story?.place || state.plan?.story?.night) || Boolean(schedule?.[n.def.id] || stage?.actors[n.def.id])) && !stage?.gone.includes(n.def.id);
        const acting = stage?.actors[n.def.id];
        if (!n.character.group.visible) continue;
        const pose = n.pose!;
        const at = { x: pose.x, y: pose.y, z: pose.z };
        const listener = acting ? undefined : talkingTo.get(def.id);
        let want = pose.yaw;
        if (listener) want = Math.atan2(listener.x - at.x, listener.z - at.z);
        else if (!pose.walking && chatLine.size) {
          const pc = pairChats.find((q) => (q.a === def.id || q.b === def.id) && (chatLine.has(q.a) || chatLine.has(q.b)));
          const other = pc ? npcs.find((m) => m.def.id === (pc.a === def.id ? pc.b : pc.a))?.pose : undefined;
          if (other) want = Math.atan2(other.x - at.x, other.z - at.z);
        }
        // At a stop: busy with what the routine says (activity.ts), stepping about a little in front of the spot.
        const act: Activity = acting ? (acting.act as Activity | undefined) ?? 'idle' : pose.walking ? 'idle' : listener ? 'idle' : chatLine.has(def.id) || listening.has(def.id) ? 'chat' : activityOf(pose.stop?.doing);
        let moving = false;
        if (acting) { n.off.x = n.off.z = 0; n.hold = null; }
        else if (!pose.walking && !listener) {
          const r = WANDER[act];
          const slot = Math.floor((secs + n.seed) / 9);
          const h1 = Math.sin(slot * 12.9898 + n.seed * 78.233) * 43758.5453, h2 = Math.sin(slot * 39.346 + n.seed * 11.135) * 24634.6345;
          const fwd = r * (h1 - Math.floor(h1)), side = r * 0.6 * (2 * (h2 - Math.floor(h2)) - 1);
          const fy = pose.yaw;
          const tx = Math.sin(fy) * fwd + Math.cos(fy) * side, tz = Math.cos(fy) * fwd - Math.sin(fy) * side;
          const ex = tx - n.off.x, ez = tz - n.off.z, dist = Math.hypot(ex, ez);
          if (dist > 0.06) {
            const step = Math.min(dist, 0.7 * dt);
            n.off.x += (ex / dist) * step; n.off.z += (ez / dist) * step;
            moving = true;
            want = Math.atan2(ex, ez);
          }
        } else {
          const back = Math.min(1, dt * 3);
          n.off.x -= n.off.x * back; n.off.z -= n.off.z * back;
        }
        at.x += n.off.x; at.z += n.off.z;
        // Stopped while walking (M14 play test): they stand where you caught them, then catch up with their routine.
        let catching = false;
        if (listener && pose.walking && !n.hold && n.last) n.hold = { ...n.last };
        if (n.hold) {
          if (!listener) {
            const ex = at.x - n.hold.x, ez = at.z - n.hold.z, dist = Math.hypot(ex, ez);
            const step = NPC_WALK_SPEED * 1.5 * dt;
            if (dist <= step + 0.05) n.hold = null;
            else { n.hold.x += (ex / dist) * step; n.hold.z += (ez / dist) * step; n.hold.y += (at.y - n.hold.y) * Math.min(1, dt * 4); want = Math.atan2(ex, ez); catching = true; }
          }
          if (n.hold) { at.x = n.hold.x; at.y = n.hold.y; at.z = n.hold.z; }
        }
        n.last = { x: at.x, y: at.y, z: at.z };
        let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        n.yaw += dy * Math.min(1, dt * (pose.walking || moving || catching ? 10 : 5));
        const d = Math.hypot(at.x - focus.x, at.z - focus.z);
        // Far townsfolk are drawn simply, and not at all past the fog (unless your parcel is for them).
        n.character.setDetail(d > 90 && !carrying.has(def.id) ? 0 : d > 18 ? 1 : 2);
        if (n.character.shown) {
          if (catching) n.character.placeWalking(at, n.yaw, NPC_WALK_SPEED * 1.5 * 2.6, dt);
          else if (listener) n.character.placeIdle(at, n.yaw, dt);
          else if (pose.walking) n.character.placeWalking(at, n.yaw, (acting?.speed ?? NPC_WALK_SPEED) * (acting && acting.speed > 3 ? 1.6 : 2.6), dt);
          else if (moving) n.character.placeWalking(at, n.yaw, 0.7 * 2.6, dt);
          else if (listener) n.character.placeIdle(at, n.yaw, dt);
          // On stage with nothing to do, they look at whoever they were turned to, not about them.
          else if (acting && cast && act === 'idle') n.character.placeIdle(at, n.yaw, dt);
          else n.character.placeActivity(at, n.yaw, act, dt, n.seed);
          const held = fx.poseOf(def.id);
          n.character.feel(cast ? cast.moods[def.id] ?? (cast.who === def.id ? 'calm' : null) : held ? HELD_MOOD[held as ReactionPose] : null, speaking(def.id), dt);
        }
        if (!state.plan || stage?.film) continue;
        const top = { x: at.x, y: at.y + n.head, z: at.z };
        const k = sending.get(def.id) ?? 0;
        const doing = schedule ? describeStop(pose.stop, pose.walking) : '';
        if (listener?.local) continue; // the dialogue panel says it all
        const mark = questMarks.get(def.id);
        // M29 step 5: words near (and only the few that matter most), a small icon far (render/labelpick.ts).
        if (carrying.has(def.id)) labels.ask(def.id, top, `${stopOf.has(def.id) ? `${stopOf.get(def.id)} · ` : '✉ '}${def.name}`, doing ? `deliver here · ${doing}` : 'deliver here', 'to', tagBob, { d, rank: LABEL_RANK.to, icon: stopOf.has(def.id) ? `✉ ${stopOf.get(def.id)}` : '✉', near: 30 });
        else if (mark && d < (mark === '?' || mark === '🎓' ? 70 : 40)) labels.ask(def.id, top, `${mark} ${def.name}`, state.plan?.story?.door ? (mark === '🎓' ? 'can show you more' : 'has something to say') : mark === '?' ? 'bring it back here' : mark === '…' ? 'just a chat' : questStory.has(def.id) ? 'has something to ask you' : state.plan?.story ? 'wants a word' : 'has a favour to ask', 'quest', tagBob, { d, rank: LABEL_RANK.quest, icon: mark });
        else if (chatLine.has(def.id) && d < 22) labels.ask(def.id, top, chatLine.get(def.id)!, def.name, 'speech', 0, { d, rank: LABEL_RANK.speech, icon: '💬', near: 12 });
        else if (listening.has(def.id) && d < 22) continue; // their friend has the floor (tags would overlap)
        else if (k > 0 && d < 45) {
          // Out and about: the parcel waits on their counter at home.
          const q = sentFrom.get(def.id)!;
          const away = Math.hypot(q.x - at.x, q.z - at.z) > HANDOVER_RADIUS;
          labels.ask(def.id, top, def.name, away ? `left ${k === 1 ? 'a parcel' : `${k} parcels`} out at home` : `has ${k === 1 ? 'a parcel' : `${k} parcels`} to send`, 'from', 0, { d, rank: LABEL_RANK.from, icon: k > 1 ? `📦 ${k}` : '📦' });
        }
        else if (listener && d < 40) labels.ask(def.id, top, '…', 'chatting', 'speech', 0, { d, rank: LABEL_RANK.speech, icon: '…' });
        else if (waiting.has(def.id) && d < 45) labels.ask(def.id, top, def.name, doing ? `waiting for mail · ${doing}` : 'waiting for mail', 'wait', 0, { d, rank: LABEL_RANK.wait, icon: '📭' });
        else if (d < LABEL_NEAR) labels.ask(def.id, top, def.name, doing || def.title, 'plain', 0, { d, rank: LABEL_RANK.plain, icon: '' });
      }
      fx.update(dt, (id) => {
        const n = npcs.find((m) => m.def.id === id);
        return n && n.character.group.visible && n.character.shown ? n.character : null;
      });
      // A pet out on an errand (M18 Wilma): a little letter over it, and who it is for.
      for (const pet of state.pets ?? []) {
        if ((pet.errand ?? -1) < 0 || pet.owner !== localId) continue;
        const q = state.parcels.find((x) => x.uid === pet.errand);
        labels.show(`errand-${pet.owner}-${pet.slot ?? 0}`, { x: pet.pos.x, y: pet.pos.y + 1.1, z: pet.pos.z }, '📨', q ? getNpcDef(q.recipientId).name : '', 'to', tagBob);
      }
      // M23c Tower: the balance meter over a stack tall enough to sway.
      meter.begin();
      for (const p of state.players) {
        const tall = stackedBy(state, p.id);
        if (tall < SWAY.from || p.courier !== 'bruno' || !perksOf(state.shared, p).balance) continue;
        const c = characterFor(p.id).group.position;
        meter.show(p.id, { x: c.x, y: c.y + 0.9 + tall * 0.36, z: c.z }, p.sway ?? 0, p.braced ?? braced(state, p));
      }
      meter.end();
      // The pet leading Wilma's herd (M22 Shepherd: Send picks it): a little star over it.
      const herd = aimer?.courier === 'wilma' ? perksOf(state.shared, aimer) : null;
      if (aimer && herd?.noSend && herd.petJobs) {
        const lead = (state.pets ?? []).find((q) => q.owner === localId && (q.slot ?? 0) === (aimer.lead ?? 0) && (q.errand ?? -1) === -1);
        if (lead) labels.show(`lead-${localId}`, { x: lead.pos.x, y: lead.pos.y + 1, z: lead.pos.z }, '★', 'lead', 'plain', tagBob);
      }
      // Spots to visit for a quest: hidden once reached; a little tag from afar so they can be found.
      const wanted = new Set(visitSpots.map((sp) => sp.key));
      for (const [k, o] of spotViews) if (!wanted.has(k)) o.visible = false;
      for (const sp of visitSpots) {
        const o = spotFor(sp);
        o.visible = !state.plan?.story?.stage?.film;
        const still = sp.item === 'letterbox' || sp.item === 'mark' || sp.item === 'beacon';
        const bob = still ? 0 : 0.12 + Math.sin(time * 2.4 + sp.pos[0]) * 0.08;
        o.position.y = sp.pos[1] + bob;
        if (!still) o.rotation.y = time * 0.8;
        const d = Math.hypot(sp.pos[0] - focus.x, sp.pos[2] - focus.z);
        if (o.visible && d < 45 && d > 2) labels.show(`spot-${sp.key}`, { x: sp.pos[0], y: sp.pos[1] + 1.7, z: sp.pos[2] }, VISIT_ICONS[sp.item], '', 'quest');
      }
      // Shop counters (M13): a sign over each; the pet shop opens with Old Town.
      if (state.plan?.drafts && !state.plan.round) {
        const open = state.plan.open ?? [];
        for (const sh of shopDefs) {
          const d = Math.hypot(sh.counter[0] - focus.x, sh.counter[2] - focus.z);
          if (d > 32 || !open.includes(districtAt(sh.counter[0], sh.counter[2]))) continue;
          labels.ask(`shop-${sh.id}`, { x: sh.counter[0], y: sh.counter[1] + 3.1, z: sh.counter[2] }, `${sh.icon} ${sh.name}`, d < 8 ? 'Interact at the counter to shop' : '', 'from', 0, { d, rank: LABEL_RANK.sign, icon: sh.icon, near: 12 });
        }
      }
      // Post bus, ferry and lift stops: a sign says where each one goes, from a good way off.
      for (const st of openStops(state.plan, level)) {
        const d = Math.hypot(st.x - focus.x, st.z - focus.z);
        if (d > 40) continue;
        const ferry = st.to === 'skerries' || st.to === 'island' || st.id === 'skerries' || st.id === 'island';
        const lift = st.to === 'fell' || st.to === 'fell_high' || st.id === 'fell' || st.id === 'fell_high';
        const icon = lift ? '🚡' : ferry ? '⛴️' : '🚌';
        const kind = lift ? 'Lift' : ferry ? 'Ferry' : 'Post bus';
        labels.ask(`stop-${st.id}-${st.to}`, { x: st.x, y: st.y + 3, z: st.z }, st.to === 'any' ? '🚌 The post bus' : `${icon} ${kind} to ${STOP_NAMES[st.to] ?? st.to}`, d < 10 ? (st.to === 'any' ? 'Interact for the timetable' : 'Interact to ride (free, skips 10 s)') : '', 'wait', 0, { d, rank: LABEL_RANK.sign, icon, near: 12 });
      }
      // Town life: the houses you can go into, and (from much further off) your own.
      for (const q of state.plan?.story?.stage?.film ? [] : state.plan?.story?.doors ?? []) {
        const d = Math.hypot(q.at[0] - focus.x, q.at[2] - focus.z);
        if (d > (q.home ? 90 : 45)) continue;
        labels.ask(`door-${q.id}`, { x: q.at[0], y: q.at[1] + (q.home ? 3.5 : 3.1), z: q.at[2] }, `${q.icon} ${q.name}`, q.home ? 'your bed, your bench, your stove' : 'you can go in', q.home ? 'home' : 'door', tagBob, { d, rank: LABEL_RANK.sign, icon: q.home ? '🏠' : q.icon, near: q.home ? 18 : 14 });
      }
      // Closed districts: the sign on each path in says how to open it.
      if (state.plan) {
        const open = state.plan.open ?? [];
        for (const dd of level.districts) {
          if (open.includes(dd.id)) continue;
          dd.gates.forEach(([x, y, z], gi) => {
            // Over the gate's sign (graphics PR 2: signs stand on the approach side, from data), else over the gate.
            const [sx, , sz] = dd.signs?.[gi] ?? [x, y, z];
            if (Math.hypot(sx - focus.x, sz - focus.z) > 18) return;
            labels.show(`gate-${dd.id}-${gi}`, { x: sx, y: y + 2.4, z: sz }, ...(state.plan?.story ? [`🔒 ${dd.name}`, 'closed'] as const : [`🔒 ${dd.name}${dd.inside ? `: ${dd.inside}` : ''}`, gateRule(dd.rank)] as const), 'wait');
          });
        }
      }
      // Passers-by greet a courier who walks close.
      if (state.plan && !state.plan.story?.place && state.day.phase === 'playing') {
        for (const i of crowdLive(crowdDayOf(state.plan))) {
          const c = crowdAt(i, secs);
          if (Math.hypot(c.x - focus.x, c.z - focus.z) > 2.6 || Math.abs(focus.y) > 2.5) continue;
          const g = greetings[(i * 7 + Math.floor(secs / 40)) % greetings.length] ?? '';
          labels.ask(`crowd-${i}`, { x: c.x, y: 2.05, z: c.z }, g, '', 'speech', 0, { d: Math.hypot(c.x - focus.x, c.z - focus.z), rank: LABEL_RANK.speech, icon: '' });
        }
      }
      if (state.players.length > 1) {
        state.players.forEach((p, i) => {
          if (p.id === localId) return;
          const pos = positions[i] ?? p.pos;
          labels.show(`player-${p.id}`, { x: pos.x, y: pos.y + 1.35, z: pos.z }, p.name, '', 'player');
        });
      }
      for (const gi of gallery) labels.show(gi.id, gi.pos, gi.name, gi.id.slice(8), 'plain');
      labels.end(filming || Boolean(talkWith)); // (nobody's name hangs in the picture of a film or a conversation)
      if (filming) { // whoever stands at the lens is left out of the picture
        const eye = follow.camera.position, near = (g: THREE.Object3D) => Math.hypot(g.position.x - eye.x, g.position.z - eye.z) < LENS && Math.abs(g.position.y - eye.y) < 2.5;
        for (const n of npcs) if (near(n.character.group)) n.character.group.visible = false;
        for (const c of characters.values()) if (near(c.group)) c.group.visible = false;
      }
      state.players.forEach((p, i) => {
        const r = ringFor(p.id);
        r.visible = p.boosting;
        const pos = positions[i] ?? p.pos;
        r.position.set(pos.x, pos.y - 0.85, pos.z);
      });

      const bob = Math.sin(time * 3) * 0.08;
      // Parcels of an earlier day with no parcel at that uid today stay hidden.
      const uidsToday = new Set(state.parcels.map((q) => q.uid));
      for (const [uid, m] of parcelMeshes) {
        if (uidsToday.has(uid)) continue;
        m.visible = false;
        const b = beacons.get(uid);
        if (b) b.visible = false;
        const g = glows.get(uid);
        if (g) g.visible = false;
      }
      for (const pr of state.parcels) {
        let mesh = parcelMeshes.get(pr.uid);
        // Uids start again each day (and each round day): a mesh left from another parcel type is rebuilt.
        if (mesh && mesh.userData.defId !== pr.defId) { scene.remove(mesh); mesh = undefined; }
        if (!mesh) { mesh = makeParcel(pr.defId); mesh.userData.defId = pr.defId; parcelMeshes.set(pr.uid, mesh); scene.add(mesh); }
        const a = pr.holder === null ? undefined : state.players.find((p) => p.id === pr.holder);
        const b = pr.holder2 === null ? undefined : state.players.find((p) => p.id === pr.holder2);
        mesh.visible = !pr.delivered && !(a?.ride || b?.ride);
        // Rush (M23b Ronja): a red Express band round a stamped parcel.
        let band = mesh.userData.band as THREE.Mesh | undefined;
        if (pr.expressDue !== undefined && !band) {
          const box = new THREE.Box3().setFromObject(mesh), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()).sub(mesh.position);
          band = new THREE.Mesh(new THREE.BoxGeometry(size.x + 0.04, Math.max(0.05, size.y * 0.22), size.z + 0.04), new THREE.MeshLambertMaterial({ color: 0xd9603b }));
          band.position.copy(mid); mesh.add(band); mesh.userData.band = band;
        }
        if (band) band.visible = pr.expressDue !== undefined;
        // M29 step 4: a wisp of steam (or frost) over hot and cold mail while it has puffs left, fainter as they go.
        const puffs = puffsOf(pr.defId, pr.temperature);
        let wisp = mesh.userData.wisp as THREE.Sprite | undefined;
        if (puffs >= 0 && !wisp) {
          const hot = getParcelDef(pr.defId).traits.includes('hot');
          wisp = new THREE.Sprite(new THREE.SpriteMaterial({ map: wispTexture(), transparent: true, depthWrite: false, color: hot ? 0xffffff : 0xbfe6ff }));
          mesh.add(wisp); mesh.userData.wisp = wisp;
        }
        if (wisp) {
          const t = (time * 0.7 + pr.uid * 0.37) % 1;
          wisp.visible = puffs > 0 && mesh.visible;
          wisp.position.set(Math.sin(time * 2 + pr.uid) * 0.04, 0.35 + t * 0.35, 0);
          wisp.scale.setScalar(0.22 + t * 0.2);
          (wisp.material as THREE.SpriteMaterial).opacity = (0.25 + 0.2 * puffs) * Math.sin(t * Math.PI);
        }
        mesh.rotation.set(0, 0, 0);
        mesh.scale.setScalar(1);
        if (a && b) {
          const ca = characterFor(a.id).group.position, cb = characterFor(b.id).group.position;
          mesh.position.set((ca.x + cb.x) / 2, (ca.y + cb.y) / 2 - 0.85, (ca.z + cb.z) / 2);
          mesh.rotation.y = Math.atan2(-(cb.z - ca.z), cb.x - ca.x);
          // Mismatched walking makes it wobble.
          const wob = Math.min(1, Math.hypot(a.vel.x - b.vel.x, a.vel.z - b.vel.z) / 6);
          mesh.rotation.z = Math.sin(time * 14) * 0.12 * wob;
        } else if (pr.pet && petViews.get(petKey(keeperOf(pr), pr.petSlot))?.group.visible) {
          const g = petViews.get(petKey(keeperOf(pr), pr.petSlot))!;
          // Stacked on its back (the corgi carries two), in its beak for the pelican, on a little sledge for the goat.
          const k = state.parcels.filter((x) => x.pet && !x.delivered && keeperOf(x) === keeperOf(pr) && (x.petSlot ?? 0) === (pr.petSlot ?? 0) && x.uid < pr.uid).length;
          const duo = isHeavy(pr.defId); // the goat pulls heavy and two-person parcels behind it
          // Graphics PR 8: on the pet's own ride point, which follows its bounce (and the pelican's nods).
          if (duo) mesh.position.set(g.group.position.x, g.group.position.y + 0.35, g.group.position.z);
          else g.ridePoint(k, mesh.position);
          if (duo) { mesh.position.x -= Math.sin(g.yaw) * 1.1; mesh.position.z -= Math.cos(g.yaw) * 1.1; mesh.rotation.y = g.yaw; }
          mesh.scale.setScalar(duo ? 0.7 : 0.6);
        } else if (pr.stack) {
          // Bruno's tower (M18): stacked on top of the parcel in his hands.
          const owner = state.players.find((p) => p.id === keeperOf(pr));
          if (owner) {
            const c = characterFor(owner.id).group.position;
            const k = state.parcels.filter((x) => x.stack && !x.delivered && keeperOf(x) === owner.id && x.uid < pr.uid).length;
            if (owner.courier === 'kai') {
              // M23a Strongarm's juggle: the parcels circle above his hands.
              const t = time * 4 + k * Math.PI;
              mesh.position.set(c.x + Math.sin(owner.facing) * 0.45 + Math.cos(owner.facing) * Math.cos(t) * 0.35, c.y + 0.35 + Math.abs(Math.sin(t)) * 0.45, c.z + Math.cos(owner.facing) * 0.45 - Math.sin(owner.facing) * Math.cos(t) * 0.35);
              mesh.rotation.set(t, owner.facing, 0);
            } else {
              // M22: a tall stack wobbles with its sway; M23c: Tower's leans to its side too (- is to his left).
              const sv = owner.sway ?? 0, mag = Math.abs(sv);
              const sway = Math.sin(time * 3 + k) * (0.03 + 0.12 * mag) * (k + 1) * Math.min(1, Math.max(mag, Math.hypot(owner.vel.x, owner.vel.z) / 4)) - sv * 0.06 * (k + 1);
              mesh.position.set(c.x + Math.sin(owner.facing) * 0.5 + Math.cos(owner.facing) * sway, c.y - 0.42 + k * 0.36, c.z + Math.cos(owner.facing) * 0.5 - Math.sin(owner.facing) * sway);
              mesh.rotation.y = owner.facing + k * 0.25;
              mesh.rotation.z = sway;
            }
          }
          mesh.scale.setScalar(owner?.courier === 'kai' ? 0.6 : 0.8);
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
      // Round surprises (M17b).
      const live = state.day.phase === 'playing' ? state.surprise?.live ?? [] : [];
      for (const pr of state.parcels) {
        const kind = state.plan?.parcels[pr.uid]?.surprise;
        const special = Boolean(kind) || live.some((h) => h.id === 'gulls' && h.uid === pr.uid);
        const glow = special ? glowFor(pr.uid) : glows.get(pr.uid);
        if (!glow) continue;
        // The challenge parcel (M18) glows in the colours of the courier it is for.
        if (kind === 'challenge' && glow.material === glowMat) {
          glow.material = glowMat.clone();
          (glow.material as THREE.MeshBasicMaterial).color.set(courierDefs.find((c) => c.id === state.plan?.round?.challenge)?.color ?? '#ffd34d');
        } else if (kind === 'black' && glow.material !== blackMat) {
          // The black seal (M19b): a dark ring with a silver edge.
          glow.material = blackMat;
          if (!glow.children.length) glow.add(new THREE.Mesh(new THREE.RingGeometry(0.8, 0.9, 28).rotateX(-Math.PI / 2), silverMat));
        } else if (kind !== 'challenge' && kind !== 'black' && glow.material !== glowMat) glow.material = glowMat;
        const mesh = parcelMeshes.get(pr.uid);
        glow.visible = special && !pr.delivered && !pr.pet && !pr.bag && Boolean(mesh?.visible) && pr.holder === null;
        if (mesh) glow.position.set(mesh.position.x, mesh.position.y + 0.06, mesh.position.z);
        glow.scale.setScalar(1 + 0.15 * Math.sin(time * 4));
      }
      // Glints (M29 step 6): one per find; the letters share one over their middle.
      {
        const finds = findsLying(state).filter((f, i, all) => f.kind !== 'letters' || all.findIndex((g) => g.kind === 'letters') === i);
        while (glints.length < finds.length) { const sp = new THREE.Sprite(glintMat); sp.renderOrder = 5; scene.add(sp); glints.push(sp); }
        glints.forEach((sp, i) => {
          const f = finds[i];
          sp.visible = Boolean(f);
          if (!f) return;
          const y = f.pos.y + (f.kind === 'postbox' ? 1.9 : 0.9) + Math.sin(time * 2 + i) * 0.08;
          sp.position.set(f.pos.x, y, f.pos.z);
          const d = follow.camera.position.distanceTo(sp.position);
          const tw = reduceMotion ? 1 : 0.75 + 0.35 * Math.abs(Math.sin(time * 3.1 + i * 1.7));
          sp.scale.setScalar(Math.max(0.9, Math.min(6, d * 0.045)) * tw);
          sp.material.rotation = reduceMotion ? 0 : time * 0.4;
        });
      }
      const box = live.find((h) => h.id === 'postbox');
      postbox.visible = Boolean(box?.spot);
      if (box?.spot) { postbox.position.set(box.spot.x, box.spot.y, box.spot.z); postbox.rotation.y = time * 0.6; }
      const bag = live.find((h) => h.id === 'mailbag');
      letters.forEach((m) => { m.visible = false; });
      bag?.letters?.forEach((l, i) => {
        if (bag.got?.includes(i)) return;
        const m = letterAt(i);
        m.visible = true;
        m.position.set(l.x, l.y + 0.25 + Math.sin(time * 3 + i) * 0.08, l.z);
        m.rotation.y = time * 1.5 + i;
      });
      renderer.info.reset();
      drawn++;
      if (filming) for (const b of beacons.values()) b.visible = false;
      for (const m of letterboxes) m.visible = !filming;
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

const tmpStage = new THREE.Vector3();
const stagePose = (a: Actor, tick: number): NpcPose => { const q = actorPose(a, tick); return { x: q.x, y: q.y, z: q.z, yaw: q.yaw, walking: q.moving, stop: null }; };

/** Where the camera of a film goes: as written, close on somebody's face, or over one shoulder at another. */
function filmView(v: View, where: (who: string) => { x: number; y: number; z: number; yaw: number }, clear: (a: Vec3, b: Vec3) => boolean, others: (who: string) => Vec3[], back = false): { from: Vec3; look: Vec3 } {
  const v3 = (a: readonly number[]): Vec3 => ({ x: a[0]!, y: a[1]!, z: a[2]! });
  if ('from' in v) return { from: v3(v.from), look: v3(v.look) };
  if ('a' in v) {
    const up = (p: { x: number; y: number; z: number }): Vec3 => ({ x: p.x, y: p.y + CAPSULE_CENTER_Y, z: p.z });
    let s = talkShot(up(where(v.a)), up(where(v.b)), 0, clear);
    if (back) s = talkShot(up(where(v.b)), up(where(v.a)), s.yaw, clear);
    return { from: eyeOf(s), look: s.at };
  }
  const p = where(v.who), high = 1.2, far = 7;
  if (!isProp(v.who)) return closeShot(p, others(v.who), clear);
  const look = { x: p.x, y: p.y + high, z: p.z };
  let from = look;
  for (const turn of [0.5, -0.5, 1, -1, 0]) {
    from = { x: p.x + Math.sin(p.yaw + turn) * far, y: p.y + high + 1.4, z: p.z + Math.cos(p.yaw + turn) * far };
    if (clear(from, look)) break;
  }
  return { from, look };
}

/** Story mode: how far the sun is once a scene has turned the day to evening. */
const STORY_EVENING = 0.93;
/** Story mode: a foggy day is one you can see from close by. */
const STORY_FOG = 0.4;
/** M41: how much further you see in fog with an owl along. */
const OWL_FOG = 1.6;
const VISIT_ICONS: Record<VisitItem, string> = { letterbox: '📮', flower: '🌼', shell: '🐚', feather: '🪶', herb: '🌿', mark: '🪨', beacon: '📍', letter: '✉️' };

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
  } else if (item === 'mark') {
    // Ragnar's mark (M15): a stone with a carved envelope and an arrow pointing along an old route.
    add(new THREE.DodecahedronGeometry(0.42, 0).scale(1, 0.75, 0.8), '#9a958c', 0, 0.3, 0);
    add(new THREE.BoxGeometry(0.34, 0.22, 0.04), '#e8e2d4', 0, 0.38, 0.33);
    add(new THREE.ConeGeometry(0.06, 0.16, 3).rotateZ(-Math.PI / 2), '#d9506a', 0.26, 0.38, 0.33);
  } else if (item === 'beacon' || item === 'letter') {
    if (item === 'letter') {
      // One that blew away: white, and big enough to be seen across a harbour.
      const e = add(new THREE.BoxGeometry(0.62, 0.42, 0.05), '#fffdf6', 0, 0.95, 0);
      e.rotation.x = -0.3;
      const flap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 3).rotateZ(Math.PI).scale(1, 1, 0.12), kit.variant('#e2d4b8'));
      flap.position.set(0, 0.1, 0.03);
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.02), kit.variant('#c8402f'));
      seal.position.set(-0.2, 0.1, -0.035);
      e.add(flap, seal);
    }
    // Somewhere to get to: a pillar of light, seen over the houses.
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 26, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    light.position.y = 13;
    g.add(light);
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
