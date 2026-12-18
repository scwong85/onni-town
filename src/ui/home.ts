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

export interface HomeOptions {
  home: HomeState;
  /** Identifies tonight (a new one refills the evening points). */
  evening: string;
  courier: string;
  /** Snacks in the pockets (cooking adds to it). */
  snacks: string[];
  /** Pet kinds you own. */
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
  const done = (a: Action) => { note = a.note; o.onChange(); render(); };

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
    ? '<p class="muted">You have no pet yet. A pet from the post office shop will keep you company, and its bond grows here.</p>'
    : `<div class="hm-pets">${o.pets.map((k) => {
      const d = getPetDef(k as PetKind);
      const pts = h.bonds[k] ?? 0, lv = bondOf(h, k);
      const bonus = (HOME.bond.courierBonus as Record<string, number>)[o.courier];
      return `<div class="hm-card pet"><b>${esc(d.name)}</b><div class="hm-bond">${'♥'.repeat(lv)}${'♡'.repeat(HOME.bond.maxLevel - lv)}</div>
        <div class="muted">${lv ? `Walks ${Math.round(lv * HOME.bond.speedPerLevel * 100)}% faster.` : 'A first bond is three cares away.'}${bonus ? ' Wilma bonds twice as fast.' : ''}</div>
        <div class="hm-bar"><i style="width:${Math.min(100, (pts / (HOME.bond.maxLevel * HOME.bond.perLevel)) * 100)}%"></i></div>
        <div>${CARE.map((c) => `<button class="btn tiny" id="care-${k}-${c.id}" title="${esc(c.blurb)}" ${h.points > 0 && pts < HOME.bond.maxLevel * HOME.bond.perLevel ? '' : 'disabled'}>${c.icon} ${c.name}</button>`).join(' ')}</div></div>`;
    }).join('')}</div>`;

  const render = () => {
    const bag = MATERIALS.filter((m) => h.mats[m.id]).map((m) => `<span class="chip" title="${esc(m.name)}">${m.icon} ${h.mats[m.id]}</span>`).join('') || '<span class="muted">Nothing gathered yet: keep an eye out for shiny things on your route, and tip-top deliveries sometimes earn a gift.</span>';
    const tabs: [Tab, string][] = [['room', '🏠 Room'], ['bench', '🔨 Workbench'], ['kitchen', '🍳 Kitchen'], ['pets', '🐾 Pets']];
    root.innerHTML = `<div class="card wide home-card">
      <div class="shop-head"><h2>Home</h2><div class="shop-pills"><span class="pill" id="home-points" title="Evening points: cooking, making and pet care cost one each">🌙 ${'●'.repeat(h.points)}${'○'.repeat(Math.max(0, pointsFor(h) - h.points))}</span><span class="pill muted">${bagCount(h)} in the bag</span></div></div>
      <div class="hm-bag" id="home-bag">${bag}</div>
      <div class="shop-tabs hm-tabs" role="tablist">${tabs.map(([t, l]) => `<button class="btn small${tab === t ? ' on' : ''}" id="tab-${t}" role="tab" aria-selected="${tab === t}">${l}</button>`).join('')}</div>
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
    for (const k of o.pets) for (const c of CARE) on(root, `#care-${k}-${c.id}`, () => done(care(h, k, c.id, o.courier)));
  };
  render();
  return { close: () => leave(root) };
}
