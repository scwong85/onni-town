import data from '../data/testIsland.json';
import town from '../data/town.json';

export interface Box {
  pos: [number, number, number]; size: [number, number, number]; color: string;
  /** Material role the art style colours (grass, path, plaza, stone, wood, ...). */
  mat?: string;
  /** Collider only: not drawn (houses and props have their own models). */
  hidden?: boolean;
  /** Drawn only: no collision (paths, kerbs). */
  visual?: boolean;
}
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

const base = data as unknown as Level;
const colliders: Box[] = (town.colliders as { pos: number[]; size: number[] }[]).map((c) => ({
  pos: c.pos as Box['pos'], size: c.size as Box['size'], color: '#000000', hidden: true,
}));

/** Walkable level: the test island plus hidden colliders for buildings and props (see tools/layout.py). */
export const level: Level = { ...base, boxes: [...base.boxes, ...colliders] };

/** Falling below this height means the canal/void: players respawn, parcels return to their spawn. */
export const VOID_Y = -3;
