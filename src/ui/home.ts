/**
 * The evening at home (prototype): a short, optional ritual between the shop and tomorrow. Everything you gathered
 * today (route finds, thank-you gifts) goes in the bag; a few evening points let you cook a Snack, craft furniture
 * for the room, or look after a pet. Skipping costs nothing and nothing here ever decays.
 */
import { keepFocus, leave } from './feel';
import { getPetDef, type PetKind } from '../sim/content';
import {
  bagCount, beginEvening, bondOf, canPay, care, CARE, clear, cook, craft, FURNITURE, getFurniture, getMaterial, HOME, KITCHEN, MATERIALS, piecesPlaced, place, pointsFor, SLOTS, spare,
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
}
type Tab = 'room' | 'bench' | 'kitchen' | 'pets';

export function showHome(o: HomeOptions): { close: () => void } {
  const root = document.createElement('div');
  root.id = 'home';
  root.className = 'ui screen full';
  document.body.appendChild(root);
  const h = o.home;
  beginEvening(h, o.evening);
  let tab: Tab = 'room';
  let picking: string | null = null;
  let note = '';
  let caredTonight = false;
  const done = (a: Action) => { note = a.note; o.onChange(); render(); };
  // One live pet per card, kept across redraws (each redraw puts the same canvas back).
  const stages = o.pets.map((kind, slot) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'hm-pet-canvas';
    canvas.id = `pet-live-${slot}`;
    let stage: PetStageUi | null = null;
    try { stage = petStageFactory?.(canvas, kind as PetKind, o.courier, slot) ?? null; } catch { stage = null; }
    return { kind, canvas, stage };
  });
  const emote = (slot: number, care: string) => {
    const box = root.querySelector<HTMLElement>(`#pet-stage-${slot}`);
    if (!box) return;
    for (const [i, e] of (EMOTE[care] ?? ['♥']).entries()) {
      const el = document.createElement('span');
      el.className = 'hm-emote';
      el.textContent = e;
      el.style.left = `${42 + i * 14}%`;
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
  const pieces = piecesPlaced(h);
  const nextAt = HOME.points.perPieces.find((n) => pieces < n);

  const roomPane = () => {
    const sl = picking ? SLOTS.find((x) => x.id === picking)! : null;
    const options = sl ? FURNITURE.filter((f) => f.kind === sl.kind && (spare(h, f.id) > 0 || h.placed[sl.id] === f.id)) : [];
    return `<div class="hm-room">
      <div class="hm-wall">${['wall1', 'shelf1', 'shelf2', 'wall2'].map(slotHtml).join('')}</div>
      <div class="hm-floor">${['floor1', 'floor2', 'floor3', 'floor4'].map(slotHtml).join('')}</div>
    </div>
    <p class="muted hm-cozy">${pieces} piece${pieces === 1 ? '' : 's'} in the room${nextAt ? ` · a cosier home gives you an extra evening point at ${nextAt}` : ' · as cosy as it gets'}.</p>
    ${sl ? `<div class="hm-pick"><b>${esc(sl.label)}</b> ${options.length ? options.map((f) => `<button class="btn tiny" id="put-${f.id}">${f.icon} ${esc(f.name)}${spare(h, f.id) > 0 ? ` ×${spare(h, f.id)}` : ''}</button>`).join(' ') : '<span class="muted">Nothing to put here yet: craft something at the workbench.</span>'}
      ${h.placed[sl.id] ? '<button class="btn tiny" id="put-none">Take it down</button>' : ''}</div>` : '<p class="muted">Click a spot to arrange the room (free, any time).</p>'}`;
  };
  const benchPane = () => `<div class="hm-grid">${FURNITURE.map((f) => {
    const ok = canPay(h, f.cost) && h.points > 0;
    return `<div class="hm-card"><div class="hm-big">${f.icon}</div><b>${esc(f.name)}</b><div class="muted">${esc(f.blurb)}</div><div>${costLine(f.cost, h)}</div><div class="muted">${(h.owned[f.id] ?? 0) ? `You have ${h.owned[f.id]}` : f.kind}</div>
      <button class="btn tiny" id="craft-${f.id}" ${ok ? '' : 'disabled'}>Make · 1 🌙</button></div>`;
  }).join('')}</div>`;
  const kitchenPane = () => `<div class="hm-grid">${KITCHEN.map((k) => {
    const full = o.snacks.length >= POCKETS;
    const ok = canPay(h, k.cost) && h.points > 0 && !full;
    return `<div class="hm-card"><div class="hm-big">${k.icon}</div><b>${esc(k.name)}</b><div class="muted">${esc(k.blurb)}</div><div>${costLine(k.cost, h)}</div>
      <button class="btn tiny" id="cook-${k.id}" ${ok ? '' : 'disabled'}>${full ? 'Pockets full' : 'Cook · 1 🌙'}</button></div>`;
  }).join('')}</div><p class="muted">Pockets: ${o.snacks.length} / ${POCKETS}. Gifts from the people you deliver to, and things you find, become tomorrow's snacks.</p>`;
  const petsPane = () => !o.pets.length
    ? '<p class="muted hm-nopet">No pet walks with you this round. Buy one in the post office shop and it will be waiting here tonight.</p>'
    : `<div class="hm-pets">${o.pets.map((k, slot) => {
      const d = getPetDef(k as PetKind);
      const pts = h.bonds[k] ?? 0, lv = bondOf(h, k);
      const bonus = (HOME.bond.courierBonus as Record<string, number>)[o.courier];
      const full = pts >= HOME.bond.maxLevel * HOME.bond.perLevel;
      return `<div class="hm-card pet"><div class="hm-pet-stage" id="pet-stage-${slot}">${stages[slot]?.stage ? '' : `<div class="hm-big">🐾</div>`}</div><b>${esc(d.name)}</b><div class="hm-bond">${'♥'.repeat(lv)}${'♡'.repeat(HOME.bond.maxLevel - lv)}</div>
        <div class="muted">${lv ? `Walks ${Math.round(lv * HOME.bond.speedPerLevel * 100)}% faster.` : 'A first bond is three cares away.'}${bonus ? ' Wilma bonds twice as fast.' : ''}</div>
        <div class="hm-bar"><i style="width:${Math.min(100, (pts / (HOME.bond.maxLevel * HOME.bond.perLevel)) * 100)}%"></i></div>
        <div>${full ? '<span class="muted">The best of friends.</span>' : CARE.map((c) => `<button class="btn tiny" id="care-${slot}-${c.id}" title="${esc(c.blurb)}" ${h.points > 0 ? '' : 'disabled'}>${c.icon} ${c.name}</button>`).join(' ')}</div></div>`;
    }).join('')}</div>`;

  const render = () => {
    const bag = MATERIALS.filter((m) => h.mats[m.id]).map((m) => `<span class="chip" title="${esc(m.name)}">${m.icon} ${h.mats[m.id]}</span>`).join('') || '<span class="muted">Nothing gathered yet: keep an eye out for shiny things on your route, and tip-top deliveries sometimes earn a gift.</span>';
    // A pet waiting for a cuddle (pets with you, points left, a bond still to grow) puts a dot on its tab: play testers forgot them.
    const petWaits = !caredTonight && h.points > 0 && o.pets.some((k) => (h.bonds[k] ?? 0) < HOME.bond.maxLevel * HOME.bond.perLevel);
    const tabs: [Tab, string][] = [['room', '🏠 Room'], ['bench', '🔨 Workbench'], ['kitchen', '🍳 Kitchen'], ['pets', `🐾 Pets${petWaits ? ' <i class="hm-dot" title="Your pet would love some attention"></i>' : ''}`]];
    root.innerHTML = `<div class="card wide home-card">
      <div class="shop-head"><h2>Home</h2><div class="shop-pills"><span class="pill" id="home-points" title="Evening points: cooking, making and pet care cost one each">🌙 ${'●'.repeat(h.points)}${'○'.repeat(Math.max(0, pointsFor(h) - h.points))}</span><span class="pill muted">${bagCount(h)} in the bag</span></div></div>
      <div class="hm-bag" id="home-bag">${bag}</div>
      <div class="shop-tabs hm-tabs" role="tablist" data-pad-tabs>${tabs.map(([t, l]) => `<button class="btn small${tab === t ? ' on' : ''}" id="tab-${t}" role="tab" aria-selected="${tab === t}">${l}</button>`).join('')}</div>
      <div class="hm-pane">${tab === 'room' ? roomPane() : tab === 'bench' ? benchPane() : tab === 'kitchen' ? kitchenPane() : petsPane()}</div>
      <p class="hm-note" id="home-note">${esc(note)}</p>
      <div class="sticky-foot"><button class="btn" id="home-done">Back to the post office ▸</button></div>
    </div>`;
    for (const [t] of tabs) on(root, `#tab-${t}`, () => { tab = t; picking = null; note = ''; render(); });
    on(root, '#home-done', () => o.onClose());
    if (tab === 'room') {
      for (const s of SLOTS) on(root, `#slot-${s.id}`, () => { picking = picking === s.id ? null : s.id; render(); });
      for (const f of FURNITURE) on(root, `#put-${f.id}`, () => { const a = place(h, picking!, f.id); picking = null; done(a); });
      on(root, '#put-none', () => { clear(h, picking!); picking = null; done({ ok: true, note: 'Taken down.' }); });
    }
    for (const f of FURNITURE) on(root, `#craft-${f.id}`, () => done(craft(h, f.id)));
    for (const k of KITCHEN) on(root, `#cook-${k.id}`, () => done(cook(h, k.id, o.snacks, POCKETS)));
    if (tab === 'pets') {
      stages.forEach((st, slot) => { if (st.stage) root.querySelector(`#pet-stage-${slot}`)?.prepend(st.canvas); });
      o.pets.forEach((k, slot) => { for (const c of CARE) on(root, `#care-${slot}-${c.id}`, () => {
        const a = care(h, k, c.id, o.courier);
        if (a.ok) caredTonight = true;
        done(a);
        if (a.ok) { stages[slot]?.stage?.react(c.id as 'feed' | 'brush' | 'play'); emote(slot, c.id); }
      }); });
    }
  };
  render();
  return { close: () => { for (const st of stages) st.stage?.dispose(); leave(root); } };
}
