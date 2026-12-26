import { atChainStart, CHAIN, chainReady, lostAt, newTask, taskDef, type TaskState } from './tasks';
import { animalDef, isAbroad, matches, newWild, PAWS_A_DAY, stepWild, type WildAnimal } from './animals';
import { TICK_DT, TICK_RATE } from './constants';
import { getNpcDef, getParcelDef, getPetDef, isAvailable, npcDefs, reactionLines, shopDefs, type PetKind } from './content';
import { dayFraction, hasEnded, isGoldenHour, TEST_DAY_SECONDS, type DayState } from './day';
import { CLEAR_ENV, envFor, crowdDayOf, fixedPlan, levelFor, MAIL, planBoxes, shopFront, TIER_TIPS, tipTierOf, type DayPlan, type Env, type PlannedParcel } from './dayplan';
import { Button, emptyInput, isDown, type InputFrame } from './input';
import { BOUNDS, coldAt, districtAt, isBumpy, isSpray, level as baseLevel, ramOnly, VOID_Y, type Box, type Level } from './level';
import { watched } from './crowd';
import { favourPay } from './favours';
import { NO_ABOUT, offeredQuest, pickTalk, questOfferConvo, questThanksConvo, riddleTalk, talkAt } from './dialogue';
import {
  getQuestDef, questDefs, questOffer, stepOf, visitDone, visitReach, type QuestDef, type QuestEvent, type QuestProgress, type QuestRecord,
} from './quests';
import { routineDefs, townsfolkAt, type NpcPose } from './routines';
import type { Look } from './content';
import { isFineLine, payLine, trackLine } from './lines';
import { CARRY, carryLocks, isDuo, isThrowable, mayLeapfrog, movementMods, tipCareOf, tipDistanceOf, tipWeightOf } from './carry';
import { aimThrow, stepFlight, THROW } from './flight';
import {
  carryPoint, driftTemperature, findInteraction, haulsHeavy, heldParcel, isGoatLoad, BROKEN_BELOW, isHot, isSmall, landingDamage, PARCEL, parcelsFromPlan, petTakes, puffsOf, resetParcel, REWARDS, rewardsFor, scoreDelivery,
  temperatureQuality, shortfallReasons, type ParcelState,
} from './parcels';
import { createPhysics, initPhysics, type PhysicsWorld, type PlayerBody, CAPSULE_CENTER_Y, CAPSULE_RADIUS } from './physics';
import type { StoryHook } from './storyhook';
import { createPlayer, KEEP, LEAPFROG, MOVEMENT, ROLL, SKIP, updatePlayer, type PlayerState } from './players';
import { mulberry32 } from './rng';
import { hashSeed, stampDefs } from './stamps';
import { inFreePool, landPick, resolvePick } from './free';
import { convertible, drawStamps, getStampDef, keepsakeDefs, styleOf, subclassBadge, LEGENDARY_CHANCE, legendaryDayScale, legendaryPool, MAX_RANK, nextLocked, usable, perksFor, personalOffers, roundPerks, roundPool, sharedOffer, withEffects, type Perks, type StampEffect } from './stamps';
import type { Vec3 } from './types';
import type { ViewState } from './view';
import { CHALLENGE_DISTANCE, CHALLENGE_HEIGHT, getHappening, getSnack, letterSpots, POCKETS, SHIFT, type HappeningId, type PlannedHappening } from './surprises';
import { DROP } from './parcels';
import { bondSpeed, FIND_REACH, giftFor } from './home';
import { findPetPath, petCanWalk } from './petpath';
import type { PlannedParcel as Planned } from './dayplan';
import flourishData from '../data/flourishes.json';

export { TICK_DT, TICK_RATE };
export type { Vec3 };

export interface DeliveryRecord {
  /** `warmth`: in free play the Warmth it earned; in a round (M30) the stars it scored, its rating plus `bonus` ★. */
  parcelUid: number; npcId: string; stars: number; warmth: number; tip: number; golden: boolean; tick: number;
  /** M30, rounds: gold ★ on top of the 1–3 (golden hour, on time, Stamps, a card's extra). */
  bonus?: number;
  /** Who handed it over. */
  playerId: number;
  /** Deliveries in a row by this courier, each within CHAIN_SECONDS of the last (0: not part of a chain). */
  streak?: number;
  /** M22 Ronja: deliveries so far in this street run (2+: a run). */
  run?: number;
  /** M23a Strongarm: Air Mail so far in his streak (2+). */
  juggle?: number;
  /** M23b Rush: delivered Express (+1 star and a link). */
  express?: boolean;
  /** M23b Postbag: this delivery's stop on her Route, in order. */
  route?: number;
  /** How the tip was made up (M12): `tip` minus these is the base tip. */
  /** Why it was under three stars (F3 play test), in words. */
  why?: string[];
  tipParts?: { golden: number; due: number; streak: number; far?: number; distance?: number; weight?: number; care?: number; flourish?: number };
  /** How far the parcel went, pickup to the recipient's home (metres, rounded). */
  trip?: number;
  /** Style lines earned (M16, ids from flourishes.json): each adds a share of the base tip. */
  flourishes?: string[];
  /** Had a due time and missed it (cost a star). */
  late?: boolean;
  defId: string;
  /** Urgent parcel delivered before noon. */
  urgentBonus: boolean;
  /** Rank test letter: whose test it was (-1 otherwise). */
  forPlayer: number;
  /** M18: handed over from afar: thrown (Air Mail), by a pet sent off, or let go from the air (a drop-off). */
  via?: 'throw' | 'pet' | 'drop' | 'slot' | 'pass' | 'swoop' | 'hook' | 'chain';
  /** M18: how far it was thrown, how far it fell (metres), and which pet took it. */
  distance?: number;
  pet?: PetKind;
  /** M38: the animal along that suited this mail. */
  paws?: PetKind;
  /** M41: ... because of a trick another animal taught it. */
  taught?: true;
}

export type WorldEvent =
  | {
      tick: number; type: 'pickup'; playerId: number; parcelUid: number;
      /** The townsperson it was waiting with. */ from?: string;
      /** They were there to hand it over (not just left on the counter). */ inPerson?: boolean;
    }
  | { tick: number; type: 'drop'; playerId: number; parcelUid: number }
  /** Given back to its sender (or the post office) by the courier who had it (play test after M15). */
  | { tick: number; type: 'returned'; playerId: number; parcelUid: number; to: string }
  /** M29 step 4: three cracks: it went back to its sender for a fresh one (`playerId` -1: nobody had it). */
  | { tick: number; type: 'broken'; playerId: number; parcelUid: number; to: string }
  | { tick: number; type: 'throw'; playerId: number; parcelUid: number }
  | { tick: number; type: 'catch'; playerId: number; parcelUid: number; pass?: true }
  | { tick: number; type: 'splash'; parcelUid: number }
  | { tick: number; type: 'delivered'; playerId: number; record: DeliveryRecord }
  | { tick: number; type: 'goldenHour' }
  | { tick: number; type: 'sunset' }
  | { tick: number; type: 'shared'; stampId: string }
  | { tick: number; type: 'draft'; playerId: number; round: number; offers: string[] }
  | { tick: number; type: 'stamp'; playerId: number; stampId: string; /** F2: the copy this Stamp+ replaces (an upgrade). */ replaces?: string; /** F2: it went into play (a slot was free, or it replaced an equipped copy). */ equipped?: boolean }
  /** A Stamp offer passed up for a few coins (M17 rounds). */
  | { tick: number; type: 'skip'; playerId: number; coins: number }
  | { tick: number; type: 'escape'; parcelUid: number }
  | { tick: number; type: 'jolt'; playerId: number; parcelUid: number }
  /** M29 step 4: a verb the carried mail forbids was tried (the HUD whispers the rule). */
  | { tick: number; type: 'crack'; playerId: number }
  | { tick: number; type: 'blocked'; playerId: number; what: 'dash' | 'stash' | 'order' | 'chain' }
  | { tick: number; type: 'spray'; playerId: number; parcelUid: number }
  | { tick: number; type: 'shielded'; playerId: number; parcelUid: number }
  | { tick: number; type: 'petFetch'; parcelUid: number; owner?: number }
  /** A pelican caught a parcel its courier threw (M13). */
  | { tick: number; type: 'petCatch'; parcelUid: number; owner: number }
  /** A courier stepped up to a shop counter (M13): the shop opens for them. */
  | { tick: number; type: 'shop'; playerId: number; shopId: string }
  /** Boarded the post bus (M15), and got off at the other stop. */
  | { tick: number; type: 'bus'; playerId: number; to: string }
  | { tick: number; type: 'busArrive'; playerId: number; at: string }
  /** A Secret parcel: someone was watching, so the recipient would not take it. */
  | { tick: number; type: 'watched'; playerId: number; npcId: string }
  /** A chat started (M11): which conversation, and who it is about (dialogue.ts). */
  | { tick: number; type: 'task'; playerId: number; what: 'helper' | 'passed' | 'failed' | 'lost' }
  | { tick: number; type: 'talk'; playerId: number; npcId: string; convo: number; about: number }
  /** A reply was picked in a chat. */
  | { tick: number; type: 'reply'; playerId: number; npcId: string; choice: number }
  /** A parcel arrived during the day (M12 mail stream): `parcel` is appended to the plan as `uid`. */
  | { tick: number; type: 'mail'; uid: number; parcel: PlannedParcel }
  /** Quest progress (M14): accepted, turned down, a step or spot done, a riddle solved, finished (with its reward). */
  | ({ tick: number; type: 'quest' } & QuestEvent)
  /** A round happening (M17b) began or ended (`playerId`: who found the postbox; `missed`: the gull's parcel went home). */
  | { tick: number; type: 'happening'; id: HappeningId; phase: 'warn' | 'start' | 'end'; playerId?: number; missed?: boolean }
  /** Coins outside deliveries (M17b): the gull's parcel, the mailbag letters, buried treasure. */
  | { tick: number; type: 'coins'; playerId: number; coins: number; why: 'heist' | 'letter' | 'letters' | 'treasure' | 'rescue' }
  /** A Snack eaten (M17b). */
  | { tick: number; type: 'snack'; playerId: number; snack: string }
  /** The evening at home: a route find picked up, or a thank-you gift from a recipient. */
  /** M38: an animal won over. */
  | { tick: number; type: 'befriend'; playerId: number; kind: PetKind }
  | { tick: number; type: 'gather'; playerId: number; kind: string; why: 'find' | 'gift' | 'cast' | 'made'; from?: string }
  /** M18: a pet sent off with a parcel (Wilma); a stack scattered (Bruno); a challenge parcel delivered (done: as asked). */
  | { tick: number; type: 'petSend'; playerId: number; parcelUid: number; slot: number }
  | { tick: number; type: 'scatter'; playerId: number; count: number }
  /** M22 Bruno barged through a crate stack, a stall or a barrier (`id`: the breakable box). */
  | { tick: number; type: 'smash'; playerId: number; id: string; pos: Vec3 }
  /** M22 Wilma (Shepherd): a new pet leads the herd. */
  | { tick: number; type: 'lead'; playerId: number; slot: number }
  | { tick: number; type: 'formation'; playerId: number; formation: number }
  | { tick: number; type: 'board'; playerId: number; open: boolean }
  | { tick: number; type: 'brace'; playerId: number }
  | { tick: number; type: 'ram'; playerId: number }
  /** Wilma jumped off a pet's back (`slot`: which of hers). */
  | { tick: number; type: 'leapfrog'; playerId: number; slot: number }
  | { tick: number; type: 'dispatch'; playerId: number; slot: number; senderId: string }
  /** M23b Ronja's Rush: a parcel stamped Express. */
  | { tick: number; type: 'express'; playerId: number; parcelUid: number }
  /** M23b Ronja's Postbag: a Route marked (its parcels' uids in order), finished, or broken. */
  | { tick: number; type: 'route'; playerId: number; phase: 'marked' | 'done' | 'broken'; uids?: number[] }
  | { tick: number; type: 'challenge'; playerId: number; parcelUid: number; done: boolean };


/** A happening going on now (M17b). */
export interface LiveHappening {
  id: HappeningId; start: number; end: number;
  /** The postbox, or the middle of the mailbag's letters. */
  spot?: Vec3;
  /** The mailbag's letters, and which have been picked up. */
  letters?: Vec3[]; got?: number[];
  /** The gull's parcel, and whether it waited with its sender before. */
  uid?: number; hadSender?: boolean;
}
/** Round surprises (M17b): the next planned happening, whether the gold seal has arrived, what is going on now. M18: the challenge. */
export interface SurpriseState { next: number; seal: boolean; live: LiveHappening[]; challenge?: boolean; black?: boolean; shiftWarned?: boolean; shiftDone?: boolean }

/** A courier's pet (render-visible, sim-owned so it is deterministic). One per courier at most (M13). */
/** A courier's pet; `slot` tells a courier's pets apart (0 first; play test after M14: up to four each). */
export interface PetState {
  owner: number; slot: number; kind: PetKind; pos: Vec3; vel: Vec3; facing: number; fetching: number;
  /** M41: the animal whose trick it has learned: it is good with that one's mail too. */
  trick?: PetKind;
  /** M18: sent off to deliver this parcel (uid; -1: at heel). M22: -2, running back to its courier afterwards. */
  errand?: number;
  /** M22 Dispatcher's capstone: back from a 3-star errand, it runs home at double speed. */
  fast?: boolean;
  /** M23c Dispatch board: on its way to this sender (`errand` = PICKUP) to take one of their parcels. */
  job?: string;
  /** Seconds it has been held up by a wall (play test after M24): out alone, past `PET_STUCK` it slips by. */
  stuck?: number;
  /** Heading for an opening ahead after being held up on a narrow way (see stepPet). */
  funnel?: boolean;
  /** Seconds it has been going slower than it wants (see stepPet). */
  slow?: number;
  /** Which way it last turned to get round something (1 or -1; play test after A7). */
  detour?: number;
  /** M27: out alone, the route it follows (sim/petpath.ts), where that route was going, and how old it is (s). */
  route?: { x: number; z: number }[];
  routeTo?: { x: number; z: number };
  /** Out alone: the shortest way left it has had to its goal (m), and seconds since that last shrank by a metre. */
  best?: number;
  lag?: number;
  routeAge?: number;
  /** M27: at heel, the courier's facing as the pet feels it (lags a turn), its current speed, and whether it has settled. */
  heelYaw?: number;
  spd?: number;
  settled?: boolean;
  /** Leapfrog: running ahead of its jumping courier; `frog`: there, ready to be jumped off. */
  ahead?: boolean;
  frog?: boolean;
}

/** Plain data the renderer and UI read. No engine objects. Events are append-only. */
export interface WorldState {
  tick: number;
  day: DayState;
  plan: DayPlan;
  players: PlayerState[];
  parcels: ParcelState[];
  deliveries: DeliveryRecord[];
  events: WorldEvent[];
  /** The team's shared Stamps. */
  shared: string[];
  /** Draft rounds opened so far. */
  draftRound: number;
  pets: PetState[];
  /** M38: animals out in town, not yet won over. */
  wild: WildAnimal[];
  /** M39: the day's task, if it has one. */
  task: TaskState | null;
  /** The mail stream (M12): next stream entry, and the earliest tick it may arrive. */
  mail: { index: number; next: number };
  /** Quests finished today (M14): the save adds their rewards. */
  questLog: QuestRecord[];
  /** Round surprises (M17b). */
  surprise: SurpriseState;
  /** M22 Bruno: what he has broken through (a breakable box's id) and the tick it stands again (-1: not today). */
  broken: Record<string, number>;
  /** The evening at home: route finds taken today (a find's id to who took it), and everything gathered today (finds and thank-you gifts). */
  found: Record<number, number>;
  bag: { playerId: number; kind: string; why: 'find' | 'gift' }[];
  /** M23c Road Works: speed strips a Ram left where it broke something, until a tick. */
  strips?: { x: number; y: number; z: number; until: number }[];
}

export interface World {
  state: WorldState;
  physics: PhysicsWorld;
  bodies: PlayerBody[];
  rng: () => number;
  /** Today's level (base level plus the plan's colliders). */
  level: Level;
  env: Env;
  /** beginDay has run. */
  begun: boolean;
  /** Ticks of the day a ride skips (travel is instant; the clock moves on at the end of the tick). */
  skip: number;
  /** Story mode (storyworld.ts), when a story is being played. */
  story?: StoryHook;
}

export interface WorldOptions { dayLength?: number; parcels?: readonly string[]; plan?: DayPlan }

export async function createWorld(seed: number, playerCount = 1, opts: WorldOptions = {}): Promise<World> {
  await initPhysics();
  const physics = createPhysics(baseLevel);
  const rng = mulberry32(seed);
  const bodies: PlayerBody[] = [];
  const players: PlayerState[] = [];
  for (let i = 0; i < playerCount; i++) {
    const spawn = spawnFor(i);
    bodies.push(physics.addPlayer(spawn));
    players.push(createPlayer(i, spawn));
  }
  const day: DayState = { seed, dayLength: opts.dayLength ?? TEST_DAY_SECONDS, phase: 'playing', goldenAnnounced: false };
  const plan = fixedPlan(seed, opts.parcels ?? ['cake'], rng, playerCount);
  const world: World = {
    state: { tick: 0, day, plan, players, parcels: parcelsFromPlan(plan), deliveries: [], events: [], shared: [], draftRound: 0, pets: [], wild: (plan.wild ?? []).map(newWild), task: plan.task ? newTask(plan.task) : null, mail: { index: 0, next: 0 }, questLog: [], surprise: { next: 0, seal: false, live: [] }, broken: {}, found: {}, bag: [] },
    physics, bodies, rng, level: baseLevel, env: CLEAR_ENV, begun: false, skip: 0,
  };
  if (opts.plan) beginDay(world, opts.plan);
  return world;
}

/**
 * Lay out the day from its plan: parcels, weather, event colliders, the pet, the first Stamp draft.
 * Call once, before the first tick.
 */
export function beginDay(world: World, plan: DayPlan): void {
  if (world.begun) throw new Error('beginDay called twice');
  world.begun = true;
  const s = world.state;
  s.plan = plan;
  // M32: the day dawns in its start district.
  if (plan.start) for (const p of s.players) teleportPlayer(world, p.id, spawnFor(p.id, plan));
  s.day.seed = plan.seed;
  s.parcels = parcelsFromPlan(plan);
  world.level = levelFor(plan);
  world.physics.addBoxes(planBoxes(plan));
  world.env = envFor(plan);
  s.wild = (plan.wild ?? []).map(newWild);
  s.task = plan.task ? newTask(plan.task) : null;
  s.pets = [];
  for (const dp of plan.pets ?? []) {
    const owner = s.players[dp.owner];
    const slot = s.pets.filter((q) => q.owner === dp.owner).length;
    if (owner?.active && slot < MAX_PETS) s.pets.push(newPet(owner, dp.kind, slot, dp.trick));
  }
  // Round days (M17) have no dawn draft: day 1's dawn pick is made before the day, the rest come every 3rd delivery.
  if (plan.drafts && !plan.round) openDraftRound(world);
  s.mail = { index: 0, next: Math.round(MAIL.firstAfter * mailScale(s) * TICK_RATE) };
  s.surprise = { next: 0, seal: false, live: [] };
}

/** M41: which animal's trick each of a courier's animals knows. */
export type Tricks = Partial<Record<PetKind, PetKind>>;

/**
 * F2: in free play a pet bought or switched on in a shop comes along at once (and one switched off goes home);
 * pets that stay keep their place. Rounds change pets only between days.
 */
export function syncPets(world: World, id: number, kinds: readonly PetKind[], tricks: Tricks = {}): void {
  const s = world.state;
  const owner = s.players[id];
  if (!owner?.active || s.plan?.round) return;
  for (const q of s.pets) if (q.owner === id) { if (tricks[q.kind]) q.trick = tricks[q.kind]; else delete q.trick; }
  const want = [...kinds].slice(0, MAX_PETS);
  const mine = s.pets.filter((q) => q.owner === id && !isOut(q));
  if (mine.length !== s.pets.filter((q) => q.owner === id).length) return; // one is on an errand: wait for it
  const keep = new Set<number>();
  const left = [...want];
  for (const q of mine) { const i = left.indexOf(q.kind); if (i >= 0) { left.splice(i, 1); keep.add(q.slot); } }
  s.pets = s.pets.filter((q) => q.owner !== id || keep.has(q.slot));
  for (const kind of left) {
    let slot = 0;
    while (s.pets.some((q) => q.owner === id && q.slot === slot)) slot++;
    s.pets.push(newPet(owner, kind, slot, tricks[kind]));
  }
}

const newPet = (owner: PlayerState, kind: PetKind, slot = 0, trick?: PetKind): PetState =>
  ({ ...(trick ? { trick } : {}), owner: owner.id, slot, kind, pos: { x: owner.pos.x - 1 - slot * 0.6, y: owner.pos.y - CAPSULE_CENTER_Y, z: owner.pos.z + 1 }, vel: { x: 0, y: 0, z: 0 }, facing: 0, fetching: -1, errand: -1 });

/** Pets one courier may bring (M18: Wilma's pack, with Kennels). */
export const MAX_PETS = 6;

/** What a courier's satchel (not Bruno's stack), or all their pets, are carrying. */
const keptBy = (s: WorldState, id: number, what: 'pet' | 'bag'): number =>
  s.parcels.filter((q) => !q.delivered && q[what] && !q.stack && q.petOf === id).length;
/** M22 Ronja's priority pouch: seconds added to a pouched parcel's due time. */
export const POUCH_SECS = 15;
/** M22 Ronja: seconds between deliveries in one district for a street run. */
export const RUN_SECS = 10;
/** When a parcel is due, as a fraction of the day (M12; M22: the pouch adds 15 s). */
export function dueOf(s: { plan: { parcels: Record<number, { due?: number } | undefined> }; day: { dayLength: number } }, parcel: { uid: number; defId: string; pouch?: boolean; expressDue?: number }): number | undefined {
  if (parcel.expressDue !== undefined) return parcel.expressDue;
  const due = s.plan.parcels[parcel.uid]?.due ?? (getParcelDef(parcel.defId).traits.includes('urgent') ? 0.5 : undefined);
  return due === undefined ? undefined : due + (parcel.pouch ? POUCH_SECS / s.day.dayLength : 0);
}
/** M23b Ronja's Rush: seconds an Express parcel without a due time gets; Photo Finish's last seconds; Stopwatch's lead. */
export const EXPRESS = { fresh: 40, finish: 5, stopwatch: 30 } as const;
/** The parcel Send would stamp Express: the one in her hands, else the first in her satchel (not one already late). */
export function expressTarget<Q extends { letter?: boolean; uid: number; defId: string; delivered: boolean; holder: number | null; bag?: boolean; stack?: boolean; petOf?: number; pouch?: boolean; expressDue?: number }>(
  s: { parcels: readonly Q[]; plan: { parcels: Record<number, { due?: number } | undefined> }; day: { dayLength: number }; tick: number }, id: number,
): Q | undefined {
  const mine = s.parcels.filter((q) => !q.delivered && !q.letter && (q.holder === id && !q.bag ? true : Boolean(q.bag && !q.stack && q.petOf === id)));
  const pick = mine.find((q) => q.holder === id && !q.bag) ?? mine.find((q) => q.bag);
  if (!pick || pick.expressDue !== undefined) return undefined;
  const due = dueOf(s, pick);
  return due !== undefined && dayFraction(s.tick, s.day.dayLength) > due ? undefined : pick;
}
/** Send stamps a parcel Express (one at a time: the ticket moves): it keeps half the time it had left, or gets 40 s. */
function stampExpress(s: WorldState, p: PlayerState): void {
  const q = expressTarget(s, p.id);
  if (!q) return;
  for (const o of s.parcels) if (!o.delivered && (o.holder === p.id || o.petOf === p.id)) delete o.expressDue;
  const now = dayFraction(s.tick, s.day.dayLength), due = dueOf(s, q);
  q.expressDue = due === undefined ? now + EXPRESS.fresh / s.day.dayLength : now + (due - now) / 2;
  s.events.push({ tick: s.tick, type: 'express', playerId: p.id, parcelUid: q.uid });
}
/** M23b Postbag: what Ronja carries for a Route (hands, then satchel, in the order taken). */
const routeCandidates = <Q extends { letter?: boolean; delivered: boolean; holder: number | null; bag?: boolean; stack?: boolean; pet?: boolean; petOf?: number; takenAt?: number; uid: number }>(parcels: readonly Q[], id: number): Q[] => [
  ...parcels.filter((q) => !q.delivered && q.holder === id && !q.bag),
  ...parcels.filter((q) => !q.delivered && !q.letter && q.bag && !q.stack && !q.pet && q.petOf === id).sort((a, b) => (a.takenAt ?? a.uid) - (b.takenAt ?? b.uid)),
];
/**
 * The order Send would mark a Route in: nearest recipient next, from where she stands, up to `max` stops.
 * Fewer than 2 parcels make no Route.
 */
export function routeOrder<Q extends { delivered: boolean; holder: number | null; bag?: boolean; stack?: boolean; pet?: boolean; petOf?: number; takenAt?: number; uid: number; recipientId: string }>(
  parcels: readonly Q[], id: number, from: { x: number; z: number }, max: number, posOf: (npcId: string) => { x: number; z: number },
): Q[] {
  const left = routeCandidates(parcels, id).slice(0, Math.max(0, Math.round(max)));
  if (left.length < 2) return [];
  const out: Q[] = [];
  let at = from;
  while (left.length) {
    let best = 0, bd = Infinity;
    left.forEach((q, i) => { const r = posOf(q.recipientId), d = Math.hypot(r.x - at.x, r.z - at.z); if (d < bd) { bd = d; best = i; } });
    const q = left.splice(best, 1)[0]!;
    out.push(q); at = posOf(q.recipientId);
  }
  return out;
}
/** Send marks a Route (a Route already open is given up: no bonus, no penalty). */
function markRoute(s: WorldState, p: PlayerState, now: TownNow): void {
  const order = routeOrder(s.parcels, p.id, p.pos, p.perks.route, now.posOf);
  if (!order.length) return;
  if (p.routeNext > 0) breakRoute(s, p);
  order.forEach((q, i) => { q.route = i + 1; q.routeOf = p.id; });
  const districts = new Set(order.map((q) => getNpcDef(q.recipientId).district));
  p.routeNext = 1; p.routeLen = order.length; p.routeDistrict = districts.size === 1 ? [...districts][0]! : '';
  p.routeMul = p.routeDoubleNext ? 2 : 1; p.routeDoubleNext = false;
  s.events.push({ tick: s.tick, type: 'route', playerId: p.id, phase: 'marked', uids: order.map((q) => q.uid) });
}
/** Sorting Office (M23b): the rest of a sender's waiting mail goes into the satchel while it has room. */
function sortingOffice(s: WorldState, p: PlayerState, from: string, taken: ParcelState): void {
  for (const q of s.parcels) {
    if (q === taken || q.delivered || !q.withSender || s.plan.parcels[q.uid]?.senderId !== from) continue;
    const fits = p.perks.openHands ? getParcelDef(q.defId).size !== 'duo' : isThrowable(q.defId) && (isSmall(q.defId) || (p.perks.envelope >= 1 && getParcelDef(q.defId).size === 'medium'));
    if (!fits || keptBy(s, p.id, 'bag') >= p.perks.satchel) continue;
    q.withSender = false; q.holder = null; q.petOf = p.id; q.takenAt = s.tick; q.groundTime = 0;
    stow(s, p, q);
    s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: q.uid, from, inPerson: true });
  }
}
/** The Route ends early: its numbers clear. */
function breakRoute(s: WorldState, p: PlayerState): void {
  for (const q of s.parcels) if (q.route && q.routeOf === p.id && !q.delivered) { delete q.route; delete q.routeOf; }
  p.routeNext = 0; p.routeLen = 0; p.routeMul = 1;
  s.events.push({ tick: s.tick, type: 'route', playerId: p.id, phase: 'broken' });
}
/** Into the satchel; a due parcel goes in the priority pouch while it has room (M22 Rush). */
function stow(s: WorldState, p: PlayerState, q: ParcelState): void {
  q.bag = true;
  const pouched = s.parcels.filter((x) => !x.delivered && x.bag && x.pouch && x.petOf === p.id && x !== q).length;
  const seal = p.perks.sealPouch && (q.surprise === 'seal' || q.surprise === 'black');
  if (!q.pouch && !q.stack && pouched < p.perks.pouch && (dueOf(s, q) !== undefined || seal)) q.pouch = true;
}
/** Parcels on a courier's stack (M18 Bruno). */
export const stackedBy = (s: { parcels: readonly { delivered: boolean; stack?: boolean; petOf?: number }[] }, id: number): number =>
  s.parcels.filter((q) => !q.delivered && q.stack && q.petOf === id).length;
/** What one pet can carry (M18: Pack Leader adds to every pet). */
const carryOf = (kind: PetKind, extra = 0, heavyHerd = false): number => getPetDef(kind).carry + Math.max(0, Math.round(extra)) + (heavyHerd && kind === 'seal' ? 1 : 0);
/** What one pet carries. */
const keptByPet = (s: { parcels: readonly { delivered: boolean; pet: boolean; petOf?: number; petSlot?: number }[] }, pet: { owner: number; slot: number }): number =>
  s.parcels.filter((q) => !q.delivered && q.pet && (q.petOf ?? 0) === pet.owner && (q.petSlot ?? 0) === pet.slot).length;
/** The pet of `owner` with room for this parcel: the goat for a two-person parcel, else others before the goat. */
/** Which of a courier's pets takes this parcel: the goat the heavy ones, the others the light ones first. */
export function petFor<Q extends { owner: number; slot?: number; kind: PetKind; errand?: number }>(
  state: { pets?: readonly Q[]; parcels: readonly { delivered: boolean; pet: boolean; petOf?: number; petSlot?: number }[] }, owner: number, defId: string, petCarry = 0, heavyHerd = false,
): Q | undefined {
  const room = (state.pets ?? []).filter((q) => q.owner === owner && (q.errand ?? -1) === -1 && keptByPet(state, { owner, slot: q.slot ?? 0 }) < carryOf(q.kind, petCarry, heavyHerd));
  return isGoatLoad(defId) ? room.find((q) => haulsHeavy(q.kind, Boolean(getPetDef(q.kind).duo), heavyHerd)) : room.find((q) => !getPetDef(q.kind).duo) ?? room[0];
}

/** Mail pacing scales with the day (MAIL is written for 900 s days). */
const mailScale = (s: WorldState) => Math.min(1, s.day.dayLength / 900);
const POST_OFFICE = 'halla_post';
/** M32: whoever holds today's overflow mail: the start district's post, else Halla. */
const postOf = (s: WorldState): string => s.plan.post ?? POST_OFFICE;

/** M39 hand-over: ask a neighbour to stand here. Asking more than the line holds moves the one asked first. */
function placeHelper(world: World, p: PlayerState): void {
  const s = world.state;
  const t = s.task!;
  if (taskDef(t.id)!.kind !== 'handover' || t.result !== 'open' || !p.grounded || p.scene) return;
  const at = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z };
  if (t.helpers.some((h) => Math.hypot(h.x - at.x, h.z - at.z) < 2)) return;
  t.helpers = [...t.helpers, at].slice(-CHAIN.most);
  s.events.push({ tick: s.tick, type: 'task', playerId: p.id, what: 'helper' });
}

/** M39: how far a neighbour can pass today: further with a pelican or an otter along. */
export const chainLink = (pets: readonly { kind: string }[]): number => CHAIN.link + (pets.some((q) => q.kind === 'pelican' || q.kind === 'otter') ? CHAIN.animal : 0);

/** M39: the storm takes mail nobody has picked up, the line passes a parcel on, and the task is passed or lost. */
function stepTask(world: World, now: TownNow): void {
  const s = world.state;
  const t = s.task!;
  const def = taskDef(t.id)!;
  if (t.result !== 'open') return;
  const mine = s.parcels.filter((q) => q.task);
  if (def.kind === 'storm') {
    const secs = s.tick * TICK_DT;
    mine.forEach((q, i) => {
      if (q.delivered || secs < lostAt(def, i) || q.holder !== null || q.flying || q.bag || q.pet || q.cart || q.stack) return;
      q.delivered = true;
      q.lost = true;
      t.lost += 1;
      s.events.push({ tick: s.tick, type: 'task', playerId: -1, what: 'lost' });
    });
  } else if (def.kind === 'handover' && chainReady(def, t.helpers, chainLink(s.pets))) {
    for (const p of s.players) {
      const q = mine.find((x) => x.holder === p.id && !x.delivered);
      if (p.active && q && atChainStart(def, t.helpers, p.pos)) deliver(world, p, q, def.keeper, now, 'chain');
    }
  }
  if (!mine.every((q) => q.delivered)) return;
  t.saved = mine.filter((q) => !q.lost).length;
  t.result = t.saved >= (def.need ?? mine.length) ? 'passed' : 'failed';
  s.events.push({ tick: s.tick, type: 'task', playerId: -1, what: t.result });
}

/** M38: the animals out today, and who wins one over. */
function stepAnimals(world: World): void {
  const s = world.state;
  if (!s.wild.length) return;
  const open = s.plan.open ?? [], fraction = dayFraction(s.tick, s.day.dayLength);
  const seekers = s.players.filter((p) => p.active).map((p) => ({ id: p.id, x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z, speed: Math.hypot(p.vel.x, p.vel.z), grounded: p.grounded, landed: p.landed }));
  const thrown = s.parcels.filter((q) => q.flying && !q.delivered && q.thrownBy >= 0).map((q) => ({ x: q.pos.x, y: q.pos.y, z: q.pos.z, by: q.thrownBy }));
  for (const w of [...s.wild]) {
    if (!isAbroad(animalDef(w.kind)!, s.plan.weather, fraction, open)) continue;
    const who = stepWild(w, seekers, thrown, s.plan.seed, TICK_DT);
    if (who < 0) continue;
    s.wild = s.wild.filter((x) => x !== w);
    s.events.push({ tick: s.tick, type: 'befriend', playerId: who, kind: w.kind });
  }
}

/** Whenever fewer than the plan's target are waiting, the next parcel of the stream arrives (M12). */
function arriveMail(world: World): void {
  const s = world.state;
  const stream = s.plan.stream, target = s.plan.mailTarget ?? 0;
  if (!stream || s.mail.index >= stream.length || s.tick < s.mail.next) return;
  if (dayFraction(s.tick, s.day.dayLength) >= MAIL.lastFraction) return;
  // Quest parcels don't hold the mail up. On round days (play test after M17a) only mail nobody has taken yet
  // counts, so a courier carrying a stuck parcel (a secret letter, say) still gets new mail.
  const waiting = s.parcels.filter((q) => !q.delivered && !s.plan.parcels[q.uid]?.quest && !s.plan.parcels[q.uid]?.surprise &&
    (!s.plan.round || (q.holder === null && q.holder2 === null && !q.bag && !q.pet)));
  if (waiting.length >= target) return;
  const entry = stream[s.mail.index]!;
  const need = getParcelDef(entry.defId).size === 'duo' ? 2 : 1;
  // The sender's first free hand-off slot, or the post office's (the mail boat, or a full counter).
  // Never from the person it is for: mail for Halla that would wait at her own counter goes to another
  // sender in town instead.
  let senderId: string | undefined, spawn: [number, number, number] | null = null;
  const post = postOf(s);
  const fallback = entry.recipientId === post ? Object.keys(s.plan.schedule ?? {}).sort() : post === POST_OFFICE ? [post] : [post, POST_OFFICE];
  for (const id of [entry.senderId, ...fallback]) {
    if (!id || id === entry.recipientId || !world.level.npcs.some((n) => n.id === id)) continue;
    spawn = freeSlot(world, id, need);
    if (spawn) { senderId = id; break; }
  }
  const scale = mailScale(s);
  if (!spawn) { s.mail.next = s.tick + Math.round(5 * TICK_RATE); return; } // counters full: try again shortly
  const { dueIn, ...rest } = entry;
  addParcel(world, {
    ...rest, spawn, senderId,
    ...(dueIn ? { due: Math.min(0.97, (s.tick + dueIn * scale * TICK_RATE) / (s.day.dayLength * TICK_RATE)) } : {}),
  });
  s.mail.index += 1;
  const r = mulberry32(hashSeed(s.plan.seed, 0x6a1, s.mail.index))();
  s.mail.next = s.tick + Math.round((MAIL.gapMin + r * (MAIL.gapMax - MAIL.gapMin)) * scale * (s.plan.round?.mailPace ?? 1) * TICK_RATE);
}

/** The first free hand-off slot in front of a townsperson (`need` free: a two-person parcel takes two). */
function freeSlot(world: World, id: string, need = 1): [number, number, number] | null {
  const s = world.state;
  const slots = world.level.npcs.find((n) => n.id === id)?.handoff ?? [];
  const free = slots.filter((sl) => !s.parcels.some((q) => !q.delivered && q.holder === null && q.holder2 === null && !q.pet && !q.bag && !q.flying &&
    Math.hypot(q.pos.x - sl[0], q.pos.z - sl[2]) < 0.6));
  return free.length >= need ? [free[0]![0], free[0]![1], free[0]![2]] : null;
}

/** A parcel joins the day (stream mail, quest parcels): its uid is its index in the plan; guests get the `mail` event. */
function addParcel(world: World, planned: PlannedParcel): number {
  const s = world.state;
  const uid = s.plan.parcels.length;
  s.plan.parcels.push(planned);
  const [state] = parcelsFromPlan({ parcels: [planned] });
  s.parcels.push({ ...state!, uid, since: s.tick });
  s.events.push({ tick: s.tick, type: 'mail', uid, parcel: planned });
  return uid;
}

/** Story mode: a letter goes in the courier's bag, where it takes a place until they decide about it. */
export function giveLetter(world: World, p: PlayerState, letter: { id: string; name: string; to: string; hint?: string }): void {
  const s = world.state;
  const planned: PlannedParcel = { defId: 'odd_letter', recipientId: letter.to, spawn: [p.pos.x, p.pos.y, p.pos.z], letter: { id: letter.id, name: letter.name, ...(letter.hint ? { hint: letter.hint } : {}) } };
  const uid = s.plan.parcels.length;
  s.plan.parcels.push(planned);
  s.parcels.push({ ...parcelsFromPlan({ parcels: [planned] })[0]!, uid, since: s.tick, takenAt: s.tick, bag: true, petOf: p.id });
}

const PICKS = [Button.PICK1, Button.PICK2, Button.PICK3] as const;

/** Where the townsfolk are this tick (M11). */
export interface TownNow {
  /** Out and about on days with routines (empty otherwise). */
  folk: (NpcPose & { id: string })[];
  /** A townsperson's feet position now (their door on days without routines). */
  posOf: (id: string) => Vec3;
  /** Who can be chatted with: everyone in town (walkers stop for a chat, render only). */
  talkable: { id: string; x: number; y: number; z: number; walking?: boolean }[];
}

export function townNow(level: Level, plan: DayPlan | null, seconds: number, dayLength: number): TownNow {
  const folk = plan?.schedule ? townsfolkAt(level, plan.schedule, seconds, dayLength) : [];
  const byId = new Map(folk.map((f) => [f.id, f]));
  const posOf = (id: string): Vec3 => {
    const f = byId.get(id);
    if (f) return { x: f.x, y: f.y, z: f.z };
    const n = level.npcs.find((q) => q.id === id);
    return { x: n?.pos[0] ?? 0, y: n?.pos[1] ?? 0, z: n?.pos[2] ?? 0 };
  };
  const restored = plan?.restored ?? [];
  const talkable = plan?.schedule
    ? folk.map((f) => ({ id: f.id, x: f.x, y: f.y, z: f.z, ...(f.walking ? { walking: true } : {}) }))
    : level.npcs.filter((n) => { const d = npcDefs.find((q) => q.id === n.id); return !d || isAvailable(d, restored); })
      .map((n) => ({ id: n.id, x: n.pos[0], y: n.pos[1], z: n.pos[2] }));
  return { folk, posOf, talkable };
}

/** Within this distance of their parcel, a sender hands it over in person. */
export const HANDOVER_RADIUS = 3;
/** M23a Sprinter: how close a power slide passes a recipient to hand over. */
export const SLIDE_REACH = 1.8;
/** M22 Bruno's Dumbwaiter: how close he passes a recipient to hand over the stack's top. */
export const DUMBWAITER_REACH = 1.8;
/** M22 Siri: how close (horizontally) a running drop must pass (her plain drop-off: about 3 m); Dive Bomb's height (m); Second Gear's momentum for its star. */
export const RUNNING_DROP = 4, DIVE_BOMB = 6, SECOND_GEAR = 1.5;
/** Seconds after a dialogue closes before Interact starts a chat. */
export const TALK_PAUSE = 0.75;

/** Inputs are indexed by player id; a missing entry means no input. */
export function update(world: World, inputs: readonly (InputFrame | undefined)[], dt: number = TICK_DT): void {
  const s = world.state;
  const level = world.level;
  const playing = s.day.phase === 'playing';
  const now = townNow(level, s.plan, s.tick / TICK_RATE, s.day.dayLength);

  s.players.forEach((p, i) => {
    if (!p.active) return;
    const raw = inputs[i] ?? emptyInput(s.tick);
    const edge = (bit: number) => isDown(raw, bit) && (p.buttonsPrev & bit) === 0;
    const interact = edge(Button.INTERACT);
    const drop = edge(Button.DROP);
    const picked = PICKS.findIndex((b) => edge(b));
    const skip = edge(Button.SKIP);
    const snack = edge(Button.SNACK);
    const giveBackNow = edge(Button.RETURN);
    const send = edge(Button.SEND);
    const callIt = edge(Button.CALL_IT);
    const throwHeld = isDown(raw, Button.THROW);
    const throwReleased = p.throwPrev && !throwHeld;
    p.throwPrev = throwHeld;
    p.buttonsPrev = raw.buttons;
    p.away = isDown(raw, Button.AWAY);
    p.interactBuf = interact ? CATCH_BUFFER : Math.max(0, p.interactBuf - dt);

    const choosing = awaitingReply(p);
    if (playing && picked >= 0) {
      if (choosing) chooseReply(world, p, picked);
      else pickStamp(s, p, picked);
    }
    if (playing && skip && !choosing && (p.courier || p.free) && p.drafts.length) {
      // M23: "Not now" on a subclass offer pays nothing.
      const coins = isSubclassOffer(p.drafts.shift()!) ? 0 : SKIP_COINS;
      s.events.push({ tick: s.tick, type: 'skip', playerId: p.id, coins });
    } else if (playing && skip && !choosing && p.courier) eatSnack(s, p, 0); // D-pad down with no offer: the first pocket
    if (playing && snack && !p.scene) eatSnack(s, p, raw.target ?? 0);
    if (playing && send && !p.scene && p.perks.express) stampExpress(s, p);
    else if (playing && send && !p.scene && p.perks.route) markRoute(s, p, now);
    else if (playing && send && !p.scene && p.perks.balance) brace(s, p);
    else if (playing && send && !p.scene && p.perks.ram) startRam(s, p);
    else if (playing && send && !p.scene && p.perks.petSend && !p.perks.noSend && !p.perks.dispatch) sendPet(s, p);
    // Shepherd (M22 Wilma): with Send off, Send picks the next pet to lead the herd.
    else if (playing && send && !p.scene && p.perks.petJobs && p.perks.noSend && !p.perks.formation) {
      const slots = s.pets.filter((q) => q.owner === p.id).map((q) => q.slot).sort((a, b) => a - b);
      nextLead(s, p);
    }
    // Formation (M23c Shepherd): a tap of Send cycles Line, Fan, Ring; holding it picks the next lead.
    if (p.perks.formation) {
      const down = isDown(raw, Button.SEND) && playing && !p.scene;
      if (down) {
        const was = p.sendHeld;
        p.sendHeld += dt;
        if (was < HERD.hold && p.sendHeld >= HERD.hold) nextLead(s, p);
      } else {
        if (p.sendHeld > 0 && p.sendHeld < HERD.hold && playing && !p.scene) {
          p.formation = (p.formation + 1) % 3;
          s.events.push({ tick: s.tick, type: 'formation', playerId: p.id, formation: p.formation });
        }
        p.sendHeld = 0;
      }
    }
    // The Dispatch board (M23c Dispatcher): a tap of Send opens the board (M27: it was a hold, and players never found
    // it); holding Send sends a pet with what it carries, as a tap did before. While the board is open, Send with a
    // target (a sender, by townsperson) gives that pickup to the next idle pet; Send alone closes it.
    if (p.perks.dispatch) {
      if (p.board) {
        p.sendHeld = 0;
        if (!playing || p.scene) p.board = false;
        else if (send && raw.target !== undefined) dispatchPet(s, p, npcDefs[raw.target]?.id ?? '');
        // The press that closes it is spent: letting go of it opens nothing, and holding it on sends no pet.
        else if (send) { p.board = false; p.sendHeld = HERD.hold; s.events.push({ tick: s.tick, type: 'board', playerId: p.id, open: false }); }
      } else if (isDown(raw, Button.SEND) && playing && !p.scene) {
        const was = p.sendHeld;
        p.sendHeld += dt;
        if (was < HERD.hold && p.sendHeld >= HERD.hold) sendPet(s, p);
      } else {
        if (p.sendHeld > 0 && p.sendHeld < HERD.hold && playing && !p.scene) { p.board = true; s.events.push({ tick: s.tick, type: 'board', playerId: p.id, open: true }); }
        p.sendHeld = 0;
      }
    }
    // M23: on a break (a pick or an offer open, co-op), her chain waits. In a solo pause the clock itself stops, so
    // nothing holds the chain then (it would gain a tick for every paused one).
    if (dialoguePause(s)) { /* the clock is stopped */ }
    else if (onBreak(s, p) && p.chainEnds >= 0 && s.tick <= p.chainEnds) p.chainEnds += 1;
    // Never Land (M22 Siri): the chain doesn't run down while she is in the air.
    else if (p.perks.neverLand && p.chainEnds >= 0 && s.tick <= p.chainEnds && !p.grounded && p.ride <= 0) p.chainEnds += 1;
    // Pacer (M22 play-test): nor while she runs at full momentum.
    else if (p.perks.pacer && p.chainEnds >= 0 && s.tick <= p.chainEnds && p.grounded && (p.stride ?? 0) >= 1) p.chainEnds += 1;
    // Courier Dogs (M22 Wilma): the chain doesn't run down while one of her pets is out on an errand.
    if (p.perks.courierDogs && p.chainEnds >= 0 && s.tick <= p.chainEnds && s.pets.some((q) => q.owner === p.id && isOut(q))) p.chainEnds += 1;
    // The chain breaks once its time has run out (M17: the time is per courier). With a Second Wind left (M22 Ronja;
    // M23d fix: before, the chain broke before Second Wind could save it), it holds on for SECOND_WIND s more.
    if (p.chainEnds >= 0 && s.tick > p.chainEnds + (p.secondWind < p.perks.secondWind ? SECOND_WIND * TICK_RATE : 0)) {
      p.chainEnds = -1;
      p.chainLinks = 0;
      if (p.perks.momentum || p.perks.chainLight) refreshPerks(s, p);
    }

    // On the post bus (M15): held at the stop, out of sight, until the ride is over.
    if (p.ride > 0) {
      p.ride -= 1;
      if (p.ride === 0) arrive(world, p);
    }
    const locked = !playing || p.scene !== null || p.ride > 0 || onBreak(s, p);
    const active = s.players.filter((q) => q.active);
    const mods = movementMods(p, active, s.parcels, p.perks, world.env, level, s.plan?.drafts ? s.tick / TICK_RATE : undefined, now.folk, s.pets);
    // M17b: coffee, and the downpour's wind under a glider.
    if (p.coffeeEnds > s.tick) mods.speedMul *= COFFEE_WALK;
    if (happening(s, 'downpour')) { mods.glideSpeed *= 1.2; mods.glideFall *= 0.8; }
    // Barge (M22 Bruno): at full charge crowds part, and with Bulldozer's capstone nothing slips.
    const charged = p.perks.bargeTime > 0 && p.charge >= 1;
    if (charged) { mods.push = { x: 0, z: 0 }; mods.solid = []; if (p.perks.chargeGrip) mods.grip = 1; }
    // Power slide (M23a Sprinter): she slides past walkers.
    if (p.slide > 0) { mods.push = { x: 0, z: 0 }; mods.solid = []; }
    // Rain or Shine (M23b Postbag): with a Route open, no wind pushes her and nothing slips.
    if (p.perks.rainOrShine && p.routeNext > 0) { mods.wind = { x: 0, z: 0 }; mods.grip = 1; }
    // Make Way (M23b Rush): walkers step aside while she carries an Express parcel.
    if (p.perks.makeWay && s.parcels.some((q) => !q.delivered && q.expressDue !== undefined && (q.holder === p.id || q.petOf === p.id))) { mods.push = { x: 0, z: 0 }; mods.solid = []; }
    // Ring (M23c Shepherd): the herd round her is a moving fence; walkers and crowds keep off.
    if (p.perks.formation && p.formation === 2 && heelPets(s.pets, p.id).length) { mods.push = { x: 0, z: 0 }; mods.solid = []; }
    // Road Works (M23c Bulldozer): a speed strip underfoot, for anyone.
    if (s.strips?.some((q) => s.tick < q.until && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) <= RAM.stripR)) mods.speedMul *= RAM.stripWalk;
    // The Ram (M23c Bulldozer): straight ahead, through walkers, breaking what is in the way.
    const ramming = p.ram > 0 && !locked;
    if (ramming) { mods.ramSpeed = p.perks.ram * p.perks.ramFar / RAM.time; mods.push = { x: 0, z: 0 }; mods.solid = []; }
    // Roll on (Bruno): once he rolls he goes through what a barge breaks (Tower has given that up).
    const rolling = Boolean(mods.roll) && p.perks.bargeTime > 0 && (p.roll ?? 0) >= ROLL.through;
    if ((charged || ramming || rolling) && playing && !locked) smash(world, p, ramming, rolling);
    // A brace (M23c Tower): he stands stock still for half a second.
    const stock = !locked && braced(s, p) && p.grounded;
    const ahead = { ...raw, moveX: Math.sin(p.facing), moveZ: Math.cos(p.facing) };
    // M29 step 4: cold mail takes the dash away; say so when the button is pressed.
    if (!locked) {
      if (!mods.dash && p.perks.canDash >= 1 && isDown(raw, Button.DASH) && !p.dashHeldPrev && carryLocks(s.parcels, p.id, p.perks).cold) s.events.push({ tick: s.tick, type: 'blocked', playerId: p.id, what: 'dash' });
    }
    // M37, Hook and Line: the line carries what you hold to its recipient.
    if (p.perks.hookLine && mods.hook) {
      const q = heldParcel(s.parcels, p.id);
      const at = q && q.holder2 === null && !q.cart && s.plan.parcels[q.uid] ? now.posOf(q.recipientId) : undefined;
      if (q && at) mods.hookGive = { id: q.recipientId, x: at.x, y: at.y + 1, z: at.z, reach: mods.hook.reach };
    }
    // Town life: standing at the water, the Hook goes in, whatever else it could catch.
    const hookTap = !locked && isDown(raw, Button.HOOK) && !p.hookHeldPrev && Boolean(world.story?.casts?.(world, p));
    updatePlayer(p, locked ? emptyInput(s.tick) : hookTap ? { ...raw, buttons: raw.buttons & ~Button.HOOK } : stock ? { ...raw, moveX: 0, moveZ: 0, buttons: raw.buttons & ~Button.JUMP } : ramming ? ahead : raw, dt, world.bodies[i]!, mods);
    if (hookTap) p.hookHeldPrev = true;
    if (p.did?.includes('leapfrog')) s.events.push({ tick: s.tick, type: 'leapfrog', playerId: p.id, slot: s.pets.find((q) => q.owner === p.id && q.frog)?.slot ?? 0 });
    if (stock) { p.vel.x = 0; p.vel.z = 0; }
    if (ramming) {
      p.ram = Math.max(0, p.ram - dt);
      if (p.ram === 0) endRam(world, p, now);
    }
    if (playing && !locked) bargeAndSway(world, p, raw, dt, charged);
    if (p.pos.y < VOID_Y) respawn(world, p);
    if (!playing) return;

    // M37 Mail Hook: what the line caught this tick.
    if (p.hooked !== undefined) {
      const q = s.parcels.find((x) => x.uid === p.hooked);
      if (q && !q.delivered && q.holder === null && !heldParcel(s.parcels, p.id)) {
        q.flying = false; q.vel = { x: 0, y: 0, z: 0 }; q.holder = p.id; q.groundTime = 0; q.takenAt = s.tick;
        claimHeist(s, p, q.uid);
        if (p.perks.quickSort && p.chainEnds >= 0) p.chainEnds = Math.max(p.chainEnds, s.tick + Math.round(chainWindowOf(s, p) * TICK_RATE));
        s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: q.uid });
      }
    }
    if (p.hookGave && !p.scene) {
      const q = heldParcel(s.parcels, p.id);
      if (q && q.recipientId === p.hookGave) deliver(world, p, q, q.recipientId, now, 'hook');
    }

    // Juggle (M23a Strongarm): empty hands take the next parcel off the juggle.
    if (p.perks.juggle && !heldParcel(s.parcels, p.id)) {
      const next = topOfStack(s, p.id);
      if (next) { next.bag = false; next.stack = false; next.petOf = -1; next.holder = p.id; }
    }
    const held = heldParcel(s.parcels, p.id);
    softLanding(s, p, dt);
    trackLine(p, s.parcels.some((q) => !q.delivered && (q.holder === p.id || q.holder2 === p.id || (q.bag && q.petOf === p.id) || (q.flying && q.thrownBy === p.id))), dt);
    // Hard landings hurt Bruno's stack (M18) and whatever is in hand, unless the boots are sturdy. Fragile mail: `softLanding`.
    // Sky Courier (M22 Siri): a hard landing knocks any parcel, fragile or not.
    if (p.landed > PARCEL.hardLandingSpeed && !p.perks.sturdy && p.perks.hardLanding > 0) {
      const hit = (defId: string) => (getParcelDef(defId).traits.includes('fragile') ? 0 : p.perks.hardLanding);
      if (held) damage(s, p, held, hit(held.defId));
      for (const q of s.parcels) if (q.stack && !q.delivered && q.petOf === p.id) damage(s, p, q, hit(q.defId));
    }

    // M25 A11, bumpy streets: running fast over cobbles shakes a fragile parcel in the hands (boots that are sturdy ignore it).
    const bump = s.plan.round?.bumpy;
    if (bump && held && !p.perks.sturdy && p.grounded && Math.hypot(p.vel.x, p.vel.z) > MOVEMENT.walkSpeed * mods.speedMul * BUMPY_SPEED
      && isBumpy(p.pos.x, p.pos.z) && getParcelDef(held.defId).traits.includes('fragile')) {
      held.condition = Math.max(0, held.condition - bump * p.perks.padding * dt);
      if (s.tick % (TICK_RATE * 3) === 0) s.events.push({ tick: s.tick, type: 'jolt', playerId: p.id, parcelUid: held.uid });
    }

    // R2, the Skerries' spray: in a gale or fog the open sea air wets a fragile parcel held in the hands. The satchel and a
    // pet's pack keep it dry, and so do sturdy boots (the same answer as bumpy streets); padding softens it.
    if (held && !p.perks.sturdy && SPRAY.weather.includes(s.plan.weather) && isSpray(p.pos.x, p.pos.z) && getParcelDef(held.defId).traits.includes('fragile')) {
      held.condition = Math.max(0, held.condition - SPRAY.rate * p.perks.padding * dt);
      if (s.tick % (TICK_RATE * 4) === 0) s.events.push({ tick: s.tick, type: 'spray', playerId: p.id, parcelUid: held.uid });
    }

    // Throw: charge while THROW is held, throw on release.
    // Top Off (M22 Bruno): with a stack, Throw sends its top parcel and keeps the rest.
    // Juggle (M23a Strongarm): Throw picks the juggled parcel whose recipient is ahead, close by.
    const juggled = p.perks.juggle ? jugglePick(s, p, now.posOf) : undefined;
    const top = !juggled && p.perks.topOff ? topOfStack(s, p.id) : undefined;
    const aimed = juggled?.parcel ?? top ?? held;
    const rule = aimed && !aimed.cart && aimed.holder2 === null && (top || juggled || !aimed.stack) ? throwRule(aimed.defId, p.perks) : null;
    // Sharpshooter's restriction (M23a): no throws while running on the ground.
    const running = p.perks.noRunThrow > 0 && p.grounded && Math.hypot(p.vel.x, p.vel.z) > AIM.run;
    const throwable = aimed && rule && !running;
    if (throwable && throwHeld) p.throwCharge = Math.min(1, p.throwCharge + (dt / THROW.chargeTime) * p.perks.chargeRate * rule.charge);
    // Juggler (M22 Kai): the next throw soon after one needs no charging. A juggled lob never does.
    // Kai's Pass: a tap of Throw at a run, with nobody close ahead to catch it, sends the parcel on ahead of him.
    if (p.perks.pass && held && rule && aimed === held && throwReleased && !p.scene && passing(p, held, now)) {
      passAhead(s, p, held);
      p.throwCharge = 0; p.tapFor = 0;
    }
    if (throwHeld) p.tapFor = (p.tapFor ?? 0) + dt; else p.tapFor = 0;
    if (throwable && throwHeld && p.perks.juggler && p.lastThrow >= 0 && s.tick - p.lastThrow <= p.perks.juggleSecs * TICK_RATE) p.throwCharge = 1;
    if (throwable && throwHeld && juggled) p.throwCharge = 1;
    // Aim (M23a Sharpshooter): Throw held standing still; the charge then pulses, and its top is a Perfect.
    const planted = p.grounded && Math.hypot(p.vel.x, p.vel.z) < AIM.still;
    if (p.perks.aim && throwable && throwHeld && planted) {
      p.aimHold += dt;
      if (p.aimHold >= AIM.hold && p.aimStart < 0) p.aimStart = s.tick;
    } else if (throwHeld) { p.aimHold = 0; p.aimStart = -1; }
    if (p.aimStart >= 0 && throwHeld) p.throwCharge = aimPulse(s.tick - p.aimStart);
    if (throwable && throwReleased && !p.scene && !aimed.flying) {
      if (top) { top.bag = false; top.stack = false; top.petOf = -1; top.topOff = true; }
      if (juggled && aimed.stack) { aimed.bag = false; aimed.stack = false; aimed.petOf = -1; aimed.holder = p.id; }
      // In the Zone (rank III): after a Perfect Long shot, the next throw is a Perfect however it is let go.
      const zone = p.perks.inTheZone > 0 && p.inZone;
      const perfect = zone || (p.aimStart >= 0 && p.throwCharge >= AIM.perfect);
      if (perfect) p.throwCharge = 1;
      if (zone) p.inZone = false;
      throwParcel(world, p, aimed, now, juggled?.at, perfect);
      aimed.zonePerfect = zone;
    }
    // Dumbwaiter (M22 Bruno): walking past the top parcel's recipient hands it over.
    if ((p.perks.dumbwaiter || p.perks.stackDumbwaiter) && !p.scene) {
      // Tower's rank II (M23c): any parcel on the stack, not just the top.
      const q = p.perks.stackDumbwaiter
        ? s.parcels.find((x) => !x.delivered && x.stack && x.petOf === p.id && s.plan.parcels[x.uid] && inReach(now.posOf(x.recipientId), p.pos))
        : topOfStack(s, p.id);
      if (q && inReach(now.posOf(q.recipientId), p.pos)) deliver(world, p, q, q.recipientId, now, 'pass');
    }
    // Slide-by (M22 Siri): at full momentum she hands over what she carries as she runs past. A power slide (M23a) too.
    if ((p.perks.slideBy || p.slide > 0) && !p.scene && p.grounded && (p.stride >= 1 || p.slide > 0)) {
      const q = s.parcels.find((x) => x.holder === p.id && x.holder2 === null && !x.delivered && !x.cart && !x.bag && s.plan.parcels[x.uid]);
      const at = q ? now.posOf(q.recipientId) : undefined;
      if (q && at && Math.hypot(at.x - p.pos.x, at.z - p.pos.z) <= (p.slide > 0 ? SLIDE_REACH : DUMBWAITER_REACH) && Math.abs(at.y - (p.pos.y - CAPSULE_CENTER_Y)) < 1.5) deliver(world, p, q, q.recipientId, now, 'pass');
    }
    // Swoop (M31): a dash past the recipient hands over what you carry (on the ground or in the air) and gives the dash back.
    if (p.perks.swoop > 0 && p.dashTime > 0 && !p.scene) {
      const q = s.parcels.find((x) => x.holder === p.id && x.holder2 === null && !x.delivered && !x.cart && !x.bag && !x.stack && s.plan.parcels[x.uid]);
      const at = q ? now.posOf(q.recipientId) : undefined;
      if (q && at && Math.hypot(at.x - p.pos.x, at.z - p.pos.z) <= SWOOP.reach && Math.abs(at.y - (p.pos.y - CAPSULE_CENTER_Y)) < SWOOP.height) {
        deliver(world, p, q, q.recipientId, now, 'swoop');
        p.dashUsed = false; p.dashCount = 0;
      }
    }
    if (!throwHeld || !throwable) { p.throwCharge = 0; p.aimHold = 0; p.aimStart = -1; }

    if (p.perks.pass && !p.scene) catchPass(s, p);
    const room = keeperRoom(s, p.id, p.perks.satchel, p.perks.petCarry, p.perks.heavyHerd > 0);
    const act = p.scene || p.ride > 0 ? null : findInteraction(s.parcels, level, p, active, {
      reach: p.perks.catchReach, petOwner: room.petOwner, npcPos: now.posOf, talkable: s.tick - p.sceneEnd > TALK_PAUSE * TICK_RATE ? now.talkable : [],
      petRoom: room.petRoom, petDuo: room.petDuo,
      bagRoom: Math.max(0, p.perks.satchel - keptBy(s, p.id, 'bag')), shops: openShops(s.plan), stops: openStops(s.plan, level),
      bagMedium: p.perks.envelope > 0, bagAny: p.perks.openHands > 0, deliverReach: p.perks.reach + JOB.corgiReach * jobOf(s, p, 'corgi'),
      ...courierOpts(s, p),
    });
    const hadScene = p.scene !== null;
    if (playing && world.story?.step(world, p, { act: act?.kind, next: interact, drop, picked, callIt, hook: hookTap })) { /* a story scene has the courier */ }
    else if (p.scene?.talk) {
      if (drop) p.scene = null;
      else if (interact && !choosing) {
        p.scene.line += 1;
        if (p.scene.line >= p.scene.lineCount) p.scene = null;
      }
    } else if (p.scene) {
      if (interact) {
        p.scene.line += 1;
        if (p.scene.line >= p.scene.lineCount) p.scene = null;
      }
    } else if (act?.kind === 'catch' && act.parcel.flying && (p.interactBuf > 0 || isDown(raw, Button.INTERACT)) && !(act.parcel.thrownBy === p.id && s.tick - act.parcel.thrownTick < THROW.selfCatchDelay)) {
      act.parcel.flying = false;
      act.parcel.vel = { x: 0, y: 0, z: 0 };
      // Juggle (M23a Strongarm): with full hands, a catch goes into the juggle.
      if (held) { act.parcel.bag = true; act.parcel.stack = true; act.parcel.petOf = p.id; act.parcel.takenAt = s.tick; } else act.parcel.holder = p.id;
      act.parcel.groundTime = 0;
      p.interactBuf = 0;
      // Quarterback (M23a Kai): a teammate caught his throw; Hot Hands: his own catch keeps his streak going.
      const qb = act.parcel.thrownBy >= 0 && act.parcel.thrownBy !== p.id ? s.players[act.parcel.thrownBy] : undefined;
      if (qb?.perks.quarterback) act.parcel.assist = true;
      if (p.perks.hotHands && p.streakAt >= 0) p.streakAt = s.tick;
      // Catcher's Mitt (M18 Kai): a catch keeps the chain going.
      if (p.perks.catchChain && p.chainEnds >= 0) p.chainEnds = Math.max(p.chainEnds, s.tick + Math.round(chainWindowOf(s, p) * TICK_RATE));
      // Safe Hands (M23d Strongarm combo): a fragile parcel caught is mended.
      if (p.perks.mendCatch && getParcelDef(act.parcel.defId).traits.includes('fragile')) act.parcel.condition = 1;
      s.events.push({ tick: s.tick, type: 'catch', playerId: p.id, parcelUid: act.parcel.uid });
    } else if (interact && act) {
      // Received from the townsperson who was holding it for a courier.
      const taking = act.kind === 'pickup' || act.kind === 'petPickup' || act.kind === 'bagPickup' || act.kind === 'stackPickup' || act.kind === 'swap';
      const from = taking && act.parcel.withSender ? s.plan?.parcels[act.parcel.uid]?.senderId : undefined;
      if (taking) act.parcel.withSender = false;
      const inPerson = Boolean(from) && Math.hypot(now.posOf(from!).x - p.pos.x, now.posOf(from!).z - p.pos.z) <= HANDOVER_RADIUS;
      const fromInfo = from ? { from, inPerson } : {};
      if (taking) { claimHeist(s, p, act.parcel.uid); act.parcel.takenAt = s.tick; }
      // Sorting Office (M23b Postbag): the sender hands over the rest of their waiting mail, as far as the satchel goes.
      if (from && p.perks.sortingOffice && 'parcel' in act) sortingOffice(s, p, from, act.parcel);
      // Quick Sort (M17): taking a parcel keeps the chain going.
      if (taking && p.perks.quickSort && p.chainEnds >= 0) p.chainEnds = Math.max(p.chainEnds, s.tick + Math.round(chainWindowOf(s, p) * TICK_RATE));
      if (act.kind === 'swap' && held) {
        // What was in hand goes into the satchel or onto a pet, then the new one is picked up.
        if (act.stash === 'pet') { held.petSlot = petFor(s, p.id, held.defId, p.perks.petCarry, p.perks.heavyHerd > 0)?.slot ?? 0; held.pet = true; } else { held.petOf = p.id; stow(s, p, held); }
        held.holder = null;
        held.petOf = p.id;
        held.groundTime = 0;
      }
      if (act.kind === 'pickup' || act.kind === 'swap') {
        act.parcel.holder = p.id;
        act.parcel.groundTime = 0;
        // Alone with a two-person parcel: it goes on the hand cart (Bruno, M18, pulls it in his own hands).
        if (isDuo(act.parcel.defId) && active.length === 1 && !p.perks.duoSolo) act.parcel.cart = true;
        s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: act.parcel.uid, ...fromInfo });
      } else if (act.kind === 'join') {
        act.parcel.holder2 = p.id;
        s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: act.parcel.uid });
      } else if (act.kind === 'petPickup' || act.kind === 'bagPickup' || act.kind === 'stackPickup') {
        if (act.kind === 'petPickup') {
          // Choose the pet before this parcel counts as riding one.
          act.parcel.petSlot = petFor(s, p.id, act.parcel.defId, p.perks.petCarry, p.perks.heavyHerd > 0)?.slot ?? 0;
          act.parcel.pet = true;
        } else if (act.kind === 'stackPickup') { act.parcel.bag = true; act.parcel.stack = true; } else { act.parcel.petOf = p.id; stow(s, p, act.parcel); }
        act.parcel.petOf = p.id;
        act.parcel.groundTime = 0;
        s.events.push({ tick: s.tick, type: 'pickup', playerId: p.id, parcelUid: act.parcel.uid, ...fromInfo });
      } else if (act.kind === 'deliver') deliver(world, p, act.parcel, act.npcId, now, dropVia(p, act.parcel));
      else if (act.kind === 'talk') startTalk(world, p, act.npcId, now);
      else if (act.kind === 'shop') s.events.push({ tick: s.tick, type: 'shop', playerId: p.id, shopId: act.shopId });
      else if (act.kind === 'travel') {
        if (act.to !== 'any') ride(world, p, act.to);
      }
    } else if (interact && !act && s.task) placeHelper(world, p);
    else if (drop && held && act?.kind === 'deliver' && act.parcel === held && p.perks.airDrop && !p.grounded) {
      // A drop-off (M18 Siri): let go in the air above the recipient.
      deliver(world, p, held, act.npcId, now, 'drop');
      if (held.delivered) refreshAir(p);
    } else if (drop && held && p.perks.runningDrop && !p.grounded && p.stride >= 1 && s.plan.parcels[held.uid] &&
      Math.hypot(now.posOf(held.recipientId).x - p.pos.x, now.posOf(held.recipientId).z - p.pos.z) <= RUNNING_DROP) {
      // The running drop (M22 Siri, Sprinter): at full momentum a drop-off reaches further.
      deliver(world, p, held, held.recipientId, now, 'drop');
    } else if (drop && held) {
      release(s, held, p.id, active);
      scatter(world, p);
    } else if (drop) {
      // Empty hands: set down what the satchel and the pets at heel carry, one per press (play test after M15).
      const kept = nextKept(s, p.id);
      if (kept) setDown(s, kept, p);
    }
    if (giveBackNow && raw.target !== undefined && !p.scene) giveBack(world, p, raw.target);
    if (hadScene && !p.scene) p.sceneEnd = s.tick;
    if (p.quests.length) visitSpots(world, p);
    if (s.surprise.live.length) walkInto(s, p);

    // Boost: stand still holding Interact with nothing else to do.
    const still = Math.hypot(p.vel.x, p.vel.z) < 0.6;
    const idleHold = isDown(raw, Button.INTERACT) && !p.scene && !heldParcel(s.parcels, p.id) && !act && still && p.grounded;
    p.boostHold = idleHold ? p.boostHold + dt : 0;
    p.boosting = p.boostHold >= CARRY.boostHold;
  });

  // M19 (asked at review): in solo, the day waits while a dialogue is open. Only the dialogue moves on.
  // The physics still steps: updatePlayer has already moved `p.pos` by the controller's movement, and the body must
  // follow, or the two drift apart for good (play test: Bruno sunk into the ground, Siri standing in the air after a
  // drop-off). The courier lands while the dialogue is up.
  if (playing && dialoguePause(s)) { world.physics.step(dt); return; }
  if (playing) for (const pet of s.pets) updatePet(world, pet, dt, now);
  if (playing) arriveMail(world);
  if (playing) stepAnimals(world);
  if (playing && s.task) stepTask(world, now);
  if (playing && s.plan.surprises) runSurprises(world);

  const raining = happening(s, 'downpour');
  for (const parcel of s.parcels) {
    if (parcel.delivered) continue;
    // A12: a runaway stops running once anybody has it again.
    if (parcel.runTo && (parcel.holder !== null || parcel.holder2 !== null || parcel.pet || parcel.bag || (parcel.flying && parcel.thrownBy >= 0))) parcel.runTo = undefined;
    const holder = parcel.holder !== null ? s.players[parcel.holder] : parcel.holder2 !== null ? s.players[parcel.holder2] : parcel.bag ? s.players[parcel.petOf ?? -1] : undefined;
    if (playing && parcel.condition < BROKEN_BELOW && !parcel.flying) { breakParcel(world, parcel, holder?.id ?? (parcel.pet ? parcel.petOf ?? -1 : parcel.thrownBy)); continue; }
    // A sudden downpour (M17b) cools hot parcels twice as fast.
    const rain = raining && getParcelDef(parcel.defId).traits.includes('hot') ? 2 : 1;
    // M25 A6: a heat wave warms cold parcels, a cold snap cools hot ones, faster.
    const wMul = s.plan.round?.weatherShift ?? 1;
    const traits = wMul !== 1 ? getParcelDef(parcel.defId).traits : [];
    const shift = (traits.includes('cold') && happening(s, 'heatwave')) || (traits.includes('hot') && happening(s, 'coldsnap')) ? wMul : 1;
    // Hot Potato (M18 Siri): nothing drifts while she is moving fast.
    // Hot Potato (M18 Siri): moving fast; Sprinter's capstone (M22): at full momentum.
    const potato = (holder && onBreak(s, holder)) || (holder?.perks.hotPotato && Math.hypot(holder.vel.x, holder.vel.z) > 6.5) || (holder?.perks.strideKeep && holder.stride >= 1) ? 0 : 1;
    // Thermos Flask (M19b): nothing drifts in the hands.
    const flask = holder?.perks.flask && parcel.holder === holder.id && !parcel.bag && !parcel.pet ? 0 : 1;
    // The priority pouch (M22 Ronja): nothing drifts in it.
    const pouch = parcel.bag && parcel.pouch ? 0 : 1;
    // The goat at heel (M22 Wilma's pet jobs): her parcels, in hand, satchel or on a pet, drift less.
    const keeper = holder ?? (parcel.pet ? s.players[parcel.petOf ?? -1] : undefined);
    const goat = keeper ? Math.max(0, 1 - JOB.goatDrift * jobOf(s, keeper, 'goat')) : 1;
    // M41: hot mail beside a reindeer cools slower, whoever carries it for her.
    const coat = keeper && s.pets.length && getParcelDef(parcel.defId).traits.includes('hot') ? Math.min(1, ...heelPets(s.pets, keeper.id).map((q) => getPetDef(q.kind).warms ?? 1)) : 1;
    // Ring (M23c Shepherd): what the herd carries inside its circle drifts less.
    const ring = parcel.pet && keeper && keeper.perks.formation && keeper.formation === 2 ? 1 - (1 - HERD.ringDrift) * keeper.perks.formationBoost : 1;
    // R3 Fell Valley: the deep cold speeds the drift of hot and cold parcels (Stove Warm and its kin cut how much of it they feel).
    const air = coldAt(parcel.pos.x, parcel.pos.z);
    const chill = air === 1 ? 1 : 1 + (air - 1) * (holder ? holder.perks.cold : 1);
    driftTemperature(parcel, dt, chill * (holder?.perks.hotCoals ? (Math.hypot(holder.vel.x, holder.vel.z) > 1 ? 0 : 3) : 1) * (holder ? holder.perks.drift : s.shared.includes('thermos') ? 0.5 : 1) * rain * potato * flask * pouch * goat * coat * ring * shift);
    if (parcel.flying) {
      const thrower = parcel.thrownBy >= 0 ? s.players[parcel.thrownBy] : undefined;
      if (thrower?.perks.homing) steer(parcel, now.posOf(parcel.recipientId), thrower.perks.homing, dt);
      // M24 Kite Hill: the gale carries a small parcel further off course.
      const light = world.env.lightWind && getParcelDef(parcel.defId).size === 'small' ? world.env.lightWind : 1;
      const r = stepFlight(parcel, level, dt, light === 1 ? world.env.wind : { x: world.env.wind.x * light, z: world.env.wind.z * light }, Boolean(thrower?.perks.bankShot));
      // Air Mail (M18 Kai): it reached its recipient's arms.
      if (r === 'flying' && playing && thrower?.perks.airMail && airMailFar(parcel, now.posOf(parcel.recipientId), thrower.perks.airMailMin) && airMailCaught(parcel, now.posOf(parcel.recipientId), thrower.perks.airMailReach)) {
        deliver(world, thrower, parcel, parcel.recipientId, now, 'throw');
      } else if (r === 'flying' && playing && thrower && postSlotted(level, s, thrower, parcel, now)) {
        deliver(world, thrower, parcel, parcel.recipientId, now, 'slot');
        // Postbag's rank II (M23b): a second letter in her satchel for a letterbox in reach goes in with it.
        if (parcel.delivered && thrower.perks.slotPair && parcel.from) slotPair(world, thrower, parcel.from, now);
      } else if (r === 'landed' && playing && thrower && parcel.topOff && topOffLanded(level, parcel, now)) {
        parcel.flying = false;
        deliver(world, thrower, parcel, parcel.recipientId, now, 'slot');
      } else if (r === 'landed' && playing && thrower?.perks.dropThrow && parcel.airThrow && dropThrowLanded(parcel, now.posOf(parcel.recipientId))) {
        parcel.flying = false;
        deliver(world, thrower, parcel, parcel.recipientId, now, 'drop');
        if (parcel.delivered && !thrower.grounded) refreshAir(thrower);
      } else if (r === 'landed') { parcel.down = true; landUncaught(s, parcel); }
      else if (r === 'lost') { resetParcel(parcel, THROW.lostDamage); s.events.push({ tick: s.tick, type: 'splash', parcelUid: parcel.uid }); }
    } else if (parcel.pet) {
      const pet = s.pets.find((q) => q.owner === parcel.petOf && q.slot === (parcel.petSlot ?? 0));
      if (pet) parcel.pos = { ...pet.pos };
    } else if (parcel.bag) {
      if (holder) parcel.pos = feetOf(holder);
    } else if (holder) {
      const at = carryPoint(parcel, s.players);
      if (at) parcel.pos = at;
      if (playing && getParcelDef(parcel.defId).traits.includes('alive')) wriggle(world, parcel);
    } else if (playing) {
      groundTick(world, parcel, dt);
    }
  }

  if (playing) gatherFinds(world);
  standAgain(world);
  world.physics.step(dt);
  s.tick += 1 + world.skip;
  world.skip = 0;
  advanceClock(world);
}

/**
 * Solo, and the courier is in a dialogue, or (M23) a Stamp pick or a subclass offer is open: the clock, the town and
 * the mail all wait (co-op keeps running; the chooser is on a break instead).
 */
export const dialoguePause = (s: { plan?: { round?: unknown } | null; players: readonly { active: boolean; scene: unknown; drafts?: readonly unknown[]; board?: boolean; away?: boolean }[] }): boolean => {
  const active = s.players.filter((p) => p.active);
  // M23c: the Dispatch board waits too. Play test after A7: so does a menu (settings, map, quest log, a shop), and in
  // co-op the day waits once every courier is in a dialogue or a menu.
  const held = (p: (typeof active)[number]) => p.scene !== null || Boolean(p.board) || Boolean(p.away);
  if (active.length === 1) return held(active[0]!) || (active[0]!.drafts?.length ?? 0) > 0;
  return active.length > 1 && active.every(held);
};
/**
 * M23: in a round, a courier with a pick or an offer open stands still; in co-op their chain and parcels wait for
 * them. (Free play too, since F2: a Stamp choice stops the clock.)
 */
export const onBreak = (s: { plan?: { round?: unknown } | null }, p: { drafts: readonly unknown[]; board?: boolean }): boolean => p.drafts.length > 0 || Boolean(p.board);

const CATCH_BUFFER = 0.25;

const feetOf = (p: PlayerState): Vec3 => ({ x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z });

/** Breakage, unless the courier's Butterfingers Insurance covers it. */
function damage(s: WorldState, p: PlayerState | undefined, parcel: ParcelState, amount: number): void {
  if (p) amount *= p.perks.padding;
  if (amount <= 0) return;
  if (p && p.perks.shield > p.shieldUsed) {
    p.shieldUsed++;
    s.events.push({ tick: s.tick, type: 'shielded', playerId: p.id, parcelUid: parcel.uid });
    return;
  }
  parcel.condition = Math.max(0, parcel.condition - amount);
}

function landUncaught(s: WorldState, parcel: ParcelState): void {
  parcel.flying = false;
  parcel.groundTime = 0;
  const thrower = s.players[parcel.thrownBy];
  // Soft Hands (M18 Kai): what he throws lands softly. Bruno's heave (M22) too.
  if (getParcelDef(parcel.defId).traits.includes('fragile') && !thrower?.perks.softHands && !thrower?.perks.heave) damage(s, thrower, parcel, THROW.landingDamage);
}

/** M22 Ronja: a thrown parcel going into its recipient's letterbox, thrown from within reach, while they're home. */
function postSlotted(level: Level, s: WorldState, p: PlayerState, parcel: ParcelState, now: TownNow): boolean {
  if (!p.perks.postSlot || !slotsIn(parcel.defId) || !parcel.from) return false;
  const box = letterboxOf(level, parcel.recipientId);
  if (!box || Math.hypot(parcel.pos.x - box.x, parcel.pos.y - box.y, parcel.pos.z - box.z) > LETTERBOX.reach) return false;
  if (Math.hypot(parcel.from.x - box.x, parcel.from.z - box.z) > slotReachOf(s, p) + LETTERBOX.reach) return false;
  return atHome(level, parcel.recipientId, now.posOf(parcel.recipientId));
}

/** M22 Ronja: her satchel is full (The Round; Paper Round). */
const satchelFull = (s: WorldState, p: PlayerState): boolean =>
  p.perks.satchel > 0 && s.parcels.filter((q) => !q.delivered && q.bag && !q.stack && q.petOf === p.id).length >= p.perks.satchel;
/** How far from a letterbox she can post (Letterbox Spree); Village Post adds 1 m, Paper Round (M23d) 2 m while the satchel is full. */
const slotReachOf = (s: WorldState, p: PlayerState): number =>
  p.perks.postSlot + p.perks.slotReach + (p.perks.paperRound && satchelFull(s, p) ? PAPER_ROUND.reach : 0);
/** M23d Paper Round: post-slot reach and the street-run tip while the satchel is full. */
export const PAPER_ROUND = { reach: 2, tip: 0.25 };

/** M23b Postbag's rank II: the first letter in her satchel whose recipient is home, letterbox in reach, is delivered too. */
function slotPair(world: World, p: PlayerState, from: Vec3, now: TownNow): void {
  const q = world.state.parcels.find((x) => !x.delivered && !x.letter && x.bag && !x.stack && !x.pet && x.petOf === p.id && slotsIn(x.defId)
    && (() => { const box = letterboxOf(world.level, x.recipientId); return Boolean(box) && Math.hypot(from.x - box!.x, from.z - box!.z) <= slotReachOf(world.state, p) + LETTERBOX.reach; })()
    && atHome(world.level, x.recipientId, now.posOf(x.recipientId)));
  if (!q) return;
  q.bag = false; q.pouch = false; q.petOf = -1;
  deliver(world, p, q, q.recipientId, now, 'slot');
}

/** M22 Bruno's Top Off: the stack's top landed by its recipient's letterbox while they're home. */
export const TOP_OFF_REACH = 1.5;
function topOffLanded(level: Level, parcel: ParcelState, now: TownNow): boolean {
  const box = letterboxOf(level, parcel.recipientId);
  if (!box || Math.hypot(parcel.pos.x - box.x, parcel.pos.z - box.z) > TOP_OFF_REACH) return false;
  return atHome(level, parcel.recipientId, now.posOf(parcel.recipientId));
}

/** M22 Siri: a drop-off made in the air gives back the gale dash and the double jump, to keep going roof to roof. */
function refreshAir(p: PlayerState): void { p.dashUsed = false; p.airJumpUsed = false; p.airJumpCount = 0; }

/** M22 Siri: a parcel thrown from the air that came down at its recipient's feet. */
export const DROP_THROW = { reach: 1.5, drop: 1.5, aim: 8, speed: 12 } as const;
function dropThrowLanded(parcel: ParcelState, at: Vec3): boolean {
  return Math.hypot(parcel.pos.x - at.x, parcel.pos.z - at.z) <= DROP_THROW.reach && (parcel.from?.y ?? 0) - CAPSULE_CENTER_Y - at.y >= DROP_THROW.drop;
}

/** Where a recipient's arms are, for Air Mail aim (their chest, standing still). */
const chestOf = (at: Vec3): Vec3 => ({ x: at.x, y: at.y + CAPSULE_CENTER_Y + 0.3, z: at.z });

/**
 * Where a throw goes (shared by the sim and the renderer's aim arc, M18): the aim helps toward teammates and, with
 * Air Mail, toward the parcel's recipient; Bruno's throws are cut short at his cap.
 */
export function throwVelocity(
  p: { id: number; pos: Vec3; facing: number; throwCharge: number; perks: Pick<Perks, 'throwRange' | 'throwCap' | 'airMail' | 'dropThrow'> },
  mates: readonly { id: number; pos: Vec3; vel: Vec3 }[], recipient: Vec3 | null, rangeMul = 1, airborne = false,
): Vec3 {
  // M22 Siri: from the air, a throw at a recipient below goes down at their feet, not up in an arc.
  if (p.perks.dropThrow && airborne && recipient) {
    const dx = recipient.x - p.pos.x, dz = recipient.z - p.pos.z, h = Math.hypot(dx, dz), dy = recipient.y - (p.pos.y + 0.1);
    if (dy < -DROP_THROW.drop && h <= DROP_THROW.aim) {
      const len = Math.hypot(dx, dy, dz) || 1;
      return { x: (dx / len) * DROP_THROW.speed, y: (dy / len) * DROP_THROW.speed, z: (dz / len) * DROP_THROW.speed };
    }
  }
  const others = mates.filter((q) => q.id !== p.id).map((q) => ({ id: q.id, pos: q.pos, vel: q.vel }));
  // `recipient`: where the aim helps toward (Air Mail: their arms; M22 Ronja: the letterbox, already at its height).
  if (recipient) others.push({ id: -1, pos: p.perks.airMail ? chestOf(recipient) : recipient, vel: { x: 0, y: 0, z: 0 } });
  const v = aimThrow(p, p.throwCharge, others, p.perks.throwRange * rangeMul);
  if (p.perks.throwCap > 0) {
    // Range from about hand height (1.2 m above the landing): find the speed scale that lands at the cap.
    const g = THROW.gravity, h = Math.hypot(v.x, v.z);
    const range = (k: number) => (k * h * (k * v.y + Math.sqrt(Math.max(0, k * k * v.y * v.y + 2 * g * 1.2)))) / g;
    if (range(1) > p.perks.throwCap) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (range(m) > p.perks.throwCap) hi = m; else lo = m; }
      v.x *= lo; v.y *= lo; v.z *= lo;
    }
  }
  return v;
}

function throwParcel(world: World, p: PlayerState, parcel: ParcelState, now: TownNow, lob?: Vec3, perfect = false): void {
  const s = world.state;
  // Steady Aim (M22 Kai): a full charge from standing still goes further.
  const still = p.grounded && Math.hypot(p.vel.x, p.vel.z) < 0.5 && p.throwCharge >= 1 ? 1 + p.perks.steadyAim : 1;
  const start = { x: p.pos.x + Math.sin(p.facing) * 0.6, y: p.pos.y + 0.1, z: p.pos.z + Math.cos(p.facing) * 0.6 };
  // Juggle (M23a): a solved lob into the recipient's arms.
  const v = lob ? lobTo(start, chestOf(lob)) : throwVelocity(p, aimTargets(s, p), throwAim(world.level, p.perks, parcel, now, !p.grounded), (throwRule(parcel.defId, p.perks)?.range ?? 1) * still, !p.grounded);
  p.lastThrow = s.tick;
  parcel.banked = false;
  parcel.perfect = perfect;
  parcel.holder = null;
  parcel.flying = true;
  parcel.vel = v;
  parcel.thrownBy = p.id;
  parcel.thrownTick = s.tick;
  parcel.pos = start;
  parcel.from = { ...parcel.pos };
  parcel.airThrow = !p.grounded;
  parcel.pass = false;
  s.events.push({ tick: s.tick, type: 'throw', playerId: p.id, parcelUid: parcel.uid });
}

/**
 * Kai's Pass. `tap`: Throw held no longer than this (s); `speed`: he must be running (m/s); `near`, `cone`: a recipient this
 * close ahead gets a plain throw instead. The lob goes `ahead` m/s faster than he runs and `up` m/s up. Caught in the air
 * within `reach` m it sends him up at `bounce` m/s, `gain` m/s faster, once per air time.
 */
export const PASS = { tap: 0.35, speed: 3, near: 10, cone: 0.7, ahead: 1, up: 10, reach: 1.8, high: 1.6, low: 0.6, bounce: 9.5, gain: 1 } as const;

function passing(p: PlayerState, parcel: ParcelState, now: TownNow): boolean {
  if ((p.tapFor ?? 0) > PASS.tap || Math.hypot(p.vel.x, p.vel.z) < PASS.speed || isDuo(parcel.defId) || parcel.stack) return false;
  const at = now.posOf(parcel.recipientId), dx = at.x - p.pos.x, dz = at.z - p.pos.z, d = Math.hypot(dx, dz);
  return d > PASS.near || (dx * Math.sin(p.facing) + dz * Math.cos(p.facing)) / (d || 1) < PASS.cone;
}

function passAhead(s: WorldState, p: PlayerState, parcel: ParcelState): void {
  const v = Math.hypot(p.vel.x, p.vel.z), x = p.vel.x / v, z = p.vel.z / v;
  parcel.holder = null;
  parcel.flying = true;
  parcel.pass = true;
  parcel.banked = false; parcel.perfect = false; parcel.airThrow = false; parcel.zonePerfect = false;
  parcel.vel = { x: x * (v + PASS.ahead), y: PASS.up, z: z * (v + PASS.ahead) };
  parcel.thrownBy = p.id;
  parcel.thrownTick = s.tick;
  parcel.pos = { x: p.pos.x + x * 0.6, y: p.pos.y + 0.1, z: p.pos.z + z * 0.6 };
  parcel.from = { ...parcel.pos };
  s.events.push({ tick: s.tick, type: 'throw', playerId: p.id, parcelUid: parcel.uid });
}

/** He takes his own Pass out of the air by reaching it: from a jump it throws him up again, on the ground it just lands in his hands. */
function catchPass(s: WorldState, p: PlayerState): void {
  if (heldParcel(s.parcels, p.id)) return;
  const q = s.parcels.find((x) => x.flying && x.pass && x.thrownBy === p.id && s.tick - x.thrownTick >= THROW.selfCatchDelay
    && Math.hypot(x.pos.x - p.pos.x, x.pos.z - p.pos.z) <= PASS.reach && Math.abs(x.pos.y - p.pos.y) <= PASS.high);
  if (!q || (p.grounded && (q.vel.y > 0 || q.pos.y > p.pos.y + PASS.low))) return;
  q.flying = false; q.pass = false; q.vel = { x: 0, y: 0, z: 0 }; q.holder = p.id; q.groundTime = 0;
  p.interactBuf = 0;
  if (!p.grounded && !p.passUsed && p.mode !== 'mantling' && p.mode !== 'hooking') {
    const v = Math.hypot(p.vel.x, p.vel.z), k = v > 1 ? Math.max(1, Math.min(KEEP.top, v + PASS.gain) / v) : 1;
    p.passUsed = true; p.jumped = true; p.hop = false; p.leap = false; p.diving = false;
    p.vel = { x: p.vel.x * k, y: PASS.bounce, z: p.vel.z * k };
    p.airJumpUsed = false; p.airJumpCount = 0;
    p.did?.push('pass');
  }
  s.events.push({ tick: s.tick, type: 'catch', playerId: p.id, parcelUid: q.uid, pass: true });
}

/**
 * Fragile mail on the courier (hands, stack, satchel) and a landing: from a jump, anything harder than a hop cracks it;
 * from a plain step down only a hard one does, and then not the satchel. The crack waits a moment, and a skip saves it.
 */
export const SOFT = { hop: 7 } as const;
function softLanding(s: WorldState, p: PlayerState, dt: number): void {
  if (p.crackIn !== undefined) {
    if (p.did?.includes('skip')) { delete p.crackIn; delete p.crackAt; }
    else if ((p.crackIn -= dt) <= 0) {
      const at = p.crackAt!;
      let cracked = false;
      delete p.crackIn; delete p.crackAt;
      for (const q of s.parcels) {
        if (q.delivered || q.cart || q.pet || !getParcelDef(q.defId).traits.includes('fragile')) continue;
        if (q.holder !== p.id && q.holder2 !== p.id && !(q.bag && q.petOf === p.id && (q.stack || at < 0))) continue;
        damage(s, p, q, Math.max(PARCEL.damageBase, landingDamage(q.defId, Math.abs(at)), Math.abs(at) > PARCEL.hardLandingSpeed ? p.perks.hardLanding : 0));
        cracked = true;
      }
      if (cracked) s.events.push({ tick: s.tick, type: 'crack', playerId: p.id });
    }
  }
  if (p.landed <= 0 || p.perks.sturdy) return;
  // M41: a puffin at heel softens a jump's landing (not a real fall).
  const jump = Boolean(p.jumped) && !p.perks.fragileAir && p.landed > SOFT.hop && !heelPets(s.pets, p.id).some((q) => getPetDef(q.kind).softens);
  // Below zero marks a jump's landing, which reaches the satchel too.
  if (jump || p.landed > PARCEL.hardLandingSpeed) { p.crackIn = SKIP.within + 1e-6; p.crackAt = jump ? -p.landed : p.landed; }
}

/** M23a Sharpshooter's Aim: run faster than this (m/s) on the ground and you can't throw; stand slower to aim. */
/** M25 A14: mail waiting this long turns grumpy: tips ×, and a rescue pays coins. */
export const GRUMPY = { tip: 0.6, coins: 8 } as const;
/** Has this parcel waited long enough to be grumpy (A14)? Not once handed over; not at all without the rule. */
export const isGrumpy = (s: { tick: number; plan: { round?: { grumpy?: number } | undefined } }, parcel: { since?: number; delivered: boolean }): boolean => {
  const secs = s.plan.round?.grumpy;
  return Boolean(secs) && !parcel.delivered && s.tick - (parcel.since ?? 0) >= secs! * TICK_RATE;
};
/** M25 A11: running faster than this many times the walking pace shakes a fragile parcel on bumpy ground. */
export const BUMPY_SPEED = 1.15;
/** R2 spray: condition lost a second by a fragile parcel held in the Skerries' open air, on gale and fog days. */
export const SPRAY = { rate: 0.02, weather: ['gale', 'fog'] as readonly string[] };
export const AIM = { run: 1, still: 0.5, hold: 0.3, period: 0.8, perfect: 0.9 } as const;
/** The Aim pulse, `ticks` after Aim began: it rises to full and falls back once every `AIM.period` seconds. */
export const aimPulse = (ticks: number): number => {
  const phase = ((ticks / TICK_RATE) / AIM.period) % 1;
  return 1 - Math.abs(2 * phase - 1);
};

/** M23a Strongarm's Juggle: how far and how wide (half-angle) the automatic pick looks; a lob's flight time. */
export const JUGGLE = { range: 6, cone: Math.PI / 3, flight: 0.4, perMetre: 0.05 } as const;
/** M23a Strongarm: Air Mail within this many seconds of the last keeps a streak; the tip it adds per throw, and the most. */
export const STREAK = { secs: 2, tip: 0.1, max: 0.5, heal: 5 } as const;

/**
 * The juggled parcel Throw would send (M23a Strongarm): of those in his hands and on his juggle whose recipient stands
 * within 6 m and in front of him (No-look Pass: anywhere around), the one nearest where he faces; nearer breaks a tie.
 * `at`: the recipient's feet.
 */
export function jugglePick<P extends { uid: number; defId: string; recipientId: string; delivered: boolean; flying: boolean; cart?: boolean; holder: number | null; holder2: number | null; bag?: boolean; stack?: boolean; petOf?: number }>(
  s: { parcels: readonly P[] }, p: { id: number; pos: Vec3; facing: number; perks: Pick<Perks, 'noLook' | 'heavyThrow' | 'heave' | 'shotPut' | 'heaveHo'> }, posOf: (id: string) => Vec3,
): { parcel: P; at: Vec3 } | undefined {
  const fx = Math.sin(p.facing), fz = Math.cos(p.facing), feet = p.pos.y - CAPSULE_CENTER_Y;
  let best: { parcel: P; at: Vec3 } | undefined, bestScore = Infinity;
  for (const q of s.parcels) {
    if (q.delivered || q.flying || q.cart || q.holder2 !== null) continue;
    const mine = (q.holder === p.id && !q.bag) || (q.stack && q.petOf === p.id);
    if (!mine || !throwRule(q.defId, p.perks)) continue;
    const at = posOf(q.recipientId);
    const dx = at.x - p.pos.x, dz = at.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > JUGGLE.range || d < 0.5 || Math.abs(at.y - feet) > 3) continue;
    const angle = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
    if (!p.perks.noLook && angle > JUGGLE.cone) continue;
    const score = angle + d * 0.01;
    if (score < bestScore) { best = { parcel: q, at }; bestScore = score; }
  }
  return best;
}

/** A lob from `from` that passes through `to` (semi-implicit Euler, as `stepFlight` flies it). */
export function lobTo(from: Vec3, to: Vec3): Vec3 {
  const dx = to.x - from.x, dz = to.z - from.z, dy = to.y - from.y;
  const t = JUGGLE.flight + Math.hypot(dx, dz) * JUGGLE.perMetre;
  const dt = 1 / TICK_RATE;
  return { x: dx / t, y: (dy + 0.5 * THROW.gravity * t * (t + dt)) / t, z: dz / t };
}

/** Curveball and Homing Mail (M18 Kai): turn a flying parcel's course toward its recipient, `rate` radians a second. */
function steer(parcel: ParcelState, at: Vec3, rate: number, dt: number): void {
  const dx = at.x - parcel.pos.x, dz = at.z - parcel.pos.z;
  const d = Math.hypot(dx, dz), sp = Math.hypot(parcel.vel.x, parcel.vel.z);
  if (d < 0.5 || d > 30 || sp < 0.1) return;
  const want = Math.atan2(dx, dz), have = Math.atan2(parcel.vel.x, parcel.vel.z);
  let turn = Math.atan2(Math.sin(want - have), Math.cos(want - have));
  turn = Math.max(-rate * dt, Math.min(rate * dt, turn));
  const a = have + turn;
  parcel.vel.x = Math.sin(a) * sp;
  parcel.vel.z = Math.cos(a) * sp;
}

/** How close (horizontally) a flying parcel must come to its recipient for Air Mail, and the band of heights. */
export const AIR_MAIL = { reach: 1.6, low: -0.2, high: 2.6 } as const;

/** Has a flying parcel come into its recipient's arms? (`at`: their feet.) */
/** Sharpshooter (M22 Kai): a throw from closer than `min` metres isn't Air Mail. */
export const airMailFar = (parcel: { from?: Vec3 | null }, at: Vec3, min: number): boolean =>
  !min || !parcel.from || Math.hypot(parcel.from.x - at.x, parcel.from.z - at.z) >= min;
export const airMailCaught = (parcel: { pos: Vec3 }, at: Vec3, reach = 1): boolean => {
  const dy = parcel.pos.y - at.y;
  return Math.hypot(parcel.pos.x - at.x, parcel.pos.z - at.z) <= AIR_MAIL.reach * reach && dy >= AIR_MAIL.low && dy <= AIR_MAIL.high;
};

/**
 * M22: whether this courier can throw this parcel, and how: light parcels as ever; Kai's heavy one-person parcels a
 * short way (`heavyThrow` of the range, charging half as fast); Bruno's heave takes heavy ones too (his 3 m cap).
 * Two-person parcels are never thrown.
 */
export function throwRule(defId: string, k: Pick<Perks, 'heavyThrow' | 'heave'> & Partial<Pick<Perks, 'shotPut' | 'heaveHo'>>): { range: number; charge: number } | null {
  if (isThrowable(defId)) return { range: 1, charge: 1 };
  // Heave-Ho (M22 Kai): a two-person parcel, alone, the short way a heavy one goes.
  if (isDuo(defId)) return k.heaveHo && k.heavyThrow > 0 ? { range: k.heavyThrow, charge: 0.5 } : null;
  if (k.heave > 0) return { range: 1, charge: 1 };
  // Shot Put (M22 Kai): heavy throws go further and charge at the normal speed.
  if (k.heavyThrow > 0) return k.shotPut ? { range: k.heavyThrow * (1 + k.shotPut), charge: 1 } : { range: k.heavyThrow, charge: 0.5 };
  return null;
}
/** M22 Kai: Rapid Fire's gap between Air Mail. Juggler's time and Crow's Nest's height are perks (`juggleSecs`, `crowsNestMin`) since M23d. */
/** M25: what Kai's Air Mail and Siri's drop-off tip over an ordinary hand-over (their trips cost more than a walk). */
/** M25: and the Warmth an Air Mail delivery or a drop-off adds (the delivery rate, not the pay, is what holds Kai and Siri back). */
export const SIGNATURE_WARMTH = { airMail: 2, airDrop: 3 } as const;
export const SIGNATURE_TIP = { airMail: 1.5, airDrop: 1.5 } as const;
export const RAPID = { secs: 4, max: 0.5 };
/** M22 Ronja: Second Wind holds a chain this many seconds past its time. */
export const SECOND_WIND = 4;

/** M22 Ronja: a letterbox beside each townsperson's home spot, at the height a letter goes in. */
export function letterboxOf(level: Level, npcId: string): Vec3 | null {
  const n = level.npcs.find((q) => q.id === npcId);
  if (!n) return null;
  const yaw = n.yaw ?? 0;
  // A step to their right as they face out of the door, at chest height.
  return { x: n.pos[0] + Math.cos(yaw) * LETTERBOX.side, y: n.pos[1] + LETTERBOX.height, z: n.pos[2] - Math.sin(yaw) * LETTERBOX.side };
}
export const LETTERBOX = { side: 1.1, height: 1.0, reach: 0.7, home: 6 } as const;

/** Is this townsperson at home (near their home spot) now? Post slots only reach people who are in. */
export const atHome = (level: Level, npcId: string, at: Vec3): boolean => {
  const n = level.npcs.find((q) => q.id === npcId);
  return Boolean(n) && Math.hypot(at.x - n!.pos[0], at.z - n!.pos[2]) <= LETTERBOX.home;
};

/** Can this parcel go through a letterbox (M22 Ronja)? Small mail that isn't alive. */
export const slotsIn = (defId: string): boolean => { const d = getParcelDef(defId); return d.size === 'small' && !d.traits.includes('alive'); };

/** Where a throw's aim helps toward: Kai the recipient, Ronja their letterbox (if they're home and it fits), Siri in the air their feet. */
export function throwAim(
  level: Level, k: Pick<Perks, 'airMail' | 'postSlot' | 'dropThrow'>, parcel: { defId: string; recipientId: string }, now: { posOf(id: string): Vec3 }, airborne = false,
): Vec3 | null {
  if (k.airMail) return now.posOf(parcel.recipientId);
  if (k.dropThrow && airborne) return now.posOf(parcel.recipientId);
  if (k.postSlot && slotsIn(parcel.defId) && atHome(level, parcel.recipientId, now.posOf(parcel.recipientId))) return letterboxOf(level, parcel.recipientId);
  return null;
}

/** Who a throw can be aimed at: teammates, and (M22 Wilma, Fetch!) the courier's own pets at heel with room. */
function aimTargets(s: WorldState, p: PlayerState): { id: number; pos: Vec3; vel: Vec3 }[] {
  const out = s.players.filter((q) => q.active).map((q) => ({ id: q.id, pos: q.pos, vel: q.vel }));
  if (p.perks.fetchThrow) {
    for (const pet of s.pets) if (pet.owner === p.id && (pet.errand ?? -1) === -1) out.push({ id: 100 + pet.slot, pos: { ...pet.pos, y: pet.pos.y + 0.5 }, vel: pet.vel });
  }
  return out;
}

/** What this courier's rules add to `findInteraction` (M18). */
const courierOpts = (s: WorldState, p: PlayerState) => {
  const o = courierOptsFor(p.perks, s, p.id, p.grounded);
  // The seal at heel (M22 Wilma's pet jobs) takes the weight: heavy parcels in her own hands.
  if (o.noHeavy && jobOf(s, p, 'seal')) delete o.noHeavy;
  return o;
};

/** A courier's own ways of picking up and handing over (M18), for the sim and the UI's prompts alike. */
export function courierOptsFor(
  k: Perks, s: { parcels: readonly { delivered: boolean; stack?: boolean; petOf?: number }[]; plan?: { story?: unknown } | null }, id: number, grounded: boolean,
): Partial<import('./parcels').InteractOpts> {
  return {
    ...(k.stack > 0 ? { stackRoom: Math.max(0, Math.round(k.stack) - stackedBy(s, id)) } : {}),
    ...(k.juggle ? { juggle: true } : {}), ...(k.duoSolo ? { duoSolo: true } : {}), ...(k.noCart ? { noCart: true } : {}), ...(k.noHeavy ? { noHeavy: true } : {}),
    ...(k.airDrop ? { airDrop: true, airborne: !grounded } : {}), ...(k.hotStash ? { hotStash: true } : {}), ...(s.plan?.story ? { handFar: true } : {}),
  };
}

/** Handing over while in the air is a drop-off (M18 Siri). */
const dropVia = (p: PlayerState, parcel: ParcelState): 'drop' | undefined =>
  p.perks.airDrop && !p.grounded && parcel.holder === p.id ? 'drop' : undefined;

/** Within Dumbwaiter's reach of a courier: close by and at about his level. */
const inReach = (at: Vec3 | undefined, pos: Vec3, reach = DUMBWAITER_REACH): boolean => Boolean(at) && Math.hypot(at!.x - pos.x, at!.z - pos.z) <= reach && Math.abs(at!.y - (pos.y - CAPSULE_CENTER_Y)) < 1.5;
/** M23c Bulldozer: a Ram ends "at the door" this close to the recipient. */
const RAM_DOOR = 2.5, MOVING_DAY_DOOR = 4;

/** M31: a climb onto a ledge jolts a stack like a landing at this speed (m/s). */
export const CLIMB_JOLT = 6;
/** M31 Swoop: how near (across, and in height) a dash must pass the recipient. */
export const SWOOP = { reach: 1.8, height: 1.5 } as const;
/** What jolts a stack this tick: a landing's speed, or a climb's end (M31). */
const jolt = (p: PlayerState): number => (p.landed > 0 ? p.landed : p.mantled ? CLIMB_JOLT : 0);
/** Bruno's tall stack (M22): from this many parcels on top of the one in hand, it sways. */
export const SWAY = { from: 4, turn: 3, perTurn: 0.12, perLanding: 0.08, decay: 0.5 } as const;
/** M23d Penthouse: the stack height that earns its star. */
export const PENTHOUSE = 8;
/**
 * M23c Tower's Balance: steady under a third of full sway, red past two thirds; easing off (the stick under `easy`)
 * steadies it `against`x faster; the brace (s; its cooldown is the `braceCd` perk since M23d); the tip per parcel left
 * on a steady stack; +1 star from a steady stack this tall.
 */
export const BALANCE = { steady: 1 / 3, red: 2 / 3, easy: 0.6, against: 3, brace: 0.5, tip: 0.05, starFrom: 6 } as const;
/** Barge (M22 Bruno): walking this fast (m/s), turning this little (rad/s), builds the charge; slower than this after full is a hit. */
export const BARGE = { speed: 4, turn: 1.2, hit: 1.2 } as const;

/** Tower's height (M23c): the stack and what is in his hands. */
export const towerHeight = (s: WorldState, id: number): number => stackedBy(s, id) + (s.parcels.some((q) => !q.delivered && q.holder === id && !q.stack) ? 1 : 0);
/** Tower's tip (M23c): the parcels left on the stack, heavy and large ones twice with Crate Stacker. */
function towerTip(s: WorldState, p: PlayerState, parcel: ParcelState): number {
  return s.parcels.filter((q) => !q.delivered && q !== parcel && q.stack && q.petOf === p.id)
    .reduce((n, q) => { const d = getParcelDef(q.defId); return n + (p.perks.crateStacker && (d.size === 'large' || d.traits.includes('heavy')) ? 2 : 1); }, 0);
}

/** The parcel on top of a courier's stack: the last one put there. */
export const topOfStack = (s: WorldState, id: number): ParcelState | undefined =>
  s.parcels.filter((q) => !q.delivered && q.stack && q.petOf === id).sort((a, b) => (a.takenAt ?? a.uid) - (b.takenAt ?? b.uid)).at(-1);

/** The top parcel slides off the stack to the ground at the courier's feet (sway, or a hit at full charge). */
function slideOff(s: WorldState, p: PlayerState, q: ParcelState): void {
  q.bag = false; q.stack = false; q.petOf = -1;
  q.pos = { x: p.pos.x + Math.sin(p.facing) * 0.8, y: p.pos.y, z: p.pos.z + Math.cos(p.facing) * 0.8 };
  q.groundTime = 0;
  if (!p.perks.steady) damage(s, p, q, landingDamage(q.defId, PARCEL.hardLandingSpeed + 4));
  s.events.push({ tick: s.tick, type: 'scatter', playerId: p.id, count: 1 });
}

/** The evening at home: walk over a route find to pick it up. */
function gatherFinds(world: World): void {
  const s = world.state;
  const finds = s.plan.finds;
  if (!finds?.length) return;
  for (const f of finds) {
    if (s.found[f.id] !== undefined) continue;
    const p = s.players.find((q) => q.active && Math.hypot(q.pos.x - f.pos[0], q.pos.z - f.pos[2]) <= FIND_REACH && Math.abs(q.pos.y - f.pos[1]) <= 2.6);
    if (!p) continue;
    s.found[f.id] = p.id;
    s.bag.push({ playerId: p.id, kind: f.kind, why: 'find' });
    s.events.push({ tick: s.tick, type: 'gather', playerId: p.id, kind: f.kind, why: 'find' });
  }
}

/** The evening at home: a bonded pet walks a little faster. */
const bondMul = (s: WorldState, pet: PetState): number => bondSpeed(s.plan.pets.find((x) => x.owner === pet.owner && x.kind === pet.kind)?.bond ?? 0);

/** M22: a broken crate stack, stall or barrier stands again after this long (unless Clear the Way); how soon after it Wrecking Ball's Warmth counts. */
export const SMASH = { secs: 20, warmSecs: 10, warmth: 2, reach: 0.45 } as const;

/** The boxes Bruno can break today (town props plus the day's event ones). */
export const breakables = (level: Level): Box[] => level.boxes.filter((b) => b.breakable);

/** The breakable box just ahead of him (`reach` m on), if it still stands. `wide`: rolling, his shoulders count too. Guests predict with it. */
export function smashAhead(list: readonly Box[], isBroken: (id: string) => boolean, p: { pos: Vec3; facing: number }, wide = false, fences = false, reach: number = SMASH.reach): Box | undefined {
  const r = CAPSULE_RADIUS + reach, w = wide ? CAPSULE_RADIUS : 0;
  const ax = p.pos.x + Math.sin(p.facing) * r, az = p.pos.z + Math.cos(p.facing) * r, feet = p.pos.y - CAPSULE_CENTER_Y;
  return list.find((b) => !isBroken(b.breakable!) && (fences || !ramOnly(b.breakable!))
    && Math.abs(ax - b.pos[0]) <= b.size[0] / 2 + w && Math.abs(az - b.pos[2]) <= b.size[2] / 2 + w
    && feet <= b.pos[1] + b.size[1] / 2 - 0.2 && p.pos.y + CAPSULE_CENTER_Y >= b.pos[1] - b.size[1] / 2);
}

/** M22 Bruno at full charge, or rolling: break the breakable box just ahead of him. */
function smash(world: World, p: PlayerState, ram: boolean, rolling: boolean): void {
  const s = world.state;
  // Fences and hedges: only Juggernaut's Ram (M23c).
  const b = smashAhead(breakables(world.level), (id) => s.broken[id] !== undefined, p, rolling, ram && p.perks.juggernaut > 0);
  if (b) {
    const id = b.breakable!;
    s.broken[id] = p.perks.clearTheWay ? -1 : s.tick + SMASH.secs * TICK_RATE;
    world.physics.setBroken(id, true);
    p.smashedAt = s.tick;
    s.events.push({ tick: s.tick, type: 'smash', playerId: p.id, id, pos: { x: b.pos[0], y: b.pos[1], z: b.pos[2] } });
    // Road Works (M23c): what a Ram breaks leaves a speed strip behind.
    if (ram && p.perks.roadWorks) (s.strips = (s.strips ?? []).filter((q) => s.tick < q.until)).push({ x: b.pos[0], y: b.pos[1] - b.size[1] / 2, z: b.pos[2], until: s.tick + RAM.strip * TICK_RATE });
    // Bulldozer's cost: every hit at full charge knocks the top parcel loose.
    const top = p.perks.bargeKnock && (ram || p.charge >= 1) ? topOfStack(s, p.id) : undefined;
    if (top) slideOff(s, p, top);
  }
}

/**
 * M23c Bulldozer's Ram: `time` s straight ahead over the Ram's reach; Road Works' strips last `strip` s, `stripR` m
 * round, walking `stripWalk`x as fast.
 */
export const RAM = { time: 0.5, strip: 30, stripR: 2, stripWalk: 1.2 } as const;

/** Road Works' strips still down. */
export const liveStrips = (s: WorldState): { x: number; y: number; z: number }[] => (s.strips ?? []).filter((q) => s.tick < q.until).map((q) => ({ x: q.x, y: q.y, z: q.z }));

/** Send at full charge: the Ram. Without full charge it does nothing. */
function startRam(s: WorldState, p: PlayerState): void {
  if (p.ram > 0 || p.charge < 1 || !p.grounded) return;
  p.ram = RAM.time;
  p.charge = 0;
  s.events.push({ tick: s.tick, type: 'ram', playerId: p.id });
}

/** The Ram's end: Bulldozer's rank III hands over what he holds if it stopped at its recipient's door. */
function endRam(world: World, p: PlayerState, now: TownNow): void {
  const s = world.state;
  p.charge = 0;
  if ((!p.perks.ramDeliver && !p.perks.movingDay) || p.scene) return;
  const held = s.parcels.find((q) => !q.delivered && q.holder === p.id && !q.stack && !q.cart && s.plan.parcels[q.uid]);
  if (!held) return;
  // Moving Day (M23d Bulldozer combo): large and two-person parcels from further, even without rank III.
  const big = getParcelDef(held.defId).size === 'large' || getParcelDef(held.defId).size === 'duo';
  if (!p.perks.ramDeliver && !big) return;
  if (!inReach(now.posOf(held.recipientId), p.pos, big && p.perks.movingDay ? MOVING_DAY_DOOR : RAM_DOOR)) return;
  p.rammed = true;
  deliver(world, p, held, held.recipientId, now, 'pass');
  p.rammed = false;
}

/** Broken things stand again when their time is up and nobody is inside them. */
function standAgain(world: World): void {
  const s = world.state;
  for (const [id, at] of Object.entries(s.broken)) {
    if (at < 0 || s.tick < at) continue;
    const b = world.level.boxes.find((q) => q.breakable === id);
    const blocked = b && s.players.some((q) => Math.abs(q.pos.x - b.pos[0]) < b.size[0] / 2 + CAPSULE_RADIUS && Math.abs(q.pos.z - b.pos[2]) < b.size[2] / 2 + CAPSULE_RADIUS
      && q.pos.y - CAPSULE_CENTER_Y < b.pos[1] + b.size[1] / 2);
    if (blocked) continue;
    delete s.broken[id];
    world.physics.setBroken(id, false);
  }
}

/** M22 Bruno: the barge charge and the tall stack's sway, from how he moved this tick. */
function bargeAndSway(world: World, p: PlayerState, raw: InputFrame, dt: number, charged: boolean): void {
  const s = world.state, k = p.perks;
  const dTurn = Math.atan2(Math.sin(p.facing - p.lastFacing), Math.cos(p.facing - p.lastFacing)) / dt, turn = Math.abs(dTurn);
  p.lastFacing = p.facing;
  const speed = Math.hypot(p.vel.x, p.vel.z);
  if (k.bargeTime > 0 && p.ram <= 0) {
    const pushing = Math.hypot(raw.moveX, raw.moveZ) > 0.5;
    // A hit: full charge, still pushing on, stopped by something solid.
    if (charged && pushing && speed < BARGE.hit && p.grounded) {
      p.charge = 0;
      const top = k.bargeKnock ? topOfStack(s, p.id) : undefined;
      if (top) slideOff(s, p, top);
    } else if (p.grounded && speed >= BARGE.speed && turn <= BARGE.turn) p.charge = Math.min(1, p.charge + dt / k.bargeTime);
    else if (!charged || !pushing || turn > BARGE.turn) p.charge = 0;
  }
  const stacked = stackedBy(s, p.id);
  if (k.balance && k.sway > 0 && stacked >= SWAY.from) balanceSway(world, p, raw, dt, stacked, dTurn);
  else if (k.balance) { p.sway = Math.sign(p.sway) * Math.max(0, Math.abs(p.sway) - SWAY.decay * dt); p.swayRed = false; }
  else if (k.sway > 0 && stacked >= SWAY.from) {
    const tall = stacked - SWAY.from + 1;
    p.sway += (Math.max(0, turn - SWAY.turn) * SWAY.perTurn * dt + jolt(p) * SWAY.perLanding) * tall * k.sway;
    p.sway = Math.max(0, p.sway - SWAY.decay * dt);
    if (p.sway >= 1) { const top = topOfStack(s, p.id); if (top) slideOff(s, p, top); p.sway = 0.4; }
  } else p.sway = Math.max(0, p.sway - SWAY.decay * dt);
}

/**
 * M23c Tower's Balance: the sway has a side. A turn throws the stack to the outside and a landing to a random side,
 * so a turn into the lean catches it and a turn away throws it further. Easing off (a gentle walk, or standing)
 * steadies it 3x faster. A brace stops it dead.
 */
function balanceSway(world: World, p: PlayerState, raw: InputFrame, dt: number, stacked: number, dTurn: number): void {
  const s = world.state, k = p.perks;
  const tall = stacked - SWAY.from + 1;
  // Turning left (facing up) throws the stack out to his right (+).
  let push = Math.sign(dTurn) * Math.max(0, Math.abs(dTurn) - SWAY.turn) * SWAY.perTurn * dt;
  if (jolt(p) > 0) {
    const side = mulberry32(hashSeed(s.plan.seed, 0xba1a, s.tick * 8 + p.id))() < 0.5 ? -1 : 1;
    push += side * jolt(p) * SWAY.perLanding * (k.lowCentre ? 0.5 : 1);
  }
  p.sway += push * tall * k.sway;
  const lean = Math.sign(p.sway);
  const easy = Math.hypot(raw.moveX, raw.moveZ) < BALANCE.easy;
  const decay = SWAY.decay * (easy ? BALANCE.against : 1) * dt;
  p.sway = Math.abs(p.sway) <= decay ? 0 : p.sway - lean * decay;
  if (braced(s, p)) p.sway = 0;
  const mag = Math.abs(p.sway);
  if (mag >= BALANCE.red) p.swayRed = true;
  // Leaning Tower (M23c): saved from red back to green, the next delivery warms.
  else if (mag < BALANCE.steady && p.swayRed) { p.swayRed = false; if (k.leaningTower) p.leanWarm = true; }
  if (mag >= 1) { const top = topOfStack(s, p.id); if (top) slideOff(s, p, top); p.sway = 0.4 * Math.sign(p.sway); p.swayRed = false; }
}

/** M23c Tower: Send braces him; he stops dead for half a second and the sway goes to nothing. */
function brace(s: WorldState, p: PlayerState): void {
  if (p.braceAt >= 0 && s.tick - p.braceAt < p.perks.braceCd * TICK_RATE) return;
  p.braceAt = s.tick;
  p.sway = 0;
  s.events.push({ tick: s.tick, type: 'brace', playerId: p.id });
}
/** Whether Tower is braced this tick (he doesn't move). */
export const braced = (s: { tick: number }, p: { braceAt?: number }): boolean => (p.braceAt ?? -1) >= 0 && s.tick - p.braceAt! < BALANCE.brace * TICK_RATE;
/** Tower's steady stack: the needle in the green. */
export const steadyStack = (p: { sway: number; perks: { balance: number } }): boolean => p.perks.balance > 0 && Math.abs(p.sway) < BALANCE.steady;

/** Bruno's stack falls (M18): everything on it lands around his feet, fragile mail hurt, unless Steady. */
function scatter(world: World, p: PlayerState): void {
  const s = world.state;
  const stacked = s.parcels.filter((q) => !q.delivered && q.stack && q.petOf === p.id);
  if (!stacked.length) return;
  const steady = p.perks.steady >= 1;
  const r = mulberry32(hashSeed(s.plan.seed, 0x57ac, s.tick));
  stacked.forEach((q, i) => {
    const a = steady ? p.facing + Math.PI / 2 * (i % 2 ? 1 : -1) : r() * Math.PI * 2, d = steady ? 0.8 + 0.5 * Math.floor(i / 2) : 1.2 + r() * 1.6;
    q.bag = false; q.stack = false; q.petOf = -1;
    q.pos = { x: p.pos.x + Math.sin(a) * d, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z + Math.cos(a) * d };
    q.groundTime = 0;
    if (!steady && getParcelDef(q.defId).traits.includes('fragile')) damage(s, p, q, THROW.landingDamage);
  });
  s.events.push({ tick: s.tick, type: 'scatter', playerId: p.id, count: stacked.length });
}

/** Send a pet off (M18 Wilma): the first pet carrying something trots to its recipient. */
function sendPet(s: WorldState, p: PlayerState): void {
  // Play test after M19a: Send with a parcel in hand gives it to a free pet first, so one button does it.
  // (A pet already loaded and waiting goes first, as before.)
  const loaded = s.pets.some((pet) => pet.owner === p.id && (pet.errand ?? -1) === -1
    && s.parcels.some((x) => !x.delivered && x.pet && (x.petOf ?? 0) === p.id && (x.petSlot ?? 0) === pet.slot && !isGoatLoad(x.defId)));
  const held = loaded ? undefined : s.parcels.find((x) => !x.delivered && x.holder === p.id && x.holder2 === null && !x.cart && !x.stack);
  // Play test after M20: heavy and two-person parcels ride on the goat but can't be sent off alone; Wilma walks them over.
  // M29 step 4: hot mail stays in the hands (Hot Pocket lets a pet take it).
  if (held && isHot(held.defId) && !p.perks.hotStash) s.events.push({ tick: s.tick, type: 'blocked', playerId: p.id, what: 'stash' });
  else if (held && !isGoatLoad(held.defId) && petTakes(held.defId, true)) {
    const pet = petFor(s, p.id, held.defId, p.perks.petCarry, p.perks.heavyHerd > 0);
    if (pet) {
      held.holder = null; held.withSender = false;
      held.petSlot = pet.slot ?? 0; held.pet = true; held.petOf = p.id; held.groundTime = 0;
      held.pos = { ...pet.pos };
    }
  }
  for (const pet of s.pets) {
    if (pet.owner !== p.id || (pet.errand ?? -1) !== -1) continue;
    const q = s.parcels.find((x) => !x.delivered && x.pet && (x.petOf ?? 0) === p.id && (x.petSlot ?? 0) === pet.slot);
    if (!q || isGoatLoad(q.defId)) continue;
    pet.errand = q.uid;
    pet.fetching = -1;
    s.events.push({ tick: s.tick, type: 'petSend', playerId: p.id, parcelUid: q.uid, slot: pet.slot });
    return;
  }
}

/**
 * M23c Dispatch board: a sender's parcels a pet of this courier could fetch (waiting with them, not yet promised to a
 * pet). Hot mail only with Hot Pocket (`hotOk`): M29 step 4 keeps it in her hands (play test: the board offered a
 * sender with only hot bread, and the pet sent there turned straight back without a step).
 */
export function dispatchable<Q extends { uid: number; defId: string; delivered: boolean; withSender?: boolean; holder: number | null; pet: boolean }>(
  s: { parcels: readonly Q[]; plan: { parcels: readonly ({ senderId?: string } | undefined)[] } | null; pets?: readonly { owner: number; errand?: number; job?: string }[] },
  senderId: string,
  hotOk = false,
): Q[] {
  const waiting = s.parcels.filter((q) => !q.delivered && q.withSender && q.holder === null && !q.pet && s.plan?.parcels[q.uid]?.senderId === senderId && !isGoatLoad(q.defId) && petTakes(q.defId, true) && (hotOk || !isHot(q.defId)));
  const coming = (s.pets ?? []).filter((q) => q.errand === PICKUP && q.job === senderId).length;
  return waiting.slice(coming);
}
/** Her pets that can take a job from the board: at heel, carrying nothing. */
export const idlePets = <P extends { owner: number; slot?: number; errand?: number; fetching?: number }>(
  s: { pets?: readonly P[]; parcels: readonly { delivered: boolean; pet: boolean; petOf?: number; petSlot?: number }[] }, id: number,
): P[] => (s.pets ?? []).filter((q) => q.owner === id && (q.errand ?? -1) === -1 && (q.fetching ?? -1) < 0 && keptByPet(s, { owner: id, slot: q.slot ?? 0 }) === 0);

function dispatchPet(s: WorldState, p: PlayerState, senderId: string): void {
  const left = dispatchable(s, senderId, p.perks.hotStash > 0);
  if (!left.length) return;
  const pet = idlePets(s, p.id).find((q) => left.some((x) => petTakes(x.defId, Boolean(getPetDef(q.kind).duo))));
  if (!pet) return;
  pet.errand = PICKUP; pet.job = senderId; pet.fetching = -1;
  s.events.push({ tick: s.tick, type: 'dispatch', playerId: p.id, slot: pet.slot, senderId });
}
/** M23c: who a pet is on its way to: the sender of a pickup, then the recipient of what it carries. */
export function petTarget(s: { parcels: readonly { uid: number; recipientId: string }[] }, pet: { errand?: number; job?: string }): string | undefined {
  if (pet.errand === PICKUP) return pet.job;
  if ((pet.errand ?? -1) >= 0) return s.parcels.find((q) => q.uid === pet.errand)?.recipientId;
  return undefined;
}
/** M23c: a pet out for her, picking up or delivering. */
export const isOut = (q: { errand?: number }): boolean => (q.errand ?? -1) >= 0 || q.errand === PICKUP;

/** Let go of a parcel (both ends of a two-person parcel). It lands where it was carried. */
function release(s: WorldState, parcel: ParcelState, playerId: number, active: readonly PlayerState[]): void {
  const at = carryPoint(parcel, active) ?? feetOf(s.players[playerId]!);
  parcel.holder = null;
  parcel.holder2 = null;
  parcel.cart = false;
  parcel.pos = at;
  parcel.groundTime = 0;
  s.events.push({ tick: s.tick, type: 'drop', playerId, parcelUid: parcel.uid });
}

/**
 * What Drop with empty hands sets down next: the satchel first, then the pets, last slot first (the same order everywhere).
 * Only pets at heel (play test): one that is off somewhere keeps what it carries, or a stray Drop undoes its delivery.
 */
export function nextKept<Q extends { letter?: boolean; uid: number; delivered: boolean; pet: boolean; bag?: boolean; petOf?: number; petSlot?: number }>(
  s: { parcels: readonly Q[]; pets?: readonly { owner: number; slot?: number; errand?: number; fetching?: number; out?: boolean }[] }, id: number,
): Q | undefined {
  const away = new Set((s.pets ?? []).filter((q) => q.owner === id && (q.out || (q.errand ?? -1) !== -1 || (q.fetching ?? -1) >= 0)).map((q) => q.slot ?? 0));
  const mine = s.parcels.filter((q) => !q.delivered && !q.letter && (q.bag || (q.pet && !away.has(q.petSlot ?? 0))) && (q.petOf ?? 0) === id);
  return mine.sort((a, b) => Number(Boolean(b.bag)) - Number(Boolean(a.bag)) || (b.petSlot ?? 0) - (a.petSlot ?? 0) || b.uid - a.uid)[0];
}

/** A parcel off a pet or out of the satchel, onto the ground at the courier's feet. */
function setDown(s: WorldState, parcel: ParcelState, p: PlayerState): void {
  parcel.pet = false; parcel.bag = false; parcel.petOf = -1; parcel.petSlot = undefined;
  parcel.pos = { x: p.pos.x + Math.sin(p.facing) * 0.7, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z + Math.cos(p.facing) * 0.7 };
  parcel.groundTime = 0;
  s.events.push({ tick: s.tick, type: 'drop', playerId: p.id, parcelUid: parcel.uid });
}

/** Can this courier give this parcel back? It must be theirs (hands, cart, satchel or pet), and no quest's. */
export function canGiveBack(
  s: { parcels: readonly { uid: number; delivered: boolean; holder: number | null; holder2: number | null; pet: boolean; bag?: boolean; petOf?: number }[]; plan?: { parcels: readonly { quest?: unknown; letter?: unknown }[] } | null },
  id: number, uid: number,
): boolean {
  const q = s.parcels.find((x) => x.uid === uid);
  if (!q || q.delivered || s.plan?.parcels[uid]?.quest || s.plan?.parcels[uid]?.letter) return false;
  return q.holder === id || q.holder2 === id || ((q.pet || Boolean(q.bag)) && (q.petOf ?? 0) === id);
}

/** Return to sender: from wherever it is, back to the sender's counter (or the post office), for anyone to take. */
function giveBack(world: World, p: PlayerState, uid: number): void {
  const s = world.state;
  if (!canGiveBack(s, p.id, uid)) return;
  const to = sendBack(world, s.parcels.find((x) => x.uid === uid)!);
  s.events.push({ tick: s.tick, type: 'returned', playerId: p.id, parcelUid: uid, to });
}

/** Back to the sender's counter (or the post office, when theirs is full or it had none): where it now waits. */
function sendBack(world: World, parcel: ParcelState): string {
  const sender = world.state.plan.parcels[parcel.uid]?.senderId;
  const to = sender && freeSlot(world, sender) ? sender : postOf(world.state);
  const slot = freeSlot(world, to);
  resetParcel(parcel, 0);
  parcel.petSlot = undefined;
  if (slot) parcel.pos = { x: slot[0], y: slot[1], z: slot[2] };
  // Back in the sender's hands; at the post office it just waits on the counter.
  parcel.withSender = to === sender && Boolean(slot);
  return to;
}

/**
 * M29 step 4: three cracks and it is broken. It is not handed over for nothing any more: it goes back to its sender,
 * who packs a fresh one, for anyone to take again. No tip, and the walk back is the cost.
 */
function breakParcel(world: World, parcel: ParcelState, by: number): void {
  const to = sendBack(world, parcel);
  parcel.condition = 1;
  world.state.events.push({ tick: world.state.tick, type: 'broken', playerId: by, parcelUid: parcel.uid, to });
}

/** Alive parcels (the kitten) wriggle free now and then and hop away. */
function wriggle(world: World, parcel: ParcelState): void {
  parcel.wiggle -= TICK_DT;
  if (parcel.wiggle > 0) return;
  const a = world.rng() * Math.PI * 2;
  parcel.holder = null;
  parcel.holder2 = null;
  parcel.flying = true;
  parcel.thrownBy = -1;
  parcel.thrownTick = world.state.tick;
  parcel.pos = { ...parcel.pos, y: parcel.pos.y + 1.2 };
  parcel.vel = { x: Math.cos(a) * 3.2, y: 5, z: Math.sin(a) * 3.2 };
  parcel.wiggle = 7 + world.rng() * 6;
  // M25 A12: it does not stay where it lands; it makes for the nearest low roof.
  if (world.state.plan.round?.runaway) parcel.runTo = roofNear(world, parcel.pos, world.rng);
  world.state.events.push({ tick: world.state.tick, type: 'escape', parcelUid: parcel.uid });
}

/** A parcel lying on the ground (A12: a runaway scampers off to a roof). */
function groundTick(world: World, parcel: ParcelState, dt: number): void {
  const s = world.state;
  // A12: a runaway scampers to its roof, then sits there.
  const speed = s.plan.round?.runaway;
  if (parcel.runTo && speed) {
    const dx = parcel.runTo.x - parcel.pos.x, dz = parcel.runTo.z - parcel.pos.z, d = Math.hypot(dx, dz), step = speed * dt;
    if (d <= step) { parcel.pos = { ...parcel.runTo }; parcel.runTo = undefined; } else parcel.pos = { x: parcel.pos.x + (dx / d) * step, y: parcel.pos.y, z: parcel.pos.z + (dz / d) * step };
    return;
  }
  parcel.runTo = undefined;
  const moved = Math.hypot(parcel.pos.x - parcel.spawn.x, parcel.pos.z - parcel.spawn.z) > 1;
  parcel.groundTime = moved ? parcel.groundTime + dt : 0;
}

/** Rounding room in step heights (a stair built from 0.9 + 0.9 tops out at 1.7999999999999998, M30). */
const STEP_EPS = 1e-6;
const PET = { follow: 1.6, grab: 0.8, catchReach: 1.7, catchHeight: 2.6, step: 0.6 } as const;
/**
 * Where a pet stands at (x, z): the highest surface there it can step up to from `fromY` (a stair, a kerb), or the
 * ground below. Pets walk; they never rise with a courier who jumps, glides or stands on a roof (play test after
 * M23b: the Shepherd's herd floated in the sky). Over open water, with nothing below, it keeps its height.
 */
/**
 * A pet's walk for this tick: across by its velocity, and down (or a step up) onto what is under it. Walls, props
 * and stalls stop it (play test after M24: pets ran through them) and it slides along them or turns to feel its
 * way round. Water, open sea and deep drops stop it too (play test after A7). One held up too long is dealt with by
 * its caller: at heel it hops back to its courier; on an errand it bounds on (`boundPet`).
 */
export function stepPet(level: Level, pet: PetState, dt: number, step: number = PET.step, broken: Readonly<Record<string, number>> = {}, _alone = false): Vec3 {
  let vx = pet.vel.x * dt, vz = pet.vel.z * dt;
  // Walls are measured from the floor it is standing on, not its eased height: half-way up onto a step it read as
  // below the next one and stood wedged against it (M30: the steps by the tide wall on the way to Tove).
  const feet = Math.max(pet.pos.y, petGroundY(level, pet.pos.x, pet.pos.z, pet.pos.y, step));
  const want = Math.hypot(vx, vz);
  // Held up on a narrow way (a bridge's ramp is narrower than its deck): going diagonally it only slides along the
  // edge. Look a few metres ahead along the way it is mostly going, find the nearest opening there, and head for it.
  if (((pet.slow ?? 0) > 0.6 || (pet.funnel && (pet.slow ?? 0) > 0)) && want > 1e-4) {
    pet.funnel = true; // keep to the opening until it has cleared (no swinging back to the wall)
    const alongX = Math.abs(vx) >= Math.abs(vz);
    const fx = alongX ? Math.sign(vx) : 0, fz = alongX ? 0 : Math.sign(vz);
    for (const ahead of [1.5, 3]) {
      let best = Infinity, bestO = 0;
      for (let o = -8; o <= 8; o += 0.25) {
        const px = pet.pos.x + fx * ahead + (alongX ? 0 : o), pz = pet.pos.z + fz * ahead + (alongX ? o : 0);
        if (!petBlocked(level, px, pz, feet, step, broken) && Math.abs(o) < best) { best = Math.abs(o); bestO = o; }
      }
      if (best < Infinity) {
        if (best > 0.3) { // not straight ahead: sidle toward the opening, a little forward
          const lx = alongX ? 0 : Math.sign(bestO), lz = alongX ? Math.sign(bestO) : 0;
          // If something stands in the way sideways (a post at the bridge end), back off from the wall first.
          const side = petBlocked(level, pet.pos.x + lx * 0.5, pet.pos.z + lz * 0.5, feet, step, broken);
          const fwd = side ? -0.6 : 0.35;
          vx = (lx * 0.8 + fx * fwd) * want; vz = (lz * 0.8 + fz * fwd) * want;
        } else { vx = fx * want; vz = fz * want; } // lined up: straight on
        break;
      }
    }
  }
  let x = pet.pos.x + vx, z = pet.pos.z + vz;
  if (want > 1e-4 && petBlocked(level, x, z, feet, step, broken)) {
    // Slide along the wall, or else (play test after A7) feel round it: try turning 45°, 90°, 135°, keeping to the
    // side that worked last (the other only at a dead end), rather than slipping through walls, water or terrain.
    // (A slide only counts along an axis it is really moving on: head-on, sliding sideways would just stand still.)
    if (Math.abs(vx) > want * 0.3 && !petBlocked(level, x, pet.pos.z, feet, step, broken)) z = pet.pos.z;
    else if (Math.abs(vz) > want * 0.3 && !petBlocked(level, pet.pos.x, z, feet, step, broken)) x = pet.pos.x;
    else {
      x = pet.pos.x; z = pet.pos.z;
      const side = pet.detour ?? 1;
      for (const turn of [45, 90, 135, -45, -90, -135]) { // its own side first: it follows the wall round
        const a = (turn * side * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
        const nx = pet.pos.x + vx * c - vz * sn, nz = pet.pos.z + vx * sn + vz * c;
        if (!petBlocked(level, nx, nz, feet, step, broken)) { x = nx; z = nz; pet.detour = Math.sign(turn) * side; break; }
      }
    }
  }
  // Held up: it made less than a third of the way it wanted (or only got round by turning back).
  const made = (x - pet.pos.x) * vx + (z - pet.pos.z) * vz;
  const held = want > 1e-4 && made < (want * want) / 3;
  // Slowed (a slide along a wall, a 45° feel-round) is not yet held up, but it starts looking for an opening ahead.
  const slowed = want > 1e-4 && made < (want * want) * 0.75;
  pet.slow = slowed ? (pet.slow ?? 0) + dt : Math.max(0, (pet.slow ?? 0) - dt * 0.5);
  if (!pet.slow) { delete pet.slow; delete pet.funnel; }
  pet.stuck = held ? (pet.stuck ?? 0) + dt : Math.max(0, (pet.stuck ?? 0) - dt * 0.5);
  if (!pet.stuck) { delete pet.stuck; delete pet.detour; }
  const ground = petGroundY(level, x, z, pet.pos.y, step);
  return { x, y: pet.pos.y + (ground - pet.pos.y) * Math.min(1, dt * 10), z };
}
/**
 * Seconds a pet may be held up before it gives up on the way it is going: one at heel hops back to its courier
 * (after twice this), one out alone bounds to where it was going (after three times this, play test after A7).
 */
export const PET_STUCK = 1;
/** A pet won't step off a drop deeper than this (into the canal, off a terrace); it finds another way. */
export const PET_DROP = 1.3;
/** An errand pet held up this long bounds to where it was going (there is always a way round, given time). */
export const PET_BOUND = PET_STUCK * 3;
/** Out alone, no nearer its goal by a metre in this long (s), it bounds there too (see goAlong). */
export const PET_LAG = 8;
/** Bound a pet out alone that has been held up too long to (x, z) near its goal, on the ground. */
function boundPet(world: World, pet: PetState, at: { x: number; y: number; z: number }): void {
  // Held up, or sliding back and forth along a wall for twice as long (that never counts as held up).
  if ((pet.stuck ?? 0) < PET_BOUND && (pet.slow ?? 0) < PET_BOUND * 2) return;
  if (petFloor(world.level, at.x, at.z, at.y + 0.5) === -Infinity) return; // never into the sea: it waits
  pet.pos = { x: at.x, y: petGroundY(world.level, at.x, at.z, at.y + 0.5, PET.step), z: at.z };
  delete pet.stuck; delete pet.detour; delete pet.slow; delete pet.funnel; delete pet.best; delete pet.lag;
}
/** A pet's half-width, and the height of its body above its feet. */
const PET_BODY = { radius: 0.3, height: 0.6 } as const;
/** Whether a pet at (x, z), feet at `y`, would stand inside something too tall to step onto (a wall, a stall, a tree). */
export function petBlocked(level: Level, x: number, z: number, y: number, step: number = PET.step, broken: Readonly<Record<string, number>> = {}): boolean {
  for (const b of level.boxes) {
    if (b.visual) continue;
    if (b.breakable && broken[b.breakable] !== undefined) continue;
    if (Math.abs(x - b.pos[0]) >= b.size[0] / 2 + PET_BODY.radius || Math.abs(z - b.pos[2]) >= b.size[2] / 2 + PET_BODY.radius) continue;
    const top = b.pos[1] + b.size[1] / 2, bottom = b.pos[1] - b.size[1] / 2;
    if (top <= y + step + STEP_EPS) continue; // a step it can climb (or the ground under it)
    if (bottom >= y + PET_BODY.height) continue; // overhead: an arch, a roof it walks under
    return true;
  }
  // Play test after A7: nothing to stand on (open water, the sea), a floor under the canal's surface, or a drop
  // too deep to jump down: not that way.
  const floor = petFloor(level, x, z, y + step + STEP_EPS);
  if (floor === -Infinity || floor < y - PET_DROP) return true;
  const w = level.water;
  if (w && Math.abs(x - w.pos[0]) < w.size[0] / 2 && Math.abs(z - w.pos[2]) < w.size[2] / 2 && floor < w.pos[1] + w.size[1] / 2) return true;
  return false;
}
/** The highest solid top under (x, z) at or below `maxY`, or -Infinity if there is none. */
function petFloor(level: Level, x: number, z: number, maxY: number): number {
  let y = -Infinity;
  for (const b of level.boxes) {
    if (b.visual) continue;
    if (Math.abs(x - b.pos[0]) >= b.size[0] / 2 || Math.abs(z - b.pos[2]) >= b.size[2] / 2) continue;
    const top = b.pos[1] + b.size[1] / 2;
    if (top <= maxY && top > y) y = top;
  }
  return y;
}
export function petGroundY(level: Level, x: number, z: number, fromY: number, step: number = PET.step): number {
  let y = -Infinity;
  for (const b of level.boxes) {
    if (b.visual) continue;
    if (Math.abs(x - b.pos[0]) >= b.size[0] / 2 || Math.abs(z - b.pos[2]) >= b.size[2] / 2) continue;
    const top = b.pos[1] + b.size[1] / 2;
    if (top <= fromY + step + STEP_EPS && top > y) y = top;
  }
  return y === -Infinity ? fromY : y;
}
/** Where each pet keeps to behind its courier: [metres behind, metres to the side]. */
/**
 * M27 heel follow: how fast the spot behind the courier swings round after a turn (1/s), how far off the spot must be
 * before a settled pet gets up (m), the margin it settles within (m), how it slows in as it arrives (1/s), and how
 * quickly it speeds up and slows down (m/s²).
 */
export const HEEL = { turn: 3.5, wake: 1.0, settle: 0.15, arrive: 2.5, accel: 12, brake: 22 } as const;
const PET_HEEL: readonly (readonly [number, number])[] = [[PET.follow, 0], [1.4, -1.1], [1.4, 1.1], [2.6, 0], [2.4, -1.6], [2.4, 1.6]];
/**
 * Shepherd's formations (M23c Wilma): hold Send this long to pick the lead; each pet hands over within `handOver`.
 * Line: single file `lineGap` apart, quicker, climbs `lineStep`, never left behind past `lineLost`. Fan: out to `fan`
 * (Wide Berth: `wideFan`) on each side. Ring: `ring` round her; parcels on the pets drift at `ringDrift`. Rank III's
 * jobs reach teammates within `coop`; Pied Piper counts townsfolk within `piper` (up to `piperMax`).
 */
export const HERD = { hold: 0.3, handOver: 1.5, lineGap: 1.1, lineSpeed: 1.25, lineStep: 1.5, lineLost: 6, fan: 3, wideFan: 4, fanBack: 0.8, ring: 1.5, ringDrift: 0.6, coop: 5, piper: 5, piperMax: 3 } as const;
export const FORMATIONS = ['Line', 'Fan', 'Ring'] as const;

/** Where the `i`th of `n` pets at heel walks in a formation (the lead is 0): [metres behind, metres to the side]. */
export function heelSpot(formation: number, i: number, n: number, wide = false, boost = 1): readonly [number, number] {
  if (formation === 1) {
    if (i === 0) return [PET.follow * 0.75, 0];
    const pairs = Math.ceil((n - 1) / 2), k = Math.ceil(i / 2);
    return [HERD.fanBack, (i % 2 ? -1 : 1) * (wide ? HERD.wideFan : HERD.fan) * boost * (k / pairs)];
  }
  if (formation === 2) {
    const a = (i / Math.max(1, n)) * Math.PI * 2;
    return [-Math.cos(a) * HERD.ring, Math.sin(a) * HERD.ring];
  }
  return [PET.follow + HERD.lineGap * i, 0];
}

/** Her pets at heel in formation order: the lead first, then by slot. */
export function herdOrder(pets: readonly PetState[], id: number, lead: number): PetState[] {
  return heelPets(pets, id).sort((a, b) => (a.slot === lead ? -1 : b.slot === lead ? 1 : a.slot - b.slot));
}

/** A pet sent off (M18) hurries a little, and hands over this close to its recipient. */
const ERRAND_PACE = 1.15;
/** M22: a pet back from an errand (`errand` = RETURNING) is home within this many metres of its courier. */
export const RETURNING = -2;
/** M23c: on its way to a sender for a pickup from the Dispatch board (`job` says who). */
export const PICKUP = -3;
/** M23c Dispatcher's Stamps: Kennel Club's pace with 2+ pets out; Night Shift's wait at sunset; Busy Kennel's pets out. */
export const KENNEL = { clubPace: 1.2, clubOut: 2, nightSecs: 10, busyOut: 3 } as const;
const PET_HOME = 3;
/** Relay (M22 Wilma): how close to a waiting parcel a pet on its way home must pass. Toss to the Lead: how close to its recipient. */
const LEAD_HANDOVER = 1.8;
const PARCEL_HANDOVER = 1.4;

/**
 * A pet trots after its courier. The cat fetches parcels they threw that nobody caught; the pelican catches
 * parcels they throw near it (M13). Pets with something to carry keep it until it is delivered.
 */
/** A spot just in front of `at`, on the side `from` is on (where a bounding pet lands). */
const near = (at: { x: number; y: number; z: number }, from: Vec3) => { const dx = from.x - at.x, dz = from.z - at.z, d = Math.hypot(dx, dz) || 1; return { x: at.x + (dx / d) * 0.6, y: at.y, z: at.z + (dz / d) * 0.6 }; };
/**
 * M27: a pet out alone goes to `at` along a route (sim/petpath.ts), planned once and again only when the goal moves
 * away or the pet is held up, instead of heading straight there and feeling round walls. Returns how far `at` is.
 */
function goAlong(world: World, pet: PetState, at: { x: number; y: number; z: number }, maxSpeed: number, stopAt: number, dt: number): number {
  const s = world.state;
  const d = Math.hypot(at.x - pet.pos.x, at.z - pet.pos.z);
  pet.routeAge = (pet.routeAge ?? 0) + dt;
  const drift = pet.routeTo ? Math.hypot(at.x - pet.routeTo.x, at.z - pet.routeTo.z) : Infinity;
  // Plan again when the goal moved, when held up or sliding along a wall a while (play test: stuck in a corner by the
  // Hill stairs), and when the last search found nothing (it never walks straight at the goal for long).
  const lost = !pet.route?.length && d > 1.5;
  if (!pet.route || (pet.routeAge > 0.5 && (drift > Math.max(2.5, d * 0.25) || (pet.stuck ?? 0) > 0.5 || (pet.slow ?? 0) > 1.5 || lost))) {
    if (drift > Math.max(2.5, d * 0.25)) { delete pet.best; delete pet.lag; } // a new goal: progress starts over
    pet.route = findPetPath(world.level, pet.pos, pet.pos.y, at, PET.step, s.broken) ?? [];
    pet.routeTo = { x: at.x, z: at.z };
    pet.routeAge = 0;
    if ((pet.slow ?? 0) > 1.5) pet.slow = 0.6; // a fresh route: give it a moment before planning again
  }
  const route = pet.route;
  // On to the next corner once near this one, but only if the way there is clear from here: cutting the corner early
  // ran pets into the side of a stair (play test: the steps up to Kaisu's terrace).
  while (route.length > 1 && Math.hypot(route[0]!.x - pet.pos.x, route[0]!.z - pet.pos.z) < 0.7
    && (Math.hypot(route[0]!.x - pet.pos.x, route[0]!.z - pet.pos.z) < 0.25 || petCanWalk(world.level, pet.pos, pet.pos.y, route[1]!, PET.step, s.broken))) route.shift();
  // No nearer in a long while (play test: jiggling in a corner by the tide wall, never quite held up): give up the
  // way it is going, so it bounds there (boundPet) like a pet held up.
  let left = route.length ? Math.hypot(route[0]!.x - pet.pos.x, route[0]!.z - pet.pos.z) : d;
  for (let i = 1; i < route.length; i++) left += Math.hypot(route[i]!.x - route[i - 1]!.x, route[i]!.z - route[i - 1]!.z);
  if (pet.best === undefined || left < pet.best - 1) { pet.best = left; pet.lag = 0; }
  else if ((pet.lag = (pet.lag ?? 0) + dt) > PET_LAG && d > stopAt + 1) pet.stuck = Math.max(pet.stuck ?? 0, PET_BOUND);
  // The last leg aims at the goal itself (it may have moved a little since the route was planned).
  const w = route.length > 1 ? route[0]! : at;
  const wx = w.x - pet.pos.x, wz = w.z - pet.pos.z, wd = Math.hypot(wx, wz);
  const speed = route.length > 1 ? maxSpeed : Math.min(maxSpeed, Math.max(0, d - stopAt) / dt);
  pet.vel = wd > 1e-3 ? { x: (wx / wd) * speed, y: 0, z: (wz / wd) * speed } : { x: 0, y: 0, z: 0 };
  pet.pos = stepPet(world.level, pet, dt, PET.step, s.broken, true);
  if (speed > 0.2 && wd > 1e-3) pet.facing = Math.atan2(wx, wz);
  return d;
}
/** M27: forget the route (back at heel, or a new job). */
const dropRoute = (pet: PetState) => { delete pet.route; delete pet.routeTo; delete pet.routeAge; delete pet.best; delete pet.lag; };

function updatePet(world: World, pet: PetState, dt: number, now: TownNow): void {
  const s = world.state;
  const owner = s.players[pet.owner];
  if (!owner || !owner.active) return;
  const def = getPetDef(pet.kind);
  if ((pet.errand ?? -1) !== -1 || pet.fetching >= 0) { delete pet.ahead; delete pet.frog; }
  const carrying = keptByPet(s, pet);
  const cap = carryOf(pet.kind, owner.perks.petCarry, owner.perks.heavyHerd > 0);
  // Kennel Club (M23c Dispatcher): errands go quicker while 2 or more pets are out.
  const club = owner.perks.kennelClub && s.pets.filter((q) => q.owner === owner.id && isOut(q)).length >= KENNEL.clubOut ? KENNEL.clubPace : 1;
  // A pickup from the Dispatch board (M23c): to the sender, take one of their parcels, then on to its recipient.
  if (pet.errand === PICKUP) {
    const q = pet.job ? s.parcels.find((x) => !x.delivered && x.withSender && x.holder === null && !x.pet && s.plan.parcels[x.uid]?.senderId === pet.job && petTakes(x.defId, Boolean(def.duo)) && !isGoatLoad(x.defId) && (owner.perks.hotStash || !isHot(x.defId))) : undefined;
    if (!q) { pet.errand = RETURNING; delete pet.job; return; }
    const at = now.posOf(pet.job!);
    const d = goAlong(world, pet, at, def.speed * bondMul(world.state, pet) * owner.perks.petSpeed * ERRAND_PACE * club, 0.6, dt);
    boundPet(world, pet, near(at, pet.pos));
    if (d <= PARCEL_HANDOVER) {
      dropRoute(pet);
      q.withSender = false; q.pet = true; q.petOf = owner.id; q.petSlot = pet.slot; q.groundTime = 0; q.takenAt = s.tick;
      pet.errand = q.uid; delete pet.job;
      s.events.push({ tick: s.tick, type: 'petFetch', parcelUid: q.uid, owner: owner.id });
    }
    return;
  }
  // On an errand (M18 Wilma): straight to the recipient, and the parcel is handed over on arrival.
  if ((pet.errand ?? -1) >= 0) {
    const q = s.parcels.find((x) => x.uid === pet.errand);
    if (!q || q.delivered || !q.pet || q.petOf !== owner.id || (q.petSlot ?? 0) !== pet.slot) pet.errand = RETURNING;
    else {
      const at = now.posOf(q.recipientId);
      const d = goAlong(world, pet, at, def.speed * bondMul(world.state, pet) * owner.perks.petSpeed * ERRAND_PACE * club, 0.6, dt);
      boundPet(world, pet, near(at, pet.pos));
      if (d <= PARCEL_HANDOVER) {
        dropRoute(pet);
        deliver(world, owner, q, q.recipientId, now, 'pet');
        if (q.delivered) { pet.errand = RETURNING; pet.fast = Boolean(owner.perks.errandFast) && s.deliveries.at(-1)?.stars === 3; }
      }
      return;
    }
  }
  // M22 (play test after M21): back from an errand, the pet runs home to its courier; it never hops back, and it
  // takes nothing new until it is there.
  if (pet.errand === RETURNING) {
    const f = feetOf(owner);
    const d = Math.hypot(f.x - pet.pos.x, f.z - pet.pos.z);
    if (d <= PET_HOME) { pet.errand = -1; pet.fast = false; pet.vel = { x: 0, y: 0, z: 0 }; dropRoute(pet); pet.heelYaw = owner.facing; return; }
    // Recall Whistle and Dispatcher's capstone (M22 Wilma): quicker home.
    const speed = Math.min(def.speed * bondMul(world.state, pet) * owner.perks.petSpeed * ERRAND_PACE * (1 + owner.perks.recall) * (pet.fast ? 2 : 1), d / dt);
    // Relay (M22 Wilma): on the way home it picks up a parcel waiting near its path and brings it to her.
    if (owner.perks.relay && carrying < cap) {
      const near = s.parcels.find((q) => !q.delivered && !q.flying && !q.pet && !q.bag && q.holder === null && q.holder2 === null && !q.cart &&
        petTakes(q.defId, Boolean(def.duo)) && (owner.perks.hotStash || !isHot(q.defId)) && Math.hypot(q.pos.x - pet.pos.x, q.pos.z - pet.pos.z) <= owner.perks.relayReach);
      if (near) {
        near.withSender = false; near.pet = true; near.petOf = owner.id; near.petSlot = pet.slot; near.groundTime = 0;
        s.events.push({ tick: s.tick, type: 'petCatch', parcelUid: near.uid, owner: owner.id });
      }
    }
    goAlong(world, pet, f, speed * dt >= d ? d / dt : speed, 0, dt);
    boundPet(world, pet, near(f, pet.pos));
    return;
  }
  // Herding (M18 Wilma): loose parcels lying near her are fetched too, not only what was thrown.
  if ((def.fetch || owner.perks.herding) && pet.fetching < 0 && carrying < (def.fetch ? 1 : cap)) {
    const herd = owner.perks.herding >= 1;
    const stray = s.parcels.find((q) => !q.delivered && !q.flying && !q.pet && !q.bag && q.holder === null && q.groundTime > 0.4 && !q.withSender && (owner.perks.hotStash || !isHot(q.defId)) &&
      (q.thrownBy === owner.id || (herd && petTakes(q.defId, Boolean(def.duo)) && Math.hypot(q.pos.x - owner.pos.x, q.pos.z - owner.pos.z) < 8)) &&
      !s.pets.some((o) => o !== pet && o.fetching === q.uid) &&
      Math.hypot(q.pos.x - owner.pos.x, q.pos.z - owner.pos.z) < 25);
    if (stray) pet.fetching = stray.uid;
  }
  // M22 Wilma, Fetch!: any of her pets catches what she throws to it, like the pelican, and sets off with it.
  // Shepherd's restriction (M23c): no Fetch!, only the pelican's own catch.
  if ((def.catches || (owner.perks.fetchThrow && !owner.perks.noFetch)) && carrying < cap) {
    const ball = s.parcels.find((q) => q.flying && !q.delivered && q.thrownBy === owner.id && s.tick - q.thrownTick > TICK_RATE * 0.15 && (owner.perks.hotStash || !isHot(q.defId)) && (def.catches || petTakes(q.defId, Boolean(def.duo))) &&
      Math.hypot(q.pos.x - pet.pos.x, q.pos.z - pet.pos.z) <= PET.catchReach * (1 + owner.perks.longLeash) && q.pos.y - pet.pos.y < PET.catchHeight && q.pos.y >= pet.pos.y - 0.2);
    if (ball) {
      ball.flying = false; ball.vel = { x: 0, y: 0, z: 0 }; ball.pet = true; ball.petOf = owner.id; ball.petSlot = pet.slot; ball.groundTime = 0;
      if (owner.perks.fetchChampion && !def.catches) ball.fetched = true;
      s.events.push({ tick: s.tick, type: 'petCatch', parcelUid: ball.uid, owner: owner.id });
      // With Send off (Shepherd), a caught parcel stays on the pet's back.
      if (owner.perks.fetchThrow && owner.perks.petSend && !owner.perks.noSend && !isGoatLoad(ball.defId) && s.plan.parcels[ball.uid]) {
        pet.errand = ball.uid;
        pet.fetching = -1;
        s.events.push({ tick: s.tick, type: 'petSend', playerId: owner.id, parcelUid: ball.uid, slot: pet.slot });
      }
    }
  }
  // Toss to the Lead (M22 Wilma, Shepherd): the lead pet at heel hands over what it carries when it passes the recipient.
  // Shepherd's rank I (M23c): every pet at heel does.
  const leads = owner.perks.tossLead && pet.slot === owner.lead;
  if ((leads || owner.perks.herdHandOver) && pet.fetching < 0) {
    const reach = leads ? LEAD_HANDOVER : HERD.handOver;
    for (const q of s.parcels) {
      if (q.delivered || !q.pet || q.petOf !== owner.id || (q.petSlot ?? 0) !== pet.slot || !s.plan.parcels[q.uid]) continue;
      const at = now.posOf(q.recipientId);
      if (Math.hypot(at.x - pet.pos.x, at.z - pet.pos.z) <= reach) deliver(world, owner, q, q.recipientId, now, 'pass');
    }
  }
  const goal = s.parcels.find((q) => q.uid === pet.fetching);
  if (goal && (goal.holder !== null || goal.flying || goal.delivered || goal.pet || goal.bag)) pet.fetching = -1;
  // Fetching (out alone): along a route to the parcel; held up too long, it bounds there.
  if (pet.fetching >= 0 && goal) {
    const d = goAlong(world, pet, goal.pos, def.speed * bondMul(world.state, pet) * owner.perks.petSpeed, 0.1, dt);
    boundPet(world, pet, goal.pos);
    if (d <= PET.grab) {
      dropRoute(pet);
      goal.pet = true;
      goal.petOf = owner.id;
      goal.petSlot = pet.slot;
      goal.groundTime = 0;
      pet.fetching = -1;
      pet.heelYaw = owner.facing;
      s.events.push({ tick: s.tick, type: 'petFetch', parcelUid: goal.uid, owner: owner.id });
    }
    return;
  }
  if (runAhead(world, pet, owner, dt)) return;
  dropRoute(pet);
  // M27: the pet feels its courier's turns a moment late (the spot behind them swings round, not jumps).
  const yaw = owner.facing;
  let hy = pet.heelYaw ?? yaw;
  let dy = yaw - hy;
  while (dy > Math.PI) dy -= 2 * Math.PI;
  while (dy < -Math.PI) dy += 2 * Math.PI;
  hy += dy * (1 - Math.exp(-HEEL.turn * dt));
  pet.heelYaw = hy;
  let tx: number, tz: number, ty: number, stop: number;
  {
    const f = feetOf(owner);
    // Several pets walk in a little fan behind their courier: straight behind, then left, right, further back.
    // Shepherd (M23c): in her formation instead.
    let back: number, side: number;
    if (owner.perks.formation) {
      const herd = herdOrder(s.pets, owner.id, owner.lead);
      [back, side] = heelSpot(owner.formation, Math.max(0, herd.indexOf(pet)), herd.length, owner.perks.wideBerth >= 1, owner.perks.formationBoost);
    } else [back, side] = PET_HEEL[pet.slot % PET_HEEL.length]!;
    const sx = Math.cos(hy), sz = -Math.sin(hy);
    tx = f.x - Math.sin(hy) * back + sx * side; tz = f.z - Math.cos(hy) * back + sz * side; ty = f.y; stop = 0.4;
  }
  let dx = tx - pet.pos.x, dz = tz - pet.pos.z, d = Math.hypot(dx, dz);
  // Line (M23c Shepherd): the herd keeps up anywhere, quicker, up steps, and never far behind.
  const line = owner.perks.formation >= 1 && owner.formation === 0 && pet.fetching < 0;
  // Lost: hop back to heel, or to the courier's feet, if there is ground there (not while they glide over water).
  const landing = (): Vec3 | null => {
    if (!petBlocked(world.level, tx, tz, ty, PET.step, s.broken)) return { x: tx, y: ty, z: tz };
    const f = feetOf(owner);
    return petBlocked(world.level, f.x, f.z, f.y, PET.step, s.broken) ? null : f;
  };
  if (d > (line ? HERD.lineLost : 18) && pet.fetching < 0) {
    const into = landing();
    if (into) { pet.pos = { x: into.x, y: petGroundY(world.level, into.x, into.z, into.y, line ? HERD.lineStep : PET.step), z: into.z }; return; }
  }
  // M27: a spot behind a wall or a post (the courier turned by a house): it follows its courier's feet instead.
  const fe = feetOf(owner);
  if (d > HEEL.wake && !petCanWalk(world.level, pet.pos, pet.pos.y, { x: tx, z: tz }, line ? HERD.lineStep : PET.step, s.broken)) {
    tx = fe.x; tz = fe.z; ty = fe.y; stop = PET.follow;
    dx = tx - pet.pos.x; dz = tz - pet.pos.z; d = Math.hypot(dx, dz);
  }
  // M27: it settles at its spot and stays put through small moves (no shuffling), and wakes once the spot is a step off.
  if (pet.settled && d < HEEL.wake) d = 0;
  pet.settled = d <= stop + HEEL.settle && (pet.spd ?? 0) < 1;
  const top = def.speed * bondMul(world.state, pet) * owner.perks.petSpeed * (line ? 1 + (HERD.lineSpeed - 1) * owner.perks.formationBoost : 1);
  // Arrive (slows in as it nears its spot) and speed up and slow down over a moment, not from one tick to the next.
  const want = Math.min(top, Math.max(0, d - stop) * HEEL.arrive);
  const was = pet.spd ?? 0;
  // It never runs past its spot, unless it comes in too fast to stop in a tick (the spot swung onto it): then it brakes.
  const eased = want > was ? Math.min(want, was + HEEL.accel * dt) : Math.max(want, was - HEEL.brake * dt);
  const speed = Math.min(eased, Math.max(Math.max(0, d - stop) / dt, was - HEEL.brake * dt));
  pet.spd = speed;
  pet.vel = d > 1e-3 ? { x: (dx / d) * speed, y: 0, z: (dz / d) * speed } : { x: 0, y: 0, z: 0 };
  pet.pos = stepPet(world.level, pet, dt, line ? HERD.lineStep : PET.step, world.state.broken, false);
  // Held up behind a wall at heel (a house between it and its courier): it hops back to heel, as when lost.
  if (pet.fetching < 0 && (pet.stuck ?? 0) >= PET_STUCK * 2) {
    const into = landing();
    if (into) pet.pos = { x: into.x, y: petGroundY(world.level, into.x, into.z, into.y, line ? HERD.lineStep : PET.step), z: into.z };
    delete pet.stuck; delete pet.detour;
    return;
  }
  if (speed > 0.2) pet.facing = Math.atan2(dx, dz);
}

/** Leapfrog: how fast a pet runs ahead (m/s), the steps it takes on the way (m), how near the spot it is ready, and the slowest jump it runs for (m/s). */
export const AHEAD = { run: 16, step: 1, ready: 1, speed: 3 } as const;
/** Where a pet standing at height `y` can meet its courier's back on the way down, if they are jumping on (Leapfrog); null if not, or if no pet can stand there. */
function meetAt(world: World, p: PlayerState, y: number): { x: number; z: number; t: number } | null {
  if (p.grounded || !p.jumped || p.mode === 'mantling' || p.mode === 'hooking' || p.scene || Math.hypot(p.vel.x, p.vel.z) < AHEAD.speed) return null;
  let at: { x: number; z: number; t: number } | null = null;
  // The ground under the spot may lie higher or lower than under the pet: once more from there.
  for (let i = 0, floor = y; i < 2; i++) {
    const h = p.pos.y - CAPSULE_CENTER_Y - floor - LEAPFROG.high / 2, g = MOVEMENT.gravity, d = p.vel.y * p.vel.y + 2 * g * h;
    if (d < 0) return null;
    const t = Math.max(0, p.mode === 'gliding' && p.vel.y < 0 ? h / -p.vel.y : (p.vel.y + Math.sqrt(d)) / g);
    at = { x: p.pos.x + p.vel.x * t, z: p.pos.z + p.vel.z * t, t };
    if (t > 1.6 || petBlocked(world.level, at.x, at.z, y, AHEAD.step, world.state.broken)) return null;
    floor = petGroundY(world.level, at.x, at.z, y, AHEAD.step);
  }
  return at;
}
/** Leapfrog (Wilma): when she jumps on the run, the pet at heel that bounces highest of those that can make it runs to where she comes down. */
function runAhead(world: World, pet: PetState, owner: PlayerState, dt: number): boolean {
  const s = world.state;
  const spotFor = (q: PetState) => {
    const at = meetAt(world, owner, q.pos.y);
    return at && Math.hypot(at.x - q.pos.x, at.z - q.pos.z) <= AHEAD.run * at.t + AHEAD.ready ? at : null;
  };
  const at = mayLeapfrog(s.parcels, owner.id, owner.perks) ? spotFor(pet) : null;
  const rank = (q: PetState) => getPetDef(q.kind).bounce + (q.ahead ? 100 : 0) - q.slot / 100;
  if (!at || heelPets(s.pets, owner.id).some((q) => q !== pet && rank(q) > rank(pet) && spotFor(q))) { delete pet.ahead; delete pet.frog; return false; }
  dropRoute(pet);
  const x = at.x - pet.pos.x, z = at.z - pet.pos.z, d = Math.hypot(x, z), speed = Math.min(AHEAD.run, d / dt);
  pet.ahead = true; pet.settled = false; pet.spd = 0;
  pet.vel = d > 1e-3 ? { x: (x / d) * speed, y: 0, z: (z / d) * speed } : { x: 0, y: 0, z: 0 };
  pet.pos = stepPet(world.level, pet, dt, AHEAD.step, s.broken, false);
  if (d > 0.2) pet.facing = Math.atan2(x, z);
  pet.heelYaw = owner.facing;
  if (Math.hypot(at.x - pet.pos.x, at.z - pet.pos.z) <= AHEAD.ready) pet.frog = true; else delete pet.frog;
  return true;
}

/** What a courier's pets and satchel can still take, from what the renderer and UI see (same rules as the sim). */
export function keeperRoom(
  state: { pets?: readonly { owner: number; slot?: number; kind: PetKind; errand?: number }[]; parcels: readonly { delivered: boolean; pet: boolean; bag?: boolean; stack?: boolean; petOf?: number; petSlot?: number }[] },
  id: number, satchel: number, petCarry = 0, heavyHerd = false,
): { petOwner: boolean; petRoom: number; petDuo: boolean; bagRoom: number; kind: PetKind | null } {
  // A pet out on an errand (M18) takes nothing new until it is back.
  const mine = (state.pets ?? []).filter((q) => q.owner === id);
  const free = mine.map((q) => ({ def: getPetDef(q.kind), hauls: haulsHeavy(q.kind, Boolean(getPetDef(q.kind).duo), heavyHerd), room: (q.errand ?? -1) !== -1 ? 0 : Math.max(0, carryOf(q.kind, petCarry, heavyHerd) - keptByPet(state, { owner: id, slot: q.slot ?? 0 })) }));
  const bag = state.parcels.filter((q) => !q.delivered && q.bag && !q.stack && (q.petOf ?? 0) === id).length;
  // Which pet the prompt names: the first one with room (for a small parcel), else the first.
  const named = free.find((f) => f.room > 0 && !f.def.duo) ?? free.find((f) => f.room > 0) ?? free[0];
  return {
    petOwner: mine.length > 0, petRoom: free.reduce((n, f) => n + f.room, 0),
    petDuo: free.some((f) => f.hauls && f.room > 0), bagRoom: Math.max(0, satchel - bag), kind: named?.def.id ?? null,
  };
}

/** Shop counters open today (the pet shop opens with Old Town): where a courier stands to shop. */
export const openShops = (plan: DayPlan | null | undefined): { id: string; x: number; y: number; z: number }[] =>
  plan?.drafts && !plan.round ? shopDefs.filter((sh) => (plan.open ?? []).includes(districtAt(sh.counter[0], sh.counter[2]))).map((sh) => ({ id: sh.id, ...shopFront(sh) })) : [];

/** Day time a ride costs (bus, ferry, lift): the trip itself is skipped and the clock moves on this many seconds. */
export const BUS_SECONDS = 10;

/** Where a courier stands to board at a bus stop, and where they get off (in front of the shelter). */
export const stopFront = (stop: readonly number[], out: number): Vec3 => {
  const r = (stop[3]! * Math.PI) / 180;
  return { x: stop[0]! + Math.sin(r) * out, y: stop[1]!, z: stop[2]! + Math.cos(r) * out };
};

/** Post bus stops running today (M15): both ends of the line once Fog Point is open. */
export const openStops = (plan: DayPlan | null | undefined, level: Level = baseLevel): { id: string; to: string; x: number; y: number; z: number }[] => {
  if ((!plan?.drafts && !plan?.story) || plan.story?.place) return []; // a story day somewhere else has no way out
  if (plan.story?.bus) return plan.story.bus.flatMap((id) => { const s = level.busStops?.[id]; return s ? [{ id, to: 'any', ...stopFront(s, 2.0) }] : []; });
  const open = plan.open ?? [];
  const out: { id: string; to: string; x: number; y: number; z: number }[] = [];
  // R2: a line (town and Fog Point by bus, the Island and the Skerries by ferry) runs once the region at one end is open.
  for (const [a, b] of level.busLines ?? [['town', 'fogpoint']]) {
    const sa = level.busStops?.[a!], sb = level.busStops?.[b!];
    if (!sa || !sb || !open.includes(b!)) continue;
    out.push({ id: a!, to: b!, ...stopFront(sa, 2.0) }, { id: b!, to: a!, ...stopFront(sb, 2.0) });
  }
  return out;
};

/** Travel is instant: you arrive at once and the day moves on BUS_SECONDS (no waiting out the ride). */
export function ride(world: World, p: PlayerState, to: string): void {
  p.rideTo = to;
  p.vel = { x: 0, y: 0, z: 0 };
  world.state.events.push({ tick: world.state.tick, type: 'bus', playerId: p.id, to });
  arrive(world, p);
  world.skip = Math.max(world.skip, BUS_SECONDS * TICK_RATE);
}

/** Off the bus at the other stop, with whatever they carry; their pets hop off too. */
function arrive(world: World, p: PlayerState): void {
  const stop = world.level.busStops[p.rideTo];
  if (stop) {
    const at = stopFront(stop, 2.4);
    teleportPlayer(world, p.id, { x: at.x, y: at.y + CAPSULE_CENTER_Y + 0.05, z: at.z });
    for (const pet of world.state.pets) if (pet.owner === p.id) { pet.pos = { x: at.x + 0.8 * (pet.slot - 1), y: at.y, z: at.z + 0.8 }; pet.vel = { x: 0, y: 0, z: 0 }; }
    world.state.events.push({ tick: world.state.tick, type: 'busArrive', playerId: p.id, at: p.rideTo });
  }
  p.rideTo = '';
}

/** A courier fell into the canal: back to the spawn point; whatever they held returns to its spawn. */
function respawn(world: World, p: PlayerState): void {
  const held = heldParcel(world.state.parcels, p.id);
  if (held) { resetParcel(held, THROW.lostDamage); world.state.events.push({ tick: world.state.tick, type: 'splash', parcelUid: held.uid }); }
  teleportPlayer(world, p.id, (p.id === 0 && world.story?.ashore?.()) || spawnFor(p.id, world.state.plan));
}

/** Before noon. */
/** Tip multiplier for mail that crosses regions (M15). */
export const FAR_TIP = 1.5;
/** Deliveries within this many seconds of your last one build a chain (M12). */
export const CHAIN_SECONDS = 30;
/** Tip multiplier for a chain: ×1.2 per delivery in a row, up to ×2. */
export const chainMultiplier = (streak: number): number => 1 + 0.2 * Math.min(5, Math.max(0, streak));

/** Coins for passing up a Stamp offer (M17 rounds). */
export const SKIP_COINS = 10;

/** How long this courier's chain stays open after a delivery (M17: Stamps and the satchel stretch it). */
export function chainWindowOf(
  s: { parcels: readonly { delivered: boolean; bag?: boolean; petOf?: number }[]; pets?: readonly PetState[] }, p: { id: number; perks: Perks; lead?: number },
): number {
  const inBag = s.parcels.filter((q) => !q.delivered && q.bag && q.petOf === p.id).length;
  // M22 Wilma: Shepherd's capstone (a second per pet at heel) and the pelican's job.
  const heel = s.pets ? heelPets(s.pets, p.id).length : 0;
  const pelican = s.pets ? JOB.pelicanSecs * jobOf({ pets: s.pets }, { id: p.id, perks: p.perks, lead: p.lead ?? 0 }, 'pelican') : 0;
  return CHAIN_SECONDS + p.perks.chainSecs + p.perks.expressBag * inBag + p.perks.heelChain * heel + pelican;
}

/** Shepherd (M22 Wilma): the next of her pets leads the herd. */
function nextLead(s: WorldState, p: PlayerState): void {
  const slots = s.pets.filter((q) => q.owner === p.id).map((q) => q.slot).sort((a, b) => a - b);
  if (slots.length) { p.lead = slots[(slots.indexOf(p.lead) + 1) % slots.length]!; s.events.push({ tick: s.tick, type: 'lead', playerId: p.id, slot: p.lead }); }
}

/** M22 Wilma: her pets at heel (not on an errand, not off fetching). */
export const heelPets = (pets: readonly PetState[], id: number): PetState[] => pets.filter((q) => q.owner === id && (q.errand ?? -1) === -1 && q.fetching < 0);
/** Pet jobs (M22 Wilma, her signature): what each kind does at heel, per level (the lead pet, or Shepherd's Crook: 2). */
export const JOB = { corgiReach: 0.25, goatDrift: 0.25, pelicanSecs: 1, catSecs: 5 } as const;
/** How strongly a kind of pet at heel works for her: 2 for the lead (or with Shepherd's Crook), 1 for another, 0 for none (Flock adds half). */
export function jobOf(
  s: { pets: readonly PetState[]; players?: readonly { id: number; active: boolean; perks: Perks; lead: number; pos: Vec3 }[] },
  p: { id: number; perks: Perks; lead: number; pos?: Vec3 }, kind: PetKind,
): number {
  let job = herdJobOf(s.pets, p, kind);
  // Shepherd's rank III (M23c): in co-op, her herd's jobs work for teammates close by too.
  if (s.players && p.pos) {
    for (const o of s.players) {
      if (o.id === p.id || !o.active || !o.perks.herdJobs || Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) > HERD.coop) continue;
      job = Math.max(job, herdJobOf(s.pets, o, kind));
    }
  }
  return job;
}
function herdJobOf(pets: readonly PetState[], p: { id: number; perks: Perks; lead: number }, kind: PetKind): number {
  // Dispatcher's restriction (M23c): her pets are workers, not companions.
  if (!p.perks.petJobs || p.perks.noPetJobs) return 0;
  let best = 0;
  for (const q of heelPets(pets, p.id)) if (q.kind === kind) best = Math.max(best, p.perks.crook || q.slot === p.lead ? 2 : 1);
  // Flock (M22 play-test): every job at heel works harder. Shepherd's rank III (M23c): twice as hard.
  return best * (1 + p.perks.herdJob) * (p.perks.herdJobs ? 2 : 1);
}

/** Each flourish adds this share of the base tip (M16). */
export const FLOURISH_BONUS: number = (flourishData as { bonus: number }).bonus;
export const FLOURISH_IDS: readonly string[] = (flourishData as { flourishes: { id: string }[] }).flourishes.map((f) => f.id);

/** Which style lines a delivery earned (M16): pure, from what the sim already knows at the hand-off. */
export function flourishesFor(d: {
  traits: readonly string[]; temperatureQuality: number; condition: number; onTime: boolean; streak: number; far: boolean; golden: boolean;
  /** M18: a long Air Mail throw, and how it was handed over from afar. */
  longShot?: boolean; via?: DeliveryRecord['via'];
  /** M29 step 4: puffs left (0–3); "Still warm!" needs two. Omitted: from the temperature quality. */
  puffs?: number;
  /** How they came: a fine line (`lines.ts`). */
  fine?: boolean;
}): string[] {
  const out: string[] = [];
  if ((d.traits.includes('hot') || d.traits.includes('cold')) && (d.puffs !== undefined ? d.puffs >= 2 : d.temperatureQuality >= 0.9)) out.push('warm');
  if (d.traits.includes('fragile') && d.condition >= 0.999) out.push('perfect');
  if (d.onTime) out.push('early');
  if (d.streak >= 2) out.push('chain');
  if (d.far) out.push('far');
  if (d.golden) out.push('golden');
  if (d.longShot) out.push('longshot');
  if (d.via === 'pet') out.push('goodpet');
  if (d.via === 'drop') out.push('above');
  if (d.via === 'slot') out.push('letterbox');
  if (d.via === 'swoop') out.push('swoop');
  if (d.fine) out.push('line');
  return out.filter((id) => FLOURISH_IDS.includes(id));
}

export const isMorning = (tick: number, dayLength: number) => dayFraction(tick, dayLength) < 0.5;

function deliver(world: World, p: PlayerState, parcel: ParcelState, npcId: string, now: TownNow, via?: DeliveryRecord['via']): void {
  const s = world.state;
  if (parcel.letter) { world.story?.meet(world, p, npcId); return; } // story mode: what to do with it is the courier's choice
  const remote = via !== undefined && via !== 'chain';
  // M37 Night Owl: golden hour from midday.
  const golden = isGoldenHour(dayFraction(s.tick, s.day.dayLength), p.perks.nightOwl ? Math.max(0.5, s.plan.goldenFraction) : s.plan.goldenFraction);
  const def = getParcelDef(parcel.defId);
  // M39 hand-over: it has to come down the line.
  if (parcel.task && via !== 'chain' && taskDef(s.plan.task)?.kind === 'handover') {
    if (!s.events.some((e) => e.type === 'blocked' && e.playerId === p.id && s.tick - e.tick < TICK_RATE * 2)) s.events.push({ tick: s.tick, type: 'blocked', playerId: p.id, what: 'chain' });
    return;
  }
  // M37 Last In, First Out: only what you took most recently can be handed over (a pet's own errand is not yours).
  if (p.perks.lifo && via !== 'pet' && s.parcels.some((q) => q !== parcel && !q.delivered && (q.holder === p.id || ((q.bag || q.stack || q.pet) && q.petOf === p.id)) && (q.takenAt ?? 0) > (parcel.takenAt ?? 0))) {
    if (!s.events.some((e) => e.type === 'blocked' && e.playerId === p.id && s.tick - e.tick < TICK_RATE * 2)) s.events.push({ tick: s.tick, type: 'blocked', playerId: p.id, what: 'order' });
    return;
  }
  if (def.traits.includes('secret') && watched(world.level, npcId, s.tick / TICK_RATE, s.plan.restored, now.posOf, crowdDayOf(s.plan))) {
    if (!s.events.some((e) => e.type === 'watched' && e.playerId === p.id && s.tick - e.tick < TICK_RATE * 2)) {
      s.events.push({ tick: s.tick, type: 'watched', playerId: p.id, npcId });
    }
    return;
  }
  let stars: number = scoreDelivery({ condition: parcel.condition, temperatureQuality: temperatureQuality(parcel.defId, parcel.temperature), onTime: true });
  if (stars === 0 && p.perks.sweetTalk >= 1) stars = 1;
  const R = s.plan.round;
  const k = p.perks;
  // Due times (M12): urgent parcels are due at noon; some stream parcels a few minutes after they arrive.
  const due = dueOf(s, parcel);
  // Express Lane (M18 Siri): a delivery made in the air is always on time.
  const inAir = via === 'drop' || (via === undefined && !p.grounded);
  // Rush Slot (M22 Ronja): mail through a letterbox is never late. Lost Lamb (M23c Shepherd): nor mail on a pet's back.
  // The cat at heel (M22 Wilma's pet jobs) gives her due mail a few seconds more.
  const catSecs = JOB.catSecs * jobOf(s, p, 'cat');
  const onTime = due !== undefined && (dayFraction(s.tick, s.day.dayLength) <= due + catSecs / s.day.dayLength || (inAir && k.expressLane >= 1) || (via === 'slot' && k.rushSlot >= 1) || (parcel.pet && k.lostLamb >= 1));
  const late = due !== undefined && !onTime;
  if (late && stars > 1) stars -= 1;
  // M17b: a rainbow adds a star; so does a bun eaten earlier (even to a battered parcel).
  if (stars > 0 && happening(s, 'rainbow')) stars = Math.min(3, stars + 1);
  if (p.bun) { stars = Math.min(3, stars + 1); p.bun = false; }
  // M18: how it was handed over from afar, and the stars each courier's Stamps add for that.
  const npcAt = now.posOf(npcId);
  const distance = via === 'throw' && parcel.from ? Math.hypot(parcel.from.x - npcAt.x, parcel.from.z - npcAt.z) : via === 'drop' ? Math.max(0, parcel.pos.y - npcAt.y) : 0;
  const petKind = via === 'pet' || parcel.pet ? s.pets.find((q) => q.owner === p.id && q.slot === (parcel.petSlot ?? 0))?.kind : undefined;
  const bump = (on: boolean) => { if (on && stars > 0) stars = Math.min(3, stars + 1); };
  bump(via === 'throw' && p.perks.bullseye >= 1 && distance >= k.bullseyeMin);
  // Crow's Nest (M22 Kai): Air Mail thrown from well above the recipient (`from` is at hand height, about 1 m up).
  const high = via === 'throw' && k.crowsNest >= 1 && Boolean(parcel.from) && parcel.from!.y - CAPSULE_CENTER_Y - 0.1 - npcAt.y >= k.crowsNestMin;
  bump(high);
  // Around the Corner (M23d Sharpshooter combo): a banked Air Mail.
  bump(via === 'throw' && Boolean(parcel.banked) && k.bankStar >= 1);
  bump(via === 'drop' && p.perks.highDive >= 1 && distance >= CHALLENGE_HEIGHT);
  // Flying Hand-off (M23d Sprinter combo): a delivery made mid-leap. Kingfisher (Sky Courier): a high dive drop-off gives back an air jump.
  bump(k.flyingHandOff >= 1 && p.leap && !p.grounded);
  if (k.kingfisher >= 1 && via === 'drop' && p.diving && distance >= CHALLENGE_HEIGHT && p.airJumpCount > 0) { p.airJumpCount -= 1; p.airJumpUsed = false; }
  // M22 Siri: Dive Bomb (a drop throw from 6 m up); Second Gear (a running drop past full momentum).
  bump(via === 'drop' && k.diveBomb >= 1 && Boolean(parcel.airThrow && parcel.from) && parcel.from!.y - CAPSULE_CENTER_Y - 0.1 - npcAt.y >= DIVE_BOMB);
  bump(via === 'drop' && k.secondGear >= 1 && p.stride >= SECOND_GEAR);
  bump(Boolean(petKind) && p.perks.treatPouch >= 1);
  // Busy Kennel (M23c Dispatcher's rank III): her own deliveries while 3 or more of her pets are out.
  bump(k.busyKennel >= 1 && via !== 'pet' && s.pets.filter((q) => q.owner === p.id && isOut(q)).length >= KENNEL.busyOut);
  // M22 Ronja: Hand-off (delivered within 3 s of taking it); First Class Rush (a seal from the pouch).
  bump(k.handOff >= 1 && parcel.takenAt !== undefined && s.tick - parcel.takenAt <= 3 * TICK_RATE);
  // Tower's rank III (M23c): mail off a steady stack of 6 or more.
  const tower = (via === undefined || via === 'pass' || via === 'swoop' || via === 'throw') && (parcel.stack || parcel.holder === p.id) ? towerHeight(s, p.id) : 0;
  bump(k.steadyStar >= 1 && steadyStack(p) && tower >= BALANCE.starFrom);
  // Penthouse (M23d Tower combo): mail off a stack of 8 or more. Fetch Champion: mail a pet caught from her throw.
  bump(k.penthouse >= 1 && tower >= PENTHOUSE);
  bump(k.fetchChampion >= 1 && Boolean(parcel.fetched));
  // Bulldozer's rank III (M23c): a Ram that ends at the door.
  bump(k.ramDeliver >= 1 && Boolean(p.rammed));
  // Wrecking Ball (M22 Bruno): heavy and two-person mail at full charge.
  bump(k.wreckingBall >= 1 && k.bargeTime > 0 && p.charge >= 1 && (def.traits.includes('heavy') || def.size === 'duo'));
  bump(k.sealPouch >= 1 && Boolean(parcel.pouch) && (parcel.surprise === 'seal' || parcel.surprise === 'black'));
  // M23a Kai: a Perfect release landed as Air Mail; a teammate hands over what they caught from a Quarterback.
  bump(via === 'throw' && Boolean(parcel.perfect));
  bump(Boolean(parcel.assist) && via !== 'pet');
  // Strongarm's streak (M23a): Air Mail each within 2 s of the last; every third gets a star.
  const juggles = via === 'throw' && k.throwStreak ? (p.streakAt >= 0 && s.tick - p.streakAt <= STREAK.secs * TICK_RATE ? p.streak + 1 : 1) : 0;
  if (juggles) { p.streak = juggles; p.streakAt = s.tick; }
  bump(juggles > 0 && juggles % 3 === 0);
  const urgentBonus = onTime;
  // Chain: this courier's last delivery was inside their chain time. A pet's own delivery only links with Sheepdog Trials.
  // Postbag (M23b) has no chain at all.
  const links = (via !== 'pet' || k.sheepdog >= 1) && !k.noChain;
  // Second Wind (M22 Ronja): once a day (Curtain Call, M23d: twice), a chain just past its time still holds for 4 s.
  const wind = links && p.secondWind < k.secondWind && p.chainEnds >= 0 && s.tick > p.chainEnds && s.tick <= p.chainEnds + SECOND_WIND * TICK_RATE;
  if (wind) p.secondWind += 1;
  const open = Boolean(links && p.chainEnds >= 0 && (s.tick <= p.chainEnds || wind));
  const longShot = via === 'throw' && distance >= LONG_SHOT + k.longShotMin && !def.traits.includes('heavy');
  // The Route (M23b Postbag): her next stop in order warms, and the last gets two stars (Postcode: three, in one district).
  const onRoute = parcel.route !== undefined && parcel.routeOf === p.id && p.routeNext > 0;
  const stop = onRoute && parcel.route === p.routeNext ? parcel.route! : 0;
  const routeLast = stop > 0 && stop === p.routeLen;
  if (routeLast) { bump(true); bump(true); bump(k.postcode >= 1 && p.routeDistrict !== ''); }
  // Express (M23b Rush): a stamped parcel on time, or (rank III) any delivery that isn't late while the chain is at ×2.0.
  const dayNow = dayFraction(s.tick, s.day.dayLength);
  const expressed = parcel.expressDue !== undefined;
  const express = stars > 0 && !late && (expressed ? onTime : k.expressAll >= 1 && open && chainMultiplier(p.chainLinks) >= 2);
  bump(express);
  // Photo Finish: an Express delivery in its last 5 s gets two stars more.
  const photo = express && expressed && k.photoFinish >= 1 && due !== undefined && due - dayNow <= EXPRESS.finish / s.day.dayLength;
  bump(photo); bump(photo);
  // Rapid Fire (M22 Kai): how many Air Mail in a row, each within 4 s of the last.
  const rapid = via === 'throw' && p.lastAirMail >= 0 && s.tick - p.lastAirMail <= RAPID.secs * TICK_RATE ? p.rapid + 1 : 0;
  if (via === 'throw') { p.lastAirMail = s.tick; p.rapid = rapid; }
  // Rush (M22 Ronja): late mail keeps the chain but adds no link. Sharpshooter's capstone: a Long shot adds two.
  // Same-day (M23d Rush combo): a delivery within 3 s of taking it adds a link more.
  const sameDay = k.sameDay >= 1 && !late && parcel.takenAt !== undefined && s.tick - parcel.takenAt <= 3 * TICK_RATE ? 1 : 0;
  const streak = open ? p.chainLinks + (late && k.onTimeChain ? 0 : 1) + (longShot && k.longShotLink ? 1 : 0) + (express ? 1 : 0) + sameDay : express ? 1 : 0;
  // Every third link (M17 Ronja): First Class (her signature) adds a star, Special Delivery doubles the tip.
  const third = streak > 0 && (streak + 1) % 3 === 0;
  if (third && k.firstClass && stars > 0) stars = Math.min(3, stars + 1);
  const mine = s.deliveries.filter((d) => d.playerId === p.id);
  // Round tips (M17): the parcel's tier and the day card; Bulk Rate per parcel on the courier; Gold Standard per 3-star today.
  const carried = s.parcels.filter((q) => !q.delivered && q !== parcel && (q.holder === p.id || q.holder2 === p.id || (q.bag && q.petOf === p.id))).length;
  const pp = s.plan.parcels[parcel.uid];
  const roundMul = R ? TIER_TIPS[tipTierOf(pp?.tier ?? 1, def.traits, Boolean(pp?.far), pp?.due !== undefined)]! * (R.tipMul ?? 1) * (1 + k.bulkRate * carried) * (1 + k.goldStandard * mine.filter((d) => d.stars === 3).length) : 1;
  // M18 courier tips: big mail, Bruno's stack, a pet's errand, a drop-off, a trick shot, a long shot.
  const big = def.size === 'large' || def.size === 'duo' || def.traits.includes('heavy');
  // Dispatcher (M22 Wilma): mail you hand over yourself tips less.
  // Street runs (M22 Ronja): deliveries in one district within 10 s of each other; each after the first warms.
  const district = getNpcDef(npcId).district;
  const run = k.streetRun && via !== 'pet' ? (p.runEnds >= 0 && s.tick <= p.runEnds && p.runDistrict === district ? p.runLen + 1 : 1) : 0;
  const full = satchelFull(s, p);
  const grumpy = isGrumpy(s, parcel);
  const courierMul = (grumpy ? GRUMPY.tip : 1) * (via === 'pet' ? 1 : k.ownTip) * (big && k.bigMail ? 2 : 1) * (1 + k.forklift * stackedBy(s, p.id)) * (tower && steadyStack(p) ? 1 + BALANCE.tip * towerTip(s, p, parcel) : 1) * (via === 'pet' ? 1 + k.errandTip : 1) *
    (via === 'drop' ? 1 + k.skyMail : 1) * (via === 'drop' && p.diving ? 1 + k.diveTip : 1) * (via === 'drop' && k.runningDrop >= 1 && p.stride >= 1 ? 1.25 : 1) * (p.stride >= 1 ? 1 + k.strideTip : 1) * (via === 'throw' && parcel.airThrow && k.trickShot ? 2 : 1) * (longShot ? 1 + k.longShot : 1) *
    (via === 'throw' && parcel.banked && k.bankShot ? 1 + k.bankShot : 1) * (via === 'throw' ? 1 + Math.min(RAPID.max, k.rapidFire * rapid) : 1) *
    (via === 'throw' && k.airMail ? SIGNATURE_TIP.airMail : 1) * (via === 'drop' && k.airDrop ? SIGNATURE_TIP.airDrop : 1) *
    (juggles > 1 ? 1 + Math.min(STREAK.max, STREAK.tip * (juggles - 1)) : 1) * (stop > 0 ? p.routeMul : 1) *
    (run >= 2 && full && k.paperRound ? 1 + PAPER_ROUND.tip : 1);
  const plain = stars * REWARDS.tipPerStar * k.tips * (s.plan.event === 'market' ? 1.5 : 1) * roundMul * courierMul;
  // Mail between the town and Fog Point (M15) pays half as much again.
  const farred = plain * (s.plan.parcels[parcel.uid]?.far ? FAR_TIP : 1);
  // Tips plan: a long trip (pickup to the recipient's home) and a heavy parcel pay more.
  const home = world.level.npcs.find((q) => q.id === npcId)?.pos;
  const trip = home ? Math.hypot(home[0] - parcel.spawn.x, home[2] - parcel.spawn.z) : 0;
  const distanced = farred * tipDistanceOf(trip);
  const weighed = distanced * tipWeightOf(def);
  // M29 step 4: fragile, hot and cold mail pay for the care it takes.
  const base = weighed * tipCareOf(def);
  const withGolden = base * (golden ? REWARDS.goldenTipMultiplier + k.goldenBonus : 1);
  const withDue = withGolden * (urgentBonus ? 2 : 1);
  const withStreak = withDue * chainMultiplier(streak) * (third && k.specialDelivery ? 2 : 1);
  if (grumpy && stars > 0) s.events.push({ tick: s.tick, type: 'coins', playerId: p.id, coins: GRUMPY.coins, why: 'rescue' });
  // A fine line: three different moves on the way here, without standing still.
  const fine = stars > 0 && via !== 'pet' && via !== 'chain' && isFineLine(p);
  const flourishes = stars > 0 ? flourishesFor({
    traits: def.traits, temperatureQuality: temperatureQuality(parcel.defId, parcel.temperature), puffs: puffsOf(parcel.defId, parcel.temperature), condition: parcel.condition,
    onTime: urgentBonus, streak, far: Boolean(s.plan.parcels[parcel.uid]?.far), golden, longShot, via, fine,
  }) : [];
  // M25 temperature Stamps: a hot or cold parcel handed over still warm (a 'warm' flourish) pays and warms more.
  const warm = flourishes.includes('warm');
  const flourishTip = Math.round(base * (FLOURISH_BONUS * flourishes.length + (warm ? k.warmTip : 0)));
  const tip = k.nightOwl && !golden ? 0 : Math.round(withStreak) + flourishTip + (stars > 0 ? Math.round(k.flatTip) : 0);
  const tipParts = {
    golden: Math.round(withGolden) - Math.round(base), due: Math.round(withDue) - Math.round(withGolden), streak: Math.round(withStreak) - Math.round(withDue),
    ...(farred !== plain ? { far: Math.round(farred) - Math.round(plain) } : {}),
    ...(distanced !== farred ? { distance: Math.round(distanced) - Math.round(farred) } : {}),
    ...(weighed !== distanced ? { weight: Math.round(weighed) - Math.round(distanced) } : {}),
    ...(base !== weighed ? { care: Math.round(base) - Math.round(weighed) } : {}),
    ...(flourishTip ? { flourish: flourishTip } : {}),
  };
  // Round Warmth (M17): the day card, Early Bird's first half-minute, on-time mail, the satchel.
  const myPets = s.pets.filter((q) => q.owner === p.id).length;
  const runWarmth = run >= 2 ? k.streetRun + (full ? k.theRound : 0) : 0;
  // Skyscraper (M22 Bruno): mail off a stack taller than 4.
  const towerWarmth = k.skyscraper && parcel.stack && stackedBy(s, p.id) > 4 ? k.skyscraper : 0;
  // Wrecking Ball (M22 Bruno): the first delivery soon after breaking through something.
  const smashWarmth = k.wreckingBall && p.smashedAt >= 0 && s.tick - p.smashedAt <= SMASH.warmSecs * TICK_RATE ? SMASH.warmth : 0;
  if (smashWarmth) p.smashedAt = -1;
  // Leaning Tower (M23c): a stack saved from red back to green.
  const leanWarmth = p.leanWarm ? 1 : 0;
  p.leanWarm = false;
  // Crow's Nest +1; Heave-Ho (M22 Kai): heavy and two-person Air Mail +2.
  const kaiWarmth = (high ? 1 : 0) + (via === 'throw' && k.heaveHo && big ? 2 : 0);
  // Shepherd's bonus (M22 Wilma): mail she hands over from a pet's back.
  // M23c: Toss to the Lead's lead hand-over, and Pied Piper's townsfolk walking with the herd.
  const herdPass = parcel.pet && via === 'pass';
  const piper = herdPass && k.piedPiper ? Math.min(HERD.piperMax, now.folk.filter((f) => f.id !== npcId && Math.hypot(f.x - p.pos.x, f.z - p.pos.z) <= HERD.piper).length) : 0;
  const herdWarmth = (parcel.pet && via !== 'pet' ? k.petBackWarmth : 0) + (herdPass && k.tossLead && k.herdHandOver && (parcel.petSlot ?? 0) === p.lead ? 1 : 0) + piper;
  // Stopwatch (M23b Rush): due mail beaten by 30 s or more.
  const early = k.stopwatch && onTime && due !== undefined && due - dayNow >= EXPRESS.stopwatch / s.day.dayLength ? 1 : 0;
  const suits = s.plan.paws && stars > 0 && (p.paws ?? 0) < PAWS_A_DAY ? {
    traits: def.traits, size: def.size, distance: trip, riddle: Boolean(s.plan.parcels[parcel.uid]?.quest), dropped: Boolean(parcel.down),
    thrown: via === 'throw' || via === 'drop' || via === 'slot', due: due !== undefined, night: golden || s.plan.weather === 'fog',
  } : undefined;
  const atHeel = suits ? s.pets.filter((q) => q.owner === p.id) : [];
  const born = atHeel.find((q) => matches(q.kind, suits!))?.kind;
  // M41: or one that learned the trick from another.
  const paws = born ?? atHeel.find((q) => q.trick && matches(q.trick, suits!))?.kind;
  if (paws) p.paws = (p.paws ?? 0) + 1;
  if (via !== 'pet' && via !== 'chain') { if (stars > 0) payLine(p); else p.line = 0; }
  const extraWarmth = stars > 0 ? (paws ? 1 : 0) + (fine ? 1 : 0) + k.bargainStars + (stop > 0 ? 1 : 0) + early + herdWarmth + kaiWarmth + smashWarmth + towerWarmth + leanWarmth + runWarmth + (onTime ? k.dueWarmth : 0) + (warm ? k.warmWarmth : 0) + (via === 'throw' && k.airMail ? SIGNATURE_WARMTH.airMail : 0) + (via === 'drop' && k.airDrop ? SIGNATURE_WARMTH.airDrop : 0) + (parcel.bag && !parcel.stack ? k.satchelWarmth : 0) + (myPets >= 3 ? k.kindWords : 0) + (def.size === 'duo' ? k.removals : 0) : 0;
  // M30: a round counts stars. A delivery scores its 1–3 ★ plus bonus ★ (what was round Warmth on top of the rating):
  // golden hour +1, Early Bird's first half-minute +1, on-time mail +1, a card's every-Nth-delivery star, and the
  // Wedding doubles the lot. Free play keeps Warmth (no round card, so none of the round extras).
  const nth = s.deliveries.filter((d) => d.playerId === p.id && d.stars > 0).length + 1;
  const roundBonus = R && stars > 0
    ? (golden ? 1 : 0) + (k.earlyBird && s.tick < 30 * TICK_RATE ? 1 : 0) + (R.starEvery && nth % R.starEvery === 0 ? 1 : 0)
    : 0;
  const r = { warmth: (rewardsFor(stars, golden).warmth + extraWarmth + roundBonus) * (R?.starMul ?? 1), tip };
  const byPet = parcel.pet, onCart = parcel.cart;
  parcel.holder = null;
  parcel.holder2 = null;
  parcel.pet = false;
  parcel.bag = false;
  parcel.cart = false;
  parcel.stack = false;
  parcel.flying = false;
  parcel.vel = { x: 0, y: 0, z: 0 };
  parcel.delivered = true;
  // The chain runs on from here; Encore buys daylight while it is at ×2.0.
  if (links) {
    p.chainLinks = streak;
    p.chainWindow = chainWindowOf(s, p);
    // Rush (M22 Ronja): on-time due mail stretches the chain.
    if (onTime && k.dueChain) p.chainWindow += k.dueChain;
    // Rush's rank II (M23b): an Express delivery keeps the chain open twice as long.
    if (express && k.expressRefill) p.chainWindow *= 2;
    p.chainEnds = s.tick + Math.round(p.chainWindow * TICK_RATE);
    // Sky Courier's rank III (M23a): a delivery in the air adds to the chain.
    if (k.airChainAdd && inAir) p.chainEnds += Math.round(k.airChainAdd * TICK_RATE);
  }
  // Sky Courier's capstone (M22 Siri): any delivery in the air gives back the dash and double jump.
  if (k.airRefreshAll && via !== 'pet' && inAir) refreshAir(p);
  // The Route moves on, ends (a Route of 6 doubles the next one's tips at rank III), or breaks if taken out of order.
  if (stop && routeLast) {
    p.routeDoubleNext = k.routeDouble >= 1 && p.routeLen >= 6;
    p.routeNext = 0; p.routeLen = 0; p.routeMul = 1;
    s.events.push({ tick: s.tick, type: 'route', playerId: p.id, phase: 'done' });
  } else if (stop) p.routeNext += 1;
  if (parcel.route !== undefined && !stop) {
    const owner = s.players[parcel.routeOf ?? -1];
    delete parcel.route; delete parcel.routeOf;
    if (owner && owner.routeNext > 0) breakRoute(s, owner);
  }
  delete parcel.route; delete parcel.routeOf;
  if (run) { p.runDistrict = district; p.runLen = run; p.runEnds = s.tick + RUN_SECS * TICK_RATE; }
  // Updraft (M18 Siri): every delivery throws her up into the air.
  if (k.updraft && via !== 'pet') { p.vel.y = Math.max(p.vel.y, UPDRAFT); p.grounded = false; }
  if (k.encore && chainMultiplier(streak) >= k.encoreFrom - 1e-9) s.day.dayLength += k.encore;
  if (k.momentum) refreshPerks(s, p);
  const record: DeliveryRecord = {
    parcelUid: parcel.uid, npcId, stars, warmth: r.warmth + (urgentBonus && stars > 0 ? (R?.starMul ?? 1) : 0), tip: r.tip, golden, tick: s.tick,
    ...(R && stars > 0 && r.warmth + (urgentBonus ? (R.starMul ?? 1) : 0) > stars ? { bonus: r.warmth + (urgentBonus ? (R.starMul ?? 1) : 0) - stars } : {}),
    playerId: p.id, defId: parcel.defId, urgentBonus, forPlayer: parcel.forPlayer, streak, tipParts, trip: Math.round(trip), ...(run >= 2 ? { run } : {}), ...(juggles >= 2 ? { juggle: juggles } : {}), ...(express ? { express: true } : {}), ...(stop ? { route: stop } : {}), ...(late ? { late: true } : {}),
    ...(flourishes.length ? { flourishes } : {}),
    ...(stars < 3 ? { why: shortfallReasons({ stars, condition: parcel.condition, quality: temperatureQuality(parcel.defId, parcel.temperature), traits: def.traits, late }) } : {}),
    ...(via ? { via } : {}), ...(distance ? { distance: Math.round(distance * 10) / 10 } : {}), ...(petKind ? { pet: petKind } : {}), ...(paws ? { paws } : {}), ...(paws && !born ? { taught: true as const } : {}),
  };
  s.deliveries.push(record);
  s.events.push({ tick: s.tick, type: 'delivered', playerId: p.id, record });
  // The evening at home: a happy recipient sometimes gives something back (only on days that plan finds).
  if (s.plan.finds && !s.plan.story) {
    const gift = giftFor(s.plan.seed, parcel.uid, stars, Boolean(s.plan.giftGivers?.includes(npcId)), s.plan.fetch);
    if (gift) { s.bag.push({ playerId: p.id, kind: gift, why: 'gift' }); s.events.push({ tick: s.tick, type: 'gather', playerId: p.id, kind: gift, why: 'gift', from: npcId }); }
  }
  // In the Zone (M23a Sharpshooter's rank III): a Perfect Long shot released on the gold makes his next throw a Perfect,
  // with no time limit. A Perfect that In the Zone gave doesn't arm it again.
  if (k.inTheZone && via === 'throw' && parcel.perfect && !parcel.zonePerfect && longShot && stars > 0) p.inZone = true;
  // Gold seal (M17b): 2+ stars opens an offer of three rare Stamps; buried treasure pays its coins.
  const planned = s.plan.parcels[parcel.uid];
  if (planned?.surprise === 'seal' && stars >= 2 && p.courier) offerTo(s, p, SEAL_ROUND + parcel.uid, true);
  // The black seal (M19b): a pick of two Keepsakes.
  if (planned?.surprise === 'black' && stars >= 2 && p.courier) offerTo(s, p, BLACK_ROUND + parcel.uid, 'keepsake');
  if (planned?.bonus && stars > 0) s.events.push({ tick: s.tick, type: 'coins', playerId: p.id, coins: planned.bonus, why: 'treasure' });
  // The courier's challenge (M18): done as asked, with 2+ stars, it opens an offer of their own rarer Stamps.
  if (planned?.surprise === 'challenge' && p.courier) {
    const done = stars >= 2 && challengeDone(p.courier, { condition: parcel.condition, via, distance, byPet, onCart });
    s.events.push({ tick: s.tick, type: 'challenge', playerId: p.id, parcelUid: parcel.uid, done });
    if (done) offerTo(s, p, CHALLENGE_ROUND + parcel.uid, 'courier');
  }
  const finished = questParcelDelivered(world, parcel);
  // From afar (M18) there is no one to talk to: the courier keeps going, and the stamp and coins still show.
  if (finished >= 0) p.scene = thanksScene(s, p, npcId, finished);
  else if (world.story?.delivered?.(world, p, parcel.uid)) { /* the story has words of its own for it */ }
  else if (!remote) p.scene = { npcId, stars, line: 0, lineCount: Math.max(1, reactionLines(getNpcDef(npcId), stars).length) };
  if (s.plan.drafts && s.deliveries.length % 3 === 0) openDraftRound(world);
}

// ---- Chats (M11) -------------------------------------------------------------------------------

export function startTalk(world: World, p: PlayerState, npcId: string, now: TownNow): void {
  const s = world.state;
  if (world.story?.meet(world, p, npcId)) return;
  const count = p.talkCount[npcId] ?? 0;
  const held = heldParcel(s.parcels, p.id);
  const pose = now.folk.find((f) => f.id === npcId);
  // Quests (M14) come first: bringing something back, a riddle parcel's note read out, a quest on offer.
  const back = p.quests.find((q) => getQuestDef(q.id)!.giver === npcId && stepOf(q)?.back);
  if (back) {
    const i = advanceQuest(world, p, back);
    if (i >= 0) p.scene = thanksScene(s, p, npcId, i);
    return;
  }
  const riddle = held && heldRiddle(s, held);
  if (riddle && held.recipientId !== npcId) {
    const { convo, about } = riddleTalk(s.plan.seed, p.id, npcId, held.recipientId);
    openTalk(s, p, npcId, convo, about);
    riddle.progress.known = true;
    s.events.push({ tick: s.tick, type: 'quest', playerId: riddle.owner, status: 'reveal', progress: { ...riddle.progress } });
    return;
  }
  // M21: on a round day only today's favour (sim/favours.ts) is on offer, from its giver, once.
  const offer = s.plan.story ? null : s.plan.round ? roundFavour(s, p, npcId) : questOffer({
    seed: s.plan.seed, npcId, rank: p.rank, weather: s.plan.weather, restored: s.plan.restored,
    done: p.questsDone, today: p.questsToday, active: p.quests, inTown: inTownToday(s, now),
  });
  if (offer) {
    openTalk(s, p, npcId, questOfferConvo(questDefs.indexOf(offer)), NO_ABOUT);
    p.talkCount[npcId] = count + 1;
    return;
  }
  const { convo, about } = pickTalk({
    seed: s.plan.seed, playerId: p.id, npcId, count, fraction: dayFraction(s.tick, s.day.dayLength),
    weather: s.plan.weather, event: s.plan.event, restored: s.plan.restored, rank: p.rank,
    stop: pose?.stop ?? homeStop(npcId), carryingFor: held ? held.recipientId : null,
    inTown: inTownToday(s, now), heard: p.heard,
  });
  const t = talkAt(convo);
  if (!t) return;
  p.talkCount[npcId] = count + 1;
  if (!p.heard.includes(t.id) && t.npc !== '*') p.heard.push(t.id);
  openTalk(s, p, npcId, convo, about);
}

function openTalk(s: WorldState, p: PlayerState, npcId: string, convo: number, about: number): void {
  const t = talkAt(convo)!;
  p.scene = { npcId, stars: 0, line: 0, lineCount: t.lines.length + (t.choices?.length ? 1 : 0), talk: { convo, about, choice: -1 } };
  s.events.push({ tick: s.tick, type: 'talk', playerId: p.id, npcId, convo, about });
}

const inTownToday = (s: WorldState, now: TownNow): string[] => (s.plan.schedule ? Object.keys(s.plan.schedule) : now.talkable.map((t) => t.id));

/** On days without routines everyone is at home, doing what they do there first thing. */
const homeStop = (npcId: string) => {
  const d = routineDefs[npcId]?.[0];
  return d ? { at: 0, haunt: d.haunt, doing: d.doing } : null;
};

/** On a chat's last line, waiting for PICK1/PICK2. */
export const awaitingReply = (p: { scene: PlayerState['scene'] }): boolean => {
  const sc = p.scene;
  if (!sc?.talk || sc.talk.choice >= 0) return false;
  const t = talkAt(sc.talk.convo);
  return Boolean(t?.choices?.length) && sc.line === t!.lines.length - 1;
};

function chooseReply(world: World, p: PlayerState, index: number): void {
  const s = world.state;
  const sc = p.scene!;
  const t = talkAt(sc.talk!.convo)!;
  const ch = t.choices?.[index];
  if (!ch) return;
  sc.talk!.choice = index;
  sc.line = t.lines.length;
  s.events.push({ tick: s.tick, type: 'reply', playerId: p.id, npcId: sc.npcId, choice: index });
  const q = questDefs[offeredQuest(sc.talk!.convo)];
  if (q && index === 0 && !p.quests.some((a) => a.id === q.id)) acceptQuest(world, p, q.id);
  else if (q && index === 1) {
    p.questsToday.push(q.id);
    s.events.push({ tick: s.tick, type: 'quest', playerId: p.id, status: 'decline', progress: { id: q.id, step: 0, got: 0 } });
  }
}

// ---- Quests (M14) ------------------------------------------------------------------------------

/** Today's favour on a round day (M21), if this townsperson gives it and this courier hasn't taken or done it. */
function roundFavour(s: WorldState, p: PlayerState, npcId: string): QuestDef | null {
  const f = s.plan.favour;
  const q = f ? getQuestDef(f.id) : undefined;
  if (!q || q.giver !== npcId || p.quests.some((a) => a.id === q.id) || p.questsToday.includes(q.id)) return null;
  return q;
}

function acceptQuest(world: World, p: PlayerState, id: string): void {
  const prog: QuestProgress = { id, step: 0, got: 0 };
  p.quests.push(prog);
  world.state.events.push({ tick: world.state.tick, type: 'quest', playerId: p.id, status: 'accept', progress: { ...prog } });
  startStep(world, p, prog);
}

/** A carry step's parcel waits with its sender (at their first free hand-off slot, or the post office's). */
function startStep(world: World, p: PlayerState, prog: QuestProgress): void {
  const c = stepOf(prog)?.carry;
  if (!c) return;
  let senderId = c.from;
  let spawn = freeSlot(world, senderId);
  if (!spawn) { senderId = postOf(world.state); spawn = freeSlot(world, senderId); }
  if (!spawn) { senderId = c.from; const n = world.level.npcs.find((q) => q.id === c.from)!; spawn = [...(n.handoff?.[0] ?? n.pos)] as [number, number, number]; }
  addParcel(world, { defId: c.parcel, recipientId: c.to, spawn, senderId, streamed: true, quest: { owner: p.id, id: prog.id } });
}

/** On to the next step; returns the quest's index if that finished it (-1 otherwise). */
function advanceQuest(world: World, p: PlayerState, prog: QuestProgress): number {
  const s = world.state;
  const def = getQuestDef(prog.id)!;
  prog.step += 1;
  prog.got = 0;
  prog.known = false;
  if (prog.step < def.steps.length) {
    s.events.push({ tick: s.tick, type: 'quest', playerId: p.id, status: 'progress', progress: { ...prog } });
    startStep(world, p, prog);
    return -1;
  }
  p.quests = p.quests.filter((q) => q !== prog);
  p.questsToday.push(def.id);
  // M21: a favour on a round day pays Warmth toward the target and fewer coins (sim/favours.ts), plus its Stamps.
  const pay = s.plan.round ? favourPay(def, s.plan.favour?.id === def.id ? s.plan.favour.bonus : 1) : null;
  const record: QuestRecord = {
    playerId: p.id, questId: def.id, giver: def.giver, coins: pay ? pay.coins + p.perks.favourCoins : def.reward.coins, tick: s.tick,
    ...(pay ? { warmth: pay.warmth + p.perks.favourWarmth } : {}),
    ...(def.reward.letter ? { letter: def.reward.letter } : {}),
  };
  s.questLog.push(record);
  s.events.push({ tick: s.tick, type: 'quest', playerId: p.id, status: 'done', progress: { ...prog }, record });
  // M28: on free-play days (the ones with finds) a favour also gives materials for the evening at home.
  if (s.plan.finds && !s.plan.round) for (const kind of def.reward.mats ?? []) {
    s.bag.push({ playerId: p.id, kind, why: 'gift' });
    s.events.push({ tick: s.tick, type: 'gather', playerId: p.id, kind, why: 'gift', from: def.giver });
  }
  return questDefs.indexOf(def);
}

/** The thanks at the end of a quest, from whoever it ends with. */
function thanksScene(s: WorldState, p: PlayerState, npcId: string, quest: number): PlayerState['scene'] {
  const convo = questThanksConvo(quest);
  s.events.push({ tick: s.tick, type: 'talk', playerId: p.id, npcId, convo, about: NO_ABOUT });
  return { npcId, stars: 0, line: 0, lineCount: talkAt(convo)!.lines.length, talk: { convo, about: NO_ABOUT, choice: -1 } };
}

/** A delivered quest parcel moves its courier's quest on (anyone may carry it). Returns the quest if that finished it. */
function questParcelDelivered(world: World, parcel: ParcelState): number {
  const tag = world.state.plan.parcels[parcel.uid]?.quest;
  const owner = tag ? world.state.players[tag.owner] : undefined;
  const prog = owner?.quests.find((q) => q.id === tag!.id && stepOf(q)?.carry?.parcel === parcel.defId);
  return owner && prog ? advanceQuest(world, owner, prog) : -1;
}

/** The quest behind a held riddle parcel whose recipient its courier has not found out yet. */
function heldRiddle(s: WorldState, held: ParcelState): { owner: number; progress: QuestProgress } | null {
  const tag = s.plan.parcels[held.uid]?.quest;
  const prog = tag ? s.players[tag.owner]?.quests.find((q) => q.id === tag.id) : undefined;
  return prog && stepOf(prog)?.carry?.hint && !prog.known ? { owner: tag!.owner, progress: prog } : null;
}

/** Letterboxes, flowers, shells...: a courier on a visit step collects each spot by walking up to it. */
function visitSpots(world: World, p: PlayerState): void {
  const s = world.state;
  const feet = feetOf(p);
  for (const prog of [...p.quests]) {
    if (!stepOf(prog)?.visit) continue;
    const got = visitReach(prog, feet);
    if (got === prog.got) continue;
    prog.got = got;
    if (visitDone(prog)) advanceQuest(world, p, prog);
    else s.events.push({ tick: s.tick, type: 'quest', playerId: p.id, status: 'progress', progress: { ...prog } });
  }
}

// ---- Round surprises (M17b) --------------------------------------------------------------------

/** Walk speed with coffee. */
const COFFEE_WALK = getSnack('coffee')?.walk ?? 1.3;
/** Offer numbers for gold-seal offers (kept apart from the delivery drafts' numbers), and for challenges (M18). */
const SEAL_ROUND = 1000;
const CHALLENGE_ROUND = 2000;
const BLACK_ROUND = 3000;
/** M18: an Air Mail throw this long is a Long shot (metres); Updraft's launch speed. */
export const LONG_SHOT = 10;
const UPDRAFT = 11;

/** Was a courier's challenge parcel delivered the way it asks (M18, couriers.json)? */
export function challengeDone(courier: string, d: { condition: number; via?: DeliveryRecord['via']; distance: number; byPet: boolean; onCart: boolean }): boolean {
  switch (courier) {
    case 'ronja': return d.condition >= 0.999;
    case 'kai': return d.via === 'throw' && d.distance >= CHALLENGE_DISTANCE;
    case 'wilma': return d.via === 'pet';
    case 'bruno': return d.via === undefined && !d.byPet && !d.onCart;
    case 'siri': return d.via === 'drop' && d.distance >= CHALLENGE_HEIGHT;
    default: return false;
  }
}

/** Is this happening going on now? */
export const happening = (s: { surprise?: SurpriseState }, id: HappeningId): boolean => Boolean(s.surprise?.live.some((h) => h.id === id));

/** Eat the Snack in pocket `pocket`. Only when it would do something (the ice pack needs a hot or cold parcel in hand). */
function eatSnack(s: WorldState, p: PlayerState, pocket: number): void {
  const id = p.snacks[pocket];
  const def = id ? getSnack(id) : undefined;
  if (!def) return;
  if (def.id === 'coffee') p.coffeeEnds = Math.max(p.coffeeEnds, s.tick) + Math.round((def.seconds ?? 30) * TICK_RATE);
  else if (def.id === 'icepack') {
    const held = heldParcel(s.parcels, p.id);
    const d = held ? getParcelDef(held.defId) : undefined;
    if (!held || !d || d.startTemp === undefined || !(d.traits.includes('hot') || d.traits.includes('cold'))) return;
    held.temperature = d.startTemp;
  } else if (def.id === 'map') {
    if (p.mapAll) return;
    p.mapAll = true;
  } else if (def.id === 'bun') {
    if (p.bun) return;
    p.bun = true;
  }
  p.snacks.splice(pocket, 1);
  s.events.push({ tick: s.tick, type: 'snack', playerId: p.id, snack: def.id });
}

/** The day's surprises: the gold seal arrives, happenings start on time and end when their time is up. */
function runSurprises(world: World): void {
  const s = world.state;
  const plan = s.plan.surprises!;
  const f = dayFraction(s.tick, s.day.dayLength);
  if (plan.seal && !s.surprise.seal && f >= plan.seal.at) s.surprise.seal = arriveSeal(world, plan.seal.parcel);
  if (plan.challenge && !s.surprise.challenge && f >= plan.challenge.at) s.surprise.challenge = arriveSeal(world, plan.challenge.parcel);
  if (plan.black && !s.surprise.black && f >= plan.black.at) s.surprise.black = arriveSeal(world, plan.black.parcel);
  while (s.surprise.next < plan.happenings.length && f >= plan.happenings[s.surprise.next]!.at) {
    startHappening(world, plan.happenings[s.surprise.next]!);
    s.surprise.next += 1;
  }
  // M25 A6: the weather shift, announced ahead.
  const shift = plan.shift;
  if (shift && !s.surprise.shiftDone) {
    if (!s.surprise.shiftWarned && f >= shift.at - SHIFT.warnSecs / s.day.dayLength) {
      s.surprise.shiftWarned = true;
      s.events.push({ tick: s.tick, type: 'happening', id: shift.id, phase: 'warn' });
    }
    if (f >= shift.at) { s.surprise.shiftDone = true; startHappening(world, shift); }
  }
  for (const h of [...s.surprise.live]) if (s.tick >= h.end) endHappening(world, h);
}

/** The gold seal waits with its sender (or at the post office), due a minute after it arrives. False: counters full. */
function arriveSeal(world: World, entry: Planned): boolean {
  const s = world.state;
  let senderId: string | undefined, spawn: [number, number, number] | null = null;
  for (const id of [entry.senderId, postOf(s)]) {
    if (!id || id === entry.recipientId || !world.level.npcs.some((n) => n.id === id)) continue;
    spawn = freeSlot(world, id);
    if (spawn) { senderId = id; break; }
  }
  if (!spawn) return false;
  const { dueIn, ...rest } = entry;
  // The challenge (M18) has no due time; the seal is due a minute after it arrives.
  addParcel(world, { ...rest, spawn, senderId, ...(dueIn ? { due: Math.min(0.97, (s.tick + dueIn * TICK_RATE) / (s.day.dayLength * TICK_RATE)) } : {}) });
  return true;
}

function startHappening(world: World, ph: PlannedHappening): void {
  const s = world.state;
  const def = getHappening(ph.id);
  const h: LiveHappening = { id: ph.id, start: s.tick, end: s.tick + Math.round(def.seconds * TICK_RATE) };
  const at = ph.spot ? { x: ph.spot[0], y: ph.spot[1], z: ph.spot[2] } : undefined;
  if (ph.id === 'postbox') { if (!at) return; h.spot = at; }
  else if (ph.id === 'mailbag') {
    if (!at) return;
    h.spot = at;
    h.letters = letterSpots(ph.spot!, def.letters).map(([x, y, z]) => ({ x, y, z }));
    h.got = [];
  } else if (ph.id === 'gulls') {
    // A parcel waiting with its sender, chosen by the day's seed.
    const waiting = s.parcels.filter((q) => !q.delivered && q.withSender && q.holder === null && !q.pet && !q.bag && !q.flying && !q.surprise);
    if (!waiting.length) return;
    const r = mulberry32(hashSeed(s.plan.seed, 0x9a11, s.tick));
    const q = waiting[Math.floor(r() * waiting.length)]!;
    q.pos = roofNear(world, q.pos, r);
    q.withSender = false;
    q.groundTime = 0;
    h.uid = q.uid;
    h.hadSender = true;
  } else if (ph.id === 'bottle') {
    if (!ph.parcel) return;
    addParcel(world, { ...ph.parcel, spawn: [...ph.parcel.spawn] as [number, number, number] });
  }
  s.events.push({ tick: s.tick, type: 'happening', id: ph.id, phase: 'start' });
  if (def.seconds > 0) s.surprise.live.push(h);
}

function endHappening(world: World, h: LiveHappening, playerId?: number): void {
  const s = world.state;
  s.surprise.live = s.surprise.live.filter((x) => x !== h);
  let missed = false;
  if (h.id === 'gulls' && h.uid !== undefined) {
    // Not fetched in time: it goes back to its sender.
    const q = s.parcels.find((x) => x.uid === h.uid);
    if (q && !q.delivered && q.holder === null && q.holder2 === null && !q.pet && !q.bag && !q.flying) {
      q.pos = { ...q.spawn };
      q.withSender = Boolean(h.hadSender);
      q.groundTime = 0;
      missed = true;
    }
  }
  s.events.push({ tick: s.tick, type: 'happening', id: h.id, phase: 'end', ...(playerId !== undefined ? { playerId } : {}), ...(missed ? { missed } : {}) });
}

/** Taking the gull's parcel back in time pays a reward. */
function claimHeist(s: WorldState, p: PlayerState, uid: number): void {
  const h = s.surprise.live.find((x) => x.id === 'gulls' && x.uid === uid);
  if (!h) return;
  s.events.push({ tick: s.tick, type: 'coins', playerId: p.id, coins: getHappening('gulls').coins ?? 15, why: 'heist' });
  s.surprise.live = s.surprise.live.filter((x) => x !== h);
  s.events.push({ tick: s.tick, type: 'happening', id: 'gulls', phase: 'end', playerId: p.id });
}

/** Postbox and letters: walked into. */
function walkInto(s: WorldState, p: PlayerState): void {
  const f = feetOf(p);
  const near = (v: Vec3, r: number) => Math.hypot(v.x - f.x, v.z - f.z) <= r && Math.abs(v.y - f.y) < 2;
  for (const h of [...s.surprise.live]) {
    if (h.id === 'postbox' && h.spot && near(h.spot, 1.4) && p.courier) {
      p.lucky = true;
      s.surprise.live = s.surprise.live.filter((x) => x !== h);
      s.events.push({ tick: s.tick, type: 'happening', id: 'postbox', phase: 'end', playerId: p.id });
    } else if (h.id === 'mailbag' && h.letters && h.got) {
      const def = getHappening('mailbag');
      h.letters.forEach((l, i) => {
        if (h.got!.includes(i) || !near(l, 1.1)) return;
        h.got!.push(i);
        s.events.push({ tick: s.tick, type: 'coins', playerId: p.id, coins: def.coins ?? 3, why: 'letter' });
      });
      if (h.got.length === h.letters.length) {
        s.events.push({ tick: s.tick, type: 'coins', playerId: p.id, coins: def.allCoins ?? 10, why: 'letters' });
        s.surprise.live = s.surprise.live.filter((x) => x !== h);
        s.events.push({ tick: s.tick, type: 'happening', id: 'mailbag', phase: 'end', playerId: p.id });
      }
    }
  }
}

/** Where the gull drops its parcel: a low roof or ledge a few metres off (one a courier can jump onto), else the ground. */
function roofNear(world: World, pos: Vec3, r: () => number): Vec3 {
  let best: Vec3 | null = null;
  for (let i = 0; i < 16 && !best; i++) {
    const a = r() * Math.PI * 2, d = 3 + r() * 6;
    const x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, pos.x + Math.cos(a) * d));
    const z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, pos.z + Math.sin(a) * d));
    if (districtAt(x, z) !== districtAt(pos.x, pos.z)) continue;
    let y = -Infinity;
    for (const b of world.level.boxes) {
      if (b.visual || b.hidden && b.size[1] > 9) continue;
      if (Math.abs(x - b.pos[0]) < b.size[0] / 2 - 0.3 && Math.abs(z - b.pos[2]) < b.size[2] / 2 - 0.3) y = Math.max(y, b.pos[1] + b.size[1] / 2);
    }
    if (y - pos.y >= 0.5 && y - pos.y <= 1.4) best = { x, y, z };
  }
  if (best) return best;
  const a = r() * Math.PI * 2;
  return { x: pos.x + Math.cos(a) * 4, y: pos.y, z: pos.z + Math.sin(a) * 4 };
}

// ---- Stamps ------------------------------------------------------------------------------------

/** A courier's perks: in a round their signature, skills and book (M17); otherwise rank, Stamps and the team's. */
export function perksOf(
  shared: readonly string[], p: { courier?: string; stamps: readonly string[]; skills?: readonly string[]; rank: number; gear?: readonly string[]; free?: unknown; talents?: readonly StampEffect[] },
): Perks {
  // Free play: hired kits bring their verbs but not their costs.
  if (p.talents?.length) return withEffects(roundPerks(p.courier ?? '', p.stamps, p.skills ?? [], p.gear ?? []), p.talents);
  return p.courier ? roundPerks(p.courier, p.stamps, p.skills ?? [], p.gear ?? []) : perksFor([...p.stamps, ...shared], p.rank, p.gear ?? [], Boolean(p.free));
}

export function refreshPerks(s: WorldState, p: PlayerState): void {
  p.perks = perksOf(s.shared, p);
  // Momentum (M17): quicker with every link of the chain.
  if (p.perks.momentum && p.chainLinks) p.perks.walk *= 1 + p.perks.momentum * Math.min(5, p.chainLinks);
  // Chain Letter (M19b): each link makes parcels lighter, up to half.
  if (p.perks.chainLight && p.chainLinks) p.perks.heavy /= 1 - Math.min(0.5, p.perks.chainLight * p.chainLinks);
}

function offerTo(s: WorldState, p: PlayerState, round: number, rare: boolean | 'courier' | 'keepsake' = false): void {
  // A black seal (M19b): two Keepsakes this courier hasn't got and can use.
  if (rare === 'keepsake') {
    const pool = keepsakeDefs.filter((d) => !p.stamps.includes(d.id) && usable(d, p.perks));
    const offers = drawStamps(mulberry32(hashSeed(s.plan.seed, round, p.id + 1, 0x4ee9)), pool, 2);
    if (!offers.length) return;
    p.drafts.push({ round, offers });
    s.events.push({ tick: s.tick, type: 'draft', playerId: p.id, round, offers });
    return;
  }
  // F2 free play: the hired couriers' Stamps and the general ones. Anything new or upgradable can be offered: with no
  // slot free a new Stamp goes to the collection, to be equipped in the evening.
  if (p.free) {
    const all = stampDefs.filter((d) => inFreePool(d, p.free!.couriers, p.unlocked, p.perks));
    // Useful picks first: ones that add or upgrade (a held Stamp that can only pay coins is not one).
    const fits = all.filter((d) => resolvePick(p.free!.owned, d.id).kind !== 'payout');
    const rareBoost = rare === true || p.lucky ? 3 : 1;
    p.lucky = false;
    const rng = mulberry32(hashSeed(s.plan.seed, round, p.id + 1, 0xf2ee));
    const offers = drawStamps(rng, fits, 3, rareBoost);
    // With little left to find, three cards still show: the rest are Stamps held already, which pay coins if taken.
    if (offers.length < 3) offers.push(...drawStamps(rng, all.filter((d) => !offers.includes(d.id) && !fits.includes(d)), 3 - offers.length, rareBoost));
    if (!offers.length) return;
    p.drafts.push({ round, offers });
    s.events.push({ tick: s.tick, type: 'draft', playerId: p.id, round, offers });
    return;
  }
  // The lucky postbox (M17b) makes the next ordinary offer all rares (a gold seal's offer is already).
  let allRare = rare === true;
  if (!rare && p.lucky && p.courier) { allRare = true; p.lucky = false; }
  // In a round (M17) copies stack, so nothing owned is left out; the pool is the commons and the courier's own,
  // only those they can use (M18).
  const pool = p.courier ? roundPool(p.courier, p.unlocked, p.perks) : [];
  const rares = pool.filter((d) => d.rarity === 'rare');
  // A challenge (M18) offers the courier's own uncommons and rares; M19a adds their next locked rare, an early
  // look that stays unlocked if it is in the book at the round's end.
  const early = rare === 'courier' && p.courier ? nextLocked(p.courier, p.unlocked) : undefined;
  const own = (early ? roundPool(p.courier!, [...p.unlocked, early], p.perks) : pool).filter((d) => d.courier === p.courier && d.rarity !== 'common');
  const offers = p.courier
    ? drawStamps(mulberry32(hashSeed(s.plan.seed, round, p.id + 1, 0x70d)), rare === 'courier' && own.length ? own : allRare && rares.length ? rares : pool, 3, 1, legendaryDayScale(s.plan.round?.day))
    : personalOffers(s.plan.seed, round, p.id, [...p.stamps, ...s.shared], p.rank);
  if (!offers.length) return;
  // A gold seal's offer (M19b) holds a legendary now and then, once they are open.
  if (rare === true && p.courier) {
    const r = mulberry32(hashSeed(s.plan.seed, round, p.id + 1, 0x1e6));
    const legends = legendaryPool(p.unlocked, p.perks, p.courier).filter((d) => !p.stamps.includes(d.id));
    if (legends.length && r() < LEGENDARY_CHANCE * legendaryDayScale(s.plan.round?.day)) offers[0] = legends[Math.floor(r() * legends.length)]!.id;
  }
  p.drafts.push({ round, offers });
  s.events.push({ tick: s.tick, type: 'draft', playerId: p.id, round, offers });
}

/** A draft: one shared Stamp for the team, and a pick-1-of-3 personal offer for every courier. */
export function openDraftRound(world: World): void {
  const s = world.state;
  const round = s.draftRound++;
  const shared = s.plan.round || s.players.some((q) => q.active && q.free) ? null : sharedOffer(s.plan.seed, round, [...s.shared, ...s.players.flatMap((p) => p.stamps)]);
  if (shared) {
    s.shared.push(shared);
    s.events.push({ tick: s.tick, type: 'shared', stampId: shared });
  }
  for (const p of s.players) {
    if (!p.active) continue;
    refreshPerks(s, p);
    offerTo(s, p, round);
  }
}

function pickStamp(s: WorldState, p: PlayerState, index: number): void {
  const d = p.drafts[0];
  if (!d || index >= d.offers.length) return;
  const id = d.offers[index]!;
  p.drafts.shift();
  if (p.free) {
    // F2: a new Stamp joins the collection (equipped if a slot is free); a copy upgrades to its Stamp+ wherever it is;
    // what cannot upgrade pays coins.
    const r = resolvePick(p.free.owned, id);
    if (r.kind === 'payout') { s.events.push({ tick: s.tick, type: 'skip', playerId: p.id, coins: r.coins }); return; }
    const sig = p.stamps.filter((x) => !p.free!.equipped.includes(x));
    const landed = landPick(p.free.owned, p.free.equipped, p.free.slots, r);
    p.free.owned = landed.owned;
    p.free.equipped = landed.equipped;
    p.stamps = [...sig, ...landed.equipped];
    refreshPerks(s, p);
    s.events.push({ tick: s.tick, type: 'stamp', playerId: p.id, stampId: r.kind === 'upgrade' ? r.to : id, equipped: landed.equip, ...(r.kind === 'upgrade' ? { replaces: r.from } : {}) });
    return;
  }
  if (p.courier || (!p.stamps.includes(id) && !s.shared.includes(id))) p.stamps.push(id);
  refreshPerks(s, p);
  s.events.push({ tick: s.tick, type: 'stamp', playerId: p.id, stampId: id });
  // M23: a subclass Stamp that makes 3 (or more) brings the offer to convert (again, after a "Not now").
  if (p.courier && styleOf(id) && !getStampDef(id).subclass) offerSubclass(s, p);
}

/** M23: a subclass offer is a draft of badges: pick one to convert, Skip for "Not now". */
export const isSubclassOffer = (d: { offers: readonly string[] }): boolean => d.offers.length > 0 && d.offers.every((id) => getStampDef(id).subclass);

/** M23: offer a generalist the subclasses they hold 3+ Stamps of (once at a time). */
export function offerSubclass(s: WorldState, p: PlayerState): void {
  if (!p.courier || !s.plan?.round || s.day.phase !== 'playing' || p.drafts.some(isSubclassOffer)) return;
  const offers = convertible(p.stamps).filter((d) => d.courier === p.courier).map((d) => subclassBadge(d.courier, d.id));
  if (!offers.length) return;
  p.drafts.push({ round: -1, offers });
  s.events.push({ tick: s.tick, type: 'draft', playerId: p.id, round: -1, offers });
}

function advanceClock(world: World): void {
  const s = world.state;
  if (s.day.phase !== 'playing') return;
  const story = world.story?.clock(world) ?? 'run';
  if (story === 'wait') return;
  if (story === 'end') { sunset(s); return; }
  const f = dayFraction(s.tick, s.day.dayLength);
  if (!s.day.goldenAnnounced && f >= 1 - s.plan.goldenFraction) {
    s.day.goldenAnnounced = true;
    s.events.push({ tick: s.tick, type: 'goldenHour' });
  }
  // Overtime (M19b): sunset waits while a courier's chain lasts, up to their seconds of it.
  const waits = hasEnded(f) && s.players.some((p) => p.active && p.perks.overtime > 0 && p.chainEnds >= s.tick
    && (s.day.overtime ?? 0) < p.perks.overtime * TICK_RATE);
  // Night Shift (M23c Dispatcher): and while her pets are still out, up to 10 s.
  const night = !waits && hasEnded(f) && (s.day.nightShift ?? 0) < KENNEL.nightSecs * TICK_RATE
    && s.players.some((p) => p.active && p.perks.nightShift > 0 && s.pets.some((q) => q.owner === p.id && isOut(q)));
  if (night) s.day.nightShift = (s.day.nightShift ?? 0) + 1;
  else if (waits) s.day.overtime = (s.day.overtime ?? 0) + 1;
  else if (hasEnded(f)) sunset(s);
}
function sunset(s: WorldState): void {
  s.day.phase = 'ended';
  s.players.forEach((p) => { p.scene = null; });
  s.events.push({ tick: s.tick, type: 'sunset' });
}

export interface DayResults {
  deliveredCount: number; stars: number; warmth: number; tips: number; lateMail: number;
}

export function dayResults(s: Pick<ViewState, 'deliveries' | 'parcels'>): DayResults {
  return {
    deliveredCount: s.deliveries.length,
    stars: s.deliveries.reduce((a, d) => a + d.stars, 0),
    warmth: s.deliveries.reduce((a, d) => a + d.warmth, 0),
    tips: s.deliveries.reduce((a, d) => a + d.tip, 0),
    lateMail: s.parcels.filter((p) => !p.delivered && !p.streamed && p.defId !== 'rank_letter').length,
  };
}

export function teleportPlayer(world: World, id: number, pos: Vec3): void {
  const p = world.state.players[id]!;
  p.pos = { ...pos };
  p.vel = { x: 0, y: 0, z: 0 };
  world.bodies[id]!.teleport(pos);
}

export const MAX_PLAYERS = 4;

/** Where courier `i` stands at dawn and after a fall: the day's start (M32), else the Harbour spawn; a step apart each. */
export const spawnFor = (i: number, plan?: Pick<DayPlan, 'start'> | null): Vec3 => {
  const s = plan?.start?.pos ?? baseLevel.spawn;
  return { x: s[0]! + i * 1.5, y: s[1]!, z: s[2]! };
};

/**
 * Add a player in the first free slot, or in slot `at` (ids stay within 0..MAX_PLAYERS-1).
 * Returns the id, or -1 if full.
 */
export function addPlayer(world: World, name?: string, rank = MAX_RANK, at?: number, info: CourierInfo = {}): number {
  const s = world.state;
  let id = at ?? s.players.findIndex((p) => !p.active);
  if (at !== undefined && s.players[at]?.active) return -1;
  if (id === -1) {
    if (s.players.length >= MAX_PLAYERS) return -1;
    id = s.players.length;
  }
  if (id >= MAX_PLAYERS) return -1;
  while (s.players.length < id) {
    const k = s.players.length;
    s.players.push({ ...createPlayer(k, spawnFor(k, s.plan)), active: false });
  }
  const spawn = spawnFor(id, s.plan);
  world.bodies[id] = world.physics.addPlayer(spawn);
  s.players[id] = createPlayer(id, spawn, name, rank);
  const p = s.players[id]!;
  if (info.look) p.look = { ...info.look };
  if (info.unlocked) p.unlocked = [...info.unlocked];
  if (info.gear) p.gear = [...info.gear];
  if (info.questsDone) p.questsDone = [...info.questsDone];
  applyRound(p, info);
  refreshPerks(s, p);
  if (s.plan.drafts && s.draftRound > 0 && s.day.phase === 'playing') offerTo(s, p, s.draftRound - 1);
  offerSubclass(s, p);
  return id;
}

/** What a courier's save brings into the day. */
export interface CourierInfo {
  rank?: number; look?: Look; unlocked?: readonly string[];
  /** Gear from the courier supply (M13). */
  gear?: readonly string[];
  /** Quests finished on earlier days (M14): story chains carry on from there. */
  questsDone?: readonly string[];
  /** M17 rounds: the courier played, their Stamp book so far and the skills bought. */
  courier?: string; stamps?: readonly string[]; skills?: readonly string[];
  /** Story mode: what the skills learned there change. */
  talents?: readonly StampEffect[];
  /** M17b: Snacks in the pockets at dawn. */
  snacks?: readonly string[];
  /** F2 free play: the persistent collection (`stamps` then holds the hired couriers' kit and the equipped Stamps). */
  free?: { couriers: readonly string[]; owned: readonly string[]; equipped: readonly string[]; slots: number } | null;
}

function applyRound(p: PlayerState, info: CourierInfo): void {
  if (info.courier !== undefined) p.courier = info.courier;
  if (info.stamps) p.stamps = [...info.stamps];
  if (info.skills) p.skills = [...info.skills];
  if (info.talents) p.talents = [...info.talents];
  if (info.snacks) p.snacks = info.snacks.filter((x) => getSnack(x)).slice(0, POCKETS);
  if (info.free !== undefined) p.free = info.free ? { couriers: [...info.free.couriers], owned: [...info.free.owned], equipped: [...info.free.equipped], slots: info.free.slots } : undefined;
}

/** Change a courier's rank (from their save) before the day starts. */
export function setRank(world: World, id: number, rank: number): void {
  setCourier(world, id, { rank });
}

/** Apply a courier's save (rank, cosmetics, unlocked Stamps) before the day starts. */
export function setCourier(world: World, id: number, info: CourierInfo): void {
  const p = world.state.players[id];
  if (!p) return;
  if (info.rank !== undefined) p.rank = info.rank;
  if (info.look) p.look = { ...info.look };
  if (info.unlocked) p.unlocked = [...info.unlocked];
  if (info.gear) p.gear = [...info.gear];
  if (info.questsDone) p.questsDone = [...info.questsDone];
  applyRound(p, info);
  refreshPerks(world.state, p);
  // M23: a generalist who could convert is asked at the start of the day.
  if (info.stamps) offerSubclass(world.state, p);
}

/** Remove a player: any parcel they carried drops where they stood. */
export function removePlayer(world: World, id: number): void {
  const p = world.state.players[id];
  if (!p || !p.active) return;
  const held = heldParcel(world.state.parcels, id);
  if (held) { held.holder = null; held.holder2 = null; held.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z }; }
  world.bodies[id]!.remove();
  p.active = false;
  p.scene = null;
  p.drafts = [];
}

/** Choose the day's parcels for a fixed test day (before the first tick). */
export function setParcels(world: World, ids: readonly string[]): void {
  world.state.plan = fixedPlan(world.state.day.seed, ids, world.rng, world.state.players.filter((p) => p.active).length);
  world.state.parcels = parcelsFromPlan(world.state.plan);
}
