import type { InputFrame } from '../sim/input';
import type { Vec3 } from '../sim/types';
import type { ViewState } from '../sim/view';
import type { WorldEvent } from '../sim/world';
import type { RosterEntry } from './protocol';

export interface FrameView { state: ViewState; positions: Vec3[] }

/** What the game loop needs from a session. Host (including solo) and guest implement it. */
export interface Session {
  readonly role: 'host' | 'guest';
  readonly localId: number;
  /** True once the day is running and the loop should tick. */
  readonly started: boolean;
  readonly roster: readonly RosterEntry[];
  readonly events: readonly WorldEvent[];
  /** Days started in this session (events restart every day). */
  readonly day: number;
  /** Guest only: the host has gone away. */
  readonly hostLeft: boolean;
  /** Called once per sim tick (60 Hz). `sample` builds this tick's InputFrame. */
  tick(sample: (tick: number) => InputFrame): void;
  /** Called once per render frame. */
  frame(nowMs: number, dtMs: number): void;
  /** M26 S5c: hand in this courier's Sorting-table plan (trips of order numbers). */
  submitPlan(trips: number[][]): void;
  /** Positions are aligned with `state.players`. */
  view(alpha: number): FrameView;
}
