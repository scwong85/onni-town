import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TICK_RATE } from '../src/sim/constants';
import { npcDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { haunts } from '../src/sim/routines';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import {
  dayOf, endingText, fitSlot, goalNow, hereOn, newStory, NOBODY, openBook, planStoryDay, skillKit, skillTree, storyDayLength, type StoryContent, type StoryState,
} from '../src/sim/story';
import { checkStory } from '../src/sim/storycheck';
import { playStory, type StoryPlay } from '../src/sim/storyworld';
import { createWorld, openStops, setCourier, teleportPlayer, townNow, type World } from '../src/sim/world';
import { frame, run } from './helpers';

/** People, places and a day of a story's own; letters nobody can place yet; a part that goes on. */
const TEXT = `story: Own
courier: ronja
cast aino = aino_baker
cast saga = saga_florist
person guest: Guest, from elsewhere
  look: old_bram
  coat: 8a3f36
stand step 8 0 -310 90: a step
fact a: Something.
fact b: Something else.
day away quiet: Away
  elsewhere fogpoint: Elsewhere
  start: step
  place guest: step
  goal: First.
  goal if fact a: Second.
  until: fact a
day town question: Town
  goal: Third.
letter plain: A plain letter
  from: aino
  to: guest
  on deliver:
    > Thanks.
  on return:
    > No.
  on open:
    > Paper.
letter odd: An odd letter
  from: guest
  to: aino
  ready: fact b
  cover: To whoever it is.
  say deliver: Here you are
  on deliver:
    aino: For me?
  on return:
    > No.
  on open:
    > Paper.
scene hello with guest
  day: away
  guest: Hello.
  ! fact a
  ! letter plain
  ! letter odd
  ! learn hook
  ! evening
scene tell with saga
  day: town
  saga: It is for Aino.
  ! fact b
scene send with aino
  day: town
  if: letter plain bag
  aino: I'll post that.
  ! post plain
ending one: One
  more
  > Always.
  [if fact b] > Only then.
`;
const dir = mkdtempSync(join(tmpdir(), 'onni-own-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
let c: StoryContent;
beforeAll(async () => {
  await initPhysics();
  mkdirSync(join(dir, 's', 'own'), { recursive: true });
  writeFileSync(join(dir, 's', 'own', 'x.txt'), TEXT);
  const r = spawnSync('python3', [join(__dirname, '..', 'tools', 'story.py'), '--src', join(dir, 's'), '--out', join(dir, 'o')], { encoding: 'utf8' });
  expect(r.stderr).toBe('');
  c = JSON.parse(readFileSync(join(dir, 'o', 'own.json'), 'utf8')) as StoryContent;
  openBook(c);
});

async function start(s: StoryState): Promise<{ w: World; play: StoryPlay }> {
  const w = await createWorld(1, 1, { plan: planStoryDay(c, s), dayLength: storyDayLength(c, s) });
  setCourier(w, 0, { courier: c.courier, ...skillKit(skillTree(c.courier), s), snacks: [] });
  const play = playStory(c, s);
  w.story = play;
  run(w, 5, frame());
  return { w, play };
}
const press = (w: World, buttons: number) => { run(w, 1, frame({ buttons })); run(w, 1, frame()); };
const goTo = (w: World, id: string) => {
  const p = townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength).posOf(id);
  teleportPlayer(w, 0, { x: p.x + 0.9, y: p.y + CAPSULE_CENTER_Y + 0.02, z: p.z });
  run(w, 70, frame());
  press(w, Button.INTERACT);
};
const read = (w: World, play: StoryPlay) => { for (let i = 0; play.run.talk && !play.run.talk.body.startsWith('ask:') && i < 50; i++) press(w, Button.INTERACT); };

describe('what a story brings with it', () => {
  it('its people and places are known once, and no ordinary day ever has them', () => {
    openBook(c);
    expect(npcDefs.filter((n) => n.id === 'own_guest')).toHaveLength(1);
    expect(npcDefs.find((n) => n.id === 'own_guest')).toMatchObject({ name: 'Guest', look: { coat: '#8a3f36' } });
    expect(haunts.step).toMatchObject({ pos: [8, 0, -310] });
    for (let seed = 1; seed <= 40; seed++) {
      const p = planDay({ seed, players: 1, dayNumber: 9, restored: ['coast_road', 'cafe'] });
      const used = JSON.stringify([p.schedule, p.parcels, p.stream]);
      expect(used).not.toContain('own_guest');
      expect(used).not.toContain(NOBODY);
    }
  });

  it('a day somewhere else has only the people placed there, starts where it says and has no way out', () => {
    const plan = planStoryDay(c, newStory(c, 2));
    expect(Object.keys(plan.schedule!)).toEqual(['own_guest']);
    expect(plan.story).toEqual({ clock: false, place: 'Elsewhere' });
    expect(plan.start).toEqual({ district: 'fogpoint', pos: [8, 1, -310] });
    expect(openStops(plan)).toEqual([]);
    const next = planStoryDay(c, { ...newStory(c, 2), day: 'town', n: 2 });
    expect(next.schedule).not.toHaveProperty('own_guest');
    expect(next.open).not.toContain('fogpoint');
    expect(hereOn(c, dayOf(c, { ...newStory(c, 2), day: 'town' }))).not.toContain('own_guest');
  });

  it('a skill learned in the middle of the day works at once, and evening can come without a clock', async () => {
    const { w, play } = await start(newStory(c, 3));
    expect(w.state.players[0]!.perks.canHook).toBe(0);
    expect(goalNow(c, play.run.state)).toBe('First.');
    goTo(w, 'own_guest'); read(w, play);
    expect(play.run.state).toMatchObject({ skills: { hook: 1 }, taught: ['hook'], points: 1 });
    expect(w.state.players[0]!.perks.canHook).toBeGreaterThan(0);
    expect(w.state.plan.story?.late).toBe(true);
    expect(goalNow(c, play.run.state)).toBe('Second.');
  });

  it('a letter is for nobody until the courier knows, or while its reader is away; then it can be handed over or posted', async () => {
    const s = { ...newStory(c, 3), day: 'town', n: 2, letters: { plain: { at: 'bag' as const }, odd: { at: 'bag' as const } } };
    const { w, play } = await start(s);
    const uid = (id: string) => w.state.plan.parcels.findIndex((q) => q.letter?.id === id);
    expect(w.state.parcels[uid('odd')]!.recipientId).toBe(NOBODY);
    expect(w.state.plan.parcels[uid('odd')]!.letter?.hint).toBe('To whoever it is.');
    expect(w.state.parcels[uid('plain')]!.recipientId).toBe(NOBODY); // the guest is not here today
    goTo(w, 'aino_baker'); read(w, play); // no question about the odd one: just the scene
    expect(play.run.state.letters).toMatchObject({ plain: { at: 'delivered' }, odd: { at: 'bag' } });
    expect(w.state.parcels[uid('plain')]!.delivered).toBe(true);
    goTo(w, 'saga_florist'); read(w, play);
    expect(w.state.parcels[uid('odd')]!.recipientId).toBe('aino_baker');
    expect(w.state.plan.parcels[uid('odd')]!.letter?.hint).toBeUndefined();
    goTo(w, 'aino_baker');
    expect(play.run.talk?.body).toBe('ask:odd');
    press(w, Button.PICK1); read(w, play);
    expect(play.run.state.letters.odd?.at).toBe('delivered');
  });

  it('an ending can have lines of its own for some, and the checker reads all of it', () => {
    const s = newStory(c, 1);
    expect(endingText(c.endings[0]!, s)).toEqual(['Always.']);
    expect(endingText(c.endings[0]!, { ...s, facts: { b: { from: '', n: 1 } } })).toEqual(['Always.', 'Only then.']);
    expect(checkStory(c, 60)).toEqual([]);
  });

  it('a slot at the end of a part goes on once there are later days, also when that ending is gone', () => {
    const more: StoryContent = JSON.parse(JSON.stringify(c)) as StoryContent;
    const s: StoryState = { ...newStory(c, 1), day: 'town', n: 2, past: ['away', 'town'], ended: 'one', points: 1, taught: ['hook'], skills: { hook: 1 } };
    expect(fitSlot(c, s)).toEqual(s); // nothing after it yet: it stays at its ending
    more.days.push({ id: 'later', shape: 'quiet', title: 'Later', src: 'x:1' });
    const on = { ...s, day: 'later', n: 3 };
    delete (on as Partial<StoryState>).ended;
    expect(fitSlot(more, s)).toEqual(on);
    more.endings = [{ id: 'other', title: 'Other', text: ['x'], src: 'x:2' }];
    expect(fitSlot(more, s)).toEqual(on);
    more.endings = [{ id: 'one', title: 'One', text: ['x'], src: 'x:2' }]; // an ending that is one stays one
    expect(fitSlot(more, s)).toEqual(s);
  });
});
