import type { PetKind } from '../sim/content';
import type { Action } from '../input/keymap';

/**
 * The little scenes of "How Wilma moves" (src/data/moves.json): who stands where at what time, what they carry and
 * which button is pressed. This file is the arithmetic only (no Three.js, so tests can check every scene): where an
 * actor or a parcel is at a moment. The drawing is movestage.ts.
 *
 * Distances are metres, times seconds, heights feet above the street. Jumps and throws fall with the town's gravity, so
 * a scene that has the right times has the right arc.
 */
export const GRAVITY = 22;
export type V3 = [number, number, number];

/** What an actor does from this key to the next one. */
export type Doing = 'run' | 'jump' | 'glide' | 'dash' | 'slide' | 'mantle' | 'dive';
export interface TrackKey {
  t: number;
  /** Feet. Left out: where they were. With `with`, metres to the leader's right, up, and ahead. */
  at?: V3;
  do?: Doing;
  /** Which way they look, in degrees: 0 to the camera's side (+z), 90 to the right (+x). Left out: the way they go. */
  face?: number;
  /** A pose of the cut scenes (character.ts holdPose), a feeling on the face. */
  pose?: string;
  feel?: 'happy' | 'oops' | 'effort';
  /** Siri's Stay up: how many touches so far (the length of the wind trail). */
  wind?: number;
}
export interface MoveActor { id: string; who: 'courier' | 'npc' | 'pet'; npc?: string; pet?: PetKind; with?: string; track: TrackKey[] }

/** Where a parcel is from this key to the next: with somebody, in the air on its way to the next key's place, or lying at a spot. */
export interface ParcelKey { t: number; by?: string; as?: 'hand' | 'bag' | 'stack' | 'juggle' | 'back'; k?: number; fly?: boolean; /** A throw that comes down this far ahead of whoever catches it. */ ahead?: number; at?: V3; gone?: boolean }
export interface MoveParcel { def: string; track: ParcelKey[]; /** The red Express band goes on at this second. */ band?: number }

export interface SetPiece {
  kind: 'block' | 'wall' | 'crate' | 'letterbox' | 'fence' | 'board';
  at: V3; size?: V3; color?: string;
  /** Broken at this second. */
  burst?: number;
  from?: number; until?: number;
}
export interface MoveLabel { t: number; until: number; text: string; on?: string; at?: V3; up?: number; tone?: 'good' | 'bad' }
export interface MovePress { t: number; until: number; action: Action | 'move'; /** Which of the clip's buttons, when the same one is there twice. */ row?: number }
/** A bar over somebody's head: a throw's charge, the Aim pulse, a run-up, or Tower's balance needle (keys: [second, value]). */
export interface MoveGauge { t: number; until: number; on: string; kind: 'charge' | 'pulse' | 'balance'; keys?: [number, number][]; braced?: [number, number] }
export interface MoveView { at: V3; wide: number; tall: number; yaw?: number; pitch?: number; /** 0..1: how far the camera goes along with the courier. */ follow?: number }
export interface MoveButton { action: Action | 'move'; how: string; /** The picture on the touch button, when it is not the usual one. */ touch?: string }

export interface MoveClip {
  id: string; title: string; caption: string;
  buttons: MoveButton[];
  length: number;
  /** The moments that tell it in stills (reduced motion), in order; the first is shown first. */
  stills: number[];
  view: MoveView;
  set?: SetPiece[];
  actors: MoveActor[];
  parcels?: MoveParcel[];
  labels?: MoveLabel[];
  press?: MovePress[];
  gauges?: MoveGauge[];
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** The key in force at `t`. */
export const keyAt = <K extends { t: number }>(track: readonly K[], t: number): number => {
  let i = 0;
  while (i + 1 < track.length && track[i + 1]!.t <= t) i++;
  return i;
};
const posOfKey = (track: readonly TrackKey[], i: number): V3 => {
  for (let k = Math.min(i, track.length - 1); k >= 0; k--) if (track[k]!.at) return track[k]!.at!;
  return [0, 0, 0];
};
/** Thrown or jumped from `a` to `b` in `T` seconds: the height after `s` seconds. */
export const arc = (a: number, b: number, T: number, s: number): number => a + ((b - a) / T + (GRAVITY * T) / 2) * s - (GRAVITY / 2) * s * s;

export interface ActorPose { pos: V3; vel: V3; facing: number; doing: Doing | 'stand'; key: TrackKey; since: number; left: number }

/** One actor on their own track (not yet moved along with a leader). */
function alone(a: MoveActor, t: number): ActorPose {
  const i = keyAt(a.track, t), k = a.track[i]!, n = a.track[i + 1];
  const p = posOfKey(a.track, i), since = t - k.t;
  let pos: V3 = p, vel: V3 = [0, 0, 0], facing: number | null = null;
  if (n) {
    const q = posOfKey(a.track, i + 1), T = n.t - k.t, u = Math.max(0, Math.min(1, since / T));
    pos = [lerp(p[0], q[0], u), k.do === 'jump' ? arc(p[1], q[1], T, Math.max(0, since)) : lerp(p[1], q[1], u), lerp(p[2], q[2], u)];
    vel = [(q[0] - p[0]) / T, k.do === 'jump' ? (q[1] - p[1]) / T + (GRAVITY * T) / 2 - GRAVITY * since : (q[1] - p[1]) / T, (q[2] - p[2]) / T];
  }
  // Which way they look: as told, else the way they go, else as they last went.
  for (let j = i; j >= 0 && facing === null; j--) {
    const from = posOfKey(a.track, j), to = posOfKey(a.track, Math.min(j + 1, a.track.length - 1));
    if (a.track[j]!.face !== undefined) facing = (a.track[j]!.face! * Math.PI) / 180;
    else if (Math.hypot(to[0] - from[0], to[2] - from[2]) > 0.05) facing = Math.atan2(to[0] - from[0], to[2] - from[2]);
  }
  const moving = Math.hypot(...vel) > 0.05;
  return { pos, vel, facing: facing ?? 0, doing: k.do ?? (moving ? 'run' : 'stand'), key: k, since, left: n ? n.t - t : Infinity };
}

export function actorAt(clip: MoveClip, id: string, t: number): ActorPose {
  const a = clip.actors.find((x) => x.id === id);
  if (!a) throw new Error(`${clip.id}: no actor ${id}`);
  const own = alone(a, t);
  if (!a.with) return own;
  const lead = alone(clip.actors.find((x) => x.id === a.with)!, t), s = Math.sin(lead.facing), c = Math.cos(lead.facing);
  // At heel: beside and behind the leader, on the street whatever the leader does.
  const [r, u, f] = own.pos;
  const drift: V3 = [own.vel[0] * -c + own.vel[2] * s, 0, own.vel[0] * s + own.vel[2] * c];
  const vel: V3 = [lead.vel[0] + drift[0], 0, lead.vel[2] + drift[2]];
  const going = Math.hypot(vel[0], vel[2]) > 0.05;
  return { ...own, pos: [lead.pos[0] - c * r + s * f, u, lead.pos[2] + s * r + c * f], vel, facing: own.key.face !== undefined ? own.facing : lead.facing, doing: going ? 'run' : 'stand' };
}

/** How high a parcel rides on a pet's back (about; the drawing uses the pet's own ride point). */
export const RIDES: Partial<Record<PetKind, number>> = { corgi: 0.55, goat: 0.85, cat: 0.5, seal: 0.5, pelican: 0.8 };

/** Where a parcel is with whoever has it (as scene.ts draws it in town), by feet and facing. */
export function heldAt(clip: MoveClip, k: ParcelKey, t: number): V3 {
  if (!k.by) return k.at ?? [0, 0, 0];
  const p = actorAt(clip, k.by, t), s = Math.sin(p.facing), c = Math.cos(p.facing), [x, y, z] = p.pos, n = k.k ?? 0;
  switch (k.as ?? 'hand') {
    case 'bag': return [x - s * 0.32, y + 0.57, z - c * 0.32];
    case 'stack': return [x + s * 0.5, y + 0.5 + n * 0.36, z + c * 0.5];
    case 'juggle': {
      const w = t * 4 + n * Math.PI, side = Math.cos(w) * 0.35;
      return [x + s * 0.45 + c * side, y + 1.27 + Math.abs(Math.sin(w)) * 0.45, z + c * 0.45 - s * side];
    }
    case 'back': return [x, y + (RIDES[clip.actors.find((a) => a.id === k.by)?.pet ?? 'corgi'] ?? 0.55) + n * 0.3, z];
    default: return [x + s * 0.5, y + 0.17, z + c * 0.5];
  }
}

export interface ParcelPose { pos: V3; key: ParcelKey; flying: boolean; shown: boolean }
export function parcelAt(clip: MoveClip, q: MoveParcel, t: number): ParcelPose {
  const i = keyAt(q.track, t), k = q.track[i]!, n = q.track[i + 1];
  if (k.gone) return { pos: [0, 0, 0], key: k, flying: false, shown: false };
  if (k.fly && n) {
    const from = heldAt(clip, q.track[i - 1] ?? k, k.t), to: V3 = [...heldAt(clip, n, n.t)], T = n.t - k.t, u = (t - k.t) / T;
    if (k.ahead && n.by) { const f = actorAt(clip, n.by, n.t).facing; to[0] += Math.sin(f) * k.ahead; to[2] += Math.cos(f) * k.ahead; }
    return { pos: [lerp(from[0], to[0], u), arc(from[1], to[1], T, t - k.t), lerp(from[2], to[2], u)], key: k, flying: true, shown: true };
  }
  return { pos: heldAt(clip, k, t), key: k, flying: false, shown: true };
}

/** A gauge's value at `t` (0..1; the balance needle -1..1). The Aim pulse rises and falls every 0.8 s, like the sim's. */
export function gaugeAt(g: MoveGauge, t: number): number {
  if (g.kind === 'pulse' && !g.keys) return 1 - Math.abs(2 * (((t - g.t) / 0.8) % 1) - 1);
  const keys = g.keys ?? [[g.t, 0], [g.until, 1]];
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1]![0] <= t) i++;
  const a = keys[i]!, b = keys[i + 1];
  return b ? lerp(a[1], b[1], Math.max(0, (t - a[0]) / (b[0] - a[0]))) : a[1];
}

/** The top of what is under (x, z), no higher than `y`: the street, a roof, a crate that still stands. */
export function floorAt(clip: MoveClip, x: number, y: number, z: number, t: number): number {
  let top = 0;
  for (const s of clip.set ?? []) {
    if (!s.size || s.kind === 'letterbox' || s.kind === 'board' || (s.burst !== undefined && t >= s.burst)) continue;
    const [w, h, d] = s.size, up = s.at[1] + h;
    if (Math.abs(x - s.at[0]) <= w / 2 + 0.05 && Math.abs(z - s.at[2]) <= d / 2 + 0.05 && up <= y + 0.05) top = Math.max(top, up);
  }
  return top;
}

/** The buttons down at `t`. */
export const pressedAt = (clip: MoveClip, t: number): MovePress[] => (clip.press ?? []).filter((p) => t >= p.t && t < p.until);
