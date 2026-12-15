import data from '../data/guide.json';

/**
 * F3 guided steps: which step is due, from what the HUD can see. Pure (no DOM), so Vitest covers the order.
 * A step pauses the courier until the player does its action; `action` says which input dismisses it.
 */
export type StepId = 'move' | 'pickup' | 'follow' | 'handover' | 'throw' | 'send' | 'jump' | 'dash';
export type StepAction = 'move' | 'interact' | 'throw' | 'send' | 'jump' | 'dash';
export interface StepDef { action: StepAction; title: string; body: string; target: string }
export const stepDefs = data.steps as Record<StepId, StepDef>;

export interface GuideCtx {
  /** What Interact would do now ('pickup', 'deliver', ...), or null. */
  act: string | null;
  held: boolean;
  /** A kept parcel (pet) the courier can send now. */
  sendable: boolean;
  /** The held parcel can be thrown. */
  throwable: boolean;
  /** Metres to the held parcel's recipient, or null. */
  recipientDist: number | null;
  canJump: boolean;
  canDash: boolean;
  /** Deliveries this courier has made today. */
  delivered: number;
  recipient: string;
}

/** Hand-over reach is about 3 m; the throw step shows from a bit further, the follow step from further still. */
export const NEAR = { throw: 14, follow: 12 } as const;

/** The step due now, or null. `seen` holds the ids already done (or skipped). */
export function dueStep(c: GuideCtx, seen: ReadonlySet<string>): StepId | null {
  const due = (id: StepId): StepId | null => (seen.has(id) ? null : id);
  if (c.act === 'pickup' && !c.held) return due('pickup');
  if (c.act === 'deliver') return due('handover');
  if (c.held && c.recipientDist !== null && c.recipientDist > NEAR.follow) return due('follow');
  if (c.held && c.throwable && c.recipientDist !== null && c.recipientDist <= NEAR.throw) return due('throw');
  if (!c.held && c.sendable) return due('send');
  if (!c.held && !c.act && c.delivered === 0) return due('move');
  if (!c.held && !c.act && c.delivered > 0) return (c.canJump ? due('jump') : null) ?? (c.canDash ? due('dash') : null);
  return null;
}

/** The text of a step with `{key}` words filled in. */
export function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}
