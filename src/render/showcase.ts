import { CAPSULE_CENTER_Y } from '../sim/physics';
import type { Character } from './character';

/** One beat of the showcase loop. */
export type ShowAct = 'stand' | 'look' | 'walk' | 'run' | 'hop' | 'double' | 'cheer' | 'twirl';

/** How often each beat comes up (after a walk or a run the courier usually stands a moment first). */
const WEIGHTS: [ShowAct, number][] = [['stand', 3], ['look', 2.5], ['walk', 3], ['run', 1], ['hop', 2], ['double', 1], ['cheer', 1.2], ['twirl', 0.8]];
const GRAVITY = 13;

/**
 * UX (courier select): a courier on a little stage, alive on a loop. They stand about (their own idle plays after a
 * moment: Kai's ball, Bruno's stretch), shift their weight and look round, walk or run a few steps and come back,
 * hop (Siri flips on the second jump), cheer and twirl. Drives the game's own animator through `Character.update`
 * with a made-up mode and velocity, like a player in town. Render-only: no sim state is touched.
 */
export class Showcase {
  /** Feet position on the stage (metres; the camera looks at x 0, z 0). */
  x = 0;
  y = 0;
  private z = 0;
  private vy = 0;
  private facing = 0;
  private head = 0;
  act: ShowAct = 'stand';
  private t = 0;
  private dur = 1.5;
  private target = { x: 0, z: 0 };
  private jumped = false;
  private range = 0.6;
  private clock = 0;
  private seed: number;
  /** Reduced motion: stand still, facing you (the idle still breathes and blinks). */
  reduce = false;

  constructor(private char: Character, seed = 1) {
    this.seed = seed || 1;
  }

  /** How far each way a walk may go (from the camera's framing). */
  setRange(r: number): void { this.range = Math.max(0, Math.min(1.2, r)); }

  private rand(): number {
    let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private next(): void {
    const prev = this.act;
    let act: ShowAct = 'stand';
    if ((prev === 'walk' || prev === 'run') && this.rand() < 0.6) act = this.rand() < 0.5 ? 'stand' : 'look';
    else {
      const pool = WEIGHTS.filter(([a]) => a !== prev && !(a === 'run' && this.range < 0.3));
      let r = this.rand() * pool.reduce((s, [, w]) => s + w, 0);
      for (const [a, w] of pool) { r -= w; if (r <= 0) { act = a; break; } }
    }
    this.begin(act);
  }

  private begin(act: ShowAct): void {
    this.act = act;
    this.t = 0;
    this.jumped = false;
    switch (act) {
      case 'stand': this.dur = 2.6 + this.rand() * 2; break;
      case 'look': this.dur = 2.6 + this.rand() * 1.2; break;
      case 'walk': case 'run': {
        // Somewhere else on the stage: across to the other side, or back towards the middle when far out.
        const side = Math.abs(this.x) > this.range * 0.5 ? -Math.sign(this.x) : this.rand() < 0.5 ? -1 : 1;
        this.target = { x: side * this.range * (0.4 + this.rand() * 0.6), z: (this.rand() - 0.5) * 0.5 };
        if (Math.hypot(this.target.x - this.x, this.target.z - this.z) < 0.25) this.target = { x: 0, z: 0 };
        this.dur = 6;
        break;
      }
      case 'hop': case 'double': this.dur = 3; this.vy = 4.4; this.char.express('happy', 1.2); break;
      case 'cheer': this.dur = 1.9; this.char.express('happy', 1.9); break;
      case 'twirl': this.dur = 1.5; break;
    }
  }

  step(dt: number): void {
    this.t += dt;
    this.clock += dt;
    if (this.reduce && this.act !== 'stand') this.begin('stand');
    let mode: 'grounded' | 'airborne' = 'grounded';
    let vx = 0, vz = 0, faceTarget = 0, headTarget = 0, shift = 0;
    switch (this.act) {
      case 'stand':
        // Shifting weight from foot to foot.
        shift = Math.sin(this.clock * 1.3);
        if (this.reduce) { this.x += (0 - this.x) * Math.min(1, dt * 2); this.z += (0 - this.z) * Math.min(1, dt * 2); }
        break;
      case 'look': {
        // Over one shoulder, then the other, then back to you.
        const k = this.t / this.dur;
        headTarget = k < 0.85 ? Math.sin(k / 0.85 * Math.PI * 2) * 0.75 : 0;
        faceTarget = headTarget * 0.35;
        shift = Math.sin(this.clock * 1.1) * 0.6;
        break;
      }
      case 'walk': case 'run': {
        const dx = this.target.x - this.x, dz = this.target.z - this.z, d = Math.hypot(dx, dz);
        const speed = this.act === 'run' ? 3.8 : 1.5;
        if (d < 0.04 || this.t > this.dur) { this.next(); break; }
        // Ease in over the first moment and out at the end, so the stride starts and stops.
        const v = speed * Math.min(1, this.t * 3, d * 3);
        vx = (dx / d) * v; vz = (dz / d) * v;
        this.x += vx * dt; this.z += vz * dt;
        faceTarget = Math.atan2(dx, dz);
        break;
      }
      case 'hop': case 'double': {
        if (this.y > 0 || this.vy > 0) {
          mode = 'airborne';
          // The second jump: a kick upwards at the top (Siri flips).
          if (this.act === 'double' && !this.jumped && this.vy < 0.4) { this.jumped = true; this.vy = 4.6; }
          this.y += this.vy * dt;
          this.vy -= GRAVITY * dt;
          if (this.y <= 0) { this.y = 0; this.vy = 0; this.t = Math.max(this.t, this.dur - 0.5); }
        }
        if (this.t >= this.dur) this.next();
        break;
      }
      case 'cheer': case 'twirl':
        if (this.act === 'twirl') faceTarget = Math.min(1, this.t / this.dur) * Math.PI * 2;
        if (this.t >= this.dur) this.next();
        break;
    }
    if (this.act === 'stand' && this.t >= this.dur && !this.reduce) this.next();
    if (this.act === 'look' && this.t >= this.dur) this.next();
    this.facing = faceTarget;
    this.char.update({ facing: this.facing, mode, vel: { x: vx, y: this.vy, z: vz } }, { x: this.x, y: this.y + CAPSULE_CENTER_Y, z: this.z }, dt);
    if (this.act === 'cheer') {
      // Both arms up for a little cheer, eased in and out.
      const w = Math.min(1, this.t * 4, (this.dur - this.t) * 4);
      this.char.holdPose('lift', this.t, Math.max(0, w));
    }
    // A slow weight shift: a lean onto one foot and back.
    const g = this.char.group;
    g.rotation.z += (shift * 0.035 - g.rotation.z) * Math.min(1, dt * 3);
    this.head += (headTarget - this.head) * Math.min(1, dt * 5);
    this.char.lookAround(this.head);
  }
}
