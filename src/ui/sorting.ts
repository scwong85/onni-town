/**
 * M26 S3: the Sorting table. Before a scenario day's clock runs the courier lays the manifest out in trips; the plan is a guide
 * (the Deliver-to card follows it), never a rule. Solo days pause while the table is open (main.ts includes `isOpen`).
 */
import { getNpcDef, getParcelDef } from '../sim/content';
import { TICK_RATE } from '../sim/constants';
import { level } from '../sim/level';
import { spansOf } from '../sim/scenario';
import { addTrip, assign, claimsOf, emptyPlan, estimate, nudge, tidy, tripCapacity, tripOf, unassign, type SortPlan } from '../sim/sorting';
import { ordersOf, planTrips, travelModel, BRIDGE_X, CANAL, type Order } from '../sim/travel';
import type { ViewState } from '../sim/view';
import { keeperRoom, perksOf, townNow } from '../sim/world';

/** The plan lives with the day: it resets when the day changes. Read by the Deliver-to card. */
export const planStore: { key: string; plan: SortPlan } = { key: '', plan: emptyPlan() };
export const currentPlan = (state: ViewState): SortPlan | null => {
  const key = state.plan ? `${state.plan.seed}:${state.plan.dayNumber}` : '';
  return key && key === planStore.key && planStore.plan.trips.some((t) => t.length) ? planStore.plan : null;
};

const TRIP_TINT = ['#e5775a', '#4f9bd6', '#6aa84f', '#b07cc6', '#d9a521'];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class SortingTable {
  private root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private list = document.createElement('div');
  private trips = document.createElement('div');
  private open = false;
  private state: ViewState | null = null;
  private localId = 0;
  private orders: Order[] = [];
  private names = new Map<number, string>();
  private active = 0;
  private autoKey = '';
  onClose: (() => void) | null = null;
  /** M26 S5c: called with the trips whenever the plan changes (the session shares it with the room). */
  onPlan: ((trips: number[][]) => void) | null = null;
  private seen = '';

  constructor() {
    this.root.id = 'sorting';
    this.root.className = 'ui';
    this.root.innerHTML = '<div class="head"><b>Sorting table</b><span class="muted st-sub"></span></div><p class="st-help muted">Plan your day before you start. Put the orders into <b>trips</b> (what you carry on one walk), in the order you will do them. Short trips that pass the next pick-up save time; the estimate below shows how many orders you would finish. Your Deliver-to card then follows this plan, and delivering in plan order builds a <b>plan streak</b> (3 or more pays Warmth in a round). Not sure? <b>Suggest a plan</b>, then try moving an order.</p><p class="st-proj"></p><div class="st-body"><div class="st-left"><div class="st-list"></div></div><div class="st-right"><canvas></canvas><div class="st-trips"></div></div></div><div class="st-note muted"></div><div class="st-foot"><button class="btn st-suggest">Suggest a plan</button><button class="btn st-clear">Clear</button><button class="btn st-done">Done</button></div>';
    document.body.appendChild(this.root);
    this.list = this.root.querySelector('.st-list')!;
    this.trips = this.root.querySelector('.st-trips')!;
    this.canvas = this.root.querySelector('canvas')!;
    this.root.addEventListener('click', (e) => this.click(e.target as HTMLElement));
    window.addEventListener('keydown', (e) => { if (this.open && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); this.close(); } });
  }

  get isOpen(): boolean { return this.open; }

  /**
   * Once per scenario day, as it begins: a one-line briefing to show as a toast (the table itself stays shut unless you open
   * it from the objective bar). Null if this day has had its briefing, or is not a scenario day.
   */
  briefing(state: ViewState): string | null {
    const sc = state.plan?.scenario, key = state.plan ? `${state.plan.seed}:${state.plan.dayNumber}` : '';
    if (!sc || !key || key === this.autoKey || state.day.phase !== 'playing') return null;
    this.autoKey = key;
    const len = state.day.dayLength, mmss = (f: number) => `${Math.floor((f * len) / 60)}:${String(Math.floor((f * len) % 60)).padStart(2, '0')}`;
    const low = spansOf(sc.timeline, 'tide');
    const hint = low.length ? `low water ${low.map(([a, b]) => `${mmss(a)}–${mmss(b)}`).join(', ')}: mud flats rise in the canal (red flags mark them) and the far bank is a short hop away` : sc.haul ? `${sc.haul} things to move to the new office` : sc.timeline.some((e) => e.do === 'gate' && e.label === 'lamp') ? 'night has fallen and the street lamps are the only light: relight the ones that go out (gold beam)' : '';
    return `🧭 <b>${sc.name ?? 'Planning day'}</b>: ${sc.total} orders${hint ? ` · ${hint}` : ''}. <span class="muted">Tap the bar at the top to plan your trips.</span>`;
  }

  show(state: ViewState, localId: number): void {
    const plan = state.plan;
    if (!plan?.scenario) return;
    this.state = state; this.localId = localId;
    const key = `${plan.seed}:${plan.dayNumber}`;
    if (planStore.key !== key) { planStore.key = key; planStore.plan = emptyPlan(); }
    this.active = Math.min(this.active, planStore.plan.trips.length - 1);
    const now = townNow(level, plan, 0, state.day.dayLength);
    this.orders = ordersOf(plan, (id) => { const p = now.posOf(id); return [p.x, p.z]; });
    this.names.clear();
    for (const o of this.orders) { const q = plan.parcels[o.uid]!; this.names.set(o.uid, `${getParcelDef(q.defId).name} → ${getNpcDef(q.recipientId).name}`); }
    this.open = true;
    this.root.classList.add('show');
    this.render();
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('show');
    this.onClose?.();
  }

  private cap(): number {
    const s = this.state, me = s?.players.find((p) => p.id === this.localId);
    if (!s || !me) return 2;
    const perks = perksOf(s.shared, me);
    return tripCapacity(keeperRoom(s, this.localId, perks.satchel, perks.petCarry, perks.heavyHerd > 0));
  }

  private set(p: SortPlan): void {
    if (this.locked()) return;
    planStore.plan = tidy(p); this.active = Math.min(this.active, planStore.plan.trips.length - 1);
    this.onPlan?.(planStore.plan.trips.filter((t) => t.length));
    this.render();
  }

  /** The plan is fixed once you have handed over your first parcel (the streak bonus counts from there). */
  private locked(): boolean { return Boolean(this.state?.deliveries.some((d) => d.playerId === this.localId)); }

  /** Called every frame while open: a teammate's plan or claim changed, or the day moved on, so draw it again. */
  refresh(state: ViewState): void {
    if (!this.open) return;
    this.state = state;
    const sig = JSON.stringify(state.plans ?? {}) + (this.locked() ? 'L' : '');
    if (sig !== this.seen) this.render();
  }

  private click(el: HTMLElement): void {
    const b = el.closest('button') as HTMLElement | null;
    if (!b) return;
    const uid = Number(b.dataset.uid), p = planStore.plan;
    if (b.classList.contains('st-done')) return this.close();
    if (b.classList.contains('st-clear')) { this.active = 0; return this.set(emptyPlan()); }
    if (b.classList.contains('st-suggest')) return this.suggest();
    if (b.classList.contains('st-new')) { this.set(addTrip(p)); this.active = planStore.plan.trips.length - 1; return this.render(); }
    if (b.classList.contains('st-trip')) { this.active = Number(b.dataset.trip); return this.render(); }
    if (b.classList.contains('st-add')) return this.set(assign(p, uid, this.active, this.cap(), true));
    if (b.classList.contains('st-rm')) return this.set(unassign(p, uid));
    if (b.classList.contains('st-up')) return this.set(nudge(p, uid, -1));
    if (b.classList.contains('st-dn')) return this.set(nudge(p, uid, 1));
  }

  private suggest(): void {
    const s = this.state;
    if (!s?.plan?.scenario) return;
    const me = s.players.find((p) => p.id === this.localId);
    const m = travelModel(s.plan.scenario, s.day.dayLength);
    const taken = claimsOf(s.plans, this.localId), free = this.orders.filter((o) => !taken.has(o.uid));
    const res = planTrips(m, me ? [me.pos.x, me.pos.z] : [0, 0], free.length ? free : this.orders, 60, s.tick / TICK_RATE, this.cap());
    this.active = 0;
    this.set({ trips: res.trips.length ? res.trips : [[]] });
  }

  private render(): void {
    const s = this.state, sc = s?.plan?.scenario;
    if (!s || !sc) return;
    const p = planStore.plan, cap = this.cap();
    const me = s.players.find((q) => q.id === this.localId);
    const m = travelModel(sc, s.day.dayLength);
    const byUid = new Map(this.orders.map((o) => [o.uid, o]));
    const est = estimate(m, me ? [me.pos.x, me.pos.z] : [0, 0], s.tick / TICK_RATE, byUid, p);
    const planned = p.trips.flat().length;
    // What the plan would get done: the orders on trips that end before sunset (a trip that runs over only counts what it hands over in time).
    const inTime = est.reduce((n, e) => n + e.stops.filter((x) => x.drop && x.at <= s.day.dayLength).length, 0);
    const total = sc.total ?? this.orders.length, need = (sc.objective?.ratings ?? [0.5, 0.75, 1]).map((r) => Math.ceil(r * total - 1e-9));
    const medal = need.filter((n) => inTime >= n).length;
    this.root.querySelector('.st-proj')!.innerHTML = planned
      ? `<b>On this plan:</b> about ${inTime} of ${total} orders by sunset · ${medal ? `<b>${['', 'Bronze', 'Silver', 'Gold'][medal]}</b>` : 'no medal yet'}${medal < 3 ? ` <span class="muted">(${need[Math.min(2, medal)]! - inTime} more for ${['Bronze', 'Silver', 'Gold'][medal]})</span>` : ''}`
      : '<span class="muted">No plan yet: nothing is estimated.</span>';
    this.root.querySelector('.st-sub')!.textContent = ` ${this.orders.length} orders · a trip carries up to ${cap} · ${planned} planned`;
    const claims = claimsOf(s.plans, this.localId), locked = this.locked();
    this.seen = JSON.stringify(s.plans ?? {}) + (locked ? 'L' : '');
    const who = (id: number) => s.players.find((q) => q.id === id)?.name ?? `Courier ${id + 1}`;
    this.root.querySelector('.st-note')!.textContent = locked ? 'Your plan is fixed now that you have started delivering.' : claims.size ? 'Orders a teammate has planned are marked with their name. You can still take them.' : '';
    this.list.innerHTML = this.orders.map((o) => {
      const t = tripOf(p, o.uid), tint = t >= 0 ? TRIP_TINT[t % TRIP_TINT.length]! : '#c9ced6', c = claims.get(o.uid);
      return `<button class="st-add${t >= 0 ? ' used' : ''}${c !== undefined && t < 0 ? ' claimed' : ''}" data-uid="${o.uid}" style="--tint:${tint}" ${t >= 0 || locked ? 'disabled' : ''}><b>${o.uid + 1}</b> ${this.names.get(o.uid) ?? ''}${t >= 0 ? ` <i>trip ${t + 1}</i>` : ''}${c !== undefined ? ` <i class="who">🧑 ${who(c).replace(/[<>&]/g, '')}</i>` : ''}</button>`;
    }).join('');
    this.trips.innerHTML = p.trips.map((t, i) => {
      const e = est.find((x) => x.stops[0] && t.includes(x.stops[0].uid));
      const tint = TRIP_TINT[i % TRIP_TINT.length]!;
      const chips = t.map((uid, k) => `<span class="chip" style="--tint:${tint}"><b>${uid + 1}</b> ${(this.names.get(uid) ?? '').split(' → ')[1] ?? ''}<button class="st-up" data-uid="${uid}" ${k === 0 ? 'disabled' : ''}>◂</button><button class="st-dn" data-uid="${uid}" ${k === t.length - 1 ? 'disabled' : ''}>▸</button><button class="st-rm" data-uid="${uid}">✕</button></span>`).join('');
      const over = e && e.end > s.day.dayLength;
      return `<div class="trip${i === this.active ? ' on' : ''}" style="--tint:${tint}"><button class="st-trip" data-trip="${i}">Trip ${i + 1} <span class="muted">${t.length}/${cap}${e ? ` · about ${mmss(e.end)}` : ''}</span>${over ? ' <span class="due">past closing</span>' : ''}</button>${chips || '<span class="muted">Tap an order to add it</span>'}</div>`;
    }).join('') + '<button class="st-new">+ New trip</button>';
    this.draw(sc, p);
  }

  private draw(sc: NonNullable<NonNullable<ViewState['plan']>['scenario']>, p: SortPlan): void {
    const c = this.canvas, W = (c.width = 360), H = (c.height = 240), g = c.getContext('2d');
    if (!g) return;
    const pts = this.orders.flatMap((o) => [o.pick, o.drop]);
    const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    const x0 = Math.min(...xs, BRIDGE_X) - 8, x1 = Math.max(...xs, BRIDGE_X) + 8, z0 = Math.min(...zs, CANAL.z0) - 8, z1 = Math.max(...zs, CANAL.z1) + 8;
    const k = Math.min(W / (x1 - x0), H / (z1 - z0)), ox = (W - (x1 - x0) * k) / 2, oz = (H - (z1 - z0) * k) / 2;
    const X = (x: number) => ox + (x - x0) * k, Z = (z: number) => oz + (z - z0) * k;
    g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#9ad6f0'; g.fillRect(0, Z(CANAL.z0), W, (CANAL.z1 - CANAL.z0) * k);
    g.fillStyle = '#8b765a';
    for (const gt of sc.gates) g.fillRect(X(gt.pos[0] - gt.size[0] / 2), Z(CANAL.z0), gt.size[0] * k, (CANAL.z1 - CANAL.z0) * k);
    g.fillStyle = '#c9a66b'; g.fillRect(X(BRIDGE_X) - 3, Z(CANAL.z0), 6, (CANAL.z1 - CANAL.z0) * k);
    const me = this.state?.players.find((q) => q.id === this.localId);
    let at: [number, number] = me ? [me.pos.x, me.pos.z] : [0, 0];
    g.lineWidth = 2.5;
    p.trips.forEach((t, i) => {
      g.strokeStyle = TRIP_TINT[i % TRIP_TINT.length]!; g.beginPath(); g.moveTo(X(at[0]), Z(at[1]));
      const os = t.map((u) => this.orders.find((o) => o.uid === u)).filter((o): o is Order => Boolean(o));
      for (const o of os) g.lineTo(X(o.pick[0]), Z(o.pick[1]));
      for (const o of os) g.lineTo(X(o.drop[0]), Z(o.drop[1]));
      g.stroke();
      const last = os[os.length - 1]; if (last) at = [last.drop[0], last.drop[1]];
    });
    g.font = '700 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const o of this.orders) {
      const t = tripOf(p, o.uid), tint = t >= 0 ? TRIP_TINT[t % TRIP_TINT.length]! : '#8a93a0';
      g.fillStyle = tint; g.fillRect(X(o.pick[0]) - 5, Z(o.pick[1]) - 5, 10, 10);
      g.beginPath(); g.arc(X(o.drop[0]), Z(o.drop[1]), 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.fillText(String(o.uid + 1), X(o.drop[0]), Z(o.drop[1]));
    }
    const low = spansOf(sc.timeline, 'tide');
    g.fillStyle = '#33415c'; g.textAlign = 'left'; g.font = '11px sans-serif';
    g.fillText(low.length ? `Low water: ${low.map(([a, b]) => `${mmss(a * (this.state?.day.dayLength ?? 0))}–${mmss(b * (this.state?.day.dayLength ?? 0))}`).join(', ')}` : 'Square = pick-up, circle = hand-over', 6, 10);
  }
}
