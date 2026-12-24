import { beforeAll, describe, expect, it } from 'vitest';
import demoData from '../src/data/story/demo.json';
import ronjaData from '../src/data/story/ronja.json';
import { MOOD_PAINT } from '../src/render/facepaint';
import { TICK_RATE } from '../src/sim/constants';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { MOODS, sayTime } from '../src/sim/stage';
import { newStory, planStoryDay, skillKit, skillTree, storyDayLength, type StoryContent } from '../src/sim/story';
import { playStory } from '../src/sim/storyworld';
import { createWorld, setCourier } from '../src/sim/world';
import { frame, run } from './helpers';

beforeAll(async () => { await initPhysics(); });
type Bit = { who?: string; text?: string; mood?: string; cue?: { c: string; who?: string; mood?: string } };
/** Every step anywhere in a story: scenes and letters. */
const stepsOf = (x: unknown): Bit[] => (Array.isArray(x) ? x.flatMap(stepsOf) : x && typeof x === 'object'
  ? [...(Array.isArray((x as { steps?: Bit[] }).steps) ? (x as { steps: Bit[] }).steps : []), ...Object.values(x).flatMap(stepsOf)] : []);

describe('faces of a story', () => {
  it('every mood is painted, and Ronja\'s story uses them: each spoken line has one', () => {
    for (const m of MOODS) expect(MOOD_PAINT[m], m).toBeTruthy();
    const steps = stepsOf(ronjaData), said = steps.filter((s) => s.who && s.text);
    expect(said.length).toBeGreaterThan(300);
    expect(said.filter((s) => !s.mood && !steps.some((q) => q.cue?.c === 'feel' && q.cue.who === s.who)).map((s) => s.text)).toEqual([]);
    const used = new Set(steps.flatMap((s) => s.mood ?? (s.cue?.c === 'feel' ? s.cue.mood! : [])));
    expect([...used].filter((m) => !(MOODS as readonly string[]).includes(m))).toEqual([]);
    expect([...used].sort()).toEqual([...MOODS].sort());
  });

  it('a mood stays until the next one and is gone after the talk; the mouth moves only for words spoken', async () => {
    const c = JSON.parse(JSON.stringify(demoData)) as StoryContent;
    c.scenes.find((x) => x.at === 'dawn')!.body = [{ next: -1, steps: [
      { cue: { c: 'feel', who: 'you', mood: 'worried' } },
      { who: 'aino_baker', text: 'One.', mood: 'angry' },
      { who: '', text: 'She turns away.' },
      { who: 'you', text: 'Two.' },
      { who: 'aino_baker', text: 'Three.', mood: 'warm' },
    ] }] as StoryContent['scenes'][number]['body'];
    const s = newStory(c, 3), w = await createWorld(1, 1, { plan: planStoryDay(c, s), dayLength: storyDayLength(c, s) });
    setCourier(w, 0, { courier: c.courier, ...skillKit(skillTree(c.courier), s), snacks: [] });
    const play = playStory(c, s);
    w.story = play;
    const cast = () => w.state.plan.story!.cast, next = () => { run(w, 1, frame({ buttons: Button.INTERACT })); run(w, 1, frame()); };
    run(w, 2, frame());
    expect(cast()).toMatchObject({ who: 'aino_baker', moods: { you: 'worried', aino_baker: 'angry' }, secs: sayTime('One.') });
    const n = cast()!.n;
    run(w, TICK_RATE, frame());
    expect(cast()!.n).toBe(n); // the same line
    next();
    expect(cast()).toMatchObject({ who: '', n: n + 1, secs: 0, moods: { aino_baker: 'angry' } });
    next();
    expect(cast()).toMatchObject({ who: 'you', moods: { you: 'worried', aino_baker: 'angry' } });
    next();
    expect(cast()!.moods).toEqual({ you: 'worried', aino_baker: 'warm' });
    for (let k = 0; k < 20 && play.run.talk; k++) next();
    expect(play.run.talk).toBeNull();
    expect(cast()).toBeUndefined();
  });
});
