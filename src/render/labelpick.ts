/**
 * M29 step 5: world labels by distance (docs/plans/UX-less-is-more.md §6, §8). A tag that offers a short `icon` shows
 * only the icon when far; its words show when near, and at most `max` tags at once show words, the most important
 * (lowest `rank`) and then the nearest first. The rest fall back to their icon, or hide if they have none. Pure, so
 * it can be tested without a scene.
 */
export interface LabelAsk {
  id: string;
  /** Metres from the courier. */
  d: number;
  /** Lower is more important: 0 your mail's recipient, then quests, senders, chatter, waiting, signs, plain names. */
  rank: number;
  /** What it shows when far, or when the words budget is spent ('' hides it then). */
  icon: string;
  /** Show the words within this many metres (default `LABEL_NEAR`). */
  near?: number;
}

/** Words show within this many metres. */
export const LABEL_NEAR = 8;
/** At most this many tags with words at once. */
export const LABEL_WORDS = 3;

/** For each ask, whether it shows its words ('text'), only its icon ('icon') or nothing ('none'). */
export function pickLabels(asks: readonly LabelAsk[], max = LABEL_WORDS): Map<string, 'text' | 'icon' | 'none'> {
  const out = new Map<string, 'text' | 'icon' | 'none'>();
  const close = asks.filter((a) => a.d <= (a.near ?? LABEL_NEAR)).sort((a, b) => a.rank - b.rank || a.d - b.d);
  const words = new Set(close.slice(0, max).map((a) => a.id));
  for (const a of asks) out.set(a.id, words.has(a.id) ? 'text' : a.icon ? 'icon' : 'none');
  return out;
}

/** The order tags rank in (lower first). */
export const LABEL_RANK = { to: 0, quest: 1, from: 2, speech: 3, wait: 4, sign: 5, plain: 6 } as const;
