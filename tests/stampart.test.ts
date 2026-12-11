import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comboDefs, getStampDef, stampDefs, synergyDefs } from '../src/sim/stamps';
import { allSeals, artFor, GLYPHS, sealSvg, stampSvg } from '../src/ui/stampart';

const sprite = readFileSync(new URL('../src/assets/stamps/glyphs.svg', import.meta.url), 'utf8');
const balanced = (svg: string) => {
  const opened = (svg.match(/<(?![/!])[a-zA-Z]+(?:\s[^>]*)?(?<!\/)>/g) ?? []).length;
  const closed = (svg.match(/<\/[a-zA-Z]+>/g) ?? []).length;
  return opened === closed;
};

describe('Stamp art (graphics PR 5)', () => {
  it('the sprite is well formed: unique 64×64 symbols, no scripts or outside links', () => {
    const ids = [...sprite.matchAll(/<symbol id="g-([\w-]+)" viewBox="0 0 64 64">/g)].map((m) => m[1]);
    expect(ids.length).toBe((sprite.match(/<symbol /g) ?? []).length);
    expect(new Set(ids).size).toBe(ids.length);
    expect(balanced(sprite)).toBe(true);
    expect(sprite).not.toMatch(/<script|href="http|xlink:href="http/);
    for (const t of ['movement', 'carry', 'throw', 'temperature', 'social']) expect(GLYPHS.has(`tag-${t}`)).toBe(true);
  });

  it('every art.glyph in stamps.json exists in the sprite', () => {
    for (const d of stampDefs) if (d.art) expect(GLYPHS.has(d.art.glyph), d.id).toBe(true);
  });

  it('every general common and uncommon Stamp and every skill has its own picture', () => {
    const want = stampDefs.filter((d) => (!d.courier && !d.keepsake && (d.rarity === 'common' || d.rarity === 'uncommon')) || d.skill);
    expect(want.length).toBeGreaterThanOrEqual(20);
    for (const d of want) expect(artFor(d).fallback, d.id).toBe(false);
  });

  it('a Stamp with no picture yet falls back to its tag glyph', () => {
    const d = { ...getStampDef('tailwind'), id: 'not_drawn', art: undefined };
    expect(artFor(d)).toMatchObject({ glyph: 'tag-movement', bg: 'sky', fallback: true });
  });

  it('stampSvg gives balanced markup for every Stamp at every size, with the marks its kind needs', () => {
    for (const d of stampDefs) for (const size of [20, 28, 96, 180]) {
      const svg = stampSvg(d, size);
      expect(balanced(svg), `${d.id} @${size}`).toBe(true);
      expect(svg).toContain(`href="#g-${artFor(d).glyph}"`);
      expect(svg).toMatch(new RegExp(`width="${size}"`));
    }
    const courier = stampSvg(stampDefs.find((d) => d.courier)!, 96);
    expect(courier).toMatch(/RONJA|KAI|WILMA|BRUNO|SIRI/);
    expect(stampSvg(stampDefs.find((d) => d.keepsake)!, 96)).toContain('KEEPSAKE');
    expect(stampSvg(stampDefs.find((d) => d.skill)!, 96)).toContain('RANK SKILL');
    expect(stampSvg(stampDefs.find((d) => d.rarity === 'legendary')!, 96)).toContain('class="foil"');
    // The same Stamp at the same size is the same markup (the HUD caches by string).
    expect(stampSvg('tailwind', 96)).toBe(stampSvg('tailwind', 96));
  });

  it('graphics PR 6: every Stamp, set and combo has its own picture; seals render', () => {
    for (const d of stampDefs) expect(artFor(d).fallback, d.id).toBe(false);
    for (const d of [...synergyDefs, ...comboDefs]) {
      expect(d.art?.glyph, d.name).toBeTruthy();
      expect(GLYPHS.has(d.art!.glyph), d.name).toBe(true);
    }
    expect(allSeals()).toHaveLength(31);
    for (const d of allSeals()) {
      const svg = sealSvg(d, 28);
      expect(balanced(svg), d.name).toBe(true);
      expect(svg).toContain(`href="#g-${d.art!.glyph}"`);
    }
    expect(sealSvg(comboDefs[0]!)).toContain('class="seal combo"');
    // Pictures are one per Stamp: no two Stamps share a glyph.
    const glyphs = stampDefs.map((d) => d.art!.glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });
});
