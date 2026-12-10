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

describe('M22 styles: set bonus, cost and capstone', () => {
  it('3 Sharpshooter Stamps add the bonus and the cost; 5 add the capstone', () => {
    const sharp = ofStyle('kai', 'a');
    expect(sharp.length).toBeGreaterThanOrEqual(STYLE_CAPSTONE);
    const two = roundPerks('kai', sharp.slice(0, STYLE_BONUS - 1), []);
    expect(two.airMailMin).toBe(0);
    expect(activeStyles(sharp.slice(0, 2))).toEqual([]);
    const three = roundPerks('kai', sharp.slice(0, STYLE_BONUS), []);
    expect(three.airMailMin).toBe(4);
    expect(three.longShotMin).toBe(-2);
    expect(three.longShotLink).toBe(0);
    const five = roundPerks('kai', sharp.slice(0, STYLE_CAPSTONE), []);
    expect(five.longShotLink).toBe(1);
    expect(activeStyles(sharp.slice(0, 5))).toMatchObject([{ def: { name: 'Sharpshooter' }, count: 5, capstone: true }]);
  });

  it('holding 3 of each style pays both costs', () => {
    const book = [...ofStyle('ronja', 'a').slice(0, 3), ...ofStyle('ronja', 'b').slice(0, 3)];
    const k = roundPerks('ronja', book, []);
    expect(k.onTimeChain).toBe(1);
    expect(k.bagWeight).toBeCloseTo(0.02);
    expect(activeStyles(book).map((a) => a.def.name).sort()).toEqual(['Postbag', 'Rush']);
  });

  it('Postbag: each parcel in the satchel slows Ronja by 2%', () => {
    const k = roundPerks('ronja', ofStyle('ronja', 'b').slice(0, 3), []);
    const me = { id: 0, pos: { x: 0, y: 1, z: 0 } };
    const letter = { defId: 'cake', holder: null, holder2: null, delivered: false, bag: true, petOf: 0 };
    const empty = movementMods(me, [{ ...me, boosting: false }], [], k).speedMul;
    const two = movementMods(me, [{ ...me, boosting: false }], [letter, { ...letter }], k).speedMul;
    expect(two / empty).toBeCloseTo(0.96);
  });

  it('Shepherd turns Send off; Strongarm shortens throws; Sprinter slows the glide', () => {
    expect(roundPerks('wilma', ofStyle('wilma', 'b').slice(0, 3), []).noSend).toBe(1);
    const strong = ofStyle('kai', 'b');
    expect(roundPerks('kai', strong, []).throwRange).toBeLessThan(roundPerks('kai', strong.slice(0, 2), []).throwRange);
    expect(roundPerks('kai', strong, []).chargeRate).toBeGreaterThan(roundPerks('kai', strong.slice(0, 2), []).chargeRate);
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
