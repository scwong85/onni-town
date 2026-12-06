import type { Device } from '../input';
import { getNpcDef, reactionLines } from '../sim/content';
import { dayFraction, isGoldenHour } from '../sim/day';
import { level } from '../sim/level';
import { findInteraction, recipientName } from '../sim/parcels';
import type { ViewState } from '../sim/view';
import { getParcelDef } from '../sim/content';
import { isDuo, isThrowable } from '../sim/carry';

const div = (id: string, cls = 'ui'): HTMLDivElement => {
  const d = document.createElement('div');
  d.id = id;
  d.className = cls;
  document.body.appendChild(d);
  return d;
};

const glyph = (device: Device, action: 'interact' | 'drop' | 'throw') =>
  device === 'gamepad' ? (action === 'interact' ? 'X' : action === 'drop' ? 'B' : 'RT') : action === 'interact' ? 'F' : action === 'drop' ? 'G' : 'Mouse';

/** DOM HUD: sun-arc clock (no countdown numbers), prompts, delivery dialogue, golden-hour banner. */
export class Hud {
  private clock = div('hud-clock');
  private prompt = div('prompt');
  private dialogue = div('dialogue');
  private banner = div('golden-banner');
  private hint = div('hint');
  private charge = div('charge');
  private thermo = div('thermo');
  private cache = new Map<string, string>();
  private bannerTimer = 0;

  constructor() {
    this.clock.innerHTML = `<svg viewBox="0 0 96 56" width="96" height="56">
      <path d="M8 50 A40 40 0 0 1 88 50" fill="none" stroke="#33415c" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
      <circle id="sun-dot" r="7" fill="#ffd34d" stroke="#33415c" stroke-width="1.5"/></svg>`;
    this.hint.textContent = 'WASD / left stick: move · Space / A: jump, hold in air to glide · F / X: interact · G / B: drop · hold Mouse / RT: throw, F / X to catch · hold F / X still: boost a friend · Q E / right stick: camera';
  }

  private set(el: HTMLElement, key: string, html: string): void {
    if (this.cache.get(key) === html) return;
    this.cache.set(key, html);
    el.innerHTML = html;
  }

  showGoldenBanner(): void {
    this.banner.textContent = 'Golden hour — tips double!';
    this.banner.classList.add('show');
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('show'), 4500);
  }

  update(state: ViewState, device: Device, localId = 0): void {
    const f = dayFraction(state.tick, state.day.dayLength);
    const dot = this.clock.querySelector('#sun-dot') as SVGCircleElement;
    const x = 48 - 40 * Math.cos(Math.PI * f), y = 50 - 40 * Math.sin(Math.PI * f);
    dot.setAttribute('cx', x.toFixed(1));
    dot.setAttribute('cy', y.toFixed(1));
    dot.setAttribute('fill', isGoldenHour(f) || f >= 1 ? '#ff9a5c' : '#ffd34d');

    const p = state.players.find((q) => q.id === localId);
    const playing = state.day.phase === 'playing';

    // Dialogue
    if (playing && p?.scene) {
      const npc = getNpcDef(p.scene.npcId);
      const text = reactionLines(npc, p.scene.stars)[p.scene.line] ?? '';
      const last = p.scene.line >= p.scene.lineCount - 1;
      this.set(this.dialogue, 'dlg', `<div class="name">${npc.name} <span class="stars">${'★'.repeat(p.scene.stars)}</span></div>
        <div class="text">${text}</div><div class="next">${glyph(device, 'interact')} ${last ? 'close' : 'next'}</div>`);
      this.dialogue.style.display = 'block';
    } else this.dialogue.style.display = 'none';

    // Prompt
    let html = '';
    const held = state.parcels.find((q) => !q.delivered && (q.holder === localId || q.holder2 === localId));
    if (p && playing && !p.scene) {
      const act = findInteraction(state.parcels, level, p, state.players);
      if (act?.kind === 'pickup') html = `<b>${glyph(device, 'interact')}</b> Pick up ${getParcelDef(act.parcel.defId).name}`;
      else if (act?.kind === 'join') html = `<b>${glyph(device, 'interact')}</b> Grab the other end of the ${getParcelDef(act.parcel.defId).name}`;
      else if (act?.kind === 'catch') html = `<b>${glyph(device, 'interact')}</b> Catch!`;
      else if (act?.kind === 'deliver') html = `<b>${glyph(device, 'interact')}</b> Deliver to ${recipientName(act.parcel)}`;
      else if (held && isDuo(held.defId) && (held.holder === null || held.holder2 === null)) html = `Waiting for a partner to grab the other end · <span class="muted">${glyph(device, 'drop')} to let go</span>`;
      else if (held && isDuo(held.defId)) html = `Walk the same way together · <span class="muted">${glyph(device, 'drop')} to drop</span>`;
      else if (held) html = `<span class="muted">${glyph(device, 'drop')} to drop${isThrowable(held.defId) ? ` · hold ${glyph(device, 'throw')} to throw` : ''}</span>`;
      else if (p.boosting) html = 'Boosting: a friend can jump from here';
    }
    this.set(this.prompt, 'prompt', html);
    this.prompt.style.display = html ? 'block' : 'none';

    // Throw charge and temperature
    const charge = playing && p ? p.throwCharge : 0;
    this.charge.style.display = charge > 0 ? 'block' : 'none';
    this.charge.innerHTML = `<i style="width:${Math.round(charge * 100)}%"></i>`;
    const hot = held && getParcelDef(held.defId).traits.includes('hot'), cold = held && getParcelDef(held.defId).traits.includes('cold');
    if (held && (hot || cold)) {
      const q = Math.max(0, Math.min(1, hot ? (held.temperature - 0.5) * 2 : (0.5 - held.temperature) * 2));
      this.thermo.style.display = 'block';
      this.thermo.innerHTML = `${hot ? 'Hot' : 'Cold'} <span class="bar"><i style="width:${Math.round(q * 100)}%"></i></span>`;
    } else this.thermo.style.display = 'none';
  }
}
