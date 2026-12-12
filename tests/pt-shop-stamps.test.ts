import { describe, expect, it } from 'vitest';
import { newRun, shopStock } from '../src/sim/round';
import { copiesStack, getStampDef, pageCost, roundPool } from '../src/sim/stamps';

describe('play test after A7: the shop and Stamp copies', () => {
  it('Bigger Book (only book room, and it costs more pages than it adds) is never offered', () => {
    expect(pageCost('bigger_book')).toBeGreaterThan(getStampDef('bigger_book').effects[0]!.value);
    for (const c of ['ronja', 'kai', 'wilma', 'bruno', 'siri']) expect(roundPool(c).some((s) => s.id === 'bigger_book')).toBe(false);
    // Pigeonholes pays for its page and still gives the satchel: it stays.
    expect(roundPool('ronja').some((s) => s.id === 'pigeonholes')).toBe(true);
    for (const slots of [true, false]) for (let seed = 1; seed <= 40; seed++) {
      const run = newRun(seed, { goodwill: true, slots }, 'ronja');
      for (let day = 1; day <= 5; day++) { run.day = day; expect(shopStock(run).some((i) => i.id === 'bigger_book')).toBe(false); }
    }
  });

  it('copies of add and mul Stamps stack; on/off ones do not', () => {
    expect(copiesStack('pigeonholes')).toBe(true);
    expect(copiesStack('gossip')).toBe(false);
  });
});

describe('play test after A7: stacking and ownership cues', () => {
  it('every offered Stamp says whether it stacks; an owned one says so, with what another copy does', async () => {
    const { ownedNote, stackTag } = await import('../src/ui/stacking');
    expect(stackTag('pigeonholes')).toContain('Stacks');
    expect(stackTag('gossip')).toContain('1× only');
    expect(ownedNote('gossip', [])).toBe('');
    expect(ownedNote('gossip', ['gossip'])).toContain('another copy adds nothing');
    expect(ownedNote('pigeonholes', ['pigeonholes', 'pigeonholes+'])).toContain('Owned ×2');
    expect(ownedNote('pigeonholes', ['pigeonholes'])).toContain('another copy stacks');
  });
});
