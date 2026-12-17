/**
 * M26: rough travel times and a trip planner, in pure logic. The Sorting table (S3) shows these estimates and the
 * balance tests use the same numbers to ask "does planning beat nearest-first?" without a walking bot.
 *
 * The model is deliberately simple: straight lines times a detour factor, plus the one thing the Tide Table changes,
 * the canal. A courier crosses it by the Grand Bridge, or over a flat while that flat is walkable.
 */
import { spansOf, type ScenarioPlan } from './scenario';

export const TRAVEL = {
  /** Metres a second on the road (measured from the walking courier). */
  speed: 6.5,
  /** Streets are not straight lines. */
  detour: 1.3,
  /** Seconds to take a parcel or hand it over. */
  handover: 5,
  /** How long a courier will stand and wait for the tide before taking the long way. */
  maxWait: 40,
} as const;

/** The Grand Bridge's x; the canal's banks. Checked against the level in tests. */
export const BRIDGE_X = -9.25;
export const CANAL = { z0: -36, z1: -22 } as const;

export type Pt = readonly [number, number];

export interface TravelModel {
  /** Day length, seconds. */
  dayLength: number;
  /** Walkable flats: where they cross (x) and when (seconds into the day). */
  flats: { x: number; spans: [number, number][] }[];
}

/** The travel model for a day: the flats and their low-water spans, from the scenario's timeline. */
export function travelModel(sc: ScenarioPlan | undefined, dayLength: number): TravelModel {
  const flats: TravelModel['flats'] = [];
  const spans = sc ? spansOf(sc.timeline, 'tide') : [];
  const tideIds = new Set((sc?.timeline ?? []).filter((e) => e.label === 'tide').map((e) => e.id));
  for (const g of sc?.gates ?? []) if (tideIds.has(g.id)) flats.push({ x: g.pos[0], spans: spans.map(([a, b]) => [a * dayLength, b * dayLength] as [number, number]) });
  return { dayLength, flats };
}

const walk = (a: Pt, b: Pt): number => (Math.hypot(a[0] - b[0], a[1] - b[1]) * TRAVEL.detour) / TRAVEL.speed;
const canalZ = (CANAL.z0 + CANAL.z1) / 2;
const side = (p: Pt): number => (p[1] > canalZ ? 1 : -1);

/** The way over the canal by the bridge: the seconds from `a` to `b` (on opposite banks). */
const viaBridge = (a: Pt, b: Pt): number => {
  const n: Pt = [BRIDGE_X, side(a) > 0 ? CANAL.z1 : CANAL.z0], f: Pt = [BRIDGE_X, side(a) > 0 ? CANAL.z0 : CANAL.z1];
  return walk(a, n) + walk(n, f) + walk(f, b);
};

/**
 * The time you arrive at `b`, leaving `a` at `t` (seconds). Same bank: a walk. Across the canal: the bridge, or a flat
 * when its span is open for the whole crossing, waiting for the tide (up to `maxWait`) if `wait` and it pays.
 */
export function arrive(m: TravelModel, a: Pt, b: Pt, t: number, wait = false): number {
  if (side(a) === side(b)) return t + walk(a, b);
  let best = t + viaBridge(a, b);
  for (const f of m.flats) {
    const n: Pt = [f.x, side(a) > 0 ? CANAL.z1 : CANAL.z0], far: Pt = [f.x, side(a) > 0 ? CANAL.z0 : CANAL.z1];
    const toEdge = walk(a, n), over = walk(n, far), rest = walk(far, b);
    for (const [open, close] of f.spans) {
      // Leave the bank at `go`: no earlier than the span opens (if waiting), and early enough to be across before it closes.
      const go = Math.max(t + toEdge, wait ? open : t + toEdge);
      if (go < open || go + over > close) continue;
      if (go - (t + toEdge) > TRAVEL.maxWait) continue;
      best = Math.min(best, go + over + rest);
    }
  }
  return best;
}

export interface Order { uid: number; pick: Pt; drop: Pt }

export interface RunResult { delivered: number; finish: number; order: number[]; /** The trips walked, each the orders (by uid) taken together. */ trips: number[][] }

/** Seconds to do one stop's handling. */
const H = TRAVEL.handover;

/**
 * The nearest-first courier: takes the pickup nearest to where they stand, then (room allowing) the next nearest, then
 * hands them over nearest first. Uses a flat if it happens to be open when they get there, never waits for the tide.
 */
export function nearestFirst(m: TravelModel, start: Pt, orders: readonly Order[], cap = 2): RunResult {
  let t = 0, pos = start;
  const left = [...orders], done: number[] = [];
  const near = (from: Pt, xs: readonly Order[], at: (o: Order) => Pt) => [...xs].sort((a, b) => Math.hypot(at(a)[0] - from[0], at(a)[1] - from[1]) - Math.hypot(at(b)[0] - from[0], at(b)[1] - from[1]))[0]!;
  while (left.length) {
    const carry: Order[] = [];
    while (carry.length < cap && left.length) {
      const o = near(pos, left, (x) => x.pick);
      left.splice(left.indexOf(o), 1);
      t = arrive(m, pos, o.pick, t) + H; pos = o.pick; carry.push(o);
    }
    while (carry.length) {
      const o = near(pos, carry, (x) => x.drop);
      carry.splice(carry.indexOf(o), 1);
      const at = arrive(m, pos, o.drop, t) + H;
      if (at > m.dayLength) return { delivered: done.length, finish: t, order: done, trips: [] };
      t = at; pos = o.drop; done.push(o.uid);
    }
  }
  return { delivered: done.length, finish: t, order: done, trips: [] };
}

/** The orders of one trip, in the order walked: every pickup before its own drop-off. */
function sequences(a: Order, b?: Order): { stops: { p: Pt; uid: number; drop: boolean }[] }[] {
  const s = (o: Order, drop: boolean) => ({ p: drop ? o.drop : o.pick, uid: o.uid, drop });
  if (!b) return [{ stops: [s(a, false), s(a, true)] }];
  return [
    [s(a, false), s(b, false), s(a, true), s(b, true)], [s(a, false), s(b, false), s(b, true), s(a, true)],
    [s(b, false), s(a, false), s(a, true), s(b, true)], [s(b, false), s(a, false), s(b, true), s(a, true)],
    [s(a, false), s(a, true), s(b, false), s(b, true)], [s(b, false), s(b, true), s(a, false), s(a, true)],
  ].map((stops) => ({ stops }));
}

/**
 * The planning courier: a beam search over trips (one or two orders each) that knows the tide, waits for it when that
 * pays, and aims at the most orders delivered by the end of the day, then the earliest finish.
 */
export function planTrips(m: TravelModel, start: Pt, orders: readonly Order[], width = 60, t0 = 0, cap = 2): RunResult {
  interface St { t: number; pos: Pt; done: number[]; left: Order[]; trips: number[][] }
  let beam: St[] = [{ t: t0, pos: start, done: [], left: [...orders], trips: [] }];
  let best: St = beam[0]!;
  const better = (a: St, b: St) => a.done.length > b.done.length || (a.done.length === b.done.length && a.t < b.t);
  for (let depth = 0; depth < orders.length && beam.length; depth++) {
    const next: St[] = [];
    for (const st of beam) {
      const trips: Order[][] = [];
      for (let i = 0; i < st.left.length; i++) {
        trips.push([st.left[i]!]);
        if (cap >= 2) for (let j = i + 1; j < st.left.length; j++) trips.push([st.left[i]!, st.left[j]!]);
      }
      for (const trip of trips) {
        for (const { stops } of sequences(trip[0]!, trip[1])) {
          let t = st.t, pos = st.pos, ok = true;
          const got: number[] = [];
          for (const x of stops) {
            t = arrive(m, pos, x.p, t, true) + H; pos = x.p;
            if (x.drop) { if (t > m.dayLength) { ok = false; break; } got.push(x.uid); }
          }
          if (!ok && got.length === 0) continue;
          // A trip that runs out of day delivers only what it handed over in time; nothing else is left to try.
          const state: St = { t, pos, done: [...st.done, ...got], left: st.left.filter((o) => !trip.includes(o)), trips: [...st.trips, stops.filter((x) => !x.drop && got.includes(x.uid)).map((x) => x.uid)] };
          next.push(state);
          if (better(state, best)) best = state;
        }
      }
    }
    next.sort((a, b) => (a.done.length === b.done.length ? a.t - b.t : b.done.length - a.done.length));
    beam = next.slice(0, width).filter((s) => s.t < m.dayLength && s.left.length > 0);
  }
  return { delivered: best.done.length, finish: best.t, order: best.done, trips: best.trips.filter((x) => x.length) };
}

/** A day's orders as the travel model sees them: where each waits and where it goes (the recipient's door). */
export function ordersOf(plan: { parcels: readonly { spawn: readonly number[]; recipientId: string }[]; scenario?: { total?: number } }, home: (id: string) => Pt | undefined): Order[] {
  const total = plan.scenario?.total ?? plan.parcels.length;
  const out: Order[] = [];
  for (let uid = 0; uid < Math.min(total, plan.parcels.length); uid++) {
    const q = plan.parcels[uid]!, h = home(q.recipientId);
    if (h) out.push({ uid, pick: [q.spawn[0]!, q.spawn[2]!], drop: h });
  }
  return out;
}
