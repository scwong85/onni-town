import { beforeAll, expect, it } from 'vitest';
import data from '../src/data/story/ronja.json';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { newStory, openBook, planStoryDay, skillKit, skillTree, type StoryContent } from '../src/sim/story';
import { playStory } from '../src/sim/storyworld';
import { createWorld, setCourier, teleportPlayer } from '../src/sim/world';
import { frame, run } from './helpers';

const book = data as unknown as StoryContent;
beforeAll(async () => { await initPhysics(); openBook(book); });

/** From the middle of the breakwater: run, jump `short` metres before its end, and hold the jump or not. */
async function leap(short: number, hold: boolean): Promise<boolean> {
  const s = newStory(book, 5), w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
  setCourier(w, 0, { courier: 'ronja', ...skillKit(skillTree('ronja'), s), snacks: [] });
  const play = playStory(book, s), p = w.state.players[0]!;
  w.story = play;
  play.run.dawned = true;
  s.facts.running = play.run.state.facts.running = { from: '', n: 1 };
  teleportPlayer(w, 0, { x: 8, y: CAPSULE_CENTER_Y + 0.02, z: -326 });
  for (let i = 0; i < 300 && p.pos.x < 22 - short; i++) run(w, 1, frame({ moveX: 1 }));
  for (let i = 0; i < 180 && !play.run.talk && p.pos.y > -2; i++) run(w, 1, frame({ moveX: 1, buttons: hold || i < 8 ? Button.JUMP : 0 }));
  return Boolean(play.run.state.seen.boat_catch);
}

it('a spot in the air is reached by gliding to it, with room to spare and no skill; a plain jump falls short', async () => {
  for (const short of [2.5, 1.5, 0.6]) expect(await leap(short, true), `jumped ${short} m early`).toBe(true);
  expect(await leap(0.6, false)).toBe(false);
});
