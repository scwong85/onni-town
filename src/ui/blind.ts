/**
 * M37 Blind Post (a Bargain): who a parcel is for stays hidden on this screen until you have been near them, or asked
 * anyone in town (any conversation while you carry it). A matter of what is shown, so it lives here and not in the sim.
 */
import type { ViewState } from '../sim/view';

export const BLIND_NEAR = 8;
const told = new Set<number>();
const hidden = new Set<number>();
let day = -1;

export function trackBlind(state: ViewState, localId: number, blind: boolean, posOf: (npcId: string) => { x: number; z: number }): void {
  const seed = state.plan?.seed ?? -1;
  if (seed !== day) { day = seed; told.clear(); }
  hidden.clear();
  const me = state.players.find((p) => p.id === localId);
  if (!blind || !me) return;
  for (const q of state.parcels) {
    if (q.delivered || told.has(q.uid)) continue;
    const mine = q.holder === localId || q.holder2 === localId || ((q.bag || q.pet) && (q.petOf ?? 0) === localId);
    const at = posOf(q.recipientId);
    if ((mine && me.scene?.talk) || Math.hypot(at.x - me.pos.x, at.z - me.pos.z) <= BLIND_NEAR) told.add(q.uid);
    else hidden.add(q.uid);
  }
}
export const blindHidden = (uid: number): boolean => hidden.has(uid);
