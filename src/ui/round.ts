import { animalDefs } from '../sim/animals';
import { challengeDefs } from '../sim/tasks';
import { stampWords } from './words';
import { getMaterial } from '../sim/home';
import { getQuestDef } from '../sim/quests';
import { districtLabel } from './places';
import { bindingLabel, keyIs, rebinding } from '../input/keymap';
import { sealSvg, stampSvg, styleNote, styleTag, subclassTerms } from './stampart';
import { flyToBook } from './stampdetail';
import { coinSpend, coinTick, pageTurn } from './audio';
import { COIN, icon } from './icons';
import { keepFocus, leave } from './feel';
import { firstMoves, showMoves } from './moves';
import { bindTryOn, bindWardrobe, clothesHtml, liveStage, type Stage } from './wardrobe';
/**
 * Round screens (M17): title, new run, dawn pick, the day's briefing, results, the shop between days, the
 * round's end and the wardrobe. Plain DOM over the game, like `screens.ts`; every change goes back through
 * callbacks, which save the run.
 */
import { COSMETIC_SLOTS, cosmeticDefs, getCosmetic, getGear, getNpcDef, getPetDef, type CosmeticSlot, type Look, type PetKind } from '../sim/content';
import { roundLogText } from '../save/roundlog';
import { pityDue } from '../save/save';
import type { RoundLogEntry } from '../save/types';
import { EVENT_INFO, WEATHER_INFO } from '../sim/dayplan';
import {
  answerEvent, buy, chooseCard, convert, removalReverts, eventChoices, getCard, openShop, overSlots, PRICES, removePrice, removeStamp, reroll, rerollPrice, ROUND, roundDay, slotsOf, BOOK, finalScore, outOfReach, runPerks, ghostOffers, upgradableIn,
  courierDefs, courierTheme, DAWN_KEEPSAKE_FROM, runPets, tradeable, turfOf, TURF, type DayCard, type DaySummary, type EventChoice, type FestivalDef, type RunOptions, type RunState, type ShopItem, dawnAt,
} from '../sim/round';
import { getEvent, getSnack, POCKETS } from '../sim/surprises';
import storyList from '../data/stories.json';
import { bookCount, bookPages, comboDefs, combosIn, convertible, copiesStack, getStampDef, isDormant, isKeepsake, isLocked, pageCost, stampDefs, styleCount, stylesOf, subclassBadge, subclassOf, SUBCLASS_RANKS, HYBRID_EACH, subclassRank, styleDefs, synergyDefs, type ComboDef, type StampDef } from '../sim/stamps';
import { asc, ascRules, ASCENSION, MAX_ASCENSION, winPostStamps } from '../sim/ascension';
import { getBadge } from '../sim/badges';
import { commissionDefs, getCommission } from '../sim/commissions';
import { courierLetters } from '../sim/letters';
import { gapNote, ownedNote, stackTag } from './stacking';
import { getTrophy } from '../sim/trophies';
import type { AlbumTab } from './album';
import { masterTitle, nextMilestone, nextSealTier, sealTier } from '../sim/milestones';
import { buyCosmeticWithPostStamps, equipCosmetic, lookOf, postStampCost, PROJECTS, type PlayerSave, type RoundReward, type TownStory } from '../save/save';

const el = (html: string, id: string, cls = 'ui screen'): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = cls;
  d.id = id;
  d.innerHTML = html;
  document.body.appendChild(d);
  return d;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const on = (root: HTMLElement, sel: string, f: () => void) => root.querySelector(sel)?.addEventListener('click', keepFocus(f));

export interface Closable { close: () => void }

/** One Stamp as a card (shop, dawn pick, book). */
const stampCard = (id: string, extra = '', book?: readonly string[]) => {
  const d = getStampDef(id);
  return `<div class="stamp ${d.rarity}${d.courier ? ' own' : ''}"><div class="art">${stampSvg(d, 96)}</div>${d.courier ? `<div class="own-tag">${esc(courierTheme(d.courier).name)}'s ${styleTag(id)}</div>` : ''}<div class="n">${esc(d.name)}</div>${d.bargain ? '<div class="own-tag bargain">Bargain</div>' : ''}<div class="muted">${esc(stampWords(d.blurb))}</div>${stackTag(id)}${book ? gapNote(id, book) + ownedNote(id, book) : ''}${extra}</div>`;
};

/** M32: "at the Harbour", "on the Hill"... for the briefing and the Tomorrow dialog. */
const dawnLine = (d: string): string => ({ harbour: 'at the Harbour', oldtown: 'in Old Town', hill: 'on the Hill', cliffs: 'at the lighthouse cliffs', island: 'on the Island', fogpoint: 'at Fog Point', skerries: 'on the Skerries', fell: 'in Chinatown' } as Record<string, string>)[d] ?? `in ${districtName(d)}`;

/** A day card's ingredients, in a line. */
function cardLine(c: DayCard | FestivalDef): string {
  const bits = [WEATHER_INFO[c.weather].name, c.event !== 'none' ? EVENT_INFO[c.event].name : '', (c as DayCard).generic ? 'dawns anywhere' : c.focus.map(districtName).join(' & ')];
  if (c.tipMul) bits.push(`tips ×${c.tipMul}`);
  if ('reward' in c && c.reward) bits.push(`+${c.reward}&nbsp;${COIN} if you meet the goal`);
  // M30: the cards that change the stars.
  if (c.starMul) bits.push(`stars ×${c.starMul}`);
  if (c.starEvery) bits.push(`+1 bonus ★ every ${c.starEvery}th delivery`);
  return bits.filter(Boolean).join(' · ');
}
/** M30: the coins today's goal pays (a card tough for the courier pays ×1.5). */
const goalCoins = (run: RunState): number => {
  const c = getCard(run.card) as DayCard;
  return Math.round((c.reward ?? 0) * (turfOf(c, run.courier) === 'tough' ? TURF.toughReward : 1));
};
/** M24: "Bruno's turf" or "Tough for Siri" on a card, for the run's courier (empty when neither). */
export function turfBadge(c: DayCard | FestivalDef, courier: string, long = false): string {
  const t = turfOf(c as DayCard, courier);
  if (!t) return '';
  const who = esc(courierTheme(courier).name);
  if (t === 'turf') return `<span class="turf-badge turf">★ ${who}'s turf${long ? ` <span class="muted">· tips ×${TURF.tipMul}</span>` : ''}</span>`;
  return `<span class="turf-badge tough">⚑ Tough for ${who}${long ? ` <span class="muted">· reward ×${TURF.toughReward}</span>` : ''}</span>`;
}
const districtName = districtLabel;

// ---- Title -------------------------------------------------------------------------------------

/** The stories on the title's list (src/data/stories.json, written by tools/story.py), in the couriers' order. */
export interface StoryCard { id: string; title: string; courier: string; days: number; blurb: string }
export const storyCards = storyList as StoryCard[];

/** Whose story? One card for each courier, each with its own saved place. */
export function showStories(save: PlayerSave, onPick: (id: string) => void, onBack: () => void): Closable {
  const card = (c: StoryCard) => {
    const t = courierTheme(c.courier), tale = save.story[c.id];
    const at = !tale ? `${c.days} days` : tale.ended ? `finished: ${tale.past.length} days` : `go on: day ${tale.n} of ${c.days}`;
    const pic = portraits[c.courier];
    return `<button class="btn small story-card" id="story-${c.id}" data-nav style="--c:${t.color};--cs:${t.soft}">
      <span class="story-pic" aria-hidden="true">${pic ? `<img src="${pic}" alt="">` : t.icon}</span>
      <span class="story-words"><b>${esc(t.name)}: ${esc(c.title)}</b><span>${esc(c.blurb)}</span><span class="muted">${at}${c.id === 'ronja' && !tale ? ' · play this one first' : ''}</span></span></button>`;
  };
  const root = el(`<div class="card story-list"><div class="nr-head"><button class="btn small" id="stories-back" data-back>◀ Back</button><h2>Whose story?</h2></div>
    ${storyCards.map(card).join('')}</div>`, 'stories');
  for (const c of storyCards) on(root, `#story-${c.id}`, () => onPick(c.id));
  on(root, '#stories-back', () => { leave(root); onBack(); });
  return { close: () => leave(root) };
}

export interface TitleOptions {
  save: PlayerSave;
  onContinue?: () => void;
  onNew: () => void;
  /** Free play and what belongs to it (start over, the house, the field book, the challenges): hidden unless `?free=1`, see main.ts. The page reloads into `?mode=endless`. */
  onFreePlay?: () => void;
  /** Story mode: the list of stories (`showStories`). */
  onStory?: () => void;
  /** Town life (a test): the page reloads into `?story=town`. */
  onTown?: (id: 'life' | 'town') => void;
  /** Free play: wipe its progress (after a confirmation here); the title is shown again. */
  onResetFree?: () => void;
  onWardrobe: () => void;
  onSettings: () => void;
  /** Onboarding: the How to play guide. */
  onHelp?: () => void;
  /** Graphics PR 9: the Stamp album; M21: the whole Album. */
  /** The Album; A5's Commissions button opens it on the board. */
  onAlbum?: (tab?: AlbumTab) => void;
  /** M38: the animals' book. */
  onFieldBook?: () => void;
  /** M39: the district challenges. */
  onChallenges?: () => void;
  /** M27: the house (craft and arrange from the title screen). */
  onHome?: () => void;
  /** The courier last played, to stand beside the logo (a portrait from render/portraits.ts). */
  courier?: string;
}

/** Graphics PR 9: our own logo, a postage stamp with a perforated edge, the name lettered in the display font. */
export const LOGO = `<svg class="logo" viewBox="0 0 320 132" role="img" aria-label="Onni town">
  <defs><pattern id="logo-perf" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="4.2" fill="#fff"/></pattern></defs>
  <rect x="6" y="6" width="308" height="120" rx="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
  <rect x="0" y="0" width="320" height="12" fill="url(#logo-perf)"/><rect x="0" y="120" width="320" height="12" fill="url(#logo-perf)"/>
  <rect x="16" y="16" width="288" height="100" rx="4" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 4"/>
  <g transform="translate(266 50) rotate(-12)" opacity=".85"><circle r="30" fill="none" stroke="#d9506a" stroke-width="3"/><circle r="22" fill="none" stroke="#d9506a" stroke-width="1.5"/>
    <path d="M-16 -6h32v16h-32z" fill="#fffaf2" stroke="#d9506a" stroke-width="2"/><path d="M-16 -6l16 11 16-11" fill="none" stroke="#d9506a" stroke-width="2"/></g>
  <text x="32" y="74" font-family="var(--display)" font-weight="700" font-size="58" fill="var(--ink)">Onni</text>
  <text x="36" y="104" font-family="var(--display)" font-weight="500" font-size="26" fill="var(--accent-ink)" letter-spacing="4">TOWN POST</text>
</svg>`;

/** Whether free play has anything to start over. */
const hasFreeProgress = (s: PlayerSave): boolean => s.free.stamps.length > 0 || s.free.couriers.length > 0 || s.free.delivered > 0 || s.coins > 0 || s.warmth > 0 || s.rank > 1 || s.town.day > 0 || s.gear.length > 0;

export function showTitle(o: TitleOptions): Closable {
  const s = o.save;
  const r = s.run;
  // The best line of each courier played (M18).
  const best = courierDefs.some((c) => s.meta.couriers[c.id]);
  const going = storyCards.filter((c) => s.story[c.id] && !s.story[c.id]!.ended);
  const at = going.length === 1 ? `${courierTheme(going[0]!.courier).name}, day ${s.story[going[0]!.id]!.n}` : going.length ? `${going.length} under way` : `${storyCards.length} couriers`;
  const pic = o.courier ? portraits[o.courier] : undefined;
  const root = el(`<div class="card title-card"><div class="title-side">
    <div class="title-head">${LOGO}${pic ? `<img class="title-courier" src="${pic}" alt="">` : ''}</div>
    <h1 class="sr">Onni town</h1>
    <p class="muted">A delivery round in five short days</p>
    ${s.notice === 'fresh' ? `<p class="story" id="fresh-notice">The post office has changed how it works: deliveries now come in rounds of five days. Your name and your clothes came with you; everything else starts fresh.</p>` : ''}
    </div>
    <nav class="title-menu" aria-label="Menu">
    <div class="menu-group" id="menu-play">
      ${r ? `<button class="btn" id="continue-run">Continue run <span class="muted">(day ${r.day} of ${ROUND.days})</span></button>` : ''}
      <button class="btn" id="new-run"${r ? ' style="background:#6fa8dc"' : ''}>New run <span class="muted">(five-day round)</span></button>
      <div class="menu-pair">${o.onStory ? `<button class="btn small" id="title-story">Origin stories <span class="muted">(${at})</span></button>` : ''}
      ${o.onTown ? `<button class="btn small" id="title-town">Town life <span class="muted">(${s.story.life ? `day ${s.story.life.n}` : 'move in'})</span></button>` : ''}</div>
      ${o.onFreePlay ? '<button class="btn small" id="free-play">Free play <span class="muted">(your own Stamps)</span></button>' : ''}
      ${o.onTown ? `${s.story.town ? '<button class="btn tiny secondary" id="title-week">The week in town (the test, with its story)</button>' : ''}` : ''}
      ${o.onResetFree && hasFreeProgress(s) ? '<button class="btn tiny secondary" id="reset-free">Start free play over…</button>' : ''}
    </div>
    <div class="menu-tiles" id="menu-keep">
      <button class="tile" id="wardrobe-btn"><b>Wardrobe</b><span class="muted">${s.meta.postStamps} ✉</span></button>
      ${o.onHome ? `<button class="tile" id="home-btn"><b>Home</b><span class="muted">${Object.values(s.home.mats).reduce((a, b) => a + b, 0)} 🧺 · ${Object.keys(s.home.placed).length} in the room</span></button>` : ''}
      ${o.onFieldBook ? `<button class="tile" id="fieldbook-btn"><b>Field book</b><span class="muted">${Object.keys(s.animals).length} of ${animalDefs.length} met</span></button>` : ''}
      ${o.onChallenges ? `<button class="tile" id="challenges-btn"><b>Challenges</b><span class="muted">${s.postmarks.length} of ${challengeDefs.length} postmarks</span></button>` : ''}
      ${o.onAlbum ? `<button class="tile" id="album-btn"><b>Album</b><span class="muted">Stamps &amp; more</span></button><button class="tile" id="board-btn"><b>Commissions</b><span class="muted">${commissionDefs.filter((c) => (s.meta.commissions ?? []).includes(c.id)).length} / ${commissionDefs.length}</span></button>` : ''}
    </div>
    <div class="menu-foot">
      ${o.onHelp ? '<button class="btn tiny secondary" id="title-help">How to play</button>' : ''}
      <button class="btn tiny secondary" id="title-settings">Settings</button>
    </div>
    </nav>
    ${best ? `<details id="title-best"><summary class="muted">Courier records</summary>${courierDefs.filter((c) => s.meta.couriers[c.id]).map((c) => { const b = s.meta.couriers[c.id]!; const t = masterTitle(c.id, b.ascension); return `<span class="best-line muted">${c.icon} ${esc(c.name)}${t ? `, <i class="master-title">${esc(t)}</i>` : ''} · A${b.ascension} · best ${b.bestScore} · ${b.wins} of ${b.rounds} won</span>`; }).join('<br>')}</details>` : ''}
  </div>`, 'title');
  if (o.onContinue) on(root, '#continue-run', o.onContinue);
  on(root, '#new-run', o.onNew);
  if (o.onStory) on(root, '#title-story', o.onStory);
  if (o.onTown) { on(root, '#title-town', () => o.onTown!('life')); if (root.querySelector('#title-week')) on(root, '#title-week', () => o.onTown!('town')); }
  if (o.onFreePlay) on(root, '#free-play', o.onFreePlay);
  if (o.onResetFree) {
    const reset = o.onResetFree;
    on(root, '#reset-free', () => {
      const ask = el(`<div class="card" role="alertdialog" aria-labelledby="rf-h"><h2 id="rf-h">Start free play over?</h2>
        <p>This clears your free-play Stamps (the collection and what is equipped), hired couriers, coins, Warmth, rank, gear, pets, quests and the days played.</p>
        <p class="muted">Kept: your rounds, Album, post stamps, wardrobe and restored places.</p>
        <button class="btn" id="rf-yes">Yes, start over</button> <button class="btn secondary" id="rf-no" data-back>Keep playing</button></div>`, 'reset-free-ask');
      on(ask, '#rf-no', () => leave(ask));
      on(ask, '#rf-yes', () => { leave(ask); reset(); });
    });
  }
  on(root, '#wardrobe-btn', o.onWardrobe);
  on(root, '#title-settings', o.onSettings);
  if (o.onHelp) on(root, '#title-help', o.onHelp);
  if (o.onHome) on(root, '#home-btn', o.onHome);
  if (o.onFieldBook) on(root, '#fieldbook-btn', o.onFieldBook);
  if (o.onChallenges) on(root, '#challenges-btn', o.onChallenges);
  if (o.onAlbum) { const album = o.onAlbum; on(root, '#album-btn', () => album()); on(root, '#board-btn', () => album('commissions')); }
  root.classList.add('title-screen');
  return { close: () => leave(root) };
}

// ---- New run -------------------------------------------------------------------------------------

let portraits: Record<string, string> = {};
/** Graphics PR 7: courier pictures for the new-run cards (render/portraits.ts); the emoji until they are set. */
export function setCourierPortraits(p: Record<string, string>): void { portraits = p; }
type Dresser = (courier: string, look: Look) => string;
let dresser: Dresser | null = null;
/** UX PR 5: the renderer's whole-figure picture of a courier in a look (the wardrobe's try-on); none: the portrait. */
export function setDresser(d: Dresser | null): void { dresser = d; }
const dressedUrl = (courier: string, look: Look): string => {
  try { return dresser?.(courier, look) ?? ''; } catch (err) { console.warn('try-on', err); return ''; }
};

export function showNewRun(onStart: (options: RunOptions, seed: number | null, courier: string, ascension: number) => void, onBack: () => void, save?: PlayerSave): Closable {
  const opts: RunOptions = { slots: true };
  // M18: every courier is open from the start; the last one played is picked.
  let courier = courierTheme(localStorage.getItem('onni.courier') ?? 'ronja').id;
  // M19a: the level picked per courier (defaults to the highest open).
  const picked: Record<string, number> = {};
  let drawer = false;
  let seed = '';
  const root = el('', 'new-run', 'ui screen full');
  const topOf = (id: string) => Math.min(MAX_ASCENSION, save?.meta.couriers[id]?.ascension ?? 0);
  const levelOf = (id: string) => Math.min(topOf(id), picked[id] ?? topOf(id));
  // UX: the whole screen. The courier stands on the left, live (render/showcase.ts), with the strip and Start
  // beneath; who they are, their subclasses, Ascension and record on the right. Only the right side scrolls, and
  // only when the screen is too small for it.
  const ls = liveStage({ lively: true });
  // UX PR 2: the strip is built once; picking a courier redraws the panel and the aside, never the strip.
  root.innerHTML = `<div class="card wide nr">
    <div class="nr-head"><button class="btn small" id="back-title" data-back>◀ Back</button><h2>Who's on the round?</h2>
      <button class="btn small nr-opt" id="opt-toggle" aria-expanded="false"></button></div>
    <div class="nr-drawer" id="nr-drawer" hidden></div>
    <div class="nr-main">
      <div class="nr-stage" id="nr-stage">${ls ? '<span id="nr-live-slot"></span>' : '<span id="nr-figure"></span>'}<div class="nr-caption" id="nr-caption"></div><button class="btn tiny secondary nr-moves" id="see-moves" data-nav>▶ See moves</button></div>
      <div class="nr-strip couriers" role="radiogroup" aria-label="Courier">${courierDefs.map((d) => `<button class="courier-card" id="courier-${d.id}" role="radio" data-nav style="--c:${d.color};--cs:${d.soft}">
      ${portraits[d.id] ? `<img class="portrait" src="${portraits[d.id]}" alt="">` : `<span class="icon">${d.icon}</span>`}<b>${esc(d.name)}</b><span class="muted">${esc(d.title)}</span></button>`).join('')}</div>
      <div class="nr-go"><button class="btn nr-start" id="start-run">Start the round</button></div>
      <div class="nr-right"><div class="nr-col"><section class="nr-detail courier-info" id="nr-detail"></section><aside class="nr-aside" id="nr-aside"></aside></div>
        <section class="nr-subclasses" id="nr-subclasses"></section></div>
    </div>
    <p class="nr-keys muted">◀ ▶ courier · [ ] Ascension · B back</p>
  </div>`;
  if (ls) root.querySelector('#nr-live-slot')!.replaceWith(ls.canvas);
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const strip = () => {
    for (const d of courierDefs) {
      const b = $(`#courier-${d.id}`), on = d.id === courier;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on) b.dataset.padStart = ''; else delete b.dataset.padStart;
    }
  };
  const detail = () => {
    const c = courierTheme(courier);
    const styles = stylesOf(courier);
    const hybrid = styles.find((st) => st.hybrid)?.hybrid;
    const verb = (blurb: string) => { const i = blurb.indexOf(':'); return i > 0 && i < 32 ? `<b>${esc(blurb.slice(0, i))}</b>${esc(blurb.slice(i))}` : esc(blurb); };
    const rank = (n: number, need: number, part: { blurb: string } | undefined, cap = false) => part
      ? `<li class="${cap ? 'cap' : ''}"><span class="rk">${'I'.repeat(n)}</span><span>${verb(stampWords(part.blurb))}</span><span class="need muted">${need}${cap ? ' · mastery' : ''}</span></li>` : '';
    const box = $('#nr-detail');
    box.style.setProperty('--c', c.color);
    box.style.setProperty('--cs', c.soft);
    const stage = $('#nr-stage');
    stage.style.setProperty('--c', c.color);
    stage.style.setProperty('--cs', c.soft);
    $('#nr-caption').innerHTML = `<b>${esc(c.name)}</b> <span class="muted">${esc(c.title)}</span>`;
    if (ls) ls.stage.setLook(c.id, save ? lookOf(save, c.id) : {});
    else {
      const url = save && dresser ? dressedUrl(c.id, lookOf(save, c.id)) : '';
      const fig = root.querySelector('#nr-figure, .nr-figure');
      if (fig) fig.outerHTML = url ? `<img class="nr-figure" src="${url}" alt="">` : portraits[c.id] ? `<img class="nr-figure portrait" src="${portraits[c.id]}" alt="">` : `<span class="nr-figure icon">${c.icon}</span>`;
    }
    box.innerHTML = `<div class="nr-who">
      <div><h3 class="nr-name">${esc(c.name)} <span>${esc(c.title)}</span></h3><p>${esc(c.blurb)}</p>
      <div class="nr-sig"><span class="art-btn" data-stamp="${c.id}_signature">${stampSvg(`${c.id}_signature`, 56)}</span><p><b>Signature</b> ${esc(c.signature)}</p></div></div></div>
      <p class="nr-small"><b>Drawback</b> ${esc(c.drawback)}</p>
      <p class="nr-small"><b>Brings</b> ${c.kit.map(esc).join(' · ')}</p>`;
    const subs = $('#nr-subclasses');
    subs.style.setProperty('--c', c.color);
    subs.hidden = !styles.length && !hybrid;
    subs.innerHTML = `${styles.length ? `<h4>Two subclasses <span class="muted">· convert once you hold ${SUBCLASS_RANKS[0]} Stamps of one</span></h4>
      <div class="nr-subs">${styles.map((st) => `<div class="nr-sub" style="--style:${st.color}">
        <div class="nr-sub-head"><span class="art-btn" data-stamp="${subclassBadge(courier, st.id)}">${stampSvg(subclassBadge(courier, st.id), 48)}</span><div><b class="nr-sub-name">${esc(st.name)}</b><p class="muted">${esc(stampWords(st.blurb))}</p></div></div>
        <ul class="nr-ranks">${rank(1, SUBCLASS_RANKS[0], st.bonus)}${rank(2, SUBCLASS_RANKS[1], st.capstone)}${rank(3, SUBCLASS_RANKS[2], st.mastery, true)}</ul>
        ${st.cost ? `<p class="bad nr-small"><b>Gives up:</b> ${esc(stampWords(st.cost.blurb))}</p>` : ''}
        <button class="btn tiny secondary nr-sub-move" id="see-move-${st.id}" data-nav>▶ See the move</button>
        <p class="muted nr-small">Dawn starter: <span class="art-btn" data-stamp="${st.starter}">${stampSvg(st.starter, 22)}</span> ${esc(getStampDef(st.starter).name)}</p></div>`).join('')}</div>` : ''}
      ${hybrid ? `<p class="nr-hybrid"><span class="pill">Generalist</span> <b>Hybrid set · ${esc(hybrid.name)}</b> <span class="muted">(${HYBRID_EACH}+ Stamps of each subclass, no conversion)</span> ${esc(stampWords(hybrid.blurb))}</p>` : ''}`;
    for (const st of styles) on(subs, `#see-move-${st.id}`, () => showMoves(courier, st.id));
  };
  const aside = () => {
    const c = courierTheme(courier);
    const rec = save?.meta.couriers[courier];
    const top = topOf(courier), level = levelOf(courier);
    const rules = ascRules(level);
    const box = $('#nr-aside');
    box.innerHTML = `<div class="nr-box"><h4>Ascension</h4>
      <div class="nr-step"><button class="btn tiny" id="asc-dn" aria-label="Lower"${level > 0 ? '' : ' disabled'}>◀</button><b class="nr-level">A${level}</b><button class="btn tiny" id="asc-up" aria-label="Higher"${level < top ? '' : ' disabled'}>▶</button></div>
      <div class="asc-levels">${Array.from({ length: top + 1 }, (_, i) => `<button class="btn tiny${i === level ? ' on' : ''}" id="asc-${i}">A${i}</button>`).join('')}</div>
      <p class="muted nr-small">${top < MAX_ASCENSION ? `Highest open: A${top} · win at A${top} to open A${top + 1}` : 'Every level is open.'}</p>
      ${(() => { const m = nextMilestone(courier, top), t = masterTitle(courier, top); return `<p class="nr-small milestone-line" id="nr-milestone">${t ? `<b class="master-title">${esc(t)}</b> · ` : ''}${m ? `Next milestone: <b>A${m.level}</b>, ${esc(m.label)} · win at A${m.level - 1}` : 'Every milestone earned.'}</p>`; })()}
      <p class="nr-small muted">A win pays +${winPostStamps(level)} post stamps at A${level}.</p>
      <p class="nr-small" id="nr-preview">At A${level}: Festival target ×${asc(level, 'festivalTarget', 1).toFixed(2).replace(/\.?0+$/, '')}${level >= DAWN_KEEPSAKE_FROM ? ', a Keepsake to pick at dawn' : ''}${save && pityDue(save, courier, level) ? '. <b class="good">Halla has a spare Stamp for you.</b>' : ''}.</p>
      <div id="asc-rules" class="nr-small">${level
        ? `${rules.map((l) => `<div>A${l.level} <b>${esc(l.name)}</b> <span class="muted">${esc(l.blurb)}</span></div>`).join('')}<div class="good">Score +${Math.round(ASCENSION.scorePerLevel * level * 100)}%</div>`
        : '<span class="muted">A0: the round as it comes.</span>'}</div></div>
      <div class="nr-box"><h4>Your record</h4>${rec
        ? `<div class="nr-rec"><div><b>${rec.bestScore}</b><span class="muted">best score</span></div><div><b>${rec.wins}/${rec.rounds}</b><span class="muted">rounds won</span></div><div><b>A${top}</b><span class="muted">highest</span></div></div>`
        : '<p class="muted nr-small">No rounds yet.</p>'}
        ${c.challenge ? `<p class="nr-chal nr-small">★ <b>Challenge parcel:</b> ${esc(c.challenge.goal)}</p>` : ''}</div>`;
    on(box, '#asc-dn', () => setLevel(levelOf(courier) - 1));
    on(box, '#asc-up', () => setLevel(levelOf(courier) + 1));
    for (let i = 0; i <= top; i++) on(box, `#asc-${i}`, () => setLevel(i));
  };
  const options = () => {
    const sum = `⚙ Run options: ${opts.slots ? 'Book pages' : 'Unlimited'} · ${seed ? `seed ${esc(seed)}` : 'random seed'}`;
    $('#opt-toggle').innerHTML = sum;
    $('#opt-toggle').setAttribute('aria-expanded', String(drawer));
    const box = $('#nr-drawer');
    box.hidden = !drawer;
    box.innerHTML = `<p class="muted nr-small" id="nr-how">All five days are played. Meet a day's ★ goal to earn its card's coins; the Festival's ★ target on day 5 decides the round.</p>
      <h4>Stamp book</h4>
      <button class="btn tiny${opts.slots ? ' on' : ''}" id="opt-slots">Book pages</button>
      <button class="btn tiny${opts.slots ? '' : ' on'}" id="opt-unlimited">Unlimited</button>
      <p class="muted nr-small">${opts.slots
        ? `The book starts with ${BOOK.start} pages. A common Stamp takes 1, uncommon 2, rare 3. Bookbinding in the shop adds ${BOOK.binding}; every ${BOOK.deliveriesPerPage} deliveries add 1.`
        : 'Keep every Stamp you pick.'}</p>
      <h4>Seed <span class="muted">(optional)</span></h4>
      <input id="run-seed" inputmode="numeric" placeholder="random" value="${esc(seed)}">`;
    const set = (f: () => void) => () => { f(); options(); };
    on(box, '#opt-slots', set(() => { opts.slots = true; }));
    on(box, '#opt-unlimited', set(() => { opts.slots = false; }));
    box.querySelector<HTMLInputElement>('#run-seed')!.addEventListener('input', (e) => {
      seed = (e.target as HTMLInputElement).value.trim();
      $('#opt-toggle').innerHTML = `⚙ Run options: ${opts.slots ? 'Book pages' : 'Unlimited'} · ${seed ? `seed ${esc(seed)}` : 'random seed'}`;
    });
  };
  /**
   * UX: the right-hand side should read without scrolling. When it runs a little long (a wordy courier on a
   * 720-line screen), its text steps down in size, to 80% at most; past that, and on a phone, it scrolls.
   */
  const fit = () => {
    const box = root.querySelector<HTMLElement>('.nr-right');
    if (!box || !root.isConnected) return;
    const parts = [...box.children] as HTMLElement[];
    let z = 1;
    const set = () => { for (const el of parts) el.style.zoom = z === 1 ? '' : String(z); };
    set();
    // A phone's screen is too short for this to help (it scrolls instead, at full size).
    const short = window.innerHeight <= 520 || window.innerWidth <= 760;
    while (!short && z > 0.8 && box.scrollHeight > box.clientHeight + 1) { z = Math.round((z - 0.04) * 100) / 100; set(); }
  };
  const onResize = () => fit();
  window.addEventListener('resize', onResize);
  void document.fonts?.ready.then(fit);
  const pick = (id: string) => {
    if (id === courier) return;
    courier = id;
    strip(); detail(); aside(); fit();
  };
  const setLevel = (i: number) => { picked[courier] = Math.max(0, Math.min(topOf(courier), i)); aside(); fit(); };
  const start = () => {
    localStorage.setItem('onni.courier', courier);
    onStart({ ...opts }, seed && Number.isFinite(Number(seed)) ? Number(seed) : null, courier, levelOf(courier));
  };
  for (const d of courierDefs) {
    const b = $(`#courier-${d.id}`);
    b.addEventListener('click', () => pick(d.id));
    // Pick on move: the keyboard's focus and the controller's highlight both choose the courier.
    b.addEventListener('focus', () => pick(d.id));
    b.addEventListener('padfocus', () => pick(d.id));
  }
  $('.nr-strip').addEventListener('keydown', (e) => {
    const i = courierDefs.findIndex((d) => d.id === courier);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    $(`#courier-${courierDefs[(i + step + courierDefs.length) % courierDefs.length]!.id}`).focus();
  });
  const keys = (e: KeyboardEvent) => {
    if (!root.isConnected) { document.removeEventListener('keydown', keys); return; }
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === '[') setLevel(levelOf(courier) - 1);
    else if (e.key === ']') setLevel(levelOf(courier) + 1);
  };
  document.addEventListener('keydown', keys);
  on(root, '#opt-toggle', () => { drawer = !drawer; options(); fit(); });
  on(root, '#back-title', onBack);
  on(root, '#see-moves', () => showMoves(courier));
  on(root, '#start-run', start);
  strip(); detail(); aside(); options(); fit();
  return { close: () => { document.removeEventListener('keydown', keys); window.removeEventListener('resize', onResize); ls?.stage.dispose(); leave(root); } };
}

// ---- Dawn pick (day 1) --------------------------------------------------------------------------

export function showDawnPick(run: RunState, onPick: (index: number) => void): Closable {
  const offers = run.dawnPick ?? [];
  const root = el(`<div class="card wide">
    <h2>Dawn</h2>
    <p class="muted" style="text-align:center">${run.day > 1 ? 'The chain letter kept its word: pick a rare Stamp for your book.' : 'Before the first round, Halla lets you pick a Stamp for your book.'}</p>
    <div class="stamps">${offers.map((id, i) => `<button class="pick" id="dawn-${i}" data-nav>${stampCard(id, '', run.stamps)}</button>`).join('')}</div>
    <p style="text-align:center"><button class="btn small" id="dawn-skip" style="background:#9fb4c7">No thanks</button></p>
  </div>`, 'dawn');
  offers.forEach((id, i) => on(root, `#dawn-${i}`, () => { flyToBook(id, (root.querySelector(`#dawn-${i} .art`) ?? root).getBoundingClientRect()); onPick(i); }));
  on(root, '#dawn-skip', () => onPick(-1));
  return { close: () => leave(root) };
}

/** M25: a second dawn pick: the A8 Keepsake (one of two), or the pity Safety Stamp. */
export function showDawnKeepsake(run: RunState, onPick: (index: number) => void, safety = false): Closable {
  const offers = (safety ? run.dawnSafety : run.dawnKeepsake) ?? [];
  const root = el(`<div class="card wide">
    <h2>${safety ? 'Halla has a spare' : 'A keepsake for the road'}</h2>
    <p class="muted" style="text-align:center">${safety ? 'Three rough rounds in a row. Pick a Stamp that keeps the mail safe, on the house.' : 'Pick one to carry this round. It takes no pages in your book.'}</p>
    <div class="stamps">${offers.map((id, i) => `<button class="pick" id="keep-${i}" data-nav>${stampCard(id, '', run.stamps)}</button>`).join('')}</div>
    <p style="text-align:center"><button class="btn small" id="keep-skip" style="background:#9fb4c7">No thanks</button></p>
  </div>`, 'dawn');
  offers.forEach((id, i) => on(root, `#keep-${i}`, () => { flyToBook(id, (root.querySelector(`#keep-${i} .art`) ?? root).getBoundingClientRect()); onPick(i); }));
  on(root, '#keep-skip', () => onPick(-1));
  return { close: () => leave(root) };
}

// ---- The day's briefing ---------------------------------------------------------------------------

/** What a Stamp book holds, with copies counted. */
export function bookList(stamps: readonly string[]): { id: string; n: number }[] {
  const out: { id: string; n: number }[] = [];
  // Keepsakes (M19b) sit on their own shelf, not in the book.
  for (const id of stamps) { if (isKeepsake(id)) continue; const e = out.find((q) => q.id === id); if (e) e.n++; else out.push({ id, n: 1 }); }
  return out;
}
/** "(7 of 9 pages)" with pips, or the count with the limit off (M19a). */
const pagesLine = (run: RunState): string => {
  if (!run.options.slots) return `(${bookCount(run.stamps)})`;
  const used = bookPages(run.stamps), of = slotsOf(run);
  const pips = Array.from({ length: Math.max(used, of) }, (_, i) => `<i class="pip${i < used ? ' on' : ''}${i >= of ? ' over' : ''}"></i>`).join('');
  return `(${used} of ${of} pages) <span class="pips">${pips}</span>`;
};
/** An element id for a Stamp (a Stamp+ ends in `+`, which a selector can't hold). */
const domId = (id: string) => id.replace('+', '-plus');
/** The Keepsake shelf (M19b), or nothing. */
const shelf = (run: RunState): string => {
  const ks = run.stamps.filter(isKeepsake);
  return ks.length ? `<h3>Keepsakes</h3><div class="chips shelf" id="keepsakes">${ks.map((id) => `<span class="chip keepsake" data-stamp="${id}" title="${esc(stampWords(getStampDef(id).blurb))}">${stampSvg(id, 20)} ${esc(getStampDef(id).name)}</span>`).join('')}</div>` : '';
};
const bookChips = (run: RunState) => bookList(run.stamps).map((b) => `<span class="chip${getStampDef(b.id).courier ? ' own' : ''}" data-stamp="${b.id}" title="${esc(stampWords(getStampDef(b.id).blurb))}">${stampSvg(b.id, 20)} ${esc(getStampDef(b.id).name)}${b.n > 1 ? ` ×${b.n}` : ''}</span>`).join('') || '<span class="muted">empty</span>';

export function showBriefing(run: RunState, onStart: () => void, onQuit: () => void, restored: readonly string[] = []): Closable {
  const R = roundDay(run);
  const c = getCard(R.card);
  const fest = run.day >= ROUND.days;
  const festival = getCard(run.festival) as FestivalDef;
  const blocked = outOfReach(runPerks(run), restored);
  const warnings = [
    blocked.length ? `<p id="brief-reach">No mail today for ${blocked.map((d) => (d === 'cliffs' ? 'the lighthouse cliffs (needs a double jump)' : 'the Island (needs the gale dash or the ferry pier)')).join(' or ')}.</p>` : '',
  ].filter(Boolean).join('');
  const turf = turfOf(c as DayCard, run.courier);
  const tip = turf === 'tough' ? (c as DayCard) : undefined;
  const good = [
    turf ? `<p class="good" id="brief-turf">${turfBadge(c, run.courier, true)}${tip?.tipText ? ` <span class="muted" id="brief-tip">A local's tip: ${esc(tip.tipText)}${tip.tipSnack && run.tipped === run.day && run.snacks.includes(tip.tipSnack) ? ` (and a ${esc(getSnack(tip.tipSnack)?.name ?? tip.tipSnack)} for your pocket)` : ''}</span>` : ''}</p>` : '',
    R.challenge ? `<p class="good" id="brief-challenge">⭐ <b>Challenge today:</b> ${esc(courierTheme(R.challenge).challenge.goal)} <span class="muted">It arrives during the day. Do it for a pick of ${esc(courierTheme(R.challenge).name)}'s own Stamps.</span></p>` : '',
    run.promise ? '<p class="good" id="brief-promise">✉ The chain letter: deliver three in a row today for a pick of rare Stamps.</p>' : '',
    // M21: a favour that is sure to come today.
    run.story && run.storyDay === run.day ? `<p class="good" id="brief-story">✉ A story: ${esc(storyTeller(run.story))} has something to tell you today. Look for <b class="qmark">!</b>.</p>` : '',
    run.favourDay === run.day ? '<p class="good" id="brief-favour">✉ Hilda\'s letter: someone will ask a favour today, and it pays half as much again. Look for <b class="qmark">!</b>.</p>' : '',
    run.treasure ? '<p class="good" id="brief-treasure">✖ The treasure map: something waits at the cross today (see the map).</p>' : '',
  ].join('');
  // Graphics PR 9: three blocks (today, watch out, your book) instead of a wall of centred text; Start pinned below.
  const root = el(`<div class="card brief">
    <p class="muted brief-top"><b class="own-name">${esc(courierTheme(run.courier).icon)} ${esc(courierTheme(run.courier).name)}</b> · Day ${run.day} of ${ROUND.days}${run.ascension ? ` · <b id="brief-asc">A${run.ascension}</b>` : ''} · ${run.coins}&nbsp;${COIN}</p>
    <div class="brief-cols"><div class="brief-col">
    <section class="block today">
      <div class="block-head">${icon('letter')} Today</div>
      <div class="today-row"><div><h2 id="brief-card">${fest ? '🎉 ' : ''}${esc(c.name)}</h2><p>${esc(c.blurb)}</p><p class="muted">${cardLine(c)}</p>
        <p id="brief-dawn" class="dawn">🌅 Dawn ${dawnLine(dawnAt(run, c.id, run.day, restored))}</p></div>
        <div class="target"><span class="muted">${fest ? 'Festival target' : 'Star goal'}</span><b id="brief-target">${R.target}&nbsp;★</b></div></div>
      <p class="muted" id="brief-stakes">${fest ? 'Reach it to win the round.' : `Reach it for the card's ${goalCoins(run)}&nbsp;${COIN}.`}</p>
      ${good}
      ${fest ? '' : `<p class="muted">Day ${ROUND.days}: <b>${esc(festival.name)}</b>. ${esc(festival.blurb)}</p>`}
    </section>
    ${warnings ? `<section class="block watch"><div class="block-head">⚠ Watch out</div>${warnings}</section>` : ''}
    </div><div class="brief-col">
    <section class="block book">
      <div class="block-head">${icon('book')} Your book <span class="muted">${pagesLine(run)}</span></div>
      <div class="chips" id="brief-book">${bookChips(run)}</div>
      ${shelf(run)}
      ${run.skills.length || runPets(run).length || run.gear.length ? `<p class="muted">${[...run.skills.map((s) => getStampDef(s).name), ...runPets(run).map((k) => getPetDef(k).name), ...run.gear.map((g) => getGear(g)?.name ?? g)].filter(Boolean).join(' · ')}</p>` : ''}
      ${run.snacks.length ? `<p id="brief-snacks">Pockets: ${pocketsLine(run.snacks)} <span class="muted">(${[bindingLabel('snack1'), bindingLabel('snack2')].filter(Boolean).join(' / ')} to eat, or tap)</span></p>` : ''}
      <p class="muted" id="brief-signature"><b>Signature</b> ${esc(courierTheme(run.courier).signature)}</p>
    </section>
    <details class="rules"><summary>ⓘ How a day works</summary><p class="muted">Five minutes. Each delivery scores its 1–3 ★, plus gold bonus ★ (golden hour, on-time mail, Stamps, favours). After every third delivery, pick a Stamp or skip it for 10&nbsp;${COIN}.</p></details>
    </div></div>
    <div class="sticky-foot"><button class="btn" id="start-day">Start day ${run.day}</button>
    <button class="btn tiny secondary" id="quit-run">Back to title</button></div>
  </div>`, 'briefing', 'ui screen full');
  on(root, '#start-day', onStart);
  on(root, '#quit-run', onQuit);
  const onKey = (e: KeyboardEvent) => { if (e.code === 'Enter') onStart(); };
  window.addEventListener('keydown', onKey);
  return { close: () => { leave(root); window.removeEventListener('keydown', onKey); } };
}

// ---- Results ------------------------------------------------------------------------------------

export function showRoundResults(
  sm: DaySummary, run: RunState, extra: { deliveries: number; stars: number; stories: readonly TownStory[]; snapshot?: string; /** M29 step 6: bottles found today, by their stories. */ finds?: readonly string[] }, onNext: () => void,
): Closable {
  const storyRows = extra.stories.map((t) => `<p class="story" data-npc="${t.npcId}">${esc(t.text)}</p>`).join('');
  // M30: sunset's bonus stars (Stamps) and what Ascension took off.
  const sunset = `${sm.extra ? `<div class="row" id="res-extra"><span>Sunset bonus</span><b class="good">+${sm.extra}&nbsp;★</b></div>` : ''}${sm.lost ? `<div class="row" id="res-lost"><span>Lost (${run.ascension >= 13 ? 'breaks, mail left' : 'breaks'})</span><b class="bad">−${sm.lost}&nbsp;★</b></div>` : ''}`;
  const fest = sm.day >= ROUND.days;
  // Graphics PR 9: a postcard. The left half is the town at sunset (the renderer's snapshot), the right half the day:
  // warmth against the target as a filling bar, the stars one by one, coins counting up, and the townsfolk's stories.
  const pct = Math.min(100, Math.round((sm.warmth / Math.max(1, sm.target)) * 100));
  const stars = Math.min(12, extra.stars);
  const root = el(`<div class="card postcard">
    <div class="pc-pic">${extra.snapshot ? `<img id="res-snapshot" src="${extra.snapshot}" alt="The town at sunset">` : '<div class="pc-blank"></div>'}
      <span class="pc-stamp">${icon('letter', 26)}</span><span class="pc-mark">DAY ${sm.day}</span></div>
    <div class="pc-body">
    <h2>Sunset · day ${sm.day}</h2>
    <p class="${sm.met ? 'good' : 'muted'}" id="res-met">${fest ? (sm.met ? 'Festival won!' : 'Festival target missed') : sm.met ? 'Goal met!' : 'Goal missed'}</p>
    <div class="row"><span>Stars</span><b id="res-warmth">${sm.warmth} / ${sm.target}&nbsp;★</b></div>
    <div class="warm-bar${sm.met ? ' met' : ''}"><i style="--w:${pct}%"></i></div>
    <div class="row"><span>Deliveries</span><b>${extra.deliveries} · <span class="stars">${Array.from({ length: stars }, (_, k) => `<span style="--d:${0.5 + k * 0.12}s">★</span>`).join('')}</span>${extra.stars > stars ? ` ${extra.stars} ★` : ''}</b></div>
    <div class="row"><span>Coins</span><b id="res-coins">+${sm.coins} → ${run.coins}&nbsp;${COIN}</b></div>
    ${sunset}
    ${sm.favours ? `<div class="row" id="res-favours"><span>Favour done</span><b>✔ ${sm.favours > 1 ? `×${sm.favours}` : ''}</b></div>` : ''}
    ${sm.broken ? `<div class="row"><span>Broken</span><b>${sm.broken}</b></div>` : ''}
    ${sm.leftover ? `<div class="row"><span>Late mail left again</span><b>${sm.leftover}</b></div>` : ''}
    ${extra.finds?.length ? `<h3>Found today</h3>${extra.finds.map((t) => `<p class="story find">🍾 ${esc(t)}</p>`).join('')}` : ''}
    ${storyRows ? `<h3>Around town</h3>${storyRows}` : ''}
    <div class="sticky-foot"><button class="btn" id="results-next">${run.ended ? 'The end of the round' : 'To the shop'}</button></div>
    </div>
  </div>`, 'results');
  on(root, '#results-next', onNext);
  // Coins count up (with a tick) unless motion is reduced.
  const coinsEl = root.querySelector<HTMLElement>('#res-coins');
  let timer = 0;
  if (coinsEl && sm.coins > 0 && !document.body.classList.contains('reduce-motion')) {
    const start = run.coins - sm.coins, steps = Math.min(20, sm.coins);
    let k = 0;
    coinsEl.innerHTML = `+0 → ${start}&nbsp;${COIN}`;
    timer = window.setInterval(() => {
      k++;
      const got = Math.round((sm.coins * k) / steps);
      coinsEl.innerHTML = `+${got} → ${start + got}&nbsp;${COIN}`;
      coinTick(k);
      if (k >= steps) window.clearInterval(timer);
    }, 45);
  }
  return { close: () => { window.clearInterval(timer); leave(root); } };
}

// ---- The shop between days -----------------------------------------------------------------------

const itemName = (i: ShopItem) => (i.kind === 'binding' ? '📖 Bookbinding' : i.kind === 'pet' ? getPetDef(i.id as PetKind).name : i.kind === 'gear' ? getGear(i.id)?.name ?? i.id
  : i.kind === 'snack' ? `${getSnack(i.id)?.icon ?? ''} ${getSnack(i.id)?.name ?? i.id}` : getStampDef(i.id).name);
const itemBlurb = (i: ShopItem) => (i.kind === 'binding' ? `+${BOOK.binding} pages in your Stamp book for the rest of the round.` : i.kind === 'pet' ? `${getPetDef(i.id as PetKind).blurb} Comes along for the rest of the round.` : i.kind === 'gear' ? getGear(i.id)?.blurb ?? ''
  : i.kind === 'snack' ? `${getSnack(i.id)?.blurb ?? ''} One use, eaten during the day.` : stampWords(getStampDef(i.id).blurb));
const pageWord = (id: string) => { const n = pageCost(id); return n ? `${n} page${n === 1 ? '' : 's'}` : 'no page'; };
const KIND_LABEL: Record<ShopItem['kind'], string> = { stamp: 'Stamp', skill: 'Skill', pet: 'Pet', gear: 'Gear', snack: 'Snack', binding: 'Skill' };

/** The Snacks in the pockets, as icons. */
export const pocketsLine = (snacks: readonly string[]): string =>
  Array.from({ length: POCKETS }, (_, i) => { const d = snacks[i] ? getSnack(snacks[i]!) : undefined; return `<span class="pocket" title="${esc(d?.name ?? 'Empty pocket')}">${d?.icon ?? '·'}</span>`; }).join('');

const CHOICE_LABEL: Record<EventChoice, string> = {
  leave: 'Leave', pay: 'Pay 15 🪙', trade: 'Trade a Stamp', sell: 'Sell a Stamp', adopt: 'Adopt it', feed: 'Feed it', bet: 'Bet 20 🪙', take: 'Take the map',
  ghost: 'Pay 25 🪙 for a Keepsake', upgrade: 'Upgrade one (free)', upgrade2: 'Upgrade two · 40 🪙', promise: 'Promise', favour: 'I\'ll be there',
};
/** Choices that ask for a Stamp (or a Keepsake) next. */
const PICKS: readonly EventChoice[] = ['trade', 'sell', 'ghost', 'upgrade', 'upgrade2'];
/** What a picking choice can pick from. */
const pickable = (run: RunState, c: EventChoice): string[] =>
  c === 'ghost' ? ghostOffers(run) : c === 'upgrade' || c === 'upgrade2' ? upgradableIn(run) : tradeable(run, c === 'trade');

/** The encounter card a shop visit may open with (M17b). Trading and selling ask which Stamp. */
function eventCard(run: RunState, picking: EventChoice | null, first: string | null = null): string {
  const ev = run.event!;
  const def = getEvent(ev.id);
  // M19b: the ghost's Keepsakes, and Veikko's workbench (one Stamp, or two in turn).
  if (picking === 'ghost' || picking === 'upgrade' || picking === 'upgrade2') {
    const ids = pickable(run, picking).filter((id) => id !== first || run.stamps.filter((x) => x === id).length > 1);
    // After M25: full Stamp cards, not just names; an upgrade shows what the Stamp becomes.
    const rows = `<div class="stamps">${ids.map((id) => `<button class="pick" id="ev-stamp-${domId(id)}" data-nav>${stampCard(id, picking === 'ghost' ? '' : `<p class="upgrade-note good">→ ${esc(getStampDef(`${id}+`).blurb)}</p>`, run.stamps)}</button>`).join('')}</div>`;
    const ask = picking === 'ghost' ? 'Which Keepsake?' : picking === 'upgrade2' ? (first ? `And the second? (first: ${esc(getStampDef(first).name)})` : 'Which two Stamps? Pick the first.') : 'Which Stamp?';
    return `<div class="event-card" id="event-card"><h2>${esc(def.name)}</h2><p>${ask}</p>${rows}<p><button class="btn small" id="ev-back">Back</button></p></div>`;
  }
  if (picking === 'trade' || picking === 'sell') {
    const ids = tradeable(run, picking === 'trade');
    const rows = `<div class="stamps">${ids.map((id) => {
      const d = getStampDef(id);
      const extra = picking === 'sell' ? `<p class="upgrade-note good">Sells for ${PRICES[d.rarity]}&nbsp;${COIN}</p>` : '';
      return `<button class="pick" id="ev-stamp-${domId(id)}" data-nav>${stampCard(id, extra, run.stamps)}</button>`;
    }).join('')}</div>`;
    return `<div class="event-card" id="event-card"><h2>${esc(def.name)}</h2><p>${picking === 'trade' ? 'Which Stamp do you trade?' : 'Which Stamp do you sell?'}</p>
      ${rows}<p><button class="btn small" id="ev-back">Back</button></p></div>`;
  }
  const choices = eventChoices(run).map((c) => `<button class="btn${c.choice === 'leave' ? ' small' : ''}" id="ev-${c.choice}" ${c.ok ? '' : 'disabled'} data-nav>${CHOICE_LABEL[c.choice]}</button>`).join(' ');
  return `<div class="event-card" id="event-card"><h2>${esc(def.name)}</h2><p>${esc(def.line)}</p><div class="choices">${choices}</div></div>`;
}

/**
 * UX PR 4: the subclass at the top of the book. Converted: its badge, the band, the I / II / III ladder with
 * progress and what converting gave up. A generalist: one compact card per subclass with n/3 and Become.
 */
/** UX: the subclass's two combo seals: on this round, its seal and what it does; not yet, its riddle (as in the Album). */
function subclassSeals(run: RunState, sub: NonNullable<ReturnType<typeof subclassOf>>): string {
  const mine = comboDefs.filter((d) => d.subclass === `${run.courier}.${sub.id}`);
  if (!mine.length) return '';
  const active = new Set(combosIn(run.stamps).map((c) => c.id));
  return `<div class="sc-seals" id="sc-seals"><small class="muted">Combo seals</small>${mine.map((d) => active.has(d.id)
    ? `<div class="sc-seal on" id="sc-seal-${d.id}" data-seal="combo:${d.id}">${sealSvg(d, 34)}<div><b>${esc(d.name)}</b> <span class="good">✓ on</span><small>${esc(stampWords(d.blurb))}</small></div></div>`
    : `<div class="sc-seal" id="sc-seal-${d.id}"><span class="blank-seal"></span><div><b>???</b><small class="muted">${esc(d.hint ?? 'Two of this subclass\'s Stamps, together.')}</small></div></div>`).join('')}</div>`;
}

function subclassCard(run: RunState, sub: ReturnType<typeof subclassOf>): string {
  const styles = stylesOf(run.courier);
  if (!styles.length) return '';
  const who = esc(courierTheme(run.courier).name);
  if (sub) {
    const n = styleCount(run.stamps, sub), rank = Math.max(1, subclassRank(run.stamps));
    const parts = [sub.bonus, sub.capstone, sub.mastery];
    const ladder = parts.map((part, i) => part ? `<li class="${n >= SUBCLASS_RANKS[i]! ? 'got' : ''}${i === rank ? ' next' : ''}"><span class="rk">${'I'.repeat(i + 1)}</span><span>${esc(stampWords(part.blurb))}</span><span class="need muted">${Math.min(n, SUBCLASS_RANKS[i]!)}/${SUBCLASS_RANKS[i]}</span></li>` : '').join('');
    return `<div class="subclass-panel sc-card" id="subclass-panel" style="--style:${sub.color}">
      <div class="sc-top"><span class="art-btn sc-badge" data-stamp="${subclassBadge(run.courier, sub.id)}">${stampSvg(subclassBadge(run.courier, sub.id), 64)}<span class="sc-rank">${'I'.repeat(rank)}</span></span>
        <div><div class="sc-band"><b>${who} is a ${esc(sub.name)}</b> · Rank ${'I'.repeat(rank)} <span class="muted">(${n} Stamps)</span></div><p class="muted">${esc(stampWords(sub.blurb))}</p></div></div>
      <ul class="nr-ranks sc-ladder">${ladder}</ul>
      ${sub.cost ? `<p class="bad nr-small"><b>Gave up:</b> ${esc(stampWords(sub.cost.blurb))}</p>` : ''}
      <button class="btn tiny secondary" id="see-move" data-nav>▶ See the move</button>
      ${subclassSeals(run, sub)}
      <p class="muted nr-small">Fewer than ${SUBCLASS_RANKS[0]} ${esc(sub.name)} Stamps and you are a generalist again.</p></div>`;
  }
  return `<div class="subclass-panel sc-gen" id="subclass-panel"><div class="sc-band"><b>Generalist</b> <span class="muted">every Stamp works · convert at ${SUBCLASS_RANKS[0]} Stamps of one subclass</span></div>
    <div class="sc-opts">${styles.map((st) => {
      const n = styleCount(run.stamps, st), ok = convertible(run.stamps).includes(st);
      return `<div class="sc-opt${ok ? ' ready' : ''}" style="--style:${st.color}"><div class="sc-opt-head"><span class="art-btn" data-stamp="${subclassBadge(run.courier, st.id)}">${stampSvg(subclassBadge(run.courier, st.id), 36)}</span><b>${esc(st.name)}</b><span class="muted">${n}/${SUBCLASS_RANKS[0]}</span></div>
        <div class="sc-bar"><span style="width:${Math.min(100, (n / SUBCLASS_RANKS[0]!) * 100)}%"></span></div>
        ${ok ? `<button class="btn tiny" id="convert-${st.id}">Become a ${esc(st.name)}</button>${subclassTerms(st, run.stamps)}` : `<p class="muted nr-small">${esc(stampWords(st.blurb))}</p>`}</div>`;
    }).join('')}</div></div>`;
}

export function showRoundShop(run: RunState, unlocked: readonly string[], onChange: () => void, onDone: () => void, restored: readonly string[] = []): Closable {
  const root = el('', 'round-shop', 'ui screen full');
  let picking: EventChoice | null = null;
  let first: string | null = null;
  // UX PR 4: on a phone the counter and the book are tabs (on wider screens both panes show).
  let tab: 'counter' | 'book' = 'counter';
  const render = () => {
    const shop = openShop(run, unlocked);
    // An encounter first (M17b): the shop opens once it is answered.
    if (run.event && !run.event.done) {
      root.innerHTML = `<div class="card wide shop-event">${eventCard(run, picking, first)}</div>`;
      const answer = (c: EventChoice, stamp?: string) => { if (answerEvent(run, c, stamp, unlocked)) { picking = null; first = null; onChange(); render(); } };
      for (const c of eventChoices(run)) {
        on(root, `#ev-${c.choice}`, () => { if (PICKS.includes(c.choice)) { picking = c.choice; render(); } else answer(c.choice); });
      }
      if (picking) {
        for (const id of pickable(run, picking)) {
          on(root, `#ev-stamp-${domId(id)}`, () => {
            if (picking === 'upgrade2' && !first) { first = id; render(); return; }
            answer(picking!, picking === 'upgrade2' ? `${first},${id}` : id);
          });
        }
      }
      on(root, '#ev-back', () => { picking = null; first = null; render(); });
      return;
    }
    const over = overSlots(run);
    const itemHtml = (it: ShopItem, i: number) => {
      const sold = shop.bought.includes(i);
      const rarity = it.kind === 'stamp' || it.kind === 'skill' ? getStampDef(it.id).rarity : 'common';
      const full = it.kind === 'snack' && run.snacks.length >= POCKETS;
      const own = it.kind === 'stamp' && getStampDef(it.id).courier;
      const pic = it.kind === 'stamp' || it.kind === 'skill' ? `<div class="art">${stampSvg(it.id, 96)}</div>` : `<div class="art icon-art">${it.kind === 'pet' ? icon('paw', 48) : it.kind === 'snack' ? `<span class="emoji">${getSnack(it.id)?.icon ?? ''}</span>` : it.kind === 'binding' ? icon('book', 48) : icon('satchel', 48)}</div>`;
      return `<div class="stamp buyable ${rarity}${own ? ' own' : ''}${sold ? ' sold' : ''}" id="shop-card-${i}">${pic}${sold ? '<span class="sold-mark">SOLD</span>' : ''}<div class="kind muted">${own ? `<span class="own-tag">${esc(courierTheme(own).name)}'s</span> ${it.kind === 'stamp' ? styleTag(it.id) : ''} ` : ''}${KIND_LABEL[it.kind]}${it.kind === 'stamp' ? ` · ${getStampDef(it.id).bargain ? '<b class="bargain">Bargain</b>' : rarity} · ${pageWord(it.id)}` : ''}</div><div class="n">${esc(itemName(it))}</div><div class="muted">${esc(itemBlurb(it))}</div>${it.kind === 'stamp' ? stackTag(it.id) : ''}${it.kind === 'stamp' && !sold ? styleNote(it.id, run.stamps) + gapNote(it.id, run.stamps) + ownedNote(it.id, run.stamps) : ''}
        <button class="btn tiny price-tag" id="buy-${i}" ${sold || full || run.coins < it.price ? 'disabled' : ''}>${sold ? 'Sold' : full ? 'Pockets full' : `${it.price}&nbsp;${COIN}`}</button></div>`;
    };
    // Graphics PR 9: shelves by kind, each with its own heading.
    const SHELVES: [string, ShopItem['kind'][]][] = [['Stamps', ['stamp', 'skill', 'binding']], ['Pets', ['pet']], ['Snacks', ['snack']], ['Gear and services', ['gear']]];
    const items = SHELVES.map(([name, kinds]) => {
      const here = shop.stock.map((it, i) => ({ it, i })).filter((x) => kinds.includes(x.it.kind));
      return here.length ? `<div class="shelf-row"><h4 class="shelf-name">${name}</h4><div class="stamps shop-items">${here.map((x) => itemHtml(x.it, x.i)).join('')}</div></div>` : '';
    }).join('');
    // The book's pages as a row of slots, filled with the Stamps in them.
    const pagesRow = run.options.slots ? (() => {
      const cells: string[] = [];
      for (const b of bookList(run.stamps)) for (let n = 0; n < b.n; n++) for (let k = 0; k < Math.max(1, pageCost(b.id)); k++) cells.push(pageCost(b.id) ? `<span class="slot full" data-stamp="${b.id}" title="${esc(getStampDef(b.id).name)}">${k === 0 ? stampSvg(b.id, 20) : ''}</span>` : '');
      const filled = cells.filter(Boolean);
      const total = Math.max(filled.length, slotsOf(run));
      return `<div class="page-slots" id="page-slots">${filled.join('')}${Array.from({ length: Math.max(0, total - filled.length) }, () => '<span class="slot"></span>').join('')}</div>`;
    })() : '';
    // UX PR 4: the book as full Stamp cards, and the subclass as a card of its own at the top.
    const sub = subclassOf(run.stamps);
    const subPanel = subclassCard(run, sub);
    const book = bookList(run.stamps).map((b) => {
      const d = getStampDef(b.id);
      if (d.subclass) return ''; // shown as the subclass card
      const asleep = isDormant(b.id, sub);
      const back = removalReverts(run, b.id);
      const st = d.style ? styleDefs.find((x) => x.courier === d.courier && x.id === d.style) : undefined;
      return `<div class="bcard ${d.rarity}${d.courier ? ' own' : ''}${st ? ' styled' : ''}${asleep ? ' dormant' : ''}"${st ? ` style="--style:${st.color}"` : ''}>
        <span class="art-btn" data-stamp="${b.id}">${stampSvg(b.id, 64)}</span>
        <div class="bc-body"><div class="bc-name"><b>${esc(d.name)}</b>${b.n > 1 ? ` <span class="bc-n">×${b.n}</span>` : ''}</div>
          <div class="bc-meta muted">${d.courier ? `<span class="own-tag">${esc(courierTheme(d.courier).name)}'s</span> ${styleTag(b.id)} ` : ''}${d.rarity}${run.options.slots ? ` · ${pageWord(b.id)}` : ''} ${stackTag(b.id)}</div>
          <div class="bc-blurb">${esc(stampWords(d.blurb))}</div>
          ${b.n > 1 && stackTag(b.id) && !copiesStack(b.id) ? `<div class="bc-dupe bad" data-dupe="${b.id}">Extra copies add nothing: you can remove ${b.n - 1}.</div>` : ''}
          ${asleep && sub ? `<div class="bc-asleep bad">Dormant while you are a ${esc(sub.name)}</div>` : ''}
          <button class="btn tiny bc-remove" id="remove-${domId(b.id)}" ${over === 0 && run.coins < removePrice(run) ? 'disabled' : ''}>${over ? 'Remove (free)' : `Remove · ${removePrice(run)}&nbsp;${COIN}`}${back ? ' · back to generalist' : ''}</button></div></div>`;
    }).join('');
    // UX PR 3: tomorrow's card is chosen in its own dialog; the header shows the choice so far.
    const tomorrowCard = getCard(run.nextCards ? run.card : run.festival);
    const tomorrowName = esc(tomorrowCard.name) + (turfOf(tomorrowCard as DayCard, run.courier) === 'turf' ? ' ★' : turfOf(tomorrowCard as DayCard, run.courier) === 'tough' ? ' ⚑' : '');
    root.innerHTML = `<div class="card wide shop2" data-tab="${tab}">
      <div class="shop-head"><h2>The post office shop</h2>
        <div class="shop-pills"><span class="pill" id="shop-coins">${run.coins}&nbsp;${COIN}</span><span class="pill" id="shop-pockets">${pocketsLine(run.snacks)}</span><span class="pill muted">before day ${run.day}</span>
        <button class="btn tiny tmr-chip" id="tomorrow-chip" title="Tomorrow (${esc(bindingLabel('seeThrough') || 'unbound')})">Tomorrow: ${tomorrowName}</button></div></div>
      ${run.event?.result ? `<p class="muted" id="event-result" style="text-align:center">${esc(getEvent(run.event.id).name)}: ${esc(run.event.result)}</p>` : ''}
      <div class="shop-tabs" role="tablist"><button class="btn small${tab === 'counter' ? ' on' : ''}" id="tab-counter" role="tab" aria-selected="${tab === 'counter'}">Counter</button><button class="btn small${tab === 'book' ? ' on' : ''}" id="tab-book" role="tab" aria-selected="${tab === 'book'}">Your book${over ? ' ⚠' : ''}</button></div>
      <div class="shop-panes">
        <section class="counter-pane">
          <div class="pane-head"><h3>On the counter</h3><button class="btn small" id="reroll" title="New Stamps (${esc(bindingLabel('follow') || 'unbound')})" ${run.coins < rerollPrice(run) ? 'disabled' : ''}>↻ New Stamps · ${rerollPrice(run)}&nbsp;${COIN}</button></div>
          <div class="shelves">${items}</div>
        </section>
        <section class="book-pane">
          <div class="pane-head"><h3>Your Stamp book</h3><span class="muted" id="shop-pages">${pagesLine(run)}</span></div>
          ${pagesRow}
          ${over ? `<p class="bad" id="over-slots">Your book is ${over} page${over === 1 ? '' : 's'} over: take Stamps out (free) before tomorrow.</p>` : ''}
          ${subPanel}
          <div class="shop book-cards">${book || '<p class="muted">No Stamps yet.</p>'}</div>
          ${shelf(run)}
        </section>
      </div>
      <div class="sticky-foot"><button class="btn" id="shop-done" ${over ? 'disabled' : ''}>On to day ${run.day} ▸</button></div>
    </div>`;
    on(root, '#tab-counter', () => { tab = 'counter'; keep(render); });
    on(root, '#tab-book', () => { tab = 'book'; keep(render); });
    shop.stock.forEach((_, i) => on(root, `#buy-${i}`, () => { if (buy(run, i)) { coinSpend(); onChange(); keep(render); } }));
    // The whole card buys, not just the price tag (a click on the Stamp art still opens its details).
    shop.stock.forEach((_, i) => root.querySelector(`#shop-card-${i}`)?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button, [data-stamp]')) return;
      root.querySelector<HTMLButtonElement>(`#buy-${i}`)?.click();
    }));
    on(root, '#reroll', () => { if (reroll(run, unlocked)) { coinSpend(); onChange(); keep(render); } });
    for (const b of bookList(run.stamps)) on(root, `#remove-${domId(b.id)}`, () => { if (removeStamp(run, b.id)) { onChange(); keep(render); } });
    for (const st of stylesOf(run.courier)) on(root, `#convert-${st.id}`, () => { if (convert(run, st.id)) { onChange(); keep(render); firstMoves(run.courier, st.id); } });
    if (sub) on(root, '#see-move', () => showMoves(run.courier, sub.id));
    on(root, '#shop-done', () => { if (!overSlots(run)) openTomorrow('shop-done'); });
    on(root, '#tomorrow-chip', () => openTomorrow('tomorrow-chip'));
  };
  // UX PR 3: the Tomorrow dialog. Choosing a card is kept even if you go back to the shop; Set off leaves.
  let dialog: Closable | null = null;
  const openTomorrow = (from: string) => {
    if (dialog) return;
    dialog = showTomorrow(run, (i) => {
      chooseCard(run, i); onChange();
      // Only the chip changes; a full render would take the dialog (a child of the shop) with it.
      const chip = root.querySelector('#tomorrow-chip');
      if (chip) chip.innerHTML = `Tomorrow: ${esc(getCard(run.card).name)}`;
    }, () => {
      dialog = null;
      if (!overSlots(run)) onDone();
    }, () => {
      dialog = null;
      keep(render);
      root.querySelector<HTMLElement>(`#${from}`)?.focus();
    }, root, restored);
  };
  // The see-through key (T) opens it, which means nothing here; the follow key (R) rerolls. Both as bound in Controls.
  const tKey = (e: KeyboardEvent) => {
    if (!root.isConnected) { window.removeEventListener('keydown', tKey, true); return; }
    const tmr = keyIs(e.code, 'seeThrough'), again = keyIs(e.code, 'follow');
    if ((!tmr && !again) || e.repeat || rebinding() || dialog || document.getElementById('moves') || e.target instanceof HTMLInputElement || root.querySelector('#event-card')) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (again) root.querySelector<HTMLButtonElement>('#reroll:not([disabled])')?.click();
    else openTomorrow('tomorrow-chip');
  };
  window.addEventListener('keydown', tKey, true);
  /** Re-render without losing the scroll position. */
  const keep = (f: () => void) => {
    // UX: the shop fills the screen and each pane scrolls on its own (the card itself on a phone).
    const qs = ['.card', '.counter-pane', '.book-pane'];
    const at = qs.map((q) => root.querySelector(q)?.scrollTop ?? 0);
    f();
    qs.forEach((q, i) => { const e = root.querySelector(q); if (e) e.scrollTop = at[i]!; });
  };
  render();
  return { close: () => { window.removeEventListener('keydown', tKey, true); dialog?.close(); leave(root); }, refresh: () => keep(render) } as Closable;
}

/**
 * UX PR 3: tomorrow's day card in a dialog over the shop. ◀ ▶ (or a click) choose, Set off confirms,
 * Back / Esc / B / the scrim go back to the shop with the choice kept. Day 5 shows the Festival alone.
 */
export function showTomorrow(run: RunState, onChoose: (i: 0 | 1) => void, onGo: () => void, onBack: () => void, host: HTMLElement, restored: readonly string[] = []): Closable {
  const box = document.createElement('div');
  box.id = 'tomorrow';
  box.className = 'tmr';
  const next = run.nextCards;
  const cardHtml = (c: DayCard | FestivalDef, id: string, on: boolean) => {
    const tb = turfBadge(c, run.courier, true);
    const bits = [WEATHER_INFO[c.weather].name, c.event !== 'none' ? EVENT_INFO[c.event].name : ''].filter(Boolean).join(' · ');
    return `<b class="tmr-name">${esc(c.name)}</b>${tb ? `<span class="tmr-turf">${tb}</span>` : ''}<p>${esc(c.blurb)}</p>
      <dl><dt>Dawn</dt><dd>${dawnLine(dawnAt(run, c.id, run.day, restored))}</dd><dt>Weather</dt><dd>${bits || '—'}</dd>${(c as DayCard).generic ? '' : `<dt>Districts</dt><dd>${c.focus.map(districtName).join(' & ') || 'all of town'}</dd>`}
      ${c.tipMul ? `<dt>Tips</dt><dd>×${c.tipMul}</dd>` : ''}${'reward' in c && c.reward ? `<dt>Reward</dt><dd>+${c.reward}&nbsp;${COIN} if you meet the goal</dd>` : ''}</dl>
      ${on ? '<span class="tmr-on">✓ Chosen</span>' : ''}<span hidden>${id}</span>`;
  };
  const draw = () => {
    const chosen = next ? getCard(run.card) : getCard(run.festival);
    box.innerHTML = `<div class="tmr-sheet" role="dialog" aria-modal="true" aria-labelledby="tmr-title">
      <div class="tmr-head"><h2 id="tmr-title">Tomorrow · day ${run.day}</h2><button class="btn tiny secondary" id="tmr-x" aria-label="Back to the shop" data-sound="back">✕</button></div>
      ${next ? `<p class="muted">Pick the day you deliver. You can change it until you set off.</p>
        <div class="tmr-cards" role="radiogroup" aria-label="Day card">${next.map((id, i) => {
          const c = getCard(id), on = run.card === id;
          return `<button class="tmr-card daycard${on ? ' on' : ''}" id="card-${i}" role="radio" aria-checked="${on}" data-nav${on ? ' data-pad-start' : ''}>${cardHtml(c, id, on)}</button>`;
        }).join('')}</div>`
        : `<p class="muted">The last day is the Festival.</p><div class="tmr-cards"><div class="tmr-card daycard on festival">${cardHtml(chosen, run.festival, false)}</div></div>`}
      <div class="tmr-foot"><button class="btn secondary" id="tmr-back" data-back data-nav data-sound="back">◀ Back to the shop</button>
        <button class="btn" id="tmr-go" data-nav${next ? '' : ' data-pad-start'}>Set off: ${esc(chosen.name)} ▸</button></div>
    </div>`;
    box.querySelector('#tmr-x')!.addEventListener('click', back);
    box.querySelector('#tmr-back')!.addEventListener('click', back);
    box.querySelector('#tmr-go')!.addEventListener('click', go);
    next?.forEach((_, i) => {
      const b = box.querySelector<HTMLElement>(`#card-${i}`)!;
      b.addEventListener('click', keepFocus(() => choose(i as 0 | 1)));
      b.addEventListener('padfocus', () => choose(i as 0 | 1));
    });
  };
  const choose = (i: 0 | 1) => { if (next && run.card !== next[i]) { onChoose(i); draw(); } };
  let done = false;
  const finish = () => { done = true; window.removeEventListener('keydown', keys, true); box.remove(); };
  const back = () => { if (done) return; finish(); onBack(); };
  const go = () => { if (done) return; finish(); onGo(); };
  const keys = (e: KeyboardEvent) => {
    if (!box.isConnected) { window.removeEventListener('keydown', keys, true); return; }
    if (e.code === 'Escape' || e.code === 'Backspace') { e.stopImmediatePropagation(); e.preventDefault(); back(); return; }
    if (next && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      e.preventDefault();
      const i = (e.code === 'ArrowLeft' ? 0 : 1) as 0 | 1;
      choose(i);
      box.querySelector<HTMLElement>(`#card-${i}`)?.focus();
      return;
    }
    if (e.code === 'Tab') {
      // Keep the focus inside the dialog.
      const f = [...box.querySelectorAll<HTMLElement>('button:not([disabled])')];
      const i = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    }
  };
  box.addEventListener('click', (e) => { if (e.target === box) back(); });
  window.addEventListener('keydown', keys, true);
  draw();
  host.appendChild(box);
  (box.querySelector<HTMLElement>('[data-pad-start]') ?? box.querySelector<HTMLElement>('#tmr-go'))?.focus();
  pageTurn();
  return { close: () => { if (!done) finish(); } };
}

// ---- Round end -----------------------------------------------------------------------------------

/** M24: a badge as a chip (the round end, the Album). */
const badgeChip = (id: string, locked = false, count = 0) => {
  const b = getBadge(id);
  return b ? `<div class="badge-chip r${b.rarity}${locked ? ' locked' : ''}" data-badge="${b.id}" title="${esc(b.blurb)}"><span class="bi">${locked ? '?' : b.icon}</span><b>${esc(b.name)}${count > 1 ? ` ×${count}` : ''}</b><small>${esc(b.blurb)}</small></div>` : '';
};
export { badgeChip };

export function showRoundEnd(run: RunState, reward: RoundReward, onTitle: () => void): Closable {
  const title = run.ended === 'won' ? 'The round is done: well delivered!' : 'The round is over';
  const last = run.history[run.history.length - 1];
  // Graphics PR 9: a strip of the five days, each a little postcard with its stars against the goal (M30).
  const rows = run.history.map((h) => `<div class="day${h.met ? ' met' : ''}"><b>Day ${h.day}</b><span class="muted">${esc(getCard(h.card).name)}</span><span class="w">${h.warmth} / ${h.target}${h.goodwill === undefined ? ' ★' : ''}</span><span class="tick">${h.met ? '✓' : '✗'}</span></div>`).join('');
  const place = reward.restored ? PROJECTS.find((p) => p.id === reward.restored) : undefined;
  const root = el(`<div class="card round-end">
    <div class="end-banner ${run.ended ?? ''}"><h2 id="end-title">${title}</h2>
    ${run.ended === 'lost' && last ? `<p class="muted" id="end-short">The Festival needed ${last.target} ★; you reached ${last.warmth}. So close next time.</p>` : ''}</div>
    <div class="day-strip">${rows}</div>
    <div class="row"><span>Score${run.ascension ? ` <span class="muted">(A${run.ascension}: ${run.score} +${Math.round(ASCENSION.scorePerLevel * run.ascension * 100)}%)</span>` : ''}</span><b id="end-score">${finalScore(run)}</b></div>
    <div class="row"><span>Post stamps${reward.postSplit?.win ? ` <span class="muted" id="end-post-split">(+${reward.postSplit.score} for the score, +${reward.postSplit.win} for the win${run.ascension ? ` at A${run.ascension}` : ''})</span>` : ''}</span><b id="end-post">+${reward.postStamps}</b></div>
    ${reward.badges?.length ? `<h3>Badges</h3><div class="end-badges" id="end-badges">${reward.badges.map((b) => badgeChip(b)).join('')}</div>` : ''}
    ${reward.milestones?.length ? reward.milestones.map((m) => `<p class="good" id="end-milestone-${m.level}">Milestone A${m.level}: ${m.title ? `${esc(courierTheme(run.courier).name)} earns the title <b class="master-title">${esc(m.title)}</b>` : `<b>${esc(m.label)}</b> is in the wardrobe`}!</p>`).join('') : ''}
    ${(reward.letters ?? []).map((id) => { const l = courierLetters.find((x) => x.id === id); return l ? `<p class="good" id="end-letter-${id}">✉ A letter for ${esc(courierTheme(l.courier).name)} from ${esc(l.from)}: <b>“${esc(l.title)}”</b>. Read it in the Album.</p>` : ''; }).join('')}
    ${reward.nearMiss ? `<p class="good" id="end-near-miss">So close! ${esc(reward.nearMiss.why)} Halla slips you +${reward.nearMiss.postStamps} post stamps for the effort.</p>` : ''}
    ${(reward.commissions ?? []).map((id) => { const j = getCommission(id); if (!j) return ''; const piece = j.reward.cosmetic ? getCosmetic(j.reward.cosmetic) : undefined; return `<p class="good" id="end-commission-${id}">Commission done: ${j.icon} <b>${esc(j.name)}</b> · +${j.reward.postStamps} post stamps${piece ? `, and <b>${esc(piece.name)}</b> is in the wardrobe` : ''}!</p>`; }).join('')}
    ${reward.souvenirs?.length ? `<p id="end-souvenirs">🏠 Sent home for the house: ${Object.entries(reward.souvenirs.reduce((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {} as Record<string, number>)).map(([k, n]) => { const m = getMaterial(k); return m ? `<span class="chip" title="${esc(m.name)}">${m.icon} ${n}</span>` : ''; }).join(' ')} <span class="muted">(craft with them from Home on the title screen)</span></p>` : ''}
    ${(reward.trophies ?? []).map((id) => { const t = getTrophy(id); return t ? `<p class="good" id="end-trophy-${id}">${t.icon} The town builds <b>${esc(t.name.replace(/^The /, 'the '))}</b> ${esc(t.where)}, in honour of ${esc(courierTheme(run.courier).name)}!</p>` : ''; }).join('')}
    ${reward.festivalCosmetic ? `<p class="good" id="end-festival-piece">First ${esc(getCard(run.festival).name)} won: <b>${esc(getCosmetic(reward.festivalCosmetic)?.name ?? reward.festivalCosmetic)}</b> is in the wardrobe!</p>` : ''}
    ${reward.seals?.length ? `<p class="good" id="end-seals">New wax seals: ${reward.seals.map((x) => `<span class="seal-note"><i class="wax wax-${sealTier(x.level).id}" style="position:static;display:inline-block;width:12px;height:12px;vertical-align:-1px"></i> ${esc(getStampDef(x.id)?.name ?? x.id)} (${sealTier(x.level).name.toLowerCase()})</span>`).join(', ')}</p>` : ''}
    ${place ? `<p class="good" id="end-restored">The town restored <b>${esc(place.name)}</b>!</p><p class="muted">${esc(place.blurb)}</p>` : ''}
    ${reward.ascensionOpened !== null ? `<p class="good" id="end-asc">${esc(courierTheme(run.courier).name)}: <b>A${reward.ascensionOpened}</b> is open. ${esc(ascRules(reward.ascensionOpened)[0]?.blurb ?? '')}</p>` : ''}
    ${reward.unlocked.length ? `<h3>New in the Stamp pool</h3><div class="stamps" id="end-unlocks">${reward.unlocked.map((id) => stampCard(id)).join('')}</div>` : ''}
    ${reward.combos.length ? `<p class="good" id="end-combos">Combos found: ${reward.combos.map((id) => { const c = comboDefs.find((q) => q.id === id); return `<span data-seal="combo:${id}">${c ? sealSvg(c, 22) : ''} <b>${esc(c?.name ?? id)}</b></span>`; }).join(', ')}</p>` : ''}
    <div class="sticky-foot"><button class="btn" id="end-title-btn">Back to the title</button></div>
  </div>`, 'round-end');
  on(root, '#end-title-btn', onTitle);
  return { close: () => leave(root) };
}

// ---- Wardrobe (post stamps) ------------------------------------------------------------------------


export function showWardrobe(save: PlayerSave, onChange: (s: PlayerSave) => void, onClose: () => void): Closable {
  let s = save;
  const root = el('', 'wardrobe', 'ui screen full');
  // UX PR 5: clothes only, one outfit per courier; ◀ ▶ (or [ ]) choose whose.
  const ids = courierDefs.map((d) => d.id);
  const last = localStorage.getItem('onni.courier') ?? s.run?.courier ?? ids[0]!;
  let courier = ids.includes(last) ? last : ids[0]!;
  const step = (k: number) => { courier = ids[(ids.indexOf(courier) + k + ids.length) % ids.length]!; keep(); };
  // The live courier: one canvas (and one WebGL context) for the whole visit, put back in after each redraw.
  // The live courier, else the baked figure below.
  const ls = liveStage();
  const stage: Stage | null = ls?.stage ?? null;
  const dress = (look: Look | null, label: string) => {
    if (!ls) return;
    ls.stage.setLook(courier, look ?? lookOf(s, courier));
    ls.canvas.dataset.trying = look ? label : '';
  };
  /** The courier as dressed now: live, else a whole figure from the renderer, else the head portrait, else the emoji. */
  const figure = () => {
    if (stage) return '<span id="wr-live-slot"></span>';
    const url = dresser ? dressedUrl(courier, lookOf(s, courier)) : '';
    if (url) return `<img class="wr-figure" id="wr-figure" src="${url}" alt="">`;
    return portraits[courier] ? `<img class="portrait" src="${portraits[courier]}" alt="">` : `<span class="icon">${courierTheme(courier).icon}</span>`;
  };
  const render = () => {
    const c = courierTheme(courier);
    // UX: the whole screen, the courier on the left at all times; the clothes scroll on the right.
    root.innerHTML = `<div class="card wide wr" style="--c:${c.color};--cs:${c.soft}">
      <div class="nr-head"><button class="btn small" id="wardrobe-close" data-back>◀ Done</button><h2>Wardrobe</h2><span class="pill" title="Post stamps, earned by finishing rounds"><b id="post-stamps">${s.meta.postStamps}</b> ✉</span></div>
      <div class="wr-main">
        <div class="wr-stage">
          <div class="wr-who">${figure()}<div class="wr-name"><b>${esc(c.name)}</b><span class="muted">${esc(c.title)}</span><small class="muted" id="wr-trying">Dressing ${esc(c.name)}: the others keep their own outfits.</small></div></div>
          <div class="wr-nav"><button class="btn small" id="wr-prev" aria-label="Previous courier" data-nav>◀</button><span class="muted">${ids.indexOf(courier) + 1} / ${ids.length}</span><button class="btn small" id="wr-next" aria-label="Next courier" data-nav>▶</button></div>
        </div>
        <div class="wr-right" id="wr-right">${clothesHtml(s, { mode: 'title', courier })}</div>
      </div>
    </div>`;
    bindWardrobe(root, s, { mode: 'title', courier }, (n) => { if (n) { s = n; onChange(s); keep(); } });
    const slot = root.querySelector('#wr-live-slot');
    if (slot && ls) { slot.replaceWith(ls.canvas); dress(null, ''); }
    bindTryOn(root, s, courier, (look, label) => {
      dress(look, label);
      const img = root.querySelector<HTMLImageElement>('#wr-figure'), note = root.querySelector('#wr-trying');
      const url = dresser && !stage ? dressedUrl(courier, look ?? lookOf(s, courier)) : '';
      if (img && url) img.src = url;
      root.querySelector('.wr-who')?.classList.toggle('trying', !!look);
      if (note) note.innerHTML = look ? `Trying on <b>${esc(label)}</b>` : `Dressing ${esc(c.name)}: the others keep their own outfits.`;
    });
    on(root, '#wr-prev', () => step(-1));
    on(root, '#wr-next', () => step(1));
    on(root, '#wardrobe-close', onClose);
  };
  const keys = (e: KeyboardEvent) => {
    if (!root.isConnected) { document.removeEventListener('keydown', keys); return; }
    if (e.key === '[') step(-1); else if (e.key === ']') step(1);
  };
  document.addEventListener('keydown', keys);
  /** Re-render without losing the clothes' scroll position (the right-hand side, or the card on a narrow screen). */
  const keep = () => {
    const at = ['.card', '#wr-right'].map((q) => root.querySelector(q)?.scrollTop ?? 0);
    render();
    ['.card', '#wr-right'].forEach((q, i) => { const e = root.querySelector(q); if (e) e.scrollTop = at[i]!; });
  };
  render();
  return { close: () => { document.removeEventListener('keydown', keys); stage?.dispose(); leave(root); } };
}

// ---- In-day bar ------------------------------------------------------------------------------------

/** Day and stars against the goal (M30), top centre during a round day. */
export class RoundBar {
  readonly el: HTMLDivElement;
  private key = '';
  private lastWarmth = -1;
  private lastDay = -1;
  private wasMet = false;
  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'round-bar';
    this.el.className = 'ui';
    this.el.style.display = 'none';
    document.body.appendChild(this.el);
  }
  update(run: RunState | null, warmth: number, playing: boolean): void {
    document.body.classList.toggle('has-bar', Boolean(run) && playing);
    if (!run || !playing) { this.el.style.display = 'none'; return; }
    const R = roundDay(run);
    const key = `${run.day}|${warmth}`;
    this.el.style.display = 'block';
    if (key === this.key) return;
    this.key = key;
    const pct = Math.min(100, Math.round((warmth / R.target) * 100));
    this.el.innerHTML = `<span>${run.day >= ROUND.days ? 'Festival' : `Day ${run.day}/${ROUND.days}`}</span> <span class="bar"><i style="width:${pct}%"></i></span> <b id="round-warmth">★ ${warmth}/${R.target}</b>`;
    const met = warmth >= R.target;
    if (run.day !== this.lastDay) { this.lastDay = run.day; this.lastWarmth = -1; this.wasMet = met; }
    this.el.classList.toggle('met', met);
    // Graphics PR 4: the bar pulses when the stars go up, and bursts with a ✓ the moment the target is met.
    const restart = (cls: string) => { this.el.classList.remove(cls); void this.el.offsetWidth; this.el.classList.add(cls); };
    if (this.lastWarmth >= 0 && warmth > this.lastWarmth) restart('up');
    if (met && !this.wasMet && this.lastWarmth >= 0) { restart('burst'); this.el.insertAdjacentHTML('beforeend', '<span class="burst">✓</span>'); }
    this.lastWarmth = warmth;
    this.wasMet = met;
  }
}


/** The Round log (balancing pass): the last rounds, with a Copy button for play-test reports. */
export function showRoundLog(log: readonly RoundLogEntry[], onClose: () => void): Closable {
  const text = roundLogText(log);
  const root = el(`<div class="card">
    <h2>Round log</h2>
    <p class="muted">Your last ${log.length || 'few'} rounds, newest first. Copy them and paste them into a play-test report.</p>
    <pre id="round-log-text" class="round-log">${esc(text)}</pre>
    <p><button class="btn" id="round-log-copy" data-nav>Copy</button> <button class="btn small" id="round-log-close" data-nav>Close</button> <span class="muted" id="round-log-copied"></span></p>
  </div>`, 'round-log');
  on(root, '#round-log-copy', () => {
    const done = (ok: boolean) => { root.querySelector('#round-log-copied')!.textContent = ok ? 'Copied.' : 'Select the text and copy it.'; };
    if (navigator.clipboard) void navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    else done(false);
  });
  const close = () => leave(root);
  on(root, '#round-log-close', () => { close(); onClose(); });
  return { close };
}

// ---- Stamp album (Graphics PR 9) ------------------------------------------------------------------

/** M21: who tells a story chapter. */
const storyTeller = (id: string): string => { const q = getQuestDef(id); return q ? getNpcDef(q.giver).name : 'Someone'; };

const RARITY_ORDER = { common: 0, uncommon: 1, rare: 2, legendary: 3 } as const;

/**
 * Every Stamp in the game, by courier (general ones first, then the Keepsakes), each in its art; locked ones are
 * a grey silhouette until a round opens them. Below, the set seals and the combos found so far (M21: a hidden one
 * shows a blank seal and its hint). Tap any to see it big. The Album's Stamps tab (`ui/album.ts`).
 */
export function stampAlbumHtml(save: PlayerSave): string {
  const open = save.meta.stampsUnlocked;
  const base = stampDefs.filter((d) => !d.id.endsWith('+') && !d.subclass); // M23: subclass badges aren't collected
  const groups: [string, StampDef[]][] = [
    ['General', base.filter((d) => !d.courier && !isKeepsake(d.id))],
    ...courierDefs.map((c) => [`${c.name}'s`, base.filter((d) => d.courier === c.id)] as [string, StampDef[]]),
    ['Keepsakes', base.filter((d) => isKeepsake(d.id))],
  ];
  // M24: a Stamp that won a round wears a wax seal for the best level it won at.
  const sealsOf = save.meta.stampSeals ?? {};
  const wax = (id: string) => {
    const l = sealsOf[id];
    if (l === undefined) return '';
    const t = sealTier(l), next = nextSealTier(l);
    return `<i class="wax wax-${t.id}" data-wax="${t.id}" title="${t.name} seal: won at A${l}${next ? ` · win at A${next.level} for ${next.name.toLowerCase()}` : ''}"></i>`;
  };
  const cell = (d: StampDef) => {
    const locked = isLocked(d.id, open);
    return `<button class="album-cell ${d.rarity}${locked ? ' locked' : ''}" ${locked ? '' : `data-stamp="${d.id}"`} data-nav title="${locked ? 'Locked' : esc(d.name)}">${stampSvg(d, 64)}${locked ? '' : wax(d.id)}<span>${locked ? '?' : esc(d.name)}</span></button>`;
  };
  const total = base.length, have = base.filter((d) => !isLocked(d.id, open)).length;
  const sections = groups.filter(([, ds]) => ds.length).map(([name, ds]) => `<h3>${esc(name)} <span class="muted">${ds.filter((d) => !isLocked(d.id, open)).length} / ${ds.length}</span></h3>
    <div class="album-grid">${[...ds].sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]).map(cell).join('')}</div>`).join('');
  // A combo: found shows its seal; not yet found, its riddle (M21). M23d groups a subclass's own combos under it.
  const comboCell = (d: ComboDef) => save.meta.combos.includes(d.id) ? `<button class="album-cell" data-seal="combo:${d.id}" data-nav>${sealSvg(d, 56)}<span>${esc(d.name)}</span></button>` : `<div class="album-cell locked combo-hint" title="${esc(d.hint ?? '')}"><span class="blank-seal"></span><span>???</span>${d.hint ? `<small class="hint">${esc(d.hint)}</small>` : ''}</div>`;
  const seals = `<h3>Seals <span class="muted">${save.meta.combos.length} of ${comboDefs.length} combos found</span></h3>
    <div class="album-grid seals">${synergyDefs.map((d) => `<button class="album-cell" data-seal="syn:${esc(d.name)}" data-nav>${sealSvg(d, 56)}<span>${esc(d.name)}</span></button>`).join('')}
    ${comboDefs.filter((d) => !d.subclass).map(comboCell).join('')}</div>
    ${styleDefs.filter((st) => comboDefs.some((d) => d.subclass === `${st.courier}.${st.id}`)).map((st) => `<h4 class="album-sub" style="--style:${st.color}">${esc(st.name)}</h4>
    <div class="album-grid seals">${comboDefs.filter((d) => d.subclass === `${st.courier}.${st.id}`).map(comboCell).join('')}</div>`).join('')}`;
  const sealed = Object.keys(sealsOf).length, gold = Object.values(sealsOf).filter((l) => l >= 10).length;
  return `<p class="muted" id="album-count" style="text-align:center">${have} of ${total} Stamps open · finish rounds and win with each courier to open the rest</p>
    <p class="muted" id="album-seals" style="text-align:center">${sealed ? `${sealed} Stamps carry a wax seal (${gold} gold or better): win at a higher level to raise them.` : 'Win a round and every Stamp in your book takes a wax seal for the level you won at.'}</p>
    ${sections}${seals}`;
}
