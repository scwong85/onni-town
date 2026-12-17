import { gapNote, ownedNote, stackTag } from './stacking';
import { sealSvg, stampSvg, styleNote, styleTag, subclassTerms } from './stampart';
import { flyToBook } from './stampdetail';
import { pageTurn } from './audio';
import { COIN, icon } from './icons';
import type { Device } from '../input';
import { getNpcDef, getPetDef, reactionLines, shopDefs } from '../sim/content';
import { dayFraction, isGoldenHour } from '../sim/day';
import { districtAt, level } from '../sim/level';
import { DistrictWatch, districtTitle, mailDistricts } from './places';
import { darkLamps, lampsOf } from '../sim/light';
import { RATING_NAMES, scenarioProgress, spansOf } from '../sim/scenario';
import { bestPlanStreak, planBonus, planStreak } from '../sim/sorting';
import type { GuideCtx } from './guideflow';
import { resolvePick, slotsUsed } from '../sim/free';
import { findInteraction, petTakes, recipientName } from '../sim/parcels';
import type { ViewState } from '../sim/view';
import { getParcelDef } from '../sim/content';
import { isDuo, isHeavy, isThrowable } from '../sim/carry';
import { EVENT_INFO, crowdDayOf, TIER_TIPS, WEATHER_INFO } from '../sim/dayplan';
import { activeStyles, activeSynergies, combosIn, getStampDef, hybridSets, isDormant, perksFor, styleOf, subclassOf } from '../sim/stamps';
import { atHome, awaitingReply, BALANCE, braced, dueOf, EXPRESS, expressTarget, routeOrder, RUN_SECS, SECOND_WIND, chainMultiplier, CHAIN_SECONDS, courierOptsFor, AIM, FORMATIONS, jugglePick, keeperRoom, perksOf, stackedBy, SKIP_COINS, SWAY, nextKept, openShops, openStops, petFor, slotsIn, throwRule, townNow, type WorldEvent } from '../sim/world';
import { talkAt, talkText } from '../sim/dialogue';
import { describeStop, npcAt } from '../sim/routines';
import { watched } from '../sim/crowd';
import { TICK_RATE } from '../sim/constants';
import { Button } from '../sim/input';
import { bitCount, getQuestDef } from '../sim/quests';
import { itemWord, riddleFor, type QuestMark } from './quests';
import { bell, chainAww, coinTick } from './audio';
import { BOTTLE_STORIES, getHappening, getSnack, POCKETS } from '../sim/surprises';
import { NotifyQueue, shortNote, touchMs, type Priority } from './notify';
import { bindingLabel, keyLabel, keymap, onKeymap, type Action } from '../input/keymap';

const isTouch = (): boolean => document.body.classList.contains('touch');

const DISTRICT_NAMES: Record<string, string> = { harbour: 'Harbour', oldtown: 'Old Town', hill: 'the Hill', cliffs: 'Lighthouse cliffs', island: 'the Island', fogpoint: 'Fog Point', skerries: 'the Skerries', fell: 'Chinatown' };
/** Fire a sim button from the UI (Stamp cards, touch buttons): the input manager latches it for one tick. */
export const pressButton = (bit: number): void => { window.dispatchEvent(new CustomEvent('onni:button', { detail: bit })); };
/** Eat the Snack in a pocket (M17b): the input manager sends SNACK with the pocket for one tick. */
export const eatSnack = (pocket: number): void => { window.dispatchEvent(new CustomEvent('onni:snack', { detail: pocket })); };

/** How soon a due time is, in words (the clock has no numbers): a fraction of the day left. */
/** M23b: seconds as m:ss (an Express countdown). */
const clock = (secs: number): string => { const s = Math.max(0, Math.ceil(secs)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** The part of the day, in words, for the clock's label. */
export const dayPart = (f: number): string => (f >= 1 ? 'Night' : isGoldenHour(f) ? 'Golden hour' : f < 0.25 ? 'Morning' : f < 0.5 ? 'Midday' : 'Afternoon');
const dueWords = (left: number): string => (left < 0 ? 'now (late)' : left < 0.05 ? 'very soon' : left < 0.15 ? 'soon' : 'later today');

const div = (id: string, cls = 'ui'): HTMLDivElement => {
  const d = document.createElement('div');
  d.id = id;
  d.className = cls;
  document.body.appendChild(d);
  return d;
};

/** The key or button for a prompt, from the player's bindings (keymap.ts); an icon on touch. */
const first = (a: Action, device: Device) => (device === 'gamepad' ? bindingLabel(a, 'gamepad') : keyLabel(keymap().keys[a].find(Boolean) ?? '')) || '·';
const glyph = (device: Device, action: 'interact' | 'drop' | 'throw' | 'send' | 'express' | 'route' | 'herd' | 'board' | 'brace' | 'ram') =>
  action === 'send' || action === 'express' || action === 'route' || action === 'herd' || action === 'board' || action === 'brace' || action === 'ram' ? (device === 'touch' ? icon(action === 'send' ? 'paw' : action) : first('send', device))
  : device === 'touch' ? (action === 'interact' ? icon('hand') : action === 'drop' ? icon('drop') : icon('throw')) : first(action, device);
/** Pick / reply keys (1 2 3 4, or the D-pad) from the bindings. */
const pickKeys = (device: Device): string[] => (device === 'touch' ? ['', '', '', ''] : (['pick1', 'pick2', 'pick3', 'skip'] as const).map((a) => first(a, device)));

/** The controls line under the HUD, from the bindings: keyboard / controller. */
export function controlsHint(): string {
  const both = (a: Action, what: string) => { const k = bindingLabel(a), p = bindingLabel(a, 'gamepad'); return k || p ? `${[k, p].filter(Boolean).join(' / ')}: ${what}` : ''; };
  const move = (['up', 'left', 'down', 'right'] as const).map((a) => keyLabel(keymap().keys[a][0])).join('');
  return [`${move} / stick: move`, both('jump', 'jump, hold to glide'), both('interact', 'interact'), both('drop', 'drop'), both('throw', 'hold to throw'),
    both('sled', 'sled'), both('dash', 'dash'), `${pickKeys('keyboard').slice(0, 3).join(' ')} / ${pickKeys('gamepad').slice(0, 3).join('')}: pick a Stamp`,
    `mouse / right stick${bindingLabel('camLeft') ? ` / ${bindingLabel('camLeft')} ${bindingLabel('camRight')}` : ''}: camera`, 'wheel / LB + right stick: zoom',
    both('map', 'map'), both('quests', 'quests'), both('follow', 'follow a parcel'), 'Esc / Start: settings · rebind in Settings → Controls'].filter(Boolean).join(' · ');
}

/** Free play: say where a card goes: coins (held already), the collection (every slot is taken), or straight into play. */
const noRoomNote = (id: string, p: { free?: { owned: readonly string[]; equipped: readonly string[]; slots: number } }): string => {
  if (!p.free) return '';
  const r = resolvePick(p.free.owned, id);
  if (r.kind === 'payout') return `<div class="muted no-room">Already yours: pays ${r.coins} 🪙</div>`;
  if (r.kind === 'upgrade') return '';
  return slotsUsed(p.free.equipped) >= p.free.slots ? '<div class="muted no-room">Slots full: goes to your collection</div>' : '';
};

/** DOM HUD: sun-arc clock (no countdown numbers), prompts, delivery dialogue, golden-hour banner. */
export class Hud {
  /** Onboarding: ask for a one-time tip (main shows it the first time only). */
  onTip: ((id: string, vars?: Record<string, string>) => void) | null = null;
  /** M23c: the local courier is a Tower (the sway line says which way to steer). */
  private tower = false;
  private clock = div('hud-clock');
  private prompt = div('prompt');
  /** F3: read by the guide each frame (null when the courier is not playing). */
  guide: GuideCtx | null = null;
  /** Quest marks for the local courier (M14), set from main each frame. */
  marks = new Map<string, QuestMark>();
  /** M21: quests are favours on round days (the words change). */
  roundDay = false;
  private dialogue = div('dialogue');
  private banner = div('golden-banner');
  private hint = div('hint');
  private charge = div('charge');
  private thermo = div('thermo');
  private draft = div('draft');
  private stampBar = div('stamps');
  /** Graphics PR 3: on a phone the book's chips stay folded behind this button during play. */
  private bookChip = div('book-chip');
  private toastEl = div('toast');
  /** Play test: the district you walk into (fades after about a second) and, at a day's start, where its mail waits. */
  private placeBanner = div('district-banner');
  private mailAreas = div('mail-areas');
  /** M26: a scenario day's objective: orders delivered, the rating so far and what the next one needs. */
  private scenarioBar = div('scenario-bar');
  private scenarioHtml = '';
  private lampWave = -1;
  private watch = new DistrictWatch();
  private placeUntil = 0;
  private mailUntil = 0;
  private dayKey = '';
  private placeTick = -1;
  private mailText = '';
  private dayInfo = div('day-info');
  private purse = div('purse');
  /** M17b: happening banner, what is going on now, and the Snack pockets. */
  private happenBanner = div('happening');
  private happenTimer = 0;
  private live = div('live');
  private pockets = div('pockets');
  private purseBase = 0;
  /** Coin roll-up (M16): from, to, start time and length in ms. */
  private roll = { from: 0, to: 0, t0: 0, ms: 0 };
  private lastShown = 0;
  private lastTick = 0;
  private rollReady = false;
  /** The local courier's chain: its streak (-1 for none), and whether it is at ×2.0. */
  private chainStreak = -1;
  chainFull = false;
  private rolled(now: number): number {
    const r = this.roll;
    if (r.ms <= 0 || now - r.t0 >= r.ms) return r.to;
    const k = (now - r.t0) / r.ms;
    return Math.round(r.from + (r.to - r.from) * (1 - (1 - k) ** 2));
  }
  private toastTimer = 0;
  private cache = new Map<string, string>();
  private bannerTimer = 0;

  constructor() {
    this.clock.innerHTML = `<div class="ck-top"><span class="ck-ico">${icon('sun')}</span><b id="ck-name">Morning</b><span id="ck-left" class="muted"></span></div>
      <div class="ck-track"><i class="ck-fill"></i><span id="due-marks"></span><i id="sun-dot"></i><span class="ck-end">${icon('moon')}</span></div>`;
    this.hint.textContent = controlsHint();
    onKeymap(() => { this.hint.textContent = controlsHint(); });
    // Tap or click a Stamp card to pick it (touch screens have no number keys).
    // Tap or click a reply in a chat.
    this.dialogue.addEventListener('pointerdown', (e) => {
      const r = (e.target as HTMLElement).closest('[data-reply]');
      if (r) { e.preventDefault(); pressButton([Button.PICK1, Button.PICK2, Button.PICK3][Number(r.getAttribute('data-reply'))]!); }
    });
    this.bookChip.addEventListener('pointerdown', (e) => { e.preventDefault(); this.stampBar.classList.toggle('open'); pageTurn(); });
    this.stampBar.addEventListener('pointerdown', () => { if (isTouch()) this.stampBar.classList.remove('open'); });
    this.pockets.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('[data-snack]');
      if (b) { e.preventDefault(); eatSnack(Number(b.getAttribute('data-snack'))); }
    });
    this.draft.addEventListener('pointerdown', (e) => {
      const card = (e.target as HTMLElement).closest('[data-pick]');
      if (card) { e.preventDefault(); pressButton([Button.PICK1, Button.PICK2, Button.PICK3, Button.SKIP][Number(card.getAttribute('data-pick'))]!); }
    });
  }

  /** Graphics PR 6: the Stamp just picked flies from its draft card into the book. */
  flyPick(id: string): void {
    const card = [...this.draft.querySelectorAll<HTMLElement>('[data-id]')].find((c) => c.dataset.id === id);
    const rect = card?.isConnected ? (card.querySelector('.art') ?? card).getBoundingClientRect() : this.lastDraftRects.get(id) ?? new DOMRect(innerWidth / 2 - 40, innerHeight - 200, 80, 96);
    flyToBook(id, rect);
  }
  private lastDraftRects = new Map<string, DOMRect>();
  private rectsAt = 0;

  private set(el: HTMLElement, key: string, html: string): void {
    if (this.cache.get(key) === html) return;
    this.cache.set(key, html);
    el.innerHTML = html;
  }

  /** Coins in the save before today (the purse shows them plus today's tips). */
  /** Coins before today; today's skipped-offer coins (M17) start again from 0. */
  setPurse(coins: number): void { this.purseBase = coins; this.skipped = 0; }
  private skipped = 0;

  private popTip(n: number): void {
    const s = document.createElement('span');
    s.className = 'pop';
    s.textContent = `+${n}`;
    this.purse.appendChild(s);
    window.setTimeout(() => s.remove(), 1400);
  }

  /** Combos this book has shown (M19a); null until the first look. */
  private combosSeen: Set<string> | null = null;
  private stylesSeen: Set<string> | null = null;

  /** Graphics PR 3: notes queue and show one at a time, most important first (src/ui/notify.ts). */
  private notes = new NotifyQueue({ cap: 3, mergeLow: false, counterMs: 2600, hurryMs: 1500 });
  private countEl = div('notify-count');
  private shownNote: unknown = null;

  /**
   * A note at the top of the screen. `priority`: critical notes (seals, late mail) go first; low ones with a `merge`
   * key (friendship, new mail) fold into a counter on a phone. On a phone the grey asides are left out.
   */
  toast(html: string, ms = 2600, priority: Priority = 'normal', merge?: string): void {
    const touch = isTouch();
    this.notes.opts.mergeLow = touch;
    this.notes.push({ html: touch ? shortNote(html) : html, priority, ms: touch ? touchMs(ms, priority) : ms, ...(merge ? { merge } : {}) }, performance.now());
    this.pumpNotes();
  }

  /** M26: the objective bar on a scenario day (hidden on every other day). */
  private scenario(state: ViewState, playing: boolean, localId = 0): void {
    const sc = state.plan?.scenario;
    document.body.classList.toggle('has-scenario', Boolean(sc && playing));
    if (!sc || !playing) { if (this.scenarioHtml) { this.scenarioHtml = ''; this.scenarioBar.innerHTML = ''; } this.scenarioBar.classList.remove('show'); return; }
    const g = scenarioProgress(sc, state.parcels);
    const medal = g.rating ? `<span class="sc-medal r${g.rating}">${RATING_NAMES[g.rating]}</span>` : '';
    const next = g.toNext ? `<span class="sc-next">${g.toNext} more for ${RATING_NAMES[g.rating + 1]}</span>` : '<span class="sc-next">All delivered</span>';
    // The forecast strip (M26 Tide Table): low water as a band along the day, and a mark for now.
    const low = spansOf(sc.timeline, 'tide');
    const strip = low.length ? `<span class="sc-tide" title="Low water: the flats are walkable">${low.map(([a, b]) => `<i style="left:${a * 100}%;width:${(b - a) * 100}%"></i>`).join('')}<u class="sc-now"></u></span>` : '';
    const haul = g.hauled ? `<span class="sc-haul" title="The old office's own things, carried to the new one">📦 Moved ${g.hauled.delivered} / ${g.hauled.total} · orders ${g.delivered - g.hauled.delivered} / ${g.total - g.hauled.total}</span>` : '';
    const lamps = lampsOf(sc, state.broken ?? []);
    const lit = lamps.length ? `<span class="sc-lamps" title="Lit lamps show the doors around them">💡 ${lamps.filter((l) => l.lit).length} / ${lamps.length}</span>` : '';
    // S5c: the plan streak, once there is a plan and you have started on it.
    const mine = state.plans?.[localId], done = state.deliveries.filter((d) => d.playerId === localId).map((d) => d.parcelUid);
    const streak = mine?.some((t) => t.length) && done.length ? planStreak({ trips: mine.map((t) => [...t]) }, done) : 0;
    const best = mine?.some((t) => t.length) && done.length ? bestPlanStreak({ trips: mine.map((t) => [...t]) }, done) : 0;
    const plan = best >= 2 ? `<span class="sc-plan" title="Deliveries in a row in the order you planned. 3 or more pays a little Warmth at sunset.">🧭 Plan ×${streak}${planBonus(best) ? ` · +${planBonus(best)} Warmth` : ''}</span>` : '';
    const html = `<span class="sc-l1"><b>${sc.name ?? 'Scenario'}</b><span class="sc-count">${g.delivered} / ${g.total}</span></span><span class="sc-l2">${medal}${next}<span class="sc-plan-btn" title="Open the Sorting table">📋 Plan</span></span>${haul}${lit}${plan}${strip}`;
    if (html !== this.scenarioHtml) { this.scenarioHtml = html; this.scenarioBar.innerHTML = html; }
    const now = this.scenarioBar.querySelector('.sc-now') as HTMLElement | null;
    if (now) now.style.left = `${Math.min(100, (state.tick / TICK_RATE / state.day.dayLength) * 100)}%`;
    this.scenarioBar.classList.add('show');
  }

  /** The district banner and the day's mail areas (both fade by themselves). */
  private places(state: ViewState, p: { pos: { x: number; z: number } } | undefined, playing: boolean): void {
    const now = performance.now();
    // The clock stands still behind the morning card and menus: nothing starts to fade until the day runs.
    const running = playing && state.tick !== this.placeTick;
    this.placeTick = state.tick;
    const key = state.plan ? `${state.plan.seed}:${state.plan.dayNumber}` : '';
    if (key !== this.dayKey) {
      this.dayKey = key;
      this.watch.reset();
      const ds = mailDistricts(state.plan);
      this.mailText = ds.length ? `<span class="ma-top">Today's mail waits in</span><b>${ds.map(districtTitle).join(' · ')}</b>` : '';
      this.mailUntil = 0;
    }
    if (running && this.mailText) { this.mailAreas.innerHTML = this.mailText; this.mailUntil = now + 5000; this.mailText = ''; }
    const entered = running && p ? this.watch.step(districtAt(p.pos.x, p.pos.z), now) : null;
    if (entered) { this.placeBanner.textContent = districtTitle(entered); this.placeUntil = now + 1100; }
    this.placeBanner.classList.toggle('show', now < this.placeUntil);
    this.mailAreas.classList.toggle('show', playing && now < this.mailUntil);
  }

  private pumpNotes(): void {
    const now = performance.now();
    const note = this.notes.update(now);
    if (note !== this.shownNote) {
      this.shownNote = note;
      if (note) {
        this.toastEl.innerHTML = note.html;
        this.toastEl.classList.toggle('critical', note.priority === 'critical');
        this.toastEl.classList.add('show');
      } else this.toastEl.classList.remove('show');
    }
    const count = this.notes.counterText();
    this.countEl.textContent = count;
    this.countEl.classList.toggle('show', count !== '');
    window.clearTimeout(this.toastTimer);
    const next = this.notes.nextChange();
    if (next !== null) this.toastTimer = window.setTimeout(() => this.pumpNotes(), Math.max(16, next - now + 5));
  }

  /** Short notes for world events that concern this courier. */
  onEvent(e: WorldEvent, localId: number, state: ViewState): void {
    if ((e.type === 'skip' || e.type === 'coins') && e.playerId === localId) this.skipped += e.coins;
    if (e.type === 'coins' && e.playerId === localId) this.popTip(e.coins);
    // Shepherd (M22 play-test): Send picks the lead pet; say which.
    if (e.type === 'lead' && e.playerId === localId) {
      const pet = state.pets?.find((q) => q.owner === localId && q.slot === e.slot);
      this.toast(`★ ${pet ? getPetDef(pet.kind).name : 'A new pet'} leads the herd`, 1600, 'normal', 'lead');
    }
    // Dispatcher (M23c): a pet took a job from the board.
    if (e.type === 'dispatch' && e.playerId === localId) {
      const pet = state.pets?.find((q) => q.owner === localId && q.slot === e.slot);
      this.toast(`🐾 ${pet ? getPetDef(pet.kind).name : 'A pet'} → ${getNpcDef(e.senderId).name}`, 1400, 'normal', 'lead');
    }
    // Shepherd (M23c): a tap of Send changed the formation.
    if (e.type === 'formation' && e.playerId === localId) {
      const what = ['Line: the herd keeps up anywhere', 'Fan: the herd sweeps the street', 'Ring: a moving fence; what they carry keeps warm'][e.formation] ?? '';
      this.toast(`Herd: ${what}`, 1600, 'normal', 'lead');
    }
    // Rush (M23b Ronja): a parcel stamped Express.
    if (e.type === 'express' && e.playerId === localId) {
      const q = state.parcels.find((x) => x.uid === e.parcelUid);
      if (q) this.toast(`Express! ${getParcelDef(q.defId).name} → ${getNpcDef(q.recipientId).name}`, 1600, 'normal', 'express');
    }
    // Postbag (M23b Ronja): her Route.
    if (e.type === 'route' && e.playerId === localId) {
      const first = e.uids?.length ? state.parcels.find((x) => x.uid === e.uids![0]) : undefined;
      this.toast(e.phase === 'marked' ? `Route of ${e.uids?.length ?? 0} marked${first ? `: first ${getNpcDef(first.recipientId).name}` : ''}` : e.phase === 'done' ? 'Route finished! +2 stars' : 'Route broken: out of order', 1800, 'normal', 'route');
    }
    if (e.type === 'spray' && e.playerId === localId) this.toast('🌊 Spray! The sea air wets a fragile parcel in your hands: keep it in the satchel.', 2400);
    if (e.type === 'jolt' && e.playerId === localId) this.toast('🪨 Bumpy cobbles! Running shakes a fragile parcel: walk.', 2200);
    else if (e.type === 'scenario' && e.label === 'tide') {
      // M26 Tide Table: the harbour bell at each turn, and a word about the flats (nothing at dawn: the day starts at high water).
      if (e.do === 'warn') { bell(); this.toast(e.open ? '🔔 The tide is turning! <b>Get off the flats</b>: the water is coming in.' : '🔔 The tide is going out. <b>The flats will be walkable</b> in a moment.', 3600, 'critical'); }
      else if (e.tick > 0) { bell(); this.toast(e.open ? 'High water: the flats are under again.' : '🌊 Low water! <b>The flats are open</b>: a short cut across the canal.', 3200, 'critical'); }
    }
    else if (e.type === 'scenario' && e.label === 'lamp' && e.do === 'gate') {
      // M26 Blackout: you relight one, or a wave of lamps goes out (nothing at dawn).
      if (e.open && e.playerId !== undefined) { if (e.playerId === localId) this.toast('💡 Lamp lit', 1400); }
      else if (!e.open && e.tick > 0 && this.lampWave !== e.tick) { this.lampWave = e.tick; this.toast('🌑 The lamps are going out! <b>Relight them</b> (Interact) to see your way.', 3200, 'critical'); }
    }
    else if (e.type === 'scenario' && e.do === 'relocate') this.toast(`📦 The old office has closed! ${e.moved ? `<b>${e.moved} waiting order${e.moved > 1 ? 's' : ''}</b> moved to the new office in Old Town.` : 'Nothing was left waiting.'}`, 4200, 'critical');
    else if (e.type === 'happening' && e.phase === 'warn') this.toast(`⛅ ${getHappening(e.id).warn ?? ''}`, 3600, 'critical');
    else if (e.type === 'happening' && e.phase === 'start') this.showHappening(e.id);
    else if (e.type === 'happening' && e.id === 'postbox' && e.playerId === localId) this.toast('📮 The lucky postbox! Your next Stamp offer is <b>all rares</b>.', 3200);
    else if (e.type === 'happening' && e.id === 'gulls' && e.missed) this.toast('🐦 Too slow: the gull\'s parcel went back to its sender.', 2600);
    else if (e.type === 'happening' && e.id === 'mailbag' && e.playerId === localId) this.toast('✉ All six letters! <span class="muted">+10 🪙</span>', 2400);
    else if (e.type === 'coins' && e.playerId === localId && e.why === 'heist') this.toast(`🐦 Got it back from the gull! <span class="muted">+${e.coins} 🪙</span>`, 2400);
    else if (e.type === 'coins' && e.playerId === localId && e.why === 'rescue') this.toast(`😤 A grumpy parcel, rescued! <span class="muted">+${e.coins} 🪙</span>`, 2400);
    else if (e.type === 'coins' && e.playerId === localId && e.why === 'treasure') this.toast(`💰 Buried treasure! <span class="muted">+${e.coins} 🪙</span>`, 2600);
    else if (e.type === 'snack' && e.playerId === localId) { const d = getSnack(e.snack); if (d) this.toast(`${d.icon} <b>${d.name}</b> <span class="muted">${d.blurb}</span>`, 2400); }
    else if (e.type === 'draft' && e.playerId === localId && e.offers.every((id) => getStampDef(id).rarity === 'rare')) this.toast('✨ A rare Stamp offer!', 2200);
    else if (e.type === 'delivered' && e.playerId === localId && state.plan?.parcels[e.record.parcelUid]?.surprise === 'bottle') {
      const story = BOTTLE_STORIES[state.plan.parcels[e.record.parcelUid]!.story ?? 0];
      if (story) window.setTimeout(() => this.toast(`🍾 ${story}`, 5200), 1200);
    }
    if (e.type === 'mail' && e.parcel.surprise === 'black') { this.toast(`⚫ A <b>black-seal</b> parcel, far from today's round! Due in ${e.parcel.dueIn ?? 40} s. <span class="muted">2+ stars: a pick of Keepsakes</span>`, 4000, 'critical'); return; }
    if (e.type === 'mail' && e.parcel.surprise === 'seal') { this.toast(`🏅 A <b>gold-seal</b> parcel! Due in a minute. <span class="muted">2+ stars: a rare Stamp offer</span>`, 3600, 'critical'); return; }
    const name = (uid: number) => { const p = state.parcels.find((q) => q.uid === uid); return p ? getParcelDef(p.defId).name : 'A parcel'; };
    if (e.type === 'shared') this.toast(`Team Stamp: <b>${getStampDef(e.stampId).name}</b> <span class="muted">${getStampDef(e.stampId).blurb}</span>`, 4000);
    else if (e.type === 'stamp' && e.playerId === localId) this.toast(`Stamp: <b>${getStampDef(e.stampId).name}</b>`);
    else if (e.type === 'pickup' && e.from && e.playerId === localId && riddleFor(state, e.parcelUid)) {
      this.toast(`<b>${getNpcDef(e.from).name}</b> hands you the <b>${name(e.parcelUid)}</b>: "It's for ${riddleFor(state, e.parcelUid)}." <span class="muted">Ask anyone who that is.</span>`, 4200);
    } else if (e.type === 'pickup' && e.from && e.playerId === localId) {
      const pr = state.parcels.find((q) => q.uid === e.parcelUid);
      const to = pr ? getNpcDef(pr.recipientId) : undefined;
      if (e.inPerson === false) this.toast(`You take the <b>${name(e.parcelUid)}</b> ${getNpcDef(e.from).name} left out${to ? ` for <b>${to.name}</b>, ${to.title}` : ''}.`, 3600);
      else {
        const note = pr ? getParcelDef(pr.defId).note : undefined;
        this.toast(`<b>${getNpcDef(e.from).name}</b> hands you the <b>${name(e.parcelUid)}</b>${to ? `: "${note ? `${note} ` : ''}It's for ${to.name}, ${to.title}."` : ''} <span class="muted">♥ friendship</span>`, note ? 4200 : 3600);
      }
    } else if (e.type === 'bond' && e.bond.playerId === localId && e.bond.reason === 'reply') this.toast(`<b>${getNpcDef(e.bond.npcId).name}</b> liked that. <span class="muted">♥ friendship</span>`, 2600, 'low', 'friend');
    else if (e.type === 'bond' && e.bond.playerId === localId && e.bond.reason === 'chat') this.toast(`You chatted with <b>${getNpcDef(e.bond.npcId).name}</b>. <span class="muted">♥ friendship</span>`, 1800, 'low', 'friend'); else if (e.type === 'gull') this.toast(`A seagull made off with the <b>${name(e.parcelUid)}</b>!`, 2600, 'critical');
    else if (e.type === 'returned' && e.playerId === localId) this.toast(`The <b>${name(e.parcelUid)}</b> goes back to ${getNpcDef(e.to).name}. <span class="muted">Someone else can take it.</span>`, 2600);
    else if (e.type === 'busArrive' && e.playerId === localId) this.toast(e.at === 'town' ? '🚌 Back in town, by the harbour stop.' : e.at === 'island' ? '⛴️ Back on the Island, by the ferry stop.' : e.at === 'skerries' ? '⛴️ The Skerries. <span class="muted">Mind the spray.</span>' : e.at === 'fell' ? '🚡 Down in the lower street, by the lift.' : e.at === 'fell_high' ? '🚡 The high tea garden. <span class="muted">Mind the cold: hot mail cools fast.</span>' : `🚌 ${DISTRICT_NAMES[e.at] ?? e.at}. <span class="muted">Mind the fog.</span>`, 2600);
    else if (e.type === 'escape') this.toast(`The <b>${name(e.parcelUid)}</b> wriggled free! Catch it (F / X).`);
    else if (e.type === 'shielded' && e.playerId === localId) this.toast('Butterfingers Insurance: no harm done!');
    else if (e.type === 'petSend' && e.playerId === localId) {
      const pet = state.pets?.find((x) => x.owner === localId && (x.slot ?? 0) === e.slot);
      const to = state.parcels.find((q) => q.uid === e.parcelUid);
      this.toast(`🐾 Off goes your ${pet ? getPetDef(pet.kind).name.toLowerCase().replace('harbour ', '') : 'pet'} with the <b>${name(e.parcelUid)}</b>${to ? ` for ${getNpcDef(to.recipientId).name}` : ''}!`, 2200);
    } else if (e.type === 'scatter' && e.playerId === localId) this.toast(`📦 Whoops! The stack went everywhere (${e.count} parcel${e.count === 1 ? '' : 's'}).`, 2400);
    else if (e.type === 'challenge' && e.playerId === localId) this.toast(e.done ? `⭐ <b>Challenge done!</b> <span class="muted">Pick one of your own Stamps</span>` : `The challenge parcel is delivered, but not the way it asked. <span class="muted">No challenge reward</span>`, 3200);
    else if (e.type === 'petFetch' && (e.owner ?? 0) === localId) this.toast(`Your cat fetched the <b>${name(e.parcelUid)}</b>.`, 2600, 'low');
    else if (e.type === 'petCatch' && e.owner === localId) this.toast(`Your pelican caught the <b>${name(e.parcelUid)}</b>!`, 1800, 'low');
    else if (e.type === 'delivered') {
      if (e.record.tip > 0) this.popTip(e.record.tip);
      if (e.playerId === localId && e.record.late) this.toast('Late: one star off. <span class="muted">Watch the marks on the sun clock.</span>', 2600, 'critical');
      else if (e.playerId === localId && e.record.urgentBonus) this.toast(`On time! <span class="muted">Tips ×2</span>`, 1800);
    } else if (e.type === 'quest' && e.playerId === localId) {
      const def = getQuestDef(e.progress.id);
      const step = def?.steps[e.progress.step];
      if (!def) return;
      // M21: on a round day it is a favour, and it pays Warmth too.
      const word = this.roundDay ? 'favour' : 'quest';
      if (e.status === 'accept') this.toast(`New ${word}: <b>${def.title}</b> <span class="muted">${step?.say ?? ''} · Tab for the ${word === 'favour' ? 'list' : 'quest log'}</span>`, 4200);
      else if (e.status === 'done') this.toast(`${word === 'favour' ? 'Favour' : 'Quest'} done: <b>${def.title}</b> <span class="muted">${e.record?.warmth ? `+${e.record.warmth} Warmth · ` : ''}+${e.record?.coins ?? 0} 🪙 · ♥ ${getNpcDef(def.giver).name}${e.record?.letter ? ' · a letter for your album' : ''}</span>`, 4200);
      else if (e.status === 'reveal') this.toast(`Now you know who it's for: <b>${getNpcDef(step?.carry?.to ?? def.giver).name}</b>.`, 3000);
      else if (e.status === 'progress' && step?.visit) {
        const n = bitCount(e.progress.got), all = step.visit.spots.length;
        this.toast(`${n} of ${all} ${itemWord(step.visit.item, all)}`, 1600, 'low');
      } else if (e.status === 'progress') this.toast(`<b>${def.title}</b>: <span class="muted">${step?.say ?? ''}</span>`, 3200);
    } else if (e.type === 'mail' && e.parcel.quest) {
      // A quest's parcel: the quest's own toast says what to do.
    } else if (e.type === 'mail') {
      const def = getParcelDef(e.parcel.defId), to = getNpcDef(e.parcel.recipientId);
      const due = e.parcel.due !== undefined ? ' <span class="muted">(due soon)</span>' : '';
      if (e.parcel.senderId === 'halla_post') this.toast(`Mail boat in: a <b>${def.name}</b> for ${to.name} at the post office${due}`, 2400, 'low', due ? undefined : 'mail');
      else if (e.parcel.senderId) this.toast(`<b>${getNpcDef(e.parcel.senderId).name}</b> has a ${def.name} to send${due}`, 2400, 'low', due ? undefined : 'mail');
    } else if (e.type === 'watched' && e.playerId === localId) this.toast(`<b>${getNpcDef(e.npcId).name}</b> whispers: "Not now, someone's watching!" Wait for a quiet moment.`, 3200);
  }

  /** A happening's banner (M17b): its name and what it means, for a few seconds. */
  showHappening(id: string): void {
    const h = getHappening(id);
    // On a phone it goes through the ticker, at the front of the queue (graphics PR 3: the banner covered the middle).
    if (isTouch()) { this.toast(`<b>${h.name}</b>: ${h.line}`, 3600, 'critical'); return; }
    this.happenBanner.innerHTML = `<b>${h.name}</b><div class="muted">${h.line}</div>`;
    this.happenBanner.classList.add('show');
    window.clearTimeout(this.happenTimer);
    this.happenTimer = window.setTimeout(() => this.happenBanner.classList.remove('show'), 4500);
  }

  showGoldenBanner(): void {
    this.banner.textContent = 'Golden hour — tips double!';
    this.banner.classList.add('show');
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('show'), 4500);
  }

  update(state: ViewState, device: Device, localId = 0): void {
    this.roundDay = Boolean(state.plan?.round);
    const f = dayFraction(state.tick, state.day.dayLength);
    // The day clock (top centre): a labelled track, the sun walking to the sunset, marks where parcels are due.
    const dot = this.clock.querySelector('#sun-dot') as HTMLElement;
    dot.style.left = `${(Math.min(1, f) * 100).toFixed(1)}%`;
    (this.clock.querySelector('.ck-fill') as HTMLElement).style.width = `${(Math.min(1, f) * 100).toFixed(1)}%`;
    const late = isGoldenHour(f) || f >= 1;
    this.set(this.clock.querySelector('#ck-name') as HTMLElement, 'ckn', dayPart(f));
    this.set(this.clock.querySelector('#ck-left') as HTMLElement, 'ckl', f >= 1 ? 'day over' : `${Math.max(1, Math.ceil((1 - f) * state.day.dayLength / 60))} min left`);
    this.clock.classList.toggle('late', late);
    this.clock.classList.toggle('last', f > 0.9 && f < 1);

    const p = state.players.find((q) => q.id === localId);
    const playing = state.day.phase === 'playing';
    this.places(state, p, playing);
    this.scenario(state, playing, localId);

    // Purse (M12): saved Coins plus today's tips, and the chain you are on.
    const today = state.deliveries.reduce((a, d) => a + d.tip, 0) + state.quests.records.filter((r) => r.playerId === localId).reduce((a, r) => a + r.coins, 0);
    const myLast = [...state.deliveries].reverse().find((d) => d.playerId === localId);
    // The chain's time is per courier since M17 (Stamps stretch it); guests only know the old fixed time.
    const span = p?.chainWindow || CHAIN_SECONDS;
    const left = p?.chainEnds !== undefined ? (p.chainEnds >= 0 ? (p.chainEnds - state.tick) / TICK_RATE : 0) : myLast ? CHAIN_SECONDS - (state.tick - myLast.tick) / TICK_RATE : 0;
    // Second Wind (M22 Ronja; shown since M23d): a chain just past its time still holds while a save is left.
    const wind = Boolean(p && (p.chainEnds ?? -1) >= 0 && left <= 0 && left > -SECOND_WIND && (p.secondWind ?? 0) < (p.perks?.secondWind ?? 0));
    const alive = playing && Boolean(myLast) && (left > 0 || wind);
    // Chain meter (M16): this chain's multiplier, the next one, and a draining bar; it glows at ×2.0.
    const streak = alive ? (myLast!.streak ?? 0) : -1;
    if (this.chainStreak >= 1 && streak < 0 && playing) chainAww();
    this.chainStreak = streak;
    this.chainFull = streak >= 5;
    const chain = alive
      ? `<div class="chain${this.chainFull ? ' full' : ''}"><b class="mult">×${chainMultiplier(streak).toFixed(1)}</b> <span class="bar"><i style="width:${Math.round(Math.max(0, Math.min(1, left / span)) * 100)}%"></i></span>${wind ? ' <span class="muted">second wind!</span>' : this.chainFull ? ' <span class="muted">max!</span>' : ` <span class="muted">next ×${chainMultiplier(streak + 1).toFixed(1)}</span>`}</div>` : '';
    // M22 Bruno: the barge charge filling, and a warning while a tall stack sways.
    const bargeHtml = playing && p && (p.charge ?? 0) > 0.05 ? `<div class="chain barge${(p.charge ?? 0) >= 1 ? ' full' : ''}"><b class="mult">${(p.charge ?? 0) >= 1 ? 'Barge!' : 'Charge'}</b> <span class="bar"><i style="width:${Math.round(Math.min(1, p.charge ?? 0) * 100)}%"></i></span></div>` : '';
    // M22 Siri (Sprinter): momentum filling; past full with Second Gear.
    const stride = playing && p ? p.stride ?? 0 : 0;
    const strideHtml = stride > 0.05 ? `<div class="chain barge${stride >= 1 ? ' full' : ''}"><b class="mult">${stride > 1.05 ? 'Second gear!' : stride >= 1 ? 'Sprint!' : 'Momentum'}</b> <span class="bar"><i style="width:${Math.round(Math.min(1, stride) * 100)}%"></i></span></div>` : '';
    // M23c Tower: the sway has a side; steer the other way.
    const sw = playing && p ? p.sway ?? 0 : 0;
    const swayHtml = Math.abs(sw) > 0.3 ? `<div class="chain sway"><b class="mult">Steady!</b> <span class="muted">${p && (p.braced ?? braced(state, p)) ? 'braced' : sw < 0 && this.tower ? 'leaning left: turn left or ease off' : sw > 0 && this.tower ? 'leaning right: turn right or ease off' : 'the stack is swaying'}</span></div>` : '';
    // A street run (M22 Ronja): its length while it is still open.
    const runOn = playing && myLast?.run && state.tick - myLast.tick <= RUN_SECS * TICK_RATE;
    const runHtml = runOn ? `<div class="chain run"><b class="mult">Run ×${myLast!.run}</b> <span class="muted">same district, ${Math.ceil(RUN_SECS - (state.tick - myLast!.tick) / TICK_RATE)} s</span></div>` : '';
    // Coins roll up to the new total (M16), a soft tick per step, never longer than a second.
    const total = this.purseBase + today + this.skipped;
    const nowMs = performance.now();
    if (total !== this.roll.to) {
      const shown = this.rolled(nowMs);
      this.roll = this.rollReady && total > shown && total - shown <= 2000 && playing ? { from: shown, to: total, t0: nowMs, ms: Math.min(1000, 35 * (total - shown)) } : { from: total, to: total, t0: nowMs, ms: 0 };
    }
    const shownCoins = this.rolled(nowMs);
    if (shownCoins !== this.lastShown) {
      if (this.rollReady && shownCoins > this.lastShown && nowMs - this.lastTick > 45) { coinTick(shownCoins); this.lastTick = nowMs; }
      this.lastShown = shownCoins;
    }
    this.rollReady = true;
    this.set(this.purse, 'purse', `<div class="coins">${COIN} <b>${shownCoins}</b> <span class="muted">today +${today}</span></div>${chain}${runHtml}${bargeHtml}${strideHtml}${swayHtml}`);
    this.purse.style.display = state.plan?.drafts ? 'block' : 'none';
    // Due times: a mark on the sun's arc for each parcel you carry that is wanted by a certain time.
    const dueMarks = state.parcels.filter((q) => !q.delivered && (q.holder === localId || q.holder2 === localId || (q.pet && localId === 0)))
      .map((q) => state.plan?.parcels[q.uid]?.due ?? (getParcelDef(q.defId).traits.includes('urgent') ? 0.5 : undefined))
      .filter((d): d is number => d !== undefined);
    this.set(this.clock.querySelector('#due-marks') as unknown as HTMLElement, 'due', dueMarks.map((d) => `<i class="due-mark" style="left:${(Math.min(1, d) * 100).toFixed(1)}%"></i>`).join(''));

    const secs = state.tick / TICK_RATE;
    const now = townNow(level, state.plan, secs, state.day.dayLength);
    // Dialogue
    if (playing && p?.scene?.talk) {
      const npc = getNpcDef(p.scene.npcId);
      const { convo, about, choice } = p.scene.talk;
      const t = talkText(convo, about, npc.id, { level, schedule: state.plan?.schedule, dayLength: state.day.dayLength, seconds: secs, name: p.name });
      const raw = talkAt(convo);
      const choosing = awaitingReply(p);
      const text = p.scene.line < t.lines.length ? t.lines[p.scene.line] : t.choices[choice]?.reply ?? '';
      const you = choice >= 0 && p.scene.line >= t.lines.length ? `<div class="you">“${t.choices[choice]!.text}”</div>` : '';
      const keys = pickKeys(device);
      const replies = choosing ? `<div class="replies">${t.choices.map((c, i) => `<div class="reply" data-reply="${i}">${keys[i] ? `<b class="key">${keys[i]}</b> ` : ''}${c.text}</div>`).join('')}</div>` : '';
      const last = p.scene.line >= p.scene.lineCount - 1;
      const next = choosing ? `pick a reply · ${glyph(device, 'drop')} walk away` : `${glyph(device, 'interact')} ${last ? 'bye' : 'next'} · ${glyph(device, 'drop')} walk away`;
      this.set(this.dialogue, 'dlg', `<div class="name">${npc.name} <span class="muted">${npc.title}${raw?.npc === '*' ? ' · gossip' : ''}</span></div>
        ${you}<div class="text">${text}</div>${replies}<div class="next">${next}</div>`);
      this.dialogue.style.display = 'block';
    } else if (playing && p?.scene) {
      const npc = getNpcDef(p.scene.npcId);
      const text = reactionLines(npc, p.scene.stars)[p.scene.line] ?? '';
      const last = p.scene.line >= p.scene.lineCount - 1;
      this.set(this.dialogue, 'dlg', `<div class="name">${npc.name} <span class="stars">${'★'.repeat(p.scene.stars)}</span></div>
        <div class="text">${text}</div><div class="next">${glyph(device, 'interact')} ${last ? 'close' : 'next'}</div>`);
      this.dialogue.style.display = 'block';
    } else this.dialogue.style.display = 'none';

    // Day info: weather and event under the clock
    const plan = state.plan;
    this.set(this.dayInfo, 'day', plan && plan.drafts ? `${WEATHER_INFO[plan.weather].name}${plan.event !== 'none' ? ' · ' + EVENT_INFO[plan.event].name : ''}` : '');
    this.dayInfo.style.display = plan && plan.drafts ? 'block' : 'none';

    // Round surprises (M17b): what is going on now, and the Snack pockets.
    const liveNow = playing ? state.surprise?.live ?? [] : [];
    const coffee = p?.coffeeEnds !== undefined && p.coffeeEnds > state.tick ? Math.ceil((p.coffeeEnds - state.tick) / TICK_RATE) : 0;
    const liveBits = liveNow.map((h) => `${getHappening(h.id).name} <b>${Math.max(0, Math.ceil((h.end - state.tick) / TICK_RATE))}s</b>${h.got ? ` <span class="muted">${h.got.length}/${h.letters?.length ?? 6}</span>` : ''}`);
    if (coffee) liveBits.push(`☕ <b>${coffee}s</b>`);
    if (p?.bun) liveBits.push('🥐 +1 star next');
    if (p?.lucky) liveBits.push('📮 next offer all rares');
    this.set(this.live, 'live', liveBits.map((b) => `<span class="chip">${b}</span>`).join(''));
    this.live.style.display = liveBits.length ? 'block' : 'none';
    if (p?.courier && playing) {
      const keys = device === 'touch' ? ['', ''] : (['snack1', 'snack2'] as const).map((a) => (device === 'gamepad' ? bindingLabel(a, 'gamepad') : first(a, device)));
      this.set(this.pockets, 'pockets', Array.from({ length: POCKETS }, (_, i) => {
        const d = p.snacks?.[i] ? getSnack(p.snacks[i]!) : undefined;
        return d ? `<button class="pocket" data-snack="${i}" title="${d.name}: ${d.blurb}">${keys[i] ? `<b class="key">${keys[i]}</b>` : ''}${d.icon}</button>` : '<span class="pocket empty">·</span>';
      }).join(''));
      this.pockets.style.display = 'flex';
    } else this.pockets.style.display = 'none';

    // Stamp draft (pick 1 of 3) and owned Stamps
    const draft = playing && p && !p.scene ? p.drafts[0] : undefined; // not over a dialogue (1 / 2 pick a reply there)
    if (draft) {
      const keys = pickKeys(device);
      // M23: an offer to convert to a subclass: what it gives, what it takes, what goes dormant; Skip is "Not now".
      const sub = getStampDef(draft.offers[0]!).subclass;
      if (sub) {
        this.set(this.draft, 'draft', `<div class="title">Convert to a subclass?${p!.drafts.length > 1 ? ` <span class="muted">(+${p!.drafts.length - 1} more)</span>` : ''}</div>` + draft.offers.map((id, i) => {
          const st = styleOf(id)!;
          return `<div class="stamp subclass own" data-pick="${i}" data-id="${id}" style="--style:${st.color}"><b class="key">${keys[i]}</b><div class="n">Become a ${st.name}</div><div class="muted">${st.blurb}</div>${subclassTerms(st, p!.stamps)}</div>`;
        }).join('') + `<div class="stamp skip" data-pick="3"><b class="key">${pickKeys(device)[3]}</b><div class="n">Not now</div><div class="muted">Stay a generalist: every Stamp keeps working. You can convert later in the shop.</div></div>`);
      } else {
        this.set(this.draft, 'draft', `<div class="title">Pick a ${getStampDef(draft.offers[0]!).keepsake ? 'Keepsake' : 'Stamp'}${p!.drafts.length > 1 ? ` <span class="muted">(+${p!.drafts.length - 1} more)</span>` : ''}</div>` + draft.offers.map((id, i) => {
        const d = getStampDef(id);
        return `<div class="stamp ${d.rarity}${d.courier ? ' own' : ''}" data-pick="${i}" data-id="${id}"><div class="art">${stampSvg(d, 64)}</div><b class="key">${keys[i]}</b><div class="n">${d.name}</div><div class="muted">${d.blurb}</div>${stackTag(id)}${gapNote(id, p!.stamps)}${ownedNote(id, p!.stamps)}${noRoomNote(id, p!)}${styleNote(id, p!.stamps)}<div class="tags">${styleTag(id)} ${d.tags.join(' · ')}</div></div>`;
      }).join('') + ((p!.courier || p!.free) ? `<div class="stamp skip" data-pick="3"><b class="key">${pickKeys(device)[3]}</b><div class="n">Skip</div><div class="muted">+${SKIP_COINS} 🪙</div></div>` : ''));
      }
      this.draft.style.display = 'flex';
      // Where each card is, for the flight into the book (measured a few times a second, not every frame).
      const now = performance.now();
      if (now - this.rectsAt > 250) {
        this.rectsAt = now;
        for (const c of this.draft.querySelectorAll<HTMLElement>('[data-id]')) this.lastDraftRects.set(c.dataset.id!, (c.querySelector('.art') ?? c).getBoundingClientRect());
      }
    } else this.draft.style.display = 'none';
    // Graphics PR 3: on a phone the prompt steps aside while a pick is open (it sat on the cards).
    document.body.classList.toggle('drafting', Boolean(draft));
    const mine = p ? [...state.shared, ...p.stamps.filter((id, i, a) => a.indexOf(id) === i)] : [];
    const copies = (id: string) => p?.stamps.filter((q) => q === id).length ?? 0;
    const combos = combosIn(mine);
    // M19a: a hidden combo found shows once with what it does (the first look at a book only notes them).
    if (playing && p) {
      const fresh = combos.filter((c) => !this.combosSeen?.has(c.id));
      if (this.combosSeen && fresh.length) for (const c of fresh) this.toast(`${sealSvg(c, 20)} Combo found: <b>${c.name}</b> <span class="muted">${c.blurb}</span>`, 3600);
      this.combosSeen = new Set([...(this.combosSeen ?? []), ...combos.map((c) => c.id)]);
    }
    const styles = p ? activeStyles(p.stamps) : [];
    if (styles.length) this.onTip?.('subclass');
    // M22 play-test: a style turning on (or its capstone) says so once, with its cost.
    if (playing && p) {
      const keys = styles.map((a) => `${a.def.courier}:${a.def.id}:${a.rank}`);
      if (this.stylesSeen) for (const a of styles) if (!this.stylesSeen.has(`${a.def.courier}:${a.def.id}:${a.rank}`)) {
        const part = [a.def.bonus, a.def.capstone, a.def.mastery][a.rank - 1];
        this.toast(a.rank > 1 ? `<b>${a.def.name} rank ${'I'.repeat(a.rank)}</b> <span class="muted">${part?.blurb ?? ''}</span>`
          : `You are a <b>${a.def.name}</b>: ${a.def.bonus?.blurb ?? ''}${a.def.cost ? ` <span class="bad">${a.def.cost.blurb}</span>` : ''}`, 4200);
      }
      this.stylesSeen = new Set([...(this.stylesSeen ?? []), ...keys]);
    }
    const syn = [...styles.map((a) => `<span class="syn style" style="--style:${a.def.color}" title="${a.def.bonus?.blurb ?? ''}${a.def.cost ? ` Lose: ${a.def.cost.blurb}` : ''}${a.capstone && a.def.capstone ? ` Rank II: ${a.def.capstone.blurb}` : ''}${a.rank >= 3 && a.def.mastery ? ` Rank III: ${a.def.mastery.blurb}` : ''}">${a.def.name} ${'I'.repeat(a.rank)}</span>`), ...activeSynergies(mine).map((s) => `<span class="syn" data-seal="syn:${s.name}">${sealSvg(s, 18)} ${s.name}</span>`), ...hybridSets(mine).map((h) => `<span class="syn style" title="${h.blurb}">${h.name}</span>`), ...combos.map((c) => `<span class="syn combo" data-seal="combo:${c.id}">${sealSvg(c, 18)} ${c.name}</span>`)].join('');
    this.set(this.stampBar, 'stamps', mine.map((id) => `<span class="chip${state.shared.includes(id) ? ' shared' : ''}${getStampDef(id).courier ? ' own' : ''}${isDormant(id, subclassOf(mine)) ? ' dormant' : ''}" data-stamp="${id}" title="${getStampDef(id).blurb}">${stampSvg(id, 18)} ${getStampDef(id).name}${copies(id) > 1 ? ` ×${copies(id)}` : ''}</span>`).join('') + syn);
    this.stampBar.style.display = mine.length && playing ? 'block' : 'none';
    this.set(this.bookChip, 'book', `${icon('book')} ${mine.length}`);
    this.bookChip.style.display = mine.length && playing ? 'block' : 'none';

    // Prompt
    this.guide = null;
    let html = '';
    const held = state.parcels.find((q) => !q.delivered && (q.holder === localId || q.holder2 === localId));
    if (p && playing && !p.scene) {
      const perks = perksOf(state.shared, p);
      const dueWordsFor = (uid: number) => {
        const d = state.plan?.parcels[uid]?.due;
        return d !== undefined ? ` <span class="due">due ${dueWords(d - f)}</span>` : '';
      };
      const room = keeperRoom(state, localId, perks.satchel, perks.petCarry, perks.heavyHerd > 0);
      const act = findInteraction(state.parcels, level, p, state.players, {
        reach: perks.catchReach, npcPos: now.posOf, talkable: now.talkable, petOwner: room.petOwner, petRoom: room.petRoom, petDuo: room.petDuo,
        bagRoom: room.bagRoom, shops: openShops(state.plan), stops: openStops(state.plan, level), darkLamps: darkLamps(state.plan?.scenario, state.broken ?? []), bagMedium: perks.envelope > 0, deliverReach: perks.reach,
        ...courierOptsFor(perks, state, localId, p.mode === 'grounded' || p.mode === 'sledding'),
      });
      // The pet that would take it: the goat for heavy parcels, another pet first for light ones.
      const petName = (defId: string) => { const k = petFor(state, localId, defId, perks.petCarry, perks.heavyHerd > 0)?.kind; return k ? getPetDef(k).name.toLowerCase().replace('harbour ', '') : 'pet'; };
      if (act?.kind === 'pickup') {
        const tags = getParcelDef(act.parcel.defId).traits.filter((t) => t !== 'heavy').join(', ');
        const cart = isDuo(act.parcel.defId) && state.players.length === 1;
        const from = act.parcel.withSender ? state.plan?.parcels[act.parcel.uid]?.senderId : undefined;
        const to = getNpcDef(act.parcel.recipientId);
        const verb = from ? `Receive the ${getParcelDef(act.parcel.defId).name} from ${getNpcDef(from).name}` : `${cart ? 'Load' : 'Pick up'} ${getParcelDef(act.parcel.defId).name}`;
        const dueF = state.plan?.parcels[act.parcel.uid]?.due;
        const dueTxt = dueF !== undefined ? ` <span class="due">due ${dueWords(dueF - f)}</span>` : '';
        const riddle = riddleFor(state, act.parcel.uid);
        const forWhom = riddle ? `<i>${riddle}</i> <span class="muted">(ask around)</span>` : `<b>${to.name}</b>, ${to.title} <span class="muted">(${DISTRICT_NAMES[to.district] ?? to.district})</span>`;
        // Round days (M17): the parcel's tier as postmark rings (tips ×1 to ×2).
        const tier = state.plan?.round ? state.plan.parcels[act.parcel.uid]?.tier ?? 1 : 0;
        const kind = state.plan?.parcels[act.parcel.uid]?.surprise;
        const rings = (tier ? ` <span class="tier" title="Tier ${tier}: tips ×${TIER_TIPS[tier]}">${'◉'.repeat(tier)}</span>` : '')
          + (kind === 'black' ? ' <span class="seal">⚫ black seal</span>' : kind === 'seal' ? ' <span class="seal">🏅 gold seal</span>' : kind === 'bottle' ? ' <span class="seal">🍾 message in a bottle</span>' : kind === 'treasure' ? ' <span class="seal">💰 treasure</span>' : '');
        html = `<b>${glyph(device, 'interact')}</b> ${verb}${rings}${cart ? ' onto your cart' : ''}${dueTxt}${tags ? ` <span class="muted">(${tags})</span>` : ''}${act.parcel.late ? ' <span class="muted">late mail</span>' : ''}<br><span class="muted">for</span> ${forWhom}`;
      } else if (act?.kind === 'petPickup') html = `<b>${glyph(device, 'interact')}</b> ${isHeavy(act.parcel.defId) ? `Hitch the ${getParcelDef(act.parcel.defId).name} to your ${petName(act.parcel.defId)}` : `Let your ${petName(act.parcel.defId)} carry the ${getParcelDef(act.parcel.defId).name}`}${dueWordsFor(act.parcel.uid)}<br><span class="muted">for</span> <b>${getNpcDef(act.parcel.recipientId).name}</b>`;
      else if (act?.kind === 'stackPickup') html = `<b>${glyph(device, 'interact')}</b> Stack the ${getParcelDef(act.parcel.defId).name} on top <span class="muted">(${stackedBy(state, localId) + 1} of ${Math.round(perks.stack)} · a fall scatters the stack)</span>${dueWordsFor(act.parcel.uid)}<br><span class="muted">for</span> <b>${getNpcDef(act.parcel.recipientId).name}</b>`;
      else if (act?.kind === 'bagPickup') html = `<b>${glyph(device, 'interact')}</b> Slip the ${getParcelDef(act.parcel.defId).name} into your satchel${dueWordsFor(act.parcel.uid)}<br><span class="muted">for</span> <b>${getNpcDef(act.parcel.recipientId).name}</b>`;
      else if (act?.kind === 'swap' && held) {
        const into = act.stash === 'bag' ? 'your satchel' : `your ${petName(held.defId)}`;
        html = `<b>${glyph(device, 'interact')}</b> Put the ${getParcelDef(held.defId).name} in ${into} and pick up the ${getParcelDef(act.parcel.defId).name}${dueWordsFor(act.parcel.uid)}<br><span class="muted">for</span> <b>${getNpcDef(act.parcel.recipientId).name}</b>`;
      }
      else if (act?.kind === 'lamp') html = `<b>${glyph(device, 'interact')}</b> 💡 Light the lamp <span class="muted">· lit lamps show you the doors around them</span>`;
      else if (act?.kind === 'shop') {
        const sh = shopDefs.find((x) => x.id === act.shopId)!;
        html = `<b>${glyph(device, 'interact')}</b> Shop at ${sh.icon} ${sh.name} <span class="muted">${sh.blurb}</span>`;
      }
      else if (act?.kind === 'travel') {
        const ferry = act.to === 'skerries' || act.to === 'island';
        const lift = act.to === 'fell' || act.to === 'fell_high';
        const where = act.to === 'town' ? 'back to town' : act.to === 'island' ? 'back to the Island' : act.to === 'fell' ? 'down to the lower street' : act.to === 'fell_high' ? 'up to the high tea garden' : `to ${DISTRICT_NAMES[act.to] ?? act.to}`;
        const load = held ? ` <span class="muted">(your ${getParcelDef(held.defId).name} comes too)</span>` : '';
        html = `<b>${glyph(device, 'interact')}</b> ${lift ? '🚡 Ride the lift' : ferry ? '⛴️ Take the ferry' : '🚌 Take the post bus'} ${where}${load} <span class="muted">· free, skips 10 s of the day</span>`;
      }
      else if (act?.kind === 'join') html = `<b>${glyph(device, 'interact')}</b> Grab the other end of the ${getParcelDef(act.parcel.defId).name}`;
      else if (act?.kind === 'catch') html = `<b>${glyph(device, 'interact')}</b> Catch!`;
      else if (act?.kind === 'deliver' && getParcelDef(act.parcel.defId).traits.includes('secret') && watched(level, act.npcId, secs, state.plan?.restored ?? [], now.posOf, crowdDayOf(state.plan))) {
        html = `Secret! Someone is near ${recipientName(act.parcel)} · <span class="muted">wait for a quiet moment</span>`;
      } else if (act?.kind === 'deliver') html = `<b>${glyph(device, 'interact')}</b> ${perks.airDrop && p.mode !== 'grounded' && act.parcel.holder === localId ? 'Drop it off' : 'Deliver'} to ${recipientName(act.parcel)}`;
      else if (act?.kind === 'talk' && !held) {
        const npc = getNpcDef(act.npcId);
        const pose = npcAt(level, act.npcId, secs, state.plan?.schedule, state.day.dayLength);
        const mark = this.marks.get(act.npcId);
        const q = mark === '!' ? ` · <b class="qmark">!</b> has a ${this.roundDay ? 'favour' : 'quest'} for you` : mark === '?' ? ' · <b class="qmark">?</b> bring back what they asked for' : '';
        html = `<b>${glyph(device, 'interact')}</b> Talk to ${npc.name} <span class="muted">${describeStop(pose.stop, pose.walking) || npc.title}</span>${q}`;
      }
      else if (held) {
        // Whatever the carry (hands, cart, two people), the prompt says who it is for first.
        const npc = getNpcDef(held.recipientId);
        const secret = getParcelDef(held.defId).traits.includes('secret') ? ' <span class="muted">(secret: hand it over unseen)</span>' : '';
        const pose = npcAt(level, npc.id, secs, state.plan?.schedule, state.day.dayLength);
        const where = !state.plan?.schedule ? '' : pose.stop?.haunt === 'home' && !pose.walking ? `at home, ${pose.stop.doing}` : describeStop(pose.stop, pose.walking).replace(/^on the way/, 'heading');
        const ask = act?.kind === 'talk' ? ` · ${glyph(device, 'interact')} ask ${getNpcDef(act.npcId).name}` : '';
        const dueF = state.plan ? dueOf({ plan: state.plan, day: state.day }, held) : undefined;
        const dueTxt = held.expressDue !== undefined ? ` <span class="due express">Express ${clock((held.expressDue - f) * state.day.dayLength)}</span>`
          : dueF !== undefined ? ` <span class="due">${dueF < f ? 'late' : `due ${dueWords(dueF - f)}`}</span>` : '';
        const riddle = riddleFor(state, held.uid);
        const forWhom = riddle ? `<i>${riddle}</i> <span class="muted">(who could that be? ask anyone)</span>` : `<b>${npc.name}</b>, ${npc.title} <span class="muted">(${where || DISTRICT_NAMES[npc.district] || npc.district})</span>`;
        const how = held.cart ? `On your cart: no jumping · ${glyph(device, 'drop')} to unload`
          : isDuo(held.defId) && (held.holder === null || held.holder2 === null) ? `Waiting for a partner to grab the other end · ${glyph(device, 'drop')} to let go`
          : isDuo(held.defId) ? `Walk the same way together · ${glyph(device, 'drop')} to drop`
          : `${glyph(device, 'drop')} to drop${throwRule(held.defId, perks) ? ` · hold ${glyph(device, 'throw')} to throw` : ''}`;
        // The couriers' own ways (M18).
        const free = !held.cart && held.holder2 === null && !isDuo(held.defId);
        const home = atHome(level, npc.id, pose);
        // Juggle (M23a Strongarm): name the parcel Throw would send, and to whom.
        const pick = perks.juggle ? jugglePick(state, { ...p, perks }, (id) => npcAt(level, id, secs, state.plan?.schedule, state.day.dayLength)) : undefined;
        const juggling = perks.juggle ? ` · <b class="own">Juggle ${1 + stackedBy(state, localId)}/3</b>: ${pick ? `${glyph(device, 'throw')} throws the ${getParcelDef(pick.parcel.defId).name} to ${getNpcDef(pick.parcel.recipientId).name}` : 'face a recipient within 6 m to throw'}` : '';
        // Sharpshooter (M23a): Aim, and no throws while running.
        const aimTip = perks.aim && free && throwRule(held.defId, perks) ? ((p.aimStart ?? -1) >= 0 ? ' · <b class="own">Aiming</b>: let go at the top of the pulse' : perks.noRunThrow && p.mode === 'grounded' && Math.hypot(p.vel.x, p.vel.z) > AIM.run ? ' · <b class="own">Sharpshooter</b>: stop to throw' : ` · stand still and hold ${glyph(device, 'throw')} to Aim`) : '';
        const own = juggling ? juggling : (perks.airMail && free && throwRule(held.defId, perks) ? ` · <b class="own">Air Mail</b>: throw it into ${npc.name}'s arms${isThrowable(held.defId) ? '' : ' (heavy: a short throw)'}`
          : perks.airDrop && free ? ` · <b class="own">Drop-off</b>: let go (${glyph(device, 'drop')}) in the air over ${npc.name}, or throw it down at their feet`
          // M22: everyone's own throw.
          : perks.postSlot && free && slotsIn(held.defId) ? ` · <b class="own">Post slot</b>: ${home ? `throw it into ${npc.name}'s letterbox` : `${npc.name} is out; their letterbox waits at home`}`
          : perks.fetchThrow && free && petTakes(held.defId, true) ? ` · <b class="own">Fetch!</b>: throw it to a pet and it sets off`
          : perks.stack > 0 && stackedBy(state, localId) > 0 ? ` · <b class="own">${stackedBy(state, localId)} stacked on top</b>${perks.topOff ? ` · ${glyph(device, 'throw')} throws the top one (Top Off)` : ''}${perks.dumbwaiter ? ' · walk past its recipient to hand the top one over' : ''}`
          : perks.heave && free ? ` · <b class="own">Heave</b>: throw it over a fence or canal; it lands unharmed` : '') + aimTip +
          // Sprinter (M23a): at full momentum Sled is a power slide that hands over on the way past.
          (perks.slide && free && (p.stride ?? 0) >= 1 && p.mode === 'grounded' ? ` · <b class="own">Power slide</b> (Sled) past ${npc.name}` : '');
        html = `${getParcelDef(held.defId).name}${dueTxt} for ${forWhom}${secret}<br><span class="muted">${how}${own}${ask}</span>`;
      }
      else if (p.boosting) html = 'Boosting: a friend can jump from here';
      // Empty hands: Drop sets down what the satchel and pets carry (play test after M15).
      if (!held) {
        const k = nextKept(state, localId);
        if (k) {
          const on = k.bag ? 'satchel' : getPetDef(state.pets?.find((x) => x.owner === localId && (x.slot ?? 0) === (k.petSlot ?? 0))?.kind ?? 'seal').name.toLowerCase().replace('harbour ', '');
          const send = perks.petSend && !perks.noSend && k.pet && !k.stack ? ` · <b class="own">${glyph(device, 'send')}</b> send your ${on} to ${getNpcDef(k.recipientId).name}` : '';
          const line = `<span class="muted">${glyph(device, 'drop')} set down the ${getParcelDef(k.defId).name} (${on})${send}</span>`;
          html = html ? `${html}<br>${line}` : line;
        }
      }
      // Guided steps (F3): what the guide may need to know, read-only.
      {
        const kept = !held ? nextKept(state, localId) : undefined;
        const rpos = held ? now.posOf(held.recipientId) : null;
        const sendable = Boolean(kept && perks.petSend && !perks.noSend && kept.pet && !kept.stack);
        this.guide = {
          act: act?.kind ?? null, held: Boolean(held), sendable,
          throwable: Boolean(held && held.holder2 === null && !held.cart && throwRule(held.defId, perks)),
          recipientDist: held && rpos ? Math.hypot(rpos.x - p.pos.x, rpos.z - p.pos.z) : null,
          canJump: true, canDash: Boolean(perks.canDash), delivered: state.deliveries.filter((d) => d.playerId === localId).length,
          recipient: held ? getNpcDef(held.recipientId).name : '',
        };
      }
      // Rush (M23b Ronja): Send stamps the parcel in her hands (else the satchel's first) Express.
      const ticket = perks.express && state.plan ? expressTarget({ parcels: state.parcels, plan: state.plan, day: state.day, tick: state.tick }, localId) : undefined;
      if (ticket) {
        const due = dueOf({ plan: state.plan!, day: state.day }, ticket);
        const left = due === undefined ? EXPRESS.fresh : ((due - f) * state.day.dayLength) / 2;
        const line = `<span class="muted"><b class="own">${glyph(device, 'express')}</b> Express: the ${getParcelDef(ticket.defId).name} → ${getNpcDef(ticket.recipientId).name} (${clock(left)}): +1 star and 2 links on time</span>`;
        html = html ? `${html}<br>${line}` : line;
      }
      // Postbag (M23b Ronja): the Route's next stop, or Send to mark one.
      if (perks.route) {
        const stops = state.parcels.filter((q) => !q.delivered && q.route && q.routeOf === localId).sort((a, b) => a.route! - b.route!);
        const posOf = (id: string) => npcAt(level, id, secs, state.plan?.schedule, state.day.dayLength);
        const next = stops[0];
        const can = routeOrder(state.parcels, localId, p.pos, perks.route, posOf);
        if (can.length) this.onTip?.('postbag', { send: bindingLabel('send') || 'Send' });
        const line = next ? `<span class="muted"><b class="own">Route ${next.route}/${next.route! + stops.length - 1}</b>: deliver to ${getNpcDef(next.recipientId).name} next (numbers on your list; out of order cancels it)${can.length ? ` · ${glyph(device, 'route')} plan a new Route` : ''}</span>`
          : can.length ? `<span class="muted"><b class="own">${glyph(device, 'route')}</b> Plan a Route: numbers your ${can.length} parcels nearest first. Deliver in order for +1 Warmth each and +2 stars at the end</span>` : '';
        if (line) html = html ? `${html}<br>${line}` : line;
      }
      // Wilma (play test after M19a): Send hands what she holds to a free pet, who takes it to the door.
      const anyLoaded = state.parcels.some((q) => !q.delivered && q.pet && (q.petOf ?? 0) === localId);
      if (held && perks.petSend && !perks.noSend && !anyLoaded && held.holder2 === null && !held.cart && petFor(state, localId, held.defId, perks.petCarry, perks.heavyHerd > 0)) {
        const line = `<span class="muted"><b class="own">${glyph(device, 'send')}</b> send a pet with it to ${getNpcDef(held.recipientId).name}</span>`;
        html = html ? `${html}<br>${line}` : line;
      }
      // Tower (M23c): Send braces the stack.
      this.tower = perks.balance > 0;
      if (perks.balance && stackedBy(state, localId) >= SWAY.from) {
        const line = `<span class="muted"><b class="own">${glyph(device, 'brace')}</b> brace · turn into the lean or ease off${Math.abs(p.sway ?? 0) < BALANCE.steady ? ' · <b class="own">steady</b>: +5% a parcel' : ''}</span>`;
        html = html ? `${html}<br>${line}` : line;
      }
      // Bulldozer (M23c): Send rams at full charge.
      if (perks.ram) {
        const full = (p.charge ?? 0) >= 1;
        const line = `<span class="muted"><b class="own">${glyph(device, 'ram')}</b> ${full ? '<b class="own">Ram!</b>' : 'Ram (walk straight to charge)'}${perks.ramDeliver ? ' · end it at the door to deliver' : ''}</span>`;
        html = html ? `${html}<br>${line}` : line;
      }
      // Dispatcher (M23c): hold Send for the board; each pet's job.
      if (perks.dispatch && (state.pets ?? []).some((x) => x.owner === localId)) {
        const jobs = (state.pets ?? []).filter((x) => x.owner === localId && x.out && x.to).map((x) => `${getPetDef(x.kind).name} → ${getNpcDef(x.to!).name}`);
        const line = `<span class="muted"><b class="own">Hold ${glyph(device, 'board')}</b> Dispatch board${jobs.length ? ` · ${jobs.join(' · ')}` : ''}</span>`;
        html = html ? `${html}<br>${line}` : line;
      }
      // Shepherd (M23c): the herd's formation, and what Send does with it.
      const herd = perks.formation ? (state.pets ?? []).filter((x) => x.owner === localId).length : 0;
      if (herd) {
        const now = p.formation ?? 0, next = FORMATIONS[(now + 1) % 3]!;
        const line = `<span class="muted"><b class="own">Herd: ${FORMATIONS[now]}</b> · ${glyph(device, 'herd')} ${next} · hold: next lead</span>`;
        html = html ? `${html}<br>${line}` : line;
      }
    }
    this.set(this.prompt, 'prompt', html);
    this.prompt.style.display = html ? 'block' : 'none';

    // Throw charge and temperature
    const charge = playing && p ? p.throwCharge : 0;
    this.charge.style.display = charge > 0 ? 'block' : 'none';
    this.charge.innerHTML = `<i style="width:${Math.round(charge * 100)}%"></i>`;
    // M23a: Aim's pulse lights up at its top (a Perfect); Strongarm's streak shows while it lasts.
    this.charge.classList.toggle('aiming', Boolean(p && (p.aimStart ?? -1) >= 0));
    // In the Zone (Sharpshooter's rank III): the next throw is a Perfect, so the meter glows from the start.
    const zone = Boolean(p?.inZone);
    this.charge.classList.toggle('perfect', zone || Boolean(p && (p.aimStart ?? -1) >= 0 && charge >= AIM.perfect));
    const hot = held && getParcelDef(held.defId).traits.includes('hot'), cold = held && getParcelDef(held.defId).traits.includes('cold');
    if (held && (hot || cold)) {
      const q = Math.max(0, Math.min(1, hot ? (held.temperature - 0.5) * 2 : (0.5 - held.temperature) * 2));
      this.thermo.style.display = 'block';
      this.thermo.innerHTML = `${hot ? 'Hot' : 'Cold'} <span class="bar"><i style="width:${Math.round(q * 100)}%"></i></span>`;
    } else this.thermo.style.display = 'none';
  }
}
