import { describe, expect, it } from 'vitest';
import decor from '../src/data/decor.json';
import { BOUNDS, checkRegistry, districtAt, districtMapArea, districtRegion, level, regionAt, regionMusic } from '../src/sim/level';

// The rules as they were hard-coded before R0: the registry must give the same answer everywhere.
const OLD_FOG_Z = -112;
const oldDistrictAt = (x: number, z: number) =>
  z < OLD_FOG_Z ? 'fogpoint' : isFell(x, z) ? 'fell' : x > 50 ? 'hill' : x < -50 ? 'cliffs' : z > OLD_SKERRIES_Z ? 'skerries' : z > 50 ? 'island' : z < -22.4 ? 'oldtown' : 'harbour';
const OLD_SKERRIES_Z = 120; // R2: the Skerries lie south of z 120, between the cliffs and the hill
const isFell = (x: number, z: number) => x > 100 && z > -112 && z < 112; // R3: Fell Valley lies east of the Hill (z above -112 is Fog Point's)
const oldRegionAt = (x: number, z: number) => (z < OLD_FOG_Z ? 'fogpoint' : isFell(x, z) ? 'fell' : z > OLD_SKERRIES_Z && Math.abs(x) <= 50 ? 'skerries' : null);
const OLD_AREAS: Record<string, [number, number, number, number]> = {
  oldtown: [-50, -112, 50, -22.4], hill: [50, -112, 100, 102], cliffs: [-100, -112, -50, 102], island: [-50, 50, 50, 102], skerries: [-50, 112, 50, 318], fogpoint: [-100, -390, 22, -112], fell: [100, -52, 360, 52],
};

describe('R0: the region registry', () => {
  it('gives the same district and region as the old rules on a 0.5 m grid and on every boundary line', () => {
    const xs: number[] = [], zs: number[] = [];
    for (let x = BOUNDS.minX - 2; x <= BOUNDS.maxX + 2; x += 0.5) xs.push(x);
    for (let z = BOUNDS.minZ - 2; z <= BOUNDS.maxZ + 2; z += 0.5) zs.push(z);
    for (const v of [100, 50, -50]) xs.push(v, v - 0.01, v + 0.01);
    for (const v of [-112, 50, -22.4, 112, 120]) zs.push(v, v - 0.01, v + 0.01);
    let n = 0;
    for (const x of xs) for (const z of zs) {
      if (districtAt(x, z) !== oldDistrictAt(x, z) || regionAt(x, z) !== oldRegionAt(x, z)) throw new Error(`differs at ${x}, ${z}`);
      n++;
    }
    expect(n).toBeGreaterThan(300_000);
  });

  it('the map shades the same rectangles, in the same view; Fog Point keeps its tune', () => {
    for (const d of level.districts) expect(districtMapArea(d.id), d.id).toEqual(OLD_AREAS[d.id]);
    expect(districtMapArea('harbour')).toBeUndefined();
    expect(level.districts.filter((d) => districtRegion(d.id) === 'fogpoint').map((d) => d.id)).toEqual(['fogpoint']);
    expect(regionMusic(-55, -310)).toBe('fogpoint');
    expect(regionMusic(0, 10)).toBeNull();
  });

  it('a district or region file missing from the registry, or the other way round, fails at load', () => {
    expect(() => checkRegistry(level.districts)).not.toThrow();
    expect(() => checkRegistry([...level.districts, { id: 'nowhere' }])).toThrow(/nowhere.*not in regions.json/);
    expect(() => checkRegistry(level.districts, {})).toThrow(/fogpoint has no regions\/fogpoint.json/);
    expect(() => checkRegistry(level.districts, { '../data/regions/fogpoint.json': {}, '../data/regions/skerries.json': {}, '../data/regions/fell.json': {}, '../data/regions/nowhere.json': {} })).toThrow(/nowhere.json is not in regions.json/);
  });

  it('no town decor lies in the 2 m band the renderer used to split at (z -110), so splitting by region moves nothing', () => {
    const items = (decor as unknown as { items: [string, number, number, number, ...unknown[]][] }).items;
    expect(items.filter((i) => i[3] >= -112 && i[3] <= -110)).toEqual([]);
  });
});
