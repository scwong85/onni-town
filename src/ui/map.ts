import { riddleFor } from './quests';
import { getNpcDef, getPetDef, npcDefs, shopDefs } from '../sim/content';
import { TICK_RATE } from '../sim/constants';
import { districtMapArea, districtRegion, level } from '../sim/level';
import type { ViewState } from '../sim/view';
import { petTakes } from '../sim/parcels';
import { dispatchable, idlePets, perksOf, townNow } from '../sim/world';
import type { QuestMark, VisitSpot } from './quests';
import { keyIs } from '../input/keymap';

/** World areas the map can show (x0, z0, x1, z1): the town, or Fog Point and the coast road (M15). */
const VIEWS = { town: [-100, -112, 100, 102], fogpoint: [-100, -390, 22, -108], skerries: [-50, 112, 50, 318], fell: [96, -52, 362, 52] } as const;
type ViewId = keyof typeof VIEWS;
const VIEW_IDS = Object.keys(VIEWS) as ViewId[];
const VIEW_NAMES: Record<ViewId, string> = { town: 'Town', fogpoint: 'Fog Point', skerries: 'The Skerries', fell: 'Chinatown' };
const S = 2.6; // pixels per metre on the canvas
let view: ViewId = 'town';
const px = (x: number) => (x - VIEWS[view][0]) * S;
const pz = (z: number) => (z - VIEWS[view][1]) * S;
const sizeOf = (v: ViewId) => ({ w: (VIEWS[v][2] - VIEWS[v][0]) * S, h: (VIEWS[v][3] - VIEWS[v][1]) * S });

const GROUND: Record<string, string> = {
  grass: '#a8cf92', path: '#ecdcb9', plaza: '#efdfbd', stone: '#cbc4b6', wood: '#c9a072', wood2: '#c9a072', leaf: '#8dbb7a',
};

/**
 * The town map (M, or Back on a controller): streets, houses, the shops, closed districts and what opens them,
 * you and your friends, who your parcel is for, and who has a quest. The game keeps going while it is open.
 */
export class MapPanel {
  private root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private base = document.createElement('canvas');
  private open = false;
  private baseKey = '';
  /** M23c Dispatcher: the map as the Dispatch board (sender pins to pick, the pets' jobs). */
  private boarding = false;
  private head!: HTMLElement;
  private list = document.createElement('div');
  private listKey = '';
  /** Region the player picked with a tab (null: the map follows where they stand). */
  private pick: ViewId | null = null;
  private tabs = document.createElement('div');
  private tabsKey = '';
  private pins: { id: string; x: number; z: number; ok: boolean; n: number }[] = [];

  constructor() {
    this.root.id = 'map';
    this.root.className = 'ui';
    this.resize();
    this.root.innerHTML = '<div class="head"><b>🗺 Map</b><span class="muted">M / Back to close</span></div>';
    this.head = this.root.querySelector('.head')!;
    this.tabs.className = 'map-tabs';
    this.tabs.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-view]');
      if (b) { this.pick = b.dataset.view as ViewId; this.tabsKey = ''; }
    });
    this.root.append(this.tabs, this.canvas);
    this.list.className = 'board-list';
    this.list.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-sender]');
      if (b) MapPanel.pick(b.dataset.sender!);
      else if ((e.target as HTMLElement).closest('[data-close]')) MapPanel.closeBoard();
    });
    this.root.append(this.list);
    this.head.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-close]')) { e.stopPropagation(); MapPanel.closeBoard(); } });
    // A tap or click on a sender's pin picks it.
    this.canvas.addEventListener('click', (e) => {
      if (!this.boarding) return;
      e.stopPropagation();
      const r = this.canvas.getBoundingClientRect();
      const cx = ((e.clientX - r.left) / r.width) * this.canvas.width, cz = ((e.clientY - r.top) / r.height) * this.canvas.height;
      const hit = this.pins.filter((p) => p.ok).map((p) => ({ p, d: Math.hypot(px(p.x) - cx, pz(p.z) - cz) })).sort((a, b) => a.d - b.d)[0];
      if (hit && hit.d < 40) MapPanel.pick(hit.p.id);
    });
    const legend = document.createElement('div');
    legend.className = 'legend muted';
    legend.innerHTML = '<span><i class="dot you"></i>You</span><span><i class="dot friend"></i>Friends</span><span><b class="star">★</b> Your parcel goes here</span><span><b class="qmark">!</b> Has a quest</span><span>🔒 Not open yet</span>';
    this.root.append(legend);
    document.body.append(this.root);
    window.addEventListener('keydown', (e) => {
      if (!keyIs(e.code, 'map') || e.repeat || (e.target as HTMLElement)?.tagName === 'INPUT' || this.boarding) return;
      this.toggle();
    });
    this.root.addEventListener('click', () => { if (!this.boarding) this.toggle(false); });
  }

  /** M23c: send the sim a pick from the board (the sender's townsperson index), or close it. */
  static pick(senderId: string): void { window.dispatchEvent(new CustomEvent('onni:dispatch', { detail: npcDefs.findIndex((n) => n.id === senderId) })); }
  static closeBoard(): void { window.dispatchEvent(new CustomEvent('onni:dispatch', { detail: -1 })); }
  get isBoard(): boolean { return this.boarding; }
  /** M27 step 6: the materials the pinned project still needs (their finds glow on the map). */
  private needs = new Set<string>();
  setNeeds(kinds: readonly string[]): void { this.needs = new Set(kinds); }

  /** Show the map as the Dispatch board while the sim has it open for this courier. */
  setBoard(on: boolean): void {
    if (on === this.boarding) return;
    this.boarding = on;
    this.listKey = '';
    this.root.classList.toggle('board', on);
    this.head.innerHTML = on ? '<b>🐾 Dispatch board</b><span class="muted">pick a sender</span><button data-close="1">Close</button>' : '<b>🗺 Map</b><span class="muted">M / Back to close</span>';
    this.toggle(on);
  }

  get isOpen(): boolean { return this.open; }
  get el(): HTMLElement { return this.root; }

  toggle(on = !this.open): void {
    if (on && !this.open) this.pick = null; // opening the map starts on where you stand
    this.open = on;
    this.root.style.display = on ? 'block' : 'none';
  }

  private resize(): void {
    const { w, h } = sizeOf(view);
    this.canvas.width = this.base.width = w;
    this.canvas.height = this.base.height = h;
    // Each region keeps its own shape: tall Fog Point and wide Chinatown are not squeezed into the town's box.
    const ar = w / h;
    this.canvas.style.aspectRatio = `${w} / ${h}`;
    this.canvas.style.width = `min(92vw, calc(min(78vh, 556px) * ${ar.toFixed(4)}))`;
    this.canvas.style.height = 'auto';
  }

  /** The streets and houses (redrawn when the open districts or shortcuts change). */
  private drawBase(state: ViewState): void {
    const open = state.plan?.open ?? [];
    const key = JSON.stringify([view, open, state.plan?.shortcuts ?? [], Boolean(state.plan?.round), state.plan?.story?.doors?.length]);
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = this.base.getContext('2d')!;
    g.fillStyle = '#8fc3e0';
    g.fillRect(0, 0, this.base.width, this.base.height);
    const rect = (b: { pos: number[]; size: number[] }) => [px(b.pos[0]! - b.size[0]! / 2), pz(b.pos[2]! - b.size[2]! / 2), b.size[0]! * S, b.size[2]! * S] as const;
    const boxes = [...level.boxes.filter((b) => !b.hidden), ...(state.plan?.shortcuts ?? []).flatMap((id) => level.shortcuts[id]?.boxes ?? [])]
      .sort((a, b) => a.pos[1] + a.size[1] / 2 - (b.pos[1] + b.size[1] / 2));
    for (const b of boxes) {
      const c = GROUND[b.mat ?? ''];
      if (!c) continue;
      g.fillStyle = c;
      g.fillRect(...rect(b));
    }
    // Houses: the big solid footprints.
    g.lineWidth = 1.5;
    for (const b of level.boxes) {
      if (!b.hidden || b.size[1] < 2.5 || b.size[0] * b.size[2] < 9) continue;
      g.fillStyle = '#c98a6a';
      g.strokeStyle = '#7a4f3e';
      g.fillRect(...rect(b));
      g.strokeRect(...rect(b));
    }
    // Closed districts: shaded, with what opens them.
    g.textAlign = 'center';
    for (const d of level.districts) {
      if (open.includes(d.id)) continue;
      const a = districtMapArea(d.id); // R0: from regions.json
      if (!a || (districtRegion(d.id) ?? 'town') !== view) continue;
      g.fillStyle = 'rgba(60, 60, 80, 0.45)';
      g.fillRect(px(a[0]), pz(a[1]), (a[2] - a[0]) * S, (a[3] - a[1]) * S);
      g.fillStyle = '#ffffff';
      g.font = "18px 'Lilita One', sans-serif";
      const cx = px((a[0] + a[2]) / 2), cz = pz((a[1] + a[3]) / 2);
      const words = d.name.replace(/^the /, '').split(' ');
      const lines = words.length > 1 && (a[2] - a[0]) < 60 ? words : [words.join(' ')];
      lines.forEach((w, i) => g.fillText(`${i === 0 ? '🔒 ' : ''}${w[0]!.toUpperCase()}${w.slice(1)}`, cx, cz + i * 20));
      g.font = '700 14px Nunito, sans-serif';
      g.fillText(`opens at rank ${d.rank}`, cx, cz + lines.length * 20 + 2);
    }
    // Shops.
    g.font = '700 24px Nunito, sans-serif';
    for (const sh of state.plan?.round ? [] : shopDefs) {
      g.fillText(sh.icon, px(sh.counter[0]), pz(sh.counter[2]) + 8);
      g.font = "13px 'Lilita One', sans-serif";
      g.fillStyle = '#33415c';
      g.fillText(sh.name, px(sh.counter[0]), pz(sh.counter[2]) + 24);
      g.font = '700 24px Nunito, sans-serif';
      g.fillStyle = '#ffffff';
    }
    this.drawLandmarks(g, open, state.plan?.story?.bus, state.plan?.story?.doors);
  }

  /** Region tabs: the town and every region that is open in this mode (free play by rank and story, rounds by the day). */
  private drawTabs(avail: readonly ViewId[], current: ViewId): void {
    const key = avail.join() + current;
    if (key === this.tabsKey) return;
    this.tabsKey = key;
    this.tabs.style.display = avail.length > 1 ? 'flex' : 'none';
    this.tabs.innerHTML = avail.map((v) => `<button class="btn tiny${v === current ? ' on' : ''}" data-view="${v}">${VIEW_NAMES[v]}</button>`).join('');
  }

  /** Where the way in and the rides are: the post bus, the ferry and the lift, and the gate of each closed district. */
  private drawLandmarks(g: CanvasRenderingContext2D, open: readonly string[], bus?: readonly string[], doors?: readonly { icon: string; name: string; at: readonly number[]; home?: true }[]): void {
    const inView = (x: number, z: number) => x >= VIEWS[view][0] && x <= VIEWS[view][2] && z >= VIEWS[view][1] && z <= VIEWS[view][3];
    const icon = (x: number, z: number, glyph: string, label: string) => {
      if (!inView(x, z)) return;
      g.font = '700 22px Nunito, sans-serif'; g.fillStyle = '#ffffff'; g.strokeStyle = '#33415c'; g.lineWidth = 3;
      g.strokeText(glyph, px(x), pz(z) + 8); g.fillText(glyph, px(x), pz(z) + 8);
      g.font = "13px 'Lilita One', sans-serif"; g.fillStyle = '#33415c';
      g.fillText(label, px(x), pz(z) + 24);
    };
    // Town life: where you can go in, and your home (last, so that nothing lies over it).
    for (const q of [...(doors ?? [])].reverse()) icon(q.at[0]!, q.at[2]!, q.icon, q.name);
    const stops = level.busStops ?? {};
    const lines = level.busLines ?? [];
    if (bus) for (const id of bus) { const st = stops[id]; if (st) icon(st[0], st[2], '🚌', 'Post bus'); }
    else for (const [a, b] of lines) {
      const kind = a === 'island' || b === 'island' ? ['⛴', 'Ferry'] : a === 'fell_high' || b === 'fell_high' ? ['🚡', 'Lift'] : ['🚌', 'Post bus'];
      // A ride is drawn once a region at one end is open (as in the game).
      const far = open.includes(b!) || open.includes(a!);
      if (!far) continue;
      for (const id of [a!, b!]) { const st = stops[id]; if (st) icon(st[0], st[2], kind[0]!, kind[1]!); }
    }
    for (const d of level.districts) {
      if (open.includes(d.id)) continue;
      for (const gate of d.gates) icon(gate[0], gate[2], '🚪', `${d.name.replace(/^the /i, '')} gate`);
    }
  }

  /** Redraw while open. */
  update(state: ViewState, localId: number, marks: ReadonlyMap<string, QuestMark>, spots: readonly VisitSpot[]): void {
    if (!this.open) return;
    // The map follows you: in Fog Point (or on the coast road) it shows the village.
    const me = state.players.find((p) => p.id === localId);
    const here: ViewId = me && me.pos.x > VIEWS.town[2] + 2 ? 'fell' : me && me.pos.z < VIEWS.town[1] + 4 ? 'fogpoint' : me && me.pos.z > VIEWS.skerries[1] + 4 ? 'skerries' : 'town';
    const avail = state.plan?.story?.place ? [here] : VIEW_IDS.filter((v) => v === 'town' || (state.plan?.open ?? []).includes(v));
    const want: ViewId = this.pick && avail.includes(this.pick) ? this.pick : here;
    this.drawTabs(avail, want);
    if (want !== view) { view = want; this.baseKey = ''; this.resize(); }
    this.drawBase(state);
    const g = this.canvas.getContext('2d')!;
    g.drawImage(this.base, 0, 0);
    g.textAlign = 'center';
    const now = townNow(level, state.plan, state.tick / TICK_RATE, state.day.dayLength);
    for (const s of spots) {
      g.strokeStyle = '#d9506a'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(px(s.pos[0]), pz(s.pos[2]), 5, 0, Math.PI * 2); g.stroke();
    }
    for (const [id, m] of marks) {
      const p = now.posOf(id);
      g.font = "22px 'Lilita One', sans-serif";
      g.fillStyle = m === '…' ? '#7a8196' : '#d9506a';
      g.fillText(m, px(p.x), pz(p.z) - 4);
    }
    // M27 step 6: today's gift-givers (🎁 over their homes) and the finds the pinned project needs (a soft glow).
    for (const id of state.plan?.giftGivers ?? []) {
      const p = now.posOf(id);
      g.font = "18px 'Lilita One', sans-serif";
      g.fillText('🎁', px(p.x) - 16, pz(p.z) - 8);
    }
    if (this.needs.size) {
      const taken = new Set(state.found ?? []);
      for (const f of state.plan?.finds ?? []) {
        if (!this.needs.has(f.kind) || taken.has(f.id)) continue;
        const x = px(f.pos[0]), z = pz(f.pos[2]);
        const glow = g.createRadialGradient(x, z, 1, x, z, 12);
        glow.addColorStop(0, 'rgba(255,214,90,0.95)'); glow.addColorStop(1, 'rgba(255,214,90,0)');
        g.fillStyle = glow; g.beginPath(); g.arc(x, z, 12, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#c98a00'; g.font = "13px 'Lilita One', sans-serif"; g.fillText('✦', x, z + 5);
      }
    }
    const mine = state.parcels.filter((q) => !q.delivered && (q.holder === localId || q.holder2 === localId || ((q.bag || q.pet) && q.petOf === localId)));
    // A riddle address (or Blind Post) puts no star on the map.
    for (const q of mine) {
      if (riddleFor(state, q.uid)) continue;
      const p = now.posOf(q.recipientId);
      g.font = "26px 'Lilita One', sans-serif";
      g.fillStyle = '#f2b705'; g.strokeStyle = '#5a4300'; g.lineWidth = 2;
      g.strokeText('★', px(p.x), pz(p.z) + 9); g.fillText('★', px(p.x), pz(p.z) + 9);
      g.font = "14px 'Lilita One', sans-serif"; g.fillStyle = '#33415c';
      g.fillText(getNpcDef(q.recipientId).name, px(p.x), pz(p.z) + 26);
    }
    // M23b Postbag: her Route, numbered pins joined by a dotted line in order.
    const route = state.parcels.filter((q) => !q.delivered && q.route && q.routeOf === localId).sort((a, b) => a.route! - b.route!);
    if (route.length) {
      g.save();
      g.strokeStyle = '#6f8f4e'; g.lineWidth = 3; g.setLineDash([6, 6]);
      g.beginPath();
      route.forEach((q, i) => { const p = now.posOf(q.recipientId); if (i) g.lineTo(px(p.x), pz(p.z)); else g.moveTo(px(p.x), pz(p.z)); });
      g.stroke();
      g.restore();
      for (const q of route) {
        const p = now.posOf(q.recipientId);
        g.fillStyle = '#6f8f4e'; g.beginPath(); g.arc(px(p.x) + 14, pz(p.z) - 12, 10, 0, Math.PI * 2); g.fill();
        g.font = "13px 'Lilita One', sans-serif"; g.fillStyle = '#fffaf2';
        g.fillText(String(q.route), px(p.x) + 14, pz(p.z) - 7);
      }
    }
    // M17b: waiting mail (all of it after the Map Snack; the surprises always), the postbox, the letters.
    // (M19b: the Pocket Compass shows it all, every day.)
    const mapAll = Boolean(me?.mapAll) || Boolean(me && perksOf(state.shared, me).compass);
    for (const q of state.parcels) {
      if (q.delivered || q.holder !== null || q.holder2 !== null || q.pet || q.bag) continue;
      const kind = state.plan?.parcels[q.uid]?.surprise;
      const heist = state.surprise?.live.some((h) => h.id === 'gulls' && h.uid === q.uid);
      if (!kind && !heist && !mapAll) continue;
      g.font = "18px 'Lilita One', sans-serif";
      g.fillText(kind === 'black' ? '⚫' : kind === 'seal' ? '🏅' : kind === 'bottle' ? '🍾' : kind === 'treasure' ? '✖' : heist ? '🐦' : '✉', px(q.pos.x), pz(q.pos.z) + 6);
    }
    for (const h of state.surprise?.live ?? []) {
      if (!h.spot) continue;
      g.font = "20px 'Lilita One', sans-serif";
      g.fillText(h.id === 'postbox' ? '📮' : '✉✉', px(h.spot.x), pz(h.spot.z) + 6);
    }
    for (const pl of state.players) {
      const me = pl.id === localId;
      g.fillStyle = me ? '#ff7a3d' : '#5b8def';
      g.strokeStyle = '#ffffff'; g.lineWidth = 3;
      g.beginPath(); g.arc(px(pl.pos.x), pz(pl.pos.z), me ? 8 : 6, 0, Math.PI * 2); g.fill(); g.stroke();
      if (me) { g.font = "14px 'Lilita One', sans-serif"; g.fillStyle = '#33415c'; g.fillText('You', px(pl.pos.x), pz(pl.pos.z) - 12); }
    }
    if (this.boarding) this.drawBoard(g, state, localId, now);
  }

  /** M23c Dispatch board: every waiting sender pinned (greyed if no idle pet can take their mail), the pets' routes. */
  private drawBoard(g: CanvasRenderingContext2D, state: ViewState, localId: number, now: ReturnType<typeof townNow>): void {
    if (!state.plan) return;
    const idle = idlePets(state, localId);
    const senders = [...new Set(state.parcels.filter((q) => !q.delivered && q.withSender && q.holder === null && !q.pet).map((q) => state.plan!.parcels[q.uid]?.senderId).filter((x): x is string => Boolean(x)))];
    const me = state.players.find((p) => p.id === localId);
    const hotOk = Boolean(me && perksOf(state.shared, me).hotStash);
    this.pins = senders.map((id) => {
      const left = dispatchable(state as Parameters<typeof dispatchable>[0], id, hotOk);
      const at = now.posOf(id);
      return { id, x: at.x, z: at.z, n: left.length, ok: left.length > 0 && idle.some((pet) => left.some((q) => petTakes(q.defId, Boolean(getPetDef(pet.kind).duo)))) };
    }).filter((p) => p.n > 0 || (state.pets ?? []).some((pet) => pet.owner === localId && pet.to === p.id))
      .sort((a, b) => (me ? Math.hypot(a.x - me.pos.x, a.z - me.pos.z) - Math.hypot(b.x - me.pos.x, b.z - me.pos.z) : 0));
    // The pets' routes: thin lines to where each is going.
    g.save();
    g.strokeStyle = '#c9932e'; g.lineWidth = 2; g.setLineDash([4, 4]);
    for (const pet of state.pets ?? []) {
      if (pet.owner !== localId || !pet.out || !pet.to) continue;
      const at = now.posOf(pet.to);
      g.beginPath(); g.moveTo(px(pet.pos.x), pz(pet.pos.z)); g.lineTo(px(at.x), pz(at.z)); g.stroke();
      g.font = '700 16px Nunito, sans-serif'; g.fillText('🐾', px(pet.pos.x), pz(pet.pos.z) + 5);
    }
    g.restore();
    for (const pin of this.pins as { id: string; x: number; z: number; ok: boolean; n: number }[]) {
      g.fillStyle = pin.ok ? '#c9932e' : '#9aa1ad'; g.strokeStyle = '#ffffff'; g.lineWidth = 3;
      g.beginPath(); g.arc(px(pin.x), pz(pin.z), 13, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = "14px 'Lilita One', sans-serif"; g.fillStyle = '#fffaf2';
      g.fillText(String(pin.n), px(pin.x), pz(pin.z) + 5);
      g.fillStyle = '#33415c'; g.font = "13px 'Lilita One', sans-serif";
      g.fillText(getNpcDef(pin.id).name, px(pin.x), pz(pin.z) + 30);
    }
    // The list (for a pad and for touch): nearest first.
    const coming = (id: string) => (state.pets ?? []).filter((pet) => pet.owner === localId && pet.to === id).map((pet) => getPetDef(pet.kind).name).join(', ');
    const key = JSON.stringify([this.pins.map((p) => [p.id, p.ok, p.n, coming(p.id)]), idle.length]);
    if (key === this.listKey) return;
    this.listKey = key;
    const dist = (p: { x: number; z: number }) => (me ? `${Math.round(Math.hypot(p.x - me.pos.x, p.z - me.pos.z))} m` : '');
    this.list.innerHTML = `<div class="muted">${idle.length ? `${idle.length} pet${idle.length > 1 ? 's' : ''} free` : 'Every pet is out'}</div>` +
      this.pins.map((p) => `<button data-sender="${p.id}"${p.ok ? '' : ' disabled'}><b>${getNpcDef(p.id).name}</b> <span class="muted">${p.n} waiting · ${dist(p)}${coming(p.id) ? ` · 🐾 ${coming(p.id)}` : ''}</span></button>`).join('') +
      '';
  }
}
