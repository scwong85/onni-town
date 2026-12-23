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
  /** Story scenes: how close the camera comes to two people talking. */
  talk: 0.8,
} as const;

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

  /** `partner`: who the courier is in a story scene with; the camera moves between the two and a little closer. */
  update(courier: Vec3, far: boolean, dt: number, partner?: { x: number; z: number }): void {
    const target = partner ? { x: (courier.x + partner.x) / 2, y: courier.y, z: (courier.z + partner.z) / 2 } : courier;
    const ty = target.y + CAMERA.focusHeight;
    if (!this.initialised) { this.fx = target.x; this.fy = ty; this.fz = target.z; this.initialised = true; }
    const T = CAMERA.smoothTime;
    [this.fx, this.fvx] = smoothDamp(this.fx, target.x, this.fvx, T, dt);
    [this.fy, this.fvy] = smoothDamp(this.fy, ty, this.fvy, T, dt);
    [this.fz, this.fvz] = smoothDamp(this.fz, target.z, this.fvz, T, dt);
    [this.yaw, this.yawVel] = smoothDamp(this.yaw, this.yawTarget, this.yawVel, 0.12, dt);
    [this.dist, this.distVel] = smoothDamp(this.dist, (far ? CAMERA.farDistance : CAMERA.distance) * (partner ? CAMERA.talk : 1) * this.zoom * this.userZoom, this.distVel, 0.4, dt);
    [this.pitch, this.pitchVel] = smoothDamp(this.pitch, this.pitchTarget, this.pitchVel, 0.12, dt);
    this.punchT = Math.max(0, this.punchT - dt);
    const dist = this.dist * (1 - 0.16 * Math.sin(Math.PI * (1 - this.punchT / FollowCamera.PUNCH)) * (this.punchT > 0 ? 1 : 0));
    const h = Math.cos(this.pitch) * dist;
    this.camera.position.set(
      this.fx + Math.sin(this.yaw) * h,
      this.fy + Math.sin(this.pitch) * dist,
      this.fz + Math.cos(this.yaw) * h,
    );
    this.camera.lookAt(this.fx, this.fy, this.fz);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
