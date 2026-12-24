import * as THREE from 'three';
import type { Mood } from '../sim/stage';
import type { Face } from './face';

/**
 * Painted faces (the courier revamp, after the research mock-ups' tools/blender/mockups/faces.py): eyes, brows, mouth
 * and cheeks drawn on a canvas and shown on the head as a texture, instead of decal meshes.
 *
 * A cell is the front of the head projected flat, in the same Head-local metres as the head mesh's UVs
 * (tools/blender/courier.py: FACE_SPAN, FACE_CX, FACE_CY): the eyes at y -0.07, x +-0.175; the mouth at y -0.215. Each
 * cell starts as plain skin, so its edges (where the back of the head samples) are skin too.
 *
 * Townsfolk get one cell. A courier gets an atlas of eight: the five expressions and closed-eye blinks of the three
 * that blink; character.ts moves the texture offset to switch between them (no extra meshes or draw calls).
 * Textures are cached by face, skin and hair, so identical faces share one.
 */
const SPAN = 0.72, CX = 0, CY = -0.06;
const INK = '#2a2236';
const EY = -0.07, EX = 0.175, MY = -0.215;

/** What a cell shows: a face (already changed for its expression), a shocked look (oops), eyes closed (a blink). */
interface CellSpec { face: Face; shock?: boolean; closed?: boolean; mood?: MoodPaint; talk?: boolean }

type MoodMouth = 'warm' | 'frown' | 'wobble' | 'tight' | 'scowl' | 'gasp' | 'smirk' | 'side' | 'skew' | 'grit' | 'firm' | 'grin' | 'laugh' | 'say' | 'saysad' | 'shout';
/**
 * A mood on top of somebody's own face: their eyes, brows and lips stay theirs, and this moves them. Lengths are in
 * face metres; `lid` is how much of the eye the upper lid covers (0-1), `slope` lowers it at the nose (+) or at the
 * temple (-); `brow` is [at the nose, at the temple], `cock` lifts only their left one. `nod` and `tilt` turn the head
 * (radians; a nod is down).
 */
export interface MoodPaint {
  shut?: 'laugh' | 'wince'; shock?: boolean; lid?: number; under?: number; slope?: number; gaze?: [number, number];
  brow?: [number, number]; cock?: number; mouth?: MoodMouth; talk?: MoodMouth;
  tears?: boolean; sweat?: boolean; blush?: boolean; bags?: boolean; nod?: number; tilt?: number;
}
export const MOOD_PAINT: Record<Mood, MoodPaint> = {
  calm: {},
  warm: { under: 0.16, brow: [0.01, 0.004], mouth: 'warm', talk: 'grin', tilt: 0.07 },
  happy: { shut: 'laugh', brow: [0.016, 0.01], mouth: 'grin', talk: 'laugh', nod: -0.08 },
  sad: { lid: 0.2, slope: -0.03, gaze: [0, -0.016], brow: [0.03, -0.016], mouth: 'frown', talk: 'saysad', nod: 0.16, tilt: 0.05 },
  crying: { lid: 0.24, slope: -0.035, gaze: [0, -0.008], brow: [0.038, -0.018], mouth: 'wobble', talk: 'saysad', tears: true, blush: true, nod: 0.12 },
  angry: { lid: 0.2, slope: 0.045, brow: [-0.042, 0.018], mouth: 'scowl', talk: 'shout', nod: 0.05 },
  worried: { gaze: [0.012, -0.004], brow: [0.032, -0.012], mouth: 'wobble', talk: 'saysad', sweat: true, nod: 0.03, tilt: -0.05 },
  shocked: { shock: true, brow: [0.034, 0.026], mouth: 'gasp', talk: 'gasp', nod: -0.1 },
  stern: { lid: 0.24, slope: 0.014, brow: [-0.024, 0.002], mouth: 'tight', talk: 'say', nod: 0.04 },
  sly: { lid: 0.3, gaze: [0.022, 0], brow: [-0.012, 0.006], cock: 0.026, mouth: 'smirk', talk: 'say', tilt: 0.09 },
  thinking: { gaze: [0.024, 0.022], brow: [0.004, 0.002], cock: 0.016, mouth: 'side', talk: 'say', nod: -0.08, tilt: 0.1 },
  shy: { lid: 0.16, gaze: [-0.022, -0.02], brow: [0.026, -0.006], mouth: 'wobble', talk: 'say', blush: true, nod: 0.12, tilt: -0.09 },
  brave: { brow: [-0.026, 0.018], mouth: 'firm', talk: 'shout', nod: -0.06 },
  tired: { lid: 0.42, slope: -0.012, gaze: [0, -0.012], brow: [0.006, -0.014], mouth: 'tight', talk: 'say', bags: true, nod: 0.13 },
  doubt: { lid: 0.28, gaze: [0.012, 0], brow: [-0.02, 0.002], cock: 0.036, mouth: 'skew', talk: 'say', tilt: -0.09 },
  wince: { shut: 'wince', brow: [-0.034, 0.004], mouth: 'grit', talk: 'grit', sweat: true, nod: 0.1 },
};

/** The courier atlas, 4 x 2 cells: the cell for each expression, and for its blink. */
export const ATLAS_COLS = 4, ATLAS_ROWS = 2;
export const ATLAS_CELLS = ['neutral', 'happy', 'oops', 'effort', 'sleepy', 'neutral_blink', 'oops_blink', 'effort_blink'] as const;
export type AtlasCell = (typeof ATLAS_CELLS)[number];

/** A townsperson's face cell, and a courier's atlas cell, in pixels. */
export const TOWN_CELL = 160, COURIER_CELL = 256;

/** A face for characters given none (couriers in endless play): the doll's own calm look. */
export const DEFAULT_FACE: Face = { eyes: 'round', iris: '#5a7aa8', brows: 'thin', mouth: 'smile' };

type RGB = [number, number, number];
/** A colour as sRGB bytes (THREE.Color keeps linear values; the canvas wants the hex's own numbers). */
const rgb = (hex: string): RGB => { const h = new THREE.Color(hex).getHex(); return [(h >> 16) & 255, (h >> 8) & 255, h & 255]; };
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mul = (c: RGB, k: number): RGB => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
type Pt = [number, number];

/** Drawing in face metres inside one cell of a canvas. */
class Cell {
  constructor(readonly g: CanvasRenderingContext2D, readonly ox: number, readonly oy: number, readonly C: number) {}
  P(x: number, y: number): Pt { return [this.ox + (0.5 + (x - CX) / SPAN) * this.C, this.oy + (0.5 - (y - CY) / SPAN) * this.C]; }
  m(v: number): number { return (v / SPAN) * this.C; }
  path(pts: Pt[]): void {
    const g = this.g;
    g.beginPath();
    pts.forEach(([x, y], i) => { const [px, py] = this.P(x, y); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.closePath();
  }
  poly(pts: Pt[], fill: string): void { this.path(pts); this.g.fillStyle = fill; this.g.fill(); }
  ellipse(cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0): void {
    const [px, py] = this.P(cx, cy);
    this.g.beginPath();
    this.g.ellipse(px, py, Math.max(0.1, this.m(rx)), Math.max(0.1, this.m(ry)), rot, 0, Math.PI * 2);
    this.g.fillStyle = fill;
    this.g.fill();
  }
  /** A soft round spot (a radial gradient squashed to an ellipse): blush, stubble, shadows. */
  soft(cx: number, cy: number, rx: number, ry: number, color: RGB, alpha: number): void {
    const g = this.g;
    const [px, py] = this.P(cx, cy);
    g.save();
    g.translate(px, py);
    g.scale(1, ry / rx);
    const r = this.m(rx);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, css(color, alpha));
    grad.addColorStop(0.55, css(color, alpha * 0.7));
    grad.addColorStop(1, css(color, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  /** A tapered stroke along pts: w0 at the start, w1 at the end, wmid in the middle (metres). */
  stroke(pts: Pt[], w0: number, w1 = w0, fill = INK, wmid?: number): void {
    const n = pts.length;
    const left: Pt[] = [], right: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const w = wmid === undefined ? w0 + (w1 - w0) * t : t < 0.5 ? w0 + (wmid - w0) * t * 2 : wmid + (w1 - wmid) * (t * 2 - 1);
      const [x, y] = pts[i]!;
      const [x0, y0] = pts[Math.max(0, i - 1)]!, [x1, y1] = pts[Math.min(n - 1, i + 1)]!;
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      left.push([x + (nx * w) / 2, y + (ny * w) / 2]);
      right.push([x - (nx * w) / 2, y - (ny * w) / 2]);
    }
    this.poly([...left, ...right.reverse()], fill);
  }
}

const arc = (cx: number, cy: number, w: number, h: number, n: number, a0: number, a1: number): Pt[] =>
  Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return [cx + Math.cos(a) * w, cy + Math.sin(a) * h] as Pt; });

/** An open anime eye: a shaped white, a gradient iris with a rim and pupil, lash shadow, a thick upper lash with a
 * flick at the outer corner, a short lower lash and highlights. */
function eyeOpen(c: Cell, f: Face, cx: number, sx: number, style: string, shock: boolean, mood: MoodPaint = {}): void {
  const wide = style === 'wide' || shock;
  let ew = wide ? 0.145 : 0.13, eh = wide ? 0.17 : 0.155;
  if (style === 'narrow') { ew = 0.12; eh = 0.065; }
  if (style === 'sleepy') eh = 0.15;
  if (style === 'dot') { ew = 0.07; eh = 0.085; }
  const cy = EY;
  let pts: Pt[] = [];
  for (let i = 0; i < 40; i++) {
    const t = (2 * Math.PI * i) / 40, co = Math.cos(t), s = Math.sin(t);
    const x = cx + sx * Math.sign(co) * Math.abs(co) ** 0.8 * (ew / 2);
    const top = s > 0;
    let y = cy + Math.sign(s) * Math.abs(s) ** 0.85 * (top ? eh / 2 : (eh / 2) * 0.92);
    if (top) y -= 0.012 * (((x - cx) * sx) / (ew / 2)) * s; // the outer side lower
    pts.push([x, y]);
  }
  if (mood.lid || mood.slope || mood.under) {
    const low = cy - eh / 2 + eh * 0.92 * (mood.under ?? 0);
    pts = pts.map(([x, y]) => {
      const lidAt = cy + eh / 2 - eh * (mood.lid ?? 0) + (mood.slope ?? 0) * (((x - cx) * sx) / (ew / 2)) * (eh / 0.155);
      return [x, Math.max(low, Math.min(y, Math.max(lidAt, cy - eh * 0.2)))] as Pt;
    });
  }
  const lid = cy + (eh / 2) * 0.05;
  if (style === 'sleepy') pts = pts.map(([x, y]) => [x, Math.min(y, lid)] as Pt);
  const iris = rgb(f.iris ?? '#5a4a3a');
  const g = c.g;
  g.save();
  c.path(pts);
  g.clip();
  c.poly(pts, '#fffbf7');
  if (style === 'dot') {
    c.ellipse(cx + (mood.gaze?.[0] ?? 0) * 0.5, cy - 0.004 + (mood.gaze?.[1] ?? 0) * 0.5, ew * 0.42, eh * 0.45, INK);
  } else {
    let irx = ew * 0.36, iry = eh * 0.43;
    if (shock) { irx = ew * 0.24; iry = eh * 0.28; }
    if (style === 'narrow') { irx = ew * 0.26; iry = eh * 0.55; }
    const k = eh / 0.155, icx = cx - sx * 0.004 + (mood.gaze?.[0] ?? 0), icy = cy - eh * 0.06 + (mood.gaze?.[1] ?? 0) * k;
    const [, top] = c.P(icx, icy + iry), [, bot] = c.P(icx, icy - iry);
    const grad = g.createLinearGradient(0, top, 0, bot);
    grad.addColorStop(0, css(mul(iris, 0.38)));
    grad.addColorStop(0.5, css(iris));
    grad.addColorStop(1, css(mix(mul(iris, 1.25), [255, 255, 255], 0.35)));
    c.ellipse(icx, icy, irx, iry, grad);
    // the iris rim: darker toward the edge
    const [px, py] = c.P(icx, icy);
    g.save();
    g.translate(px, py);
    g.scale(1, iry / irx);
    const R = c.m(irx);
    const rim = g.createRadialGradient(0, 0, R * 0.78, 0, 0, R);
    rim.addColorStop(0, css(mul(iris, 0.3), 0));
    rim.addColorStop(1, css(mul(iris, 0.3), 0.75));
    g.fillStyle = rim;
    g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
    g.restore();
    c.ellipse(icx, icy - iry * 0.12, irx * 0.48, iry * 0.55, css(mul(iris, 0.3))); // the pupil
    // lash shadow over the top third
    const [, ytop] = c.P(cx, cy + eh / 2), [, ymid] = c.P(cx, cy + eh / 2 - eh * 0.4);
    const sh = g.createLinearGradient(0, ytop, 0, ymid);
    sh.addColorStop(0, css(mul(iris, 0.3), 0.55));
    sh.addColorStop(1, css(mul(iris, 0.3), 0));
    g.fillStyle = sh;
    g.fillRect(c.P(cx - ew, 0)[0] - 4, ytop - 4, c.m(ew * 2) + 8, ymid - ytop + 4);
    // highlights
    const big = shock ? 0.012 : 0.018;
    c.ellipse(icx - 0.022, icy + 0.032, big * 0.8, big, '#ffffff');
    c.ellipse(icx + 0.02, icy - 0.03, 0.008, 0.008, 'rgba(255,255,255,0.9)');
    if (wide && !shock) c.ellipse(icx + 0.005, icy + 0.045, 0.005, 0.005, 'rgba(255,255,255,0.8)');
  }
  g.restore();
  // the upper lash line: along the top edge, thicker toward the outer corner, with a flick
  let topEdge = (mood.lid || mood.slope ? pts.slice(0, 21) : pts.filter(([, y]) => y >= cy - 0.004)).sort((a, b) => (a[0] - cx) * sx - (b[0] - cx) * sx);
  if (style === 'sleepy') topEdge = [[cx - (sx * ew) / 2, lid], [cx, lid + 0.004], [cx + (sx * ew) / 2, lid - 0.004]];
  const lash = css(mix(rgb(INK), [0, 0, 0], 0.2));
  if (topEdge.length < 3) return;
  c.stroke(topEdge, 0.008, style === 'narrow' ? 0.03 : 0.022, lash, 0.017);
  const [ox, oy] = topEdge[topEdge.length - 1]!;
  c.stroke([[ox - sx * 0.012, oy + 0.006], [ox + sx * 0.012, oy + 0.008], [ox + sx * 0.03, oy + 0.022]], 0.016, 0.003, lash);
  if (f.lashes && topEdge.length > 9) {
    for (let k = 0; k < 2; k++) {
      const [bx, by] = topEdge[topEdge.length - 3 - k * 4]!;
      c.stroke([[bx, by + 0.006], [bx + sx * 0.016, by + 0.026]], 0.008, 0.002, lash);
    }
  }
  if (style === 'narrow') c.stroke([[cx - sx * ew * 0.4, cy + eh * 0.95], [cx, cy + eh * 1.1], [cx + sx * ew * 0.45, cy + eh * 0.85]], 0.004, 0.007, 'rgba(50,40,64,0.6)');
  const bottom = pts.filter(([x, y]) => y < cy - eh * 0.25 && (x - cx) * sx > -ew * 0.1).sort((a, b) => (a[0] - cx) * sx - (b[0] - cx) * sx);
  if (bottom.length > 2) c.stroke(bottom.map(([x, y]) => [x, y - 0.004] as Pt), 0.002, 0.007, 'rgba(34,27,43,0.65)');
}

/** Closed happy arcs. */
function eyeSmile(c: Cell, f: Face, cx: number, sx: number): void {
  let pts = arc(cx, EY - 0.025, 0.062, 0.05, 18, Math.PI * 0.98, Math.PI * 0.02);
  if (sx < 0) pts = pts.map(([x, y]) => [cx - (x - cx), y] as Pt).reverse();
  c.stroke(pts, 0.006, 0.006, INK, 0.02);
  const [ox, oy] = pts[pts.length - 1]!;
  c.stroke([[ox, oy + 0.004], [ox + sx * 0.022, oy + 0.014]], 0.012, 0.003);
  if (f.lashes) for (const k of [0.75, 0.55]) {
    const x = cx + sx * 0.062 * Math.cos(Math.PI * (1 - k)), y = EY - 0.025 + 0.05 * Math.sin(Math.PI * k);
    c.stroke([[x, y + 0.006], [x + sx * 0.012, y + 0.024]], 0.008, 0.002);
  }
}

/** A blink: the lid shut, a soft downward curve with the outer flick. */
function eyeClosed(c: Cell, f: Face, cx: number, sx: number): void {
  let pts = arc(cx, EY + 0.012, 0.062, 0.03, 16, Math.PI * 1.02, Math.PI * 1.98);
  if (sx < 0) pts = pts.map(([x, y]) => [cx - (x - cx), y] as Pt).reverse();
  c.stroke(pts, 0.006, 0.012, INK, 0.016);
  const [ox, oy] = pts[pts.length - 1]!;
  c.stroke([[ox - sx * 0.006, oy], [ox + sx * 0.02, oy + 0.012]], 0.012, 0.003);
  if (f.lashes) c.stroke([[cx + sx * 0.035, EY - 0.012], [cx + sx * 0.045, EY - 0.03]], 0.006, 0.002);
}

/** Eyes squeezed shut: > <. */
function eyeWince(c: Cell, cx: number, sx: number): void {
  c.stroke([[cx + sx * 0.055, EY + 0.034], [cx - sx * 0.05, EY - 0.004], [cx + sx * 0.05, EY - 0.036]], 0.008, 0.008, INK, 0.018);
}

function brows(c: Cell, style: string, cx: number, sx: number, hair: RGB, mood?: MoodPaint): void {
  if (style === 'none') { if (!mood?.brow) return; style = 'thin'; }
  const col = css(mul(hair, 0.75));
  const y = EY + 0.135;
  let pts: Pt[] = style === 'worried'
    ? [[cx - sx * 0.055, y + 0.012], [cx, y + 0.002], [cx + sx * 0.06, y - 0.018]]
    : [[cx - sx * 0.055, y - 0.004], [cx, y + 0.012], [cx + sx * 0.06, y + 0.002]];
  if (style === 'arched') pts = [[cx - sx * 0.055, y - 0.006], [cx + sx * 0.005, y + 0.024], [cx + sx * 0.065, y - 0.004]];
  if (mood?.brow) {
    const [inner, outer] = mood.brow, up = sx > 0 ? mood.cock ?? 0 : 0;
    // An angry brow comes down on the eye and in towards the nose; the raised one arches.
    pts = [[cx - sx * (0.055 - Math.min(0, inner) * 0.25), y - 0.002 + inner + up * 0.7], [cx, y + 0.01 + (inner + outer) * 0.4 + up * 1.15], [cx + sx * 0.062, y + outer + up * 0.8]];
  }
  const w = style === 'thick' ? 0.022 : style === 'bushy' ? 0.034 : mood?.brow ? 0.017 : 0.011;
  c.stroke(pts, w, w * 0.35, col, w);
}

/** The mouths of moods. */
function moodMouth(c: Cell, f: Face, style: MoodMouth): void {
  const lip = f.lips ? css(mul(rgb(f.lips), 0.75)) : 'rgb(106,58,58)';
  const dark = 'rgb(120,40,56)', tongue = 'rgb(240,128,140)';
  const line = (pts: Pt[], w = 0.009) => c.stroke(pts, 0.004, 0.004, lip, w);
  /** An open mouth: `w` half wide, from `up` above the middle to `down` below it; its corners at `edge`. */
  const open = (w: number, up: number, down: number, edge: number, teeth = false) => {
    const pts: Pt[] = [...arc(0, MY + edge, w, up - edge, 12, Math.PI, 0), ...arc(0, MY + edge, w, -(down + edge), 14, 0, Math.PI).slice(1, -1)];
    c.poly(pts, dark);
    c.g.save(); c.path(pts); c.g.clip();
    c.ellipse(0, MY - down, w * 0.62, (up + down) * 0.32, tongue);
    if (teeth) c.poly([[-w, MY + up + 0.01], [w, MY + up + 0.01], [w, MY + up - 0.012], [-w, MY + up - 0.012]], '#ffffff');
    c.g.restore();
    c.stroke([...pts, pts[0]!], 0.006, 0.006, f.lips ? lip : INK);
  };
  // Larger than a resting mouth: a mood has to read from across a street.
  const [mx, my] = c.P(0, MY);
  c.g.save(); c.g.translate(mx, my); c.g.scale(1.4, 1.4); c.g.translate(-mx, -my);
  switch (style) {
    case 'warm': line(arc(0, MY + 0.03, 0.05, 0.038, 14, Math.PI * 1.1, Math.PI * 1.9), 0.01); break;
    case 'frown': line(arc(0, MY - 0.03, 0.044, 0.034, 14, Math.PI * 0.88, Math.PI * 0.12), 0.01); break;
    case 'scowl': line([[-0.05, MY - 0.018], [-0.03, MY + 0.002], [0, MY + 0.007], [0.03, MY + 0.002], [0.05, MY - 0.018]], 0.013); break;
    case 'wobble': line(Array.from({ length: 21 }, (_, i) => { const t = i / 20 - 0.5; return [t * 0.085, MY + Math.sin(t * 19) * 0.007 - t * t * 0.05] as Pt; }), 0.009); break;
    case 'tight': line([[-0.042, MY - 0.005], [0, MY + 0.001], [0.042, MY - 0.005]], 0.01); break;
    case 'firm': line([[-0.044, MY + 0.002], [0, MY - 0.004], [0.034, MY + 0.002], [0.046, MY + 0.012]], 0.012); break;
    case 'side': line([[0.008, MY], [0.03, MY + 0.004], [0.052, MY - 0.002]], 0.01); break;
    case 'skew': line([[-0.042, MY - 0.012], [0, MY - 0.002], [0.044, MY + 0.012]], 0.01); break;
    case 'smirk': line([[-0.036, MY - 0.004], [0, MY - 0.01], [0.034, MY + 0.004], [0.052, MY + 0.024]], 0.011); c.stroke([[0.052, MY + 0.032], [0.06, MY + 0.014]], 0.004, 0.003, lip); break;
    case 'grit': {
      const box: Pt[] = [[-0.048, MY + 0.016], [0.048, MY + 0.016], [0.042, MY - 0.02], [-0.042, MY - 0.02]];
      c.poly(box, '#ffffff');
      c.stroke([[-0.044, MY - 0.002], [0.044, MY - 0.002]], 0.004);
      for (const x of [-0.022, 0, 0.022]) c.stroke([[x, MY + 0.015], [x, MY - 0.019]], 0.003);
      c.stroke([...box, box[0]!], 0.007);
      break;
    }
    case 'gasp': open(0.027, 0.026, 0.04, 0); break;
    case 'say': open(0.03, 0.01, 0.022, 0.002); break;
    case 'saysad': open(0.034, 0.014, 0.018, -0.012); break;
    case 'grin': open(0.045, 0.016, 0.03, 0.014, true); break;
    case 'laugh': open(0.056, 0.018, 0.052, 0.016, true); break;
    case 'shout': open(0.05, 0.022, 0.036, -0.004, true); break;
  }
  c.g.restore();
}

/** What a mood adds to the skin: a deep blush, tired eyes, tears, a drop of sweat. */
function moodMarks(c: Cell, mood: MoodPaint, skin: RGB): void {
  if (mood.blush) for (const sx of [-1, 1]) c.soft(sx * 0.225, -0.165, 0.1, 0.055, [255, 95, 110], 0.6);
  if (mood.bags) for (const sx of [-1, 1]) c.stroke(arc(sx * EX, EY - 0.07, 0.05, 0.022, 12, Math.PI * 1.1, Math.PI * 1.9), 0.003, 0.003, css(mul(skin, 0.66), 0.8), 0.009);
}
function moodDrops(c: Cell, mood: MoodPaint): void {
  const water = 'rgba(150,212,250,0.95)', rim = 'rgba(70,130,190,0.9)';
  const drop = (x: number, y: number, r: number) => {
    const pts: Pt[] = [[x, y + r * 2.3], ...arc(x, y, r, r, 14, Math.PI * 0.12, -Math.PI * 1.12)];
    c.poly(pts, water); c.stroke([...pts, pts[0]!], 0.004, 0.004, rim);
    c.ellipse(x - r * 0.3, y, r * 0.25, r * 0.4, '#ffffff');
  };
  if (mood.tears) for (const sx of [-1, 1]) {
    c.stroke([[sx * (EX + 0.02), EY - 0.07], [sx * (EX + 0.028), EY - 0.12], [sx * (EX + 0.03), EY - 0.165]], 0.014, 0.018, water);
    drop(sx * (EX + 0.03), EY - 0.185, 0.016);
  }
  if (mood.sweat) drop(0.285, 0.03, 0.016);
}

function mouth(c: Cell, f: Face): void {
  const style = f.mouth ?? 'smile';
  const lip = f.lips ? css(mul(rgb(f.lips), 0.75)) : 'rgb(106,58,58)';
  const dark = 'rgb(120,40,56)';
  if (style === 'smile') c.stroke(arc(0, MY + 0.03, 0.034, 0.03, 14, Math.PI * 1.15, Math.PI * 1.85), 0.004, 0.004, lip, 0.008);
  else if (style === 'grin') {
    const pts: Pt[] = [[-0.045, MY + 0.012], ...arc(0, MY + 0.012, 0.045, 0.05, 16, Math.PI, 2 * Math.PI).slice(1, -1), [0.045, MY + 0.012]];
    c.poly(pts, dark);
    c.ellipse(0, MY - 0.022, 0.026, 0.014, 'rgb(240,128,140)');
    c.poly([[-0.038, MY + 0.012], [0.038, MY + 0.012], [0.033, MY], [-0.033, MY]], '#ffffff');
    c.stroke([...pts, pts[0]!], 0.005, 0.005);
  } else if (style === 'cat') {
    for (const s of [-1, 1]) c.stroke(arc(s * 0.02, MY + 0.008, 0.02, 0.018, 10, Math.PI * 1.05, Math.PI * 1.95), 0.005, 0.005, lip, 0.007);
  } else if (style === 'flat') c.stroke([[-0.035, MY], [0, MY - 0.003], [0.035, MY]], 0.004, 0.004, lip, 0.008);
  else if (style === 'o') {
    c.ellipse(0, MY - 0.004, 0.025, 0.03, INK);
    c.ellipse(0, MY - 0.004, 0.02, 0.025, dark);
  } else if (style === 'smirk') {
    c.stroke([[-0.03, MY - 0.002], [0, MY - 0.006], [0.025, MY + 0.002], [0.038, MY + 0.014]], 0.004, 0.004, lip, 0.008);
    c.stroke([[0.04, MY + 0.02], [0.044, MY + 0.008]], 0.004, 0.002, lip);
  }
  if (f.lips && style !== 'grin' && style !== 'o') c.ellipse(0, MY - 0.018, 0.026, 0.011, css(rgb(f.lips), 0.8));
}

function cheeks(c: Cell, f: Face, skin: RGB, hair: RGB): void {
  if (f.stubble) c.soft(0, -0.34, 0.34, 0.2, mix(skin, hair, 0.45), 0.55);
  if (f.blush) {
    for (const sx of [-1, 1]) c.soft(sx * 0.255, -0.155, 0.075, 0.04, [255, 130, 140], 0.55);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { // anime blush hatching
      const x = sx * (0.225 + k * 0.025);
      c.stroke([[x + 0.008, -0.14], [x - 0.006, -0.165]], 0.004, 0.003, 'rgba(235,110,120,0.8)');
    }
  }
  if (f.freckles) {
    const fc = css(mul(skin, 0.68), 0.85);
    for (const sx of [-1, 1]) for (const [dx, dy, r] of [[0, 0, 0.007], [0.035, 0.018, 0.006], [0.03, -0.022, 0.0065], [0.065, -0.002, 0.005], [-0.025, 0.012, 0.005]] as const) {
      c.ellipse(sx * (0.215 + dx), -0.15 + dy, r, r, fc);
    }
  }
  if (f.wrinkles) {
    const w = css(mul(skin, 0.72), 0.85);
    for (const sx of [-1, 1]) {
      for (const k of [-1, 0, 1]) c.stroke([[sx * 0.255, EY + k * 0.012], [sx * 0.29, EY + k * 0.022]], 0.004, 0.002, w);
      c.stroke([[sx * 0.085, -0.17], [sx * 0.105, -0.205], [sx * 0.1, -0.24]], 0.005, 0.002, w);
    }
  }
  // the nose: a small soft tick (the head's nose bump does the rest); a fuller one for `nose`
  if (f.nose) {
    c.soft(0.01, -0.14, 0.03, 0.022, mul(skin, 0.8), 0.6);
    c.stroke([[-0.012, -0.152], [0, -0.158], [0.014, -0.15]], 0.004, 0.006, css(mul(skin, 0.6), 0.9));
  } else c.stroke([[0.004, -0.128], [-0.004, -0.145]], 0.006, 0.004, css(mul(skin, 0.72), 0.8));
}

function paintCell(c: Cell, spec: CellSpec, skinHex: string, hairHex: string): void {
  const f = spec.face, skin = rgb(skinHex), hair = rgb(hairHex);
  c.g.fillStyle = css(skin);
  c.g.fillRect(c.ox, c.oy, c.C, c.C);
  const m = spec.mood;
  cheeks(c, f, skin, hair);
  if (m) moodMarks(c, m, skin);
  for (const sx of [-1, 1]) {
    const cx = sx * EX;
    if (m?.shut === 'laugh') eyeSmile(c, f, cx, sx);
    else if (m?.shut === 'wince') eyeWince(c, cx, sx);
    else if (spec.closed) eyeClosed(c, f, cx, sx);
    else if (f.eyes === 'smile') eyeSmile(c, f, cx, sx);
    else eyeOpen(c, f, cx, sx, f.eyes, !!spec.shock, m);
    brows(c, f.brows ?? 'thin', cx, sx, hair, m);
  }
  const lips = spec.talk ? m?.talk ?? 'say' : m?.mouth;
  if (lips) moodMouth(c, f, lips); else mouth(c, f);
  if (m) moodDrops(c, m);
}

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture => {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  if (g) draw(g);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // the head's UVs come from glTF (v down)
  t.anisotropy = 4;
  return t;
};

const cache = new Map<string, THREE.Texture>();
const keyOf = (f: Face, skin: string, hair: string) => JSON.stringify([f.eyes, f.iris, f.brows, f.mouth, f.lashes, f.lips, f.freckles, f.blush, f.nose, f.wrinkles, f.stubble, skin, hair]);

/** One painted face (townsfolk, passers-by, a courier without expressions). */
export function faceTexture(f: Face, skin: string, hair: string): { key: string; texture: THREE.Texture } {
  const key = `one|${keyOf(f, skin, hair)}`;
  let t = cache.get(key);
  if (!t) {
    t = canvasTex(TOWN_CELL, TOWN_CELL, (g) => paintCell(new Cell(g, 0, 0, TOWN_CELL), { face: f }, skin, hair));
    cache.set(key, t);
  }
  return { key, texture: t };
}

/** Somebody's face in a mood: painted when it is first wanted, and kept. A blink and a moving mouth are pictures of their own. */
export function moodTexture(f: Face, skin: string, hair: string, mood: Mood, closed = false, talk = false): { key: string; texture: THREE.Texture } {
  const m = MOOD_PAINT[mood];
  if (m.shut) closed = false;
  const key = `mood|${mood}|${closed ? 1 : 0}${talk ? 1 : 0}|${keyOf(f, skin, hair)}`;
  let t = cache.get(key);
  if (!t) {
    // Laughing or half-shut eyes can't show what they feel: those people open them for it.
    const eyes = mood === 'calm' ? f.eyes : f.eyes === 'smile' || (m.shock && f.eyes === 'narrow') || (f.eyes === 'sleepy' && mood !== 'tired') ? 'round' : f.eyes;
    const C = COURIER_CELL;
    t = canvasTex(C, C, (g) => paintCell(new Cell(g, 0, 0, C), { face: { ...f, eyes }, shock: m.shock, closed, talk, mood: m }, skin, hair));
    cache.set(key, t);
  }
  return { key, texture: t };
}

/**
 * A courier's expression atlas. `faceFor` changes the base face for an expression (character.ts); the cells follow
 * ATLAS_CELLS.
 */
export function atlasTexture(base: Face, skin: string, hair: string, faceFor: (f: Face, e: string) => Face): THREE.Texture {
  const key = `atlas|${keyOf(base, skin, hair)}`;
  let t = cache.get(key);
  if (!t) {
    const C = COURIER_CELL;
    t = canvasTex(C * ATLAS_COLS, C * ATLAS_ROWS, (g) => {
      ATLAS_CELLS.forEach((name, i) => {
        const [e, blink] = name.split('_') as [string, string | undefined];
        const cell = new Cell(g, (i % ATLAS_COLS) * C, Math.floor(i / ATLAS_COLS) * C, C);
        g.save();
        g.beginPath(); g.rect(cell.ox, cell.oy, C, C); g.clip();
        paintCell(cell, { face: faceFor(base, e), shock: e === 'oops', closed: !!blink }, skin, hair);
        g.restore();
      });
    });
    cache.set(key, t);
  }
  return t;
}

/** Point a (cloned) atlas texture at one of its cells. */
export function showCell(t: THREE.Texture, cell: AtlasCell): void {
  const i = ATLAS_CELLS.indexOf(cell);
  t.repeat.set(1 / ATLAS_COLS, 1 / ATLAS_ROWS);
  t.offset.set((i % ATLAS_COLS) / ATLAS_COLS, Math.floor(i / ATLAS_COLS) / ATLAS_ROWS);
}
