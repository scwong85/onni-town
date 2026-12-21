import flourishData from '../data/flourishes.json';
import { getNpcDef, getParcelDef, getPetDef } from '../sim/content';
import type { DeliveryRecord } from '../sim/world';
import { flourishPip, stampThunk } from './audio';

interface FlourishDef { id: string; text: string; textCold?: string; textUrgent?: string; textToVillage?: string; textOther?: string }
const FLOURISHES = (flourishData as { flourishes: FlourishDef[] }).flourishes;

/** The line a flourish shows for this delivery (M16). */
export function flourishText(id: string, r: Pick<DeliveryRecord, 'defId' | 'npcId' | 'streak'> & { pet?: DeliveryRecord['pet'] }): string {
  const f = FLOURISHES.find((x) => x.id === id);
  if (!f) return id;
  const traits = getParcelDef(r.defId).traits;
  if (id === 'warm' && traits.includes('cold') && f.textCold) return f.textCold;
  if (id === 'early' && traits.includes('urgent') && f.textUrgent) return f.textUrgent;
  // A pet's errand (M18): "Good dog!" for the corgi, "Good goat!" and so on for the rest.
  if (id === 'goodpet' && r.pet && r.pet !== 'corgi' && f.textOther) return f.textOther.replace('{pet}', getPetDef(r.pet).name.toLowerCase().replace('harbour ', ''));
  if (id === 'far' && getNpcDef(r.npcId).district === 'fogpoint' && f.textToVillage) return f.textToVillage;
  return f.text.replace('{n}', String((r.streak ?? 0) + 1));
}

/**
 * The DELIVERED rubber stamp (M16): it slams onto the screen with the stars inked under it, then the delivery's
 * flourishes pop up one by one, each with its share of the tip. Render-side only.
 */
export class Handoff {
  readonly el = document.createElement('div');
  private timers: number[] = [];
  /** F3 play test: why a delivery fell short of three stars, in its own card below the stamp. */
  private why = document.createElement('div');

  constructor() {
    this.el.id = 'handoff';
    document.body.appendChild(this.el);
    this.why.id = 'handoff-why';
    this.why.className = 'ui';
    this.why.style.display = 'none';
    document.body.appendChild(this.why);
  }

  show(r: DeliveryRecord): void {
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
    const flourishes = r.flourishes ?? [];
    const each = flourishes.length ? Math.round((r.tipParts?.flourish ?? 0) / flourishes.length) : 0;
    // Tips plan: a long trip and a heavy parcel get their own lines before the style ones.
    const lines: [string, string, number][] = [
      ...(r.tipParts?.distance ? [['haul', 'Long haul', r.tipParts.distance] as [string, string, number]] : []),
      ...(r.tipParts?.weight ? [['heavy', 'Heavy', r.tipParts.weight] as [string, string, number]] : []),
      ...(r.tipParts?.care ? [['care', 'Handled with care', r.tipParts.care] as [string, string, number]] : []),
      ...flourishes.map((id) => [id, flourishText(id, r), each] as [string, string, number]),
    ];
    // M30: in a round the gold bonus stars ride beside the 1–3 ("★★★ +1").
    const stars = r.stars > 0 ? `<div class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(Math.max(0, 3 - r.stars))}${r.bonus ? ` <span class="bonus" id="handoff-bonus">+${r.bonus}</span>` : ''}</div>` : '';
    const ink = r.stars > 0 ? 'DELIVERED' : 'Delivered… ish';
    this.el.className = '';
    this.el.innerHTML = `<div class="stamp${r.stars > 0 ? '' : ' soft'}"><div class="ink">${ink}</div>${stars}</div>
      <div class="lines">${lines.map(([id, text, n], i) => `<div class="line" data-f="${id}" style="animation-delay:${0.32 + i * 0.22}s">${text} <b>+${n} 🪙</b></div>`).join('')}</div>`;
    void this.el.offsetWidth; // restart the animations
    this.el.className = 'show';
    // What kept it from three stars: a small card of its own (just the causes), readable, and up a good while after the stamp has gone.
    const reasons = r.stars < 3 ? r.why ?? [] : [];
    if (reasons.length) {
      this.why.innerHTML = `${reasons.map((w) => `<div class="why-row">${w}</div>`).join('')}`;
      this.why.style.display = 'block';
      this.timers.push(window.setTimeout(() => { this.why.style.display = 'none'; }, 5200 + reasons.length * 800));
    } else this.why.style.display = 'none';
    stampThunk(r.stars);
    lines.forEach((_, i) => this.timers.push(window.setTimeout(() => flourishPip(i), 320 + i * 220)));
    this.timers.push(window.setTimeout(() => { this.el.className = 'fade'; }, 1400 + lines.length * 220));
    this.timers.push(window.setTimeout(() => { this.el.className = ''; }, 2100 + lines.length * 220));
  }
}
