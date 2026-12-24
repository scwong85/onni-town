import { describe, expect, it } from 'vitest';
import data from '../src/data/story/ronja.json';
import { playBot, combinations } from '../src/sim/storycheck';
import { deedsNow, matters, newRun, newStory, notesOf, openScene, trailNow, weighs, type StoryContent, type StoryState } from '../src/sim/story';

const c = data as unknown as StoryContent;
const with_ = (facts: string[], more: Partial<StoryState> = {}): StoryState => ({ ...newStory(c, 1), facts: Object.fromEntries(facts.map((id) => [id, { from: '', n: 1 }])), ...more });
const env = { weather: 'clear', fraction: 0 };

/** Play test: "I don't know which choice has consequences", and the page with everything on it was too long to read. */
describe('the way to the answer', () => {
  it('starts with the question, and shows one open step at a time', () => {
    expect(trailNow(c, newStory(c, 1))).toEqual([]);
    expect(trailNow(c, with_(['asked']))).toEqual([{ ask: c.trail![0]!.ask }]);
    const one = trailNow(c, with_(['asked', 'm_day']));
    expect(one).toHaveLength(2);
    expect(one[0]!.told).toBe(c.trail![0]!.told);
    expect(one[1]).toEqual({ ask: c.trail![1]!.ask });
  });
  it('says so when a step was passed over', () => {
    expect(trailNow(c, with_(['asked', 'm_day', 'full'])).map((x) => (x.told ? 'told' : x.missed ? 'missed' : 'open'))).toEqual(['told', 'missed', 'told', 'open']);
  });
  it('keeps what is on it, and what was done, out of the small notes', () => {
    expect(notesOf(c, with_(['m_day', 'owned', 'cup', 'asked']))).toEqual(['cup']);
  });
});

describe('what was done, and what came of it', () => {
  it('a deed is there at once, and what came of it later', () => {
    const s = with_(['owned']);
    expect(deedsNow(c, s)).toEqual([{ text: c.deeds!.find((d) => d.text.includes('that you had signed'))!.text, so: [] }]);
    expect(deedsNow(c, { ...s, seen: { harbour_dawn: 2 } })[0]!.so).toHaveLength(1);
  });
  it('by the end every big choice has come to something, however it was made', () => {
    for (const [i, forced] of combinations(c).entries()) {
      const s = playBot(c, i + 1, { forced }).state, deeds = deedsNow(c, s);
      expect(deeds.length).toBeGreaterThan(5);
      for (const d of deeds) if (!/in time\.$/.test(d.text)) expect(d.so.length, `${d.text} (${JSON.stringify(forced)})`).toBeGreaterThan(0);
      expect(trailNow(c, s).slice(0, 4).every((x) => x.told)).toBe(true);
    }
  });
  it('a choice that will be remembered says so, and small talk does not', () => {
    const at = (id: string, day: string) => {
      const run = newRun({ ...with_(['m_day', 'm_wall']), day });
      run.dawned = true;
      openScene(c, run, env, id);
      return run;
    };
    const marked = (id: string, day: string) => {
      const run = at(id, day), body = c.scenes.find((x) => x.id === id)!.body, out: boolean[] = [];
      body.forEach((n, i) => { if (n.ask) { run.talk!.node = i; run.talk!.replies = n.ask.map((_, k) => k); out.push(weighs(c, run)); } });
      return out;
    };
    expect(marked('aatos_last', 'home')).toEqual([true]);
    expect(marked('lind_canal', 'granary')).toEqual([true]);
    expect(marked('aatos_boots', 'home')).toEqual([false]);
  });
});

it('people who take the day further are marked apart from the ones who only chat', () => {
  const main = (id: string, day: string) => matters(c, { ...newStory(c, 1), day }, c.scenes.find((x) => x.id === id)!);
  expect(['aatos_boots', 'lind_offer', 'timo_last', 'aatos_last', 'halme_lift'].map((x) => main(x, 'home'))).toEqual([true, true, true, true, true]);
  expect(['timo_early', 'halme_first', 'aatos_bye'].map((x) => main(x, 'home'))).toEqual([false, false, false]);
  expect(main('hilda_stamp', 'harbour')).toBe(true);
  expect(main('eino_door', 'granary')).toBe(false);
});
