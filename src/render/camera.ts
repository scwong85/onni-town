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

/** Angled follow camera; yaw snaps in 45° steps. */
export class FollowCamera {
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
  /** Snapped target yaw; input is converted relative to this so controls stay predictable. */
  yawTarget = 0;
  /** Debug/screenshot zoom multiplier (?zoom=). */
  zoom = 1;
  private yaw = 0; private yawVel = 0;
  private fx = 0; private fy = 0; private fz = 0;
  private fvx = 0; private fvy = 0; private fvz = 0;
  private dist: number = CAMERA.distance; private distVel = 0;
  private initialised = false;

  stepYaw(steps: number): void { this.yawTarget += steps * CAMERA.yawStep; }

  update(target: Vec3, far: boolean, dt: number): void {
    const ty = target.y + CAMERA.focusHeight;
    if (!this.initialised) { this.fx = target.x; this.fy = ty; this.fz = target.z; this.initialised = true; }
    const T = CAMERA.smoothTime;
    [this.fx, this.fvx] = smoothDamp(this.fx, target.x, this.fvx, T, dt);
    [this.fy, this.fvy] = smoothDamp(this.fy, ty, this.fvy, T, dt);
    [this.fz, this.fvz] = smoothDamp(this.fz, target.z, this.fvz, T, dt);
    [this.yaw, this.yawVel] = smoothDamp(this.yaw, this.yawTarget, this.yawVel, 0.12, dt);
    [this.dist, this.distVel] = smoothDamp(this.dist, (far ? CAMERA.farDistance : CAMERA.distance) * this.zoom, this.distVel, 0.4, dt);
    const h = Math.cos(CAMERA.pitch) * this.dist;
    this.camera.position.set(
      this.fx + Math.sin(this.yaw) * h,
      this.fy + Math.sin(CAMERA.pitch) * this.dist,
      this.fz + Math.cos(this.yaw) * h,
    );
    this.camera.lookAt(this.fx, this.fy, this.fz);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
