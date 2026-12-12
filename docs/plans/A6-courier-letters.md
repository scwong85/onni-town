# A6 plan: courier story letters

12 Dec 2026. This is step 10 of the build order in `docs/research/gameplay-enrichment.md` (idea 6, the Hades lesson: the story moves only if you climb). The owner asked me to go ahead, so these choices are my recommendations, built as written.

## What it is

Each courier gets **five letters** from someone in their life before Onni town. They arrive as that courier opens **A2, A5, A8, A11 and A14**, and tell one short story across the climb. The last letter lands just before the A15 title.

| Courier | Letters from | The story |
|---|---|---|
| Ronja | Grandpa Aatos, a country postman for forty years | His one road, an undelivered letter for someone in Onni town (Mrs Pip), his knees, and his brass satchel buckle handed on |
| Kai | Coach Marjatta, his old pesäpallo coach | The final his throw lost, an offer to come back, a match near town, and his old cap |
| Wilma | Her sister Aili, on the family farm up on the fells | The corgi's mother, lambing, the washed-out fell road, grandmother's crook, and a bell for the Keeper of the Fells |
| Bruno | Grandmother Hedvig | Eat properly, grandfather's piano, the old removal firm, her move to a smaller flat, and the piano coming to Onni town |
| Siri | Noa, her old rooftop-running partner from the city | Leaving without a word, the water tower, Noa's fall, getting back up, and a visit to watch her run the town's roofs |

- **Data, not code:** `src/data/courierletters.json`.
- **No save change:** a letter is "arrived" once its courier's opened level reaches it, derived the same way as the M24 milestones. A player already at A8 finds three letters waiting.
- **Round end:** when a win opens a letter's level, the round end says "✉ A letter for Bruno: “Eat properly”. Read it in the Album."
- **Album, Couriers tab:** each courier's card gains a Letters row.
  - Letters that have arrived open in place (a disclosure).
  - Ones still to come show as "✉ arrives at A8".
- **Left for later:** the research's last-letter favour chapter in town (a story quest).

## Tests

- **Vitest:**
  - the data: five letters per courier at the five levels, unique ids;
  - which letters have arrived at a level;
  - the letters a level-up opens;
  - the round-end reward names them.
- **e2e:** an A5 Bruno save shows two letters to read and three still to come in the Album.
