import { Button, isDown, type InputFrame } from './input';
import type { PlayerBody } from './physics';
import type { Vec3 } from './types';
import { BASE_PERKS, MAX_RANK, perksFor, type Perks } from './stamps';

/** Single place for movement tuning; Stamps (M5) will modify these. */
export const MOVEMENT = {
  walkSpeed: 6,
  groundAccel: 50,
  airAccel: 20,
  glideSpeed: 7,
  glideAccel: 14,
  gravity: 22,
  jumpSpeed: 8.5,
  glideFall: 2,
  terminalFall: 30,
  coyote: 0.1,
  jumpBuffer: 0.1,
  /** Jump speed when a teammate is boosting you (or on a springboard). */
  boostJumpSpeed: 13.5,
} as const;

/** Kick-sled (rank 3): fast and drifty; much faster on snow. */
export const SLED = { speed: 7.5, snowSpeed: 10.5, accel: 6 } as const;

/** Per-tick modifiers from carrying and boosting (computed by `carry.ts`; the same function runs on guests). */
export interface MoveMods {
  speedMul: number;
  noGlide: boolean;
  jumpSpeed: number;
  /** Two-person carry: never end the tick further than `max` metres (horizontal) from `pos`. */
  tether: { pos: Vec3; max: number } | null;
  glideSpeed: number;
  glideFall: number;
  /** Ground acceleration multiplier (snow is slippery). */
  grip: number;
  /** Added to the glide velocity (gale). */
  wind: { x: number; z: number };
  /** Kick-sled top speed, or 0 when the courier cannot sled right now. */
  sledSpeed: number;
}
export const NO_MODS: MoveMods = {
  speedMul: 1, noGlide: false, jumpSpeed: MOVEMENT.jumpSpeed, tether: null,
  glideSpeed: MOVEMENT.glideSpeed, glideFall: MOVEMENT.glideFall, grip: 1, wind: { x: 0, z: 0 }, sledSpeed: 0,
};

export interface Scene {
  npcId: string;
  stars: number;
  /** Index of the line currently shown. */
  line: number;
  lineCount: number;
}

export type MoveMode = 'grounded' | 'airborne' | 'gliding' | 'sledding';

export interface PlayerState {
  id: number;
  name: string;
  /** False once a guest has left; the slot can be reused. */
  active: boolean;
  pos: Vec3;
  vel: Vec3;
  /** Yaw in radians; forward is (sin, cos) in (x, z). */
  facing: number;
  mode: MoveMode;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  jumpHeldPrev: boolean;
  /** Raw button bits from the previous tick (for press edges). */
  buttonsPrev: number;
  /** Speed at which the player touched down this tick; 0 otherwise. */
  landed: number;
  /** Active delivery dialogue, which locks this player's movement. */
  scene: Scene | null;
  /** 0..1 while THROW is held with a throwable parcel. */
  throwCharge: number;
  throwPrev: boolean;
  /** Seconds left in which an Interact press still counts as a catch attempt. */
  interactBuf: number;
  /** Seconds Interact has been held while standing still with nothing to do. */
  boostHold: number;
  /** Standing ready to give a teammate a leg-up. */
  boosting: boolean;
  /** Courier rank (1–3): 1 cannot glide, 3 can sled. */
  rank: number;
  /** Personal Stamps drafted today. */
  stamps: string[];
  /** Pending Stamp drafts (oldest first): pick one of `offers` with PICK1..3. */
  drafts: { round: number; offers: string[] }[];
  /** Stamps (personal + the team's shared) folded into numbers. */
  perks: Perks;
  /** Breakages ignored so far (Butterfingers Insurance). */
  shieldUsed: number;
}

export function createPlayer(id: number, pos: Vec3, name = `Courier ${id + 1}`, rank = MAX_RANK): PlayerState {
  return {
    rank, stamps: [], drafts: [], perks: rank === MAX_RANK ? { ...BASE_PERKS } : perksFor([], rank), shieldUsed: 0,
    id, name, active: true, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'airborne',
    grounded: false, coyote: 0, jumpBuffer: 0, jumpHeldPrev: false,
    buttonsPrev: 0, landed: 0, scene: null,
    throwCharge: 0, throwPrev: false, interactBuf: 0, boostHold: 0, boosting: false,
  };
}

export function updatePlayer(p: PlayerState, input: InputFrame, dt: number, body: PlayerBody, mods: MoveMods = NO_MODS): void {
  const M = MOVEMENT;
  let dx = input.moveX, dz = input.moveZ;
  const len = Math.hypot(dx, dz);
  if (len > 1) { dx /= len; dz /= len; }
  const hasInput = len > 1e-3;
  if (hasInput) p.facing = Math.atan2(dx, dz);

  const jumpHeld = isDown(input, Button.JUMP);
  const jumpPressed = jumpHeld && !p.jumpHeldPrev;
  p.jumpHeldPrev = jumpHeld;
  p.jumpBuffer = jumpPressed ? M.jumpBuffer : Math.max(0, p.jumpBuffer - dt);
  p.coyote = p.grounded ? M.coyote : Math.max(0, p.coyote - dt);

  if (p.jumpBuffer > 0 && p.coyote > 0) {
    p.vel.y = mods.jumpSpeed;
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.grounded = false;
  }

  const gliding = !p.grounded && p.vel.y < 0 && jumpHeld && !mods.noGlide;
  const sledding = p.grounded && isDown(input, Button.SLED) && mods.sledSpeed > 0;

  // Horizontal: approach a target velocity.
  let tx: number, tz: number, accel: number;
  if (gliding || sledding) {
    const gx = hasInput ? dx : Math.sin(p.facing);
    const gz = hasInput ? dz : Math.cos(p.facing);
    const gl = Math.hypot(gx, gz) || 1;
    const speed = gliding ? mods.glideSpeed : mods.sledSpeed;
    tx = (gx / gl) * speed; tz = (gz / gl) * speed;
    if (gliding) { tx += mods.wind.x; tz += mods.wind.z; }
    accel = gliding ? M.glideAccel : SLED.accel;
  } else {
    tx = dx * M.walkSpeed * mods.speedMul; tz = dz * M.walkSpeed * mods.speedMul;
    accel = p.grounded ? M.groundAccel * mods.grip : M.airAccel;
  }
  const ex = tx - p.vel.x, ez = tz - p.vel.z;
  const el = Math.hypot(ex, ez);
  const maxStep = accel * dt;
  if (el <= maxStep) { p.vel.x = tx; p.vel.z = tz; }
  else { p.vel.x += (ex / el) * maxStep; p.vel.z += (ez / el) * maxStep; }

  if (mods.tether) {
    // Remove the part of the horizontal move that would stretch the tether (or pull back if already stretched).
    const t = mods.tether;
    const ox = p.pos.x - t.pos.x, oz = p.pos.z - t.pos.z;
    const dist = Math.hypot(ox, oz);
    if (dist > 1e-6) {
      const nx = ox / dist, nz = oz / dist;
      const vn = p.vel.x * nx + p.vel.z * nz;
      const allowed = Math.max(-M.walkSpeed, (t.max - dist) / dt);
      if (vn > allowed) { p.vel.x -= (vn - allowed) * nx; p.vel.z -= (vn - allowed) * nz; }
    }
  }

  // Vertical.
  p.vel.y = Math.max(p.vel.y - M.gravity * dt, -M.terminalFall);
  if (gliding) p.vel.y = Math.max(p.vel.y, -mods.glideFall);

  const wasGrounded = p.grounded;
  const preVy = p.vel.y;
  // While standing on the ground, don't push into the floor each tick: snap-to-ground keeps the
  // character planted, and the constant downward nudge made the controller stall horizontal movement.
  const planted = wasGrounded && p.vel.y <= 0;
  const desired = { x: p.vel.x * dt, y: planted ? 0 : p.vel.y * dt, z: p.vel.z * dt };
  const res = body.move(desired);
  p.pos.x += res.movement.x; p.pos.y += res.movement.y; p.pos.z += res.movement.z;
  p.grounded = res.grounded && p.vel.y <= 0;
  p.landed = !wasGrounded && p.grounded ? Math.max(0, -preVy) : 0;
  if (p.grounded) p.vel.y = 0;
  else if (p.vel.y > 0 && res.movement.y < desired.y - 1e-4) p.vel.y = 0; // bonked a ceiling
  p.vel.x = res.movement.x / dt;
  p.vel.z = res.movement.z / dt;

  p.mode = p.grounded ? (sledding ? 'sledding' : 'grounded') : gliding ? 'gliding' : 'airborne';
}
