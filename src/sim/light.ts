/**
 * M26 Blackout: street lamps and what darkness hides. A lamp is a scenario gate flagged `lamp`: "open" means lit, so it rides
 * the same host-to-guest `broken` channel as every other switch and needs no new wire. A courier relights one by standing
 * at it and pressing Interact (`findInteraction`, kind `lamp`). The timeline puts lamps out in waves.
 *
 * The rule is about sight, not danger: beyond `LIGHT.sight` metres you can only make out a recipient whose door is within
 * `LIGHT.radius` of a lit lamp. Nothing here changes who can be delivered to.
 */
import type { ScenarioPlan } from './scenario';

/** The open switches: the sim's `broken` record, or a view's list of ids. */
export type Open = Readonly<Record<string, number>> | readonly string[];
const isOpen = (b: Open, id: string): boolean => (Array.isArray(b) ? (b as readonly string[]).includes(id) : (b as Readonly<Record<string, number>>)[id] !== undefined);

export const LIGHT = { radius: 14, sight: 10 };

export interface Lamp { id: string; x: number; y: number; z: number; lit: boolean }

/** Every lamp a scenario has, with whether it is lit now (`broken` holds the open gates). */
export function lampsOf(sc: ScenarioPlan | undefined, broken: Open): Lamp[] {
  return (sc?.gates ?? []).filter((g) => g.lamp).map((g) => ({ id: g.id, x: g.pos[0], y: 0, z: g.pos[2], lit: isOpen(broken, g.id) }));
}

/** The lamps that are out (feet position each), as `findInteraction` wants them. */
export const darkLamps = (sc: ScenarioPlan | undefined, broken: Open): { id: string; x: number; y: number; z: number }[] =>
  lampsOf(sc, broken).filter((l) => !l.lit).map(({ id, x, y, z }) => ({ id, x, y, z }));

/** Is this spot lit? Always, on a day with no lamps. */
export function isLit(lamps: readonly Lamp[], x: number, z: number): boolean {
  if (!lamps.length) return true;
  return lamps.some((l) => l.lit && Math.hypot(l.x - x, l.z - z) <= LIGHT.radius);
}

/**
 * Can a courier at `from` make out something at `to`? Near enough, or standing in light. Their pets are scouts: whatever is
 * near enough to one of them is seen too (so a courier with pets out reads the dark street ahead of them).
 */
export const canSee = (lamps: readonly Lamp[], from: { x: number; z: number }, to: { x: number; z: number }, scouts: readonly { x: number; z: number }[] = []): boolean =>
  Math.hypot(from.x - to.x, from.z - to.z) <= LIGHT.sight || scouts.some((p) => Math.hypot(p.x - to.x, p.z - to.z) <= LIGHT.sight) || isLit(lamps, to.x, to.z);
