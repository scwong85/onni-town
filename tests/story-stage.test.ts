import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TICK_RATE } from '../src/sim/constants';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { actorPose, arrived, cueStage, newStage, readTime, travel, type Stage } from '../src/sim/stage';
import { advance, newRun, newStory, openBook, openScene, planStoryDay, skillKit, skillTree, storyDayLength, type StoryContent, type StoryEnv } from '../src/sim/story';
import { playStory, type StoryPlay } from '../src/sim/storyworld';
import { createWorld, setCourier, teleportPlayer, townNow, type World } from '../src/sim/world';
import { frame, run } from './helpers';

const TEXT = `story: Film
courier: ronja
person guest: Guest, somebody
  look: hilda_sorter
  size: 0.7
fact late: Too late.
fact won: In time.
stand here -30 0 -290 0: here
stand there -30 0 -284 90: there
stand far -20 0 -284 0: far
day one quiet: One
  elsewhere fogpoint: Elsewhere
  place guest: here
  start: far
  until: fact late
scene open at dawn
  @ film
  @ shot 0 5 0 look 1 2 3
  @ shot 0 5 9 look 1 2 3 over 2
  @ put you there
  @ go guest there far
  @ wait guest
  > First.
  guest: Second.
  * Yes.
    guest: Third.
  @ gone van
  @ light 0.5
  ! timer 2 toolate: Hurry
scene toolate at call
  @ film
  > Over.
  ! fact late
  ! then after
scene after at call
  guest: After.
scene there at spot -24 0 -284 beacon
  ! timer off
  ! fact won
  > Won.
ending end: End
  > End.
`;
const tool = join(__dirname, '..', 'tools', 'story.py');
const dir = mkdtempSync(join(tmpdir(), 'onni-stage-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const compile = (id: string, text: string) => {
  mkdirSync(join(dir, id, 'film'), { recursive: true });
  writeFileSync(join(dir, id, 'film', 'x.txt'), text);
  const r = spawnSync('python3', [tool, '--src', join(dir, id), '--out', join(dir, `${id}-out`)], { encoding: 'utf8' });
  return { said: r.stderr, story: () => JSON.parse(readFileSync(join(dir, `${id}-out`, 'film.json'), 'utf8')) as StoryContent };
};
let c: StoryContent;
beforeAll(async () => {
  await initPhysics();
  const r = compile('ok', TEXT);
  expect(r.said).toBe('');
  c = r.story();
  openBook(c);
});
const start = async (): Promise<{ w: World; play: StoryPlay }> => {
  const s = newStory(c, 1);
  const w = await createWorld(1, 1, { plan: planStoryDay(c, s), dayLength: storyDayLength(c, s) });
  setCourier(w, 0, { courier: c.courier, ...skillKit(skillTree(c.courier), s), snacks: [] });
  const play = playStory(c, s);
  w.story = play;
  run(w, 2, frame());
  return { w, play };
};
const press = (w: World, buttons: number) => { run(w, 1, frame({ buttons })); run(w, 1, frame()); };
const stage = (w: World): Stage => w.state.plan.story!.stage!;
const where = (w: World) => townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength).posOf('film_guest');

it('a film that leads straight into another keeps the light and the people; into anything else it does not', () => {
  const cues = (next: string) => {
    const film: StoryContent = { ...c, scenes: [
      { id: 'one', at: 'call', body: [{ steps: [{ cue: { c: 'film' } }, { cue: { c: 'light', at: 0.9 } }, { do: { k: 'then', id: next } }, { who: '', text: 'One.' }] }] },
      { id: 'two', at: 'call', body: [{ steps: [{ cue: { c: 'film' } }, { who: '', text: 'Two.' }] }] },
      { id: 'talk', at: 'call', body: [{ steps: [{ who: '', text: 'Hello.' }] }] },
    ] as unknown as StoryContent['scenes'] };
    const r = newRun(newStory(film, 1)), e = { weather: 'clear', fraction: 0, mail: 0 } as unknown as StoryEnv;
    openScene(film, r, e, 'one');
    advance(film, r, e);
    return r.cues.map((q) => q.c);
  };
  expect(cues('two')).toEqual(['film', 'light', 'cut', 'film']);
  expect(cues('talk')).toEqual(['film', 'light', 'live']);
  const s = cueStage({ ...newStage(), film: true, light: 0.9, black: true }, { c: 'cut' }, () => ({ x: 0, y: 0, z: 0, yaw: 0, moving: false }));
  expect(s).toMatchObject({ film: true, light: 0.9, black: false, view: null });
});
describe('the stage', () => {
  const nobody = () => ({ x: 0, y: 0, z: 0, yaw: 0, moving: false });
  it('people walk from where they are along their stands, face the way they go, and stop', () => {
    let s = cueStage(newStage(), { c: 'put', who: 'a', at: 'here' }, nobody);
    s = cueStage(s, { c: 'go', who: 'a', to: ['there', 'far'], speed: 2 }, nobody);
    const a = s.actors.a!;
    expect(travel(a)).toBeCloseTo(8); // 6 m and 10 m at 2 m/s
    expect(actorPose(a, 1.5 * TICK_RATE)).toMatchObject({ x: -30, z: -287, yaw: 0, moving: true });
    expect(actorPose(a, 4 * TICK_RATE)).toMatchObject({ x: -28, z: -284, moving: true });
    expect(arrived(a, 7.9 * TICK_RATE)).toBe(false);
    expect(arrived(a, 8.1 * TICK_RATE)).toBe(true);
    expect(actorPose(a, 9 * TICK_RATE)).toMatchObject({ x: -20, z: -284, yaw: 0, moving: false });
    // Something thrown goes up and comes down.
    const up = cueStage(s, { c: 'go', who: 'a', to: ['there'], speed: 4, hop: 2 }, nobody).actors.a!;
    expect(actorPose(up, (travel(up) / 2) * TICK_RATE).y).toBeCloseTo(2);
    expect(actorPose(up, 99 * TICK_RATE).y).toBe(0);
  });
  it('a glide knows the shot before it, though both were written at once', () => {
    let s = cueStage(newStage(), { c: 'shot', from: [0, 1, 2], look: [3, 4, 5], over: 0 }, nobody);
    s = cueStage(s, { c: 'close', who: 'a' }, nobody);
    s = cueStage(s, { c: 'shot', from: [9, 9, 9], look: [3, 4, 5], over: 3 }, nobody);
    expect(s).toMatchObject({ shot: 3, over: 3, prev: { who: 'a' } });
  });
  it('a long line stays up longer than a short one', () => {
    expect(readTime('No.')).toBeGreaterThan(2);
    expect(readTime('x'.repeat(150))).toBeGreaterThan(readTime('x'.repeat(50)) + 4);
  });
});

describe('a cut scene in the world', () => {
  it('moves people and the courier, reads on by itself while the day waits, and leaves them where they ended', async () => {
    const { w, play } = await start();
    expect(play.run.film).toBe(true);
    const tick = w.state.tick;
    expect(w.state.players[0]!.pos.x).toBeCloseTo(-30, 1);
    run(w, 60, frame({ moveX: 1 })); // steering does nothing in a film
    expect(w.state.players[0]!.pos.x).toBeCloseTo(-30, 1);
    expect(actorPose(stage(w).actors.film_guest!, stage(w).t).moving).toBe(true);
    run(w, 12 * TICK_RATE, frame()); // (they walk round what stands between the two places)
    expect(play.run.talk!.line!.text).toBe('First.');
    run(w, 4 * TICK_RATE, frame());
    expect(play.run.talk!.line!.text).toBe('Second.');
    run(w, 20 * TICK_RATE, frame()); // a question waits for an answer
    expect(play.run.talk!.replies).toHaveLength(1);
    expect(w.state.tick).toBe(tick);
    press(w, Button.PICK1);
    expect(play.run.talk!.line!.text).toBe('Third.');
    press(w, Button.INTERACT); // or press on
    expect(play.run.talk).toBeFalsy();
    expect(stage(w)).toMatchObject({ film: false, light: null, view: null });
    expect(where(w)).toMatchObject({ x: -20, z: -284 });
    expect(w.state.players[0]!.pos).toMatchObject({ x: expect.closeTo(-30, 0), z: expect.closeTo(-284, 0) });
  });
  it('Drop skips it, only as far as the next question, with everyone at the end of their walk', async () => {
    const { w, play } = await start();
    press(w, Button.DROP);
    expect(play.run.talk!.replies).toHaveLength(1);
    const s = stage(w), p = actorPose(s.actors.film_guest!, s.t);
    expect([p.x, p.moving]).toEqual([-20, false]);
    press(w, Button.PICK1);
    press(w, Button.DROP);
    expect(play.run.talk).toBeFalsy();
    expect(where(w).x).toBe(-20);
  });
  it('a countdown runs only between conversations, opens its scene, and that scene the next', async () => {
    const { w, play } = await start();
    press(w, Button.DROP); press(w, Button.PICK1); press(w, Button.DROP);
    expect(play.run.timer).toMatchObject({ text: 'Hurry', total: 2 * TICK_RATE });
    expect(play.canCallIt(w)).toBe(false);
    run(w, 3 * TICK_RATE, frame());
    expect(play.run.timer).toBeUndefined();
    expect(play.run.talk!.line!.text).toBe('Over.');
    press(w, Button.DROP);
    expect(play.run.state.facts.late).toBeTruthy();
    expect(play.run.talk!.line!.text).toBe('After.');
  });
  it('and stops when they are in time', async () => {
    const { w, play } = await start();
    press(w, Button.DROP); press(w, Button.PICK1); press(w, Button.DROP);
    teleportPlayer(w, 0, { x: -24, y: CAPSULE_CENTER_Y + 0.02, z: -284 });
    run(w, 30, frame());
    expect(play.run.talk!.line!.text).toBe('Won.');
    expect(play.run.timer).toBeUndefined();
  });
});

describe('mistakes in a cut scene are named', () => {
  const change = (from: string, to: string) => { expect(TEXT).toContain(from); return TEXT.replace(from, to); };
  it.each([
    ['a stand nobody knows', '@ put you there', '@ put you nowhere'],
    ['a person nobody knows', '@ gone van', '@ gone lorry'],
    ['no such cue', '@ light 0.5', '@ lightning'],
    ['a scene that is not there', '! then after', '! then before'],
    ['a size too small', 'size: 0.7', 'size: 0.2'],
    ['a sound nobody has', '@ light 0.5', '@ sound trumpet'],
  ])('%s', (_, from, to) => {
    const r = compile(`bad${from.length}${to.length}`, change(from, to));
    expect(r.said).toMatch(/x\.txt:\d+: /);
  });
});
