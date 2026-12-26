import { describe, expect, it } from 'vitest';
import lifeData from '../src/data/story/life.json';
import { arrived, comeIn, free, HALL, headFor, spotNear, spotsIn, standsAt, walkStep, type Hall, type Walk } from '../src/sim/roomwalk';
import type { StoryContent } from '../src/sim/story';

const places = (lifeData as unknown as StoryContent).life!.living!.places, DT = 1 / 60;
const has = (x: (typeof places)[number]) => ({ counter: Boolean(x.menu?.length), shelves: Boolean(x.reads), list: Boolean(x.ledger), board: Boolean(x.board) });
const guests = ['guest_a', 'guest_b', 'guest_c'];

describe('walking about in the houses', () => {
  for (const x of places) for (const folk of [[], [x.keeper], [x.keeper, ...guests], guests]) {
    const h: Hall = { art: x.art, keeper: x.keeper, folk }, spots = spotsIn(x.art, x.keeper, folk, has(x));
    it(`${x.id} with ${folk.length} in: from the door you get to everything, and back out`, () => {
      expect(free(h, comeIn().x, comeIn().z)).toBe(true);
      expect(spots.map((s) => s.kind)).toEqual(expect.arrayContaining(['door', ...Object.entries(has(x)).filter(([, v]) => v).map(([k]) => k)]));
      for (const s of spots) {
        let w: Walk = headFor(h, comeIn(), s.x, s.z, s.id), n = 0;
        while (!arrived(spots, w) && n++ < 60 * 8) { w = walkStep(h, w, { x: 0, z: 0 }, DT); expect(free(h, w.x, w.z), `${s.id} stands in something`).toBe(true); }
        expect(arrived(spots, w)?.id, s.id).toBe(s.id);
        let back: Walk = headFor(h, w, -2.85, 1.45, 'door');
        for (n = 0; n < 60 * 8 && !arrived(spots, back); n++) back = walkStep(h, back, { x: 0, z: 0 }, DT);
        expect(arrived(spots, back)?.id, `${s.id} and out`).toBe('door');
      }
    });
    it(`${x.id} with ${folk.length} in: the first steps lead away from the door`, () => {
      let w: Walk = headFor(h, comeIn(), -1.3, 0.9);
      for (let n = 0; n < 180; n++) w = walkStep(h, w, { x: 0, z: 0 }, DT);
      expect(spotNear(spots, w)?.kind).not.toBe('door');
    });
    it(`${x.id} with ${folk.length} in: each thing has a place where it is the nearest`, () => { for (const s of spots) expect(spotNear(spots, s)?.id).toBe(s.id); });
  }
  it('nobody walks through walls or tables, wherever the stick points', () => {
    for (const x of places) { const h: Hall = { art: x.art, keeper: x.keeper, folk: [x.keeper, ...guests] }; for (let a = 0; a < 16; a++) { let w = comeIn(); for (let i = 0; i < 400; i++) { w = walkStep(h, w, { x: Math.cos(a * 0.39 + i * 0.013), z: Math.sin(a * 0.39 + i * 0.013) }, DT); expect(free(h, w.x, w.z)).toBe(true); expect(Math.abs(w.x)).toBeLessThan(HALL.x); } } }
  });
  it('a hand on the stick forgets the way; a wall in front lets you slide along', () => {
    const h: Hall = { art: 'cafe', keeper: 'k', folk: [] };
    let w = headFor(h, comeIn(), 2, 1, 'door');
    expect(w.way.length).toBeGreaterThan(3);
    w = walkStep(h, w, { x: 0, z: -1 }, DT);
    expect(w.way).toEqual([]);
    expect(w.to).toBeUndefined();
    for (let i = 0; i < 200; i++) w = walkStep(h, w, { x: 0.5, z: -0.8 }, DT);
    expect(w.x).toBeGreaterThan(0);
  });
  it('the others stand apart from each other and out of the furniture', () => {
    for (const x of places) { const folk = [x.keeper, ...guests], at = folk.map((id) => standsAt(x.art, x.keeper, folk, id)); at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.6))); }
  });
});
