import { describe, expect, it } from 'vitest';
import couriers from '../src/data/couriers.json';
import { EXPRESSIONS, faceFor } from '../src/render/character';
import type { Face } from '../src/render/face';

const defs = (couriers as { couriers: { id: string; look: { face?: Face; props?: string[] } }[] }).couriers;
const EYES = ['round', 'wide', 'smile', 'narrow', 'dot', 'sleepy'];

describe('Graphics PR 7: courier looks', () => {
  it('every courier has a face of their own', () => {
    const seen = new Set<string>();
    for (const c of defs) {
      expect(c.look.face, c.id).toBeDefined();
      expect(EYES).toContain(c.look.face!.eyes);
      seen.add(JSON.stringify(c.look.face));
    }
    expect(seen.size).toBe(defs.length);
  });

  it('every courier wears shoes and silhouette pieces', () => {
    const shoes = ['shoes', 'sneakers', 'wellies', 'boots', 'runners'];
    for (const c of defs) {
      expect(c.look.props?.filter((p) => shoes.includes(p)).length, c.id).toBe(1);
      expect(c.look.props!.length, c.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('each expression changes the face, and the resting face is the courier own', () => {
    for (const c of defs) {
      const f = c.look.face!;
      expect(faceFor(f, 'neutral')).toBe(f);
      const shown = new Set(EXPRESSIONS.map((e) => JSON.stringify(faceFor(f, e))));
      expect(shown.size, c.id).toBeGreaterThanOrEqual(4);
      expect(faceFor(f, 'happy').eyes).toBe('smile');
      expect(faceFor(f, 'oops').mouth).toBe('o');
    }
  });
});
