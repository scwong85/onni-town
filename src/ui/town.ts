/**
 * Town life: the room you live in, above the post office. A bench to make and mend at, a stove, a table for somebody
 * you asked to supper, spots to put things you found, and a bed, which is what ends a day. It draws over the game
 * (`#home`, the same screen the evening at home uses); the town waits meanwhile.
 */
import { findChime, pageTurn, pickupBlip } from './audio';
import { keepFocus, leave } from './feel';
import { livedInRoom, type HomeRoomUi } from './home';
import type { PetKind } from '../sim/content';
import { atTable, dayOf, penFriends } from '../sim/story';
import type { StoryContent } from '../sim/story';
import type { StoryPlay } from '../sim/storyworld';
import { affords, answerText, canInvite, slotsNow, dishes, dishOf, has, INVITE, mattersFor, opened, recipes, thingOf, type Drawer, type LifePlan, type Thing } from '../sim/town';
import type { Answer, Life } from '../sim/storyslot';
import { keyIs } from '../input/keymap';
import type { World } from '../sim/world';
import type { Look } from '../sim/content';
import { bindHouse, catalogueHtml, pagesHtml, rankHtml, workHtml, type HousePage } from './house';
import { crateHtml, kitchenHtml, openStove } from './living';
import { bakesNow, brewsNow, sellable, shutRecipes, skillPlan } from '../sim/living';
import { createViewer, lifePictures, modelFor, type Viewer } from '../render/lifemodels';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const INVITATION = { icon: '💌', name: 'Invitation', about: '"Supper, at mine. Bring nothing." Give it to somebody.' } as const;
/** Anything in the bag, by id. */
export const nameThing = (p: LifePlan, id: string): { icon: string; name: string; about: string } => {
  const t = thingOf(p, id);
  return id === INVITE ? INVITATION : { icon: t?.icon ?? '❔', name: t?.name ?? id, about: t?.about ?? '' };
};

/** The bag as a list with a line on each thing (the notebook's page). */
export const bagHtml = (p: LifePlan, l: Life): string => Object.entries(l.bag).map(([id, n]) => { const t = nameThing(p, id); return `<li><span class="tw-ico">${t.icon}</span><span><b>${esc(t.name)}${n > 1 ? ` ×${n}` : ''}</b><br><span class="muted">${esc(thingOf(p, id)?.use?.text ?? t.about)}</span></span>${thingOf(p, id)?.use && l.living ? `<button class="btn tiny" id="use-${id}" ${l.living.today.used?.includes(id) ? 'disabled' : ''}>${l.living.today.used?.includes(id) ? 'Used' : 'Use'}</button>` : ''}</li>`; }).join('');

const said = (s: string) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
/** A letter that came back: what they wrote, on their own paper, and what was in it. */
export const answerHtml = (p: LifePlan, a: Answer, name: (id: string) => string, me: string): string => {
  const { text, sends } = answerText(p, a), got = Object.entries(sends).map(([id, n]) => { const t = nameThing(p, id); return `${t.icon} ${esc(t.name)}${n > 1 ? ` ×${n}` : ''}`; }).join(' · ');
  return `<div class="tw-letter ${p.post!.people[a.from]!.paper}"><p>Dear ${esc(me)},</p>${text.map((x) => `<p>${said(x)}</p>`).join('')}<p class="tw-sign">${esc(name(a.from))}</p></div>${got ? `<p class="muted">In the envelope: ${got}</p>` : ''}`;
};

/** What is said indoors: the words in a card at the bottom, and a way on (`say(-1)`) or the answers (`say(n)`). */
export function talkBox(ui: HTMLElement, said: string, asks: boolean, say: (i: number) => void): void {
  ui.innerHTML = `<div class="tw-talk card" id="tw-talk">${said}<button class="btn tiny" id="tw-next" data-pad-start>Go on</button></div>`;
  const box = ui.querySelector<HTMLElement>('#tw-talk')!;
  box.querySelector('.next')?.remove();
  ui.querySelector<HTMLElement>('#tw-next')!.style.display = asks ? 'none' : '';
  ui.querySelector('#tw-next')!.addEventListener('click', (e) => { e.stopPropagation(); say(-1); });
  box.addEventListener('click', () => { if (!asks) say(-1); });
  box.querySelectorAll<HTMLElement>('[data-reply]').forEach((b, i) => { b.tabIndex = 0; b.classList.add('tw-reply'); b.setAttribute('role', 'button'); b.dataset.nav = ''; if (!i) b.setAttribute('data-pad-start', ''); b.addEventListener('click', (e) => { e.stopPropagation(); say(Number(b.dataset.reply)); }); });
  if (asks) box.querySelector<HTMLElement>('[data-reply]')?.focus({ preventScroll: true });
}
/** ...and the keys for it. Gives back what takes them away again. */
export function talkKeys(talk: () => { replies?: unknown[] | null | undefined } | undefined, say: (i: number) => void): () => void {
  const onKey = (e: KeyboardEvent) => {
    const t = talk();
    if (!t || document.getElementById('settings')?.classList.contains('show')) return;
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (t.replies ? n < 0 || n >= t.replies.length : !(keyIs(e.code, 'interact') || e.code === 'Space') || (e.target as HTMLElement)?.id === 'tw-next') return;
    e.preventDefault();
    say(t.replies ? n : -1);
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

export interface HouseOptions {
  content: StoryContent;
  play: StoryPlay;
  world: World;
  name: (npc: string) => string;
  /** What you are called. */
  me: string;
  /** Your look and the animal that lives with you, for the room. */
  look: Look;
  pet?: string;
  /** The words at the table now, as the dialogue box writes them. */
  said: () => string;
  /** The house was left: out of the door, or into bed. */
  onClose: () => void;
}
const DRAWERS: [Drawer, string, string][] = [['mat', '🪵', 'Materials'], ['gear', '🧰', 'Tools and wear'], ['day', '🌤️', 'For the day'], ['home', '🏠', 'For the room'], ['gift', '🎁', 'To give or sell'], ['larder', '🫙', 'The larder']];
type Tab = 'room' | 'bench' | 'table' | 'desk' | 'stove' | 'crate';

export function openHouse(o: HouseOptions): { close: () => void } {
  const p = o.content.life!, l = o.play.run.state.life!, home = o.play.home, w = o.world, living = p.living && l.living;
  const root = document.createElement('div');
  root.id = 'home';
  root.className = 'ui screen full tw-house';
  document.body.appendChild(root);
  const canvas = document.createElement('canvas');
  canvas.id = 'home-room';
  root.appendChild(canvas);
  const slots = slotsNow(p, l);
  const room: HomeRoomUi | null = livedInRoom(canvas, slots as never, o.pet ? [{ kind: o.pet as PetKind, courier: o.content.courier, slot: 0 }] : [], { you: o.look, courier: o.content.courier, works: living ? living.works : [] });
  if (room) root.classList.add('hm-3d'); else canvas.remove();
  const ui = document.createElement('div');
  ui.className = 'hm-ui';
  root.appendChild(ui);
  const painted = () => { const c = living && living.works.includes('paint') && p.living!.paints.find((x) => x.id === living.paint); if (c) room?.paint(c.wall, c.low); };
  painted();
  let tab: Tab = 'room', page: HousePage = 'now', note = '', sure = false, drawer: Drawer = 'mat', result: { id: string; n: number; fresh: boolean } | null = null, turning: Viewer | null = null;
  /** The letter as it lies on the desk. */
  const draft: { to?: string; about?: string; paper: string; with?: string } = { paper: 'plain' };

  const cost = (from: Readonly<Partial<Record<string, number>>>) => Object.entries(from).map(([id, n]) => { const t = nameThing(p, id); return `<span class="hm-cost${has(l, id, n!) ? '' : ' short'}" title="${esc(t.name)}">${t.icon} ${l.bag[id] ?? 0}<small>/${n}</small></span>`; }).join(' ');
  const model = (id: string) => { const m = thingOf(p, id)?.model ?? id; return m === 'chime' ? 'mobile' : m; };
  const roomPane = () => {
    if (living && page !== 'now') return pagesHtml(l, page) + (page === 'work' ? workHtml(p, l) : catalogueHtml(p, l, o.play.run.state.n));
    const here = slots.map((s) => ({ s, id: l.room[s.id] })), loose = Object.keys(l.bag).filter((id) => thingOf(p, id)?.place);
    const free = (id: string) => slots.some((s) => s.kind === thingOf(p, id)!.place && !l.room[s.id]);
    return `${living ? pagesHtml(l, page) + rankHtml(p, l) : ''}${here.some((x) => x.id) ? `<h3>In the room</h3><div class="tw-list">${here.filter((x) => x.id).map(({ s, id }) => { const t = nameThing(p, id!); return `<div class="tw-row"><span class="tw-ico">${t.icon}</span><b>${esc(t.name)}</b><button class="btn tiny secondary" id="take-${s.id}">Into the bag</button></div>`; }).join('')}</div>` : '<p class="muted">A bed, a stove, a table and two stools. The rest is up to you.</p>'}
      ${loose.length ? `<h3>You could put up</h3><div class="tw-list">${loose.map((id) => { const t = nameThing(p, id); return `<div class="tw-row"><span class="tw-ico">${t.icon}</span><b>${esc(t.name)}</b><button class="btn tiny" id="put-${id}" ${free(id) ? '' : 'disabled'}>${free(id) ? { shelf: 'On a shelf', wall: 'On the wall', floor: 'On the floor' }[thingOf(p, id)!.place!] : 'No space left'}</button></div>`; }).join('')}</div>` : ''}
      <p class="muted">Whoever comes to supper will look at what you keep.</p>`;
  };
  const benchPane = () => `<div class="hm-grid">${recipes(p, l).map((t) => { const ok = affords(l, t.from!); return `<div class="hm-card"><div class="hm-big">${t.icon}</div><b>${esc(t.name)}</b><div class="muted">${esc(t.about ?? '')}</div><div>${cost(t.from!)}</div>${l.bag[t.id] ? `<div class="muted">${l.bag[t.id]} in your bag</div>` : ''}<div><button class="btn tiny" id="make-${t.id}" ${ok ? '' : 'disabled'}>${t.after ? 'Mend' : 'Make'}</button></div></div>`; }).join('')}</div>`;
  /** Life without an end: the bench has drawers, and what your hands have just made turns about on top. */
  const drawers = () => {
    const all = recipes(p, l).filter((t) => t.group), mine = (g: Drawer) => all.filter((t) => t.group === g), shut_ = shutRecipes(p, l, drawer), first = new Map<string, number>(), v = living!;
    for (const t of shut_) first.set(t.need![0], (first.get(t.need![0]) ?? 0) + 1);
    const used = v.today.used ?? [];
    const card = (t: Thing) => { const ok = affords(l, t.from!), q = t.gear ?? t.use; return `<div class="hm-card">${pics.get(t.id) ? `<img class="tw-pic" src="${pics.get(t.id)}" alt="">` : `<div class="hm-big">${t.icon}</div>`}<b>${esc(t.name)}${(t.makes ?? 1) > 1 ? ` ×${t.makes}` : ''}</b><div class="muted">${esc(q ? q.text : t.about ?? '')}${t.cosy ? ` 🏠 +${t.cosy}` : ''}</div><div>${cost(t.from!)}</div>${l.bag[t.id] ? `<div class="muted">${l.bag[t.id]} in your bag</div>` : ''}<div><button class="btn tiny" id="make-${t.id}" ${ok ? '' : 'disabled'}>${t.after ? 'Mend' : 'Make'}</button>${t.use && l.bag[t.id] ? `<button class="btn tiny secondary" id="use-${t.id}" ${used.includes(t.id) ? 'disabled' : ''}>${used.includes(t.id) ? 'Used today' : 'Use'}</button>` : ''}</div></div>`; };
    const list = mine(drawer), pics = lifePictures(list.map((t) => t.id)), own = v.tools.filter((id) => thingOf(p, id)?.gear);
    return `<div class="tw-chips tw-drawers">${DRAWERS.map(([g, icon, name]) => `<button class="btn tiny secondary${drawer === g ? ' on' : ''}" id="dr-${g}" aria-pressed="${drawer === g}">${icon} ${name} <small>${mine(g).filter((t) => affords(l, t.from!)).length || ''}</small></button>`).join('')}</div>
      ${result ? `<div class="tw-made"><canvas class="lv-show" id="tw-turn"></canvas><p><b>${esc(nameThing(p, result.id).name)}${result.n > 1 ? ` ×${result.n}` : ''}</b>${result.fresh ? ' <span class="chip lv-new">New!</span>' : ''}<br><span class="muted">${esc(nameThing(p, result.id).about)}</span></p></div>` : ''}
      ${drawer === 'gear' && own.length ? `<p class="tw-own">In use: ${own.map((id) => `<span class="chip" title="${esc(thingOf(p, id)!.gear!.text)}">${thingOf(p, id)!.icon} ${esc(thingOf(p, id)!.name)}</span>`).join(' ')}</p>` : ''}
      <div class="hm-grid">${list.map(card).join('')}</div>${list.length || shut_.length ? '' : '<p class="muted">You have made everything there is to make here.</p>'}
      ${[...first].map(([id, n]) => `<p class="muted">🔒 ${n} more with ${esc(o.name(skillPlan(p, id).teacher))}'s lessons: ${esc(skillPlan(p, id).name.toLowerCase())}, level ${Math.min(...shut_.filter((t) => t.need![0] === id).map((t) => t.need![1]))}.</p>`).join('')}`;
  };
  const tablePane = () => {
    const guest = home.guest(), done = o.play.run.supped;
    const say = done ? 'Two bowls in the basin.' : guest ? `<b>${esc(o.name(guest))}</b> is coming to supper tonight.${l.dish ? '' : ' What will there be?'}` : has(l, INVITE) ? 'The invitation is in your bag. Give it to somebody: talk to them and open your bag.' : living ? 'Nobody is coming tonight. Talk to somebody, and ask them.' : 'One stool is yours. The other one is for somebody.';
    return `<p>${say}</p>${canInvite(l) && !living && !done ? '<p><button class="btn small" id="invite">💌 Write an invitation</button></p>' : ''}
      ${done ? '' : `<h3>On the stove</h3><div class="hm-grid">${dishes(p, l).map((d) => { const on = l.dish === d.id, ok = affords(l, d.from); return `<div class="hm-card${on ? ' pinned' : ''}"><div class="hm-big">${d.icon}</div><b>${esc(d.name)}</b><div class="muted">${esc(d.about ?? '')}</div><div>${cost(d.from)}</div><div><button class="btn tiny" id="cook-${d.id}" ${ok && !on ? '' : 'disabled'}>${on ? 'On the table' : 'Make it'}</button></div></div>`; }).join('')}</div>`}`;
  };
  const deskPane = () => {
    const post = p.post!, came = [...l.answers].reverse().map((a, i) => `<details class="tw-came"${i ? '' : ' open'}><summary>From ${esc(o.name(a.from))}, day ${a.n}</summary>${answerHtml(p, a, o.name, o.me)}</details>`).join('');
    const kept = came ? `<h3>Letters you got</h3>${came}` : '';
    if (l.post) return `<p>✉️ Your letter to <b>${esc(o.name(l.post.to))}</b> is in the box downstairs. The answer comes in the morning.</p>${kept}`;
    const friends = penFriends(o.content, o.play.run.state).filter((id) => mattersFor(p, l, id).length);
    if (!friends.length) return `<p class="muted">${penFriends(o.content, o.play.run.state).length ? 'You have written everything that you had to say. For now.' : 'Nobody could bring you an answer now.'}</p>${kept}`;
    if (!friends.includes(draft.to ?? '')) delete draft.to;
    const about = draft.to ? mattersFor(p, l, draft.to) : [];
    if (!about.includes(draft.about ?? '')) delete draft.about;
    const chip = (id: string, on: boolean, text: string, off = false) => `<button class="btn tiny secondary${on ? ' on' : ''}" id="${id}" aria-pressed="${on}" ${off ? 'disabled' : ''}>${text}</button>`;
    const row = (title: string, html: string) => `<h3>${title}</h3><div class="tw-chips">${html}</div>`;
    const loose = Object.keys(l.bag).filter((id) => thingOf(p, id)?.kind === 'mat'), paper = post.papers.find((x) => x.id === draft.paper)!, matter = post.matters.find((m) => m.id === draft.about);
    if (draft.with && !loose.includes(draft.with)) delete draft.with;
    const need = { ...(paper.from ?? {}) } as Record<string, number>;
    if (draft.with) need[draft.with] = (need[draft.with] ?? 0) + 1;
    return `${row('To whom?', friends.map((id) => chip(`to-${id}`, draft.to === id, esc(o.name(id)))).join(''))}
      ${draft.to ? row('About what?', about.map((id) => chip(`about-${id}`, draft.about === id, esc(post.matters.find((m) => m.id === id)!.name))).join('')) : ''}
      ${matter ? `${row('On what?', post.papers.map((x) => chip(`paper-${x.id}`, draft.paper === x.id, `${esc(x.name)}${x.from ? ` ${cost(x.from)}` : ''}`, !affords(l, x.from ?? {}))).join(''))}
        ${row('Anything in the envelope?', chip('with-none', !draft.with, 'Only the letter') + loose.map((id) => { const t = nameThing(p, id); return chip(`with-${id}`, draft.with === id, `${t.icon} ${esc(t.name)}`); }).join(''))}
        <div class="tw-letter ${draft.paper}"><p>Dear ${esc(o.name(draft.to!))},</p><p>${esc(matter.text)}</p><p class="tw-sign">${esc(o.me)}</p></div>
        <p><button class="btn" id="post-it" ${affords(l, need) ? '' : 'disabled'}>📮 Put it in the box</button></p>` : ''}${kept}`;
  };
  const render = () => {
    const talk = o.play.run.talk, late = home.evening(w), guest = home.guest();
    room?.setPlaced(Object.fromEntries(Object.entries(l.room).flatMap(([s, id]): [string, string][] => (id ? [[s, model(id)]] : []))));
    room?.setSpots(false, null);
    room?.table(talk && w.state ? atTable(o.content, o.play.run) : [], Boolean(l.dish) || Boolean(talk));
    if (talk) {
      room?.inset(0);
      talkBox(ui, o.said(), Boolean(talk.replies), say);
      return;
    }
    const tabs: [Tab, string][] = [['room', 'Room'], ['bench', 'Bench'], ['table', 'Table'], ...(p.post && opened(l, 'letters') ? [['desk', 'Desk'] as [Tab, string]] : []), ...(living ? [['stove', '🔥 Stove'], ['crate', '📦 Crate']] as [Tab, string][] : [])], left = w.state.parcels.filter((q) => !q.delivered).length;
    ui.innerHTML = `<div class="card home-card">
      <div class="shop-head"><h2>Above the post office</h2><div class="shop-pills"><span class="chip">${late ? '🌙 evening' : '☀️ day'}</span></div></div>
      <div class="hm-bag">${Object.entries(l.bag).map(([id, n]) => { const t = nameThing(p, id); return `<span class="chip" title="${esc(t.name)}">${t.icon}${n > 1 ? ` ${n}` : ''}</span>`; }).join('') || '<span class="muted">Your bag is empty.</span>'}</div>
      <div class="hm-tabs">${tabs.map(([id, t]) => `<button class="btn tiny${tab === id ? ' on' : ''}" id="tab-${id}">${t}${id === 'table' && guest && !l.dish ? '<span class="hm-dot"></span>' : ''}</button>`).join('')}</div>
      <div class="hm-pane">${tab === 'room' ? roomPane() : tab === 'bench' ? (living ? drawers() : benchPane()) : tab === 'desk' ? deskPane() : tab === 'stove' ? kitchenHtml(p, l) : tab === 'crate' ? crateHtml(p, l, o.play.run.state) : tablePane()}</div>
      <div class="hm-note">${note}</div>
      <div class="sticky-foot"><button class="btn secondary" id="home-done">Go out</button>
        ${!late ? '<button class="btn secondary" id="wait">Wait for evening</button>' : ''}
        ${home.canWalk(w) ? '<button class="btn secondary" id="walk">🌙 Out into the night</button>' : ''}
        ${guest && late ? `<button class="btn" id="supper" ${l.dish ? '' : 'disabled title="There is nothing on the table yet"'}>Open the door to ${esc(o.name(guest))}</button>` : `<button class="btn" id="bed" ${guest ? 'disabled title="Somebody is coming"' : ''}>${sure ? 'Sure? It is still light' : `${esc(dayOf(o.content, o.play.run.state).evening ?? 'Go to bed')}${left ? ` <span class="muted">(${left} ${left === 1 ? 'piece' : 'pieces'} of mail for tomorrow)</span>` : ''}`}</button>`}</div></div>`;
    turning?.dispose(); turning = null;
    const turn = ui.querySelector<HTMLCanvasElement>('#tw-turn'), shape = result && modelFor(result.id);
    if (turn && shape) { turning = createViewer(turn); turning.show(shape); } else turn?.remove();
    const pane = ui.querySelector<HTMLElement>('.hm-pane');
    if (room && pane) room.inset(Math.max(0, window.innerWidth - pane.getBoundingClientRect().left));
    const on = (id: string, f: () => void) => ui.querySelector(`#${CSS.escape(id)}`)?.addEventListener('click', keepFocus(() => { if (id !== 'bed') sure = false; f(); if (alive) render(); }));
    for (const [id] of tabs) on(`tab-${id}`, () => { tab = id; page = 'now'; note = ''; result = null; });
    for (const [g] of DRAWERS) on(`dr-${g}`, () => { drawer = g; note = ''; result = null; });
    for (const t of p.things) {
      on(`make-${t.id}`, () => {
        if (!living) { if (home.make(t.id)) note = `${t.icon} ${esc(t.name)}: done.`; return; }
        const got = home.craft(t.id);
        if (!got) return;
        result = { id: t.id, ...got };
        note = t.gear ? `${t.icon} In use from now on. ${esc(t.gear.text)}` : `${t.icon} ${esc(t.name)}${got.n > 1 ? ` ×${got.n}` : ''}: into the bag.`;
        if (got.fresh) findChime(); else pickupBlip();
      });
      on(`use-${t.id}`, () => { if (home.use(t.id)) note = `${t.icon} ${esc(t.use!.text)}`; });
      on(`put-${t.id}`, () => { if (home.put(t.id)) note = `${t.icon} There. It looks as if it had always been there.`; });
    }
    for (const s of slots) on(`take-${s.id}`, () => { home.pickUp(s.id); note = ''; });
    for (const d of p.dishes) on(`cook-${d.id}`, () => { if (home.cook(d.id)) note = `${d.icon} ${esc(dishOf(p, d.id)!.name)}, for two.`; });
    if (living) {
      for (const id of ['now', 'work', 'cat'] as const) on(`hp-${id}`, () => { page = id; note = ''; });
      bindHouse(p, l, home, on, (x) => { note = x; painted(); pickupBlip(); });
      for (const b of [...bakesNow(p, l), ...brewsNow(p, l)]) on(`bake-${b.id}`, () => { note = ''; at = openStove({ content: o.content, play: o.play, id: b.id, onClose: () => { at = null; if (alive) render(); } }); });
      for (const t of sellable(p, l)) {
        on(`one-${t.id}`, () => { home.pack(t.id); });
        on(`all-${t.id}`, () => { if (home.pack(t.id, true)) note = `${t.icon} Into the crate with it.`; });
        on(`cup-${t.id}`, () => { if (home.drink(t.id)) note = `${t.icon} You drink it at the window. Your feet feel lighter.`; });
      }
      for (const id of Object.keys(living.crate)) on(`out-${id}`, () => { home.unpack(id); });
    }
    on('invite', () => { if (home.invite()) note = '💌 It is in your bag. Who will you give it to?'; });
    for (const id of Object.keys(p.post?.people ?? {})) on(`to-${id}`, () => { draft.to = id; note = ''; });
    for (const m of p.post?.matters ?? []) on(`about-${m.id}`, () => { draft.about = m.id; });
    for (const x of p.post?.papers ?? []) on(`paper-${x.id}`, () => { draft.paper = x.id; });
    for (const id of Object.keys(l.bag)) on(`with-${id}`, () => { draft.with = id; });
    on('with-none', () => { delete draft.with; });
    on('post-it', () => { if (draft.to && draft.about && home.write({ to: draft.to, about: draft.about, paper: draft.paper, ...(draft.with ? { with: draft.with } : {}) })) { note = '📮 It drops, and you hear it land.'; delete draft.about; delete draft.with; draft.paper = 'plain'; pageTurn(); } });
    on('walk', () => { if (home.walk(w)) shut(); });
    on('home-done', () => { home.leave(); shut(); });
    on('wait', () => { home.rest(w); note = 'You sit at the window until the lamps are lit.'; });
    on('supper', () => { if (home.supper(w)) { note = ''; pageTurn(); } });
    on('bed', () => {
      if (!late && !sure) { sure = true; return; }
      if (home.sleep(w)) shut();
    });
  };
  let alive = true, at: { close: () => void } | null = null;
  const say = (i: number) => { if (!alive || !o.play.run.talk) return; home.say(w, i); render(); };
  const stop = talkKeys(() => (alive && o.play.run.talk ? o.play.run.talk : undefined), say);
  const fit = () => render();
  window.addEventListener('resize', fit);
  const shut = () => {
    if (!alive) return;
    alive = false;
    at?.close();
    stop();
    turning?.dispose();
    window.removeEventListener('resize', fit);
    room?.dispose();
    leave(root);
    o.onClose();
  };
  render();
  return { close: shut };
}
