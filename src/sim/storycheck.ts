import { hashSeed } from './stamps';
import { affords, canInvite, cook, dayFinds, dishes, EVENING, give, haul, jobOf, make, mattersFor, opened, paid, pick as pickPot, plant, put, recipes, sunkNow, water, writeInvite, writeLetter } from './town';
import type { Score } from './townwork';
import { level } from './level';
import { mulberry32 } from './rng';
import {
  advance, animalsOf, beginDay, penFriends, askedLetter, askedShow, askShow, mailOf, mailScene, offers, sceneById, sceneOpen, showChoices, showScene, sitDown, supperScene, askLetter, bodyOf, canCallIt, hereOn, choose, closing, dayOf, holds, learnSkill, letterById, letterChoices, letterDue, newRun, newStory,
  hasTask, nextMorning, openScene, sceneAt, sceneWith, SHAPES, skillBlock, skillTree, taskOver,
  type Body, type Cond, type Effect, type LetterChoice, type StoryContent, type StoryEnv, type StoryRun, type StoryState,
} from './story';

/**
 * Checks a story without a world: what can be told from the text alone, and bots that play it from the first dawn to an
 * ending. Only the tests load this file.
 */

// ---- Everything in the text ------------------------------------------------------------------------

const isLetter = 'letter:';
interface Place { src: string; what: string; body: Body }
const places = (c: StoryContent): Place[] => [
  ...c.scenes.map((x) => ({ src: x.src, what: `scene ${x.id}`, body: x.body })),
  ...c.letters.flatMap((l) => Object.entries(l.on).map(([k, body]) => ({ src: l.src, what: `letter ${l.id}, on ${k}`, body: body! }))),
];
const atoms = (c: Cond | undefined): Cond[] => (!c ? [] : c.k === 'not' ? atoms(c.c) : c.k === 'all' || c.k === 'any' ? c.of.flatMap(atoms) : [c]);
function conditions(c: StoryContent): { src: string; c: Cond }[] {
  const out: { src: string; c: Cond }[] = [];
  const add = (src: string, x: Cond | undefined) => { for (const a of atoms(x)) out.push({ src, c: a }); };
  for (const p of places(c)) for (const n of p.body) { n.steps.forEach((s) => add(p.src, s.if)); n.ask?.forEach((r) => add(p.src, r.if)); }
  for (const x of c.scenes) add(x.src, x.if);
  for (const x of c.days) { add(x.src, x.if); add(x.src, x.until); x.goals?.forEach((g) => add(x.src, g.if)); }
  for (const x of c.letters) add(x.src, x.ready);
  for (const q of c.questions ?? []) { add(`${c.id}: the question`, q.if); add(`${c.id}: the count`, q.count?.if); for (const x of q.count?.parts ?? []) add(`${c.id}: the count`, x.if); for (const x of q.trail) add(`${c.id}: the trail`, x.if); }
  for (const x of c.deeds ?? []) { add(`${c.id}: a deed`, x.if); for (const y of x.so) add(`${c.id}: a deed`, y.if); }
  for (const x of c.endings) { add(x.src, x.if); for (const t of x.text) if (typeof t !== 'string') add(x.src, t.if); }
  return out;
}
const effects = (c: StoryContent): Effect[] => places(c).flatMap((p) => p.body.flatMap((n) => n.steps.flatMap((s) => ('do' in s ? [s.do] : []))));

/** The big choices and what each can be. A letter that is one is `letter:<id>`. */
export function bigChoices(c: StoryContent): Record<string, string[]> {
  const out: Record<string, Set<string>> = {};
  for (const p of places(c)) for (const n of p.body) for (const r of n.ask ?? []) if (r.big) (out[r.big.id] ??= new Set()).add(r.big.is);
  for (const l of c.letters) if (l.big) out[isLetter + l.id] = new Set(['deliver', 'return', 'hold']);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
}

type Vary = (s: StoryState, env: StoryEnv) => void;
const CALM: StoryEnv = { weather: 'clear', fraction: 0 };
const MAX_COMBOS = 20_000;

/** How few and how many of these replies can be on offer at once, over everything their conditions ask about. Null: too much to try. */
export function replyRange(c: StoryContent, conds: readonly (Cond | undefined)[]): { min: number; max: number } | null {
  type Set1 = Vary;
  const vars = new Map<string, Set1[]>();
  for (const a of conds.flatMap(atoms)) {
    const id = 'id' in a ? a.id : '', key = `${a.k}:${id}`;
    if (vars.has(key) && a.k !== 'chose') continue;
    const none: Set1 = () => {};
    if (a.k === 'fact') vars.set(key, [none, (s) => { s.facts[id] = { from: '', n: 1 }; }]);
    else if (a.k === 'seen') vars.set(key, [none, (s) => { s.seen[id] = 1; }]);
    else if (a.k === 'skill') vars.set(key, [none, ...[1, 2, 3].map((n): Set1 => (s) => { s.skills[id] = n; })]);
    else if (a.k === 'animal') vars.set('animal:', [none, ...animalsOf(c).map((x): Set1 => (s) => { s.animal = x; })]); // one at a time
    else if (a.k === 'trust') vars.set(key, [-3, -2, -1, 0, 1, 2, 3].map((n) => (s) => { s.trust[id] = n; }));
    else if (a.k === 'side') vars.set(key, [-3, -2, -1, 0, 1, 2, 3].map((n) => (s) => { s.sides[id] = n; }));
    else if (a.k === 'clock') vars.set(key, Array.from({ length: c.clocks[id]!.size + 1 }, (_, n) => (s: StoryState) => { s.clocks[id] = n; }));
    else if (a.k === 'letter') {
      vars.set(key, [none, ...(['bag', 'delivered', 'returned'] as const).flatMap((at) => [false, true].flatMap((held) => [false, true].map((opened): Set1 => (s) => { s.letters[id] = { at, held, opened }; })))]);
    } else if (a.k === 'chose') vars.set(key, [none, ...(bigChoices(c)[id] ?? []).map((is): Set1 => (s) => { s.choices[id] = is; })]);
    else if (a.k === 'mail') vars.set(`${key}${a.min}`, [none, (_, env) => { env.mail = 99; }]);
    else if (a.k === 'work') vars.set(key, [0, 1, 2, 3].map((n) => (_, env) => { env.work = n; }));
    else if (a.k === 'have') vars.set(key, [0, 1, 2, 3, 4, 5].map((n) => (s) => { if (s.life) { if (n) s.life.bag[id] = n; else delete s.life.bag[id]; } }));
    else if (a.k === 'had' || a.k === 'built' || a.k === 'posted') { const k = a.k; vars.set(key, [none, (s) => { s.life?.[k].push(id); }]); }
    else if (a.k === 'room') vars.set(key, [none, (s) => { if (s.life) s.life.room[id] = id; }]);
    else if (a.k === 'guest' || a.k === 'dish') { const k = a.k; vars.set(key, [none, (s) => { if (s.life) s.life[k] = id; }]); }
    else if (a.k === 'task') vars.set(`task:${a.day ?? ''}`, [none, ...(['passed', 'failed'] as const).map((r): Set1 => (s) => { s.tasks[a.day ?? s.day] = r; })]);
  }
  const all = [...vars.values()];
  const total = all.reduce((n, v) => n * v.length, 1);
  if (total > MAX_COMBOS) return null;
  let min = Infinity, max = 0;
  for (let i = 0; i < total; i++) {
    const s = newStory(c, 1), env: StoryEnv = { ...CALM };
    delete s.animal;
    let k = i;
    for (const v of all) { v[k % v.length]!(s, env); k = Math.floor(k / v.length); }
    const n = conds.filter((x) => holds(x, s, env)).length;
    min = Math.min(min, n); max = Math.max(max, n);
  }
  return { min, max };
}

/** What is wrong with a story, as far as the text alone tells. */
export function checkText(c: StoryContent): string[] {
  const bad: string[] = [];
  const set = new Set(effects(c).flatMap((e) => (e.k === 'fact' ? [e.id] : [])));
  const used = conditions(c);
  for (const u of used) if (u.c.k === 'fact' && !set.has(u.c.id)) bad.push(`${u.src}: asks for the fact ${u.c.id}, which nothing sets`);
  for (const u of used) if (u.c.k === 'animal' && !animalsOf(c).includes(u.c.id)) bad.push(`${u.src}: asks for the animal ${u.c.id}, which never comes along`);
  for (const id of Object.keys(c.facts)) if (!set.has(id) && !used.some((u) => u.c.k === 'fact' && u.c.id === id)) bad.push(`${c.id}: the fact ${id} is never set`);
  const given = new Set(effects(c).flatMap((e) => (e.k === 'letter' ? [e.id] : [])));
  for (const l of c.letters) if (!given.has(l.id)) bad.push(`${l.src}: the letter ${l.id} is never given to the courier`);
  for (const p of places(c)) {
    for (const n of p.body) {
      if (!n.ask) continue;
      const r = replyRange(c, n.ask.map((x) => x.if)), first = n.ask[0]!.text;
      if (!r) bad.push(`${p.src}: ${p.what}: the replies after "${first}" hang on too many things to check`);
      else if (r.max > 3) bad.push(`${p.src}: ${p.what}: ${r.max} replies can be on offer at once (from "${first}"); three is the most`);
      else if (r.min < 1) bad.push(`${p.src}: ${p.what}: there may be no reply on offer (from "${first}"); let one always be there`);
    }
  }
  c.days.forEach((d, i) => {
    if (!SHAPES[d.shape].built) bad.push(`${d.src}: a ${d.shape} day can't be played yet`);
    // Every day that could come right before this one: those between must be able to be left out.
    for (let k = i - 1; k >= 0; k--) {
      if (c.days[k]!.shape === d.shape && !SHAPES[d.shape].bed) bad.push(`${d.src}: ${d.id} may follow ${c.days[k]!.id}, and both are ${d.shape} days: no two in a row may be alike`);
      if (!c.days[k]!.if) break;
    }
  });
  const rounds = c.days.filter((d) => d.shape === 'round').length;
  if (rounds * 2 > c.days.length) bad.push(`${c.id}: ${rounds} of ${c.days.length} days are rounds; half is the most`);
  if (c.days[0]?.if) bad.push(`${c.days[0].src}: the first day can't have an \`if\``);
  if (c.endings[c.endings.length - 1]?.if) bad.push(`${c.id}: the last ending must have no \`if\`, so that there always is one`);
  c.endings.slice(0, -1).forEach((e, i) => { if (!e.if) bad.push(`${e.src}: the endings after ${e.id} (${c.endings[i + 1]!.id}…) can never come, as it has no \`if\``); });
  return bad;
}

// ---- Bots ------------------------------------------------------------------------------------------

/** What has been met over many plays. */
export interface Coverage { scenes: Set<string>; days: Set<string>; endings: Set<string>; replies: Set<string>; choices: Set<string> }
export const newCoverage = (): Coverage => ({ scenes: new Set(), days: new Set(), endings: new Set(), replies: new Set(), choices: new Set() });
export interface Play { state: StoryState; days: string[]; problems: string[] }
export interface BotOptions {
  /** Made choices: big choice id (`letter:<id>` for a letter) to option; the rest is by chance. */
  forced?: Record<string, string>;
  seen?: Coverage;
  /** Called with the story as it is each morning. */
  morning?: (s: StoryState) => void;
}

/** More of anything than this in one day means it never ends. */
const BUSY = 2000;

/** Play a story from the first dawn to an ending, with choices by chance (leaning to what `seen` has not met yet). */
export function playBot(c: StoryContent, seed: number, o: BotOptions = {}): Play {
  const rng = mulberry32(seed), seen = o.seen ?? newCoverage();
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
  /** One of these, mostly one not met before. */
  const fresh = <T>(xs: readonly T[], met: (x: T) => boolean): T => { const news = xs.filter((x) => !met(x)); return pick(news.length && rng() < 0.7 ? news : xs); };
  const tree = skillTree(c.courier);
  const liking = rng() < 0.7 ? pick(['', ...new Set(tree.map((x) => x.branch))]) : '';
  const lazy = Boolean(c.life) && rng() < 0.12;
  const problems: string[] = [], days: string[] = [];
  let s = newStory(c, seed);

  const talk = (run: StoryRun, env: StoryEnv): void => {
    for (let k = 0; run.talk || run.work; k++) {
      if (!run.talk) {
        // An hour's work, done well or badly.
        const kind = run.work!, n = (1 + Math.floor(rng() * 3)) as Score, then = jobOf(c.life!, kind)!.then;
        delete run.work;
        paid(c.life!, run.state.life!, kind, n);
        env.work = n;
        seen.scenes.add(then);
        openScene(c, run, env, then);
        continue;
      }
      if (k > BUSY) throw new Error(`${c.id}: ${run.talk.body} on ${s.day} never ends (seed ${seed})`);
      const letter = askedLetter(run);
      if (askedShow(run)) {
        const all = showChoices(c, run, env), who = askedShow(run)!, news = all.findIndex((id) => id !== null && !seen.scenes.has(showScene(c, run, env, who, id)?.id ?? ''));
        const i = news >= 0 && rng() < 0.7 ? news : all.length > 1 && rng() < 0.3 ? Math.floor(rng() * all.length) : Math.max(0, all.findIndex((id) => id !== null));
        const shown = all[i] ? showScene(c, run, env, who, all[i]!) : undefined;
        if (shown) seen.scenes.add(shown.id); // (a refused gift leaves no trace in the slot)
        choose(c, run, env, i);
        continue;
      }
      if (letter) {
        const all = letterChoices(run.state, letter), want = o.forced?.[isLetter + letter] as LetterChoice | undefined;
        const what = want && all.includes(want) ? want : fresh(all, (x) => seen.choices.has(`${letter}:${x}`));
        seen.choices.add(`${letter}:${what}`);
        choose(c, run, env, all.indexOf(what));
        continue;
      }
      const t = run.talk, node = bodyOf(c, t.body)[t.node];
      if (t.replies) {
        const n = node!.ask!.filter((r) => holds(r.if, run.state, env)).length;
        if (n > 3) problems.push(`${t.body}: ${n} replies at once`);
        const key = (i: number) => `${t.body}#${t.node}.${i}`;
        const wanted = t.replies.filter((i) => { const b = node!.ask![i]!.big; return b && o.forced?.[b.id] === b.is; });
        const i = wanted.length ? pick(wanted) : fresh(t.replies, (x) => seen.replies.has(key(x)));
        seen.replies.add(key(i));
        choose(c, run, env, t.replies.indexOf(i));
      } else {
        if (!t.last && node?.ask && node.steps.length === t.step) problems.push(`${t.body}: a question with no reply on offer`);
        advance(c, run, env);
      }
    }
  };

  /** A day in town: whatever there is to do, in any order, until dusk; then supper, if anyone was asked; and bed. */
  const townDay = (run: StoryRun, env: StoryEnv): void => {
    const plan = c.life!, l = run.state.life!, day = dayOf(c, run.state), here = hereOn(c, day), daySeed = hashSeed(run.state.seed, run.state.n);
    const start = (id: string) => { seen.scenes.add(id); openScene(c, run, env, id); talk(run, env); };
    let mail = mailOf(c, run.state), finds = dayFinds(plan, daySeed, level.spots), idle = 0;
    // Some do little, some do everything, and some stay in bed until the last day.
    const busy = lazy && day.id !== c.days[c.days.length - 1]!.id ? 0 : rng();
    for (let k = 0; !run.dayOver && (busy || env.fraction); k++) {
      if (k > BUSY) throw new Error(`${c.id}: ${day.id} never ends (seed ${seed})`);
      const todo: { id: string; go: () => void }[] = [], life = (go: () => void) => todo.push({ id: 'life', go });
      for (const who of here) {
        const x = mailScene(c, run, env, who) ?? sceneWith(c, run, env, who), q = letterDue(c, run, who, false);
        if (q) todo.push({ id: '', go: () => { askLetter(run, q); talk(run, env); } });
        else if (x) todo.push({ id: x.id, go: () => start(x.id) });
        else if (offers(c, run, env, who).length) life(() => { askShow(run, who); talk(run, env); });
      }
      for (const x of c.scenes) if (x.at === 'spot' && (!x.days || x.days.includes(day.id)) && sceneOpen(c, run, x, env)) todo.push({ id: x.id, go: () => start(x.id) });
      for (const m of mail) life(() => { mail = mail.filter((x) => x !== m); l.posted.push(m.id); const x = mailScene(c, run, env, m.to); if (x) start(x.id); });
      if (finds.length) life(() => { give(l, finds.pop()!.kind); });
      if (idle < 12) life(() => {
        idle++;
        const { seen: was, n } = run.state, down = sunkNow(plan, l, day.id, was, n), at = (down.find((q) => q.bottle) ?? down[0])?.at;
        const got = haul(plan, l, day.id, daySeed, at && rng() < 0.7 ? { x: at[0], z: at[1] } : { x: 1e3, z: 0 }, was, n), of = plan.sunk.find((q) => q.thing === got);
        give(l, got); l.casts++;
        if (of?.scene) start(of.scene);
      });
      // The pots, and a letter of your own.
      l.garden.forEach((q, i) => { const own = plan.garden!.plants.filter((g) => l.bag[g.seed]), x = own.length ? pick(own) : undefined; if (!q && x) life(() => { plant(plan, l, i, x.id); }); else if (q) life(() => { water(plan, l); pickPot(plan, l, i); }); });
      if (!l.post && opened(l, 'letters')) for (const to of penFriends(c, run.state)) for (const about of mattersFor(plan, l, to)) if (rng() < 0.1) life(() => { writeLetter(plan, l, { to, about, paper: plan.post!.people[to]!.paper }) || writeLetter(plan, l, { to, about, paper: 'plain' }); });
      for (const t of recipes(plan, l)) if (affords(l, t.from!) && !l.had.includes(t.id)) life(() => { make(plan, l, t.id); });
      if (canInvite(l)) life(() => { writeInvite(l); });
      if (!l.dish) for (const d of dishes(plan, l)) if (affords(l, d.from)) life(() => { cook(plan, l, d.id); });
      for (const t of plan.things) if (t.place && l.bag[t.id] && rng() < 0.1) life(() => { put(plan, l, t.id); });
      const near = plan.stray && sceneById(c, plan.stray.near);
      if (near && plan.stray!.days.includes(day.id) && !run.state.animal && sceneOpen(c, run, near, env)) todo.push({ id: near.id, go: () => start(near.id) });
      env.fraction = Math.min(0.92, env.fraction + 0.004 + rng() * (busy < 0.3 ? 0.08 : 0.012));
      if (env.fraction >= 0.92 && (idle > 11 || rng() < 0.3 || busy < 0.3)) break;
      if (todo.length) fresh(todo, (x) => x.id === 'life' || seen.scenes.has(x.id)).go();
    }
    if (env.fraction < EVENING) env.fraction = EVENING;
    if (supperScene(c, run, env)) {
      if (!l.dish) cook(plan, l, dishes(plan, l)[0]!.id);
      if (!sitDown(c, run, env)) problems.push(`${day.id}: ${l.guest} came to supper and nothing was served`);
      seen.scenes.add(run.talk?.body.slice(6) ?? '');
      talk(run, env);
    } else if (l.guest) problems.push(`${day.id}: ${l.guest} was asked to supper and has nothing to say there`);
    // Out again after dark: whoever is still up, whatever there is to see.
    if (busy && opened(l, 'night') && !day.evening && rng() < 0.8) {
      l.nights++;
      run.night = env.night = true;
      for (let k = Math.floor(rng() * 8); k > 0; k--) give(l, 'firefly');
      for (let k = 0; k < 40; k++) {
        const up = Object.keys(day.night ?? {}).flatMap((who) => { const x = sceneWith(c, run, env, who); return x ? [x.id] : []; });
        const all = [...up, ...c.scenes.filter((x) => x.at === 'spot' && x.night && sceneOpen(c, run, x, env)).map((x) => x.id)];
        if (!all.length) break;
        start(fresh(all, (x) => seen.scenes.has(x)));
      }
      env.night = false;
    }
    run.dayOver = true;
  };

  while (s.ended === undefined) {
    if (days.length > c.days.length) throw new Error(`${c.id}: the days go round in circles (seed ${seed})`);
    const day = dayOf(c, s), shape = SHAPES[day.shape], people = hereOn(c, day);
    days.push(day.id);
    o.morning?.(s);
    seen.days.add(day.id);
    // Half of them keep to one branch, so that somebody gets to the top of each.
    for (let open; (open = tree.filter((x) => skillBlock(tree, s, x.id) === null)).length && rng() < 0.9;) {
      const mine = open.filter((x) => x.branch === liking);
      s = learnSkill(tree, s, pick(mine.length ? mine : open).id);
    }
    const run = newRun(beginDay(c, s));
    const env: StoryEnv = { weather: day.weather ?? 'clear', fraction: 0, mail: 0 }, brisk = rng() < 0.6;
    const start = (id: string) => { seen.scenes.add(id); openScene(c, run, env, id); talk(run, env); };
    run.dawned = true;
    const dawn = sceneAt(c, run, env, 'dawn');
    if (dawn) start(dawn.id);
    let task = hasTask(day);
    if (shape.bed) townDay(run, env);
    for (let k = 0; !run.dayOver; k++) {
      if (k > BUSY) throw new Error(`${c.id}: ${day.id} never ends (seed ${seed})`);
      // Something to do against the clock: too late now and then.
      if (run.timer && rng() < 0.25) { const { id } = run.timer; delete run.timer; start(id); continue; }
      const todo: { id: string; go: () => void }[] = [];
      for (const who of people) {
        const x = sceneWith(c, run, env, who), l = letterDue(c, run, who, rng() < 0.1);
        if (l) todo.push({ id: '', go: () => { askLetter(run, l); talk(run, env); } });
        else if (x) todo.push({ id: x.id, go: () => start(x.id) });
      }
      for (const x of c.scenes) if (x.at === 'spot' && (!x.days || x.days.includes(s.day)) && sceneAt(c, run, env, 'spot', (q) => q === x)) todo.push({ id: x.id, go: () => start(x.id) });
      if (task) todo.push({ id: '', go: () => { task = false; taskOver(run, rng() < 0.6 ? 'passed' : 'failed'); } });
      if (canCallIt(c, run, env) && (!todo.length || rng() < 0.25)) { run.dayOver = true; break; }
      if (shape.clock) { env.fraction += 0.05 + rng() * 0.1; if (shape.mail && brisk) env.mail! += 1; if (env.fraction >= 1) { run.dayOver = true; break; } }
      if (todo.length) fresh(todo, (x) => seen.scenes.has(x.id)).go();
      else if (!shape.clock) throw new Error(`${c.id}: nothing to do on ${day.id}, and no way to end it (seed ${seed})`);
    }
    if (task) taskOver(run, 'failed');
    for (let k = 0; !closing(c, run, env); k++) {
      if (k > BUSY) throw new Error(`${c.id}: the evening of ${day.id} never ends (seed ${seed})`);
      if (run.talk?.body.startsWith('scene:')) seen.scenes.add(run.talk.body.slice(6));
      talk(run, env);
    }
    for (const id of Object.keys(run.state.seen)) seen.scenes.add(id);
    s = nextMorning(c, run);
  }
  seen.endings.add(s.ended);
  const rounds = days.filter((id) => c.days.find((d) => d.id === id)!.shape === 'round').length;
  if (rounds * 2 > days.length) problems.push(`${days.join(', ')}: more than half are rounds`);
  return { state: s, days, problems };
}

/** Every combination of the big choices. When there are more than `most` a seeded sample of that many: with 900, any three choices still meet in all their ways. */
export function combinations(c: StoryContent, most = 900): Record<string, string>[] {
  const all = Object.entries(bigChoices(c)), total = all.reduce((n, [, v]) => n * v.length, 1);
  const rng = mulberry32(total);
  return Array.from({ length: Math.min(total, most) }, (_, i) => {
    let k = total <= most ? i : Math.floor(rng() * total);
    return Object.fromEntries(all.map(([id, v]) => { const x = v[k % v.length]!; k = Math.floor(k / v.length); return [id, x]; }));
  });
}

/** The text, then the bots: everything in the story is met by somebody, and every combination of big choices ends. */
export function checkStory(c: StoryContent, plays = 300): string[] {
  const bad = checkText(c);
  if (bad.length) return bad;
  const seen = newCoverage(), found = new Set<string>();
  const play = (seed: number, forced?: Record<string, string>) => {
    try { playBot(c, seed, { seen, ...(forced ? { forced } : {}) }).problems.forEach((p) => found.add(p)); } catch (err) { found.add((err as Error).message); }
  };
  for (let i = 1; i <= plays; i++) play(i);
  combinations(c).forEach((forced, i) => play(plays + i + 1, forced));
  for (const x of c.scenes) if (!seen.scenes.has(x.id)) found.add(`${x.src}: the scene ${x.id} never plays`);
  for (const x of c.days) if (!seen.days.has(x.id)) found.add(`${x.src}: the day ${x.id} never comes`);
  for (const x of c.endings) if (!seen.endings.has(x.id)) found.add(`${x.src}: the ending ${x.id} is never reached`);
  for (const x of c.scenes) {
    x.body.forEach((n, i) => n.ask?.forEach((r, k) => { if (seen.scenes.has(x.id) && !seen.replies.has(`scene:${x.id}#${i}.${k}`)) found.add(`${x.src}: in ${x.id}, "${r.text}" is never on offer`); }));
  }
  for (const l of c.letters) if (!letterChoices(newStory(c, 1), l.id).every((x) => seen.choices.has(`${l.id}:${x}`)) || !letterById(c, l.id)) found.add(`${l.src}: not every choice about the letter ${l.id} comes up`);
  return [...found];
}
