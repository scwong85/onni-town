/**
 * Town life: what your coins can do at home. Work on the house, colours for the walls, and Halla's catalogue of
 * furniture. Three pages under "Room" (ui/town.ts); the rules are in sim/living.ts.
 */
import { cataloguePage, cosiness, nextRank, ownsPiece, ranksOf, worksOpen, workTonight } from '../sim/living';
import { thingOf, type LifePlan } from '../sim/town';
import type { Life } from '../sim/storyslot';
import type { StoryPlay } from '../sim/storyworld';
import { lifePictures } from '../render/lifemodels';
import { coins } from './living';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export type HousePage = 'now' | 'work' | 'cat';
export const pagesHtml = (l: Life, page: HousePage): string => `<div class="tw-chips tw-drawers">${([['now', '🏠', 'As it is'], ['work', '🔨', 'Work on it'], ['cat', '📖', 'The catalogue']] as const).map(([id, icon, name]) => `<button class="btn tiny secondary${page === id ? ' on' : ''}" id="hp-${id}" aria-pressed="${page === id}">${icon} ${name}</button>`).join('')}<span class="chip hs-purse">${coins(l.living!.coins)}</span></div>`;

/** What your room is called, and how far it is to the next name. */
export function rankHtml(p: LifePlan, l: Life): string {
  const n = cosiness(p, l), is = ranksOf(p, l), next = nextRank(p, l), from = is.at(-1)?.from ?? 0;
  return `<div class="hs-rank"><b>🏠 ${n} cosy${is.length ? `: ${esc(is.at(-1)!.name)}` : ''}</b>${next ? `<span class="st-bar"><i style="width:${Math.round(((n - from) / (next.from - from)) * 100)}%"></i></span><small>${next.from - n} more, and it is “${esc(next.name)}”. ${esc(next.text)}</small>` : ''}
    ${is.map((r) => `<small>✓ ${esc(r.text)}</small>`).join('')}</div>`;
}

export function workHtml(p: LifePlan, l: Life): string {
  const v = l.living!, tonight = workTonight(p, l), open = worksOpen(p, l), all = p.living!.works;
  const now = all.find((x) => x.id === 'paint' && v.works.includes('paint')) ? `<h3>The colour of the walls</h3><div class="hs-paints">${p.living!.paints.map((x) => `<button class="hs-paint${(v.paint ?? p.living!.paints[0]!.id) === x.id ? ' on' : ''}" id="pt-${x.id}" aria-pressed="${(v.paint ?? p.living!.paints[0]!.id) === x.id}" style="--w:${x.wall};--l:${x.low}"><i></i>${esc(x.name)}</button>`).join('')}</div>` : '';
  return `${now}<p class="muted">One job at a time. They come when you are asleep, and are gone before you wake up.</p>
    ${[...all].sort((a, b) => Number(v.works.includes(a.id)) - Number(v.works.includes(b.id))).map((w) => {
      const done = v.works.includes(w.id), on = tonight === w, can = open.includes(w) && !tonight;
      return `<section class="pl-plan${done ? ' up' : ''}"><div class="tw-ico">${w.icon}</div><div><b>${esc(w.name)}</b> ${done ? '<span class="chip lv-new">Done</span>' : on ? '<span class="chip lv-new">Tonight</span>' : ''}
        <span class="muted">${esc(done ? w.text : w.about)}</span>${done ? '' : `<span>${esc(w.text)} 🏠 +${w.cosy}</span>${on ? '' : `<div class="pl-give"><button class="btn tiny" id="wk-${w.id}" ${can && v.coins >= w.price ? '' : 'disabled'}>🪙 ${w.price}</button>${open.includes(w) ? '' : `<small class="muted">After: ${esc(all.find((x) => x.id === w.after)!.name.toLowerCase())}</small>`}</div>`}`}</div></section>`;
    }).join('')}`;
}

const SPOT = { shelf: 'for a shelf', wall: 'for the wall', floor: 'for the floor' } as const;
export function catalogueHtml(p: LifePlan, l: Life, n: number): string {
  const v = l.living!, page = cataloguePage(p, n), pics = lifePictures(page.items.map((x) => x.id)), mine = p.living!.catalogue.filter((x) => ownsPiece(l, x.id)).length;
  return `<p class="muted">Page ${page.at + 1} of ${page.of}. ${page.turns === 1 ? 'Another page tomorrow' : `Another page in ${page.turns} days`}. What you order comes with the morning boat. ${mine} of ${p.living!.catalogue.length} are yours.</p>
    <div class="hm-grid hs-shop">${page.items.map(({ id, price }) => { const t = thingOf(p, id)!, own = ownsPiece(l, id), way = v.ordered.includes(id); return `<div class="hm-card${own ? ' pinned' : ''}">${pics.get(id) ? `<img class="tw-pic" src="${pics.get(id)}" alt="">` : `<div class="hm-big">${t.icon}</div>`}<b>${esc(t.name)}</b><div class="muted">${esc(t.about ?? '')}</div><div>🏠 +${t.cosy} <small>${SPOT[t.place!]}</small></div><div><button class="btn tiny" id="ct-${id}" ${own || v.coins < price ? 'disabled' : ''}>${way ? 'On the boat' : own ? 'Yours' : `🪙 ${price}`}</button></div></div>`; }).join('')}</div>`;
}

/** The buttons of both. `on` is the caller's; `say` puts a line under the pane. */
export function bindHouse(p: LifePlan, l: Life, home: StoryPlay['home'], on: (id: string, f: () => void) => void, say: (note: string) => void): void {
  for (const w of p.living!.works) on(`wk-${w.id}`, () => { if (home.work(w.id)) say(`${w.icon} ${esc(w.name)}: they come tonight.`); });
  for (const x of p.living!.paints) on(`pt-${x.id}`, () => { if (home.paint(x.id)) say(`🎨 ${esc(x.name)}. It dries while you look at it.`); });
  for (const x of p.living!.catalogue) on(`ct-${x.id}`, () => { if (home.piece(x.id)) say(`${thingOf(p, x.id)!.icon} ${esc(thingOf(p, x.id)!.name)}: it comes with the morning boat.`); });
}
