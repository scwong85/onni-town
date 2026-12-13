# R3: Fell Valley (plan for review)

> **Status: plan only. Nothing is built until this is agreed.** Written 13 Dec 2026 against the state after M25 (save v18, protocol 27). It comes after R2 (The Skerries) and reuses what R2 generalises (cross-region mail for more than one region). Everything marked *proposal* is a recommendation.

## Concept

An inland valley behind the hill, reached by a mountain pass and an old mail road. Where the Skerries is open and windy, Fell Valley is **vertical and cold**: switchbacks, a frozen tarn, a sawmill, sheep terraces and a high farm. It is the region of **slopes and weight**, and it is the long-lost end of Ragnar's mail route (the postmaster's trail goes from the coast, to the isles, to here).

- **Feel:** crisp, quiet, pine smell: timber chalets, a cable lift, chimney smoke, cow bells, a ski-jump, a hut with a stove at the top of the pass.
- **Core idea:** elevation and cold. The way up is the challenge, the way down is the reward (sledding and gliding).
- **Who shines:** Bruno (heavy loads, the Bulldozer's Ram through drifts), Wilma (pets herd sheep and fetch up slopes), Siri (glide down). Kai's long throws down the valley, Ronja on the switchback roads.

## How it fits the game

| Question | Answer (proposal) |
|---|---|
| How is it opened? | A **route** restoration: "The Pass road" (clear the old mail road). Gates: rank 4 (double jump and wall kick for the climb), 120 Warmth, Ragnar's last-letter quest from the Skerries done (so it is *after* R2), or, if R3 ships first, the Hill ski restoration. |
| Day card? | No: permanent once open, like Fog Point. Optional cards, see below. |
| Travel | Walking up the pass is the intended first trip; after that a **cable lift** is the fast travel (free, 20 s of day time, one-way up costs more than down: down is free). |
| Mail | Cross-region parcels to and from town and Fog Point; heavy and cold traits are common (sacks of flour, a cheese wheel, a sauna stove part). Slightly longer due times by distance and slope. |
| Streaming | `fellvalley.json` collision data bundled, `fellvalley.glb` streamed, silhouette from afar. Height means the silhouette matters more: the valley is visible from the Hill. |

## Characteristics

- **Layout:** one long valley, about 250 m of climb, three tiers: lower village (sawmill, store, school), mid terraces (sheep, tarn), high farm and hut. Roads switchback; shortcuts need glide or wall kick, so rank 4+ is rewarded, never required (every parcel point is reachable by road).
- **District:** registry district `fell` (`region: "fell"`), ordered before `hill`. `bumpy` is **not** set: its hazard is different (below).
- **Hazards:**
  - **Slope:** heavy parcels slow you uphill (the existing heavy modifier, scaled by slope) and sled and slide speeds rise downhill. Uses the existing movement `mods`, a function of ground height, so it stays in the sim and deterministic.
  - **Deep cold:** hot parcels cool about twice as fast outside (like A6's cold snap), unless you carry inside the hut's warm zones. The temperature sim already supports a drift multiplier; this adds a per-district one (`regions.json` `drift`), the same way `bumpy` is a district flag today.
  - **Drifts and avalanche warning (cosmetic first):** a snow card makes the pass slower until a Bulldozer (or the lift) clears it. *Stretch:* an avalanche happening with a 30 s warning on the pass, reusing the A6 warn pattern.
- **Weather:** snow is the default look; fog sits in the valley mouth; gale is weak (sheltered). Clear days are gorgeous and the region's best Golden hour.
- **Content to add (JSON):** 6 to 7 townsfolk with routines and dialogue (a sawmiller, a cheese-maker, the lift attendant, a retired postwoman who knew Ragnar), about 12 parcel templates, a shop (crampons gear that cuts slope penalty, a thermos upgrade), a restoration (the lift), one story chain closing Ragnar's story with the last letter, a music situation `fell`.
- **Stamps (proposal, 6):** *Crampons* (uphill speed with heavy loads), *Downhill Run* (tips scale with height dropped, ties into Siri's dives), *Stove Warm* (cold drift paused near buildings), *Sheepdog Slope* (Wilma errands uphill faster), a rare *Cheese Wheel Express* (Bruno, Tower stack bonus), and a rare *Pass Keeper* (cross-region tips). Unlocked by the region's story, with glyph, role badge and credits.

## Day cards (optional)

- **Pass Closed:** the lift is out, so Fell Valley mail pays double but you must walk. Bruno and Wilma favoured, Ronja tough.
- **Powder Day:** sledding speeds up, hot parcels cool twice as fast. Siri and Kai favoured.

## Engineering steps (one milestone, split in PRs)

1. **Layout:** `tools/layout.py` and `decor.py` for a tall region (needs a ground-height field in level data, not only flat slabs: check how Hill and Cliffs do it and reuse). Registry entry and map area.
2. **Slope and cold:** per-district drift and a slope modifier in `world.ts` movement, both data-driven; unit tests for deterministic results.
3. **Gating, lift and cross-region mail:** generalised from R2.
4. **Content:** NPCs, routines, dialogue, quests, parcels, shop, Stamps, restoration.
5. **Render and audio:** `fellvalley.glb`, silhouette, music.
6. **Tests, docs, deploy:** Vitest (consistent data, gating, drift multiplier, slope), Playwright (walk up the pass, ride the lift down), HELP sections 10 and 12, CHANGELOG, CREDITS. **Save:** v19 or v20 if a new restoration or progress flag needs a migration. **Protocol:** none expected.

## Done when

- A rank-4 courier restores the pass, climbs to the high farm, delivers a heavy and a hot parcel there and a parcel back to town within a day, in solo and two-player co-op, with no frame over 100 ms while the valley streams.
- Hot parcels measurably cool faster in the valley than in town (a test), and a Bruno bot finishes a valley day without falling more than 10 points below a town day.
- All content shows in HELP and the Album, `gen_help.py --check` passes.

## Risks

- **Height and streaming:** a tall valley is visible from far away, and silhouettes cost more. Mitigation: merge silhouette boxes by tier; unload distance measured from the valley floor, like Fog Point's heart.
- **Bot climbing:** the balance bots must be able to path up. Mitigation: roads are walkable end to end; test every parcel spot for a road path in `tools/layout.py`.
- **Too punishing:** cold plus slope plus heavy can stack. Mitigation: cap the combined penalty and surface it in the HUD like the bumpy-streets toast.

## Questions for you (my recommendation first)

1. **Order:** R2 first, then R3 (recommended, the story ends in the valley), or R3 first (simpler: no water)?
2. **Gate:** rank 4 plus the Skerries story (recommended), or rank 4 only?
3. **Cold:** district-wide drift flag (recommended) or only on snow days?
4. **Avalanche:** include the avalanche warning in this milestone, or leave it as a stretch?
