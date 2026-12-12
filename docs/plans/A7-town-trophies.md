# A7 plan: town trophies

12 Dec 2026. This is the second half of step 10 in `docs/research/gameplay-enrichment.md` (idea 7, "Skelly statues"). The owner asked me to go ahead, so these choices are my recommendations, built as written.

## What it is

The first round won at **A5**, **A10** and **A15** (with any courier, at that level or higher) each builds a grand place in town that stays for good.

| Level | Trophy | Where |
|---|---|---|
| A5 | **The bandstand**: a round stage with a roof and bunting | The open ground south of the harbour square |
| A10 | **The lantern arch**: two pillars and a strung arch of lanterns | Old Town, by the canal |
| A15 | **The courier statue**: a bronze figure on a plinth, of the courier who won, holding their mark | The east side of the harbour square |

- **Data:** `src/data/trophies.json`: each trophy's name, blurb, level, position and footprint.
- **Placement:** the spots were found by a search for flat ground clear of buildings, stalls, decor, townsfolk, parcel spots and walker paths.
- **Solid:** each trophy is solid where it stands (the stage, the pillars, the plinth), so couriers and pets walk round it.
- **In the plan:** like restored places, the built trophies travel in the day plan (`plan.trophies`), so guests see the host's town.
- **Statue:** the figure is made from primitives in the courier's colours, with their prop:
  - Ronja: a satchel and letter;
  - Kai: a parcel held high to throw;
  - Wilma: a corgi at her feet;
  - Bruno: a stack of boxes;
  - Siri: an open umbrella.
- **Save v16:** adds `meta.trophies`, a list of `{ id, courier, level }`.
  - The migration builds what an older save had already earned: the bandstand if any courier has opened A6, and the arch if any has opened A11, each credited to the highest such courier.
  - The statue comes from a won A15 round in the Round log, if there is one.
- **Round end:** "The town builds the bandstand on the harbour square, in honour of Bruno!"
- **Album, Couriers tab:** a Town trophies row: who earned each, or "🔒 first win at A10".
- **Left for later:** townsfolk dialogue lines about the trophies.

## Tests

- **Vitest:** the first win at or above each level builds its trophy, once, credited to that courier; the colliders are in the day's boxes only once built; the v15 → v16 migration; every trophy spot is clear of the level's boxes.
- **e2e:** a save with all three trophies loads a day with the trophies in the plan, and the Album lists them.
