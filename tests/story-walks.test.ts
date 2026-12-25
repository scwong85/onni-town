import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { haunts } from '../src/sim/routines';
import { actorPose, cueStage, isProp, newStage, type ActorPose, type Cue } from '../src/sim/stage';
import { newStory, planStoryDay, type StoryContent } from '../src/sim/story';
import { filmRoute } from '../src/sim/storyworld';
import { createWorld, townNow, type World } from '../src/sim/world';
import { openBook } from '../src/sim/story';

const books = readdirSync('src/data/story').filter((f) => f !== 'demo.json').map((f) => JSON.parse(readFileSync(`src/data/story/${f}`, 'utf8')) as StoryContent);
beforeAll(async () => { await initPhysics(); });

const file = (o: object) => (o as { src: string }).src.split(':')[0];
/** Every cue written in a scene, whatever the replies and conditions. */
const cuesOf = (o: unknown): Cue[] => {
  if (Array.isArray(o)) return o.flatMap(cuesOf);
  if (!o || typeof o !== 'object') return [];
  if (typeof (o as { c?: unknown }).c === 'string') return [o as Cue];
  return Object.values(o).flatMap(cuesOf);
};
/** What a body at these feet stands inside of (a step up is no obstacle). */
const inside = (w: World, p: { x: number; y: number; z: number }, r: number) => w.level.boxes.filter((b) => !b.visual
  && Math.abs(p.x - b.pos[0]) < b.size[0] / 2 + r && Math.abs(p.z - b.pos[2]) < b.size[2] / 2 + r && b.pos[1] + b.size[1] / 2 > p.y + 0.65 && b.pos[1] - b.size[1] / 2 < p.y + 1.3);

describe.each(books.map((b) => [b.id, b] as const))('%s: the people of a film', (_, book) => {
  beforeAll(() => { openBook(book); });
  it.each(book.days.map((d) => d.id))('on day "%s" walk round things, not through them', async (day) => {
    const st = { ...newStory(book, 5), day, n: book.days.findIndex((d) => d.id === day) + 1 };
    const w = await createWorld(1, 1, { plan: planStoryDay(book, st), dayLength: 600 });
    const where = (who: string): ActorPose => {
      if (who === 'you') { const p = w.state.players[0]!; return { ...p.pos, y: p.pos.y - CAPSULE_CENTER_Y, yaw: 0, moving: false }; }
      const f = townNow(w.level, w.state.plan, 0, 600).folk.find((n) => n.id === who);
      return { x: f?.x ?? 0, y: f?.y ?? 0, z: f?.z ?? 0, yaw: 0, moving: false };
    };
    const wrong: string[] = [];
    for (const scene of book.scenes.filter((s) => file(s) === file(book.days.find((d) => d.id === day)!))) {
      let s = newStage();
      for (const q of cuesOf(scene)) {
        if (q.c === 'live' || (q.c === 'put' && !haunts[q.at])) continue;
        s = cueStage(s, q, where, filmRoute(w, s, where));
        if (q.c === 'go' && !isProp(q.who)) {
          const a = s.actors[q.who]!;
          for (let k = 1; k < a.path.length; k++) {
            const p = a.path[k - 1]!, e = a.path[k]!, n = Math.ceil(Math.hypot(e.x - p.x, e.z - p.z) / 0.1);
            for (let i = 0; i <= n; i++) {
              const x = p.x + (e.x - p.x) * (i / n || 0), y = p.y + (e.y - p.y) * (i / n || 0), z = p.z + (e.z - p.z) * (i / n || 0);
              if (inside(w, { x, y, z }, 0.05).length) { wrong.push(`${scene.id}: ${q.who} to ${q.to.join(' ')} at ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`); break; }
            }
          }
          s = { ...s, t: s.t + 1e6 }; // they arrive
        }
        if (q.c === 'put' && !isProp(q.who)) { const p = actorPose(s.actors[q.who]!, s.t); if (inside(w, p, 0.05).length) wrong.push(`${scene.id}: ${q.who} stands in something at ${q.at}`); }
      }
    }
    expect(wrong).toEqual([]);
  });
});
