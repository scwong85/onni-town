import { describe, expect, it } from 'vitest';
import { COIN, icon, ICON_NAMES } from '../src/ui/icons';

describe('UI icon set (graphics PR 4)', () => {
  it('covers the HUD and menu actions the plan names', () => {
    for (const n of ['coin', 'heart', 'parcel', 'satchel', 'hand', 'throw', 'drop', 'sled', 'dash', 'paw', 'map', 'quests', 'settings', 'book'] as const) expect(ICON_NAMES).toContain(n);
  });

  it('every icon is one balanced, decorative 24×24 SVG with no script or external reference', () => {
    for (const n of ICON_NAMES) {
      const svg = icon(n);
      expect(svg.startsWith('<svg') && svg.endsWith('</svg>')).toBe(true);
      expect(svg).toContain('viewBox="0 0 24 24"');
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).not.toMatch(/<script|href=|url\(/);
      // Every opened element is closed (self-closing or paired).
      const opened = (svg.match(/<(?!\/)[a-z]+[^>]*[^/]>/g) ?? []).length;
      const closed = (svg.match(/<\/[a-z]+>/g) ?? []).length;
      expect(opened, n).toBe(closed);
    }
    expect(icon('coin', 20)).toContain('width="20"');
    expect(COIN).toBe(icon('coin'));
  });
});
