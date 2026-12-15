import { describe, expect, it } from 'vitest';
import { emptyFree, freePages, pagesUsed, stampStock, storePrice } from '../src/sim/free';
import { buyFreeStamp } from '../src/save/save';
import { freshSave } from '../src/save/types';

describe('free-play evening Stamp store', () => {
  it('stocks stamps that add or upgrade, the same for the same seed', () => {
    const a = stampStock(emptyFree(), 3, [], 42), b = stampStock(emptyFree(), 3, [], 42);
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
    expect(stampStock(emptyFree(), 3, [], 43)).not.toEqual(a);
  });
  it('buying costs coins and puts the Stamp in the book', () => {
    const save = { ...freshSave(), coins: 500 };
    const id = stampStock(save.free, save.rank, save.gear, 1)[0]!;
    const n = buyFreeStamp(save, id)!;
    expect(n.coins).toBeLessThan(500);
    expect(n.free.stamps.length).toBe(1);
    expect(pagesUsed(n.free)).toBeLessThanOrEqual(freePages(n.free));
    expect(buyFreeStamp({ ...save, coins: 1 }, id)).toBeNull();
  });
});
