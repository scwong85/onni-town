/**
 * Home (M27: free play's evening, and from the title screen). In free play, everything you gathered today (route
 * finds, thank-you gifts) goes in the bag, and between days a few evening points let you cook a Snack, craft
 * furniture for the room, or look after a pet. From the title screen you can craft and arrange (no points needed).
 * Skipping costs nothing and nothing here ever decays.
 */
import { keepFocus, leave } from './feel';
import { getPetDef, type Look, type PetKind } from '../sim/content';
import {
  bagCount, beginEvening, bondHas, bondOf, bondProgress, canPay, care, CARE, caredTonight, careWish, clear, fetchTonight, give, MAX_BOND, MAX_LEVEL, nextUnlock, cook, craft, FURNITURE, getFurniture, getMaterial, HOME, KITCHEN, MATERIALS, piecesPlaced, place, pointsFor, SLOTS, spare,
  type Action, type HomeState,
} from '../sim/home';
import { POCKETS } from '../sim/surprises';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const on = (root: HTMLElement, sel: string, f: () => void) => root.querySelector(sel)?.addEventListener('click', keepFocus(f));
const costLine = (cost: Readonly<Record<string, number>>, home: HomeState) =>
  Object.entries(cost).map(([k, n]) => { const m = getMaterial(k)!; const have = home.mats[k] ?? 0; return `<span class="hm-cost${have >= n ? '' : ' short'}">${m.icon}${n}${have < n ? ` <small>(${have})</small>` : ''}</span>`; }).join(' ');

/** A live pet on a canvas (render/petstage.ts), set by main.ts once the renderer is up. */
export interface PetStageUi { react(mood: 'feed' | 'brush' | 'play'): void; dispose(): void }
let petStageFactory: ((canvas: HTMLCanvasElement, kind: PetKind, courier: string, slot: number) => PetStageUi) | null = null;
export function setPetStage(f: typeof petStageFactory): void { petStageFactory = f; }
/** M27: the room itself (render/homeroom.ts), behind the Home panels; without it the room is a flat grid of spots. */
export interface HomeRoomUi {
  setPlaced(placed: Readonly<Record<string, string | undefined>>): void;
  setSpots(show: boolean, picking: string | null): void;
  onPick(f: (slot: string) => void): void;
  table(guests: readonly string[], laid: boolean): void;
  paint(wall: string, low: string): void;
  react(pet: number, mood: 'feed' | 'brush' | 'play'): void;
  greet(pet: number): void;
  petScreen(pet: number): { x: number; y: number } | null;
  inset(right: number): void;
  turn(rate: number): void;
  info(): unknown;
  dispose(): void;
}
type RoomFactory = (canvas: HTMLCanvasElement, slots: typeof SLOTS, pets: { kind: PetKind; courier: string; slot: number }[], lived?: { you: Look; courier: string; works?: readonly string[] }) => HomeRoomUi;
let homeRoomFactory: RoomFactory | null = null;
export function setHomeRoom(f: RoomFactory | null): void { homeRoomFactory = f; }
/** Town life: the same room with your bed, stove and table in it (null: this machine can't draw it). */
export function livedInRoom(...a: Parameters<RoomFactory>): HomeRoomUi | null {
  try { openRoom = homeRoomFactory?.(...a) ?? null; } catch (err) { console.warn('home room', err); openRoom = null; }
  return openRoom;
}
let openRoom: HomeRoomUi | null = null;
/** For tests: what the open Home screen's room shows, or null. */
export function homeRoomInfo(): unknown { return openRoom?.info() ?? null; }
/** How a pet answers each care action (an emote floats up over it). */
const EMOTE: Record<string, string[]> = { feed: ['😋', '♥'], brush: ['😌', '✨'], play: ['😄', '♥'] };

export interface HomeOptions {
  home: HomeState;
  /** Identifies tonight (a new one refills the evening points). */
  evening: string;
  courier: string;
  /** Snacks in the pockets (cooking adds to it). */
  snacks: string[];
  /** The pets walking with the courier this round (kinds, in slot order). */
  pets: readonly string[];
  /** Something changed: save. */
  onChange: () => void;
  onClose: () => void;
  /** M27: 'evening' (free play, between days: evening points to spend) or 'title' (any time from the title screen:
   * craft and place only, no points needed; no kitchen and no pet care). */
  mode?: 'evening' | 'title';
  /** The button that leaves. */
  doneLabel?: string;
}
type Tab = 'room' | 'bench' | 'kitchen' | 'pets';

export function showHome(o: HomeOptions): { close: () => void } {
  const root = document.createElement('div');
  root.id = 'home';
  root.className = 'ui screen full';
  document.body.appendChild(root);
  const h = o.home;
  const titleMode = o.mode === 'title';
  // A new evening: the pets run to the door to greet you (a free cuddle each).
  const greeted = titleMode ? [] : beginEvening(h, o.evening, o.pets);
  let tab: Tab = 'room';
  let picking: string | null = null;
  let note = greeted.length ? `🐾 ${greeted.map((k) => getPetDef(k as PetKind).name).join(' and ')} ran to the door to greet you! (+1 ♥ each)` : '';
  if (greeted.length) o.onChange();
  let caredAny = false;
  const done = (a: Action) => { note = a.note; o.onChange(); render(); };
  // The room: a canvas filling the screen behind the panels.
  let room: HomeRoomUi | null = null;
  const roomCanvas = document.createElement('canvas');
  roomCanvas.id = 'home-room';
  if (homeRoomFactory) {
    root.appendChild(roomCanvas);
    try { room = homeRoomFactory(roomCanvas, SLOTS, o.pets.map((kind, slot) => ({ kind: kind as PetKind, courier: o.courier, slot }))); } catch (err) { console.warn('home room', err); room = null; roomCanvas.remove(); }
  }
  openRoom = room;
  // The panels are redrawn on each change; the room canvas and the emotes stay.
  const ui = document.createElement('div');
  ui.className = 'hm-ui';
  root.appendChild(ui);
  const emoteLayer = document.createElement('div');
  emoteLayer.className = 'hm-emotes';
  if (room) { root.classList.add('hm-3d'); root.appendChild(emoteLayer); }
  // The pets who greeted you come in at the door.
  o.pets.forEach((k, slot) => { if (greeted.includes(k)) room?.greet(slot); });
  room?.onPick((slot) => { tab = 'room'; picking = picking === slot ? null : slot; note = ''; render(); });
  const fitRoom = () => {
    const pane = ui.querySelector<HTMLElement>('.hm-pane');
    if (room && pane) room.inset(Math.max(0, window.innerWidth - pane.getBoundingClientRect().left));
  };
  window.addEventListener('resize', fitRoom);
  // The controller's right stick (sideways) turns the room a little; up and down still scroll the panel.
  let padRaf = 0;
  const padTurn = () => {
    padRaf = requestAnimationFrame(padTurn);
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p && p.connected);
    const x = pad?.axes[2] ?? 0;
    room?.turn(Math.abs(x) > 0.25 ? x : 0);
  };
  if (room) padRaf = requestAnimationFrame(padTurn);
  // One live pet per card, kept across redraws (each redraw puts the same canvas back).
  const stages = o.pets.map((kind, slot) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'hm-pet-canvas';
    canvas.id = `pet-live-${slot}`;
    let stage: PetStageUi | null = null;
    try { stage = room ? null : petStageFactory?.(canvas, kind as PetKind, o.courier, slot) ?? null; } catch { stage = null; }
    return { kind, canvas, stage };
  });
  const emote = (slot: number, care: string) => {
    const at = room?.petScreen(slot);
    const box = room ? emoteLayer : root.querySelector<HTMLElement>(`#pet-stage-${slot}`);
    if (!box) return;
    for (const [i, e] of (EMOTE[care] ?? ['♥']).entries()) {
      const el = document.createElement('span');
      el.className = 'hm-emote';
      el.textContent = e;
      if (at) { el.style.left = `${at.x - 14 + i * 26}px`; el.style.top = `${at.y - 30}px`; el.style.bottom = 'auto'; } else el.style.left = `${42 + i * 14}%`;
      el.style.animationDelay = `${i * 0.18}s`;
      box.appendChild(el);
      window.setTimeout(() => el.remove(), 1700);
    }
  };

  const slotHtml = (id: string) => {
    const s = SLOTS.find((x) => x.id === id)!;
    const f = h.placed[id] ? getFurniture(h.placed[id]!) : undefined;
    return `<button class="hm-slot ${s.kind}${f ? ' full' : ''}${picking === id ? ' pick' : ''}" id="slot-${id}" title="${esc(s.label)}">${f ? `<span class="hm-ico">${f.icon}</span><span class="hm-name">${esc(f.name)}</span>` : `<span class="hm-empty">${esc(s.label)}</span>`}</button>`;
  };

  const roomPane = () => {
    const pieces = piecesPlaced(h);
    const nextAt = HOME.points.perPieces.find((n) => pieces < n);
    const sl = picking ? SLOTS.find((x) => x.id === picking)! : null;
    const options = sl ? FURNITURE.filter((f) => f.kind === sl.kind && (spare(h, f.id) > 0 || h.placed[sl.id] === f.id)) : [];
    const grid = room
      ? `<div class="hm-spots">${SLOTS.map((x) => x.id).map(slotHtml).join('')}</div>`
      : `<div class="hm-room">
      <div class="hm-wall">${['wall1', 'shelf1', 'shelf2', 'wall2'].map(slotHtml).join('')}</div>
      <div class="hm-floor">${['floor1', 'floor2', 'floor3', 'floor4'].map(slotHtml).join('')}</div>
    </div>`;
    return `${grid}
    <p class="muted hm-cozy">${pieces} piece${pieces === 1 ? '' : 's'} in the room${nextAt ? ` · a cosier home gives you an extra evening point at ${nextAt}` : ' · as cosy as it gets'}.</p>
    ${sl ? `<div class="hm-pick"><b>${esc(sl.label)}</b> ${options.length ? options.map((f) => `<button class="btn tiny" id="put-${f.id}">${f.icon} ${esc(f.name)}${spare(h, f.id) > 0 ? ` ×${spare(h, f.id)}` : ''}</button>`).join(' ') : '<span class="muted">Nothing to put here yet: craft something at the workbench.</span>'}
      ${h.placed[sl.id] ? '<button class="btn tiny" id="put-none">Take it down</button>' : ''}</div>` : `<p class="muted">${room ? 'Click a glowing spot in the room (or one here) to put something there: free, any time. Drag to look round.' : 'Click a spot to arrange the room (free, any time).'}</p>`}`;
  };
  // M27 step 6: pin a project; tomorrow's HUD shows what it still needs and the map marks the finds it wants.
  const pinBtn = (id: string) => `<button class="btn tiny secondary pin-btn${h.pinned === id ? ' on' : ''}" id="pin-${id}" title="Pin: tomorrow, the HUD shows what this still needs and the map marks the finds it wants" aria-pressed="${h.pinned === id}">📌${h.pinned === id ? ' Pinned' : ''}</button>`;
  const benchPane = () => `<div class="hm-grid">${FURNITURE.map((f) => {
    const ok = canPay(h, f.cost) && (titleMode || h.points > 0);
    return `<div class="hm-card${h.pinned === f.id ? ' pinned' : ''}"><div class="hm-big">${f.icon}</div><b>${esc(f.name)}</b><div class="muted">${esc(f.blurb)}</div><div>${costLine(f.cost, h)}</div><div class="muted">${(h.owned[f.id] ?? 0) ? `You have ${h.owned[f.id]}` : f.kind}</div>
      <div><button class="btn tiny" id="craft-${f.id}" ${ok ? '' : 'disabled'}>${titleMode ? 'Make' : 'Make · 1 🌙'}</button> ${pinBtn(f.id)}</div></div>`;
  }).join('')}</div>`;
  const kitchenPane = () => `<div class="hm-grid">${KITCHEN.map((k) => {
    const full = o.snacks.length >= POCKETS;
    const ok = canPay(h, k.cost) && h.points > 0 && !full;
    return `<div class="hm-card${h.pinned === k.id ? ' pinned' : ''}"><div class="hm-big">${k.icon}</div><b>${esc(k.name)}</b><div class="muted">${esc(k.blurb)}</div><div>${costLine(k.cost, h)}</div>
      <div><button class="btn tiny" id="cook-${k.id}" ${ok ? '' : 'disabled'}>${full ? 'Pockets full' : 'Cook · 1 🌙'}</button> ${pinBtn(k.id)}</div></div>`;
  }).join('')}</div><p class="muted">Pockets: ${o.snacks.length} / ${POCKETS}. Gifts from the people you deliver to, and things you find, become tomorrow's snacks.</p>`;
  const petsPane = () => !o.pets.length
    ? '<p class="muted hm-nopet">No pet walks with you yet. Meet an animal around town and it will be waiting here in the evening.</p>'
    : `<div class="hm-pets">${o.pets.map((k, slot) => {
      const d = getPetDef(k as PetKind);
      const pts = h.bonds[k] ?? 0, lv = bondOf(h, k), prog = bondProgress(pts);
      const bonus = (HOME.bond.courierBonus as Record<string, number>)[o.courier];
      const full = pts >= MAX_BOND;
      // M28: one wish a pet: a thing from the day (a fetch wish) or a care.
      const fw = fetchTonight(h, o.pets);
      const fetch = fw?.pet === k ? fw : null, fm = fetch ? getMaterial(fetch.mat) : undefined;
      const wish = fetch ? undefined : CARE.find((c) => c.id === careWish(h, k, o.pets));
      const next = nextUnlock(lv);
      const wished = fetch ? caredTonight(h, k, 'give') : wish ? caredTonight(h, k, wish.id) : true;
      const left = CARE.filter((c) => !caredTonight(h, k, c.id));
      const wishLine = fetch && fm
        ? (wished ? `Got their wish: ${fm.icon} ${esc(fm.name.toLowerCase())}` : `Wishes for ${fm.icon} <b>${esc(fm.name.toLowerCase())}</b> from the day (+${HOME.bond.fetchBonus} ♥) <button class="btn tiny wish" id="give-${slot}" ${h.mats[fm.id] ? '' : 'disabled'}>${h.mats[fm.id] ? `Give ${fm.icon}` : 'None in the bag'}</button>`)
        : wish ? (wished ? `Got their wish: ${wish.icon} ${esc(wish.name)}` : `Wishes for ${wish.icon} <b>${esc(wish.name)}</b> tonight (+${HOME.bond.wishBonus} ♥)`) : '';
      // Once the wish is done, the routine shrinks to one Cuddle (the next care not given tonight).
      const cares = wished
        ? `<button class="btn tiny" id="cuddle-${slot}" title="A cuddle (one of tonight's cares)" ${h.points > 0 && left.length ? '' : 'disabled'}>${left.length ? '🤗 Cuddle' : '✓ Cuddled'}</button>`
        : CARE.map((c) => { const did = caredTonight(h, k, c.id); return `<button class="btn tiny${c.id === wish?.id && !did ? ' wish' : ''}" id="care-${slot}-${c.id}" title="${esc(c.blurb)}${did ? ' (done tonight)' : ''}" ${h.points > 0 && !did ? '' : 'disabled'}>${did ? '✓' : c.icon} ${c.name}</button>`; }).join(' ');
      return `<div class="hm-card pet">${room ? '' : `<div class="hm-pet-stage" id="pet-stage-${slot}">${stages[slot]?.stage ? '' : `<div class="hm-big">🐾</div>`}</div>`}<b>${esc(d.name)}</b><div class="hm-bond" title="Bond ♥${lv} of ${MAX_LEVEL}">${'♥'.repeat(lv)}${'♡'.repeat(MAX_LEVEL - lv)}</div>
        <div class="hm-bar"><i style="width:${full ? 100 : Math.round((prog.into / prog.need) * 100)}%"></i></div>
        <div class="muted">${full ? '' : `${prog.into} / ${prog.need} to ♥${lv + 1}. `}${bondHas(lv, 'friends') ? '<b>Best friends.</b> ' : ''}${lv ? `Walks ${Math.round(Math.min(lv, HOME.bond.speedCap) * HOME.bond.speedPerLevel * 100)}% faster.` : ''}${bonus ? ' Wilma bonds twice as fast.' : ''}</div>
        ${next ? `<div class="muted hm-next" id="next-unlock-${slot}">At ♥${next.level}: ${esc(next.text)}</div>` : ''}
        ${full ? '<span class="muted">The best of friends.</span>' : `${wishLine ? `<div class="hm-wish" id="wish-${slot}">💭 ${wishLine}</div>` : ''}
        <div>${cares}</div>`}</div>`;
    }).join('')}</div>`;

  const render = () => {
    const bag = MATERIALS.filter((m) => h.mats[m.id]).map((m) => `<span class="chip" title="${esc(m.name)}">${m.icon} ${h.mats[m.id]}</span>`).join('') || '<span class="muted">Nothing in the bag yet: a finished round sends a few souvenirs home, and in free play shiny things lie along your route and tip-top deliveries sometimes earn a gift.</span>';
    // A pet waiting for a cuddle (pets with you, points left, a bond still to grow) puts a dot on its tab: play testers forgot them.
    const fwNow = fetchTonight(h, o.pets);
    const petWaits = !titleMode && ((!caredAny && h.points > 0 && o.pets.some((k) => (h.bonds[k] ?? 0) < MAX_BOND)) || Boolean(fwNow && h.mats[fwNow.mat] && !caredTonight(h, fwNow.pet, 'give')));
    const tabs: [Tab, string][] = titleMode ? [['room', '🏠 Room'], ['bench', '🔨 Workbench']]
      : [['room', '🏠 Room'], ['bench', '🔨 Workbench'], ['kitchen', '🍳 Kitchen'], ['pets', `🐾 Pets${petWaits ? ' <i class="hm-dot" title="Your pet would love some attention"></i>' : ''}`]];
    const pointsPill = titleMode ? '' : `<span class="pill" id="home-points" title="Evening points: cooking, making and pet care cost one each">🌙 ${'●'.repeat(h.points)}${'○'.repeat(Math.max(0, pointsFor(h) - h.points))}</span>`;
    ui.innerHTML = `<div class="card wide home-card">
      <div class="shop-head"><h2>Home</h2><div class="shop-pills">${pointsPill}<span class="pill muted">${bagCount(h)} in the bag</span></div></div>
      <div class="hm-bag" id="home-bag">${bag}</div>
      <div class="shop-tabs hm-tabs" role="tablist" data-pad-tabs>${tabs.map(([t, l]) => `<button class="btn small${tab === t ? ' on' : ''}" id="tab-${t}" role="tab" aria-selected="${tab === t}">${l}</button>`).join('')}</div>
      <div class="hm-pane">${tab === 'room' ? roomPane() : tab === 'bench' ? benchPane() : tab === 'kitchen' ? kitchenPane() : petsPane()}</div>
      <p class="hm-note" id="home-note">${esc(note)}</p>
      <div class="sticky-foot"><button class="btn" id="home-done">${esc(o.doneLabel ?? 'Back to the post office ▸')}</button></div>
    </div>`;
    room?.setPlaced(h.placed);
    fitRoom();
    room?.setSpots(tab === 'room', tab === 'room' ? picking : null);
    for (const [t] of tabs) on(root, `#tab-${t}`, () => { tab = t; picking = null; note = ''; render(); });
    on(root, '#home-done', () => o.onClose());
    if (tab === 'room') {
      for (const s of SLOTS) on(root, `#slot-${s.id}`, () => { picking = picking === s.id ? null : s.id; render(); });
      for (const f of FURNITURE) on(root, `#put-${f.id}`, () => { const a = place(h, picking!, f.id); picking = null; done(a); });
      on(root, '#put-none', () => { clear(h, picking!); picking = null; done({ ok: true, note: 'Taken down.' }); });
    }
    // M28: after a craft, with nothing pinned, the bench suggests the next piece you cannot afford yet.
    const suggest = (a: Action): Action => {
      if (!a.ok || h.pinned || titleMode) return a;
      const nextUp = FURNITURE.find((f) => !h.owned[f.id] && !canPay(h, f.cost));
      return nextUp ? { ok: true, note: `${a.note} Next? Press 📌 on the ${nextUp.name.toLowerCase()} to gather for it tomorrow.` } : a;
    };
    for (const f of FURNITURE) on(root, `#craft-${f.id}`, () => { const a = craft(h, f.id, titleMode); if (a.ok && h.pinned === f.id) h.pinned = ''; done(suggest(a)); });
    for (const id of [...FURNITURE.map((f) => f.id), ...KITCHEN.map((k) => k.id)]) on(root, `#pin-${id}`, () => { h.pinned = h.pinned === id ? '' : id; done({ ok: true, note: h.pinned ? '📌 Pinned: tomorrow the HUD shows what it still needs.' : 'Unpinned.' }); });
    for (const k of KITCHEN) on(root, `#cook-${k.id}`, () => { const a = cook(h, k.id, o.snacks, POCKETS); if (a.ok && h.pinned === k.id) h.pinned = ''; done(a); });
    if (tab === 'pets') {
      stages.forEach((st, slot) => { if (st.stage) root.querySelector(`#pet-stage-${slot}`)?.prepend(st.canvas); });
      const doCare = (k: string, slot: number, id: string) => {
        const a = care(h, k, id, o.courier, o.pets);
        if (a.ok) caredAny = true;
        done(a);
        if (a.ok) { stages[slot]?.stage?.react(id as 'feed' | 'brush' | 'play'); room?.react(slot, id as 'feed' | 'brush' | 'play'); emote(slot, id); }
      };
      o.pets.forEach((k, slot) => {
        for (const c of CARE) on(root, `#care-${slot}-${c.id}`, () => doCare(k, slot, c.id));
        on(root, `#cuddle-${slot}`, () => { const c = CARE.find((x) => !caredTonight(h, k, x.id)); if (c) doCare(k, slot, c.id); });
        // M28: give the thing it wished for (from the bag; no evening point).
        on(root, `#give-${slot}`, () => {
          const a = give(h, k, o.pets, o.courier);
          if (a.ok) caredAny = true;
          done(a);
          if (a.ok) { stages[slot]?.stage?.react('play'); room?.react(slot, 'play'); emote(slot, 'play'); }
        });
      });
    }
  };
  render();
  return { close: () => {
    for (const st of stages) st.stage?.dispose();
    cancelAnimationFrame(padRaf);
    window.removeEventListener('resize', fitRoom);
    room?.dispose();
    if (openRoom === room) openRoom = null;
    leave(root);
  } };
}
