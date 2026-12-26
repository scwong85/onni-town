import { postcard } from './postcard';
import type { HostSession } from '../net/host';
import type { DayPlan } from '../sim/dayplan';
import type { PetKind } from '../sim/content';
import { getNpcDef, getParcelDef, getPetDef } from '../sim/content';
import { Button } from '../sim/input';
import { courierTheme } from '../sim/round';
import {
  lessonWith, treeOf, triesNow, withItem, askedLetter, askedShow, showChoices, kitOf, bodyOf, deedsNow, matters, notesOf, trailBefore, trailNow, weighs, type TrailStep, castOf, dayOf, endingCard, endingText, fitSlot, openings, beginDay, mailOf, goalNow, questionNow, forgetSkill, learnSkill, letterById, letterChoices, letterDue, letterReady, newStory, planStoryDay, pointsLeft, sceneWith, sceneOpen,
  SHAPES, levelOf, rankOf, XP,  storyDayLength,
  type Cond, type LetterChoice, type Line, type StoryContent, type StoryState,
} from '../sim/story';
import { playStory, type StoryPlay } from '../sim/storyworld';
import type { Device } from '../input';
import type { Look } from '../sim/content';
import { keyIs } from '../input/keymap';
import { TICK_RATE } from '../sim/constants';
import { streaming } from '../render/regions';
import { pickupBlip, chime, findChime, pageTurn, stageSound } from './audio';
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
import { openPlace } from './indoors';
import { answerHtml, bagHtml, nameThing, openHouse } from './town';
import { openGarden, openWork, type Sheet } from './townwork';
import { bookHtml, coins, forecastHtml, openBus, createExhibit, dateOf, entry, lessonCard, questCard, questsHtml, gotText, morningHtml, openFight, openPerson, peopleHtml, skillsHtml, tallyHtml, type Leaf } from './living';
import { createViewer, type Viewer } from '../render/lifemodels';
import { areaAt, bitesLeft, bookOf, carryOver, claim, fishBy, foundOn, heartsOf, hintsNow, levelIn } from '../sim/living';
import { townNow } from '../sim/world';
import { level as baseLevel } from '../sim/level';
import { dishOf, INVITE, thingOf, type LifePlan } from '../sim/town';
export interface StoryOptions {
  content: StoryContent;
  host: HostSession;
  hud: Hud;
  /** The story as saved, if one was begun; and saving it. */
  saved: StoryState | undefined;
  /** The week in town, if it was played: the things of your room come with you into the life without an end. */
  week?: StoryState | undefined;
  keep: (s: StoryState) => void;
  /** Whoever is playing, for a story you live as yourself: your name, and what you wear. */
  you: { name: string; look: Look };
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
  /** Town life: in your room, which covers the town. */
  readonly indoors: boolean;
  /** Town life: the Hook can go into the water here, or is in it (touch shows its button). */
  readonly atWater: boolean;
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
  const tree = treeOf(c), theme = courierTheme(c.courier);
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  document.body.classList.add('story-mode', 'story-calm');
  document.body.classList.toggle('town-life', Boolean(c.life));
  document.body.style.setProperty('--courier', theme.color);
  document.body.style.setProperty('--courier-soft', theme.soft);

  const fresh = (): StoryState => { const s = newStory(c, Math.floor(Math.random() * 2 ** 31)); if (c.life?.living && s.life && o.week?.life) carryOver(c.life, s.life, o.week.life); return s; };
  let state: StoryState = (o.saved && fitSlot(c, o.saved)) ?? fresh();
  let play: StoryPlay | null = null;
  let card: HTMLElement | null = null;
  let page: HTMLElement | null = null;
  let house: { close: () => void } | null = null; // town life: indoors
  let sheet: Sheet | null = null; // ...or at the pots, or at somebody's work
  const life = c.life, plan = c.life?.living ? c.life : undefined; // (without an end)
  let seen: Device = 'keyboard';
  let told: { steps: string[]; deeds: string[]; letters: number; taught: number; canEnd: boolean; animal?: string; level: number; gained: number; had: number; dishes: number; hearts?: Record<string, number>; got?: number; book?: Set<string> } = { steps: [], deeds: [], letters: 0, taught: 0, canEnd: false, level: 1, gained: 0, had: 0, dishes: 0 };

  const name = (id: string) => (id ? getNpcDef(id).name : '');
  const me = life ? o.you.name : theme.name; // the story is about them, whoever is playing
  const words = (s: string) => esc(s.replace(/\{name\}/g, me)).replace(/\*([^*]+)\*/g, '<em>$1</em>'); // *so* is said with weight

  /** The steps to the answer that are found, and what was done and came of it, one key for each line. */
  const foundIn = (s: StoryState): TrailStep[] => [...trailBefore(c, s).flatMap((q) => q.steps), ...trailNow(c, s)].filter((x) => x.told);
  const deedLines = (s: StoryState) => deedsNow(c, s).flatMap((d) => [{ key: d.text, text: d.text, so: '' }, ...d.so.map((so) => ({ key: `${d.text}|${so}`, text: d.text, so }))]);
  const trailHtml = (steps: TrailStep[]) => steps.map((x) => `<li class="${x.told ? 'ok' : x.missed ? 'gone' : 'open'}"><b>${words(x.ask)}</b> ${x.told ? words(x.told) : x.missed ? 'You never found that out.' : 'Still to find out.'}</li>`).join('');
  const deedHtml = (list: { text: string; so: string[] }[]) => list.map((d) => `<li>${words(d.text)}${d.so.map((x) => `<span class="st-so">${words(x)}</span>`).join('')}</li>`).join('');
  const part = (title: string, list: string, kind = 'st-facts') => (list ? `<section><h3>${title}</h3><ul class="${kind}">${list}</ul></section>` : '');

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
  const dawn = (tab: 'day' | 'skills' | 'post' = 'day') => {
    if (plan) beginDay(c, state);
    const day = dayOf(c, state), left = pointsLeft(tree, state);
    const shape = dayOf(c, state).shape;
    const news = openings(c, state), came = life ? state.life?.answers.find((a) => a.n === state.n) : undefined;
    const root = show('story-dawn', tab === 'post' && life && came
      ? `<h2>From ${esc(name(came.from))}</h2>${answerHtml(life, came, name, me)}<div class="sticky-foot st-foot"><button class="btn" id="st-skills-done" data-back data-pad-start>Put it away</button></div>`
      : tab === 'skills'
      ? `<div id="st-tree"></div><div class="sticky-foot st-foot">${shape === 'quiet' && Object.keys(state.skills).length ? '<span class="muted">A quiet day: you may take ranks back this morning.</span>' : ''}<button class="btn" id="st-skills-done" data-back>Done</button></div>`
      : `<p class="muted st-kind">${plan ? dateOf(state.n) : `${esc(c.title)} · day ${state.n}`}${life ? '' : ` · ${SHAPES[day.shape].name.toLowerCase()}`}</p><h2>${esc(day.title)}</h2>
        ${day.recap ? `<p class="st-recap">${words(day.recap)}</p>` : ''}${plan ? morningHtml(plan, state, mailOf(c, state), name) : ''}${asked(state)}${day.goal && !plan ? `<p class="st-goal">${words(day.goal)}</p>` : ''}
        ${news.map((x) => `<div class="tw-new" data-new="${x.id}"><i>${x.icon}</i><p><small>New today</small><b>${words(x.name)}</b><span>${words(x.text)}</span><span class="muted">${howTo(x.how)}</span></p></div>`).join('')}
        ${came ? `<p><button class="btn small secondary" id="st-post">✉️ There is a letter for you from ${esc(name(came.from))}</button></p>` : ''}
        <p class="muted">${life ? 'The sun moves, and at dusk it waits for you. Your day ends when you go to bed.' : SHAPES[day.shape].clock ? 'The sun moves today.' : 'No clock today.'}</p>
        ${tree.length && !plan ? levelBar(state.xp) : ''}
        <div class="sticky-foot st-foot"><button class="btn secondary" id="st-title" data-back>Back to title</button>${tree.length ? `<button class="btn secondary${left ? ' st-some' : ''}" id="st-skills">Skills${left ? ` (${left})` : ''}</button>` : ''}<button class="btn" id="st-start" data-pad-start>Start the day</button></div>
        ${state.n > 1 ? '<p class="st-again"><button class="btn tiny" id="st-again">Start this story again</button></p>' : ''}`);
    on(root, '#st-start', () => void start());
    on(root, '#st-title', o.toTitle);
    on(root, '#st-post', () => { pageTurn(); dawn('post'); });
    on(root, '#st-skills', () => dawn('skills'));
    on(root, '#st-skills-done', () => dawn());
    on(root, '#st-again', (b) => { if (b.dataset.sure) again(); else { b.dataset.sure = '1'; b.textContent = 'Sure? Everything so far is forgotten.'; } });
    const at = root.querySelector<HTMLElement>('#st-tree');
    if (at) skillScreen(at, { courier: plan ? 'life' : c.courier, plain: Boolean(plan), get: () => state, morning: shape, learn: (id) => { state = learnSkill(tree, state, id); }, forget: (id) => { state = forgetSkill(tree, state, id, shape); } });
  };
  /** The question, on the cards. */
  const asked = (s: StoryState) => { const q = questionNow(c, s); return q ? `<p class="st-ask"><span>${words(q.text)}</span><b>${daysTo(q)}</b>${q.count ? `<b class="st-count">${words(q.count)}</b>` : ''}</p>` : ''; };
  const again = () => { state = fresh(); o.keep(state); dawn(); };

  let starting = false;
  const start = async () => {
    if (starting) return;
    starting = true;
    o.keep(state); // each dawn is saved: leaving during the day plays it again from here
    const next = playStory(c, state);
    await o.begin(planStoryDay(c, state), storyDayLength(c, state));
    host.world.story = play = next;
    told = { ...(plan ? { hearts: Object.fromEntries(Object.keys(state.life!.living!.hearts).map((id) => [id, heartsOf(state.life!, id)])), got: 0, book: new Set(Object.keys(state.life!.living!.book)) } : {}), steps: foundIn(state).map((x) => x.ask), deeds: deedLines(state).map((x) => x.key), letters: Object.keys(state.letters).length, taught: state.taught.length, canEnd: false, animal: state.animal, level: levelOf(state.xp), gained: 0, had: state.life?.had.length ?? 0, dishes: state.life?.dishes.length ?? 0 };
    document.body.classList.toggle('story-calm', !SHAPES[dayOf(c, state).shape].clock);
    if (card) leave(card);
    card = null;
    starting = false;
  };

  /** After a day: what it brought. */
  const evening = (was: StoryState, now: StoryState, gained: { n: number; why: string }[]) => {
    // Only what the story hangs on: the rest stays in the notes (play test: nobody could tell what mattered).
    const before = new Set(foundIn(was).map((x) => x.ask)), steps = trailNow(c, now), fresh = foundIn(now).filter((x) => !before.has(x.ask)), open = steps.find((x) => !x.told && !x.missed);
    const old = new Set(deedLines(was).map((x) => x.key)), deeds = deedsNow(c, now).map((d) => ({ text: d.text, so: d.so.filter((x) => !old.has(`${d.text}|${x}`)) })).filter((d) => !old.has(d.text) || d.so.length);
    const why = new Map<string, number>();
    for (const g of [...gained, { n: XP.day, why: 'Another day done' }]) why.set(g.why, (why.get(g.why) ?? 0) + g.n);
    const up = levelOf(now.xp) - levelOf(was.xp), left = pointsLeft(tree, now), taught = now.taught.filter((id) => !was.taught.includes(id)).map((id) => tree.find((x) => x.id === id)!.name);
    const bag = Object.entries(now.letters).filter(([, l]) => l.at === 'bag').map(([id]) => letterById(c, id)!.name);
    if (plan) {
      const root = show('story-evening', `<p class="muted st-kind">Evening · ${dateOf(was.n)}</p><h2>${esc(dayOf(c, was).title)}</h2>${tallyHtml(plan, was, now, name)}
        ${left ? `<p>📮 ${left} point${left === 1 ? '' : 's'} to spend on how you carry the post.</p>` : ''}
        <div class="sticky-foot st-foot"><button class="btn" id="st-next" data-pad-start>Good morning</button></div>`);
      on(root, '#st-next', () => dawn());
      return;
    }
    const root = show('story-evening', `<p class="muted st-kind">Evening of day ${was.n}</p><h2>${esc(dayOf(c, was).title)}</h2>
      ${part(fresh.length ? 'You found out' : open ? 'Still the question' : '', trailHtml([...fresh, ...(open ? [open] : [])]), 'st-trail')}
      ${part('What you did, and what came of it', deedHtml(deeds), 'st-deeds')}${fresh.length || open || deeds.length ? '' : life ? '<p>You sleep with the window open a hand\'s width.</p>' : '<p>A calm day.</p>'}
      ${tree.length ? `<h3>${up ? `⭐ Level ${levelOf(now.xp)}!` : 'Experience'}</h3><ul class="st-gains">${[...why].map(([w, n]) => `<li><span>${words(w)}</span><b>+${n}</b></li>`).join('')}</ul>${levelBar(now.xp)}${left ? `<p>🧭 ${left} skill point${left === 1 ? '' : 's'} to spend.</p>` : ''}` : ''}
      ${taught.map((x) => `<p>🎓 You were shown: <b>${esc(x)}</b>.</p>`).join('')}
      ${bag.map((x) => `<p>✉️ Still in your bag: <b>${esc(x)}</b>.</p>`).join('')}
      <div class="sticky-foot st-foot"><button class="btn" id="st-next" data-pad-start>${now.ended ? 'And so…' : life ? 'Good morning' : 'Sleep on it'}</button></div>`);
    on(root, '#st-next', () => (state.ended ? ending() : dawn()));
  };
  const ending = () => {
    const e = c.endings.find((x) => x.id === state.ended)!;
    const root = show('story-ending', `<p class="muted st-kind">${esc(c.title)}</p><h2>${esc(e.title)}</h2>${e.card ? postcard(new Set(endingCard(e, state))) : ''}${endingText(e, state).map((x) => `<p class="st-goal">${words(x)}</p>`).join('')}
      ${part('What you did, and what came of it', deedHtml(deedsNow(c, state)), 'st-deeds')}
      ${e.more ? '<p class="muted st-kind">Your story is kept. It goes on from here when the next part is ready.</p>' : ''}
      <div class="sticky-foot st-foot"><button class="btn secondary" id="st-replay">Play it again</button><button class="btn" id="st-title" data-back data-pad-start>Back to title</button></div>`);
    root.dataset.ending = e.id;
    on(root, '#st-replay', (b) => { if (!e.more || b.dataset.sure) again(); else { b.dataset.sure = '1'; b.textContent = 'Sure? This one is forgotten.'; } });
    on(root, '#st-title', o.toTitle);
  };

  // ---- The conversation, in the HUD's dialogue box ----

  const replyHtml = (i: number, key: string, text: string, skill?: string) => { const d = tree.find((x) => x.id === skill); return `<div class="reply${d ? ' st-by' : ''}" data-reply="${i}">${key ? `<b class="key">${key}</b> ` : ''}${d ? `<i class="st-tag">${d.icon} ${esc(d.name)}</i> ` : ''}${text}</div>`; };
  const weight = () => (play && weighs(c, play.run) ? '<div class="st-weigh">📌 What you choose here will be remembered</div>' : '');
  const CHOICE: Record<LetterChoice, (to: string, from: string) => string> = {
    deliver: (to) => `Hand it to ${to}`, return: (_, from) => `Take it back to ${from}`, open: () => (play && rankOf(play.run.state, 'eyes') > 1 ? 'Read it against the light' : 'Open it and read it'), hold: () => 'Keep it for now',
  };
  const hidden = (l: Line) => (l.hides && play && rankOf(play.run.state, 'ear') ? ' <i class="st-tag">👂 That isn\'t all of it.</i>' : '');
  hud.story = (device: Device) => {
    const run = play?.run, t = run?.talk;
    if (!run || !t) return null;
    const giver = askedShow(run);
    if (life && giver && !plan) {
      const keys = pickKeys(device), all = showChoices(c, run, play!.env(host.world));
      const replies = all.map((id, i) => { const x = id ? nameThing(life, id) : null; return replyHtml(i, keys[i]!, x ? `${x.icon} ${esc(x.name)}` : 'Something else…'); }).join('') + replyHtml(3, device === 'touch' ? '' : glyph(device, 'drop'), 'Only a chat');
      return { next: false, html: `<div class="name">${esc(name(giver))} <span class="muted">${esc(getNpcDef(giver).title)}</span></div><div class="text st-told">You open your bag. <span class="muted">To show is not to give: you are asked first.</span></div><div class="replies st-two">${replies}</div>` };
    }
    if (run.film && !t.replies && !askedLetter(run)) return { html: '', next: true }; // a tap reads on
    const keys = pickKeys(device), asked = askedLetter(run);
    if (asked) {
      const l = letterById(c, asked)!, first = (id: string) => esc(name(id));
      const { opened, peeked } = run.state.letters[asked]!;
      const all = letterChoices(run.state, asked);
      const replies = all.map((x, i) => (i < 3 ? replyHtml(i, keys[i]!, words(l.say?.[x] ?? CHOICE[x](first(l.to), first(l.from)))) : replyHtml(3, device === 'touch' ? '' : glyph(device, 'drop'), words(l.say?.[x] ?? CHOICE[x]('', ''))))).join('');
      return { next: false, html: `<div class="st-letter"><div class="name">✉️ ${esc(l.name)} <span class="muted">${l.cover ? words(l.cover) : `from ${first(l.from)} to ${first(l.to)}`}</span></div>
        <div class="text">${peeked ? 'You read it against the light. The seal is whole. What now?' : opened ? 'The seal is broken. What now?' : 'It is sealed. What will you do with it?'}</div>${weight()}<div class="replies st-two">${replies}</div></div>` };
    }
    const line = t.line ?? { who: '', text: '' };
    const who = line.who === 'you' ? `<div class="name">${esc(me)} <span class="muted">you</span></div>` : line.who ? `<div class="name">${esc(name(line.who))} <span class="muted">${esc(getNpcDef(line.who).title)}</span>${hidden(line)}</div>` : '';
    const ask = t.replies ? bodyOf(c, t.body)[t.node]!.ask! : [];
    const replies = t.replies ? `${weight()}<div class="replies">${t.replies.map((k, i) => replyHtml(i, keys[i]!, words(withItem(c, run, ask[k]!.text)), bySkill(ask[k]!.if))).join('')}</div>` : '';
    return { next: !t.replies, html: `${who}${t.you ? `<div class="you">“${words(t.you)}”</div>` : ''}<div class="text${line.who ? '' : ' st-told'}">${words(line.text)}</div>${replies}${t.replies ? '' : `<div class="next">${glyph(device, 'interact')} next</div>`}` };
  };

  // Town life: the names of its own things, and what the water or your own front door offers.
  if (life) {
    hud.thing = (kind) => nameThing(life, kind);
    hud.storyHint = (device, busy, act) => {
      const w = host.world;
      if (!play || house || sheet || play.run.dayOver) return null;
      const at = plan && !levelIn(play.run.state.life!, 'fish') ? null : play.water(w), key = `<b>${device === 'touch' ? 'Hook' : first('hook', device)}</b>`;
      if (at === 'bite') return `${key} <b>Now! Pull!</b>`;
      if (at === 'line') return `Wait… When it tugs, press ${key} and hold <span class="muted">(walk off to let it be)</span>`;
      if (!act || act === 'talk') { // a parcel in reach comes first; these come before a chat (as in `step`, sim/storyworld.ts)
        const step = play.place.near(w);
        if (play.home.near(w)) return `<b>${glyph(device, 'interact')}</b> Go in <span class="muted">home, above the post office</span>`;
        if (step) return `<b>${glyph(device, 'interact')}</b> Go in <span class="muted">${esc(step.name)}</span>`;
        if (play.garden.near(w)) { const g = play.run.state.life!.garden; return `<b>${glyph(device, 'interact')}</b> See to your pots <span class="muted">${g.some((q) => q) ? 'by your door' : 'nothing is planted yet'}</span>`; }
      }
      if (busy) return at === 'cast' ? `+${key} Throw the Hook in the water` : null;
      const fly = play.fly(w);
      if (fly) return fly === 'lit' ? `<b>${glyph(device, 'interact')}</b> <b>Now! Catch it!</b>` : 'A firefly. <span class="muted">Wait until it glows…</span>';
      if (at === 'cast' && plan) { const left = bitesLeft(plan, play.run.state.life!, areaAt(plan, w.state.players[0]!.pos.x, w.state.players[0]!.pos.z)); return `${key} Throw the Hook in the water <span class="muted">${left > 0 ? `${left} more will bite here today` : 'they have gone quiet here today'}</span>`; }
      if (at === 'cast') return `${key} Throw the Hook in the water <span class="muted">and see what bites</span>`;
      const cat = play.shy(w);
      if (cat) return cat === 'waits' ? '🐈 It is watching you. <span class="muted">Stand still, and let it come</span>' : '🐈 It is not sure about you today. <span class="muted">Something that smells of fish might help</span>';
      return play.run.state.life!.casts < 2 && (!plan || levelIn(play.run.state.life!, 'fish')) && play.shore(w) ? `🎣 You can fish here <span class="muted">stand still at the edge</span>` : null;
    };
  }

  /** `{hook}`, `{use}` and `{book}` in a hint are the keys (or buttons) as they are now. */
  const howTo = (s: string) => words(s).replaceAll('{hook}', `<b>${seen === 'touch' ? 'Hook' : first('hook', seen)}</b>`).replaceAll('{use}', `<b>${glyph(seen, 'interact')}</b>`);
  // What comes up on the Hook is held up in the middle of the picture, big, before it goes into the bag.
  const caught = document.createElement('div');
  caught.id = 'tw-catch';
  caught.className = 'ui';
  document.body.appendChild(caught);
  const press = document.createElement('div');
  press.id = 'tw-press';
  press.className = 'ui';
  document.body.appendChild(press);
  let catchT = 0;
  /** Something for the middle of the picture. */
  const flash = (html: string, ms: number) => {
    caught.innerHTML = html;
    caught.classList.add('rare');
    caught.classList.remove('on'); void caught.offsetWidth; caught.classList.add('on');
    clearTimeout(catchT);
    catchT = window.setTimeout(() => caught.classList.remove('on'), ms);
  };
  if (plan) hud.more = (id) => id in plan.living!.folk;
  const exhibit = plan ? createExhibit(plan) : undefined;
  if (life) hud.caught = (kind) => {
    const t = nameThing(life, kind), rare = !['mat'].includes(thingOf(life, kind)?.kind ?? 'mat');
    caught.innerHTML = `<div class="ray"></div><div class="big">${t.icon}</div><small>${kind === 'firefly' ? 'In your hands' : 'You pulled up'}</small><b>${esc(t.name)}</b><span>${esc(t.about)}</span>`;
    caught.classList.toggle('rare', rare);
    caught.classList.remove('on'); void caught.offsetWidth; caught.classList.add('on');
    fished.add(kind);
    if (rare) chime();
    clearTimeout(catchT);
    catchT = window.setTimeout(() => caught.classList.remove('on'), rare ? 4200 : 2200);
  };
  const fished = new Set<string>();
  /** What is being held out, to say afterwards where it went. */
  let held: { id: string; to: string } | null = null;

  // ---- The story page ----

  const opened = new Set<string>();
  const pageHtml = (): string => {
    if (plan) return bookPage(plan);
    const run = play!.run, s = run.state, day = dayOf(c, s), end = play!.canCallIt(host.world), goal = goalNow(c, s, play!.env(host.world));
    const notes = notesOf(c, s).reverse(), days = [...new Set(notes.map((id) => s.facts[id]!.n))];
    const facts = days.map((n) => `<h4>Day ${n}</h4><ul class="st-facts">${notes.filter((id) => s.facts[id]!.n === n).map((id) => `<li>${words(c.facts[id]!)}</li>`).join('')}</ul>`).join('');
    const met = castOf(c).filter((id) => s.trust[id] !== undefined || c.scenes.some((x) => x.npc === id && x.id in s.seen));
    const people = met.map((id) => `<li><b>${esc(name(id))}</b> ${TRUST[String(s.trust[id] ?? 0)]}.</li>`).join('') + Object.entries(c.sides).filter(([id]) => s.sides[id] !== undefined).map(([id, x]) => `<li><b>${esc(x)}</b>: ${SIDE[String(s.sides[id])]}.</li>`).join('');
    const clocks = Object.entries(c.clocks).filter(([id]) => s.clocks[id]).map(([id, x]) => `<li><b>${esc(x.name)}</b> ${'●'.repeat(s.clocks[id]!)}${'○'.repeat(x.size - s.clocks[id]!)}</li>`).join('');
    const letters = Object.entries(s.letters).filter(([, l]) => l.at === 'bag').map(([id, l]) => { const d = letterById(c, id)!; return `<li>✉️ <b>${esc(d.name)}</b>${letterReady(d, s) ? ` for ${esc(name(d.to))}` : ''} <span class="muted">${l.opened ? 'opened' : l.peeked ? 'read against the light' : 'sealed'}${l.held ? ', put off once' : ''}</span></li>`; }).join('');
    const mine = tree.filter((x) => rankOf(s, x.id)).map((x) => `<li>${x.icon} <b>${esc(x.name)}</b>${x.ranks.length > 1 ? ` <span class="muted">rank ${rankOf(s, x.id)}</span>` : ''}</li>`).join('');
    if (life && s.life) {
      const mail = host.world.state.parcels.map((q, i) => ({ q, p: host.world.state.plan.parcels[i] })).filter((x) => !x.q.delivered).map(({ q }) => `<li>${esc(getParcelDef(q.defId).name)} for <b>${esc(name(q.recipientId))}</b></li>`).join('');
      return `<div class="card wide st-card st-page"><p class="muted st-kind">${esc(c.title)} · day ${s.n}</p><h2>${esc(day.title)}</h2>
        <div class="st-cols"><section><h3>In my bag</h3><ul class="tw-bag">${bagHtml(life, s.life) || '<li class="muted">Nothing but room.</li>'}</ul></section>
        <div>${part('Still to deliver', mail)}<section><h3>Things to do here</h3><ul class="tw-tries">${triesNow(c, s).map((t) => `<li class="${t.did ? 'did' : ''}"><span class="tw-ico">${t.did ? '✔️' : t.icon}</span><span><b>${words(t.text)}</b><br><span class="muted">${howTo(t.how)}</span></span></li>`).join('')}</ul></section>${part('What I did, and what came of it', deedHtml(deedsNow(c, s)), 'st-deeds')}${notes.length ? `<section><h3>Things I noticed</h3>${facts}</section>` : ''}</div></div>
        <div class="sticky-foot st-foot"><button class="btn secondary" id="st-quit">Back to title</button><button class="btn" id="st-close" data-back data-pad-start>Close</button></div></div>`;
    }
    const left = pointsLeft(tree, s), steps = trailNow(c, s);
    const fold = (id: string, title: string, html: string) => (html ? `<button class="btn tiny secondary st-more" id="st-more-${id}" aria-expanded="${opened.has(id)}">${opened.has(id) ? '▾' : '▸'} ${title}</button>${opened.has(id) ? `<div class="st-fold">${html}</div>` : ''}` : '');
    return `<div class="card wide st-card st-page"><p class="muted st-kind">${esc(c.title)} · day ${s.n}</p><h2>${esc(day.title)}</h2>${asked(s)}${part('What I have found out', trailHtml(steps), 'st-trail')}${goal ? `<section><h3>What to do now</h3><p class="st-goal">${words(goal)}</p></section>` : ''}
      ${part('What I did, and what came of it', deedHtml(deedsNow(c, s)), 'st-deeds')}${part('In my bag', letters)}
      ${fold('before', 'What I found out before', trailBefore(c, s).map((q) => `<h4>${words(q.text)}</h4><ul class="st-trail">${trailHtml(q.steps)}</ul>`).join(''))}${fold('notes', `Small things I noted (${notes.length})`, facts)}${fold('people', 'People and skills', `${tree.length ? levelBar(s.xp) : ''}<div class="st-cols">${part('People', people + clocks)}${part('With you', s.animal ? `<li>🐾 <b>${esc(getPetDef(s.animal as PetKind).name)}</b></li>` : '')}${part('Skills', mine)}</div>`)}
      <div class="sticky-foot st-foot"><button class="btn secondary" id="st-quit">Back to title</button>${tree.length ? `<button class="btn secondary${left ? ' st-some' : ''}" id="st-skills">Skills${left ? ` (${left})` : ''}</button>` : ''}<button class="btn${end ? ' secondary' : ''}" id="st-close" data-back${end ? '' : ' data-pad-start'}>Close</button>${end ? '<button class="btn" id="st-end" data-pad-start>Call it a day</button>' : ''}</div></div>`;
  };
  let leaf: Leaf = 'today', shelf = 'fish', item: string | null = null, turning: Viewer | null = null;
  /** The notebook of a life without an end: today, skills, people, and the collection book. */
  const bookPage = (p: LifePlan): string => {
    const s = play!.run.state, l = s.life!, left = pointsLeft(tree, s), found = bookOf(p), all = found.reduce((n, x) => n + x.items.length, 0), have = found.reduce((n, x) => n + foundOn(l, x), 0);
    const tab = (id: Leaf, text: string) => `<button class="btn tiny secondary${leaf === id ? ' on' : ''}" id="lf-${id}" aria-pressed="${leaf === id}">${text}</button>`;
    const mail = host.world.state.parcels.filter((q) => !q.delivered).map((q) => `<li>${esc(getParcelDef(q.defId).name)} for <b>${esc(name(q.recipientId))}</b></li>`).join('');
    const today = () => `<div class="st-cols"><section><h3>In my bag</h3><ul class="tw-bag">${bagHtml(p, l) || '<li class="muted">Nothing but room.</li>'}</ul></section><div>${part('Still to deliver', mail)}${forecastHtml(p, s)}${questsHtml(p, l, s.n, name)}<section><h3>Things to do</h3><ul class="tw-tries">${hintsNow(p, l, s.n, name).filter((t) => !t.id.startsWith('quest_')).map((t) => `<li><span class="tw-ico">${t.icon}</span><span><b>${words(t.text)}</b><br><span class="muted">${howTo(t.how)}</span></span></li>`).join('') || '<li class="muted">Whatever you like.</li>'}</ul></section></div></div>`;
    return `<div class="card wide st-card st-page lv-page"><div class="lv-head"><div><p class="muted st-kind">${dateOf(s.n)}</p><h2>${esc(dayOf(c, s).title)}</h2></div><span class="chip">${coins(l.living!.coins)}</span></div>
      <div class="hm-tabs">${tab('today', 'Today')}${tab('skills', `Skills${left ? ' •' : ''}`)}${tab('people', 'People')}${tab('book', `📖 Book ${have}/${all}`)}</div>
      <div class="lv-leaf">${leaf === 'skills' ? skillsHtml(p, l, s.n, left, name) : leaf === 'people' ? peopleHtml(p, s, name) : leaf === 'book' ? bookHtml(p, l, shelf, item) : today()}</div>
      <div class="sticky-foot st-foot"><button class="btn secondary" id="st-quit">Back to title</button><button class="btn" id="st-close" data-back data-pad-start>Close</button></div></div>`;
  };
  const closePage = () => { turning?.dispose(); turning = null; if (page) leave(page); page = null; };
  const togglePage = () => {
    if (page) { closePage(); return; }
    if (!play || card || house || sheet || play.run.talk || host.world.state.players[0]?.scene || host.world.state.day.phase !== 'playing') return;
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
    const top = page.querySelector('.card')?.scrollTop ?? 0;
    turning?.dispose(); turning = null;
    page.innerHTML = pageHtml();
    if (plan) {
      on(page, '[id^="use-"]', (b) => { if (play?.home.use(b.id.slice(4))) { pickupBlip(); fillPage(); } });
      const turn = page.querySelector<HTMLCanvasElement>('#lv-turn');
      if (turn) { turning = createViewer(turn); turning.show(turn.dataset.model!); }
      on(page, '[id^="lf-"]', (b) => { leaf = b.id.slice(3) as Leaf; item = null; fillPage(); page?.querySelector<HTMLElement>(`#lf-${leaf}`)?.focus({ preventScroll: true }); });
      on(page, '[id^="bk-"]', (b) => { shelf = b.id.slice(3); item = null; fillPage(); page?.querySelector<HTMLElement>(`#bk-${shelf}`)?.focus({ preventScroll: true }); });
      on(page, '[id^="it-"]', (b) => { item = b.id.slice(3); fillPage(); page?.querySelector<HTMLElement>(`#it-${item}`)?.focus({ preventScroll: true }); page?.querySelector('.lv-detail')?.scrollIntoView({ block: 'nearest' }); });
      page.querySelector('.card')!.scrollTop = top;
    }
    on(page, '#st-close', closePage);
    on(page, '.st-more', (b) => { const id = b.id.slice(8); if (!opened.delete(id)) opened.add(id); fillPage(); });
    on(page, '#st-end', () => { closePage(); pressButton(Button.CALL_IT); });
    on(page, '#st-quit', (b) => { if (b.dataset.sure) o.toTitle(); else { b.dataset.sure = '1'; b.textContent = 'Sure? Today starts again.'; } });
    on(page, '#st-skills', () => {
      if (!page || !play) return;
      page.innerHTML = '<div class="card wide st-card st-page"><div id="st-tree"></div><div class="sticky-foot st-foot"><button class="btn" id="st-skills-done" data-back>Done</button></div></div>';
      const now = play;
      skillScreen(page.querySelector('#st-tree')!, { courier: plan ? 'life' : c.courier, plain: Boolean(plan), get: () => now.run.state, learn: (id) => now.learn(host.world, id), forget: () => {} });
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
  // Town life: what there is to do here, a few at a time, with the way there (play test: nobody could know).
  const tries = document.createElement('div');
  tries.id = 'tw-tries';
  tries.style.display = 'none';
  asking.after(tries);
  let ticked: Set<string> | null = null;
  const drawTries = (up: boolean, project?: (x: number, y: number, z: number) => { x: number; y: number; behind: boolean }) => {
    const now = plan && up ? townNow(baseLevel, host.world.state.plan, host.world.state.tick / TICK_RATE, host.world.state.day.dayLength) : undefined;
    const all = !up ? [] : plan ? hintsNow(plan, play!.run.state.life!, play!.run.state.n, name).map((t) => { const q = t.npc && now ? now.posOf(t.npc) : undefined; return { ...t, did: false, ...(q ? { at: [q.x, q.z] as [number, number] } : {}) }; }) : triesNow(c, play!.run.state), open = all.filter((t) => !t.did).slice(0, 3);
    if ((tries.style.display !== 'none') !== Boolean(open.length)) tries.style.display = open.length ? '' : 'none';
    if (!open.length) return;
    // Only one says how: the one you are standing at, or else the first.
    const at = host.world.state.players[0]!.pos, near = open.find((t) => t.at && Math.hypot(t.at[0] - at.x, t.at[1] - at.z) < 10) ?? open[0]!;
    put(tries, `<h4>${plan ? `${dateOf(play!.run.state.n)} · ${coins(play!.run.state.life!.living!.coins)}` : 'Things to do here'}</h4>${open.map((t) => `<div class="try${t === near ? ' near' : ''}" data-try="${t.id}"><i>${t.icon}</i><p><b>${words(t.text)}</b>${t === near ? `<span>${howTo(t.how)}</span>` : ''}${t.at ? '<em><u>➤</u> <q></q></em>' : ''}</p></div>`).join('')}`);
    for (const t of open) {
      const row = t.at && project ? tries.querySelector<HTMLElement>(`[data-try="${t.id}"]`) : null;
      if (!row) continue;
      const [x, z] = t.at!, d = Math.hypot(x - at.x, z - at.z), from = project!(at.x, at.y, at.z), there = project!(x, 1, z), flip = there.behind ? -1 : 1;
      row.querySelector('u')!.style.transform = `rotate(${Math.atan2((there.y - from.y) * flip, (there.x - from.x) * flip).toFixed(2)}rad)`;
      const q = row.querySelector('q')!, m = d < 4 ? 'here' : `${Math.round(d)} m`;
      if (q.textContent !== m) q.textContent = m;
    }
  };
  // A step nearer the answer, or what a choice has led to: a card of its own, one at a time, long enough to read.
  const found = document.createElement('div');
  found.id = 'story-found';
  found.className = 'ui';
  document.body.appendChild(found);
  const finds: string[] = [];
  let foundLeft = 0, foundAt = 0;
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
    round: () => ({ courier: c.courier, ...kitOf(c, state), snacks: [] }),
    get open() { return Boolean(card || page || house || sheet); },
    get atWater() { return Boolean(life && play && !house && !sheet && host.world.story === play && play.water(host.world)); },
    get indoors() { return Boolean(house); },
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
      if (life && play && w.story === play && w.state.day.phase === 'playing' && !play.run.dayOver) {
        // Somebody has something new to say (…). In a life without an end: only who can teach you something new (🎓).
        const env = play.env(w);
        if (plan) { for (const id of new Set(plan.living!.skills.map((q) => q.teacher))) if (lessonWith(c, play.run, id)) marks.set(id, '🎓'); }
        else for (const id of castOf(c)) if (sceneWith(c, play.run, env, id)) marks.set(id, '…');
        for (const x of c.scenes) if (x.at === 'spot' && x.spot && x.look && x.look !== 'mark' && sceneOpen(c, play.run, x, env)) spots.push({ key: `story:${x.id}`, item: x.look, pos: x.spot });
      }
      if (!life && play && w.story === play && w.state.day.phase === 'playing' && !play.run.dayOver) {
        const env = play.env(w);
        for (const id of castOf(c)) {
          if (letterDue(c, play.run, id, false)) marks.set(id, '?');
          else { const x = sceneWith(c, play.run, env, id); if (x) marks.set(id, matters(c, play.run.state, x) ? '!' : '…'); }
        }
        for (const x of c.scenes) if (x.at === 'spot' && x.spot && sceneOpen(c, play.run, x, env)) spots.push({ key: `story:${x.id}`, item: x.look ?? 'flower', pos: x.spot });
      }
      return { marks, spots, story: new Set() };
    },
    frame(device, project) {
      seen = device;
      if (play?.run.indoors && !house && !card) {
        closePage();
        const now = play;
        house = openHouse({ content: c, play: now, world: host.world, name, me, look: o.you.look, ...(now.run.state.animal ? { pet: now.run.state.animal } : {}), said: () => hud.story!(seen)?.html ?? '', onClose: () => { house = null; } });
      }
      if (play?.run.place && !house && !card && !sheet) {
        closePage();
        house = openPlace({ content: c, play, world: host.world, name, look: o.you.look, said: () => hud.story!(seen)?.html ?? '', key: () => (seen === 'touch' ? '' : glyph(seen, 'interact')), flash: (html) => flash(html, 5200), onClose: () => { house = null; } });
      }
      if (play?.run.busy && !sheet && !house && !card) {
        closePage();
        const now = play, onClose = () => { sheet = null; };
        sheet = now.run.busy === 'bus' ? openBus({ content: c, play: now, world: host.world, name, onClose }) : now.run.busy === 'person' ? openPerson({ content: c, play: now, name, onClose }) : now.run.busy === 'fight' ? openFight({ content: c, play: now, world: host.world, hold: () => (seen === 'touch' ? '' : first('hook', seen)), onClose: () => { fished.clear(); onClose(); } }) : now.run.busy === 'garden' ? openGarden({ content: c, play: now, onClose }) : openWork({ content: c, play: now, world: host.world, onClose });
      }
      const on_ = Boolean(play) && !card && !house && !sheet && host.world.state.day.phase === 'playing';
      // The tug: which button, big, in the middle of the picture (and on a phone the button itself lights up).
      const tug = Boolean(on_ && life && play?.water(host.world) === 'bite');
      if (tug !== press.classList.contains('on')) { press.classList.toggle('on', tug); document.body.classList.toggle('tw-tug', tug); }
      if (tug) put(press, `<kbd class="tw-key">${device === 'touch' ? '🪝 Hook' : esc(first('hook', device))}</kbd><b>Press it, and hold!</b>`);
      if ((button.style.display !== 'none') !== on_) button.style.display = on_ ? 'flex' : 'none';
      // Any conversation, the thank-you after a delivery too (play test: the label below lay over it).
      // Town life: in bed, what is said is seen from there, not from the street. A cut scene is seen where it is.
      document.body.classList.toggle('tw-night', Boolean(life && play?.run.night));
      document.body.classList.toggle('tw-abed', Boolean(life && play?.run.dayOver && on_ && !host.world.state.plan.story?.stage?.film));
      const talking = on_ && Boolean(play?.run.talk || host.world.state.players[0]?.scene);
      document.body.classList.toggle('story-talk', talking);
      exhibit?.show(on_ || (house && play?.run.place) ? play?.run.talk?.show : undefined);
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
        const goals = c.scenes.filter((x) => x.at === 'spot' && (x.look === 'beacon' || x.look === 'letter') && x.spot && sceneOpen(c, run!, x, env)).map((x) => ({ p: x.spot!, d: Math.hypot(x.spot![0] - at.x, x.spot![2] - at.z) })).sort((a, b) => a.d - b.d);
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
        const text = `Day ${play!.run.state.n} can end here. ${device === 'touch' ? 'Tap here' : `Press ${first('quests', device)}`} to go on`;
        if (done.dataset.text !== text) { done.dataset.text = text; done.innerHTML = text; }
      }
      const goal = on_ && !page && !talking && !play!.run.dayOver ? goalNow(c, play!.run.state, play!.env(host.world)) : undefined;
      if ((goalChip.style.display !== 'none') !== Boolean(goal)) goalChip.style.display = goal ? '' : 'none';
      if (goal && goalChip.dataset.text !== goal) { goalChip.dataset.text = goal; goalChip.innerHTML = words(goal); }
      const q = goal ? questionNow(c, play!.run.state, play!.env(host.world)) : undefined;
      asking.style.display = q ? '' : 'none';
      put(asking, q ? `<span>${words(q.text)}</span><b>${daysTo(q)}</b>${q.count ? `<b class="st-count">${words(q.count)}</b>` : ''}` : '');
      if (life) drawTries(Boolean(goal) && !left, project);
      if (life && play?.run.showing) held = { id: play.run.showing, to: play.run.talk?.body ?? '' };
      const now = performance.now(), quiet = on_ && !page && !talking && !left && document.getElementById('tip')?.style.display !== 'flex';
      if (quiet && foundLeft > 0) foundLeft -= Math.min(100, now - foundAt);
      foundAt = now;
      if (quiet && foundLeft <= 0 && finds.length) { put(found, finds.shift()!); foundLeft = 6500; }
      found.classList.toggle('on', quiet && foundLeft > 0);
      if (!on_ || !play || play.run.talk) return;
      // Between conversations: what went into the notes and the bag, and when there is nothing left to do.
      const s = play.run.state, letters = Object.keys(s.letters), steps = foundIn(s), deeds = deedLines(s);
      // A step nearer the answer is said out loud, and so is what a choice led to. Small things only go into the notes.
      const news: string[] = [];
      for (const x of steps) if (!told.steps.includes(x.ask)) { finds.push(`<small>🔎 A step nearer the answer</small><b>${words(x.ask)}</b><span>${words(x.told!)}</span>`); chime(); }
      for (const d of deeds) if (d.so && !told.deeds.includes(d.key)) finds.push(`<small>📌 What came of it</small><span>${words(d.text)}</span><b>${words(d.so)}</b>`);
      if (life && s.life) {
        if (held && held.id !== INVITE) {
          const x = nameThing(life, held.id), who = c.scenes.find((q) => `scene:${q.id}` === held!.to)?.npc;
          news.push(s.life.bag[held.id] ? `${x.icon} <b>${esc(x.name)}</b> goes back into your bag.` : `${x.icon} You gave <b>${esc(x.name.toLowerCase())}</b> to ${esc(name(who ?? ''))}.`);
        }
        held = null;
        if (plan) {
          const l = s.life, v = l.living!;
          for (const q of play.run.learned?.splice(0) ?? []) { flash(lessonCard(plan, q), 5200); findChime(); }
          for (const q of play.run.errands?.splice(0) ?? []) { if (q.over) { flash(questCard(plan, q), 5200); findChime(); } else if (gotText(plan, q)) news.push(gotText(plan, q)); }
          for (const q of claim(plan, l)) { finds.push(`<small>📖 A full page</small><b>${esc(q.name)}</b><span>🪙 ${q.reward} for the lot.</span>`); chime(); }
          for (const id of Object.keys(v.hearts)) { const h = heartsOf(l, id); if (told.hearts && h > (told.hearts[id] ?? 0)) news.push(`♥ <b>${esc(name(id))}</b> is fonder of you now (${h}).`); (told.hearts ??= {})[id] = h; }
          const got = Object.values(v.today.earned).reduce((a, b) => a + b, 0);
          if (told.got !== undefined && got > told.got) news.push(`🪙 +${got - told.got}`);
          told.got = got;
          for (const id of Object.keys(v.book)) if (told.book && !told.book.has(id) && !id.startsWith('learn_') && !fishBy(plan, id)) finds.push(`<small>📖 New in your book</small><b>${entry(plan, id).icon} ${esc(entry(plan, id).name)}</b><span>${esc(entry(plan, id).about)}</span>`);
          told.book = new Set(Object.keys(v.book));
        }
        const did = triesNow(c, s).filter((t) => t.did);
        for (const t of did) if (ticked && !ticked.has(t.id)) { news.push(`✔️ ${words(t.text)}`); chime(); }
        ticked = new Set([...(ticked ?? []), ...did.map((t) => t.id)]);
        if (!plan) for (const id of s.life.had.slice(told.had)) { if (fished.delete(id) || thingOf(life, id)?.kind === 'seed') continue; const x = nameThing(life, id); finds.push(`<small>In your bag</small><b>${x.icon} ${esc(x.name)}</b><span>${esc(x.about)}</span>`); }
        for (const id of s.life.dishes.slice(told.dishes)) { const d = dishOf(life, id)!; news.push(`${d.icon} You know how to make <b>${esc(d.name.toLowerCase())}</b> now.`); }
      }
      news.push(...letters.slice(told.letters).map((id) => `✉️ <b>${esc(letterById(c, id)!.name)}</b> is in your bag.`));
      for (const id of s.taught.slice(told.taught)) if (rankOf(s, id)) { const d = tree.find((x) => x.id === id)!; news.push(`🎓 You know the <b>${esc(d.name)}</b> now${id === 'hook' ? `: press <b>${first('hook', device)}</b>` : ''}. <span class="muted">${esc(d.ranks[0]!.text)}</span>`); }
      if (s.animal !== told.animal) news.push(s.animal ? `🐾 <b>${esc(getPetDef(s.animal as PetKind).name)}</b> comes along with you.` : `🐾 <b>${esc(getPetDef(told.animal as PetKind).name)}</b> goes its own way.`);
      // Something done well has a name; the rest is counted up in the evening.
      for (const g of play.run.gained.slice(told.gained)) if (!life && !QUIET.has(g.why)) news.unshift(`✨ <b>+${g.n}</b> ${words(g.why)}`);
      const level = levelOf(s.xp);
      if (tree.length && level > told.level) { news.unshift(`⭐ <b>Level ${level}!</b> A skill point: ${device === 'touch' ? 'open the book' : `press ${first('quests', device)}`}, then Skills.`); chime(); }
      button.classList.toggle('points', pointsLeft(tree, s) > 0);
      for (const n of news) hud.toast(n, 3600);
      const canEnd = !play.run.dayOver && play.canCallIt(host.world);
      if (canEnd !== told.canEnd) button.classList.toggle('ready', canEnd);
      told = { ...told, steps: steps.map((x) => x.ask), deeds: deeds.map((x) => x.key), letters: letters.length, taught: s.taught.length, canEnd, animal: s.animal, level, gained: play.run.gained.length, had: s.life?.had.length ?? 0, dishes: s.life?.dishes.length ?? 0 };
    },
    ended() {
      if (!play) return;
      closePage();
      finds.length = foundLeft = 0;
      found.classList.remove('on');
      const was = state;
      const gained = play.run.gained;
      state = play.morning();
      play = null;
      o.keep(state);
      evening(was, state, gained);
    },
  };
}
