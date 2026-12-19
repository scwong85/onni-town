import { describe, expect, it } from 'vitest';
import { TIP_DISTANCE, TIP_WEIGHT, tipDistanceOf, tipWeightOf } from '../src/sim/carry';
import { getParcelDef } from '../src/sim/content';
import { tierOf, tipTierOf } from '../src/sim/dayplan';
import { level } from '../src/sim/level';
import { REWARDS } from '../src/sim/parcels';
import { createWorld, type World } from '../src/sim/world';
import { interact, npcPos, parcelPos, standAt } from './helpers';

// Tips for distance and weight (docs/plans/tips-distance-weight.md).
describe('tips: distance and weight', () => {
  it('distance: ×1 up to 20 m, then +1% a metre, capped at ×2 from 120 m', () => {
    expect(tipDistanceOf(0)).toBe(1);
    expect(tipDistanceOf(TIP_DISTANCE.free)).toBe(1);
    expect(tipDistanceOf(59)).toBeCloseTo(1.39);
    expect(tipDistanceOf(120)).toBeCloseTo(2);
    expect(tipDistanceOf(500)).toBe(TIP_DISTANCE.max);
  });

  it('weight: small, medium, medium heavy, large, two-person, and a heft override', () => {
    expect(tipWeightOf({ size: 'small', traits: [] })).toBe(TIP_WEIGHT.small);
    expect(tipWeightOf(getParcelDef('fish'))).toBe(TIP_WEIGHT.medium);
    expect(tipWeightOf(getParcelDef('toolbox'))).toBe(TIP_WEIGHT.mediumHeavy);
    expect(tipWeightOf({ size: 'large', traits: ['heavy'] })).toBe(TIP_WEIGHT.large);
    expect(tipWeightOf(getParcelDef('sofa'))).toBe(TIP_WEIGHT.duo);
    expect(tipWeightOf({ size: 'small', traits: [], heft: 1.5 })).toBe(1.5);
  });

  it('heavy still picks the day\'s mail by its tier, but no longer raises the tier its tip pays at', () => {
    expect(tierOf(['heavy'], false, false)).toBe(2);
    expect(tipTierOf(2, ['heavy'], false, false)).toBe(1);
    // M29: fragile, hot and cold pay their own care tip, so they no longer raise it either.
    expect(tipTierOf(3, ['heavy', 'fragile'], false, false)).toBe(1);
    expect(tipTierOf(2, ['fragile'], false, false)).toBe(1);
    expect(tipTierOf(2, ['hot'], false, false)).toBe(1);
    expect(tipTierOf(3, ['cold', 'urgent'], false, false)).toBe(2);
    // A tier raised by something else (a treasure map's tier 4) keeps the rest of its steps.
    expect(tipTierOf(4, ['heavy'], false, false)).toBe(3);
  });

  it('the base is 4 coins a star', () => {
    expect(REWARDS.tipPerStar).toBe(4);
  });

  async function deliverFrom(spawnDistance: number, defId?: string): Promise<World> {
    const w = await createWorld(1, 1, {});
    standAt(w, parcelPos().x + 0.5, parcelPos().z);
    interact(w);
    const p = w.state.parcels[0]!;
    // Move where it was picked up: straight out from the recipient's home spot.
    const home = level.npcs.find((n) => n.id === p.recipientId)!.pos;
    p.spawn = { x: home[0] + spawnDistance, y: 0, z: home[2] };
    if (defId) p.defId = defId;
    standAt(w, npcPos().x, npcPos().z + 1.5);
    interact(w);
    expect(p.delivered).toBe(true);
    return w;
  }

  it('a long trip tips more, with its own part and the trip in metres', async () => {
    const near = (await deliverFrom(10)).state.deliveries[0]!;
    const far = (await deliverFrom(80)).state.deliveries[0]!;
    expect(near.tipParts?.distance).toBeUndefined();
    expect(far.trip).toBe(80);
    expect(far.tipParts?.distance).toBe(7); // 12 × 1.6 = 19.2 → 19 − 12
    expect(far.tip).toBeGreaterThan(near.tip);
  });

  it('a heavy parcel tips more than a small one over the same trip', async () => {
    const small = (await deliverFrom(10, 'yarn')).state.deliveries[0]!;
    const heavy = (await deliverFrom(10, 'toolbox')).state.deliveries[0]!;
    expect(heavy.tipParts?.weight).toBeGreaterThan(0);
    expect(heavy.tip).toBeGreaterThan(small.tip);
    // Both: a long trip with heavy mail.
    const both = (await deliverFrom(120, 'toolbox')).state.deliveries[0]!;
    expect(both.tipParts?.distance).toBeGreaterThan(0);
    expect(both.tipParts?.weight).toBeGreaterThan(0);
    expect(both.tip).toBeGreaterThan(heavy.tip * 1.8);
  });
});
