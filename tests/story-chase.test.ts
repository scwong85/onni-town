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
  const left = book.days.slice(0, 5).map((d) => questionNow(book, { ...s, day: d.id })?.left);
  expect(left).toEqual([4, 3, 2, 1, 0]);
});

/** Day `n` in the middle of a run: along the way points, a jump where one has a third number (ticks held), and over whatever is in front of them. */
async function along(n: number, from: [number, number, number], way: [number, number, number?][], seen: string[], facts: string[], end: string) {
  const day = book.days[n - 1]!.id, s = { ...newStory(book, 5), day, n };
  const w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
  setCourier(w, 0, { courier: 'ronja', ...skillKit(skillTree('ronja'), s), snacks: [] });
  const play = playStory(book, s), p = w.state.players[0]!;
  w.story = play;
  play.run.dawned = true;
  for (const id of seen) play.run.state.seen[id] = 1;
  for (const id of facts) play.run.state.facts[id] = { from: '', n: 1 };
  play.run.timer = { left: 3000, total: 3000, id: end, text: '' };
  teleportPlayer(w, 0, { x: from[0], y: from[1] + CAPSULE_CENTER_Y + 0.05, z: from[2] });
  let k = 0, held = 0, ticks = 0, slow = 0, still = 0, last = { x: 0, z: 0 };
  for (; ticks < 40 * TICK_RATE && !play.run.talk; ticks++) {
    const dx = way[k]![0] - p.pos.x, dz = way[k]![1] - p.pos.z, d = Math.hypot(dx, dz) || 1;
    if (d < 1 && k < way.length - 1) held = way[++k]![2] ?? 0;
    still = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) < 0.02 ? still + 1 : 0;
    last = { x: p.pos.x, z: p.pos.z };
    if (still > 4 && p.grounded) held = 14;
    if (play.leaping(w)) slow++;
    run(w, 1, frame({ moveX: dx / d, moveZ: dz / d, buttons: held-- > 0 ? Button.JUMP : 0 }));
  }
  return { won: Boolean(play.run.state.seen[end]), secs: ticks / TICK_RATE, slow: slow / TICK_RATE };
}
/** The seconds the story gives for whatever ends in this scene when they run out. */
const given = (id: string) => [...JSON.stringify(book).matchAll(/"k":"timer","s":(\d+),"id":"(\w+)"/g)].filter((m) => m[2] === id).map((m) => Number(m[1]));

describe('the runs of the other days, with no skills', () => {
  it.each([
    ['day 2, over the canal', 2, [38.7, 0, -20.4], [[35.2, -22.6], [34.5, -24.6, 14], [32, -26.4], [29, -28.6, 14], [25.2, -29.3], [21, -30, 14]], ['gull_market', 'gull_quay'], ['chasing'], 'gull_raft', 'gull_lost', 0],
    ['day 2, the leap', 2, [20, 0, -30], [[18.4, -29.6], [14, -28.8, 14], [11.4, -28.7], [3, -29, 200]], ['gull_market', 'gull_quay', 'gull_raft'], ['chasing'], 'gull_air', 'gull_lost', 0.5],
    ['day 3, over the boats', 3, [-2.4, 0, -22.2], [[4.5, -22.4], [4.5, -24.6, 14], [4.5, -26.9], [4.5, -30, 14], [4.5, -32.3], [4, -36.5, 20], [0, -49.6]], [], ['flood'], 'pip_key', 'steps_late', 0],
    ['day 3, by the bridge', 3, [-2.4, 0, -22.2], [[-9, -21.6], [-9, -37], [-1, -47], [0, -49.6]], [], ['flood'], 'pip_key', 'steps_late', 0],
    ['day 3, and back', 3, [0, 0, -49.6], [[4.5, -36], [4.5, -32, 14], [4.5, -29.6], [4.5, -26.8, 14], [4.5, -24.7], [4, -21.6, 20], [-1.6, -22]], ['pip_key'], ['flood', 'got_key'], 'steps_back', 'steps_late', 0],
    ['day 4, off the edge', 4, [-81, 7.5, -50.6], [[-76.4, -46], [-60, -42.5, 200]], ['the_tin'], ['blown'], 'note_catch', 'note_lost', 0.5],
    ['day 5, the last minute', 5, [94, 0, 4.4], [[81.3, 4.6], [78, 4.6, 14], [72.4, 4.6], [69, 4.6, 14], [54.8, -1], [51, -3, 14], [36, -6], [20, -7], [12.8, -7.6]], [], ['racing', 'why'], 'noon_real', 'noon_late', 0],
  ] as [string, number, [number, number, number], [number, number, number?][], string[], string[], string, string, number][])('%s: can be won with time to spare', async (_, n, from, way, seen, facts, end, late, slow) => {
    const r = await along(n, from, way, seen, facts, end), times = given(late);
    expect(r, JSON.stringify(r)).toMatchObject({ won: true });
    expect(times.length).toBeGreaterThan(0);
    expect(r.secs * 1.5).toBeLessThan(Math.min(...times));
    expect(r.slow).toBeGreaterThanOrEqual(slow);
  });
});

it('nothing to be found lies where a scene leaves the courier: it would open by itself', () => {
  const at = (id: string) => book.scenes.find((s) => s.id === id)!.spot!, stand = book.stands!;
  for (const [find, left] of [['m_wall', 'steps_you'], ['m_second', 'roadside'], ['m_boat', 'steps_you'], ['noon_real', 'gate_you'], ['gull_raft', 'you_rail']] as const) {
    const p = stand[left]!.pos, q = at(find);
    expect(Math.hypot(p[0] - q[0], p[2] - q[2]), `${find} from ${left}`).toBeGreaterThan(3);
  }
});

describe('the run of day 6', () => {
  /** Along the pier, over raft, poles and boat, with a jump `late` metres before each edge. */
  async function harbour(late: number, glide = true) {
    const s = { ...newStory(book, 5), day: 'fogpoint', n: 6 }, w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
    setCourier(w, 0, { courier: 'ronja', ...skillKit(skillTree('ronja'), s), snacks: [] });
    const play = playStory(book, s), p = w.state.players[0]!, blocks = book.days[5]!.blocks!;
    w.story = play;
    play.run.dawned = true;
    play.run.state.facts.blowing = { from: '', n: 6 };
    play.run.timer = { left: 18 * TICK_RATE, total: 18 * TICK_RATE, id: 'letters_lost', text: '' };
    teleportPlayer(w, 0, { x: -10.6, y: CAPSULE_CENTER_Y + 0.05, z: -310 });
    const ground = [{ pos: [7.6, 0, -309.6], size: [2.4, 0, 1.8] }, ...blocks];
    let held = 0, ticks = 0, slow = 0, k = -1, spare = Infinity;
    const passed = () => ['catch_1', 'catch_2', 'catch_3', 'catch_4', 'catch_5'].filter((id) => play.run.state.seen[id]).length;
    let got = 0;
    for (; ticks < 90 * TICK_RATE && !play.run.talk; ticks++) {
      if (passed() > got) got = passed();
      if (play.run.timer) spare = Math.min(spare, play.run.timer.left / TICK_RATE);
      const here = ground.findIndex((b) => Math.abs(p.pos.x - b.pos[0]!) < b.size[0]! / 2 + 0.3 && Math.abs(p.pos.z - b.pos[2]!) < b.size[2]! / 2 + 0.3 && Math.abs(p.pos.y - CAPSULE_CENTER_Y - b.pos[1]!) < 0.3);
      if (p.grounded && here >= 0) k = here;
      const to = k < 0 ? ground[0]!.pos : k + 1 < ground.length ? ground[k + 1]!.pos : [17.2, 0, -327];
      const dx = to[0]! - p.pos.x, dz = to[2]! - p.pos.z, d = Math.hypot(dx, dz) || 1, on = k >= 0 ? ground[k]! : undefined;
      const edge = on && p.grounded && (Math.abs(p.pos.x + (dx / d) * late - on.pos[0]!) > on.size[0]! / 2 || Math.abs(p.pos.z + (dz / d) * late - on.pos[2]!) > on.size[2]! / 2);
      if (edge) held = k + 1 < ground.length ? 24 : glide ? 200 : 12;
      if (play.leaping(w)) slow++;
      run(w, 1, frame({ moveX: dx / d, moveZ: dz / d, buttons: held-- > 0 ? Button.JUMP : 0 }));
    }
    return { all: Boolean(play.run.state.seen.catch_5), got, secs: ticks / TICK_RATE, spare, slow: slow / TICK_RATE };
  }
  it('can be won with no skills, by an early jumper and a late one', async () => {
    for (const late of [0.9, 0.5]) {
      const r = await harbour(late);
      expect(r, `${late}: ${JSON.stringify(r)}`).toMatchObject({ all: true });
      expect(r.spare, JSON.stringify(r)).toBeGreaterThan(5);
      expect(r.slow).toBeGreaterThan(0.3);
    }
  });
  it('needs the glide at its end', async () => {
    const r = await harbour(0.5, false);
    expect(r).toMatchObject({ all: false });
  });
});

describe('the climb and the run of day 7', () => {
  const day = book.days.find((d) => d.id === 'lamp')!, planks = day.blocks!.filter((b) => b.pos[2] < -376 && b.kind !== 'stone');
  /** Up the outside of the tower from its foot: at each landing they stand still, turn, and jump at the next one. */
  async function lamp(from: [number, number, number], way: [number, number][], started: boolean, late = 0.6) {
    const s = { ...newStory(book, 5), day: 'lamp', n: 7 }, w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
    setCourier(w, 0, { courier: 'ronja', ...skillKit(skillTree('ronja'), s), snacks: [] });
    const play = playStory(book, s), p = w.state.players[0]!;
    w.story = play;
    play.run.dawned = true;
    for (const id of ['flour_ship', ...(started ? ['lamp_letter'] : [])]) play.run.state.facts[id] = { from: '', n: 7 };
    play.run.state.seen.torsti_shout = 1;
    if (started) {
      play.run.state.facts.tide = { from: '', n: 7 };
      play.run.timer = { left: given('tide_late')[0]! * TICK_RATE, total: 600, id: 'tide_late', text: '' };
    }
    teleportPlayer(w, 0, { x: from[0], y: from[1] + CAPSULE_CENTER_Y + 0.05, z: from[2] });
    let k = 0, held = -9, ticks = 0, still = 0, last = { x: 0, z: 0 }, spare = Infinity, high = -1, tide = 0;
    const top = () => p.pos.y - CAPSULE_CENTER_Y;
    for (; ticks < 90 * TICK_RATE && !play.run.talk && top() < (started ? 99 : 11.2); ticks++) {
      if (play.run.timer) spare = Math.min(spare, play.run.timer.left / TICK_RATE);
      tide = Math.max(tide, w.state.plan!.story!.tide ?? 0);
      let to: [number, number], jump = false, rest = false;
      if (k < way.length) {
        to = way[k]!;
        if (Math.hypot(to[0] - p.pos.x, to[1] - p.pos.z) < 1) { k++; continue; }
        jump = p.grounded && still > 3;
      } else {
        const on = planks.findIndex((b) => p.grounded && Math.abs(top() - b.pos[1]) < 0.2 && Math.hypot(p.pos.x - b.pos[0], p.pos.z - b.pos[2]) < 1.8);
        if (on >= 0) high = on; else if (p.grounded && top() < 0.6) high = -1;
        const next = planks[high + 1]!, here = planks[high];
        // The last step is from the west plank straight on to the gallery.
        to = high + 1 === planks.length - 1 ? [-91, -381] : [next.pos[0], next.pos[2]];
        if (top() > 11) to = [-90, -378.8];
        // Down on the ground again, behind the tower: back round to the front.
        if (high < 0 && p.pos.z < -379.6) to = p.pos.x > -87.4 ? [-84.4, -377] : p.pos.z < -385 ? [-84.4, -386.5] : [p.pos.x, -387];
        if (here && (!p.grounded || top() > here.pos[1] + 0.3)) { /* in the air: on to the next ones */ }
        else if (here) {
          // First to the end of these boards that is nearest to the next ones, and off from there.
          const edge = (i: 0 | 2, at: number) => Math.max(here.pos[i] - here.size[i] / 2 + late, Math.min(here.pos[i] + here.size[i] / 2 - late, at));
          const off: [number, number] = [edge(0, to[0]), edge(2, to[1])];
          if (Math.hypot(off[0] - p.pos.x, off[1] - p.pos.z) > 0.35) to = off; else if (Math.hypot(p.vel.x, p.vel.z) > 1.5) rest = true; else jump = true;
        } else jump = p.grounded && (still > 3 || Math.hypot(to[0] - p.pos.x, to[1] - p.pos.z) < 1.9);
      }
      if (jump && p.grounded && held < -2) held = 26;
      still = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) < 0.02 ? still + 1 : 0;
      last = { x: p.pos.x, z: p.pos.z };
      const dx = to[0] - p.pos.x, dz = to[1] - p.pos.z, d = Math.hypot(dx, dz) || 1;
      run(w, 1, frame({ moveX: rest ? 0 : dx / d, moveZ: rest ? 0 : dz / d, buttons: held-- > 0 ? Button.JUMP : 0 }));
    }
    return { up: top() > 11, won: Boolean(play.run.state.seen.lens_4), secs: ticks / TICK_RATE, spare, high, tide, at: [p.pos.x, top(), p.pos.z].map((v) => Number(v.toFixed(1))) };
  }
  it('the climb can be made with no skills', async () => {
    for (const late of [0.6, 0.35]) {
      const r = await lamp([-88, 0, -374.5], [], false, late);
      expect(r, `${late}: ${JSON.stringify(r)}`).toMatchObject({ up: true });
    }
  });
  it('the run can be won with no skills, but not by much', async () => {
    const g = book.stands!.greta_you!.pos;
    for (const late of [0.6, 0.35]) {
      const r = await lamp([g[0], g[1], g[2]], [[-46.4, -323], [-76.4, -348.6], [-88, -354], [-90, -357], [-90, -362.4], [-90, -367.4], [-90, -374.4]], true, late);
      expect(r, `${late}: ${JSON.stringify(r)}`).toMatchObject({ won: true });
      expect(r.spare, JSON.stringify(r)).toBeGreaterThan(2);
      expect(r.spare, JSON.stringify(r)).toBeLessThan(8);
      expect(r.tide).toBeGreaterThan(0.5); // the water comes in meanwhile
    }
  });
});

describe('the run of day 8', () => {
  /** Along the roofs by the canal, over the boats, and back over the roofs behind, with a jump `late` metres before each edge. */
  async function roofs(late: number) {
    const s = { ...newStory(book, 5), day: 'sacks', n: 8 }, w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
    setCourier(w, 0, { courier: 'ronja', ...skillKit(skillTree('ronja'), s), snacks: [] });
    const play = playStory(book, s), p = w.state.players[0]!, blocks = book.days[7]!.blocks!, from = book.stands!.roof_you8!.pos;
    w.story = play;
    play.run.dawned = true;
    play.run.state.facts.roofs = { from: '', n: 8 };
    play.run.timer = { left: given('van_gone')[0]! * TICK_RATE, total: 600, id: 'van_gone', text: '' };
    teleportPlayer(w, 0, { x: from[0], y: from[1] + CAPSULE_CENTER_Y + 0.05, z: from[2] });
    const ground = (x: number, z: number, wide: number, deep: number) => ({ pos: [x, 0, z], size: [wide, 0, deep] });
    // In the order they are run over: boards on the ridges, the boats, the far bank, the poles, boards again, and the van.
    const way = [...blocks.slice(0, 6), ground(4, -37, 6, 3.6), ground(2.6, -49.6, 3, 2), ...blocks.slice(6), ground(30.2, -48, 3, 3)];
    let k = 0, held = 0, ticks = 0, slow = 0, seen = 0, still = 0, last = { x: 0, z: 0 };
    const spare: number[] = [], trace: string[] = [], count = () => ['roof_1', 'roof_2', 'roof_3', 'roof_4'].filter((id) => play.run.state.seen[id]).length;
    let left = 0;
    for (; ticks < 60 * TICK_RATE && !play.run.talk; ticks++) {
      if (count() > seen) { seen = count(); spare.push(Number(left.toFixed(1))); }
      left = (play.run.timer?.left ?? 0) / TICK_RATE;
      const top = p.pos.y - CAPSULE_CENTER_Y;
      const here = way.findIndex((b) => Math.abs(p.pos.x - b.pos[0]!) < b.size[0]! / 2 + 0.3 && Math.abs(p.pos.z - b.pos[2]!) < b.size[2]! / 2 + 0.3 && Math.abs(top - b.pos[1]!) < 0.3);
      if (p.grounded && here >= 0 && here !== k) { k = here; trace.push(`${k}@${(ticks / TICK_RATE).toFixed(1)}`); }
      const on = way[k]!, along = k === 2 && p.pos.x > 9.6; // to the west end of the long boards first
      const to = along ? [9, 0, -20.2] : way[Math.min(k + 1, way.length - 1)]!.pos, dx = to[0]! - p.pos.x, dz = to[2]! - p.pos.z, d = Math.hypot(dx, dz) || 1;
      const off = (i: 0 | 2, at: number, by: number) => Math.abs(by) > 0.5 && Math.abs(at + by * late - on.pos[i]!) > on.size[i]! / 2;
      const edge = p.grounded && on.pos[1]! > 0 && !along && (off(0, p.pos.x, dx / d) || off(2, p.pos.z, dz / d));
      still = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) < 0.02 ? still + 1 : 0;
      last = { x: p.pos.x, z: p.pos.z };
      if (edge || (p.grounded && still > 3) || (p.grounded && k === 7 && d < 2.6)) held = 24;
      if (play.leaping(w)) slow++;
      run(w, 1, frame({ moveX: dx / d, moveZ: dz / d, buttons: held-- > 0 ? Button.JUMP : 0 }));
    }
    if (count() > seen) spare.push(Number(left.toFixed(1)));
    return { won: Boolean(play.run.state.seen.roof_4), spare, secs: ticks / TICK_RATE, slow: slow / TICK_RATE, trace: trace.join(' '), at: [p.pos.x, p.pos.y - CAPSULE_CENTER_Y, p.pos.z].map((v) => Number(v.toFixed(1))) };
  }
  it('can be won with no skills, but not by much', async () => {
    for (const late of [0.9, 0.5]) {
      const r = await roofs(late);
      expect(r, `${late}: ${JSON.stringify(r)}`).toMatchObject({ won: true });
      expect(Math.min(...r.spare), JSON.stringify(r)).toBeGreaterThan(2);
      expect(Math.min(...r.spare), JSON.stringify(r)).toBeLessThan(6);
      expect(r.slow).toBeGreaterThan(0.2);
    }
  });
});

/** Days 9 and 10: from point to point, a jump at whatever stands higher, and the jump held on the last leap. No skills. */
async function course(day: string, at: { from: [number, number, number]; first: string; facts: string[]; way: [number, number, number][]; legs: string[]; leap?: (x: number, z: number) => boolean; hop?: boolean }, slack = 0) {
  const n = book.days.findIndex((d) => d.id === day) + 1, s = { ...newStory(book, 5), day, n }, w = await createWorld(1, 1, { plan: planStoryDay(book, s), dayLength: 600 });
  setCourier(w, 0, { courier: 'ronja', ...skillKit(skillTree('ronja'), s), snacks: [] });
  const play = playStory(book, s), p = w.state.players[0]!, spare: number[] = [];
  w.story = play;
  play.run.dawned = true;
  for (const id of at.facts) play.run.state.facts[id] = { from: '', n };
  play.run.timer = { left: given(at.first)[0]! * TICK_RATE, total: 600, id: at.first, text: '' };
  teleportPlayer(w, 0, { x: at.from[0], y: at.from[1] + CAPSULE_CENTER_Y + 0.05, z: at.from[2] });
  let k = 0, held = 0, still = 0, left = 0, ticks = 0, last = { x: 0, z: 0 };
  const seen = () => at.legs.filter((id) => play.run.state.seen[id]).length;
  for (; ticks < 60 * TICK_RATE && seen() < at.legs.length && !play.run.state.seen[at.first]; ticks++) {
    if (seen() > spare.length) spare.push(Number(left.toFixed(1)));
    left = (play.run.timer?.left ?? 0) / TICK_RATE;
    const to = at.way[k]!, top = p.pos.y - CAPSULE_CENTER_Y, dx = to[0] - p.pos.x, dz = to[2] - p.pos.z, d = Math.hypot(dx, dz) || 1, end = k === at.way.length - 1;
    if (d < 1.1 && p.grounded && top > to[1] - 0.3 && !end) k++;
    still = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) < 0.03 ? still + 1 : 0;
    last = { x: p.pos.x, z: p.pos.z };
    // At the edge of what they stand on, with something higher still to reach.
    const on = book.days[n - 1]!.blocks!.find((b) => Math.abs(top - b.pos[1]!) < 0.3 && Math.abs(p.pos.x - b.pos[0]!) < b.size[0]! / 2 && Math.abs(p.pos.z - b.pos[2]!) < b.size[2]! / 2);
    const edge = on && (at.hop || to[1] > top + 0.4) && (Math.abs(p.pos.x + (dx / d) * (0.3 + slack) - on.pos[0]!) > on.size[0]! / 2 || Math.abs(p.pos.z + (dz / d) * (0.3 + slack) - on.pos[2]!) > on.size[2]! / 2);
    const over = at.hop && !on && d < 4.7 && book.days[n - 1]!.blocks!.some((b) => b.pos[0] === to[0] && b.pos[2] === to[2]); // from the quay on to a boat
    if (p.grounded && (edge || over || (!on && to[1] > top + 0.4 && d < 3.4 - slack) || still > 4 || (end && at.leap?.(p.pos.x, p.pos.z)))) held = end && at.leap ? 400 : 20;
    run(w, 1, frame({ moveX: dx / d, moveZ: dz / d, buttons: held-- > 0 ? Button.JUMP : 0 }));
  }
  if (seen() > spare.length) spare.push(Number(left.toFixed(1)));
  return { won: seen() === at.legs.length, spare, secs: ticks / TICK_RATE, at: [p.pos.x, p.pos.y - CAPSULE_CENTER_Y, p.pos.z].map((v) => Number(v.toFixed(1))), k };
}
const tight = (r: Awaited<ReturnType<typeof course>>) => {
  expect(r, JSON.stringify(r)).toMatchObject({ won: true });
  expect(Math.min(...r.spare), JSON.stringify(r)).toBeGreaterThan(2);
  expect(Math.min(...r.spare), JSON.stringify(r)).toBeLessThan(6);
};

describe('the runs of days 9 and 10 can be won with no skills, but not by much', () => {
  it('day 9: the street, the cliffs, and off the edge', async () => {
    for (const slack of [0, 0.6]) tight(await course('answers', {
      from: [2.9, 0, -47], first: 'bag_gone', facts: ['line_on'], legs: ['line_1', 'line_2', 'boat_leap'], leap: (x) => x < -99.2,
      way: [[0, 0, -45.5], [-14, 1.2, -44], [-30.4, 1.6, -43.6], [-46, 0, -46], [-56, 0, -44.6], [-64.6, 0, -48], [-68, 1.25, -51.2], [-71, 2.5, -51], [-71.5, 3.75, -53], [-74, 5, -51.2], [-74.6, 6.25, -53], [-78.4, 7.5, -52], [-99, 7.5, -68], [-107.4, 3, -70.4]],
    }, slack));
  });
  it('day 10: round the tower with the flame', async () => {
    for (const slack of [0, 0.4]) tight(await course('light', {
      from: [-88, 0, -372.6], first: 'lamp_late', facts: ['flame', 'ship_again'], legs: ['tower_1', 'tower_2'],
      way: [[-92.6, 0, -375.6], [-92.6, 1.85, -378.3], [-94.1, 3.7, -382], [-91.7, 5.55, -386], [-88.1, 7.4, -386], [-85.9, 9.25, -382], [-89, 11.3, -378.8], [-90, 11.3, -378.8]],
    }, slack));
  });
  it('day 10: off the top of it, on to the boat', async () => {
    tight(await course('light', { from: [-89.2, 11.3, -378.7], first: 'rope_late', facts: ['lamp_time', 'lamp_lit'], legs: ['rope_leap'], leap: (x) => x > -88.3, way: [[-62, 2.8, -372]] }));
  });
});

describe('the runs of part 3 can be won with no skills, but not by much', () => {
  it('day 11: over the sound', async () => {
    for (const slack of [0, 0.3]) tight(await course('knot', {
      from: [3.4, 0, 235], first: 'boat_gone', facts: ['dark_boat'], legs: ['raft_1', 'night_leap'], hop: true, leap: (_x, z) => z > 258.4,
      way: [[0, 0.1, 240.6], [3.4, 0.5, 245.4], [-0.6, 0.1, 250.2], [2, 1.6, 254.4], [0.4, 3.1, 257.6], [0, 1.8, 269]],
    }, slack));
  });
  it('day 12: down from the roof, and four lanterns', async () => {
    for (const slack of [0, 0.3]) tight(await course('bell', {
      from: [-1, 0, 210.6], first: 'lamps_late', facts: ['rung'], legs: ['lamp_1', 'lamp_2', 'lamp_3', 'lamp_4'],
      way: [[8, 0, 212.5], [16, 0, 206], [16, 1.2, 202], [16, 0, 196], [16, 0, 189], [20, 0, 177], [15, 0, 167.5], [14, 1.2, 160], [13.6, 0, 152], [11.6, 0, 149.4], [3.4, 0, 142], [1.4, 0, 129]],
    }, slack));
  });
  it('day 13: over the canal to the van', async () => {
    for (const slack of [0, 0.3]) tight(await course('map', {
      from: [13, 0, -8.9], first: 'map_late', facts: ['map_run'], legs: ['map_1', 'map_2'], hop: true,
      way: [[6, 0, -17], [-5.6, 0, -21.8], [-6, 0.1, -26.8], [-10.4, 0.5, -28.6], [-16, 0.1, -30.6], [-17.4, 0, -36.4], [-23, 1.3, -42], [-36.4, 0, -44.2]],
    }, slack));
  });
  it('day 14: to the last island', async () => {
    for (const slack of [0, 0.3]) tight(await course('siv', {
      from: [-13.8, 0, 175.6], first: 'pills_slow', facts: ['sune_ill'], legs: ['pill_1', 'pill_2', 'pill_3'],
      way: [[-10, 0, 186], [-10, 1.2, 194], [-10, 0, 206], [-7.4, 0, 211.4], [-6.4, 0, 219], [-6.4, 0, 230], [-14, 0, 236], [-14, 1.2, 241], [-13, 0, 249], [-11, 0, 262], [-11, 1.2, 270], [-11, 1.2, 280], [-11, 0, 289.5], [-2, 0, 291.4]],
    }, slack));
  });
  it('day 15: up to the chapel roof with the lamp, and off it', async () => {
    for (const slack of [0, 0.3]) tight(await course('sea', {
      from: [3.4, 0, 235], first: 'light_late', facts: ['hilda_out'], legs: ['lamp15_1', 'lamp15_2'],
      way: [[7.6, 0, 232], [5.6, 1.7, 229], [5.2, 3.4, 225.4], [5.2, 5.1, 221.8], [1.8, 6.8, 218.8], [-2, 8.2, 218.8], [-1, 9, 222], [0, 9, 224]],
    }, slack));
    tight(await course('sea', { from: [0, 9, 224], first: 'leap_late', facts: ['roof_lit'], legs: ['sea_leap'], leap: (_x, z) => z > 230.2, way: [[6, 3, 245]] }));
  });
});

describe('the runs of part 4 can be won with no skills, but not by much', () => {
  it('day 16: along the footprints', async () => {
    for (const slack of [0, 0.3]) tight(await course('tracks', {
      from: [113.6, 0, 6.6], first: 'tracks_gone', facts: ['tracks'], legs: ['track_1', 'track_2', 'track_3'],
      way: [[112, 0, -8], [116, 0, -21], [131, 1.2, -24], [146, 1.2, -24], [160, 1.2, -24], [164.4, 2.4, -24], [175, 0, -24], [184, 1.8, -24], [188.4, 3.4, -24], [199.4, 3.6, -22], [201, 3.6, -9], [247.4, 3.6, -7.2]],
    }, slack));
  });
  it('day 17: with the soup', async () => {
    for (const slack of [0, 0.3]) tight(await course('names', {
      from: [129.6, 0, 7.2], first: 'soup_cold', facts: ['soup'], legs: ['soup_1', 'soup_2'],
      way: [[142, 0, 5], [161, 0, 7.4], [171, 1.3, 4], [176, 2.6, 4], [181, 2.6, 6], [186.4, 3.4, 5], [193, 2.4, 6], [200, 3.6, 5], [230, 3.6, -7], [247.4, 3.6, -7.2]],
    }, slack));
  });
  it('day 18: before the kettle boils', async () => {
    for (const slack of [0, 0.3]) tight(await course('lempi', {
      from: [301.4, 7.2, -3.6], first: 'kettle_boils', facts: ['kettle'], legs: ['kettle_1', 'kettle_2'], leap: (x) => x > 335 && x < 335.8,
      way: [[318, 8.5, 0], [330, 7.2, 15.6], [333.4, 8.9, 15.4], [333.4, 10.6, 11.8], [333.4, 12.4, 8], [337.2, 13.9, 7.2], [340.4, 15, 7.2], [338, 15.7, 11], [338, 15.7, 12], [302, 7.2, -3]],
    }, slack));
  });
  it('day 19: down to the noodle stall', async () => {
    for (const slack of [0, 0.3]) tight(await course('soup', {
      from: [301.4, 7.2, -3.6], first: 'soup_late', facts: ['soup_time'], legs: ['down_1', 'down_2'],
      way: [[285, 8.4, -1], [270, 7.2, 5], [255, 3.6, 7.5], [222, 4.9, 6], [214, 3.6, 6], [206, 4.9, 6], [197, 3.6, 6], [186, 0, 6], [176, 1.3, 6], [152, 1.3, 5], [140, 0, 7.4], [133, 0, 7.4]],
    }, slack));
  });
  it('day 20: four lamps up the hill', async () => {
    for (const slack of [0, 0.3]) tight(await course('cart', {
      from: [113.6, 0, 6.6], first: 'lamps_out', facts: ['up_there'], legs: ['lamp20_1', 'lamp20_2', 'lamp20_3', 'lamp20_4'],
      way: [[126, 0.9, 4], [140, 1.1, 4], [152, 0, 5], [168, 1.2, 5], [186, 0, 6], [201, 3.6, 6], [214, 4.7, 6], [238, 4.8, 1], [258, 3.6, 5], [270, 7.2, 5], [286, 8.3, 2], [318, 8.4, 0], [341, 7.2, -2]],
    }, slack));
  });
});

describe('the runs of part 5 can be won with no skills, but not by much', () => {
  it('day 21: over the boats', async () => {
    for (const slack of [0, 0.3]) tight(await course('door', {
      from: [15.6, 0, -10.6], first: 'crowd_first', facts: ['crowd_off'], legs: ['crowd_1', 'crowd_2'], hop: true,
      way: [[8, 0, -14], [6.4, 0, -21], [1, 0, -21.2], [1, 0.1, -26.2], [-1.6, 0.9, -29.6], [-4.4, 0.1, -32.4], [-5.4, 0, -36], [-7.8, 0, -41], [-13, 0, -48.6], [-17, 0, -49.6]],
    }, slack));
  });
  it('day 22: always one clock behind', async () => {
    for (const slack of [0, 0.3]) tight(await course('back', {
      from: [20.4, 0, -12.4], first: 'clocks_gone', facts: ['on_the_back', 'bells_run'], legs: ['bell_1', 'bell_2', 'bell_3'], hop: true,
      way: [[18, 0, -21], [6, 0, -22.4], [-3.4, 0, -22], [-3.4, 0.5, -26.2], [-3, 0.1, -31.6], [-2, 0, -36], [-6.4, 0, -46], [-9, 0, -55], [-9, 1.2, -61], [-8, 0, -65.6], [-7, 1.2, -70], [-5.6, 0, -76], [-6.4, 0, -82], [-3, 0, -86], [0.4, 0, -87.4]],
    }, slack));
  });
  it('day 23: up the outside of the tower', async () => {
    for (const slack of [0, 0.3]) tight(await course('clock', {
      from: [2.6, 0, -87], first: 'he_is_up', facts: ['race_on'], legs: ['clock_1', 'clock_2'],
      way: [[7.6, 0, -87.6], [5.6, 1.95, -90.8], [6, 3.65, -94.4], [6, 5.35, -98], [3.4, 7.05, -101.2], [-0.4, 8.45, -101.4], [-4.4, 9.25, -100.6], [-5.8, 9.75, -96.6], [-5.6, 10.05, -92.8], [-2.4, 10.25, -90.8]],
    }, slack));
  });
  it('day 24: spoons in the letterboxes', async () => {
    for (const slack of [0, 0.3]) tight(await course('counter', {
      from: [12.4, 0, -9], first: 'spoons_gone', facts: ['slippers'], legs: ['spoon_1', 'spoon_2', 'spoon_3'], hop: true,
      way: [[19.4, 0, -13], [19.4, 0, -21], [9.4, 0, -22], [8, 0.1, -26.2], [4, 0.5, -29], [-0.6, 0.1, -31.6], [-1.6, 0, -38], [-8, 0, -45], [-13, 0, -50], [-16.6, 0, -50]],
    }, slack));
  });
  it('day 25: before it strikes six', async () => {
    for (const slack of [0, 0.3]) tight(await course('five', {
      from: [1.2, 0, -87], first: 'struck_six', facts: ['ledger_run'], legs: ['ledger_1', 'ledger_2'], hop: true,
      way: [[6, 0, -84], [6, 0, -76], [3, 1.2, -70], [5, 0, -65.4], [7, 1.2, -61], [6, 0, -54], [2, 0, -46], [-0.4, 0, -46], [-4, 0, -41], [-3.4, 0, -36.6], [-3, 0.1, -31.6], [0.6, 0.5, -27.6], [3, 0, -21], [6, 0, -19], [6, 0, -12.4], [12.4, 0, -9]],
    }, slack));
  });
});

describe('the runs of part 6 can be won with no skills, but not by much', () => {
  it('day 26: up the Hill', async () => {
    for (const slack of [0, 0.3]) tight(await course('goat', {
      from: [57.6, 0, -9.8], first: 'goat_eaten', facts: ['shortest', 'goat_off'], legs: ['goat_1', 'goat_2', 'goat_3'],
      way: [[59, 0, -5.4], [65, 1.8, -5.4], [70, 1.8, -10], [65.4, 1.8, -17], [66, 1.8, -28], [70.6, 1.8, -30], [77, 3.6, -30], [79, 3.6, -34.4], [80, 5.1, -38], [84, 6.2, -40], [88, 5.4, -44], [91, 5.4, -50]],
    }, slack));
  });
  it('day 27: to the coast road', async () => {
    for (const slack of [0, 0.3]) tight(await course('aatos', {
      from: [12.4, 0, -8.8], first: 'road_missed', facts: ['at_the_road'], legs: ['road_1', 'road_2', 'road_3'], hop: true,
      way: [[6, 0, -13], [5, 0, -21], [3, 0.1, -26.2], [-0.4, 0.9, -29.4], [-3.6, 0.1, -32], [-5, 0, -38], [-8, 0, -48], [-9, 1.2, -60], [-11, 0, -69], [-13, 0, -76], [-14, 1.2, -86], [-16, 0, -99], [-22, 0, -103.6], [-29, 0, -104]],
    }, slack));
  });
  it('day 28: out to the van', async () => {
    for (const slack of [0, 0.3]) tight(await course('pencil', {
      from: [13, 0, -8.8], first: 'van_under', facts: ['van_in'], legs: ['van_1', 'van_2'], hop: true,
      way: [[19.4, 0, -12.6], [19.6, 0, -21.4], [24.6, 0, -21.7], [25, 0.1, -26.2], [28.4, 0.7, -28.6], [32.2, 0.1, -30]],
    }, slack));
  });
  it('day 29: before it strikes six', async () => {
    for (const slack of [0, 0.3]) tight(await course('six', {
      from: [-7.6, 0, -70.8], first: 'struck29', facts: ['mei_run'], legs: ['six_1', 'six_2'], hop: true,
      way: [[-9, 1.2, -62], [-9, 0, -52], [-6.6, 0, -44], [-5, 0, -38], [-3.4, 0, -36.6], [-3.4, 0.1, -31.8], [0.4, 0.5, -27.6], [3, 0, -21], [6, 0, -19], [6, 0, -12.4], [11, 0, -8.6]],
    }, slack));
  });
  it('day 30: off the end of the scaffolding', async () => {
    for (const slack of [0, 0.3]) tight(await course('last', {
      from: [13, 0, -8.8], first: 'boat_away', facts: ['walked', 'boat_off'], legs: ['last_1', 'last_leap'], leap: (x) => x > 31.4,
      way: [[19.4, 0, -12.6], [19.2, 0, -18.6], [20.6, 1.6, -20.4], [23.8, 3, -21.2], [27, 4.4, -21.6], [30.4, 5.2, -22.2], [38.6, 0.3, -29]],
    }, slack));
  });
});
