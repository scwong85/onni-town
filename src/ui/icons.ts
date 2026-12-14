/**
 * The UI icon set (graphics PR 4). Our own drawings, in the same hand as the Stamp glyphs: a 24×24 grid, a 2 px ink
 * line with round joins and one or two flat fills. Emoji rendered differently on every OS, so the HUD and menus use
 * these instead; flavour text may keep its emoji. Inline SVG: `icon('coin')` returns markup to drop into a template.
 */
const INK = 'var(--ink, #33415c)';

/** The drawing of each icon, inside a 24×24 view box. `currentColor` takes the text colour. */
const PATHS = {
  coin: `<circle cx="12" cy="12" r="8.5" fill="#f5c04a" stroke="${INK}"/><circle cx="12" cy="12" r="5.2" fill="none" stroke="#c98a1a"/><path d="M12 9v6" stroke="#c98a1a"/>`,
  heart: `<path d="M12 20s-7.5-4.6-7.5-10A4.1 4.1 0 0 1 12 7.6 4.1 4.1 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="#e0607e" stroke="${INK}"/>`,
  parcel: `<path d="M4 8l8-4 8 4v8l-8 4-8-4z" fill="#d9a066" stroke="${INK}"/><path d="M4 8l8 4 8-4M12 12v8" fill="none" stroke="${INK}"/><path d="M8 6l8 4" stroke="#f6efe3" stroke-width="1.6"/>`,
  satchel: `<path d="M5 9h14v10H5z" fill="#c8693c" stroke="${INK}"/><path d="M5 9l2-3h10l2 3M8 9a4 4 0 0 0 8 0" fill="none" stroke="${INK}"/><circle cx="12" cy="13" r="1" fill="${INK}"/>`,
  hand: `<path d="M8 13V6.5a1.4 1.4 0 0 1 2.8 0V11V5a1.4 1.4 0 0 1 2.8 0v6V6a1.4 1.4 0 0 1 2.8 0v7.5c0 4-2.4 6.5-5.6 6.5-2.4 0-3.6-1.2-5-3.4l-2-3.2a1.3 1.3 0 0 1 2.1-1.5z" fill="#ffd9b8" stroke="${INK}"/>`,
  throw: `<path d="M4 18C7 9 13 6 19 7" fill="none" stroke="${INK}" stroke-dasharray="2.4 2.6"/><path d="M15.5 4.5L19.5 7l-2.6 3.8" fill="none" stroke="${INK}"/><rect x="2.5" y="15.5" width="5" height="5" rx="1" fill="#d9a066" stroke="${INK}"/>`,
  drop: `<path d="M12 3v9" stroke="${INK}"/><path d="M8.5 9L12 12.5 15.5 9" fill="none" stroke="${INK}"/><rect x="7" y="14" width="10" height="6" rx="1.2" fill="#d9a066" stroke="${INK}"/><path d="M4 21h16" stroke="${INK}"/>`,
  sled: `<path d="M5 15h12l2-4" fill="none" stroke="${INK}"/><path d="M3 18h15a3 3 0 0 0 3-3" fill="none" stroke="${INK}"/><path d="M7 15v3M14 15v3" stroke="${INK}"/><rect x="6" y="10" width="9" height="5" rx="1" fill="#9fd4f0" stroke="${INK}"/>`,
  dash: `<path d="M3 8h8M2 12h10M3 16h8" stroke="${INK}"/><path d="M13 5l8 7-8 7z" fill="#9fd4f0" stroke="${INK}"/>`,
  paw: `<ellipse cx="12" cy="15.5" rx="4.4" ry="3.6" fill="#d9a066" stroke="${INK}"/><circle cx="6.5" cy="10.5" r="1.9" fill="#d9a066" stroke="${INK}"/><circle cx="10" cy="7" r="1.9" fill="#d9a066" stroke="${INK}"/><circle cx="14" cy="7" r="1.9" fill="#d9a066" stroke="${INK}"/><circle cx="17.5" cy="10.5" r="1.9" fill="#d9a066" stroke="${INK}"/>`,
  map: `<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="#f6efe3" stroke="${INK}"/><path d="M9 4v14M15 6v14" stroke="${INK}"/><path d="M5.5 12.5l2 1.5M17 10l1.8 1.8" stroke="#d9506a"/>`,
  quests: `<path d="M6 4h10a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2z" fill="#fbf4dc" stroke="${INK}"/><path d="M4 6a2 2 0 0 1 2-2v4H4zM9 9h6M9 12.5h6M9 16h4" fill="none" stroke="${INK}"/>`,
  settings: `<path d="M12 2.8l1.6 2.3 2.7-.7.5 2.8 2.6 1-1 2.6 1.9 2-2.4 1.6.3 2.8-2.8.2-1.1 2.6-2.3-1.6-2.3 1.6-1.1-2.6-2.8-.2.3-2.8-2.4-1.6 1.9-2-1-2.6 2.6-1 .5-2.8 2.7.7z" fill="#dfe6ee" stroke="${INK}" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="#fffaf2" stroke="${INK}"/>`,
  book: `<path d="M3 5.5c3-1.2 6-1.2 9 .5 3-1.7 6-1.7 9-.5V19c-3-1.2-6-1.2-9 .5-3-1.7-6-1.7-9-.5z" fill="#f6efe3" stroke="${INK}"/><path d="M12 6v13.5" stroke="${INK}"/><rect x="5" y="8" width="4.5" height="5" fill="#e0607e" stroke="${INK}" stroke-width="1.2"/>`,
  cart: `<path d="M3 6h3l2.2 9h10L20 8H7" fill="none" stroke="${INK}"/><rect x="8.5" y="8.5" width="9" height="5" fill="#d9a066" stroke="${INK}" stroke-width="1.4"/><circle cx="9.5" cy="18.5" r="1.7" fill="${INK}"/><circle cx="16.5" cy="18.5" r="1.7" fill="${INK}"/>`,
  star: `<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="#f5c04a" stroke="${INK}" stroke-linejoin="round"/>`,
  letter: `<rect x="3" y="6" width="18" height="12" rx="1.5" fill="#fffaf2" stroke="${INK}"/><path d="M3.5 7l8.5 6.5L20.5 7" fill="none" stroke="${INK}"/>`,
  express: `<rect x="4" y="4" width="16" height="16" rx="1" fill="#fffaf2" stroke="${INK}" stroke-dasharray="2 1.4"/><path d="M13 6.5L8.5 13H12l-1 4.5 4.5-6.5H12z" fill="#d9603b" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`,
  route: `<path d="M6 18c2-6 10-2 12-9" fill="none" stroke="${INK}" stroke-dasharray="2.2 2"/><circle cx="6" cy="18" r="3" fill="#6f8f4e" stroke="${INK}"/><circle cx="18" cy="8" r="3" fill="#6f8f4e" stroke="${INK}"/><path d="M5.3 16.9h1.2v2.4M17 7h1.6l-1.6 2.2h1.8" fill="none" stroke="#fffaf2" stroke-width="1.1"/>`,
  herd: `<circle cx="12" cy="12" r="7.5" fill="none" stroke="${INK}" stroke-dasharray="2.4 2"/><circle cx="12" cy="12" r="2.6" fill="#7a9a62" stroke="${INK}"/><circle cx="12" cy="4.5" r="1.8" fill="#f5c04a" stroke="${INK}" stroke-width="1.2"/><circle cx="5.5" cy="16" r="1.6" fill="#fffaf2" stroke="${INK}" stroke-width="1.2"/><circle cx="18.5" cy="16" r="1.6" fill="#fffaf2" stroke="${INK}" stroke-width="1.2"/>`,
  ram: `<path d="M3 14h7M2 10h6M4 18h5" stroke="${INK}" stroke-linecap="round"/><rect x="10" y="8" width="11" height="10" rx="2" fill="#5f6b78" stroke="${INK}"/><path d="M21 9.5l1.5-1.5M21 16.5l1.5 1.5" stroke="${INK}"/>`,
  brace: `<rect x="7" y="13" width="10" height="7" rx="1" fill="#c79a6a" stroke="${INK}"/><rect x="8" y="7" width="8" height="6" rx="1" fill="#d9b48a" stroke="${INK}"/><rect x="9" y="2.5" width="6" height="4.5" rx="1" fill="#e8c9a2" stroke="${INK}"/><path d="M3.5 6v12M20.5 6v12" stroke="#8a5a3c" stroke-width="2"/>`,
  board: `<rect x="3.5" y="4.5" width="17" height="15" rx="1.5" fill="#f6efe3" stroke="${INK}"/><circle cx="8" cy="10" r="2" fill="#c9932e" stroke="${INK}" stroke-width="1.2"/><circle cx="16" cy="14.5" r="2" fill="#c9932e" stroke="${INK}" stroke-width="1.2"/><path d="M9.6 11.2l4.8 2.2" stroke="${INK}" stroke-dasharray="1.6 1.4"/>`,
  weight: `<path d="M9 8a3 3 0 0 1 6 0" fill="none" stroke="${INK}"/><path d="M7 9h10l2.5 10.5h-15z" fill="#5f6b78" stroke="${INK}" stroke-linejoin="round"/><path d="M10 14h4" stroke="#dfe6ee" stroke-width="1.6"/>`,
  sun: `<circle cx="12" cy="12" r="4.6" fill="#ffd34d" stroke="${INK}"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7" stroke="${INK}"/>`,
  moon: `<path d="M17.5 14.5A7 7 0 0 1 9.5 6.5a7 7 0 1 0 8 8z" fill="#f3e6a8" stroke="${INK}" stroke-linejoin="round"/>`,
  pin: `<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" fill="#e0607e" stroke="${INK}"/><circle cx="12" cy="10" r="2.4" fill="#fff" stroke="${INK}"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18" stroke="currentColor"/>`,
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

/** Inline SVG for an icon. Sized by the font (1.15em) unless a size in px is given. */
export function icon(name: IconName, size?: number): string {
  const s = size ? ` width="${size}" height="${size}"` : '';
  return `<svg class="ic ic-${name}" viewBox="0 0 24 24"${s} fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}

/** The coin, for prices and purses. */
export const COIN = icon('coin');
