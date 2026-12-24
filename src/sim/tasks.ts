import data from '../data/tasks.json';
import type { Weather } from './dayplan';

/** M39: a day that is not a round — climb to the top, save what you can from a storm, or pass it down a line. */
export type TaskKind = 'climb' | 'storm' | 'handover';

export interface TaskDef {
  id: string;
  kind: TaskKind;
  name: string;
  brief: string;
  district: string;
  /** The post keeper who waits at the goal. */
  keeper: string;
  goal: [number, number, number];
  /** Where the parcel waits (climb, hand-over). */
  start?: [number, number, number];
  /** Where the storm's mail lies, in the order the water takes it. */
  spots?: [number, number, number][];
  parcels: string[];
  /** A district challenge (free play): passing it gives a postmark. */
  challenge?: boolean;
  /** Storm: seconds until the first one is lost, between each after it, and how many must be saved. */
  first?: number;
  step?: number;
  need?: number;
  /** M41: where the courier begins the day, for a challenge far from the harbour, and its weather. */
  from?: [number, number, number];
  weather?: Weather;
}

export const taskDefs = data as unknown as TaskDef[];
export const taskDef = (id: string | undefined): TaskDef | undefined => taskDefs.find((t) => t.id === id);
export const challengeDefs = taskDefs.filter((t) => t.challenge);
/** The three a round can put on its third day. */
export const roundTaskIds = taskDefs.filter((t) => !t.challenge).map((t) => t.id);
/** The haunt name the keeper is pinned to. */
export const taskHaunt = (id: string): string => `task_${id}`;

/** Which day of a round is the odd one out. */
export const TASK_DAY = 3;

export const CHAIN = {
  /** How far a neighbour can pass a parcel (m), and the extra with a pelican or otter along. */
  link: 12, animal: 4,
  /** Most neighbours standing at once: asking a further one moves the first. */
  most: 3,
  /** How close the courier must be to the line's first link to start it. */
  give: 3,
} as const;

export interface TaskState {
  id: string;
  /** Hand-over: where neighbours stand. */
  helpers: { x: number; y: number; z: number }[];
  result: 'open' | 'passed' | 'failed';
  saved: number;
  lost: number;
}

export const newTask = (id: string): TaskState => ({ id, helpers: [], result: 'open', saved: 0, lost: 0 });

type Point = { x: number; z: number };

/** The line from the start to the goal, through the neighbours in the order they stand along it. */
export function chainPoints(def: TaskDef, helpers: TaskState['helpers']): Point[] {
  const a = def.start!, b = def.goal;
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const along = (p: Point): number => (p.x - a[0]) * dx + (p.z - a[2]) * dz;
  return [{ x: a[0], z: a[2] }, ...[...helpers].sort((p, q) => along(p) - along(q)), { x: b[0], z: b[2] }];
}

export function chainReady(def: TaskDef, helpers: TaskState['helpers'], link: number): boolean {
  const pts = chainPoints(def, helpers);
  return pts.every((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1]!.x, p.z - pts[i - 1]!.z) <= link);
}

/** Where the courier can start the line: at its start, or beside the neighbour nearest it. */
export function atChainStart(def: TaskDef, helpers: TaskState['helpers'], at: Point): boolean {
  const pts = chainPoints(def, helpers);
  return pts.slice(0, -1).slice(0, 2).some((p) => Math.hypot(at.x - p.x, at.z - p.z) <= CHAIN.give);
}

/** Storm: when the i-th parcel is lost (seconds into the day). */
export const lostAt = (def: TaskDef, i: number): number => (def.first ?? 0) + i * (def.step ?? 0);
