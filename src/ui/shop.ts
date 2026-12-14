import { adoptPet, buyCosmetic, buyGear, equipCosmetic, owns, petsAllowed, togglePet, RANK_NAMES, type PlayerSave } from '../save/save';
import { COSMETIC_SLOTS, cosmeticDefs, gearDefs, isEarned, petDefs, shopDefs, type CosmeticSlot, type ShopId } from '../sim/content';

const SLOT_NAMES: Record<CosmeticSlot, string> = { outfit: 'Coats', hat: 'Hats', satchel: 'Satchels', umbrella: 'Umbrellas', sled: 'Kick-sled paint' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Region shops that sell gear of their own (R2 and R3), by the `shop` each gear item names. */
const REGION_GEAR: readonly ShopId[] = ['boathouse', 'lantern_shop'];

/** The items of one shop as HTML rows, with buy / wear / choose buttons (`data-act="buy:<id>"` and so on). */
export function shopRows(shop: ShopId, save: PlayerSave): string {
  const coin = (cost: number, id: string, extra = '') =>
    `<button class="btn tiny" data-act="buy:${id}" ${save.coins < cost || extra ? 'disabled' : ''}>${extra || `🪙 ${cost}`}</button>`;
  const sells = (d: { shop?: ShopId }, home: ShopId) => (d.shop ?? home) === shop;
  const gearRows = (defs: typeof gearDefs) => defs.map((g) => {
    const owned = save.gear.includes(g.id);
    const locked = save.rank < g.rank;
    const btn = owned ? '<button class="btn tiny on" disabled>Owned</button>' : coin(g.cost, g.id, locked ? `from ${RANK_NAMES[g.rank]}` : '');
    return `<div class="item"><span><b>${esc(g.name)}</b><br><span class="muted">${esc(g.blurb)}</span></span>${btn}</div>`;
  }).join('');
  if (shop === 'outfitter' || shop === 'chandlery') {
    const wear = COSMETIC_SLOTS.map((slot) => {
      const items = cosmeticDefs.filter((c) => c.slot === slot && !isEarned(c) && sells(c, 'outfitter')).map((c) => {
        const owned = owns(save, c.id);
        const worn = save.cosmetics.equipped[slot] === c.id;
        const sw = c.colors.map((h) => `<i class="sw" style="background:${h}"></i>`).join('');
        const btn = owned ? `<button class="btn tiny${worn ? ' on' : ''}" data-act="wear:${c.id}">${worn ? 'Wearing' : 'Wear'}</button>` : coin(c.cost, c.id);
        return `<div class="item">${sw}<span>${esc(c.name)}</span>${btn}</div>`;
      }).join('');
      return items ? `<div class="slot"><b>${SLOT_NAMES[slot]}</b>${items}</div>` : '';
    }).join('');
    // The chandlery (M15) also has sea gear.
    return shop === 'chandlery' ? `<div class="slot"><b>Sea gear</b>${gearRows(gearDefs.filter((g) => sells(g, 'supply')))}</div>${wear}` : wear;
  }
  if (REGION_GEAR.includes(shop)) return gearRows(gearDefs.filter((g) => g.shop === shop));
  if (shop === 'supply') return gearRows(gearDefs.filter((g) => sells(g, 'supply')));
  const room = petsAllowed(save);
  const head = save.pets.owned.length ? `<p class="muted">Pets along tomorrow: ${save.pets.along.length} of ${room}${room < 4 ? ' (more from Senior Courier, Wind Rider, or with a pet harness)' : ''}</p>` : '';
  return head + petDefs.map((d) => {
    const owned = save.pets.owned.includes(d.id);
    const along = save.pets.along.includes(d.id);
    const btn = owned ? `<button class="btn tiny${along ? ' on' : ''}" data-act="pet:${d.id}">${along ? '✓ Comes along' : 'Bring tomorrow'}</button>` : coin(d.cost, d.id);
    return `<div class="item"><span><b>${esc(d.name)}</b><br><span class="muted">${esc(d.blurb)}</span></span>${btn}</div>`;
  }).join('');
}

/** Apply a shop button's action to the save (null: nothing changed). */
export function shopAction(shop: ShopId, save: PlayerSave, act: string): PlayerSave | null {
  const [verb, id = ''] = act.split(':');
  if (verb === 'wear') return equipCosmetic(save, id);
  if (verb === 'pet') return togglePet(save, id);
  if (verb !== 'buy') return null;
  if (shop === 'chandlery') return gearDefs.some((g) => g.id === id) ? buyGear(save, id) : buyCosmetic(save, id);
  return shop === 'outfitter' ? buyCosmetic(save, id) : shop === 'supply' || REGION_GEAR.includes(shop) ? buyGear(save, id) : adoptPet(save, id);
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
    this.open = shop; this.save = save; this.note = '';
    this.render();
    this.root.style.display = 'flex';
  }

  /** The save changed elsewhere (a delivery, the evening). */
  setSave(save: PlayerSave): void { this.save = save; if (this.open) this.render(); }

  close(): void { this.open = null; this.root.style.display = 'none'; }

  private boughtNote(id: string): string {
    if (this.open === 'pets') return `Welcome home, ${petDefs.find((p) => p.id === id)?.name ?? id}! They come along from tomorrow morning.`;
    if (this.open === 'supply' || REGION_GEAR.includes(this.open!) || (this.open === 'chandlery' && gearDefs.some((g) => g.id === id))) return `${gearDefs.find((g) => g.id === id)?.name ?? id}: yours for good, and it works right away.`;
    return 'Wearing it now.';
  }

  private render(): void {
    if (!this.open || !this.save) return;
    const sh = shopDefs.find((s) => s.id === this.open)!;
    // UX: the whole screen (the day waits while you shop): the header and Close stay put, the shelves scroll.
    const top = this.root.querySelector('.shop')?.scrollTop ?? 0;
    this.root.innerHTML = `<div class="shop-sheet"><div class="head"><b>${sh.icon} ${esc(sh.name)}</b><span class="purse">🪙 <b id="shop-coins">${this.save.coins}</b></span></div>
      <p class="muted">${esc(sh.blurb)} Today's tips are banked at sunset.</p>
      <div class="shop">${shopRows(this.open, this.save)}</div>
      <div class="shop-foot">${this.note ? `<p class="good" id="shop-note">${esc(this.note)}</p>` : ''}
      <button class="btn small" data-close="1">Close (G / Esc)</button></div></div>`;
    const list = this.root.querySelector('.shop');
    if (list) list.scrollTop = top;
  }
}
