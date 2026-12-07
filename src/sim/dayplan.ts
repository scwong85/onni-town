import { getParcelDef, isAvailable, npcDefs, parcelDefs, type ParcelDef } from './content';
import { level as baseLevel, withBoxes, type Box, type Level } from './level';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';
import { GOLDEN_FRACTION } from './day';

export type Weather = 'clear' | 'fog' | 'snow' | 'gale';
export type DayEvent = 'none' | 'market' | 'gulls' | 'bridge' | 'lanterns';
export const WEATHERS: readonly Weather[] = ['clear', 'fog', 'snow', 'gale'];
export const EVENTS: readonly DayEvent[] = ['market', 'gulls', 'bridge', 'lanterns'];

export const WEATHER_INFO: Record<Weather, { name: string; blurb: string }> = {
  clear: { name: 'Clear', blurb: 'Blue sky, gentle breeze.' },
  fog: { name: 'Fog', blurb: 'Thick sea fog. Keep an eye on the beacons.' },
  snow: { name: 'Snow', blurb: 'Slippery streets, and the canal has frozen over.' },
  gale: { name: 'Gale', blurb: 'Strong wind: glides and throws drift downwind.' },
};
export const EVENT_INFO: Record<DayEvent, { name: string; blurb: string }> = {
  none: { name: 'A quiet day', blurb: 'Nothing special going on.' },
  market: { name: 'Market festival', blurb: 'Stalls fill the square. Tips +50% all day.' },
  gulls: { name: 'Seagull raid', blurb: 'Parcels left lying around get carried off by gulls.' },
  bridge: { name: 'Bridge repairs', blurb: 'The east bridge is closed. Throw, glide, or go round.' },
  lanterns: { name: 'Lantern night', blurb: 'Golden hour lasts twice as long.' },
};

/** DESIGN.md scaling table: parcels per day, two-person items, stars needed for a 3-star day. */
export const SCALING: Record<number, { parcels: number; duo: number; starsForThree: number }> = {
  1: { parcels: 8, duo: 0, starsForThree: 18 },
  2: { parcels: 12, duo: 2, starsForThree: 28 },
  3: { parcels: 15, duo: 3, starsForThree: 36 },
  4: { parcels: 18, duo: 4, starsForThree: 44 },
};

export interface PlannedParcel {
  defId: string; recipientId: string; spawn: [number, number, number];
  /** Unfinished yesterday. */
  late?: boolean;
  /** Rank test letter: the courier who ranks up when it is delivered. */
  forPlayer?: number;
}

/** Everything about a day that the seed decides. Plain data: the host sends it to guests as is. */
export interface DayPlan {
  seed: number;
  dayNumber: number;
  players: number;
  weather: Weather;
  event: DayEvent;
  /** m/s, non-zero only in a gale. */
  wind: { x: number; z: number };
  goldenFraction: number;
  starsForThree: number;
  parcels: PlannedParcel[];
  restored: string[];
  /** Stamp drafts happen (off for the fixed test days). */
  drafts: boolean;
  /** Solo days bring the seal pup. */
  pet: boolean;
}

export interface PlanOptions {
  seed: number; players: number; dayNumber?: number; restored?: readonly string[];
  lateMail?: readonly { defId: string; recipientId: string }[];
  /** Player ids with a rank test today. */
  rankTests?: readonly number[];
  weather?: Weather; event?: DayEvent;
}

const pickWeighted = <T>(rng: () => number, items: readonly T[], weight: (t: T) => number): T => {
  const total = items.reduce((a, t) => a + weight(t), 0);
  let r = rng() * total;
  for (const t of items) { r -= weight(t); if (r < 0) return t; }
  return items[items.length - 1]!;
};

function shuffled<T>(rng: () => number, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

const dist2 = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);

/** Seeded day: weather, event, parcels (type, recipient, spawn). Same options give the same plan. */
export function planDay(o: PlanOptions, level: Level = baseLevel): DayPlan {
  const rng = mulberry32(hashSeed(o.seed, 0x91a));
  const players = Math.max(1, Math.min(4, o.players));
  const scale = SCALING[players]!;
  const restored = [...(o.restored ?? [])];
  const weather = o.weather ?? pickWeighted(rng, WEATHERS, (w) => (w === 'clear' ? 4 : 2));
  const event = o.event ?? EVENTS[Math.floor(rng() * EVENTS.length)]!;
  const angle = rng() * Math.PI * 2;
  const wind = weather === 'gale' ? { x: Math.cos(angle) * 3.5, z: Math.sin(angle) * 3.5 } : { x: 0, z: 0 };

  const homes = new Map(level.npcs.map((n) => [n.id, n.pos]));
  const npcs = npcDefs.filter((n) => isAvailable(n, restored) && homes.has(n.id));
  const given = new Map<string, number>();
  const recipientFor = (spawn: readonly number[]): string => {
    const far = npcs.filter((n) => dist2(homes.get(n.id)!, spawn) > 12 && (given.get(n.id) ?? 0) < 3);
    const pick = (far.length ? far : npcs)[Math.floor(rng() * (far.length || npcs.length))]!;
    given.set(pick.id, (given.get(pick.id) ?? 0) + 1);
    return pick.id;
  };

  const duoSpots = shuffled(rng, level.duoSpots);
  // On days with two-person parcels, keep single parcels off the two-person spots (they share places).
  const clash = (s: readonly number[]) => scale.duo > 0 && level.duoSpots.some((d) => Math.hypot(d[0]! - s[0]!, d[2]! - s[2]!) < 3);
  const spots = shuffled(rng, level.spots).filter((s) => !clash(s));
  let si = 0, di = 0;
  const parcels: PlannedParcel[] = [];
  for (const late of (o.lateMail ?? []).slice(0, 4)) {
    if (!parcelDefs.some((d) => d.id === late.defId) || !npcs.some((n) => n.id === late.recipientId)) continue;
    const duo = getParcelDef(late.defId).size === 'duo';
    if (duo && players < 2) continue;
    parcels.push({ defId: late.defId, recipientId: late.recipientId, spawn: duo ? duoSpots[di++ % duoSpots.length]! : spots[si++ % spots.length]!, late: true });
  }
  for (const id of o.rankTests ?? []) {
    const spawn: [number, number, number] = [8 + id * 1.2, 0, -9];
    parcels.push({ defId: 'rank_letter', recipientId: recipientFor(spawn), spawn, forPlayer: id });
  }
  const pool = parcelDefs.filter((d) => d.weight > 0 && !d.special && isAvailable(d, restored));
  const count = new Map<string, number>();
  const draw = (defs: ParcelDef[]) => {
    const ok = defs.filter((d) => (count.get(d.id) ?? 0) < 2);
    const d = pickWeighted(rng, ok.length ? ok : defs, (x) => x.weight);
    count.set(d.id, (count.get(d.id) ?? 0) + 1);
    return d;
  };
  const duos = pool.filter((d) => d.size === 'duo'), singles = pool.filter((d) => d.size !== 'duo');
  for (let i = 0; i < scale.duo; i++) {
    const d = draw(duos);
    const spawn = duoSpots[di++ % duoSpots.length]!;
    parcels.push({ defId: d.id, recipientId: recipientFor(spawn), spawn });
  }
  for (let i = 0; i < scale.parcels - scale.duo; i++) {
    const d = draw(singles);
    const spawn = spots[si++ % spots.length]!;
    parcels.push({ defId: d.id, recipientId: recipientFor(spawn), spawn });
  }
  return {
    seed: o.seed, dayNumber: o.dayNumber ?? 1, players, weather, event, wind,
    goldenFraction: event === 'lanterns' ? GOLDEN_FRACTION * 2 : GOLDEN_FRACTION,
    starsForThree: scale.starsForThree, parcels, restored, drafts: true, pet: players === 1,
  };
}

/** The fixed M2–M4 test days (`?parcels=`): clear, no event, no drafts, the parcels' own spawns and recipients. */
export function fixedPlan(seed: number, ids: readonly string[], rng: () => number, players = 1, level: Level = baseLevel): DayPlan {
  return {
    seed, dayNumber: 1, players, weather: 'clear', event: 'none', wind: { x: 0, z: 0 }, goldenFraction: GOLDEN_FRACTION,
    starsForThree: SCALING[Math.max(1, Math.min(4, players))]!.starsForThree, restored: [], drafts: false, pet: false,
    parcels: ids.map((id) => {
      const def = getParcelDef(id);
      const npc = level.npcs.find((n) => n.id === def.recipient) ?? level.npcs[Math.floor(rng() * level.npcs.length)]!;
      return { defId: id, recipientId: npc.id, spawn: level.parcels[id] ?? level.parcels.cake! };
    }),
  };
}

/** Extra colliders for the day: ice on the canal, festival stalls, bridge barriers. */
export function planBoxes(plan: Pick<DayPlan, 'weather' | 'event'>): Box[] {
  const out: Box[] = [];
  if (plan.weather === 'snow') out.push({ pos: [0, -0.55, -29], size: [100, 0.5, 14], color: '#e8f4fb', mat: 'ice' });
  if (plan.event === 'market') {
    for (const [x, z] of MARKET_STALLS) out.push({ pos: [x, 0.55, z], size: [3.1, 1.1, 1.6], color: '#000000', hidden: true });
  }
  if (plan.event === 'bridge') {
    for (const z of [-22.6, -35.4]) out.push({ pos: [42, 0.6, z], size: [6, 1.2, 0.3], color: '#000000', hidden: true });
  }
  return out;
}
export const MARKET_STALLS: readonly [number, number][] = [[-12, 35], [-6, 35], [6, 35], [12, 35], [-6, 21.5], [6, 21.5]];

export const levelFor = (plan: Pick<DayPlan, 'weather' | 'event'>, base: Level = baseLevel): Level => withBoxes(base, planBoxes(plan));

/** Movement-relevant weather. The guest's prediction uses the same values. */
export interface Env { grip: number; wind: { x: number; z: number }; snow: boolean }
export const CLEAR_ENV: Env = { grip: 1, wind: { x: 0, z: 0 }, snow: false };
export const envFor = (plan: Pick<DayPlan, 'weather' | 'wind'>): Env => ({
  grip: plan.weather === 'snow' ? 0.35 : 1, wind: { ...plan.wind }, snow: plan.weather === 'snow',
});

/** Day rating from team stars, against the "3-star day" bar. */
export const dayRating = (stars: number, starsForThree: number): 0 | 1 | 2 | 3 =>
  stars >= starsForThree ? 3 : stars >= (starsForThree * 2) / 3 ? 2 : stars >= starsForThree / 3 ? 1 : 0;
