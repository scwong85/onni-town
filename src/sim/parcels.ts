import { heldBy, isDuo, horizontalDist } from './carry';
import { getNpcDef, getParcelDef } from './content';
import { THROW } from './flight';
import type { Level } from './level';
import { CAPSULE_CENTER_Y } from './physics';
import type { Vec3 } from './types';
import type { ViewParcel } from './view';

export interface ParcelState {
  uid: number; defId: string; recipientId: string;
  /** 0..1 */
  condition: number;
  /** 0..1, drifts to 0.5 (hot parcels start at 1, cold at 0). */
  temperature: number;
  /** Player id, or null if on the ground. */
  holder: number | null;
  /** Second carrier of a two-person parcel. */
  holder2: number | null;
  /** In the air after a throw. */
  flying: boolean;
  vel: Vec3;
  thrownBy: number;
  thrownTick: number;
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
  /** Reach for joining the second end of a two-person parcel. */
  joinRadius: 2.5,
} as const;

export const REWARDS = { warmthPerStar: 1, tipPerStar: 5, goldenTipMultiplier: 2 } as const;

export function spawnParcels(rng: () => number, level: Level, ids: readonly string[] = ['cake']): ParcelState[] {
  return ids.map((id, uid) => {
    const def = getParcelDef(id);
    const npc = level.npcs.find((n) => n.id === def.recipient) ?? level.npcs[Math.floor(rng() * level.npcs.length)]!;
    const [x, y, z] = level.parcels[id] ?? level.parcels.cake!;
    return {
      uid, defId: id, recipientId: npc.id, condition: 1, temperature: def.startTemp ?? 0.5,
      holder: null, holder2: null, flying: false, vel: { x: 0, y: 0, z: 0 }, thrownBy: -1, thrownTick: 0,
      delivered: false, pos: { x, y, z },
    };
  });
}

export const heldParcel = <P extends ViewParcel>(parcels: readonly P[], playerId: number): P | undefined => heldBy(parcels, playerId);

/** Move a hot/cold parcel's temperature toward 0.5. */
export function driftTemperature(parcel: ParcelState, dt: number): void {
  const def = getParcelDef(parcel.defId);
  if (!def.driftSeconds || parcel.delivered) return;
  const step = (0.5 / def.driftSeconds) * dt;
  const t = parcel.temperature;
  parcel.temperature = t > 0.5 ? Math.max(0.5, t - step) : Math.min(0.5, t + step);
}

/** 1 when a hot parcel is hot (or a cold one cold); 0.4 when it has drifted to room temperature. */
export function temperatureQuality(defId: string, temperature: number): number {
  const traits = getParcelDef(defId).traits;
  const dir = traits.includes('hot') ? temperature - 0.5 : traits.includes('cold') ? 0.5 - temperature : null;
  if (dir === null) return 1;
  return Math.max(0.4, Math.min(1, 0.4 + 1.5 * dir));
}

/** A parcel that hits the canal goes back to its spawn, soggy. */
export function resetParcel(parcel: ParcelState, level: Level, damage: number): void {
  const [x, y, z] = level.parcels[parcel.defId] ?? level.parcels.cake!;
  parcel.pos = { x, y, z };
  parcel.holder = null; parcel.holder2 = null;
  parcel.flying = false; parcel.vel = { x: 0, y: 0, z: 0 };
  parcel.condition = Math.max(0, parcel.condition - damage);
}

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
  | { kind: 'join'; parcel: P }
  | { kind: 'catch'; parcel: P }
  | { kind: 'deliver'; parcel: P; npcId: string };

const horizontal = horizontalDist;

/** Midpoint (feet level) of a parcel's carriers, or the single carrier's feet. */
export function carryPoint(parcel: ViewParcel, players: readonly { id: number; pos: Vec3 }[]): Vec3 | null {
  const a = players.find((q) => q.id === parcel.holder), b = players.find((q) => q.id === parcel.holder2);
  const feet = (q: { pos: Vec3 }) => ({ x: q.pos.x, y: q.pos.y - CAPSULE_CENTER_Y, z: q.pos.z });
  if (a && b) { const fa = feet(a), fb = feet(b); return { x: (fa.x + fb.x) / 2, y: (fa.y + fb.y) / 2, z: (fa.z + fb.z) / 2 }; }
  const one = a ?? b;
  return one ? feet(one) : null;
}

/**
 * What Interact would do for this player right now (also drives the on-screen prompt). `players` is needed
 * to find the midpoint of a two-person carry.
 */
export function findInteraction<P extends ViewParcel>(
  parcels: readonly P[], level: Level, p: { id: number; pos: Vec3 }, players: readonly { id: number; pos: Vec3 }[] = [p],
): Interaction<P> | null {
  const feet = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z };
  const held = heldParcel(parcels, p.id);
  if (held) {
    const npc = level.npcs.find((n) => n.id === held.recipientId);
    const at = carryPoint(held, players) ?? feet;
    const ready = !isDuo(held.defId) || (held.holder !== null && held.holder2 !== null);
    if (npc && ready) {
      const npcPos = { x: npc.pos[0], y: npc.pos[1], z: npc.pos[2] };
      if (horizontal(at, npcPos) <= PARCEL.deliverRadius && Math.abs(at.y - npcPos.y) < 2) {
        return { kind: 'deliver', parcel: held, npcId: npc.id };
      }
    }
    return null;
  }
  // Catch a parcel in the air.
  let best: P | null = null;
  let bestD = Infinity;
  for (const pr of parcels) {
    if (!pr.flying || pr.delivered) continue;
    const dy = pr.pos.y + 0.2 - p.pos.y;
    const d = horizontal(p.pos, pr.pos);
    if (d <= THROW.catchRadius && Math.abs(dy) <= THROW.catchHeight && d < bestD) { best = pr; bestD = d; }
  }
  if (best) return { kind: 'catch', parcel: best };
  // Join the second end of a two-person parcel someone else has lifted.
  for (const pr of parcels) {
    if (pr.delivered || pr.flying || !isDuo(pr.defId) || pr.holder === null || pr.holder2 !== null || pr.holder === p.id) continue;
    const d = horizontal(feet, pr.pos);
    if (d <= PARCEL.joinRadius && Math.abs(feet.y - pr.pos.y) < 1.5 && d < bestD) { best = pr; bestD = d; }
  }
  if (best) return { kind: 'join', parcel: best };
  for (const pr of parcels) {
    if (pr.delivered || pr.flying || pr.holder !== null) continue;
    const d = horizontal(feet, pr.pos);
    if (d <= PARCEL.pickupRadius && Math.abs(feet.y - pr.pos.y) < 1.5 && d < bestD) { best = pr; bestD = d; }
  }
  return best ? { kind: 'pickup', parcel: best } : null;
}

export const recipientName = (parcel: ViewParcel): string => getNpcDef(parcel.recipientId).name;
