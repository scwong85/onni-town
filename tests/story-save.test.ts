import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { freshSave, SAVE_VERSION } from '../src/save/types';
import { resetFreePlay } from '../src/save/save';
import { emptyFree } from '../src/sim/free';
import { playBot } from '../src/sim/storycheck';
import { fitSlot, learnSkill, newStory, pointsLeft, skillTree, type StoryContent, type StoryState } from '../src/sim/story';
import demoData from '../src/data/story/demo.json';

const demo = demoData as unknown as StoryContent;
const json = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('save v28: story mode', () => {
  const rich = () => ({ ...freshSave('Onni'), rank: 4, coins: 321, warmth: 9, gear: ['shoes'], animals: {}, postmarks: [], free: { ...emptyFree(), delivered: 12 }, town: { restored: ['cafe'], day: 7, lateMail: [] } });

  it('a v27 save gets an empty story book and keeps everything else as it was', () => {
    const { story: _, ...rest } = json(rich());
    const before = migrate({ ...json(rich()), version: SAVE_VERSION });
    const after = migrate({ ...rest, version: 27 });
    expect(after).toEqual({ ...before, story: {} });
    expect(after).toMatchObject({ version: SAVE_VERSION, coins: 321, rank: 4, story: {} });
  });

  it('a story in the save comes back as it was, at any point of it', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = playBot(demo, seed).state;
      const s = migrate(json({ ...rich(), story: { demo: state } }));
      expect(s.story.demo).toEqual(state);
      expect(fitSlot(demo, s.story.demo!)).toEqual(state);
    }
  });

  it('a broken story is dropped alone: nothing else in the save is touched', () => {
    const good = newStory(demo, 5);
    for (const broken of [null, 7, 'x', [], {}, { ...good, n: 0 }, { ...good, day: 3 }, { ...good, story: 'other' }]) {
      expect(migrate(json({ ...rich(), story: { demo: broken, second: { ...good, story: 'second' } } }))).toEqual(migrate(json({ ...rich(), story: { second: { ...good, story: 'second' } } })));
    }
    for (const broken of [undefined, null, [], 'x', 3]) expect(migrate({ ...json(rich()), story: broken })).toEqual(migrate(json(rich())));
    const odd = migrate(json({ ...rich(), story: { demo: { ...good, trust: { aino_baker: 99, x: 'y' }, facts: { a: 1 }, letters: { note: { at: 'lost' } }, points: -4, xp: -1, skills: { legs: 0, dash: 'x' } } } }));
    expect(odd.story.demo).toEqual({ ...good, trust: { aino_baker: 3 } });
  });

  it('v29: a skill from before is its first rank, and the days played count as experience', () => {
    const old = { ...json(newStory(demo, 5)), n: 3, skills: ['double_jump'], points: 2 } as Record<string, unknown>;
    delete old.xp;
    const got = migrate({ ...json(rich()), version: 28, story: { demo: old, bad: null } });
    expect(got.story.demo).toMatchObject({ n: 3, points: 2, xp: 300, skills: { double_jump: 1 } });
    expect(Object.keys(got.story)).toEqual(['demo']);
  });

  it('resetting free play leaves the story alone', () => {
    const s = migrate(json({ ...rich(), story: { demo: newStory(demo, 5) } }));
    expect(resetFreePlay(s).story).toEqual(s.story);
  });

  it('a slot is made to fit a story that has changed since: what is gone is dropped, and skills never outrun the points', () => {
    const tree = skillTree('ronja');
    let s: StoryState = { ...newStory(demo, 5), points: 3 };
    for (const id of ['legs', 'legs', 'double_jump']) s = learnSkill(tree, s, id);
    expect(s.skills).toEqual({ legs: 2, double_jump: 1 });
    const fit = fitSlot(demo, { ...s, points: 1, skills: { ...s.skills, gone: 1 }, facts: { missing: { from: '', n: 1 }, old_fact: { from: '', n: 1 } }, seen: { morning: 1, gone: 1 }, letters: { gone: { at: 'bag' } } })!;
    expect(fit.skills).toEqual({ legs: 1 });
    expect(pointsLeft(tree, fit)).toBe(0);
    expect(fit).toMatchObject({ facts: { missing: {} }, seen: { morning: 1 }, letters: {} });
    expect(Object.keys(fit.facts)).toEqual(['missing']);
    expect(fitSlot(demo, { ...s, day: 'gone' })).toBeNull();
    expect(fitSlot(demo, { ...s, ended: 'gone' })).toBeNull();
  });
});
