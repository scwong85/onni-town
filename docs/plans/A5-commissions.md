# A5 plan: the Commissions board

12 Dec 2026. This is step 9 of the build order in `docs/research/gameplay-enrichment.md` ("idea 3: Commissions board", Hades bounties). The owner asked me to go ahead, so these choices are my recommendations, built as written.

## Why

Turf cards and the Ascension festivals give each courier places to shine, but nothing asks you to *go there*. A short board of one-off jobs does: "Meet the target on the Lantern Market as Siri, A3+". It points each courier at their turf (and their tough days), and points the climb at the new Festivals.

## What it is

- **Data:** 16 commissions in `src/data/commissions.json`: two for each courier, and six open to any courier. Each has:
  - a name, a blurb and an icon;
  - an optional courier;
  - a minimum Ascension level (the round must be played at that level or higher);
  - a test;
  - a reward.
- **Tests:** all are checked when a round ends. They read only the finished run, so nothing new is tracked during play.
  - `card`: meet the target on that day card.
  - `festival`: win a round whose Festival is that one.
  - `tough`: meet the target on N days that are tough for the courier, in one round.
  - `badge`: earn that round badge.
  - `everyCourier`: every courier has won a round, this one included.
- **Rewards:** each commission pays once:
  - post stamps (15–50);
  - three of them also give an earned wardrobe piece (a `commission` field in `cosmetics.json`, never sold):
    - the Lantern-gold satchel (Bruno, Dragon Bearer);
    - the Storm umbrella (Out of Your Depth);
    - the Postmaster's cap (The Whole Post Office).
- **Save v15:** adds `meta.commissions`, the ids done. The migration starts it empty.

## Where you see it

- **The board:** a **Commissions** button on the title opens a new Album tab, "Commissions". It lists the general commissions first, then each courier's. Each row shows:
  - its icon, name and blurb;
  - "as Bruno · A4+";
  - the reward;
  - a status: ✓ done, open, or 🔒 "Reach A4 with Bruno" when that courier hasn't opened the level yet.
- **Round end:** a line for each commission done, with its post stamps and any wardrobe piece.
- **Wardrobe:** commission pieces show locked: "🔒 Commission: Dragon Bearer".

## Tests

- **Vitest:**
  - each test kind;
  - the level and courier gates;
  - each commission pays once;
  - post stamps are added;
  - the commission cosmetics are owned only once done and never sold;
  - the v14 → v15 migration;
  - every commission's data refers to real cards, Festivals, badges, couriers and cosmetics.
- **e2e:**
  - the title button opens the board with the right statuses;
  - an older (v14) save loads into v15.
