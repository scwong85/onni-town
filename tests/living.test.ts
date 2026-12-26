import { beforeAll, describe, expect, it } from 'vitest';
import lifeData from '../src/data/story/life.json';
import { MODELS, modelFor } from '../src/render/lifemodels';
import { TICK_RATE } from '../src/sim/constants';
import { Button } from '../src/sim/input';
import {
  birthdayOn, bite, bitesLeft, bookOf, buy, canMake, claim, delivered, earn, feasted, fitLiving, FOND, fonder, foundOn, fulfil, GIFTS, giftsLeft, giveTo, goodsOf, greet, HEART, heartsOf, hintsNow, isReady, landed,
  lessonsReady, levelIn, levelUp, made, mailFor, missingFor, newAsks, newLiving, nextLevel, pack, parcelBy, practise, priceOf, ROUND, shoal, unpack, type Area, type Hour,
} from '../src/sim/living';
import { live, STYLES } from '../src/sim/livingcheck';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { advance, beginDay, choose, kitOf, mailOf, newRun, newStory, nextMorning, openBook, openScene, planStoryDay, storyDayLength, type StoryContent, type StoryRun, type StoryState } from '../src/sim/story';
import { checkText } from '../src/sim/storycheck';
import { newLife, readSlot, type Life } from '../src/sim/storyslot';
import { playStory, type StoryPlay } from '../src/sim/storyworld';
import { nameThing } from '../src/ui/town';
import { DUSK, give, has, thingOf } from '../src/sim/town';
import { brewOver, brewPress, brewScore, brewStep, fightHand, fightOver, fightScore, fightStep, heatAt, newBrew, newFight, steepAt } from '../src/sim/townwork';
import { createWorld, setCourier, teleportPlayer, townNow, type World } from '../src/sim/world';
import { frame, run as go } from './helpers';

const c = lifeData as unknown as StoryContent, p = c.life!, q = p.living!;
beforeAll(async () => { openBook(c); await initPhysics(); });
const fresh = (): Life => ({ ...newLife(), living: newLiving() });
const AREAS: Area[] = ['reeds', 'bridge', 'mouth'], HOURS: Hour[] = ['day', 'dusk', 'night'];
const top = (l: Life) => { for (const s of q.skills) l.living!.skills[s.id] = { level: s.levels.length, practice: 0 }; return l; };

describe('what is written for the life in town', () => {
  it('holds together', () => { expect(checkText(c)).toEqual([]); });
  it('every level has a lesson of its own, with something to see, and an answer that is right (or a way of your own)', () => {
    const used = new Set<string>();
    for (const s of q.skills) s.levels.forEach((d, i) => {
      const scene = c.scenes.find((x) => x.id === d.lesson);
      expect(scene, d.lesson).toMatchObject({ at: 'lesson', npc: s.teacher, item: `${s.id}:${i + 1}` });
      const steps = scene!.body.flatMap((n) => n.steps), shows = steps.flatMap((x) => ('cue' in x && x.cue.c === 'show' ? [x.cue.what] : []));
      expect(shows.length, `${d.lesson} shows something`).toBeGreaterThan(0);
      for (const w of shows.filter(Boolean)) { expect(MODELS, `${d.lesson}: ${w}`).toContain(modelFor(w)); expect(q.models[w], `${w} has a caption`).toBeTruthy(); }
      expect(steps.some((x) => 'do' in x && (x.do.k === 'right' || x.do.k === 'way')), `${d.lesson} has a right answer, or a way to choose`).toBe(true);
      expect(used.has(d.lesson)).toBe(false);
      used.add(d.lesson);
    });
    expect(c.scenes.filter((x) => x.at === 'lesson').length).toBe(used.size);
  });
  it('every scene comes to its end whatever you answer, and nothing stays on show', () => {
    for (const scene of c.scenes) {
      const walk = (path: number[]): void => {
        const run: StoryRun = newRun(beginDay(c, newStory(c, 1))), env = { weather: 'clear', fraction: 0.2 };
        openScene(c, run, env, scene.id);
        let at = 0;
        for (let k = 0; run.talk; k++) {
          expect(k, scene.id).toBeLessThan(150);
          if (!run.talk.replies) { advance(c, run, env); continue; }
          if (at === path.length) { for (let i = 0; i < run.talk.replies.length; i++) walk([...path, i]); return; }
          choose(c, run, env, path[at++]!);
        }
      };
      walk([]);
    }
  });
  it('everything that is caught, made, sold, asked for or liked is a thing, every fish has a model, and the whole book has pictures', () => {
    const ids = [...q.fish.filter((f) => !f.back), ...q.bakes, ...q.brews].map((x) => x.id);
    for (const id of [...ids, ...q.asks.map((a) => a.item), ...q.shop.filter((g) => !g.tool).map((g) => g.id), ...Object.values(q.folk).flatMap((f) => [...f.likes, ...f.loves])]) expect(thingOf(p, id), id).toBeTruthy();
    for (const f of q.fish) expect(modelFor(f.id), f.id).toBeTruthy();
    // The book shows a model, or else the thing's own picture.
    for (const page of q.book) for (const x of page.items) expect(modelFor(x.id) ?? nameThing(p, x.id).icon, x.id).toBeTruthy();
  });
  it('everybody has one birthday every four weeks, and nobody shares it', () => {
    const days = Array.from({ length: ROUND }, (_, i) => birthdayOn(p, i + 1)).filter(Boolean);
    expect([...days].sort()).toEqual(Object.keys(q.folk).sort());
    expect(birthdayOn(p, 4 + ROUND)).toBe(birthdayOn(p, 4));
  });
});

describe('skills', () => {
  it('a teacher waits until there is practice, and hearts, and the day has come', () => {
    const l = fresh(), fish = q.skills.find((s) => s.id === 'fish')!;
    expect(isReady(p, l, 'fish', 1)).toBe(true);
    practise(p, l, 'fish', 50); // (nothing learned yet: it doesn't count)
    expect(levelUp(p, l, 'fish')).toMatchObject({ skill: 'fish', level: 1 });
    expect(isReady(p, l, 'fish', 1)).toBe(false);
    practise(p, l, 'fish', fish.levels[1]!.practice);
    expect(isReady(p, l, 'fish', 1)).toBe(true);
    levelUp(p, l, 'fish');
    practise(p, l, 'fish', 500);
    expect(missingFor(p, l, 'fish', 1)).toMatchObject({ practice: 0, hearts: 2 });
    expect(lessonsReady(p, l, 1).map((s) => s.id)).not.toContain('fish');
    l.living!.hearts[fish.teacher] = 2 * HEART;
    expect(isReady(p, l, 'fish', 1)).toBe(true);
    const late = q.skills.find((s) => (s.levels[0]!.day ?? 1) > 1)!;
    l.living!.hearts[late.teacher] = 10 * HEART;
    expect(isReady(p, l, late.id, 1)).toBe(false);
    expect(isReady(p, l, late.id, late.levels[0]!.day!)).toBe(true);
  });
  it('at the top there is nothing more to wait for', () => {
    const l = top(fresh());
    expect(lessonsReady(p, l, 99)).toEqual([]);
    for (const s of q.skills) expect(nextLevel(p, l, s.id)).toBeUndefined();
  });
});

describe('friends and coins', () => {
  it('a chat counts once a day, and presents twice a week and not twice a day', () => {
    const l = fresh(), id = 'aino_baker', liked = q.folk[id]!.likes[0]!, day = Array.from({ length: 9 }, (_, i) => i + 1).find((n) => birthdayOn(p, n) !== id)!;
    greet(p, l, id, 1, day);
    greet(p, l, id, 1, day);
    expect(l.living!.hearts[id]).toBe(FOND.talk);
    give(l, liked, 5);
    for (let i = 0; i < GIFTS; i++) { expect(giveTo(p, l, id, liked, day)?.taste).toBe('like'); expect(giftsLeft(l, id)).toBe(0); expect(giveTo(p, l, id, liked, day)).toBeUndefined(); l.living!.today.did = {}; }
    expect(giveTo(p, l, id, liked, day)).toBeUndefined();
    expect(l.bag[liked]).toBe(5 - GIFTS);
  });
  it('hearts stop at ten', () => { const l = fresh(); for (let i = 0; i < 40; i++) fonder(l, 'aino_baker', 90); expect(heartsOf(l, 'aino_baker')).toBe(10); });
  it('a supper brings people closer', () => { const l = fresh(); expect(feasted(p, l, 'old_bram')).toBeGreaterThan(0); expect(l.living!.hearts.old_bram).toBeGreaterThan(0); });
  it('what is asked for is handed over whole, or not at all', () => {
    const l = fresh(), a = q.asks.find((x) => x.n > 1)!;
    l.living!.asks = [{ id: a.id, until: 5 }];
    give(l, a.item, a.n - 1);
    expect(fulfil(p, l, a.npc)).toBe(0);
    give(l, a.item);
    const was = l.living!.coins, got = fulfil(p, l, a.npc);
    expect(got).toBeGreaterThan(0);
    expect(l.living!.coins).toBe(was + got);
    expect(has(l, a.item)).toBe(false);
    expect(fulfil(p, l, a.npc)).toBe(0);
  });
  it('you are only asked for what you could get hold of', () => {
    for (let n = 1; n < 40; n++) for (const x of newAsks(p, fresh(), 5, n)) expect(q.asks.find((a) => a.id === x.id)!.level ?? null).toBeNull();
  });
  it('a tool is sold once, and nothing on credit', () => {
    const l = fresh(), g = q.shop.find((x) => x.tool && !x.level)!;
    l.living!.coins = g.price - 1;
    expect(buy(p, l, g.id, g.npc, 1, 1)).toBe(false);
    earn(l, 1, 'mail');
    expect(buy(p, l, g.id, g.npc, 1, 1)).toBe(true);
    expect(l.living!.coins).toBe(0);
    expect(goodsOf(p, l, g.npc).map((x) => x.id)).not.toContain(g.id);
  });
  it('the crate can be unpacked until the night boat comes, and pays what it said', () => {
    let s = beginDay(c, newStory(c, 2));
    const l = s.life!;
    give(l, 'herring', 3);
    expect(pack(p, l, 'herring', true)).toBe(true);
    expect(unpack(l, 'herring')).toBe(true);
    expect(l.bag.herring).toBe(3);
    for (let i = 0; i < 2; i++) pack(p, l, 'herring');
    expect(l.bag.herring).toBe(1);
    const due = 2 * priceOf(p, l, 'herring', 2, s.n), was = l.living!.coins;
    s = beginDay(c, nextMorning(c, newRun(s)));
    expect(s.life!.living!.coins).toBe(was + due);
    expect(s.life!.living!.crate).toEqual({});
  });
});

describe('fish', () => {
  it('everything in the book of fish can be caught somewhere, by somebody who has learned it all', () => {
    const l = top(fresh()), met = new Set(AREAS.flatMap((area) => HOURS.flatMap((hour) => [true, false].flatMap((rain) => shoal(p, l, { area, hour, rain }).map((x) => x.fish.id)))));
    expect([...met].sort()).toEqual(q.fish.map((f) => f.id).sort());
  });
  it('a beginner always finds something to catch by the bridge, and nothing above their level', () => {
    const l = fresh();
    l.living!.skills.fish = { level: 1, practice: 0 };
    for (const hour of HOURS) { const s = shoal(p, l, { area: 'bridge', hour, rain: false }); expect(s.length).toBeGreaterThan(0); expect(s.every((x) => x.fish.level <= 1)).toBe(true); }
  });
  it('is as long as fish of its kind are, and the longest is remembered', () => {
    const l = top(fresh());
    for (l.casts = 1; l.casts < 200; l.casts++) { const b = bite(p, l, { area: 'mouth', hour: 'dusk', rain: false }, 3); if ('fish' in b) expect(b.cm).toBeGreaterThan(0); else expect(thingOf(p, b.thing)).toBeTruthy(); }
    expect(landed(p, l, 'perch', 24, 2)).toEqual({ fresh: true, best: true });
    expect(landed(p, l, 'perch', 20, 2)).toEqual({ fresh: false, best: false });
    expect(l.living!.best.perch).toBe(24);
    expect(bitesLeft(p, fresh(), 'bridge')).toBeGreaterThan(0);
  });
  const fight = (seed: number, pull: number, hold: (f: ReturnType<typeof newFight>) => boolean) => { let f = newFight(seed, pull); for (let i = 0; i < 6000 && !fightOver(f); i++) f = fightStep(fightHand(f, hold(f)), 1 / 60); return f; };
  it('letting go while it runs lands any fish; only pulling, or only waiting, lands no strong one', () => {
    for (const d of q.fish) for (let seed = 1; seed <= 8; seed++) expect(fightOver(fight(seed, d.pull, (f) => !f.runs)), d.id).toBe('landed');
    const pull = Math.max(...q.fish.map((f) => f.pull));
    for (let seed = 1; seed <= 8; seed++) { expect(fightScore(fight(seed, pull, () => true))).toBe(0); expect(fightScore(fight(seed, pull, () => false))).toBe(0); }
  });
});

describe('the kitchen', () => {
  it('water at the right heat and the right time in the pot make three stars, for every cup', () => {
    for (const d of q.brews) {
      let b = newBrew();
      const mid = (r: readonly [number, number]) => (r[0] + r[1]) / 2;
      while (heatAt(b.t, false) < mid(d.heat) && b.t < 60) b = brewStep(b, 1 / 60);
      b = brewPress(b);
      while (steepAt(b.t) < mid(d.steep) && !brewOver(b)) b = brewStep(b, 1 / 60);
      expect(brewScore(brewPress(b), d.heat, d.steep), d.id).toBe(3);
      expect(brewScore(brewPress(brewPress(newBrew())), d.heat, d.steep), d.id).toBe(1);
    }
  });
  it('takes what goes in, gives what comes out, and there are only so many trays in a day', () => {
    const l = top(fresh()), d = q.bakes[0]!;
    expect(canMake(p, l, d.id)).toBe(false);
    for (const [id, n] of Object.entries(d.from)) give(l, id, n * 9);
    let trays = 0;
    while (canMake(p, l, d.id) && trays < 9) { expect(made(p, l, d.id, 3)).toBeGreaterThan(0); trays++; }
    expect(trays).toBe(2);
    expect(l.bag[d.id]).toBeGreaterThan(0);
  });
});

describe('the book', () => {
  it('a full page is paid for once', () => {
    const l = fresh(), page = q.book[0]!;
    for (const x of page.items.slice(1)) l.living!.book[x.id] = 1;
    expect(claim(p, l)).toEqual([]);
    l.living!.book[page.items[0]!.id] = 1;
    const was = l.living!.coins;
    expect(claim(p, l).map((x) => x.id)).toEqual([page.id]);
    expect(l.living!.coins).toBe(was + page.reward);
    expect(claim(p, l)).toEqual([]);
  });
  it('the last page counts the lessons', () => {
    const pages = bookOf(p), last = pages[pages.length - 1]!;
    expect(last.items.length).toBe(q.skills.reduce((a, s) => a + s.levels.length, 0));
    expect(foundOn(fresh(), last)).toBe(0);
  });
});

describe('days without an end', () => {
  it.each(Object.keys(STYLES).flatMap((k) => [1, 2, 3].map((seed) => [k, seed] as const)))('%s, seed %i: four weeks go by, something new is learned every few days of the first two, and coins never run into the red', (k, seed) => {
    const { log, state } = live(c, seed, 28, STYLES[k]!);
    expect(state.n).toBe(29);
    expect(log.every((d) => d.coins >= 0)).toBe(true);
    let wait = 0;
    for (const d of log.slice(0, 14)) { wait = d.lessons.length ? 0 : wait + 1; expect(wait, `day ${d.n}`).toBeLessThan(5); }
    expect(live(c, seed, 28, STYLES[k]!).state).toEqual(state);
  });
  it('the same day of the same town is always the same, and another day is another', () => {
    expect(mailFor(p, 7, 12)).toEqual(mailFor(p, 7, 12));
    expect(new Set(Array.from({ length: 10 }, (_, i) => JSON.stringify(mailFor(p, 7, i + 1).map((m) => m.to + m.def)))).size).toBeGreaterThan(8);
    for (const m of mailFor(p, 7, 12)) expect(parcelBy(p, 7, m.id)).toEqual(m);
  });
  it('what was not delivered comes again, and is late', () => {
    let s = beginDay(c, newStory(c, 4));
    const [first] = mailOf(c, s);
    s = beginDay(c, nextMorning(c, newRun(s)));
    expect(mailOf(c, s).map((m) => m.id)).toContain(first!.id);
    expect(s.life!.late).toContain(first!.id);
    const l = s.life!, was = l.living!.coins;
    delivered(p, l, first!.to, true, 0.3, 3);
    const late = l.living!.coins - was;
    delivered(p, l, first!.to, false, 0.3, 3);
    expect(l.living!.coins - was - late).toBeGreaterThan(late);
  });
  it('is saved whole, and a slot from elsewhere loses only what is not known here', () => {
    const s = live(c, 9, 10, STYLES.busy!).state;
    expect(readSlot(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const v = s.life!.living!;
    expect(fitLiving(p, v)).toEqual(v);
    const odd = fitLiving(p, { ...v, hearts: { ...v.hearts, nobody: 300 }, tools: [...v.tools, 'jetpack'], crate: { ghost: 2 }, skills: { ...v.skills, fish: { level: 99, practice: 0 } } });
    expect(odd.hearts).toEqual(v.hearts);
    expect(odd.tools).toEqual(v.tools);
    expect(odd.crate).toEqual({});
    expect(odd.skills.fish!.level).toBe(6);
  });
});

// ---- In the world --------------------------------------------------------------------------------------

async function start(s: StoryState): Promise<{ w: World; play: StoryPlay }> {
  const w = await createWorld(1, 1, { plan: planStoryDay(c, s), dayLength: storyDayLength(c, s) });
  setCourier(w, 0, { courier: c.courier, ...kitOf(c, s), snacks: [] });
  const play = playStory(c, s);
  w.story = play;
  go(w, 5, frame());
  return { w, play };
}
const press = (w: World, buttons: number) => { go(w, 1, frame({ buttons })); go(w, 1, frame()); };
function read(w: World, play: StoryPlay): void { for (let k = 0; play.run.talk; k++) { expect(k).toBeLessThan(200); press(w, play.run.talk.replies ? Button.PICK1 : Button.INTERACT); } }
function meet(w: World, id: string): void {
  const at = townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength).posOf(id);
  teleportPlayer(w, 0, { x: at.x + 0.6, y: at.y + CAPSULE_CENTER_Y + 0.02, z: at.z + 0.9 });
  go(w, 70, frame());
  press(w, Button.INTERACT);
}

describe('in town', () => {
  it('a teacher with something to show gives the lesson; after that they are there for presents and shopping', async () => {
    const { w, play } = await start(beginDay(c, newStory(c, 3)));
    read(w, play);
    const l = play.run.state.life!;
    expect(hintsNow(p, l, 1, (x) => x).some((h) => h.npc === 'eino_fisher')).toBe(true);
    meet(w, 'eino_fisher');
    expect(play.run.talk?.body).toBe('scene:learn_fish_1');
    read(w, play);
    expect(levelIn(l, 'fish')).toBe(1);
    expect(l.living!.book.learn_fish_1).toBe(1);
    expect(hintsNow(p, l, 1, (x) => x).some((h) => h.npc === 'eino_fisher')).toBe(false);
    meet(w, 'eino_fisher');
    expect(play.run.busy).toBe('person');
    give(l, 'flower');
    expect(play.person.gift('flower')).toBeTruthy();
    play.person.leave();
    expect(play.run.busy).toBeUndefined();
  });
  it('the day waits at dusk until you go to bed', async () => {
    const { w, play } = await start(beginDay(c, newStory(c, 3)));
    read(w, play);
    w.state.tick = Math.round(w.state.day.dayLength * 1.2 * TICK_RATE);
    go(w, 30, frame());
    expect(DUSK).toBeLessThan(1);
    expect(play.run.state.ended).toBeUndefined();
    expect(w.state.day.phase).toBe('playing');
  });
});
