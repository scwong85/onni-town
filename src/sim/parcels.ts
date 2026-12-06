import { getNpcDef, getParcelDef, parcelDefs } from './content';
import type { Level } from './level';
import { CAPSULE_CENTER_Y } from './physics';
import type { Vec3 } from './types';
import type { ViewParcel } from './view';

export interface ParcelState {
  uid: number; defId: string; recipientId: string;
  /** 0..1 */
  condition: number;
  /** 0..1, drifts to 0.5 (used from M4). */
  temperature: number;
  /** Player id, or null if on the ground. */
  holder: number | null;
  delivered: boolean;
  /** Feet-level position (follows the holder when carried). */
  pos: Vec3;
}

export const PARCEL = {
  pickupRadius: 1.5,
  deliverRadius: 2.2,
  /** Landing speed (m/s) above which a carried fragile parcel is damaged. */
  hardLandingSpeed: 9,
  damageBase: 0.2,
  damagePerExtraSpeed: 0.05,
} as const;

export const REWARDS = { warmthPerStar: 1, tipPerStar: 5, goldenTipMultiplier: 2 } as const;

export function spawnParcels(rng: () => number, level: Level): ParcelState[] {
  const def = parcelDefs[0]!;
  const npc = level.npcs[Math.floor(rng() * level.npcs.length)]!;
  const [x, y, z] = level.parcelSpawn;
  return [{ uid: 0, defId: def.id, recipientId: npc.id, condition: 1, temperature: 0.5, holder: null, delivered: false, pos: { x, y, z } }];
}

export const heldParcel = <P extends ViewParcel>(parcels: readonly P[], playerId: number): P | undefined =>
  parcels.find((p) => p.holder === playerId && !p.delivered);

/** Damage a carried parcel for a hard landing (only fragile parcels are affected). */
export function applyLanding(parcel: ParcelState, landingSpeed: number): void {
  if (!getParcelDef(parcel.defId).traits.includes('fragile')) return;
  if (landingSpeed <= PARCEL.hardLandingSpeed) return;
  const dmg = PARCEL.damageBase + (landingSpeed - PARCEL.hardLandingSpeed) * PARCEL.damagePerExtraSpeed;
  parcel.condition = Math.max(0, parcel.condition - dmg);
}

export interface ScoreInput {
  condition: number;
  /** 1 = ideal (hot/cold parcels, from M4). */
  temperatureQuality?: number;
  onTime?: boolean;
}

/** Quality q = condition * temperature * timing; q >= .85 -> 3, >= .55 -> 2, >= .2 -> 1, else 0. */
export function scoreDelivery({ condition, temperatureQuality = 1, onTime = true }: ScoreInput): 0 | 1 | 2 | 3 {
  const q = condition * temperatureQuality * (onTime ? 1 : 0.7);
  return q >= 0.85 ? 3 : q >= 0.55 ? 2 : q >= 0.2 ? 1 : 0;
}

export function rewardsFor(stars: number, golden: boolean): { warmth: number; tip: number } {
  return {
    warmth: stars * REWARDS.warmthPerStar,
    tip: stars * REWARDS.tipPerStar * (golden ? REWARDS.goldenTipMultiplier : 1),
  };
}

export type Interaction<P extends ViewParcel = ParcelState> =
  | { kind: 'pickup'; parcel: P }
  | { kind: 'deliver'; parcel: P; npcId: string };

const horizontal = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

/** What Interact would do for this player right now (also drives the on-screen prompt). */
export function findInteraction<P extends ViewParcel>(parcels: readonly P[], level: Level, p: { id: number; pos: Vec3 }): Interaction<P> | null {
  const feet = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z };
  const held = heldParcel(parcels, p.id);
  if (held) {
    const npc = level.npcs.find((n) => n.id === held.recipientId);
    if (npc) {
      const npcPos = { x: npc.pos[0], y: npc.pos[1], z: npc.pos[2] };
      if (horizontal(feet, npcPos) <= PARCEL.deliverRadius && Math.abs(feet.y - npcPos.y) < 2) {
        return { kind: 'deliver', parcel: held, npcId: npc.id };
      }
    }
    return null;
  }
  let best: P | null = null;
  let bestD = Infinity;
  for (const pr of parcels) {
    if (pr.delivered || pr.holder !== null) continue;
    const d = horizontal(feet, pr.pos);
    if (d <= PARCEL.pickupRadius && Math.abs(feet.y - pr.pos.y) < 1.5 && d < bestD) { best = pr; bestD = d; }
  }
  return best ? { kind: 'pickup', parcel: best } : null;
}

export const recipientName = (parcel: ViewParcel): string => getNpcDef(parcel.recipientId).name;
