import data from '../data/testIsland.json';

export interface Box { pos: [number, number, number]; size: [number, number, number]; color: string }
export interface NpcPlacement { id: string; /** Feet position. */ pos: [number, number, number] }
export interface Level {
  spawn: [number, number, number];
  boxes: Box[];
  /** Feet position of the day's parcel. */
  parcelSpawn: [number, number, number];
  npcs: NpcPlacement[];
}

export const level = data as Level;
