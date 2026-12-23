/**
 * UX PR 5: one wardrobe view for the title (clothes only, per courier, bought with post stamps) and for the
 * free-play evening (Clothes, Pets and Gear tabs; buying happens at the shops in town). UI only: it changes the
 * save through save.ts and hands it back.
 */
import { animalDef } from '../sim/animals';
import { COSMETIC_SLOTS, cosmeticDefs, gearDefs, isEarned, petDefs, type CosmeticDef, type CosmeticSlot, type Look } from '../sim/content';
import { courierTheme, festivalDefs } from '../sim/round';
import { getCommission } from '../sim/commissions';
import {
  buyCosmeticWithPostStamps, clearSlot, equipCosmetic, outfitOf, owns, petsAllowed, postStampCost, setPetCoat, togglePet, tryOnLook, type PlayerSave,
} from '../save/save';
import { keepFocus } from './feel';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const SLOT_NAMES: Record<CosmeticSlot, string> = { outfit: 'Coat', hat: 'Hat', satchel: 'Satchel', umbrella: 'Umbrella', sled: 'Kick-sled' };
const swatches = (colors: readonly string[]) => `<span class="wr-sw">${colors.map((h) => `<i style="background:${h}"></i>`).join('')}</span>`;

export type WardrobeTab = 'clothes' | 'pets' | 'gear';
export interface WardrobeOpts {
  /** 'title': every cosmetic, bought with post stamps; 'evening': only what is owned. */
  mode: 'title' | 'evening';
  /** Whose outfit (title: a round courier); none: the shared outfit. */
  courier?: string;
}

/** The five slots the courier wears, as a strip. */
function wearingStrip(save: PlayerSave, courier?: string): string {
  const slots = outfitOf(save, courier);
  return `<div class="wr-wearing" id="wr-wearing">${COSMETIC_SLOTS.map((slot) => {
    const c = cosmeticDefs.find((d) => d.id === slots[slot]);
    return `<span class="wr-slot${c ? ' on' : ''}"><small>${SLOT_NAMES[slot]}</small>${c ? `${swatches(c.colors)} ${esc(c.name)}` : '<span class="muted">own look</span>'}</span>`;
  }).join('')}</div>`;
}

/** The clothes tiles, slot by slot; the courier's own look is a free first tile in each. */
export function clothesHtml(save: PlayerSave, o: WardrobeOpts): string {
  const worn = outfitOf(save, o.courier);
  const own = o.courier ? `${esc(courierTheme(o.courier).name)}'s own` : 'Own look';
  const rows = COSMETIC_SLOTS.map((slot) => {
    // M24: milestone pieces show once earned; in the title wardrobe, this courier's own unearned ones show locked.
    const shown = (c: CosmeticDef) => owns(save, c.id) || (o.mode === 'title' && (!c.milestone || c.milestone.courier === o.courier));
    const defs = cosmeticDefs.filter((c) => c.slot === slot && shown(c));
    const tiles = defs.map((c) => {
      const owned = owns(save, c.id);
      const on = worn[slot] === c.id;
      if (!owned && c.milestone) return `<button class="wr-tile locked" id="ms-${c.id}" data-nav disabled title="Earned, not bought">${swatches(c.colors)}<b>${esc(c.name)}</b><span class="wr-state">🔒 Reach A${c.milestone.level} with ${esc(courierTheme(c.milestone.courier).name)}</span></button>`;
      if (!owned && c.commission) return `<button class="wr-tile locked" id="ms-${c.id}" data-nav disabled title="Earned, not bought">${swatches(c.colors)}<b>${esc(c.name)}</b><span class="wr-state">🔒 Commission: ${esc(getCommission(c.commission)?.name ?? c.commission)}</span></button>`;
      if (!owned && c.festival) return `<button class="wr-tile locked" id="ms-${c.id}" data-nav disabled title="Earned, not bought">${swatches(c.colors)}<b>${esc(c.name)}</b><span class="wr-state">🔒 Win the ${esc(festivalDefs.find((f) => f.id === c.festival)?.name ?? 'Festival')}</span></button>`;
      if (owned) return `<button class="wr-tile${on ? ' on' : ''}" id="wear-${c.id}" data-nav aria-pressed="${on}">${swatches(c.colors)}<b>${esc(c.name)}</b><span class="wr-state">${on ? '✓ Wearing' : 'Wear'}</span></button>`;
      const price = postStampCost(c.id), dear = save.meta.postStamps < price;
      return `<button class="wr-tile sale${dear ? ' dear' : ''}" id="buy-${c.id}" data-nav ${dear ? 'disabled' : ''}>${swatches(c.colors)}<b>${esc(c.name)}</b><span class="wr-state">${dear ? `Too dear · ${price} ✉` : `Buy and wear · ${price} ✉`}</span></button>`;
    }).join('');
    const bare = !worn[slot];
    return `<div class="wr-row"><h4>${SLOT_NAMES[slot]}</h4><div class="wr-tiles">
      <button class="wr-tile own${bare ? ' on' : ''}" id="own-${slot}" data-nav aria-pressed="${bare}"><span class="wr-sw"><i class="own-sw"></i></span><b>${own}</b><span class="wr-state">${bare ? '✓ Wearing' : 'Wear'}</span></button>${tiles}</div></div>`;
  }).join('');
  return `${wearingStrip(save, o.courier)}${rows}`;
}

/** Pets: who comes along (within the limit), each with its coats; the ones not adopted, dimmed. */
export function petsHtml(save: PlayerSave): string {
  const tiles = petDefs.map((d) => {
    const owned = save.pets.owned.includes(d.id);
    if (!owned) return `<div class="wr-pet dim"><b>${esc(d.name)}</b><span class="muted">Not met yet · ${esc(animalDef(d.id)?.hint ?? '')}</span></div>`;
    const along = save.pets.along.includes(d.id);
    const variants = d.variants ?? [];
    const chosen = save.pets.coats[d.id];
    const coats = variants.map((v, i) => `<button class="wr-coat${chosen === v.name ? ' on' : ''}" id="coat-${d.id}-${i}" data-nav title="${esc(v.name)}" aria-pressed="${chosen === v.name}">${swatches(Object.values(v.colors).slice(0, 3))}<small>${esc(v.name)}</small></button>`).join('');
    return `<div class="wr-pet${along ? ' on' : ''}"><div class="wr-pet-head"><b>${esc(d.name)}</b><button class="btn tiny${along ? ' on' : ''}" id="pet-${d.id}" data-nav>${along ? '✓ Comes along' : 'Bring along'}</button></div>
      ${variants.length ? `<div class="wr-coats">${coats}</div>${chosen ? '' : '<p class="muted nr-small">No coat chosen: one is picked for you.</p>'}` : ''}</div>`;
  }).join('');
  return `<p class="muted">Pets along: <b id="wr-along">${save.pets.along.length} of ${petsAllowed(save)}</b></p><div class="wr-pets">${tiles}</div>`;
}

/** Gear: what you own works for good; the rest is at the courier supply. */
export function gearHtml(save: PlayerSave): string {
  return `<div class="wr-pets">${gearDefs.map((g) => {
    const owned = save.gear.includes(g.id);
    return `<div class="wr-pet${owned ? ' on' : ' dim'}"><b>${esc(g.name)}</b><span class="muted">${esc(g.blurb)}</span><span class="nr-small">${owned ? '✓ Yours, always on' : `At the courier supply · ${g.cost} Coins${g.rank > 1 ? ` · rank ${g.rank}` : ''}`}</span></div>`;
  }).join('')}</div>`;
}

const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Wire the buttons the html above drew. `apply` stores a changed save and redraws. */
export function bindWardrobe(root: HTMLElement, save: PlayerSave, o: WardrobeOpts, apply: (s: PlayerSave | null) => void): void {
  const on = (sel: string, f: () => void) => root.querySelector(sel)?.addEventListener('click', keepFocus(f));
  for (const c of cosmeticDefs) {
    on(`#wear-${c.id}`, () => apply(equipCosmetic(save, c.id, o.courier)));
    on(`#buy-${c.id}`, () => {
      // On a touch screen there's no hover: the first tap tries it on, the second buys it.
      const btn = root.querySelector<HTMLElement>(`#buy-${c.id}`);
      if (coarse() && btn && root.dataset.armed !== c.id) {
        root.querySelector(`#buy-${root.dataset.armed}`)?.classList.remove('armed');
        root.dataset.armed = c.id;
        btn.classList.add('armed');
        const st = btn.querySelector('.wr-state');
        if (st) st.textContent = `Tap again to buy · ${postStampCost(c.id)} ✉`;
        btn.dispatchEvent(new Event('padfocus'));
        return;
      }
      delete root.dataset.armed;
      apply(buyCosmeticWithPostStamps(save, c.id, o.courier));
    });
  }
  for (const slot of COSMETIC_SLOTS) on(`#own-${slot}`, () => apply(clearSlot(save, slot, o.courier)));
  for (const d of petDefs) {
    on(`#pet-${d.id}`, () => apply(togglePet(save, d.id)));
    (d.variants ?? []).forEach((v, i) => on(`#coat-${d.id}-${i}`, () => apply(setPetCoat(save, d.id, v.name))));
  }
}

/**
 * Try-on: hovering or focusing (mouse, Tab or the pad highlight) a clothes tile shows the courier wearing it,
 * owned or not; leaving the tile shows what they wear again. `show(null)` means "as worn".
 */
/** UX: a live 3D courier on a canvas (render/turntable.ts), set by main.ts once the renderer is up. */
export interface Stage { setLook(courier: string | undefined, look: Look): void; dispose(): void }
/** `lively`: the courier select's stage, where the courier potters about on a loop instead of turning. */
export interface StageOptions { lively?: boolean }
let stageFactory: ((canvas: HTMLCanvasElement, o: StageOptions) => Stage) | null = null;
export function setStage(f: ((canvas: HTMLCanvasElement, o: StageOptions) => Stage) | null): void { stageFactory = f; }
/**
 * A canvas with a live courier on it for one visit (dispose the stage on close); null without a renderer or WebGL.
 * The wardrobe's turns (drag to turn it); the courier select's (`lively`, id `nr-live`) walks, hops and looks round.
 */
export function liveStage(o: StageOptions = {}): { canvas: HTMLCanvasElement; stage: Stage } | null {
  if (!stageFactory) return null;
  const canvas = document.createElement('canvas');
  canvas.id = o.lively ? 'nr-live' : 'wr-live';
  canvas.className = o.lively ? 'nr-live' : 'wr-live';
  canvas.setAttribute('aria-label', o.lively ? 'The courier, standing about.' : 'The courier, turning. Drag to turn them.');
  try { return { canvas, stage: stageFactory(canvas, o) }; } catch (err) { console.warn('wardrobe stage', err); return null; }
}

export function bindTryOn(root: HTMLElement, save: PlayerSave, courier: string | undefined, show: (look: Look | null, label: string) => void): void {
  const hook = (el: Element | null, look: () => Look, label: string) => {
    if (!el) return;
    const enter = () => show(look(), label);
    const leave = () => show(null, '');
    el.addEventListener('mouseenter', enter);
    el.addEventListener('focus', enter);
    el.addEventListener('padfocus', enter);
    el.addEventListener('mouseleave', leave);
    el.addEventListener('blur', leave);
  };
  const own = courier ? `${courierTheme(courier).name}'s own` : 'Own look';
  for (const c of cosmeticDefs) {
    const el = root.querySelector(`#wear-${c.id}`) ?? root.querySelector(`#buy-${c.id}`);
    hook(el, () => tryOnLook(save, courier, c.slot, c.id), `${SLOT_NAMES[c.slot]}: ${c.name}`);
  }
  for (const slot of COSMETIC_SLOTS) hook(root.querySelector(`#own-${slot}`), () => tryOnLook(save, courier, slot, null), `${SLOT_NAMES[slot]}: ${own}`);
}
