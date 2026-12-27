import { beforeAll, describe, expect, it } from 'vitest';
import lifeData from '../src/data/story/life.json';
import townData from '../src/data/story/town.json';
import { TICK_RATE } from '../src/sim/constants';
import { dayFraction } from '../src/sim/day';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { askedShow, atTable, curious, endingCard, openScene, triesNow, withItem, fitSlot, kitOf, mailOf, askShow, newRun, newStory, openBook, planStoryDay, showChoices, storyDayLength, type StoryContent, type StoryState } from '../src/sim/story';
import { playStory, type StoryPlay } from '../src/sim/storyworld';
import { biting, castAt, cook, dayFinds, dishes, drift, DUSK, fitLife, give, haul, INVITE, make, newLine, newStray, nightLife, pickUp, put, recipes, STRAY, strayStep, take, writeInvite, type LifePlan, type Stray } from '../src/sim/town';
import { answerText, flyAt, mattersFor, newFlies, pick, plant, ripe, sunkNow, water, writeLetter } from '../src/sim/town';
import { beginDay, openings, penFriends } from '../src/sim/story';
import { bouquetHits, bouquets, bouquetScore, doughOver, doughPush, doughScore, doughStep, hiveHand, hiveOver, hiveScore, hiveStep, humming, newDough, newHive, riseTime } from '../src/sim/townwork';
import { newLife } from '../src/sim/storyslot';
import { createWorld, setCourier, teleportPlayer, townNow, type World } from '../src/sim/world';
import { level } from '../src/sim/level';
import { newCoverage, playBot } from '../src/sim/storycheck';
import { postcard } from '../src/ui/postcard';
import { migrate } from '../src/save/migrate';
import { freshSave } from '../src/save/types';
import { frame, run } from './helpers';

const town = townData as unknown as StoryContent, plan = town.life!;
beforeAll(async () => { openBook(town); await initPhysics(); });

describe('things, the bench and the stove', () => {
  it('makes a thing once everything for it is in the bag, and pays for it', () => {
    const l = newLife();
    give(l, 'sea_glass', 2);
    expect(make(plan, l, 'glass_bell')).toBe(false);
    give(l, 'driftwood', 2);
    expect(make(plan, l, 'glass_bell')).toBe(true);
    expect(l.bag).toEqual({ driftwood: 1, glass_bell: 1 });
  });
  it('mending waits until you have the broken thing', () => {
    const l = newLife();
    expect(recipes(plan, l).map((t) => t.id)).not.toContain('kite_reel_mended');
    give(l, 'kite_reel');
    expect(recipes(plan, l).map((t) => t.id)).toContain('kite_reel_mended');
  });
  it('cooks what you know, there is always bread, and a change of mind costs nothing', () => {
    const l = newLife();
    expect(dishes(plan, l).map((d) => d.id)).toEqual(['bread']);
    give(l, 'fish', 2); l.dishes.push('fish_soup');
    expect(cook(plan, l, 'fish_soup')).toBe(true);
    expect(l.bag.fish).toBeUndefined();
    expect(cook(plan, l, 'bread')).toBe(true);
    expect(l).toMatchObject({ dish: 'bread', bag: { fish: 2 } });
  });
  it('puts a thing in the room and takes it back', () => {
    const l = newLife();
    give(l, 'odd_boot');
    expect(put(plan, l, 'odd_boot')).toBe(true);
    expect(Object.values(l.room)).toEqual(['odd_boot']);
    expect(l.bag).toEqual({});
    expect(pickUp(l, Object.keys(l.room)[0]!)).toBe(true);
    expect(l).toMatchObject({ bag: { odd_boot: 1 }, room: {} });
    give(l, 'fish');
    expect(put(plan, l, 'fish')).toBe(false);
  });
  it('one invitation at a time', () => {
    const l = newLife();
    expect(writeInvite(l)).toBe(true);
    expect(writeInvite(l)).toBe(false);
    take(l, INVITE); l.guest = 'x';
    expect(writeInvite(l)).toBe(false);
  });
  it('overnight what was paid for stands, the table is cleared and mail left over waits', () => {
    const l = { ...newLife(), laid: ['jetty'], posted: ['a'], guest: 'x', dish: 'bread' };
    nightLife(l, ['a', 'b']);
    expect(l).toEqual({ ...newLife(), built: ['jetty'], posted: ['a'], late: ['b'] });
  });
  it('every morning there is some of everything on the ground, and all of it is known', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const f = dayFinds(plan, seed, level.spots);
      expect(new Set(f.map((x) => x.kind))).toEqual(new Set(Object.keys(plan.finds.kinds)));
      expect(f).toEqual(dayFinds(plan, seed, level.spots));
    }
  });
});

describe('the Hook in the water', () => {
  const water = { x0: -50, x1: 50, z0: -36, z1: -22, y: -0.4, dry: (x: number) => x > 10 };
  it('lands where there is water ahead', () => {
    expect(castAt(water, { x: 0, y: 1, z: -21 }, Math.PI, 0)).toMatchObject({ z: -26 });
    expect(castAt(water, { x: 0, y: 1, z: -21 }, 0, 0)).toBeUndefined(); // the other way
    expect(castAt(water, { x: 12, y: 1, z: -21 }, Math.PI, 0)).toBeUndefined(); // a bridge
    expect(castAt(water, { x: 0, y: 6, z: -21 }, Math.PI, 5)).toBeUndefined(); // from a roof
  });
  it('bites within a few seconds, lets go, and bites again', () => {
    const l = newLife();
    let q = newLine(3, l, { x: 0, y: 0, z: -26 }, 60), bites = 0, was = false;
    for (let t = 0; t < 60 * 20; t++) { q = drift(q, 3, l, 60); const b = biting(q, 60); if (b && !was) bites++; was = b; }
    expect(bites).toBeGreaterThanOrEqual(3);
  });
  it('brings up what lies under it, once', () => {
    const l = newLife(), s = plan.sunk[0]!, at = { x: s.at[0], z: s.at[1] };
    expect(haul(plan, l, s.days[0]!, 1, at)).toBe(s.thing);
    give(l, s.thing);
    expect(haul(plan, l, s.days[0]!, 1, at)).not.toBe(s.thing);
  });
});

describe('an animal of nobody\'s', () => {
  const s = plan.stray!, at = (d: number, speed = 0, fish = false) => ({ x: s.sits[0], z: s.sits[2] + d, speed, fish });
  const go = (q: Stray, you: ReturnType<typeof at>, dares: boolean, secs: number) => { for (let t = 0; t < secs * 60; t++) q = strayStep(s, q, you, dares, 1 / 60); return q; };
  it('runs from anybody who comes on fast, but only down the street, and back again', () => {
    let q = go(newStray(s), at(7, 5), true, 0.1);
    expect(q.mood).toBe('flee');
    q = go(q, at(4), true, 5);
    expect(q).toMatchObject({ mood: 'sit', x: s.hides[0], z: s.hides[2] }); // in plain sight
    q = go(q, { x: s.hides[0], z: s.hides[2] + 3, speed: 5, fish: false }, true, 5);
    expect(q).toMatchObject({ mood: 'sit', x: s.sits[0], z: s.sits[2] });
    expect(go({ ...q, x: s.hides[0], z: s.hides[2] }, { x: s.hides[0], z: s.hides[2] + 3, speed: 0, fish: false }, true, STRAY.think + 5).mood).toBe('up');
  });
  it('comes by itself to somebody who stands still, but only on a day it dares', () => {
    expect(go(newStray(s), at(4), false, 20).mood).toBe('sit');
    expect(go(newStray(s), at(4), true, STRAY.think + 5).mood).toBe('up');
    expect(go(newStray(s), at(9), true, 20).mood).toBe('sit');
  });
});

// ---- In the world --------------------------------------------------------------------------------------

async function start(s: StoryState): Promise<{ w: World; play: StoryPlay }> {
  const w = await createWorld(1, 1, { plan: planStoryDay(town, s), dayLength: storyDayLength(town, s) });
  setCourier(w, 0, { courier: town.courier, ...kitOf(town, s), snacks: [] });
  const play = playStory(town, s);
  w.story = play;
  return { w, play };
}
const press = (w: World, buttons: number) => { run(w, 1, frame({ buttons })); run(w, 1, frame()); };
function read(w: World, play: StoryPlay, i = 0): void {
  for (let k = 0; play.run.talk; k++) {
    expect(k).toBeLessThan(200);
    const t = play.run.talk;
    press(w, t.replies ? [Button.PICK1, Button.PICK2, Button.PICK3][Math.min(i, t.replies.length - 1)]! : Button.INTERACT);
  }
}
const stand = (w: World, x: number, z: number) => { teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z }); run(w, 20, frame()); };
function goTo(w: World, id: string): void {
  const p = townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength).posOf(id);
  teleportPlayer(w, 0, { x: p.x + 0.6, y: p.y + CAPSULE_CENTER_Y + 0.02, z: p.z + 0.9 });
  run(w, 70, frame());
}
const bag = (play: StoryPlay) => play.run.state.life!.bag;

describe('showing is not giving', () => {
  it('nothing that is shown changes hands without being asked for, and what is kept can be shown again', () => {
    const taking = town.scenes.filter((x) => x.at === 'show' && JSON.stringify(x.body).includes(`{"k":"take","id":"${x.item}"`));
    expect(taking.length).toBeGreaterThanOrEqual(6);
    for (const x of taking) {
      const free = x.body.findIndex((n) => n.steps.some((q) => 'do' in q && q.do.k === 'again'));
      expect(free, x.id).toBeGreaterThan(-1);
      const ask = x.body.findIndex((n) => n.ask?.some((r) => r.to === free)), take_ = x.body.findIndex((n) => n.steps.some((q) => 'do' in q && q.do.k === 'take'));
      expect(ask, x.id).toBeGreaterThan(-1);
      expect(take_, x.id).toBeGreaterThan(ask);
    }
  });
  it('the thing has its name in what you say too, with a capital where a sentence begins', () => {
    const r = { ...newRun(newStory(town, 1)), showing: 'glass_bell' };
    expect(withItem(town, r, '{item}. What do you think?')).toBe('Glass bell. What do you think?');
    expect(withItem(town, r, 'Is that {item}? {item}!')).toBe('Is that glass bell? Glass bell!');
  });
});

describe('what there is to do', () => {
  const tries = (s: StoryState) => Object.fromEntries(triesNow(town, s).map((t) => [t.id, t.did]));
  it('comes up as it can be done, and is ticked off when it is', () => {
    const s = newStory(town, 1), l = s.life!;
    expect(tries(s)).toEqual({ letter: false, fish: false, make: false, invite: false, cat: false });
    l.casts = 1; give(l, 'odd_boot');
    expect(tries(s)).toMatchObject({ fish: true, show: false, put: false });
    l.shown.push('old_bram:blue_letter');
    expect(tries(s).show).toBe(false); // the mail does not count
    l.shown.push('old_bram:odd_boot'); put(plan, l, 'odd_boot'); l.guest = 'elsa_bees'; s.animal = 'cat';
    give(l, 'glass_bell');
    expect(tries(s)).toMatchObject({ show: true, put: true, invite: true, supper: false, make: true, cat: true });
  });
  it('somebody is curious about a thing of theirs, never about the mail, and the mail is offered last', () => {
    const r = newRun(newStory(town, 1)), e = { weather: 'clear' as const, fraction: 0.3, mail: 0 }, l = r.state.life!;
    give(l, 'gold_tooth'); give(l, 'blue_letter');
    expect(curious(town, r, e, 'old_bram')).toBe(true);
    expect(curious(town, r, e, 'elsa_bees')).toBe(false);
    askShow(r, 'elsa_bees');
    expect(showChoices(town, r, e)).toEqual(['gold_tooth', 'blue_letter']);
  });
});

describe('a day in town', () => {
  it('starts with the mail at the counter: one press takes it all, and a piece handed over has words of its own', async () => {
    const { w, play } = await start(newStory(town, 7));
    run(w, 2, frame());
    read(w, play);
    expect(w.state.parcels.map((q) => q.defId)).toEqual(mailOf(town, play.run.state).map((m) => m.def));
    goTo(w, 'halla_post');
    for (let k = 0; k < 4 && w.state.parcels.some((q) => q.petOf !== 0 && q.holder !== 0); k++) { press(w, Button.INTERACT); read(w, play); }
    expect(w.state.parcels.every((q) => q.holder === 0 || (q.bag && q.petOf === 0))).toBe(true);
    goTo(w, 'lumi_tinker');
    press(w, Button.INTERACT);
    expect(play.run.state.life!.posted).toEqual(['cogs']);
    expect(play.run.talk?.body).toBe('scene:lumi_cogs');
    read(w, play);
    expect(w.state.players[0]!.scene).toBeNull();
  });

  it('the sun goes down and waits; only bed ends the day, and what is left over comes along', async () => {
    const s = newStory(town, 7), { w, play } = await start(s);
    run(w, 2, frame());
    read(w, play);
    w.state.tick = Math.round(w.state.day.dayLength * TICK_RATE * 0.95);
    run(w, 600, frame());
    expect(w.state.day.phase).toBe('playing');
    expect(dayFraction(w.state.tick, w.state.day.dayLength)).toBeCloseTo(DUSK, 2);
    stand(w, plan.door[0], plan.door[2]);
    expect(play.home.near(w)).toBe(true);
    press(w, Button.INTERACT);
    expect(play.run.indoors).toBe(true);
    expect(play.home.sleep(w)).toBe(true);
    run(w, 3, frame());
    read(w, play); // what is seen from the window
    run(w, 3, frame());
    expect(w.state.day.phase).toBe('ended');
    const next = play.morning();
    expect(next).toMatchObject({ day: 'tue', n: 2 });
    expect(next.life!.late).toEqual(['rose', 'cogs', 'coffee']);
    expect(mailOf(town, next)).toHaveLength(7);
  });

  it('finds go into the bag, and the canal gives something up to whoever waits for the pull', async () => {
    const { w, play } = await start(newStory(town, 7));
    run(w, 2, frame());
    read(w, play);
    const f = w.state.plan.finds!.find((x) => x.kind === 'wool')!;
    stand(w, f.pos[0], f.pos[2]);
    expect(bag(play).wool).toBeGreaterThanOrEqual(1);
    const q = plan.sunk.find((x) => x.thing === 'gold_tooth')!;
    stand(w, q.at[0], -21.4);
    w.state.players[0]!.facing = Math.PI;
    expect(play.water(w)).toBe('cast');
    press(w, Button.HOOK);
    expect(play.water(w)).toBe('line');
    for (let k = 0; k < 600 && play.water(w) !== 'bite'; k++) run(w, 1, frame());
    expect(play.water(w)).toBe('bite');
    expect(w.state.plan.story!.line!.bite).toBe(true);
    press(w, Button.HOOK);
    expect(bag(play).gold_tooth).toBe(1);
    expect(play.water(w)).toBe('cast');
    press(w, Button.HOOK);
    run(w, 20, frame({ moveX: 1 }));
    expect(play.water(w)).not.toBe('line'); // walking off reels it in
  });

  it('a gale does not pull anybody off the quay while they wait for a bite', async () => {
    const { w, play } = await start({ ...newStory(town, 7), day: 'tue', n: 2 });
    run(w, 2, frame());
    read(w, play);
    expect(w.state.plan.weather).toBe('gale');
    for (const [x, z, f] of [[4, -21.4, Math.PI], [4, -37, 0]] as const) {
      stand(w, x, z);
      w.state.players[0]!.facing = f;
      press(w, Button.HOOK);
      expect(play.water(w)).toBe('line');
      for (let k = 0; k < 60 * 15; k++) { run(w, 1, frame()); expect(play.water(w)).toMatch(/line|bite/); }
      press(w, Button.DROP);
    }
  });

  it('something in the bag can be shown: its owner has words for it, and there is always "never mind"', async () => {
    const { w, play } = await start(newStory(town, 7));
    run(w, 2, frame());
    read(w, play);
    goTo(w, 'old_bram');
    press(w, Button.INTERACT);
    read(w, play);
    give(play.run.state.life!, 'gold_tooth');
    run(w, 60, frame());
    press(w, Button.INTERACT);
    expect(askedShow(play.run)).toBe('old_bram');
    press(w, Button.DROP);
    expect(play.run.talk).toBeNull();
    expect(w.state.players[0]!.scene?.talk).toBeTruthy(); // only a chat, then
    for (let k = 0; w.state.players[0]!.scene; k++) { expect(k).toBeLessThan(30); press(w, Button.DROP); }
    run(w, 60, frame());
    press(w, Button.INTERACT);
    const i = showChoices(town, play.run, play.env(w)).indexOf('gold_tooth');
    press(w, [Button.PICK1, Button.PICK2, Button.PICK3][i]!);
    expect(play.run.talk?.body).toBe('scene:bram_tooth');
    read(w, play);
    expect(bag(play).gold_tooth).toBeUndefined();
  });

  it('somebody who was asked comes to supper, and nobody goes to bed before', async () => {
    const { w, play } = await start(newStory(town, 7));
    run(w, 2, frame());
    read(w, play);
    play.run.state.life!.guest = 'elsa_bees';
    stand(w, plan.door[0], plan.door[2]);
    press(w, Button.INTERACT);
    const at = w.state.tick;
    run(w, 30, frame({ buttons: Button.AWAY }));
    expect(w.state.tick).toBeLessThanOrEqual(at + 2); // the town waits
    expect(play.home.sleep(w)).toBe(false);
    expect(play.home.supper(w)).toBe(false); // not yet evening
    play.home.rest(w);
    expect(play.home.evening(w)).toBe(true);
    expect(play.home.supper(w)).toBe(false); // nothing on the table
    expect(play.home.cook('bread')).toBe(true);
    expect(play.home.supper(w)).toBe(true);
    for (let k = 0; play.run.talk; k++) { expect(k).toBeLessThan(100); play.home.say(w, play.run.talk.replies ? 0 : -1); }
    expect(play.home.guest()).toBeUndefined();
    expect(play.home.sleep(w)).toBe(true);
  });

  it('a jetty that was paid for stands in the morning', async () => {
    const s = newStory(town, 7);
    expect(planStoryDay(town, s).shortcuts).toEqual([]);
    s.life!.built.push('jetty');
    expect(planStoryDay(town, s).shortcuts).toEqual(['eino_jetty']);
  });
});

describe('the week', () => {
  const on = (day: string, more: Partial<StoryState> = {}): StoryState => ({ ...newStory(town, 7), day, n: town.days.findIndex((d) => d.id === day) + 1, ...more });
  const f = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { from: '', n: 1 }]));
  it('has seven days, each with a morning, and people who are where they say', () => {
    expect(town.days.map((d) => d.id)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    for (const d of town.days) expect(town.scenes.some((x) => x.at === 'dawn' && x.days?.includes(d.id)), d.id).toBe(true);
  });
  it('rains on one of them, and nobody slips', () => {
    const wet = town.days.filter((d) => d.rain);
    expect(wet).toHaveLength(1);
    const plan = planStoryDay(town, on(wet[0]!.id));
    expect([plan.weather, plan.story?.rain]).toEqual(['clear', true]);
    expect(planStoryDay(town, on('mon')).story?.rain).toBeUndefined();
  });
  it('what was built in town is there the next morning, and not before', () => {
    const kinds = (built: string[]) => { const s = on('sat'); s.life!.built = built; return planStoryDay(town, s).story!.blocks!.map((b) => b.kind); };
    expect(kinds([])).not.toContain('seat');
    expect(kinds(['bench_square'])).toContain('seat');
    expect(kinds(['line_square'])).toContain('bunting');
    expect(kinds(['awning_crate'])).toContain('awning');
  });
  it('the list gets shorter: every day but the first has less that is new, and nothing on it is over', () => {
    const left = (day: string) => triesNow(town, on(day)).length;
    for (const d of ['wed', 'thu', 'fri', 'sat', 'sun']) expect(left(d), d).toBeLessThanOrEqual(5);
    expect(triesNow(town, on('fri')).map((t) => t.id)).not.toContain('fish');
  });
  it('two can sit at your table, and both are in the picture', () => {
    const s = on('sat', { facts: f('both') }), r = newRun(s);
    s.life!.guest = 'elsa_bees';
    const two = town.scenes.find((x) => x.at === 'supper' && x.days?.includes('sat'))!;
    openScene(town, r, { weather: 'clear', fraction: 0.95, mail: 0 }, two.id);
    expect(atTable(town, r)).toHaveLength(2);
    expect(atTable(town, newRun(on('mon')))).toEqual([]);
  });
  it('ends in more than one way, each with its picture, and what you did is on it', () => {
    const met = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) met.add(playBot(town, seed, { seen: newCoverage() }).state.ended!);
    expect(met.size).toBeGreaterThanOrEqual(4);
    for (const e of town.endings) {
      const plain = endingCard(e, on('sun')), all = endingCard(e, on('sun', { facts: f('flown', 'cat') }));
      expect(plain).not.toContain('kite');
      expect(all).toEqual(expect.arrayContaining(['kite', 'cat']));
      expect(postcard(new Set(all)).length).toBeGreaterThan(postcard(new Set(plain)).length);
      expect(postcard(new Set(all))).toMatch(/role="img" aria-label="[^"]+"[^]*<svg/);
    }
  }, 30_000);
});

// ---- L2: something new each day -------------------------------------------------------------------------

describe('five things that open through the week', () => {
  const on = (day: string, more: Partial<StoryState> = {}): StoryState => ({ ...newStory(town, 7), day, n: town.days.findIndex((d) => d.id === day) + 1, ...more });
  const met = (...ids: string[]) => Object.fromEntries(town.scenes.filter((x) => x.at === 'talk' && ids.includes(x.npc)).map((x) => [x.id, 1]));
  it('one a day from Tuesday to Saturday, and a week that is well under way gets all there has been so far', () => {
    const s = newStory(town, 7), ids: string[][] = [];
    for (const d of town.days) { s.day = d.id; ids.push(openings(town, s).map((o) => o.id)); beginDay(town, s); expect(openings(town, s)).toEqual([]); }
    expect(ids).toEqual([[], ['letters'], ['bottles'], ['garden'], ['night'], ['work'], []]);
    const late = beginDay(town, on('fri'));
    expect(late.life!.opened).toEqual(['letters', 'bottles', 'garden', 'night']);
    expect(late.life!.garden).toEqual([null, null, null, null]);
    expect(late.life!.bag).toMatchObject({ seed_cress: 2, seed_sun: 1 });
    beginDay(town, late);
    expect(late.life!.bag.seed_cress).toBe(2); // the seeds come once
  });
  it('a pot grows in a night that follows water (or rain), and gives what it promised', () => {
    const { life } = beginDay(town, on('thu')), l = life!;
    expect(plant(plan, l, 0, 'cress')).toBe(true);
    expect(plant(plan, l, 0, 'pea')).toBe(false); // taken
    expect(plant(plan, l, 1, 'pea')).toBe(true);
    expect(plant(plan, l, 2, 'pea')).toBe(false); // one seed only
    nightLife(l, [], plan, 5);
    expect(ripe(plan, l, 0)).toBe(false); // dry
    expect(water(plan, l)).toBe(true);
    expect(water(plan, l)).toBe(false);
    nightLife(l, [], plan, 6);
    expect([ripe(plan, l, 0), ripe(plan, l, 1)]).toEqual([true, false]);
    nightLife(l, [], plan, 7, true);
    expect(ripe(plan, l, 1)).toBe(true);
    expect(pick(plan, l, 0)).toEqual({ cress: 2, seed_cress: 1 });
    expect(pick(plan, l, 0)).toBeUndefined();
    expect(l.bag.cress).toBe(2);
    expect(dishes(plan, l).map((d) => d.id)).toContain('cress_rolls');
  });
  it('a letter of your own costs its paper, is answered in the morning, and what was sent and how makes a difference', () => {
    const l = beginDay(town, on('tue')).life!, who = 'saga_florist', q = plan.post!.people[who]!;
    const flower = plan.post!.papers.find((x) => x.from)!;
    expect(writeLetter(plan, l, { to: who, about: 'ask', paper: flower.id })).toBe(false); // no flower to press
    give(l, 'flower'); give(l, q.likes);
    const had = l.bag[q.likes]!;
    expect(writeLetter(plan, l, { to: who, about: 'ask', paper: flower.id, with: q.likes })).toBe(true);
    expect(l.bag[q.likes] ?? 0).toBe(had - 1);
    expect(writeLetter(plan, l, { to: 'halla_post', about: 'ask', paper: 'plain' })).toBe(false); // one a day
    nightLife(l, [], plan, 3);
    expect(l.post).toBeUndefined();
    const a = l.answers[0]!, best = answerText(plan, a);
    expect(a).toMatchObject({ from: who, n: 3 });
    expect(best.text).toEqual([q.about.ask, q.thanks, `PS. ${q.ps}`]);
    for (const [id, n] of Object.entries(best.sends)) expect(l.bag[id]).toBeGreaterThanOrEqual(n);
    expect(answerText(plan, { ...a, paper: 'plain', with: undefined })).toEqual({ text: [q.about.ask], sends: {} });
    expect(mattersFor(plan, l, who)).not.toContain('ask');
  });
  it('everybody you can write to answers every matter in their own words, and likes something that can be sent', () => {
    const { matters, papers, people } = plan.post!, all: string[] = [];
    for (const [id, q] of Object.entries(people)) {
      expect(Object.keys(q.about).sort(), id).toEqual(matters.map((m) => m.id).sort());
      expect(papers.some((x) => x.id === q.paper), id).toBe(true);
      expect(plan.things.find((t) => t.id === q.likes)?.kind, id).toBe('mat');
      all.push(...Object.values(q.about), q.thanks, q.ps);
    }
    expect(new Set(all).size).toBe(all.length);
    expect(penFriends(town, on('tue'))).toEqual([]); // nobody met yet
    expect(penFriends(town, on('tue', { seen: met('saga_florist') }))).toEqual(['saga_florist']);
    expect(penFriends(town, on('sun', { seen: met('saga_florist') }))).toEqual([]); // no morning after that
  });
  it('the bottles come one after another, a day apart, and only once you know of them', () => {
    const l = beginDay(town, on('wed')).life!, there = (day: string, seen: Record<string, number>, n: number) => sunkNow(plan, l, day, seen, n).filter((q) => q.bottle).map((q) => q.thing);
    expect(sunkNow(plan, newLife(), 'wed').filter((q) => q.bottle)).toEqual([]);
    expect(there('wed', {}, 3)).toEqual(['bottle_1']);
    give(l, 'bottle_1');
    expect(there('wed', { bottle_1_read: 3 }, 3)).toEqual([]);
    expect(there('thu', { bottle_1_read: 3 }, 4)).toEqual(['bottle_2']);
    expect(there('thu', {}, 4)).toEqual([]);
  });
  it('fireflies glow by turns, near where they live', () => {
    const flies = newFlies(plan, 3);
    expect(flies).toHaveLength(plan.night!.flies);
    for (const f of flies) {
      const lit = Array.from({ length: 600 }, (_, t) => flyAt(f, t, TICK_RATE));
      expect(lit.some((q) => q.lit)).toBe(true);
      expect(lit.some((q) => !q.lit)).toBe(true);
      for (const q of lit) expect(Math.hypot(q.x - f.home[0], q.z - f.home[2])).toBeLessThan(2);
      expect(Array.from({ length: 600 }, (_, t) => flyAt({ ...f, off: 5 }, t, TICK_RATE)).some((q) => q.lit)).toBe(false);
    }
  });

  it('the pots and your door come before a chat with whoever stands there, and after a parcel in reach', async () => {
    const at = plan.garden!.at, door = plan.door!;
    for (const [x, z, opens] of [[at[0], at[2] + 0.9, (p: StoryPlay) => p.run.busy === 'garden'], [door[0], door[2], (p: StoryPlay) => Boolean(p.run.indoors)]] as const) for (const act of ['talk', 'deliver', undefined]) {
      const { w, play } = await start(on('thu'));
      run(w, 2, frame());
      read(w, play);
      stand(w, x, z);
      play.step(w, w.state.players[0]!, { act, next: true, drop: false, picked: -1, callIt: false, hook: false });
      expect(opens(play), `${x} ${act}`).toBe(act !== 'deliver');
    }
  });

  it('in town: the pots open and the town waits; a bottle has a letter in it', async () => {
    const { w, play } = await start(on('thu'));
    run(w, 2, frame());
    read(w, play);
    const at = plan.garden!.at;
    stand(w, at[0], at[2] + 0.9);
    expect(play.garden.near(w)).toBe(true);
    press(w, Button.INTERACT);
    expect(play.run.busy).toBe('garden');
    expect(play.garden.plant(0, 'sun')).toBe(true);
    expect(play.garden.water()).toBe(true);
    play.garden.leave();
    run(w, 2, frame());
    expect(w.state.plan.story!.garden!.pots[0]).toEqual({ plant: 'sun', wet: true, k: 0 });
    stand(w, 4.8, -21.4);
    w.state.players[0]!.facing = Math.PI;
    expect(w.state.plan.story!.bottles).toHaveLength(1);
    press(w, Button.HOOK);
    for (let k = 0; k < 600 && play.water(w) !== 'bite'; k++) run(w, 1, frame());
    press(w, Button.HOOK);
    expect(play.run.talk?.body).toBe('scene:bottle_1_read');
    read(w, play);
    expect(bag(play).bottle_1).toBeUndefined();
    expect(play.run.state.n).toBe(4);
    expect(play.morning().seen.bottle_1_read).toBe(4);
  });
  it('in town: out again after dark, among the few who are up, and a firefly is caught while it glows', async () => {
    const { w, play } = await start(on('fri'));
    run(w, 2, frame());
    read(w, play);
    stand(w, 8.9, -12.6);
    press(w, Button.INTERACT);
    expect(play.run.indoors).toBe(true);
    expect(play.home.canWalk(w)).toBe(false); // by day
    play.home.rest(w);
    expect(play.home.canWalk(w)).toBe(true);
    expect(play.home.walk(w)).toBe(true);
    run(w, 2, frame());
    const day = town.days.find((d) => d.id === 'fri')!;
    expect(Object.keys(w.state.plan.schedule!).sort()).toEqual(Object.keys(day.night!).sort());
    expect(w.state.plan.story!.night).toBe(true);
    // After each of them until one glows.
    for (let k = 0; k < 900 && !bag(play).firefly; k++) {
      const q = w.state.plan.story!.flies!.find((x) => x.lit)!;
      if (q) { teleportPlayer(w, 0, { x: q.x, y: CAPSULE_CENTER_Y + 0.05, z: q.z }); run(w, 6, frame()); if (play.fly(w) === 'lit') press(w, Button.INTERACT); read(w, play); }
      run(w, 5, frame());
    }
    expect(bag(play).firefly).toBeGreaterThanOrEqual(1);
    expect(play.run.state.life!.nights).toBe(1);
    // It is still the same evening: home, and to bed.
    stand(w, 8.9, -12.6);
    press(w, Button.INTERACT);
    expect(play.home.canWalk(w)).toBe(false); // once a night
    expect(play.home.sleep(w)).toBe(true);
  });
  it('in town: an hour of work is paid, thanked for by how it went, and takes an hour', async () => {
    const { w, play } = await start(on('sat'));
    run(w, 2, frame());
    read(w, play);
    for (const { kind, gives, then } of plan.work!.jobs) {
      const before = { ...bag(play) }, tick = w.state.tick;
      play.run.work = kind;
      run(w, 2, frame());
      expect(play.run.busy).toBe('work');
      expect(play.worked(w, 3)).toEqual(gives[3]);
      for (const [id, n] of Object.entries(gives[3])) expect(bag(play)[id]).toBe((before[id] ?? 0) + n);
      expect(play.run.talk?.body).toBe(`scene:${then}`);
      read(w, play);
      expect(w.state.tick).toBeGreaterThan(tick + 60);
      expect(play.run.state.life!.worked[kind]).toBe(3);
    }
  });
});

describe('the three hours of work', () => {
  it('dough: pushed at the top it is perfect, pushed at once or never it is flat', () => {
    const play = (when: (h: number, t: number) => boolean) => { let d = newDough(); for (let k = 0; k < 60 * 60 && !doughOver(d); k++) d = when(d.t / riseTime(d.fold), d.t) ? doughPush(d) : doughStep(d, 1 / 60); expect(doughOver(d)).toBe(true); return doughScore(d); };
    expect(play((h) => h >= 0.5)).toBe(3);
    expect(play((h) => h >= 0.35)).toBe(2);
    expect(play((_, t) => t > 0.27)).toBe(1);
    expect(play(() => false)).toBe(1);
  });
  it('bouquets: three customers, the right two always among the six, the same for a seed', () => {
    const { flowers, wishes } = plan.work!;
    for (let seed = 1; seed < 40; seed++) {
      const b = bouquets(flowers, wishes, seed);
      expect(b).toEqual(bouquets(flowers, wishes, seed));
      expect(new Set(b.map((x) => x.wish.who)).size).toBe(3);
      for (const x of b) { expect(new Set(x.choice).size).toBe(6); expect(bouquetHits(x.wish, x.choice)).toBe(2); }
    }
    expect([6, 5, 4, 3, 2, 0].map(bouquetScore)).toEqual([3, 3, 2, 2, 1, 1]);
  });
  it('bees: whoever waits while they hum gets all three frames out in time, whoever does not is told off', () => {
    const play = (seed: number, calm: boolean) => { let h = newHive(seed); for (let k = 0; k < 60 * 60 && !hiveOver(h); k++) { const lift = !calm || !humming(h); if (lift !== h.lifting) h = hiveHand(h); h = hiveStep(h, 1 / 60); } return h; };
    for (let seed = 1; seed < 20; seed++) {
      expect(hiveScore(play(seed, true)), String(seed)).toBe(3);
      expect(play(seed, false).slips).toBeGreaterThan(0);
      expect(hiveScore(play(seed, false))).toBeLessThan(3);
    }
  });
});

describe('saved', () => {
  it('v31: a life in town comes back as it was, and what the story no longer knows is dropped', () => {
    const s = newStory(town, 5);
    Object.assign(s.life!, { bag: { fish: 2, [INVITE]: 1 }, had: ['fish'], room: { shelf1: 'odd_boot' }, posted: ['rose'], casts: 3, shown: ['a:b'], dishes: ['fish_soup'] });
    const back = migrate(JSON.parse(JSON.stringify({ ...freshSave('Onni'), story: { town: s } })));
    expect(back.story.town).toEqual(s);
    expect(fitSlot(town, back.story.town!)).toEqual(s);
    const odd = fitLife(plan, { ...s.life!, bag: { gone: 1, fish: 1 }, room: { shelf1: 'gone', nowhere: 'odd_boot' }, built: ['castle'] }, ['rose']);
    expect(odd).toMatchObject({ bag: { fish: 1 }, room: {}, built: [], posted: ['rose'] });
  });
  it('a week that stopped after Tuesday, when there was no more of it, goes on with Wednesday', () => {
    const s: StoryState = { ...newStory(town, 5), day: 'tue', n: 2, past: ['mon', 'tue'], ended: 'so_far' };
    s.life!.room = { shelf1: 'odd_boot' };
    const on = fitSlot(town, s)!;
    expect(on).toMatchObject({ day: 'wed', n: 3, life: { room: { shelf1: 'odd_boot' } } });
    expect(on.ended).toBeUndefined();
  });
  it('v32: a slot from before the pots and the letters goes on as it was, with none of them yet', () => {
    const s = newStory(town, 5), { opened: _o, garden: _g, answers: _a, nights: _n, worked: _w, ...old } = s.life!;
    old.bag.fish = 2;
    const back = migrate(JSON.parse(JSON.stringify({ ...freshSave('Onni'), version: 31, story: { town: { ...s, life: old } } })));
    expect(back.version).toBe(36);
    expect(back.story.town!.life).toEqual({ ...newLife(), bag: { fish: 2 } });
  });
  it('v32: what grows, what was written and what was answered is kept', () => {
    const s = beginDay(town, { ...newStory(town, 5), day: 'thu', n: 4 });
    Object.assign(s.life!, { garden: [{ plant: 'cress', grown: 1, wet: true }, null, null, null], post: { to: 'halla_post', about: 'ask', paper: 'plain' }, answers: [{ from: 'saga_florist', about: 'ask', paper: 'plain', n: 3 }], nights: 1, worked: { dough: 2 } });
    const back = migrate(JSON.parse(JSON.stringify({ ...freshSave('Onni'), story: { town: s } })));
    expect(fitSlot(town, back.story.town!)).toEqual(s);
  });
  it('a slot from before v31 has no life, and gets one when the story is opened', () => {
    const { life: _, ...old } = newStory(town, 5);
    const back = migrate(JSON.parse(JSON.stringify({ ...freshSave('Onni'), version: 30, story: { town: old } })));
    expect(back.story.town).toEqual(old);
    expect(fitSlot(town, back.story.town!)!.life).toEqual(newLife());
  });
});

const _: LifePlan = plan; void _;

describe('Town life without an end', () => {
  const life = lifeData as unknown as StoryContent;
  it('from the first evening you can go out again after dark, once a night, and catch a firefly', async () => {
    openBook(life);
    const s = beginDay(life, newStory(life, 7));
    const w = await createWorld(1, 1, { plan: planStoryDay(life, s), dayLength: storyDayLength(life, s) }), play = playStory(life, s);
    setCourier(w, 0, { courier: life.courier, ...kitOf(life, s), snacks: [] });
    w.story = play;
    run(w, 2, frame());
    read(w, play);
    stand(w, 8.9, -12.6);
    press(w, Button.INTERACT);
    expect(play.run.indoors).toBe(true);
    expect(play.home.canWalk(w)).toBe(false); // by day
    play.home.rest(w);
    expect(play.home.canWalk(w)).toBe(true);
    expect(play.home.walk(w)).toBe(true);
    run(w, 2, frame());
    expect(w.state.plan.story!.night).toBe(true);
    for (let k = 0; k < 900 && !bag(play).firefly; k++) {
      const q = w.state.plan.story!.flies!.find((x) => x.lit);
      if (q) { teleportPlayer(w, 0, { x: q.x, y: CAPSULE_CENTER_Y + 0.05, z: q.z }); run(w, 6, frame()); if (play.fly(w) === 'lit') press(w, Button.INTERACT); read(w, play); }
      run(w, 5, frame());
    }
    expect(bag(play).firefly).toBeGreaterThanOrEqual(1);
    stand(w, 8.9, -12.6);
    press(w, Button.INTERACT);
    expect(play.home.canWalk(w)).toBe(false); // once a night
    expect(play.home.sleep(w)).toBe(true);
  });
});
