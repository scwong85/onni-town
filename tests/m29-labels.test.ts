/** M29 step 5: world labels by distance (docs/plans/UX-less-is-more.md §6, §8). */
import { describe, expect, it } from 'vitest';
import { LABEL_NEAR, LABEL_RANK, LABEL_WORDS, pickLabels, type LabelAsk } from '../src/render/labelpick';

const ask = (id: string, d: number, rank: number, icon = '•', near?: number): LabelAsk => ({ id, d, rank, icon, ...(near ? { near } : {}) });

describe('M29 step 5: icons far, words near', () => {
  it('a tag shows its words within 8 m and only its icon further off; one without an icon hides when far', () => {
    const how = pickLabels([ask('near', LABEL_NEAR - 1, LABEL_RANK.from, '📦'), ask('far', 30, LABEL_RANK.from, '📦'), ask('name', 20, LABEL_RANK.plain, '')]);
    expect(how.get('near')).toBe('text');
    expect(how.get('far')).toBe('icon');
    expect(how.get('name')).toBe('none');
  });

  it('a tag can ask for words from further off (the recipient of mail you carry)', () => {
    expect(pickLabels([ask('to', 25, LABEL_RANK.to, '✉', 30)]).get('to')).toBe('text');
  });

  it(`at most ${LABEL_WORDS} tags show words at once: the most important first, then the nearest; the rest fall back`, () => {
    const how = pickLabels([
      ask('name1', 1, LABEL_RANK.plain, ''),
      ask('chat', 2, LABEL_RANK.speech, '💬'),
      ask('sender', 6, LABEL_RANK.from, '📦'),
      ask('quest', 7, LABEL_RANK.quest, '!'),
      ask('mine', 20, LABEL_RANK.to, '✉', 30),
      ask('shop', 3, LABEL_RANK.sign, '🎩', 12),
    ]);
    const words = [...how].filter(([, h]) => h === 'text').map(([id]) => id);
    expect(words).toEqual(['sender', 'quest', 'mine']);
    expect(how.get('chat')).toBe('icon');
    expect(how.get('shop')).toBe('icon');
    expect(how.get('name1')).toBe('none');
  });

  it('two of the same rank: the nearer one gets the words', () => {
    const how = pickLabels([ask('a', 5, LABEL_RANK.wait), ask('b', 2, LABEL_RANK.wait)], 1);
    expect(how.get('b')).toBe('text');
    expect(how.get('a')).toBe('icon');
  });
});
