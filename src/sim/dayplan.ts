import { taskDef, taskHaunt } from './tasks';
import type { Stray } from './town';
import market from '../data/market.json';
import kites from '../data/kites.json';
import icefair from '../data/icefair.json';
import type { CrowdDay } from './crowd';
import { pickFavour, type FavourAsk } from './favours';
import { getNpcDef, getParcelDef, isAvailable, npcDefs, parcelDefs, shopDefs, type ParcelDef, type PetKind } from './content';
import { BRIDGE_WORKS, districtAt, districtPost, districtRing, districtStart, regionAt, regionIce, level as baseLevel, withBoxes, type Box, type Level, type Zone } from './level';
import { mulberry32 } from './rng';
import { wildToday } from './animals';
import { hashSeed, MAX_RANK } from './stamps';
import { GOLDEN_FRACTION } from './day';
import { planSchedule, type Stop } from './routines';
import { trophyBoxes, type Trophy } from './trophies';
import { BEACHES, BLACK_SEAL, BOTTLE_STORIES, CHALLENGES, planHappenings, planShift, SEAL, TREASURE_COINS, type PlannedHappening } from './surprises';
import { pickGiftGivers, planFinds, type PlannedFind } from './home';
import type { Cast, Stage } from './stage';

export type Weather = 'clear' | 'fog' | 'snow' | 'gale';
export type DayEvent = 'none' | 'market' | 'bridge' | 'lanterns' | 'lantern_market' | 'kites' | 'ice_fair';
export const WEATHERS: readonly Weather[] = ['clear', 'fog', 'snow', 'gale'];
export const EVENTS: readonly DayEvent[] = ['market', 'bridge', 'lanterns'];

export const WEATHER_INFO: Record<Weather, { name: string; blurb: string }> = {
  clear: { name: 'Clear', blurb: 'Blue sky, gentle breeze.' },
  fog: { name: 'Fog', blurb: 'Thick sea fog. Keep an eye on the beacons.' },
  snow: { name: 'Snow', blurb: 'Slippery streets, and the canal has frozen over.' },
  gale: { name: 'Gale', blurb: 'Strong wind: glides and throws drift downwind.' },
};
export const EVENT_INFO: Record<DayEvent, { name: string; blurb: string }> = {
  none: { name: 'A quiet day', blurb: 'Nothing special going on.' },
  market: { name: 'Market festival', blurb: 'Stalls fill the square. Tips +50% all day.' },
  bridge: { name: 'Bridge repairs', blurb: 'The Grand Bridge into Old Town is closed. Go round, or throw over.' },
  lanterns: { name: 'Lantern night', blurb: 'Golden hour lasts twice as long.' },
  lantern_market: { name: 'Lantern Market', blurb: 'Crowds, stalls and a dragon parade; lantern strings catch gliders.' },
  ice_fair: { name: 'Ice Fair', blurb: 'Skaters circle the frozen canal; thin ice slows anyone carrying something heavy.' },
  kites: { name: 'Kite festival', blurb: 'A stronger gale: letters blow off course, and warm air rises off the slopes for any glider.' },
};
/** M24: events only a day card brings (never rolled for a free-play day); `?event=` may still force one. */
export const CARD_EVENTS: readonly DayEvent[] = ['lantern_market', 'kites', 'ice_fair'];
/** M24: the Lantern Market's strings, where a glider can't open (from the ground up to the strings). */
export const LANTERN_ZONES: readonly Zone[] = (market.lanterns as { pos: [number, number, number]; size: [number, number, number] }[]).map((z) => ({ pos: [...z.pos], size: [...z.size] }));
/** Stalls on the Lantern Market (x, z, turn in degrees): solid, and Bruno can barge through them. */
export const LANTERN_STALLS: readonly (readonly [number, number, number])[] = market.stalls as [number, number, number][];
/** M24 Kite Hill: the numbers (data), and the columns of rising air where any glider is lifted. */
export const KITES = kites as { windMul: number; lightWind: number; updraftLift: number; updrafts: unknown[]; kites: [number, number, number, string][] };
export const KITE_UPDRAFTS: readonly Zone[] = (kites.updrafts as { pos: [number, number, number]; size: [number, number, number] }[]).map((z) => ({ pos: [...z.pos], size: [...z.size] }));
export const isKiteDay = (plan: { event?: DayEvent } | null | undefined): boolean => plan?.event === 'kites';
/** M24 Ice Fair: thin-ice patches on the frozen canal, and what they do to a heavy carrier. */
export const THIN_ICE = icefair.thinIce as { speed: number; grip: number };
export const THIN_ICE_ZONES: readonly Zone[] = (icefair.patches as { pos: [number, number, number]; size: [number, number, number] }[]).map((z) => ({ pos: [...z.pos], size: [...z.size] }));
/** M24: the day's own crowd, if any (the Lantern Market's walkers, the Ice Fair's skaters). */
export const crowdDayOf = (plan: { event?: DayEvent; story?: { night?: boolean } } | null | undefined): CrowdDay | undefined =>
  plan?.story?.night ? 'night' : plan?.event === 'lantern_market' ? 'market' : plan?.event === 'ice_fair' ? 'ice' : undefined;
/** A crowd day (the Lantern Market): its extra passers-by walk (crowd.ts). */
export const isMarketDay = (plan: { event?: DayEvent } | null | undefined): boolean => plan?.event === 'lantern_market';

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
  /** M39: part of the day's task. */
  task?: boolean;
  /** Round days (M17): how hard it is, 1 plain to 4 nightmare; tips scale with it. */
  tier?: number;
  /** Round surprises (M17b): a gold seal, a message in a bottle, buried treasure. Never late mail if left (M30: nor a star at A13). */
  surprise?: 'seal' | 'bottle' | 'treasure' | 'challenge' | 'black';
  /** Coins on top of the tip when it is delivered (the treasure). */
  bonus?: number;
  /** A message in a bottle: which story its note tells (surprises.json). */
  story?: number;
  /** A letter of story mode: it stays in the bag until its courier decides what to do with it. */
  /** A piece of a town day's written mail (sim/town.ts). */
  post?: string;
  letter?: { id: string; name: string; /** Nobody knows who it is for yet: what is on the envelope. */ hint?: string };
}

/** Tip multiple per parcel tier (M17). */
export const TIER_TIPS = [1, 1, 1.25, 1.5, 2] as const;

/** A parcel's tier (M17): 1 plain, 2 one trait, 3 two traits or far, 4 two traits, far and due. It picks the day's mail. */
export function tierOf(traits: readonly string[], far: boolean, due: boolean): number {
  const t = traits.filter((x) => x !== 'urgent').length + (due || traits.includes('urgent') ? 1 : 0);
  return Math.max(1, Math.min(4, 1 + t + (far ? 1 : 0) - (t >= 3 ? 1 : 0)));
}

/**
 * The tier a parcel's tip pays at: its tier less the steps `heavy` (its weight tip, tips plan §2.2) and the care traits
 * fragile, hot and cold (their care tip, M29 step 4) gave it, since those pay their own tip.
 * The day still picks mail by the full tier, so such parcels turn up as often as before.
 */
const OWN_TIP: readonly string[] = ['heavy', 'fragile', 'hot', 'cold'];
export function tipTierOf(tier: number, traits: readonly string[], far: boolean, due: boolean): number {
  if (!traits.some((x) => OWN_TIP.includes(x))) return tier;
  return Math.max(1, tier - (tierOf(traits, far, due) - tierOf(traits.filter((x) => !OWN_TIP.includes(x)), far, due)));
}

/** What a round day (M17) asks of the planner. Plain data: comes from sim/round.ts. */
export interface RoundDay {
  /** Day of the round, 1–5. */
  day: number;
  card: string;
  festival: string;
  /** Warmth to reach today. */
  target: number;
  /** Districts where most of today's mail goes (the rest of town is still reachable). */
  focus: string[];
  /** M32: where the day dawns, best first (the first that is open and reachable wins; the Harbour otherwise). Absent: the Harbour, the whole town in play. */
  startPref?: string[];
  /** M32: the card has no place of its own, so its districts are the start's ring. */
  generic?: boolean;
  /** Days 1–2: mail comes from, and goes to, only these (the Harbour and one district next to it); every district is in play from day 3. */
  limit?: string[];
  /** Relative weight of parcels by their own tier (index 1–4). */
  tierWeights: [number, number, number, number, number];
  /** Parcels at dawn, and how many may wait at once during the day. */
  dawn: number;
  mailTarget: number;
  /** Mail gaps are multiplied by this (0.5: twice as fast). */
  mailPace?: number;
  /** M19b: a black seal arrives today; Keepsakes push seal due times and golden hour (fraction of the day). */
  blackSeal?: boolean;
  sealDue?: number;
  goldenBonus?: number;
  /** Districts the courier can't reach yet (no mail for anyone who lives there). */
  unreachable?: string[];
  /** Only parcels with this trait today (Quiet Sunday: hot; the Wedding: fragile). */
  onlyTrait?: string;
  /** M21: whether a favour may come today (see sim/favours.ts). */
  favour?: FavourAsk;
  /** M19a: only these parcels (Lighthouse Night). */
  onlyParcels?: string[];
  /** M19a ascension: due times ×, a daily weather shift (temperature drift × while it lasts), a wriggled-free parcel scampers (m/s) for a roof, bumpy streets (condition lost a second when running on cobbles with a fragile parcel). */
  dueMul?: number; weatherShift?: number; runaway?: number; bumpy?: number;
  /** M25 A14: seconds before waiting mail turns grumpy (tips less, pays a rescue bonus). */
  grumpy?: number;
  /** Share of stream mail that gets a due time. */
  dueShare?: number;
  /** Tips ×; stars × (M30: the Wedding counts double); a bonus ★ on every Nth delivery (First snow, Quiet Sunday). */
  tipMul?: number;
  starMul?: number;
  starEvery?: number;
  /** The treasure map was taken last night (M17b): a hidden tier-4 parcel waits today. */
  treasure?: boolean;
  /** M18: today brings this courier's challenge parcel. */
  challenge?: string;
}

/** Extra seconds a stream parcel that crosses regions has before it is due (M15). */
export const FAR_DUE_SECONDS = 120;

/** Everything about a day that the seed decides. Plain data: the host sends it to guests as is. */
/** What changes in a town somebody lives in; those in `SOFT` are only to be looked at. */
export type Scenery = 'wetslot' | 'backwall' | 'backdoor' | 'openback' | 'nook' | 'seat' | 'awning' | 'greenlamp' | 'rosepot' | 'rosebell' | 'kite' | 'cuptable' | 'bunting' | 'nestbox' | 'lanterns' | 'glasshouse' | 'bandstand' | 'feast' | 'band';
const SOFT = new Set<string>(['tide', 'openback', 'nook', 'greenlamp', 'kite', 'bunting', 'nestbox', 'lanterns']);
/** Something put in the way for a day of a story: `pos` is the middle of its top. */
export interface StoryBlock { /** `tide` is water that comes in while a countdown runs: nothing to stand on. */ kind: 'crate' | 'raft' | 'skiff' | 'pole' | 'plank' | 'stone' | 'tide' | 'slot' | Scenery; pos: [number, number, number]; size: [number, number, number] }

export interface DayPlan {
  /** M32: the district the day dawns in and where couriers stand (a respawn, a join and the first frame use it); absent: the Harbour spawn. */
  start?: { district: string; pos: [number, number, number] };
  /** M32: whoever holds today's overflow mail (the start district's post), instead of Halla. */
  post?: string;
  seed: number;
  dayNumber: number;
  players: number;
  weather: Weather;
  /** M38: animals out in town today, not yet met; and whether matchups pay. */
  wild?: PetKind[];
  paws?: boolean;
  /** M39: the day's climb, storm or hand-over (tasks.json). */
  task?: string;
  event: DayEvent;
  /** m/s, non-zero only in a gale. */
  wind: { x: number; z: number };
  goldenFraction: number;
  starsForThree: number;
  parcels: PlannedParcel[];
  restored: string[];
  /** Stamp drafts happen (off for the fixed test days). */
  drafts: boolean;
  /** A day of story mode; without a clock, only the courier (or the story) ends it. */
  story?: { clock: boolean; /** The day is somewhere else, under this name. */ place?: string; /** The light has turned to evening. */ late?: boolean; /** A cut scene, and the things it left standing. */ stage?: Stage; /** The faces of the talk going on. */ cast?: Cast;
    /** Things to run and jump over, only today. */ blocks?: StoryBlock[];
    /** Town life: the stops of the post bus. At each of them you say where to. */ bus?: string[];
    /** It rains all day (to be seen and heard: nobody slips). */ rain?: boolean; /** Town life: over the harbour at dusk. */ fest?: 'fireworks';
    /** How far the tide is in, 0 to 1 (days with a `tide` block). */ tide?: number;
    /** Town life: a Hook in the water, glints on it, and an animal of nobody's. */
    line?: { x: number; y: number; z: number; bite: boolean }; glints?: [number, number][]; /** ...bottles, the pots by your door, and the night with its fireflies. */ bottles?: [number, number][]; garden?: { at: [number, number, number]; pots: ({ plant: string; k: 0 | 1 | 2; wet: boolean } | null)[] }; night?: boolean; flies?: { id: number; x: number; y: number; z: number; lit: boolean }[]; stray?: Stray & { kind: string }; door?: [number, number, number];
    /** The steps where you can go in now: the houses that are open, and your own home (`home`). */ doors?: { id: string; icon: string; name: string; at: [number, number, number]; home?: true }[]; };
  /** F2: today is a Festival (free play). */
  festival?: { id: string; name: string };
  /** Pets that came along today, one per courier at most (M13). */
  pets: DayPet[];
  /** Districts open today (the room's best rank opens them); the Harbour is always open. */
  open: string[];
  /** Shortcuts open today (M30: all of them, always; once earned with friendship). */
  shortcuts: string[];
  /** Townsfolk routines for the day (M11). Absent: everyone stays at their door (fixed test days, older plans). */
  schedule?: Record<string, Stop[]>;
  /**
   * The mail stream (M12): parcels that arrive during the day, in this order, whenever fewer than `mailTarget`
   * are waiting. On arrival the host appends one to `parcels` (its uid is its index there). Absent: no stream.
   */
  stream?: PlannedParcel[];
  mailTarget?: number;
  /** A round day (M17): the round's rules for today. Absent: the old endless days (co-op links, test days). */
  round?: RoundDay;
  /** M21: today's favour on a round day (a quest id), and its pay multiplier from Hilda's letter. */
  favour?: { id: string; bonus?: number };
  /** A7: town trophies built so far (solid where they stand; the renderer draws them). */
  trophies?: Trophy[];
  /** The evening at home: things to pick up along the route today (only when the plan asked for them). */
  finds?: PlannedFind[];
  /** M27 step 6: today's known gift-givers (npc ids; with finds only): a 2-star delivery to them always gives a gift. */
  giftGivers?: string[];
  /** M28: tonight's pet fetch wish (a material id; with finds only): a wished find is on the day, a wished gift is what the gift-givers give. */
  fetch?: string;
  /** Round days (M17b): today's happenings and the gold seal, if any (it arrives at `at`, a fraction of the day). */
  surprises?: { happenings: PlannedHappening[]; shift?: PlannedHappening; seal?: { at: number; parcel: PlannedParcel }; challenge?: { at: number; parcel: PlannedParcel }; black?: { at: number; parcel: PlannedParcel } };
}

/** Share of days each ferry visitor is in town (M14). */
export const VISITOR_CHANCE = 0.5;

/** Mail stream pacing (seconds, at a 900 s day; shorter days scale down). */
export const MAIL = { firstAfter: 25, gapMin: 18, gapMax: 36, lastFraction: 0.93 } as const;

export interface PlanOptions {
  /** The evening at home: scatter route finds today, and the pets' bond levels (pet kind to level). */
  finds?: boolean; bonds?: Readonly<Record<string, number>>;
  /** M28: tonight's pet fetch wish (a material id), when there is one. */
  fetch?: string;
  seed: number; players: number; dayNumber?: number; restored?: readonly string[];
  lateMail?: readonly { defId: string; recipientId: string }[];
  /** Player ids with a rank test today. */
  rankTests?: readonly number[];
  weather?: Weather; event?: DayEvent;
  /** The best rank in the room: districts up to it are open (all of them if omitted). */
  teamRank?: number;
  /** Who brings which pet today (M13). Omitted: a solo courier brings `petKind` (default the seal pup), as before M13. */
  pets?: readonly DayPet[];
  petKind?: PetKind;
  /** M38: the animals the courier has met. Given (free play), today may hold one of the others. */
  known?: readonly PetKind[];
  /** M38: an animal along that suits the mail pays a star. */
  /** M39: put this task on the day; a challenge is the whole day. */
  task?: string;
  paws?: boolean;
  /** A solo courier with no hand cart (Kai): no two-person parcels; a heavy one-person parcel takes the dawn one's place. */
  noDuo?: boolean;
  /** A round day (M17): every district reachable, mail focused on the card's districts, tiers by day. */
  round?: RoundDay;
  /** A7: town trophies built so far. */
  trophies?: readonly Trophy[];
  /** F2: a free-play Festival day: its name, and the set of parcels it brings (weather and event come in the options above). */
  festival?: { id: string; name: string; onlyParcels?: readonly string[] };
  /** M29 step 7: a new free-play courier's first days (1–5), each bringing one new thing; see INTRO. */
  intro?: number;
}

/**
 * M29 step 7: what a new courier meets on free-play days 1–5 (plan §7). Each day lets in one more kind of mail
 * (`allow`: the traits that may show up; `want`: how many of the day's new kind at least), and the day's event:
 * day 4 closes the Grand Bridge (a throw crosses it), day 5 washes a bottle ashore. From day 6 on, days run as usual.
 */
export const INTRO: Readonly<Record<number, { allow: readonly string[]; want?: { traits: readonly string[]; n: number }; event?: DayEvent; duo: boolean }>> = {
  1: { allow: ['heavy', 'urgent'], event: 'none', duo: false },
  2: { allow: ['heavy', 'urgent', 'hot', 'cold'], want: { traits: ['hot', 'cold'], n: 2 }, event: 'none', duo: false },
  3: { allow: ['heavy', 'urgent', 'hot', 'cold', 'fragile'], want: { traits: ['fragile'], n: 2 }, event: 'none', duo: true },
  4: { allow: ['heavy', 'urgent', 'hot', 'cold', 'fragile'], event: 'bridge', duo: true },
  5: { allow: ['heavy', 'urgent', 'hot', 'cold', 'fragile', 'secret', 'alive'], duo: true },
};
/** The intro day for free-play day `n`, if it is one. */
export const introDay = (n: number | undefined): number | undefined => (n !== undefined && n >= 1 && n <= 5 ? n : undefined);

/** The first days of a round keep to two neighbouring districts, so a courier with few Stamps and skills is not sent across the whole map. */
export const EARLY_DAYS = 2;
/** Districts that border the Harbour on foot. */
export const HARBOUR_NEIGHBOURS = ['oldtown', 'hill', 'cliffs', 'island'];
/** Days 1–2: the Harbour and one neighbour from the day card's focus (one the courier can reach), else Old Town; the briefing shows these two. */
export function starterDay(R: RoundDay, open: readonly string[]): RoundDay {
  const ok = (d: string) => HARBOUR_NEIGHBOURS.includes(d) && open.includes(d) && !R.unreachable?.includes(d);
  const partner = (R.day >= 2 ? R.startPref?.find(ok) : undefined) ?? R.focus.find(ok) ?? ['oldtown', 'hill'].find(ok) ?? 'oldtown';
  const limit = ['harbour', partner];
  return { ...R, focus: limit, limit };
}

export interface DayPet { owner: number; kind: PetKind; /** M41: the animal whose trick this one has learned. */ trick?: PetKind; /** The evening at home: how well bonded this pet is (0 to 5); a bonded pet walks a little faster. */ bond?: number }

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
  // M41: some challenges bring their own weather.
  const weather = (taskDef(o.task)?.challenge ? taskDef(o.task)!.weather : undefined) ?? o.weather ?? pickWeighted(rng, WEATHERS, (w) => (w === 'clear' ? 4 : 2));
  const intro = !o.round && o.intro !== undefined ? INTRO[o.intro] : undefined;
  // Intro days (M29): no event, or the day's own; the bridge only once Old Town is open (else a quiet day). The roll
  // is drawn whenever no event is given (so an intro day's mail matches the same day without the intro).
  const introEvent = intro?.event === 'bridge' && !openDistricts(o.teamRank ?? MAX_RANK, level, o.restored ?? []).includes('oldtown') ? 'none' : intro?.event;
  const rolled = o.event ?? EVENTS[Math.floor(rng() * EVENTS.length)]!;
  const event = o.event ?? introEvent ?? rolled;
  const angle = rng() * Math.PI * 2;
  // M24 Kite Hill: the kite festival's gale blows harder.
  const blow = 3.5 * (event === 'kites' ? KITES.windMul : 1);
  const wind = weather === 'gale' ? { x: Math.cos(angle) * blow, z: Math.sin(angle) * blow } : { x: 0, z: 0 };

  const open = openDistricts(o.round ? MAX_RANK : o.teamRank ?? MAX_RANK, level, restored);
  const R = o.round && o.round.day <= EARLY_DAYS ? starterDay(o.round, open) : o.round;
  const canReach = (d: string) => !R?.unreachable?.includes(d);
  // M32: where the day dawns. Round days: day 1 the Harbour, day 2 the early pair's partner, then the card's first start that is open and reachable
  // (the Harbour otherwise), the Festival's own. Free play past the intro days rotates through the open districts (its own random stream).
  let startD = 'harbour';
  if (R?.startPref) {
    if (R.day <= EARLY_DAYS) startD = R.day === 1 ? 'harbour' : R.limit?.find((d) => d !== 'harbour') ?? 'harbour';
    else startD = R.startPref.find((d) => open.includes(d) && canReach(d)) ?? 'harbour';
  } else if (taskDef(o.task)?.from) {
    startD = 'harbour'; // M41: this challenge says itself where it begins (`start`, below)
  } else if (!o.round && !intro && !o.festival && (o.dayNumber ?? 1) > 5) {
    const cands = open.filter((d) => d !== 'harbour');
    const rr = mulberry32(hashSeed(o.seed, 0x5747));
    startD = cands.length && rr() < 0.8 ? cands[Math.floor(rr() * cands.length)]! : 'harbour';
  }
  const rotating = Boolean(R?.startPref) || startD !== 'harbour';
  // Days 3–4 of a round (and free-play days that start away): the day's mail stays in the start's ring (the start, who is on foot from it, and a card's own districts); a
  // few errands go further. The early days keep their pair; the Festival keeps the whole town.
  const ringDay = R?.startPref ? R.day > EARLY_DAYS && R.day < 5 : startD !== 'harbour';
  const ring = ringDay ? [...new Set([startD, ...districtRing(startD), ...(R && !R.generic ? R.focus : [])])].filter((d) => open.includes(d) && canReach(d)) : undefined;
  const lim = R?.limit ?? ring;
  // Mail (recipients, senders, spots) stays inside the starter pair on the early days; `open` still says which districts the town has open.
  const isOpenAll = (p: readonly number[]) => open.includes(districtAt(p[0]!, p[2]!));
  const isOpen = (p: readonly number[]) => { const d = districtAt(p[0]!, p[2]!); return open.includes(d) && (!lim || lim.includes(d)); };
  const shortcuts = Object.keys(level.shortcuts);
  const homes = new Map(level.npcs.map((n) => [n.id, n.pos]));
  const reachable = (p: readonly number[]) => canReach(districtAt(p[0]!, p[2]!));
  const npcs = npcDefs.filter((n) => isAvailable(n, restored) && homes.has(n.id) && isOpen(homes.get(n.id)!) && reachable(homes.get(n.id)!));
  // Townsfolk anywhere open: late mail and the day's few far errands may be for them.
  const npcsAll = ring ? npcDefs.filter((n) => isAvailable(n, restored) && homes.has(n.id) && isOpenAll(homes.get(n.id)!) && reachable(homes.get(n.id)!)) : npcs;
  const given = new Map<string, number>();
  // Round days (M17): most mail is for townsfolk who live in the day card's districts.
  const focusIds = R ? npcs.filter((n) => R.focus.includes(districtAt(homes.get(n.id)![0]!, homes.get(n.id)![2]!))).map((n) => n.id) : [];
  const recipientFor = (spawn: readonly number[], def?: ParcelDef, sender?: string): string => {
    // Project parcels (ski wax, lantern oil...) go to the person who asked for them, when they are in town.
    if ((def?.requires || def?.special === 'festival') && def.recipient && def.recipient !== sender && npcs.some((n) => n.id === def.recipient)) return def.recipient;
    const focused = focusIds.length && rng() < 0.85 ? npcs.filter((n) => focusIds.includes(n.id)) : npcs;
    const others = focused.filter((n) => n.id !== sender).length ? focused.filter((n) => n.id !== sender) : npcs.filter((n) => n.id !== sender);
    const far = others.filter((n) => dist2(homes.get(n.id)!, spawn) > 12 && (given.get(n.id) ?? 0) < 3);
    const pick = (far.length ? far : others)[Math.floor(rng() * (far.length || others.length))]!;
    given.set(pick.id, (given.get(pick.id) ?? 0) + 1);
    return pick.id;
  };
  // Senders: each parcel waits with someone who hands it over, one parcel per hand-off slot in front of them
  // (a two-person parcel takes two). Up to 3 slots per sender; the rest wait at the post office with Halla.
  const placements = new Map(level.npcs.map((n) => [n.id, n]));
  const used = new Map<string, number>();
  // M32: overflow mail waits with the start district's post (Halla on the Festival and where nothing is set).
  const POST = rotating && !(R && R.day >= 5) ? districtPost(startD) : 'halla_post';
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
  const duoSpots = shuffled(rng, level.duoSpots.filter(inPlay)).filter((p) => isOpen(p) && reachable(p));
  // On days with two-person parcels, keep single parcels off the two-person spots (they share places).
  const clash = (s: readonly number[]) => scale.duo > 0 && level.duoSpots.some((d) => Math.hypot(d[0]! - s[0]!, d[2]! - s[2]!) < 3);
  const spots = shuffled(rng, level.spots.filter(inPlay)).filter((s) => !clash(s) && isOpen(s) && reachable(s));
  let si = 0, di = 0;
  const parcels: PlannedParcel[] = [];
  // Late mail comes back through the post office.
  for (const late of (o.lateMail ?? []).slice(0, 4)) {
    if (!parcelDefs.some((d) => d.id === late.defId) || !npcsAll.some((n) => n.id === late.recipientId)) continue;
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
  const allMail = parcelDefs.filter((d) => d.weight > 0 && !d.special && isAvailable(d, restored));
  const festSet = o.festival?.onlyParcels;
  const themed = R?.onlyParcels ? parcelDefs.filter((d) => R.onlyParcels!.includes(d.id))
    : festSet ? parcelDefs.filter((d) => festSet.includes(d.id))
    : R?.onlyTrait ? allMail.filter((d) => (d.traits as readonly string[]).includes(R.onlyTrait!)) : allMail;
  // Day 1 of a round (play test after M17a): no secret letters or wriggling kittens while learning the town.
  const learning = R?.day === 1 ? themed.filter((d) => !d.traits.some((t) => t === 'secret' || t === 'alive')) : themed;
  const pool0 = learning.length ? learning : themed.length ? themed : allMail;
  // Intro days (M29): only the traits the courier has met so far.
  const introPool = intro && !festSet ? pool0.filter((d) => d.traits.every((t) => intro.allow.includes(t))) : pool0;
  const pool = introPool.length ? introPool : pool0;
  const weightOf = (x: ParcelDef) => x.weight * (R ? R.tierWeights[tierOf(x.traits, false, false)] ?? 0.05 : 1) + (R || festSet ? 0.01 : 0);
  const count = new Map<string, number>();
  const draw = (defs: ParcelDef[]) => {
    const ok = defs.filter((d) => (count.get(d.id) ?? 0) < 2);
    const d = pickWeighted(rng, ok.length ? ok : defs, weightOf);
    count.set(d.id, (count.get(d.id) ?? 0) + 1);
    return d;
  };
  const duos = pool.filter((d) => d.size === 'duo'), singles = pool.filter((d) => d.size !== 'duo');
  // M32: on a day that stays in its ring, one dawn parcel is an errand for someone outside it (a bus or a ferry away): the tier pays for the trip.
  const errandTo = ring ? npcsAll.filter((n) => !npcs.some((m) => m.id === n.id)) : [];
  const add = (d: ParcelDef, fallback: () => [number, number, number], errand = false) => {
    const s = senderFor(d);
    const spawn = s?.spawn ?? fallback();
    const to = errand && errandTo.length ? errandTo[Math.floor(rng() * errandTo.length)]!.id : recipientFor(spawn, d, s?.id);
    const home = homes.get(to)!;
    const far = regionAt(spawn[0], spawn[2]) !== regionAt(home[0]!, home[2]!);
    // Round days: an urgent parcel is due at noon; some others get a due time too (later days).
    const due0 = d.traits.includes('urgent') ? 0.5 : R && rng() < (R.dueShare ?? 0) ? 0.55 + rng() * 0.3 : undefined;
    // Ascension (M19a, A5): due times come sooner.
    const due = due0 !== undefined ? due0 * (R?.dueMul ?? 1) : undefined;
    parcels.push({
      defId: d.id, recipientId: to, spawn, ...(s ? { senderId: s.id } : {}),
      ...(due !== undefined ? { due } : {}),
      ...(far ? { far: true } : {}),
      ...(R ? { tier: tierOf(d.traits, far, due !== undefined) } : {}),
    });
  };
  // A Festival's own set (`onlyParcels`) has a duo only if its list names one (the Lantern Festival's dragon head).
  const duoCount = R ? (R.day >= 2 && duos.length && !R.onlyTrait ? 1 : 0) : festSet && !duos.length ? 0 : intro && !intro.duo ? 0 : scale.duo;
  const total = R ? R.dawn : scale.parcels;
  const heavies = singles.filter((d) => d.traits.includes('heavy'));
  for (let i = 0; i < duoCount; i++) {
    if (o.noDuo && heavies.length) add(draw(heavies), () => spots[si++ % spots.length]!);
    else if (!o.noDuo) add(draw(duos), () => duoSpots[di++ % duoSpots.length]!);
  }
  // Intro days: the day's new kind of mail shows up at least `want.n` times.
  const wanted = intro?.want && !festSet ? singles.filter((d) => d.traits.some((t) => intro.want!.traits.includes(t))) : [];
  const lastSingle = total - duoCount - 1;
  for (let i = 0; i < total - duoCount; i++) add(draw(i < (intro?.want?.n ?? 0) && wanted.length ? wanted : singles), () => spots[si++ % spots.length]!, i === lastSingle && lastSingle > 0 && R !== undefined && R.day >= 3);
  // Day 4 with the bridge closed: one parcel waiting on the harbour side is for someone in Old Town, so the day asks for a throw (or the long way round).
  if (intro && event === 'bridge') {
    const old = npcs.filter((n) => districtAt(homes.get(n.id)![0]!, homes.get(n.id)![2]!) === 'oldtown' && n.id !== POST);
    const q = parcels.find((p) => !p.late && !p.forPlayer && districtAt(p.spawn[0], p.spawn[2]) === 'harbour' && getParcelDef(p.defId).size !== 'duo' && !getParcelDef(p.defId).traits.includes('heavy'));
    if (q && old.length && districtAt(homes.get(q.recipientId)![0]!, homes.get(q.recipientId)![2]!) !== 'oldtown') q.recipientId = old[Math.floor(rng() * old.length)]!.id;
  }
  // Round surprises (M17b), drawn after everything above so they never change the dawn mail.
  let surprises: DayPlan['surprises'];
  if (R) {
    if (R.treasure && spots.length) {
      const spawn = spots[si++ % spots.length]!;
      parcels.push({ defId: 'treasure_chest', recipientId: recipientFor(spawn), spawn, tier: 4, surprise: 'treasure', bonus: TREASURE_COINS });
    }
    const happenings = planHappenings(o.seed, R.day, spots);
    for (const h of happenings) {
      if (h.id !== 'bottle' || !h.spot) continue;
      const story = Math.floor(mulberry32(hashSeed(o.seed, 0xb07))() * BOTTLE_STORIES.length);
      h.parcel = { defId: 'bottle_message', recipientId: recipientFor(h.spot), spawn: h.spot, tier: 3, surprise: 'bottle', story, streamed: true };
    }
    let seal: { at: number; parcel: PlannedParcel } | undefined;
    if (SEAL.days.includes(R.day)) {
      const r = mulberry32(hashSeed(o.seed, 0x5ea1));
      const kinds = singles.filter((d) => d.traits.length > 0);
      const d = pickWeighted(r, kinds.length ? kinds : singles, (x) => x.weight);
      const to = recipientFor([0, 0, 0], d);
      const from = (d.senders ?? []).find((id) => id !== to && npcs.some((n) => n.id === id)) ?? (to === POST ? undefined : POST);
      seal = {
        at: SEAL.from + r() * (SEAL.to - SEAL.from),
        parcel: { defId: d.id, recipientId: to, spawn: [0, 0, 0], streamed: true, tier: SEAL.tier, surprise: 'seal', dueIn: SEAL.dueSeconds + (R.sealDue ?? 0), ...(from ? { senderId: from } : {}) },
      };
    }
    // The courier's challenge (M18): their own parcel, waiting with a sender from 20–40% of the day.
    let challenge: { at: number; parcel: PlannedParcel } | undefined;
    const cdef = R.challenge ? CHALLENGES[R.challenge] : undefined;
    if (cdef) {
      const r = mulberry32(hashSeed(o.seed, 0xc4a1));
      const d = getParcelDef(cdef);
      const to = recipientFor([0, 0, 0], d);
      const from = npcs.map((n) => n.id).filter((id) => id !== to && id !== POST);
      const sender = from.length ? from[Math.floor(r() * from.length)]! : POST;
      challenge = { at: 0.2 + r() * 0.2, parcel: { defId: d.id, recipientId: to, spawn: [0, 0, 0], streamed: true, tier: 3, surprise: 'challenge', ...(sender !== to ? { senderId: sender } : {}) } };
    }
    // The black seal (M19b): the trickiest parcel of the day, for someone outside the day's districts, due soon.
    let black: { at: number; parcel: PlannedParcel } | undefined;
    if (R.blackSeal) {
      const r = mulberry32(hashSeed(o.seed, 0xb1ac));
      const most = Math.max(...singles.map((d) => d.traits.length));
      const d = pickWeighted(r, singles.filter((x) => x.traits.length === most), (x) => x.weight);
      const away = npcs.filter((n) => !focusIds.includes(n.id) && n.id !== POST && n.id !== d.recipient);
      const to = away.length ? away[Math.floor(r() * away.length)]!.id : recipientFor([0, 0, 0], d);
      const from = (d.senders ?? []).find((id) => id !== to && npcs.some((n) => n.id === id)) ?? (to === POST ? undefined : POST);
      black = {
        at: BLACK_SEAL.from + r() * (BLACK_SEAL.to - BLACK_SEAL.from),
        parcel: { defId: d.id, recipientId: to, spawn: [0, 0, 0], streamed: true, tier: BLACK_SEAL.tier, surprise: 'black', dueIn: BLACK_SEAL.dueSeconds + (R.sealDue ?? 0), ...(from ? { senderId: from } : {}) },
      };
    }
    surprises = { happenings, ...(R.weatherShift ? { shift: planShift(o.seed, R.day) } : {}), ...(seal ? { seal } : {}), ...(challenge ? { challenge } : {}), ...(black ? { black } : {}) };
  } else if (intro && o.intro === 5) {
    // Intro day 5 (M29): a bottle washes ashore a little way into the day: on a beach once the Island is open, else
    // at the harbour's open spot nearest the sea (the far south). Its own random stream, so the dawn mail is the same.
    const r = mulberry32(hashSeed(o.seed, 0xb07));
    const beaches = BEACHES.filter((b) => isOpen(b));
    const shore = [...spots].sort((x, y) => y[2]! - x[2]!)[0];
    const spot = beaches.length ? beaches[Math.floor(r() * beaches.length)]! : shore;
    if (spot) {
      const at: [number, number, number] = [spot[0]!, spot[1]!, spot[2]!];
      const story = Math.floor(r() * BOTTLE_STORIES.length);
      surprises = { happenings: [{ id: 'bottle', at: 0.2, spot: at, parcel: { defId: 'bottle_message', recipientId: recipientFor(at), spawn: at, surprise: 'bottle', story, streamed: true } }] };
    }
  }
  // M21: a favour from someone in town today whose errand fits the day.
  const inTown = new Set(npcs.map((n) => n.id));
  const favour = R?.favour ? pickFavour(o.seed, R.favour, (id) => (inTown.has(id) ? homes.get(id) : undefined), weather) : undefined;
  const stream = planStream(o.seed, players, pool, npcs.map((n) => n.id), placements, homes, R ? { focus: focusIds, weightOf, dueShare: R.dueShare ?? 0, dueMul: R.dueMul ?? 1 } : undefined, Boolean(o.noDuo), POST);
  const schedule = planSchedule({ seed: o.seed, weather, event, restored, open, inTown: npcs.map((n) => n.id) });
  // M39: the keeper waits at the goal, and the task's mail comes on top of the dawn mail (on a challenge it is all there is).
  const task = taskDef(o.task);
  let dawn = parcels, later = stream;
  if (task) {
    schedule[task.keeper] = [{ at: 0, haunt: taskHaunt(task.id), doing: 'waiting' }];
    const mail: PlannedParcel[] = task.parcels.map((defId, i) => ({ defId, recipientId: task.keeper, spawn: [...(task.spots?.[i] ?? task.start!)] as [number, number, number], task: true }));
    dawn = [...(task.challenge ? [] : parcels), ...mail];
    if (task.challenge) later = [];
  }
  return {
    seed: o.seed, dayNumber: o.dayNumber ?? 1, players, weather, event, wind,
    goldenFraction: (R ? 1 / 6 : GOLDEN_FRACTION) * (event === 'lanterns' ? 2 : 1) + (R?.goldenBonus ?? 0),
    starsForThree: scale.starsForThree, parcels: dawn, restored, drafts: true,
    ...(task ? { task: task.id } : {}),
    ...(o.known && !R ? { wild: wildToday(o.known, weather, open) } : {}),
    ...(o.paws ? { paws: true } : {}),
    pets: (o.pets ? o.pets.map((x) => ({ ...x })) : players === 1 ? [{ owner: 0, kind: o.petKind ?? 'seal' }] : []).map((x) => (o.bonds?.[x.kind] ? { ...x, bond: o.bonds[x.kind]! } : x)),
    open, shortcuts,
    schedule,
    stream: later,
    mailTarget: task?.challenge ? 0 : R ? R.mailTarget : 3 + players + Math.floor(((o.teamRank ?? MAX_RANK) - 1) / 2),
    ...(task?.from ? { start: { district: task.district, pos: [...task.from] as [number, number, number] } } : {}),
    ...(rotating ? { start: { district: startD, pos: districtStart(startD, level.busStops) }, post: POST } : {}),
    ...(R ? { round: { ...R, focus: ring && R.generic ? [...ring] : [...R.focus], tierWeights: [...R.tierWeights] as RoundDay['tierWeights'] } } : {}),
    ...(o.festival ? { festival: { id: o.festival.id, name: o.festival.name } } : {}),
    ...(surprises ? { surprises } : {}),
    ...(favour ? { favour } : {}),
    ...(o.trophies?.length ? { trophies: o.trophies.map((t) => ({ ...t })) } : {}),
    ...(o.finds ? { finds: planFinds(o.seed, spots, undefined, o.fetch), ...(o.fetch ? { fetch: o.fetch } : {}), giftGivers: pickGiftGivers(o.seed, [...parcels, ...stream.slice(0, 12)].map((q) => q.recipientId)) } : {}),
  };
}

/**
 * The day's mail stream: what arrives, from whom, for whom, in order. Its own random stream, so it never
 * changes the dawn parcels. Where a parcel waits is decided on arrival (the first free hand-off slot).
 */
function planStream(
  seed: number, players: number, pool: readonly ParcelDef[], inTown: readonly string[],
  placements: ReadonlyMap<string, { handoff?: readonly (readonly number[])[] }>, homes: ReadonlyMap<string, readonly number[]>,
  /** Round days (M17): focused recipients, tier weights and the share of mail with a due time. */
  r?: { focus: readonly string[]; weightOf: (d: ParcelDef) => number; dueShare: number; dueMul?: number },
  noDuo = false,
  post = 'halla_post',
): PlannedParcel[] {
  const regionOf = (id: string | undefined) => { const h = homes.get(id ?? post); return h ? regionAt(h[0]!, h[2]!) : null; };
  const rng = mulberry32(hashSeed(seed, 0x57e4));
  const senders = inTown.filter((id) => (placements.get(id)?.handoff ?? []).length > 0);
  const out: PlannedParcel[] = [];
  let lastTo = '';
  const n = 30 + 15 * players;
  for (let i = 0; i < n; i++) {
    const w = r?.weightOf ?? ((x: ParcelDef) => x.weight);
    let d = pickWeighted(rng, pool, (x) => w(x) * (x.size === 'duo' ? 0.4 : 1));
    if (d.size === 'duo' && players === 1 && (noDuo || rng() < 0.5) && pool.some((x) => x.size !== 'duo')) d = pickWeighted(rng, pool.filter((x) => x.size !== 'duo'), w);
    // From its usual senders when one is in town, else anyone (or the mail boat, a third of the time).
    const usual = (d.senders ?? []).filter((id) => senders.includes(id));
    const from = usual.length && rng() < 0.7 ? usual[Math.floor(rng() * usual.length)]! : rng() < 0.33 ? undefined : senders[Math.floor(rng() * senders.length)];
    const fixed = (d.requires || d.special === 'festival') && d.recipient && inTown.includes(d.recipient) && d.recipient !== from ? d.recipient : undefined;
    const near = r && r.focus.length && rng() < 0.85 ? inTown.filter((id) => r.focus.includes(id)) : inTown;
    const choices = near.filter((id) => id !== from && id !== lastTo).length ? near.filter((id) => id !== from && id !== lastTo) : inTown.filter((id) => id !== from && id !== lastTo);
    const to = fixed ?? choices[Math.floor(rng() * choices.length)] ?? inTown[0]!;
    lastTo = to;
    const urgent = d.traits.includes('urgent');
    // Mail with no sender comes off the mail boat at the post office.
    const far = regionOf(from) !== regionOf(to);
    const dueIn0 = urgent ? 150 : rng() < (r ? r.dueShare : 0.25) ? 180 + Math.floor(rng() * 4) * 30 : undefined;
    const dueIn = dueIn0 !== undefined ? Math.round(dueIn0 * (r?.dueMul ?? 1)) : undefined;
    out.push({
      defId: d.id, recipientId: to, spawn: [0, 0, 0], streamed: true, ...(from ? { senderId: from } : {}),
      ...(dueIn ? { dueIn: dueIn + (far ? FAR_DUE_SECONDS : 0) } : {}), ...(far ? { far: true } : {}),
      ...(r ? { tier: tierOf(d.traits, far, Boolean(dueIn)) } : {}),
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

type BoxPlan = Pick<DayPlan, 'weather' | 'event'> & Partial<Pick<DayPlan, 'open' | 'shortcuts' | 'restored' | 'schedule' | 'round' | 'trophies' | 'story'>>;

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
  out.push(...trophyBoxes(plan.trophies ?? []));
  for (const b of plan.story?.blocks ?? []) if (!SOFT.has(b.kind)) out.push({ pos: [b.pos[0], b.pos[1] - b.size[1] / 2, b.pos[2]], size: b.size, color: '#000000', hidden: true });
  if (plan.weather === 'snow') out.push({ pos: [0, -0.55, -29], size: [100, 0.5, 14], color: '#e8f4fb', mat: 'ice' });
  // R2: "the winter the ice was good": on a snow day the sea freezes between the Skerries and across the strait, so they can be walked to.
  if (plan.weather === 'snow') for (const z of regionIce(plan.open ?? [])) out.push({ pos: z.pos, size: z.size, color: '#e8f4fb', mat: 'ice' });
  if (plan.event === 'market') {
    MARKET_STALLS.forEach(([x, z], i) => out.push({ pos: [x, 0.55, z], size: [3.1, 1.1, 1.6], color: '#000000', hidden: true, breakable: `market:${i}` }));
  }
  if (plan.event === 'lantern_market') {
    LANTERN_STALLS.forEach(([x, z, rot], i) => out.push({ pos: [x, 0.55, z], size: Math.abs(rot) % 180 === 90 ? [1.6, 1.1, 3.1] : [3.1, 1.1, 1.6], color: '#000000', hidden: true, breakable: `lmarket:${i}` }));
  }
  if (plan.event === 'bridge') {
    BRIDGE_WORKS.forEach((b, i) => out.push({ pos: [b.x, b.h / 2, b.z], size: [b.w, b.h, 0.4], color: '#000000', hidden: true, breakable: `bridge:${i}` }));
  }
  // The shop counters (M13): a stall each, solid like the market stalls. Not on round days (play test after M17a):
  // a round's shop is the one between days.
  if (!plan.round) for (const sh of shopDefs) out.push({ pos: [sh.counter[0], sh.counter[1] + 0.55, sh.counter[2]], size: shopBoxSize(sh.rot), color: '#000000', hidden: true });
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
export { BRIDGE_WORKS };
export const MARKET_STALLS: readonly [number, number][] = [[-12, 35], [-6, 35], [6, 35], [12, 35], [-6, 21.5], [6, 21.5]];

export const levelFor = (plan: BoxPlan, base: Level = baseLevel): Level => withBoxes(base, planBoxes(plan, base));

/** The restored ski hill keeps the Hill's terraces snowy: the kick-sled is fast there. */
export const SKI_ZONE: Zone = { pos: [82, 4, -48], size: [36, 10, 96] };

/** Movement-relevant weather. The guest's prediction uses the same values. */
export interface Env { grip: number; wind: { x: number; z: number }; snow: boolean; snowZones?: Zone[]; /** M24: lantern strings (no gliding under them) and the market crowd. */ noGlideZones?: Zone[]; /** M24: the day's own crowd. */ crowd?: CrowdDay; /** M24 Ice Fair: thin ice (a heavy carrier slows and slides). */ thinIce?: Zone[]; /** M24 Kite Hill: rising air for any glider, and how much more the wind moves a small parcel in flight. */ updrafts?: Zone[]; lightWind?: number }
export const CLEAR_ENV: Env = { grip: 1, wind: { x: 0, z: 0 }, snow: false };
export const envFor = (plan: Pick<DayPlan, 'weather' | 'wind'> & Partial<Pick<DayPlan, 'restored' | 'event'>>): Env => ({
  grip: plan.weather === 'snow' ? 0.35 : 1, wind: { ...plan.wind }, snow: plan.weather === 'snow',
  snowZones: plan.restored?.includes('ski_hill') ? [SKI_ZONE] : [],
  ...(isKiteDay(plan) ? { updrafts: KITE_UPDRAFTS.map((z) => ({ pos: [...z.pos], size: [...z.size] }) as Zone), lightWind: KITES.lightWind } : {}),
  ...(isMarketDay(plan) ? { noGlideZones: LANTERN_ZONES.map((z) => ({ pos: [...z.pos], size: [...z.size] }) as Zone) } : {}),
  ...(crowdDayOf(plan) ? { crowd: crowdDayOf(plan) } : {}),
  ...(plan.event === 'ice_fair' && plan.weather === 'snow' ? { thinIce: THIN_ICE_ZONES.map((z) => ({ pos: [...z.pos], size: [...z.size] }) as Zone) } : {}),
});

/** Day rating from team stars, against the "3-star day" bar. */
export const dayRating = (stars: number, starsForThree: number): 0 | 1 | 2 | 3 =>
  stars >= starsForThree ? 3 : stars >= (starsForThree * 2) / 3 ? 2 : stars >= starsForThree / 3 ? 1 : 0;
