import type { MoveMode } from '../sim/players';

interface Rot { rotation: { x: number; y: number; z: number } }
export interface Rig {
  root: { position: { y: number }; rotation: { x: number; z: number } };
  footL: { position: { y: number; z: number } };
  footR: { position: { y: number; z: number } };
  umbrella: { scale: { setScalar(s: number): unknown } };
  armL?: Rot;
  armR?: Rot;
  head?: Rot;
  scarf?: Rot;
}

/** Procedural animation: idle breathing, run cycle with arm swing, jump tuck, glide with umbrella open, waving scarf. */
export class Animator {
  private t = 0;
  private clock = 0;
  private umbrella = 0;
  constructor(private rig: Rig) {}

  update(mode: MoveMode, horizontalSpeed: number, dt: number): void {
    const r = this.rig;
    const run = Math.min(1, horizontalSpeed / 6);
    this.t += dt * (4 + run * 10);
    this.clock += dt;
    const swing = Math.sin(this.t);
    const target = mode === 'gliding' ? 1 : 0;
    this.umbrella += (target - this.umbrella) * Math.min(1, dt * 14);
    r.umbrella.scale.setScalar(Math.max(0.001, this.umbrella));

    let armL = 0, armR = 0, armSpread = 0, headTilt = 0;
    if (mode === 'grounded') {
      r.root.position.y = Math.abs(swing) * 0.08 * run + Math.sin(this.t * 0.5) * 0.015 * (1 - run);
      r.root.rotation.x = run * 0.12;
      r.footL.position.y = Math.max(0, swing) * 0.16 * run + 0.1;
      r.footR.position.y = Math.max(0, -swing) * 0.16 * run + 0.1;
      r.footL.position.z = swing * 0.18 * run;
      r.footR.position.z = -swing * 0.18 * run;
      armL = -swing * 0.9 * run + Math.sin(this.clock * 1.6) * 0.04;
      armR = swing * 0.9 * run - Math.sin(this.clock * 1.6) * 0.04;
      headTilt = Math.sin(this.clock * 1.1) * 0.04 * (1 - run);
    } else if (mode === 'airborne') {
      r.root.position.y = 0; r.root.rotation.x = 0.05;
      r.footL.position.y = 0.28; r.footR.position.y = 0.22;
      r.footL.position.z = 0.1; r.footR.position.z = -0.1;
      armL = -0.6; armR = -0.6; armSpread = 0.55;
    } else if (mode === 'dashing') {
      // Gale dash: lean into the wind, arms swept back.
      r.root.position.y = 0.05; r.root.rotation.x = 0.45;
      r.footL.position.y = 0.3; r.footR.position.y = 0.18;
      r.footL.position.z = -0.15; r.footR.position.z = -0.25;
      armL = 1.1; armR = 1.1; armSpread = 0.35;
    } else {
      r.root.position.y = Math.sin(this.t * 0.6) * 0.03; r.root.rotation.x = 0;
      r.footL.position.y = 0.05; r.footR.position.y = 0.05;
      r.footL.position.z = Math.sin(this.t) * 0.06; r.footR.position.z = -Math.sin(this.t) * 0.06;
      armL = -2.7; armR = -2.7; armSpread = 0.12; // reaching up to the umbrella handle
    }
    const k = Math.min(1, dt * 16);
    const ease = (o: Rot | undefined, x: number, z: number) => {
      if (!o) return;
      o.rotation.x += (x - o.rotation.x) * k;
      o.rotation.z += (z - o.rotation.z) * k;
    };
    ease(r.armL, armL, -armSpread);
    ease(r.armR, armR, armSpread);
    if (r.head) { r.head.rotation.z += (headTilt - r.head.rotation.z) * k; r.head.rotation.x = run * 0.06; }
    if (r.scarf) r.scarf.rotation.x = 0.15 + run * 0.55 + Math.sin(this.clock * 7 + this.t) * 0.08 * (0.4 + run);
  }
}
