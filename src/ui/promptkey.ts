/**
 * What a phone prompt swiped away is keyed on (play test after M29 step 5): the action it offers and the parcel in
 * hand, not its status lines. The Dispatch board's jobs, a pet's send hint or a countdown change all the time; only a
 * new thing to do (a parcel to pick up, someone to talk to or deliver to, a shop, a lift) brings the prompt back.
 */
export function promptKey(
  act: { kind: string; parcel?: { uid: number }; npcId?: string; shopId?: string; to?: string } | null | undefined,
  held: { uid: number } | undefined,
): string {
  const what = act ? [act.kind, act.parcel?.uid ?? '', act.npcId ?? '', act.shopId ?? '', act.to ?? ''].join(':') : '';
  return `${what}|${held?.uid ?? ''}`;
}
