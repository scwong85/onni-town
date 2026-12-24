import * as THREE from 'three';
import type { Reaction, ReactionParticles } from '../ui/reactions';

/**
 * The hand-off's world effects (M16), render-only: a confetti burst in the parcel's own colours, and the recipient
 * holding what you brought for a moment and reacting to it (pose, particles). One pool of each, reused.
 */
const CONFETTI = 60;
const SPRITES = 48;
const HOLD_SECONDS = 2.5;

const EMOJI: Partial<Record<ReactionParticles, string>> = { hearts: '❤', notes: '♪', bees: '🐝', petals: '🌸', shoes: '👞', sparkles: '✦' };
const TINT: Partial<Record<ReactionParticles, string>> = { hearts: '#ff5a7a', notes: '#33415c', sparkles: '#ffd34d' };

function emojiTexture(ch: string, tint?: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '48px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  g.lineWidth = 6; g.strokeStyle = '#ffffff';
  g.strokeText(ch, 32, 35);
  g.fillStyle = tint ?? '#ffffff';
  g.fillText(ch, 32, 35);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function puffTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export interface Holder {
  group: THREE.Object3D;
  holdPose(pose: string, t: number, w: number): void;
}

interface Sprite { s: THREE.Sprite; kind: ReactionParticles; life: number; max: number; v: THREE.Vector3; phase: number; size: number; home: THREE.Vector3 }
interface Held { npcId: string; mesh: THREE.Group; r: Reaction; t: number; emitted: number; burst: boolean }

export function createHandoffFx(scene: THREE.Scene, makeParcel: (defId: string) => THREE.Group) {
  // Confetti: one instanced mesh of little paper squares.
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: true }), CONFETTI);
  confetti.frustumCulled = false;
  confetti.count = CONFETTI;
  scene.add(confetti);
  const bits = Array.from({ length: CONFETTI }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < CONFETTI; i++) { confetti.setMatrixAt(i, m4.makeScale(0, 0, 0)); confetti.setColorAt(i, col.set('#ffffff')); }
  let nextBit = 0;

  // Reaction particles: sprites drawn from a few canvas textures.
  const textures = new Map<string, THREE.Texture>();
  const texFor = (k: ReactionParticles) => {
    let t = textures.get(k);
    if (!t) { t = k === 'steam' || k === 'fog' ? puffTexture() : emojiTexture(EMOJI[k] ?? '✦', TINT[k]); textures.set(k, t); }
    return t;
  };
  const sprites: Sprite[] = Array.from({ length: SPRITES }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    return { s, kind: 'none', life: 0, max: 1, v: new THREE.Vector3(), phase: 0, size: 0.3, home: new THREE.Vector3() };
  });
  let nextSprite = 0;

  // Parcel colours, read from its model's materials (outline hulls skipped).
  const colours = new Map<string, string[]>();
  const coloursOf = (defId: string): string[] => {
    let c = colours.get(defId);
    if (!c) {
      const set = new Set<string>();
      makeParcel(defId).traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || (m.parent as THREE.Mesh | null)?.isMesh) return;
        const mat = m.material as THREE.MeshToonMaterial;
        if (mat?.color) set.add(`#${mat.color.getHexString()}`);
      });
      c = set.size ? [...set] : ['#f2a65a', '#ffd34d', '#6fa8dc', '#ff7a8a'];
      colours.set(defId, c);
    }
    return c;
  };

  const held: Held[] = [];
  const meshCache = new Map<string, THREE.Group[]>();
  const takeMesh = (defId: string) => {
    const free = meshCache.get(defId)?.pop();
    const g = free ?? makeParcel(defId);
    if (!g.parent) scene.add(g);
    g.visible = true;
    return g;
  };
  const putMesh = (defId: string, g: THREE.Group) => {
    g.visible = false;
    let l = meshCache.get(defId);
    if (!l) meshCache.set(defId, (l = []));
    l.push(g);
  };

  function emit(kind: ReactionParticles, at: THREE.Vector3, k: number): void {
    if (kind === 'none') return;
    const sp = sprites[nextSprite]!;
    nextSprite = (nextSprite + 1) % SPRITES;
    const mat = sp.s.material as THREE.SpriteMaterial;
    mat.map = texFor(kind);
    mat.opacity = 1;
    mat.needsUpdate = true;
    sp.kind = kind;
    sp.phase = k * 2.399;
    sp.home.copy(at);
    const a = sp.phase;
    sp.s.position.set(at.x + Math.cos(a) * 0.25, at.y + 0.1, at.z + Math.sin(a) * 0.25);
    sp.size = kind === 'fog' ? 0.9 : kind === 'steam' ? 0.35 : kind === 'shoes' ? 0.32 : 0.28;
    sp.max = sp.life = kind === 'fog' ? 2.6 : kind === 'bees' ? 2.4 : 1.6;
    if (kind === 'shoes') sp.v.set(Math.cos(a) * 2.2, 3 + (k % 3), Math.sin(a) * 2.2);
    else if (kind === 'petals') { sp.s.position.y += 1.2; sp.v.set(Math.cos(a) * 0.3, -0.5, Math.sin(a) * 0.3); }
    else if (kind === 'sparkles') sp.v.set(Math.cos(a) * 1.2, 1.4, Math.sin(a) * 1.2);
    else if (kind === 'fog') sp.v.set(Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5);
    else sp.v.set(Math.cos(a) * 0.25, 0.9, Math.sin(a) * 0.25);
    sp.s.visible = true;
  }

  const api = {
    /** Paper confetti from a point, in these colours. */
    burst(at: { x: number; y: number; z: number }, defId: string, n = 40): void {
      const cs = coloursOf(defId);
      for (let k = 0; k < n; k++) {
        const i = nextBit;
        nextBit = (nextBit + 1) % CONFETTI;
        const b = bits[i]!;
        const a = Math.random() * Math.PI * 2, up = 3.2 + Math.random() * 2.6, out = 0.8 + Math.random() * 1.8;
        b.p.set(at.x, at.y, at.z);
        b.v.set(Math.cos(a) * out, up, Math.sin(a) * out);
        b.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        b.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
        b.life = 1.8 + Math.random() * 0.8;
        confetti.setColorAt(i, col.set(cs[k % cs.length]!));
      }
      if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
    },
    /** A small puff of air (Siri's Stay up). */
    puff(at: { x: number; y: number; z: number }): void { const v = new THREE.Vector3(at.x, at.y, at.z); for (let k = 0; k < 6; k++) emit('steam', v, k); },
    /** The recipient holds the parcel and reacts for a couple of seconds. */
    react(npcId: string, defId: string, r: Reaction): void {
      const old = held.findIndex((h) => h.npcId === npcId);
      if (old >= 0) { putMesh(held[old]!.mesh.userData.defId as string, held[old]!.mesh); held.splice(old, 1); }
      const mesh = takeMesh(defId);
      mesh.userData.defId = defId;
      held.push({ npcId, mesh, r, t: 0, emitted: 0, burst: false });
    },
    /** Whether this townsperson is holding something just now. */
    holding: (npcId: string) => held.some((h) => h.npcId === npcId),
    /** How they are holding it, if they are. */
    poseOf: (npcId: string): string | undefined => held.find((h) => h.npcId === npcId)?.r.pose,
    get busy() { return held.length > 0 || bits.some((b) => b.life > 0) || sprites.some((s) => s.life > 0); },
    update(dt: number, holderOf: (npcId: string) => Holder | null): void {
      // Confetti
      let any = false;
      for (let i = 0; i < CONFETTI; i++) {
        const b = bits[i]!;
        if (b.life <= 0) continue;
        any = true;
        b.life -= dt;
        b.v.y -= 7 * dt;
        b.v.multiplyScalar(1 - Math.min(1, dt * (b.v.y < 0 ? 3.2 : 0.8)));
        b.v.x += Math.sin(b.life * 5 + i) * dt * 0.8;
        b.p.addScaledVector(b.v, dt);
        b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
        const s = b.life > 0 ? Math.min(1, b.life * 2) : 0;
        confetti.setMatrixAt(i, m4.compose(b.p, q.setFromEuler(b.r), s > 0 ? one.set(s, s, s) : zero));
      }
      if (any) confetti.instanceMatrix.needsUpdate = true;
      // Held parcels and their poses
      for (let i = held.length - 1; i >= 0; i--) {
        const h = held[i]!;
        h.t += dt;
        const who = holderOf(h.npcId);
        if (h.t > HOLD_SECONDS || !who) {
          putMesh(h.mesh.userData.defId as string, h.mesh);
          held.splice(i, 1);
          continue;
        }
        const w = Math.min(1, h.t * 5, (HOLD_SECONDS - h.t) * 4);
        who.holdPose(h.r.pose, h.t, w);
        const g = who.group;
        const yaw = g.rotation.y;
        const lift = h.r.pose === 'lift' ? 0.75 : h.r.pose === 'play' ? 0.05 : h.r.pose === 'blow' ? 0.45 : 0.15;
        const fwd = h.r.pose === 'hug' || h.r.pose === 'cradle' ? 0.32 : 0.48;
        h.mesh.position.set(g.position.x + Math.sin(yaw) * fwd, g.position.y + lift * w - 0.2, g.position.z + Math.cos(yaw) * fwd);
        h.mesh.rotation.set(0, yaw, h.r.pose === 'play' ? Math.sin(h.t * 5) * 0.15 : 0);
        const sq = h.r.squash ? 1 - Math.max(0, Math.sin(h.t * 9)) * 0.35 : 1;
        h.mesh.scale.set(0.7 / Math.sqrt(sq), 0.7 * sq, 0.7 / Math.sqrt(sq));
        // Particles: a few at first, then a trickle.
        const want = Math.min(14, Math.floor(h.t < 0.3 ? h.t * 20 : 6 + (h.t - 0.3) * 3.5));
        if (h.r.particles === 'shoes') { while (h.emitted < 8) emit('shoes', h.mesh.position, h.emitted++); } // one spill
        else while (h.emitted < want) emit(h.r.particles, h.mesh.position, h.emitted++);
        if (h.r.confetti && h.t > 0.2 && !h.burst) { h.burst = true; api.burst(h.mesh.position, h.mesh.userData.defId as string, 30); }
      }
      // Reaction particles
      for (const sp of sprites) {
        if (sp.life <= 0) continue;
        sp.life -= dt;
        if (sp.life <= 0) { sp.s.visible = false; continue; }
        const k = 1 - sp.life / sp.max;
        const p = sp.s.position;
        if (sp.kind === 'bees') {
          const a = sp.phase + k * 9;
          p.set(sp.home.x + Math.cos(a) * (0.6 + 0.2 * Math.sin(a * 3)), sp.home.y + 0.3 + Math.sin(a * 2) * 0.3, sp.home.z + Math.sin(a) * (0.6 + 0.2 * Math.sin(a * 3)));
        } else {
          if (sp.kind === 'shoes') { sp.v.y -= 9 * dt; if (p.y < sp.home.y - 1.1 && sp.v.y < 0) { sp.v.set(0, 0, 0); p.y = sp.home.y - 1.1; } }
          if (sp.kind === 'notes' || sp.kind === 'hearts') p.x += Math.sin(sp.phase + k * 8) * dt * 0.4;
          p.addScaledVector(sp.v, dt);
        }
        const grow = sp.kind === 'fog' ? 0.6 + k * 1.6 : sp.kind === 'steam' ? 0.6 + k * 1.2 : 1;
        sp.s.scale.setScalar(sp.size * grow);
        (sp.s.material as THREE.SpriteMaterial).opacity = Math.min(1, sp.life * 2) * (sp.kind === 'fog' ? 0.55 : sp.kind === 'steam' ? 0.6 : 1);
      }
    },
  };
  return api;
}
