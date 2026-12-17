/**
 * M26 S3: the Sorting table's plan, in pure logic. A plan is a list of trips, each a list of order uids in the order the
 * courier means to take them up and hand them over. It is advisory (a guide, never a rule): nothing in the sim reads it.
 * The UI draws it, and the Deliver-to card follows it.
 */
import { arrive, TRAVEL, type Order, type Pt, type TravelModel } from './travel';

export interface SortPlan { trips: number[][] }

export const emptyPlan = (): SortPlan => ({ trips: [[]] });

/** Trips with no orders are dropped, but one (empty) trip always stays to put orders in. */
export function tidy(p: SortPlan): SortPlan {
  const trips = p.trips.filter((t) => t.length > 0);
  return { trips: trips.length ? trips : [[]] };
}

export const tripOf = (p: SortPlan, uid: number): number => p.trips.findIndex((t) => t.includes(uid));

/** How many orders one trip can hold: hands, satchel and pets (what the Deliver-to card calls room). */
export const tripCapacity = (room: { bagRoom: number; petRoom: number }): number => 1 + room.bagRoom + room.petRoom;

/**
 * Put an order on a trip (the last one by default), after any others. Does nothing if it is already planned or the trip is full;
 * a full trip sends the order to a new one only when `spill` is set.
 */
export function assign(p: SortPlan, uid: number, trip: number, cap: number, spill = false): SortPlan {
  if (tripOf(p, uid) >= 0) return p;
  const trips = p.trips.map((t) => [...t]);
  let i = Math.max(0, Math.min(trip, trips.length - 1));
  if (trips[i]!.length >= cap) {
    if (!spill) return p;
    trips.push([]); i = trips.length - 1;
  }
  trips[i]!.push(uid);
  return { trips };
}

export function unassign(p: SortPlan, uid: number): SortPlan {
  return tidy({ trips: p.trips.map((t) => t.filter((x) => x !== uid)) });
}

/** Move an order one place earlier (-1) or later (+1) within its trip. */
export function nudge(p: SortPlan, uid: number, by: -1 | 1): SortPlan {
  const ti = tripOf(p, uid);
  if (ti < 0) return p;
  const t = [...p.trips[ti]!], i = t.indexOf(uid), j = i + by;
  if (j < 0 || j >= t.length) return p;
  [t[i], t[j]] = [t[j]!, t[i]!];
  return { trips: p.trips.map((x, k) => (k === ti ? t : x)) };
}

/** A new, empty trip at the end (if the last one already has orders). */
export const addTrip = (p: SortPlan): SortPlan => (p.trips[p.trips.length - 1]!.length ? { trips: [...p.trips, []] } : p);

/** The plan's orders in the order they are meant to be done. */
export const planOrder = (p: SortPlan): number[] => p.trips.flat();

/**
 * What the plan says to do next: the first order not yet delivered, in plan order, and which trip it is on.
 * `held` says whether this courier carries it already (then the next step is to hand it over, else to pick it up).
 */
export function nextOnPlan(p: SortPlan, delivered: ReadonlySet<number>): { uid: number; trip: number; place: number; of: number } | null {
  for (let trip = 0; trip < p.trips.length; trip++) {
    const t = p.trips[trip]!;
    const place = t.findIndex((u) => !delivered.has(u));
    if (place >= 0) return { uid: t[place]!, trip, place, of: t.length };
  }
  return null;
}

/**
 * The plan streak: deliveries in a row, in plan order. `uids` are this courier's deliveries, oldest first. A delivery of
 * an order that is not on the plan, or out of its turn, ends the streak (nothing is lost: it is only a count).
 */
export function planStreak(p: SortPlan, uids: readonly number[]): number {
  const done = new Set<number>();
  let streak = 0;
  for (const u of uids) {
    const next = nextOnPlan(p, done);
    streak = next && next.uid === u ? streak + 1 : 0;
    done.add(u);
  }
  return streak;
}

/** One stop of an estimate: arriving at a pickup or a hand-over, in seconds into the day. */
export interface Stop { uid: number; drop: boolean; at: number; pos: Pt }
export interface TripEstimate { stops: Stop[]; start: number; end: number }

/**
 * A rough time for each trip: from where the courier stands at `t0`, take every order of the trip up in order, then hand
 * them over in order; each trip starts where the last ended. Waits for the tide when that beats the bridge.
 */
export function estimate(m: TravelModel, start: Pt, t0: number, orders: ReadonlyMap<number, Order>, p: SortPlan): TripEstimate[] {
  let t = t0, pos = start;
  const out: TripEstimate[] = [];
  for (const trip of p.trips) {
    const os = trip.map((u) => orders.get(u)).filter((o): o is Order => Boolean(o));
    if (!os.length) continue;
    const stops: Stop[] = [], from = t;
    const go = (to: Pt, uid: number, drop: boolean) => {
      const best = arrive(m, pos, to, t, true);
      t = best + TRAVEL.handover; pos = to;
      stops.push({ uid, drop, at: t, pos: to });
    };
    for (const o of os) go(o.pick, o.uid, false);
    for (const o of os) go(o.drop, o.uid, true);
    out.push({ stops, start: from, end: t });
  }
  return out;
}

/** The best plan streak of the day (the longest run of deliveries in plan order). */
export function bestPlanStreak(p: SortPlan, uids: readonly number[]): number {
  const done = new Set<number>();
  let streak = 0, best = 0;
  for (const u of uids) {
    const next = nextOnPlan(p, done);
    streak = next && next.uid === u ? streak + 1 : 0;
    best = Math.max(best, streak);
    done.add(u);
  }
  return best;
}

/** Warmth for following your plan: nothing under 3 in a row, then one less than the run, at most 5. Small on purpose. */
export const planBonus = (best: number): number => (best >= 3 ? Math.min(5, best - 1) : 0);

/** Plans as they cross the wire or the save: whole, distinct order numbers below `total`, a few trips of a few orders. */
export function cleanTrips(x: unknown, total: number): number[][] {
  if (!Array.isArray(x)) return [];
  const seen = new Set<number>(), out: number[][] = [];
  for (const t of x.slice(0, 8)) {
    if (!Array.isArray(t)) continue;
    const trip: number[] = [];
    for (const u of t.slice(0, 12)) {
      if (Number.isInteger(u) && u >= 0 && u < total && !seen.has(u)) { seen.add(u); trip.push(u as number); }
    }
    if (trip.length) out.push(trip);
  }
  return out;
}

/** Who has claimed which order, from everyone's plans (`except` leaves one courier out, usually yourself). */
export function claimsOf(plans: Readonly<Record<number, readonly (readonly number[])[]>> | undefined, except?: number): Map<number, number> {
  const m = new Map<number, number>();
  for (const [id, trips] of Object.entries(plans ?? {})) {
    if (Number(id) === except) continue;
    for (const u of trips.flat()) if (!m.has(u)) m.set(u, Number(id));
  }
  return m;
}
