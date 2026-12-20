/**
 * Surprises with a place (M29 step 6): what lies somewhere in town for a courier to go and find. The renderer
 * draws a glint over each, the HUD points one ✨ arrow at the nearest, and a chime plays as you come close.
 * Read-only over the view state.
 */
import type { Vec3 } from './types';
import { BOTTLE_STORIES } from './surprises';

export type FindKind = 'bottle' | 'heist' | 'postbox' | 'letters';
export interface Find { kind: FindKind; pos: Vec3; uid?: number }
/** Within this many metres a find chimes once. */
export const FIND_CHIME = 14;

interface FindParcel { uid: number; pos: Vec3; delivered: boolean; holder: number | null; holder2?: number | null; pet?: boolean; bag?: boolean; flying?: boolean; surprise?: string }
interface FindHappening { id: string; spot?: Vec3; letters?: Vec3[]; got?: number[]; uid?: number }

const lying = (q: FindParcel) => !q.delivered && q.holder === null && (q.holder2 ?? null) === null && !q.pet && !q.bag && !q.flying;

export function findsLying(state: { parcels: readonly FindParcel[]; surprise?: { live: readonly FindHappening[] }; day: { phase: string } }): Find[] {
  if (state.day.phase !== 'playing') return [];
  const out: Find[] = [];
  const live = state.surprise?.live ?? [];
  for (const q of state.parcels) {
    if (!lying(q)) continue;
    if (q.surprise === 'bottle') out.push({ kind: 'bottle', pos: q.pos, uid: q.uid });
    else if (live.some((h) => h.id === 'gulls' && h.uid === q.uid)) out.push({ kind: 'heist', pos: q.pos, uid: q.uid });
  }
  for (const h of live) {
    if (h.id === 'postbox' && h.spot) out.push({ kind: 'postbox', pos: h.spot });
    if (h.id === 'mailbag' && h.letters) h.letters.forEach((l, i) => { if (!h.got?.includes(i)) out.push({ kind: 'letters', pos: l }); });
  }
  return out;
}

/** The nearest find to `from` (flat distance), if any. */
export function nearestFind(finds: readonly Find[], from: Vec3): { find: Find; dist: number } | null {
  let best: { find: Find; dist: number } | null = null;
  for (const f of finds) {
    const d = Math.hypot(f.pos.x - from.x, f.pos.z - from.z);
    if (!best || d < best.dist) best = { find: f, dist: d };
  }
  return best;
}

/** The stories of the bottles delivered today (for the sunset postcard), in the order they were found. */
export function bottleStories(state: { deliveries: readonly { parcelUid: number }[]; plan?: { parcels: readonly ({ surprise?: string; story?: number } | undefined)[] } | null }): string[] {
  return state.deliveries
    .map((d) => state.plan?.parcels[d.parcelUid])
    .filter((p): p is { surprise?: string; story?: number } => p?.surprise === 'bottle')
    .map((p) => BOTTLE_STORIES[p.story ?? 0] ?? '')
    .filter(Boolean);
}
