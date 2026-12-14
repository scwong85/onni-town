import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { initPhysics } from '../src/sim/physics';
import { createWorld, dialoguePause, syncPets, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

describe('F2a: free play pauses and applies purchases at once', () => {
  it('a Stamp choice stops the free-play clock; solo and co-op rules', () => {
    expect(dialoguePause({ plan: {}, players: [{ active: true, scene: null, drafts: [{}] }] })).toBe(true);
    expect(dialoguePause({ plan: {}, players: [{ active: true, scene: null, drafts: [] }] })).toBe(false);
    // Co-op: one courier choosing does not stop the others.
    expect(dialoguePause({ plan: {}, players: [{ active: true, scene: null, drafts: [{}] }, { active: true, scene: null }] })).toBe(false);
  });

  it('syncPets: a pet appears at once, one switched off leaves, the rest stay', async () => {
    const w = await createWorld(5, 1, { plan: planDay({ seed: 5, players: 1, dayNumber: 3 }), dayLength: 300 });
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
    w.state.pets = [];
    syncPets(w, 0, ['cat']);
    expect(w.state.pets.map((q) => q.kind)).toEqual(['cat']);
    const cat = w.state.pets[0]!;
    syncPets(w, 0, ['cat', 'seal']);
    expect(w.state.pets.map((q) => q.kind).sort()).toEqual(['cat', 'seal']);
    expect(w.state.pets.find((q) => q.kind === 'cat')).toBe(cat);
    syncPets(w, 0, ['seal']);
    expect(w.state.pets.map((q) => q.kind)).toEqual(['seal']);
  });
});
