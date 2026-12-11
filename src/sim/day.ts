import { TICK_DT } from './constants';

/** Real-game day length in seconds (15 minutes). */
export const DAY_SECONDS = 900;
/** Default length for M2 test days. */
export const TEST_DAY_SECONDS = 180;
/** Golden hour is the last 3 of 15 minutes. */
export const GOLDEN_FRACTION = 0.2;

export type DayPhase = 'playing' | 'ended';

export interface DayState {
  seed: number;
  /** Seconds. */
  dayLength: number;
  phase: DayPhase;
  goldenAnnounced: boolean;
  /** M19b Overtime: ticks sunset has waited for a chain. */
  overtime?: number;
  /** M23c Night Shift: ticks sunset has waited for pets still out. */
  nightShift?: number;
}

export const dayFraction = (tick: number, dayLength: number): number => Math.min(1, (tick * TICK_DT) / dayLength);
export const isGoldenHour = (fraction: number, golden = GOLDEN_FRACTION): boolean => fraction >= 1 - golden && fraction < 1;
export const hasEnded = (fraction: number): boolean => fraction >= 1;
