import data from '../data/stamps.json';
import { getGear } from './content';
import { mulberry32 } from './rng';

export type StampTag = 'movement' | 'throw' | 'temperature' | 'social' | 'carry';
export type PerkStat = keyof Perks;
export interface StampEffect { stat: PerkStat; op: 'add' | 'mul' | 'flag'; value: number }
/** M25: what a Stamp does for a build (display only): feeds the chain, scales the pay, multiplies Warmth, protects, or gets about. */
export type StampRole = 'engine' | 'scaler' | 'multiplier' | 'safety' | 'utility';
export interface StampDef {
  /** M25: the role icon on the card and in the album; no rule depends on it. */
  role?: StampRole;
  id: string; name: string; blurb: string; rarity: Rarity;
  tags: StampTag[]; scope: 'shared' | 'personal' | 'either';
  /** Only offered to couriers who have this ability (M18: glide and the satchel too). */
  requires?: 'sled' | 'glide' | 'satchel';
  /** F2: false = needs round state (favours, the Festival, the round shop): never offered in free play. */
  freePlay?: boolean;
  /** M17: only in this courier's pool (rounds). */
  courier?: string;
  /** M17: a movement skill bought in the round's shop; takes no slot in the book. */
  skill?: boolean;
  /** M17: a courier's signature, always on for them; never offered. */
  innate?: boolean;
  /** M37: it changes a rule and costs something. Sold only in the round's shop, two to a book at most. */
  bargain?: boolean;
  /** M37 On Credit: coins paid the moment it is bought. */
  coinsNow?: number;
  /** M19b: a run-long relic from a black seal or the ghost; no page, never sold or removed. */
  keepsake?: boolean;
  /** M19b: only useful with this perk (a courier's signature, mostly): borrowed badges skip it without. */
  needs?: PerkStat;
  /** M19b: a Stamp+ (Veikko's workbench), stored as `id+`. */
  plus?: boolean;
  /** M22: which of its courier's two styles this Stamp builds. */
  style?: 'a' | 'b';
  /** M23b: only does something with a chain: dormant for a Postbag (who has none) and never offered to her. */
  chain?: boolean;
  /** M23: the badge a courier wears once converted to the subclass `style` (innate: no page, never offered). */
  subclass?: boolean;
  /** Graphics PR 5: the picture on the stamp (UI only; the sim never reads it). */
  art?: { glyph: string; bg?: 'sky' | 'parcel' | 'field' | 'hearth' | 'town' | 'night'; tint?: string };
  effects: StampEffect[];
}
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
/**
 * A set bonus: `count` (default 3) Stamps of a tag, or (M19a) 3 of a courier's own Stamps (their mastery).
 * M19a adds 5-of-a-tag sets on top of the 3-of ones.
 */
export interface SynergyDef { tag?: StampTag; courier?: string; count?: number; name: string; blurb: string; effects: StampEffect[]; art?: { glyph: string } }
/** M19a: a hidden pair of Stamps with a bonus of its own, found by owning both. */
export interface ComboDef { id: string; name: string; needs: string[]; blurb: string; /** M21: a riddle shown in the Album until it is found. */ hint?: string; effects: StampEffect[]; art?: { glyph: string };
  /** M23d: a combo of one subclass's own Stamps, as `<courier>.<a|b>` (the album groups them; other-subclass Stamps are dormant anyway). */
  subclass?: string }

/**
 * M22: a courier's play style; M23: a subclass the courier may convert to. Converted, with 3 of its Stamps the
 * courier gets rank I (`bonus`) and the restriction (`cost`), with 5 rank II (`capstone`), with 7 rank III
 * (`mastery`). A generalist gets none of these, but the courier set and (on style `a`) the `hybrid` set.
 */
export interface StylePart { blurb: string; effects: StampEffect[] }
export interface StyleDef {
  courier: string; id: 'a' | 'b'; name: string; color: string; blurb: string; starter: string;
  bonus?: StylePart; capstone?: StylePart; cost?: StylePart; mastery?: StylePart;
  /** M23: the courier's generalist set, for 2+ Stamps of each subclass (kept on style `a`). */
  hybrid?: StylePart & { name: string };
}
export const STYLE_BONUS = 3;
export const STYLE_CAPSTONE = 5;
/** M23: subclass ranks I, II and III need this many of its Stamps; the generalist's hybrid set this many of each. */
export const SUBCLASS_RANKS = [3, 5, 7] as const;
export const HYBRID_EACH = 2;

export const stampDefs = data.stamps as StampDef[];
export const styleDefs = (data as unknown as { styles: StyleDef[] }).styles;
export const stylesOf = (courier: string): StyleDef[] => styleDefs.filter((d) => d.courier === courier);
export const styleOf = (id: string): StyleDef | undefined => {
  const d = getStampDef(id);
  return d.style && d.courier ? styleDefs.find((x) => x.courier === d.courier && x.id === d.style) : undefined;
};
/** M23: the badge Stamp of a courier's subclass, and the subclass a book is converted to (if any). */
export const subclassBadge = (courier: string, style: 'a' | 'b'): string => `${courier}_sub_${style}`;
export const subclassOf = (stamps: readonly string[]): StyleDef | undefined => {
  for (const id of stamps) { const d = getStampDef(id); if (d.subclass) return styleOf(id); }
  return undefined;
};
/** M23: the Stamps that work: converted, the other subclass's Stamps are dormant. */
export const isDormant = (id: string, sub: StyleDef | undefined): boolean => {
  if (!sub) return false;
  const d = getStampDef(id);
  // M23b: a subclass with no chain (Postbag) sleeps every chain Stamp, whoever's.
  if (d.chain && sub.cost?.effects.some((e) => e.stat === 'noChain' && e.value > 0)) return true;
  return !d.subclass && d.courier === sub.courier && Boolean(d.style) && d.style !== sub.id;
};
export const liveStamps = (stamps: readonly string[]): string[] => {
  const sub = subclassOf(stamps);
  return sub ? stamps.filter((id) => !isDormant(id, sub)) : [...stamps];
};
/** M23: how many of a style's Stamps a book holds (badges not counted). */
export const styleCount = (stamps: readonly string[], def: StyleDef): number =>
  stamps.filter((id) => { const d = getStampDef(id); return !d.subclass && styleOf(id) === def; }).length;
/** M23: the converted subclass's rank (0 below 3 of its Stamps), or 0 for a generalist. */
export const subclassRank = (stamps: readonly string[]): number => {
  const sub = subclassOf(stamps);
  return sub ? SUBCLASS_RANKS.filter((n) => styleCount(stamps, sub) >= n).length : 0;
};
/** M23: subclasses a generalist may convert to now (3+ of their Stamps). */
export const convertible = (stamps: readonly string[]): StyleDef[] =>
  subclassOf(stamps) ? [] : styleDefs.filter((d) => styleCount(stamps, d) >= SUBCLASS_RANKS[0]);
/** M23: a converted book short of rank I goes back to generalist: the badge comes out. */
export const tidySubclass = (stamps: readonly string[]): string[] =>
  subclassOf(stamps) && !subclassRank(stamps) ? stamps.filter((id) => !getStampDef(id).subclass) : [...stamps];
export const synergyDefs = data.synergies as SynergyDef[];
export const comboDefs = data.combos as ComboDef[];
/** M19a: rares locked on a new save, opened in this order (common ones by finishing rounds, a courier's by winning). */
export const STAMP_LOCKS = data.locks as Record<string, string[]>;
/** The rares that rounds unlock one by one (not the legendaries or the badges, which ascension opens). */
export const rareLocks = (): string[] => Object.entries(STAMP_LOCKS).filter(([k]) => k !== 'legendary' && k !== 'badges' && k !== 'courier_legendary' && k !== 'courier_legendary2' && k !== 'skerries' && k !== 'fell').flatMap(([, l]) => l);
const plusDefs = new Map<string, StampDef>();
export const getStampDef = (id: string): StampDef => {
  if (id.endsWith('+')) return plusOf(id.slice(0, -1));
  const d = stampDefs.find((s) => s.id === id);
  if (!d) throw new Error(`unknown stamp ${id}`);
  return d;
};
/** A Stamp's base id (`fastball+` → `fastball`). */
export const baseId = (id: string): string => (id.endsWith('+') ? id.slice(0, -1) : id);
/**
 * Stamp+ (M19b): the same Stamp with effects 50% stronger (a ×1.2 becomes ×1.3, a +2 becomes +3; flags stay).
 * It counts as the same Stamp for sets and combos.
 */
function plusOf(id: string): StampDef {
  let d = plusDefs.get(id);
  if (!d) {
    const b = getStampDef(id);
    d = {
      ...b, id: `${id}+`, name: `${b.name} ✚`, plus: true,
      effects: b.effects.map((e) => ({ ...e, value: e.op === 'mul' ? 1 + (e.value - 1) * 1.5 : e.op === 'add' ? e.value * 1.5 : e.value })),
    };
    plusDefs.set(id, d);
  }
  return d;
}
/** Can this Stamp be upgraded? Not twice, and not signatures, skills or Keepsakes; it must change a number. */
export const upgradable = (id: string): boolean => {
  if (id.endsWith('+')) return false;
  const d = getStampDef(id);
  return !d.innate && !d.skill && !d.keepsake && d.effects.some((e) => e.op !== 'flag');
};
/** Keepsakes (M19b). */
export const keepsakeDefs = stampDefs.filter((s) => s.keepsake);
export const isKeepsake = (id: string): boolean => Boolean(getStampDef(id).keepsake);

/** Everything a courier's Stamps and rank change. Multipliers start at 1, flags and counters at 0. */
export interface Perks {
  walk: number; jump: number; glideSpeed: number; glideFall: number; heavy: number;
  throwRange: number; catchReach: number; drift: number; tips: number;
  shield: number; sweetTalk: number; gossip: number; sledAnywhere: number; /** Town life: how much faster the sled is. */ sledMul: number;
  /** Gear (M13): damage taken by fragile parcels, room for a second small parcel, pet trot speed. */
  padding: number; satchel: number; petSpeed: number;
  /** R3 Fell Valley: how much of the valley's deep cold a parcel in your hands feels (1 = all of it). */
  cold: number;
  /** Extra pets that may come along (the pet harness). */
  petsAlong: number;
  /** Rank unlocks (1 = yes): 2 glide, 3 kick-sled, 4 double jump + wall kick, 5 gale dash + wind gusts. */
  canGlide: number; canSled: number; canAirJump: number; canWallKick: number; canDash: number; canGust: number;
  /** M17 rounds: extra slots in the Stamp book; hand-over reach; first-30-s Warmth ×2; flat coins per delivery; extra golden-hour tip multiple; Warmth for on-time mail. */
  slots: number; reach: number; earlyBird: number; flatTip: number; goldenBonus: number; dueWarmth: number;
  /** M17 Ronja: chain seconds; pickups refresh the chain; walk per link; daylight per delivery at ×2.0; medium parcels in the satchel; tip per parcel carried; Warmth from the satchel; tip per 3-star delivery today; bonus ★ per three 3-stars (M30; Goodwill before); chain seconds per satchel parcel; double tips on every 3rd link; +1 star on every 3rd link. */
  chainSecs: number; quickSort: number; momentum: number; encore: number; envelope: number; bulkRate: number; satchelWarmth: number;
  goldStandard: number; signature: number; expressBag: number; specialDelivery: number; firstClass: number;
  /**
   * M18 Kai: thrown parcels reaching their recipient are delivered; how far recipients reach for them; Long shot tip
   * bonus; +1 star for Air Mail from 8 m; double tips for a throw from the air; steering toward the recipient (rad/s);
   * throw charge speed; a catch keeps the chain; thrown fragile parcels don't break on landing; no hand cart.
   */
  airMail: number; airMailReach: number; longShot: number; bullseye: number; trickShot: number; homing: number;
  chargeRate: number; catchChain: number; softHands: number; noCart: number;
  /**
   * M18 Wilma: pet slots in a round; pets can be sent off with a parcel; carry per pet; tip bonus for sent pets;
   * +1 star for pet deliveries; pets fetch loose parcels near you; Warmth with 3+ pets; sent pets build the chain;
   * shop pets cheaper; no heavy parcels in your own hands.
   */
  petSlots: number; petSend: number; petCarry: number; errandTip: number; treatPouch: number; herding: number;
  kindWords: number; sheepdog: number; petDiscount: number; noHeavy: number;
  /**
   * M18 Bruno: parcels stacked on the one in hand; two-person parcels alone; heavy parcels don't slow; throw
   * range cap (m, 0: none); a neat stack; no landing damage; no crowds; walk while carrying; tips ×2 for big mail;
   * tip per stacked parcel; Warmth for two-person parcels.
   */
  stack: number; duoSolo: number; heavyFree: number; throwCap: number; steady: number; sturdy: number; shoulder: number;
  deadlift: number; bigMail: number; forklift: number; removals: number;
  /**
   * M18 Siri: let go over the recipient to deliver; no satchel; +1 star for a drop from 4 m; drop-off tip bonus;
   * a launch after each delivery; more air jumps; deliveries in the air are on time; no drift at speed; a wall
   * kick gives the dash back; dash distance.
   */
  airDrop: number; noSatchel: number; highDive: number; skyMail: number; updraft: number; airJumps: number;
  expressLane: number; hotPotato: number; tailspin: number; dashMul: number;
  /** M22 Siri: momentum (on, fill seconds, top, walk per full), its moves, and her new air moves and rewards. */
  stride: number; strideFill: number; strideMax: number; strideWalk: number; longJump: number; hurdler: number; slideBy: number; runningDrop: number;
  /** M31 Swoop: a dash past the recipient hands over what you carry, and gives the dash back. */
  swoop: number;
  /**
   * M37 Mail Hook: has it; reach of the line (×); reach for parcels (×); speed kept on letting go (×); catches parcels
   * in the air; hands mail over down the line (the Hook and Line bargain).
   */
  /** The couriers' own moves: Ronja's vault, Kai's Pass, Wilma's Leapfrog, Bruno's Roll on, Siri's Stay up. */
  vault: number; pass: number; leapfrog: number; rollOn: number; stayUp: number;
  canHook: number; hookReach: number; hookPull: number; hookKeep: number; hookAir: number; hookLine: number;
  /**
   * M37 Bargains: the satchel takes any one-person parcel; golden hour from midday and no tips before it; recipients
   * hidden until asked; only the newest parcel delivers; no drift on the move, triple standing; a gale every day; half
   * the mail; bonus ★ on every delivery.
   */
  openHands: number; nightOwl: number; blindPost: number; lifo: number; hotCoals: number; gale: number; slim: number; bargainStars: number;
  secondGear: number; strideKeep: number; dashes: number; dive: number; diveTip: number; thermals: number; neverLand: number; diveBomb: number;
  /** M22 play-test: Sprinter's corner and stop keeps, a ground dash to full, a full-momentum tip and chain; Flock's heel jobs. */
  strideTurn: number; strideStop: number; dashStride: number; strideTip: number; pacer: number; herdJob: number;
  /**
   * M19b Keepsakes: golden hour seconds; all parcels on the map; coins at dawn; a free reroll a visit; seconds on
   * seal due times; no drift in hand; the Festival's target eased (M30, ★). Legendaries: lighter parcels per chain link; Goodwill
   * per 40 coins of tips; seconds sunset waits for a chain. Badges: borrow one courier's Stamps, or everyone's.
   */
  goldenSecs: number; compass: number; piggyBank: number; wishbone: number; sealDue: number; flask: number; festivalEase: number;
  chainLight: number; midas: number; overtime: number; penPal: number; unionCard: number;
  /** M25 temperature Stamps: extra tip (a share of the base tip) and Warmth on a hot or cold parcel handed over still warm. */
  warmTip: number; warmWarmth: number;
  /** M29 step 4: fragile mail lets you jump and glide; hot mail rides in the satchel, stack, juggle or with a pet; cold mail lets you dash. */
  fragileAir: number; hotStash: number; coldDash: number;
  /** M21 favours: coins and Warmth per favour finished; added chance of a favour on days 2–4. */
  favourCoins: number; favourWarmth: number; favourChance: number;
  /**
   * M22 signature throws: Kai throws heavy one-person parcels (short); Ronja's post slot (a letterbox throw, m);
   * Wilma's Fetch! (a pet catching a throw sets off); Bruno's heave (no drop damage, heavy parcels too, m);
   * Siri's drop throw (thrown down from the air, landing at the recipient's feet).
   */
  heavyThrow: number; postSlot: number; fetchThrow: number; heave: number; dropThrow: number;
  /**
   * M22 styles: late mail adds no chain link (Rush); chain seconds per on-time due delivery; walk lost per satchel
   * parcel (Postbag); closest Air Mail (m, Sharpshooter); metres off the Long shot; a Long shot adds a link and refills
   * the chain; tip on your own hand-overs (Dispatcher); no Send (Shepherd); damage from a hard landing (Sky);
   * a delivery in the air gives back the dash and double jump.
   */
  onTimeChain: number; dueChain: number; bagWeight: number; airMailMin: number; longShotMin: number; longShotLink: number;
  /** M23a Kai: Sharpshooter's Aim, no throws on the run, In the Zone; Strongarm's Juggle, streak, its heal; No-look Pass, Hot Hands, Quarterback. */
  aim: number; noRunThrow: number; inTheZone: number; juggle: number; throwStreak: number; streakHeal: number; noLook: number; hotHands: number; quarterback: number;
  /** M23a Siri: Sky Courier's Soar, the dive pull-out burst, seconds an air delivery adds to the chain; Sprinter's power slide. */
  soar: number; pullOut: number; airChainAdd: number; slide: number;
  /**
   * M23b Ronja's Rush: the Express ticket (Send), an Express delivery keeps the chain open twice as long, every
   * on-time delivery at ×2.0 is Express; the satchel's cap (0: none); Stopwatch, Make Way, Photo Finish.
   */
  express: number; expressRefill: number; expressAll: number; satchelMax: number; stopwatch: number; makeWay: number; photoFinish: number;
  /**
   * M23b Ronja's Postbag: a Route's most parcels (0: none), no chain at all, a second letter in a slot, a Route of 6
   * doubles the next Route's tips; Postcode, Sorting Office, Rain or Shine.
   */
  route: number; noChain: number; slotPair: number; routeDouble: number; postcode: number; sortingOffice: number; rainOrShine: number;
  ownTip: number; noSend: number; hardLanding: number; airRefreshAll: number;
  /**
   * M22 Ronja: due parcels the satchel keeps in the priority pouch; Warmth per street-run delivery after the first;
   * +1 star within 3 s of pick-up (Hand-off); the chain holds 4 s more once a day (Second Wind); slot deliveries are on
   * time (Rush Slot); extra run Warmth with a full satchel (The Round); seals ride in the pouch, +1 star from it
   * (First Class Rush); a run of 4 adds bonus ★ at sunset (Postbag's capstone; M30, Goodwill before).
   */
  pouch: number; streetRun: number; handOff: number; secondWind: number; rushSlot: number; theRound: number; sealPouch: number; runHeal: number;
  /**
   * M22 Bruno: how much a tall stack sways (0: never); seconds of straight walking to a full barge charge (0: no
   * barge); throw the stack's top (Top Off); deliver the top by walking past (Dumbwaiter); Warmth per delivery from
   * a stack over 4 (Skyscraper); a hit at full charge knocks the top off (Bulldozer's cost); +1 star for heavy mail at
   * full charge (Wrecking Ball); no slips at full charge (Bulldozer's capstone).
   */
  sway: number; bargeTime: number; topOff: number; dumbwaiter: number; skyscraper: number; bargeKnock: number; wreckingBall: number; chargeGrip: number; clearTheWay: number;
  steadyAim: number; bankShot: number; crowsNest: number; shotPut: number; juggler: number; rapidFire: number; heaveHo: number;
  petJobs: number; longLeash: number; recall: number; relay: number; courierDogs: number; errandFast: number; tossLead: number; crook: number; petBackWarmth: number; heelChain: number;
  formation: number; herdHandOver: number; herdJobs: number; noFetch: number; wideBerth: number; lostLamb: number; piedPiper: number;
  dispatch: number; busyKennel: number; noPetJobs: number; kennelClub: number; nightShift: number; headOffice: number;
  /**
   * M23c Tower: Balance (a signed sway he steadies, the brace on Send, +5% a parcel off a steady stack); Dumbwaiter for
   * the whole stack; +1 star off a steady stack of 6+; Low Centre (landings sway half); Crate Stacker (heavy and large
   * parcels count twice for the Tower tip); Leaning Tower (red back to green warms the next delivery).
   */
  balance: number; stackDumbwaiter: number; steadyStar: number; lowCentre: number; crateStacker: number; leaningTower: number;
  /**
   * M23c Bulldozer: the Ram's reach (m, 0: no Ram; Steamroller adds); a Ram that ends at the door delivers (+1 star);
   * Road Works (a prop a Ram breaks leaves a speed strip); Juggernaut (a Ram goes through fences and hedges).
   */
  ram: number; ramDeliver: number; roadWorks: number; juggernaut: number;
  /** M23d combos and hybrid sets. */
  sameDay: number; encoreFrom: number; slotReach: number; paperRound: number; bankStar: number; bullseyeMin: number; crowsNestMin: number; juggleSecs: number; mendCatch: number;
  relayReach: number; formationBoost: number; heavyHerd: number; fetchChampion: number; braceCd: number; penthouse: number; movingDay: number; ramFar: number;
  kingfisher: number; flyingHandOff: number; flowState: number;
}

export const BASE_PERKS: Readonly<Perks> = {
  walk: 1, jump: 1, glideSpeed: 1, glideFall: 1, heavy: 1, throwRange: 1, catchReach: 1, drift: 1, tips: 1,
  shield: 0, sweetTalk: 0, gossip: 0, sledAnywhere: 0, sledMul: 1, padding: 1, cold: 1, satchel: 0, petSpeed: 1, petsAlong: 0, canGlide: 1, canSled: 1, canAirJump: 1, canWallKick: 1, canDash: 1, canGust: 1,
  slots: 0, reach: 1, earlyBird: 0, flatTip: 0, goldenBonus: 0, dueWarmth: 0,
  chainSecs: 0, quickSort: 0, momentum: 0, encore: 0, envelope: 0, bulkRate: 0, satchelWarmth: 0, goldStandard: 0, signature: 0, expressBag: 0, specialDelivery: 0, firstClass: 0,
  airMail: 0, airMailReach: 1, longShot: 0, bullseye: 0, trickShot: 0, homing: 0, chargeRate: 1, catchChain: 0, softHands: 0, noCart: 0,
  petSlots: 1, petSend: 0, petCarry: 0, errandTip: 0, treatPouch: 0, herding: 0, kindWords: 0, sheepdog: 0, petDiscount: 0, noHeavy: 0,
  stack: 0, duoSolo: 0, heavyFree: 0, throwCap: 0, steady: 0, sturdy: 0, shoulder: 0, deadlift: 1, bigMail: 0, forklift: 0, removals: 0,
  airDrop: 0, noSatchel: 0, highDive: 0, skyMail: 0, updraft: 0, airJumps: 1, expressLane: 0, hotPotato: 0, tailspin: 0, dashMul: 1,
  stride: 0, strideFill: 3, strideMax: 1, strideWalk: 0, longJump: 0, hurdler: 0, slideBy: 0, runningDrop: 0, swoop: 0, vault: 0, pass: 0, leapfrog: 0, rollOn: 0, stayUp: 0, canHook: 1, hookReach: 1, hookPull: 1, hookKeep: 1, hookAir: 0, hookLine: 0,
  openHands: 0, nightOwl: 0, blindPost: 0, lifo: 0, hotCoals: 0, gale: 0, slim: 0, bargainStars: 0,
  secondGear: 0, strideKeep: 0, dashes: 1, dive: 0, diveTip: 0, thermals: 0, neverLand: 0, diveBomb: 0,
  strideTurn: 0, strideStop: 0, dashStride: 0, strideTip: 0, pacer: 0, herdJob: 0,
  goldenSecs: 0, compass: 0, piggyBank: 0, wishbone: 0, sealDue: 0, flask: 0, festivalEase: 0, chainLight: 0, midas: 0, overtime: 0, penPal: 0, unionCard: 0, warmTip: 0, warmWarmth: 0, fragileAir: 0, hotStash: 0, coldDash: 0,
  favourCoins: 0, favourWarmth: 0, favourChance: 0,
  heavyThrow: 0, postSlot: 0, fetchThrow: 0, heave: 0, dropThrow: 0,
  onTimeChain: 0, dueChain: 0, bagWeight: 0, airMailMin: 0, longShotMin: 0, longShotLink: 0, aim: 0, noRunThrow: 0, inTheZone: 0, juggle: 0, throwStreak: 0, streakHeal: 0, noLook: 0, hotHands: 0, quarterback: 0, soar: 0, pullOut: 0, airChainAdd: 0, slide: 0, express: 0, expressRefill: 0, expressAll: 0, satchelMax: 0, stopwatch: 0, makeWay: 0, photoFinish: 0, route: 0, noChain: 0, slotPair: 0, routeDouble: 0, postcode: 0, sortingOffice: 0, rainOrShine: 0, ownTip: 1, noSend: 0, hardLanding: 0, airRefreshAll: 0, pouch: 0, streetRun: 0, handOff: 0, secondWind: 0, rushSlot: 0, theRound: 0, sealPouch: 0, runHeal: 0, sway: 1, bargeTime: 0, topOff: 0, dumbwaiter: 0, skyscraper: 0, bargeKnock: 0, wreckingBall: 0, chargeGrip: 0, clearTheWay: 0, steadyAim: 0, bankShot: 0, crowsNest: 0, shotPut: 0, juggler: 0, rapidFire: 0, heaveHo: 0, petJobs: 0, longLeash: 0, recall: 0, relay: 0, courierDogs: 0, errandFast: 0, tossLead: 0, crook: 0, petBackWarmth: 0, heelChain: 0, formation: 0, herdHandOver: 0, herdJobs: 0, noFetch: 0, wideBerth: 0, lostLamb: 0, piedPiper: 0, dispatch: 0, busyKennel: 0, noPetJobs: 0, kennelClub: 0, nightShift: 0, headOffice: 0, balance: 0, stackDumbwaiter: 0, steadyStar: 0, lowCentre: 0, crateStacker: 0, leaningTower: 0, ram: 0, ramDeliver: 0, roadWorks: 0, juggernaut: 0,
  sameDay: 0, encoreFrom: 2, slotReach: 0, paperRound: 0, bankStar: 0, bullseyeMin: 8, crowsNestMin: 3, juggleSecs: 1.5, mendCatch: 0,
  relayReach: 2.5, formationBoost: 1, heavyHerd: 0, fetchChampion: 0, braceCd: 4, penthouse: 0, movingDay: 0, ramFar: 1, kingfisher: 0, flyingHandOff: 0, flowState: 0,
};

/**
 * Rank 1 walks, jumps, carries and throws; 2 adds the umbrella glide; 3 the kick-sled; 4 the double jump and
 * wall kick; 5 the gale dash and riding wind gusts.
 */
export const MAX_RANK = 5;

/**
 * Free play (F2): a hired courier's kit brings the verb without the courier's trade-off. These are the costs a signature
 * carries (no hand cart, no heavy parcels in hands, no satchel, no glide, slower walking, short throws); free play leaves them out.
 */
export const isKitCost = (e: StampEffect): boolean =>
  ((e.stat === 'noCart' || e.stat === 'noHeavy' || e.stat === 'noSatchel' || e.stat === 'throwCap') && e.value > 0)
  || (e.stat === 'walk' && e.op === 'mul' && e.value < 1) || (e.stat === 'hookReach' && e.value < 1) || (e.stat === 'canGlide' && e.op === 'flag' && e.value === 0);

export function perksFor(stamps: readonly string[], rank = MAX_RANK, gear: readonly string[] = [], freeKit = false): Perks {
  const p: Perks = {
    ...BASE_PERKS, canGlide: rank >= 2 ? 1 : 0, canSled: rank >= 3 ? 1 : 0, canAirJump: rank >= 4 ? 1 : 0, canWallKick: rank >= 4 ? 1 : 0,
    canDash: rank >= 5 ? 1 : 0, canGust: rank >= 5 ? 1 : 0, canHook: rank >= 2 ? 1 : 0,
  };
  const apply = (e: StampEffect) => {
    if (e.op === 'mul') p[e.stat] *= e.value;
    else if (e.op === 'add') p[e.stat] += e.value;
    else p[e.stat] = e.value;
  };
  // M23: a converted courier's other-subclass Stamps are dormant; their badge brings the ranks and the restriction.
  const live = liveStamps(stamps);
  for (const id of live) {
    const d = getStampDef(id);
    d.effects.forEach((e) => { if (!(freeKit && d.innate && isKitCost(e))) apply(e); });
  }
  for (const s of activeSynergies(stamps)) s.effects.forEach(apply);
  for (const c of combosIn(stamps)) c.effects.forEach(apply);
  for (const a of activeStyles(stamps)) for (const part of [a.def.bonus, a.def.cost, a.rank >= 2 ? a.def.capstone : undefined, a.rank >= 3 ? a.def.mastery : undefined]) part?.effects.forEach(apply);
  for (const h of hybridSets(stamps)) h.effects.forEach(apply);
  for (const id of gear) for (const e of getGear(id)?.effects ?? []) if (e.stat in p) apply(e as StampEffect);
  // Siri (M18) carries one parcel at a time, whatever satchel she is given.
  if (p.noSatchel) p.satchel = 0;
  // Rush (M23b Ronja) carries few: the satchel holds this many at most (the pouch still marks due mail in it).
  if (p.satchelMax > 0) p.satchel = Math.min(p.satchel, p.satchelMax);
  return p;
}

/** The same perks with more effects on top (story skills). */
export function withEffects(perks: Perks, effects: readonly StampEffect[]): Perks {
  const p = { ...perks };
  for (const e of effects) p[e.stat] = e.op === 'mul' ? p[e.stat] * e.value : e.op === 'add' ? p[e.stat] + e.value : e.value;
  return p;
}

/** Synergies a set of Stamps has unlocked (for the HUD). */
export function activeSynergies(all: readonly string[]): SynergyDef[] {
  const tags = new Map<string, number>(), own = new Map<string, number>();
  // M23: dormant Stamps count for nothing, and a converted courier's set gives way to the subclass ranks.
  const converted = Boolean(subclassOf(all)), stamps = liveStamps(all);
  for (const id of stamps) {
    const d = getStampDef(id);
    for (const t of d.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
    // A mastery counts the courier's own Stamps (not the signature or skills).
    if (d.courier && !d.innate && !d.skill && !converted) own.set(d.courier, (own.get(d.courier) ?? 0) + 1);
  }
  return synergyDefs.filter((s) => (s.courier ? own.get(s.courier) ?? 0 : tags.get(s.tag ?? '') ?? 0) >= (s.count ?? 3));
}

/** M22: how many Stamps of each style a set holds (signatures, skills and Keepsakes don't count). */
export function styleCounts(stamps: readonly string[]): { def: StyleDef; count: number }[] {
  const n = new Map<StyleDef, number>();
  for (const id of stamps) { const st = styleOf(id); if (st) n.set(st, (n.get(st) ?? 0) + 1); }
  return [...n].map(([def, count]) => ({ def, count }));
}

/**
 * M23: the subclass in force (converted, with rank I or more): its rank, and whether rank II (the capstone) is on.
 * A generalist has none: no style turns on by itself any more.
 */
export const activeStyles = (stamps: readonly string[]): { def: StyleDef; count: number; capstone: boolean; rank: number }[] => {
  const def = subclassOf(stamps), rank = subclassRank(stamps);
  return def && rank ? [{ def, count: styleCount(stamps, def), capstone: rank >= 2, rank }] : [];
};
/** M23: a generalist's hybrid set: 2+ Stamps of each of the courier's subclasses. */
export const hybridSets = (stamps: readonly string[]): (StylePart & { name: string; courier: string })[] => {
  if (subclassOf(stamps)) return [];
  return styleDefs.filter((d) => d.hybrid && styleDefs.filter((x) => x.courier === d.courier).every((x) => styleCount(stamps, x) >= HYBRID_EACH))
    .map((d) => ({ ...d.hybrid!, courier: d.courier }));
};

/** Hidden combos a set of Stamps completes (M19a); dormant Stamps (M23) don't count. */
export const combosIn = (stamps: readonly string[]): ComboDef[] => {
  const base = liveStamps(stamps).map(baseId);
  return comboDefs.filter((c) => c.needs.every((n) => base.includes(n)));
};

/** Is this Stamp still locked for a save that has opened `unlocked` (M19a)? */
export const isLocked = (id: string, unlocked: readonly string[]): boolean =>
  !unlocked.includes(id) && Object.values(STAMP_LOCKS).some((l) => l.includes(id));

/** F2: the rounds' unlocks that free play opens from the start (commons, couriers' rares, Skerries, Fell); legendaries and badges stay shut. */
export const FREE_OPEN: ReadonlySet<string> = new Set(Object.entries(STAMP_LOCKS).filter(([k]) => !['legendary', 'badges', 'courier_legendary', 'courier_legendary2'].includes(k)).flatMap(([, l]) => l));

/** The next locked Stamp in a list (`common` or a courier's), or undefined when all are open. */
export const nextLocked = (list: string, unlocked: readonly string[]): string | undefined => (STAMP_LOCKS[list] ?? []).find((id) => !unlocked.includes(id));

/** Pages a Stamp takes in the book (M19a): common 1, uncommon 2, rare 3; signatures and skills none. */
export const PAGE_COST = { common: 1, uncommon: 2, rare: 3, legendary: 3 } as const;
/** M19b: Keepsakes take none; a Stamp+ one more. */
export const pageCost = (id: string): number => { const d = getStampDef(id); return d.skill || d.innate || d.keepsake ? 0 : PAGE_COST[d.rarity] + (d.plus ? 1 : 0); };
/** Pages a book uses. */
export const bookPages = (book: readonly string[]): number => book.reduce((n, id) => n + pageCost(id), 0);

const RARITY_WEIGHT = { common: 6, uncommon: 3, rare: 1, legendary: 0.2 } as const;

/** Small integer hash so every (seed, round, player) gets its own RNG stream. */
export const hashSeed = (...xs: number[]): number => {
  let h = 2166136261 >>> 0;
  for (const x of xs) { h ^= x >>> 0; h = Math.imul(h, 16777619) >>> 0; h ^= h >>> 13; }
  return h >>> 0;
};

function weightedPick(rng: () => number, pool: StampDef[]): StampDef | undefined {
  const total = pool.reduce((a, s) => a + RARITY_WEIGHT[s.rarity], 0);
  let r = rng() * total;
  for (const s of pool) { r -= RARITY_WEIGHT[s.rarity]; if (r < 0) return s; }
  return pool[pool.length - 1];
}

/** The team's shared Stamp for a draft round (or null when none is left). */
export function sharedOffer(seed: number, round: number, owned: readonly string[]): string | null {
  const rng = mulberry32(hashSeed(seed, round, 0x5ad));
  const pool = stampDefs.filter((s) => s.scope !== 'personal' && !s.courier && !s.skill && !s.innate && !s.bargain && !roundOnly(s) && !owned.includes(s.id));
  return weightedPick(rng, pool)?.id ?? null;
}

/** Up to three different personal Stamps offered to one courier. */
export function personalOffers(
  seed: number, round: number, playerId: number, owned: readonly string[], rank = MAX_RANK,
): string[] {
  const rng = mulberry32(hashSeed(seed, round, playerId + 1, 0x9e1));
  let pool = stampDefs.filter((s) => s.scope !== 'shared' && !s.courier && !s.skill && !s.innate && !s.bargain && !ROUND_ONLY.has(s.id) && !roundOnly(s) && !owned.includes(s.id) && !(s.requires === 'sled' && rank < 3));
  const out: string[] = [];
  while (out.length < 3 && pool.length) {
    const s = weightedPick(rng, pool)!;
    out.push(s.id);
    pool = pool.filter((q) => q !== s);
  }
  return out;
}

/** Common Stamps new in M17 whose effects only mean something in a round (kept out of the old day drafts). */
const ROUND_ONLY = new Set(['bigger_book']);
/** M19b: Keepsakes, legendaries and the borrowed badges belong to rounds too. */
const roundOnly = (s: StampDef) => Boolean(s.keepsake) || s.rarity === 'legendary' || Boolean(STAMP_LOCKS.badges?.includes(s.id));

// ---- Rounds (M17) --------------------------------------------------------------------------------

/**
 * Stamps a courier can be offered in a round: commons plus their own, no skills or signatures, no locked rares (M19a),
 * and (M18) only Stamps they can use: glide Stamps need the glide, satchel Stamps a satchel.
 */
export function roundPool(courier: string, unlocked: readonly string[] = [], perks: Perks = roundPerks(courier, [], []), borrow: readonly string[] = []): StampDef[] {
  // M19a: locked rares stay out until finishing rounds opens them. M19b: Keepsakes and legendaries come
  // another way; `borrow` adds other couriers' Stamps (the badges), only those that work without their signature.
  return stampDefs.filter((s) => !s.skill && !s.innate && !s.keepsake && !s.bargain && s.rarity !== 'legendary' && !onlyRoom(s)
    && (!s.courier || s.courier === courier || borrow.includes(s.courier)) && !isLocked(s.id, unlocked) && usable(s, perks));
}
/**
 * Play test after A7: a Stamp that only adds book room (Bigger Book) is never offered. With Book pages on it takes
 * more pages (2, uncommon) than it adds (1); with Unlimited it does nothing.
 */
const onlyRoom = (s: StampDef): boolean => s.effects.length > 0 && s.effects.every((e) => e.stat === 'slots');
/** Does a second copy of this Stamp add anything (an 'add' or 'mul' effect)? On/off ('flag') effects don't stack. */
export const copiesStack = (id: string): boolean => getStampDef(id).effects.some((e) => e.op !== 'flag');
/** Stamps a level opens with any courier (M19b): the legendaries at A5, the borrowed badges at A8. */
export const levelUnlocks = (level: number): string[] => [...(level >= 5 ? STAMP_LOCKS.legendary ?? [] : []), ...(level >= 6 ? STAMP_LOCKS.courier_legendary ?? [] : []), ...(level >= 15 ? STAMP_LOCKS.courier_legendary2 ?? [] : []), ...(level >= 8 ? STAMP_LOCKS.badges ?? [] : [])];
/** M19b: the chance a gold seal's (or the A8+ shop's) offer holds a legendary, once they are open. */
export const LEGENDARY_CHANCE = 1 / 15;
/**
 * Play test (Dec 2026): a legendary on day 1 felt unfair, so in a round their odds climb with the day: none on day 1,
 * then a little more each day, above the old odds on the last days. Free play (no day) keeps the old odds.
 */
export const legendaryDayScale = (day: number | undefined): number => (day === undefined ? 1 : ([0, 0, 0.35, 0.75, 1.3, 1.8][Math.max(0, Math.min(5, day))] ?? 1.8));
/** Legendaries open to this save (M19b). */
export const legendaryPool = (unlocked: readonly string[], perks: Perks, courier?: string): StampDef[] =>
  stampDefs.filter((s) => s.rarity === 'legendary' && (!s.courier || s.courier === courier) && !isLocked(s.id, unlocked) && usable(s, perks));

/** M37: the Bargains, and how many a book may hold. */
export const bargainDefs = (): StampDef[] => stampDefs.filter((s) => s.bargain);
export const MAX_BARGAINS = 2;

/** Can a courier with these perks use this Stamp (M18)? */
export const usable = (s: StampDef, k: Perks): boolean =>
  (!s.needs || k[s.needs] > 0) && !(s.chain && k.noChain > 0)
  && (s.requires === 'glide' ? k.canGlide >= 1 : s.requires === 'satchel' ? k.satchel > 0 : s.requires === 'sled' ? k.canSled >= 1 : true);

/** Up to `n` different Stamps from a pool, weighted by rarity (`rareBoost` multiplies the uncommon and rare weights). */
export function drawStamps(rng: () => number, pool: readonly StampDef[], n: number, rareBoost = 1, legendary = 1): string[] {
  let left = [...pool];
  const out: string[] = [];
  const w = (s: StampDef) => RARITY_WEIGHT[s.rarity] * (s.rarity === 'common' ? 1 : rareBoost) * (s.rarity === 'legendary' ? legendary : 1);
  while (out.length < n && left.length) {
    const total = left.reduce((a, s) => a + w(s), 0);
    let r = rng() * total;
    let pick = left[left.length - 1]!;
    for (const s of left) { r -= w(s); if (r < 0) { pick = s; break; } }
    out.push(pick.id);
    left = left.filter((q) => q !== pick);
  }
  return out;
}

/**
 * M30: a Stamp's text as a round reads it. Rounds count stars, so "+N Warmth" is "+N bonus ★" there; free play keeps
 * the Warmth wording. One rule for every Stamp, subclass rank and combo, so each has its round blurb.
 */
export const roundWords = (text: string): string => text
  .replace(/\+(\d+) Warmth/g, '+$1 bonus ★')
  .replace(/(\d+) Warmth/g, '$1 bonus ★')
  .replace(/\bWarmth\b/g, 'stars');

/** Perks for a courier in a round: their signature, skills and book (rank 1 underneath: verbs come from skills). */
export const roundPerks = (courier: string, book: readonly string[], skills: readonly string[], gear: readonly string[] = []): Perks =>
  perksFor([...stampDefs.filter((s) => s.innate && !s.subclass && s.courier === courier).map((s) => s.id), ...skills, ...book], 1, gear);

/** Stamps that count against the book's slots (skills and signatures don't). */
export const bookCount = (book: readonly string[]): number => book.filter((id) => { const d = getStampDef(id); return !d.skill && !d.innate && !d.keepsake; }).length;
