import type { MoveMode } from '../sim/players';

interface Rot { rotation: { x: number; y: number; z: number } }
export interface Rig {
  root: { position: { y: number }; rotation: { x: number; y?: number; z: number } };
  footL: { position: { y: number; z: number } };
  footR: { position: { y: number; z: number } };
  umbrella: { scale: { setScalar(s: number): unknown } };
  armL?: Rot;
  armR?: Rot;
  head?: Rot;
  scarf?: Rot;
}

/**
 * How a courier moves (M18): each has their own gait and idle. 'ronja' (and everyone else in town) is the original
 * postie trot.
 *  - kai: a bouncy athlete's run; tosses a ball up and down at rest; winds the arm back while charging a throw.
 *  - wilma: an unhurried swaying walk; whistles for her dogs at rest.
 *  - bruno: a heavy, wide-armed stomp that drops hard on each footfall; stretches his back at rest.
 *  - siri: a springy, forward-leaning run; bounces on her toes at rest; flips on an air jump; glides on wings.
 */
export type AnimStyle = 'ronja' | 'kai' | 'wilma' | 'bruno' | 'siri';

interface Gait { cadence: number; bob: number; lean: number; stride: number; lift: number; arms: number; spread: number; sway: number }
const GAITS: Record<AnimStyle, Gait> = {
  ronja: { cadence: 10, bob: 0.08, lean: 0.12, stride: 0.18, lift: 0.16, arms: 0.9, spread: 0, sway: 0 },
  kai: { cadence: 12, bob: 0.13, lean: 0.16, stride: 0.2, lift: 0.2, arms: 1.1, spread: 0.05, sway: 0 },
  wilma: { cadence: 7.5, bob: 0.05, lean: 0.04, stride: 0.15, lift: 0.1, arms: 0.45, spread: 0.1, sway: 0.09 },
  bruno: { cadence: 7, bob: 0.05, lean: 0.08, stride: 0.2, lift: 0.24, arms: 0.55, spread: 0.32, sway: 0.07 },
  siri: { cadence: 13, bob: 0.11, lean: 0.3, stride: 0.22, lift: 0.22, arms: 1.2, spread: 0, sway: 0 },
};

/** Procedural animation: idle breathing, run cycle with arm swing, jump tuck, glide with umbrella open, waving scarf. */
export class Animator {
  private t = 0;
  private clock = 0;
  private umbrella = 0;
  private flip = 0;
  /** Seconds since the courier last moved (idles play after a moment). */
  private still = 0;
  /** A throw being charged, 0..1 (Kai winds up). */
  charge = 0;
  /** A mood tilts the head (character.ts `feel`). */
  moodTilt = 0;
  /** Whether the mood is one that stops the hands (story mode). */
  moodStill = false;
  /** The idle's own beat, 0..1 within its loop, for the props that follow it (Kai's ball). */
  idleBeat = 0;
  /** How far into the idle the courier is (0: walking). */
  idleWeight = 0;
  constructor(private rig: Rig, readonly style: AnimStyle = 'ronja') {}

  /** An air jump just happened: Siri flips. */
  airJump(): void { if (this.style === 'siri' && this.flip <= 0) this.flip = 1; }

  update(mode: MoveMode, horizontalSpeed: number, dt: number): void {
    const r = this.rig, g = GAITS[this.style];
    const run = Math.min(1, horizontalSpeed / 6);
    this.t += dt * (4 + run * g.cadence);
    this.clock += dt;
    this.still = mode === 'grounded' && run < 0.05 ? this.still + dt : 0;
    this.idleWeight += ((this.still > 1.2 ? 1 : 0) - this.idleWeight) * Math.min(1, dt * 4);
    const swing = Math.sin(this.t);
    const target = mode === 'gliding' ? 1 : 0;
    this.umbrella += (target - this.umbrella) * Math.min(1, dt * 14);
    r.umbrella.scale.setScalar(Math.max(0.001, this.umbrella));

    let armL = 0, armR = 0, spreadL = 0, spreadR = 0, headTilt = 0, headNod = run * 0.06, sway = 0;
    if (mode === 'grounded') {
      // Bruno's stomp lands hard: a sharp drop back to the ground on each footfall. The body never goes below
      // the feet line, or he looks sunk into the floor (play test after M19b).
      const bob = this.style === 'bruno' ? Math.sqrt(Math.abs(swing)) * g.bob * run : Math.abs(swing) * g.bob * run;
      r.root.position.y = bob + (0.5 + 0.5 * Math.sin(this.t * 0.5)) * 0.015 * (1 - run);
      r.root.rotation.x = run * g.lean;
      r.footL.position.y = Math.max(0, swing) * g.lift * run + 0.1;
      r.footR.position.y = Math.max(0, -swing) * g.lift * run + 0.1;
      r.footL.position.z = swing * g.stride * run;
      r.footR.position.z = -swing * g.stride * run;
      armL = -swing * g.arms * run + Math.sin(this.clock * 1.6) * 0.04;
      armR = swing * g.arms * run - Math.sin(this.clock * 1.6) * 0.04;
      spreadL = spreadR = g.spread * run;
      sway = swing * g.sway * run;
      headTilt = Math.sin(this.clock * 1.1) * 0.04 * (1 - run);
      this.idle(this.idleWeight);
      const w = this.idleWeight, p = this.pose;
      armL += (p.armL - armL) * w; armR += (p.armR - armR) * w;
      spreadL += (p.spreadL - spreadL) * w; spreadR += (p.spreadR - spreadR) * w;
      headTilt += (p.headTilt - headTilt) * w; headNod += (p.headNod - headNod) * w;
      r.root.position.y += p.rootY * w;
      r.root.rotation.x += p.lean * w;
      sway += p.sway * w;
    } else if (mode === 'airborne') {
      r.root.position.y = 0; r.root.rotation.x = this.style === 'siri' ? 0.2 : 0.05;
      r.footL.position.y = 0.28; r.footR.position.y = 0.22;
      r.footL.position.z = 0.1; r.footR.position.z = -0.1;
      armL = -0.6; armR = -0.6; spreadL = spreadR = 0.55;
      if (this.style === 'kai') { armL = -2.6; armR = -2.6; spreadL = spreadR = 0.25; } // reaching for a catch
      if (this.style === 'bruno') { armL = -0.2; armR = -0.2; spreadL = spreadR = 0.9; r.footL.position.y = 0.18; r.footR.position.y = 0.18; }
    } else if (mode === 'hooking') {
      // M37 Mail Hook: one hand on the line, the legs trailing.
      r.root.position.y = 0; r.root.rotation.x = 0.55;
      r.footL.position.y = 0.3; r.footR.position.y = 0.2;
      r.footL.position.z = -0.2; r.footR.position.z = -0.3;
      armR = -2.9; armL = 0.8; spreadL = 0.5; spreadR = 0.1;
    } else if (mode === 'mantling') {
      // M31 Mantle: arms up on the ledge, one knee coming up, leaning in.
      const k = 0.5 + 0.5 * Math.sin(this.clock * 9);
      r.root.position.y = 0; r.root.rotation.x = 0.35;
      r.footL.position.y = 0.15 + 0.25 * k; r.footR.position.y = 0.1;
      r.footL.position.z = 0.15 * k; r.footR.position.z = -0.1;
      armL = -2.8; armR = -2.8; spreadL = spreadR = 0.2;
        } else if (mode === 'dashing') {
      // Gale dash: lean into the wind, arms swept back.
      r.root.position.y = 0.05; r.root.rotation.x = this.style === 'siri' ? 0.75 : 0.45;
      r.footL.position.y = 0.3; r.footR.position.y = 0.18;
      r.footL.position.z = -0.15; r.footR.position.z = -0.25;
      armL = 1.1; armR = 1.1; spreadL = spreadR = 0.35;
    } else if (this.style === 'siri') {
      // Gliding on wings: arms straight out to the sides, a gentle bank.
      r.root.position.y = Math.sin(this.t * 0.6) * 0.03; r.root.rotation.x = 0.35;
      r.footL.position.y = 0.2; r.footR.position.y = 0.2;
      r.footL.position.z = -0.12; r.footR.position.z = -0.12;
      armL = 0; armR = 0; spreadL = spreadR = 1.45;
      sway = Math.sin(this.clock * 1.3) * 0.12;
    } else {
      r.root.position.y = Math.sin(this.t * 0.6) * 0.03; r.root.rotation.x = 0;
      r.footL.position.y = 0.05; r.footR.position.y = 0.05;
      r.footL.position.z = Math.sin(this.t) * 0.06; r.footR.position.z = -Math.sin(this.t) * 0.06;
      armL = -2.7; armR = -2.7; spreadL = spreadR = 0.12; // reaching up to the umbrella handle
    }
    // Kai winds his throwing arm right back while a throw charges.
    let twist = 0;
    if (this.style === 'kai' && this.charge > 0.02 && mode !== 'gliding') {
      const c = Math.min(1, this.charge);
      armR = armR + (1.9 - armR) * c; spreadR = 0.5 * c; armL = armL + (-1.4 - armL) * c; twist = -0.45 * c;
    }
    // Siri's flip on an air jump: one forward somersault.
    if (this.flip > 0) {
      this.flip = Math.max(0, this.flip - dt / 0.42);
      r.root.rotation.x += (1 - this.flip) * Math.PI * 2;
      if (this.flip === 0) r.root.rotation.x %= Math.PI * 2;
      armL = armR = -0.3; spreadL = spreadR = 0.2;
    }
    const k = Math.min(1, dt * 16);
    const ease = (o: Rot | undefined, x: number, z: number) => {
      if (!o) return;
      o.rotation.x += (x - o.rotation.x) * k;
      o.rotation.z += (z - o.rotation.z) * k;
    };
    ease(r.armL, armL, -spreadL);
    ease(r.armR, armR, spreadR);
    r.root.rotation.z += (sway - r.root.rotation.z) * k;
    if (r.root.rotation.y !== undefined) r.root.rotation.y += (twist - r.root.rotation.y) * k;
    if (r.head) { r.head.rotation.z += (headTilt + this.moodTilt - r.head.rotation.z) * k; r.head.rotation.x = headNod; }
    if (r.scarf) r.scarf.rotation.x = 0.15 + run * 0.55 + Math.sin(this.clock * 7 + this.t) * 0.08 * (0.4 + run);
  }

  private pose = { armL: 0, armR: 0, spreadL: 0, spreadR: 0, headTilt: 0, headNod: 0, rootY: 0, lean: 0, sway: 0 };
  /** The courier's own idle (computed every frame, blended in by `w`). */
  private idle(w: number): void {
    const p = this.pose, c = this.clock, s = Math.sin;
    p.armL = 0; p.armR = 0; p.spreadL = 0; p.spreadR = 0; p.headTilt = s(c * 1.1) * 0.04; p.headNod = 0; p.rootY = 0; p.lean = 0; p.sway = 0;
    if (w <= 0.001) { this.idleBeat = 0; return; }
    switch (this.style) {
      case 'kai': { // toss a ball up and catch it, eyes following it
        const beat = this.moodStill ? 0 : (c % 1.1) / 1.1; // he stops when something has gone in
        this.idleBeat = beat;
        const up = s(beat * Math.PI);
        p.armR = -1.2 - (beat < 0.15 ? (0.15 - beat) * 4 : 0); p.spreadR = 0.15;
        p.headNod = -0.25 * up; p.rootY = Math.max(0, s(c * 5.7)) * 0.02;
        break;
      }
      case 'wilma': { // a gentle sway, and now and then two fingers to the lips for a whistle
        const beat = (c % 5) / 5, whistle = beat > 0.6 && beat < 0.85 ? s(((beat - 0.6) / 0.25) * Math.PI) : 0;
        p.sway = s(c * 1.2) * 0.05;
        p.armR = -2.3 * whistle; p.spreadR = 0.75 * whistle; p.headNod = -0.08 * whistle; p.headTilt += 0.1 * whistle;
        p.armL = -0.25; p.spreadL = 0.1; // resting on the crook
        break;
      }
      case 'bruno': { // big shoulders, then a slow stretch: arms up, lean back
        const beat = (c % 6) / 6, stretch = beat > 0.55 && beat < 0.9 ? s(((beat - 0.55) / 0.35) * Math.PI) : 0;
        p.spreadL = p.spreadR = 0.2 + 0.25 * stretch; p.armL = p.armR = -2.8 * stretch;
        p.lean = -0.18 * stretch; p.headNod = -0.2 * stretch;
        p.rootY = 0.012 + s(c * 1.4) * 0.012;
        break;
      }
      case 'siri': { // bouncing on her toes, ready to go
        p.rootY = Math.abs(s(c * 6)) * 0.07; p.armL = -0.35 + s(c * 6) * 0.15; p.armR = -0.35 - s(c * 6) * 0.15;
        p.spreadL = p.spreadR = 0.15; p.lean = 0.08;
        break;
      }
      default: break;
    }
  }
}
