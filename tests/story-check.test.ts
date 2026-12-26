import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bigChoices, checkStory, checkText, combinations, playBot } from '../src/sim/storycheck';
import { BASE_PERKS } from '../src/sim/stamps';
import { skillTree, type StoryContent } from '../src/sim/story';

const DIR = join(__dirname, '..', 'src', 'data', 'story');
const stories = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as StoryContent);
/** The ones that come to an end. (The life in town has none: see tests/living.test.ts.) */
const ending = stories.filter((s) => !s.life?.living);
const demo = stories.find((s) => s.id === 'demo')!;
const copy = (): StoryContent => JSON.parse(JSON.stringify(demo)) as StoryContent;

describe('every story', () => {
  it.each(ending.map((s) => [s.id, s] as const))('%s: everything is reached, nothing is a dead end, and every big choice ends', (_, s) => {
    expect(checkStory(s)).toEqual([]);
  }, 150_000); // over a thousand plays from the first day to the last

  it.each(ending.map((s) => [s.id, s] as const))('%s: a bot plays it to an ending on every seed, and the same way twice', (_, s) => {
    for (let seed = 1; seed <= 200; seed++) {
      const a = playBot(s, seed);
      expect(a.problems).toEqual([]);
      expect(s.endings.map((e) => e.id)).toContain(a.state.ended);
      if (seed <= 10) expect(playBot(s, seed)).toEqual(a);
    }
  }, 60_000);

  it.each(stories.filter((s) => !s.life).map((s) => [s.id, s] as const))('%s: its courier has skills to learn', (_, s) => { expect(skillTree(s.courier).length).toBeGreaterThan(0); });
});

describe('the checker finds', () => {
  it('a fact nothing sets', () => {
    const c = copy();
    c.scenes[0]!.if = { k: 'fact', id: 'ghost' };
    expect(checkText(c).join()).toMatch(/2-scenes\.txt:\d+: asks for the fact ghost/);
  });
  it('an animal that never comes along', () => {
    const c = copy();
    c.scenes[0]!.if = { k: 'animal', id: 'goat' };
    expect(checkText(c).join()).toMatch(/asks for the animal goat/);
  });
  it('a question that may have no reply, or more than three', () => {
    const c = copy(), body = c.scenes.find((s) => s.id === 'saga_note')!.body, ask = body.find((n) => n.ask)!.ask!;
    ask.forEach((r) => { r.if = { k: 'trust', id: 'saga_florist', min: 1 }; });
    expect(checkText(c).join()).toMatch(/no reply on offer/);
    ask.forEach((r) => { delete r.if; });
    ask.push({ ...ask[0]! }, { ...ask[0]! });
    expect(checkText(c).join()).toMatch(/4 replies can be on offer/);
  });
  it('replies that can never be there together are not counted together', () => {
    const c = copy(), ask = c.scenes.find((s) => s.id === 'saga_note')!.body.find((n) => n.ask)!.ask!;
    ask.push({ ...ask[0]!, if: { k: 'trust', id: 'aino_baker', min: 1 } }, { ...ask[0]!, if: { k: 'trust', id: 'aino_baker', max: 0 } });
    expect(checkText(c)).toEqual([]);
  });
  it('two days alike in a row, too many rounds, and a day that is not built yet', () => {
    const c = copy();
    c.days[1]!.shape = 'quiet';
    expect(checkText(c).join()).toMatch(/no two in a row/);
    c.days[1]!.shape = 'follow';
    expect(checkText(c).join()).toMatch(/can't be played yet/);
    c.days[0]!.shape = c.days[2]!.shape = 'round';
    expect(checkText(c).join()).toMatch(/2 of 3 days are rounds/);
  });
  it('a scene and an ending nobody gets to', () => {
    const c = copy();
    c.scenes.find((s) => s.id === 'saga_last')!.if = { k: 'all', of: [{ k: 'fact', id: 'card' }, { k: 'not', c: { k: 'seen', id: 'aino_missing' } }] };
    c.endings[0]!.if = { k: 'trust', id: 'old_bram', min: 3 };
    const bad = checkStory(c).join('\n');
    expect(bad).toMatch(/the scene saga_last never plays/);
    expect(bad).toMatch(/the ending old is never reached/);
  });
  it('a conversation that goes round in circles', () => {
    const c = copy();
    c.scenes.find((s) => s.id === 'morning')!.body = [{ steps: [{ go: 0 }], next: -1 }];
    expect(checkStory(c, 5).join()).toMatch(/round in circles/);
  });
});

it('the big choices are found, and every combination is tried', () => {
  expect(bigChoices(demo)).toEqual({ recipe: ['old', 'new'], 'letter:note': ['deliver', 'return', 'hold'] });
  expect(combinations(demo)).toHaveLength(6);
  expect(new Set(combinations(demo).map((x) => JSON.stringify(x))).size).toBe(6);
});

it('the skill tree holds together: every rank says what it does, rests on something lower down, and can be reached', () => {
  const tree = skillTree('ronja');
  for (const d of tree) {
    expect(d.ranks.length, d.id).toBeGreaterThan(0);
    for (const r of d.ranks) { expect(r.text).toBeTruthy(); for (const e of r.effects ?? []) expect(BASE_PERKS, `${d.id}: ${e.stat}`).toHaveProperty(e.stat); }
    for (const [id, n] of Object.entries(d.needs ?? {})) {
      const x = tree.find((q) => q.id === id)!;
      expect(x, `${d.id} → ${id}`).toBeTruthy();
      expect(x.branch).toBe(d.branch); // the lines are drawn within a branch
      expect(x.at[1]).toBeLessThan(d.at[1]);
      expect(n).toBeLessThanOrEqual(x.ranks.length);
    }
    for (const id of d.closes ?? []) expect(tree.find((q) => q.id === id)!.closes).toContain(d.id);
    expect(tree.filter((q) => q.branch === d.branch && q.at.join() === d.at.join())).toHaveLength(1);
  }
});
