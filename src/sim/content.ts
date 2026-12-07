import npcData from '../data/npcs.json';
import parcelData from '../data/parcels.json';

export type ParcelTrait = 'fragile' | 'hot' | 'cold' | 'alive' | 'secret' | 'heavy' | 'urgent';
export type ParcelSize = 'small' | 'medium' | 'large' | 'duo';

export interface ParcelDef {
  id: string; name: string; size: ParcelSize; traits: ParcelTrait[]; model: string; weight: number;
  /** NPC who wants it; a random NPC if omitted. */
  recipient?: string;
  /** Hot/cold parcels: starting temperature and seconds to drift to room temperature. */
  startTemp?: number; driftSeconds?: number;
  /** Only appears once this town place is restored. */
  requires?: string;
  /** Not drawn for ordinary days (the rank test letter). */
  special?: 'rankTest';
}

export interface NpcDef {
  id: string; name: string; title: string; district: string; homeSpawn: string; likes: ParcelTrait[];
  /** Render colours. */
  look: { hair: string; coat: string; skin: string };
  /** Only in town once this place is restored. */
  requires?: string;
  lines: { stars: 0 | 1 | 2 | 3; text: string }[];
  heartRewards: { hearts: number; unlock: string; text: string }[];
}

export const parcelDefs = parcelData as unknown as ParcelDef[];
export const npcDefs = npcData as unknown as NpcDef[];

/** Is this NPC / parcel in town, given the restored places? */
export const isAvailable = (d: { requires?: string }, restored: readonly string[]): boolean => !d.requires || restored.includes(d.requires);

export const getParcelDef = (id: string): ParcelDef => {
  const d = parcelDefs.find((p) => p.id === id);
  if (!d) throw new Error(`unknown parcel ${id}`);
  return d;
};
export const getNpcDef = (id: string): NpcDef => {
  const d = npcDefs.find((n) => n.id === id);
  if (!d) throw new Error(`unknown npc ${id}`);
  return d;
};

/** A delivery reaction: every line for that star rating, in file order. */
export const reactionLines = (npc: NpcDef, stars: number): string[] =>
  npc.lines.filter((l) => l.stars === stars).map((l) => l.text);
