import { getParcelDef } from './content';
import { MOVEMENT, NO_MODS, type MoveMods } from './players';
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
export function movementMods(self: { id: number; pos: Vec3 }, players: readonly ModPlayer[], parcels: readonly ModParcel[]): MoveMods {
  const held = heldBy(parcels, self.id);
  let speedMul: number = 1, noGlide = false;
  let tether: MoveMods['tether'] = null;
  if (held && isHeavy(held.defId)) {
    noGlide = true;
    if (isDuo(held.defId)) {
      const other = held.holder === self.id ? held.holder2 : held.holder;
      const partner = other === null ? undefined : players.find((q) => q.id === other);
      if (partner) { speedMul = CARRY.duoSpeed; tether = { pos: partner.pos, max: CARRY.tetherMax }; }
      else speedMul = 0; // lifted one end, waiting for a partner
    } else speedMul = CARRY.heavySpeed;
  }
  let jumpSpeed: number = MOVEMENT.jumpSpeed;
  for (const q of players) {
    if (q.id === self.id || !q.boosting) continue;
    if (horizontalDist(q.pos, self.pos) <= CARRY.boostRadius && Math.abs(q.pos.y - self.pos.y) < 1.2) jumpSpeed = MOVEMENT.boostJumpSpeed;
  }
  if (speedMul === 1 && !noGlide && !tether && jumpSpeed === MOVEMENT.jumpSpeed) return NO_MODS;
  return { speedMul, noGlide, jumpSpeed, tether };
}
