import { getGear, isPetKind } from '../sim/content';
import { getLetter, getQuestDef } from '../sim/quests';
import { MAX_RANK } from '../sim/stamps';
import { freshSave, SAVE_VERSION, type PlayerSave } from './types';

type Raw = Record<string, unknown>;
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const equipped = (x: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) if (typeof v === 'string') out[k] = v;
  return out;
};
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
  // v1 -> v2 (M8–M10): ranks go up to 5 and cosmetics are real. Nothing to move; the shape is the same.
  if (r.version === 1) r = { ...r, version: 2 };
  // v2 -> v3 (M13): pets leave the cosmetics. Everyone had the seal pup for free, so they keep it (and the cat
  // if they bought one); the one they wore comes along. Gear starts empty.
  if (r.version === 2) {
    const cos = (r.cosmetics ?? {}) as Raw;
    const owned = strs(cos.owned), eq = equipped(cos.equipped);
    const pets = ['seal', ...(owned.includes('pet_cat') ? ['cat'] : [])];
    const { pet: worn, ...rest } = eq;
    r = {
      ...r, version: 3, gear: [],
      cosmetics: { owned: owned.filter((id) => !id.startsWith('pet_')), equipped: rest },
      pets: { owned: pets, chosen: worn === 'pet_cat' && pets.includes('cat') ? 'cat' : 'seal' },
    };
  }
  // v3 -> v4 (M14): quests and their letters, none yet.
  if (r.version === 3) r = { ...r, version: 4, quests: { done: [] }, letters: [] };
  // v4 -> v5 (play test after M14): several pets may come along; the chosen one is the first of them.
  if (r.version === 4) {
    const pr = (r.pets ?? {}) as Raw;
    r = { ...r, version: 5, pets: { owned: pr.owned, along: typeof pr.chosen === 'string' ? [pr.chosen] : [] } };
  }
  if (r.version !== SAVE_VERSION) return freshSave(); // from a newer build: do not guess
  const f = freshSave();
  const town = (r.town ?? {}) as Raw;
  const stats = (r.stats ?? {}) as Raw;
  const cos = (r.cosmetics ?? {}) as Raw;
  const petsRaw = (r.pets ?? {}) as Raw;
  const ownedPets = [...new Set(strs(petsRaw.owned).filter(isPetKind))];
  const friendship: Record<string, number> = {};
  for (const [k, v] of Object.entries((r.friendship ?? {}) as Raw)) if (typeof v === 'number' && v >= 0) friendship[k] = v;
  const quests = (r.quests ?? {}) as Raw;
  return {
    version: 5,
    name: typeof r.name === 'string' ? r.name.slice(0, 20) : f.name,
    rank: Math.max(1, Math.min(MAX_RANK, Math.round(num(r.rank, 1)))),
    rankTest: r.rankTest === true,
    warmth: Math.max(0, num(r.warmth, 0)),
    coins: Math.max(0, num(r.coins, 0)),
    friendship,
    cosmetics: { owned: strs(cos.owned), equipped: equipped(cos.equipped) },
    gear: [...new Set(strs(r.gear).filter((id) => getGear(id)))],
    quests: { done: [...new Set(strs(quests.done).filter((id) => getQuestDef(id)))] },
    letters: [...new Set(strs(r.letters).filter((id) => getLetter(id)))],
    pets: { owned: ownedPets, along: [...new Set(strs(petsRaw.along).filter((id) => (ownedPets as string[]).includes(id)))].slice(0, 4) },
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
