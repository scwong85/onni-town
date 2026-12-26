import * as THREE from 'three';
import type { Vec3 } from '../sim/types';

/** Critically damped smoothing (Unity-style SmoothDamp). Returns [value, velocity]. */
export function smoothDamp(current: number, target: number, velocity: number, smoothTime: number, dt: number): [number, number] {
  const omega = 2 / Math.max(1e-4, smoothTime);
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity + omega * change) * dt;
  return [target + (change + temp) * exp, (velocity - omega * temp) * exp];
}

export const CAMERA = {
  pitch: THREE.MathUtils.degToRad(45),
  distance: 10,
  farDistance: 14,
  smoothTime: 0.15,
  yawStep: Math.PI / 4,
  focusHeight: 1.0,
} as const;

/** The conversation shot: over the courier's shoulder, 45° off the line between the two, low and close. */
export const TALK_SHOT = {
  angle: Math.PI / 4,
  /** Standing nearly nose to nose (`near` m apart), the camera comes round to the side, or one hides the other; from `apart` m it is 45°. */
  closeAngle: THREE.MathUtils.degToRad(78), near: 1.1, apart: 2.6,
  pitch: THREE.MathUtils.degToRad(16), distance: 4.4,
  /** Higher views, tried in turn where something stands in the way from both sides. */
  higher: [30, 48].map((d) => THREE.MathUtils.degToRad(d)),
  /** Seconds to glide in and back. */
  ease: 0.28,
} as const;
export interface Shot { yaw: number; pitch: number; at: Vec3; distance: number }

/**
 * Where the camera goes for a conversation: behind the courier, 45° (more when they stand very close) to the side that is nearer to where the player was
 * looking from; the other side, then higher up, if a wall is in the way (`clear`: can this point be seen from that one?).
 */
export function talkShot(me: Vec3, them: Vec3, yawNow: number, clear: (from: Vec3, to: Vec3) => boolean): Shot {
  const back = Math.atan2(me.x - them.x, me.z - them.z), gap = Math.hypot(me.x - them.x, me.z - them.z);
  const at = { x: (me.x + them.x) / 2, y: (me.y + them.y) / 2, z: (me.z + them.z) / 2 };
  const turn = (yaw: number) => Math.abs(Math.atan2(Math.sin(yaw - yawNow), Math.cos(yaw - yawNow)));
  const close = THREE.MathUtils.clamp((TALK_SHOT.apart - gap) / (TALK_SHOT.apart - TALK_SHOT.near), 0, 1), angle = THREE.MathUtils.lerp(TALK_SHOT.angle, TALK_SHOT.closeAngle, close);
  const sides = [back + angle, back - angle].sort((a, b) => turn(a) - turn(b));
  const distance = TALK_SHOT.distance + gap * 0.4;
  for (const pitch of [TALK_SHOT.pitch, ...TALK_SHOT.higher]) for (const yaw of sides) {
    const from = eyeOf({ yaw, pitch, at, distance });
    if (clear(from, me) && clear(from, them)) return { yaw, pitch, at, distance };
  }
  return { yaw: sides[0]!, pitch: TALK_SHOT.higher[1]!, at, distance };
}
/** In a film, whoever stands nearer to the lens than this is left out of the picture. */
export const LENS = 1.25;
/**
 * A film close on somebody's face: from the front, a little to one side; the other side, further round, then nearer, if a wall (`clear`) or
 * somebody else's head (`others`, standing on their feet at these places) is in the way.
 */
export function closeShot(p: Vec3 & { yaw: number }, others: readonly Vec3[], clear: (from: Vec3, to: Vec3) => boolean): { from: Vec3; look: Vec3 } {
  const look = { x: p.x, y: p.y + 1.12, z: p.z }, at = { ...look, y: look.y - 0.12 };
  let first: Vec3 | null = null;
  for (const far of [2.5, 2, 1.7]) for (const turn of [0.5, -0.5, 1, -1, 0]) {
    const dx = Math.sin(p.yaw + turn), dz = Math.cos(p.yaw + turn), from = { x: p.x + dx * far, y: look.y + 0.22, z: p.z + dz * far };
    if (!clear(from, look)) continue;
    first ??= from;
    const hides = others.some((o) => {
      if (Math.abs(o.y - p.y) > 1 || Math.hypot(o.x - from.x, o.z - from.z) < LENS) return false;
      const along = (o.x - p.x) * dx + (o.z - p.z) * dz, off = Math.abs((o.x - p.x) * dz - (o.z - p.z) * dx);
      return along > 0.2 && along < far && off < 0.6;
    });
    if (!hides) return { from, look: at };
  }
  return { from: first ?? { x: p.x + Math.sin(p.yaw) * 2.5, y: look.y + 0.22, z: p.z + Math.cos(p.yaw) * 2.5 }, look: at };
}
export const eyeOf = (s: Shot): Vec3 => ({
  x: s.at.x + Math.sin(s.yaw) * Math.cos(s.pitch) * s.distance, y: s.at.y + Math.sin(s.pitch) * s.distance, z: s.at.z + Math.cos(s.yaw) * Math.cos(s.pitch) * s.distance,
});

/** Follow camera, free to orbit and zoom (the fixed 45° view was removed after M19b); Q/E still turn it 45°. */
// Far plane: past the sky dome (radius 400, centred on the camera) and the clouds, or a low camera sees black sky.
export class FollowCamera {
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.25, 600);
  /** Snapped target yaw; input is converted relative to this so controls stay predictable. */
  yawTarget = 0;
  /** Debug/screenshot zoom multiplier (?zoom=). */
  zoom = 1;
  /** Always true: the camera is always free (kept for the E2E hook). */
  readonly free = true;
  private pitch: number = CAMERA.pitch; private pitchVel = 0; private pitchTarget: number = CAMERA.pitch;
  private userZoom = 1;
  private yaw = 0; private yawVel = 0;
  private fx = 0; private fy = 0; private fz = 0;
  private fvx = 0; private fvy = 0; private fvz = 0;
  private dist: number = CAMERA.distance; private distVel = 0;
  private initialised = false;
  /** Hand-off punch-in (M16): seconds left of a short ease toward the courier and back. */
  private punchT = 0;
  private static readonly PUNCH = 0.4;

  /** How many punch-ins so far (E2E hook). */
  punches = 0;
  punch(): void { this.punchT = FollowCamera.PUNCH; this.punches++; }

  stepYaw(steps: number): void { this.yawTarget += steps * CAMERA.yawStep; }

  orbit(dYaw: number, dPitch: number): void {
    this.yawTarget += dYaw;
    this.pitchTarget = THREE.MathUtils.clamp(this.pitchTarget + dPitch, THREE.MathUtils.degToRad(12), THREE.MathUtils.degToRad(82));
  }

  dolly(f: number): void {
    this.userZoom = THREE.MathUtils.clamp(this.userZoom * f, 0.5, 2.2);
  }

  /** The conversation shot, or null to glide back to the player's own view (which is kept as it was). */
  setShot(s: Shot | null): void { this.shotOn = s !== null; if (s) { if (this.blend < 0.01) this.shot = { ...s }; this.shotTo = s; } }
  get talking(): boolean { return this.shotOn; }
  /** A cut scene has the camera: where it is and looks. `over`: seconds to glide there; without, a cut. Null gives it back. */
  setFilm(v: { from: Vec3; look: Vec3; over: number } | null): void {
    if (v) { this.filmFrom = v.over && this.film ? this.filmNow() : { from: v.from, look: v.look }; this.filmT = 0; }
    this.film = v;
  }
  get filming(): boolean { return this.film !== null; }
  private film: { from: Vec3; look: Vec3; over: number } | null = null;
  private filmFrom: { from: Vec3; look: Vec3 } | null = null; private filmT = 0;
  private filmNow(): { from: Vec3; look: Vec3 } {
    const a = this.filmFrom!, b = this.film!, t = b.over ? Math.min(1, this.filmT / b.over) : 1, k = t * t * (3 - 2 * t);
    const mix = (p: Vec3, q: Vec3): Vec3 => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k });
    return { from: mix(a.from, b.from), look: mix(a.look, b.look) };
  }
  /** Standing under the fireworks: the eye goes low and looks up over the courier's head. */
  skyward = false;
  private sky = 0; private skyVel = 0;
  private shotOn = false; private shot: Shot | null = null; private shotTo: Shot | null = null;
  private blend = 0; private blendVel = 0;

  update(target: Vec3, far: boolean, dt: number): void {
    const ty = target.y + CAMERA.focusHeight;
    if (!this.initialised) { this.fx = target.x; this.fy = ty; this.fz = target.z; this.initialised = true; }
    const T = CAMERA.smoothTime;
    [this.fx, this.fvx] = smoothDamp(this.fx, target.x, this.fvx, T, dt);
    [this.fy, this.fvy] = smoothDamp(this.fy, ty, this.fvy, T, dt);
    [this.fz, this.fvz] = smoothDamp(this.fz, target.z, this.fvz, T, dt);
    [this.yaw, this.yawVel] = smoothDamp(this.yaw, this.yawTarget, this.yawVel, 0.12, dt);
    [this.dist, this.distVel] = smoothDamp(this.dist, (far ? CAMERA.farDistance : CAMERA.distance) * this.zoom * this.userZoom, this.distVel, 0.4, dt);
    [this.pitch, this.pitchVel] = smoothDamp(this.pitch, this.pitchTarget, this.pitchVel, 0.12, dt);
    this.punchT = Math.max(0, this.punchT - dt);
    const dist = this.dist * (1 - 0.16 * Math.sin(Math.PI * (1 - this.punchT / FollowCamera.PUNCH)) * (this.punchT > 0 ? 1 : 0));
    const h = Math.cos(this.pitch) * dist;
    this.camera.position.set(
      this.fx + Math.sin(this.yaw) * h,
      this.fy + Math.sin(this.pitch) * dist,
      this.fz + Math.cos(this.yaw) * h,
    );
    let lx = this.fx, ly = this.fy, lz = this.fz;
    [this.blend, this.blendVel] = smoothDamp(this.blend, this.shotOn ? 1 : 0, this.blendVel, TALK_SHOT.ease, dt);
    if (this.shot && this.shotTo && (this.shotOn || this.blend > 0.002)) {
      // Someone else takes over the conversation: glide to them too, the short way round.
      const s = this.shot, to = this.shotTo, k = 1 - Math.exp(-dt / 0.25);
      s.yaw += Math.atan2(Math.sin(to.yaw - s.yaw), Math.cos(to.yaw - s.yaw)) * k;
      s.pitch += (to.pitch - s.pitch) * k; s.distance += (to.distance - s.distance) * k;
      s.at = { x: s.at.x + (to.at.x - s.at.x) * k, y: s.at.y + (to.at.y - s.at.y) * k, z: s.at.z + (to.at.z - s.at.z) * k };
      // Turned around the two, not flown straight through them.
      const b = this.blend, turn = Math.atan2(Math.sin(s.yaw - this.yaw), Math.cos(s.yaw - this.yaw));
      const at = { x: lx + (s.at.x - lx) * b, y: ly + (s.at.y - ly) * b, z: lz + (s.at.z - lz) * b };
      const e = eyeOf({ yaw: this.yaw + turn * b, pitch: this.pitch + (s.pitch - this.pitch) * b, distance: dist + (s.distance - dist) * b, at });
      this.camera.position.set(e.x, e.y, e.z);
      lx = at.x; ly = at.y; lz = at.z;
    }
    [this.sky, this.skyVel] = smoothDamp(this.sky, this.skyward && !this.shotOn ? 1 : 0, this.skyVel, 0.6, dt);
    if (this.sky > 0.002 && !this.shotOn) {
      const b = this.sky, e = eyeOf({ yaw: this.yaw, pitch: this.pitch + (0.16 - this.pitch) * b, distance: dist + (7.5 - dist) * b, at: { x: lx, y: ly, z: lz } });
      this.camera.position.set(e.x, e.y, e.z);
      ly += 4.6 * b;
    }
    if (this.film) {
      this.filmT += dt;
      const n = this.filmNow();
      this.camera.position.set(n.from.x, n.from.y, n.from.z);
      lx = n.look.x; ly = n.look.y; lz = n.look.z;
    }
    this.camera.lookAt(lx, ly, lz);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
