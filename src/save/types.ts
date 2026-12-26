import type { StoryState } from '../sim/storyslot';
import type { FieldBook } from '../sim/animals';
import type { DaySummary, RunState } from '../sim/round';
import { emptyFree, type FreeBook } from '../sim/free';
import { emptyHome, type HomeState } from '../sim/home';

/** Per courier (M17): ascension, best score, wins and rounds played. */
export interface CourierRecord { ascension: number; bestScore: number; wins: number; rounds: number; /** v12 (M21): Festival days won. */ festivalsWon: number; /** v17 (M25): rounds lost in a row at each level (by level), for the pity pick. */ lossStreak?: Record<string, number> }

/** Who did something first in the album (M21 adds the day; older records have none). */
export interface AlbumFirst { courier: string; round: number; day?: number }

/** Recorded from M17; shown on the Album screen from M21. */
export interface Album {
  parcels: Record<string, { delivered: number; bestStars: number; first?: AlbumFirst }>;
  cards: string[];
  festivals: string[];
  /** v12 (M21): favours finished (story chapters too), and between-day events seen. */
  favours: Record<string, { done: number; first?: AlbumFirst }>;
  events: string[];
  /** v14 (M24): round badges earned (badge id -> times). */
  badges: Record<string, number>;
  /** v25 (M30): how many of each townsperson's little stories have been told (npc id -> count). */
  told: Record<string, number>;
}

/**
 * A courier's progress, kept in this browser (DESIGN.md "Saves"). Town restoration matters when this player hosts.
 * Save v6 (M17): rounds are the game. v7 (M17b): Snacks, events, treasure. v8 (M18): the run's pet pack and challenge day. v9 (M19a): combos found, the run's book pages. v10 (M19b): Stamp+ ids and the chain letter's promise; legendaries and badges unlocked by level. v11 (balancing): the Round log. v12 (M21): the album's favours and events, a parcel's first day, Festivals won. v13 (UX PR 5): outfits per courier and chosen pet coats. v14 (M24): Stamp seals (best level each Stamp won at) and the album's badge tally. v15 (A5): commissions done. v16 (A7): town trophies. v20 (F2): free play equips 8 Stamps of the collection (no pages). v21: the evening at home. v24 (M29): the Gull season card is gone (a round on it plays Storm over the harbour). v25 (M30): no friendship; the album counts the townsfolk's stories told. `meta`, `album` and `run` are new; rank, Warmth, Coins, gear, pets, quests
 * and the town's day stay for the endless day reached by URL (co-op links, fixed test days).
 */
export interface PlayerSave {
  version: 35;
  name: string;
  /** 1 Trainee, 2 Courier (glide), 3 Senior Courier (kick-sled), 4 Postmaster's Pick (double jump, wall kick), 5 Wind Rider (gale dash). */
  rank: number;
  /** A rank test letter is waiting for this courier on the next day. */
  rankTest: boolean;
  warmth: number;
  coins: number;
  /**
   * Bought cosmetics, and the one worn in each slot (outfit, hat, satchel, umbrella, sled). v13: `outfits` holds a
   * round courier's own outfit (courier id -> slot -> id); a courier without one wears `equipped`.
   */
  cosmetics: { owned: string[]; equipped: Record<string, string>; outfits: Record<string, Record<string, string>> };
  /** Gear from the courier supply (M13), owned for good. */
  gear: string[];
  /** v26 (M38): the field book, one page per animal met. */
  animals: FieldBook;
  /** M39: the district challenges passed (tasks.json ids). */
  postmarks: string[];
  /** Story mode (v28): one slot per story, apart from rounds and free play. Each is the story at its last dawn. */
  story: Record<string, StoryState>;
  /** Adopted pets (M13), and the ones who come along tomorrow (save v5: several, see petLimit). */
  pets: { owned: string[]; along: string[]; coats: Record<string, string> }; // v13: pet kind -> chosen coat (variant name)
  /** Quests finished (M14; story chains carry on from here) and the letters they gave, to read again in the quest log. */
  quests: { done: string[] };
  letters: string[];
  town: {
    restored: string[];
    /** Days played as host (the next day's number is day + 1). */
    day: number;
    /** Unfinished parcels that come back first tomorrow. */
    lateMail: { defId: string; recipientId: string }[];
  };
  stats: { days: number; deliveries: number; stars: number; rounds: number };
  /** M17: the meta between rounds. Restored places are `town.restored`; cosmetics stay where they were. */
  meta: {
    postStamps: number; stampsUnlocked: string[]; couriers: Record<string, CourierRecord>; combos: string[];
    /** v11 (balancing pass): the last finished rounds, newest first, for the settings panel's Round log. */
    roundLog: RoundLogEntry[];
    /** v14 (M24): each Stamp's seal: the highest Ascension level a winning book held it at (base ids). */
    stampSeals: Record<string, number>;
    /** v15 (A5): commissions done (ids). */
    commissions: string[];
    /** v16 (A7): town trophies built, each with the courier whose win built it and that round's level. */
    trophies: { id: string; courier: string; level: number }[];
  };
  album: Album;
  /** v19 (F2): free play's persistent Stamp book, the couriers hired and the pages grown. */
  free: FreeBook;
  /** v21: the evening at home (prototype): materials found, furniture crafted and placed, pet bonds. */
  home: HomeState;
  /** The round in progress (saved at each dawn and each shop visit). */
  run?: RunState;
  /** A one-time notice for the title screen ('fresh': an older save started over, keeping name and looks). */
  notice?: 'fresh';
}

/** One finished round in the Round log (v11): enough to paste into a play-test report. */
export interface RoundLogEntry {
  /** When it ended (ISO date and time). */
  at: string;
  courier: string; ascension: number; /** Relaxed mode (no Goodwill) before M30; always false since. */ relaxed: boolean; seed: number;
  ended: string; score: number;
  days: DaySummary[];
  /** The book at the end. */
  stamps: string[];
  /** M24: the badges it earned, rarest first. */
  badges?: string[];
}
/** How many rounds the log keeps. */
export const ROUND_LOG_MAX = 20;

export const SAVE_VERSION = 35;
export const SAVE_KEY = 'onni.save';

export const freshSave = (name = 'Courier'): PlayerSave => ({
  version: 35, animals: {}, postmarks: [], story: {}, name, rank: 1, rankTest: false, warmth: 0, coins: 0,
  cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [], pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
  meta: { postStamps: 0, stampsUnlocked: [], couriers: {}, combos: [], roundLog: [], stampSeals: {}, commissions: [], trophies: [] }, album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {}, told: {} }, free: emptyFree(), home: emptyHome(),
});
