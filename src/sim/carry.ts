import { HOOK } from './hook';
import { getParcelDef, getPetDef, type PetKind } from './content';
import { CLEAR_ENV, KITES, THIN_ICE, type Env } from './dayplan';

/** M24 Kite Hill: upward speed (m/s) a glider reaches in rising air. */
const UPDRAFT_LIFT = KITES.updraftLift;
import { crowdPush } from './crowd';
import { inZone, type Zone } from './level';
import { CAPSULE_CENTER_Y, CAPSULE_RADIUS } from './physics';
import { AIR, CLIMB, DASH, MOVEMENT, NO_MODS, ROLL, SLED, STAY, STRIDE, type MoveMods } from './players';
import { BASE_PERKS, type Perks } from './stamps';
import type { Vec3 } from './types';

/** Tips by how heavy a parcel is (tips plan §2.2): keyed by size, `heavy` medium mail apart. A parcel's `heft` overrides it. */
export const TIP_WEIGHT = { small: 1, medium: 1.2, mediumHeavy: 1.6, large: 1.8, duo: 2.2 } as const;
export function tipWeightOf(def: { size: string; traits: readonly string[]; heft?: number }): number {
  if (def.heft !== undefined) return def.heft;
  if (def.size === 'duo') return TIP_WEIGHT.duo;
  if (def.size === 'large') return TIP_WEIGHT.large;
  if (def.size === 'medium') return def.traits.includes('heavy') ? TIP_WEIGHT.mediumHeavy : TIP_WEIGHT.medium;
  return TIP_WEIGHT.small;
}

/** M29 step 4: mail that takes a verb away (fragile, hot, cold) pays for the care, once, like heavy's weight. */
export const TIP_CARE = 1.5;
export const CARE_TRAITS: readonly string[] = ['fragile', 'hot', 'cold'];
export const tipCareOf = (def: { traits: readonly string[] }): number => def.traits.some((t) => CARE_TRAITS.includes(t)) ? TIP_CARE : 1;

/** Tips by how far a parcel goes (tips plan §2.1): ×1 up to `free` metres, then +1% a metre, up to ×`max`. */
export const TIP_DISTANCE = { free: 20, perMetre: 0.01, max: 2 } as const;
export const tipDistanceOf = (metres: number): number => Math.min(TIP_DISTANCE.max, 1 + Math.max(0, metres - TIP_DISTANCE.free) * TIP_DISTANCE.perMetre);

export const CARRY = {
  /** Walk speed multiplier while carrying a heavy / two-person parcel. */
  heavySpeed: 0.75,
  duoSpeed: 0.65,
  /** Max horizontal distance between two carriers. */
  tetherMax: 2.6,
  /** A teammate this close (horizontally) and level with a booster gets the boosted jump. */
  boostRadius: 1.4,
  /** Interact held this long while standing still makes you a booster. */
  boostHold: 0.3,
  /** Standing this close to a springboard gives the boosted jump. */
  springRadius: 1.0,
  /** Solo: a two-person parcel goes on a hand cart (slow, no jumping). */
  cartSpeed: 0.7,
} as const;

export interface ModPlayer { id: number; pos: Vec3; boosting: boolean }
export interface ModParcel { defId: string; holder: number | null; holder2: number | null; delivered: boolean; cart?: boolean; bag?: boolean; pet?: boolean; petOf?: number; stack?: boolean; uid?: number; pos?: Vec3; flying?: boolean; withSender?: boolean }
/** Level features that change movement. */
export interface MoveFeatures {
  springboards: readonly (readonly number[])[]; gusts?: readonly Zone[];
  /** The level's colliders: Thermals (M22 Siri) rise over the tall ones. */
  boxes?: readonly { pos: readonly number[]; size: readonly number[]; visual?: boolean; hidden?: boolean }[];
}
/** Thermals (M22 Siri): buildings at least this tall and wide warm the air above them, up to `reach` m over the roof. */
const ROOF = { height: 3, width: 3, reach: 10 } as const;
/** Above a building's roof, no higher than `ROOF.reach` (Thermals' lift; M23a Sky Courier's Soar). */
const overRoof = (pos: Vec3, feats: MoveFeatures): boolean => Boolean(feats.boxes) && roofsOf(feats.boxes!).some((r) =>
  pos.x >= r.x0 && pos.x <= r.x1 && pos.z >= r.z0 && pos.z <= r.z1 && pos.y > r.top && pos.y - r.top < ROOF.reach);
const roofCache = new WeakMap<object, readonly { x0: number; x1: number; z0: number; z1: number; top: number }[]>();
function roofsOf(boxes: NonNullable<MoveFeatures['boxes']>) {
  let r = roofCache.get(boxes);
  if (!r) {
    r = boxes.filter((b) => !b.visual && b.pos[1]! + b.size[1]! / 2 >= ROOF.height && b.size[0]! >= ROOF.width && b.size[2]! >= ROOF.width)
      .map((b) => ({ x0: b.pos[0]! - b.size[0]! / 2, x1: b.pos[0]! + b.size[0]! / 2, z0: b.pos[2]! - b.size[2]! / 2, z1: b.pos[2]! + b.size[2]! / 2, top: b.pos[1]! + b.size[1]! / 2 }));
    roofCache.set(boxes, r);
  }
  return r;
}

/**
 * Siri's Stay up: do these feet stand on something above the street? The street is the ground that is drawn as such (squares,
 * terraces, stairs, bridges); houses, crates, stalls and walls are the hidden colliders.
 */
export function perched(pos: Vec3, boxes: NonNullable<MoveFeatures['boxes']>): boolean {
  const feet = pos.y - CAPSULE_CENTER_Y;
  let on = -Infinity, street = -Infinity;
  for (const b of boxes) {
    const top = b.pos[1]! + b.size[1]! / 2, edge = b.hidden ? CAPSULE_RADIUS : 0;
    if (b.visual || top > feet + 0.15 || Math.abs(pos.x - b.pos[0]!) > b.size[0]! / 2 + edge || Math.abs(pos.z - b.pos[2]!) > b.size[2]! / 2 + edge) continue;
    if (b.hidden) on = Math.max(on, top); else street = Math.max(street, top);
  }
  return on >= feet - 0.15 && on - street >= STAY.above;
}

/** Bruno's Roll on: seconds it takes to fade once he stops, by what he carries (heavy and large mail counts double, two-person mail three times). */
export const rollHold = (parcels: readonly ModParcel[], id: number): number => Math.min(ROLL.most, ROLL.hold + ROLL.per * parcels
  .filter((q) => !q.delivered && !q.pet && (q.holder === id || (q.bag && q.petOf === id)))
  .reduce((n, q) => n + (isDuo(q.defId) ? 3 : isHeavy(q.defId) || getParcelDef(q.defId).size === 'large' ? 2 : 1), 0));

/** Fragile mail in hand, on the stack or in the satchel that a hard landing would crack. */
const crackable = (parcels: readonly ModParcel[], id: number, perks: Pick<Perks, 'sturdy' | 'coldDash'>): boolean =>
  perks.sturdy < 1 && carryLocks(parcels, id, { fragileAir: 0, coldDash: perks.coldDash }).fragile;

/** Wilma's Leapfrog: not with a heavy or two-person parcel in hand, nor with fragile mail (it would crack at the end of so high a jump). */
export function mayLeapfrog(parcels: readonly ModParcel[], id: number, perks: Pick<Perks, 'leapfrog' | 'sturdy' | 'coldDash'>): boolean {
  if (perks.leapfrog < 1) return false;
  const held = heldBy(parcels, id);
  return !(held && isHeavy(held.defId)) && !crackable(parcels, id, perks);
}

export const isDuo = (defId: string): boolean => getParcelDef(defId).size === 'duo';
export const isHeavy = (defId: string): boolean => getParcelDef(defId).traits.includes('heavy') || isDuo(defId);
/** Small and medium, non-heavy parcels can be thrown. */
export const isThrowable = (defId: string): boolean => !isHeavy(defId);

/**
 * M29 step 4: what the mail a courier carries themselves takes away: in the hands, on the stack or juggle, in the
 * satchel (a pet's pack and the hand cart don't count). Fragile: a jump must land softly (`hardJump` in world.ts; Dry Bag and
 * Featherfall lift that). Cold: no
 * dash (Ice Pack). Hot: hands only, which `interactionFor` keeps (Hot Pocket).
 */
export const carriesTrait = (parcels: readonly ModParcel[], id: number, trait: 'fragile' | 'hot' | 'cold'): boolean =>
  parcels.some((q) => !q.delivered && !q.pet && !q.cart && (q.holder === id || q.holder2 === id || (q.bag === true && q.petOf === id)) && getParcelDef(q.defId).traits.includes(trait));
export function carryLocks(parcels: readonly ModParcel[], id: number, perks: Pick<Perks, 'fragileAir' | 'coldDash'>): { fragile: boolean; cold: boolean } {
  return { fragile: !perks.fragileAir && carriesTrait(parcels, id, 'fragile'), cold: !perks.coldDash && carriesTrait(parcels, id, 'cold') };
}

/** The parcel this player holds (either end of a two-person parcel). */
export const heldBy = <P extends { holder: number | null; holder2: number | null; delivered: boolean }>(parcels: readonly P[], id: number): P | undefined =>
  parcels.find((p) => !p.delivered && (p.holder === id || p.holder2 === id));

export const horizontalDist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Movement modifiers for one player. Used by the host sim and, with the latest snapshot's data, by the
 * guest's prediction, so both apply the same rules.
 */
export function movementMods(
  self: { id: number; pos: Vec3 }, players: readonly ModPlayer[], parcels: readonly ModParcel[],
  perks: Perks = BASE_PERKS, env: Env = CLEAR_ENV, feats: MoveFeatures = { springboards: [] },
  /** Sim time in seconds, for the passers-by (omit: nobody to bump into). */
  seconds?: number,
  /** Townsfolk out and about (days with routines): feet positions. */
  people: readonly { x: number; y: number; z: number; yaw: number }[] = [],
  /** The pets out today; those with `frog` wait to be jumped off (Leapfrog). */
  pets: readonly { owner: number; kind: PetKind; pos: Vec3; frog?: boolean }[] = [],
): MoveMods {
  const held = heldBy(parcels, self.id);
  let speedMul: number = perks.walk, noGlide = perks.canGlide < 1, heavy = false;
  let tether: MoveMods['tether'] = null;
  if (held && isHeavy(held.defId)) {
    noGlide = true;
    heavy = true;
    if (isDuo(held.defId) && held.cart) speedMul = Math.min(1, CARRY.cartSpeed * perks.heavy);
    else if (isDuo(held.defId)) {
      const other = held.holder === self.id ? held.holder2 : held.holder;
      const partner = other === null ? undefined : players.find((q) => q.id === other);
      if (partner) { speedMul = Math.min(1, CARRY.duoSpeed * perks.heavy); tether = { pos: partner.pos, max: CARRY.tetherMax }; }
      // Bruno (M18) pulls a two-person parcel alone, at a heavy parcel's pace.
      else if (perks.duoSolo) speedMul = Math.min(1, CARRY.heavySpeed * perks.heavy);
      else speedMul = 0; // lifted one end, waiting for a partner
    } else if (!perks.heavyFree) speedMul = Math.min(1, CARRY.heavySpeed * perks.heavy);
  }
  // Deadlift (M18 Bruno): quicker with something in hand.
  if (held && speedMul > 0) speedMul *= perks.deadlift;
  // Postbag (M22 Ronja): a full satchel weighs on her.
  if (perks.bagWeight) speedMul *= Math.max(0.5, 1 - perks.bagWeight * parcels.filter((q) => q.bag && !q.delivered && q.petOf === self.id).length);
  let jumpSpeed: number = MOVEMENT.jumpSpeed, boosted = false;
  for (const q of players) {
    if (q.id === self.id || !q.boosting) continue;
    if (horizontalDist(q.pos, self.pos) <= CARRY.boostRadius && Math.abs(q.pos.y - self.pos.y) < 1.2) { jumpSpeed = MOVEMENT.boostJumpSpeed; boosted = true; }
  }
  const feetY = self.pos.y - 0.9;
  for (const b of feats.springboards) {
    if (Math.hypot(b[0]! - self.pos.x, b[2]! - self.pos.z) <= CARRY.springRadius && Math.abs(feetY - b[1]!) < 0.8) { jumpSpeed = MOVEMENT.boostJumpSpeed; boosted = true; }
  }
  // M24 Ice Fair: thin ice groans under a heavy carrier: slower, and it slides.
  const thin = heavy && (env.thinIce ?? []).some((z) => inZone(z, { x: self.pos.x, y: self.pos.y - 0.9, z: self.pos.z }));
  if (thin) speedMul *= THIN_ICE.speed;
  const cart = Boolean(held?.cart);
  const snow = env.snow || (env.snowZones ?? []).some((z) => inZone(z, self.pos));
  const gust = perks.canGust >= 1 && !heavy && (feats.gusts ?? []).some((z) => inZone(z, self.pos));
  // M24 Kite Hill: warm air off the slopes lifts any glider (a Wind Rider's gust is stronger).
  const updraft = !gust && perks.canGlide >= 1 && !heavy && (env.updrafts ?? []).some((z) => inZone(z, self.pos));
  // M24 Lantern Market: the strings over the square and the street catch a glider (Soar over the roofs still flies).
  const soaring = perks.soar >= 1 && perks.canGlide >= 1 && overRoof(self.pos, feats);
  if (!soaring && (env.noGlideZones ?? []).some((z) => inZone(z, self.pos))) noGlide = true;
  const locks = carryLocks(parcels, self.id, perks);
  const mods: MoveMods = {
    ...NO_MODS, speedMul, noGlide, jumpSpeed: cart ? 0 : jumpSpeed * perks.jump, tether,
    glideSpeed: MOVEMENT.glideSpeed * perks.glideSpeed, glideFall: MOVEMENT.glideFall * perks.glideFall,
    // M41: a reindeer at your side knows where to put your feet in the snow.
    grip: thin ? Math.min(env.grip, THIN_ICE.grip) : (snow && !env.snow) || pets.some((q) => q.owner === self.id && getPetDef(q.kind).surefoot) ? 1 : env.grip, wind: env.wind,
    // M31 Mantle: no climbing with a two-person parcel or the cart; a stack on the hands climbs slower.
    mantle: held && (isDuo(held.defId) || held.cart) ? 0
      : parcels.some((q) => q.stack && !q.delivered && q.petOf === self.id) ? CLIMB.stackTime : CLIMB.time,
    sledSpeed: perks.canSled >= 1 && !heavy ? (snow || perks.sledAnywhere >= 1 ? SLED.snowSpeed : SLED.speed) * perks.sledMul : 0,
    airJump: perks.canAirJump >= 1 && !heavy, wallKick: perks.canWallKick >= 1 && !heavy, dash: perks.canDash >= 1 && !heavy && !locks.cold,
    ...(boosted ? { boosted } : {}), ...(perks.vault >= 1 && !heavy ? { vault: true } : {}),
    gustLift: gust ? DASH.gustLift : updraft ? UPDRAFT_LIFT : 0,
    airJumps: Math.max(1, Math.round(perks.airJumps)), dashMul: perks.dashMul, tailspin: perks.tailspin >= 1,
    strideFill: perks.stride >= 1 ? perks.strideFill : 0, strideMax: perks.strideMax, strideWalk: perks.strideWalk,
    longJump: perks.longJump >= 1, hurdler: perks.hurdler >= 1,
    strideTurn: perks.strideTurn >= 1, strideStop: perks.strideStop >= 1, flow: perks.flowState >= 1, dashStride: perks.dashStride >= 1, dashes: Math.max(1, Math.round(perks.dashes)), dive: perks.dive >= 1 && !heavy,
    thermal: perks.thermals >= 1 && perks.canGlide >= 1 && overRoof(self.pos, feats) ? STRIDE.thermal : 0,
    soar: perks.soar >= 1 && perks.canGlide >= 1 && overRoof(self.pos, feats), pullOut: perks.pullOut >= 1, slide: perks.slide >= 1 && perks.stride >= 1,
  };
  // M37 Mail Hook: hands full of a heavy parcel (or the cart) can't fly on a line; empty hands can reel a loose one in.
  if (perks.canHook >= 1) {
    if (!heavy && !cart) mods.hook = { reach: HOOK.reach * perks.hookReach, keep: HOOK.keep * perks.hookKeep };
    if (!held) {
      const loose = parcels.filter((q) => q.pos && !q.delivered && !q.withSender && q.holder === null && q.holder2 === null && !q.pet && !q.bag && !q.stack && !q.cart
        && (!q.flying || perks.hookAir >= 1) && !isDuo(q.defId) && (!isHeavy(q.defId) || perks.heavyFree >= 1));
      if (loose.length) mods.hookLoose = { reach: HOOK.parcelReach * perks.hookPull, list: loose.map((q) => ({ uid: q.uid!, x: q.pos!.x, y: q.pos!.y + 0.4, z: q.pos!.z })) };
    }
  }
  if (perks.rollOn >= 1 && speedMul > 0 && !tether && !cart) mods.roll = { time: ROLL.time * (perks.bargeTime > 0 ? perks.bargeTime / 1.5 : 1), hold: rollHold(parcels, self.id) };
  if (perks.stayUp >= 1 && !heavy) mods.stay = { perch: perched(self.pos, feats.boxes ?? []), kick: crackable(parcels, self.id, perks) ? AIR.wallKickUp : STAY.kick };
  if (mayLeapfrog(parcels, self.id, perks)) {
    mods.frogs = pets.filter((q) => q.owner === self.id && q.frog).map((q) => ({ ...q.pos, up: getPetDef(q.kind).bounce }));
  }
  // Shoulder Charge (M18 Bruno): crowds part for him.
  if (seconds !== undefined && !perks.shoulder) {
    const c = crowdPush(self.pos, seconds, people, env.crowd);
    mods.push = { x: c.x, z: c.z };
    mods.solid = c.normals;
  }
  return mods;
}
