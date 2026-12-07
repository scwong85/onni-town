import { getNpcDef } from '../sim/content';
import type { ViewParcel } from '../sim/view';
import type { DeliveryRecord } from '../sim/world';
import { migrate } from './migrate';
import { freshSave, SAVE_KEY, type PlayerSave } from './types';

export { freshSave, SAVE_KEY, type PlayerSave };

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function loadSave(store: KV = localStorage): PlayerSave {
  try {
    const raw = store.getItem(SAVE_KEY);
    return raw ? migrate(JSON.parse(raw)) : freshSave();
  } catch {
    return freshSave();
  }
}

export function writeSave(save: PlayerSave, store: KV = localStorage): void {
  try { store.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage full or blocked: play on */ }
}

export const POINTS_PER_HEART = 4;
export const MAX_HEARTS = 5;
export const heartsFor = (save: PlayerSave, npcId: string): number => Math.min(MAX_HEARTS, Math.floor((save.friendship[npcId] ?? 0) / POINTS_PER_HEART));

/** Warmth to take the rank test for rank 2 and 3. */
export const RANK_COST: Record<number, number> = { 2: 10, 3: 30 };
export const RANK_NAMES = ['', 'Trainee', 'Courier', 'Senior Courier'] as const;
export const RANK_UNLOCKS = ['', 'walk, jump, carry, throw', 'umbrella glide', 'kick-sled (hold Shift / LT)'] as const;

export interface Project { id: string; name: string; cost: number; blurb: string }
/** The post office's restoration board. M6 has the first one. */
export const PROJECTS: readonly Project[] = [
  { id: 'cafe', name: 'The canal café', cost: 25, blurb: 'Reopen the boarded-up café on the far bank: Noora the barista moves in, and coffee joins the parcels.' },
];

export interface DaySummary {
  warmth: number; coins: number; stars: number; deliveries: number;
  /** Hearts gained per NPC today, with any story text unlocked. */
  hearts: { npcId: string; before: number; after: number; stories: string[] }[];
  rankedUp: number | null;
}

/**
 * Add a finished day to a save. Co-op shares Warmth and Coins; friendship goes to whoever handed each parcel
 * over. `host` also records the town's day and the late mail.
 */
export function applyDay(
  save: PlayerSave, day: { deliveries: readonly DeliveryRecord[]; parcels: readonly ViewParcel[] }, localId: number, host: boolean,
): { save: PlayerSave; summary: DaySummary } {
  const s: PlayerSave = structuredClone(save);
  const warmth = day.deliveries.reduce((a, d) => a + d.warmth, 0);
  const coins = day.deliveries.reduce((a, d) => a + d.tip, 0);
  const stars = day.deliveries.reduce((a, d) => a + d.stars, 0);
  s.warmth += warmth;
  s.coins += coins;
  const before = new Map<string, number>();
  for (const d of day.deliveries) {
    if (d.playerId !== localId) continue;
    if (!before.has(d.npcId)) before.set(d.npcId, heartsFor(s, d.npcId));
    s.friendship[d.npcId] = (s.friendship[d.npcId] ?? 0) + d.stars + (d.stars === 3 ? 1 : 0);
  }
  const hearts = [...before].map(([npcId, b]) => {
    const after = heartsFor(s, npcId);
    const stories = getNpcDef(npcId).heartRewards.filter((r) => r.hearts > b && r.hearts <= after).map((r) => r.text);
    return { npcId, before: b, after, stories };
  });
  let rankedUp: number | null = null;
  if (s.rankTest && day.deliveries.some((d) => d.forPlayer === localId && d.stars >= 1)) {
    s.rank = Math.min(3, s.rank + 1);
    s.rankTest = false;
    rankedUp = s.rank;
  }
  if (host) {
    s.town.day += 1;
    s.town.lateMail = day.parcels.filter((p) => !p.delivered && p.defId !== 'rank_letter').map((p) => ({ defId: p.defId, recipientId: p.recipientId }));
  }
  s.stats.days += 1;
  s.stats.deliveries += day.deliveries.filter((d) => d.playerId === localId).length;
  s.stats.stars += stars;
  return { save: s, summary: { warmth, coins, stars, deliveries: day.deliveries.length, hearts, rankedUp } };
}

/** Pay for the next rank test. */
export function buyRankTest(save: PlayerSave): PlayerSave | null {
  const cost = RANK_COST[save.rank + 1];
  if (!cost || save.rankTest || save.warmth < cost) return null;
  return { ...save, warmth: save.warmth - cost, rankTest: true };
}

/** Restore a town place (host's save). */
export function restore(save: PlayerSave, id: string): PlayerSave | null {
  const p = PROJECTS.find((q) => q.id === id);
  if (!p || save.town.restored.includes(id) || save.warmth < p.cost) return null;
  return { ...save, warmth: save.warmth - p.cost, town: { ...save.town, restored: [...save.town.restored, id] } };
}
