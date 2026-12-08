# M17b The round's surprises

The second half of M17 (`M17-rounds.md` section 9; the list comes from `runs-and-couriers.md` 5b and the Snacks from `builds-and-stamps.md`). It adds gold-seal parcels, happenings during the day, events between days, and Snacks.

Everything is seeded: the same run seed gives the same surprises. All of it is sim or plain data, except the banners, the event screen and the glow.

## 1. Gold-seal parcels
- **How many:** one a day on days 2–4, in the stream mail, arriving at about 30–50% of the day.
- **What it is:**
  - one of the day's parcels, tier 4: tips ×2, due 60 s after it arrives;
  - its traits are its own; the seal adds the due time and the tier;
  - it glows gold, the map marks it, and the prompt says "gold seal".
- **Reward at 2+ stars:** an extra Stamp offer of 3 **rare** Stamps (Ronja's and the common rares, plus heart Stamps unlocked). It is taken or skipped like any offer.
- **Optional:** it can be given back like any parcel, with no penalty. If it is left waiting at sunset, it doesn't count against Goodwill.

## 2. Happenings during the day (6)

**When:**
- 1 a day on days 1–2, 2 on days 3–5, at seeded times between 15% and 75% of the day.
- Each has a banner, a chime and a short line, and is recorded as a `happening` event.

| Happening | In the sim | Reward / cost |
|---|---|---|
| **Rainbow** | for 40 s, deliveries get +1 star (up to 3) | stars |
| **Sudden downpour** | for 30 s, hot parcels cool twice as fast, and gliding is 20% faster and floats longer | a care test |
| **Lucky postbox** | a glowing postbox at a seeded spot for 40 s; walk into it | your next Stamp offer is all rares |
| **Gull heist** | a gull takes a parcel waiting with a sender and drops it on a roof nearby; the parcel glows | pick it up within 30 s for +15 coins; otherwise it goes back to its sender |
| **Mailbag burst** | 6 letters scatter around a seeded spot for 30 s; walk over them | +3 coins each, +10 for all six |
| **Message in a bottle** | a bottle washes up on a beach spot as a new parcel for a random townsperson | tier 3; its delivery has a story line |

## 3. Events between days (6)

About half of the shop visits open with an encounter card first (seeded; never before day 2 or after the Festival). Each card has 2–3 choices, and "Leave" is always one of them.

| Event | Choices |
|---|---|
| **The fortune teller** | pay 15 coins to redraw tomorrow's two day cards · leave |
| **Night market** | trade a Stamp from your book for a random Stamp one rarity higher · leave |
| **The stamp collector** | sell a Stamp for its shop price (40/70/120) · leave |
| **A stray at the door** | adopt it (a free pet; it replaces yours) · feed it (+1 Snack: a bun) · leave |
| **Sauna card game** | bet 20 coins: double or nothing (seeded) · leave |
| **Treasure map** | take it: tomorrow a hidden parcel waits at a marked spot, tier 4 with +30 coins · leave |

Veikko's workbench needs Stamp upgrades (Stamp+), which come in M19.

## 4. Snacks

One-use items. You carry up to 2 (two pockets). The shop sells one per visit for 25 coins, and the stray event gives a bun.

| Snack | Effect |
|---|---|
| **Coffee** | walk 30% faster for 30 s |
| **Ice pack** | the parcel in your hands goes back to its best temperature |
| **Map** | shows all of today's waiting mail on the map and in the delivery list for the rest of the day |
| **Bun** | +1 star on your next delivery |

- **Use:**
  - keys 5 and 6;
  - D-pad ▼ uses the first pocket when no Stamp offer is showing;
  - a 🍪 touch button.
  - A new `Button.SNACK` with the pocket in `InputFrame.target`, like RETURN.
- **Lasting:** Snacks used in a day are gone. A reload mid-day replays the day with the Snacks you had at dawn.

## 5. Save
- Save v7: `RunState` gains:
  - `snacks: string[]`;
  - `event?: { id; done }`, the encounter card waiting in the shop;
  - `treasure?: boolean`.
- Migration v6 → v7: fill in the defaults.

## 6. Tests

**Vitest:**
- Plans: the gold seal appears once on days 2–4 (never on day 1), and the plan is the same for the same seed.
- Gold seal: 2+ stars opens an all-rare offer; 1 star doesn't.
- Happenings:
  - each one's effect (rainbow stars, downpour drift, postbox rare offer, gull pickup coins and the return, mailbag coins, bottle parcel);
  - their schedule is seeded.
- Events: each choice's effect on the run; their odds are seeded.
- Snacks: each effect, using one removes it, and the round's dayOutcome keeps unused Snacks.
- Save v6 → v7.

**Playwright:** in a round, a happening banner shows, a Snack bought in the shop is used with 5, and the shop opens with an event card whose choice changes the run.

## Review
Agreed with the user: the 6 happenings at the proposed pace, the 6 between-day events on about half of the shop visits, and Snacks with 2 pockets (keys 5/6, D-pad ▼, a touch button).

## As built
- As planned, with these details:
  - **Data and rules:** the surprises' data is in `src/data/surprises.json`. `src/sim/surprises.ts` plans the happenings (`planHappenings`), the letters' ring and the event draw (`eventFor`).
  - **Planning:** `planDay` adds `plan.surprises` on round days: the happenings, the bottle's parcel and the gold seal. It draws them after all the dawn mail, so they never change it.
  - **Live state:** the world keeps the happenings going on now in `state.surprise`. The host's view passes it to the HUD and the renderer.
  - **Events:** a happening's start and end, and coins outside deliveries (`coins`: heist, letter, letters, treasure), are world events. `dayOutcome` counts the coins.
  - **Gull heist:** the parcel lands on a low roof or ledge, 0.5–1.4 m up, so Ronja can jump to it. With no such ledge nearby it lands on the ground a few metres away.
  - **New parcel types:** `bottle_message` and `treasure_chest` (special: `surprise`), each with its own model.
  - **Map Snack:** shows waiting mail as ✉ on the map. Surprises are always marked: 🏅 seal, 🍾 bottle, ✖ treasure, 🐦 the gull's parcel, 📮 the postbox, ✉✉ the letters.
  - **D-pad ▼ and key 4:** both send SKIP. With no offer showing, SKIP eats the first pocket.
  - **Events:** a visit can only open with the fortune teller when tomorrow has cards to redraw. The visit before the Festival never does.
- **Play-test fixes after M17a** (CHANGELOG): 5-minute days and new targets, a gentler day 1, mail that keeps coming, the parcel mesh fix, swap pickup, Stamp descriptions in the book, courier colours, no in-town shops in rounds.
- **Tests:**
  - `tests/m17b-surprises.test.ts` has 24 tests.
  - The e2e test covers the event card, a Snack bought and eaten with 5, and the rainbow banner.
