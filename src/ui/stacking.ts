import { baseId, copiesStack, getStampDef } from '../sim/stamps';

/**
 * Play test after A7: whether a second copy of a Stamp adds anything ("Stacks": numeric effects add or multiply
 * again; "Doesn't stack": on/off effects), and whether the book already holds it. Shown on every Stamp card.
 */
export const stackTag = (id: string): string => {
  const d = getStampDef(id);
  // Keepsakes, skills, signatures and subclass badges come once: no tag.
  if (d.keepsake || d.skill || d.innate || d.subclass) return '';
  return copiesStack(id)
    ? '<span class="stack-tag stacks" title="Another copy adds its effect again">⧉ Stacks</span>'
    : '<span class="stack-tag no-stack" title="Another copy adds nothing (it still counts toward sets)">1× only</span>';
};

/** "✓ Owned" (×N) if the book holds this Stamp, with what another copy would do. Empty if not owned. */
export function ownedNote(id: string, book: readonly string[]): string {
  const n = book.filter((b) => baseId(b) === baseId(id)).length;
  if (!n) return '';
  const stacks = copiesStack(id);
  return `<p class="owned-note ${stacks ? 'stacks' : 'no-stack'}" data-owned="${baseId(id)}">✓ Owned${n > 1 ? ` ×${n}` : ''}${stacks ? ' · another copy stacks' : ' · another copy adds nothing'}</p>`;
}

/** The roles worth having in a book (Utility is filler). */
const KEY_ROLES = ['engine', 'scaler', 'multiplier', 'safety'] as const;
const ROLE_WORD: Record<(typeof KEY_ROLES)[number], string> = { engine: 'Engine', scaler: 'Scaler', multiplier: 'Multiplier', safety: 'Safety' };

/** The key roles no Stamp in this book plays (only judged once the book holds a few Stamps). */
export function missingRoles(book: readonly string[]): string[] {
  const own = book.filter((b) => { const d = getStampDef(b); return !d.keepsake && !d.innate && !d.skill && !d.subclass; });
  if (own.length < 3) return [];
  const have = new Set(own.map((b) => getStampDef(b).role));
  return KEY_ROLES.filter((r) => !have.has(r));
}

/** M25: "Fills a gap: your book has no Safety Stamp", if this offer plays a role the book lacks. Empty otherwise. */
export function gapNote(id: string, book: readonly string[]): string {
  const role = getStampDef(id).role;
  if (!role || !missingRoles(book).includes(role)) return '';
  const word = ROLE_WORD[role as (typeof KEY_ROLES)[number]];
  return `<p class="gap-note" data-gap="${role}">★ Fills a gap: no ${word} Stamp in your book yet</p>`;
}
