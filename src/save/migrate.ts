import { freshSave, SAVE_VERSION, type PlayerSave } from './types';

type Raw = Record<string, unknown>;
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const strs = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);

/**
 * Upgrade any stored save to the current version, one step at a time. Unknown or broken data starts fresh
 * rather than crashing the game.
 */
export function migrate(raw: unknown): PlayerSave {
  if (typeof raw !== 'object' || raw === null) return freshSave();
  let r = raw as Raw;
  // v0: the M2-era scratch shape { warmth, coins } without a version.
  if (r.version === undefined) r = { ...freshSave(), warmth: num(r.warmth, 0), coins: num(r.coins, 0), version: 1 };
  if (r.version !== SAVE_VERSION) return freshSave(); // from a newer build: do not guess
  const f = freshSave();
  const town = (r.town ?? {}) as Raw;
  const stats = (r.stats ?? {}) as Raw;
  const cos = (r.cosmetics ?? {}) as Raw;
  const friendship: Record<string, number> = {};
  for (const [k, v] of Object.entries((r.friendship ?? {}) as Raw)) if (typeof v === 'number' && v >= 0) friendship[k] = v;
  return {
    version: 1,
    name: typeof r.name === 'string' ? r.name.slice(0, 20) : f.name,
    rank: Math.max(1, Math.min(3, Math.round(num(r.rank, 1)))),
    rankTest: r.rankTest === true,
    warmth: Math.max(0, num(r.warmth, 0)),
    coins: Math.max(0, num(r.coins, 0)),
    friendship,
    cosmetics: { owned: strs(cos.owned), equipped: { ...((cos.equipped ?? {}) as Record<string, string>) } },
    town: {
      restored: strs(town.restored),
      day: Math.max(0, Math.round(num(town.day, 0))),
      lateMail: Array.isArray(town.lateMail)
        ? (town.lateMail as Raw[]).filter((m) => typeof m?.defId === 'string' && typeof m?.recipientId === 'string').map((m) => ({ defId: m.defId as string, recipientId: m.recipientId as string }))
        : [],
    },
    stats: { days: num(stats.days, 0), deliveries: num(stats.deliveries, 0), stars: num(stats.stars, 0) },
  };
}
