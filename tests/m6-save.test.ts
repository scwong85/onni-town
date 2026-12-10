import { beforeAll, describe, expect, it } from 'vitest';
import { migrate, upTo5 } from '../src/save/migrate';
import { applyDay, buyRankTest, freshSave, heartsFor, loadSave, restore, SAVE_KEY, writeSave, type KV } from '../src/save/save';
import { planDay } from '../src/sim/dayplan';
import { initPhysics } from '../src/sim/physics';
import { createWorld, type DeliveryRecord } from '../src/sim/world';
import { botDeliver } from './bots';

beforeAll(async () => { await initPhysics(); });

const memStore = (): KV & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const rec = (over: Partial<DeliveryRecord>): DeliveryRecord => ({
  tick: 0, parcelUid: 0, npcId: 'aino_baker', stars: 3, warmth: 3, tip: 10, golden: false,
  playerId: 0, defId: 'cake', urgentBonus: false, forPlayer: -1, ...over,
} as DeliveryRecord);

describe('M6 saves', () => {
  it('round-trips through storage and survives a "reload"', () => {
    const store = memStore();
    const s = { ...freshSave('Onni'), warmth: 12, rank: 2, friendship: { aino_baker: 9 } };
    s.town.restored = ['cafe'];
    writeSave(s, store);
    const back = loadSave(store);
    expect(back).toEqual(s);
    expect(heartsFor(back, 'aino_baker')).toBe(2);
  });

  it('migrates the unversioned M2 shape and refuses broken or future data without crashing', () => {
    expect(upTo5({ warmth: 7, coins: 40 })).toMatchObject({ version: 5, warmth: 7, coins: 40, rank: 1, pets: { owned: ['seal'], along: ['seal'] } });
    expect(upTo5({ ...freshSave(), version: 1, rank: 3, coins: 9 })).toMatchObject({ version: 5, rank: 3, coins: 9 });
    // v6 (M17): older saves start fresh.
    expect(migrate({ warmth: 7, coins: 40 })).toMatchObject({ version: 12, warmth: 0, coins: 0 });
    expect(migrate({ version: 99, warmth: 5 })).toEqual(freshSave());
    expect(migrate('nonsense')).toEqual(freshSave());
    const store = memStore();
    store.data.set(SAVE_KEY, '{not json');
    expect(loadSave(store)).toEqual(freshSave());
    expect(migrate({ ...freshSave(), rank: 9, warmth: -4, friendship: { a: 'x', b: 3 } })).toMatchObject({ rank: 5, warmth: 0, friendship: { b: 3 } });
  });

  it('a day adds Warmth and Coins for everyone, but hearts only for the courier who handed each parcel over', () => {
    const day = { deliveries: [rec({ playerId: 0, npcId: 'aino_baker' }), rec({ playerId: 1, npcId: 'old_bram', warmth: 2, tip: 5, stars: 2 })], parcels: [] };
    const a = applyDay(freshSave(), day, 0, true);
    const b = applyDay(freshSave(), day, 1, false);
    expect(a.save.warmth).toBe(5); expect(b.save.warmth).toBe(5);
    expect(a.save.coins).toBe(15);
    expect(a.save.friendship).toEqual({ aino_baker: 4 }); // 3 stars + 1 for a perfect delivery
    expect(b.save.friendship).toEqual({ old_bram: 2 });
    expect(a.summary.hearts[0]).toMatchObject({ npcId: 'aino_baker', before: 0, after: 1 });
    expect(a.summary.hearts[0]!.stories.length).toBe(1);
    expect(a.save.town.day).toBe(1); expect(b.save.town.day).toBe(0); // only the host's town moves on
  });

  it('records unfinished parcels as late mail, which comes first tomorrow', () => {
    const r = applyDay(freshSave(), {
      deliveries: [],
      parcels: [{ defId: 'bread', recipientId: 'eino_fisher', delivered: false }, { defId: 'rank_letter', recipientId: 'x', delivered: false }] as never,
    }, 0, true);
    expect(r.save.town.lateMail).toEqual([{ defId: 'bread', recipientId: 'eino_fisher' }]);
    const plan = planDay({ seed: 3, players: 1, lateMail: r.save.town.lateMail });
    expect(plan.parcels[0]).toMatchObject({ defId: 'bread', recipientId: 'eino_fisher', late: true });
  });

  it('rank test: pay Warmth, deliver tomorrow\'s letter with at least one star, rank up', async () => {
    expect(buyRankTest({ ...freshSave(), warmth: 9 })).toBeNull();
    const paid = buyRankTest({ ...freshSave(), warmth: 14 })!;
    expect(paid).toMatchObject({ warmth: 4, rankTest: true });
    const plan = planDay({ seed: 12, players: 1, rankTests: [0], weather: 'clear', event: 'market' });
    const w = await createWorld(12, 1, { plan, dayLength: 900 });
    const letter = w.state.parcels.find((p) => p.defId === 'rank_letter')!;
    expect(botDeliver(w, 0, letter.uid)).toBe(true);
    const r = applyDay(paid, w.state, 0, true);
    expect(r.summary.rankedUp).toBe(2);
    expect(r.save).toMatchObject({ rank: 2, rankTest: false });
  });

  it('restoring the café costs Warmth and changes the next day\'s town', () => {
    expect(restore({ ...freshSave(), rank: 2, warmth: 20 }, 'cafe')).toBeNull();
    expect(restore({ ...freshSave(), warmth: 30 }, 'cafe')).toBeNull(); // Old Town is not open to a Trainee
    const s = restore({ ...freshSave(), rank: 2, warmth: 30 }, 'cafe')!;
    expect(s.warmth).toBe(5);
    expect(s.town.restored).toEqual(['cafe']);
    expect(restore(s, 'cafe')).toBeNull();
    const days = Array.from({ length: 30 }, (_, i) => planDay({ seed: i, players: 4, restored: s.town.restored }));
    expect(days.every((d) => d.restored.includes('cafe'))).toBe(true);
    expect(days.some((d) => d.parcels.some((p) => p.recipientId === 'noora_barista'))).toBe(true);
  });
});
