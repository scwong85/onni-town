/** Per-tick input. Local and networked play both feed the sim through this. */
export const Button = {
  JUMP: 1 << 0,
  INTERACT: 1 << 1,
  THROW: 1 << 2,
  DROP: 1 << 3,
  SLED: 1 << 4,
  MAP: 1 << 5,
  PING: 1 << 6,
  MENU: 1 << 7,
  /** Stamp draft choices. */
  PICK1: 1 << 8,
  PICK2: 1 << 9,
  PICK3: 1 << 10,
  /** Gale dash (rank 5). */
  DASH: 1 << 11,
  /** Give a parcel back to its sender (play test after M15): which one is `target`. */
  RETURN: 1 << 12,
  /** Skip a Stamp offer for a few coins (M17 rounds). */
  SKIP: 1 << 13,
  /** Eat a Snack (M17b): which pocket is `target`. */
  SNACK: 1 << 14,
  /** Send a pet off with the parcel it carries (M18 Wilma). */
  SEND: 1 << 15,
  /** Play test after A7: a menu is open (settings, map, quest log, a shop): the courier waits, and in solo so does the day. */
  AWAY: 1 << 16,
  /** M37: cast the Mail Hook. */
  HOOK: 1 << 17,
  /** Story mode: call it a day. */
  CALL_IT: 1 << 18,
} as const;

export interface InputFrame {
  tick: number;
  /** World-space move vector (already rotated by the sender's camera yaw), length <= 1. */
  moveX: number;
  moveZ: number;
  buttons: number;
  /** With RETURN: the uid of the parcel to give back. With SNACK: the pocket. */
  target?: number;
}

export const emptyInput = (tick = 0): InputFrame => ({ tick, moveX: 0, moveZ: 0, buttons: 0 });
export const isDown = (f: InputFrame, b: number): boolean => (f.buttons & b) !== 0;
