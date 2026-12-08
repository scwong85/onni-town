import { getNpcDef, getParcelDef, isAvailable, npcDefs, parcelDefs, shopDefs, type ParcelDef, type PetKind } from './content';
import { districtAt, regionAt, level as baseLevel, withBoxes, type Box, type Level, type Zone } from './level';
import { mulberry32 } from './rng';
import { hashSeed, MAX_RANK } from './stamps';
import { GOLDEN_FRACTION } from './day';
import { planSchedule, type Stop } from './routines';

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
  1: { parcels: 8, duo: 1, starsForThree: 18 }, // solo: the two-person parcel goes on a cart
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
  /** The townsperson who hands it over (it waits at their hand-off spot until a courier receives it). */
  senderId?: string;
  /** Wanted by this fraction of the day: on time earns a bonus, late costs a star (M12). */
  due?: number;
  /** Stream parcels: due this many seconds after it arrives (turned into `due` on arrival). */
  dueIn?: number;
  /** Arrived during the day (M12): left over at sunset, it is not carried over as late mail. */
  streamed?: boolean;
  /** A quest parcel (M14): whose quest it belongs to. */
  quest?: { owner: number; id: string };
  /** Goes from one region to another (M15: town to Fog Point or back): more time, a bigger tip. */
  far?: boolean;
}

/** Extra seconds a stream parcel that crosses regions has before it is due (M15). */
export const FAR_DUE_SECONDS = 120;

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
  /** Pets that came along today, one per courier at most (M13). */
  pets: DayPet[];
  /** Districts open today (the room's best rank opens them); the Harbour is always open. */
  open: string[];
  /** Heart shortcuts anyone in the room has unlocked. */
  shortcuts: string[];
  /** Townsfolk routines for the day (M11). Absent: everyone stays at their door (fixed test days, older plans). */
  schedule?: Record<string, Stop[]>;
  /**
   * The mail stream (M12): parcels that arrive during the day, in this order, whenever fewer than `mailTarget`
   * are waiting. On arrival the host appends one to `parcels` (its uid is its index there). Absent: no stream.
   */
  stream?: PlannedParcel[];
  mailTarget?: number;
}

/** Share of days each ferry visitor is in town (M14). */
export const VISITOR_CHANCE = 0.5;

/** Mail stream pacing (seconds, at a 900 s day; shorter days scale down). */
export const MAIL = { firstAfter: 25, gapMin: 18, gapMax: 36, lastFraction: 0.93 } as const;

export interface PlanOptions {
  seed: number; players: number; dayNumber?: number; restored?: readonly string[];
  lateMail?: readonly { defId: string; recipientId: string }[];
  /** Player ids with a rank test today. */
  rankTests?: readonly number[];
  weather?: Weather; event?: DayEvent;
  /** The best rank in the room: districts up to it are open (all of them if omitted). */
  teamRank?: number;
  /** Heart shortcuts unlocked by anyone in the room. */
  shortcuts?: readonly string[];
  /** Who brings which pet today (M13). Omitted: a solo courier brings `petKind` (default the seal pup), as before M13. */
  pets?: readonly DayPet[];
  petKind?: PetKind;
}

export interface DayPet { owner: number; kind: PetKind }

/** Districts the given rank opens (the Harbour is always open). A region also needs its route restored (M15). */
export const openDistricts = (rank: number, level: Level = baseLevel, restored: readonly string[] = []): string[] =>
  ['harbour', ...level.districts.filter((d) => d.rank <= rank && (!d.requires || restored.includes(d.requires))).map((d) => d.id)];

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
  // Ferry visitors (M14) are in town on some days: `visitor:<id>` joins the day's restored list, which is what
  // makes a townsperson available everywhere. Their own random stream, so nothing else about the day shifts.
  const ferry = mulberry32(hashSeed(o.seed, 0xfe44));
  for (const n of npcDefs) if (n.visitor && !restored.includes(`visitor:${n.id}`) && ferry() < VISITOR_CHANCE) restored.push(`visitor:${n.id}`);
  const weather = o.weather ?? pickWeighted(rng, WEATHERS, (w) => (w === 'clear' ? 4 : 2));
  const event = o.event ?? EVENTS[Math.floor(rng() * EVENTS.length)]!;
  const angle = rng() * Math.PI * 2;
  const wind = weather === 'gale' ? { x: Math.cos(angle) * 3.5, z: Math.sin(angle) * 3.5 } : { x: 0, z: 0 };

  const open = openDistricts(o.teamRank ?? MAX_RANK, level, restored);
  const isOpen = (p: readonly number[]) => open.includes(districtAt(p[0]!, p[2]!));
  const shortcuts = (o.shortcuts ?? []).filter((id, i, a) => id in level.shortcuts && a.indexOf(id) === i);
  const homes = new Map(level.npcs.map((n) => [n.id, n.pos]));
  const npcs = npcDefs.filter((n) => isAvailable(n, restored) && homes.has(n.id) && isOpen(homes.get(n.id)!));
  const given = new Map<string, number>();
  const recipientFor = (spawn: readonly number[], def?: ParcelDef, sender?: string): string => {
    // Project parcels (ski wax, lantern oil...) go to the person who asked for them, when they are in town.
    if (def?.requires && def.recipient && def.recipient !== sender && npcs.some((n) => n.id === def.recipient)) return def.recipient;
    const others = npcs.filter((n) => n.id !== sender);
    const far = others.filter((n) => dist2(homes.get(n.id)!, spawn) > 12 && (given.get(n.id) ?? 0) < 3);
    const pick = (far.length ? far : others)[Math.floor(rng() * (far.length || others.length))]!;
    given.set(pick.id, (given.get(pick.id) ?? 0) + 1);
    return pick.id;
  };
  // Senders: each parcel waits with someone who hands it over, one parcel per hand-off slot in front of them
  // (a two-person parcel takes two). Up to 3 slots per sender; the rest wait at the post office with Halla.
  const placements = new Map(level.npcs.map((n) => [n.id, n]));
  const used = new Map<string, number>();
  const POST = 'halla_post';
  const senderFor = (def: ParcelDef): { id: string; spawn: [number, number, number] } | null => {
    const need = def.size === 'duo' ? 2 : 1;
    const ok = (id: string) => {
      const slots = placements.get(id)?.handoff ?? [];
      if (!npcs.some((n) => n.id === id) || id === def.recipient) return false;
      const cap = id === POST ? slots.length : Math.min(3, slots.length);
      return (used.get(id) ?? 0) + need <= cap;
    };
    const id = [...(def.senders ?? []), POST].find(ok);
    if (!id) return null;
    const k = used.get(id) ?? 0;
    used.set(id, k + need);
    return { id, spawn: [...placements.get(id)!.handoff![k]!] };
  };

  // Spots in a region only join the shuffle once it is open (M15), so days before then are drawn as they were.
  const inPlay = (p: readonly number[]) => regionAt(p[0]!, p[2]!) === null || isOpen(p);
  const duoSpots = shuffled(rng, level.duoSpots.filter(inPlay)).filter(isOpen);
  // On days with two-person parcels, keep single parcels off the two-person spots (they share places).
  const clash = (s: readonly number[]) => scale.duo > 0 && level.duoSpots.some((d) => Math.hypot(d[0]! - s[0]!, d[2]! - s[2]!) < 3);
  const spots = shuffled(rng, level.spots.filter(inPlay)).filter((s) => !clash(s) && isOpen(s));
  let si = 0, di = 0;
  const parcels: PlannedParcel[] = [];
  // Late mail comes back through the post office.
  for (const late of (o.lateMail ?? []).slice(0, 4)) {
    if (!parcelDefs.some((d) => d.id === late.defId) || !npcs.some((n) => n.id === late.recipientId)) continue;
    const def = getParcelDef(late.defId);
    const s = late.recipientId === POST ? null : senderFor({ ...def, senders: [POST] });
    const duo = def.size === 'duo';
    const spawn = s?.spawn ?? (duo ? duoSpots[di++ % duoSpots.length]! : spots[si++ % spots.length]!);
    parcels.push({ defId: late.defId, recipientId: late.recipientId, spawn, late: true, ...(s ? { senderId: s.id } : {}) });
  }
  for (const id of o.rankTests ?? []) {
    const def = getParcelDef('rank_letter');
    const s = senderFor(def);
    const spawn: [number, number, number] = s?.spawn ?? [8 + id * 1.2, 0, -9];
    parcels.push({ defId: 'rank_letter', recipientId: recipientFor(spawn, def, s?.id), spawn, forPlayer: id, ...(s ? { senderId: s.id } : {}) });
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
  const add = (d: ParcelDef, fallback: () => [number, number, number]) => {
    const s = senderFor(d);
    const spawn = s?.spawn ?? fallback();
    const to = recipientFor(spawn, d, s?.id);
    const home = homes.get(to)!;
    parcels.push({
      defId: d.id, recipientId: to, spawn, ...(s ? { senderId: s.id } : {}),
      ...(d.traits.includes('urgent') ? { due: 0.5 } : {}),
      ...(regionAt(spawn[0], spawn[2]) !== regionAt(home[0]!, home[2]!) ? { far: true } : {}),
    });
  };
  for (let i = 0; i < scale.duo; i++) add(draw(duos), () => duoSpots[di++ % duoSpots.length]!);
  for (let i = 0; i < scale.parcels - scale.duo; i++) add(draw(singles), () => spots[si++ % spots.length]!);
  return {
    seed: o.seed, dayNumber: o.dayNumber ?? 1, players, weather, event, wind,
    goldenFraction: event === 'lanterns' ? GOLDEN_FRACTION * 2 : GOLDEN_FRACTION,
    starsForThree: scale.starsForThree, parcels, restored, drafts: true,
    pets: o.pets ? o.pets.map((x) => ({ ...x })) : players === 1 ? [{ owner: 0, kind: o.petKind ?? 'seal' }] : [],
    open, shortcuts,
    schedule: planSchedule({ seed: o.seed, weather, event, restored, open, inTown: npcs.map((n) => n.id) }),
    stream: planStream(o.seed, players, pool, npcs.map((n) => n.id), placements, homes),
    mailTarget: 3 + players + Math.floor(((o.teamRank ?? MAX_RANK) - 1) / 2),
  };
}

/**
 * The day's mail stream: what arrives, from whom, for whom, in order. Its own random stream, so it never
 * changes the dawn parcels. Where a parcel waits is decided on arrival (the first free hand-off slot).
 */
function planStream(
  seed: number, players: number, pool: readonly ParcelDef[], inTown: readonly string[],
  placements: ReadonlyMap<string, { handoff?: readonly (readonly number[])[] }>, homes: ReadonlyMap<string, readonly number[]>,
): PlannedParcel[] {
  const regionOf = (id: string | undefined) => { const h = homes.get(id ?? 'halla_post'); return h ? regionAt(h[0]!, h[2]!) : null; };
  const rng = mulberry32(hashSeed(seed, 0x57e4));
  const senders = inTown.filter((id) => (placements.get(id)?.handoff ?? []).length > 0);
  const out: PlannedParcel[] = [];
  let lastTo = '';
  const n = 30 + 15 * players;
  for (let i = 0; i < n; i++) {
    let d = pickWeighted(rng, pool, (x) => x.weight * (x.size === 'duo' ? 0.4 : 1));
    if (d.size === 'duo' && players === 1 && rng() < 0.5) d = pickWeighted(rng, pool.filter((x) => x.size !== 'duo'), (x) => x.weight);
    // From its usual senders when one is in town, else anyone (or the mail boat, a third of the time).
    const usual = (d.senders ?? []).filter((id) => senders.includes(id));
    const from = usual.length && rng() < 0.7 ? usual[Math.floor(rng() * usual.length)]! : rng() < 0.33 ? undefined : senders[Math.floor(rng() * senders.length)];
    const fixed = d.requires && d.recipient && inTown.includes(d.recipient) && d.recipient !== from ? d.recipient : undefined;
    const choices = inTown.filter((id) => id !== from && id !== lastTo);
    const to = fixed ?? choices[Math.floor(rng() * choices.length)] ?? inTown[0]!;
    lastTo = to;
    const urgent = d.traits.includes('urgent');
    // Mail with no sender comes off the mail boat at the post office.
    const far = regionOf(from) !== regionOf(to);
    const dueIn = urgent ? 150 : rng() < 0.25 ? 180 + Math.floor(rng() * 4) * 30 : undefined;
    out.push({
      defId: d.id, recipientId: to, spawn: [0, 0, 0], streamed: true, ...(from ? { senderId: from } : {}),
      ...(dueIn ? { dueIn: dueIn + (far ? FAR_DUE_SECONDS : 0) } : {}), ...(far ? { far: true } : {}),
    });
  }
  return out;
}

/** The fixed M2–M4 test days (`?parcels=`): clear, no event, no drafts, the parcels' own spawns and recipients. */
export function fixedPlan(seed: number, ids: readonly string[], rng: () => number, players = 1, level: Level = baseLevel): DayPlan {
  return {
    seed, dayNumber: 1, players, weather: 'clear', event: 'none', wind: { x: 0, z: 0 }, goldenFraction: GOLDEN_FRACTION,
    starsForThree: SCALING[Math.max(1, Math.min(4, players))]!.starsForThree, restored: [], drafts: false, pets: [],
    open: openDistricts(MAX_RANK, level), shortcuts: [],
    parcels: ids.map((id) => {
      const def = getParcelDef(id);
      const npc = level.npcs.find((n) => n.id === def.recipient) ?? level.npcs[Math.floor(rng() * level.npcs.length)]!;
      return { defId: id, recipientId: npc.id, spawn: level.parcels[id] ?? level.parcels.cake! };
    }),
  };
}

type BoxPlan = Pick<DayPlan, 'weather' | 'event'> & Partial<Pick<DayPlan, 'open' | 'shortcuts' | 'restored' | 'schedule'>>;

/**
 * Extra colliders for the day: ice on the canal, festival stalls, bridge barriers, the walls of closed
 * districts, heart shortcuts and the ferry pier.
 */
export function planBoxes(plan: BoxPlan, level: Level = baseLevel): Box[] {
  const out: Box[] = [];
  if (plan.open) {
    for (const d of level.districts) {
      if (plan.open.includes(d.id)) continue;
      for (const w of d.walls) out.push({ pos: w.pos, size: w.size, color: '#000000', hidden: true });
    }
  }
  // Townsfolk are solid (whoever is in town today: Noora only once the café is open, and so on). On days with
  // routines they move, so instead of a collider they nudge couriers aside like the passers-by (crowd.ts).
  if (!plan.schedule) for (const n of level.npcs) {
    if (!isAvailable(getNpcDef(n.id), plan.restored ?? [])) continue;
    out.push({ pos: [n.pos[0], n.pos[1] + NPC_BODY[1] / 2, n.pos[2]], size: [...NPC_BODY], color: '#000000', hidden: true });
  }
  for (const id of plan.shortcuts ?? []) for (const b of level.shortcuts[id]?.boxes ?? []) out.push(b);
  for (const id of plan.restored ?? []) for (const b of level.projectBoxes[id] ?? []) out.push(b);
  if (plan.weather === 'snow') out.push({ pos: [0, -0.55, -29], size: [100, 0.5, 14], color: '#e8f4fb', mat: 'ice' });
  if (plan.event === 'market') {
    for (const [x, z] of MARKET_STALLS) out.push({ pos: [x, 0.55, z], size: [3.1, 1.1, 1.6], color: '#000000', hidden: true });
  }
  if (plan.event === 'bridge') {
    for (const z of [-22.6, -35.4]) out.push({ pos: [42, 0.6, z], size: [6, 1.2, 0.3], color: '#000000', hidden: true });
  }
  // The shop counters (M13): a stall each, solid like the market stalls.
  for (const sh of shopDefs) out.push({ pos: [sh.counter[0], sh.counter[1] + 0.55, sh.counter[2]], size: shopBoxSize(sh.rot), color: '#000000', hidden: true });
  return out;
}
/** A townsperson's collider (width, height, depth). */
export const NPC_BODY: readonly [number, number, number] = [0.7, 1.7, 0.7];
const shopBoxSize = (rot: number): [number, number, number] => (Math.abs(rot) % 180 === 90 ? [1.6, 1.1, 3.1] : [3.1, 1.1, 1.6]);
/** Where a courier stands to shop: in front of the counter (the stall faces +z rotated by `rot`). */
export const shopFront = (sh: { counter: readonly number[]; rot: number }): { x: number; y: number; z: number } => {
  const a = (sh.rot * Math.PI) / 180;
  return { x: sh.counter[0]! + Math.sin(a) * 1.6, y: sh.counter[1]!, z: sh.counter[2]! + Math.cos(a) * 1.6 };
};
export const MARKET_STALLS: readonly [number, number][] = [[-12, 35], [-6, 35], [6, 35], [12, 35], [-6, 21.5], [6, 21.5]];

export const levelFor = (plan: BoxPlan, base: Level = baseLevel): Level => withBoxes(base, planBoxes(plan, base));

/** The restored ski hill keeps the Hill's terraces snowy: the kick-sled is fast there. */
export const SKI_ZONE: Zone = { pos: [82, 4, -48], size: [36, 10, 96] };

/** Movement-relevant weather. The guest's prediction uses the same values. */
export interface Env { grip: number; wind: { x: number; z: number }; snow: boolean; snowZones?: Zone[] }
export const CLEAR_ENV: Env = { grip: 1, wind: { x: 0, z: 0 }, snow: false };
export const envFor = (plan: Pick<DayPlan, 'weather' | 'wind'> & Partial<Pick<DayPlan, 'restored'>>): Env => ({
  grip: plan.weather === 'snow' ? 0.35 : 1, wind: { ...plan.wind }, snow: plan.weather === 'snow',
  snowZones: plan.restored?.includes('ski_hill') ? [SKI_ZONE] : [],
});

/** Day rating from team stars, against the "3-star day" bar. */
export const dayRating = (stars: number, starsForThree: number): 0 | 1 | 2 | 3 =>
  stars >= starsForThree ? 3 : stars >= (starsForThree * 2) / 3 ? 2 : stars >= starsForThree / 3 ? 1 : 0;
