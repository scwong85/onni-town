import { beforeAll, describe, expect, it } from 'vitest';
import data from '../src/data/story/ronja.json';
import { TICK_RATE } from '../src/sim/constants';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { newStory, openBook, openScene, planStoryDay, questionNow, skillKit, skillTree, type StoryContent } from '../src/sim/story';
import { playStory } from '../src/sim/storyworld';
import { createWorld, setCourier, teleportPlayer } from '../src/sim/world';
import { frame, run } from './helpers';

const book = data as unknown as StoryContent;
beforeAll(async () => { await initPhysics(); openBook(book); });
const spot = book.scenes.find((s) => s.id === 'boat_catch')!.spot!;
const steps = book.days[0]!.blocks!, afloat = steps.filter((b) => b.kind !== 'crate');

/** Day 1 at the start of its run, the countdown on, the courier at `x` on the breakwater. No skills learned. */
async function chase(x: number) {
  const s = newStory(book, 5), w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
  setCourier(w, 0, { courier: 'ronja', ...skillKit(skillTree('ronja'), s), snacks: [] });
  const play = playStory(book, s), p = w.state.players[0]!;
  w.story = play;
  play.run.dawned = true;
  play.run.state.facts.running = { from: '', n: 1 };
  play.run.timer = { left: 38 * TICK_RATE, total: 38 * TICK_RATE, id: 'pills_late', text: '' };
  teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.02, z: -326 });
  return { w, play, p };
}

/** Run at the next thing in the way, jump near an edge or a crate, and hold the jump on the last leap. `late`: metres before the edge. */
async function runner(late: number, glideLast = true) {
  const { w, play, p } = await chase(-10);
  let ticks = 0, falls = 0, slow = 0, wet = false;
  const crates = steps.filter((b) => b.kind === 'crate'), ends = [22, ...afloat.map((b) => b.pos[0] + b.size[0] / 2)];
  let held = 0;
  for (; ticks < 38 * TICK_RATE && !play.run.talk; ticks++) {
    const x = p.pos.x, next = afloat.find((b) => b.pos[0] + b.size[0] / 2 > x + 0.3 && b.pos[0] - b.size[0] / 2 > x - 3), goal = next && x < 47 ? next.pos : spot;
    const dx = Math.max(2.5, goal[0] - x), dz = goal[2] - p.pos.z, n = Math.hypot(dx, dz);
    const edge = ends.some((e) => e - x > 0 && e - x < late) || crates.some((b) => b.pos[0] - x > 0 && b.pos[0] - x < 2.2 && p.pos.y < 1.2);
    if (p.grounded && edge) held = x > 47 && glideLast ? 200 : 14;
    if (play.leaping(w)) slow++;
    run(w, 1, frame({ moveX: dx / n, moveZ: dz / n, buttons: held-- > 0 ? Button.JUMP : 0 }));
    if (p.pos.y < -1 && !wet) falls++;
    wet = p.pos.y < -1;
  }
  return { caught: Boolean(play.run.state.seen.boat_catch), secs: ticks / TICK_RATE, falls, slow: slow / TICK_RATE };
}

describe('the run to the boat', () => {
  it('can be won with no skills and time to spare, whether they jump early or late', async () => {
    for (const late of [1.4, 0.9, 0.5]) {
      const r = await runner(late);
      expect(r, `jumping ${late} m before the edge: ${JSON.stringify(r)}`).toMatchObject({ caught: true });
      expect(r.secs).toBeLessThan(24); // (and it is some ten seconds from the van to the breakwater)
      expect(r.slow).toBeGreaterThan(0.5); // the last leap is seen slowly
    }
  });
  it('needs the glide at the end, and has several jumps before it', async () => {
    expect((await runner(0.9, false)).caught).toBe(false);
    expect(steps.length).toBeGreaterThanOrEqual(6);
  });
  it('costs a moment, not the race, to fall into the water', async () => {
    const { w, play, p } = await chase(12);
    for (let i = 0; i < 400 && p.pos.x < 23.5; i++) run(w, 1, frame({ moveX: 1, buttons: p.pos.x > 12 && p.pos.x < 13 ? Button.JUMP : 0 }));
    for (let i = 0; i < 200 && p.pos.y > -1; i++) run(w, 1, frame({}));
    for (let i = 0; i < 200 && p.pos.y < 0; i++) run(w, 1, frame({}));
    expect(p.pos.x).toBeGreaterThan(15);
    expect(p.pos.x).toBeLessThan(22);
    expect(play.run.timer).toBeTruthy();
  });
});

it('the question stays in view from the moment it is asked until Friday, with the days that are left', () => {
  const s = newStory(book, 5);
  expect(questionNow(book, s)).toBeUndefined();
  const play = playStory(book, s);
  const env = { weather: 'clear', fraction: 0 };
  openScene(book, play.run, env, 'the_question');
  s.facts.asked = { from: '', n: 1 };
  const left = book.days.map((d) => questionNow(book, { ...s, day: d.id })?.left);
  expect(left).toEqual([4, 3, 2, 1, 0]);
  expect(planStoryDay(book, s).story).toMatchObject({ left: 4, asked: true });
});
