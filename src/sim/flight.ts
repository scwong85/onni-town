import { VOID_Y, type Level } from './level';
import type { ParcelState } from './parcels';
import type { Vec3 } from './types';

export const THROW = {
  gravity: 22,
  elevation: (40 * Math.PI) / 180,
  /** Seconds of holding THROW for a full-power throw. */
  chargeTime: 0.8,
  minSpeed: 8,
  maxSpeed: 22,
  /** Unassisted throws use 8..20 m/s. */
  freeMaxSpeed: 20,
  aimCone: (40 * Math.PI) / 180,
  aimRange: 24,
  /** Horizontal / vertical reach of a catch, measured from the catcher's body centre. */
  catchRadius: 2,
  catchHeight: 2,
  /** The thrower cannot re-catch the parcel for this many ticks. */
  selfCatchDelay: 24,
  /** Condition lost by a fragile parcel that lands without being caught, or by one lost in the canal. */
  landingDamage: 0.3,
  lostDamage: 0.3,
} as const;

export interface Thrower { id: number; pos: Vec3; facing: number }
export interface Target { id: number; pos: Vec3; vel: Vec3 }

/** Launch velocity for a throw: assisted toward a teammate in the aim cone, else along facing by charge. */
export function aimThrow(thrower: Thrower, charge: number, others: readonly Target[], range = 1): Vec3 {
  const fx = Math.sin(thrower.facing), fz = Math.cos(thrower.facing);
  const th = THROW.elevation, cos = Math.cos(th), sin = Math.sin(th);
  let best: Target | null = null, bestAngle = Infinity;
  for (const o of others) {
    if (o.id === thrower.id) continue;
    const dx = o.pos.x - thrower.pos.x, dz = o.pos.z - thrower.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 2.5 || d > THROW.aimRange * range) continue;
    const angle = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
    if (angle <= THROW.aimCone && angle < bestAngle) { best = o; bestAngle = angle; }
  }
  let dirx = fx, dirz = fz, speed = (THROW.minSpeed + (THROW.freeMaxSpeed - THROW.minSpeed) * charge) * Math.sqrt(range);
  if (best) {
    // Lead the target by the estimated flight time, then solve the speed that lands on its chest.
    let tx = best.pos.x, tz = best.pos.z;
    for (let i = 0; i < 2; i++) {
      const D = Math.hypot(tx - thrower.pos.x, tz - thrower.pos.z);
      const t = D / (Math.max(speed, 1) * cos);
      tx = best.pos.x + best.vel.x * t;
      tz = best.pos.z + best.vel.z * t;
      speed = solveSpeed(D, best.pos.y - thrower.pos.y, th, range);
    }
    const D = Math.hypot(tx - thrower.pos.x, tz - thrower.pos.z) || 1;
    dirx = (tx - thrower.pos.x) / D; dirz = (tz - thrower.pos.z) / D;
    speed = solveSpeed(D, best.pos.y - thrower.pos.y, th, range);
  }
  return { x: dirx * speed * cos, y: speed * sin, z: dirz * speed * cos };
}

/** Speed needed to cover horizontal distance D and height difference dh at launch angle th. */
function solveSpeed(D: number, dh: number, th: number, range = 1): number {
  const max = THROW.maxSpeed * Math.sqrt(range);
  const denom = 2 * Math.cos(th) ** 2 * (D * Math.tan(th) - dh);
  if (denom <= 1e-6) return max;
  return Math.max(THROW.minSpeed, Math.min(max, Math.sqrt((THROW.gravity * D * D) / denom)));
}

export type FlightResult = 'flying' | 'landed' | 'lost';

const inside = (b: Level['boxes'][number], p: Vec3): boolean =>
  Math.abs(p.x - b.pos[0]) < b.size[0] / 2 && Math.abs(p.z - b.pos[2]) < b.size[2] / 2 &&
  p.y > b.pos[1] - b.size[1] / 2 && p.y < b.pos[1] + b.size[1] / 2;

/** Advance a flying parcel one step (ballistic; lands on box tops, stops against box sides). */
/** How much speed a Bank Shot keeps off the wall. */
export const BANK = 0.75;

export function stepFlight(parcel: ParcelState, level: Level, dt: number, wind: { x: number; z: number } = { x: 0, z: 0 }, bounce = false): FlightResult {
  const v = parcel.vel;
  v.y -= THROW.gravity * dt;
  // A gale pushes parcels in the air downwind.
  v.x += wind.x * 0.6 * dt; v.z += wind.z * 0.6 * dt;
  const prev = parcel.pos;
  const next = { x: prev.x + v.x * dt, y: prev.y + v.y * dt, z: prev.z + v.z * dt };
  for (const b of level.boxes) {
    if (b.visual || !inside(b, next)) continue;
    const top = b.pos[1] + b.size[1] / 2;
    if (v.y < 0 && prev.y >= top - 0.05) {
      parcel.pos = { x: next.x, y: top, z: next.z };
      parcel.vel = { x: 0, y: 0, z: 0 };
      return 'landed';
    }
    // Bank Shot (M22 Kai): the first wall it hits sends it back off the side it struck, a little slower.
    if (bounce && !parcel.banked) {
      // It came in through an x face if it was beside the box along x a moment ago; otherwise through a z face.
      if (Math.abs(prev.x - b.pos[0]) > b.size[0] / 2) v.x = -v.x; else v.z = -v.z;
      v.x *= BANK; v.z *= BANK;
      parcel.banked = true;
      next.x = prev.x; next.z = prev.z;
      continue;
    }
    next.x = prev.x; next.z = prev.z; v.x = 0; v.z = 0; // hit a wall: drop straight down
  }
  parcel.pos = next;
  return next.y < VOID_Y ? 'lost' : 'flying';
}
