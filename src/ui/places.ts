import { districtAt, level, type Level } from '../sim/level';
import type { DayPlan } from '../sim/dayplan';

/** District names as the player reads them (also on the round screens). */
const NAMES: Record<string, string> = { harbour: 'Harbour', oldtown: 'Old Town', hill: 'the Hill', cliffs: 'Lighthouse cliffs', island: 'the Island', fogpoint: 'Fog Point', skerries: 'the Skerries', fell: 'Chinatown' };
export const districtLabel = (id: string): string => NAMES[id] ?? id;
/** The same, starting a sentence or a banner ("The Hill"). */
export const districtTitle = (id: string): string => { const n = districtLabel(id); return n.charAt(0).toUpperCase() + n.slice(1); };

/**
 * Announces the district a courier walks into (play test: "show where I am"). A new district counts once the courier has
 * stayed `settleMs`, so running along a border does not flicker. The first district seen is the baseline: no banner for it.
 */
export class DistrictWatch {
  private shown: string | null = null;
  private cand: string | null = null;
  private since = 0;
  constructor(private readonly settleMs = 400) {}
  step(id: string | null, nowMs: number): string | null {
    if (id === null) { this.cand = null; return null; }
    if (this.shown === null) { this.shown = id; this.cand = id; return null; }
    if (id !== this.cand) { this.cand = id; this.since = nowMs; }
    if (id !== this.shown && nowMs - this.since >= this.settleMs) { this.shown = id; return id; }
    return null;
  }
  /** A new day or a teleport: forget where we were. */
  reset(): void { this.shown = null; this.cand = null; }
}

/** The districts a day's mail comes from, the busiest first: where senders wait at the start and where the stream's senders live. */
export function mailDistricts(plan: Pick<DayPlan, 'parcels' | 'stream'> | null | undefined, lv: Pick<Level, 'npcs'> = level): string[] {
  if (!plan) return [];
  const count = new Map<string, number>();
  const at = (p: { spawn: [number, number, number]; senderId?: string }) => {
    const npc = p.senderId ? lv.npcs.find((n) => n.id === p.senderId) : undefined;
    const x = npc ? npc.pos[0] : p.spawn[0], z = npc ? npc.pos[2] : p.spawn[2];
    const d = districtAt(x, z);
    count.set(d, (count.get(d) ?? 0) + 1);
  };
  for (const p of plan.parcels) at(p);
  for (const p of plan.stream ?? []) at(p);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([d]) => d);
}
