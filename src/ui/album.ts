import { pageTurn } from './audio';
import { leave } from './feel';
import { badgeChip, stampAlbumHtml } from './round';
import { badgeDefs } from '../sim/badges';
import { masterTitle, milestones } from '../sim/milestones';
import { getCosmetic, getNpcDef, parcelDefs, scenarioDefs, type ParcelDef } from '../sim/content';
import { commissionDefs, commissionState, type CommissionDef } from '../sim/commissions';
import { lettersArrived, lettersOf } from '../sim/letters';
import { trophyDefs } from '../sim/trophies';
import { getLetter, questDefs, type QuestDef } from '../sim/quests';
import { courierDefs, dayCards, festivalDefs } from '../sim/round';
import { stylesOf } from '../sim/stamps';
import { eventDefs } from '../sim/surprises';
import { RATING_NAMES } from '../sim/scenario';
import type { AlbumFirst, PlayerSave } from '../save/types';

/**
 * M21: the Album, from the title. Everything this save has recorded since M17, in five tabs: Parcels, Favours,
 * Stamps (the Stamp album of graphics PR 9), Days, Couriers and (A5) the Commissions board. Anything not found yet is a silhouette or "???".
 * Plain DOM over the game, like `round.ts`.
 */
export type AlbumTab = 'parcels' | 'favours' | 'stamps' | 'days' | 'scenarios' | 'couriers' | 'commissions';
export const ALBUM_TABS: [AlbumTab, string][] = [['parcels', 'Parcels'], ['favours', 'Favours'], ['stamps', 'Stamps'], ['days', 'Days'], ['scenarios', 'Scenarios'], ['couriers', 'Couriers'], ['commissions', 'Commissions']];

export interface AlbumOptions {
  /** Parcel pictures: a strip of 8 turning views per parcel id (render/parcelshots.ts). Missing ones show an icon. */
  shots?: Record<string, string>;
  /** Courier pictures by id (render/portraits.ts). */
  portraits?: Record<string, string>;
  tab?: AlbumTab;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const courierName = (id: string) => courierDefs.find((c) => c.id === id)?.name ?? id;
const npcName = (id: string) => { try { return getNpcDef(id).name; } catch { return id; } };
const firstLine = (f: AlbumFirst | undefined, verb: string) =>
  f ? `<span class="first">${verb} by ${esc(courierName(f.courier))}, round ${f.round}${f.day ? `, day ${f.day}` : ''}</span>` : '';
const stars = (n: number) => `<span class="stars" aria-label="${n} stars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;

/** Parcels by size (the data has no region): small, medium and large, then the two-person ones. */
const PARCEL_GROUPS: [string, (d: ParcelDef) => boolean][] = [
  ['Letters and small parcels', (d) => d.size === 'small'],
  ['Medium parcels', (d) => d.size === 'medium'],
  ['Large and two-person parcels', (d) => d.size === 'large' || d.size === 'duo'],
];

function parcelsTab(save: PlayerSave, shots: Record<string, string>): string {
  const got = parcelDefs.filter((d) => save.album.parcels[d.id]).length;
  const card = (d: ParcelDef) => {
    const a = save.album.parcels[d.id];
    const shot = shots[d.id];
    const pic = shot ? `<span class="parcel-shot${a ? '' : ' silhouette'}" style="background-image:url(${shot})"></span>` : '<span class="parcel-shot none"></span>';
    if (!a) return `<div class="album-cell parcel locked" data-nav tabindex="0" title="Not delivered yet">${pic}<span>?</span></div>`;
    return `<div class="album-cell parcel" data-nav tabindex="0" data-parcel="${d.id}" title="${esc(d.name)}">${pic}<span>${esc(d.name)}</span>
      ${stars(a.bestStars)}<small>×${a.delivered}</small>${firstLine(a.first, 'First')}</div>`;
  };
  return `<p class="muted album-count" id="album-parcels-count">${got} of ${parcelDefs.length} parcels delivered</p>
    ${PARCEL_GROUPS.map(([name, f]) => { const ds = parcelDefs.filter(f); return `<h3>${esc(name)} <span class="muted">${ds.filter((d) => save.album.parcels[d.id]).length} / ${ds.length}</span></h3>
    <div class="album-grid parcels">${ds.map(card).join('')}</div>`; }).join('')}`;
}

function favoursTab(save: PlayerSave): string {
  const f = save.album.favours;
  const stories = questDefs.filter((q) => q.kind === 'story');
  const chains = [...new Set(stories.map((q) => q.chain ?? q.giver))];
  const chapter = (q: QuestDef, i: number) => {
    const done = f[q.id];
    const letter = q.reward.letter ? getLetter(q.reward.letter) : undefined;
    return `<li class="chapter${done ? ' done' : ''}" data-favour="${q.id}">
      <b>${done ? esc(q.title) : `Chapter ${i + 1}`}</b> ${done ? firstLine(done.first, 'Done') : '<span class="muted">not yet told</span>'}
      ${done && letter ? `<details><summary>${esc(letter.title)}</summary><p class="letter-text">${esc(letter.text)}</p><p class="muted">— ${esc(letter.from)}</p></details>` : ''}</li>`;
  };
  const storyHtml = chains.map((c) => {
    const qs = stories.filter((q) => (q.chain ?? q.giver) === c);
    return `<div class="story-chain"><h4>${esc(npcName(qs[0]!.giver))}'s story <span class="muted">${qs.filter((q) => f[q.id]).length} / ${qs.length}</span></h4><ol>${qs.map(chapter).join('')}</ol></div>`;
  }).join('');
  const others = questDefs.filter((q) => q.kind !== 'story');
  const givers = [...new Set(others.map((q) => q.giver))];
  const row = (q: QuestDef) => {
    const done = f[q.id];
    return `<li class="favour${done ? ' done' : ''}" data-favour="${q.id}"><span class="tick">${done ? '✔' : '·'}</span> ${esc(q.title)}
      ${done ? `<small>×${done.done}</small> ${firstLine(done.first, 'First')}` : '<span class="muted">not done</span>'}</li>`;
  };
  const doneCount = questDefs.filter((q) => f[q.id]).length;
  return `<p class="muted album-count" id="album-favours-count">${doneCount} of ${questDefs.length} favours done</p>
    <h3>Stories</h3>${storyHtml}
    <h3>Favours</h3>${givers.map((g) => `<div class="giver"><h4>${esc(npcName(g))}</h4><ul>${others.filter((q) => q.giver === g).map(row).join('')}</ul></div>`).join('')}`;
}

function daysTab(save: PlayerSave): string {
  const a = save.album;
  const seen = (on: boolean, name: string, blurb: string, cls: string) => on
    ? `<div class="album-cell day ${cls}" data-nav tabindex="0"><b>${esc(name)}</b><small>${esc(blurb)}</small></div>`
    : `<div class="album-cell day ${cls} locked" data-nav tabindex="0"><b>???</b><small>not seen yet</small></div>`;
  return `<h3>Day cards <span class="muted">${dayCards.filter((c) => a.cards.includes(c.id)).length} / ${dayCards.length}</span></h3>
    <div class="album-grid days">${dayCards.map((c) => seen(a.cards.includes(c.id), c.name, c.blurb, 'card')).join('')}</div>
    <h3>Festivals won <span class="muted">${festivalDefs.filter((c) => a.festivals.includes(c.id)).length} / ${festivalDefs.length}</span></h3>
    <div class="album-grid days">${festivalDefs.map((c) => a.festivals.includes(c.id) || !c.minAscension ? seen(a.festivals.includes(c.id), c.name, c.blurb, 'festival')
      : `<div class="album-cell day festival locked" data-nav tabindex="0"><b>???</b><small>Opens at A${c.minAscension}</small></div>`).join('')}</div>
    <h3>Between the days <span class="muted">${eventDefs.filter((e) => a.events.includes(e.id)).length} / ${eventDefs.length}</span></h3>
    <div class="album-grid days">${eventDefs.map((e) => seen(a.events.includes(e.id), e.name, e.line ?? '', 'event')).join('')}</div>`;
}

/** M26 S5b: the planning days: what each is, your best medal and how often you have played it. */
function scenariosTab(save: PlayerSave): string {
  const list = scenarioDefs.filter((d) => !d.test);
  const rec = save.album.scenarios ?? {};
  const done = list.filter((d) => rec[d.id]).length;
  const cells = list.map((d) => {
    const r = rec[d.id];
    if (!r) return `<div class="album-cell day scenario locked" data-nav tabindex="0" data-scenario="${d.id}"><b>???</b><small>Not played yet. Planning days turn up from A${d.minAscension ?? 0} in a round, as tomorrow's second card. Once played, free play offers it on the morning screen too.</small></div>`;
    const [b, sv, g] = d.objective.ratings.map((x) => `${Math.round(x * 100)}%`);
    const medal = r.best ? `<span class="sc-medal r${r.best}">${RATING_NAMES[r.best]}</span>` : '<span class="muted">no medal yet</span>';
    const seal = r.best >= 3 ? ' <span class="seal" title="A perfect plan">🏅 Perfect plan</span>' : '';
    return `<div class="album-cell day scenario" data-nav tabindex="0" data-scenario="${d.id}"><b>🧭 ${esc(d.name)}</b><small>${esc(d.blurb)}</small>
      <small>Best: ${medal}${seal} · played ${r.played}×</small><small class="muted">Bronze ${b} · Silver ${sv} · Gold ${g} of the manifest</small>${firstLine(r.first, 'First played')}</div>`;
  }).join('');
  return `<h3>Planning days <span class="muted" id="album-scenarios-count">${done} of ${list.length}</span></h3>
    <p class="muted">A planning day gives you the day's orders and a timetable up front. Sort them at the table, then follow your plan. Bronze counts as the target met.</p>
    <div class="album-grid days scenarios">${cells}</div>`;
}

/** A6: a courier's story letters: those arrived open in place; the rest say when they come. */
function lettersHtml(courier: string, opened: number): string {
  const all = lettersOf(courier);
  if (!all.length) return '';
  return `<div class="album-letters" data-letters="${courier}"><p class="muted">Letters from ${esc(all[0]!.from)}: ${lettersArrived(courier, opened).length} of ${all.length}</p>${all.map((l) => l.level <= opened
    ? `<details class="letter" data-letter="${l.id}"><summary data-nav>✉ ${esc(l.title)}</summary><p class="story">${esc(l.text)}</p></details>`
    : `<p class="letter locked muted" data-letter="${l.id}">✉ arrives at A${l.level}</p>`).join('')}</div>`;
}

function couriersTab(save: PlayerSave, portraits: Record<string, string>): string {
  return `<div class="album-couriers">${courierDefs.map((c) => {
    const r = save.meta.couriers[c.id];
    const pic = portraits[c.id] ? `<img src="${portraits[c.id]}" alt="">` : `<span class="emoji">${c.icon}</span>`;
    return `<div class="album-courier${r ? '' : ' unplayed'}" data-nav tabindex="0" data-courier="${c.id}" style="--soft:${c.soft}">${pic}
      <div><b>${esc(c.name)}</b> <span class="muted">${esc(c.title)}</span>
      ${r ? `${masterTitle(c.id, r.ascension) ? `<p class="master-title">${esc(masterTitle(c.id, r.ascension)!)}</p>` : ''}<p class="milestone-line muted" data-milestones="${c.id}">Milestones: ${milestones(c.id).map((m) => `${r.ascension >= m.level ? '✓' : '·'} A${m.level} ${esc(m.label)}`).join(' &nbsp; ')}</p><dl><dt>Highest ascension</dt><dd>A${r.ascension}</dd><dt>Best round</dt><dd>${r.bestScore}</dd><dt>Rounds won</dt><dd>${r.wins} of ${r.rounds}</dd><dt>Festivals won</dt><dd>${r.festivalsWon ?? 0}</dd></dl>`
        : '<p class="muted">No rounds yet.</p>'}
      ${lettersHtml(c.id, r?.ascension ?? 0)}
      <div class="album-styles">${stylesOf(c.id).map((st) => `<p><span class="style-tag" style="--style:${st.color}">${esc(st.name)}</span> <span class="muted">${esc(st.blurb)}${st.cost ? ` Cost: ${esc(st.cost.blurb)}` : ''}</span></p>`).join('')}</div></div></div>`;
  }).join('')}</div>
  <h3>Round badges <span class="muted">${Object.keys(save.album.badges ?? {}).length} of ${badgeDefs.length}</span></h3>
  <div class="end-badges" id="album-badges">${badgeDefs.map((b) => badgeChip(b.id, !(save.album.badges ?? {})[b.id], (save.album.badges ?? {})[b.id] ?? 0)).join('')}</div>
  ${trophiesHtml(save)}`;
}

/** A7: the town trophies: who built each, or the level that builds it. */
function trophiesHtml(save: PlayerSave): string {
  const built = save.meta.trophies ?? [];
  return `<h3>Town trophies <span class="muted">${built.length} of ${trophyDefs.length}</span></h3>
  <div class="album-trophies" id="album-trophies">${trophyDefs.map((t) => {
    const b = built.find((x) => x.id === t.id);
    return b ? `<p class="trophy built" data-trophy="${t.id}" data-nav tabindex="0">${t.icon} <b>${esc(t.name)}</b>, ${esc(t.where)}: built in honour of ${esc(courierName(b.courier))} (A${b.level}). <span class="muted">${esc(t.blurb)}</span></p>`
      : `<p class="trophy locked muted" data-trophy="${t.id}" data-nav tabindex="0">🔒 ${esc(t.name)}: win a round at A${t.level} or higher with any courier.</p>`;
  }).join('')}</div>`;
}

/** A5: the Commissions board: the general jobs, then each courier's, with their state and reward. */
function commissionsTab(save: PlayerSave): string {
  const done = save.meta.commissions ?? [];
  const opened = Object.fromEntries(Object.entries(save.meta.couriers).map(([k, v]) => [k, v.ascension]));
  const row = (c: CommissionDef) => {
    const st = commissionState(c, done, opened);
    const piece = c.reward.cosmetic ? getCosmetic(c.reward.cosmetic) : undefined;
    const who = c.courier ? `as ${esc(courierName(c.courier))}` : 'any courier';
    const status = st === 'done' ? '<span class="good">✓ Done</span>' : st === 'open' ? '<span>Open</span>'
      : `<span class="muted">🔒 Reach A${c.minAscension}${c.courier ? ` with ${esc(courierName(c.courier))}` : ' with any courier'}</span>`;
    return `<div class="commission ${st}" data-nav tabindex="0" data-commission="${c.id}"><span class="emoji">${c.icon}</span>
      <div><b>${esc(c.name)}</b> <span class="muted">${who}${c.minAscension ? ` · A${c.minAscension}+` : ''}</span><br><small>${esc(c.blurb)}</small>
      <br><small class="muted">Reward: +${c.reward.postStamps} post stamps${piece ? `, ${esc(piece.name)}` : ''}</small></div><div class="commission-state">${status}</div></div>`;
  };
  const groups: [string, CommissionDef[]][] = [['For any courier', commissionDefs.filter((c) => !c.courier)],
    ...courierDefs.map((cd) => [cd.name, commissionDefs.filter((c) => c.courier === cd.id)] as [string, CommissionDef[]])];
  return `<p class="muted">Jobs pinned at the post office. Each is checked when a round ends and pays once. ${commissionDefs.filter((c) => done.includes(c.id)).length} of ${commissionDefs.length} done.</p>
    ${groups.filter(([, l]) => l.length).map(([name, l]) => `<h3>${esc(name)}</h3><div class="commission-list">${l.map(row).join('')}</div>`).join('')}`;
}

/** The Album screen. `onClose` goes back to the title. */
export function showAlbum(save: PlayerSave, onClose: () => void, o: AlbumOptions = {}): { close: () => void } {
  let tab: AlbumTab = o.tab ?? 'parcels';
  const root = document.createElement('div');
  root.className = 'ui screen full';
  root.id = 'album';
  document.body.appendChild(root);
  const body = (): string => {
    switch (tab) {
      case 'parcels': return parcelsTab(save, o.shots ?? {});
      case 'favours': return favoursTab(save);
      case 'stamps': return stampAlbumHtml(save);
      case 'days': return daysTab(save);
      case 'scenarios': return scenariosTab(save);
      case 'couriers': return couriersTab(save, o.portraits ?? {});
      case 'commissions': return commissionsTab(save);
    }
  };
  const render = () => {
    root.innerHTML = `<div class="card wide album">
      <h2>Album</h2>
      <div class="tabs" role="tablist">${ALBUM_TABS.map(([id, name]) => `<button class="tab${tab === id ? ' on' : ''}" data-tab="${id}" role="tab" aria-selected="${tab === id}" data-nav>${name}</button>`).join('')}</div>
      <div class="album-body" data-album-tab="${tab}">${body()}</div>
      <div class="sticky-foot"><button class="btn" id="album-close" data-nav data-back>Back</button></div>
    </div>`;
  };
  render();
  pageTurn();
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const tb = t.closest<HTMLElement>('[data-tab]');
    if (tb) {
      tab = tb.dataset.tab as AlbumTab;
      render();
      pageTurn();
      root.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.focus();
      return;
    }
    if (t.closest('#album-close')) onClose();
  });
  return { close: () => leave(root) };
}
