import data from '../data/testIsland.json';

export interface Box { pos: [number, number, number]; size: [number, number, number]; color: string }
export interface NpcPlacement { id: string; /** Feet position. */ pos: [number, number, number] }
export interface Level {
  spawn: [number, number, number];
  boxes: Box[];
  /** Feet position where each parcel type spawns (also where a lost parcel returns). */
  parcels: Record<string, [number, number, number]>;
  npcs: NpcPlacement[];
  /** Render only: the canal's water surface. */
  water?: Box;
}

export const level = data as unknown as Level;

/** Falling below this height means the canal/void: players respawn, parcels return to their spawn. */
export const VOID_Y = -3;
