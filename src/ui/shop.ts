import { animalDef } from '../sim/animals';
import { lookOf } from '../save/save';
import type { Look } from '../sim/content';
import { buyCosmetic, buyGear, equipCosmetic, owns, petsAllowed, togglePet, RANK_NAMES, type PlayerSave } from '../save/save';
import { icon, type IconName } from './icons';
import { bindingLabel } from '../input/keymap';
import { bindTryOn, liveStage } from './wardrobe';
import { COSMETIC_SLOTS, cosmeticDefs, gearDefs, isEarned, petDefs, shopDefs, type CosmeticSlot, type ShopId } from '../sim/content';

const SLOT_NAMES: Record<CosmeticSlot, string> = { outfit: 'Coats', hat: 'Hats', satchel: 'Satchels', umbrella: 'Umbrellas', sled: 'Kick-sled paint' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Region shops that sell gear of their own (R2 and R3), by the `shop` each gear item names. */
const REGION_GEAR: readonly ShopId[] = ['boathouse', 'lantern_shop'];

/** A shelf icon for a gear item (the same line art the run shop uses). */
const gearIcon = (g: { effects: readonly { stat: string }[] }): IconName => {
  const st = g.effects[0]?.stat ?? '';
  return /petSpeed|pet/i.test(st) ? 'paw' : /walk|dash|jump|glide|stride/i.test(st) ? 'dash' : /satchel|bag|slot/i.test(st) ? 'satchel' : /cold|warm|hot|drift/i.test(st) ? 'sun' : /heavy|weight|throw/i.test(st) ? 'weight' : 'satchel';
};

/**
 * The items of one shop (F2: the same look as the run shop and the wardrobe): clothes as the wardrobe's slot rows of
 * tiles (the courier turns on the stage as you point), gear and pets as shelf cards with their icons. Buttons carry
 * `data-act="buy:<id>"` and so on.
 */
export function shopRows(shop: ShopId, save: PlayerSave): string {
  const sells = (d: { shop?: ShopId }, home: ShopId) => (d.shop ?? home) === shop;
  const card = (id: string, art: string, kind: string, name: string, blurb: string, btn: string) =>
    `<div class="stamp buyable item-card" id="shop-card-${esc(id)}"><div class="art icon-art">${art}</div><div class="kind muted">${esc(kind)}</div><div class="n">${esc(name)}</div><div class="muted">${esc(blurb)}</div>${btn}</div>`;
  const price = (cost: number, id: string, extra = '') =>
    `<button class="btn tiny price-tag" data-act="buy:${id}" ${save.coins < cost || extra ? 'disabled' : ''}>${extra || `${cost}&nbsp;🪙`}</button>`;
  const gearCards = (defs: typeof gearDefs) => `<div class="shelf-row"><div class="stamps shop-items">${defs.map((g) => {
    const owned = save.gear.includes(g.id);
    const locked = save.rank < g.rank;
    const btn = owned ? '<button class="btn tiny on" disabled>Owned</button>' : price(g.cost, g.id, locked ? `from ${RANK_NAMES[g.rank]}` : '');
    return card(g.id, icon(gearIcon(g), 48), 'Gear', g.name, g.blurb, btn);
  }).join('')}</div></div>`;
  if (shop === 'outfitter' || shop === 'chandlery') {
    const rows = COSMETIC_SLOTS.map((slot) => {
      const tiles = cosmeticDefs.filter((c) => c.slot === slot && !isEarned(c) && sells(c, 'outfitter')).map((c) => {
        const owned = owns(save, c.id);
        const worn = save.cosmetics.equipped[slot] === c.id;
        const sw = `<span class="wr-sw">${c.colors.map((h) => `<i style="background:${h}"></i>`).join('')}</span>`;
        if (owned) return `<button class="wr-tile${worn ? ' on' : ''}" id="wear-${c.id}" data-nav data-act="wear:${c.id}" aria-pressed="${worn}">${sw}<b>${esc(c.name)}</b><span class="wr-state">${worn ? '✓ Wearing' : 'Wear'}</span></button>`;
        const dear = save.coins < c.cost;
        return `<button class="wr-tile sale${dear ? ' dear' : ''}" id="buy-${c.id}" data-nav data-act="buy:${c.id}" ${dear ? 'disabled' : ''}>${sw}<b>${esc(c.name)}</b><span class="wr-state">${dear ? `Too dear · ${c.cost} 🪙` : `Buy and wear · ${c.cost} 🪙`}</span></button>`;
      }).join('');
      return tiles ? `<div class="wr-row"><h4>${SLOT_NAMES[slot]}</h4><div class="wr-tiles">${tiles}</div></div>` : '';
    }).join('');
    // The chandlery (M15) also has sea gear.
    return (shop === 'chandlery' ? `<div class="wr-row"><h4>Sea gear</h4>${gearCards(gearDefs.filter((g) => sells(g, 'supply')))}</div>` : '') + `<div class="wr-stage shop-stage"><div class="wr-who"><span id="shop-live-slot"></span><div><b>Your look</b><small class="muted" id="shop-trying">Point at clothes to try them on.</small></div></div></div>${rows}`;
  }
  if (REGION_GEAR.includes(shop)) return gearCards(gearDefs.filter((g) => g.shop === shop));
  if (shop === 'supply') return gearCards(gearDefs.filter((g) => sells(g, 'supply')));
  const room = petsAllowed(save);
  const head = save.pets.owned.length ? `<p class="muted">Pets along: ${save.pets.along.length} of ${room}${room < 4 ? ' (one more with a pet harness; Wilma brings four)' : ''}.</p>` : '';
  return head + `<div class="shelf-row"><div class="stamps shop-items">${petDefs.map((d) => {
    const owned = save.pets.owned.includes(d.id);
    const along = save.pets.along.includes(d.id);
    // M38: animals are met in the town, not bought. Their coats are changed in the wardrobe.
    const btn = owned ? `<button class="btn tiny${along ? ' on' : ''}" data-act="pet:${d.id}">${along ? '✓ Comes along' : 'Bring along'}</button>` : '<span class="muted">Not met yet</span>';
    return card(d.id, icon('paw', 48), 'Animal', d.name, owned ? d.blurb : animalDef(d.id)?.hint ?? d.blurb, btn);
  }).join('')}</div></div>`;
}

/** Apply a shop button's action to the save (null: nothing changed). */
export function shopAction(shop: ShopId, save: PlayerSave, act: string): PlayerSave | null {
  const [verb, id = ''] = act.split(':');
  if (verb === 'wear') return equipCosmetic(save, id);
  if (verb === 'pet') return togglePet(save, id);
  if (verb !== 'buy') return null;
  if (shop === 'chandlery') return gearDefs.some((g) => g.id === id) ? buyGear(save, id) : buyCosmetic(save, id);
  return shop === 'outfitter' ? buyCosmetic(save, id) : shop === 'supply' || REGION_GEAR.includes(shop) ? buyGear(save, id) : null;
}

/**
 * A walk-in shop (M13): a full-screen panel while the courier stands at the counter (the day waits);
 * walking away, G / B or Esc closes it. Buying changes the save through `onChange`.
 */
export class ShopPanel {
  private root = document.createElement('div');
  private open: ShopId | null = null;
  private save: PlayerSave | null = null;
  private note = '';
  /** The courier on the stage in the clothing shops (made on opening, kept across purchases, disposed on closing). */
  private ls: ReturnType<typeof liveStage> = null;

  constructor(private onChange: (s: PlayerSave) => void) {
    this.root.id = 'shop';
    this.root.className = 'ui';
    document.body.appendChild(this.root);
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
      if (b && this.open && this.save) {
        const next = shopAction(this.open, this.save, b.dataset.act!);
        if (next) {
          this.note = b.dataset.act!.startsWith('buy:') ? this.boughtNote(b.dataset.act!.slice(4)) : '';
          this.save = next; this.onChange(next); this.render();
        }
      }
      if ((e.target as HTMLElement).closest('[data-close]')) this.close();
    });
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.open) this.close(); });
  }

  get isOpen(): ShopId | null { return this.open; }

  show(shop: ShopId, save: PlayerSave): void {
    this.ls?.stage.dispose(); this.ls = null;
    this.open = shop; this.save = save; this.note = '';
    if (shop === 'outfitter' || shop === 'chandlery') this.ls = liveStage();
    this.render();
    this.root.style.display = 'flex';
  }

  /** The save changed elsewhere (a delivery, the evening). */
  setSave(save: PlayerSave): void { this.save = save; if (this.open) this.render(); }

  close(): void { this.open = null; this.root.style.display = 'none'; this.ls?.stage.dispose(); this.ls = null; }

  private boughtNote(id: string): string {
    if (this.open === 'pets') return `Welcome home, ${petDefs.find((p) => p.id === id)?.name ?? id}! They come along at once.`;
    if (this.open === 'supply' || REGION_GEAR.includes(this.open!) || (this.open === 'chandlery' && gearDefs.some((g) => g.id === id))) return `${gearDefs.find((g) => g.id === id)?.name ?? id}: yours for good, and it works right away.`;
    return 'Wearing it now.';
  }

  private render(): void {
    if (!this.open || !this.save) return;
    const sh = shopDefs.find((s) => s.id === this.open)!;
    // UX: the whole screen (the day waits while you shop): the header and Close stay put, the shelves scroll.
    const top = this.root.querySelector('.shop')?.scrollTop ?? 0;
    this.root.innerHTML = `<div class="shop-sheet"><div class="head"><b>${sh.icon} ${esc(sh.name)}</b><span class="purse">🪙 <b id="shop-coins">${this.save.coins}</b></span></div>
      <p class="muted">${esc(sh.blurb)} Your tips are in your purse as soon as you earn them.</p>
      <div class="shop">${shopRows(this.open, this.save)}</div>
      <div class="shop-foot">${this.note ? `<p class="good" id="shop-note">${esc(this.note)}</p>` : ''}
      <button class="btn small" data-close="1">Close (${[bindingLabel('drop'), 'Esc'].filter(Boolean).join(' / ')})</button></div></div>`;
    const list = this.root.querySelector<HTMLElement>('.shop');
    if (list) list.scrollTop = top;
    const slot = this.root.querySelector('#shop-live-slot');
    if (slot && this.ls && list) {
      const ls = this.ls, save = this.save;
      slot.replaceWith(ls.canvas);
      const who = this.root.querySelector('.wr-who');
      const dress = (look: Look | null, label: string) => {
        ls.stage.setLook(undefined, look ?? lookOf(save));
        who?.classList.toggle('trying', !!look);
        const note = this.root.querySelector('#shop-trying');
        if (note) note.innerHTML = look ? `Trying on <b>${esc(label)}</b>` : 'Point at clothes to try them on.';
      };
      dress(null, '');
      bindTryOn(list, save, undefined, dress);
    }
  }
}
