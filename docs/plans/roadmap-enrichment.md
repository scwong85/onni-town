# Enrichment roadmap: M12–M15

> **Agreed** with the user: the recommended answer to every question below, plus a sign at each closed route saying how to open it. M12 to M15 are all built (see CHANGELOG).

Asked for after the third play test: a cozy day where deliveries never run out, more townsfolk who give and receive quests, bigger regions loaded progressively, tips you can see and spend in shops (powers, cosmetics, pets), and no pet at the start. This supersedes `M12-busy-days.md`, whose ideas are folded in below.

Each milestone is playable and play-testable on its own. Nothing is built until this roadmap and each milestone's plan are agreed.

## Where things stand

- Every parcel of the day exists at dawn: 8 for a solo courier (12/15/18 with 2/3/4 players). At rank 1 everything is in the Harbour, so a solo day is done in a few minutes.
- Tips go into Coins. They are only shown on the results, evening and morning screens, never during play.
- The only shop is the outfitter on the evening screen (cosmetics; the cat costs Coins). A solo courier always has the seal pup for free.
- The whole island is one `town.glb` (1.1 MB) plus one level JSON. Districts unlock by rank and are walled off until then.

## M12 — Endless days and a purse (first, small)

**Mail never runs out.**
- The post office keeps a mail stream going until sunset. Whenever fewer than N parcels are waiting for each courier (N about 4, rising with rank), a new one arrives within 20–40 s: posted at a townsperson's counter, or brought by the mail boat to the post office.
- Every new parcel is drawn from the day seed and a running counter. Where it waits depends on which counters are free, so the host sends each arrival to guests as a small `mail` event (protocol v7).
- The day still ends at sunset: the supply is endless, the day is not.
- Variety comes in as the day goes on: a due time on some parcels ("by noon", shown on the sun clock), and a short "rush" around lunch and at golden hour.

**See your tips.**
- A purse in the HUD (top left, under the Stamps) shows today's Coins with a "+12" pop on each delivery.
- A chain bonus: deliveries within 30 s of each other build a streak of up to ×2 tips, shown next to the purse.
- The results screen breaks the tips down (base, golden hour, due-time bonus, streak).

**Done when:** a solo bot still has mail to deliver 13 minutes into a 15-minute day; the purse matches the evening total; host and guest spawn identical parcels.

## M13 — Shops and pets (Coins become worth earning)

**Shops in the town, open during the day.** Walk up to the counter and press Interact. The game keeps running, like a chat.
- *Outfitter* (Harbour): the existing cosmetics, plus more.
- *Courier supply* (Harbour, more stock at higher ranks): permanent gear that adds to your rank's moves without replacing them.
  - bigger satchel: carry two small parcels at once;
  - insulated bag: hot and cold drift slower;
  - padded box: fragile parcels take less damage;
  - better umbrella: glide further;
  - running shoes: a little faster;
  - a whistle that calls your pet.
- *Pet shop* (opens in Old Town): **no pet at the start.** Adopt one with Coins. Each pet has a helper ability:

  | Pet | Ability |
  |---|---|
  | Harbour cat | Fetches parcels you dropped |
  | Seal pup | Carries one extra parcel |
  | Corgi | Carries two parcels and sniffs out the recipient (an arrow) |
  | Pelican | Catches parcels you throw to it |
  | Goat | Pulls a two-person parcel on its own (no cart needed) |

  You own pets and pick which one comes along each morning. In co-op every courier can bring their own pet (today only solo has one).
- Prices are tuned so a first pet takes 2–3 days and the best gear about 2 weeks.

**Save:** owned gear and pets, and the chosen pet → save v3 with a migration (existing players keep a seal pup, since they had one).

**Done when:** you buy and wear something mid-day, a bought pet comes along the next morning and uses its ability, and the save migrates.

## M14 — Quests and more townsfolk

**Quests from anyone.** A townsperson with something to ask shows "!" over their head; talk to them to take it on. Quests are content in `src/data/quests.json`:
- *Favour:* "Could you fetch my glasses from Halla?" (a parcel created by the quest).
- *Due by:* "Bread for the school before the bell."
- *Lost address:* only a hint ("for the one who fixes clocks"); ask around until someone knows.
- *Round:* empty the letterboxes in a district and bring the letters back.
- *Gather:* three kinds of flowers for Saga's market bouquet.
- *Story chains:* 3–5 step quests per townsperson that unlock as hearts grow, ending in a heart reward or a lore letter.

Rewards are Coins, friendship, sometimes an item or a recipe the shops then stock. A quest log (Tab / Select) lists active quests, hearts and lore.

**More people.**
- About 8 new townsfolk across the existing districts: family members of the current ones, and a postmaster with the main story.
- *Visitors* who come off the ferry for a day with a quest (a travelling merchant, a birdwatcher, a lost tourist).
- Each has a routine and conversations, as in M11.

**Lore.** Why the town went quiet, where the old postmaster went, and the lost mail routes. Told through story chains, old letters found in deliveries and rounds, and restorations.

**Done when:** each quest type works solo and online; quest progress survives a reload (save v4); a bot finishes a favour, a lost-address parcel and a round.

## M15 — Bigger world, loaded as you go

**Yes, the map can be streamed at runtime.**
- The world is split into **regions**. Each region has:
  - its own `.glb` from `tools/blender/` (buildings, props);
  - its own data file (colliders, townsfolk, haunts, routes, parcel spots);
  - an offset in world space.
- The renderer loads a region's meshes when a courier gets within about 150 m and unloads them beyond about 250 m (with hysteresis, so the edge doesn't flicker). It shows a low-detail silhouette of the region until it is loaded.
- The sim always has the colliders of every unlocked region. They are small JSON boxes, so host and guests agree without loading meshes, and a loading screen never blocks play.
- The existing island stays one region (the town). The first download stays about the same size, and each region adds about 0.5–1 MB when you first go there.

**Unlocking a region** works like restoring a place, but bigger:
1. A region is reached by a route: the coast road, the tram line, the ferry crossing.
2. To open it you need the team rank, and you restore the route with Warmth (the restoration board gets a "Routes" column). A story quest from M14 leads you there first.
3. Opening a region adds its townsfolk, parcels, quests, a shop and its lore chapter.
4. Fast travel: tram and ferry stops between opened regions, so a delivery to a far region is a trip.

**First new regions** (one per milestone after M15, about a day of work each to generate and lay out):

| Region | Theme | Lore thread |
|---|---|---|
| Fishing village up the coast | Smokehouse, net lofts, lighthouse keeper's family | The mail boat that stopped coming |
| Orchard valley | Farms, a cider press, beehives, a mill | The old postmaster's route map |
| Mountain spa town | Hot springs, a cable car, an observatory | Where the postmaster went |

**Done when:** a courier walks from the town into the fishing village and back with the frame rate steady and no hitch over 100 ms; memory drops when the village unloads; host and guest agree on its colliders; a parcel crosses regions.

## After M15: replay value once everything is open

Once every district and region is open and rank 5 is reached, today's progression stops: Warmth, rank and restoration have nothing left to buy. What still varies day to day is the Stamp draft, the weather, the day's event and which parcels come. That is good for a few weeks. To keep it going for months, each idea below adds a reason to play *one more day* that doesn't run out. They are listed in recommended order.

### M16 Postmarks: a difficulty dial (the main endgame)
- After rank 5 you choose the day's **Postmarks** each morning. Each is a rule that makes the day harder and pays more. Examples:
  - "Fog all day";
  - "Fragile everything";
  - "Recipients wander twice as much";
  - "No cart";
  - "Half the daylight";
  - "Mail from the regions only";
  - "Pets stay home".
- Each Postmark has a heat value. Total heat sets a **Seal** rank for the day (bronze → gold → aurora), and that sets the tips multiplier.
- The best Seal per region and per pair of Postmarks goes on the restoration board. There is always a harder combination to try, and you choose how hard; nothing is forced.
- It reuses the Stamp, weather and event systems, so it is mostly data (`postmarks.json`).

### M17 Seasons and the calendar
- Every 7 in-game days the season turns: spring blossom, summer evenings, autumn storms, winter snow and the sled hill.
- Each season changes:
  - the weather odds;
  - the parcels (seed packets, harvest crates, skates);
  - townsfolk routines (swimming, the cider press);
  - one festival day with its own rules and a keepsake to win.
- The calendar is the long rhythm: there is always "next festival" to wait for, and a year has 28 festival chances across 4 seasons.

### M18 The album: collections without an end
- **Stamp album:** each region's parcels can carry a rare real postage stamp (seeded, about 1 in 15). Pages are completed per region and season, and full pages unlock a cosmetic.
- **Postcards:** a photo mode (a free camera with a frame) and a list of shots townsfolk ask for ("the lighthouse at sunset in the rain"). Not all can be done in one season.
- **Pet bond:** each pet grows a bond by working with you and learns one trick at each level (the corgi digs up a lost parcel, the pelican spots recipients at range).
- **Friend stories:** each townsperson gets a heart-event chain to 10 hearts, with a gift you can only send by mail.

### M19 Weekly route (shared seed)
- Every week has one seeded day, the same for everyone: same parcels, weather, Postmarks and Stamp offers.
- Your best score is saved, and a short share code lets friends compare without a server (the code is the seed plus a hash of the result).
- Co-op teams compare as a team.

### Smaller ideas worth slotting in
- **Stamp synergies:** pairs of Stamps that unlock a hidden third ("Tailwind + Quick Step → Slipstream"). Finding them is its own collection.
- **Rare visitors:** a travelling merchant with odd stock, a celebrity whose parcel draws a crowd, a mail-thief seagull to chase.
- **Your post office:** decorate the post office and choose which restoration comes next where there is a choice.

### Recommended order
**M15 (regions, as planned)**, then **M16 Postmarks**, then **M17 Seasons**, then **M18 Album**, then **M19 Weekly route**.

- Postmarks first: they give endless challenge with the least content.
- Seasons multiply what is already built.
- The album and the weekly route are the long tail.

## Order and size

| Milestone | Why this order | Size |
|---|---|---|
| M12 Endless days and purse | Fixes "nothing to do" right away | Small |
| M13 Shops and pets | Gives the Coins from M12 a use | Medium |
| M14 Quests and townsfolk | Needs M13's items as rewards | Large (mostly writing) |
| M15 Streaming regions | Biggest change to the engine; best once the town is full of things to do | Large |

## Questions for review

1. **Order:** M12 → M13 → M14 → M15 as above (recommended), or regions sooner?
2. **Day end:** endless mail but the day still ends at sunset (recommended, keeps saves and evenings), or a free-play mode with no clock?
3. **Shops:** walk-in shops during the day (recommended), or keep shopping on the evening screen?
4. **Powers from shops:** gear that adds to what ranks give (recommended), or should some moves (glide, sled) be bought instead of earned by rank?
5. **Pets:** existing saves keep their seal pup (recommended), or everyone starts with none?
6. **Regions:** reached by restoring routes with Warmth plus rank (recommended), or by rank alone?
