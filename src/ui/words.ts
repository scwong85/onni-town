import { roundWords } from '../sim/stamps';

/**
 * M30: Stamp text reads in stars during a round and in Warmth in free play. main.ts says which mode the screen is in;
 * every place that shows a Stamp's, rank's or combo's blurb passes it through `stampWords`.
 */
let inRound = false;
export const setRoundWords = (on: boolean): void => { inRound = on; };
export const stampWords = (text: string | undefined): string => (text === undefined ? '' : inRound ? roundWords(text) : text);
