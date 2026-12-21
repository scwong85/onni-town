/**
 * Graphics PR 6: the Stamp detail pop-up (tap or click any Stamp chip or seal) and the pick-into-book flight.
 * UI only.
 */
import { stampWords } from './words';
import { stackTag } from './stacking';
import { courierTheme } from '../sim/round';
import { comboDefs, getStampDef, pageCost, synergyDefs } from '../sim/stamps';
import { pageTurn, stampPick } from './audio';
import { ROLE, sealSvg, stampSvg } from './stampart';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

let pop: HTMLDivElement | null = null;

export function closeStampDetail(): boolean {
  if (!pop) return false;
  pop.remove();
  pop = null;
  return true;
}

/** Open the pop-up for a Stamp id, or for a seal (`syn:<name>` or `combo:<id>`). */
export function openStampDetail(key: string): void {
  closeStampDetail();
  let art = '', title = '', lines: string[] = [];
  if (key.startsWith('syn:') || key.startsWith('combo:')) {
    const d = key.startsWith('syn:') ? synergyDefs.find((s) => s.name === key.slice(4)) : comboDefs.find((c) => c.id === key.slice(6));
    if (!d) return;
    art = sealSvg(d, 140);
    title = d.name;
    lines = [
      'needs' in d ? `<span class="kind">Hidden combo</span> · ${d.needs.map((id) => esc(getStampDef(id).name)).join(' + ')}`
        : `<span class="kind">Set</span> · ${d.courier ? `3 of ${esc(courierTheme(d.courier).name)}'s Stamps` : `${d.count ?? 3} ${d.tag} Stamps`}`,
      esc(stampWords(d.blurb)),
    ];
  } else {
    const d = getStampDef(key);
    art = stampSvg(d, 180);
    title = d.name;
    const kind = d.keepsake ? 'Keepsake' : d.skill ? 'Rank skill' : d.subclass ? 'Subclass' : d.innate ? 'Signature' : `${d.rarity[0]!.toUpperCase()}${d.rarity.slice(1)}`;
    const pages = pageCost(d.id);
    lines = [
      `<span class="kind">${kind}</span>${d.courier ? ` · <b class="own-name">${esc(courierTheme(d.courier).name)}'s</b>` : ''}${pages ? ` · ${pages} page${pages === 1 ? '' : 's'}` : ''}`,
      esc(stampWords(d.blurb)),
      stackTag(d.id),
      d.role ? `<span class="muted">${esc(ROLE[d.role].label)}</span>` : '',
      d.tags.length ? `<span class="muted">${d.tags.join(' · ')}</span>` : '',
    ];
  }
  pop = document.createElement('div');
  pop.id = 'stamp-detail';
  pop.className = 'ui';
  pop.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="big">${art}</div><h3>${esc(title)}</h3>${lines.filter(Boolean).map((l) => `<p>${l}</p>`).join('')}<button class="btn secondary small" data-nav data-sound="back" id="stamp-detail-close">Close</button></div>`;
  document.body.appendChild(pop);
  pageTurn();
}

/** One listener for the page: any element with `data-stamp` or `data-seal` opens its pop-up; a click outside closes it. */
export function installStampDetail(): void {
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    if (pop && (t?.id === 'stamp-detail-close' || t === pop)) { closeStampDetail(); return; }
    const el = t?.closest?.('[data-stamp], [data-seal]') as HTMLElement | null;
    if (!el || el.closest('#stamp-detail')) return;
    openStampDetail(el.dataset.stamp ?? el.dataset.seal!);
  });
  window.addEventListener('keydown', (e) => {
    if (pop && (e.code === 'Escape' || e.code === 'Backspace')) { e.stopImmediatePropagation(); closeStampDetail(); }
  }, true);
}

/** Where the book is on screen: the phone's book chip, else the last chip in the HUD book, else the top left. */
function bookTarget(): DOMRect {
  const candidates = ['#book-chip', '#stamps .chip:last-of-type', '#stamps', '#brief-book'];
  for (const sel of candidates) {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (el && el.offsetParent !== null) { const r = el.getBoundingClientRect(); if (r.width > 0) return r; }
  }
  return new DOMRect(16, 16, 30, 30);
}

/**
 * The picked Stamp flies from its card into the book and lands with a little ink thump. Skipped with reduce motion.
 * `from` is where the card was on screen.
 */
export function flyToBook(id: string, from: DOMRect): void {
  if (document.body.classList.contains('reduce-motion') || from.width === 0) { stampPick(); return; }
  const to = bookTarget();
  const el = document.createElement('div');
  el.className = 'ui stamp-fly';
  el.innerHTML = stampSvg(id, 64);
  const w = 64, h = 77;
  el.style.left = `${from.left + from.width / 2 - w / 2}px`;
  el.style.top = `${from.top + Math.min(from.height / 2, 60) - h / 2}px`;
  document.body.appendChild(el);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + Math.min(from.height / 2, 60));
  const anim = el.animate([
    { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 40}px) rotate(-12deg) scale(.9)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${dx}px, ${dy}px) rotate(-6deg) scale(.3)`, opacity: 0.9 },
  ], { duration: 520, easing: 'cubic-bezier(.4,.1,.3,1)' });
  anim.onfinish = () => {
    el.remove();
    stampPick();
    const ink = document.createElement('div');
    ink.className = 'ui stamp-ink';
    ink.style.left = `${to.left + to.width / 2 - 14}px`;
    ink.style.top = `${to.top + to.height / 2 - 14}px`;
    document.body.appendChild(ink);
    window.setTimeout(() => ink.remove(), 420);
  };
}
