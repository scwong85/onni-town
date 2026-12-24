import { beforeAll, describe, expect, it } from 'vitest';
import demoData from '../src/data/story/demo.json';
import { TICK_RATE } from '../src/sim/constants';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import {
  askedLetter, askLetter, canForget, choose, forgetSkill, learnSkill, letterChoices, levelOf, newRun, newStory, openScene, pointsLeft, nextMorning, planStoryDay, skillBlock, skillKit, skillTree, storyDayLength,
  type ShapeId, type StoryContent, type StoryState,
} from '../src/sim/story';
import { playStory, type StoryPlay } from '../src/sim/storyworld';
import { taskDefs } from '../src/sim/tasks';
import { canGiveBack, createWorld, keeperRoom, nextKept, setCourier, teleportPlayer, townNow, type World } from '../src/sim/world';
import { frame, run } from './helpers';

beforeAll(async () => { await initPhysics(); });
const demo = demoData as unknown as StoryContent;
const copy = (): StoryContent => JSON.parse(JSON.stringify(demo)) as StoryContent;

async function start(c: StoryContent, s: StoryState, over: { dayLength?: number } = {}): Promise<{ w: World; play: StoryPlay }> {
  const w = await createWorld(1, 1, { plan: planStoryDay(c, s), dayLength: over.dayLength ?? storyDayLength(c, s) });
  setCourier(w, 0, { courier: c.courier, ...skillKit(skillTree(c.courier), s), snacks: [] });
  const play = playStory(c, s);
  w.story = play;
  return { w, play };
}
const press = (w: World, buttons: number) => { run(w, 1, frame({ buttons })); run(w, 1, frame()); };
/** Read on, giving the `i`th reply to every question, until the talk is over or a letter is to be decided. */
function read(w: World, play: StoryPlay, i = 0): void {
  for (let k = 0; play.run.talk && !askedLetter(play.run); k++) {
    expect(k).toBeLessThan(200);
    press(w, play.run.talk.replies ? [Button.PICK1, Button.PICK2, Button.PICK3][i]! : Button.INTERACT);
  }
}
function goTo(w: World, id: string): void {
  const p = townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength).posOf(id);
  teleportPlayer(w, 0, { x: p.x + 0.9, y: p.y + CAPSULE_CENTER_Y + 0.02, z: p.z + 0.9 });
  run(w, 70, frame());
  press(w, Button.INTERACT);
}
const wait = (w: World, n: number) => run(w, n, frame());

describe('a story day in the town', () => {
  it('plays the demo from the first dawn to an ending, through the same inputs as any day', async () => {
    let s = newStory(demo, 3);
    let { w, play } = await start(demo, s);
    // Day 1: a quiet day. The dawn scene comes by itself, the clock stands still, and no mail comes.
    wait(w, 2);
    expect(play.run.talk?.line?.text).toMatch(/waking up/);
    const at = w.state.tick;
    wait(w, 30);
    expect(w.state.tick).toBe(at); // the day waits while somebody talks
    read(w, play);
    expect(w.state.players[0]!.scene).toBeNull();
    expect(w.state.parcels).toHaveLength(0);
    goTo(w, 'saga_florist');
    expect(play.run.state.seen.saga_early).toBe(1);
    read(w, play);
    goTo(w, 'aino_baker');
    expect(w.state.players[0]!.scene).toMatchObject({ npcId: 'aino_baker', story: true });
    read(w, play);
    expect(play.run.state.facts.missing).toEqual({ from: 'aino_baker', n: 1 });
    expect(play.canCallIt(w)).toBe(false);
    press(w, Button.CALL_IT);
    expect(w.state.day.phase).toBe('playing');
    goTo(w, 'saga_florist');
    read(w, play);
    // The letter is in the bag and takes a place there.
    const letter = w.state.parcels.find((q) => q.letter)!;
    expect(letter).toMatchObject({ bag: true, petOf: 0, recipientId: 'aino_baker' });
    expect(keeperRoom(w.state, 0, 2, 0).bagRoom).toBe(1);
    goTo(w, 'aino_baker');
    expect(askedLetter(play.run)).toBe('note');
    press(w, Button.INTERACT); // Interact decides nothing
    expect(askedLetter(play.run)).toBe('note');
    press(w, Button.PICK1);
    expect(play.run.state.letters.note).toEqual({ at: 'delivered' });
    read(w, play);
    expect(letter).toMatchObject({ delivered: true, bag: false });
    expect(w.state.deliveries).toHaveLength(0); // no stars or tips for it
    expect(play.canCallIt(w)).toBe(true);
    press(w, Button.CALL_IT);
    expect(play.run.talk?.line?.text).toMatch(/lamps come on/); // the evening scene, before the day ends
    read(w, play);
    wait(w, 3);
    expect(w.state.day.phase).toBe('ended');

    s = play.morning();
    expect(s).toMatchObject({ day: 'second', n: 2, past: ['first'], points: 1 });
    ({ w, play } = await start(demo, s));
    expect(w.state.plan.weather).toBe('fog');
    wait(w, 5);
    goTo(w, 'saga_florist');
    read(w, play);
    teleportPlayer(w, 0, { x: 4, y: CAPSULE_CENTER_Y + 0.02, z: 9 }); // walking up to a spot is enough
    wait(w, 20);
    expect(play.run.state.seen.the_pot).toBe(2);
    read(w, play);
    press(w, Button.CALL_IT);
    wait(w, 3);
    expect(w.state.day.phase).toBe('ended');

    s = play.morning();
    ({ w, play } = await start(demo, s));
    wait(w, 5);
    goTo(w, 'aino_baker');
    read(w, play, 1);
    wait(w, 3);
    expect(w.state.day.phase).toBe('ended'); // `end day`
    expect(play.morning()).toMatchObject({ ended: 'new', choices: { recipe: 'new', 'letter:note': 'deliver' } });
  });

  it('a story day without a clock never ends by itself; people with nothing to say just chat', async () => {
    const { w, play } = await start(demo, newStory(demo, 3), { dayLength: 5 });
    wait(w, 2); read(w, play);
    wait(w, 10 * TICK_RATE);
    expect(w.state.day.phase).toBe('playing');
    goTo(w, 'saga_florist'); read(w, play);
    goTo(w, 'saga_florist');
    expect(play.run.talk).toBeNull();
    expect(w.state.players[0]!.scene?.talk).toBeDefined();
  });

  describe('a letter', () => {
    async function withLetter() {
      const s = newStory(demo, 3);
      s.letters.note = { at: 'bag' }; s.facts.missing = { from: '', n: 1 }; s.seen = { morning: 1, saga_note: 1 };
      const d = await start(demo, s);
      wait(d.w, 5);
      return d;
    }
    it('held: stays in the bag, takes its place again tomorrow, and does not stand in the way of what they want to say', async () => {
      const { w, play } = await withLetter();
      goTo(w, 'aino_baker');
      press(w, Button.DROP);
      expect(play.run.state.letters.note).toEqual({ at: 'bag', held: true });
      read(w, play);
      goTo(w, 'aino_baker');
      expect(play.run.talk?.body).toBe('scene:aino_missing');
      read(w, play);
      goTo(w, 'aino_baker');
      expect(askedLetter(play.run)).toBe('note'); // and then it can be decided after all
      const next = nextMorning(demo, play.run);
      const day2 = await start(demo, next);
      wait(day2.w, 5);
      expect(day2.w.state.parcels.filter((q) => q.letter && q.bag)).toHaveLength(1);
    });
    it('opened: read, still to be decided, and not to be opened twice', async () => {
      const { w, play } = await withLetter();
      goTo(w, 'aino_baker');
      press(w, Button.PICK3);
      expect(play.run.talk?.body).toBe('letter:note:open');
      read(w, play);
      expect(askedLetter(play.run)).toBe('note');
      expect(letterChoices(play.run.state, 'note')).toEqual(['deliver', 'return', 'hold']);
      press(w, Button.PICK2);
      expect(play.run.state.letters.note).toEqual({ at: 'returned', opened: true });
    });
    it('can not be dropped, thrown or given back', async () => {
      const { w } = await withLetter();
      const q = w.state.parcels.find((x) => x.letter)!;
      press(w, Button.DROP);
      expect(q.bag).toBe(true);
      expect(nextKept(w.state, 0)).toBeUndefined();
      expect(canGiveBack(w.state, 0, q.uid)).toBe(false);
    });
  });
});

describe('kinds of day', () => {
  const only = (shape: ShapeId): { c: StoryContent; s: StoryState } => { const c = copy(); c.days[0]!.shape = shape; c.days[0]!.until = { k: 'fact', id: 'card' }; return { c, s: newStory(c, 4) }; };
  it('a round has its mail and its clock, and the evening scene still comes before the end', async () => {
    const { c, s } = only('round');
    const { w, play } = await start(c, s, { dayLength: 4 });
    expect(w.state.plan.parcels.length).toBeGreaterThan(0);
    expect(w.state.plan).toMatchObject({ drafts: false, story: { clock: true } });
    expect(w.state.plan.round).toBeUndefined();
    wait(w, 2); read(w, play);
    wait(w, 5 * TICK_RATE);
    expect(play.run.talk?.body).toBe('scene:evening');
    expect(w.state.day.phase).toBe('playing');
    read(w, play); wait(w, 3);
    expect(w.state.day.phase).toBe('ended');
  });
  it.each(['climb', 'storm', 'handover'] as const)('a %s uses the game\'s own, with nothing else in the post', async (shape) => {
    const { c, s } = only(shape);
    const { w, play } = await start(c, s, { dayLength: 6 });
    expect(taskDefs.find((t) => t.id === w.state.plan.task)?.kind).toBe(shape);
    expect(w.state.plan.parcels.every((p) => p.task)).toBe(true);
    wait(w, 2); read(w, play);
    w.state.task!.result = 'passed';
    wait(w, 2);
    expect(play.run.state.tasks).toEqual({ first: 'passed' });
    wait(w, 8 * TICK_RATE); read(w, play); wait(w, 3);
    expect(w.state.day.phase).toBe(shape === 'storm' ? 'ended' : 'playing');
  });
  it('left undone it did not come off, and the story goes on', async () => {
    const { c, s } = only('storm');
    const { w, play } = await start(c, s, { dayLength: 3 });
    wait(w, 2); read(w, play); wait(w, 4 * TICK_RATE); read(w, play); wait(w, 3);
    expect(play.morning()).toMatchObject({ tasks: { first: 'failed' }, day: 'second' });
  });
});

describe('skills', () => {
  const tree = skillTree('ronja');
  const rich = (): StoryState => ({ ...newStory(demo, 1), points: 40 });
  const learn = (s: StoryState, ...ids: string[]) => ids.reduce((x, id) => learnSkill(tree, x, id), s);
  it('cost points, come in ranks, rest on others, and some must be taught', () => {
    expect(skillBlock(tree, newStory(demo, 1), 'legs')).toBe('points');
    expect(skillBlock(tree, rich(), 'double_jump')).toBe('needs');
    expect(skillBlock(tree, rich(), 'hook')).toBe('taught');
    expect(skillBlock(tree, { ...rich(), taught: ['hook'] }, 'hook')).toBeNull();
    expect(learn(rich(), 'dash').skills).toEqual({});
    const s = learn(rich(), 'legs', 'double_jump', 'dash', 'dash', 'dash', 'dash');
    expect(s.skills).toEqual({ legs: 1, double_jump: 1, dash: 3 });
    expect(skillBlock(tree, s, 'dash')).toBe('full');
    expect(pointsLeft(tree, s)).toBe(35);
    expect(skillBlock(tree, s, 'rooftops')).toBe('needs'); // a second rank further down
    expect(pointsLeft(tree, learn(s, 'double_jump', 'rooftops'))).toBe(32); // the top costs two
  });
  it('a level is worth a point, and each takes a little more than the last', () => {
    expect([0, 99, 100, 214, 215].map(levelOf)).toEqual([1, 1, 2, 2, 3]);
    expect(pointsLeft(tree, { ...newStory(demo, 1), xp: 215 })).toBe(2);
  });
  it('the two tops of a branch close each other, and ranks are taken back on a quiet day only', () => {
    const s = learn(rich(), 'big_bag', 'big_bag', 'hands', 'folding', 'long_post', 'quick_sort', 'express');
    expect(skillBlock(tree, s, 'route')).toBe('closed');
    expect(canForget(tree, s, 'express', 'round')).toBe(false);
    expect(canForget(tree, s, 'quick_sort', 'quiet')).toBe(false); // express rests on it
    expect(canForget(tree, s, 'big_bag', 'quiet')).toBe(true); // the second rank carries nothing
    expect(canForget(tree, forgetSkill(tree, s, 'big_bag', 'quiet'), 'big_bag', 'quiet')).toBe(false);
    expect(skillBlock(tree, learn(forgetSkill(tree, s, 'express', 'quiet')), 'route')).toBeNull();
  });
  it('each rank does what it says', async () => {
    const plain = (await start(demo, rich())).w.state.players[0]!.perks;
    const perks = async (...ids: string[]) => (await start(demo, learn({ ...rich(), taught: ['hook'] }, ...ids))).w.state.players[0]!.perks;
    expect(plain).toMatchObject({ canAirJump: 0, satchel: 2, walk: 1 });
    expect((await perks('legs')).walk).toBeCloseTo(1.1);
    expect((await perks('legs', 'legs', 'legs')).walk).toBeCloseTo(1.33, 2);
    expect(await perks('legs', 'double_jump', 'double_jump', 'dash', 'dash', 'dash')).toMatchObject({ canAirJump: 1, airJumps: 2, canDash: 1, dashes: 2, swoop: 1 });
    expect(await perks('hook', 'hook')).toMatchObject({ canHook: 1, hookReach: 1.35 });
    expect((await perks('big_bag', 'big_bag')).satchel).toBe(plain.satchel + 2);
    expect(await perks('big_bag', 'big_bag', 'folding', 'quick_sort', 'route')).toMatchObject({ route: 4, sortingOffice: 1, envelope: 1 });
    expect((await perks('hands', 'long_post', 'big_bag', 'folding', 'quick_sort', 'express')).express).toBe(1);
  });
  it('one learned in the middle of a day works from that moment, and is still there the next morning', async () => {
    const { w, play } = await start(demo, rich());
    read(w, play);
    play.learn(w, 'legs');
    expect(w.state.players[0]!.perks.walk).toBeCloseTo(1.1);
    play.learn(w, 'dash'); // not without the jump
    expect(play.morning().skills).toEqual({ legs: 1 });
  });
  it('what they change about the story: longer countdowns, warmer hearts, a letter read against the light', () => {
    const c = JSON.parse(JSON.stringify(demo)) as StoryContent, env = { weather: 'clear', fraction: 0 };
    c.scenes[0]!.body = [{ steps: [{ do: { k: 'timer', s: 10, id: c.scenes[0]!.id, text: '' } }, { do: { k: 'trust', id: 'aino_baker', by: 1 } }, { who: 'aino_baker', text: 'Nothing.', hides: true }], next: -1 }];
    const run = newRun(learn(rich(), 'ear', 'heart', 'eyes', 'eyes', 'talk', 'talk', 'nerve', 'fool'));
    openScene(c, run, env, c.scenes[0]!.id);
    expect(run.timer!.total).toBe(12 * TICK_RATE);
    expect(run.state.trust.aino_baker).toBe(2);
    expect(run.gained.map((g) => g.why)).toContain('Seeing through people');
    const l = c.letters[0]!;
    run.talk = null; run.queue = []; run.state.letters[l.id] = { at: 'bag' };
    askLetter(run, l.id);
    choose(c, run, env, letterChoices(run.state, l.id).indexOf('open'));
    expect(run.state.letters[l.id]).toEqual({ at: 'bag', peeked: true });
    expect(letterChoices(run.state, l.id)).not.toContain('open');
  });
});

describe('a story has its own animal', () => {
  const kinds = (w: World) => w.state.pets.filter((q) => q.owner === 0).map((q) => q.kind);
  it('the courier walks alone until one joins; it is there at once, and again the next morning', async () => {
    const s = newStory(demo, 3), { w, play } = await start(demo, s);
    wait(w, 2);
    read(w, play);
    expect(kinds(w)).toEqual([]);
    goTo(w, 'old_bram');
    read(w, play);
    wait(w, 2);
    expect(kinds(w)).toEqual(['corgi']);
    goTo(w, 'aino_baker');
    while (!play.run.talk!.replies) press(w, Button.INTERACT);
    expect(play.run.talk!.replies).toHaveLength(3); // the corgi could sniff it out
    expect(planStoryDay(demo, nextMorning(demo, play.run)).pets).toEqual([{ owner: 0, kind: 'corgi' }]);
  });
  it('one from the first day, another in its place, and none again; one with mail on its back brings that first', async () => {
    const c = { ...copy(), animal: 'cat' }, { w, play } = await start(c, newStory(c, 3));
    wait(w, 2);
    expect(kinds(w)).toEqual(['cat']);
    read(w, play);
    play.run.state.animal = 'fox';
    wait(w, 2);
    expect(kinds(w)).toEqual(['fox']);
    w.state.parcels.push({ uid: 99, defId: 'letter', delivered: false, holder: null, holder2: null, pet: true, petOf: 0, petSlot: 0, pos: { x: 0, y: 0, z: 0 } } as unknown as World['state']['parcels'][number]);
    delete play.run.state.animal;
    play.step(w, w.state.players[0]!, { next: false, drop: false, picked: -1, callIt: false });
    expect(kinds(w)).toEqual(['fox']);
    w.state.parcels.pop();
    wait(w, 2);
    expect(kinds(w)).toEqual([]);
  });
});
