import { TICK_RATE } from './constants';
import { haunts } from './routines';
import type { Vec3 } from './types';

/**
 * Cut scenes of story mode: the `@` lines of a story (docs/story-writing.md). A cue moves someone, the camera or the
 * light; what stands on the stage is a pure function of its clock, so the picture never has to be saved or sent.
 */
export const STAGE_PROPS = ['van', 'boat', 'box', 'gull', 'envelope', 'lantern', 'wall', 'hole', 'mail', 'flash', 'lens', 'sack', 'table', 'chair', 'rowboat', 'ledger', 'urn', 'plaque', 'suitcase', 'goat', 'gate', 'opengate', 'stove', 'board', 'barn', 'fullbarn', 'bluedoor', 'tin', 'kite'] as const;
export type StageProp = (typeof STAGE_PROPS)[number];
export const isProp = (id: string): id is StageProp => (STAGE_PROPS as readonly string[]).includes(id);
export type StageSound = 'van' | 'horn' | 'bell' | 'catch' | 'paper' | 'heart' | 'gull' | 'splash';
type At = [number, number, number];
/** What a face can show in a story: `name (sad): …` on a line, or the cue `@ feel name sad` for somebody who only listens. */
export const MOODS = ['calm', 'warm', 'happy', 'sad', 'crying', 'angry', 'worried', 'shocked', 'stern', 'sly', 'thinking', 'shy', 'brave', 'tired', 'doubt', 'wince'] as const;
export type Mood = (typeof MOODS)[number];
/** The faces of a conversation, for the picture: everybody's mood, who is speaking, and for how many seconds their mouth moves. `n` counts the lines. */
export interface Cast { moods: Record<string, Mood>; who: string; n: number; secs: number }

export type Cue =
  /** The film begins (bars, captions that read on by themselves), and ends. */
  | { c: 'film' } | { c: 'live' }
  /** From one film straight to the next: people and light stay, the camera and the black screen start afresh. */
  | { c: 'cut' }
  /** The camera: from a place to a place; without `over` it is a cut, with it a glide of that many seconds. */
  | { c: 'shot'; from: At; look: At; over?: number }
  | { c: 'close'; who: string } | { c: 'two'; a: string; b: string }
  /** `who`: a townsperson's id, `you`, or a prop. Places are haunts or the story's own stands. */
  | { c: 'put'; who: string; at: string }
  | { c: 'go'; who: string; to: string[]; speed: number; hop?: number }
  | { c: 'face'; who: string; to: string }
  | { c: 'do'; who: string; act: string }
  | { c: 'gone'; who: string }
  /** How somebody looks from now on, until they get another mood or the talk is over. */
  | { c: 'feel'; who: string; mood: Mood }
  /** How far the sun is (0 dawn … 1 night), whatever the clock says; null: the day's own light again. */
  | { c: 'light'; at: number | null }
  | { c: 'black'; on: boolean }
  | { c: 'sound'; id: StageSound }
  /** The next two hold the scene up: for so many seconds or until someone has arrived, and for a title. */
  | { c: 'wait'; s?: number; who?: string }
  | { c: 'title'; text: string }
  /** A lesson: this is held up to look at, until the next thing (never reaches the stage). */
  | { c: 'show'; what: string };

export interface Actor {
  path: Vec3[];
  yaw: number;
  /** The place they are at, or going to. */
  at: string;
  start: number; speed: number;
  /** A thing that is thrown: how high it flies. */
  hop?: number;
  act?: string;
}
export type View = { from: At; look: At } | { who: string } | { a: string; b: string };
export interface Stage {
  /** Its own clock (ticks): the day's stands still while people talk. */
  t: number;
  film: boolean;
  actors: Record<string, Actor>;
  gone: string[];
  /** Counts the shots, so the picture knows a new one. */
  shot: number; view: View | null; over: number;
  /** Where a glide comes from: the shot before, which may have been written in the same breath and never seen. */
  prev?: View | null;
  light: number | null;
  black: boolean;
  sound: { n: number; id: StageSound } | null;
}
export const newStage = (): Stage => ({ t: 0, film: false, actors: {}, gone: [], shot: 0, view: null, over: 0, light: null, black: false, sound: null });

const placeOf = (at: string): { pos: Vec3; yaw: number } => {
  const h = haunts[at];
  return { pos: { x: h?.pos[0] ?? 0, y: h?.pos[1] ?? 0, z: h?.pos[2] ?? 0 }, yaw: h?.yaw ?? 0 };
};
const lengthOf = (path: readonly Vec3[]): number => path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y, p.z - path[i]!.z), 0);

/** Seconds until they are where they are going. */
export const travel = (a: Actor): number => (a.speed > 0 ? lengthOf(a.path) / a.speed : 0);
export const arrived = (a: Actor | undefined, tick: number): boolean => !a || (tick - a.start) / TICK_RATE >= travel(a);

export interface ActorPose { x: number; y: number; z: number; yaw: number; moving: boolean }
export function actorPose(a: Actor, tick: number): ActorPose {
  const end = a.path[a.path.length - 1]!, all = lengthOf(a.path);
  let left = ((tick - a.start) / TICK_RATE) * a.speed;
  if (left >= all || !(a.speed > 0)) return { ...end, yaw: a.yaw, moving: false };
  const up = a.hop ? Math.sin(Math.PI * (left / all)) * a.hop : 0;
  for (let i = 1; i < a.path.length; i++) {
    const p = a.path[i - 1]!, q = a.path[i]!, d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
    if (left <= d) {
      const k = d ? left / d : 1;
      return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k + up, z: p.z + (q.z - p.z) * k, yaw: Math.atan2(q.x - p.x, q.z - p.z), moving: true };
    }
    left -= d;
  }
  return { ...end, yaw: a.yaw, moving: false };
}

/** How somebody gets from one place to another on foot, both ends included. */
export type Route = (who: string, from: Vec3, to: Vec3) => Vec3[];
/** The stage after a cue. `where` says where someone is who has not been on it yet; `route` finds a way round things. */
export function cueStage(s: Stage, cue: Cue, where: (who: string) => ActorPose, route: Route = (_who, from, to) => [from, to]): Stage {
  const tick = s.t;
  const now = (who: string): ActorPose => (s.actors[who] ? actorPose(s.actors[who]!, tick) : where(who));
  const actor = (who: string, a: Actor): Stage => ({ ...s, actors: { ...s.actors, [who]: a }, gone: s.gone.filter((g) => g !== who) });
  const still = (who: string): Actor => { const p = now(who); return { path: [{ x: p.x, y: p.y, z: p.z }], yaw: p.yaw, at: '', start: tick, speed: 0 }; };
  const view = (v: View, over = 0): Stage => ({ ...s, shot: s.shot + 1, prev: s.view, view: v, over });
  switch (cue.c) {
    case 'film': return { ...s, film: true };
    case 'cut': return { ...s, view: null, black: false };
    case 'live': return { ...s, film: false, view: null, black: false, light: null };
    case 'shot': return view({ from: cue.from, look: cue.look }, cue.over);
    case 'close': return view({ who: cue.who });
    case 'two': return view({ a: cue.a, b: cue.b });
    case 'put': { const p = placeOf(cue.at); return actor(cue.who, { path: [p.pos], yaw: p.yaw, at: cue.at, start: tick, speed: 0 }); }
    case 'go': {
      const p = now(cue.who), to = cue.to.map(placeOf), last = to[to.length - 1]!;
      const path: Vec3[] = [{ x: p.x, y: p.y, z: p.z }];
      // A lantern whose bearer sets off in the same breath goes the way they go, at their side.
      const bearer = cue.who === 'lantern' ? Object.entries(s.actors).find(([k, a]) => !isProp(k) && a.start === tick && a.speed === cue.speed && a.path.length > 1)?.[1] : undefined;
      if (bearer) {
        const end = bearer.path[bearer.path.length - 1]!, by = { x: last.pos.x - end.x, y: last.pos.y - end.y, z: last.pos.z - end.z };
        if (Math.hypot(by.x, by.z) < 1.5) return actor(cue.who, { ...bearer, act: undefined, yaw: last.yaw, at: cue.to[cue.to.length - 1]!, path: bearer.path.map((q) => ({ x: q.x + by.x, y: q.y + by.y, z: q.z + by.z })) });
      }
      for (const q of to) { const from = path[path.length - 1]!; path.push(...(isProp(cue.who) ? [q.pos] : route(cue.who, from, q.pos).slice(1))); }
      return actor(cue.who, { path, yaw: last.yaw, at: cue.to[cue.to.length - 1]!, start: tick, speed: cue.speed, ...(cue.hop ? { hop: cue.hop } : {}) });
    }
    case 'face': {
      const a = s.actors[cue.who] ?? still(cue.who), me = now(cue.who), to = haunts[cue.to] ? placeOf(cue.to).pos : now(cue.to);
      return actor(cue.who, { ...a, yaw: Math.atan2(to.x - me.x, to.z - me.z) });
    }
    case 'do': return actor(cue.who, { ...(s.actors[cue.who] ?? still(cue.who)), act: cue.act });
    case 'gone': { const { [cue.who]: _, ...rest } = s.actors; return { ...s, actors: rest, gone: [...s.gone.filter((g) => g !== cue.who), cue.who] }; }
    case 'light': return { ...s, light: cue.at };
    case 'black': return { ...s, black: cue.on };
    case 'sound': return { ...s, sound: { n: (s.sound?.n ?? 0) + 1, id: cue.id } };
    default: return s;
  }
}

/** Seconds a mouth moves for a line. */
export const sayTime = (text: string): number => Math.min(6, 0.35 + text.length * 0.045);
/** Seconds a line stays up in a film before the next: time to read it, and a breath. */
export const readTime = (text: string, title = false): number => (title ? 3.6 : Math.max(2.2, 1.3 + text.length * 0.058));
