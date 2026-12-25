import { cleanName, newPage, teachersFor, together, type Outing } from '../sim/animals';
import { addMaterials, souvenirs } from '../sim/home';
import { cosmeticDefs, festivalCosmetic, getCosmetic, getGear, getNpcDef, getPetDef, isEarned, isPetKind, petDefs, petLimit, type CosmeticSlot, type Look, type PetKind } from '../sim/content';
import { baseId, combosIn, isLocked, levelUnlocks, MAX_RANK, nextLocked, perksFor } from '../sim/stamps';
import { MAX_ASCENSION } from '../sim/ascension';
import { collect, emptyFree, courierPriceFree, equip, FREE, hireable, landPick, resolvePick, signatureIds, storePrice, unequip } from '../sim/free';
import type { ViewParcel } from '../sim/view';
import { getQuestDef, type QuestRecord } from '../sim/quests';
import { nextChapter, storyChapters } from '../sim/favours';
import type { DeliveryRecord } from '../sim/world';
import { finalScore, nearMiss, postStampsFor, postStampsSplit, type RunState } from '../sim/round';
import { badgesFor, topBadges } from '../sim/badges';
import { commissionsEarned } from '../sim/commissions';
import { trophiesEarned } from '../sim/trophies';
import { lettersBetween } from '../sim/letters';
import { milestonesBetween, sealTier, type Milestone } from '../sim/milestones';
import { migrate } from './migrate';
import { freshSave, ROUND_LOG_MAX, SAVE_KEY, type PlayerSave } from './types';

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

/** Warmth to take the rank test for ranks 2–5. */
export const RANK_COST: Record<number, number> = { 2: 10, 3: 30, 4: 60, 5: 100 };
export const RANK_NAMES = ['', 'Trainee', 'Courier', 'Senior Courier', "Postmaster's Pick", 'Wind Rider'] as const;
export const RANK_UNLOCKS = [
  '', 'walk, jump, carry, throw', 'umbrella glide and Mail Hook (V / Y) · opens Old Town', 'kick-sled (hold Shift / LT) · opens the Hill',
  'double jump and wall kick · opens the Lighthouse cliffs', 'gale dash (C / RB) and riding wind gusts · opens the Island',
] as const;

export interface Project {
  id: string; name: string; cost: number; blurb: string; /** District it is in (must be open to restore). */ district: string; rank: number;
  /** A route to a new region (M15): the board lists these apart. */
  route?: boolean;
  /** A quest that must be finished first (the story leads there), with the hint the board shows until then. */
  after?: { quest: string; hint: string };
  /** Another project that must be restored first. */
  needs?: string;
}
/** The post office's restoration board. */
export const PROJECTS: readonly Project[] = [
  { id: 'cafe', name: 'The canal café', cost: 25, district: 'Old Town', rank: 2, blurb: 'Reopen the boarded-up café on the far bank: Noora the barista moves in, and coffee joins the parcels.' },
  { id: 'bakery', name: 'The harbour bakery', cost: 35, district: 'the Harbour', rank: 1, blurb: 'Light the ovens on the square again: cinnamon buns join the parcels, hot from the oven.' },
  { id: 'sauna', name: 'The hill sauna', cost: 45, district: 'the Hill', rank: 3, blurb: 'Rebuild the wood sauna: Pekka moves in, and sauna whisks need delivering.' },
  { id: 'ferry_pier', name: 'The ferry pier', cost: 50, district: 'the Island', rank: 5, blurb: 'A boardwalk across the strait to the Island, and fish crates for Olli.' },
  { id: 'ski_hill', name: 'The ski hill', cost: 60, district: 'the Hill', rank: 3, blurb: 'Snow on the Hill all year: the kick-sled is fast on every terrace, and Tove wants ski wax.' },
  { id: 'lighthouse', name: 'The lighthouse', cost: 70, district: 'the Lighthouse cliffs', rank: 4, blurb: 'Relight the great lamp: sea fog lifts sooner, and Aarne needs lantern oil.' },
  // M15: routes open new regions.
  {
    id: 'coast_road', name: 'The coast road', cost: 80, district: 'Old Town', rank: 3, route: true,
    after: { quest: 'hilda_4', hint: "Hilda knows the way: finish her story first." },
    blurb: 'Rebuild the washed-out road up the coast to Fog Point, the fishing village Ragnar wrote about. Six villagers, their mail, the chandlery, and a post bus from the post office.',
  },
  {
    id: 'fog_light', name: 'Fog Point light', cost: 60, district: 'Fog Point', rank: 4, needs: 'coast_road',
    blurb: 'Relight the old light on its rock: Torsti moves back in, sea fog lifts sooner everywhere, and he needs lamp oil from town.',
  },
  // R2: the Skerries, reached by ferry from the Island.
  {
    id: 'ferry_line', name: 'The Skerries ferry line', cost: 150, district: 'the Island', rank: 5, route: true, needs: 'fog_light',
    after: { quest: 'torsti_4', hint: "Torsti's story ends with a letter from the Skerries: finish it first." },
    blurb: "Put a ferry back on the strait to the Skerries, where Ragnar crossed on the ice. Six islanders, their mail, the lamp keeper and Ragnar's last mark, and a ferry from the Island's south shore.",
  },
  // R3: Fell Valley, the high valley behind the Hill.
  {
    id: 'pass_road', name: 'The pass road', cost: 200, district: 'the Hill', rank: 4, route: true, needs: 'ferry_line',
    after: { quest: 'ilse_3', hint: "Ragnar's last mark on the Skerries points up the fell: finish Ilse's story first." },
    blurb: "Clear the old mail road over the pass behind the Hill. A high valley opens: six folk, a sawmill, a dairy and a frozen tarn, a lift that runs between the village and the high farm, and the end of Ragnar's trail. Deep cold up there: hot and cold mail drift twice as fast.",
  },
];

/** Why a project can't be restored yet (null: it can, Warmth permitting). */
export function projectLock(save: PlayerSave, p: Project): string | null {
  if (save.rank < p.rank) return `${p.district} opens at ${RANK_NAMES[p.rank]} rank.`;
  if (p.needs && !save.town.restored.includes(p.needs)) return `Restore ${PROJECTS.find((q) => q.id === p.needs)?.name ?? p.needs} first.`;
  if (p.after && !save.quests.done.includes(p.after.quest)) return p.after.hint;
  return null;
}

/** Locked Stamps this save has opened, as profile unlocks (`stamp:<id>`). */
export const unlocksOf = (save: PlayerSave): string[] => save.meta.stampsUnlocked.map((id) => `stamp:${id}`);

/**
 * Does the player have this cosmetic? Bought, free, or (M24) a milestone earned: its courier has reached the
 * milestone's Ascension level (derived, so a player already that high has it at once).
 */
export function owns(save: PlayerSave, id: string): boolean {
  const c = getCosmetic(id);
  if (!c) return false;
  if (c.milestone) return (save.meta.couriers[c.milestone.courier]?.ascension ?? 0) >= c.milestone.level;
  // A4: a Festival's piece is the first win of that Festival (derived from the Album).
  if (c.festival) return save.album.festivals.includes(c.festival);
  // A5: a commission's piece is the commission done.
  if (c.commission) return (save.meta.commissions ?? []).includes(c.commission);
  return c.cost === 0 || save.cosmetics.owned.includes(id);
}

/** What a courier wears in one slot map: owned (or free) cosmetics in their own slot. */
const wornIn = (save: PlayerSave, slots: Record<string, string>): Look => {
  const out: Look = {};
  for (const [slot, id] of Object.entries(slots)) {
    const c = getCosmetic(id);
    if (c && c.slot === slot && owns(save, id)) out[c.slot] = id;
  }
  return out;
};

/** v13: the slot map a courier wears: their own outfit if they have one, else the shared one. */
export const outfitOf = (save: PlayerSave, courier?: string): Record<string, string> =>
  (courier && save.cosmetics.outfits[courier]) || save.cosmetics.equipped;

/**
 * What a courier wears today: equipped cosmetics they own (v13: the round courier's own outfit), plus the coat
 * chosen for each pet (`coat_<kind>`), which the renderer reads.
 */
export function lookOf(save: PlayerSave, courier?: string): Look {
  const out = wornIn(save, outfitOf(save, courier));
  for (const [kind, name] of Object.entries(save.pets.coats)) out[`coat_${kind}`] = name;
  return out;
}

/** UX PR 5 try-on: the courier's look with one slot swapped (`null`: their own), owned or not: only a preview. */
export function tryOnLook(save: PlayerSave, courier: string | undefined, slot: CosmeticSlot, id: string | null): Look {
  const out = wornIn(save, outfitOf(save, courier));
  const c = id ? getCosmetic(id) : undefined;
  if (c && c.slot === slot) out[slot] = c.id; else delete out[slot];
  return out;
}

/** v13: choose a pet's coat (one of its variants by name). */
export function setPetCoat(save: PlayerSave, kind: string, name: string): PlayerSave | null {
  if (!isPetKind(kind) || !(getPetDef(kind).variants ?? []).some((v) => v.name === name)) return null;
  return { ...save, pets: { ...save.pets, coats: { ...save.pets.coats, [kind]: name } } };
}

/** Put on (in `slot`) a cosmetic for one courier, or for the shared outfit with no courier. */
const wearIn = (save: PlayerSave, slot: string, id: string | null, courier?: string): PlayerSave['cosmetics'] => {
  const slots = { ...outfitOf(save, courier) };
  if (id === null) delete slots[slot]; else slots[slot] = id;
  return courier ? { ...save.cosmetics, outfits: { ...save.cosmetics.outfits, [courier]: slots } } : { ...save.cosmetics, equipped: slots };
};

/** Buy a cosmetic with Coins (and wear it). */
export function buyCosmetic(save: PlayerSave, id: string): PlayerSave | null {
  const c = cosmeticDefs.find((d) => d.id === id);
  if (!c || isEarned(c) || save.cosmetics.owned.includes(id) || save.coins < c.cost) return null;
  return {
    ...save, coins: save.coins - c.cost,
    cosmetics: { ...wearIn(save, c.slot, id), owned: [...save.cosmetics.owned, id] },
  };
}

/** F2: hire a courier for free play (their kit verb and Stamps join); each costs more than the last. */
export function hireCourier(save: PlayerSave, id: string): PlayerSave | null {
  if (!hireable(save.free).includes(id) || save.coins < courierPriceFree(save.free)) return null;
  return { ...save, coins: save.coins - courierPriceFree(save.free), free: { ...save.free, couriers: [...save.free.couriers, id] } };
}
/** Free play starts over: its book, couriers, coins, Warmth, rank, gear, pets, quests and days. Rounds, the Album, post stamps, cosmetics and restored places stay. */
export function resetFreePlay(save: PlayerSave): PlayerSave {
  return {
    ...save, rank: 1, rankTest: false, warmth: 0, coins: 0, gear: [], pets: { owned: [], along: [], coats: {} }, animals: {}, postmarks: [], quests: { done: [] }, letters: [],
    town: { ...save.town, day: 0, lateMail: [] }, free: emptyFree(),
  };
}
/** M39: a district challenge passed. */
export function addPostmark(save: PlayerSave, id: string): PlayerSave {
  return save.postmarks.includes(id) ? save : { ...save, postmarks: [...save.postmarks, id] };
}
/** The evening Stamp store: buy a Stamp into the collection (equipped if a slot is free; it must add or upgrade). */
export function buyFreeStamp(save: PlayerSave, id: string): PlayerSave | null {
  const price = storePrice(id);
  const r = resolvePick(save.free.stamps, id);
  if (save.coins < price || r.kind === 'payout') return null;
  const landed = landPick(save.free.stamps, save.free.equipped, FREE.slots, r);
  const got = collect({ ...save.free, stamps: landed.owned, equipped: landed.equipped }, id);
  return { ...save, coins: save.coins - price + got.coins, free: got.free };
}
/** F2: put an owned Stamp into play (a slot must be free). */
export function equipFreeStamp(save: PlayerSave, id: string): PlayerSave | null {
  const equipped = equip(save.free, id);
  return equipped ? { ...save, free: { ...save.free, equipped } } : null;
}
/** F2: take a Stamp out of play. It stays in the collection and keeps its upgrade. */
export function unequipFreeStamp(save: PlayerSave, id: string): PlayerSave | null {
  const equipped = unequip(save.free, id);
  return equipped ? { ...save, free: { ...save.free, equipped } } : null;
}

/** Buy gear at the courier supply (M13): it works at once and for good. */
export function buyGear(save: PlayerSave, id: string): PlayerSave | null {
  const g = getGear(id);
  if (!g || save.gear.includes(id) || save.coins < g.cost || save.rank < g.rank) return null;
  return { ...save, coins: save.coins - g.cost, gear: [...save.gear, id] };
}

/**
 * M38: an animal met and won over (or the first one chosen). It gets a page in the field book and comes along at once:
 * with room for one, it takes the place of whoever came before.
 */
export function meetAnimal(save: PlayerSave, id: PetKind, day: number, district: string): PlayerSave | null {
  if (!isPetKind(id) || save.animals[id]) return null;
  const owned = save.pets.owned.includes(id) ? save.pets.owned : [...save.pets.owned, id];
  const along = [...save.pets.along.filter((p) => p !== id), id].slice(-petsAllowed(save));
  return { ...save, animals: { ...save.animals, [id]: newPage(day, district) }, pets: { ...save.pets, owned, along } };
}

/** M38: what you call it. */
export function nameAnimal(save: PlayerSave, id: PetKind, name: string): PlayerSave {
  const page = save.animals[id];
  return page ? { ...save, animals: { ...save.animals, [id]: { ...page, name: cleanName(name) } } } : save;
}

/** M41: `kind` learns its trick from `teacher`, whose own page must be full. It knows one at a time: a new one takes the old one's place. */
export function teachTrick(save: PlayerSave, kind: PetKind, teacher: PetKind): PlayerSave | null {
  const page = save.animals[kind];
  if (!page || page.trick === teacher || !teachersFor(save.animals, kind).includes(teacher)) return null;
  return { ...save, animals: { ...save.animals, [kind]: { ...page, trick: teacher } } };
}

/** M41: what the animals that come along have learned, as the sim wants it. */
export const tricksOf = (save: PlayerSave): Partial<Record<PetKind, PetKind>> =>
  Object.fromEntries(petsOf(save).flatMap((k) => (save.animals[k]?.trick ? [[k, save.animals[k]!.trick!]] : [])));

/** M38: a delivery made with these animals along goes into their pages. */
export function recordOuting(save: PlayerSave, along: readonly PetKind[], o: Omit<Outing, 'matched'>, paws?: PetKind): PlayerSave {
  const animals = { ...save.animals };
  for (const k of new Set(along)) { const page = animals[k]; if (page) animals[k] = together(k, page, { ...o, matched: paws === k }); }
  return { ...save, animals };
}

/** How many pets this courier may bring (rank, and the pet harness). */
export const petsAllowed = (save: PlayerSave): number => petCap(save.rank, save.gear, save.free?.couriers);

/** The pets a courier may bring: rank and harness, or, in free play, what a hired Wilma's kit gives (her four). */
export function petCap(rank: number, gear: readonly string[], hired: readonly string[] = []): number {
  const base = petLimit(rank, perksFor([], rank, gear).petsAlong);
  return hired.length ? Math.max(base, Math.min(4, perksFor(signatureIds(hired), rank, gear, true).petSlots)) : base;
}

/** Take an owned pet along tomorrow, or leave it at home (a toggle). Full: the earliest chosen stays home. */
export function togglePet(save: PlayerSave, id: string): PlayerSave | null {
  if (!save.pets.owned.includes(id)) return null;
  if (save.pets.along.includes(id)) return { ...save, pets: { ...save.pets, along: save.pets.along.filter((p) => p !== id) } };
  const along = [...save.pets.along, id];
  return { ...save, pets: { ...save.pets, along: along.slice(Math.max(0, along.length - petsAllowed(save))) } };
}

/** Leave every pet at home tomorrow. */
export const noPets = (save: PlayerSave): PlayerSave => ({ ...save, pets: { ...save.pets, along: [] } });

/** The pets that come along today, within the limit. */
export const petsOf = (save: PlayerSave): PetKind[] =>
  save.pets.along.filter((id): id is PetKind => isPetKind(id) && save.pets.owned.includes(id)).slice(0, petsAllowed(save));

/** Wear (or, with the same id again, take off) an owned cosmetic; v13: on one courier's own outfit if given. */
export function equipCosmetic(save: PlayerSave, id: string, courier?: string): PlayerSave | null {
  const c = cosmeticDefs.find((d) => d.id === id);
  if (!c || !owns(save, id)) return null;
  const off = outfitOf(save, courier)[c.slot] === id;
  return { ...save, cosmetics: wearIn(save, c.slot, off ? null : id, courier) };
}

/** v13: take a slot off one courier (their own look shows), or off the shared outfit. */
export function clearSlot(save: PlayerSave, slot: string, courier?: string): PlayerSave {
  return { ...save, cosmetics: wearIn(save, slot, null, courier) };
}

export interface DaySummary {
  warmth: number; coins: number; stars: number; deliveries: number;
  /** M30: townsfolk's little stories told today (one each, at most STORIES_A_DAY). */
  stories: TownStory[];
  rankedUp: number | null;
  /** Quests this courier finished today (M14): their Coins are in `coins`. */
  quests: QuestRecord[];
}

/** M30: a townsperson's little story, told on the postcard. */
export interface TownStory { npcId: string; text: string }
/** At most this many stories on one postcard. */
export const STORIES_A_DAY = 3;

/**
 * M30: after a day you delivered to someone, they tell their next little story, in order, one
 * each, at most STORIES_A_DAY (mutates `s`: `album.told` counts each one's stories told).
 */
function tellStories(s: PlayerSave, deliveries: readonly DeliveryRecord[], localId: number): TownStory[] {
  const out: TownStory[] = [];
  for (const d of deliveries) {
    if (out.length >= STORIES_A_DAY) break;
    if (d.playerId !== localId || out.some((t) => t.npcId === d.npcId)) continue;
    const told = s.album.told[d.npcId] ?? 0;
    const text = getNpcDef(d.npcId).stories[told];
    if (text === undefined) continue;
    s.album.told[d.npcId] = told + 1;
    out.push({ npcId: d.npcId, text });
  }
  return out;
}

/**
 * A round day's end in the save (M17): townsfolk's stories, the album and the stats. Coins and Warmth belong to the run
 * (`settleDay`), not the save.
 */
export function applyRoundDay(
  save: PlayerSave, day: { deliveries: readonly DeliveryRecord[]; questLog?: readonly QuestRecord[] }, run: Pick<RunState, 'courier' | 'card'> & { day?: number }, localId = 0,
): { save: PlayerSave; stories: TownStory[] } {
  const s: PlayerSave = structuredClone(save);
  const stories = tellStories(s, day.deliveries, localId);
  const round = s.stats.rounds + 1;
  for (const d of day.deliveries) {
    if (d.playerId !== localId) continue;
    const a = s.album.parcels[d.defId] ?? { delivered: 0, bestStars: 0, first: { courier: run.courier, round, ...(run.day ? { day: run.day } : {}) } };
    s.album.parcels[d.defId] = { ...a, delivered: a.delivered + 1, bestStars: Math.max(a.bestStars, d.stars) };
  }
  if (!s.album.cards.includes(run.card)) s.album.cards.push(run.card);
  // M21: favours and story chapters finished today; a chapter's letter is kept to read again.
  for (const q of day.questLog ?? []) {
    if (q.playerId !== localId) continue;
    const a = s.album.favours[q.questId] ?? { done: 0, first: { courier: run.courier, round, ...(run.day ? { day: run.day } : {}) } };
    s.album.favours[q.questId] = { ...a, done: a.done + 1 };
    if (q.letter && !s.letters.includes(q.letter)) s.letters.push(q.letter);
  }
  const mine = day.deliveries.filter((d) => d.playerId === localId);
  s.stats.days += 1;
  s.stats.deliveries += mine.length;
  s.stats.stars += mine.reduce((a, d) => a + d.stars, 0);
  return { save: s, stories };
}

/**
 * M21: the story chapter a new round tells, if one is due: one chapter for each round won (any courier), in order
 * (Hilda's, then Torsti's).
 */
export function storyDue(save: PlayerSave): string | undefined {
  const wins = Object.values(save.meta.couriers).reduce((a, c) => a + c.wins, 0);
  const told = storyChapters().filter((id) => save.album.favours[id]);
  return told.length < wins ? nextChapter(told) : undefined;
}

/** M21: the between-day event on the shop's table goes in the album the first time it is seen. */
export function recordEventSeen(save: PlayerSave, run: Pick<RunState, 'event'>): PlayerSave {
  const id = run.event?.id;
  if (!id || save.album.events.includes(id)) return save;
  return { ...save, album: { ...save.album, events: [...save.album.events, id] } };
}

/** M21: a favour (or story chapter) finished, counted in the album with who did it first. */
export function recordFavour(save: PlayerSave, id: string, who: { courier: string; round: number; day: number }): PlayerSave {
  const a = save.album.favours[id] ?? { done: 0, first: { ...who } };
  return { ...save, album: { ...save.album, favours: { ...save.album.favours, [id]: { ...a, done: a.done + 1 } } } };
}

/** M25: after this many lost rounds in a row at a level, the next round opens with a free Safety Stamp pick. */
export const PITY_AFTER = 3;
const nextStreaks = (old: Record<string, number> | undefined, level: number, result: 'lost' | 'won' | 'other'): Record<string, number> => {
  const out = { ...(old ?? {}) };
  if (result === 'lost') out[String(level)] = (out[String(level)] ?? 0) + 1;
  else if (result === 'won') delete out[String(level)];
  return out;
};
/** Does this courier's next round at `level` get the pity pick? */
export const pityDue = (save: PlayerSave, courier: string, level: number): boolean => (save.meta.couriers[courier]?.lossStreak?.[String(level)] ?? 0) >= PITY_AFTER;

/** What a finished round gave: post stamps, the place a win restored, and (M19a) Stamps unlocked and the level opened. */
export interface RoundReward {
  postStamps: number; restored: string | null; unlocked: string[]; ascensionOpened: number | null; combos: string[];
  /** M24: the post stamps' parts (the score's tenth, the win bonus by level), badges, milestones reached, and
   * Stamps whose seal reached a new tier (base id and the new level). */
  /** M25: a lost Festival within a fifth of its target pays half a win's bonus (already counted in `postStamps`). */
  nearMiss?: { postStamps: number; why: string };
  postSplit?: { score: number; win: number }; badges?: string[]; milestones?: Milestone[]; seals?: { id: string; level: number }[];
  /** A4: the wardrobe piece this round's first win of its Festival earned. */
  festivalCosmetic?: string;
  /** A5: commissions this round completed (each pays its post stamps once, already counted in the save). */
  commissions?: string[];
  /** M27: the materials this round sent home (ids, repeats allowed). */
  souvenirs?: string[];
  /** A7: town trophies this round built (ids). */
  trophies?: string[];
  /** A6: the courier's story letters that arrived with the level this round opened. */
  letters?: string[];
}

/** The next place on the board a round win restores (in board order; ranks and quest gates don't apply to rounds). */
export const nextRestoration = (save: PlayerSave): Project | undefined =>
  PROJECTS.find((p) => !save.town.restored.includes(p.id) && (!p.needs || save.town.restored.includes(p.needs)));

/** Close a round in the save: the courier's record, post stamps, a restored place on a win; the run is cleared. */
export function finishRound(save: PlayerSave, run: RunState, at = new Date().toISOString()): { save: PlayerSave; reward: RoundReward } {
  const s: PlayerSave = structuredClone(save);
  s.album.badges ??= {};
  s.meta.stampSeals ??= {};
  // v11 (balancing pass): the Round log, newest first.
  s.meta.roundLog = [{
    at, courier: run.courier, ascension: run.ascension ?? 0, relaxed: false, seed: run.seed, ended: run.ended ?? '',
    score: finalScore(run), days: structuredClone(run.history), stamps: [...run.stamps], badges: topBadges(run),
  }, ...(s.meta.roundLog ?? [])].slice(0, ROUND_LOG_MAX);
  // M24: badges into the album's tally.
  const badges = topBadges(run);
  for (const b of badgesFor(run)) s.album.badges[b] = (s.album.badges[b] ?? 0) + 1;
  const won = run.ended === 'won';
  const c = s.meta.couriers[run.courier] ?? { ascension: 0, bestScore: 0, wins: 0, rounds: 0, festivalsWon: 0 };
  // M19a: a win at the highest level this courier has opened opens the next (up to A15). `ascension` is that level.
  const level = run.ascension ?? 0;
  const opens = won && level >= c.ascension && c.ascension < MAX_ASCENSION;
  s.meta.couriers[run.courier] = {
    ascension: opens ? c.ascension + 1 : c.ascension, bestScore: Math.max(c.bestScore, finalScore(run)), wins: c.wins + (won ? 1 : 0), rounds: c.rounds + 1,
    // M21: a win is the Festival day won (the round's last day).
    festivalsWon: (c.festivalsWon ?? 0) + (won ? 1 : 0),
    // v17 (M25): rounds lost in a row at this level (a win clears it); three open the pity pick.
  };
  const streak = nextStreaks(c.lossStreak, level, run.ended === 'lost' ? 'lost' : won ? 'won' : 'other');
  if (Object.keys(streak).length) s.meta.couriers[run.courier]!.lossStreak = streak;
  // M19a unlocks: one common rare per round finished; the courier's next rare on a win; and any locked Stamp the
  // book got early (a courier challenge) stays open.
  const unlocked: string[] = [];
  const open = (id: string | undefined) => { if (id && !s.meta.stampsUnlocked.includes(id)) { s.meta.stampsUnlocked.push(id); unlocked.push(id); } };
  for (const id of run.stamps.map(baseId)) if (isLocked(id, s.meta.stampsUnlocked)) open(id);
  open(nextLocked('common', s.meta.stampsUnlocked));
  // M19b: reaching A5 (any courier) opens the legendaries, A8 the borrowed badges.
  for (const id of levelUnlocks(s.meta.couriers[run.courier]!.ascension)) open(id);
  if (won) open(nextLocked(run.courier, s.meta.stampsUnlocked));
  const combos = combosIn(run.stamps).map((k) => k.id).filter((id) => !s.meta.combos.includes(id));
  s.meta.combos.push(...combos);
  const miss = nearMiss(run);
  const postStamps = postStampsFor(run) + (miss?.postStamps ?? 0);
  s.meta.postStamps += postStamps;
  // M24: a winning book's Stamps keep a seal of the best level they won at; the round end names new tiers.
  const seals: { id: string; level: number }[] = [];
  if (won) {
    for (const id of new Set(run.stamps.map(baseId))) {
      const before = s.meta.stampSeals[id];
      if (before !== undefined && before >= level) continue;
      s.meta.stampSeals[id] = level;
      if (before === undefined || sealTier(before).id !== sealTier(level).id) seals.push({ id, level });
    }
  }
  const reached = opens ? milestonesBetween(run.courier, c.ascension, c.ascension + 1) : [];
  const mail = opens ? lettersBetween(run.courier, c.ascension, c.ascension + 1).map((l) => l.id) : [];
  const firstFestival = won && !s.album.festivals.includes(run.festival);
  if (firstFestival) s.album.festivals.push(run.festival);
  const festPiece = firstFestival ? festivalCosmetic(run.festival)?.id : undefined;
  // A5: commissions done by this round (the courier's record above already counts this round's win).
  s.meta.commissions ??= [];
  const wins = Object.fromEntries(Object.entries(s.meta.couriers).map(([k, v]) => [k, v.wins]));
  const jobs = commissionsEarned(run, s.meta.commissions, wins);
  for (const j of jobs) { s.meta.commissions.push(j.id); s.meta.postStamps += j.reward.postStamps; }
  // A7: a won round at a trophy's level builds it, in honour of this courier.
  s.meta.trophies ??= [];
  const built = won ? trophiesEarned(level, s.meta.trophies) : [];
  for (const t of built) s.meta.trophies.push({ id: t.id, courier: run.courier, level });
  s.stats.rounds += 1;
  const place = won ? nextRestoration(s) : undefined;
  if (place) s.town.restored.push(place.id);
  delete s.run;
  // M27: a few souvenir materials go home for the house (more for a win).
  const keep = souvenirs(run.seed, won);
  addMaterials(s.home, keep);
  return { save: s, reward: { souvenirs: keep, postStamps, restored: place?.id ?? null, unlocked, ascensionOpened: opens ? c.ascension + 1 : null, combos, postSplit: postStampsSplit(run), ...(miss ? { nearMiss: miss } : {}), badges, milestones: reached, seals, ...(festPiece ? { festivalCosmetic: festPiece } : {}), ...(jobs.length ? { commissions: jobs.map((j) => j.id) } : {}), ...(mail.length ? { letters: mail } : {}), ...(built.length ? { trophies: built.map((t) => t.id) } : {}) } };
}

/** A cosmetic's price in post stamps (M17's wardrobe): a tenth of its old coin price, at least 2. */
export const postStampCost = (id: string): number => Math.max(2, Math.ceil((cosmeticDefs.find((d) => d.id === id)?.cost ?? 0) / 10));

/** Buy a cosmetic with post stamps (and wear it). */
export function buyCosmeticWithPostStamps(save: PlayerSave, id: string, courier?: string): PlayerSave | null {
  const c = cosmeticDefs.find((d) => d.id === id);
  if (!c || c.cost === 0 || isEarned(c) || save.cosmetics.owned.includes(id) || save.meta.postStamps < postStampCost(id)) return null;
  return {
    ...save, meta: { ...save.meta, postStamps: save.meta.postStamps - postStampCost(id) },
    cosmetics: { ...wearIn(save, c.slot, id, courier), owned: [...save.cosmetics.owned, id] },
  };
}

/**
 * Add a finished day to a save. Co-op shares Warmth and Coins; a townsperson's story goes to whoever delivered
 * to them. `host` also records the town's day and the late mail.
 */
export function applyDay(
  save: PlayerSave,
  day: { deliveries: readonly DeliveryRecord[]; parcels: readonly ViewParcel[]; quests?: { records: readonly QuestRecord[] } },
  localId: number, host: boolean,
): { save: PlayerSave; summary: DaySummary } {
  const s: PlayerSave = structuredClone(save);
  const warmth = day.deliveries.reduce((a, d) => a + d.warmth, 0);
  const coins = day.deliveries.reduce((a, d) => a + d.tip, 0);
  const stars = day.deliveries.reduce((a, d) => a + d.stars, 0);
  s.warmth += warmth;
  s.coins += coins;
  const stories = tellStories(s, day.deliveries, localId);
  // Quests (M14): their Coins and letters go to the courier who finished them.
  const quests = (day.quests?.records ?? []).filter((q) => q.playerId === localId);
  for (const q of quests) {
    s.coins += q.coins;
    if (!s.quests.done.includes(q.questId)) s.quests.done.push(q.questId);
    if (q.letter && !s.letters.includes(q.letter)) s.letters.push(q.letter);
    for (const id of getQuestDef(q.questId)?.reward.stamps ?? []) if (!s.meta.stampsUnlocked.includes(id)) s.meta.stampsUnlocked.push(id); // R2: a story's Stamps
  }
  let rankedUp: number | null = null;
  if (s.rankTest && day.deliveries.some((d) => d.forPlayer === localId && d.stars >= 1)) {
    s.rank = Math.min(MAX_RANK, s.rank + 1);
    s.rankTest = false;
    rankedUp = s.rank;
  }
  if (host) {
    s.town.day += 1;
    s.town.lateMail = day.parcels.filter((p) => !p.delivered && !p.streamed && p.defId !== 'rank_letter').map((p) => ({ defId: p.defId, recipientId: p.recipientId }));
  }
  s.stats.days += 1;
  s.stats.deliveries += day.deliveries.filter((d) => d.playerId === localId).length;
  s.stats.stars += stars;
  return { save: s, summary: { warmth, coins: coins + quests.reduce((a, q) => a + q.coins, 0), stars, deliveries: day.deliveries.length, stories, rankedUp, quests } };
}

/** Pay for the next rank test. */
export function buyRankTest(save: PlayerSave): PlayerSave | null {
  const cost = RANK_COST[save.rank + 1];
  if (!cost || save.rankTest || save.warmth < cost) return null;
  return { ...save, warmth: save.warmth - cost, rankTest: true };
}

/** Restore a town place (host's save). Its district must be open to the host. */
export function restore(save: PlayerSave, id: string): PlayerSave | null {
  const p = PROJECTS.find((q) => q.id === id);
  if (!p || save.town.restored.includes(id) || save.warmth < p.cost || projectLock(save, p)) return null;
  return { ...save, warmth: save.warmth - p.cost, town: { ...save.town, restored: [...save.town.restored, id] } };
}
