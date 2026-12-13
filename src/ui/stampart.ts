/**
 * Stamp art (graphics PR 5): every Stamp drawn as a real postage stamp. The frame is generated here (perforated edge,
 * paper by rarity, the picture's background by tag, the value in pages, a country line, and marks for courier,
 * Keepsake, skill and heart Stamps). The picture is a glyph from `src/assets/stamps/glyphs.svg`, named by the Stamp's
 * `art` in stamps.json; a Stamp without one yet shows its tag's glyph. UI only.
 */
import spriteText from '../assets/stamps/glyphs.svg?raw';
import { courierTheme } from '../sim/round';
import { comboDefs, styleDefs, getStampDef, pageCost, styleCount, styleOf, subclassOf, SUBCLASS_RANKS, synergyDefs, type StyleDef, type ComboDef, type StampDef, type SynergyDef } from '../sim/stamps';

/** The glyph ids the sprite holds (`g-<id>` symbols). */
export const GLYPHS: ReadonlySet<string> = new Set([...spriteText.matchAll(/<symbol id="g-([\w-]+)"/g)].map((m) => m[1]!));

export type ArtBg = 'sky' | 'parcel' | 'field' | 'hearth' | 'town' | 'night';
export interface StampArt { glyph: string; bg?: ArtBg; tint?: string }

const BG_BY_TAG: Record<string, ArtBg> = { movement: 'sky', carry: 'parcel', throw: 'field', temperature: 'hearth', social: 'town' };
const PAPER: Record<StampDef['rarity'], string> = { common: '#fffaf2', uncommon: '#e8f2fb', rare: '#fbe9c2', legendary: '#ecdff8' };
const RIM: Record<StampDef['rarity'], string> = { common: '#9fb4c7', uncommon: '#6fa8dc', rare: '#e0a030', legendary: '#9b59b6' };
const INK = '#33415c';

/** The art a Stamp shows: its own, or its tag's fallback glyph (and the background its first tag implies). */
export function artFor(def: StampDef): Required<Pick<StampArt, 'glyph' | 'bg'>> & { tint?: string; fallback: boolean } {
  const own = def.art;
  const tag = def.tags[0] ?? (def.skill ? 'movement' : 'social');
  const bg = own?.bg ?? (def.skill ? 'sky' : def.keepsake ? 'hearth' : BG_BY_TAG[tag] ?? 'town');
  if (own && GLYPHS.has(own.glyph)) return { glyph: own.glyph, bg, ...(own.tint ? { tint: own.tint } : {}), fallback: false };
  return { glyph: `tag-${BG_BY_TAG[tag] ? tag : 'social'}`, bg, fallback: true };
}

/** Put the glyph sprite into the page once, so `<use href="#g-…">` finds it. */
let injected = false;
export function ensureGlyphs(): void {
  if (injected || typeof document === 'undefined') return;
  injected = true;
  const host = document.createElement('div');
  host.id = 'stamp-glyphs';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  host.innerHTML = spriteText;
  document.body.appendChild(host);
}


/** The picture's background: a flat colour and a few shapes that say movement, carry, throw, warmth or town. */
function background(bg: ArtBg, x: number, y: number, w: number, h: number, tint?: string): string {
  const fill = tint ?? { sky: '#dcf0fb', parcel: '#f2dfc4', field: '#e2f1d6', hearth: '#fde1c4', town: '#f4ecdf', night: '#2f3a5c' }[bg];
  const r = (dx: number, dy: number) => `${(x + dx * w).toFixed(1)} ${(y + dy * h).toFixed(1)}`;
  const shapes = {
    sky: `<ellipse cx="${x + w * 0.22}" cy="${y + h * 0.2}" rx="${w * 0.14}" ry="${h * 0.05}" fill="#fff" opacity=".85"/><ellipse cx="${x + w * 0.78}" cy="${y + h * 0.3}" rx="${w * 0.12}" ry="${h * 0.045}" fill="#fff" opacity=".8"/>`,
    parcel: `<path d="M${r(0, 0.15)}L${r(0.15, 0)}M${r(0, 0.55)}L${r(0.55, 0)}M${r(0.45, 1)}L${r(1, 0.45)}M${r(0.85, 1)}L${r(1, 0.85)}" stroke="#e3c59c" stroke-width="3"/>`,
    field: `<path d="M${r(0, 0.78)}Q${r(0.3, 0.62)} ${r(0.6, 0.76)}T${r(1, 0.7)}V${y + h}H${x}Z" fill="#c4e2ad"/>`,
    hearth: `<circle cx="${x + w / 2}" cy="${y + h * 0.55}" r="${w * 0.42}" fill="#ffd3a1" opacity=".7"/>`,
    town: `<path d="M${r(0, 0.86)}L${r(0.1, 0.76)}L${r(0.2, 0.86)}L${r(0.2, 0.8)}L${r(0.32, 0.7)}L${r(0.44, 0.8)}L${r(0.44, 0.86)}L${r(0.56, 0.74)}L${r(0.68, 0.86)}L${r(0.8, 0.78)}L${r(0.92, 0.86)}L${r(1, 0.82)}L${r(1, 1)}L${r(0, 1)}Z" fill="#e6dac6"/>`,
    night: `<circle cx="${x + w * 0.8}" cy="${y + h * 0.2}" r="${w * 0.07}" fill="#f5c04a"/>`,
  }[bg];
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>${shapes}`;
}

/** Perforation holes along all four edges of a w×h stamp, as black circles for a mask. */
function holes(w: number, h: number, r: number, step: number): string {
  const out: string[] = [];
  const nx = Math.round(w / step), ny = Math.round(h / step);
  for (let i = 0; i <= nx; i++) { const cx = (i * w) / nx; out.push(`<circle cx="${cx.toFixed(1)}" cy="0" r="${r}"/><circle cx="${cx.toFixed(1)}" cy="${h}" r="${r}"/>`); }
  for (let j = 1; j < ny; j++) { const cy = (j * h) / ny; out.push(`<circle cx="0" cy="${cy.toFixed(1)}" r="${r}"/><circle cx="${w}" cy="${cy.toFixed(1)}" r="${r}"/>`); }
  return out.join('');
}

/** M25 role badges: one mark and colour each (the Album and the shop show the same). */
export const ROLE: Record<NonNullable<StampDef['role']>, { mark: string; color: string; label: string }> = {
  engine: { mark: '⟳', color: '#d9803a', label: 'Engine: feeds the chain' },
  scaler: { mark: '$', color: '#3f8f5a', label: 'Scaler: raises the pay' },
  multiplier: { mark: '×', color: '#a94fb0', label: 'Multiplier: more Warmth' },
  safety: { mark: '+', color: '#3a7fc0', label: 'Safety: protects the mail' },
  utility: { mark: '•', color: '#7a8594', label: 'Utility: gets you about' },
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * A Stamp as SVG markup, `size` px wide. At 32 px and under it is the picture alone with a rarity rim (book chips);
 * above that, the full stamp with its frame, value and country line (cards, the detail pop-up, the album).
 */
export function stampSvg(idOrDef: string | StampDef, size = 96): string {
  ensureGlyphs();
  const def = typeof idOrDef === 'string' ? getStampDef(idOrDef) : idOrDef;
  const art = artFor(def);
  // Ids are the same for the same Stamp at the same size, so the same markup can be compared and cached;
  // two copies on one page share identical masks, which is harmless.
  const n = `${def.id.replace(/\W/g, '_')}-${size}`;
  const glyph = `<use href="#g-${art.glyph}"`;
  if (size <= 32) {
    return `<svg class="stampart mini r-${def.rarity}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">`
      + `<clipPath id="sc${n}"><rect x="4" y="4" width="56" height="56" rx="10"/></clipPath><g clip-path="url(#sc${n})">${background(art.bg, 4, 4, 56, 56, art.tint)}</g>`
      + `${glyph} x="9" y="9" width="46" height="46"/>`
      + `<rect x="4" y="4" width="56" height="56" rx="10" fill="none" stroke="${RIM[def.rarity]}" stroke-width="5"/>`
      + (def.courier ? `<rect x="4" y="50" width="56" height="10" fill="${courierTheme(def.courier).color}" clip-path="url(#sc${n})"/>` : '')
      + '</svg>';
  }
  const W = 100, H = 120;
  const paper = PAPER[def.rarity];
  const courier = def.courier ? courierTheme(def.courier) : null;
  const value = pageCost(def.id);
  const country = courier ? courier.name.toUpperCase() : def.keepsake ? 'KEEPSAKE' : def.skill ? 'SKILL' : 'ONNI POST';
  const parts: string[] = [];
  parts.push(`<defs><mask id="sp${n}"><rect width="${W}" height="${H}" fill="#fff"/><g fill="#000">${holes(W, H, 3.4, 8.5)}</g></mask>`
    + (def.rarity === 'legendary' ? `<linearGradient id="sf${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".55"/><stop offset=".55" stop-color="#f3d9ff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` : '')
    + `<clipPath id="sc${n}"><rect x="9" y="9" width="82" height="82"/></clipPath></defs>`);
  // The paper, with its perforations, and a faint shadow line so it lifts off the card.
  parts.push(`<g mask="url(#sp${n})"><rect width="${W}" height="${H}" fill="${paper}"/><rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="${RIM[def.rarity]}" stroke-width="2"/></g>`);
  // The picture.
  parts.push(`<g clip-path="url(#sc${n})">${background(art.bg, 9, 9, 82, 82, art.tint)}${glyph} x="${def.skill ? 22 : 16}" y="${def.skill ? 24 : 16}" width="${def.skill ? 56 : 68}" height="${def.skill ? 56 : 68}"/></g>`);
  parts.push(`<rect x="9" y="9" width="82" height="82" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
  // The country line and the value.
  if (courier) parts.push(`<rect x="9" y="95" width="82" height="16" rx="2" fill="${courier.color}"/>`);
  parts.push(`<text x="13" y="107" font-family="Lilita One, Nunito, system-ui, sans-serif" font-weight="700" font-size="9" letter-spacing=".8" fill="${courier ? '#fff' : INK}">${esc(country)}</text>`);
  if (value > 0) parts.push(`<text x="88" y="108" text-anchor="end" font-family="Lilita One, Nunito, system-ui, sans-serif" font-weight="700" font-size="15" fill="${courier ? '#fff' : INK}">${value}${def.plus ? '+' : ''}</text>`);
  else if (def.plus) parts.push(`<text x="88" y="108" text-anchor="end" font-family="Lilita One, Nunito, system-ui, sans-serif" font-weight="700" font-size="15" fill="${INK}">+</text>`);
  // Marks: the courier's initial, the skill ribbon, the heart corner, the Keepsake's wax seal, the rarity gem.
  if (courier) parts.push(`<circle cx="20" cy="20" r="8" fill="${courier.color}" stroke="#fff" stroke-width="1.6"/><text x="20" y="24" text-anchor="middle" font-family="Lilita One, Nunito, system-ui, sans-serif" font-weight="700" font-size="11" fill="#fff">${esc(courier.name[0]!)}</text>`);
  const role = def.role ? ROLE[def.role] : null;
  if (role && !def.skill) parts.push(`<g class="role" data-role="${def.role}"><circle cx="20" cy="80" r="8" fill="${role.color}" stroke="#fff" stroke-width="1.6"/><text x="20" y="84" text-anchor="middle" font-family="Lilita One, Nunito, system-ui, sans-serif" font-weight="700" font-size="11" fill="#fff">${role.mark}</text><title>${role.label}</title></g>`);
  if (def.skill) parts.push(`<path d="M9 13h82v12H9l5-6z" fill="#3f8f5a"/><text x="50" y="22.5" text-anchor="middle" font-family="Lilita One, Nunito, system-ui, sans-serif" font-weight="700" font-size="8.5" letter-spacing="1.5" fill="#fff">RANK SKILL</text>`);
  if (def.heart) parts.push(`<path d="M82 25s-7-4.4-7-9a3.6 3.6 0 0 1 7-1.2A3.6 3.6 0 0 1 89 16c0 4.6-7 9-7 9z" fill="#e0607e" stroke="#fff" stroke-width="1.4"/>`);
  if (def.keepsake) parts.push(`<circle cx="80" cy="82" r="10" fill="#b8323c" stroke="#7d1f27" stroke-width="1.5"/><path d="M80 75.5l1.9 4 4.3.5-3.2 2.9.9 4.3-3.9-2.2-3.9 2.2.9-4.3-3.2-2.9 4.3-.5z" fill="#e8848b"/>`);
  if (!def.keepsake && !def.skill) parts.push(`<path d="M91 9l-9 0 9 9z" fill="${RIM[def.rarity]}" stroke="${INK}" stroke-width="1"/>`);
  if (def.rarity === 'legendary') parts.push(`<rect class="foil" width="${W}" height="${H}" fill="url(#sf${n})" mask="url(#sp${n})"/>`);
  return `<svg class="stampart r-${def.rarity}${art.fallback ? ' fallback' : ''}" viewBox="0 0 ${W} ${H}" width="${size}" height="${Math.round(size * 1.2)}" role="img" aria-label="${esc(def.name)}">${parts.join('')}</svg>`;
}

/** `?gallery=stamps` (DEV and E2E builds): every Stamp at card size, in order, with fallbacks marked, for review. */
export function showStampGallery(defs: readonly StampDef[]): HTMLElement {
  const root = document.createElement('div');
  root.id = 'stamp-gallery';
  const groups: [string, (d: StampDef) => boolean][] = [
    ['General', (d) => !d.courier && !d.keepsake && !d.skill && d.rarity !== 'legendary'],
    ['Skills', (d) => Boolean(d.skill)],
    ['Courier sets', (d) => Boolean(d.courier)],
    ['Keepsakes', (d) => Boolean(d.keepsake)],
    ['Legendary', (d) => d.rarity === 'legendary' && !d.courier],
  ];
  const fig = (d: StampDef) => `<figure class="${artFor(d).fallback ? 'fallback' : ''}" data-stamp="${d.id}">${stampSvg(d, 96)}<figcaption>${esc(d.name)}${artFor(d).fallback ? ' (fallback)' : ''}</figcaption></figure>`;
  const drawn = defs.filter((d) => !artFor(d).fallback).length;
  root.innerHTML = `<h2>Stamps: ${drawn} of ${defs.length} drawn</h2>`
    + groups.map(([name, f]) => `<h2>${name}</h2><div class="grid">${defs.filter(f).map(fig).join('')}</div>`).join('')
    + `<h2>Seals: sets and combos</h2><div class="grid">${allSeals().map((d) => `<figure>${sealSvg(d, 64)}<figcaption>${esc(d.name)}</figcaption></figure>`).join('')}</div>`
    + `<h2>Sizes</h2><div class="grid" id="gallery-sizes">${defs.slice(0, 3).map((d) => `${stampSvg(d, 28)}${stampSvg(d, 96)}${stampSvg(d, 180)}`).join('')}</div>`;
  document.body.appendChild(root);
  return root;
}

/**
 * A wax seal for a set bonus (synergy) or a hidden combo (graphics PR 6): round, with a wavy rim and the glyph on a
 * paper disc. Sets are red wax, a courier's mastery takes their colour, combos are purple (a subclass's combo, its colour).
 */
export function sealSvg(def: SynergyDef | ComboDef, size = 28): string {
  ensureGlyphs();
  const combo = 'needs' in def;
  // M23d: a subclass's combo takes that subclass's colour.
  const sub = combo && def.subclass ? styleDefs.find((x) => `${x.courier}.${x.id}` === def.subclass) : undefined;
  const wax = sub ? sub.color : combo ? '#7b4fb3' : 'courier' in def && def.courier ? courierTheme(def.courier).color : '#b8323c';
  const glyph = def.art?.glyph && GLYPHS.has(def.art.glyph) ? def.art.glyph : 'tag-social';
  const rim: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    rim.push(`${(32 + Math.cos(a) * 29).toFixed(1)},${(32 + Math.sin(a) * 29).toFixed(1)}`);
    const b = a + Math.PI / 16;
    rim.push(`${(32 + Math.cos(b) * 26).toFixed(1)},${(32 + Math.sin(b) * 26).toFixed(1)}`);
  }
  return `<svg class="seal ${combo ? 'combo' : 'set'}" viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="${esc(def.name)}">`
    + `<polygon points="${rim.join(' ')}" fill="${wax}" stroke="rgba(0,0,0,.25)" stroke-width="1.5" stroke-linejoin="round"/>`
    + `<circle cx="32" cy="32" r="19" fill="#fffaf2" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>`
    + `<use href="#g-${glyph}" x="16" y="16" width="32" height="32"/></svg>`;
}

/** Every set and combo, for the gallery. */
export const allSeals = (): (SynergyDef | ComboDef)[] => [...synergyDefs, ...comboDefs];

/** M22: a Stamp's style, as a small coloured tag (empty for Stamps without one). */
export function styleTag(id: string): string {
  const st = styleOf(id);
  return st ? `<span class="style-tag" style="--style:${st.color}" title="${st.blurb}">${st.name}</span>` : '';
}

/**
 * M23: what taking this Stamp means for its subclass, on the card: progress towards converting (generalist),
 * dormant (converted to the other one), or the next rank (converted to this one).
 */
export function styleNote(id: string, owned: readonly string[]): string {
  const st = styleOf(id);
  if (!st || getStampDef(id).subclass) return '';
  const sub = subclassOf(owned);
  const n = styleCount(owned, st) + 1;
  const [r1, r2, r3] = SUBCLASS_RANKS;
  let text: string;
  if (sub && sub !== st) text = `<span class="bad">Dormant while you are a ${sub.name}</span>`;
  else if (sub) text = n === r2 && st.capstone ? `<b>${st.name} rank II:</b> ${st.capstone.blurb}` : n === r3 && st.mastery ? `<b>${st.name} rank III:</b> ${st.mastery.blurb}` : `${st.name} ${n}`;
  else text = n < r1 ? `${st.name} ${n}/${r1}` : `${st.name} ${n}: you can convert`;
  return `<div class="style-note" style="--style:${st.color}">${text}</div>`;
}

/** M23: what converting to a subclass gives and takes, and which of the courier's Stamps would sleep. */
export function subclassTerms(def: StyleDef, owned: readonly string[]): string {
  const asleep = [...new Set(owned)].filter((id) => { const d = getStampDef(id); return d.courier === def.courier && d.style && d.style !== def.id && !d.subclass; });
  const ranks = [def.bonus, def.capstone, def.mastery].map((p, i) => p ? `<div><b>Rank ${'I'.repeat(i + 1)}</b> (${SUBCLASS_RANKS[i]}): ${p.blurb}</div>` : '').join('');
  return `<div class="terms"><div class="gain">${ranks}</div>${def.cost ? `<div class="lose bad"><b>Lose:</b> ${def.cost.blurb}</div>` : ''}`
    + `${asleep.length ? `<div class="asleep muted"><b>Goes dormant:</b> ${asleep.map((id) => getStampDef(id).name).join(', ')}</div>` : ''}</div>`;
}
