# R2: The Skerries (plan for review)

> **Status: built, first version (14 Dec 2026).** What shipped, and what changed from this plan, is in the "As built" section at the end.
>
> Original note: plan only. Written 13 Dec 2026 against the state after M25 (save v18, protocol 27). Everything marked *proposal* is a recommendation, not an existing rule.

## Concept

A scatter of small rocky islets off the coast, where the postmaster Ragnar went "the winter the ice was good" (Ilmari's letter at the end of Fog Point's story). It is the **exposed** region: open sea, wind and spray, short hops between islets, and very few people. Where Fog Point is a village you walk through, the Skerries is a chain you *cross*.

- **Feel:** bright, windy, salty; gulls, seals, drying nets, a lighthouse-keeper's hut, a chapel on the biggest rock, a smokehouse, a tiny school.
- **Core idea:** distance and gaps. Parcels are few but high-value, and the way between islets is the game.
- **Who shines:** Siri (glide and Air Drop across gaps), Ronja (Rush on the boardwalks and boats), Kai (long throws across water). Bruno and Wilma still work (Wilma's pets fetch across gaps) but have to plan routes.

## How it fits the game (uses what exists)

Nothing here is a new system. Fog Point proved the pattern in `docs/plans/M15-regions.md` and R0 made it data.

| Question | Answer (proposal) |
|---|---|
| How is it opened? | A **route** restoration on the board: "The Skerries ferry line". Gates: rank 5, 150 Warmth, Fog Point's light restored, and Ilmari's letter read (story). Co-op: the host's save decides, guests learn from the day plan, as now. |
| Is it chosen on a day card? | No. Like Fog Point it is permanent once open. The day card, weather and event just apply over it. *Option:* a few new hard cards that only appear once it is open (see Day cards). |
| How do I get there? | A **ferry** at the island pier (the Island already has a ferry pier restoration) plus a free **boat stop** for fast travel, costing 20 s like the post bus. Walking is possible only by ice (see Weather). |
| What mail comes from it? | Cross-region mail with longer due times by distance, paying more. Few sender NPCs (5 to 6), so most Skerries mail is town to Skerries. |
| Streaming | Collision data bundled as `src/data/regions/skerries.json`; meshes in `skerries.glb`, streamed like `fogpoint.glb`; silhouette from afar. |

## Characteristics

- **Layout:** five to seven islets joined by boardwalks, rope bridges and a stretch of sea you cannot walk (swim = drop the parcel, the courier is fished out with a time penalty, no fail screen). Islets are small enough that every point is within one glide of another for a rank-2 courier, so nobody is locked out.
- **Districts:** one registry district `skerries` (`region: "skerries"`) west of the Island, with a map rectangle. `BOUNDS` widens to include it. *Not* `bumpy` (wet boards are a different hazard).
- **Hazard, "Spray":** on exposed islets in a gale or fog, a held fragile or paper parcel loses condition slowly unless you carry under a roof or have an umbrella up (Siri and the umbrella gear are natural answers). It uses the same pattern as A11's bumpy streets (`isBumpy` becomes a small `hazardAt(x,z)`), and the toast and sound reuse the jolt path.
- **Weather:** gale is stronger here (more drift for hot and cold parcels, gusts that help gliders). In a **hard-frost** snow day the sea between two islets freezes and opens a walkable ice path: the "winter the ice was good" payoff. This is a derived flag from the day's weather, so the sim stays a pure function of the seed.
- **Content to add (JSON):** 6 townsfolk with routines and dialogue, about 12 parcel templates (a barrel of herring, a seal-pup's letter, a lamp lens), a Skerries shop (net bag, waxed coat gear), a restoration (the keeper's lamp), a Torsti or Ilmari story chapter, one quest chain ending with Ragnar's last letter, 6 to 8 Stamps (see below), music situation `skerries`.
- **Stamps (proposal, 6):** two common (*Sea Legs II*-style movement over gaps, *Dry Bag*), two uncommon (*Gull's Errand*, *Ice Road*), two rare (*Lamp Keeper* and a ferry combo). All unlocked by finishing the region's story, not random pool drops, so they are a reason to go. Each gets a glyph, a role badge and an entry in `CREDITS.md`/HELP via `gen_help.py`.

## Day cards and ascension (optional, kept small)

- Add two cards that need the region open: **Ferry Day** (mail to the Skerries is doubled, the boat runs only every 90 s) and **Hard Frost** (ice path opens, parcels cool fast). Both name turf couriers (Siri and Ronja favoured; Bruno tough on Ferry Day).
- No new ascension level. Existing rules apply; A11 and the cobbles stay on Old Town and Fog Point.

## Engineering steps (one milestone, split in PRs)

1. **Layout and registry:** extend `tools/layout.py` and `decor.py` for a second region; add `skerries` to `regions.json` and the region file; load check passes; map rectangle; `BOUNDS`.
2. **Gating and travel:** route restoration, ferry and boat stop, region content gating in `dayplan.ts`, cross-region parcel planning for three regions (generalise from "fogpoint only").
3. **Content:** NPCs, routines, dialogue, quests, parcels, shop, Stamps, restoration.
4. **Hazards and weather:** `hazardAt`, spray, ice path flag, new cards.
5. **Render and audio:** `skerries.glb` from `tools/blender/`, silhouette, region music.
6. **Tests, docs, deploy:** Vitest (data consistent, gating, cross-region parcels, travel, spray, ice flag), Playwright (walk to the pier, ride the ferry), update HELP (sections 10 and 12), CHANGELOG, CREDITS. **Save:** a new restoration id needs a migration only if the save stores restorations by index; check `save/migrate.ts` and bump to v19 if so. **Protocol:** none expected (as Fog Point); if the travel action gains a destination field, bump it.

## Done when

- A rank-5 courier with the route restored rides the ferry, delivers a parcel out and one back within a day, in solo and in a two-player co-op run, with no frame over 100 ms while the region streams.
- The same seed gives the same Skerries mail on host and guest; a hard-frost day opens the ice path and a normal day does not.
- All new content shows in HELP and the Album, `gen_help.py --check` passes, and the bot balance read-out shows no courier dropping more than 10 points on a Skerries day versus a town day.

## Risks

- **Bot navigation over gaps:** the balance bots cannot cross water yet. Mitigation: bots use the boat stop; Siri's bot glides only if it already does (M25 step 1).
- **Scope:** the world is wider and every district list (map, decor, music) is touched. Mitigation: R0 made these data; keep the district count to one.
- **Two regions with one engine:** cross-region mail code assumes Fog Point. Step 2 fixes that before adding content.

## Questions for you (my recommendation first)

1. **Gate:** rank 5 plus Fog Point's light, or rank 4? *Recommend rank 5 + light: it is a late-game reward and keeps the first hours simple.*
2. **Swimming:** drop the parcel and lose time (recommended), or a hard fail of the delivery?
3. **Ice path:** only on Hard Frost days (recommended), or every snow day?
4. **New cards:** include Ferry Day and Hard Frost in this milestone (recommended), or leave cards for later?

## As built (14 Dec 2026)

Built as planned, with these differences. Everything is data (`regions.json`, `regions/skerries.json`, NPCs, routines, dialogue, parcels, quests, Stamps, day cards) except the small sim rules noted.

- **Gate:** the route project `ferry_line` needs rank 5, Fog Point light restored, and Torsti's last story quest (`torsti_4`, "A light for the Skerries"). No save change: restorations are stored by id.
- **Ferry:** the post bus code now runs *lines* (`level.busLines`): town to Fog Point by bus, the Island's south shore to the landing by ferry. The Island stop is drawn as the bus shelter (no ferry model yet).
- **Layout:** seven islets and eight boardwalks, generated by `tools/layout.py` with fixed numbers (no rng), so the town's and Fog Point's layouts did not move. Fog Point's output is byte-identical.
- **Spray:** `spray` is a district flag in `regions.json`; the rule is in `world.ts` (`SPRAY`, 0.02 a second, gale and fog days, a fragile parcel held in the hands; satchel, padding and sturdy boots protect).
- **Ice:** the region's `ice` slabs in `regions.json` are laid by `planBoxes` on every snow day once the Skerries are open (not only on a Hard Frost card). The two new cards, Skerries run (gale) and Frozen Skerries (snow), are ordinary hard cards with turf and tough couriers.
- **Stamps:** six, unlocked for good by Ilse's three quests (new `reward.stamps` on a quest), not by the random pool.
- **Not built yet:** its own 3D kit (`skerries.glb`; it reuses Fog Point's fishing kit because the Blender build is not available in the cloud environment), the Skerries shop (built: the boathouse store), the keeper's lamp restoration and beam, region music, a ferry model, and the balance-bot read-out for Skerries days.
