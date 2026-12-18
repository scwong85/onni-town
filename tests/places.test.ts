import { describe, expect, it } from 'vitest';
import { DistrictWatch, districtTitle, mailDistricts } from '../src/ui/places';

describe('district banner', () => {
  it('names districts as a title', () => {
    expect(districtTitle('hill')).toBe('The Hill');
    expect(districtTitle('oldtown')).toBe('Old Town');
  });
  it('announces a new district only after it settles, and not the first one', () => {
    const w = new DistrictWatch(400);
    expect(w.step('harbour', 0)).toBeNull(); // baseline
    expect(w.step('harbour', 500)).toBeNull();
    expect(w.step('oldtown', 600)).toBeNull(); // just crossed
    expect(w.step('oldtown', 800)).toBeNull();
    expect(w.step('oldtown', 1000)).toBe('oldtown');
    expect(w.step('oldtown', 1500)).toBeNull(); // once
  });
  it('ignores a flicker along a border', () => {
    const w = new DistrictWatch(400);
    w.step('harbour', 0);
    expect(w.step('oldtown', 100)).toBeNull();
    expect(w.step('harbour', 200)).toBeNull();
    expect(w.step('oldtown', 300)).toBeNull();
    expect(w.step('harbour', 400)).toBeNull();
  });
  it('forgets where it was on a reset', () => {
    const w = new DistrictWatch(0);
    w.step('harbour', 0);
    w.reset();
    expect(w.step('hill', 10)).toBeNull();
  });
});

describe('where the day’s mail waits', () => {
  it('lists districts, busiest first, from the plan and the stream', () => {
    const lv = { npcs: [{ id: 'a', pos: [0, 0, 0] as [number, number, number] }] } as never;
    const at = (x: number, z: number, senderId?: string) => ({ defId: 'x', recipientId: 'r', spawn: [x, 0, z] as [number, number, number], ...(senderId ? { senderId } : {}) });
    const ds = mailDistricts({ parcels: [at(0, 0), at(1, 1), at(0, -60)], stream: [at(0, 0, 'a')] }, lv);
    expect(ds[0]).toBe('harbour');
    expect(ds.length).toBeGreaterThanOrEqual(2);
    expect(mailDistricts(null)).toEqual([]);
  });
});
