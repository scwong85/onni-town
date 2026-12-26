import { readSlots } from '../sim/storyslot';
import { emptyHome, FURNITURE, HOME, getMaterial, KITCHEN, MAX_BOND, rescaleBond, SLOTS, type HomeState } from '../sim/home';
import { emptyFree, FREE, slotsUsed, type FreeBook } from '../sim/free';
import { getGear, getParcelDef, getPetDef, isPetKind, npcDefs, type PetKind } from '../sim/content';
import { courierDefs, dayCards, festivalDefs, ROUND, type DaySummary, type RunState } from '../sim/round';
import { eventDefs, isSnack, POCKETS } from '../sim/surprises';
import { baseId, comboDefs, getStampDef, levelUnlocks, stampDefs, rareLocks } from '../sim/stamps';
import { getBadge } from '../sim/badges';
import { getCommission } from '../sim/commissions';
import { getTrophy, trophyDefs } from '../sim/trophies';
import { getLetter, getQuestDef } from '../sim/quests';
import { MAX_RANK } from '../sim/stamps';
import { MAX_ASCENSION } from '../sim/ascension';
import { taskDef } from '../sim/tasks';
import { cleanName, MOMENTS_KEPT, newPage, TASKS, teachersFor, type FieldBook } from '../sim/animals';
import { freshSave, ROUND_LOG_MAX, SAVE_VERSION, type AlbumFirst, type PlayerSave, type RoundLogEntry } from './types';

/** Combos renamed since they shipped (balancing: Tailwind + Quick Step was Slipstream, the name of a Siri Stamp). */
const RENAMED_COMBOS: Record<string, string> = { slipstream: 'fair_wind' };

type Raw = Record<string, unknown>;
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const equipped = (x: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) if (typeof v === 'string') out[k] = v;
  return out;
};
/** v13: a round courier's own outfit, for couriers that exist. */
const outfitsOf = (x: unknown): Record<string, Record<string, string>> => {
  const out: Record<string, Record<string, string>> = {};
  if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) if (courierDefs.some((d) => d.id === k)) out[k] = equipped(v);
  return out;
};
/** v13: a pet's chosen coat, by kind, kept only when the kind has that variant. */
const coatsOf = (x: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) if (typeof v === 'string' && isPetKind(k) && (getPetDef(k).variants ?? []).some((c) => c.name === v)) out[k] = v;
  return out;
};
const strs = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);

/** M38: the field book as saved. Every owned pet has a page, and every page is an owned pet. */
function bookOf(raw: unknown, owned: readonly string[]): FieldBook {
  const out: FieldBook = {};
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
  const count = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.round(x) : 0);
  for (const k of owned.filter(isPetKind)) {
    const p = ((raw as Record<string, unknown> | undefined)?.[k] ?? {}) as Record<string, unknown>;
    out[k] = {
      name: typeof p.name === 'string' ? cleanName(p.name) : '', day: count(p.day), district: typeof p.district === 'string' ? p.district : '',
      done: [...new Set(list(p.done).filter((id) => TASKS.some((t) => t.id === id)))], count: count(p.count), matched: count(p.matched),
      places: [...new Set(list(p.places))], moments: list(p.moments).slice(-MOMENTS_KEPT),
    };
  }
  // M41: a trick stays only while its teacher is here with a full page.
  for (const k of owned.filter(isPetKind)) {
    const t = ((raw as Record<string, unknown> | undefined)?.[k] as Record<string, unknown> | undefined)?.trick;
    if (typeof t === 'string' && teachersFor(out, k).includes(t as PetKind)) out[k]!.trick = t as PetKind;
  }
  return out;
}

/**
 * Upgrade any stored save to the current version, one step at a time. Unknown or broken data starts fresh
 * rather than crashing the game.
 */
export function migrate(raw: unknown): PlayerSave {
  if (typeof raw !== 'object' || raw === null) return freshSave();
  let r = upTo5(raw as Raw);
  // v5 -> v6 (M17): rounds replace the endless days. A fresh start (at today's version) that keeps the name and
  // the cosmetics, with a one-time notice.
  if (r.version === 5) {
    const f = freshSave();
    const played = num(((r.stats ?? {}) as Raw).days, 0) > 0;
    r = { ...f, name: r.name, cosmetics: r.cosmetics, ...(played ? { notice: 'fresh' } : {}) };
  }
  // v6 -> v7 (M17b): a run gains Snack pockets, the shop's event card and the treasure map. sanitizeRun fills in
  // their defaults (empty pockets, no card), so the shape is otherwise the same.
  if (r.version === 6) r = { ...r, version: 7 };
  // v7 -> v8 (M18): a run gains a pack (Wilma's pets beyond the first) and its challenge day. A run under way
  // gets its challenge on day 3, or on the day it has reached if that is day 4; past that it has none.
  if (r.version === 7) {
    const run = r.run as Raw | undefined;
    const day = num(run?.day, 0);
    r = { ...r, version: 8, ...(run ? { run: { ...run, pack: [], ...(day <= 4 ? { challengeDay: Math.max(3, day) } : {}) } } : {}) };
  }
  // v8 -> v9 (M19a): most rare Stamps are now unlocked by finishing rounds. A courier who has finished one
  // already keeps them all; a run gains its book pages (no Bookbinding yet, deliveries counted from now).
  if (r.version === 8) {
    const stats = (r.stats ?? {}) as Raw;
    const meta = (r.meta ?? {}) as Raw;
    const grant = num(stats.rounds, 0) > 0 ? rareLocks() : [];
    const run = r.run as Raw | undefined;
    r = {
      ...r, version: 9, meta: { ...meta, combos: [], stampsUnlocked: [...new Set([...strs(meta.stampsUnlocked), ...grant])] },
      ...(run ? { run: { ...run, bindings: 0, delivered: 0 } } : {}),
    };
  }
  // v9 -> v10 (M19b): book ids may end in `+` and a run may carry a promise (nothing to move). Legendaries open
  // with any courier at A5 and the borrowed badges at A8, so a save already there gets them now.
  if (r.version === 9) {
    const meta = (r.meta ?? {}) as Raw;
    const top = Math.max(0, ...Object.values((meta.couriers ?? {}) as Raw).map((c) => num(((c ?? {}) as Raw).ascension, 0)));
    r = { ...r, version: 10, meta: { ...meta, stampsUnlocked: [...new Set([...strs(meta.stampsUnlocked), ...levelUnlocks(top)])] } };
  }
  // v10 -> v11 (balancing pass): the Round log starts empty.
  if (r.version === 10) r = { ...r, version: 11, meta: { ...((r.meta ?? {}) as Raw), roundLog: [] } };
  // v11 -> v12 (M21): the album gains favours and events seen; Festivals won start at 0 (who won one wasn't
  // recorded); a parcel's first delivery keeps no day. All filled in below.
  if (r.version === 11) r = { ...r, version: 12 };
  // v12 -> v13 (UX PR 5): every courier starts in the shared outfit (`equipped`); pets keep the coat they had
  // (picked by a hash in the renderer) until one is chosen.
  if (r.version === 12) r = { ...r, version: 13 };
  // v13 -> v14 (M24): Stamp seals start from the Round log's won rounds (the best level each Stamp won at); the
  // album's badge tally starts empty (earlier rounds weren't badged).
  if (r.version === 13) {
    const meta = (r.meta ?? {}) as Raw;
    const seals: Record<string, number> = {};
    for (const e of roundLogOf(meta.roundLog)) if (e.ended === 'won') for (const id of e.stamps) sealIn(seals, id, e.ascension);
    r = { ...r, version: 14, meta: { ...meta, stampSeals: seals } };
  }
  // v14 -> v15 (A5): no commissions done yet.
  if (r.version === 14) r = { ...r, version: 15, meta: { ...((r.meta ?? {}) as Raw), commissions: [] } };
  // v15 -> v16 (A7): town trophies, built for wins already behind the save: a courier who opened A6 (or A11) won at
  // A5 (A10); a won A15 round shows only in the Round log. Credited to the courier with the highest level.
  if (r.version === 15) r = { ...r, version: 16, meta: { ...((r.meta ?? {}) as Raw), trophies: seedTrophies((r.meta ?? {}) as Raw) } };
  // v16 -> v17 (M25): the courier legendaries open at A6, so a courier already there opens them; loss streaks start empty.
  if (r.version === 16) {
    const meta = (r.meta ?? {}) as Raw;
    const top = Math.max(0, ...Object.values((meta.couriers ?? {}) as Raw).map((c) => num(((c ?? {}) as Raw).ascension, 0)));
    r = { ...r, version: 17, meta: { ...meta, stampsUnlocked: [...new Set([...strs(meta.stampsUnlocked), ...levelUnlocks(top)])] } };
  }
  // v17 -> v18 (M25): the second courier legendaries open at A15; a courier already there opens them.
  if (r.version === 17) {
    const meta = (r.meta ?? {}) as Raw;
    const top = Math.max(0, ...Object.values((meta.couriers ?? {}) as Raw).map((c) => num(((c ?? {}) as Raw).ascension, 0)));
    r = { ...r, version: 18, meta: { ...meta, stampsUnlocked: [...new Set([...strs(meta.stampsUnlocked), ...levelUnlocks(top)])] } };
  }
  // v18 -> v19 (F2): free play's persistent Stamp book (no couriers hired, no Stamps, nothing delivered yet).
  if (r.version === 18) r = { ...r, version: 19, free: emptyFree() };
  // v19 -> v20 (F2): free play's book is a collection with 8 equip slots. `sanitizeFree` equips the first 8 (pages are gone).
  if (r.version === 19) r = { ...r, version: 20 };
  // v20 -> v21: the evening at home (an empty house).
  if (r.version === 20) r = { ...r, version: 21, home: emptyHome() };
  // v21 -> v22 (M27): Home moves to free play, which gets its own Snack pockets (empty).
  if (r.version === 21) r = { ...r, version: 22, home: { ...((r.home ?? {}) as Raw), snacks: [] } };
  // v22 -> v23 (M27, the long bond): 10 dearer levels; each pet keeps the level it had (points rescaled).
  if (r.version === 22) {
    const home = (r.home ?? {}) as Raw, bonds: Record<string, number> = {};
    for (const [k, v] of Object.entries((home.bonds ?? {}) as Raw)) if (typeof v === 'number' && v > 0) bonds[k] = rescaleBond(v);
    r = { ...r, version: 23, home: { ...home, bonds, cared: [], pinned: '' } };
  }
  // v23 -> v24 (M29): the Seagull raid and its Gull season card are gone; a round saved on it (today, tomorrow's
  // offer or its history) reads Storm over the harbour, the other hard harbour card, and the album counts it as seen.
  if (r.version === 23) {
    const swap = (id: unknown) => (id === GONE_CARD ? 'storm_harbour' : id);
    const run = r.run as Raw | undefined, album = r.album as Raw | undefined;
    r = {
      ...r, version: 24,
      ...(run ? { run: { ...run, card: swap(run.card), ...(Array.isArray(run.nextCards) ? { nextCards: run.nextCards.map(swap) } : {}), ...(Array.isArray(run.history) ? { history: (run.history as Raw[]).map((h) => ({ ...h, card: swap(h?.card) })) } : {}) } } : {}),
      ...(album && Array.isArray(album.cards) ? { album: { ...album, cards: [...new Set(album.cards.map(swap))] } } : {}),
    };
  }
  // v24 -> v25 (M30): friendship is gone. The little stories its hearts told (at 1, 3 and 5 hearts) are now told one
  // per day you deliver to someone; the ones a save had already heard count as told.
  if (r.version === 24) {
    const album = (r.album ?? {}) as Raw, told: Record<string, number> = {};
    for (const [k, v] of Object.entries((r.friendship ?? {}) as Raw)) {
      const hearts = typeof v === 'number' ? Math.min(5, Math.floor(v / 4)) : 0;
      const n = Math.min(STORY_HEARTS.filter((h) => h <= hearts).length, npcDefs.find((d) => d.id === k)?.stories.length ?? 0);
      if (n > 0) told[k] = n;
    }
    const { friendship: _gone, ...rest } = r;
    r = { ...rest, version: 25, album: { ...album, told } };
  }
  // v25 -> v26 (M38): the field book. Pets already owned get a page "since the beginning".
  if (r.version === 25) {
    const owned = [...new Set(strs(((r.pets ?? {}) as Raw).owned).filter(isPetKind))];
    r = { ...r, version: 26, animals: Object.fromEntries(owned.map((k) => [k, newPage(0, '')])) };
  }
  if (r.version === 26) r = { ...r, version: 27, postmarks: [] };
  // v27 -> v28: story mode, with no story begun.
  if (r.version === 27) r = { ...r, version: 28, story: {} };
  // v28 -> v29: story skills have ranks and come from experience. A skill known is its first rank; the days played count.
  if (r.version === 28) {
    const was = (typeof r.story === 'object' && r.story && !Array.isArray(r.story) ? r.story : {}) as Record<string, Raw | null>;
    const slot = (x: Raw | null) => (x && typeof x === 'object' && !Array.isArray(x)
      ? { ...x, xp: Math.max(0, num(x.n, 1) - 1) * 150, ...(Array.isArray(x.skills) ? { skills: Object.fromEntries(strs(x.skills).map((id) => [id, 1])) } : {}) } : x);
    r = { ...r, version: 29, story: Object.fromEntries(Object.entries(was).map(([k, x]) => [k, slot(x)])) };
  }
  // v29 -> v30 (M41): a page in the field book may hold a trick learned from another animal. None yet.
  if (r.version === 29) r = { ...r, version: 30 };
  // v30 -> v31 (town life): a story slot may hold a life in town (bag, room, builds). The stories so far have none.
  if (r.version === 30) r = { ...r, version: 31 };
  // v31 -> v32 (L2): a life in town has pots, letters of your own, nights and work too. `readSlot` fills in what is missing: none yet.
  if (r.version === 31) r = { ...r, version: 32 };
  // v32 -> v33 (L3): a life in town may go on without an end (coins, skills, hearts, the collection book). None is begun yet.
  if (r.version === 32) r = { ...r, version: 33 };
  // v33 -> v34 (L4): what was put towards the town's projects is counted (`gave`), and what was used up today. Read as none.
  if (r.version === 33) r = { ...r, version: 34 };
  // v34 -> v35 (L6): work on your home, orders, the colour of the walls and a treat for the town. Read as none.
  if (r.version === 34) r = { ...r, version: 35 };
  // v35 -> v36 (L7): errands for people in Town life, and how far each has got. Read as none begun.
  if (r.version === 35) r = { ...r, version: 36 };
  if (r.version !== SAVE_VERSION) return freshSave(); // from a newer build: do not guess
  const f = freshSave();
  const town = (r.town ?? {}) as Raw;
  const stats = (r.stats ?? {}) as Raw;
  const cos = (r.cosmetics ?? {}) as Raw;
  const petsRaw = (r.pets ?? {}) as Raw;
  const ownedPets = [...new Set(strs(petsRaw.owned).filter(isPetKind))];
  const quests = (r.quests ?? {}) as Raw;
  const meta = (r.meta ?? {}) as Raw;
  const album = (r.album ?? {}) as Raw;
  const told: Record<string, number> = {};
  for (const [k, v] of Object.entries((album.told ?? {}) as Raw)) {
    const max = npcDefs.find((d) => d.id === k)?.stories.length ?? 0;
    if (typeof v === 'number' && v > 0 && max > 0) told[k] = Math.min(max, Math.round(v));
  }
  const couriers: PlayerSave['meta']['couriers'] = {};
  for (const [k, v] of Object.entries((meta.couriers ?? {}) as Raw)) {
    const c = (v ?? {}) as Raw;
    couriers[k] = {
      ascension: Math.max(0, num(c.ascension, 0)), bestScore: Math.max(0, num(c.bestScore, 0)), wins: Math.max(0, num(c.wins, 0)), rounds: Math.max(0, num(c.rounds, 0)),
      festivalsWon: Math.max(0, num(c.festivalsWon, 0)),
      ...(Object.keys(streaks(c.lossStreak)).length ? { lossStreak: streaks(c.lossStreak) } : {}),
    };
  }
  const parcels: PlayerSave['album']['parcels'] = {};
  for (const [k, v] of Object.entries((album.parcels ?? {}) as Raw)) {
    const a = (v ?? {}) as Raw;
    if (!isParcel(k)) continue;
    const first = firstOf(a.first);
    parcels[k] = { delivered: Math.max(0, num(a.delivered, 0)), bestStars: Math.max(0, Math.min(3, num(a.bestStars, 0))), ...(first ? { first } : {}) };
  }
  const favours: PlayerSave['album']['favours'] = {};
  for (const [k, v] of Object.entries((album.favours ?? {}) as Raw)) {
    const a = (v ?? {}) as Raw;
    if (!getQuestDef(k)) continue;
    const first = firstOf(a.first);
    favours[k] = { done: Math.max(0, num(a.done, 0)), ...(first ? { first } : {}) };
  }
  const run = sanitizeRun(r.run);
  const seals: Record<string, number> = {};
  for (const [k, v] of Object.entries((meta.stampSeals ?? {}) as Raw)) if (isStamp(k) && typeof v === 'number') sealIn(seals, k, v);
  const badges: Record<string, number> = {};
  for (const [k, v] of Object.entries((album.badges ?? {}) as Raw)) if (getBadge(k) && typeof v === 'number' && v > 0) badges[k] = Math.round(v);
  const free = sanitizeFree(r.free);
  return {
    version: 36,
    story: readSlots(r.story),
    postmarks: strs(r.postmarks).filter((id) => Boolean(taskDef(id)?.challenge)),
    animals: bookOf(r.animals, ownedPets),
    free,
    home: sanitizeHome(r.home),
    name: typeof r.name === 'string' ? r.name.slice(0, 20) : f.name,
    rank: Math.max(1, Math.min(MAX_RANK, Math.round(num(r.rank, 1)))),
    rankTest: r.rankTest === true,
    warmth: Math.max(0, num(r.warmth, 0)),
    coins: Math.max(0, num(r.coins, 0)),
    cosmetics: { owned: strs(cos.owned), equipped: equipped(cos.equipped), outfits: outfitsOf(cos.outfits) },
    gear: [...new Set(strs(r.gear).filter((id) => getGear(id)))],
    quests: { done: [...new Set(strs(quests.done).filter((id) => getQuestDef(id)))] },
    letters: [...new Set(strs(r.letters).filter((id) => getLetter(id)))],
    pets: { owned: ownedPets, along: [...new Set(strs(petsRaw.along).filter((id) => (ownedPets as string[]).includes(id)))].slice(0, 4), coats: coatsOf(petsRaw.coats) },
    town: {
      restored: strs(town.restored),
      day: Math.max(0, Math.round(num(town.day, 0))),
      lateMail: Array.isArray(town.lateMail)
        ? (town.lateMail as Raw[]).filter((m) => typeof m?.defId === 'string' && typeof m?.recipientId === 'string').map((m) => ({ defId: m.defId as string, recipientId: m.recipientId as string }))
        : [],
    },
    stats: { days: num(stats.days, 0), deliveries: num(stats.deliveries, 0), stars: num(stats.stars, 0), rounds: num(stats.rounds, 0) },
    meta: { postStamps: Math.max(0, num(meta.postStamps, 0)), stampsUnlocked: [...new Set(strs(meta.stampsUnlocked).filter(isStamp))], couriers,
      combos: [...new Set(strs(meta.combos).map((id) => RENAMED_COMBOS[id] ?? id).filter((id) => comboDefs.some((c) => c.id === id)))], roundLog: roundLogOf(meta.roundLog), stampSeals: seals,
      commissions: [...new Set(strs(meta.commissions).filter((id) => getCommission(id)))], trophies: trophiesOf(meta.trophies) },
    album: { parcels, cards: strs(album.cards), festivals: strs(album.festivals), favours, events: [...new Set(strs(album.events).filter((id) => eventDefs.some((e) => e.id === id)))], badges, told },
    ...(run ? { run } : {}),
    ...(r.notice === 'fresh' ? { notice: 'fresh' as const } : {}),
  };
}

/** v14: raise a Stamp's seal (by its base id) to this level. */
function sealIn(seals: Record<string, number>, id: string, level: number): void {
  const k = baseId(id), l = Math.max(0, Math.min(MAX_ASCENSION, Math.round(level)));
  if ((seals[k] ?? -1) < l) seals[k] = l;
}

/** An album "first" record: who, which round, and (from v12) which day. */
function firstOf(x: unknown): AlbumFirst | undefined {
  const f = x as Raw | undefined;
  if (!f || typeof f.courier !== 'string') return undefined;
  const day = num(f.day, 0);
  return { courier: f.courier, round: num(f.round, 0), ...(day > 0 ? { day } : {}) };
}

// A Stamp+ (M19b) is its Stamp's id and a `+`.
/** Loss streaks by level: whole numbers 1-99 on levels 0-15. */
const streaks = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries((v ?? {}) as Raw)) if (/^\d+$/.test(k) && Number(k) <= 15 && typeof n === 'number' && n >= 1) out[k] = Math.min(99, Math.round(n));
  return out;
};
const isStamp = (id: string) => stampDefs.some((s) => s.id === id || `${s.id}+` === id);
const isParcel = (id: string) => { try { getParcelDef(id); return true; } catch { return false; } };
/** The day card removed in v24. */
const GONE_CARD = 'gull_season';
/** v25: the hearts at which friendship told a townsperson's stories (their first, second and third). */
const STORY_HEARTS = [1, 3, 5];
const isCard = (id: unknown) => typeof id === 'string' && (dayCards.some((c) => c.id === id) || festivalDefs.some((c) => c.id === id));

/** A saved round, checked field by field; anything that doesn't fit drops the run (the player starts a new one). */
/** v21: the house; unknown materials, furniture and slots drop out, and nothing is placed that is not owned. */
export function sanitizeHome(x: unknown): HomeState {
  const h = emptyHome();
  const o = (x && typeof x === 'object' ? x : {}) as Raw;
  const counts = (v: unknown, ok: (k: string) => boolean): Record<string, number> => {
    const out: Record<string, number> = {};
    if (v && typeof v === 'object') for (const [k, n] of Object.entries(v as Raw)) if (ok(k) && typeof n === 'number' && n > 0) out[k] = Math.min(99, Math.round(n));
    return out;
  };
  h.mats = counts(o.mats, (k) => Boolean(getMaterial(k)));
  h.owned = counts(o.owned, (k) => FURNITURE.some((f) => f.id === k));
  h.bonds = counts(o.bonds, (k) => isPetKind(k));
  for (const k of Object.keys(h.bonds)) h.bonds[k] = Math.min(h.bonds[k]!, MAX_BOND);
  const left = { ...h.owned };
  for (const [slot, id] of Object.entries((o.placed ?? {}) as Raw)) {
    const def = FURNITURE.find((f) => f.id === id), sl = SLOTS.find((s) => s.id === slot);
    if (def && sl && def.kind === sl.kind && (left[def.id] ?? 0) > 0) { h.placed[slot] = def.id; left[def.id]! -= 1; }
  }
  h.evening = typeof o.evening === 'string' ? o.evening.slice(0, 40) : '';
  h.points = Math.max(0, Math.min(9, Math.round(num(o.points, 0))));
  h.pinned = typeof o.pinned === 'string' && (FURNITURE.some((f) => f.id === o.pinned) || KITCHEN.some((k) => k.id === o.pinned)) ? o.pinned : '';
  h.cared = strs(o.cared).filter((x) => /^[a-z_]+:[a-z_]+$/.test(x)).slice(0, 40);
  h.snacks = strs(o.snacks).filter((id) => isSnack(id)).slice(0, POCKETS);
  return h;
}

/** F2: the free-play book; unknown couriers and Stamps drop out, legendaries and signatures never sit in it. */
export function sanitizeFree(x: unknown): FreeBook {
  const f = (x ?? {}) as Raw;
  const stampOk = (id: string) => { const d = stampDefs.find((s) => s.id === baseId(id)); return Boolean(d) && !d!.innate && !d!.skill && d!.rarity !== 'legendary'; };
  const stamps = strs(f.stamps).filter(stampOk).slice(0, 200);
  // Equipped Stamps are owned ones, each once, up to the slots (Keepsakes are free). A save from before slots (v19) has no
  // list: its first Stamps are equipped, in the order they were collected.
  const want = Array.isArray(f.equipped) ? strs(f.equipped) : stamps;
  const equipped: string[] = [];
  const pool = [...stamps];
  for (const id of want) {
    const at = pool.indexOf(id);
    if (at < 0) continue;
    if (!getStampDef(id).keepsake && slotsUsed(equipped) >= FREE.slots) continue;
    pool.splice(at, 1);
    equipped.push(id);
  }
  return {
    couriers: [...new Set(strs(f.couriers).filter((c) => courierDefs.some((d) => d.id === c)))],
    stamps, equipped,
    bindings: Math.max(0, Math.round(num(f.bindings, 0))), delivered: Math.max(0, Math.round(num(f.delivered, 0))),
    collected: [...new Set(strs(f.collected).filter(stampOk).map(baseId))],
  };
}

export function sanitizeRun(x: unknown): RunState | undefined {
  if (typeof x !== 'object' || x === null) return undefined;
  const r = x as Raw;
  const opts = (r.options ?? {}) as Raw;
  if (typeof r.seed !== 'number' || typeof r.courier !== 'string' || !isCard(r.card) || !isCard(r.festival)) return undefined;
  const day = Math.round(num(r.day, 0));
  if (day < 1 || day > ROUND.days) return undefined;
  const items = (xs: unknown) => (Array.isArray(xs) ? (xs as Raw[]) : []);
  const shop = r.shop as Raw | undefined;
  const stock = items(shop?.stock).filter((i) => ['stamp', 'skill', 'pet', 'gear', 'snack', 'binding'].includes(i.kind as string) && typeof i.id === 'string' && typeof i.price === 'number')
    .map((i) => ({ kind: i.kind as 'stamp', id: i.id as string, price: i.price as number }));
  const next = strs(r.nextCards);
  const ev = r.event as Raw | undefined;
  return {
    seed: r.seed >>> 0, courier: courierDefs.some((c) => c.id === r.courier) ? r.courier : 'ronja', ascension: Math.max(0, Math.min(MAX_ASCENSION, Math.round(num(r.ascension, 0)))),
    // M30 (v25): Relaxed mode and Goodwill are gone; a Relaxed round carries on as a normal one.
    options: { slots: opts.slots !== false },
    day, card: r.card as string, festival: r.festival as string,
    ...(next.length === 2 && next.every(isCard) ? { nextCards: [next[0]!, next[1]!] as [string, string] } : {}),
    stamps: strs(r.stamps).filter(isStamp), skills: strs(r.skills).filter(isStamp),
    ...(isPetKind(r.pet) ? { pet: r.pet } : {}),
    gear: strs(r.gear).filter((id) => getGear(id)),
    coins: Math.max(0, num(r.coins, 0)), score: Math.max(0, num(r.score, 0)),
    removeCount: Math.max(0, num(r.removeCount, 0)), rerollCount: Math.max(0, num(r.rerollCount, 0)),
    lateMail: items(r.lateMail).filter((m) => typeof m.defId === 'string' && isParcel(m.defId) && typeof m.recipientId === 'string')
      .map((m) => ({ defId: m.defId as string, recipientId: m.recipientId as string })),
    ...(shop ? { shop: { stock, bought: (Array.isArray(shop.bought) ? shop.bought : []).filter((i): i is number => typeof i === 'number' && i >= 0 && i < stock.length), ...(shop.wished === true ? { wished: true } : {}) } } : {}),
    history: items(r.history).map((h) => ({
      day: num(h.day, 0), card: String(h.card ?? ''), warmth: num(h.warmth, 0), target: num(h.target, 0), met: h.met === true,
      coins: num(h.coins, 0), broken: num(h.broken, 0), leftover: num(h.leftover, 0),
      ...(num(h.favours, 0) > 0 ? { favours: Math.round(num(h.favours, 0)) } : {}),
      // Days before M30 keep their Goodwill change (shown as they were); M30 days carry sunset's extra and lost stars.
      ...(typeof h.goodwill === 'number' ? { goodwill: h.goodwill } : {}),
      ...(num(h.extra, 0) > 0 ? { extra: Math.round(num(h.extra, 0)) } : {}), ...(num(h.lost, 0) > 0 ? { lost: Math.round(num(h.lost, 0)) } : {}),
    })),
    ...(Array.isArray(r.dawnPick) ? { dawnPick: strs(r.dawnPick).filter(isStamp) } : {}),
    ...(Array.isArray(r.dawnSafety) && strs(r.dawnSafety).filter(isStamp).length ? { dawnSafety: strs(r.dawnSafety).filter(isStamp).slice(0, 3) } : {}),
    ...(Array.isArray(r.dawnKeepsake) && strs(r.dawnKeepsake).filter(isStamp).length ? { dawnKeepsake: strs(r.dawnKeepsake).filter(isStamp).slice(0, 3) } : {}),
    snacks: strs(r.snacks).filter(isSnack).slice(0, POCKETS),
    ...(ev && eventDefs.some((d) => d.id === ev.id) ? { event: { id: ev.id as NonNullable<RunState['event']>['id'], done: ev.done === true, ...(typeof ev.result === 'string' ? { result: ev.result.slice(0, 120) } : {}) } } : {}),
    ...(r.treasure === true ? { treasure: true } : {}),
    pack: strs(r.pack).filter(isPetKind).slice(0, 5),
    ...(typeof r.challengeDay === 'number' && r.challengeDay >= 2 && r.challengeDay <= 4 ? { challengeDay: Math.round(r.challengeDay) } : {}),
    bindings: Math.max(0, Math.min(20, Math.round(num(r.bindings, 0)))), delivered: Math.max(0, Math.round(num(r.delivered, 0))),
    ...(r.promise === 'chain3' ? { promise: 'chain3' as const } : {}),
    // v12 (M21): a story chapter due this round, and Hilda's promised favour.
    ...(typeof r.story === 'string' && getQuestDef(r.story)?.kind === 'story' ? { story: r.story, storyDay: Math.max(2, Math.min(4, Math.round(num(r.storyDay, 2)))) } : {}),
    ...(typeof r.tipped === 'number' && r.tipped >= 1 && r.tipped <= ROUND.days ? { tipped: Math.round(r.tipped) } : {}),
    ...(typeof r.favourDay === 'number' && r.favourDay >= 1 && r.favourDay <= ROUND.days ? { favourDay: Math.round(r.favourDay) } : {}),
  };
}

/** Older saves, step by step, up to the v5 shape (unvalidated). */
export function upTo5(r: Raw): Raw {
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
  return r;
}

/** The Round log as stored, keeping only entries that read right (v11). */
function roundLogOf(x: unknown): RoundLogEntry[] {
  if (!Array.isArray(x)) return [];
  const out: RoundLogEntry[] = [];
  for (const e of x.slice(0, ROUND_LOG_MAX)) {
    if (!e || typeof e !== 'object') continue;
    const o = e as Raw;
    const days: DaySummary[] = [];
    for (const d of Array.isArray(o.days) ? o.days.slice(0, 8) : []) {
      const q = (d ?? {}) as Raw;
      days.push({
        day: num(q.day, 0), card: typeof q.card === 'string' ? q.card : '', warmth: num(q.warmth, 0), target: num(q.target, 0), met: q.met === true,
        coins: num(q.coins, 0), broken: num(q.broken, 0), leftover: num(q.leftover, 0),
        // M30: bonus ★ and ★ lost at sunset; Goodwill only on days played before.
        ...(typeof q.goodwill === 'number' ? { goodwill: q.goodwill } : {}),
        ...(num(q.extra, 0) ? { extra: num(q.extra, 0) } : {}), ...(num(q.lost, 0) ? { lost: num(q.lost, 0) } : {}),
      });
    }
    out.push({
      at: typeof o.at === 'string' ? o.at : '', courier: typeof o.courier === 'string' ? o.courier : 'ronja', ascension: Math.max(0, num(o.ascension, 0)),
      relaxed: o.relaxed === true, seed: num(o.seed, 0), ended: typeof o.ended === 'string' ? o.ended : '', score: num(o.score, 0), days,
      stamps: strs(o.stamps).filter(isStamp),
      ...(Array.isArray(o.badges) ? { badges: strs(o.badges).filter((id) => getBadge(id)) } : {}),
    });
  }
  return out;
}

/** v16: town trophies, one entry per known trophy. */
function trophiesOf(v: unknown): PlayerSave['meta']['trophies'] {
  if (!Array.isArray(v)) return [];
  const out: PlayerSave['meta']['trophies'] = [];
  for (const t of v as Raw[]) {
    if (typeof t?.id !== 'string' || !getTrophy(t.id) || out.some((o) => o.id === t.id)) continue;
    out.push({ id: t.id, courier: typeof t.courier === 'string' ? t.courier : 'ronja', level: Math.max(0, Math.round(num(t.level, 0))) });
  }
  return out;
}

/** The v15 -> v16 seeding: trophies a save's past wins already earned. */
function seedTrophies(meta: Raw): PlayerSave['meta']['trophies'] {
  const opened = Object.entries((meta.couriers ?? {}) as Raw).map(([k, v]) => ({ courier: k, ascension: num(((v ?? {}) as Raw).ascension, 0) }))
    .sort((a, b) => b.ascension - a.ascension);
  const log = Array.isArray(meta.roundLog) ? (meta.roundLog as Raw[]) : [];
  const out: PlayerSave['meta']['trophies'] = [];
  for (const t of trophyDefs) {
    const won = log.filter((e) => e?.ended === 'won' && typeof e.courier === 'string' && num(e.ascension, 0) >= t.level)
      .sort((a, b) => num(b.ascension, 0) - num(a.ascension, 0))[0];
    if (won) { out.push({ id: t.id, courier: won.courier as string, level: num(won.ascension, 0) }); continue; }
    const best = opened[0];
    if (best && best.ascension > t.level) out.push({ id: t.id, courier: best.courier, level: best.ascension - 1 });
  }
  return out;
}
