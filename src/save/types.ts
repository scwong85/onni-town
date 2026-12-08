/** A courier's progress, kept in this browser (DESIGN.md "Saves"). Town restoration matters when this player hosts. */
export interface PlayerSave {
  version: 5;
  name: string;
  /** 1 Trainee, 2 Courier (glide), 3 Senior Courier (kick-sled), 4 Postmaster's Pick (double jump, wall kick), 5 Wind Rider (gale dash). */
  rank: number;
  /** A rank test letter is waiting for this courier on the next day. */
  rankTest: boolean;
  warmth: number;
  coins: number;
  /** Friendship points per NPC; hearts = floor(points / POINTS_PER_HEART), max 5. */
  friendship: Record<string, number>;
  /** Bought cosmetics, and the one worn in each slot (outfit, hat, satchel, umbrella, sled). */
  cosmetics: { owned: string[]; equipped: Record<string, string> };
  /** Gear from the courier supply (M13), owned for good. */
  gear: string[];
  /** Adopted pets (M13), and the ones who come along tomorrow (save v5: several, see petLimit). */
  pets: { owned: string[]; along: string[] };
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
  stats: { days: number; deliveries: number; stars: number };
}

export const SAVE_VERSION = 5;
export const SAVE_KEY = 'onni.save';

export const freshSave = (name = 'Courier'): PlayerSave => ({
  version: 5, name, rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {},
  cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0 },
});
