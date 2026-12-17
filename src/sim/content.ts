import npcData from '../data/npcs.json';
import parcelData from '../data/parcels.json';
import cosmeticData from '../data/cosmetics.json';
import gearData from '../data/gear.json';
import petData from '../data/pets.json';
import shopData from '../data/shops.json';
import scenarioData from '../data/scenarios.json';
import type { ScenarioDef } from './scenario';

export type ParcelTrait = 'fragile' | 'hot' | 'cold' | 'alive' | 'secret' | 'heavy' | 'urgent';
export type ParcelSize = 'small' | 'medium' | 'large' | 'duo';

export interface ParcelDef {
  /** What the sender says as they hand it over (the funny ones, play test after M15). */
  note?: string;
  id: string; name: string; size: ParcelSize; traits: ParcelTrait[]; model: string; weight: number;
  /** Tip multiple for how heavy it is, in place of the one its size gives (tips plan §2.2). `weight` is how often it turns up. */
  heft?: number;
  /** NPC who wants it; a random NPC if omitted. */
  recipient?: string;
  /** Who hands it over on planned days, in order of preference (Halla at the post office if none is in town). */
  senders?: string[];
  /** Hot/cold parcels: starting temperature and seconds to drift to room temperature. */
  startTemp?: number; driftSeconds?: number;
  /** Only appears once this town place is restored. */
  requires?: string;
  /** Not drawn for ordinary days (the rank test letter). */
  special?: 'rankTest' | 'quest' | 'surprise' | 'festival' | 'haul';
}

export interface NpcDef {
  id: string; name: string; title: string; district: string; homeSpawn: string; likes: ParcelTrait[];
  /** A ferry visitor (M14): in town on some days only (`requires: "visitor:<id>"`, which planDay adds to the day). */
  visitor?: boolean;
  /** Render colours. */
  look: {
    hair: string; coat: string; skin: string;
    /** Headwear (render only), face extras, and body height/width multipliers: so townsfolk read apart. */
    hat?: { id: string; colors: string[] }; extras?: { id: string; color?: string }[]; height?: number; build?: number;
    /** Render only: woman or man (skirt or broad shoulders), hair style, face (see render/face.ts). */
    figure?: 'f' | 'm'; hairStyle?: string; skirt?: string; scarf?: string;
    face?: { eyes: string; iris?: string; brows?: string; mouth?: string; lashes?: boolean; lips?: string; freckles?: boolean; blush?: boolean; nose?: boolean; wrinkles?: boolean; stubble?: boolean };
  };
  /** Only in town once this place is restored. */
  requires?: string;
  lines: { stars: 0 | 1 | 2 | 3; text: string }[];
  /** `story`, `shortcut:<id>` (a level shortcut) or `stamp:<id>` (a heart Stamp joins this courier's pool). */
  heartRewards: { hearts: number; unlock: string; text: string }[];
}

export type CosmeticSlot = 'outfit' | 'hat' | 'satchel' | 'sled' | 'umbrella';
export interface CosmeticDef {
  id: string; slot: CosmeticSlot; name: string; cost: number; colors: string[];
  /** Sold at this shop (default: the outfitter). */ shop?: ShopId;
  /** M24: earned (never sold) once this courier reaches this Ascension level. */ milestone?: { courier: string; level: number };
  /** M24: the hat model drawn (default: the id). */ model?: string;
  /** A4: earned (never sold) by the first win of this Festival, with any courier. */ festival?: string;
  /** A5: earned (never sold) by doing this commission. */ commission?: string;
}
/** A4: pieces that are earned, never bought (milestones, Festival wins and, from A5, commissions). */
export const isEarned = (c: CosmeticDef): boolean => !!(c.milestone || c.festival || c.commission);
/** A4: the wardrobe piece a Festival's first win earns, if any. */
export const festivalCosmetic = (festival: string): CosmeticDef | undefined => cosmeticDefs.find((c) => c.festival === festival);
export const cosmeticDefs = cosmeticData as CosmeticDef[];
export const COSMETIC_SLOTS: readonly CosmeticSlot[] = ['outfit', 'hat', 'satchel', 'umbrella', 'sled'];
export const getCosmetic = (id: string | undefined): CosmeticDef | undefined => cosmeticDefs.find((c) => c.id === id);
/** M24: a courier's milestone pieces, lowest level first. */
export const milestonesOf = (courier: string): CosmeticDef[] => cosmeticDefs.filter((c) => c.milestone?.courier === courier).sort((a, b) => a.milestone!.level - b.milestone!.level);

/** Gear from the courier supply (M13): permanent, adds to Perks like a Stamp. */
export interface GearDef {
  id: string; name: string; blurb: string; cost: number;
  /** Stocked from this rank. */
  rank: number;
  effects: { stat: string; op: 'add' | 'mul' | 'flag'; value: number }[];
  /** Sold at this shop (default: the courier supply). */
  shop?: ShopId;
}
export const gearDefs = gearData as GearDef[];
export const getGear = (id: string): GearDef | undefined => gearDefs.find((g) => g.id === id);

/** Pets from the pet shop (M13). */
export type PetKind = 'cat' | 'seal' | 'pelican' | 'corgi' | 'goat';
export interface PetDef {
  id: PetKind; name: string; blurb: string; cost: number;
  /** Parcels it can carry for you (the cat carries only what it fetched). */
  carry: number;
  /** Fetches parcels its courier threw that nobody caught. */
  fetch?: boolean;
  /** Catches parcels its courier throws to it. */
  catches?: boolean;
  /** Shows the way to the recipient of what it carries. */
  sniff?: boolean;
  /** Can pull a two-person parcel alone. */
  duo?: boolean;
  /** Trot speed (m/s). */
  speed: number;
  /** Graphics PR 8 (render only): coats to choose from; the renderer picks one per pet, deterministically. */
  variants?: { name: string; colors: Record<string, string> }[];
}
export const petDefs = petData as PetDef[];
export const PET_KINDS = petDefs.map((p) => p.id);
export const getPetDef = (id: string): PetDef => {
  const d = petDefs.find((p) => p.id === id);
  if (!d) throw new Error(`unknown pet ${id}`);
  return d;
};
/** How many pets may come along (play test after M14): one, two from rank 3, three at rank 5, plus the harness. */
export const petLimit = (rank: number, extra = 0): number => Math.min(4, (rank >= 5 ? 3 : rank >= 3 ? 2 : 1) + Math.max(0, Math.round(extra)));
export const isPetKind = (x: unknown): x is PetKind => typeof x === 'string' && (PET_KINDS as string[]).includes(x);

/** Walk-in shops in town (M13). */
export type ShopId = 'outfitter' | 'supply' | 'pets' | 'chandlery' | 'boathouse' | 'lantern_shop';
export interface ShopDef { id: ShopId; name: string; icon: string; blurb: string; counter: [number, number, number]; rot: number }
export const shopDefs = shopData as ShopDef[];

/** A courier's equipped cosmetics (slot -> cosmetic id). Plain data: render reads it, the sim only carries it. */
export type Look = Partial<Record<CosmeticSlot, string>> & {
  /** UX PR 5 (save v13): a pet's chosen coat, a variant name from pets.json, keyed `coat_<kind>`. */
  [coat: `coat_${string}`]: string | undefined;
};

/** Heart Stamp ids among a courier's unlocks. */
export const heartStampsOf = (unlocks: readonly string[]): string[] => unlocks.filter((u) => u.startsWith('stamp:')).map((u) => u.slice(6));
/** Shortcut ids among unlocks. */
export const shortcutsOf = (unlocks: readonly string[]): string[] => unlocks.filter((u) => u.startsWith('shortcut:')).map((u) => u.slice(9));

/** Every heart unlock (shortcut / stamp ids) for the given hearts per NPC. */
export function heartUnlocks(hearts: Readonly<Record<string, number>>): string[] {
  const out: string[] = [];
  for (const n of npcDefs) for (const r of n.heartRewards) if ((hearts[n.id] ?? 0) >= r.hearts && r.unlock !== 'story') out.push(r.unlock);
  return out;
}

export const parcelDefs = parcelData as unknown as ParcelDef[];

/** M26: scenario days (src/data/scenarios.json). */
export const scenarioDefs = scenarioData.scenarios as unknown as ScenarioDef[];
export const getScenarioDef = (id: string): ScenarioDef | undefined => scenarioDefs.find((d) => d.id === id);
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
