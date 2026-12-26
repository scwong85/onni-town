/**
 * Town life: inside a house of the town. Who is in, a word with them, what the counter has, the town's list of
 * projects, the requests, a page in the library. The town waits meanwhile (`run.place`). The rules are in sim/living.ts,
 * the room is render/interior.ts.
 */
import type { Look } from '../sim/content';
import { getNpcDef } from '../sim/content';
import {
  askBy, chatOf, gaveTo, gossip, hadToday, heartsOf, placeBy, projects, readPage, rewardOf, stillNeeds, treatNext, treatWait, visitorOn, type MenuItem,
} from '../sim/living';
import { lessonWith, type StoryContent } from '../sim/story';
import type { StoryPlay } from '../sim/storyworld';
import { has, type Build, type LifePlan } from '../sim/town';
import type { Life } from '../sim/storyslot';
import type { World } from '../sim/world';
import { chime, pickupBlip, pageTurn } from './audio';
import { keepFocus, leave } from './feel';
import { applyDeadzone } from '../input/mapping';
import { keyIs } from '../input/keymap';
import { arrived, comeIn, headFor, spotNear, spotsIn, walkStep, type Hall, type Spot, type SpotKind } from '../sim/roomwalk';
import { coins, gotText, lessonCard, openPerson, questCard } from './living';
import { nameThing, talkBox, talkKeys } from './town';
import { openWork, type Sheet } from './townwork';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export interface InteriorUi { people(ids: readonly string[]): void; talkTo(id: string | null): void; you(at: { x: number; z: number; face: number; speed: number }): void; yaw(): number; project(x: number, y: number, z: number): { x: number; y: number }; tapped(f: (at: { x: number; z: number }) => void): void; serve(model: string | undefined): void; inset(px: number): void; info(): unknown; dispose(): void }
type Factory = (canvas: HTMLCanvasElement, art: string, keeper: string, lived: { you: Look; courier: string }) => InteriorUi;
let factory: Factory | null = null, open: InteriorUi | null = null;
export function setInterior(f: Factory | null): void { factory = f; }
/** For tests: what the house you are in shows, or null. */
export const interiorInfo = (): unknown => (open ? { ...(open.info() as object), ...where?.() } : null);
let where: (() => object) | null = null;

/** One project of the town: what it takes, how far it is, and what it does. */
const project = (p: LifePlan, l: Life, b: Build): string => {
  const up = l.built.includes(b.id), laid = l.laid.includes(b.id), need = stillNeeds(l, b), any = Object.keys(need.things).some((id) => has(l, id)), n = Math.min(need.coins, l.living!.coins, Math.ceil((b.coins ?? 0) / 4));
  const parts = [...Object.entries(b.cost ?? {}).map(([id, k]) => [gaveTo(l, b.id, id), k]), [gaveTo(l, b.id, 'coins') / Math.max(1, (b.coins ?? 1) / 4), 4]] as [number, number][], far = Math.round((parts.reduce((x, [a, k]) => x + a / k, 0) / parts.length) * 100);
  const cost = Object.entries(b.cost ?? {}).map(([id, k]) => { const t = nameThing(p, id), got = gaveTo(l, b.id, id); return `<span class="hm-cost${got >= k ? ' full' : has(l, id) ? '' : ' short'}" title="${esc(t.name)}">${t.icon} ${got}<small>/${k}</small> ${esc(t.name.toLowerCase())}</span>`; }).join(' ');
  return `<section class="pl-plan${up ? ' up' : ''}"><div class="tw-ico">${b.icon ?? '🏘️'}</div><div><b>${esc(b.name)}</b> ${up ? '<span class="chip lv-new">Built</span>' : laid ? '<span class="chip lv-new">Stands in the morning</span>' : ''}
    <span class="muted">${esc(up || laid ? b.text ?? '' : b.about ?? '')}</span>${up || laid ? '' : `<span>${esc(b.text ?? '')}</span><div>${cost} <span class="hm-cost${need.coins ? '' : ' full'}">🪙 ${gaveTo(l, b.id, 'coins')}<small>/${b.coins}</small></span></div>
    <div class="st-level"><span class="st-bar"><i style="width:${far}%"></i></span><small>${far}%</small></div>
    <div class="pl-give"><button class="btn tiny" id="gt-${b.id}" ${any ? '' : 'disabled'}>Hand in what you have</button><button class="btn tiny secondary" id="gc-${b.id}" ${n > 0 ? '' : 'disabled'}>${need.coins ? `Put in 🪙 ${n > 0 ? n : Math.min(need.coins, Math.ceil((b.coins ?? 0) / 4))}` : 'Paid'}</button></div>`}</div></section>`;
};

export interface PlaceOptions { content: StoryContent; play: StoryPlay; world: World; name: (npc: string) => string; look: Look; said: () => string; /** The key that does things, as a picture. */ key: () => string; /** Something for the middle of the picture. */ flash: (html: string) => void; onClose: () => void }
export function openPlace(o: PlaceOptions): Sheet {
  const p = o.content.life!, s = o.play.run.state, l = s.life!, v = l.living!, act = o.play.place, x = placeBy(p, o.play.run.place!), w = o.world;
  const root = document.createElement('div');
  root.id = 'tw-place';
  root.className = 'ui screen full tw-house';
  document.body.appendChild(root);
  const canvas = document.createElement('canvas');
  canvas.id = 'place-room';
  root.appendChild(canvas);
  try { open = factory?.(canvas, x.art, x.keeper, { you: o.look, courier: o.content.courier }) ?? null; } catch (err) { console.warn('interior', err); open = null; }
  const room = open;
  if (room) root.classList.add('hm-3d'); else canvas.remove();
  const ui = document.createElement('div');
  ui.className = 'hm-ui';
  root.appendChild(ui);
  /** What you have gone up to (its panel is open), or nothing: then you walk about. */
  let shown: SpotKind | null = null, near: Spot | undefined, walk = comeIn();
  let alive = true, over: Sheet | null = null, note = '', page: ReturnType<typeof readPage>, last: string | null = null;
  const who = act.who(w);

  const personRow = (id: string) => {
    const ready = lessonWith(o.content, o.play.run, id), guest = visitorOn(p, s.n) === id;
    return `<div class="lv-row${ready ? ' lv-ask' : ''}"><span class="tw-ico">${ready ? '🎓' : guest ? '☕' : '💬'}</span><p><b>${esc(o.name(id))} <span class="pl-hearts">${'♥'.repeat(heartsOf(l, id))}</span></b><span>${ready ? 'Can show you something new.' : `${esc(getNpcDef(id).title)}${guest ? '. At the café today.' : '.'}`}</span></p><button class="btn small${ready ? '' : ' secondary'}" id="tk-${id}">${ready ? 'Learn' : 'Talk'}</button></div>`;
  };
  const menuRow = (m: MenuItem) => { const had = hadToday(l, m); return `<div class="tw-row"><span class="tw-ico">${m.icon}</span><p><b>${esc(m.name)}</b><span>${esc(m.text)}</span></p><button class="btn tiny" id="mn-${m.id}" ${had || v.coins < m.price ? 'disabled' : ''}>${had ? (m.parcel ? 'On its way' : 'Had today') : `🪙 ${m.price}`}</button></div>`; };
  /** What a coin can do for everybody, on the next day. */
  const treats = () => { const next = treatNext(p, l); return `<h3>For the whole town</h3><p class="muted">Noora knows whom to ask. It is on tomorrow, and it is on you.</p><div class="tw-list">${p.living!.treats.map((t) => { const wait = treatWait(l, t.id); return `<div class="tw-row"><span class="tw-ico">${t.icon}</span><p><b>${esc(t.name)}</b><span>${esc(t.text)}</span></p><button class="btn tiny" id="tr-${t.id}" ${next || wait || v.coins < t.price ? 'disabled' : ''}>${next === t ? 'Tomorrow' : wait ? `In ${wait} day${wait > 1 ? 's' : ''}` : `🪙 ${t.price}`}</button></div>`; }).join('')}</div>`; };
  const hall: Hall = { art: x.art, keeper: x.keeper, folk: who }, spots = spotsIn(x.art, x.keeper, who, { counter: Boolean(x.menu?.length), shelves: Boolean(x.reads), list: Boolean(x.ledger), board: Boolean(x.board) });
  /** `only`: what belongs to one spot of the room. Without a room to walk in, all of it. */
  const pane = (only?: SpotKind | null) => {
    const on = (k: SpotKind) => !only || only === k;
    const g = x.gossip ? gossip(p, l, s.seed, s.n) : undefined, plans = x.ledger ? projects(p, l) : [], later = x.ledger ? p.builds.filter((b) => b.cost && !plans.includes(b)).length : 0;
    const read = Object.keys(v.book).filter((id) => p.living!.reads.some((r) => r.id === id)).length;
    return `${only ? '' : who.map(personRow).join('')}${!on('counter') || who.includes(x.keeper) ? '' : `<p class="muted">${esc(x.out)}</p>`}
      ${g && on('counter') ? `<p class="pl-heard">👂 At the next table: “What ${esc(o.name(g.npc))} would love? ${nameThing(p, g.item).icon} ${esc(nameThing(p, g.item).name)}. You don't have that from me.”</p>` : ''}
      ${x.menu?.length && on('counter') ? `<h3>At the counter</h3><div class="tw-list">${x.menu.map(menuRow).join('')}</div>${x.art === 'cafe' ? treats() : ''}` : ''}
      ${x.reads && on('shelves') ? `<h3>The shelves <small class="muted">${read} of ${p.living!.reads.length} pages read</small></h3>${page ? `<div class="pl-page"><b>${esc(page.name)}</b><p>${esc(page.text)}</p>${page.skill ? `<small>It makes you think of something: a little practice in ${esc(page.skill.toLowerCase())}.</small>` : ''}</div>` : ''}<p><button class="btn small" id="pl-read" ${v.today.did.read ? 'disabled' : ''}>${v.today.did.read ? 'The bell rang. More tomorrow' : '📖 Read for a while'}</button></p>` : ''}
      ${x.ledger && on('list') ? `<h3>What the town is saving up for <small class="muted">${l.built.filter((id) => p.builds.some((b) => b.cost && b.id === id)).length} of ${p.builds.filter((b) => b.cost).length} built</small></h3><p class="muted">Bring it in bits. What is complete stands the next morning.</p>${[...plans].sort((a, b) => Number(l.built.includes(a.id)) - Number(l.built.includes(b.id))).map((b) => project(p, l, b)).join('')}${later ? `<p class="muted">${later} more on the next page. Halla turns it when some of these are built.</p>` : ''}` : ''}
      ${x.board && only === 'board' && !v.asks.length ? '<h3>On the board</h3><p class="muted">Nobody is asking for anything today.</p>' : ''}${x.board && v.asks.length && on('board') ? `<h3>On the board</h3><div class="tw-list">${v.asks.map((q) => { const a = askBy(p, q.id)!, t = nameThing(p, a.item); return `<div class="tw-row"><span class="tw-ico">${t.icon}</span><p><b>${esc(o.name(a.npc))}: ${a.n > 1 ? `${a.n} × ` : ''}${esc(t.name.toLowerCase())}</b><span>“${esc(a.text)}”</span></p><span class="chip">🪙 ${rewardOf(p, a)} · ${l.bag[a.item] ?? 0}/${a.n}</span></div>`; }).join('')}</div>` : ''}`;
  };
  const render = () => {
    const talk = o.play.run.talk;
    room?.people(who);
    room?.talkTo(talk ? last : null);
    if (talk) { room?.inset(0); talkBox(ui, o.said(), Boolean(talk.replies), say); return; }
    for (const q of o.play.run.learned?.splice(0) ?? []) { o.flash(lessonCard(p, q)); chime(); }
    for (const q of o.play.run.errands?.splice(0) ?? []) if (q.over) { o.flash(questCard(p, q)); chime(); } else if (gotText(p, q)) { note = gotText(p, q); pickupBlip(); }
    if (room && !shown) { room.inset(0); stroll(); return; }
    const top = ui.querySelector('.hm-pane')?.scrollTop ?? 0;
    ui.innerHTML = `<div class="card home-card pl-card"><div class="shop-head"><h2>${esc(x.name)}</h2><div class="shop-pills"><span class="chip">${coins(v.coins)}</span></div></div><p class="muted pl-about">${esc(x.about)}</p>
      <div class="hm-pane">${pane(room ? shown : null)}</div><div class="hm-note">${note}</div><div class="sticky-foot"><button class="btn secondary" id="${room ? 'pl-back' : 'pl-out'}" data-back>${room ? 'Back' : 'Go out'}</button></div></div>`;
    ui.querySelector('.hm-pane')!.scrollTop = top;
    if (room) room.inset(Math.max(0, window.innerWidth - ui.querySelector('.hm-pane')!.getBoundingClientRect().left));
    const on = (id: string, f: () => void) => ui.querySelector(`#${CSS.escape(id)}`)?.addEventListener('click', keepFocus(() => { f(); if (alive) render(); }));
    for (const id of who) on(`tk-${id}`, () => speak(id));
    on('pl-back', () => { shown = null; note = ''; });
    for (const m of x.menu ?? []) on(`mn-${m.id}`, () => { if (act.order(m.id)) { note = `${m.icon} ${esc(m.text)}`; room?.serve(m.cup ? 'espresso' : m.gives ? Object.keys(m.gives)[0] : { cinnamon: 'bun', hot_roll: 'loaf', mead: 'jam', smoke_plate: 'smoked_mackerel' }[m.id]); pickupBlip(); } });
    for (const t of p.living!.treats) on(`tr-${t.id}`, () => { if (act.treat(t.id)) { note = `${t.icon} ${esc(t.name)}: tomorrow. Noora has already told four people.`; o.flash(`<div class="ray"></div><div class="big">${t.icon}</div><small>Tomorrow</small><b>${esc(t.name)}</b><span>For everybody, from you.</span>`); chime(); } });
    on('pl-read', () => { page = act.read(); pageTurn(); });
    for (const b of p.builds) for (const what of ['things', 'coins'] as const) on(`${what === 'things' ? 'gt' : 'gc'}-${b.id}`, () => {
      const got = act.chip(b.id, what), said = Object.entries(got).map(([id, n]) => (id === 'coins' ? `🪙 ${n}` : `${nameThing(p, id).icon} ${n}`)).join(' · ');
      if (!said) return;
      if (l.laid.includes(b.id)) { note = `${b.icon} That was the last bit. ${esc(b.name)}: they start before it gets light.`; o.flash(`<div class="ray"></div><div class="big">${b.icon}</div><small>All there</small><b>${esc(b.name)}</b><span>It stands in the morning. ${esc(b.text ?? '')}</span>`); chime(); }
      else { note = `${said} for ${esc(b.name.toLowerCase())}. Halla writes it down, twice.`; pickupBlip(); }
    });
    on('pl-out', shut);
  };
  const speak = (id: string) => {
    last = id; note = '';
    const got = act.talk(w, id);
    if (got === undefined || got === 'lesson') return;
    room?.talkTo(id);
    over = openPerson({ content: o.content, play: o.play, name: o.name, hello: got || chatOf(p, id, s.seed, s.n) || '', onClose: () => {
      over = null;
      // An hour's help, asked for in here, is done in here.
      if (o.play.run.busy === 'work') over = openWork({ content: o.content, play: o.play, world: w, onClose: () => { over = null; if (alive) render(); } });
      if (alive) render();
    } });
  };

  // ---- On your feet: a stick, the keys, or a tap on the floor or on what you want.
  const taught = (id: string) => Boolean(lessonWith(o.content, o.play.run, id));
  const ICON: Record<SpotKind, string> = { door: '🚪', person: '💬', counter: x.art === 'cafe' ? '☕' : '🪙', shelves: '📖', list: '📋', board: '📌' };
  const DO: Record<SpotKind, string> = { door: 'Go out', person: '', counter: 'See what there is', shelves: 'Look along the shelves', list: "Read the town's list", board: 'Look at the board' };
  const wants = (q: Spot) => (q.kind === 'person' ? (taught(q.id) ? `Learn from ${esc(o.name(q.id))}` : `Talk to ${esc(o.name(q.id))}`) : DO[q.kind]);
  const strolling = () => alive && Boolean(room) && !shown && !over && !o.play.run.talk;
  /** What is on the screen while you walk: the name of the house, a small sign over everything, and what the button would do. */
  const stroll = () => {
    near = spotNear(spots, walk);
    ui.innerHTML = `<div class="card home-card pl-card pl-walk"><div class="shop-head"><h2>${esc(x.name)}</h2><div class="shop-pills"><span class="chip">${coins(v.coins)}</span></div></div><p class="muted pl-about">${esc(x.about)}</p>
      <div class="pl-signs">${spots.map((q) => `<span class="pl-sign${q.kind === 'person' && taught(q.id) ? ' learn' : ''}" role="button" id="go-${q.id}">${q.kind === 'person' && taught(q.id) ? '🎓' : ICON[q.kind]}${q.kind === 'person' ? ` ${esc(o.name(q.id))}` : ''}</span>`).join('')}</div>
      <div class="hm-note">${note}</div><div class="pl-foot"></div><span class="btn secondary" role="button" id="pl-out" data-back>Go out</span></div>`;
    for (const q of spots) ui.querySelector(`#${CSS.escape(`go-${q.id}`)}`)!.addEventListener('click', () => { if (strolling()) walk = headFor(hall, walk, q.x, q.z, q.id); });
    ui.querySelector('#pl-out')!.addEventListener('click', shut);
    offer(true);
  };
  const offer = (always = false) => {
    const now = spotNear(spots, walk), foot = ui.querySelector('.pl-foot');
    if (!foot || (now === near && !always)) return;
    near = now;
    foot.innerHTML = now ? `<button class="btn" id="pl-do" data-pad-start><b class="pl-key">${o.key()}</b> ${wants(now)}</button>` : '<span class="muted">Walk about, or point at something.</span>';
    foot.querySelector('#pl-do')?.addEventListener('click', () => { if (near) use(near); });
    for (const q of spots) ui.querySelector(`#${CSS.escape(`go-${q.id}`)}`)?.classList.toggle('on', q === now);
  };
  const use = (q: Spot) => {
    if (!strolling()) return;
    walk = { ...walk, way: [], speed: 0, face: Math.atan2(q.at[0] - walk.x, q.at[1] - walk.z) };
    delete walk.to;
    room!.you(walk);
    held.clear();
    note = '';
    if (q.kind === 'door') { shut(); return; }
    if (q.kind === 'person') { speak(q.id); if (o.play.run.talk) render(); return; }
    shown = q.kind;
    render();
    ui.querySelector<HTMLElement>('.hm-pane button:not([disabled])')?.focus({ preventScroll: true });
  };
  const held = new Set<string>(), DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
  const onKey = (e: KeyboardEvent) => {
    if (document.getElementById('settings')?.classList.contains('show') || over || o.play.run.talk || !room) return;
    const dir = (Object.keys(DIRS) as (keyof typeof DIRS)[]).find((d) => keyIs(e.code, d));
    // (To walk off is to have seen enough of a panel.)
    if (dir) { e.preventDefault(); held.add(dir); if (shown) { shown = null; note = ''; render(); } return; }
    if (shown || e.repeat || !(keyIs(e.code, 'interact') || e.code === 'Enter' || e.code === 'Space')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (near) use(near);
  };
  const onUp = (e: KeyboardEvent) => { for (const d of Object.keys(DIRS) as (keyof typeof DIRS)[]) if (keyIs(e.code, d)) held.delete(d); };
  const onBlur = () => held.clear();
  let raf = 0, clock = 0;
  const step = (t: number) => {
    if (!alive || !room) return;
    raf = requestAnimationFrame(step);
    const dt = Math.min(0.05, clock ? (t - clock) / 1000 : 0);
    clock = t;
    ui.classList.toggle('busy', Boolean(over));
    if (!strolling() || document.getElementById('settings')?.classList.contains('show')) { if (walk.speed) { walk = { ...walk, speed: 0 }; room.you(walk); } return; }
    let gx = 0, gz = 0;
    for (const d of held) { gx += DIRS[d as keyof typeof DIRS][0]; gz += DIRS[d as keyof typeof DIRS][1]; }
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((q) => q && q.connected);
    if (pad) { const q = applyDeadzone(pad.axes[0] ?? 0, -(pad.axes[1] ?? 0)); gx += q.x + (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0); gz += -q.y + (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0); }
    const len = Math.max(1, Math.hypot(gx, gz)), a = room.yaw(), c = Math.cos(a), n = Math.sin(a);
    walk = walkStep(hall, walk, { x: (gx * c + gz * n) / len, z: (gz * c - gx * n) / len }, dt);
    room.you(walk);
    for (const q of spots) { const el = ui.querySelector<HTMLElement>(`#${CSS.escape(`go-${q.id}`)}`); if (!el) continue; const at = q.kind === 'door' ? room.project(-3.2, 1.7, 1.45) : q.kind === 'person' ? room.project(q.at[0], 2.05, q.at[1]) : q.kind === 'counter' ? room.project(q.at[0], 1.35, q.at[1]) : room.project(q.at[0], 1.75, q.at[1]); el.style.transform = `translate(-50%, -100%) translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`; }
    offer();
    const there = arrived(spots, walk);
    if (there) use(there);
  };
  if (room) {
    // A few steps in, away from the door: a second press of the button that brought you in does not take you out.
    walk = headFor(hall, walk, -1.3, 0.9);
    room.you(walk);
    room.tapped((at) => { if (shown) { shown = null; note = ''; render(); } if (strolling()) walk = headFor(hall, walk, at.x, at.z); });
    window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onUp, true); window.addEventListener('blur', onBlur);
    raf = requestAnimationFrame(step);
    where = () => ({ you: [walk.x, walk.z], near: near?.id ?? null, shown });
  }
  const say = (i: number) => { if (!alive || !o.play.run.talk) return; o.play.home.say(w, i); render(); };
  const fit = () => { if (!over) render(); };
  window.addEventListener('resize', fit);
  const stop = talkKeys(() => alive && !over && o.play.run.talk ? o.play.run.talk : undefined, say);
  function shut(): void {
    if (!alive) return;
    alive = false;
    over?.close();
    stop();
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onUp, true); window.removeEventListener('blur', onBlur);
    where = null;
    window.removeEventListener('resize', fit);
    act.leave();
    room?.dispose();
    if (open === room) open = null;
    leave(root);
    o.onClose();
  }
  render();
  return { close: shut };
}
