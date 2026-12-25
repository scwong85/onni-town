import { isFineLine, LINE, movesIn } from '../sim/lines';
import { icon } from './icons';
import { bindingLabel } from '../input/keymap';
import { getNpcDef, getParcelDef } from '../sim/content';
import { cracksOf, puffsOf } from '../sim/parcels';
import { TICK_RATE } from '../sim/constants';
import { dayFraction } from '../sim/day';
import { level } from '../sim/level';
import { describeStop } from '../sim/routines';
import type { ViewParcel, ViewState } from '../sim/view';
import { canGiveBack, keeperRoom, perksOf, townNow } from '../sim/world';
import { riddleFor } from './quests';
import { findsLying, nearestFind } from '../sim/finds';
import type { Device } from '../input';

/** The list's help line, in the device's own words (graphics PR 1: phones had keyboard and pad keys). */
export const deliveryHelp = (device: Device): string =>
  device === 'touch' ? 'tap a row to follow · ✕ return to sender'
  : followHelp(device === 'gamepad' ? padName(bindingLabel('follow', 'gamepad')) : bindingLabel('follow'));
const padName = (k: string): string => (/^[▲▼◀▶]$/.test(k) ? `d-pad ${k}` : k);
const followHelp = (k: string): string => `${k ? `${k}: follow · hold: return · ` : ''}✕ return to sender`;

/** Where a point is on screen: x, y in pixels; `behind` when it is behind the camera. */
export type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

const ICON = { hands: icon('hand'), cart: icon('cart'), bag: icon('satchel'), pet: icon('paw') } as const;
const TINTS = ['#f2b705', '#4cb8c4', '#d9506a', '#7a5ad9', '#5aa05a', '#e07b39'];
/** Graphics PR 9: the Okabe–Ito colours, told apart with the common kinds of colour blindness. */
const SAFE_TINTS = ['#e69f00', '#56b4e9', '#009e73', '#f0e442', '#0072b2', '#d55e00'];
let tints = TINTS;
let numbered = false;
/** Colour-blind-safe delivery colours, with each row's number on its edge arrow (settings, Accessibility). */
export function setColourSafe(on: boolean): void { tints = on ? SAFE_TINTS : TINTS; numbered = on; }
const dueWords = (left: number): string => (left < 0 ? 'late' : left < 0.05 ? 'due very soon' : left < 0.15 ? 'due soon' : 'due later');

/**
 * Which parcel the "Deliver to" card follows by itself: the nearest one whose recipient is known, not the one taken first.
 * It stays on the current one unless another is clearly closer (`margin` metres), so near-equal parcels do not flicker.
 */
export function pickFollow(items: readonly { uid: number; dist: number; riddle: boolean }[], current: number | null, margin = 3): number | null {
  const known = items.filter((i) => !i.riddle);
  let best: (typeof known)[number] | undefined;
  for (const i of known) if (!best || i.dist < best.dist) best = i;
  const cur = known.find((i) => i.uid === current);
  if (!best) return null;
  return !cur || best.dist < cur.dist - margin ? best.uid : cur.uid;
}

/** The nearest parcel nobody carries (waiting with a sender or lying where it was left), for the card when your hands are empty. */
export function nearestPickup(state: ViewState, at: { x: number; z: number }): { q: ViewParcel; dist: number } | null {
  let best: { q: ViewParcel; dist: number } | null = null;
  for (const q of state.parcels) {
    if (q.delivered || q.holder !== null || q.holder2 !== null || q.pet || q.bag || q.cart || q.flying || q.stack) continue;
    const dist = Math.hypot(q.pos.x - at.x, q.pos.z - at.z);
    if (!best || dist < best.dist) best = { q, dist };
  }
  return best;
}

/** Every parcel this courier answers for: in their hands or on their cart, in their satchel, on their pets. */
export function myParcels(state: ViewState, localId: number): ViewParcel[] {
  return state.parcels.filter((q) => !q.delivered && (q.holder === localId || q.holder2 === localId || ((q.bag || q.pet) && (q.petOf ?? 0) === localId)));
}

/**
 * The delivery list (play test after M14): one row per parcel you carry, wherever it rides, with who it is for,
 * where they are now, the due time and the way to go; recipients off screen get an arrow on the screen's edge.
 */
export class DeliveryList {
  private root = document.createElement('div');
  private edges = document.createElement('div');
  /** The big "Deliver to" banner (top centre): who the followed parcel is for, which way, how far. */
  private objective = document.createElement('div');
  private objLast = '';
  private arrows: HTMLElement[] = [];
  /** M29 step 6: one ✨ arrow toward the nearest surprise lying in town (a bottle, the gull's parcel, the postbox). */
  private find = document.createElement('div');
  private last = '';
  /** The drawer's shape (rows, order, buttons): while it holds, rows are patched in place so a tap never lands on a replaced row. */
  private shape = '';
  /** The row the prompt and the brighter arrow follow (cycled with R or D-pad ▲). */
  private followUid: number | null = null;
  /** True once the player picked a parcel to follow (R, a tap on a row): until it is delivered, the card keeps to it. Otherwise it follows the nearest one. */
  private manual = false;
  private uids: number[] = [];
  private state: ViewState | null = null;
  private localId = 0;
  /** Graphics PR 3: on a phone the list is a chip; tapping it opens the rows as a drawer, which closes again after a while. */
  private open = false;
  private openUntil = 0;
  static readonly OPEN_MS = 5000;

  constructor() {
    this.root.id = 'deliveries';
    this.edges.id = 'edge-arrows';
    this.objective.id = 'objective';
    this.objective.className = 'ui';
    this.find.id = 'find-arrow';
    this.find.innerHTML = '<i>➤</i><b>✨</b>';
    this.find.style.display = 'none';
    document.body.append(this.root, this.edges, this.objective, this.find);
    this.objective.addEventListener('pointerdown', (e) => { e.preventDefault(); this.cycle(); });
    // A finger on the open drawer keeps it open (it closes itself after OPEN_MS untouched).
    this.root.addEventListener('pointerdown', () => { if (this.open) this.openUntil = performance.now() + DeliveryList.OPEN_MS; });
    // ✕ on a row: give that parcel back to its sender (play test after M15).
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-toggle]')) { this.setOpen(!this.open); return; }
      const b = (e.target as HTMLElement).closest<HTMLElement>('button.ret');
      // Tapping a row follows that parcel (graphics PR 1).
      const row = (e.target as HTMLElement).closest<HTMLElement>('.row[data-uid]');
      if (!b && row) { this.followUid = Number(row.dataset.uid); this.manual = true; this.last = ''; this.openUntil = performance.now() + DeliveryList.OPEN_MS; return; }
      if (!b) return;
      const uid = Number(b.dataset.uid);
      if (this.canReturn(uid)) window.dispatchEvent(new CustomEvent('onni:return', { detail: uid }));
    });
  }

  /** Open or close the drawer (phones). */
  setOpen(open: boolean): void {
    this.open = open;
    this.openUntil = performance.now() + DeliveryList.OPEN_MS;
    this.root.classList.toggle('open', open);
    document.body.classList.toggle('drawer-open', open);
    this.last = '';
  }

  get isOpen(): boolean { return this.open; }

  /** Whether this parcel can go back to its sender (yours, and not a quest's). */
  canReturn(uid: number): boolean { return this.state !== null && canGiveBack(this.state, this.localId, uid); }

  /** Follow the next parcel in the list. */
  cycle(): void {
    if (!this.uids.length) return;
    const i = this.followUid === null ? -1 : this.uids.indexOf(this.followUid);
    this.followUid = this.uids[(i + 1) % this.uids.length]!;
    this.manual = true;
    this.last = '';
  }

  private setObjective(html: string, near: boolean, urgent: boolean): void {
    // Patch only the arrow's rotation each frame when the words are unchanged, so a tap is never swallowed by a rebuild.
    const words = html.replace(/rotate\([^)]*\)/, '').replace(/>(\d+ m|here!)</, '><');
    if (words !== this.objLast) { this.objective.innerHTML = html; this.objLast = words; }
    else {
      const a = this.objective.querySelector<HTMLElement>('.ob-arrow'), d = this.objective.querySelector<HTMLElement>('.ob-dir b');
      const m = /rotate\([^)]*\)/.exec(html)?.[0], t = />(\d+ m|here!)</.exec(html)?.[1];
      if (a && m) a.style.transform = m; if (d && t) d.textContent = t;
    }
    this.objective.classList.toggle('near', near);
    this.objective.classList.toggle('urgent', urgent);
    this.objective.style.display = 'flex';
  }

  private setEdges(edge: { tint: string; x: number; y: number; angle: number; strong: boolean; n: number }[]): void {
    while (this.arrows.length < edge.length) { const a = document.createElement('div'); a.className = 'edge'; a.innerHTML = '➤<b></b>'; this.edges.append(a); this.arrows.push(a); }
    this.arrows.forEach((a, i) => {
      const e = edge[i];
      a.style.display = e ? 'block' : 'none';
      if (!e) return;
      a.style.color = e.tint;
      const num = a.lastElementChild as HTMLElement;
      num.textContent = numbered ? String(e.n) : '';
      num.style.transform = `rotate(${(-(e.angle - Math.PI / 2)).toFixed(2)}rad)`;
      a.style.transform = `translate(${(e.x - 14).toFixed(0)}px, ${(e.y - 14).toFixed(0)}px) rotate(${(e.angle - Math.PI / 2).toFixed(2)}rad) scale(${e.strong ? 1.35 : 1})`;
      a.classList.toggle('strong', e.strong);
    });
  }
  get followed(): number | null { return this.followUid; }

  /** The ✨ arrow: at the screen's edge while the nearest find is off screen (on screen, its glint shows the way). */
  private pointFind(state: ViewState, me: { pos: { x: number; y: number; z: number } } | undefined, project: Project, w: number, h: number): void {
    const near = me ? nearestFind(findsLying(state), me.pos) : null;
    const s = near ? project(near.find.pos.x, near.find.pos.y + 0.6, near.find.pos.z) : null;
    const off = s ? s.behind || s.x < 24 || s.y < 24 || s.x > w - 24 || s.y > h - 24 : false;
    if (!near || !me || !s || !off) { this.find.style.display = 'none'; return; }
    const c = project(me.pos.x, me.pos.y, me.pos.z);
    let dx = s.x - c.x, dy = s.y - c.y;
    if (s.behind) { dx = -dx; dy = -dy; }
    const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, angle = Math.atan2(dx, -dy);
    const k = Math.min(ux ? (w / 2 - 34) / Math.abs(ux) : Infinity, uy ? (h / 2 - 34) / Math.abs(uy) : Infinity);
    this.find.style.display = 'block';
    this.find.style.transform = `translate(${(w / 2 + ux * k - 16).toFixed(0)}px, ${(h / 2 + uy * k - 16).toFixed(0)}px)`;
    (this.find.firstElementChild as HTMLElement).style.transform = `rotate(${(angle - Math.PI / 2).toFixed(2)}rad)`;
    this.find.dataset.kind = near.find.kind;
  }

  update(state: ViewState, localId: number, project: Project, w: number, h: number, device: Device = 'keyboard'): void {
    this.state = state; this.localId = localId;
    this.pointFind(state, state.players.find((p) => p.id === localId), project, w, h);
    // (A story letter nobody can place yet is not something to deliver: it is on the story page.)
    const mine = state.day.phase === 'playing' ? myParcels(state, localId).filter((q) => !state.plan?.parcels[q.uid]?.letter?.hint) : [];
    this.uids = mine.map((q) => q.uid);
    if (this.followUid !== null && !this.uids.includes(this.followUid)) { this.followUid = null; this.manual = false; }
    const me = state.players.find((p) => p.id === localId);
    if (!mine.length || !me) {
      if (this.open) this.setOpen(false);
      // Nothing to deliver: point at the nearest parcel waiting to be picked up (with its sender, or lying about).
      const choosing = Boolean(me?.drafts.length); // a Stamp pick sits where the card would be
      const wait = me && !choosing && state.day.phase === 'playing' ? nearestPickup(state, me.pos) : null;
      if (wait && me) {
        const centre = project(me.pos.x, me.pos.y, me.pos.z);
        const s = project(wait.q.pos.x, wait.q.pos.y + 1.5, wait.q.pos.z);
        let dx = s.x - centre.x, dy = s.y - centre.y;
        if (s.behind) { dx = -dx; dy = -dy; }
        const angle = Math.atan2(dx, -dy), near = wait.dist < 4;
        const sender = state.plan?.parcels[wait.q.uid]?.senderId;
        const who = wait.q.withSender && sender ? getNpcDef(sender).name : 'the post office';
        const html = `<span class="ob-ico">${icon('parcel')}</span><span class="ob-main"><span class="ob-top">Pick up</span><b class="ob-name">${getParcelDef(wait.q.defId).name}</b><span class="ob-sub">${wait.q.withSender && sender ? `waiting with ${who}` : 'waiting for a courier'}${near ? ` · ${device === 'touch' ? 'tap the hand button' : 'press interact'} to take it` : ''}</span></span><span class="ob-dir"><i class="ob-arrow" style="transform:rotate(${(angle - Math.PI / 2).toFixed(2)}rad)">➤</i><b>${near ? 'here!' : Math.round(wait.dist) + ' m'}</b></span>`;
        this.setObjective(html, near, false);
        // Off screen: an arrow at the screen's edge, like the one for a recipient.
        const off = s.behind || s.x < 24 || s.y < 24 || s.x > w - 24 || s.y > h - 24;
        const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        const k = Math.min(ux ? (w / 2 - 30) / Math.abs(ux) : Infinity, uy ? (h / 2 - 30) / Math.abs(uy) : Infinity);
        this.setEdges(off ? [{ tint: tints[0]!, x: w / 2 + ux * k, y: h / 2 + uy * k, angle, strong: true, n: 1 }] : []);
      } else { this.objective.style.display = 'none'; this.objLast = ''; this.setEdges([]); }
      if (this.last !== '') { this.root.style.display = 'none'; this.edges.innerHTML = ''; this.arrows = []; this.last = ''; }
      return;
    }
    const now = townNow(level, state.plan, state.tick / TICK_RATE, state.day.dayLength);
    const f = dayFraction(state.tick, state.day.dayLength);
    // The card follows the nearest parcel you can deliver (a known recipient), not the one you took first; it switches only when
    // another is clearly closer (3 m), so two at the same distance do not flicker. Choosing one by hand (R, a tap) keeps it until it is delivered.
    if (!this.manual) {
      const picked = pickFollow(mine.map((q) => { const p = now.posOf(q.recipientId); return { uid: q.uid, dist: Math.hypot(p.x - me.pos.x, p.z - me.pos.z), riddle: Boolean(riddleFor(state, q.uid)) }; }), this.followUid);
      if (picked !== null) this.followUid = picked;
      else if (this.followUid === null) this.followUid = mine.find((q) => q.holder === localId || q.holder2 === localId)?.uid ?? mine[0]?.uid ?? null;
    }
    const centre = project(me.pos.x, me.pos.y, me.pos.z);
    // Room to carry more (free hands, or space in the satchel or on a pet): hint at the nearest mail waiting to be taken.
    const perks = perksOf(state.shared, me);
    const room = keeperRoom(state, localId, perks.satchel, perks.petCarry, perks.heavyHerd > 0);
    const handsFree = !mine.some((q) => q.holder === localId || q.holder2 === localId);
    const free = me.drafts.length ? 0 : (handsFree ? 1 : 0) + room.bagRoom + room.petRoom;
    const spare = free > 0 ? nearestPickup(state, me.pos) : null;
    if (this.open && performance.now() > this.openUntil) this.setOpen(false);
    const rows: { uid: number; open: string; what: string; dir: string; ret: string }[] = [];
    let chip = '';
    const edge: { tint: string; x: number; y: number; angle: number; strong: boolean; n: number }[] = [];
    mine.forEach((q, i) => {
      const tint = tints[i % tints.length]!;
      const where = q.pet ? 'pet' : q.bag ? 'bag' : q.cart ? 'cart' : 'hands';
      const riddle = riddleFor(state, q.uid);
      const to = getNpcDef(q.recipientId);
      const pos = now.posOf(q.recipientId);
      const folk = now.folk.find((x) => x.id === q.recipientId);
      const doing = riddle ? 'ask around' : folk ? describeStop(folk.stop, folk.walking) : 'at home';
      // M23b Rush: an Express parcel shows its own (shorter) time.
      const due = q.expressDue ?? state.plan?.parcels[q.uid]?.due;
      const dist = Math.hypot(pos.x - me.pos.x, pos.z - me.pos.z);
      // Tips plan: heavy mail tips more, so the list marks it.
      const pd = getParcelDef(q.defId);
      const heavy = (pd.heft ?? 1) > 1 || pd.size === 'large' || pd.size === 'duo' || pd.traits.includes('heavy');
      // Direction on screen from the courier to the recipient (flipped when they are behind the camera).
      const s = project(pos.x, pos.y + 1.5, pos.z);
      let dx = s.x - centre.x, dy = s.y - centre.y;
      if (s.behind) { dx = -dx; dy = -dy; }
      const angle = Math.atan2(dx, -dy);
      const strong = q.uid === this.followUid;
      if (strong) {
        const near = dist < 4;
        const sub = riddle ? 'Chat with townsfolk to find out' : near ? `${device === 'touch' ? 'tap the hand button' : 'press interact'} to hand it over` : `${doing}${due !== undefined ? ' · ' + dueWords(due - f) : ''}`;
        // How much room is left: one pip per place to carry (filled = taken), then the nearest mail waiting.
        const hint = free > 0 && !near && !riddle
          ? `<span class="ob-room"><span class="pips">${'<i class="on"></i>'.repeat(Math.min(8, mine.length))}${'<i></i>'.repeat(Math.min(8, free))}</span>Room for ${free} more${spare ? ` · ${getParcelDef(spare.q.defId).name} ${Math.round(spare.dist)} m` : ''}</span>` : '';
        const care = careLine(q, perks);
        const more = mine.length > 1 ? ` <span class="ob-more">+${mine.length - 1} more</span>` : '';
        const html = `<span class="ob-ico">${ICON[where]}</span><span class="ob-main"><span class="ob-top">${riddle ? 'Find out who this is for' : 'Deliver to'}${more}</span><b class="ob-name">${riddle ? `<i>${riddle}</i>` : to.name}</b>${care}<span class="ob-sub">${sub}</span>${lineRow(me)}${hint}</span>${riddle ? '' : `<span class="ob-dir"><i class="ob-arrow" style="transform:rotate(${(angle - Math.PI / 2).toFixed(2)}rad)">➤</i><b>${near ? 'here!' : Math.round(dist) + ' m'}</b></span>`}`;
        this.setObjective(html, near, due !== undefined && due - f < 0.05);
      }
      if (strong) {
        const late = due !== undefined && due - f < 0.05;
        chip = `<span class="${late ? 'due' : ''}">${riddle ? '? ask around' : `<b>${to.name}</b> <i style="transform:rotate(${(angle - Math.PI / 2).toFixed(2)}rad)">➤</i> ${Math.round(dist)} m`}</span>`;
      }
      rows.push({
        uid: q.uid,
        open: `<div class="row${strong ? ' follow' : ''}" data-uid="${q.uid}" style="--tint:${tint}">${numbered ? `<span class="num">${i + 1}</span>` : ''}<span class="ico">${ICON[where]}</span>`,
        what: `${q.route && q.routeOf === localId ? `<b class="route-no">${q.route}</b> ` : ''}<b>${state.plan?.parcels[q.uid]?.letter?.name ?? getParcelDef(q.defId).name}</b>${heavy ? ` <span class="heavy" title="Heavy: tips more">${icon('weight')}</span>` : ''} → ${riddle ? `<i>${riddle}</i>` : `<b>${to.name}</b>`}<br><span class="muted">${doing}${q.expressDue !== undefined ? ` · <span class="due">Express ${Math.max(0, Math.ceil((q.expressDue - f) * state.day.dayLength))} s</span>` : due !== undefined ? ` · <span class="due">${dueWords(due - f)}</span>` : ''}</span>`,
        dir: riddle ? '' : `<i style="transform:rotate(${(angle - Math.PI / 2).toFixed(2)}rad)">➤</i>${Math.round(dist)} m`,
        ret: canGiveBack(state, localId, q.uid) ? `<button class="ret" data-uid="${q.uid}" title="Return to sender">✕</button>` : '',
      });
      const off = s.behind || s.x < 24 || s.y < 24 || s.x > w - 24 || s.y > h - 24;
      if (!riddle && off) {
        // Put the arrow where the line from the screen's centre toward them leaves the screen.
        const cx = w / 2, cy = h / 2, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        const k = Math.min(ux ? (w / 2 - 30) / Math.abs(ux) : Infinity, uy ? (h / 2 - 30) / Math.abs(uy) : Infinity);
        edge.push({ tint, x: cx + ux * k, y: cy + uy * k, angle, strong, n: i + 1 });
      }
    });
    const touch = device === 'touch';
    const head = touch
      ? `<div class="head chip-head" data-toggle>${icon('parcel')} ${mine.length} · ${chip} <span class="caret">${this.open ? '▴' : '▾'}</span></div>`
      : `<div class="head">Deliveries <span class="muted">${deliveryHelp(device)}</span></div>`;
    const html = head + rows.map((r) => `${r.open}<span class="what">${r.what}</span><span class="dir" ${r.dir ? '' : 'hidden'}>${r.dir}</span>${r.ret}</div>`).join('');
    // Distances and directions change every frame: rebuilding the rows then would swap them under a finger mid-tap.
    // While the rows, their order and buttons hold, patch their text in place instead.
    const shape = `${touch}|${this.open}|${numbered}|` + rows.map((r) => `${r.open}${r.ret}${r.dir ? 1 : 0}`).join('|');
    if (html !== this.last) {
      const els = shape === this.shape ? this.root.querySelectorAll<HTMLElement>('.row[data-uid]') : null;
      const headEl = this.root.querySelector<HTMLElement>('.head');
      if (els && headEl && els.length === rows.length) {
        const tmp = document.createElement('div');
        tmp.innerHTML = head;
        if (headEl.innerHTML !== tmp.firstElementChild!.innerHTML) headEl.innerHTML = tmp.firstElementChild!.innerHTML;
        rows.forEach((r, i) => {
          const what = els[i]!.querySelector('.what')!, dir = els[i]!.querySelector('.dir')!;
          if (what.innerHTML !== r.what) what.innerHTML = r.what;
          if (dir.innerHTML !== r.dir) dir.innerHTML = r.dir;
        });
      } else {
        this.root.innerHTML = html + (touch && this.open ? `<div class="help muted">${deliveryHelp(device)}</div>` : '');
      }
      this.last = html;
      this.shape = shape;
    }
    this.root.style.display = 'block';
    this.setEdges(edge);
  }
}

/** The line so far: the moves made since picking the mail up, and whether it would pay a star now. */
function lineRow(p: { line?: number; lineUsed?: number; lines?: number }): string {
  const moves = movesIn(p.line ?? 0);
  if (!moves.length || (p.lines ?? 0) >= LINE.aDay) return '';
  const fine = isFineLine(p), left = LINE.moves - moves.length;
  return `<span class="ob-line${fine ? ' fine' : ''}">${moves.join(' · ')}${fine ? ' <b>+1 ★</b>' : left > 0 ? ' ·' + ' ○'.repeat(left) : ' · a new move ○'}</span>`;
}

/**
 * M29 step 4: what the followed parcel asks of you, on the Deliver-to card: puffs of heat (or frost) left, cracks, and
 * the verb it takes away (left out when a Stamp gives it back). Empty for plain mail.
 */
export function careLine(q: { defId: string; temperature: number; condition: number }, perks: { fragileAir: number; hotStash: number; coldDash: number }): string {
  const traits = getParcelDef(q.defId).traits;
  const bits: string[] = [];
  const puffs = puffsOf(q.defId, q.temperature);
  if (puffs >= 0) {
    const hot = traits.includes('hot');
    const icon = hot ? '♨' : '❄';
    const rule = hot ? (perks.hotStash ? '' : ' · hands only') : (perks.coldDash ? '' : ' · no dash');
    bits.push(`<span class="ob-puffs${puffs === 0 ? ' gone' : ''}" title="${puffs ? 'Three stars while it still ' + (hot ? 'steams' : 'frosts') : 'Gone ' + (hot ? 'cold' : 'warm') + ': two stars at best'}">${[0, 1, 2].map((i) => `<i class="${i < puffs ? 'on' : ''}">${icon}</i>`).join('')}</span>${puffs ? (hot ? 'Hot' : 'Cold') : hot ? 'Gone cold' : 'Gone warm'}${rule}`);
  }
  if (traits.includes('fragile')) {
    const cracks = cracksOf(q.condition);
    bits.push(`<span class="ob-cracks" title="One star less per crack; three and it breaks">${cracks ? '<i>⚡</i>'.repeat(Math.min(2, cracks)) : ''}</span>Fragile${cracks ? ` · ${cracks} crack${cracks > 1 ? 's' : ''}` : ''}${perks.fragileAir ? '' : ' · land softly'}`);
  }
  return bits.length ? `<span class="ob-care">${bits.join('<span class="sep"> · </span>')}</span>` : '';
}

