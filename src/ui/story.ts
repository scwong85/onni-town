import type { HostSession } from '../net/host';
import type { DayPlan } from '../sim/dayplan';
import type { PetKind } from '../sim/content';
import { getNpcDef, getPetDef } from '../sim/content';
import { Button } from '../sim/input';
import { courierTheme } from '../sim/round';
import {
  askedLetter, bodyOf, castOf, dayOf, endingText, fitSlot, goalNow, questionNow, forgetSkill, learnSkill, letterById, letterChoices, letterDue, letterReady, newStory, planStoryDay, pointsLeft, sceneWith, sceneOpen,
  SHAPES, levelOf, rankOf, skillKit, XP, skillTree, storyDayLength,
  type Cond, type LetterChoice, type Line, type StoryContent, type StoryState,
} from '../sim/story';
import { playStory, type StoryPlay } from '../sim/storyworld';
import type { Device } from '../input';
import { keyIs } from '../input/keymap';
import { TICK_RATE } from '../sim/constants';
import { streaming } from '../render/regions';
import { chime, pageTurn, stageSound } from './audio';
import { leave } from './feel';
import { type Hud, first, glyph, pickKeys, pressButton } from './hud';
import { icon } from './icons';
import type { QuestView } from './quests';
import { levelBar, skillScreen } from './storytree';
import css from './story.css?raw';

/**
 * Story mode on screen: the dawn, evening and ending cards, the conversation (inside the HUD's own dialogue box), the
 * story page and the choice about a letter. Fetched only when a story is opened; the rules are in sim/story.ts.
 */
export interface StoryOptions {
  content: StoryContent;
  host: HostSession;
  hud: Hud;
  /** The story as saved, if one was begun; and saving it. */
  saved: StoryState | undefined;
  keep: (s: StoryState) => void;
  /** Start a day of it. */
  begin: (plan: DayPlan, dayLength: number) => Promise<void>;
  toTitle: () => void;
}

export interface StoryMode {
  /** What the courier has in this story, the way a round hands over its Stamps. */
  round(): { courier: string; stamps: string[]; skills: string[]; snacks: string[] };
  /** The animal that comes along in this story. */
  pets(): string[];
  /** A card or the page is open: the day waits. */
  readonly open: boolean;
  togglePage(): void;
  /** Who has something to say, and the spots to visit. */
  view(): QuestView;
  /** A countdown runs, or has only just stopped: it has its own music. */
  readonly chasing: boolean;
  /** The slow moment of a last leap; and how fast time goes now (1: as ever). */
  readonly slow: boolean;
  pace(dt: number): number;
  frame(device: Device, project?: (x: number, y: number, z: number) => { x: number; y: number; behind: boolean }): void;
  /** The sun is down. */
  ended(): void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const TRUST: Record<string, string> = { '-3': 'has no time for you', '-2': 'is cross with you', '-1': 'is not sure about you', '0': 'knows you a little', '1': 'likes you', '2': 'trusts you', '3': 'would trust you with anything' };
const SIDE: Record<string, string> = { '-3': 'against you', '-2': 'against you', '-1': 'doubtful', '0': 'waiting to see', '1': 'coming round', '2': 'on your side', '3': 'right behind you' };

/** Experience that is only counted in the evening. */
const QUIET = new Set(['Things you found out', 'People you talked to', 'Places you looked at', 'Mail handed over']);
/** The skill a reply comes from, if it hangs on one. */
const bySkill = (c: Cond | undefined): string | undefined => (!c ? undefined : c.k === 'skill' ? c.id : c.k === 'all' ? c.of.map(bySkill).find(Boolean) : undefined);

export function openStory(o: StoryOptions): StoryMode {
  const { content: c, host, hud } = o;
  const tree = skillTree(c.courier), theme = courierTheme(c.courier);
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  document.body.classList.add('story-mode', 'story-calm');
  document.body.style.setProperty('--courier', theme.color);
  document.body.style.setProperty('--courier-soft', theme.soft);

  let state: StoryState = (o.saved && fitSlot(c, o.saved)) ?? newStory(c, Math.floor(Math.random() * 2 ** 31));
  let play: StoryPlay | null = null;
  let card: HTMLElement | null = null;
  let page: HTMLElement | null = null;
  let told: { facts: number; letters: number; taught: number; canEnd: boolean; animal?: string; level: number; gained: number } = { facts: 0, letters: 0, taught: 0, canEnd: false, level: 1, gained: 0 };

  const name = (id: string) => (id ? getNpcDef(id).name : '');
  const me = theme.name; // the story is about them, whoever is playing
  const words = (s: string) => esc(s.replace(/\{name\}/g, me));

  // ---- Cards ----

  const show = (id: string, html: string, extra = '') => {
    if (card) leave(card);
    card = document.createElement('div');
    card.id = id;
    card.className = `ui screen ${extra}`;
    card.innerHTML = `<div class="card wide st-card">${html}</div>`;
    document.body.appendChild(card);
    return card;
  };
  const on = (root: HTMLElement, sel: string, f: (b: HTMLElement) => void) => root.querySelectorAll<HTMLElement>(sel).forEach((b) => b.addEventListener('click', () => f(b)));

  /** Before a day: what it is, and the skills when there is something to do about them. */
  const dawn = (tab: 'day' | 'skills' = 'day') => {
    const day = dayOf(c, state), left = pointsLeft(tree, state);
    const shape = dayOf(c, state).shape;
    const root = show('story-dawn', tab === 'skills'
      ? `<div id="st-tree"></div><div class="sticky-foot st-foot">${shape === 'quiet' && Object.keys(state.skills).length ? '<span class="muted">A quiet day: you may take ranks back this morning.</span>' : ''}<button class="btn" id="st-skills-done" data-back>Done</button></div>`
      : `<p class="muted st-kind">${esc(c.title)} · day ${state.n} · ${SHAPES[day.shape].name.toLowerCase()}</p><h2>${esc(day.title)}</h2>
        ${asked(state)}${day.goal ? `<p class="st-goal">${words(day.goal)}</p>` : ''}
        <p class="muted">${SHAPES[day.shape].clock ? 'The sun moves today.' : 'No clock today.'}</p>
        ${tree.length ? levelBar(state.xp) : ''}
        <div class="sticky-foot st-foot"><button class="btn secondary" id="st-title" data-back>Back to title</button>${tree.length ? `<button class="btn secondary${left ? ' st-some' : ''}" id="st-skills">Skills${left ? ` (${left})` : ''}</button>` : ''}<button class="btn" id="st-start" data-pad-start>Start the day</button></div>
        ${state.n > 1 ? '<p class="st-again"><button class="btn tiny" id="st-again">Start this story again</button></p>' : ''}`);
    on(root, '#st-start', () => void start());
    on(root, '#st-title', o.toTitle);
    on(root, '#st-skills', () => dawn('skills'));
    on(root, '#st-skills-done', () => dawn());
    on(root, '#st-again', (b) => { if (b.dataset.sure) again(); else { b.dataset.sure = '1'; b.textContent = 'Sure? Everything so far is forgotten.'; } });
    const at = root.querySelector<HTMLElement>('#st-tree');
    if (at) skillScreen(at, { courier: c.courier, get: () => state, morning: shape, learn: (id) => { state = learnSkill(tree, state, id); }, forget: (id) => { state = forgetSkill(tree, state, id, shape); } });
  };
  /** The question, on the cards. */
  const asked = (s: StoryState) => { const q = questionNow(c, s); return q ? `<p class="st-ask"><span>${words(q.text)}</span><b>${daysTo(q)}</b></p>` : ''; };
  const again = () => { state = newStory(c, Math.floor(Math.random() * 2 ** 31)); o.keep(state); dawn(); };

  let starting = false;
  const start = async () => {
    if (starting) return;
    starting = true;
    o.keep(state); // each dawn is saved: leaving during the day plays it again from here
    const next = playStory(c, state);
    await o.begin(planStoryDay(c, state), storyDayLength(c, state));
    host.world.story = play = next;
    told = { facts: Object.keys(state.facts).length, letters: Object.keys(state.letters).length, taught: state.taught.length, canEnd: false, animal: state.animal, level: levelOf(state.xp), gained: 0 };
    document.body.classList.toggle('story-calm', !SHAPES[dayOf(c, state).shape].clock);
    if (card) leave(card);
    card = null;
    starting = false;
  };

  /** After a day: what it brought. */
  const evening = (was: StoryState, now: StoryState, gained: { n: number; why: string }[]) => {
    const learned = Object.entries(now.facts).filter(([id, f]) => f.n === was.n && c.facts[id]).map(([id]) => `<li>${words(c.facts[id]!)}</li>`).join('');
    const why = new Map<string, number>();
    for (const g of [...gained, { n: XP.day, why: 'Another day done' }]) why.set(g.why, (why.get(g.why) ?? 0) + g.n);
    const up = levelOf(now.xp) - levelOf(was.xp), left = pointsLeft(tree, now), taught = now.taught.filter((id) => !was.taught.includes(id)).map((id) => tree.find((x) => x.id === id)!.name);
    const bag = Object.entries(now.letters).filter(([, l]) => l.at === 'bag').map(([id]) => letterById(c, id)!.name);
    const root = show('story-evening', `<p class="muted st-kind">Evening of day ${was.n}</p><h2>${esc(dayOf(c, was).title)}</h2>
      ${learned ? `<h3>What you learned</h3><ul class="st-facts">${learned}</ul>` : '<p>A calm day. Nothing new in your notes.</p>'}
      ${tree.length ? `<h3>${up ? `⭐ Level ${levelOf(now.xp)}!` : 'Experience'}</h3><ul class="st-gains">${[...why].map(([w, n]) => `<li><span>${words(w)}</span><b>+${n}</b></li>`).join('')}</ul>${levelBar(now.xp)}${left ? `<p>🧭 ${left} skill point${left === 1 ? '' : 's'} to spend.</p>` : ''}` : ''}
      ${taught.map((x) => `<p>🎓 You were shown: <b>${esc(x)}</b>.</p>`).join('')}
      ${bag.map((x) => `<p>✉️ Still in your bag: <b>${esc(x)}</b>.</p>`).join('')}
      <div class="sticky-foot st-foot"><button class="btn" id="st-next" data-pad-start>${now.ended ? 'And so…' : 'Sleep on it'}</button></div>`);
    on(root, '#st-next', () => (state.ended ? ending() : dawn()));
  };
  const ending = () => {
    const e = c.endings.find((x) => x.id === state.ended)!;
    const root = show('story-ending', `<p class="muted st-kind">${esc(c.title)}</p><h2>${esc(e.title)}</h2>${endingText(e, state).map((x) => `<p class="st-goal">${words(x)}</p>`).join('')}
      ${e.more ? '<p class="muted st-kind">Your story is kept. It goes on from here when the next part is ready.</p>' : ''}
      <div class="sticky-foot st-foot"><button class="btn secondary" id="st-replay">Play it again</button><button class="btn" id="st-title" data-back data-pad-start>Back to title</button></div>`);
    root.dataset.ending = e.id;
    on(root, '#st-replay', (b) => { if (!e.more || b.dataset.sure) again(); else { b.dataset.sure = '1'; b.textContent = 'Sure? This one is forgotten.'; } });
    on(root, '#st-title', o.toTitle);
  };

  // ---- The conversation, in the HUD's dialogue box ----

  const replyHtml = (i: number, key: string, text: string, skill?: string) => { const d = tree.find((x) => x.id === skill); return `<div class="reply${d ? ' st-by' : ''}" data-reply="${i}">${key ? `<b class="key">${key}</b> ` : ''}${d ? `<i class="st-tag">${d.icon} ${esc(d.name)}</i> ` : ''}${text}</div>`; };
  const CHOICE: Record<LetterChoice, (to: string, from: string) => string> = {
    deliver: (to) => `Hand it to ${to}`, return: (_, from) => `Take it back to ${from}`, open: () => (play && rankOf(play.run.state, 'eyes') > 1 ? 'Read it against the light' : 'Open it and read it'), hold: () => 'Keep it for now',
  };
  const hidden = (l: Line) => (l.hides && play && rankOf(play.run.state, 'ear') ? ' <i class="st-tag">👂 That isn\'t all of it.</i>' : '');
  hud.story = (device: Device) => {
    const run = play?.run, t = run?.talk;
    if (!run || !t) return null;
    if (run.film && !t.replies && !askedLetter(run)) return { html: '', next: true }; // a tap reads on
    const keys = pickKeys(device), asked = askedLetter(run);
    if (asked) {
      const l = letterById(c, asked)!, first = (id: string) => esc(name(id));
      const { opened, peeked } = run.state.letters[asked]!;
      const all = letterChoices(run.state, asked);
      const replies = all.map((x, i) => (i < 3 ? replyHtml(i, keys[i]!, words(l.say?.[x] ?? CHOICE[x](first(l.to), first(l.from)))) : replyHtml(3, device === 'touch' ? '' : glyph(device, 'drop'), words(l.say?.[x] ?? CHOICE[x]('', ''))))).join('');
      return { next: false, html: `<div class="st-letter"><div class="name">✉️ ${esc(l.name)} <span class="muted">${l.cover ? words(l.cover) : `from ${first(l.from)} to ${first(l.to)}`}</span></div>
        <div class="text">${peeked ? 'You read it against the light. The seal is whole. What now?' : opened ? 'The seal is broken. What now?' : 'It is sealed. What will you do with it?'}</div><div class="replies st-two">${replies}</div></div>` };
    }
    const line = t.line ?? { who: '', text: '' };
    const who = line.who === 'you' ? `<div class="name">${esc(me)} <span class="muted">you</span></div>` : line.who ? `<div class="name">${esc(name(line.who))} <span class="muted">${esc(getNpcDef(line.who).title)}</span>${hidden(line)}</div>` : '';
    const ask = t.replies ? bodyOf(c, t.body)[t.node]!.ask! : [];
    const replies = t.replies ? `<div class="replies">${t.replies.map((k, i) => replyHtml(i, keys[i]!, words(ask[k]!.text), bySkill(ask[k]!.if))).join('')}</div>` : '';
    return { next: !t.replies, html: `${who}${t.you ? `<div class="you">“${words(t.you)}”</div>` : ''}<div class="text${line.who ? '' : ' st-told'}">${words(line.text)}</div>${replies}${t.replies ? '' : `<div class="next">${glyph(device, 'interact')} next</div>`}` };
  };

  // ---- The story page ----

  const pageHtml = (): string => {
    const run = play!.run, s = run.state, day = dayOf(c, s), end = play!.canCallIt(host.world), goal = goalNow(c, s, play!.env(host.world));
    const facts = Object.entries(s.facts).filter(([id]) => c.facts[id]).reverse().map(([id, f]) => `<li>${words(c.facts[id]!)}${f.from ? ` <span class="muted">${esc(name(f.from))}, day ${f.n}</span>` : ''}</li>`).join('');
    const met = castOf(c).filter((id) => s.trust[id] !== undefined || c.scenes.some((x) => x.npc === id && x.id in s.seen));
    const people = met.map((id) => `<li><b>${esc(name(id))}</b> ${TRUST[String(s.trust[id] ?? 0)]}.</li>`).join('') + Object.entries(c.sides).filter(([id]) => s.sides[id] !== undefined).map(([id, x]) => `<li><b>${esc(x)}</b>: ${SIDE[String(s.sides[id])]}.</li>`).join('');
    const clocks = Object.entries(c.clocks).filter(([id]) => s.clocks[id]).map(([id, x]) => `<li><b>${esc(x.name)}</b> ${'●'.repeat(s.clocks[id]!)}${'○'.repeat(x.size - s.clocks[id]!)}</li>`).join('');
    const letters = Object.entries(s.letters).filter(([, l]) => l.at === 'bag').map(([id, l]) => { const d = letterById(c, id)!; return `<li>✉️ <b>${esc(d.name)}</b>${letterReady(d, s) ? ` for ${esc(name(d.to))}` : ''} <span class="muted">${l.opened ? 'opened' : l.peeked ? 'read against the light' : 'sealed'}${l.held ? ', put off once' : ''}</span></li>`; }).join('');
    const mine = tree.filter((x) => rankOf(s, x.id)).map((x) => `<li>${x.icon} <b>${esc(x.name)}</b>${x.ranks.length > 1 ? ` <span class="muted">rank ${rankOf(s, x.id)}</span>` : ''}</li>`).join('');
    const left = pointsLeft(tree, s), part = (title: string, list: string, none = '') => (list || none ? `<section><h3>${title}</h3>${list ? `<ul class="st-facts">${list}</ul>` : `<p class="muted">${none}</p>`}</section>` : '');
    return `<div class="card wide st-card st-page"><p class="muted st-kind">${esc(c.title)} · day ${s.n}</p><h2>${esc(day.title)}</h2>${asked(s)}${goal ? `<p class="st-goal">${words(goal)}</p>` : ''}${tree.length ? levelBar(s.xp) : ''}
      <div class="st-cols">${part('What I know', facts, 'Nothing yet. Talk to people: look for <b class="qmark">!</b>')}${part('People', people + clocks)}${part('With you', s.animal ? `<li>🐾 <b>${esc(getPetDef(s.animal as PetKind).name)}</b></li>` : '')}${part('In my bag', letters)}${part('Skills', mine, 'None yet.')}</div>
      <div class="sticky-foot st-foot"><button class="btn secondary" id="st-quit">Back to title</button>${tree.length ? `<button class="btn secondary${left ? ' st-some' : ''}" id="st-skills">Skills${left ? ` (${left})` : ''}</button>` : ''}<button class="btn${end ? ' secondary' : ''}" id="st-close" data-back${end ? '' : ' data-pad-start'}>Close</button>${end ? '<button class="btn" id="st-end" data-pad-start>Call it a day</button>' : ''}</div></div>`;
  };
  const closePage = () => { if (page) leave(page); page = null; };
  const togglePage = () => {
    if (page) { closePage(); return; }
    if (!play || card || play.run.talk || host.world.state.players[0]?.scene || host.world.state.day.phase !== 'playing') return;
    pageTurn();
    page = document.createElement('div');
    page.id = 'story-page';
    page.className = 'ui screen';
    document.body.appendChild(page);
    page.addEventListener('click', (e) => { if (e.target === page) closePage(); });
    fillPage();
  };
  const fillPage = () => {
    if (!page || !play) return;
    page.innerHTML = pageHtml();
    on(page, '#st-close', closePage);
    on(page, '#st-end', () => { closePage(); pressButton(Button.CALL_IT); });
    on(page, '#st-quit', (b) => { if (b.dataset.sure) o.toTitle(); else { b.dataset.sure = '1'; b.textContent = 'Sure? Today starts again.'; } });
    on(page, '#st-skills', () => {
      if (!page || !play) return;
      page.innerHTML = '<div class="card wide st-card st-page"><div id="st-tree"></div><div class="sticky-foot st-foot"><button class="btn" id="st-skills-done" data-back>Done</button></div></div>';
      const now = play;
      skillScreen(page.querySelector('#st-tree')!, { courier: c.courier, get: () => now.run.state, learn: (id) => now.learn(host.world, id), forget: () => {} });
      on(page, '#st-skills-done', fillPage);
    });
  };
  const button = document.createElement('button');
  button.id = 'story-btn';
  button.className = 'ui btn tiny';
  button.title = 'Story (Tab)';
  button.innerHTML = icon('book');
  button.style.display = 'none';
  document.body.appendChild(button);
  button.addEventListener('click', togglePage);
  // Play test: a finished day looked like a finished story. This stays up until the day is over.
  const done = document.createElement('button');
  done.id = 'story-done';
  done.className = 'ui btn';
  done.style.display = 'none';
  document.body.appendChild(done);
  done.addEventListener('click', togglePage);
  // What to do now, always in view between conversations.
  const goalChip = document.createElement('div');
  goalChip.id = 'story-goal';
  goalChip.style.display = 'none';
  const notes = document.createElement('div');
  notes.id = 'story-notes';
  notes.className = 'ui';
  notes.append(goalChip);
  document.body.appendChild(notes);
  // A cut scene: bars above and below, the words on the lower one, a title, a way past it, and black.
  const film = document.createElement('div');
  film.id = 'story-film';
  film.innerHTML = '<i class="bar top"></i><i class="bar low"></i><div class="black"></div><div class="title"></div><div class="said"></div><button class="ui btn tiny" id="story-skip"></button>';
  document.body.appendChild(film);
  const filmPart = (sel: string) => film.querySelector<HTMLElement>(sel)!;
  const [filmBlack, filmTitle, filmSaid, skip] = ['.black', '.title', '.said', '#story-skip'].map(filmPart) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  skip.addEventListener('click', (e) => { e.stopPropagation(); pressButton(Button.DROP); });
  let heard = 0, builtBy = 0; // (the picture waits for the place to be built, 6 s at most)
  // Something to do before it is too late.
  const timer = document.createElement('div');
  timer.id = 'story-timer';
  timer.className = 'ui';
  timer.style.display = 'none';
  document.body.appendChild(timer);
  // The question of the story, under what to do now: said once in a talk, it was missed (play test).
  const asking = document.createElement('div');
  asking.id = 'story-question';
  goalChip.after(asking);
  let chased = -1e9, speed = 1;
  const leaping = () => Boolean(play && !card && play.leaping(host.world));
  const daysTo = (q: { left: number; when: string }) => (q.left > 1 ? `${q.left} days left` : q.left ? '1 day left' : `Today, by ${esc(q.when)}`);
  const put = (el: HTMLElement, html: string) => { if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; } };
  window.addEventListener('keydown', (e) => {
    if (!keyIs(e.code, 'quests') || (e.target as HTMLElement)?.tagName === 'INPUT') return;
    e.preventDefault();
    togglePage();
  });

  if (state.ended) ending();
  else dawn();

  return {
    pets: () => { const a = (play?.run.state ?? state).animal; return a ? [a] : []; },
    round: () => ({ courier: c.courier, ...skillKit(tree, state), snacks: [] }),
    get open() { return Boolean(card || page); },
    togglePage,
    get chasing() { return Boolean(play) && !card && performance.now() - chased < 3500; },
    get slow() { return speed < 0.8; },
    pace(dt) {
      const to = leaping() && !document.body.classList.contains('reduce-motion') ? 0.4 : 1;
      speed += (to - speed) * Math.min(1, dt * (to < 1 ? 14 : 9));
      return speed > 0.985 ? 1 : speed;
    },
    view() {
      const marks: QuestView['marks'] = new Map(), spots: QuestView['spots'] = [];
      const w = host.world;
      if (play && w.story === play && w.state.day.phase === 'playing' && !play.run.dayOver) {
        const env = play.env(w);
        for (const id of castOf(c)) {
          if (letterDue(c, play.run, id, false)) marks.set(id, '?');
          else if (sceneWith(c, play.run, env, id)) marks.set(id, '!');
        }
        for (const x of c.scenes) if (x.at === 'spot' && x.spot && sceneOpen(c, play.run, x, env)) spots.push({ key: `story:${x.id}`, item: x.look ?? 'flower', pos: x.spot });
      }
      return { marks, spots, story: new Set() };
    },
    frame(device, project) {
      const on_ = Boolean(play) && !card && host.world.state.day.phase === 'playing';
      if ((button.style.display !== 'none') !== on_) button.style.display = on_ ? 'flex' : 'none';
      // Any conversation, the thank-you after a delivery too (play test: the label below lay over it).
      const talking = on_ && Boolean(play?.run.talk || host.world.state.players[0]?.scene);
      document.body.classList.toggle('story-talk', talking);
      const run = on_ ? play?.run : undefined, stage = on_ ? host.world.state.plan.story?.stage : undefined, t = run?.talk;
      const rolling = Boolean(stage?.film && t), captions = rolling && !t!.replies;
      document.body.classList.toggle('story-film', rolling);
      film.classList.toggle('on', rolling);
      if (!rolling) builtBy = 0; else if (!builtBy) builtBy = performance.now() + 6000;
      filmBlack.classList.toggle('on', Boolean(stage?.black) || (rolling && streaming.busy && performance.now() < builtBy));
      const line = captions ? t!.line : null, who = line?.who;
      put(filmTitle, line?.beat?.title ? words(line.text) : '');
      put(filmSaid, line?.text && !line.beat ? `${who ? `<b>${esc(who === 'you' ? me : name(who))}</b> ` : ''}${hidden(line)}<span class="${who ? '' : 'told'}">${words(line.text)}</span>` : '');
      if (captions) put(skip, device === 'touch' ? 'Skip ▸▸' : `${glyph(device, 'drop')} skip`);
      skip.style.display = captions ? '' : 'none';
      if (stage?.sound && stage.sound.n !== heard) { heard = stage.sound.n; stageSound(stage.sound.id); }
      const left = run?.timer && !talking ? run.timer : undefined;
      if (left) chased = performance.now();
      document.body.classList.toggle('story-leap', speed < 0.8);
      timer.style.display = left ? '' : 'none';
      document.body.classList.toggle('story-run', Boolean(left)); // one thing to look at while it runs
      if (left) {
        const s = Math.ceil(left.left / TICK_RATE);
        // Where to: the way there turns with the camera, and the metres run down (play test: the gull was never found).
        const at = host.world.state.players[0]!.pos, env = play!.env(host.world);
        const goals = c.scenes.filter((x) => x.at === 'spot' && x.look === 'beacon' && x.spot && sceneOpen(c, run!, x, env)).map((x) => ({ p: x.spot!, d: Math.hypot(x.spot![0] - at.x, x.spot![2] - at.z) })).sort((a, b) => a.d - b.d);
        const to = goals[0];
        put(timer, `<b>${s}</b><span>${words(left.text)}</span>${to ? '<em><u>➤</u> <q></q></em>' : ''}<i></i>`);
        (timer.lastElementChild as HTMLElement).style.width = `${Math.round((left.left / left.total) * 200) / 2}%`;
        if (to && project) {
          const me = project(at.x, at.y, at.z), there = project(to.p[0], to.p[1] + 1, to.p[2]), flip = there.behind ? -1 : 1;
          const turn = Math.atan2((there.y - me.y) * flip, (there.x - me.x) * flip);
          timer.querySelector('u')!.style.transform = `rotate(${turn.toFixed(2)}rad)`;
          const m = `${Math.round(to.d)} m`, q = timer.querySelector('q')!;
          if (q.textContent !== m) q.textContent = m;
        }
        timer.classList.toggle('soon', s <= 10);
      }
      const over = on_ && !page && !talking && !play!.run.dayOver && play!.canCallIt(host.world);
      if ((done.style.display !== 'none') !== over) done.style.display = over ? '' : 'none';
      if (over) {
        const text = `Day ${play!.run.state.n} can end here. ${device === 'touch' ? 'Tap' : `Press ${first('quests', device)}`} to go on`;
        if (done.dataset.text !== text) { done.dataset.text = text; done.innerHTML = text; }
      }
      const goal = on_ && !page && !talking && !play!.run.dayOver ? goalNow(c, play!.run.state, play!.env(host.world)) : undefined;
      if ((goalChip.style.display !== 'none') !== Boolean(goal)) goalChip.style.display = goal ? '' : 'none';
      if (goal && goalChip.dataset.text !== goal) { goalChip.dataset.text = goal; goalChip.innerHTML = words(goal); }
      const q = goal ? questionNow(c, play!.run.state, play!.env(host.world)) : undefined;
      asking.style.display = q ? '' : 'none';
      put(asking, q ? `<span>${words(q.text)}</span><b>${daysTo(q)}</b>` : '');
      if (!on_ || !play || play.run.talk) return;
      // Between conversations: what went into the notes and the bag, and when there is nothing left to do.
      const s = play.run.state, facts = Object.keys(s.facts), letters = Object.keys(s.letters);
      const news = facts.slice(told.facts).filter((id) => c.facts[id]).map((id) => `📖 ${words(c.facts[id]!)}`);
      news.push(...letters.slice(told.letters).map((id) => `✉️ <b>${esc(letterById(c, id)!.name)}</b> is in your bag.`));
      for (const id of s.taught.slice(told.taught)) if (rankOf(s, id)) { const d = tree.find((x) => x.id === id)!; news.push(`🎓 You know the <b>${esc(d.name)}</b> now${id === 'hook' ? `: press <b>${first('hook', device)}</b>` : ''}. <span class="muted">${esc(d.ranks[0]!.text)}</span>`); }
      if (s.animal !== told.animal) news.push(s.animal ? `🐾 <b>${esc(getPetDef(s.animal as PetKind).name)}</b> comes along with you.` : `🐾 <b>${esc(getPetDef(told.animal as PetKind).name)}</b> goes its own way.`);
      // Something done well has a name; the rest is counted up in the evening.
      for (const g of play.run.gained.slice(told.gained)) if (!QUIET.has(g.why)) news.unshift(`✨ <b>+${g.n}</b> ${words(g.why)}`);
      const level = levelOf(s.xp);
      if (level > told.level) { news.unshift(`⭐ <b>Level ${level}!</b> A skill point: ${device === 'touch' ? 'open the book' : `press ${first('quests', device)}`}, then Skills.`); chime(); }
      button.classList.toggle('points', pointsLeft(tree, s) > 0);
      for (const n of news) hud.toast(n, 3600);
      const canEnd = !play.run.dayOver && play.canCallIt(host.world);
      if (canEnd !== told.canEnd) button.classList.toggle('ready', canEnd);
      told = { facts: facts.length, letters: letters.length, taught: s.taught.length, canEnd, animal: s.animal, level, gained: play.run.gained.length };
    },
    ended() {
      if (!play) return;
      closePage();
      const was = state;
      const gained = play.run.gained;
      state = play.morning();
      play = null;
      o.keep(state);
      evening(was, state, gained);
    },
  };
}
