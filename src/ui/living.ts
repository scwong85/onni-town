/**
 * Town life without an end, on screen: a longer word with somebody, the fish on the line, the oven, the kettle and the
 * crate, the lesson's exhibit, the notebook with skills, people and the collection book, and what a morning and an
 * evening say. The rules are in sim/living.ts.
 */
import { createViewer, lifePictures, modelFor, type Viewer } from '../render/lifemodels';
import { findChime, pickupBlip, uiTap } from './audio';
import { keepFocus, leave } from './feel';
import { nameThing } from './town';
import { openGame, type Sheet } from './townwork';
import { hashSeed } from '../sim/stamps';
import { getNpcDef } from '../sim/content';
import type { StoryContent, StoryState } from '../sim/story';
import type { StoryPlay } from '../sim/storyworld';
import type { World } from '../sim/world';
import { has, thingOf, type LifePlan } from '../sim/town';
import type { Life } from '../sim/storyslot';
import {
  askBy, askOf, bakesNow, birthdayIn, partyOn, within, questsNow, questDone, stepsDone, type Quest, type QuestGot, bookOf, brewsNow, canMake, costOf, cupsLeft, eventOf, fishBy, foundOn, giftsLeft, goodsOf, HEART, HEARTS, heartsOf, helpAt, lessonsReady, levelIn, missingFor,
  busNow, forecast, livesAt, nextLevel, paidFor, priceOf, visitorOn, rewardOf, SEASON, sellable, skillPlan, skyOf, traysLeft, WAGE, wayOf, dayName, type BakeDef, type BrewDef, type Lesson, type Sky, type Taste, isPiece, treatOn,
} from '../sim/living';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const coins = (n: number): string => `🪙 <b>${n}</b>`;
const SKY: Record<Sky, [string, string]> = { clear: ['☀️', 'Fine'], rain: ['🌧️', 'Rain'], fog: ['🌫️', 'Fog'], gale: ['💨', 'Wind'] };
/** "Spring · day 3", and after the fourteenth it's simply still spring (the summer isn't built yet). */
export const dateOf = (n: number): string => (n <= SEASON ? `Spring · day ${n}` : `Spring · week ${Math.ceil(n / 7)}, day ${n}`);
/** Anything the book knows about: a fish that went back has no place in a bag, but a name all the same. */
export const entry = (p: LifePlan, id: string): { icon: string; name: string; about: string } => {
  const f = fishBy(p, id);
  if (f && !thingOf(p, id)) return f;
  for (const s of p.living!.skills) { const i = s.levels.findIndex((q) => q.lesson === id); if (i >= 0) return { icon: s.icon, name: s.levels.length > 1 ? `${s.name}, level ${i + 1}` : s.name, about: s.levels[i]!.gives }; }
  const b = p.builds.find((x) => x.id === id), r = p.living!.reads.find((x) => x.id === id);
  if (b) return { icon: b.icon ?? '🏘️', name: b.name, about: b.text ?? '' };
  if (r) return { icon: '📖', name: r.name, about: r.text };
  return nameThing(p, id);
};
const heartRow = (n: number): string => `<span class="lv-hearts" title="${n} of ${HEARTS}">${'♥'.repeat(n)}<i>${'♥'.repeat(HEARTS - n)}</i></span>`;
const cost = (p: LifePlan, l: Life, from: Readonly<Record<string, number>>) => Object.entries(from).map(([id, n]) => { const t = nameThing(p, id); return `<span class="hm-cost${has(l, id, n) ? '' : ' short'}" title="${esc(t.name)}">${t.icon} ${l.bag[id] ?? 0}<small>/${n}</small> ${esc(t.name.toLowerCase())}</span>`; }).join(' ');
const pages = (id: string) => { const root = document.createElement('div'); root.id = id; root.className = 'ui screen'; document.body.appendChild(root); return root; };

/** What the next lesson of a skill still takes, in words. */
export function nextText(p: LifePlan, l: Life, id: string, n: number, name: (npc: string) => string): string {
  const q = nextLevel(p, l, id), m = missingFor(p, l, id, n), s = skillPlan(p, id);
  if (!within(p, l, s.teacher)) return `${name(s.teacher)} lives on the Skerries, and no boat goes there yet.`;
  if (!q || !m) return 'You know all there is to it.';
  if (m.need && !m.day) return `First: ${skillPlan(p, m.need[0]).name.toLowerCase()}, level ${m.need[1]}.`;
  const need = [m.day ? `from day ${n + m.day}` : '', m.practice ? `${m.practice} more practice` : '', m.hearts ? `${m.hearts} more ♥ with ${name(s.teacher)}` : ''].filter(Boolean);
  const f = p.living!.folk[s.teacher]!, here = visitorOn(p, n) === s.teacher;
  return need.length ? `Next lesson: ${need.join(', ')}.` : `🎓 ${name(s.teacher)} can show you more now${here ? ", in Noora's café" : f.far ? `, ${livesAt(f.far)}` : ''}.`;
}

// ---- Somebody ----------------------------------------------------------------------------------------------------

const TASTE: Record<Taste, string> = { love: 'They hold it with both hands, and forget to put it down. They love it.', like: 'They turn it over, and smile. They like it.', plain: 'They thank you. It goes on a shelf.' };
export function openPerson(o: { content: StoryContent; play: StoryPlay; name: (npc: string) => string; /** What they say first. */ hello?: string; onClose: () => void }): Sheet {
  const p = o.content.life!, s = o.play.run.state, l = s.life!, v = l.living!, npc = o.play.run.person!, act = o.play.person, who = o.name(npc);
  const root = pages('tw-person');
  let note = o.hello ? `“${esc(o.hello)}”` : '', alive = true, tab: 'main' | 'gift' | 'shop' = 'main';
  const shut = () => { if (!alive) return; alive = false; act.leave(); leave(root); o.onClose(); };
  const render = () => {
    const h = heartsOf(l, npc), f = p.living!.folk[npc]!, teach = p.living!.skills.filter((q) => q.teacher === npc), ask = askOf(p, l, npc), shop = goodsOf(p, l, npc), gifts = giftsLeft(l, npc), help = helpAt(l, npc);
    const knows = [h >= 2 ? `Likes ${f.likes.map((id) => nameThing(p, id).name.toLowerCase()).join(', ')}.` : 'At 2 ♥ you will know what they like.', h >= 4 ? `Loves ${f.loves.map((id) => nameThing(p, id).name.toLowerCase()).join(', ')}.` : ''].filter(Boolean).join(' ');
    const give = Object.keys(l.bag).filter((id) => !['seed'].includes(thingOf(p, id)?.kind ?? 'seed') && id !== 'coin' && id !== 'bait' && !isPiece(p, id));
    const main = `${partyOn(p, l, s.n) === npc ? '<p class="lv-party">🎂 It is their birthday today. A present counts four times.</p>' : ''}
      ${teach.map((q) => `<div class="lv-row"><span class="tw-ico">${q.icon}</span><p><b>Teaches ${esc(q.name.toLowerCase())}</b><span>${nextText(p, l, q.id, s.n, o.name)}</span></p></div>`).join('')}
      ${ask ? `<div class="lv-row lv-ask"><span class="tw-ico">${nameThing(p, ask.item).icon}</span><p><b>Would like: ${ask.n > 1 ? `${ask.n} × ` : ''}${esc(nameThing(p, ask.item).name.toLowerCase())}</b><span>“${esc(ask.text)}”</span></p><button class="btn small" id="pn-ask" ${has(l, ask.item, ask.n) ? 'data-pad-start' : 'disabled'}>${has(l, ask.item, ask.n) ? `Hand over · 🪙 ${rewardOf(p, ask)}` : `You have ${l.bag[ask.item] ?? 0} of ${ask.n}`}</button></div>` : ''}
      <div class="lv-row"><span class="tw-ico">🎁</span><p><b>A present</b><span>${gifts > 0 ? knows : l.living!.today.did[`gift:${npc}`] ? 'One a day is plenty.' : 'They have had two this week.'}</span></p><button class="btn small secondary" id="pn-gift" ${gifts > 0 && give.length ? '' : 'disabled'}>Look in your bag</button></div>
      ${shop.length ? `<div class="lv-row"><span class="tw-ico">🪙</span><p><b>Has things to sell</b><span>${shop.slice(0, 4).map((g) => (g.tool ? g.tool.icon : nameThing(p, g.id).icon)).join(' ')}</span></p><button class="btn small secondary" id="pn-shop">See</button></div>` : ''}
      ${help ? `<div class="lv-row"><span class="tw-ico">🤝</span><p><b>Could use an hour's help</b><span>Up to 🪙 ${WAGE[3]}, and practice.</span></p><button class="btn small secondary" id="pn-help" ${o.play.run.night ? 'disabled' : ''}>Help</button></div>` : ''}
      ${f.far ? `<p class="muted">Lives ${esc(livesAt(f.far))}, too far to come to supper.${f.visits ? ` At Noora's every ${esc(dayName(p, f.visits))}.` : ''}</p>` : `<div class="lv-row"><span class="tw-ico">🍲</span><p><b>Supper at yours</b><span>${v.week[`supper:${npc}`] ? 'They were at yours this week.' : l.guest ? `${esc(o.name(l.guest))} is coming tonight.` : 'Nothing makes people fonder of you.'}</span></p><button class="btn small secondary" id="pn-supper" ${l.guest || o.play.run.supped || o.play.run.night || v.week[`supper:${npc}`] ? 'disabled' : ''}>Ask them</button></div>`}`;
    const gift = `<div class="lv-grid">${give.map((id) => { const t = nameThing(p, id); return `<button class="btn secondary" id="gv-${id}"><span class="tw-ico">${t.icon}</span> ${esc(t.name)}${l.bag[id]! > 1 ? ` ×${l.bag[id]}` : ''}</button>`; }).join('')}</div>`;
    const sale = `<div class="tw-list">${shop.map((g) => { const t = g.tool ?? nameThing(p, g.id), c = costOf(p, g, s.seed, s.n); return `<div class="tw-row"><span class="tw-ico">${t.icon}</span><p><b>${esc(t.name)}</b><span>${esc(g.tool ? g.tool.text : nameThing(p, g.id).about)}${l.bag[g.id] ? ` You have ${l.bag[g.id]}.` : ''}</span></p><button class="btn tiny" id="by-${g.id}" ${v.coins >= c ? '' : 'disabled'}>🪙 ${c}</button></div>`; }).join('')}</div>`;
    root.innerHTML = `<div class="card wide st-card lv-person"><div class="lv-head"><div><h2>${esc(who)}</h2><span class="muted">${esc(getNpcDef(npc).title)}</span></div><div class="lv-side">${heartRow(h)}<span class="chip">${coins(v.coins)}</span></div></div>
      ${note ? `<p class="lv-note">${note}</p>` : ''}${tab === 'gift' ? gift : tab === 'shop' ? sale : main}
      <div class="sticky-foot st-foot"><button class="btn" id="pn-bye" data-back>${tab === 'main' ? 'Goodbye' : 'Back'}</button></div></div>`;
    const on = (id: string, f2: () => void) => root.querySelector(`#${CSS.escape(id)}`)?.addEventListener('click', keepFocus(() => { f2(); if (alive) render(); }));
    on('pn-ask', () => { const got = act.request(); if (got) { note = `They have been waiting for that. 🪙 +${got}, and they are fonder of you.`; pickupBlip(); } });
    on('pn-gift', () => { tab = 'gift'; note = ''; });
    on('pn-shop', () => { tab = 'shop'; note = ''; });
    on('pn-help', () => { if (act.help()) { alive = false; leave(root); o.onClose(); } });
    on('pn-supper', () => { if (act.invite()) note = `“Tonight? I'll bring nothing, then.” Cook something at home, and wait for the evening.`; });
    for (const id of give) on(`gv-${id}`, () => { const got = act.gift(id); if (got) { note = `${nameThing(p, id).icon} ${TASTE[got.taste]}`; tab = 'main'; if (got.taste === 'plain') uiTap(); else findChime(); } });
    for (const g of shop) on(`by-${g.id}`, () => { if (act.buy(g.id)) { note = `${g.tool?.icon ?? nameThing(p, g.id).icon} ${esc(g.tool?.name ?? nameThing(p, g.id).name)}: yours.${g.id === 'bait' ? ' It is on the Hook already.' : ''}`; pickupBlip(); } });
    root.querySelector('#pn-bye')!.addEventListener('click', () => { if (tab === 'main') shut(); else { tab = 'main'; note = ''; render(); } });
  };
  render();
  return { close: shut };
}

// ---- The post bus ------------------------------------------------------------------------------------------------------

/** The timetable at every stop: where it goes, who is at home there, and who has something to show you. */
export function openBus(o: { content: StoryContent; play: StoryPlay; world: World; name: (npc: string) => string; onClose: () => void }): Sheet {
  const root = pages('tw-bus'), all = o.play.bus.stops(o.world);
  let alive = true;
  const shut = () => { if (!alive) return; alive = false; o.play.bus.leave(); leave(root); o.onClose(); };
  root.innerHTML = `<div class="card wide st-card lv-bus"><h2>🚌 The post bus</h2><p class="muted">It takes the post for nothing, and whoever brings it.</p>${all.map((q, i) => `<div class="lv-row${q.folk.some((x) => x.ready) ? ' lv-ask' : ''}"><span class="tw-ico">${q.icon}</span><p><b>${esc(q.name)}</b><span>${q.folk.map((x) => `${x.ready ? '🎓 ' : ''}${esc(o.name(x.npc))}`).join(' · ') || esc(q.about ?? 'Nobody is at home today.')}</span></p>${q.walk ? '<small class="muted">On foot, from town</small>' : `<button class="btn small" id="bus-${q.id}" ${i ? '' : 'data-pad-start'}>Get on</button>`}</div>`).join('')}
    <div class="sticky-foot st-foot"><button class="btn secondary" id="bus-stay" data-back>Stay here</button></div></div>`;
  for (const q of all) if (!q.walk) root.querySelector(`#bus-${q.id}`)!.addEventListener('click', () => { if (!alive) return; o.play.bus.ride(o.world, q.id); shut(); });
  root.querySelector('#bus-stay')!.addEventListener('click', shut);
  return { close: shut };
}

// ---- What pulls on the line -----------------------------------------------------------------------------------------

export function openFight(o: { content: StoryContent; play: StoryPlay; world: World; hold: () => string; onClose: () => void }): Sheet {
  const p = o.content.life!, s = o.play.run.state, l = s.life!, { fish, cm } = o.play.run.fight!, f = fishBy(p, fish)!, known = Boolean(l.living!.book[fish]);
  return openGame({
    kind: 'fight', plan: p, seed: hashSeed(s.seed, 0xf197, l.casts), pull: f.pull, good: l.living!.tools.includes('rod'), hold: o.hold,
    name: known ? `It pulls like ${/^[aeiou]/i.test(f.name) ? 'an' : 'a'} ${f.name.toLowerCase()}` : f.pull > 3 ? 'Something big!' : 'Something bites!', how: '',
    over: (score) => {
      const got = o.play.fought(o.world, score);
      if (!got) return `<p><b>It got away.</b></p><p class="muted">${score ? '' : 'The Hook comes back alone. The canal looks as if nothing had happened.'}</p>`;
      return `<canvas class="lv-show" id="lv-fish"></canvas><p class="lv-caught"><b>${esc(f.name)}</b> <span class="chip">${cm} cm</span>${got.fresh ? ' <span class="chip lv-new">New!</span>' : got.best ? ' <span class="chip lv-new">Your biggest</span>' : ''}</p><p>${esc(f.about)}</p><p class="muted">${f.back ? 'There are few of these left. You let it go, and it takes its time about leaving.' : `It would bring 🪙 ${priceOf(p, l, fish, s.seed, s.n)} in your crate tonight.`}</p>`;
    },
    after: (root) => { const c = root.querySelector<HTMLCanvasElement>('#lv-fish'); if (!c) return; const w = createViewer(c); w.show(fish); return () => w.dispose(); },
    bye: 'Good', onClose: o.onClose,
  });
}

// ---- At home: the oven, the kettle and the crate -----------------------------------------------------------------------

export function kitchenHtml(p: LifePlan, l: Life): string {
  const v = l.living!, bakes = bakesNow(p, l), brews = brewsNow(p, l), cups = sellable(p, l).filter((t) => t.kind === 'drink');
  const card = (b: BakeDef, left: number, word: string) => `<div class="hm-card"><div class="hm-big">${b.icon}</div><b>${esc(b.name)}</b><div class="muted">Makes up to ${b.makes} · 🪙 ${b.price} each</div><div>${cost(p, l, b.from)}</div><div><button class="btn tiny" id="bake-${b.id}" ${canMake(p, l, b.id) ? '' : 'disabled'}>${left > 0 ? word : 'Not today'}</button></div></div>`;
  if (!bakes.length && !brews.length) return '<p class="muted">You can make soup, and that\'s about it. Aino knows ovens, and Noora knows kettles. Somebody would have to show you.</p>';
  return `${bakes.length ? `<h3>In the oven <small class="muted">${Math.max(0, traysLeft(p, l))} trays left today</small></h3><div class="hm-grid">${bakes.map((b) => card(b, traysLeft(p, l), 'Bake')).join('')}</div>` : ''}
    ${brews.length ? `<h3>On the stove <small class="muted">${Math.max(0, cupsLeft(p, l))} pots left today</small></h3><div class="hm-grid">${brews.map((b) => card(b, cupsLeft(p, l), 'Brew')).join('')}</div>` : ''}
    ${v.today.cup ? `<p>${nameThing(p, v.today.cup).icon} You have had your cup. You are quicker on your feet until tonight.</p>` : cups.length ? `<h3>A cup for yourself</h3><div class="tw-chips">${cups.map((t) => `<button class="btn tiny secondary" id="cup-${t.id}">${t.icon} ${esc(t.name)}</button>`).join('')}</div><p class="muted">You walk faster for the rest of the day.</p>` : ''}`;
}
export function crateHtml(p: LifePlan, l: Life, s: StoryState): string {
  const v = l.living!, all = sellable(p, l), pays = eventOf(p, s.seed, s.n)?.pays, sum = Object.entries(v.crate).reduce((n, [id, k]) => n + paidFor(priceOf(p, l, id, s.seed, s.n), k), 0);
  const row = (id: string, k: number, buttons: string) => { const t = nameThing(p, id), up = pays && thingOf(p, id)?.kind === pays.kind; return `<div class="tw-row"><span class="tw-ico">${t.icon}</span><b>${esc(t.name)}${k > 1 ? ` ×${k}` : ''} <small class="muted">🪙 ${priceOf(p, l, id, s.seed, s.n)}${up ? ' today!' : ''}</small></b>${buttons}</div>`; };
  return `<p>The night boat takes the crate, and the coins are here when you wake up. The first three of a kind bring the full price, and the rest half. ${pays ? `<b>${esc(eventOf(p, s.seed, s.n)!.text)}</b>` : ''}</p>
    ${Object.keys(v.crate).length ? `<h3>In the crate: 🪙 ${sum}</h3><div class="tw-list">${Object.entries(v.crate).map(([id, k]) => row(id, k, `<button class="btn tiny secondary" id="out-${id}">Take out</button>`)).join('')}</div>` : '<p class="muted">The crate is empty.</p>'}
    ${all.length ? `<h3>In your bag</h3><div class="tw-list">${all.map((t) => row(t.id, l.bag[t.id]!, `<button class="btn tiny secondary" id="one-${t.id}">One</button>${l.bag[t.id]! > 1 ? `<button class="btn tiny" id="all-${t.id}">All</button>` : ''}`)).join('')}</div>` : ''}`;
}
/** A tray or a pot: the small game, and what came out. */
export function openStove(o: { content: StoryContent; play: StoryPlay; id: string; onClose: () => void }): Sheet {
  const p = o.content.life!, s = o.play.run.state, l = s.life!, brew = p.living!.brews.find((x) => x.id === o.id) as BrewDef | undefined, d: BakeDef = brew ?? p.living!.bakes.find((x) => x.id === o.id)!;
  return openGame({
    kind: brew ? 'brew' : 'dough', plan: p, name: d.name, how: brew ? `${brew.heat[0]} to ${brew.heat[1]} °C, and ${brew.steep[0]} to ${brew.steep[1]} minutes.` : 'Let it rise. Push when it stands highest.',
    seed: hashSeed(s.seed, s.n, l.living!.today.did.tray ?? 0), good: l.living!.tools.includes('kettle'), ...(brew ? { pot: { heat: brew.heat, steep: brew.steep } } : {}),
    over: (score) => { const n = o.play.home.made(d.id, score || 1); return `<canvas class="lv-show" id="lv-made"></canvas><p class="lv-caught"><b>${esc(d.name)}${n > 1 ? ` ×${n}` : ''}</b></p><p>${esc(d.about)}</p>${score === 3 ? '' : `<p class="muted">${brew ? 'A little nearer the green next time, and there is more in the pot worth drinking.' : 'Done better, one more comes out whole.'}</p>`}`; },
    after: (root) => { const c = root.querySelector<HTMLCanvasElement>('#lv-made'), m = modelFor(d.id); if (!c) return; if (!m) { c.replaceWith(Object.assign(document.createElement('div'), { className: 'hm-big', textContent: d.icon })); return; } const w = createViewer(c); w.show(m); return () => w.dispose(); },
    onClose: o.onClose,
  });
}

// ---- The lesson's exhibit ----------------------------------------------------------------------------------------------

/** What the teacher holds up, beside the two of you. */
export function createExhibit(p: LifePlan): { show(id: string | undefined): void } {
  const box = document.createElement('div');
  box.id = 'tw-exhibit';
  document.body.appendChild(box);
  let view: Viewer | null = null, on: string | undefined;
  return { show(id) {
    if (id === on) return;
    on = id;
    box.classList.toggle('on', Boolean(id));
    document.body.classList.toggle('tw-lesson', Boolean(id));
    if (!id) { const old = view; view = null; setTimeout(() => old?.dispose(), 350); return; }
    if (!view) { box.innerHTML = '<canvas></canvas><span></span>'; view = createViewer(box.querySelector('canvas')!); }
    view.show(id);
    box.dataset.model = id;
    box.querySelector('span')!.textContent = p.living!.models[id] ?? '';
  } };
}
/** What you have just been taught, for the middle of the screen. */
export const lessonCard = (p: LifePlan, q: Lesson): string => {
  const s = skillPlan(p, q.skill);
  return `<div class="ray"></div><div class="big">${s.icon}</div><small>You have learned</small><b>${esc(s.name)}${s.levels.length > 1 ? ` · level ${q.level}` : ''}</b><span>${esc(q.gives)}.</span>${q.right ? '<span class="lv-right">✔ Well answered: a little practice extra.</span>' : ''}`;
};

/** What there is for an errand, in a line; and a card when it is over. */
export const gotText = (p: LifePlan, q: QuestGot): string => [...Object.entries(q.gives).map(([id, k]) => `${nameThing(p, id).icon} <b>${esc(nameThing(p, id).name)}</b>${k > 1 ? ` × ${k}` : ''}`), ...(q.coins ? [coins(q.coins)] : [])].join(' · ');
export const questCard = (p: LifePlan, q: QuestGot): string => `<div class="ray"></div><div class="big">${q.quest.icon}</div><small>Done</small><b>${esc(q.quest.name)}</b><span>${esc(q.quest.done)}</span>${gotText(p, q) ? `<span class="lv-right">${gotText(p, q).replace(/<\/?b>/g, '')}</span>` : ''}`;
/** The errands that go on, and those that are over: a page of the notebook. */
export const questsHtml = (p: LifePlan, l: Life, n: number, name: (npc: string) => string): string => {
  const all = questsNow(p, l, n), wait = p.living!.quests.filter((q) => stepsDone(l, q.id) && !questDone(p, l, q.id) && !all.some((x) => x.quest === q)), over = p.living!.quests.filter((q) => questDone(p, l, q.id));
  if (!all.length && !wait.length && !over.length) return '';
  const pips = (q: Quest) => `<span class="lv-pips">${q.steps.map((_, i) => `<i class="${i < stepsDone(l, q.id) ? 'on' : ''}"></i>`).join('')}</span>`;
  return `<section><h3>Errands</h3>${all.map(({ quest: q, step: s }) => `<div class="lv-row"><span class="tw-ico">${q.icon}</span><p><b>${esc(q.name)}</b> ${pips(q)}<span><b>${esc(s.text)}</b> (${esc(name(s.with))}). ${esc(s.how)}</span>${s.needs ? `<span>${Object.entries(s.needs).map(([id, k]) => `${nameThing(p, id).icon} ${Math.min(k, l.bag[id] ?? 0)} of ${k}${(l.bag[id] ?? 0) >= k ? ' ✔' : ''}`).join(' · ')}</span>` : ''}</p></div>`).join('')}
    ${wait.map((q) => `<div class="lv-row"><span class="tw-ico">${q.icon}</span><p><b>${esc(q.name)}</b> ${pips(q)}<span>More of it tomorrow.</span></p></div>`).join('')}${over.length ? `<p class="muted">Done: ${over.map((q) => `${q.icon} ${esc(q.name)}`).join(' · ')}</p>` : ''}</section>`;
};

// ---- The notebook ---------------------------------------------------------------------------------------------------------

export type Leaf = 'today' | 'skills' | 'people' | 'book';
export const skillsHtml = (p: LifePlan, l: Life, n: number, points: number, name: (npc: string) => string): string => `<div class="lv-skills">${p.living!.skills.map((s) => {
  const lv = levelIn(l, s.id), q = nextLevel(p, l, s.id), have = l.living!.skills[s.id]?.practice ?? 0, way = s.ways?.find((w) => w.id === wayOf(l, s.id));
  return `<section class="${lv ? '' : 'shut'}"><div class="tw-ico">${s.icon}</div><div><b>${esc(s.name)}</b> <span class="lv-pips">${s.levels.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span><small class="muted">with ${esc(name(s.teacher))}</small>
    ${lv ? `<ul>${s.levels.slice(0, lv).map((x) => `<li>${esc(x.gives)}</li>`).join('')}</ul>` : ''}${way && lv > 4 ? `<p>Your way: <b>${esc(way.name)}</b>. ${esc(way.text)}</p>` : ''}
    ${q && lv && q.practice ? `<div class="st-level"><span class="st-bar"><i style="width:${Math.min(100, Math.round((have / q.practice) * 100))}%"></i></span><small>${Math.min(have, q.practice)} of ${q.practice}</small></div>` : ''}<p class="muted">${nextText(p, l, s.id, n, name)}${q && lv && s.levels.length > 1 ? ` ${esc(s.how)}` : ''}</p></div></section>`;
}).join('')}</div><p><button class="btn small${points ? '' : ' secondary'}" id="st-skills">📮 How you carry the post${points ? ` (${points} point${points === 1 ? '' : 's'})` : ''}</button></p>`;

export const peopleHtml = (p: LifePlan, s: StoryState, name: (npc: string) => string): string => {
  const l = s.life!;
  return `<div class="lv-people">${Object.entries(p.living!.folk).filter(([id]) => within(p, l, id)).sort((a, b) => (l.living!.hearts[b[0]] ?? 0) - (l.living!.hearts[a[0]] ?? 0)).map(([id, f]) => {
    const h = heartsOf(l, id), more = (l.living!.hearts[id] ?? 0) % HEART, days = birthdayIn(f, s.n);
    return `<div><b>${esc(name(id))}</b> <small class="muted">${esc(getNpcDef(id).title)} · 🎂 ${days ? (days === 1 ? 'tomorrow' : `in ${days} days`) : 'today!'}</small>${heartRow(h)}<span class="st-bar"><i style="width:${h >= HEARTS ? 100 : more}%"></i></span></div>`;
  }).join('')}</div>`;
};

/** The collection book: what there is to find in all, and how far you are. What you haven't found is a shadow with a hint. */
export function bookHtml(p: LifePlan, l: Life, at: string, sel: string | null): string {
  const all = bookOf(p), page = all.find((x) => x.id === at) ?? all[0]!, v = l.living!, total = all.reduce((n, x) => n + x.items.length, 0), have = all.reduce((n, x) => n + foundOn(l, x), 0);
  const pics = lifePictures(page.items.map((x) => x.id)), one = sel ? page.items.find((x) => x.id === sel) : undefined, known = one && v.book[one.id];
  const detail = one ? `<div class="lv-detail">${known ? `${modelFor(one.id) ? `<canvas class="lv-show" id="lv-turn" data-model="${modelFor(one.id)}"></canvas>` : `<div class="hm-big">${entry(p, one.id).icon}</div>`}<b>${esc(entry(p, one.id).name)}</b><p>${esc(entry(p, one.id).about)}</p><p class="muted">${page.id === 'lessons' ? 'Learned.' : page.id === 'reads' ? 'Read in the school library.' : page.id === 'town' ? 'Built by everybody.' : `${v.book[one.id]} so far${v.best[one.id] ? `, the biggest ${v.best[one.id]} cm` : ''}.`}</p>` : `<div class="hm-big">❔</div><b>Not found yet</b><p>${esc(one.hint)}</p>`}</div>` : '';
  return `<p class="lv-total">${have} of ${total} found<span class="st-bar"><i style="width:${(have / total) * 100}%"></i></span></p>
    <div class="hm-tabs">${all.map((x) => `<button class="btn tiny secondary${x === page ? ' on' : ''}" id="bk-${x.id}" aria-pressed="${x === page}">${x.icon} ${foundOn(l, x)}/${x.items.length}</button>`).join('')}</div>
    <h3>${esc(page.name)} <small class="muted">${v.pages.includes(page.id) ? '✔ full' : `🪙 ${page.reward} when it is full`}</small></h3>${detail}
    <div class="lv-book${page.id === 'lessons' ? ' words' : ''}">${page.items.map((x) => { const got = Boolean(v.book[x.id]), e = entry(p, x.id), pic = pics.get(x.id); return `<button class="lv-item${got ? ' got' : ''}${x.id === sel ? ' on' : ''}" id="it-${x.id}" data-nav>${pic ? `<img src="${pic}" alt="">` : `<span class="hm-big">${got ? e.icon : page.id === 'lessons' ? '🎓' : e.icon}</span>`}<b>${got ? esc(e.name) : page.id === 'lessons' ? esc(x.hint) : '???'}</b>${got && v.best[x.id] ? `<small>${v.best[x.id]} cm</small>` : ''}</button>`; }).join('')}</div>`;
}

/** The sky to come, as far as Arvo has taught you to see. */
export function forecastHtml(p: LifePlan, s: StoryState): string {
  const all = forecast(p, s.life!, s.seed, s.n);
  return all.length ? `<section><h3>What Arvo says</h3><div class="lv-sky">${all.map((d) => `<div><small>${esc(d.day.slice(0, 3))}</small><b title="${SKY[d.sky][1]}">${SKY[d.sky][0]}</b><small>${d.event ? `${d.event.icon} ${esc(d.event.name)}` : SKY[d.sky][1]}</small></div>`).join('')}</div></section>` : '';
}

// ---- Morning and evening ----------------------------------------------------------------------------------------------------

export function morningHtml(p: LifePlan, s: StoryState, mail: readonly { to: string }[], name: (npc: string) => string): string {
  const l = s.life!, v = l.living!, sky = skyOf(s.seed, s.n), ev = eventOf(p, s.seed, s.n), party = partyOn(p, l, s.n), ready = lessonsReady(p, l, s.n);
  const row = (icon: string, title: string, text: string, kind = '') => `<div class="lv-row ${kind}"><span class="tw-ico">${icon}</span><p><b>${title}</b><span>${text}</span></p></div>`;
  return `<div class="lv-morning">${ev ? row(ev.icon, esc(ev.name), esc(ev.text), 'lv-ask') : ''}${party ? row('🎂', `${esc(name(party))} has a birthday`, 'A present counts four times today.', 'lv-ask') : ''}
    ${v.last?.came ? v.last.came.map((id) => { const w = p.living!.works.find((x) => x.id === id), t = nameThing(p, id); return w ? row(w.icon, `${esc(w.name)}: done`, esc(w.text), 'lv-ask') : row(t.icon, `${esc(t.name)} is here`, 'It is in your bag. Put it up at home, under Room.', 'lv-ask'); }).join('') : ''}
    ${treatOn(p, l) ? row(treatOn(p, l)!.icon, `Today: ${esc(treatOn(p, l)!.name.toLowerCase())}`, `${esc(treatOn(p, l)!.text)} It is all on you.`, 'lv-ask') : ''}
    ${ready.length > 2 // one row for them all, or the day no longer fits on a phone
      ? row('🎓', `${ready.length} people can show you something`, `${ready.slice(0, 4).map((q) => `<b>${esc(name(q.teacher))}</b>: ${esc(q.name.toLowerCase())}`).join(' · ')}${ready.length > 4 ? ` · and ${ready.length - 4} more` : ''}`, 'lv-ask')
      : ready.map((q) => row('🎓', `${esc(name(q.teacher))} can show you something${visitorOn(p, s.n) === q.teacher ? ", in Noora's café" : p.living!.folk[q.teacher]!.far ? `, ${esc(livesAt(p.living!.folk[q.teacher]!.far!))}` : ''}`, esc(`${q.name}: ${nextLevel(p, l, q.id)!.gives}.`), 'lv-ask')).join('')}
    ${visitorOn(p, s.n) ? row('☕', `${esc(name(visitorOn(p, s.n)!))} is at Noora's today`, `${esc(getNpcDef(visitorOn(p, s.n)!).title)}. In the café, until the last boat.`) : ''}
    ${v.last?.sent ? row('📦', 'There is a parcel for you', Object.keys(v.last.sent).map((id) => `${nameThing(p, id).icon} ${esc(nameThing(p, id).name)}`).join(' · '), 'lv-ask') : ''}
    ${row('📮', `${mail.length} parcels`, `For ${[...new Set(mail.map((m) => name(m.to)))].map(esc).join(', ')}.`)}
    ${v.asks.map((x) => { const a = askBy(p, x.id)!; return row(nameThing(p, a.item).icon, `${a.n > 1 ? `${a.n} × ${esc(nameThing(p, a.item).name.toLowerCase())}` : esc(nameThing(p, a.item).name)} for ${esc(name(a.npc))}`, `🪙 ${rewardOf(p, a)}, ${x.until > s.n + 1 ? 'by tomorrow night' : 'by tonight'}.`); }).join('')}
    ${l.garden.some((_, i) => ripeAt(p, l, i)) ? row('🧺', 'Something is ready in your pots', 'By your own door.') : ''}</div>
    <p class="lv-date"><span class="chip">${SKY[sky][0]} ${SKY[sky][1]}</span> <span class="chip">${coins(v.coins)}</span></p>`;
}
const ripeAt = (p: LifePlan, l: Life, i: number): boolean => { const q = l.garden[i], x = q && p.garden!.plants.find((y) => y.id === q.plant); return Boolean(q && x && q.grown >= x.nights); };

const FROM: Record<string, string> = { mail: '📮 The post', request: '🤝 Requests', help: "⏱️ An hour's help", crate: '📦 The crate', book: '📖 A full page' };
/** What the day was worth, before and after the night. */
export function tallyHtml(p: LifePlan, was: StoryState, now: StoryState, name: (npc: string) => string): string {
  const a = was.life!.living!, b = now.life!, v = b.living!, last = v.last ?? { earned: {}, sold: {} }, sum = Object.values(last.earned).reduce((x, y) => x + y, 0);
  const line = (l: string, r: string) => `<li><span>${l}</span><b>${r}</b></li>`;
  const sold = Object.entries(last.sold).map(([id, n]) => `${nameThing(p, id).icon} ${n}`).join(' · ');
  const did = p.living!.skills.flatMap((s) => { const x = v.skills[s.id], y = a.skills[s.id]; if (!x) return []; const up = x.level - (y?.level ?? 0), more = x.practice - (y?.practice ?? 0); return up > 0 ? [line(`${s.icon} ${esc(s.name)}`, `level ${x.level} 🎓`)] : more > 0 ? [line(`${s.icon} ${esc(s.name)}`, `+${more}`)] : []; });
  const up = Object.keys(p.living!.folk).filter((id) => heartsOf(b, id) > Math.floor((a.hearts[id] ?? 0) / HEART)), ready = lessonsReady(p, b, now.n), sky = skyOf(now.seed, now.n), ev = eventOf(p, now.seed, now.n);
  const fresh = Object.keys(v.book).filter((id) => !a.book[id] && !id.startsWith('learn_'));
  return `<div class="st-cols"><section><h3>🪙 +${sum}</h3><ul class="st-gains">${Object.entries(last.earned).map(([k, n]) => line(`${FROM[k] ?? k}${k === 'crate' && sold ? `<br><small class="muted">${sold}</small>` : ''}`, `+${n}`)).join('') || '<li><span>Not a coin today. It was a day all the same.</span></li>'}</ul><p>You have ${coins(v.coins)}.</p></section>
    <section><h3>Practice</h3><ul class="st-gains">${did.join('') || '<li><span>You took it easy.</span></li>'}</ul></section></div>
    ${up.length ? `<p>♥ ${up.map((id) => `<b>${esc(name(id))}</b> (${heartsOf(b, id)})`).join(', ')}: fonder of you.</p>` : ''}${fresh.length ? `<p>📖 New in the book: ${fresh.map((id) => esc(entry(p, id).name)).join(', ')}.</p>` : ''}
    <div class="lv-row lv-ask"><span class="tw-ico">${SKY[sky][0]}</span><p><b>Tomorrow, ${esc(dayName(p, now.n))}: ${SKY[sky][1].toLowerCase()}${ev ? `, and ${esc(ev.name.toLowerCase())}` : ''}</b><span>${ready.length ? `🎓 ${ready.map((s) => esc(name(s.teacher))).join(' and ')} will have something to show you.` : sky === 'rain' ? 'The pots will water themselves.' : 'The post comes in at dawn, as always.'}</span></p></div>`;
}
