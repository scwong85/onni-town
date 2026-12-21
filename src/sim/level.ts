import data from '../data/testIsland.json';
import town from '../data/town.json';
import registry from '../data/regions.json';

export interface Box {
  pos: [number, number, number]; size: [number, number, number]; color: string;
  /** Material role the art style colours (grass, path, plaza, stone, wood, ...). */
  mat?: string;
  /** Collider only: not drawn (houses and props have their own models). */
  hidden?: boolean;
  /** Drawn only: no collision (paths, kerbs). */
  visual?: boolean;
  /** Part of a streamed region (M15): the renderer draws it with the region, not with the town. */
  region?: string;
  /** M22 Bruno: a full barge breaks it (its collider switches off for a while). The id is unique in the day's level. */
  breakable?: string;
}
export interface NpcPlacement {
  id: string;
  /** Feet position. */
  pos: [number, number, number];
  /** Facing (radians, 0 = +z). */
  yaw?: number;
  /** Where parcels this NPC sends wait for a courier: slots in front of them (feet positions), one parcel each. */
  handoff?: [number, number, number][];
}
export interface Level {
  spawn: [number, number, number];
  boxes: Box[];
  /** Feet position where each parcel type spawns (also where a lost parcel returns). */
  parcels: Record<string, [number, number, number]>;
  npcs: NpcPlacement[];
  /** Render only: the canal's water surface. */
  water?: Box;
  /** Feet positions where the day's parcels can spawn (two-person parcels use `duoSpots`). */
  spots: [number, number, number][];
  duoSpots: [number, number, number][];
  /** Feet positions of springboards (a boosted jump). */
  springboards: [number, number, number][];
  /** Restorable town places (render uses them; the café's barista and coffee need it restored). */
  places: Record<string, [number, number, number]>;
  /** Wind gusts: zones where a rank-5 glider is lifted upwards. */
  gusts: Zone[];
  /** Districts past the Harbour: walled off unless someone in the room has the rank. */
  districts: District[];
  /** Shortcuts (planks, a jetty, steps, a stair): extra walkable boxes, open every day (M30). */
  shortcuts: Record<string, { name: string; boxes: Box[] }>;
  /** Walkable boxes a restoration project adds (the ferry pier). */
  projectBoxes: Record<string, Box[]>;
  /** Post bus stops (M15 fast travel): x, y, z and rotation in degrees, by the region they are in. */
  busStops: Record<string, [number, number, number, number]>;
  /** R2: which stops run between each other (the post bus, the ferry); a line runs once the region at its end is open. */
  busLines?: string[][];
}
export interface Zone { pos: [number, number, number]; size: [number, number, number] }
export interface District {
  id: string; name: string; rank: number;
  walls: Zone[];
  /** Gate markers on the paths in (x, y, z, rotation in degrees, optional width: a row of barriers). */
  gates: [number, number, number, number, number?][];
  /** A sign for each gate (x, y, z, rotation in degrees), on the approach side beside the way in (graphics PR 2). */
  signs?: [number, number, number, number][];
  /** What is inside, for the sign at the gate. */
  inside?: string;
  /** A restoration (a route, M15) that must be done before the district opens, as well as the rank. */
  requires?: string;
}

/** A district id, as `regions.json` names it (harbour, oldtown, hill, cliffs, island, fogpoint, ...). */
export type DistrictId = string;
/** `[minX, minZ, maxX, maxZ]`, strict bounds; `null` leaves that side open. */
type Area = [number | null, number | null, number | null, number | null];
interface DistrictRule { id: string; start?: { stop: string } | { at: [number, number, number] }; ring?: string[]; post?: string; bumpy?: boolean; spray?: boolean; cold?: number; region?: string; area: Area; map?: [number, number, number, number] }
interface RegionRule { id: string; music?: string; ice?: Zone[] }
const DISTRICTS = registry.districts as DistrictRule[];
const REGION_RULES = registry.regions as RegionRule[];
const inArea = (a: Area, x: number, z: number): boolean =>
  (a[0] === null || x > a[0]) && (a[1] === null || z > a[1]) && (a[2] === null || x < a[2]) && (a[3] === null || z < a[3]);
const ruleAt = (x: number, z: number): DistrictRule => DISTRICTS.find((d) => inArea(d.area, x, z)) ?? DISTRICTS[DISTRICTS.length - 1]!;
/** Which district a position is in (by area): the first in `regions.json` whose area holds it (R0). */
export const districtAt = (x: number, z: number): DistrictId => ruleAt(x, z).id;
/** M25 A11: is this ground cobbled and bumpy (Old Town, Fog Point)? */
export const isBumpy = (x: number, z: number): boolean => Boolean(ruleAt(x, z).bumpy);
/** R2: the sea ice a snow day lays across a region's water (the Skerries' frozen strait), if it is open. */
export const regionIce = (open: readonly string[]): Zone[] => REGION_RULES.filter((r) => open.includes(r.id)).flatMap((r) => r.ice ?? []);
/** R2: is this open sea air (the Skerries), where gale and fog spray a fragile parcel held in the hands? */
export const isSpray = (x: number, z: number): boolean => Boolean(ruleAt(x, z).spray);
/** R3: how many times faster hot and cold parcels drift to room temperature out in this air (Fell Valley's deep cold); 1 elsewhere. */
export const coldAt = (x: number, z: number): number => ruleAt(x, z).cold ?? 1;
/** M32: the districts a day that starts in this one plays in, besides itself (the ones on foot from it). */
export const districtRing = (id: string): readonly string[] => DISTRICTS.find((d) => d.id === id)?.ring ?? [];
/** M32: the townsperson who holds a district's overflow mail (the Harbour's is Halla at the post office). */
export const districtPost = (id: string): string => DISTRICTS.find((d) => d.id === id)?.post ?? 'halla_post';
/** M32: where a day that starts in this district puts the courier: a bus or ferry stop's front, or a fixed point (a little above the ground). */
export function districtStart(id: string, stops: Readonly<Record<string, readonly number[]>> = (data as unknown as Level).busStops): [number, number, number] {
  const s = DISTRICTS.find((d) => d.id === id)?.start;
  if (s && 'stop' in s) {
    const b = stops[s.stop];
    if (b) { const r = (b[3]! * Math.PI) / 180; return [b[0]! + Math.sin(r) * 2.4, b[1]! + 1, b[2]! + Math.cos(r) * 2.4]; }
  }
  if (s && 'at' in s) return [...s.at];
  return [...(data as unknown as Level).spawn];
}
/** The districts `regions.json` lists, in order. */
export const districtIds = (): string[] => DISTRICTS.map((d) => d.id);
/** The rectangle the town map shades for a district while it is closed, if it has one. */
export const districtMapArea = (id: string): readonly [number, number, number, number] | undefined => DISTRICTS.find((d) => d.id === id)?.map;
/** The streamed region a district lies in, if any. */
export const districtRegion = (id: string): string | null => DISTRICTS.find((d) => d.id === id)?.region ?? null;
/** The music situation for being at (x, z), if its region has one (M16: Fog Point's own tune). */
export const regionMusic = (x: number, z: number): string | null => {
  const r = ruleAt(x, z).region;
  return (r && REGION_RULES.find((q) => q.id === r)?.music) || null;
};

export const inZone = (z: Zone, p: { x: number; y: number; z: number }): boolean =>
  Math.abs(p.x - z.pos[0]) <= z.size[0] / 2 && Math.abs(p.y - z.pos[1]) <= z.size[1] / 2 && Math.abs(p.z - z.pos[2]) <= z.size[2] / 2;

const base = data as unknown as Level;
/** M22: the town's crate stacks and plaza stalls can be barged through; their colliders carry the prop's id. */
export const BREAKABLE_PROPS: Readonly<Record<string, string>> = { crate_stack: 'crates', stall: 'stall' };
/** M23c Bulldozer: Juggernaut's Ram also goes through the garden fences and hedges that block paths. */
export const RAM_PROPS: Readonly<Record<string, string>> = { fence: 'fence', bush: 'hedge' };
/** Whether a breakable id is one only Juggernaut's Ram breaks. */
export const ramOnly = (id: string): boolean => Object.values(RAM_PROPS).some((k) => id.startsWith(`${k}:`));
const breakableAt = (c: { pos: number[] }): string | undefined => {
  const kindOf = (t: string) => BREAKABLE_PROPS[t] ?? RAM_PROPS[t];
  const p = (town.props as { type: string; pos: number[] }[]).find((q) => kindOf(q.type) && Math.abs(q.pos[0]! - c.pos[0]!) < 0.05 && Math.abs(q.pos[2]! - c.pos[2]!) < 0.05);
  return p ? `${kindOf(p.type)}:${p.pos[0]},${p.pos[2]}` : undefined;
};
const colliders: Box[] = (town.colliders as { pos: number[]; size: number[] }[]).map((c) => {
  const id = breakableAt(c);
  return { pos: c.pos as Box['pos'], size: c.size as Box['size'], color: '#000000', hidden: true, ...(id ? { breakable: id } : {}) };
});

/**
 * A streamed region (M15): its own boxes, colliders and props, in world space. The sim always has its colliders
 * (small, bundled with the code), so host and guests agree without loading meshes; the renderer streams the meshes.
 */
export interface RegionData {
  id: string;
  /** minX, minZ, maxX, maxZ. */
  bounds: [number, number, number, number];
  boxes: Box[];
  props: { type: string; pos: [number, number, number]; rot: number; scale: number }[];
  colliders: { pos: number[]; size: number[]; step?: boolean }[];
  emitters: number[][];
  /** Grass tufts and flowers: x, z, kind (0 tuft, 1 flower), colour. */
  scatter: number[][];
}
const REGION_FILES = import.meta.glob<RegionData>('../data/regions/*.json', { eager: true, import: 'default' });
/** Every streamed region, in `regions.json` order, with its geometry. */
export const regions: RegionData[] = REGION_RULES.map((r) => {
  const data = REGION_FILES[`../data/regions/${r.id}.json`];
  if (!data) throw new Error(`regions.json: region ${r.id} has no regions/${r.id}.json`);
  return data;
});
/** Which streamed region a position is in, if any. */
export const regionAt = (x: number, z: number): string | null => ruleAt(x, z).region ?? null;
/** R0: the registry, the region files and the town's districts (walls, gates, ranks) must agree; a typo fails here. */
export function checkRegistry(districts: readonly { id: string }[], files: Readonly<Record<string, unknown>> = REGION_FILES): void {
  const ids = new Set(DISTRICTS.map((d) => d.id)), regionIds = new Set(REGION_RULES.map((r) => r.id));
  if (ids.size !== DISTRICTS.length) throw new Error('regions.json: a district is listed twice');
  const last = DISTRICTS[DISTRICTS.length - 1];
  if (!last || last.area.some((v) => v !== null)) throw new Error('regions.json: the last district must be the catch-all');
  for (const d of DISTRICTS) if (d.region && !regionIds.has(d.region)) throw new Error(`regions.json: district ${d.id} is in unknown region ${d.region}`);
  for (const r of REGION_RULES) if (!files[`../data/regions/${r.id}.json`]) throw new Error(`regions.json: region ${r.id} has no regions/${r.id}.json`);
  for (const f of Object.keys(files)) { const id = f.replace(/^.*\/|\.json$/g, ''); if (!regionIds.has(id)) throw new Error(`regions/${id}.json is not in regions.json`); }
  for (const d of districts) if (!ids.has(d.id)) throw new Error(`district ${d.id} (walls and gates) is not in regions.json`);
  for (const d of DISTRICTS) for (const r of d.ring ?? []) if (!ids.has(r)) throw new Error(`regions.json: district ${d.id} has an unknown neighbour ${r}`);
}
checkRegistry(base.districts);

const regionBoxes: Box[] = regions.flatMap((r) => [
  ...r.boxes.map((b) => ({ ...b, region: r.id })),
  ...r.colliders.map((c) => ({ pos: c.pos as Box['pos'], size: c.size as Box['size'], color: '#000000', hidden: true, region: r.id })),
]);

/** Walkable level: the test island plus hidden colliders for buildings and props (see tools/layout.py), and every region. */
export const level: Level = { ...base, boxes: [...base.boxes, ...colliders, ...regionBoxes] };

/** The playable area, for clamping things like seagull hops. */
export const BOUNDS = { minX: -100, maxX: 362, minZ: -390, maxZ: 330 } as const;

/** Falling below this height means the canal/void: players respawn, parcels return to their spawn. */
export const VOID_Y = -3;

/** A level with extra colliders (the day's weather and event add some). */
export const withBoxes = (base: Level, extra: readonly Box[]): Level => (extra.length ? { ...base, boxes: [...base.boxes, ...extra] } : base);

/**
 * The Bridge Works day's hoarding (M29): across the middle of the Grand Bridge, the one bridge from the harbour into Old
 * Town (before M29 the barriers stood on the east footbridge, which was removed in December, so the day did nothing).
 * Too tall to jump (a double jump tops out near 3 m); the way round by the canal's end still works, only slower.
 * Bruno can barge through it (M22), and a throw can clear it.
 */
export const BRIDGE_WORKS: readonly { x: number; z: number; w: number; h: number }[] = [{ x: -9.25, z: -29, w: 7.8, h: 3.4 }];
