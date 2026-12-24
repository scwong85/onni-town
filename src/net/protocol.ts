import type { StampEffect } from '../sim/stamps';
import type { TaskState } from '../sim/tasks';
import { PET_KINDS, type PetKind } from '../sim/content';
import type { ViewWild } from '../sim/view';
import { npcDefs, type Look } from '../sim/content';
import type { InputFrame } from '../sim/input';
import type { MoveMode, Scene } from '../sim/players';
import type { Vec3 } from '../sim/types';
import type { DayPlan } from '../sim/dayplan';
import type { QuestBook } from '../sim/quests';
import type { DeliveryRecord, WorldEvent } from '../sim/world';

export const PROTOCOL_VERSION = 39; // M41: three more animals, tricks taught, and a pet's kind in the snapshot
export const SNAPSHOT_EVERY = 3; // 60 Hz sim -> 20 Hz snapshots
export const INPUT_REDUNDANCY = 3; // each input packet carries the last N frames

// ---- Reliable channel: small JSON messages ------------------------------------------------------

export interface RosterEntry { id: number; name: string; rank: number; look?: Look }
/** What a courier's save says about them (sent on join and whenever it changes between days). */
export interface Profile {
  rank: number; rankTest: boolean;
  /** Gear (M13): works at once. */
  gear?: string[];
  /** The pets who come along on the next day this courier starts (protocol v10: several; see petLimit). */
  pets?: string[];
  /** M41: what those pets have learned: the learner's kind to its teacher's. */
  tricks?: Record<string, string>;
  /** Equipped cosmetics. */
  look?: Look;
  /** Locked Stamps this courier has opened, as `stamp:<id>`. */
  unlocks?: string[];
  /** Quests finished on earlier days (M14): which story step a townsperson offers. */
  questsDone?: string[];
  /** A round (M17, solo only; never sent by guests): the courier played, the Stamp book and skills bought. */
  round?: { courier: string; stamps: string[]; skills: string[]; snacks?: string[]; talents?: StampEffect[] };
  /** F2 free play: the couriers hired, every Stamp owned, the ones equipped and the slots (the host checks the ids). */
  free?: { couriers: string[]; stamps: string[]; equipped: string[]; slots: number; /** M27: Snacks cooked at home (host and solo). */ snacks?: string[] };
}

export type ReliableMsg =
  | { t: 'hello'; v: number; name: string; profile: Profile }
  | {
      t: 'welcome'; pid: number; dayLength: number; started: boolean; tick: number; day: number;
      /** Null in the lobby: the plan is made when the host starts the day. */
      plan: DayPlan | null;
      deliveries: DeliveryRecord[]; roster: RosterEntry[];
      /** Everyone's quests so far today (M14). */
      quests?: QuestBook;
      shared: string[]; stamps: Record<number, string[]>; drafts: { round: number; offers: string[] }[];
    }
  | { t: 'reject'; reason: 'full' | 'version' }
  | { t: 'roster'; roster: RosterEntry[] }
  /** A day starts (also every following day in the same session; `day` counts them). */
  | { t: 'start'; plan: DayPlan; dayLength: number; day: number; /** Everyone's Stamps at dawn (signatures too), by player. */ stamps?: Record<number, string[]> }
  | { t: 'event'; e: WorldEvent }
  | { t: 'profile'; profile: Profile };

export function isReliableMsg(x: unknown): x is ReliableMsg {
  return typeof x === 'object' && x !== null && typeof (x as { t?: unknown }).t === 'string';
}

// ---- Unreliable channel: binary input + snapshot packets ----------------------------------------

const MSG_INPUT = 1;
const MSG_SNAPSHOT = 2;

export interface SnapPlayer {
  id: number;
  /** Sequence number of the last guest input the host applied (0 for the host's own player). */
  ack: number;
  pos: Vec3;
  vel: Vec3;
  facing: number;
  mode: MoveMode;
  grounded: boolean;
  jumpHeldPrev: boolean;
  coyote: number;
  jumpBuffer: number;
  scene: Scene | null;
  boosting: boolean;
  /** 0..1 */
  throwCharge: number;
  airJumpUsed: boolean;
  wallTime: number;
  wallNx: number;
  wallNz: number;
  dashTime: number;
  dashUsed: boolean;
  dashHeldPrev: boolean;
  /** On the post bus (M15): more than 0 while riding (guests only learn whether, not how long). */
  ride?: number;
  /** M22 Bruno: the stack's sway (M23c: -1..1, to 1/127) and the barge charge (0..1, sent to 1/255). */
  sway?: number;
  charge?: number;
  /** M22 Wilma (Shepherd): the slot of the pet leading her herd (3 bits). */
  lead?: number;
  /** M22 Siri: momentum (to 1/100), in a Long Jump, diving, dashes since the last landing. */
  stride?: number;
  leap?: boolean;
  diving?: boolean;
  dashCount?: number;
  /** M23a Kai: aiming (Sharpshooter), and his Air Mail streak (Strongarm, 0..7). */
  aiming?: boolean;
  streak?: number;
  /** M23a Sharpshooter's In the Zone: his next throw is a Perfect. */
  zone?: boolean;
  /** M23c Shepherd: the herd's formation (0 Line, 1 Fan, 2 Ring; 2 bits of the verbs byte, the rest for Bruno's verbs). */
  formation?: number;
  /** M23c Tower: the stack's sway is signed (-1..1, his left to his right); braced this moment (bit 2 of the verbs byte). */
  braced?: boolean;
  /** M23c Bulldozer: ramming this moment (bit 3 of the verbs byte). */
  ramming?: boolean;
  /** M23c Dispatcher: the Dispatch board is open (flags bit 128). */
  board?: boolean;
  /** M31 Mantle: seconds left of a climb and its length (to 1/100 s), and the spot on the ledge it climbs to (to 1 cm). */
  mantle?: number;
  mantleLen?: number;
  mantleTo?: Vec3;
  /** M37 Mail Hook: seconds left of a pull (negative: cooling), where to, the last hook caught, the button last tick. */
  hookT?: number;
  hookTo?: Vec3;
  hookLast?: number;
  hookHeldPrev?: boolean;
  /** The line (two masks of moves, and how many were paid); a vault's speed (to 1/20 m/s); seconds since landing (to 1/500 s); hop, jumped, Pass spent, going downstairs. */
  line?: number;
  lineUsed?: number;
  lines?: number;
  vault?: number;
  sinceLand?: number;
  hop?: boolean;
  jumped?: boolean;
  passUsed?: boolean;
  downhill?: boolean;
  /** Moves slice 2, one byte while any is in use: Bruno's roll (to 1/31), Siri's touches (0..3), Wilma's press for the pet below. */
  roll?: number;
  up?: number;
  frogWant?: boolean;
  /** M23a Siri: seconds left of the pull-out burst and of a power slide, and until the next slide (to 1/100 s). */
  burst?: number;
  slide?: number;
  slideCd?: number;
}

export interface SnapParcel {
  /** Kai's Pass in the air. */
  pass?: boolean;
  uid: number;
  holder: number | null;
  holder2: number | null;
  delivered: boolean;
  flying: boolean;
  pet: boolean;
  /** In its courier's big satchel (M13); `petOf` says whose pet or satchel. */
  bag?: boolean;
  /** M22: in Ronja's priority pouch. */
  pouch?: boolean;
  petOf?: number;
  /** Which of that courier's pets (0: the first). */
  petSlot?: number;
  /** M18 Bruno's stack; M23a Kai's juggle (a `bag` parcel held up, not in the satchel). */
  stack?: boolean;
  /** M23b Rush: stamped Express, due at this fraction of the day (to 1/65534). */
  expressDue?: number;
  /** M23b Postbag: a stop on a Route (1–7) and whose Route it is. */
  route?: number;
  routeOf?: number;
  cart: boolean;
  withSender: boolean;
  condition: number;
  temperature: number;
  pos: Vec3;
}

const WILD_BYTES = 11;

/** M23c: `out` while on an errand or a pickup; `to`: the townsperson it is going to (a sender, then the recipient). */
export interface SnapPet { owner: number; slot: number; pos: Vec3; facing: number; moving: boolean; out?: boolean; to?: string; /** Leapfrog: waiting ahead to be jumped off. */ frog?: boolean; /** M41: what it is, so one won over or taken along mid-day is right on a guest's screen too. */ kind?: PetKind }

export interface Snapshot {
  tick: number;
  /** Which day of the session (so a late packet from yesterday is dropped). */
  day: number;
  ended: boolean;
  players: SnapPlayer[];
  parcels: SnapParcel[];
  /** Every courier's pet (M13). */
  pets: SnapPet[];
  /** M22: what Bruno has broken, as indices into the day's breakable boxes (`breakables(level)`, the same on every peer). */
  broken?: number[];
  /** M23c Road Works: the speed strips down now (x, z; to 1 cm). */
  strips?: { x: number; y: number; z: number }[];
  /** M38: animals not yet won over. */
  wild?: ViewWild[];
  /** M39: the day's task (its id comes with the plan). */
  task?: Omit<TaskState, 'id'>;
}

const TASK_RESULTS = ['open', 'passed', 'failed'] as const;
const MODES: MoveMode[] = ['grounded', 'airborne', 'gliding', 'sledding'];
const POS_SCALE = 100; // 1 cm
const TIME_SCALE = 2000; // coyote/jump-buffer windows are <= 0.12 s -> 1/2000 s steps in a u8
const q16 = (v: number) => Math.max(-32768, Math.min(32767, Math.round(v * POS_SCALE)));
const qTime = (v: number) => Math.max(0, Math.min(255, Math.round(v * TIME_SCALE)));
const npcIndex = (id: string) => Math.max(0, npcDefs.findIndex((n) => n.id === id));

const PLAYER_BYTES = 39;
/** What a courier in a scene (a hand-over, a talk) carries besides. */
const SCENE_BYTES = 8;
/** A courier's line (both masks), while there is one; and the speed of a vault in progress. */
const LINE_BYTES = 4, VAULT_BYTES = 1, MOVE_BYTES = 1;
const moving = (p: { roll?: number; up?: number; frogWant?: boolean }) => (p.roll ?? 0) > 0 || (p.up ?? 0) > 0 || Boolean(p.frogWant);
const lined = (p: { line?: number; lineUsed?: number }) => Boolean(p.line || p.lineUsed);
const vaulting = (p: { vault?: number }) => (p.vault ?? 0) > 0;
/** M37: a player on the line carries where to (flagged in the verbs byte). */
const HOOK_BYTES = 6;
const hooking = (p: { hookT?: number; hookTo?: unknown }) => (p.hookT ?? 0) > 0 && !!p.hookTo;
/** M31: a climbing player's record carries 8 more bytes (flagged in the verbs byte). */
const MANTLE_BYTES = 8;
const climbing = (p: { mantle?: number; mantleTo?: unknown }) => (p.mantle ?? 0) > 0 && !!p.mantleTo;
const NO_CONVO = 0xffff;
/** Dash time (-cooldown..+dash) is sent offset and scaled into a u8. */
const DASH_OFFSET = 0.3, DASH_SCALE = 400;
const WALL_SCALE = 1000;
const PARCEL_BYTES = 16;
const SNAP_HEADER = 10;
const PET_BYTES = 11;

export function encodeSnapshot(s: Snapshot): ArrayBuffer {
  const broken = (s.broken ?? []).filter((i) => i >= 0 && i < 255).slice(0, 255);
  const strips = (s.strips ?? []).slice(0, 255);
  const buf = new ArrayBuffer(SNAP_HEADER + s.players.length * PLAYER_BYTES + s.players.filter((p) => p.scene).length * SCENE_BYTES + s.players.filter(lined).length * LINE_BYTES + s.players.filter(vaulting).length * VAULT_BYTES + s.players.filter(moving).length * MOVE_BYTES + s.players.filter(climbing).length * MANTLE_BYTES + s.players.filter(hooking).length * HOOK_BYTES + s.parcels.length * PARCEL_BYTES + s.pets.length * PET_BYTES + 1 + broken.length + 1 + strips.length * 6 + 1 + (s.wild?.length ?? 0) * WILD_BYTES + 1 + (s.task ? 4 + s.task.helpers.length * 6 : 0));
  const v = new DataView(buf);
  let o = 0;
  v.setUint8(o++, MSG_SNAPSHOT);
  v.setUint32(o, s.tick); o += 4;
  v.setUint8(o++, s.day & 255);
  v.setUint8(o++, s.ended ? 1 : 0);
  v.setUint8(o++, s.players.length);
  v.setUint8(o++, s.parcels.length);
  v.setUint8(o++, Math.min(255, s.pets.length));
  for (const p of s.players) {
    v.setUint8(o++, p.id);
    v.setUint32(o, p.ack); o += 4;
    for (const n of [p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.y, p.vel.z]) { v.setInt16(o, q16(n)); o += 2; }
    const f = ((p.facing + Math.PI) / (2 * Math.PI)) % 1;
    v.setUint16(o, Math.round((f < 0 ? f + 1 : f) * 65535)); o += 2;
    v.setUint8(o++, Math.max(0, MODES.indexOf(p.mode)) | (p.grounded ? 4 : 0) | (p.jumpHeldPrev ? 8 : 0) | (p.scene ? 16 : 0) | (p.boosting ? 32 : 0) | (p.zone ? 64 : 0) | (p.board ? 128 : 0));
    v.setUint8(o++, Math.round(Math.max(0, Math.min(1, p.throwCharge)) * 255));
    v.setUint8(o++, qTime(p.coyote));
    v.setUint8(o++, qTime(p.jumpBuffer));
    if (p.scene) {
      for (const n of [npcIndex(p.scene.npcId), p.scene.stars, p.scene.line, p.scene.lineCount]) v.setUint8(o++, n);
      v.setUint16(o, p.scene.talk ? p.scene.talk.convo : NO_CONVO); o += 2;
      v.setUint8(o++, p.scene.talk ? p.scene.talk.about : 0);
      v.setUint8(o++, p.scene.talk && p.scene.talk.choice >= 0 ? p.scene.talk.choice : 255);
    }
    v.setUint8(o++, (p.airJumpUsed ? 1 : 0) | (p.dashUsed ? 2 : 0) | (p.mode === 'dashing' ? 4 : 0) | (p.dashHeldPrev ? 8 : 0) | ((p.ride ?? 0) > 0 ? 16 : 0) | (((p.lead ?? 0) & 7) << 5));
    v.setUint8(o++, Math.max(0, Math.min(255, Math.round((p.dashTime + DASH_OFFSET) * DASH_SCALE))));
    v.setUint8(o++, Math.max(0, Math.min(255, Math.round(p.wallTime * WALL_SCALE))));
    const wa = ((Math.atan2(p.wallNx, p.wallNz) + Math.PI) / (2 * Math.PI)) % 1;
    v.setUint8(o++, Math.round(wa * 255));
    v.setInt8(o++, Math.round(Math.max(-1, Math.min(1, p.sway ?? 0)) * 127));
    v.setUint8(o++, Math.round(Math.max(0, Math.min(1, p.charge ?? 0)) * 255));
    v.setUint8(o++, Math.round(Math.max(0, Math.min(2.55, p.stride ?? 0)) * 100));
    v.setUint8(o++, (p.leap ? 1 : 0) | (p.diving ? 2 : 0) | ((Math.min(3, p.dashCount ?? 0) & 3) << 2) | (p.aiming ? 16 : 0) | ((Math.min(7, p.streak ?? 0) & 7) << 5));
    for (const t of [p.burst, p.slide, p.slideCd]) v.setUint8(o++, Math.round(Math.max(0, Math.min(2.55, t ?? 0)) * 100));
    v.setUint8(o++, ((p.formation ?? 0) & 3) | (p.braced ? 4 : 0) | (p.ramming ? 8 : 0) | (climbing(p) ? 16 : 0) | (hooking(p) ? 32 : 0) | (p.hookHeldPrev ? 64 : 0) | (moving(p) ? 128 : 0));
    // A pull that has just ended is never sent as 0 while it cools.
    const ht = p.hookT ?? 0;
    v.setInt8(o++, ht === 0 ? 0 : Math.max(-127, Math.min(127, ht > 0 ? Math.max(1, Math.round(ht * 100)) : Math.min(-1, Math.round(ht * 100)))));
    v.setUint8(o++, ((p.hookLast ?? -1) + 1) & 255);
    v.setUint8(o++, (Math.min(3, p.lines ?? 0) & 3) | (p.hop ? 4 : 0) | (p.jumped ? 8 : 0) | (p.passUsed ? 16 : 0) | (p.downhill ? 32 : 0) | (lined(p) ? 64 : 0) | (vaulting(p) ? 128 : 0));
    v.setUint8(o++, Math.round(Math.max(0, Math.min(0.51, p.sinceLand ?? 1)) * 500));
    if (lined(p)) for (const n of [p.line ?? 0, p.lineUsed ?? 0]) { v.setUint16(o, n); o += 2; }
    if (vaulting(p)) v.setUint8(o++, Math.max(1, Math.round(Math.min(12.75, p.vault!) * 20)));
    if (moving(p)) v.setUint8(o++, Math.ceil(Math.min(1, p.roll ?? 0) * 31) | ((Math.min(3, p.up ?? 0) & 3) << 5) | (p.frogWant ? 128 : 0));
    if (hooking(p)) for (const n of [p.hookTo!.x, p.hookTo!.y, p.hookTo!.z]) { v.setInt16(o, q16(n)); o += 2; }
    if (climbing(p)) {
      for (const t of [p.mantle, p.mantleLen]) v.setUint8(o++, Math.max(1, Math.round(Math.max(0, Math.min(2.55, t ?? 0)) * 100)));
      for (const n of [p.mantleTo!.x, p.mantleTo!.y, p.mantleTo!.z]) { v.setInt16(o, q16(n)); o += 2; }
    }
  }
  for (const c of s.parcels) {
    v.setUint8(o++, c.uid);
    v.setUint8(o++, c.holder ?? 255);
    v.setUint8(o++, c.holder2 ?? 255);
    v.setUint8(o++, (c.delivered ? 1 : 0) | (c.flying ? 2 : 0) | (c.pet ? 4 : 0) | (c.cart ? 8 : 0) | (c.withSender ? 16 : 0) | (c.bag ? 32 : 0) | ((Math.max(0, c.petOf ?? 0) & 3) << 6));
    v.setUint8(o++, Math.round(Math.max(0, Math.min(1, c.condition)) * 255));
    v.setUint8(o++, Math.round(Math.max(0, Math.min(1, c.temperature)) * 255));
    v.setUint8(o++, ((c.petSlot ?? 0) & 63) | (c.stack ? 64 : 0) | (c.pouch ? 128 : 0));
    v.setUint16(o, c.expressDue === undefined ? 0xffff : Math.round(Math.max(0, Math.min(1, c.expressDue)) * 65534)); o += 2;
    v.setUint8(o++, (Math.min(7, c.route ?? 0) & 7) | ((Math.max(0, c.routeOf ?? 0) & 3) << 3) | (c.pass ? 32 : 0));
    for (const n of [c.pos.x, c.pos.y, c.pos.z]) { v.setInt16(o, q16(n)); o += 2; }
  }
  for (const pet of s.pets.slice(0, 255)) {
    v.setUint8(o++, (pet.owner & 15) | ((pet.slot & 15) << 4));
    for (const n of [pet.pos.x, pet.pos.y, pet.pos.z]) { v.setInt16(o, q16(n)); o += 2; }
    const f = ((pet.facing + Math.PI) / (2 * Math.PI)) % 1;
    v.setUint16(o, Math.round((f < 0 ? f + 1 : f) * 65535)); o += 2;
    v.setUint8(o++, (pet.moving ? 1 : 0) | (pet.out ? 2 : 0) | (pet.frog ? 4 : 0) | ((pet.kind ? PET_KINDS.indexOf(pet.kind) + 1 : 0) << 3));
    v.setUint8(o++, pet.to ? npcIndex(pet.to) + 1 : 0);
  }
  v.setUint8(o++, broken.length);
  for (const i of broken) v.setUint8(o++, i);
  v.setUint8(o++, strips.length);
  for (const q of strips) for (const n of [q.x, q.y, q.z]) { v.setInt16(o, q16(n / 10)); o += 2; }
  v.setUint8(o++, s.wild?.length ?? 0);
  for (const w of s.wild ?? []) {
    v.setUint8(o++, PET_KINDS.indexOf(w.kind));
    for (const n of [w.pos.x, w.pos.y, w.pos.z]) { v.setInt16(o, q16(n)); o += 2; }
    const f = ((w.facing + Math.PI) / (2 * Math.PI)) % 1;
    v.setUint16(o, Math.round((f < 0 ? f + 1 : f) * 65535)); o += 2;
    v.setUint8(o++, w.moving ? 1 : 0);
    v.setUint8(o++, Math.round(w.progress * 255));
  }
  v.setUint8(o++, s.task ? 1 : 0);
  if (s.task) {
    v.setUint8(o++, TASK_RESULTS.indexOf(s.task.result));
    v.setUint8(o++, s.task.saved);
    v.setUint8(o++, s.task.lost);
    v.setUint8(o++, s.task.helpers.length);
    for (const h of s.task.helpers) for (const n of [h.x, h.y, h.z]) { v.setInt16(o, q16(n)); o += 2; }
  }
  return buf;
}

export function decodeSnapshot(buf: ArrayBuffer): Snapshot {
  const v = new DataView(buf);
  let o = 0;
  if (v.getUint8(o++) !== MSG_SNAPSHOT) throw new Error('not a snapshot');
  const tick = v.getUint32(o); o += 4;
  const day = v.getUint8(o++);
  const hf = v.getUint8(o++);
  const ended = (hf & 1) !== 0;
  const np = v.getUint8(o++), nc = v.getUint8(o++), npets = v.getUint8(o++);
  const players: SnapPlayer[] = [];
  for (let i = 0; i < np; i++) {
    const id = v.getUint8(o++);
    const ack = v.getUint32(o); o += 4;
    const n: number[] = [];
    for (let k = 0; k < 6; k++) { n.push(v.getInt16(o) / POS_SCALE); o += 2; }
    const facing = (v.getUint16(o) / 65535) * 2 * Math.PI - Math.PI; o += 2;
    const flags = v.getUint8(o++);
    const throwCharge = v.getUint8(o++) / 255;
    const coyote = v.getUint8(o++) / TIME_SCALE;
    const jumpBuffer = v.getUint8(o++) / TIME_SCALE;
    let npcIdx = 0, stars = 0, line = 0, lineCount = 0, convo: number = NO_CONVO, about = 0, choice = 255;
    if (flags & 16) {
      npcIdx = v.getUint8(o++); stars = v.getUint8(o++); line = v.getUint8(o++); lineCount = v.getUint8(o++);
      convo = v.getUint16(o); o += 2;
      about = v.getUint8(o++); choice = v.getUint8(o++);
    }
    const f2 = v.getUint8(o++);
    const dashTime = v.getUint8(o++) / DASH_SCALE - DASH_OFFSET;
    const wallTime = v.getUint8(o++) / WALL_SCALE;
    const wa = (v.getUint8(o++) / 255) * 2 * Math.PI - Math.PI;
    const sway = v.getInt8(o++) / 127, charge = v.getUint8(o++) / 255;
    const stride = v.getUint8(o++) / 100, moves = v.getUint8(o++);
    const burst = v.getUint8(o++) / 100, slide = v.getUint8(o++) / 100, slideCd = v.getUint8(o++) / 100;
    const verbs = v.getUint8(o++), formation = verbs & 3, braced = (verbs & 4) !== 0, ramming = (verbs & 8) !== 0;
    const hookT = v.getInt8(o++) / 100, hookLast = v.getUint8(o++) - 1;
    const f3 = v.getUint8(o++), sinceLand = v.getUint8(o++) / 500;
    let moved = 0, lineUsed = 0;
    if (f3 & 64) { moved = v.getUint16(o); lineUsed = v.getUint16(o + 2); o += 4; }
    const vault = f3 & 128 ? v.getUint8(o++) / 20 : 0;
    const own = verbs & 128 ? v.getUint8(o++) : 0;
    let mantle = 0, mantleLen = 0;
    const mt: number[] = [];
    if (verbs & 16) {
      mantle = v.getUint8(o++) / 100; mantleLen = v.getUint8(o++) / 100;
      for (let k = 0; k < 3; k++) { mt.push(v.getInt16(o) / POS_SCALE); o += 2; }
    }
    const ht: number[] = [];
    if (verbs & 32) for (let k = 0; k < 3; k++) { ht.push(v.getInt16(o) / POS_SCALE); o += 2; }
    players.push({
      id, ack, pos: { x: n[0]!, y: n[1]!, z: n[2]! }, vel: { x: n[3]!, y: n[4]!, z: n[5]! }, facing,
      airJumpUsed: (f2 & 1) !== 0, dashUsed: (f2 & 2) !== 0, dashHeldPrev: (f2 & 8) !== 0, dashTime, wallTime,
      wallNx: Math.sin(wa), wallNz: Math.cos(wa),
      line: moved, lineUsed, lines: f3 & 3, hop: (f3 & 4) !== 0, jumped: (f3 & 8) !== 0, passUsed: (f3 & 16) !== 0, downhill: (f3 & 32) !== 0, vault, sinceLand, ...(own ? { roll: (own & 31) / 31, up: (own >> 5) & 3, frogWant: (own & 128) !== 0 } : {}),
      hookT, hookLast, hookHeldPrev: (verbs & 64) !== 0, ...(ht.length ? { hookTo: { x: ht[0]!, y: ht[1]!, z: ht[2]! } } : {}),
      mode: mantle > 0 ? 'mantling' : ht.length ? 'hooking' : f2 & 4 ? 'dashing' : MODES[flags & 3] ?? 'grounded', grounded: (flags & 4) !== 0, jumpHeldPrev: (flags & 8) !== 0,
      coyote, jumpBuffer, boosting: (flags & 32) !== 0, throwCharge, ride: f2 & 16 ? 1 : 0, sway, charge, lead: f2 >> 5, stride, leap: (moves & 1) !== 0, diving: (moves & 2) !== 0, dashCount: (moves >> 2) & 3, aiming: (moves & 16) !== 0, streak: moves >> 5, zone: (flags & 64) !== 0, board: (flags & 128) !== 0, burst, slide, slideCd, formation, braced, ramming,
      ...(mantle > 0 ? { mantle, mantleLen, mantleTo: { x: mt[0]!, y: mt[1]!, z: mt[2]! } } : {}),
      scene: flags & 16 ? { npcId: npcDefs[npcIdx]?.id ?? '', stars, line, lineCount, ...(convo !== NO_CONVO ? { talk: { convo, about, choice: choice === 255 ? -1 : choice } } : {}) } : null,
    });
  }
  const parcels: SnapParcel[] = [];
  for (let i = 0; i < nc; i++) {
    const uid = v.getUint8(o++), holder = v.getUint8(o++), holder2 = v.getUint8(o++), pf = v.getUint8(o++);
    const condition = v.getUint8(o++) / 255;
    const temperature = v.getUint8(o++) / 255;
    const slotByte = v.getUint8(o++), petSlot = slotByte & 63;
    const ex = v.getUint16(o); o += 2;
    const rb = v.getUint8(o++);
    const n: number[] = [];
    for (let k = 0; k < 3; k++) { n.push(v.getInt16(o) / POS_SCALE); o += 2; }
    parcels.push({
      uid, holder: holder === 255 ? null : holder, holder2: holder2 === 255 ? null : holder2,
      delivered: (pf & 1) !== 0, flying: (pf & 2) !== 0, pet: (pf & 4) !== 0, cart: (pf & 8) !== 0, withSender: (pf & 16) !== 0,
      ...((pf & 36) !== 0 ? { petOf: (pf >> 6) & 3 } : {}), ...((pf & 4) !== 0 && petSlot ? { petSlot } : {}), ...((pf & 32) !== 0 ? { bag: true } : {}), ...(slotByte & 128 ? { pouch: true } : {}), ...(slotByte & 64 ? { stack: true } : {}), ...(ex !== 0xffff ? { expressDue: ex / 65534 } : {}), ...(rb & 7 ? { route: rb & 7, routeOf: (rb >> 3) & 3 } : {}), ...(rb & 32 ? { pass: true } : {}), condition, temperature, pos: { x: n[0]!, y: n[1]!, z: n[2]! },
    });
  }
  const pets: SnapPet[] = [];
  for (let i = 0; i < npets; i++) {
    const ob = v.getUint8(o++), owner = ob & 15, slot = ob >> 4;
    const n: number[] = [];
    for (let k = 0; k < 3; k++) { n.push(v.getInt16(o) / POS_SCALE); o += 2; }
    const facing = (v.getUint16(o) / 65535) * 2 * Math.PI - Math.PI; o += 2;
    const pf = v.getUint8(o++), to = v.getUint8(o++);
    pets.push({ owner, slot, pos: { x: n[0]!, y: n[1]!, z: n[2]! }, facing, moving: (pf & 1) !== 0, ...(pf & 2 ? { out: true } : {}), ...(pf & 4 ? { frog: true } : {}), ...(pf >> 3 ? { kind: PET_KINDS[(pf >> 3) - 1]! } : {}), ...(to ? { to: npcDefs[to - 1]?.id } : {}) });
  }
  const broken: number[] = [];
  const nb = o < buf.byteLength ? v.getUint8(o++) : 0;
  for (let i = 0; i < nb; i++) broken.push(v.getUint8(o++));
  const strips: { x: number; y: number; z: number }[] = [];
  const ns = o < buf.byteLength ? v.getUint8(o++) : 0;
  for (let i = 0; i < ns; i++) { const x = v.getInt16(o) / 10, y = v.getInt16(o + 2) / 10, z = v.getInt16(o + 4) / 10; o += 6; strips.push({ x, y, z }); }
  const wild: ViewWild[] = [];
  const nw = o < buf.byteLength ? v.getUint8(o++) : 0;
  for (let i = 0; i < nw; i++) {
    const kind = PET_KINDS[v.getUint8(o++)]!;
    const n: number[] = [];
    for (let k = 0; k < 3; k++) { n.push(v.getInt16(o) / POS_SCALE); o += 2; }
    const facing = (v.getUint16(o) / 65535) * 2 * Math.PI - Math.PI; o += 2;
    const moving = v.getUint8(o++) === 1, progress = v.getUint8(o++) / 255;
    wild.push({ kind, pos: { x: n[0]!, y: n[1]!, z: n[2]! }, facing, moving, progress });
  }
  let task: Snapshot['task'];
  if (o < buf.byteLength && v.getUint8(o++)) {
    const result = TASK_RESULTS[v.getUint8(o++)] ?? 'open';
    const saved = v.getUint8(o++), lost = v.getUint8(o++), count = v.getUint8(o++);
    const helpers: TaskState['helpers'] = [];
    for (let i = 0; i < count; i++) { helpers.push({ x: v.getInt16(o) / POS_SCALE, y: v.getInt16(o + 2) / POS_SCALE, z: v.getInt16(o + 4) / POS_SCALE }); o += 6; }
    task = { result, saved, lost, helpers };
  }
  return { tick, day, ended, players, parcels, pets, broken, ...(strips.length ? { strips } : {}), ...(wild.length ? { wild } : {}), ...(task ? { task } : {}) };
}

const INPUT_BYTES = 14;

/** Pack the most recent frames (oldest first). `tick` carries the frame's sequence number. */
export function encodeInputs(frames: readonly InputFrame[]): ArrayBuffer {
  const buf = new ArrayBuffer(2 + frames.length * INPUT_BYTES);
  const v = new DataView(buf);
  v.setUint8(0, MSG_INPUT);
  v.setUint8(1, frames.length);
  frames.forEach((f, i) => {
    const o = 2 + i * INPUT_BYTES;
    v.setUint32(o, f.tick);
    v.setInt16(o + 4, Math.round(Math.max(-1, Math.min(1, f.moveX)) * 32767));
    v.setInt16(o + 6, Math.round(Math.max(-1, Math.min(1, f.moveZ)) * 32767));
    v.setUint32(o + 8, f.buttons >>> 0);
    v.setUint16(o + 12, f.target === undefined ? 0 : Math.min(0xffff, f.target + 1));
  });
  return buf;
}

export function decodeInputs(buf: ArrayBuffer): InputFrame[] {
  const v = new DataView(buf);
  if (v.getUint8(0) !== MSG_INPUT) throw new Error('not an input packet');
  const n = v.getUint8(1);
  const out: InputFrame[] = [];
  for (let i = 0; i < n; i++) {
    const o = 2 + i * INPUT_BYTES;
    const target = v.getUint16(o + 12);
    out.push({ tick: v.getUint32(o), moveX: v.getInt16(o + 4) / 32767, moveZ: v.getInt16(o + 6) / 32767, buttons: v.getUint32(o + 8), ...(target ? { target: target - 1 } : {}) });
  }
  return out;
}

export const packetKind = (buf: ArrayBuffer): 'input' | 'snapshot' | null => {
  if (buf.byteLength < 1) return null;
  const k = new DataView(buf).getUint8(0);
  return k === MSG_INPUT ? 'input' : k === MSG_SNAPSHOT ? 'snapshot' : null;
};
