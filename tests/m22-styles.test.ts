import { describe, expect, it } from 'vitest';
import stampsJson from '../src/data/stamps.json';
import { movementMods } from '../src/sim/carry';
import { newRun } from '../src/sim/round';
import { activeStyles, getStampDef, perksFor, roundPerks, STYLE_BONUS, STYLE_CAPSTONE, stampDefs, styleDefs, stylesOf } from '../src/sim/stamps';

const COURIERS = ['ronja', 'kai', 'wilma', 'bruno', 'siri'];
const ofStyle = (courier: string, id: 'a' | 'b') => stampDefs.filter((d) => d.courier === courier && d.style === id && !d.innate && !d.skill).map((d) => d.id);

describe('M22 styles: data', () => {
  it('every courier has two styles, each with its own starter; every courier Stamp builds one of them', () => {
    for (const c of COURIERS) {
      const st = stylesOf(c);
      expect(st.map((x) => x.id)).toEqual(['a', 'b']);
      for (const x of st) {
        expect(getStampDef(x.starter)).toMatchObject({ courier: c, style: x.id });
        expect(x.bonus ?? x.cost).toBeDefined();
        expect(ofStyle(c, x.id).length).toBeGreaterThanOrEqual(1);
      }
    }
    const untagged = stampDefs.filter((d) => d.courier && !d.innate && !d.skill && !d.style).map((d) => d.id);
    expect(untagged).toEqual([]);
    // Every effect names a real perk.
    const perks = perksFor([]);
    for (const x of styleDefs) for (const part of [x.bonus, x.cost, x.capstone]) for (const e of part?.effects ?? []) expect(e.stat in perks).toBe(true);
    expect((stampsJson as { styles: unknown[] }).styles).toHaveLength(10);
  });
});

// M23: a style's parts come only with its subclass badge (converting); a generalist gets none of them.
describe('M22 styles as M23 subclasses: rank I and the restriction, rank II', () => {
  it('converted, 3 Sharpshooter Stamps add rank I and the restriction; 5 add rank II', () => {
    const sharp = ofStyle('kai', 'a');
    expect(sharp.length).toBeGreaterThanOrEqual(STYLE_CAPSTONE);
    expect(roundPerks('kai', sharp.slice(0, STYLE_BONUS), []).noRunThrow).toBe(0); // a generalist
    const two = roundPerks('kai', ['kai_sub_a', ...sharp.slice(0, STYLE_BONUS - 1)], []);
    expect(two.noRunThrow).toBe(0);
    expect(activeStyles(['kai_sub_a', ...sharp.slice(0, 2)])).toEqual([]);
    const three = roundPerks('kai', ['kai_sub_a', ...sharp.slice(0, STYLE_BONUS)], []);
    expect(three.noRunThrow).toBe(1);
    expect(three.longShotMin).toBe(-2);
    expect(three.longShotLink).toBe(0);
    const five = roundPerks('kai', ['kai_sub_a', ...sharp.slice(0, STYLE_CAPSTONE)], []);
    expect(five.longShotLink).toBe(1);
    expect(activeStyles(['kai_sub_a', ...sharp.slice(0, 5)])).toMatchObject([{ def: { name: 'Sharpshooter' }, count: 5, capstone: true, rank: 2 }]);
  });

  it('holding 3 of each: a generalist pays no cost; converted, only that subclass\'s', () => {
    const book = [...ofStyle('ronja', 'a').slice(0, 3), ...ofStyle('ronja', 'b').slice(0, 3)];
    const k = roundPerks('ronja', book, []);
    expect([k.onTimeChain, k.bagWeight]).toEqual([0, 0]);
    expect(activeStyles(book)).toEqual([]);
    const rush = roundPerks('ronja', ['ronja_sub_a', ...book], []);
    expect([rush.satchelMax, rush.bagWeight]).toEqual([1, 0]); // M23b: Rush's satchel holds 1
    expect(activeStyles(['ronja_sub_a', ...book]).map((a) => a.def.name)).toEqual(['Rush']);
  });

  it('Postbag (M23b): the restriction is no chain, so the satchel no longer slows Ronja', () => {
    const k = roundPerks('ronja', ['ronja_sub_b', ...ofStyle('ronja', 'b').slice(0, 3)], []);
    const me = { id: 0, pos: { x: 0, y: 1, z: 0 } };
    const letter = { defId: 'cake', holder: null, holder2: null, delivered: false, bag: true, petOf: 0 };
    const empty = movementMods(me, [{ ...me, boosting: false }], [], k).speedMul;
    const two = movementMods(me, [{ ...me, boosting: false }], [letter, { ...letter }], k).speedMul;
    expect(two / empty).toBeCloseTo(1);
    expect(k.noChain).toBe(1);
  });

  it('Shepherd turns Send off; Strongarm caps throws at 6 m; Sprinter slows the glide', () => {
    expect(roundPerks('wilma', ['wilma_sub_b', ...ofStyle('wilma', 'b').slice(0, 3)], []).noSend).toBe(1);
    const strong = ['kai_sub_b', ...ofStyle('kai', 'b')];
    expect([roundPerks('kai', strong, []).throwCap, roundPerks('kai', strong.slice(0, 3), []).throwCap]).toEqual([6, 0]); // M23a: a 6 m cap
    expect(roundPerks('kai', strong, []).chargeRate).toBeGreaterThan(roundPerks('kai', strong.slice(0, 3), []).chargeRate);
  });
});

describe('M22 styles: the dawn pick', () => {
  it('offers both style starters and one general common, for every courier', () => {
    for (const c of COURIERS) {
      const run = newRun(99, { goodwill: true, slots: true }, c);
      expect(run.dawnPick!.slice(0, 2)).toEqual(stylesOf(c).map((x) => x.starter));
      expect(run.dawnPick).toHaveLength(3);
      expect(getStampDef(run.dawnPick![2]!).courier).toBeUndefined();
    }
  });
});
