import type { MoveMode } from '../sim/players';

export interface Rig {
  root: { position: { y: number }; rotation: { x: number; z: number } };
  footL: { position: { y: number; z: number } };
  footR: { position: { y: number; z: number } };
  umbrella: { scale: { setScalar(s: number): unknown } };
}

/** Procedural animation: idle breathing, run cycle, jump tuck, glide dangle with umbrella open. */
export class Animator {
  private t = 0;
  private umbrella = 0;
  constructor(private rig: Rig) {}

  update(mode: MoveMode, horizontalSpeed: number, dt: number): void {
    const r = this.rig;
    const run = Math.min(1, horizontalSpeed / 6);
    this.t += dt * (4 + run * 10);
    const swing = Math.sin(this.t);
    const target = mode === 'gliding' ? 1 : 0;
    this.umbrella += (target - this.umbrella) * Math.min(1, dt * 14);
    r.umbrella.scale.setScalar(Math.max(0.001, this.umbrella));

    if (mode === 'grounded') {
      r.root.position.y = Math.abs(swing) * 0.08 * run + Math.sin(this.t * 0.5) * 0.015 * (1 - run);
      r.root.rotation.x = run * 0.12;
      r.footL.position.y = Math.max(0, swing) * 0.16 * run + 0.1;
      r.footR.position.y = Math.max(0, -swing) * 0.16 * run + 0.1;
      r.footL.position.z = swing * 0.18 * run;
      r.footR.position.z = -swing * 0.18 * run;
    } else if (mode === 'airborne') {
      r.root.position.y = 0; r.root.rotation.x = 0.05;
      r.footL.position.y = 0.28; r.footR.position.y = 0.22;
      r.footL.position.z = 0.1; r.footR.position.z = -0.1;
    } else {
      r.root.position.y = Math.sin(this.t * 0.6) * 0.03; r.root.rotation.x = 0;
      r.footL.position.y = 0.05; r.footR.position.y = 0.05;
      r.footL.position.z = Math.sin(this.t) * 0.06; r.footR.position.z = -Math.sin(this.t) * 0.06;
    }
  }
}
