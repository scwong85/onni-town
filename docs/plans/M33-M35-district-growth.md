# M33–M35 — Growing the outlying districts

Follows M32 (every day dawns in a district). M32 made the Island, cliffs, Hill, Skerries, Fog Point and Chinatown start districts, but each carries thin content: a start district needs enough people, spots and routes to hold about half a 5-minute day. Targets from the M32 plan (section 4): at least 8 townsfolk in Chinatown (10), at least 6 elsewhere, a loop (a round trip without retracing), two ways between two points, and a happening of its own.

**Scope decision (recorded):** no new Blender meshes. Every building reuses the existing kit (`house_a`–`house_d`, `cafe`, `net_loft`, `smokehouse`, `chapel`, `clock_tower`) and the existing materials; new character comes from layout, people, routes and dressing. New meshes are a later art pass.

## M33 Chinatown (Fell Valley) — 6 → 10 people, a loop

- **Terrace lane:** four houses along terrace 1 (y 3.6): the tea house (Lin), the noodle kitchen (Bao), the temple court (Qiu, with a small court of planters and benches) and the drum workshop (Ning).
- **A loop, not a line:** a second stair flight on the terrace's north end leads down to a back lane (z −24) that runs west to the village gate and joins the paved street. Street → stairs → terrace lane → north stairs → back lane → street is a round trip without retracing.
- **Mantle shortcuts:** planter boxes and a low wall between the terraces (1 m or less) are routes for a courier who can mantle.
- **Market arcade:** a row of crate stalls and lamps by the lower lift stop.
- **Happenings:** *lantern lane at dusk* and *dragon rehearsal* (`surprises.json`, with a place).

## M34 Island, cliffs, Hill

- **Island 2 → 6:** a fishing hamlet by the ferry stop: boatbuilder (Ole), café (Nella), net-mender (Jonne), cottage (Vilja).
- **Cliffs 2 → 5:** weather station on the plateau (Arvo), herb-gatherer's hut at the foot (Kerttu), rope-maker's hut under the ledge (Henrik).
- **Hill 4 → 6:** a sled-run hut (Matti) and a chalet (Anneli).

## M35 Skerries and Fog Point

- **Skerries 6 → 8:** a second ferry stop on the far skerry, a boardwalk loop round the chapel rock, two cottages (Gunnar the carpenter, Tuva the second-stop ferry-hand).
- **Fog Point 6 → 8:** a cobbled back lane behind the net sheds and a pier happening; the net-shed baker (Ingrid) and the pier angler (Rolf).

## Content per person

Each person gets: a home with hand-off slots, a look, six rating lines and three stories (`npcs.json`), a routine of 4–5 stops on new haunts (`routines.json`), 2–4 talks (`dialogue.json`), and one or two parcel types they send (`parcels.json`). `tools/layout.py` checks every haunt is walkable and every walk routes.

## Done when

- Each district meets its people target; `tests/m33-growth.test.ts` checks the counts, that every new person has a routine, a talk and a parcel, that every home and haunt is walkable, and that the Chinatown loop exists.
- Full Vitest and e2e green; bots (town only and routes restored) stay within M32's numbers.
- HELP, DESIGN, CHANGELOG updated; deploy after the user's PR.

## As built (2026-12-21)

- Chinatown: the loop (second stairs at z −24, back lane at z −24, link at x 103), four terrace houses, temple court planters, market stalls. The footbridge and a dedicated arcade building were left out (no new meshes).
- Island: the four people on the existing south row; the café sits at (−28, 92), clear of the lookout gust at (−22, 74).
- Cliffs, Hill: placed on existing plateaus and terraces; Matti's hut is on the Hill's second terrace.
- **Skerries:** no second ferry stop (the bus and ferry model, the HUD and the bots all assume one pair of stops); the chain's two boardwalks already form a loop. **Fog Point:** paved lanes round the sheds; no pier happening (the happening kinds are global).
- Happenings of each district's own are a follow-up, together with new meshes.
