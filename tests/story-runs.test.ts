import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { TICK_RATE } from '../src/sim/constants';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { newStory, openBook, planStoryDay, skillKit, skillTree, type StoryContent } from '../src/sim/story';
import { playStory } from '../src/sim/storyworld';
import { createWorld, setCourier, teleportPlayer } from '../src/sim/world';
import { frame, run } from './helpers';

/** Every `run … like …` of every story, with its own courier and no skills: won, and not by much. */
interface Course { from: [number, number, number]; way: [number, number, number][]; legs: unknown[]; hop?: true; leap?: [axis: 'x' | 'z', way: '<' | '>', at: number][] }
const courses = JSON.parse(readFileSync('story/courses.json', 'utf8')) as Record<string, Course>;
const books = readdirSync('src/data/story').map((f) => JSON.parse(readFileSync(`src/data/story/${f}`, 'utf8')) as StoryContent).filter((c) => c.runs?.length);
beforeAll(async () => { await initPhysics(); });

async function play(book: StoryContent, r: NonNullable<StoryContent['runs']>[number], slack: number) {
  openBook(book);
  const at = courses[r.course]!, legs = at.legs.map((_, i) => `${r.id}_${i + 1}`), n = book.days.findIndex((d) => d.id === r.day) + 1, blocks = book.days[n - 1]!.blocks ?? [];
  const s = { ...newStory(book, 5), day: r.day, n }, w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
  setCourier(w, 0, { courier: book.courier, ...skillKit(skillTree(book.courier), s), snacks: [] });
  const go = playStory(book, s), p = w.state.players[0]!, spare: number[] = [];
  w.story = go;
  go.run.dawned = true;
  for (const [, no, id] of r.if.matchAll(/(not )?fact (\w+)/g)) if (!no) go.run.state.facts[id!] = { from: '', n };
  go.run.timer = { left: r.secs[0]! * TICK_RATE, total: 600, id: r.late, text: '' };
  teleportPlayer(w, 0, { x: at.from[0], y: at.from[1] + CAPSULE_CENTER_Y + 0.05, z: at.from[2] });
  let k = 0, held = 0, still = 0, left = 0, ticks = 0, last = { x: 0, z: 0 };
  const seen = () => legs.filter((id) => go.run.state.seen[id]).length;
  for (; ticks < 80 * TICK_RATE && seen() < legs.length && !go.run.state.seen[r.late]; ticks++) {
    if (seen() > spare.length) spare.push(Number(left.toFixed(1)));
    left = (go.run.timer?.left ?? 0) / TICK_RATE;
    const to = at.way[k]!, top = p.pos.y - CAPSULE_CENTER_Y, dx = to[0] - p.pos.x, dz = to[2] - p.pos.z, d = Math.hypot(dx, dz) || 1, end = k === at.way.length - 1;
    if (d < 1.1 && p.grounded && top > to[1] - 0.3 && !end) k++;
    still = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) < 0.03 ? still + 1 : 0;
    last = { x: p.pos.x, z: p.pos.z };
    const on = blocks.find((b) => Math.abs(top - b.pos[1]) < 0.3 && Math.abs(p.pos.x - b.pos[0]) < b.size[0] / 2 && Math.abs(p.pos.z - b.pos[2]) < b.size[2] / 2);
    const edge = on && (at.hop || to[1] > top + 0.4) && (Math.abs(p.pos.x + (dx / d) * (0.3 + slack) - on.pos[0]) > on.size[0] / 2 || Math.abs(p.pos.z + (dz / d) * (0.3 + slack) - on.pos[2]) > on.size[2] / 2);
    const over = at.hop && !on && d < 4.7 && blocks.some((b) => b.pos[0] === to[0] && b.pos[2] === to[2]);
    const leap = end && at.leap?.every(([axis, way, v]) => (way === '<' ? p.pos[axis] < v : p.pos[axis] > v));
    if (p.grounded && (edge || over || (!on && to[1] > top + 0.4 && d < 3.4 - slack) || still > 4 || leap)) held = end && at.leap ? 400 : 20;
    run(w, 1, frame({ moveX: dx / d, moveZ: dz / d, buttons: held-- > 0 ? Button.JUMP : 0 }));
  }
  if (seen() > spare.length) spare.push(Number(left.toFixed(1)));
  return { won: seen() === legs.length, spare, at: [p.pos.x, p.pos.y - CAPSULE_CENTER_Y, p.pos.z].map((v) => Number(v.toFixed(1))), k };
}

describe.each(books.map((c) => [c.id, c] as const))('%s: the runs can be won with no skills, but not by much', (_, book) => {
  it.each(book.runs!.map((r) => [`day ${book.days.findIndex((d) => d.id === r.day) + 1}, over ${r.course}`, r] as const))('%s', async (_name, r) => {
    for (const slack of [0, 0.3]) {
      const got = await play(book, r, slack), said = JSON.stringify(got);
      expect(got, said).toMatchObject({ won: true });
      expect(Math.min(...got.spare), said).toBeGreaterThan(2);
      expect(Math.min(...got.spare), said).toBeLessThan(6.5);
    }
  }, 30_000);
});
