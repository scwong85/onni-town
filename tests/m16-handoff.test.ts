import { beforeAll, describe, expect, it } from 'vitest';
import flourishData from '../src/data/flourishes.json';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { createWorld, FLOURISH_BONUS, FLOURISH_IDS, flourishesFor, TICK_RATE, type DeliveryRecord, type World } from '../src/sim/world';
import { REACTION_SOUNDS } from '../src/ui/audio';
import { flourishText } from '../src/ui/handoff';
import { REACTION_PARTICLES, REACTION_POSES, reactionData, reactionFor } from '../src/ui/reactions';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const base = { traits: [] as string[], temperatureQuality: 1, condition: 1, onTime: false, streak: 0, far: false, golden: false };

describe('M16 flourishes (sim)', () => {
  it('each style line has its rule', () => {
    expect(flourishesFor(base)).toEqual([]);
    expect(flourishesFor({ ...base, traits: ['hot'] })).toEqual(['warm']);
    expect(flourishesFor({ ...base, traits: ['cold'], temperatureQuality: 0.95 })).toEqual(['warm']);
    expect(flourishesFor({ ...base, traits: ['hot'], temperatureQuality: 0.5 })).toEqual([]);
    expect(flourishesFor({ ...base, traits: ['fragile'] })).toEqual(['perfect']);
    expect(flourishesFor({ ...base, traits: ['fragile'], condition: 0.9 })).toEqual([]);
    expect(flourishesFor({ ...base, onTime: true })).toEqual(['early']);
    expect(flourishesFor({ ...base, streak: 1 })).toEqual([]); // the 2nd link is just a chain
    expect(flourishesFor({ ...base, streak: 2 })).toEqual(['chain']);
    expect(flourishesFor({ ...base, far: true, golden: true })).toEqual(['far', 'golden']);
    expect(flourishesFor({ traits: ['hot', 'fragile'], temperatureQuality: 1, condition: 1, onTime: true, streak: 4, far: true, golden: true }))
      .toEqual(['warm', 'perfect', 'early', 'chain', 'far', 'golden']);
  });

  it('flourishes.json holds every flourish, each with a line, and adds a tenth of the base tip', () => {
    expect(FLOURISH_BONUS).toBe(0.1);
    expect([...FLOURISH_IDS].sort()).toEqual(['above', 'chain', 'early', 'far', 'golden', 'goodpet', 'letterbox', 'line', 'longshot', 'perfect', 'swoop', 'warm']);
    for (const f of (flourishData as { flourishes: { text: string }[] }).flourishes) expect(f.text.length).toBeGreaterThan(3);
    const r = { defId: 'soup', npcId: 'aino', streak: 3 };
    expect(flourishText('chain', r)).toBe('Chain ×4!');
    expect(flourishText('warm', r)).toBe('Still warm!');
    expect(flourishText('warm', { ...r, defId: 'ice_cream' })).toBe('Still cold!');
    expect(flourishText('early', { ...r, defId: 'urgent_letter' })).toBe('Before noon!');
  });

  it('a quick run of deliveries earns flourishes, and each adds its share to the tip', async () => {
    const w: World = await createWorld(77, 1, { parcels: ['soup', 'cake', 'bread', 'yarn'], dayLength: 900 });
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
    for (const q of [...w.state.parcels]) botDeliver(w, 0, q.uid);
    const recs = w.state.deliveries as DeliveryRecord[];
    expect(recs.length).toBeGreaterThanOrEqual(3);
    for (const r of recs) {
      const p = r.tipParts!;
      const n = r.flourishes?.length ?? 0;
      const plain = r.tip - p.golden - p.due - p.streak - (p.flourish ?? 0);
      expect(p.flourish ?? 0).toBe(Math.round(plain * FLOURISH_BONUS * n));
      expect(Boolean(p.flourish)).toBe(n > 0 && plain > 0);
    }
    const soup = recs.find((r) => r.defId === 'soup');
    if (soup && soup.stars === 3) expect(soup.flourishes).toContain('warm');
    const cake = recs.find((r) => r.defId === 'cake');
    if (cake && cake.stars === 3) expect(cake.flourishes).toContain('perfect');
    // The third link of a chain says so.
    const third = recs.find((r) => (r.streak ?? 0) >= 2);
    if (third && third.stars > 0) expect(third.flourishes).toContain('chain');
    expect(recs.some((r) => (r.flourishes?.length ?? 0) > 0)).toBe(true);
  }, 60_000);
});

describe('M16 recipient reactions (data)', () => {
  it('every parcel resolves to a reaction made of known poses, particles and sounds', () => {
    for (const d of parcelDefs) {
      const r = reactionFor(d);
      expect(REACTION_POSES).toContain(r.pose);
      expect(REACTION_PARTICLES).toContain(r.particles);
      expect(REACTION_SOUNDS).toContain(r.sound);
    }
    for (const r of [...Object.values(reactionData.byParcel), ...reactionData.byTrait, reactionData.default]) {
      expect(REACTION_POSES).toContain(r.pose);
      expect(REACTION_PARTICLES).toContain(r.particles);
      expect(REACTION_SOUNDS).toContain(r.sound);
    }
  });

  it('the signature reactions name real parcels, and traits fall back sensibly', () => {
    const ids = Object.keys(reactionData.byParcel);
    expect(ids.length).toBe(12);
    for (const id of ids) expect(() => getParcelDef(id)).not.toThrow();
    expect(reactionFor(getParcelDef('cello'))).toMatchObject({ pose: 'play', sound: 'cello' });
    expect(reactionFor(getParcelDef('coffee'))).toMatchObject({ pose: 'blow', particles: 'steam' });
    expect(reactionFor(getParcelDef('ice_cream')).pose).toBe('shiver');
    expect(reactionFor(getParcelDef('yarn'))).toEqual(reactionData.default);
  });
});
