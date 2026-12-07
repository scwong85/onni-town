import { getParcelDef } from './content';
import { CLEAR_ENV, type Env } from './dayplan';
import { MOVEMENT, NO_MODS, SLED, type MoveMods } from './players';
import { BASE_PERKS, type Perks } from './stamps';
import type { Vec3 } from './types';

export const CARRY = {
  /** Walk speed multiplier while carrying a heavy / two-person parcel. */
  heavySpeed: 0.75,
  duoSpeed: 0.65,
  /** Max horizontal distance between two carriers. */
  tetherMax: 2.6,
  /** A teammate this close (horizontally) and level with a booster gets the boosted jump. */
  boostRadius: 1.4,
  /** Interact held this long while standing still makes you a booster. */
  boostHold: 0.3,
  /** Standing this close to a springboard gives the boosted jump. */
  springRadius: 1.0,
} as const;

export interface ModPlayer { id: number; pos: Vec3; boosting: boolean }
export interface ModParcel { defId: string; holder: number | null; holder2: number | null; delivered: boolean }

export const isDuo = (defId: string): boolean => getParcelDef(defId).size === 'duo';
export const isHeavy = (defId: string): boolean => getParcelDef(defId).traits.includes('heavy') || isDuo(defId);
/** Small and medium, non-heavy parcels can be thrown. */
export const isThrowable = (defId: string): boolean => !isHeavy(defId);

/** The parcel this player holds (either end of a two-person parcel). */
export const heldBy = <P extends { holder: number | null; holder2: number | null; delivered: boolean }>(parcels: readonly P[], id: number): P | undefined =>
  parcels.find((p) => !p.delivered && (p.holder === id || p.holder2 === id));

export const horizontalDist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Movement modifiers for one player. Used by the host sim and, with the latest snapshot's data, by the
 * guest's prediction, so both apply the same rules.
 */
export function movementMods(
  self: { id: number; pos: Vec3 }, players: readonly ModPlayer[], parcels: readonly ModParcel[],
  perks: Perks = BASE_PERKS, env: Env = CLEAR_ENV, springboards: readonly (readonly number[])[] = [],
): MoveMods {
  const held = heldBy(parcels, self.id);
  let speedMul: number = perks.walk, noGlide = perks.canGlide < 1, heavy = false;
  let tether: MoveMods['tether'] = null;
  if (held && isHeavy(held.defId)) {
    noGlide = true;
    heavy = true;
    if (isDuo(held.defId)) {
      const other = held.holder === self.id ? held.holder2 : held.holder;
      const partner = other === null ? undefined : players.find((q) => q.id === other);
      if (partner) { speedMul = Math.min(1, CARRY.duoSpeed * perks.heavy); tether = { pos: partner.pos, max: CARRY.tetherMax }; }
      else speedMul = 0; // lifted one end, waiting for a partner
    } else speedMul = Math.min(1, CARRY.heavySpeed * perks.heavy);
  }
  let jumpSpeed: number = MOVEMENT.jumpSpeed;
  for (const q of players) {
    if (q.id === self.id || !q.boosting) continue;
    if (horizontalDist(q.pos, self.pos) <= CARRY.boostRadius && Math.abs(q.pos.y - self.pos.y) < 1.2) jumpSpeed = MOVEMENT.boostJumpSpeed;
  }
  const feetY = self.pos.y - 0.9;
  for (const b of springboards) {
    if (Math.hypot(b[0]! - self.pos.x, b[2]! - self.pos.z) <= CARRY.springRadius && Math.abs(feetY - b[1]!) < 0.8) jumpSpeed = MOVEMENT.boostJumpSpeed;
  }
  const mods: MoveMods = {
    ...NO_MODS, speedMul, noGlide, jumpSpeed: jumpSpeed * perks.jump, tether,
    glideSpeed: MOVEMENT.glideSpeed * perks.glideSpeed, glideFall: MOVEMENT.glideFall * perks.glideFall,
    grip: env.grip, wind: env.wind,
    sledSpeed: perks.canSled >= 1 && !heavy ? (env.snow || perks.sledAnywhere >= 1 ? SLED.snowSpeed : SLED.speed) : 0,
  };
  return mods;
}
