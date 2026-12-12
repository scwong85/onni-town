import data from '../data/courierletters.json';

/**
 * A6: courier story letters. Each courier has five letters from someone in their life before Onni town
 * (`courierletters.json`), arriving as that courier opens A2, A5, A8, A11 and A14. Derived from the courier's opened
 * level like the M24 milestones, so nothing new is saved.
 */
export interface CourierLetter { id: string; courier: string; level: number; title: string; from: string; text: string }
export const courierLetters = (data as { letters: CourierLetter[] }).letters;

/** A courier's letters, in the order they arrive. */
export const lettersOf = (courier: string): CourierLetter[] =>
  courierLetters.filter((l) => l.courier === courier).sort((a, b) => a.level - b.level);

/** The letters that have arrived for a courier at this opened level. */
export const lettersArrived = (courier: string, opened: number): CourierLetter[] => lettersOf(courier).filter((l) => l.level <= opened);

/** Letters that arrive by going from `before` to `after` opened. */
export const lettersBetween = (courier: string, before: number, after: number): CourierLetter[] =>
  lettersOf(courier).filter((l) => l.level > before && l.level <= after);
