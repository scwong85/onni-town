import { beforeAll, describe, expect, it } from 'vitest';
import lifeData from '../src/data/story/life.json';
import { MODELS, modelFor } from '../src/render/lifemodels';
import { TICK_RATE } from '../src/sim/constants';
import { Button } from '../src/sim/input';
import {
  cataloguePage, orderPiece, orderTreat, orderWork, paintWalls, ranksOf, sellable, treatOn, treatWait, worksOpen,
  openNow, partyOn, placesNow, questDone, questsNow, questStep, questWith, stepsDone, within, birthdayOn, bonus, chipIn, craft, gossip, order, visitorOn, farMail, busNow, forecast, areaAt, paidFor, projects, readPage, restLiving, useUp, bite, bitesLeft, bookOf, buy, canMake, claim, delivered, earn, feasted, fitLiving, FOND, fonder, foundOn, fulfil, GIFTS, giftsLeft, giveTo, goodsOf, greet, HEART, heartsOf, hintsNow, isReady, landed,
  skyOf, lessonsReady, levelIn, levelUp, livingKit, made, mailFor, moved, MOVES, pathsOf, missingFor, newAsks, newLiving, nextLevel, pack, parcelBy, practise, priceOf, ROUND, shoal, unpack, type Area, type Hour,
} from '../src/sim/living';
import { live, STYLES } from '../src/sim/livingcheck';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { advance, beginDay, choose, kitOf, mailOf, newRun, newStory, nextMorning, openBook, openScene, planStoryDay, storyDayLength, type StoryContent, type StoryRun, type StoryState } from '../src/sim/story';
import { checkText } from '../src/sim/storycheck';
import { newLife, readSlot, type Life } from '../src/sim/storyslot';
import { playStory, type StoryPlay } from '../src/sim/storyworld';
import { nameThing } from '../src/ui/town';
import { DUSK, give, has, put, recipes, slotsNow, thingOf } from '../src/sim/town';
import { mendRounds, newTune, pickScore, quizRounds, tuneOver, tunePress, tuneScore, tuneStep, type BeatKind, serveRounds, sortRounds, brewOver, brewPress, brewScore, brewStep, fightHand, fightOver, fightScore, fightStep, heatAt, newBrew, newFight, steepAt } from '../src/sim/townwork';
import { createWorld, openStops, setCourier, teleportPlayer, townNow, type World } from '../src/sim/world';
import { frame, run as go } from './helpers';

const c = lifeData as unknown as StoryContent, p = c.life!, q = p.living!;
beforeAll(async () => { openBook(c); await initPhysics(); });
const fresh = (): Life => ({ ...newLife(), living: newLiving() });
const AREAS: Area[] = ['reeds', 'bridge', 'mouth', 'pier'], HOURS: Hour[] = ['day', 'dusk', 'night'];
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
  it('everybody has one birthday every five weeks, and nobody shares it', () => {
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

describe('making things', () => {
  const rich = (): Life => { const l = top(fresh()); for (const t of p.things) l.bag[t.id] = 99; l.living!.coins = 99999; return l; };
  it('everything on the bench can be made once its skill is there, gives what it says, and has a model', () => {
    const l = rich(), all = recipes(p, l);
    expect(all.length).toBeGreaterThan(55);
    expect(all.length).toBe(p.things.filter((t) => t.from && !t.after).length);
    for (const t of all) {
      expect(MODELS, t.id).toContain(modelFor(t.id));
      const had = l.bag[t.id] ?? 0;
      expect(craft(p, l, t.id), t.id).toEqual({ n: t.makes ?? 1, fresh: true });
      if (t.gear) expect(l.living!.tools).toContain(t.id); else expect(l.bag[t.id]).toBe(had + (t.makes ?? 1));
    }
    // A thing to wear or use is made once; the others as often as you like.
    expect(recipes(p, l).some((t) => t.gear)).toBe(false);
    expect(craft(p, l, 'plank')?.fresh).toBe(false);
  });
  it('a beginner makes a few things, and no recipe goes round in a circle', () => {
    const l = fresh();
    expect(recipes(p, l).length).toBeGreaterThan(0);
    expect(recipes(p, l).length).toBeLessThan(20);
    const made = new Map(p.things.filter((t) => t.from).map((t) => [t.id, Object.keys(t.from!)])), deep = (id: string, way: string[]): void => { expect(way, id).not.toContain(id); for (const x of made.get(id) ?? []) deep(x, [...way, id]); };
    for (const id of made.keys()) deep(id, []);
  });
  it('what you wear counts every day; what you use counts until tonight, once', () => {
    const l = rich(), bites = bonus(p, l, 'bites');
    craft(p, l, 'landing_net');
    expect(bonus(p, l, 'bites')).toBe(bites + 1);
    expect(bitesLeft(p, l, 'bridge')).toBeGreaterThan(6);
    expect(useUp(p, l, 'bait_balls')).toBe(true);
    expect(useUp(p, l, 'bait_balls')).toBe(false);
    expect(bonus(p, l, 'bites')).toBe(bites + 3);
    restLiving(p, l, 1, 1);
    expect(bonus(p, l, 'bites')).toBe(bites + 1);
  });
  it('three of a kind bring the full price, and the rest half', () => { expect([paidFor(20, 1), paidFor(20, 3), paidFor(20, 5)]).toEqual([20, 60, 80]); });
});

describe('the town', () => {
  it('a project takes what you bring in bits, never too much, and stands in the morning', () => {
    let s = beginDay(c, newStory(c, 4));
    const l = s.life!;
    l.living!.coins = 500; l.bag.plank = 2;
    expect(chipIn(p, l, 'bench_square', 'things')).toEqual({ plank: 2 });
    expect(chipIn(p, l, 'bench_square', 'things')).toEqual({});
    l.bag.plank = 5;
    expect(chipIn(p, l, 'bench_square', 'things')).toEqual({ plank: 1 });
    expect(l.bag.plank).toBe(4);
    for (let i = 0; i < 10; i++) chipIn(p, l, 'bench_square', 'coins');
    expect(l.living!.coins).toBe(440);
    expect(l.built).not.toContain('bench_square');
    s = beginDay(c, nextMorning(c, newRun(s)));
    expect(s.life!.built).toContain('bench_square');
    expect(bonus(p, s.life!, 'talk')).toBeGreaterThan(0);
    expect(chipIn(p, s.life!, 'bench_square', 'things')).toEqual({});
  });
  it('the big ones wait until others stand, and everyone can be built in the end', () => {
    const l = fresh(), all = p.builds.filter((b) => b.cost);
    expect(all.length).toBe(10);
    expect(projects(p, l).length).toBeLessThan(10);
    l.built = all.slice(0, 7).map((b) => b.id);
    expect(projects(p, l).length).toBe(10);
  });
  it('moving is learned from people: you practise by doing it (so much a day), some of it needs another skill first, and the rough weather helps who knows how', () => {
    const l = fresh(), kit = (sky?: 'clear' | 'rain' | 'gale') => livingKit(p, l, sky).map((e) => JSON.stringify(e));
    moved(p, l, 'glide', 5);
    expect(l.living!.skills.glide).toBeUndefined();
    // Juho's line starts with a Hook in your hand.
    l.living!.hearts.juho_net = 1e4;
    expect(missingFor(p, l, 'line', 20)!.need).toEqual(['fish', 1]);
    expect(lessonsReady(p, l, 20).some((s) => s.id === 'line')).toBe(false);
    l.living!.skills.fish = { level: 1, practice: 0 };
    expect(lessonsReady(p, l, 20).some((s) => s.id === 'line')).toBe(true);
    l.living!.skills.glide = { level: 1, practice: 0 };
    moved(p, l, 'glide', 500);
    expect(l.living!.skills.glide.practice).toBe(MOVES.day);
    moved(p, l, 'glide', 1);
    expect(l.living!.skills.glide.practice).toBe(MOVES.day);
    // What Arvo knows is for rain and gales.
    l.living!.skills.wind = { level: 2, practice: 0 };
    expect(kit('clear')).toEqual(kit());
    expect(kit('rain').length).toBeGreaterThan(kit('clear').length);
    expect(kit('gale')).toEqual(kit('rain'));
    // And Mei knows three short cuts that are on no map.
    expect(pathsOf(p, l)).toEqual([]);
    l.living!.skills.trade = { level: 2, practice: 0 };
    expect(pathsOf(p, l).length).toBe(3);
    const run = newStory(c, 5);
    Object.assign(run, { life: l, day: 'life' });
    for (const id of pathsOf(p, l)) expect(planStoryDay(c, { ...run, day: c.days.find((d) => !d.until)?.id ?? c.days[0]!.id }).shortcuts).toContain(id);
  });
  it('people from other districts come over on their own weekday, and only the mail for beyond the canal is for them', () => {
    const guests = Object.entries(q.folk).filter(([, f]) => f.visits), far = Object.keys(q.folk).filter((id) => q.folk[id]!.far);
    expect(guests.length).toBe(5);
    expect(far.length).toBe(22);
    for (const [id, f] of guests) expect(f.far).toBeTruthy();
    for (let n = 1; n <= 28; n++) {
      expect(mailFor(p, 3, n).some((m) => q.folk[m.to]!.far)).toBe(false);
      const m = farMail(p, 3, n);
      expect(q.folk[m.to]!.far).toBeTruthy();
      expect(m.to).not.toBe(visitorOn(p, n));
      expect(parcelBy(p, 3, m.id)).toEqual(m);
    }
  });
  it('the timetable says who is at home at every other stop, and who has something to show you', () => {
    const l = fresh(), at = (n: number) => busNow(p, l, n, 'town'), all = (n: number) => at(n).flatMap((s) => s.folk.map((x) => x.npc));
    expect(at(1).some((s) => s.id === 'town')).toBe(false);
    for (let n = 1; n <= 7; n++) { const v = visitorOn(p, n), here = all(n); expect(new Set(here).size).toBe(here.length); expect(here.length).toBe(v ? 13 : 14); if (v) expect(here).not.toContain(v); }
    expect(at(1).flatMap((s) => s.folk).some((x) => x.npc === 'liisa_hill' && x.ready)).toBe(false);
    expect(at(6).flatMap((s) => s.folk).some((x) => x.npc === 'liisa_hill' && x.ready)).toBe(true);
  });
  it('the sky that Arvo sees coming is the sky that comes', () => {
    const l = fresh();
    expect(forecast(p, l, 5, 8)).toEqual([]);
    l.living!.skills.sky = { level: 1, practice: 0 };
    expect(forecast(p, l, 5, 8).map((d) => d.sky)).toEqual([skyOf(5, 9), skyOf(5, 10)]);
    l.living!.skills.sky.level = 2;
    expect(forecast(p, l, 5, 8)).toHaveLength(7);
  });
  it('the sea at the pier is water of its own', () => { expect(areaAt(p, 4, -305)).toBe('pier'); expect(areaAt(p, 0, -29)).toBe('bridge'); });
  it('a counter serves each thing once a day, and nothing on credit', () => {
    const l = fresh();
    l.living!.coins = 20;
    expect(order(p, l, 'house_coffee')).toBe(true);
    expect(order(p, l, 'house_coffee')).toBe(false);
    expect(order(p, l, 'soup')).toBe(false);
    expect(l.living!.coins).toBe(8);
  });
  it('a parcel for yourself comes in the morning, with different things in it', () => {
    const l = fresh();
    l.living!.coins = 300;
    expect(order(p, l, 'far_parcel')).toBe(true);
    expect(l.bag).toEqual(fresh().bag);
    restLiving(p, l, 5, 1);
    const sent = Object.keys(l.living!.last!.sent!);
    expect(sent.length).toBe(4);
    for (const id of sent) expect(l.bag[id]).toBe(1);
    restLiving(p, l, 5, 2);
    expect(l.living!.last!.sent).toBeUndefined();
  });
  it('one page a day in the library, those you have not read first', () => {
    const l = fresh(), seen = new Set<string>();
    for (let n = 1; n <= q.reads.length; n++) { l.living!.today.did = {}; seen.add(readPage(p, l, 2, n)!.id); expect(readPage(p, l, 2, n)).toBeUndefined(); }
    expect(seen.size).toBe(q.reads.length);
  });
  it('the café knows what somebody loves, and somebody else every day', () => {
    const days = Array.from({ length: 10 }, (_, i) => gossip(p, fresh(), 6, i + 1));
    expect(new Set(days.map((g) => g.npc)).size).toBe(10);
    for (const g of days) expect(q.folk[g.npc]!.loves).toContain(g.item);
  });
  it('one after the other the projects get built by somebody who does a bit of everything', () => {
    const { log } = live(c, 2, 42, STYLES.easy!);
    expect(log[13]!.built).toBeGreaterThan(0);
    expect(log[41]!.built).toBeGreaterThanOrEqual(6);
    expect(new Set(log.flatMap((d) => d.crafted)).size).toBeGreaterThan(30);
  });
});

describe('three jobs with questions', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1), names = ['Aino', 'Eino', 'Saga', 'Elsa', 'Bram', 'Lumi', 'Vesa', 'Juho', 'Marit', 'Kaisu', 'Hilda', 'Halla'];
  it('there is always one right answer among three different ones', () => {
    for (const s of seeds) for (const r of [...sortRounds(names, s), ...serveRounds(['A', 'B', 'C', 'D', 'E'], ['1', '2', '3', '4', '5'], s), ...mendRounds(s)]) {
      expect([3, 4]).toContain(r.options.length);
      expect(new Set(r.options).size).toBe(r.options.length);
      expect(r.options[r.right]).toBeTruthy();
    }
  });
  it('a wet address fits one name only', () => {
    for (const s of seeds) for (const r of sortRounds(names, s)) expect(r.options.filter((n) => n.length === r.big!.length && [...r.big!].every((ch, i) => ch === '·' || ch === n[i]))).toEqual([r.options[r.right]]);
  });
  it('what Lin, Arvo and Henrik ask has one right answer, five questions a time', () => {
    for (const all of Object.values(p.work!.quiz!)) for (const seed of seeds) {
      const got = quizRounds(all, seed);
      expect(got).toHaveLength(5);
      for (const r of got) { expect(new Set(r.options).size).toBe(3); expect(all.find((x) => x.ask === r.ask && x.big === r.big)!.right).toBe(r.options[r.right]); }
    }
  });
  it('is scored by how many were right', () => { expect([pickScore(8, 8), pickScore(5, 8), pickScore(1, 8)]).toEqual([3, 2, 1]); });
});

describe('in time', () => {
  /** Presses `off` seconds late at every mark of its own; `only`: at each so-manieth. */
  const play = (kind: BeatKind, seed: number, off: number, only = 1): number => {
    let n = newTune(kind, seed);
    const mine = n.beats.flatMap((b, i) => (b.heard || i % only ? [] : [b.t + off])), dt = 1 / 60;
    while (!tuneOver(n)) { const t = n.t; n = tuneStep(n, dt); if (mine.some((x) => x > t && x <= n.t)) n = tunePress(n).tune; }
    return tuneScore(n);
  };
  for (const kind of ['milk', 'row', 'drum'] as const) it(`${kind}: on the beat brings three stars, a little late still two, every third one`, () => {
    for (const seed of [1, 2, 3, 4]) { expect(play(kind, seed, 0)).toBe(3); expect(play(kind, seed, 0.18)).toBe(2); expect(play(kind, seed, 0, 3)).toBe(1); }
  });
  it('a press at nothing costs nothing, and what you only hear is not yours to play', () => {
    const n = newTune('drum', 3);
    expect(n.beats[0]!.heard).toBe(true);
    expect(tunePress(n).hit).toBeUndefined();
    let k = n;
    while (k.t < n.beats[0]!.t) k = tuneStep(k, 1 / 60);
    expect(tunePress(k).hit).toBeUndefined();
  });
  it('no two marks of yours are so close that one press could mean either', () => { for (const kind of ['milk', 'row', 'drum'] as const) { const b = newTune(kind, 5).beats; for (let i = 1; i < b.length; i++) expect(b[i]!.t - b[i - 1]!.t).toBeGreaterThan(0.29); } });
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
  it('a step at a door leads inside: you order something, and it works at once; a parcel in hand comes first', async () => {
    const { w, play } = await start(beginDay(c, newStory(c, 3)));
    read(w, play);
    const me = w.state.players[0]!, door = q.places.find((x) => x.id === 'cafe')!.door;
    play.run.state.life!.living!.coins = 200;
    teleportPlayer(w, 0, { x: door[0], y: door[1] + CAPSULE_CENTER_Y + 0.02, z: door[2] });
    go(w, 5, frame());
    expect(play.place.near(w)?.id).toBe('cafe');
    play.step(w, me, { act: 'deliver', next: true, drop: false, picked: -1, callIt: false });
    expect(play.run.place).toBeUndefined();
    press(w, Button.INTERACT);
    expect(play.run.place).toBe('cafe');
    expect(play.place.who(w)).toContain('veikko_carver'); // (it is Monday)
    const walk = me.perks.walk;
    expect(play.place.order('house_coffee')).toBe(true);
    play.place.leave();
    expect(play.run.place).toBeUndefined();
    go(w, 2, frame());
    expect(me.perks.walk).toBeGreaterThan(walk);
    // The same from the bag, out in the street.
    give(play.run.state.life!, 'foot_salve');
    const quick = me.perks.walk;
    expect(play.home.use('foot_salve')).toBe(true);
    go(w, 2, frame());
    expect(me.perks.walk).toBeGreaterThan(quick);
  });
  it('the post bus asks where to, and takes you there; whoever lives there is at home', async () => {
    const { w, play } = await start(beginDay(c, newStory(c, 3)));
    read(w, play);
    const me = w.state.players[0]!, ride = (from: string, to: string) => {
      const s = openStops(w.state.plan, w.level).find((x) => x.id === from)!;
      teleportPlayer(w, 0, { x: s.x, y: s.y + CAPSULE_CENTER_Y + 0.02, z: s.z });
      go(w, 5, frame());
      press(w, Button.INTERACT);
      expect(play.run.busy).toBe('bus');
      const t = w.state.tick;
      play.bus.ride(w, to);
      expect(play.run.busy).toBeUndefined();
      go(w, 5, frame());
      const there = w.level.busStops![to]!;
      expect(Math.hypot(me.pos.x - there[0], me.pos.z - there[2])).toBeLessThan(8);
      expect(w.state.tick).toBeGreaterThanOrEqual(t);
    };
    ride('town', 'fogpoint');
    ride('fogpoint', 'fell');
    ride('fell', 'island');
    ride('island', 'town');
    // Nobody beyond the canal is missing, except whoever sits at Noora's.
    const now = townNow(w.level, w.state.plan, 60, w.state.day.dayLength);
    for (const [id, f] of Object.entries(q.folk)) if (f.far && f.far !== 'the Skerries' && id !== visitorOn(p, 1)) expect(now.posOf(id), id).toBeTruthy();
  });
  it('without wings, you still get up to the weather station', async () => {
    const { w, play } = await start(beginDay(c, newStory(c, 3))), me = w.state.players[0]!;
    read(w, play);
    teleportPlayer(w, 0, { x: -66, y: CAPSULE_CENTER_Y + 0.05, z: -52 });
    go(w, 5, frame());
    for (let i = 0; i < 30 * 12 && me.pos.x > -80; i++) go(w, 1, frame({ moveX: -1, moveZ: 0, buttons: i % 24 < 10 ? Button.JUMP : 0 }));
    expect(me.pos.y).toBeGreaterThan(7.5);
  });
  it('the line goes into the sea from the pier, and never into the land beside it', async () => {
    const s = beginDay(c, newStory(c, 3)), l = s.life!;
    l.living!.skills.fish = { level: 1, practice: 0 }; l.living!.skills.sea = { level: 1, practice: 0 };
    const { w, play } = await start(s);
    read(w, play);
    const at = (x: number, z: number) => { teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z }); go(w, 30, frame()); return play.shore(w); };
    for (const x of [-6, 0, 6]) expect(at(x, -309.2), `pier ${x}`).toBeTruthy();
    for (const x of [-40, -30, -22]) expect(at(x, -300), `land ${x}`).toBeFalsy();
    at(0, -309.2);
    press(w, Button.HOOK);
    expect(w.state.plan.story!.line).toBeTruthy();
    expect(areaAt(p, w.state.plan.story!.line!.x, w.state.plan.story!.line!.z)).toBe('pier');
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

describe('what a coin is for', () => {
  const rich = (): Life => { const l = fresh(); l.living!.coins = 99999; l.living!.day = 1; return l; };
  const night = (l: Life, n: number): Life => { let s = beginDay(c, newStory(c, 3)); s.n = n; s.life = l; l.living!.day = n; s = beginDay(c, nextMorning(c, newRun(s))); return s.life!; };
  it('work on the house is paid for at once, done overnight, one job at a time and in its order', () => {
    let l = rich();
    expect(orderWork(p, l, 'bath'), 'there is no room for it yet').toBe(false);
    expect(orderWork(p, l, 'attic')).toBe(true);
    expect(l.living!.coins).toBe(99999 - 7500);
    expect(orderWork(p, l, 'paint')).toBe(false);
    expect(slotsNow(p, l).some((s) => s.work === 'attic')).toBe(false);
    l = night(l, 1);
    expect(l.living).toMatchObject({ works: ['attic'], ordered: [], last: { came: ['attic'] } });
    expect(slotsNow(p, l).filter((s) => s.work === 'attic')).toHaveLength(4);
    const walk = () => kitOf(c, { ...beginDay(c, newStory(c, 3)), life: l }), was = JSON.stringify(walk());
    expect(orderWork(p, l, 'bath')).toBe(true);
    l = night(l, 2);
    expect(JSON.stringify(walk())).not.toBe(was);
    expect(orderWork(p, l, 'attic'), 'once is enough').toBe(false);
    l.living!.coins = 0;
    expect(orderWork(p, l, 'paint')).toBe(false);
  });
  it('paint is a colour of your own, as often as you like', () => {
    const l = rich();
    expect(paintWalls(p, l, 'sage')).toBe(false);
    l.living!.works.push('paint');
    expect(paintWalls(p, l, 'sage')).toBe(true);
    expect(paintWalls(p, l, 'tartan')).toBe(false);
    expect(l.living!.paint).toBe('sage');
  });
  it('the catalogue has another page every week and shows every piece in three; each comes once, goes into the book, and is not for sale', () => {
    const ids = [1, 8, 15].flatMap((n) => cataloguePage(p, n).items.map((x) => x.id));
    expect(new Set(ids).size).toBe(q.catalogue.length);
    expect(cataloguePage(p, 22).items).toEqual(cataloguePage(p, 7).items);
    expect(cataloguePage(p, 7).turns).toBe(1);
    let l = rich();
    expect(orderPiece(p, l, cataloguePage(p, 8).items[0]!.id, 1), 'not on this page').toBe(false);
    const { id, price } = cataloguePage(p, 1).items[0]!;
    expect(orderPiece(p, l, id, 1)).toBe(true);
    expect(orderPiece(p, l, id, 1)).toBe(false);
    expect(l.living!.coins).toBe(99999 - price);
    expect(has(l, id)).toBe(false);
    l = night(l, 1);
    expect(has(l, id)).toBe(true);
    expect(l.living!.book[id]).toBeTruthy();
    expect(sellable(p, l).map((t) => t.id)).not.toContain(id);
    expect(put(p, l, id)).toBe(true);
    expect(orderPiece(p, l, id, 1), 'it is up on the wall already').toBe(false);
    for (const x of q.catalogue) { expect(thingOf(p, x.id), x.id).toMatchObject({ place: expect.any(String), cosy: expect.any(Number) }); expect(MODELS).toContain(modelFor(x.id)); }
  });
  it('a room is called something, and what that does stays when it gets a better name', () => {
    const l = rich();
    expect(ranksOf(p, l)).toEqual([]);
    l.living!.works = q.works.map((w) => w.id);
    for (const s of slotsNow(p, l)) { const t = p.things.filter((x) => x.place === s.kind && !Object.values(l.room).includes(x.id)).sort((a, b) => (b.cosy ?? 0) - (a.cosy ?? 0))[0]!; l.room[s.id] = t.id; }
    expect(ranksOf(p, l), 'all of them can be reached').toHaveLength(q.ranks.length);
    expect(bonus(p, l, 'talk')).toBeGreaterThanOrEqual(2);
    // However cosy: supper is still supper.
    const was = l.living!.hearts.aino_baker ?? 0;
    feasted(p, l, 'aino_baker');
    expect((l.living!.hearts.aino_baker ?? 0) - was).toBeLessThan(260);
  });
  it('a treat for the town is on tomorrow, everybody is fonder of you for it, and it is a week until the next of its kind', () => {
    let l = rich();
    const near = 'noora_barista', far = Object.keys(q.folk).find((id) => q.folk[id]!.far)!, h = (id: string) => l.living!.hearts[id] ?? 0;
    expect(orderTreat(p, l, 'band')).toBe(true);
    expect(orderTreat(p, l, 'table'), 'one a day').toBe(false);
    expect(treatOn(p, l)).toBeUndefined();
    l = night(l, 1);
    expect(treatOn(p, l)!.id).toBe('band');
    expect([h(near) > 0, h(far)]).toEqual([true, 0]);
    expect(bonus(p, l, 'pay')).toBeGreaterThan(0.1);
    expect(treatWait(l, 'band')).toBe(6);
    expect(orderTreat(p, l, 'band')).toBe(false);
    expect(orderTreat(p, l, 'fireworks')).toBe(true);
    l = night(l, 2);
    expect(h(far)).toBeGreaterThan(0);
    const s = { ...beginDay(c, newStory(c, 3)), n: 3, life: l }, story = planStoryDay(c, s).story!;
    expect(story.fest).toBe('fireworks');
    for (let n = 3; n < 8; n++) l = night(l, n);
    expect(orderTreat(p, l, 'band'), 'the same day next week').toBe(true);
  });
  it('the long table and the band are really on the square, with people at them, and gone the day after', () => {
    for (const [id, kind] of [['table', 'feast'], ['band', 'band']] as const) {
      const s = beginDay(c, newStory(c, 3)); s.life!.living!.coins = 9999;
      orderTreat(p, s.life!, id);
      const has = (x: StoryState) => Boolean(planStoryDay(c, x).story!.blocks?.some((b) => b.kind === kind));
      const next = beginDay(c, nextMorning(c, newRun(s))), after = beginDay(c, nextMorning(c, newRun(next)));
      expect([has(s), has(next), has(after)]).toEqual([false, true, false]);
      for (const f of q.treats.find((t) => t.id === id)!.folk!) expect(planStoryDay(c, next).schedule![f.npc]!.some((x) => x.haunt === f.haunt)).toBe(true);
    }
  });
  it('is saved, and what is not known here is left out', () => {
    const l = rich();
    Object.assign(l.living!, { works: ['paint', 'moat'], ordered: ['piano', 'yacht'], paint: 'rose', treats: { band: 4, circus: 2 } });
    expect(fitLiving(p, readSlot(JSON.parse(JSON.stringify({ ...beginDay(c, newStory(c, 3)), life: l })))!.life!.living!)).toMatchObject({ works: ['paint'], ordered: ['piano'], paint: 'rose', treats: { band: 4 } });
  });
  it('somebody busy still has something to save for after seven weeks, and has bought something in nearly every one of them', () => {
    const { log, state } = live(c, 1, 49, STYLES.busy!), l = state.life!;
    for (let w = 2; w < 7; w++) expect(log.slice(w * 7, w * 7 + 7).flatMap((d) => d.bought).length, `week ${w + 1}`).toBeGreaterThan(1);
    expect(worksOpen(p, l).length).toBeGreaterThan(0);
    expect(l.living!.coins).toBeLessThan(20000);
  });
});

describe('the Skerries', () => {
  const ISLES = Object.keys(q.folk).filter((id) => q.folk[id]!.far === 'the Skerries');
  const open = (): Life => { const l = fresh(); l.built.push('ferry_line'); return l; };
  const wants = (l: Life, id: string) => q.quests.find((x) => x.id === id)!.steps[stepsDone(l, id)]!;
  /** Everything that a step asks for, out of thin air, and then the step. */
  const doStep = (l: Life, id: string, n: number) => { for (const [x, k] of Object.entries(wants(l, id).needs ?? {})) give(l, x, k); return questStep(p, l, id, n); };
  it('nobody hears of anybody out there before the ferry sails, and everybody does after', () => {
    expect(ISLES.length).toBe(8);
    const shut = fresh(), l = open();
    for (const id of ISLES) { expect(within(p, shut, id)).toBe(false); expect(within(p, l, id)).toBe(true); }
    expect(openNow(p, shut)).not.toContain('skerries');
    expect(openNow(p, l)).toContain('skerries');
    for (let n = 1; n <= ROUND; n++) {
      expect(busNow(p, shut, n, 'town').some((s) => s.id === 'skerries')).toBe(false);
      expect(ISLES).not.toContain(farMail(p, 3, n).to);
      expect(ISLES).not.toContain(gossip(p, shut, 3, n).npc);
      expect(ISLES).not.toContain(partyOn(p, shut, n));
      expect(newAsks(p, top(fresh()), 3, n).some((a) => ISLES.includes(q.asks.find((x) => x.id === a.id)!.npc))).toBe(false);
      const m = farMail(p, 3, n, true);
      expect(parcelBy(p, 3, m.id)).toEqual(m);
    }
    expect(lessonsReady(p, shut, 40).some((s) => ISLES.includes(s.teacher))).toBe(false);
    expect(lessonsReady(p, l, 40).filter((s) => ISLES.includes(s.teacher)).map((s) => s.id)).toEqual(['tide', 'light', 'stars']);
    expect(placesNow(p, l).length - placesNow(p, shut).length).toBe(3);
    expect(busNow(p, l, 9, 'town').find((s) => s.id === 'skerries')!.folk.length).toBe(8);
    expect(Array.from({ length: 40 }, (_, n) => farMail(p, 3, n + 1, true).to).some((id) => ISLES.includes(id))).toBe(true);
  });
  it('the ferry takes six visits, and what you bring; it sails the morning after', () => {
    const l = fresh();
    expect(questsNow(p, l, 5)).toEqual([]);
    expect(questsNow(p, l, 6).map((x) => x.quest.id)).toEqual(['ferry']);
    expect(questWith(p, l, 'ole_boats', 6)).toBeUndefined();
    expect(questStep(p, l, 'ferry', 6)).toMatchObject({ over: false });
    questStep(p, l, 'ferry', 6);
    // Nothing goes on until you have it all, and then exactly that is gone.
    expect(questWith(p, l, 'ole_boats', 6)).toBeUndefined();
    expect(questStep(p, l, 'ferry', 6)).toBeUndefined();
    expect(hintsNow(p, l, 6, (x) => x).find((h) => h.id === 'quest_ferry')!.how).toContain('4 × plank');
    give(l, 'plank', 5); give(l, 'tar', 2);
    expect(questWith(p, l, 'ole_boats', 6)?.at).toBe(3);
    const coins = l.living!.coins;
    questStep(p, l, 'ferry', 6);
    expect(l.bag.plank).toBe(1); expect(has(l, 'tar')).toBe(false); expect(l.living!.coins).toBeGreaterThan(coins);
    for (let k = 0; k < 3; k++) doStep(l, 'ferry', 6);
    expect(questDone(p, l, 'ferry')).toBe(true);
    expect(l.laid).toContain('ferry_line'); expect(l.built).not.toContain('ferry_line');
    expect(questsNow(p, l, 6)).toEqual([]);
  });
  it('one errand leads to the next, every one of them can be done, and what people give you is yours', () => {
    const l = fresh(), done: string[] = [];
    for (let n = 6; n < 20; n++) {
      for (let k = 0; k < 30; k++) { const next = questsNow(p, l, n)[0]; if (!next) break; const got = doStep(l, next.quest.id, n); expect(got).toBeTruthy(); if (got!.over) done.push(next.quest.id); }
      l.built.push(...l.laid.splice(0));
    }
    expect(done).toEqual(['ferry', 'bag', 'lamp', 'bell', 'smoke', 'school']);
    for (const x of ['spare_lens', 'hand_bell', 'star_picture']) { expect(has(l, x)).toBe(true); expect(l.living!.book[x]).toBe(1); }
    expect(l.living!.tools).toContain('souwester'); expect(l.bag.souwester).toBeUndefined();
    // The children need a night for it.
    const m = open(); m.living!.quests = { ferry: 606, bag: 705, lamp: 704 };
    for (let k = 0; k < 3; k++) doStep(m, 'school', 8);
    expect(questsNow(p, m, 8).some((x) => x.quest.id === 'school')).toBe(false);
    expect(questsNow(p, m, 9).some((x) => x.quest.id === 'school')).toBe(true);
    // Saved whole, and what is not known here is left out.
    const slot = readSlot(JSON.parse(JSON.stringify({ ...beginDay(c, newStory(c, 5)), life: { ...m, living: { ...m.living!, quests: { ...m.living!.quests, nonsense: 101 } } } })))!;
    expect(fitLiving(p, slot.life!.living!).quests).toEqual(m.living!.quests);
  });
  it('what they need can be had by then, and is for sale somewhere or found in town', () => {
    for (const x of q.quests) for (const s of x.steps) for (const id of Object.keys(s.needs ?? {})) expect(q.shop.some((g) => g.id === id && !g.level) || Boolean(thingOf(p, id)!.from) || id in p.finds.kinds, id).toBe(true);
  });
  it('somebody who does a bit of everything crosses within three weeks, and has done it all within seven', () => {
    const { state } = live(c, 11, 21, STYLES.busy!), later = live(c, 11, 49, STYLES.busy!).state;
    expect(state.life!.built).toContain('ferry_line');
    expect(q.quests.filter((x) => questDone(p, later.life!, x.id)).length).toBe(q.quests.length);
  });
  it('Halla has the words for it; and out there the people, the ferry and the doors are really there', async () => {
    const s = beginDay(c, newStory(c, 5));
    s.n = 6;
    const { w, play } = await start(s), l = play.run.state.life!, folk = (x: World) => townNow(x.level, x.state.plan, x.state.tick / TICK_RATE, x.state.day.dayLength).folk;
    read(w, play);
    for (const id of ISLES) expect(folk(w).some((f) => f.id === id), id).toBe(false);
    expect(w.state.plan.open).not.toContain('skerries');
    expect(openStops(w.state.plan, w.level).some((x) => x.id === 'skerries')).toBe(false);
    meet(w, 'halla_post');
    // (The day's mail lies at her feet, and comes first.)
    for (let k = 0; k < 8 && !play.run.talk; k++) press(w, Button.INTERACT);
    expect(play.run.talk?.body).toBe('scene:ferry_1');
    read(w, play);
    expect(stepsDone(l, 'ferry')).toBe(1);
    expect(play.run.errands).toMatchObject([{ over: false }]);
    l.built.push('ferry_line');
    l.living!.quests.ferry = 606;
    const { w: sea, play: there } = await start(there0(play.run.state)), me = sea.state.players[0]!;
    read(sea, there);
    for (const id of ISLES) expect(folk(sea).some((f) => f.id === id), id).toBe(true);
    const from = openStops(sea.state.plan, sea.level).find((x) => x.id === 'town')!;
    teleportPlayer(sea, 0, { x: from.x, y: from.y + CAPSULE_CENTER_Y + 0.02, z: from.z });
    go(sea, 5, frame());
    press(sea, Button.INTERACT);
    there.bus.ride(sea, 'skerries');
    go(sea, 5, frame());
    expect(me.pos.z).toBeGreaterThan(125);
    meet(sea, 'brynja_ferry');
    expect(there.run.talk?.body).toBe('scene:bag_1');
    read(sea, there);
    // Every step is dry; its keeper is near enough to be in, and you can go in without meeting them first.
    for (const x of placesNow(p, l).filter((y) => ISLES.includes(y.keeper))) {
      const f = folk(sea).find((y) => y.id === x.keeper)!, d = Math.hypot(f.x - x.door[0], f.z - x.door[2]);
      expect(d, x.id).toBeLessThan(7); expect(d, x.id).toBeGreaterThan(1.15);
      teleportPlayer(sea, 0, { x: x.door[0], y: x.door[1] + CAPSULE_CENTER_Y + 0.6, z: x.door[2] });
      go(sea, 30, frame());
      expect(there.place.near(sea)?.id).toBe(x.id);
      press(sea, Button.INTERACT);
      expect(there.run.place).toBe(x.id);
      expect(there.place.who(sea)[0]).toBe(x.keeper);
      there.place.leave();
    }
  });
});
/** The next day, as it was saved. */
const there0 = (s: StoryState): StoryState => readSlot(JSON.parse(JSON.stringify({ ...s, n: 8 })))!;
