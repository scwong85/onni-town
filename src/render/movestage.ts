import * as THREE from 'three';
import type { PetKind } from '../sim/content';
import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { MoveMode } from '../sim/players';
import type { Assets } from './assets';
import { Character, type Outfit } from './character';
import type { Kit } from './kit';
import { BalanceMeter } from './meter';
import { actorAt, floorAt, gaugeAt, keyAt, parcelAt, pressedAt, type Doing, type MoveClip, type MoveGauge, type MovePress, type SetPiece } from './movetrack';
import { PetView, type PetCoat } from './pets';

/** The live picture in "How Wilma moves": plays one little scene on a loop, or shows one moment of it. */
export interface MoveStage {
  play(clip: MoveClip): void;
  /** One moment, standing still (reduced motion, and screenshots); null: play on. */
  still(t: number | null): void;
  /** The second shown, and how long the scene is. */
  now(): { t: number; length: number };
  dispose(): void;
}

export interface MoveStageOptions {
  courier: Outfit;
  npc: (id: string) => Outfit;
  pet: (kind: PetKind, slot: number) => { coat: PetCoat; collar?: string };
  parcel: (def: string) => THREE.Group;
  /** Called when other buttons are down than before. */
  onPress?: (down: readonly MovePress[]) => void;
}

const MODE: Record<Doing | 'stand', MoveMode> = { stand: 'grounded', run: 'grounded', jump: 'airborne', dive: 'airborne', glide: 'gliding', dash: 'dashing', slide: 'sledding', mantle: 'mantling' };
/** Seconds the picture fades out and in again where the loop starts over. */
const FADE = 0.22;
const STEP = 1 / 40;

/**
 * Its own small WebGL renderer on the canvas given, like the wardrobe's turntable, so it never touches the game's
 * render state. Characters, pets and parcels are the game's own models moved by the game's own animator; only the
 * paths are scripted (src/data/moves.json, worked out by movetrack.ts).
 */
export function createMoveStage(canvas: HTMLCanvasElement, kit: Kit, assets: Assets, o: MoveStageOptions): MoveStage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99aabb, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(2, 5, 4);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
  /** What belongs to this stage alone, to free at the end; `mine`: to the scene now playing. */
  const own: { dispose(): void }[] = [];
  let mine: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T, list = mine): T => { list.push(x); return x; };

  // The street: grass, and a paved way with joints, so that you see how fast the ground goes by.
  // They lie on one another: painted in this order, before everything else, so that they never flicker. Only the grass
  // counts as ground, so that what is under it (the end of Wilma's crook) stays hidden.
  const paint = (hex: string, ground = false) => keep(new THREE.MeshLambertMaterial({ color: kit.tone(hex), depthTest: ground, depthWrite: ground }), own);
  const flat = (w: number, d: number, hex: string, order: number) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), own), paint(hex, order === -3));
    m.renderOrder = order;
    scene.add(m);
  };
  flat(900, 900, '#a9cf8c', -3);
  flat(160, 4.6, '#eadfc6', -2);
  {
    const joints = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.07, 4.6).rotateX(-Math.PI / 2), own), paint('#d3c3a0'), 60);
    joints.renderOrder = -1;
    const m = new THREE.Matrix4();
    for (let i = 0; i < 60; i++) joints.setMatrixAt(i, m.makeTranslation((i - 30) * 1.5, 0, 0));
    joints.frustumCulled = false;
    scene.add(joints);
    own.push(joints);
  }
  {
    // Trees and bushes behind, so that a run or a leap shows against something.
    const N = 46, m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3();
    const tree = new THREE.InstancedMesh(keep(new THREE.ConeGeometry(1.1, 3.2, 9).translate(0, 2.2, 0), own), keep(new THREE.MeshLambertMaterial({ color: '#ffffff' }), own), N);
    const trunk = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.16, 0.2, 0.8, 7).translate(0, 0.4, 0), own), keep(new THREE.MeshLambertMaterial({ color: kit.tone('#8a5a3c') }), own), N);
    const bush = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.7, 10, 7).scale(1.3, 0.8, 1), own), keep(new THREE.MeshLambertMaterial({ color: kit.tone('#7fb069') }), own), N);
    for (let i = 0; i < N; i++) {
      const a = ((i * 7919) % 97) / 97, b = ((i * 4549) % 89) / 89, k = 0.75 + 0.5 * b;
      m.compose(at.set((i - N / 2) * 2.3 + a * 1.6, 0, -8 - b * 13), q, size.set(k, k * (0.9 + a * 0.4), k));
      tree.setMatrixAt(i, m); trunk.setMatrixAt(i, m);
      tree.setColorAt(i, kit.tone(i % 3 ? '#79ab62' : '#94bd6c'));
      bush.setMatrixAt(i, m.compose(at.set((i - N / 2) * 2.3 + b * 2, 0.2, -5.2 - a * 5), q, size.setScalar(0.45 + a * 0.5)));
    }
    for (const x of [tree, trunk, bush]) { x.frustumCulled = false; scene.add(x); own.push(x); }
  }
  const shadowGeo = keep(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), own);
  const shadowMat = keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }), own);
  const trailGeo = keep(new THREE.ConeGeometry(0.45, 2.4, 10, 1, true).rotateX(-Math.PI / 2), own);
  const trailMat = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), own);
  const sledGeo = keep(new THREE.BoxGeometry(0.7, 0.08, 1.5), own);
  const bandMat = keep(new THREE.MeshLambertMaterial({ color: 0xd9603b }), own);
  const balance = new BalanceMeter(scene);

  let clip: MoveClip | null = null, group = new THREE.Group();
  let t = 0, sim = -1, held: number | null = null, dead = false, raf = 0, last = performance.now(), down = '', drawn = '';
  interface Shown { id: string; char?: Character; pet?: PetView; shadow: THREE.Mesh; trail?: THREE.Mesh; sled?: THREE.Mesh; feel?: string; size: number }
  let folk: Shown[] = [];
  let parcels: { mesh: THREE.Group; band?: THREE.Mesh }[] = [];
  let pieces: { at: SetPiece; whole: THREE.Group; bits: THREE.Mesh[] }[] = [];
  let labels: THREE.Sprite[] = [];
  let bars: { of: MoveGauge; group: THREE.Group; fill: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];

  const solid = (geo: THREE.BufferGeometry, hex: string, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(keep(geo), kit.variant(hex));
    m.position.set(x, y, z);
    m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(0.8)));
    return m;
  };
  const box = (w: number, h: number, d: number, hex: string, x = 0, y = 0, z = 0) => solid(new THREE.BoxGeometry(w, h, d), hex, x, y, z);
  const build = (s: SetPiece): THREE.Group => {
    const g = new THREE.Group();
    const [w, h, d] = s.size ?? [1, 1, 1];
    if (s.kind === 'block') {
      // A house, cut off where it meets the street: plaster, a row of windows, a roof edge to land on.
      g.add(box(w, h - 0.16, d, s.color ?? '#e8c9a0', 0, (h - 0.16) / 2), box(w + 0.16, 0.16, d + 0.16, '#a65b45', 0, h - 0.08));
      if (h > 1.9) for (let x = -w / 2 + 0.9; x <= w / 2 - 0.8; x += 1.7) g.add(box(0.7, 0.8, 0.06, '#bfe0ec', x, h - 1.05, d / 2 + 0.02));
    } else if (s.kind === 'wall') {
      g.add(box(w, h - 0.1, d, s.color ?? '#b9aea0', 0, (h - 0.1) / 2), box(w + 0.1, 0.1, d + 0.1, '#8f857a', 0, h - 0.05));
    } else if (s.kind === 'crate') {
      g.add(box(w, h, d, '#c08a55', 0, h / 2));
      for (const y of [0.1, h / 2, h - 0.1]) g.add(box(w + 0.04, 0.09, d + 0.04, '#9c6a3c', 0, y));
    } else if (s.kind === 'fence') {
      for (const y of [h * 0.45, h * 0.85]) g.add(box(w, 0.12, d, '#fff6e4', 0, y));
      for (let z = -d / 2 + 0.1; z <= d / 2; z += Math.max(0.5, (d - 0.2) / 3)) g.add(box(w + 0.06, h, 0.12, '#e9ddc4', 0, h / 2, z));
    } else if (s.kind === 'letterbox') {
      g.add(box(0.08, 0.9, 0.08, '#6b4a32', 0, 0.45), box(0.34, 0.26, 0.22, '#c8463c', 0, 1), box(0.02, 0.03, 0.14, '#2a1a14', -0.18, 1.04));
    } else {
      // The Dispatch board: a card with the town's senders on it, one chosen.
      const c = document.createElement('canvas');
      c.width = 256; c.height = 176;
      const x = c.getContext('2d')!;
      x.fillStyle = '#8a5a34'; x.beginPath(); x.roundRect(0, 0, 256, 176, 20); x.fill();
      x.fillStyle = '#f6efe3'; x.beginPath(); x.roundRect(12, 12, 232, 152, 12); x.fill();
      x.strokeStyle = '#c9932e'; x.lineWidth = 7; x.setLineDash([14, 10]);
      x.beginPath(); x.moveTo(128, 128); x.lineTo(58, 62); x.stroke(); x.setLineDash([]);
      for (const [px, py, r, hex] of [[58, 62, 24, '#c9932e'], [190, 58, 15, '#b9b2a4'], [204, 118, 15, '#b9b2a4'], [128, 132, 13, '#33415c']] as const) {
        x.fillStyle = hex; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
      }
      x.fillStyle = '#fff'; x.font = '900 30px Nunito, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✓', 58, 64);
      const tex = keep(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: tex, depthTest: false })));
      sp.scale.set(w, h, 1);
      sp.renderOrder = 20;
      g.add(sp);
    }
    g.position.set(...s.at);
    return g;
  };
  /** Words over the scene, as a pill that always faces you. */
  const pill = (text: string, tone?: 'good' | 'bad') => {
    const c = document.createElement('canvas'), x = c.getContext('2d')!, font = '900 44px Nunito, system-ui, sans-serif';
    x.font = font;
    const w = Math.ceil(x.measureText(text).width) + 48, h = 72;
    c.width = w; c.height = h;
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = tone === 'good' ? '#3f8f5a' : tone === 'bad' ? '#b34a3c' : '#33415c';
    x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 34); x.fill();
    x.fillStyle = '#fffaf2'; x.fillText(text, w / 2, h / 2 + 3);
    const tex = keep(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })));
    s.userData.wide = w / h;
    s.renderOrder = 30;
    return s;
  };

  const clear = () => {
    scene.remove(group);
    for (const x of mine) x.dispose();
    mine = []; folk = []; parcels = []; pieces = []; labels = []; bars = [];
    balance.begin(); balance.end();
    group = new THREE.Group();
  };
  const set = (c: MoveClip) => {
    clear();
    clip = c;
    scene.add(group);
    let slot = 0;
    for (const a of c.actors) {
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      const s: Shown = { id: a.id, shadow, size: a.who === 'pet' ? 0.36 : 0.42 };
      if (a.who === 'pet') {
        const look = o.pet(a.pet!, slot);
        s.pet = new PetView(kit, a.pet!, 1.7 + slot++, look.coat, look.collar);
        group.add(s.pet.group);
      } else {
        s.char = new Character(kit, assets, a.who === 'courier' ? o.courier : o.npc(a.npc!));
        group.add(s.char.group);
        if (a.who === 'courier') {
          s.trail = new THREE.Mesh(trailGeo, trailMat);
          s.sled = new THREE.Mesh(sledGeo, kit.variant('#9a6b48'));
          group.add(s.trail, s.sled);
        }
      }
      group.add(shadow);
      folk.push(s);
    }
    for (const q of c.parcels ?? []) {
      const mesh = o.parcel(q.def);
      let band: THREE.Mesh | undefined;
      if (q.band !== undefined) {
        const b = new THREE.Box3().setFromObject(mesh), size = b.getSize(new THREE.Vector3());
        band = new THREE.Mesh(keep(new THREE.BoxGeometry(size.x + 0.04, Math.max(0.05, size.y * 0.22), size.z + 0.04)), bandMat);
        b.getCenter(band.position);
        mesh.add(band);
      }
      group.add(mesh);
      parcels.push({ mesh, ...(band ? { band } : {}) });
    }
    for (const s of c.set ?? []) {
      const whole = build(s), bits: THREE.Mesh[] = [];
      group.add(whole);
      if (s.burst !== undefined) {
        const [w, h, d] = s.size ?? [1, 1, 1];
        for (let i = 0; i < 9; i++) {
          const m = box(0.5, 0.09, 0.16, i % 2 ? '#c08a55' : s.kind === 'fence' ? '#fff6e4' : '#9c6a3c');
          m.userData.from = [s.at[0] + ((i % 3) - 1) * w * 0.3, s.at[1] + h * (0.3 + 0.3 * (i % 3)), s.at[2] + (Math.floor(i / 3) - 1) * d * 0.35];
          m.userData.to = [((i * 7) % 5) * 0.7 + 0.8, 2 + ((i * 3) % 4), (Math.floor(i / 3) - 1) * 2.4 + ((i % 2) - 0.5)];
          group.add(m);
          bits.push(m);
        }
      }
      pieces.push({ at: s, whole, bits });
    }
    for (const l of c.labels ?? []) { const s = pill(l.text, l.tone); group.add(s); labels.push(s); }
    for (const g of c.gauges ?? []) {
      if (g.kind === 'balance') continue;
      const bar = new THREE.Group(), mat = keep(new THREE.MeshBasicMaterial({ color: '#f2a65a', depthTest: false, transparent: true }));
      const back = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.3, 0.24)), keep(new THREE.MeshBasicMaterial({ color: '#2b2420', depthTest: false, transparent: true, opacity: 0.8 })));
      const fill = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.2, 0.14).translate(0.6, 0, 0)), mat);
      back.renderOrder = 25; fill.renderOrder = 26;
      fill.position.set(-0.6, 0, 0.001);
      bar.add(back, fill);
      if (g.kind === 'pulse') {
        // The top of the pulse, where to let go.
        const top = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.12, 0.24)), keep(new THREE.MeshBasicMaterial({ color: '#6cbf5a', depthTest: false, transparent: true })));
        top.position.set(0.54, 0, 0.002); top.renderOrder = 27;
        bar.add(top);
      }
      group.add(bar);
      bars.push({ of: g, group: bar, fill, mat });
    }
    t = 0; sim = -1; drawn = '';
  };

  /** Move the figures on by `dt` to the second `at` (the animator eases, so it needs the way there too). */
  const advance = (at: number, dt: number) => {
    const c = clip!;
    folk.forEach((s, n) => {
      const p = actorAt(c, s.id, at), [x, y, z] = p.pos;
      if (s.pet) {
        const carrying = (c.parcels ?? []).some((q) => { const k = q.track[keyAt(q.track, at)]!; return k.by === s.id && !k.gone && !k.fly; });
        if (sim < 0) s.pet.yaw = p.facing;
        s.pet.update({ x, y, z }, p.facing, p.doing !== 'stand', carrying, dt, at + n);
        return;
      }
      const ch = s.char!;
      // (A long first step: they start the scene already looking the right way.)
      if (sim < 0) ch.update({ facing: p.facing, mode: 'grounded', vel: { x: 0, y: 0, z: 0 } }, { x, y: y + CAPSULE_CENTER_Y, z }, 0.2);
      const g = (c.gauges ?? []).find((q) => q.on === s.id && q.kind !== 'balance' && at >= q.t && at < q.until);
      const winding = g && pressedAt(c, at).some((q) => q.action === 'throw') ? gaugeAt(g, at) : 0;
      ch.effort = p.key.feel === 'effort';
      ch.update({ facing: p.facing, mode: MODE[p.doing], vel: { x: p.vel[0], y: p.vel[1], z: p.vel[2] }, throwCharge: winding }, { x, y: y + CAPSULE_CENTER_Y, z }, dt);
      if (p.key.pose) ch.holdPose(p.key.pose, p.since, Math.max(0, Math.min(1, p.since * 6, p.left * 6)));
      const feel = p.key.feel && p.key.feel !== 'effort' ? `${p.key.t}` : '';
      if (feel && feel !== s.feel) ch.express(p.key.feel as 'happy' | 'oops', 1.4);
      s.feel = feel;
    });
    sim = at;
  };
  const to = new THREE.Vector3(), head = new THREE.Vector3();
  const aim = (at: number) => {
    const v = clip!.view, w = canvas.clientWidth || 400, h = canvas.clientHeight || 260;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    cam.aspect = w / h;
    to.set(...v.at);
    if (v.follow) { const p = actorAt(clip!, 'me', at).pos; to.x += p[0] * v.follow; to.z += p[2] * v.follow; }
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), yaw = THREE.MathUtils.degToRad(v.yaw ?? 18), pitch = THREE.MathUtils.degToRad(v.pitch ?? 12);
    const d = Math.max(v.tall / 2 / tan, v.wide / 2 / (tan * cam.aspect));
    cam.position.set(to.x + Math.sin(yaw) * Math.cos(pitch) * d, to.y + Math.sin(pitch) * d, to.z + Math.cos(yaw) * Math.cos(pitch) * d);
    cam.lookAt(to);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return d;
  };
  /** Everything that follows from the second alone, and the picture. */
  const draw = (at: number) => {
    const c = clip!, far = aim(at);
    /** Words and bars keep their size on the screen, whatever the camera's distance. */
    const unit = Math.min(1.5, Math.max(0.5, far * 0.052));
    for (const s of folk) {
      const p = actorAt(c, s.id, at), floor = floorAt(c, p.pos[0], p.pos[1], p.pos[2], at);
      s.shadow.position.set(p.pos[0], floor + 0.012, p.pos[2]);
      s.shadow.scale.setScalar(s.size * Math.max(0.5, 1 - (p.pos[1] - floor) * 0.12));
      const wind = p.key.wind ?? 0;
      if (s.trail) {
        const speed = Math.hypot(p.vel[0], p.vel[2]);
        s.trail.visible = p.doing === 'dash' || (wind > 0 && speed > 3);
        const long = wind && p.doing !== 'dash' ? 0.45 + wind * 0.25 : 1, back = 0.1 + 1.2 * long;
        s.trail.scale.set(0.6 + long * 0.4, 0.6 + long * 0.4, long);
        s.trail.position.set(p.pos[0] - Math.sin(p.facing) * back, p.pos[1] + CAPSULE_CENTER_Y, p.pos[2] - Math.cos(p.facing) * back);
        s.trail.rotation.y = p.facing;
      }
      if (s.sled) { s.sled.visible = p.doing === 'slide'; s.sled.position.set(p.pos[0], p.pos[1] + 0.06, p.pos[2]); s.sled.rotation.y = p.facing; }
    }
    const sway = (c.gauges ?? []).find((g) => g.kind === 'balance'), lean = sway ? gaugeAt(sway, at) : 0;
    (c.parcels ?? []).forEach((q, i) => {
      const { mesh, band } = parcels[i]!, p = parcelAt(c, q, at), by = p.key.by ? actorAt(c, p.key.by, at) : null, as = p.key.as ?? 'hand', n = p.key.k ?? 0;
      mesh.visible = p.shown;
      if (!p.shown) return;
      mesh.position.set(...p.pos);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.setScalar(1);
      if (p.flying) mesh.rotation.x = at * 9;
      else if (by) {
        mesh.rotation.y = by.facing + (as === 'stack' ? n * 0.25 : 0);
        mesh.scale.setScalar(as === 'back' || as === 'juggle' ? 0.6 : as === 'bag' ? 0.5 : as === 'stack' ? 0.8 : 1);
        if (as === 'back') folk.find((s) => s.id === p.key.by)?.pet?.ridePoint(n, mesh.position);
        if (as === 'juggle') mesh.rotation.set(at * 4 + n * Math.PI, by.facing, 0);
        if (as === 'stack') {
          // The tower leans as it does in town (scene.ts), a little more so that the small picture shows it.
          const mag = Math.abs(lean), off = Math.sin(at * 3 + n) * (0.03 + 0.12 * mag) * (n + 1) * Math.min(1, Math.max(mag, Math.hypot(by.vel[0], by.vel[2]) / 4)) * 0.6 - lean * 0.1 * (n + 1);
          mesh.position.x += Math.cos(by.facing) * off;
          mesh.position.z -= Math.sin(by.facing) * off;
          mesh.rotation.z = off;
        }
      }
      if (band) band.visible = at >= q.band!;
    });
    for (const p of pieces) {
      const s = p.at, broken = s.burst !== undefined && at >= s.burst;
      p.whole.visible = !broken && at >= (s.from ?? 0) && at < (s.until ?? Infinity);
      p.bits.forEach((m, i) => {
        const u = broken ? at - s.burst! : -1;
        m.visible = u >= 0 && u < 1.6;
        if (!m.visible) return;
        const [x, y, z] = m.userData.from as number[], [vx, vy, vz] = m.userData.to as number[];
        const fallen = (vy! + Math.sqrt(vy! * vy! + 44 * y!)) / 22, k = Math.min(u, fallen);
        m.position.set(x! + vx! * k, Math.max(0.05, y! + vy! * k - 11 * k * k), z! + vz! * k);
        m.rotation.set(k * (3 + i), i, u >= fallen ? 0 : k * 5);
        if (u >= fallen) m.rotation.x = 0;
      });
    }
    (c.labels ?? []).forEach((l, i) => {
      const s = labels[i]!;
      s.visible = at >= l.t && at < l.until;
      if (!s.visible) return;
      const p = l.on ? actorAt(c, l.on, at).pos : l.at ?? [0, 0, 0];
      const pop = held !== null ? 1 : Math.min(1, (at - l.t) * 8 + 0.4);
      s.position.set(p[0], p[1] + (l.on ? l.up ?? 2.35 : 0), p[2]);
      s.scale.set(unit * 0.62 * (s.userData.wide as number) * pop, unit * 0.62 * pop, 1);
    });
    for (const b of bars) {
      const g = b.of, v = gaugeAt(g, at), p = actorAt(c, g.on, at).pos;
      b.group.visible = at >= g.t && at < g.until;
      b.group.position.set(p[0], p[1] + 2.3, p[2]);
      b.group.quaternion.copy(cam.quaternion);
      b.group.scale.setScalar(unit * 1.35);
      b.fill.scale.x = Math.max(0.001, v);
      b.mat.color.set(v >= 0.9 ? '#6cbf5a' : '#f2a65a');
    }
    balance.begin();
    if (sway && at >= sway.t && at < sway.until) {
      const p = actorAt(c, sway.on, at).pos;
      balance.show(0, head.set(p[0], p[1] + 2.5, p[2]), lean, Boolean(sway.braced && at >= sway.braced[0] && at < sway.braced[1]));
    }
    balance.end();
    const now = pressedAt(c, at), key = now.map((q) => `${q.action}${q.row ?? ''}`).join();
    if (key !== down) { down = key; o.onPress?.(now); }
    canvas.dataset.clip = c.id;
    canvas.dataset.t = at.toFixed(2);
    canvas.style.opacity = held !== null ? '1' : String(Math.max(0, Math.min(1, at / FADE, (c.length - at) / FADE)));
    renderer.render(scene, cam);
  };
  /** Play up to `at` from wherever the figures are, in small steps. */
  const reach = (at: number) => {
    if (at < sim) sim = -1;
    if (sim < 0) advance(0, STEP);
    while (sim < at - 1e-6) { const dt = Math.min(STEP, at - sim); advance(sim + dt, dt); }
  };
  const frame = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!clip || !canvas.isConnected) return;
    if (held !== null) {
      // A still needs drawing once (and again when the window changes).
      const key = `${clip.id}|${held}|${canvas.clientWidth}x${canvas.clientHeight}`;
      if (key === drawn) return;
      reach(held); draw(held);
      drawn = key;
      return;
    }
    t += dt;
    if (t >= clip.length) { t = 0; sim = -1; }
    reach(t); draw(t);
  };
  raf = requestAnimationFrame(frame);

  return {
    play(c) { set(c); },
    still(at) { if (at === null && held !== null) { t = held; drawn = ''; } held = at === null || !clip ? null : Math.max(0, Math.min(clip.length, at)); },
    now: () => ({ t: held ?? t, length: clip?.length ?? 0 }),
    dispose() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      clear();
      for (const x of own) x.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
