import { bindTryOn, bindWardrobe, clothesHtml, gearHtml, liveStage, petsHtml, type WardrobeTab } from './wardrobe';
import { keepFocus, leave } from './feel';
import { stampSvg } from './stampart';
import { collectable, COLLECT_REWARDS, courierPriceFree, FREE, hireable, resolvePick, slotsUsed, stampStock, storePrice } from '../sim/free';
import { courierTheme } from '../sim/round';
import { getStampDef, stampDefs } from '../sim/stamps';
import { buyFreeStamp, equipFreeStamp, hireCourier, unequipFreeStamp } from '../save/save';
import { COSMETIC_SLOTS, cosmeticDefs, getNpcDef, petDefs, type CosmeticSlot, type Look } from '../sim/content';
import { dayRating, EVENT_INFO, WEATHER_INFO, type DayEvent, type Weather } from '../sim/dayplan';
import { getLetter, getQuestDef } from '../sim/quests';
import type { ViewState } from '../sim/view';
import { dayResults } from '../sim/world';
import {
  buyRankTest, equipCosmetic, lookOf, petsAllowed, togglePet, heartsFor, MAX_HEARTS, PROJECTS, projectLock, RANK_COST, RANK_NAMES, RANK_UNLOCKS, restore, type DaySummary, type PlayerSave,
} from '../save/save';

const el = (html: string, cls = 'ui screen', id?: string): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = cls;
  if (id) d.id = id;
  d.innerHTML = html;
  return d;
};

const starString = (n: number) => `<span class="stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;
const heartString = (n: number) => `<span class="hearts">${'♥'.repeat(n)}<span class="off">${'♥'.repeat(MAX_HEARTS - n)}</span></span>`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface MorningOptions {
  /** What today brings, in words. */
  parcelName: string;
  dayMinutes: number;
  role: 'host' | 'guest';
  dayNumber?: number;
  /** Known from the seed before the day starts (null for fixed test days). */
  forecast?: { weather: Weather; event: DayEvent; festival?: string } | null;
  /** The courier's own save, for the header line. */
  save?: PlayerSave | null;
  /** Host only: create a room and resolve with the invite link. Omit on later days (the room is open). */
  onInvite?: () => Promise<string>;
  /** Free play: back to the title and its rounds. */
  onRounds?: () => void;
  /** M26: scenario days this courier has played (host, free play). Choosing one makes today that scenario. */
  scenarios?: { id: string; name: string; blurb: string; best: number; /** The weather the scenario fixes, if it does. */ weather?: string }[];
  onScenario?: (id: string | null) => void;
}

export interface MorningUi {
  /** Resolves when the day starts (host: Start pressed; guest: the host started). */
  done: Promise<void>;
  /** Host: begin the day (same as pressing Start). Guest: close the lobby once the day is running. */
  start: () => void;
  setRoster: (names: readonly string[]) => void;
  setStatus: (text: string) => void;
}

/** Morning at the post office, doubling as the lobby for online play. */
export function showMorning(o: MorningOptions): MorningUi {
  const host = o.role === 'host';
  const f = o.forecast;
  const sv = o.save;
  const html = `<div class="card">
    <h1>Onni town</h1>
    <p class="muted">${o.dayNumber ? `Day ${o.dayNumber} · ` : ''}Morning at the post office</p>
    ${sv ? `<p class="muted" id="morning-save">${RANK_NAMES[sv.rank]} · ${sv.warmth} Warmth · ${sv.coins} Coins</p>` : ''}
    <p>Forecast: <b id="forecast">${f ? WEATHER_INFO[f.weather].name.toLowerCase() : 'clear'}</b>${f ? ` <span class="muted">${WEATHER_INFO[f.weather].blurb}</span>` : ''}</p>
    ${f?.festival ? `<p>🎉 <b id="festival">${esc(f.festival)}</b> <span class="muted">A Festival day: themed mail, and the whole town turns out.</span></p>` : ''}
    ${f && f.event !== 'none' ? `<p>Today: <b id="event">${EVENT_INFO[f.event].name}</b> <span class="muted">${EVENT_INFO[f.event].blurb}</span></p>` : ''}
    ${host && o.scenarios?.length ? `<div id="scenario-pick" role="radiogroup" aria-label="Day type" style="margin:6px 0"><span class="muted">Today:</span>
      <button class="btn small on" role="radio" aria-checked="true" data-sc="">Ordinary day</button>${o.scenarios.map((s) => `<button class="btn small secondary" role="radio" aria-checked="false" data-sc="${esc(s.id)}" title="${esc(s.blurb)}">🧭 ${esc(s.name)}${s.best ? ` · ${['', 'Bronze', 'Silver', 'Gold'][s.best]}` : ''}</button>`).join('')}</div>` : ''}
    <p>Parcels: <b>${o.parcelName}</b></p>
    <p class="muted">The day lasts about ${o.dayMinutes} minute${o.dayMinutes === 1 ? '' : 's'}. Read the time from the sky.${f ? ' A Stamp draft opens as you set off (keys 1 / 2 / 3).' : ''}</p>
    <p id="lobby-status" class="muted"></p>
    <div id="invite" style="display:none">
      <p class="muted">Share this link with up to 3 friends:</p>
      <input id="invite-link" readonly style="width:100%;padding:6px;border-radius:8px;border:1px solid #c9ccd3">
      <button class="btn" id="copy-link" style="margin-top:8px;padding:6px 16px;font-size:14px">Copy link</button>
    </div>
    <p id="roster" class="muted"></p>
    ${host ? `<button class="btn" id="start-day">Start day</button>
    ${o.onInvite ? '<button class="btn" id="invite-btn" style="background:#6fa8dc;margin-left:8px">Invite friends</button>' : ''}
    ${o.onRounds ? '<button class="btn small secondary" id="to-rounds" style="margin-left:8px">Back to rounds</button>' : ''}
    <p class="muted">Enter, F or controller X also starts</p>` : ''}
  </div>`;
  const root = el(html, 'ui screen', 'morning');
  document.body.appendChild(root);
  const q = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;

  let resolve!: () => void;
  const done = new Promise<void>((r) => (resolve = r));
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    leave(root);
    window.removeEventListener('keydown', onKey);
    resolve();
  };
  const onKey = (e: KeyboardEvent) => { if (host && e.code === 'Enter') finish(); };
  window.addEventListener('keydown', onKey);

  if (host) {
    root.querySelectorAll<HTMLElement>('#scenario-pick [data-sc]').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll<HTMLElement>('#scenario-pick [data-sc]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.classList.toggle('secondary', !on); x.setAttribute('aria-checked', String(on)); });
      o.onScenario?.(b.dataset.sc || null);
      // The forecast follows the pick: a scenario that fixes the weather (the tide wants a clear day) overrides it.
      const fixed = o.scenarios?.find((d) => d.id === b.dataset.sc)?.weather as Weather | undefined, w: Weather = fixed && fixed in WEATHER_INFO ? fixed : f?.weather ?? 'clear';
      q('#forecast').textContent = WEATHER_INFO[w].name.toLowerCase();
      const note = root.querySelector('#forecast')?.nextElementSibling;
      if (note) note.textContent = WEATHER_INFO[w].blurb;
    }));
    q('#start-day').addEventListener('click', finish);
    if (o.onRounds) { const back = o.onRounds; root.querySelector('#to-rounds')?.addEventListener('click', back); }
    q('#invite-btn')?.addEventListener('click', async () => {
      const btn = q<HTMLButtonElement>('#invite-btn');
      btn.disabled = true;
      q('#lobby-status').textContent = 'Opening the post office doors…';
      try {
        const link = await o.onInvite!();
        q<HTMLInputElement>('#invite-link').value = link;
        q('#invite').style.display = 'block';
        q('#lobby-status').textContent = 'Waiting for friends. Start whenever you are ready.';
        btn.style.display = 'none';
      } catch (err) {
        q('#lobby-status').textContent = `Could not open an online room: ${(err as Error).message}`;
        btn.disabled = false;
      }
    });
    q('#copy-link').addEventListener('click', () => {
      const input = q<HTMLInputElement>('#invite-link');
      void navigator.clipboard?.writeText(input.value);
      input.select();
      q('#copy-link').textContent = 'Copied!';
    });
  }

  return {
    done,
    start: finish,
    setRoster: (names) => { q('#roster').textContent = names.length > 1 ? `Couriers: ${names.join(', ')}` : ''; },
    setStatus: (text) => { q('#lobby-status').textContent = text; },
  };
}

/** Blocking overlay with one button (host left, room full, ...). */
export function showNotice(title: string, body: string, button: string, onClick: () => void, id = 'notice'): void {
  const root = el(`<div class="card"><h2>${title}</h2><p>${body}</p><button class="btn" id="notice-btn">${button}</button></div>`, 'ui screen', id);
  root.style.zIndex = '30';
  document.body.appendChild(root);
  root.querySelector('#notice-btn')!.addEventListener('click', onClick);
}

/** Where the day's tips came from (M12): base, golden hour, on time, chains. */
function tipBreakdown(state: ViewState): string {
  const sum = (f: (d: ViewState['deliveries'][number]) => number) => state.deliveries.reduce((a, d) => a + f(d), 0);
  const golden = sum((d) => d.tipParts?.golden ?? 0), due = sum((d) => d.tipParts?.due ?? 0), chain = sum((d) => d.tipParts?.streak ?? 0);
  const far = sum((d) => d.tipParts?.far ?? 0), style = sum((d) => d.tipParts?.flourish ?? 0);
  const haul = sum((d) => d.tipParts?.distance ?? 0), heavy = sum((d) => d.tipParts?.weight ?? 0);
  const base = sum((d) => d.tip) - golden - due - chain - far - style - haul - heavy;
  if (!golden && !due && !chain && !far && !style && !haul && !heavy) return '';
  const part = (label: string, n: number) => (n ? `<span>${label} <b>${n}</b></span>` : '');
  return `<p class="muted" id="res-tip-parts">${[part('deliveries', base), part('golden hour', golden), part('on time', due), part('chains', chain), part('far mail', far), part('long hauls', haul), part('heavy mail', heavy), part('style', style)].filter(Boolean).join(' · ')}</p>`;
}

/** Sunset: the day's deliveries and totals. */
export function showResults(state: ViewState, onNext: () => void, nextLabel = 'Evening at the post office'): HTMLDivElement {
  const r = dayResults(state);
  const rows = state.deliveries
    .map((d) => `<div class="row"><span>${getNpcDef(d.npcId).name}</span><span>${starString(d.stars)}${d.golden ? ' <span class="muted">golden hour</span>' : ''}${d.urgentBonus ? ' <span class="muted">on time!</span>' : ''}${d.late ? ' <span class="muted">late</span>' : ''}${d.streak ? ` <span class="muted">chain ×${(1 + 0.2 * Math.min(5, d.streak)).toFixed(1)}</span>` : ''} <span class="muted">· ${d.tip} Coins</span></span></div>`)
    .join('');
  const plan = state.plan;
  const rating = plan ? dayRating(r.stars, plan.starsForThree) : null;
  const root = el(`<div class="card">
    <h2>Sunset</h2>
    <p class="muted">The day ends wherever you stand.</p>
    <div class="list">${rows || '<p class="muted">No deliveries today.</p>'}</div>
    <hr>
    ${rating !== null ? `<div class="row"><span>Day rating</span><b id="res-rating">${starString(rating)}</b></div><p class="muted">${r.stars} of ${plan!.starsForThree} stars for a 3-star day</p>` : ''}
    <div class="row"><span>Warmth earned</span><b id="res-warmth">${r.warmth}</b></div>
    <div class="row"><span>Coins from tips</span><b id="res-coins">${r.tips}</b></div>
    ${tipBreakdown(state)}
    <div class="row"><span>Stars</span><b id="res-stars">${r.stars}</b></div>
    <div class="row"><span>Late mail for tomorrow</span><b id="res-late">${r.lateMail}</b></div>
    <button class="btn" id="play-again">${nextLabel}</button>
  </div>`, 'ui screen', 'results');
  document.body.appendChild(root);
  root.querySelector('#play-again')!.addEventListener('click', onNext);
  return root;
}

export interface EveningOptions {
  save: PlayerSave;
  summary: DaySummary;
  host: boolean;
  /** Saves and returns the new save. */
  onChange: (s: PlayerSave) => void;
  /** Host: start the next day. Guest: nothing (they wait for the host). */
  onNext: () => void;
  nextLabel: string;
}

/** Evening at the post office: what the day earned, friendships, rank, and the town's restoration board. */
export function showEvening(o: EveningOptions): { close: () => void; setStatus: (t: string) => void } {
  let save = o.save;
  const root = el('', 'ui screen', 'evening');
  document.body.appendChild(root);
  let status = '';
  let wrTab: WardrobeTab = 'clothes';
  type EveTab = 'day' | 'stamps' | 'store' | 'couriers' | 'town' | 'wardrobe';
  let eveTab: EveTab = 'day';
  /** The Stamp collection's filters (what is shown, not what is owned). */
  const stFilter = { status: 'off', rarity: 'all', who: 'all' };
  /** The Stamp store's stock is fixed for the evening; what you buy leaves the shelf. */
  const sold = new Set<string>();
  // Your courier, live, trying clothes on as you point at them (one WebGL canvas for the evening).
  const ls = liveStage();
  const idle = 'Point at clothes to try them on.';
  const dress = (look: Look | null, label: string) => {
    if (!ls) return;
    ls.stage.setLook(undefined, look ?? lookOf(save));
    ls.canvas.dataset.trying = look ? label : '';
    root.querySelector('.wr-who')?.classList.toggle('trying', !!look);
    const note = root.querySelector('#wr-trying');
    if (note) note.innerHTML = look ? `Trying on <b>${esc(label)}</b>` : idle;
  };
  const render = () => {
    const sm = o.summary;
    const heartRows = sm.hearts.map((h) => `<div class="row"><span>${getNpcDef(h.npcId).name}</span><span>${heartString(h.after)}${h.after > h.before ? ' <b>+' + (h.after - h.before) + '</b>' : ''}</span></div>${h.stories.map((t) => `<p class="story">${esc(t)}</p>`).join('')}`).join('');
    const questRows = (sm.quests ?? []).map((q) => `<div class="row" id="quest-done-${q.questId}"><span>${esc(getQuestDef(q.questId)?.title ?? q.questId)}</span><span>+${q.coins} 🪙</span></div>${q.letter ? `<p class="story">A letter for your quest log: “${esc(getLetter(q.letter)?.title ?? '')}”</p>` : ''}`).join('');
    const nextRank = save.rank + 1;
    const cost = RANK_COST[nextRank];
    const rankBlock = sm.rankedUp
      ? `<p class="good" id="ranked-up">Promoted to <b>${RANK_NAMES[sm.rankedUp]}</b>! New: ${RANK_UNLOCKS[sm.rankedUp]}.</p>`
      : save.rankTest ? '<p class="muted">Your rank test letter waits at the post office tomorrow. Deliver it to rank up.</p>'
      : cost ? `<button class="btn small" id="rank-btn" ${save.warmth < cost ? 'disabled' : ''}>Take the ${RANK_NAMES[nextRank]} test (${cost} Warmth)</button><p class="muted">Unlocks: ${RANK_UNLOCKS[nextRank]}.</p>` : '<p class="muted">Top rank reached.</p>';
    const card = (p: (typeof PROJECTS)[number]) => {
      const done = save.town.restored.includes(p.id);
      const locked = projectLock(save, p);
      return `<div class="project"><b>${p.name}</b> ${done ? '<span class="good" id="restored-' + p.id + '">restored</span>' : ''}<p class="muted">${p.blurb}</p>
        ${!done && o.host ? (locked ? `<p class="muted" id="lock-${p.id}">${locked}</p>` : `<button class="btn small" id="restore-${p.id}" ${save.warmth < p.cost ? 'disabled' : ''}>Restore (${p.cost} Warmth)</button>`) : ''}</div>`;
    };
    // Places in town, then the routes out of it (M15).
    const board = PROJECTS.filter((p) => !p.route).map(card).join('') + `<h4>Routes</h4>` + PROJECTS.filter((p) => p.route).map(card).join('');
    // UX PR 5: the wardrobe in tabs: clothes you own, pets (who comes along, and their coats), gear.
    const wardrobe = wrTab === 'clothes' ? clothesHtml(save, { mode: 'evening' }) : wrTab === 'pets' ? petsHtml(save) : gearHtml(save);
    const tabs = (['clothes', 'pets', 'gear'] as const).map((t) => `<button class="btn small${wrTab === t ? ' on' : ''}" id="wr-tab-${t}" role="tab" aria-selected="${wrTab === t}">${t === 'clothes' ? 'Clothes' : t === 'pets' ? 'Pets' : 'Gear'}</button>`).join('');
    // F2: free play's Stamp collection (8 equipped), the couriers to hire and the Stamp store.
    const fr = save.free;
    const used = slotsUsed(fr.equipped);
    const slotCard = (id: string, equippedNow: boolean) => {
      const d = getStampDef(id);
      const action = d.keepsake ? '<div class="bc-meta muted">Keepsake: always on, takes no slot.</div>'
        : equippedNow ? `<button class="btn tiny" data-unequip="${id}">Take out</button>`
        : `<button class="btn tiny" data-equip="${id}" ${used >= FREE.slots ? 'disabled' : ''}>Equip</button>${used >= FREE.slots ? ' <span class="muted">Slots full</span>' : ''}`;
      return `<div class="bcard ${d.rarity}${d.courier ? ' own' : ''}${equippedNow ? ' on' : ''}"><span class="art-btn" data-stamp="${id}">${stampSvg(id, 56)}</span>
        <div class="bc-body"><div class="bc-name"><b>${esc(d.name)}</b></div>
        <div class="bc-meta muted">${d.courier ? `${esc(courierTheme(d.courier).name)}'s · ` : ''}${d.rarity}</div>
        <div class="bc-blurb">${esc(d.blurb)}</div>${action}</div></div>`;
    };
    const loadout = Array.from({ length: FREE.slots }, (_, i) => {
      const id = fr.equipped.filter((x) => !getStampDef(x).keepsake)[i];
      return id ? slotCard(id, true) : '<div class="bcard empty"><span class="muted">Empty slot</span></div>';
    }).join('');
    const keeps = fr.equipped.filter((x) => getStampDef(x).keepsake).map((id) => slotCard(id, true)).join('');
    const rank = (r: string) => ['common', 'uncommon', 'rare', 'legendary'].indexOf(r);
    const owned = [...new Set(fr.stamps)].filter((id) => !getStampDef(id).keepsake)
      .filter((id) => stFilter.status === 'all' || (stFilter.status === 'on') === fr.equipped.includes(id))
      .filter((id) => stFilter.rarity === 'all' || getStampDef(id).rarity === stFilter.rarity)
      .filter((id) => stFilter.who === 'all' || (stFilter.who === 'general' ? !getStampDef(id).courier : getStampDef(id).courier === stFilter.who))
      .sort((x, y) => rank(getStampDef(y).rarity) - rank(getStampDef(x).rarity) || getStampDef(x).name.localeCompare(getStampDef(y).name));
    const chip = (key: 'status' | 'rarity' | 'who', val: string, label: string) => `<button class="btn tiny${stFilter[key] === val ? ' on' : ''}" data-filter="${key}:${val}">${esc(label)}</button>`;
    const filters = `<div class="st-filters">
        <span class="muted">Show</span>${chip('status', 'off', 'Not equipped')}${chip('status', 'on', 'Equipped')}${chip('status', 'all', 'All')}
        <span class="muted">Rarity</span>${chip('rarity', 'all', 'Any')}${chip('rarity', 'common', 'Common')}${chip('rarity', 'uncommon', 'Uncommon')}${chip('rarity', 'rare', 'Rare')}
        <span class="muted">From</span>${chip('who', 'all', 'Anyone')}${chip('who', 'general', 'General')}${fr.couriers.map((c) => chip('who', c, courierTheme(c).name)).join('')}</div>`;
    const kits = fr.couriers.map((c) => `<span class="pill">${esc(courierTheme(c).icon)} ${esc(courierTheme(c).name)}</span>`).join(' ');
    const hire = hireable(fr).map((id) => {
      const c = courierTheme(id);
      const price = courierPriceFree(fr);
      const own = stampDefs.filter((d) => d.courier === id && !d.innate && !d.skill && !d.keepsake && d.rarity !== 'legendary' && d.freePlay !== false).length;
      return `<div class="hire" id="hire-card-${id}"><b>${esc(c.icon)} ${esc(c.name)}</b> <span class="muted">${esc(c.title)}</span>
        <p class="muted">${esc(c.signature)}</p><p class="muted">Opens ${own} Stamps to collect.</p>
        <button class="btn small" id="hire-${id}" ${save.coins < price ? 'disabled' : ''}>Hire · ${price} 🪙</button></div>`;
    }).join('');
    // The Stamp store: this evening's stock (it changes every day), bought with coins into the collection.
    const stock = stampStock(fr, save.rank, save.gear, o.summary.coins * 7919 + o.summary.warmth).filter((id) => !sold.has(id));
    const shelf = stock.map((id) => {
      const d = getStampDef(id), price = storePrice(id), r = resolvePick(fr.stamps, id);
      const note = r.kind === 'upgrade' ? `Upgrades your ${esc(getStampDef(r.from).name)}` : used >= FREE.slots ? 'Goes to your collection (slots full)' : 'Goes into play';
      const why = save.coins < price ? 'Not enough coins' : '';
      return `<div class="bcard ${d.rarity}${d.courier ? ' own' : ''}" id="store-card-${id}"><span class="art-btn" data-stamp="${id}">${stampSvg(id, 56)}</span>
        <div class="bc-body"><div class="bc-name"><b>${esc(d.name)}</b></div>
        <div class="bc-meta muted">${d.courier ? `${esc(courierTheme(d.courier).name)}'s · ` : ''}${d.rarity} · ${note}</div>
        <div class="bc-blurb">${esc(d.blurb)}</div>
        <button class="btn small" data-buy="${id}" ${why ? 'disabled' : ''}>Buy · ${price} 🪙</button>${why ? ` <span class="muted">${why}</span>` : ''}</div></div>`;
    }).join('');
    const nextReward = COLLECT_REWARDS.find((r) => r.n > fr.collected.length);
    const panels: Record<EveTab, string> = {
      day: `<section class="card eve-panel"><h3>Your day</h3>
        ${questRows ? `<h4>Quests</h4>${questRows}` : ''}
        ${heartRows ? `<h4>Friendships</h4>${heartRows}` : '<p class="muted">No new friendships today.</p>'}
        <h4>Courier rank: <span id="eve-rank">${RANK_NAMES[save.rank]}</span></h4>${rankBlock}</section>`,
      stamps: `<section class="card eve-panel" id="eve-book"><h3>Stamps <span class="muted">(${used} of ${FREE.slots} equipped)</span></h3>
        <p class="muted">Collect and upgrade every Stamp; only ${FREE.slots} work at a time, whatever their rarity. A new find goes into play if a slot is free, otherwise it waits in your collection. Swap them here.</p>
        <p id="collection"><b>Collection:</b> ${fr.collected.length} of ${collectable().length} Stamps${nextReward ? ` <span class="muted">· next reward at ${nextReward.n}: ${nextReward.coins} 🪙</span>` : ''}</p>
        <h4>Equipped</h4><div class="stamp-grid" id="free-slots">${loadout}</div>
        ${keeps ? `<h4>Keepsakes</h4><div class="stamp-grid">${keeps}</div>` : ''}
        <h4>Collection <span class="muted">(${owned.length} shown)</span></h4>${filters}
        <div class="stamp-grid">${owned.map((id) => slotCard(id, fr.equipped.includes(id))).join('') || '<p class="muted">Nothing here. A Stamp choice comes every 3rd delivery.</p>'}</div></section>`,
      store: `<section class="card eve-panel" id="eve-store"><h3>Stamp store <span class="muted">(new stock each day)</span></h3>
        <p class="muted">Spend coins on a Stamp. It joins your collection like a pick: it upgrades a copy you hold, or goes into play if a slot is free.</p>
        <div class="stamp-grid">${shelf || '<p class="muted">Sold out for tonight.</p>'}</div></section>`,
      couriers: `<section class="card eve-panel" id="eve-couriers"><h3>Couriers</h3>
        <p class="muted">Hire a courier to bring their kit verb and open their Stamps. Each costs more than the last. You are yourself: no subclasses, but every Stamp you equip works.</p>
        <p>${kits || '<span class="muted">None hired yet.</span>'}</p>
        <div class="hire-list">${hire || '<p class="muted">Everyone is hired.</p>'}</div></section>`,
      town: `<section class="card eve-panel"><h3>Town restoration</h3>
        ${o.host ? '' : '<p class="muted">The town belongs to the host\'s save; restore places in your own games.</p>'}
        ${board}</section>`,
      wardrobe: `<section class="card eve-panel"><h3>Wardrobe <span class="muted">(shops are in town)</span></h3>
        <div class="wr-tabs" role="tablist">${tabs}</div>
        ${wrTab === 'clothes' && ls ? `<div class="wr-stage"><div class="wr-who"><span id="wr-live-slot"></span><div><b>Your look</b><small class="muted" id="wr-trying">${idle}</small></div></div></div>` : ''}
        <div class="wr wr-evening">${wardrobe}</div></section>`,
    };
    const tabNames: Record<EveTab, string> = { day: 'Your day', stamps: 'Stamps', store: 'Stamp store', couriers: 'Couriers', town: 'Town', wardrobe: 'Wardrobe' };
    const tabBar = (Object.keys(tabNames) as EveTab[]).map((t) => `<button class="btn small${eveTab === t ? ' on' : ''}" data-eve-tab="${t}" role="tab" aria-selected="${eveTab === t}">${tabNames[t]}</button>`).join('');
    root.className = 'ui screen evening-page';
    root.innerHTML = `<div class="eve-top"><h2>Evening at the post office</h2>
        <div class="eve-pills"><span class="pill" id="eve-purse">${save.warmth} Warmth · ${save.coins} Coins</span><span class="pill">Earned today: ${sm.warmth} Warmth · ${sm.coins} Coins</span></div>
        ${o.nextLabel ? `<button class="btn" id="next-day">${o.nextLabel}</button>` : ''}
        <div class="eve-tabs" role="tablist">${tabBar}</div></div>
      <p class="muted eve-status" id="eve-status">${status}</p>
      <div class="eve-page" id="eve-tab-${eveTab}">${panels[eveTab]}</div>`;
    for (const t of Object.keys(tabNames) as EveTab[]) root.querySelector(`[data-eve-tab="${t}"]`)?.addEventListener('click', keepFocus(() => { eveTab = t; render(); root.scrollTop = 0; }));
    root.querySelectorAll<HTMLElement>('[data-filter]').forEach((b) => b.addEventListener('click', keepFocus(() => { const [k, v] = b.dataset.filter!.split(':') as ['status' | 'rarity' | 'who', string]; (stFilter as Record<string, string>)[k] = v; const top = root.scrollTop; render(); root.scrollTop = top; })));
    root.querySelectorAll<HTMLElement>('[data-equip]').forEach((b) => b.addEventListener('click', keepFocus(() => { const n = equipFreeStamp(save, b.dataset.equip!); if (n) { save = n; o.onChange(n); const top = root.scrollTop; render(); root.scrollTop = top; } })));
    root.querySelectorAll<HTMLElement>('[data-unequip]').forEach((b) => b.addEventListener('click', keepFocus(() => { const n = unequipFreeStamp(save, b.dataset.unequip!); if (n) { save = n; o.onChange(n); const top = root.scrollTop; render(); root.scrollTop = top; } })));
    for (const id of hireable(save.free)) root.querySelector(`#hire-${id}`)?.addEventListener('click', keepFocus(() => { const n = hireCourier(save, id); if (n) { save = n; o.onChange(n); render(); } }));
    root.querySelectorAll<HTMLElement>('[data-buy]').forEach((b) => b.addEventListener('click', keepFocus(() => { const id = b.dataset.buy!; const n = buyFreeStamp(save, id); if (n) { sold.add(id); save = n; o.onChange(n); render(); } })));
    root.querySelector('#rank-btn')?.addEventListener('click', keepFocus(() => { const s = buyRankTest(save); if (s) { save = s; o.onChange(s); render(); } }));
    for (const p of PROJECTS) root.querySelector(`#restore-${p.id}`)?.addEventListener('click', keepFocus(() => { const s = restore(save, p.id); if (s) { save = s; o.onChange(s); render(); } }));
    const apply = (s: PlayerSave | null) => { if (s) { save = s; o.onChange(s); const top = root.scrollTop; render(); root.scrollTop = top; } };
    bindWardrobe(root, save, { mode: 'evening' }, apply);
    const slot = root.querySelector('#wr-live-slot');
    if (slot && ls) { slot.replaceWith(ls.canvas); dress(null, ''); bindTryOn(root, save, undefined, dress); }
    for (const t of ['clothes', 'pets', 'gear'] as const) root.querySelector(`#wr-tab-${t}`)?.addEventListener('click', keepFocus(() => { wrTab = t; apply(save); }));
    root.querySelector('#next-day')?.addEventListener('click', () => o.onNext());
  };
  render();
  return {
    close: () => { ls?.stage.dispose(); leave(root); },
    setStatus: (t) => { status = t; const n = root.querySelector('#eve-status'); if (n) n.textContent = t; },
  };
}


export { heartsFor };
