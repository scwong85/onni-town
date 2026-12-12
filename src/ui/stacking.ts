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
