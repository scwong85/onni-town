import { describe, expect, it } from 'vitest';
import { emptyFree, FREE, slotsUsed, stampStock } from '../src/sim/free';
import { buyFreeStamp, equipFreeStamp, unequipFreeStamp } from '../src/save/save';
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
    expect(n.free.equipped).toEqual([id]); // a free slot: it goes into play
    expect(buyFreeStamp({ ...save, coins: 1 }, id)).toBeNull();
  });
  it('with every slot taken a bought Stamp waits in the collection until one is taken out', () => {
    const base = { ...freshSave(), coins: 1000 };
    let save = base;
    const seen = new Set<string>();
    for (let seed = 1; save.free.stamps.length < FREE.slots + 1 && seed < 400; seed++) {
      for (const id of stampStock(save.free, save.rank, save.gear, seed)) {
        if (save.free.stamps.length >= FREE.slots + 1 || seen.has(id)) continue;
        seen.add(id);
        const n = buyFreeStamp(save, id);
        if (n) save = { ...n, coins: 1000 };
      }
    }
    expect(save.free.stamps.length).toBe(FREE.slots + 1);
    expect(slotsUsed(save.free.equipped)).toBe(FREE.slots);
    const extra = save.free.stamps.find((id) => !save.free.equipped.includes(id))!;
    expect(equipFreeStamp(save, extra)).toBeNull(); // no room
    const out = unequipFreeStamp(save, save.free.equipped[0]!)!;
    expect(out.free.stamps).toEqual(save.free.stamps); // still owned
    expect(equipFreeStamp(out, extra)!.free.equipped).toContain(extra);
  });
});
