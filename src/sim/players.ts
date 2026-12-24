import { Button, isDown, type InputFrame } from './input';
import { findHook, hookScore, HOOK, HOOKS, type HookAim } from './hook';
import { CAPSULE_CENTER_Y, MANTLE, type PlayerBody } from './physics';
import type { Look } from './content';
import type { MoveId } from './lines';
import type { Vec3 } from './types';
import { BASE_PERKS, MAX_RANK, perksFor, type Perks, type StampEffect } from './stamps';
import type { QuestProgress } from './quests';

/** Single place for movement tuning; Stamps (M5) will modify these. */
export const MOVEMENT = {
  walkSpeed: 6,
  groundAccel: 50,
  airAccel: 20,
  glideSpeed: 7,
  glideAccel: 14,
  gravity: 22,
  jumpSpeed: 8.5,
  glideFall: 2,
  terminalFall: 30,
  coyote: 0.1,
  jumpBuffer: 0.12,
  /** Jump speed when a teammate is boosting you (or on a springboard). */
  boostJumpSpeed: 13.5,
} as const;

/**
 * Kept speed: what a courier has above their running pace (from a dash, the Hook, a sled, a vault, stairs) fades
 * instead of being braked at once, as long as the stick keeps pointing roughly that way. `top`: the most that is kept
 * (m/s); `ground`, `air`: how fast it fades (m/s²); `turn`: how quickly it steers (rad/s); `aim`: a sharper turn than
 * this (cosine) brakes as before. Running downstairs adds `down` m/s² up to `downTop`.
 */
export const KEEP = { top: 10, ground: 5, air: 1, turn: 5, aim: 0.5, down: 6, downTop: 8.5, slope: 0.2 } as const;
/** Letting go of Jump on the way up cuts the jump to this speed (a hop); near the top, holding it halves gravity below `hang` m/s. */
export const HOP = { cut: 5, hang: 1.2 } as const;
/** A skip: jumping again within that many seconds of landing, on the move (or just before it, falling faster than `fall`). */
export const SKIP = { within: 0.12, speed: 4, fall: 4 } as const;
/** Ronja's vault: from this speed (m/s), over a ledge a climb would take, and out of it `gain` m/s faster; `rise` m/s up. */
export const VAULT = { speed: 4, launch: 10, up: 6.5, rise: 13, time: 0.2, reach: 0.75 } as const;

/**
 * Bruno's Roll on: running on builds it up over `time` s to `top` m/s, with wide turns (`turn` rad/s; a turn sharper than
 * `aim`, a cosine, brakes and eats it `hard` times faster). From `through` on he goes through crates and crowds. When he
 * stops it fades over `hold` s, `per` s more for each parcel he carries, `most` s at most. `speed`: he must be running (m/s).
 */
export const ROLL = { time: 1.2, top: 10, through: 0.5, turn: 3, aim: 0.3, hard: 4, bump: 6, accel: 14, hold: 0.8, per: 0.5, most: 4, speed: 4 } as const;
/**
 * Siri's Stay up: every touch above the street (landing on something at least `above` m over it at `speed` m/s or more, a
 * wall kick, a hook) makes her faster by the next of `steps` (m/s; the first is the big one, so it is felt), up to `top` m/s, until she is back on the street. Her wall
 * kick goes up at `kick` m/s.
 */
export const STAY = { steps: [2.5, 1, 1], most: 3, top: 10, kick: 10, above: 0.8, speed: 3 } as const;
/**
 * Wilma's Leapfrog: coming down within `reach` m of the pet that ran ahead, feet at most `high` m over its paws, she
 * bounces off its back (how high: `bounce` in pets.json) and on at `speed` m/s the way she steers.
 */
export const LEAPFROG = { reach: 1.5, high: 1, speed: 9.5 } as const;

/** Kick-sled (rank 3): fast and drifty; much faster on snow. */
export const SLED = { speed: 7.5, snowSpeed: 10.5, accel: 6 } as const;

/** Rank 4: a second jump in the air, and a kick off a wall you are pressed against. */
export const AIR = { airJumpMul: 0.92, wallWindow: 0.15, wallKickSpeed: 8, wallKickUp: 8.5 } as const;
/** Rank 5: a short burst of wind (once per air time, with a short cooldown on the ground); gusts lift gliders. */
export const DASH = { speed: 17, time: 0.22, cooldown: 0.3, gustLift: 6, gustAccel: 30 } as const;
export const DASH_READY = -DASH.cooldown;
/**
 * M22 Siri (Sprinter): momentum fills while she runs on without a hard turn (rad/s) or a stop, and keeps in the
 * air. A Long Jump at full momentum carries `leap` times the speed; a dive drops at `dive` m/s; Thermals lift a
 * glider at `thermal` m/s at most.
 */
export const STRIDE = { minSpeed: 0.8, hardTurn: 5, leap: 1.5, dive: 18, thermal: 1.5 } as const;
/** M23a Siri: the dive's pull-out burst (glide speed times `mul`, for `time` s); the power slide (`time` s, then `cooldown` s; speed times `mul`). */
export const PULL_OUT = { mul: 1.5, time: 1 } as const;
export const SLIDE = { time: 1, cooldown: 1.5, mul: 1.1 } as const;
/**
 * M31 Mantle: a climb takes `time` s (`stackTime` with a stack on the hands); on the ground the stick must push into the
 * ledge for `hold` s first; the stick must point within `aim` (cosine) of the wall. Rise first, then the last
 * `forward` share of the time steps onto the ledge. In the air a grab takes a ledge at most `airReach` above the
 * ground below.
 */
export const CLIMB = { airReach: 2.2, time: 0.17, stackTime: 0.35, hold: 0.04, aim: 0.6, forward: 0.35 } as const;
/** M23d Flow State: the power slide lasts this much longer, and momentum holds at least `FLOW_FLOOR` while she holds a direction. */
export const FLOW_SLIDE = 1.5, FLOW_FLOOR = 0.5;

/** Per-tick modifiers from carrying and boosting (computed by `carry.ts`; the same function runs on guests). */
export interface MoveMods {
  speedMul: number;
  noGlide: boolean;
  /** Ronja: she runs over low walls and crates without stopping. */
  vault?: boolean;
  /** Bruno's Roll on: seconds it takes to build up, and to fade once he stops. */
  roll?: { time: number; hold: number };
  /** Siri's Stay up: whether what is under her stands above the street, and how fast a wall kick sends her up. */
  stay?: { perch: boolean; kick: number };
  /** Wilma's Leapfrog: her pets waiting ahead to be jumped off (feet positions), and how fast each sends her up. */
  frogs?: readonly { x: number; y: number; z: number; up: number }[];
  jumpSpeed: number;
  /** That is a boost (a teammate or a springboard), which letting go of Jump does not cut. */
  boosted?: boolean;
  /** Two-person carry: never end the tick further than `max` metres (horizontal) from `pos`. */
  tether: { pos: Vec3; max: number } | null;
  glideSpeed: number;
  glideFall: number;
  /** Ground acceleration multiplier (snow is slippery). */
  grip: number;
  /** Added to the glide velocity (gale). */
  wind: { x: number; z: number };
  /** Kick-sled top speed, or 0 when the courier cannot sled right now. */
  sledSpeed: number;
  /** Rank 4: double jump and wall kick are allowed now. */
  airJump: boolean;
  wallKick: boolean;
  /** Rank 5: gale dash allowed now. */
  dash: boolean;
  /** Upward speed a gust gives a glider here (0 outside gusts or below rank 5). */
  gustLift: number;
  /** Nudge (m/s) from passers-by bumping into the courier; goes through the controller, so never into walls. */
  push: { x: number; z: number };
  /** Outward normals (x, z) of people the courier is touching: walking into them is cancelled (they are solid). */
  solid: readonly (readonly [number, number])[];
  /** M18: jumps allowed in the air (Cloud Nine adds one), dash speed multiplier (Slipstream), a wall kick gives the dash back (Tailspin). */
  airJumps: number;
  dashMul: number;
  tailspin: boolean;
  /**
   * M37 Mail Hook: its reach and how much of the pull's speed is kept (absent: no Hook, or hands too full to fly);
   * the loose parcel it would pull in instead, and (Hook and Line) the recipient it would hand mail to.
   */
  hook?: { reach: number; keep: number };
  hookLoose?: { reach: number; list: readonly { uid: number; x: number; y: number; z: number }[] };
  hookGive?: { id: string; x: number; y: number; z: number; reach: number };
  /** M22 Siri: seconds momentum takes to fill (0: no momentum), its top (1: full), walk bonus per full; Long Jump; Hurdler. */
  strideFill: number;
  strideMax: number;
  strideWalk: number;
  longJump: boolean;
  hurdler: boolean;
  /** M22 play-test (Sprinter): a hard turn keeps 3/4 (Cornering), a stop keeps half (Steady Pace), a ground dash fills it (Flying Start). */
  strideTurn?: boolean;
  strideStop?: boolean;
  /** M23d Flow State: momentum doesn't drop below half while she holds a direction, and a power slide lasts 50% longer. */
  flow?: boolean;
  dashStride?: boolean;
  /** M22 Siri: gale dashes per jump (Second Dash), dive (Sled held in the air), lift over a building while gliding (Thermals). */
  dashes: number;
  dive: boolean;
  thermal: number;
  /** M23a Siri: over a building a glide holds its height (Soar); letting go of a dive gives a burst; Sled at full momentum slides. */
  soar?: boolean;
  pullOut?: boolean;
  slide?: boolean;
  /** M23c Bulldozer: the Ram's speed (m/s) while it lasts; he goes straight along his facing. */
  ramSpeed?: number;
  /** M31 Mantle: seconds a climb onto a ledge takes (0: no climbing now: a two-person parcel or the cart). */
  mantle?: number;
}
export const NO_MODS: MoveMods = {
  speedMul: 1, noGlide: false, jumpSpeed: MOVEMENT.jumpSpeed, tether: null,
  glideSpeed: MOVEMENT.glideSpeed, glideFall: MOVEMENT.glideFall, grip: 1, wind: { x: 0, z: 0 }, sledSpeed: 0,
  airJump: false, wallKick: false, dash: false, gustLift: 0, push: { x: 0, z: 0 }, solid: [], airJumps: 1, dashMul: 1, tailspin: false,
  strideFill: 0, strideMax: 1, strideWalk: 0, longJump: false, hurdler: false, dashes: 1, dive: false, thermal: 0,
};

export interface Scene {
  npcId: string;
  stars: number;
  /** Index of the line currently shown. */
  line: number;
  lineCount: number;
  /**
   * A chat (M11) rather than a delivery: `convo` indexes dialogue.ts `talks`, `about` is the npcDefs index of
   * the townsperson it is about (NO_ABOUT otherwise), `choice` the reply picked (-1: none yet).
   */
  talk?: { convo: number; about: number; choice: number };
  /** A scene of story mode: storyworld.ts moves it on and knows its words. */
  story?: true;
}

export type MoveMode = 'grounded' | 'airborne' | 'gliding' | 'sledding' | 'dashing' | 'mantling' | 'hooking';

export interface PlayerState {
  id: number;
  name: string;
  /** False once a guest has left; the slot can be reused. */
  active: boolean;
  pos: Vec3;
  vel: Vec3;
  /** Yaw in radians; forward is (sin, cos) in (x, z). */
  facing: number;
  mode: MoveMode;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  jumpHeldPrev: boolean;
  /** Raw button bits from the previous tick (for press edges). */
  buttonsPrev: number;
  /** Speed at which the player touched down this tick; 0 otherwise. */
  landed: number;
  /** Active delivery dialogue, which locks this player's movement. */
  scene: Scene | null;
  /** 0..1 while THROW is held with a throwable parcel. */
  throwCharge: number;
  throwPrev: boolean;
  /** Seconds Throw has been held (a tap is a Pass). */
  tapFor?: number;
  /** Seconds left in which an Interact press still counts as a catch attempt. */
  interactBuf: number;
  /** Seconds Interact has been held while standing still with nothing to do. */
  boostHold: number;
  /** Standing ready to give a teammate a leg-up. */
  boosting: boolean;
  /** Courier rank (1–3): 1 cannot glide, 3 can sled. */
  rank: number;
  /** Personal Stamps drafted today. */
  stamps: string[];
  /** Pending Stamp drafts (oldest first): pick one of `offers` with PICK1..3. */
  drafts: { round: number; offers: string[] }[];
  /** Stamps (personal + the team's shared) folded into numbers. */
  perks: Perks;
  /** Breakages ignored so far (Butterfingers Insurance). */
  shieldUsed: number;
  /** The double jump has been used since the last landing (every one of them, with Cloud Nine: `airJumpCount`). */
  airJumpUsed: boolean;
  airJumpCount: number;
  /** Seconds left in which a jump counts as a wall kick, and the wall's outward normal (x, z). */
  wallTime: number;
  wallNx: number;
  wallNz: number;
  /** Gale dash: > 0 while dashing, counts down to DASH_READY (cooldown). */
  dashTime: number;
  /** Dashed since the last landing (all of them, with Second Dash: `dashCount`). */
  dashUsed: boolean;
  dashCount: number;
  /** M22 Siri: momentum (1: full; Second Gear goes past it), in a Long Jump, diving. */
  stride: number;
  leap: boolean;
  diving: boolean;
  /** M23a Siri: seconds left of the pull-out burst (Sky Courier) and of a power slide (Sprinter), and until the next slide. */
  burst: number;
  slide: number;
  slideCd: number;
  dashHeldPrev: boolean;
  /**
   * M31 Mantle: seconds left of a climb (0: none), its length, the ledge top (feet y) and the spot on it (x, z); how long
   * the stick has pushed into a ledge on the ground; set for the tick a climb ends (Bruno's stack sways).
   */
  mantle?: number;
  mantleLen?: number;
  mantleTo?: { x: number; y: number; z: number };
  /** How high the feet were when they last stood on something. */
  stood?: number;
  mantleHold?: number;
  mantled?: boolean;
  /** The moves made this tick (for the line); seconds since landing; a jump whose rise Jump still holds; jumped since the last landing; running downstairs. */
  did?: MoveId[];
  sinceLand?: number;
  hop?: boolean;
  jumped?: boolean;
  downhill?: boolean;
  /** Ronja's vault: the speed she leaves it with (0: a plain climb). Kai's Pass: the high jump of a catch, once per air time. */
  vault?: number;
  passUsed?: boolean;
  /** Bruno's Roll on (0..1); Siri's touches above the street (0..`STAY.most`); Wilma has pressed Jump for the pet below. */
  roll?: number;
  up?: number;
  frogWant?: boolean;
  /** A landing that will crack fragile mail unless a skip saves it: seconds left, and how hard it was. */
  crackIn?: number;
  crackAt?: number;
  /** The line (`lines.ts`): moves since the mail was picked up, moves of the lines paid today (both bit masks), how many were paid, seconds standing still and in a glide or sled. */
  line?: number;
  lineUsed?: number;
  lines?: number;
  lineStill?: number;
  lineHold?: number;
  /** M37: seconds left of a pull (negative: cooling after one), where to, the roof it ends on, the last hook caught (until landing). */
  hookT?: number;
  hookTo?: Vec3;
  hookLast?: number;
  /** What a press of the Hook would catch now, for the screen. */
  hookAim?: HookAim;
  hookHeldPrev?: boolean;
  /** M38: good matches paid today. */
  paws?: number;
  /** M37: this tick the line caught a parcel (its uid) or reached a recipient (their id). */
  hooked?: number;
  hookGave?: string;
  /** Locked Stamps this courier's save has opened (finishing rounds, stories): they can be offered. */
  unlocked: string[];
  /** Gear from the courier supply (M13): adds to Perks. */
  gear: string[];
  /** Equipped cosmetics (render only). */
  look: Look;
  /** Chats today per townsperson, and the conversation ids heard. */
  talkCount: Record<string, number>;
  heard: string[];
  /** Tick the last dialogue closed (a quick extra Interact shouldn't start a chat). */
  sceneEnd: number;
  /** On the post bus (M15): ticks left of the ride (0: not riding) and the stop it goes to. */
  ride: number;
  rideTo: string;
  /** Quests under way (M14), quests finished on earlier days (from the save), and finished or turned down today. */
  quests: QuestProgress[];
  questsDone: string[];
  questsToday: string[];
  /** M17 rounds: the courier being played ('' outside a round), movement skills bought this round. */
  courier: string;
  skills: string[];
  /** Story mode: what the skills learned there change. */
  talents?: StampEffect[];
  /** Chain (M12, per courier since M17): tick after which it breaks (-1: no chain), links so far, its length in seconds. */
  chainEnds: number;
  chainLinks: number;
  chainWindow: number;
  /** M22 Ronja's street run: its district, the tick it ends, deliveries in it; Second Wind spent today. */
  runDistrict: string;
  runEnds: number;
  runLen: number;
  /** Second Wind saves used today (M22 Ronja; Curtain Call gives two). */
  secondWind: number;
  /**
   * M22 Bruno: how far the stack leans (1: the top slides off); barge charge (1: full); facing last tick.
   * M23c Tower: the sway has a side (+ his right, - his left).
   */
  sway: number;
  charge: number;
  lastFacing: number;
  /** M22 Bruno: the tick he last broke through something (-1: not today); Wrecking Ball warms his next delivery. */
  smashedAt: number;
  /** M22 Kai: the tick of his last throw and last Air Mail (-1: none yet), and Air Mail in quick succession so far. */
  lastThrow: number;
  lastAirMail: number;
  rapid: number;
  /** M23a Sharpshooter: seconds Throw has been held standing still, and the tick Aim began (-1: not aiming). */
  aimHold: number;
  aimStart: number;
  /** M23a Strongarm: Air Mail in the current streak (each within 2 s of the last), the tick of the last, its heal spent. */
  streak: number;
  streakAt: number;
  /** M23a Sharpshooter's rank III (In the Zone): his next throw is a Perfect, however long he waits. */
  inZone: boolean;
  /**
   * M23b Postbag's Route: the next stop's number (0: no Route open), how many stops, the district if all are in one
   * ('' if not), its tip multiple (2 after a finished Route of 6), and whether the next Route gets that.
   */
  routeNext: number;
  routeLen: number;
  routeDistrict: string;
  routeMul: number;
  routeDoubleNext: boolean;
  /** M22 Wilma: the slot of her lead pet (its job at heel counts twice); Send taps cycle it while Send is off. */
  lead: number;
  /** M23c Shepherd: the herd's formation (0 Line, 1 Fan, 2 Ring), and how long Send has been held (a tap cycles, a hold picks the lead). */
  formation: number;
  sendHeld: number;
  /** M23c Dispatcher: the Dispatch board is open (solo: the day waits; co-op: she is on a break). */
  board: boolean;
  /** Play test after A7: a menu is open on this courier's screen (Button.AWAY). */
  away?: boolean;
  /** M23c Tower: the tick of his last brace (-1: none yet); the stack went red (Leaning Tower), and its save warms the next delivery. */
  braceAt: number;
  swayRed: boolean;
  leanWarm: boolean;
  /** M23c Bulldozer: seconds left of a Ram (0: none); a Ram just ended at a door (its delivery gets the star). */
  ram: number;
  rammed?: boolean;
  /** M17b Snacks: what is in the pockets, coffee's end tick (-1: none), a bun waiting for the next delivery, the map eaten. */
  snacks: string[];
  coffeeEnds: number;
  bun: boolean;
  mapAll: boolean;
  /** Found the lucky postbox (M17b): the next Stamp offer is all rares. */
  lucky: boolean;
  /** F2 free play: this courier keeps a persistent collection: the couriers hired, every Stamp owned, the ones equipped (`stamps` holds the kit and these) and how many slots there are. */
  free?: { couriers: string[]; owned: string[]; equipped: string[]; slots: number };
}

export function createPlayer(id: number, pos: Vec3, name = `Courier ${id + 1}`, rank = MAX_RANK): PlayerState {
  return {
    rank, stamps: [], drafts: [], perks: rank === MAX_RANK ? { ...BASE_PERKS } : perksFor([], rank), shieldUsed: 0,
    id, name, active: true, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, facing: 0, mode: 'airborne',
    grounded: false, coyote: 0, jumpBuffer: 0, jumpHeldPrev: false,
    buttonsPrev: 0, landed: 0, scene: null,
    throwCharge: 0, throwPrev: false, interactBuf: 0, boostHold: 0, boosting: false,
    airJumpUsed: false, airJumpCount: 0, wallTime: 0, wallNx: 0, wallNz: 0, dashTime: DASH_READY, dashUsed: false, dashHeldPrev: false, dashCount: 0, mantle: 0, mantleHold: 0, stride: 0, leap: false, diving: false, burst: 0, slide: 0, slideCd: 0,
    unlocked: [], gear: [], look: {}, talkCount: {}, heard: [], sceneEnd: -1000, ride: 0, rideTo: '',
    quests: [], questsDone: [], questsToday: [], courier: '', skills: [], chainEnds: -1, chainLinks: 0, chainWindow: 0, runDistrict: '', runEnds: -1, runLen: 0, secondWind: 0, sway: 0, charge: 0, lastFacing: 0, smashedAt: -1, lastThrow: -1, lastAirMail: -1, rapid: 0, aimHold: 0, aimStart: -1, streak: 0, streakAt: -1, inZone: false, routeNext: 0, routeLen: 0, routeDistrict: '', routeMul: 1, routeDoubleNext: false, lead: 0, formation: 0, sendHeld: 0, board: false, braceAt: -1, swayRed: false, leanWarm: false, ram: 0,
    snacks: [], coffeeEnds: -1, bun: false, mapAll: false, lucky: false,
  };
}

export function updatePlayer(p: PlayerState, input: InputFrame, dt: number, body: PlayerBody, mods: MoveMods = NO_MODS): void {
  const M = MOVEMENT;
  p.mantled = false;
  p.did = [];
  if (p.grounded) { p.jumped = false; p.passUsed = false; p.sinceLand = (p.sinceLand ?? 1) + dt; }
  if (p.grounded) p.frogWant = false;
  if (!mods.stay) p.up = 0;
  else if (p.grounded) {
    if (!mods.stay.perch) p.up = 0;
    else if ((p.sinceLand ?? 1) <= dt + 1e-6 && Math.hypot(p.vel.x, p.vel.z) >= STAY.speed) touch(p);
  }
  delete p.hooked; delete p.hookGave;
  const hookPressed = isDown(input, Button.HOOK) && !p.hookHeldPrev;
  p.hookHeldPrev = isDown(input, Button.HOOK);
  if ((p.hookT ?? 0) < 0) p.hookT = Math.min(0, p.hookT! + dt);
  if ((p.mantle ?? 0) > 0 && p.mantleTo) { climb(p, input, dt, body, mods); return; }
  // What the Hook would catch now (the screen shows it); on the line, the next hook: a press goes straight on to it.
  p.hookAim = aimHook(p, input, body, mods);
  if ((p.hookT ?? 0) > 0 && p.hookTo) { if (hookPressed && cast(p) && mods.stay) touch(p); pull(p, input, dt, body, mods.hook?.keep ?? HOOK.keep); return; }
  if (hookPressed && (p.hookT ?? 0) === 0 && cast(p)) { if (mods.stay) touch(p); pull(p, input, dt, body, mods.hook!.keep); return; }
  let dx = input.moveX, dz = input.moveZ;
  const len = Math.hypot(dx, dz);
  if (len > 1) { dx /= len; dz /= len; }
  const hasInput = len > 1e-3;
  const facedBefore = p.facing;
  if (hasInput) p.facing = Math.atan2(dx, dz);
  let turn = Math.abs(p.facing - facedBefore);
  if (turn > Math.PI) turn = 2 * Math.PI - turn;

  const jumpHeld = isDown(input, Button.JUMP);
  const jumpPressed = jumpHeld && !p.jumpHeldPrev;
  p.jumpHeldPrev = jumpHeld;
  p.jumpBuffer = jumpPressed ? M.jumpBuffer : Math.max(0, p.jumpBuffer - dt);
  p.coyote = p.grounded ? M.coyote : Math.max(0, p.coyote - dt);

  p.wallTime = Math.max(0, p.wallTime - dt);
  // Just above the ground after a jump, a press is meant for the landing (a skip), not an air jump or the umbrella.
  let landing = false;
  if (p.jumpBuffer > 0 && !p.grounded && p.jumped && p.vel.y < -SKIP.fall && Math.hypot(p.vel.x, p.vel.z) >= SKIP.speed) {
    const g = body.floor(p.pos);
    landing = g !== null && p.pos.y - CAPSULE_CENTER_Y - g <= -p.vel.y * M.jumpBuffer * 0.8;
  }
  // Leapfrog (Wilma): a press on the way (falling, if she has a double jump left) is for the pet that ran ahead of her.
  if (jumpPressed && !p.grounded && p.coyote <= 0 && mods.frogs && (p.vel.y < 0 || !mods.airJump || p.airJumpUsed)) p.frogWant = true;
  const wanted = Boolean(p.frogWant && mods.frogs?.length);
  const feetY = p.pos.y - CAPSULE_CENTER_Y;
  // Without an umbrella to open, keeping Jump held will do as well.
  const frog = !p.grounded && p.vel.y < 0 && (wanted || (jumpHeld && mods.noGlide))
    ? mods.frogs?.find((f) => Math.hypot(f.x - p.pos.x, f.z - p.pos.z) <= LEAPFROG.reach && feetY - f.y <= LEAPFROG.high && feetY >= f.y - 0.2) : undefined;
  if (frog) {
    const v = Math.hypot(p.vel.x, p.vel.z);
    if (hasInput) { const s = Math.max(v, LEAPFROG.speed) / Math.hypot(dx, dz); p.vel.x = dx * s; p.vel.z = dz * s; }
    p.vel.y = frog.up;
    p.did.push('leapfrog'); p.frogWant = false; p.hop = false; p.jumped = true; p.jumpBuffer = 0; p.diving = false;
    p.airJumpUsed = false; p.airJumpCount = 0; p.dashUsed = false; p.dashCount = 0;
  } else if (p.jumpBuffer > 0 && p.coyote > 0) {
    if (p.grounded && (p.sinceLand ?? 1) <= SKIP.within && Math.hypot(p.vel.x, p.vel.z) >= SKIP.speed) p.did.push('skip');
    if (mods.boosted) p.did.push('spring');
    p.hop = !mods.boosted; p.jumped = true;
    p.vel.y = mods.jumpSpeed;
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.grounded = false;
    // Long Jump (M22 Siri): at full momentum the jump carries much further.
    if (mods.longJump && p.stride >= 1) {
      // From running pace, however fast she already is: leaps on leaps do not add up.
      const v = Math.hypot(p.vel.x, p.vel.z), run = M.walkSpeed * mods.speedMul * (1 + mods.strideWalk * p.stride);
      const k = v > 1e-6 ? Math.max(1, (Math.min(v, run) * STRIDE.leap) / v) : 1;
      p.leap = true; p.vel.x *= k; p.vel.z *= k;
    }
  } else if (jumpPressed && !p.grounded && mods.airJump && !landing && !wanted && !p.airJumpUsed && p.dashTime <= 0) {
    // Double jump first (it climbs a ledge you are pressed against); once it is spent, a wall kick.
    p.did.push('double'); p.hop = false; p.jumped = true;
    p.vel.y = mods.jumpSpeed * AIR.airJumpMul;
    p.airJumpCount = (p.airJumpCount ?? 0) + 1;
    p.airJumpUsed = p.airJumpCount >= mods.airJumps;
    p.jumpBuffer = 0;
  } else if (jumpPressed && !p.grounded && mods.wallKick && !wanted && p.wallTime > 0) {
    // Wall kick: up and away from the wall; the double jump comes back.
    p.did.push('kick'); p.hop = false; p.jumped = true;
    p.vel.y = mods.stay ? mods.stay.kick : AIR.wallKickUp;
    p.vel.x = p.wallNx * AIR.wallKickSpeed;
    p.vel.z = p.wallNz * AIR.wallKickSpeed;
    p.facing = Math.atan2(p.wallNx, p.wallNz);
    p.wallTime = 0;
    p.jumpBuffer = 0;
    p.airJumpUsed = false;
    p.airJumpCount = 0;
    // Tailspin (M18 Siri): the kick gives the dash back.
    if (mods.tailspin) p.dashUsed = false;
    if (mods.stay) touch(p, true);
  }

  // A hop: letting go on the way up cuts the jump short.
  if (p.hop && !p.grounded) {
    if (p.vel.y <= 0) p.hop = false;
    else if (!jumpHeld) { p.vel.y = Math.min(p.vel.y, HOP.cut); p.hop = false; }
  }

  // Gale dash: a burst along the facing (or stick) direction.
  const dashHeld = isDown(input, Button.DASH);
  const dashPressed = dashHeld && !p.dashHeldPrev;
  p.dashHeldPrev = dashHeld;
  if (dashPressed && mods.dash && !p.dashUsed && p.dashTime <= DASH_READY + 1e-6) {
    p.dashTime = DASH.time;
    p.did.push('dash');
    // Second Dash (M22 Siri): more than one per jump.
    p.dashCount = (p.dashCount ?? 0) + 1;
    p.dashUsed = p.grounded || p.dashCount >= (mods.dashes ?? 1);
    if (hasInput) p.facing = Math.atan2(dx, dz);
  } else p.dashTime = Math.max(DASH_READY, p.dashTime - dt);
  const dashing = p.dashTime > 0;

  // Dive (M22 Siri): Sled held in the air drops her fast; she can't glide until she lands.
  // Sky Courier (M23a): letting go of Sled pulls out of the dive with a burst of glide speed.
  p.burst = Math.max(0, (p.burst ?? 0) - dt);
  if (mods.pullOut && p.diving && !p.grounded && !isDown(input, Button.SLED)) { p.diving = false; p.burst = PULL_OUT.time; }
  if (mods.dive && !p.grounded && !dashing && isDown(input, Button.SLED)) { if (!p.diving) p.did.push('dive'); p.diving = true; }
  // Power slide (M23a Sprinter): Sled at full momentum; it ends in the air or after its time.
  p.slide = Math.max(0, (p.slide ?? 0) - dt); p.slideCd = Math.max(0, (p.slideCd ?? 0) - dt);
  if (mods.slide && p.grounded && !dashing && (p.stride ?? 0) >= 1 && p.slideCd <= 0 && isDown(input, Button.SLED)) { const t = SLIDE.time * (mods.flow ? FLOW_SLIDE : 1); p.slide = t; p.slideCd = t + SLIDE.cooldown; }
  if (!p.grounded) p.slide = 0;
  const sliding = p.slide > 0;
  const thermal = mods.thermal ?? 0;
  const gliding = !landing && !wanted && !dashing && !p.diving && !p.grounded && (p.vel.y < 0 || mods.gustLift > 0 || thermal > 0) && jumpHeld && !mods.noGlide;
  const sledding = !dashing && p.grounded && isDown(input, Button.SLED) && mods.sledSpeed > 0 && !mods.slide;

  // Horizontal: approach a target velocity.
  let tx: number, tz: number, accel: number;
  if (dashing) {
    const ds = DASH.speed * (mods.dashMul ?? 1);
    tx = Math.sin(p.facing) * ds + mods.wind.x; tz = Math.cos(p.facing) * ds + mods.wind.z;
    accel = 1e4;
  } else if ((mods.ramSpeed ?? 0) > 0) {
    // The Ram (M23c Bulldozer): straight ahead, at once.
    tx = Math.sin(p.facing) * mods.ramSpeed!; tz = Math.cos(p.facing) * mods.ramSpeed!;
    accel = 1e4;
  } else if (sliding) {
    // The slide keeps on along her facing at a full run's speed, a little faster.
    const ss = M.walkSpeed * mods.speedMul * (1 + (mods.strideWalk ?? 0) * Math.max(1, p.stride ?? 0)) * SLIDE.mul;
    tx = Math.sin(p.facing) * ss; tz = Math.cos(p.facing) * ss;
    accel = M.groundAccel;
  } else if (gliding && mods.gustLift > 0) {
    // Riding a gust: hover upwards, steering gently with the stick.
    tx = dx * mods.glideSpeed * 0.5 + mods.wind.x; tz = dz * mods.glideSpeed * 0.5 + mods.wind.z;
    accel = M.glideAccel;
  } else if (gliding || sledding) {
    const gx = hasInput ? dx : Math.sin(p.facing);
    const gz = hasInput ? dz : Math.cos(p.facing);
    const gl = Math.hypot(gx, gz) || 1;
    let speed = gliding ? upSpeed(p, mods.glideSpeed * (p.burst > 0 ? PULL_OUT.mul : 1)) : mods.sledSpeed;
    // Slung by the Hook: the umbrella carries the speed on and loses it slowly.
    const now = Math.hypot(p.vel.x, p.vel.z);
    if (gliding && (p.hookLast ?? -1) >= 0 && now > speed && (gx * p.vel.x + gz * p.vel.z) / (gl * now) > KEEP.aim) speed = Math.max(speed, now - HOOK.glideFade * dt);
    tx = (gx / gl) * speed; tz = (gz / gl) * speed;
    if (gliding) { tx += mods.wind.x; tz += mods.wind.z; }
    accel = gliding ? M.glideAccel : SLED.accel;
  } else {
    // Momentum (M22 Siri, Sprinter): up to `strideWalk` faster per full meter; a Long Jump keeps its speed.
    const legs = M.walkSpeed * mods.speedMul * (1 + (mods.strideWalk ?? 0) * (p.stride ?? 0)) * (p.leap && !p.grounded ? STRIDE.leap : 1);
    // Roll on (Bruno) and Stay up (Siri) are faster than her or his legs.
    const roll = mods.roll ? p.roll ?? 0 : 0, run = upSpeed(p, legs + Math.max(0, ROLL.top - legs) * roll * roll);
    tx = dx * run; tz = dz * run;
    accel = p.grounded ? M.groundAccel * mods.grip : M.airAccel;
    // Kept speed: above running pace it fades and steers, rather than being braked.
    const speed = Math.hypot(p.vel.x, p.vel.z), mag = Math.hypot(dx, dz);
    const down = Boolean(p.grounded && p.downhill) && speed >= run * 0.9 && speed < KEEP.downTop;
    const along = mag > 0 && speed > 0 ? (dx * p.vel.x + dz * p.vel.z) / (mag * speed) : 0;
    if (roll > 0.3 && p.grounded && mag > 0.8 && speed > legs * 0.8 && along > ROLL.aim) {
      // Rolling: wide in the turns, and he faces the way he goes.
      p.facing = steer(p.vel, dx, dz, ROLL.turn * Math.min(1, mods.grip) * dt);
      const next = speed < run ? Math.min(run, speed + ROLL.accel * dt) : Math.max(run, speed - KEEP.ground * dt);
      tx = Math.sin(p.facing) * next; tz = Math.cos(p.facing) * next;
      accel = 1e4;
    } else if (mag > 0.8 && run > 0 && !mods.tether && (speed > run + 0.01 || down) && along > KEEP.aim) {
      const top = Math.max(KEEP.top, run, mods.hook?.keep ?? 0);
      const next = speed > top ? Math.max(top, speed - accel * dt) : down ? Math.min(KEEP.downTop, speed + KEEP.down * dt)
        : Math.max(run, speed - (p.grounded ? KEEP.ground : KEEP.air) * dt);
      const yaw = steer(p.vel, dx, dz, KEEP.turn * (p.grounded ? Math.min(1, mods.grip) : 1) * dt);
      tx = Math.sin(yaw) * next; tz = Math.cos(yaw) * next;
      accel = 1e4;
    }
  }
  const ex = tx - p.vel.x, ez = tz - p.vel.z;
  const el = Math.hypot(ex, ez);
  const maxStep = accel * dt;
  const ramping = el > maxStep;
  if (el <= maxStep) { p.vel.x = tx; p.vel.z = tz; }
  else { p.vel.x += (ex / el) * maxStep; p.vel.z += (ez / el) * maxStep; }

  if (mods.tether) {
    // Remove the part of the horizontal move that would stretch the tether (or pull back if already stretched).
    const t = mods.tether;
    const ox = p.pos.x - t.pos.x, oz = p.pos.z - t.pos.z;
    const dist = Math.hypot(ox, oz);
    if (dist > 1e-6) {
      const nx = ox / dist, nz = oz / dist;
      const vn = p.vel.x * nx + p.vel.z * nz;
      const allowed = Math.max(-M.walkSpeed, (t.max - dist) / dt);
      if (vn > allowed) { p.vel.x -= (vn - allowed) * nx; p.vel.z -= (vn - allowed) * nz; }
    }
  }

  // People are solid: no walking into someone you are touching (the push then eases you out).
  // Rolling (Bruno), the crowd makes way.
  const through = Boolean(mods.roll) && (p.roll ?? 0) >= ROLL.through;
  const push = through ? { x: 0, z: 0 } : mods.push;
  if (!through) for (const [nx, nz] of mods.solid) {
    const vn = p.vel.x * nx + p.vel.z * nz;
    if (vn < 0) { p.vel.x -= vn * nx; p.vel.z -= vn * nz; }
  }

  // Vertical.
  if (dashing) p.vel.y = 0;
  else {
    const hang = p.jumped && jumpHeld && !gliding && !p.grounded && Math.abs(p.vel.y) < HOP.hang ? 0.5 : 1;
    p.vel.y = Math.max(p.vel.y - M.gravity * hang * dt, -M.terminalFall);
  }
  if (gliding && mods.gustLift > 0) p.vel.y = Math.min(mods.gustLift, p.vel.y + (M.gravity + DASH.gustAccel) * dt);
  else if (gliding) p.vel.y = Math.max(p.vel.y, -mods.glideFall);
  // Thermals (M22 Siri): rising air over the rooftops lifts a glider gently.
  if (gliding && thermal > 0 && mods.gustLift <= 0) p.vel.y = Math.min(thermal, p.vel.y + (M.gravity + 4) * dt);
  // Soar (M23a Sky Courier): over a building a glide loses no height.
  if (gliding && mods.soar && mods.gustLift <= 0) p.vel.y = Math.max(p.vel.y, -1e-3); // just below 0, so she stays gliding
  if (p.diving && !dashing) p.vel.y = Math.min(p.vel.y, -STRIDE.dive);

  // Ronja's vault: a ledge just ahead, at a run, is no reason to stop.
  const running = Math.hypot(p.vel.x, p.vel.z);
  if (mods.vault && hasInput && !dashing && !gliding && !p.diving && (mods.mantle ?? CLIMB.time) > 0 && running >= VAULT.speed
    && (dx * p.vel.x + dz * p.vel.z) / (running * Math.hypot(dx, dz)) >= CLIMB.aim && (p.grounded || p.vel.y <= 2)) {
    const top = ledgeAhead(p, body, p.vel.x / running, p.vel.z / running), feet = p.pos.y - CAPSULE_CENTER_Y;
    // Only what they could have vaulted from the ground: anything higher (a scaffold, a roof) they climb and stay on.
    if (top !== null && top - feet >= MANTLE.min && top - (p.stood ?? feet) <= MANTLE.max + 0.05) {
      const x = p.vel.x / running, z = p.vel.z / running;
      p.mantle = VAULT.time; p.mantleLen = VAULT.time; p.mantleHold = 0;
      p.mantleTo = { x: p.pos.x + x * VAULT.reach, y: top, z: p.pos.z + z * VAULT.reach };
      p.vault = Math.max(running, VAULT.launch);
      p.facing = Math.atan2(x, z);
      p.wallTime = 0; p.landed = 0; p.hop = false;
      p.did.push('vault');
      climb(p, input, dt, body, mods);
      return;
    }
  }

  const wasGrounded = p.grounded;
  const preVy = p.vel.y;
  // While standing on the ground, don't push into the floor each tick: snap-to-ground keeps the
  // character planted, and the constant downward nudge made the controller stall horizontal movement.
  const planted = wasGrounded && p.vel.y <= 0;
  const desired = { x: (p.vel.x + push.x) * dt, y: planted ? 0 : p.vel.y * dt, z: (p.vel.z + push.z) * dt };
  const res = body.move(desired);
  p.pos.x += res.movement.x; p.pos.y += res.movement.y; p.pos.z += res.movement.z;
  p.grounded = res.grounded && p.vel.y <= 0;
  p.landed = !wasGrounded && p.grounded ? Math.max(0, -preVy) : 0;
  // A dive is a controlled fall: it lands no harder than a long drop.
  if (p.diving && p.landed > 0) p.landed = Math.min(p.landed, 9);
  if (p.grounded) { p.vel.y = 0; p.stood = p.pos.y - CAPSULE_CENTER_Y; }
  else if (p.vel.y > 0 && res.movement.y < desired.y - 1e-4) p.vel.y = 0; // bonked a ceiling
  // Pressed against a wall in the air: remember it briefly for a wall kick.
  const want = Math.hypot(desired.x, desired.z), got = Math.hypot(res.movement.x, res.movement.z);
  if (!p.grounded && want > 1e-3 && got < want * 0.4) {
    p.wallTime = AIR.wallWindow;
    p.wallNx = -desired.x / want; p.wallNz = -desired.z / want;
  }
  // Mantle (M31): pushing into a ledge (a moment on the ground; at once in the air, falling or near the top of a
  // jump) climbs onto it, with fragile mail too. Not while dashing, gliding upward in a gust or diving.
  // Coming down on the very edge of something, a courier slips along it more than they stop: that counts in the air.
  const settled = wasGrounded && p.grounded;
  const blocked = hasInput && want > 1e-3 && got < want * (settled ? 0.4 : 0.85) && !dashing && !p.diving && (mods.mantle ?? CLIMB.time) > 0;
  const into = blocked ? (dx * desired.x + dz * desired.z) / (want * Math.hypot(dx, dz)) : 0;
  if (blocked && into >= CLIMB.aim) p.mantleHold = (p.mantleHold ?? 0) + dt; else p.mantleHold = 0;
  if (blocked && into >= CLIMB.aim && (settled ? (p.mantleHold ?? 0) >= CLIMB.hold : p.vel.y <= 2)) {
    const len = Math.hypot(dx, dz);
    const top = ledgeAhead(p, body, dx / len, dz / len, !settled);
    if (top !== null) {
      const t = mods.mantle ?? CLIMB.time;
      p.mantle = t; p.mantleLen = t; p.mantleHold = 0;
      p.mantleTo = { x: p.pos.x + (dx / len) * 0.75, y: top, z: p.pos.z + (dz / len) * 0.75 };
      p.facing = Math.atan2(dx, dz);
      p.vel.x = 0; p.vel.y = 0; p.vel.z = 0;
      p.wallTime = 0; p.landed = 0; p.vault = 0; p.hop = false;
      p.did.push('climb');
      p.mode = 'mantling';
      return;
    }
  }
  // What moved the courier beyond their own legs (a push, a slide along something) is not speed to keep.
  const own = Math.hypot(p.vel.x, p.vel.z), scale = got > own * dt + 1e-6 ? (own * dt) / got : 1;
  p.vel.x = (res.movement.x / dt) * scale;
  p.vel.z = (res.movement.z / dt) * scale;
  p.downhill = planted && p.grounded && got > 1e-3 && -res.movement.y > got * KEEP.slope;
  if (p.landed > 0) { p.sinceLand = 0; p.hop = false; }
  if (p.grounded) p.hookLast = -1;
  if (p.grounded) { p.airJumpUsed = false; p.airJumpCount = 0; if (!dashing) { p.dashUsed = false; p.dashCount = 0; } p.leap = false; p.diving = false; }
  // Momentum (M22 Siri): fills while running on; a stop, a hard turn or a bump (not with Hurdler) empties it.
  if ((mods.strideFill ?? 0) > 0) {
    // Flying Start: a gale dash on the ground fills it.
    if (p.grounded && dashing && mods.dashStride) p.stride = Math.max(p.stride ?? 0, 1);
    if (p.grounded && !dashing && !sliding) {
      const speed = Math.hypot(p.vel.x, p.vel.z), bumped = want > 1e-3 && got < want * 0.5;
      // With Steady Pace or Cornering, speeding back up out of a stop or a turn is not slowing down.
      const slow = bumped || (speed < M.walkSpeed * mods.speedMul * STRIDE.minSpeed && !(ramping && (mods.strideStop || mods.strideTurn)));
      // Hurdler: only a stop or a hard turn empties it; a bump or a slow patch just holds it.
      // Steady Pace keeps half through a stop; Cornering keeps three quarters through a hard turn.
      if (!hasInput) p.stride = mods.strideStop ? Math.min(p.stride ?? 0, 0.5) : 0;
      else if (turn > STRIDE.hardTurn * dt) p.stride = mods.strideTurn ? Math.min(p.stride ?? 0, 0.75) : 0;
      else if (slow && !mods.hurdler) p.stride = mods.flow ? Math.min(p.stride ?? 0, FLOW_FLOOR) : 0;
      else if (slow) { /* held */ }
      else p.stride = Math.min(mods.strideMax ?? 1, (p.stride ?? 0) + dt / mods.strideFill);
    }
  } else p.stride = 0;

  // Roll on (Bruno): builds while he runs on, holds in the air, and fades once he stops, slower the more he carries.
  if (mods.roll) {
    const was = p.roll ?? 0, v = Math.hypot(p.vel.x, p.vel.z), mag = Math.hypot(dx, dz);
    const on = mag > 0.8 && (dx * p.vel.x + dz * p.vel.z) > ROLL.aim * mag * v;
    if (!p.grounded) { /* held */ }
    else if (want > 1e-3 && got < want * 0.4) p.roll = Math.max(0, was - ROLL.bump * dt);
    else if (on && v >= ROLL.speed) p.roll = Math.min(1, was + dt / mods.roll.time);
    else p.roll = Math.max(0, was - (dt / mods.roll.hold) * (mag > 0.8 && !on && v > 1 ? ROLL.hard : 1));
    if (was < 1 && p.roll === 1) p.did.push('roll');
  } else p.roll = 0;

  p.mode = dashing ? 'dashing' : p.grounded ? (sledding || sliding ? 'sledding' : 'grounded') : gliding ? 'gliding' : 'airborne';
}

/** The heading of `vel` turned toward (dx, dz) by at most `most` radians. */
function steer(vel: Vec3, dx: number, dz: number, most: number): number {
  const from = Math.atan2(vel.x, vel.z);
  let off = Math.atan2(dx, dz) - from;
  if (off > Math.PI) off -= 2 * Math.PI; else if (off < -Math.PI) off += 2 * Math.PI;
  return from + Math.max(-most, Math.min(most, off));
}

/** Siri's Stay up: `speed` with what her touches above the street add. */
const upSpeed = (p: PlayerState, speed: number): number => (p.up ? Math.max(speed, Math.min(STAY.top, speed + STAY.steps.slice(0, p.up).reduce((a, b) => a + b, 0))) : speed);

/** Siri's Stay up: a touch above the street. Air moves come back (a wall kick leaves the dash to Tailspin) and she is off faster at once. */
function touch(p: PlayerState, kick = false): void {
  p.up = Math.min(STAY.most, (p.up ?? 0) + 1);
  p.airJumpUsed = false; p.airJumpCount = 0;
  if (p.up >= 2) p.did!.push('stayUp');
  if (kick) return;
  p.dashUsed = false; p.dashCount = 0;
  if (p.dashTime <= 0) p.dashTime = DASH_READY;
  const v = Math.hypot(p.vel.x, p.vel.z), k = v > 1 ? Math.max(1, Math.min(STAY.top, v + STAY.steps[p.up - 1]!) / v) : 1;
  p.vel.x *= k; p.vel.z *= k;
}

/** The top of a ledge ahead that can be climbed from here: in the air, only one a single jump nearly reaches from the ground below, or from where they last stood (so cliffs stay a double jump's, and a gap between two roofs doesn't). */
function ledgeAhead(p: PlayerState, body: PlayerBody, x: number, z: number, air = !p.grounded): number | null {
  const top = body.ledge(p.pos, x, z, air ? 0.06 : undefined);
  if (top === null || !air) return top;
  if (p.stood !== undefined && top - p.stood <= CLIMB.airReach && top > p.stood) return top;
  const ground = body.floor(p.pos);
  return ground !== null && top - ground <= CLIMB.airReach ? top : null;
}

/**
 * M37: what the line would catch, along the stick or the way the courier faces. A recipient (Hook and Line) or a loose
 * parcel in aim comes first; otherwise the best fixed hook.
 */
function aimHook(p: PlayerState, input: InputFrame, body: PlayerBody, mods: MoveMods): HookAim | undefined {
  if (!mods.hook && !mods.hookGive && !mods.hookLoose) return undefined;
  const len = Math.hypot(input.moveX, input.moveZ);
  const dx = len > 0.1 ? input.moveX / len : Math.sin(p.facing), dz = len > 0.1 ? input.moveZ / len : Math.cos(p.facing);
  // On the line already, only the next hook will do.
  if (!p.hookTo) {
    const give = mods.hookGive;
    if (give && hookScore(p.pos, give, dx, dz, give.reach) !== null && body.clear(p.pos, { x: give.x, y: give.y, z: give.z })) return { kind: 'hand', id: give.id, x: give.x, y: give.y, z: give.z };
    if (mods.hookLoose) {
      const { reach, list } = mods.hookLoose;
      const best = list.map((t) => ({ t, score: hookScore(p.pos, t, dx, dz, reach) }))
        .filter((c): c is { t: (typeof list)[number]; score: number } => c.score !== null && body.clear(p.pos, c.t))
        .sort((a, b) => a.score - b.score)[0];
      if (best) return { kind: 'mail', id: best.t.uid, x: best.t.x, y: best.t.y, z: best.t.z };
    }
  }
  if (!mods.hook) return undefined;
  const i = findHook(p.pos, dx, dz, mods.hook.reach, p.hookLast ?? -1, (a, b) => body.clear(a, b));
  if (i < 0) return undefined;
  const [x, y, z] = HOOKS[i]!.pos;
  return { kind: 'hook', id: i, x, y, z };
}

/** M37: cast the line at what is in aim. True when it caught a hook: the pull starts this tick. */
function cast(p: PlayerState): boolean {
  const aim = p.hookAim;
  if (!aim) return false;
  if (aim.kind !== 'hook') {
    if (aim.kind === 'hand') p.hookGave = aim.id; else p.hooked = aim.id;
    p.hookT = -HOOK.cooldown;
    return false;
  }
  // Roof hooks bring the feet above the eave.
  p.hookTo = { x: aim.x, y: aim.y + (HOOKS[aim.id]!.over ? 0.5 : 0), z: aim.z };
  p.hookT = HOOK.time;
  p.hookLast = aim.id;
  p.facing = Math.atan2(aim.x - p.pos.x, aim.z - p.pos.z);
  p.did!.push('hook'); p.hop = false;
  p.dashTime = DASH_READY; p.slide = 0; p.diving = false; p.leap = false; p.wallTime = 0;
  // Catching a hook gives back the second jump and the dash.
  p.airJumpUsed = false; p.airJumpCount = 0; p.dashUsed = false; p.dashCount = 0;
  delete p.hookAim;
  return true;
}

/**
 * M37: one tick of being pulled along the line. At the hook (or on a jump, which lets go early) the courier is slung on the
 * way the stick points, fast; with the stick let go, a roof hook sets them down on its roof and a post pops them up.
 */
function pull(p: PlayerState, input: InputFrame, dt: number, body: PlayerBody, keep: number): void {
  const to = p.hookTo!;
  const jump = isDown(input, Button.JUMP);
  const letGo = jump && !p.jumpHeldPrev;
  p.jumpHeldPrev = jump;
  p.dashHeldPrev = isDown(input, Button.DASH);
  const x = to.x - p.pos.x, y = to.y - p.pos.y, z = to.z - p.pos.z;
  const dist = Math.hypot(x, y, z) || 1e-6;
  const step = Math.min(HOOK.speed * dt, dist);
  const res = body.move({ x: (x / dist) * step, y: (y / dist) * step, z: (z / dist) * step });
  p.pos.x += res.movement.x; p.pos.y += res.movement.y; p.pos.z += res.movement.z;
  p.hookT = (p.hookT ?? 0) - dt;
  p.grounded = false; p.landed = 0; p.coyote = 0; p.jumpBuffer = 0;
  p.mode = 'hooking';
  const arrived = dist <= step + 0.2;
  const blocked = Math.hypot(res.movement.x, res.movement.y, res.movement.z) < step * 0.2;
  if (!arrived && !blocked && !letGo && p.hookT > 0) {
    p.vel.x = (x / dist) * HOOK.speed; p.vel.y = (y / dist) * HOOK.speed; p.vel.z = (z / dist) * HOOK.speed;
    return;
  }
  const over = HOOKS[p.hookLast ?? -1]?.over;
  const stick = Math.hypot(input.moveX, input.moveZ), flat = Math.hypot(x, z);
  if (!blocked && (stick > 0.3 || (letGo && flat > 0.5))) {
    const sx = stick > 0.3 ? input.moveX / stick : x / flat, sz = stick > 0.3 ? input.moveZ / stick : z / flat;
    p.vel.x = sx * keep; p.vel.z = sz * keep; p.vel.y = HOOK.pop;
    p.facing = Math.atan2(sx, sz);
  } else if (arrived && over) { p.vel.x = over[0] * 5; p.vel.z = over[1] * 5; p.vel.y = HOOK.tip; }
  else { p.vel.x = 0; p.vel.z = 0; p.vel.y = arrived ? HOOK.pop : HOOK.tip * 0.7; }
  p.hookT = -HOOK.cooldown;
  delete p.hookTo;
  p.mode = 'airborne';
}

/**
 * M31 Mantle: one tick of a climb. The courier rises until the feet clear the ledge, then steps onto it; no gravity,
 * no landing (fragile mail is never cracked by it). Buttons pressed during the climb still update their edges.
 */
function climb(p: PlayerState, input: InputFrame, dt: number, body: PlayerBody, mods: MoveMods): void {
  const to = p.mantleTo!;
  const len = p.mantleLen ?? CLIMB.time;
  const left = p.mantle ?? 0;
  p.jumpHeldPrev = isDown(input, Button.JUMP);
  p.dashHeldPrev = isDown(input, Button.DASH);
  p.mode = 'mantling';
  p.landed = 0;
  const feet = p.pos.y - CAPSULE_CENTER_Y;
  if ((p.vault ?? 0) > 0) {
    // A vault: up and across at once, and off the ledge's far side at a run.
    const x = Math.sin(p.facing), z = Math.cos(p.facing);
    const res = body.move({ x: x * p.vault! * dt, y: Math.max(0, Math.min(VAULT.rise * dt, to.y + 0.05 - feet)), z: z * p.vault! * dt });
    p.pos.x += res.movement.x; p.pos.y += res.movement.y; p.pos.z += res.movement.z;
    p.mantle = Math.max(0, left - dt);
    const up = p.pos.y - CAPSULE_CENTER_Y >= to.y - 0.02;
    if (p.mantle <= 1e-6 || (up && (to.x - p.pos.x) * x + (to.z - p.pos.z) * z <= 0.1)) {
      // Over: she springs off the far edge into a long leap.
      p.vel.x = x * p.vault!; p.vel.y = up ? VAULT.up : 0; p.vel.z = z * p.vault!;
      p.mantle = 0; p.vault = 0; delete p.mantleTo;
      p.grounded = false; p.coyote = up ? MOVEMENT.coyote : 0;
      p.airJumpUsed = false; p.airJumpCount = 0; p.dashUsed = false; p.dashCount = 0;
      p.mode = 'airborne';
    } else { p.vel.x = 0; p.vel.y = 0; p.vel.z = 0; }
    return;
  }
  const riseTime = Math.max(dt, left - len * CLIMB.forward);
  let mx = 0, my = 0, mz = 0;
  if (feet < to.y + 0.02 && left > len * CLIMB.forward) my = Math.max(0, (to.y + 0.05 - feet) * Math.min(1, dt / riseTime));
  else {
    const dx = to.x - p.pos.x, dz = to.z - p.pos.z, d = Math.hypot(dx, dz);
    const step = Math.min(d, (d / Math.max(dt, left)) * dt);
    if (d > 1e-4) { mx = (dx / d) * step; mz = (dz / d) * step; }
    if (feet < to.y + 0.02) my = to.y + 0.05 - feet;
  }
  const res = body.move({ x: mx, y: my, z: mz });
  p.pos.x += res.movement.x; p.pos.y += res.movement.y; p.pos.z += res.movement.z;
  p.vel.x = 0; p.vel.y = 0; p.vel.z = 0;
  p.mantle = Math.max(0, left - dt);
  if (p.mantle <= 0) {
    p.mantle = 0; delete p.mantleTo; p.mantled = true;
    p.grounded = true; p.coyote = MOVEMENT.coyote;
    p.airJumpUsed = false; p.airJumpCount = 0; p.dashUsed = false; p.dashCount = 0;
    p.mode = 'grounded';
    // Siri: a ledge caught above the street counts as a touch.
    if (mods.stay?.perch) touch(p);
  }
}
