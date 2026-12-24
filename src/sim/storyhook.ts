import type { PlayerState } from './players';
import type { Vec3 } from './types';
import type { World } from './world';

/** What the world asks of story mode. The work is in `storyworld.ts`, which is only fetched when a story is opened. */
export interface StoryHook {
  /** Every tick, for the courier: moves an open scene on, or opens what is due. True while a scene has them. */
  step(world: World, p: PlayerState, did: { next: boolean; drop: boolean; picked: number; callIt: boolean }): boolean;
  /** The courier turned to someone: their scene, or the letter they are waiting for. False: nothing, so they just chat. */
  meet(world: World, p: PlayerState, npcId: string): boolean;
  /** `run`: the day's own clock counts; `wait`: it stands still; `end`: the day is over now. */
  clock(world: World): 'run' | 'wait' | 'end';
  /** Fallen into the water: where they climb out, when it is not at the start of the day. */
  ashore?(): Vec3 | undefined;
}
