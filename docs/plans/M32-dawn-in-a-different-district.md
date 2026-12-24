# M32: Dawn in a different district

Status: **built** (see `CHANGELOG.md`). Asked for on 2026-12-21: "Right now every day starts in Harbour. Harbour + Old Town + the Hill + the lighthouse is a good run... The Island/Skerries, Fog Point and Chinatown are underutilized, even with the transit. Plan so that each day starts at a different district. Do the research to improve gameplay and flow. If needed, those regions can be expanded too, for example make Chinatown more houses and happenings."

Written against `main` after M31 (save v25, protocol 32). Everything marked *proposal* is a recommendation, not an existing rule.

## 1. What our own data says

### 1.1 One start point, and mail that ignores the day card

- Every day, and every respawn after a fall, starts at `level.spawn` = (0, 1, 12) in the Harbour (`spawnFor`, `world.ts`).
- The day card's `focus` changes **only who the mail is addressed to** (85% of recipients). **Where the mail waits** is decided by each parcel's senders and the open spots, so it is the same on every card.

I planned 40 seeds of day 3 for Ronja with all three routes restored (coast road, ferry line, pass road), and counted where the dawn parcels wait and where their doors are:

| Day card (focus) | Parcels wait in | Doors in | Pickup → door (mean) | Cross-region |
|---|---|---|---|---|
| Sunny rounds (Harbour, Old Town) | Harbour 29%, **Skerries 19%**, Old Town 19%, **Chinatown 15%**, **Fog Point 11%**, Hill 7%, Island 1% | Harbour 49%, Old Town 38%, the rest 13% | 157 m | 47% |
| Hill errands (Hill, Cliffs) | the same | Hill 83% | 161 m | 49% |
| Fog Point run | the same | Fog Point 86% | 304 m | 81% |
| Skerries run | the same | Skerries 84% | 241 m | 74% |
| Chinatown run | the same | Chinatown 83% | 210 m | 76% |
| Day 1 (Harbour + a neighbour) | Harbour 85%, Old Town 16% | Harbour 59%, Old Town 42% | 49 m | 0% |

(Dawn mail is 4–5 parcels; the rest of a day's mail arrives through the day's stream, which I have not measured yet: step 2 does.)

What this means in play:

1. **On a town day, nearly half the mail waits in a far region** (Skerries, Chinatown, Fog Point, 45% together) and its door is in the town. Every such parcel is a bus trip out, a pickup and a bus trip back. Regions are an *errand tax*, not a place a day happens in.
2. **On a region day, most of the mail waits somewhere else** (Harbour 29%, Old Town 19%) while the doors are in the region: the day starts with a commute.
3. A player who wants a smooth day walks the four town districts, where mail is 150 m or less away, and skips the far parcels. That is the loop you described.

### 1.2 Region days are rare by construction

- 5 of the 18 day cards are focused on a region (Fog Point run, Skerries run, Frozen Skerries, Chinatown run, Snow lantern day); 4 of them are `hard`.
- A card needs its route restored (`coast_road`, `ferry_line`, `pass_road`), and the evening offers **two** cards of the pool.
- Days 1–2 are limited to the Harbour plus one neighbour, and day 5 is the Festival (Harbour and Old Town in every Festival).
- So only days 3 and 4 can be region days, and only if the pair happens to show one. A round sees well under one on average.

### 1.3 The outlying districts are thin

| District | Townsfolk (hand-off slots) | Parcel spots | Two-person spots | Shape |
|---|---|---|---|---|
| Harbour | 10 (42) | 12 | 3 | the hub, Halla's post office |
| Old Town | 7 (28) | 12 | 3 | cobbles, the bridge |
| Hill | 4 (16) | 6 | 1 | sauna, ski hill |
| Lighthouse cliffs | **2** (8) | 5 | 1 | ledges, a keeper and a painter |
| Island | **2** (8) | 4 | 1 | across the water: pier or dash |
| Fog Point | 6 (24) | 9 | 2 | one village street, 235 m up the coast |
| Skerries | 6 (24) | 9 | 2 | islets over 115 m, spray, ice |
| Chinatown (`fell`) | 6 (24) | 10 | 3 | **three terrace strips joined by stairs, one 4 m street at z ≈ 6, a lift; six people spread along 190 m, no loop** |

Chinatown is as you describe it: a long thin valley with two rows of houses. Its six people are 20–60 m apart in a line, so a day there is "walk to the end and back".

### 1.4 The balance bots do not ride the bus

`PacedBot.travel` is straight-line distance × a route factor ÷ speed. A cross-region trip is costed at about 75 s of walking where the real bus costs 10 s plus the walk to each stop. Any tuning of region days needs the bus modelled first (step 6).

## 2. Design references (what to borrow)

- **Hand-built pieces, varied entries** (Sparklite shuffles hand-authored biomes while the hub stays fixed; Hades' designers give each biome its own principles; one game picks the entrance from a fixed set of candidate points): so **a fixed start point per district**, authored, never random coordinates. Harbour stays the home, as the hub persists. [Sparklite](https://saschb2b.github.io/game-mechanics/games/sparklite/world-and-loop), [Hades level design](https://kotaku.com/hades-level-design-is-less-random-than-it-seems-1845254545).
- **The layout is the variety** (Overcooked's kitchens change how players split the work; some levels change halfway; bad layouts are called out when they make a mechanic useless): so each district should ask for a different way of playing, and a start there should *feel* different in the first ten seconds. [Overcooked kitchens](https://superjumpmagazine.com/overcooked-how-design-creates-teamwork), [UX of Overcooked](https://uxdesign.cc/the-ux-of-overcooked-from-umami-to-unexpected-design-principles-56e9ea146f7e).
- **Fast travel should cost something and be spaced by minutes of walking, not metres** (3–5 minutes; Dragon's Dogma 2 keeps most of the world on foot, and the walking stays interesting): so the bus stays at 10 s of the day, and a day that *starts* in a region is the free first trip. The thing to fix is the daily commute back to a hub, not the bus. [Open-world pacing](https://www.strayspark.studio/blog/open-world-design-pacing-player-freedom), [Dragon's Dogma 2](https://www.pcgamer.com/au/games/rpg/dragons-dogma-2-is-a-better-game-because-it-makes-fast-travel-a-hassle/).

Limit of this research: I found no source on rotating the start location specifically, so the rotation rules below are our own design, checked against our data, not a known recipe.

## 3. Design

### 3.1 Every day has a start district

`DayPlan.start`: the district id, and its start point. In a round:

- **Day 1: Harbour** (home, plain mail, the first-day rules from M29 stay).
- **Day 5: the Festival's venue** (Harbour or Old Town, as today).
- **Days 2–4: three different districts**, never the same as yesterday's, reachable for this courier (the existing `outOfReach` rules: the cliffs need the double jump, the Island needs the pier or the dash) and open (a region needs its route restored).
- *Early days (1–2) still use the Harbour-plus-neighbour limit,* so day 2 starts in that neighbour (Old Town, the Hill or the cliffs).

In free play, the start rotates by day number and seed over the open districts, day 1 in the Harbour.

### 3.2 Who picks: the evening's two cards (proposal)

Tomorrow's two cards (`cardChoices`) must start in **different districts** and neither in today's. So the player's evening choice is "what weather and rules" *and* "where". Nothing new on screen but a line: "Dawn at the Skerries".

Decouple place from card (proposal, needs your OK):

- Cards that are tied to a place keep it: the Lantern Night and Ice Fair markets, Kite Hill, Bridge works, Harbour morning, Storm harbour, Fog Point run, Skerries run, Frozen Skerries, Chinatown run, Snow lantern day, Hill errands.
- The generic cards (Sunny rounds, Quiet Sunday, Market rush, Fog morning, First snow) lose their baked `focus` and take **the start district and its ring**. A weather card then plays anywhere: a fog morning at Fog Point, a first snow in Chinatown.

### 3.3 The ring: the day's mail is local (the flow fix)

Each district lists its **ring**: itself plus the districts you can walk to. Adjacent by geometry:

| Start | Ring (as built) |
|---|---|
| Harbour | Harbour, Old Town, Island* |
| Old Town | Old Town, Harbour, Hill, cliffs* |
| Hill | Hill, Old Town, Chinatown |
| Cliffs* | cliffs, Old Town, Harbour |
| Island* | Island, Harbour |
| Fog Point | Fog Point only (the bus is the way out, so Old Town is not "on foot") |
| Skerries | Skerries only (likewise the ferry) |
| Chinatown | Chinatown, Hill |

(* only when the courier can reach it. First draft had Fog Point ring with Old Town and the Skerries ring with the Island, and the Island ring with the Skerries; bot days there were slow (bus legs on every parcel), so a ring now holds only what is on foot.)

In `planDay`:

- **Spots, senders and recipients draw from the ring** (not the whole map). Today's `isOpen` becomes `inRing`.
- **At most 1–2 far parcels** (outside the ring) a day, still marked `far`, tier-bonused and with a generous due time: the errand stays as flavour and as a reason to ride the bus, but it is no longer 45% of the day.
- Target: median pickup → door **under 120 m** (today 157–300 m) and under 30% cross-region.
- The "unreachable" and early-day limits compose with the ring (they are intersections).

### 3.4 A post point in every district

The overflow sender is Halla at the Harbour post office, so with a ring a Chinatown day must not wait on Halla. Each district names its **post NPC** in the registry (Halla for the Harbour; proposals: Marta for Chinatown, who already runs a post counter; Brynja for the Skerries; Olli for the Island; Maja for Fog Point; one townsperson each for the Hill, the cliffs and Old Town). `senderFor` falls back to the start district's post NPC, then to the ring's.

### 3.5 Start points

Each district gets `start: [x, y, z, yaw]` in `regions.json`. Where a transit stop exists it is the start (you step off the bus or ferry):

| District | Start | Notes |
|---|---|---|
| Harbour | (0, 1, 12) today's spawn | unchanged |
| Old Town | next to the bridge's north end | proposal |
| Hill | by the sauna path | proposal |
| Cliffs | foot of the lighthouse road | proposal |
| Island | the ferry stop (24, 0, 97) | exists |
| Fog Point | the bus stop (-39.6, 0, -272) | exists |
| Skerries | the ferry stop (0, 0, 133) | exists |
| Chinatown | the lower lift stop (135, 0, 9.6) | exists |

`spawnFor(i)` becomes `spawnFor(i, plan.start)`, so the respawn after a fall, a mid-run join and the guest's fallback all use it. Co-op couriers stand 1.5 m apart along x as now.

### 3.6 How the day opens

- Dawn briefing shows **"Dawn at Fog Point"** and the ring's districts; the map marks the start.
- On arrival a one-line toast with the district's rule, using hazards that already exist: Fog Point "cobbles and fog", Skerries "spray; the ferry is at the pier", Chinatown "cold: hot mail cools fast; the lift is free", Island "the ferry stop is behind you". (Reuses the bus-arrival toasts in `hud.ts`.)
- The bus stop at the start is also the way home to the ring's other districts, so a day can still end elsewhere.

### 3.7 Co-op, save and protocol

- The plan already travels to guests; `start` is one more field of it. The guest's baked `baseLevel.spawn` fallback (`net/guest.ts`) reads `plan.start` instead. **Protocol bump to 33 if the plan is binary-encoded** (I will check in step 5; the snapshot already carries positions, so nothing else changes).
- **No save change**: the start is derived from the card and the day (and the seed in free play). A saved day in progress keeps its plan.

## 4. Expanding the districts

Targets for a district that can carry a whole 5-minute day on its own (a ring is the district plus a neighbour, so the start district needs about half of it): **at least 8 townsfolk (24+ hand-off slots), 12 parcel spots, 2 two-person spots, a loop (a round trip without retracing), two ways between two points (stairs and a lift, a shortcut), and 1–2 happenings of its own.** Mantle (M31) gives us a cheap way to add shortcuts: 1 m planters, crates and low walls are now routes.

| District | Today | Target | Proposal |
|---|---|---|---|
| **Chinatown** | 6 people on one street | 10 people, a loop | Add a **middle-tier lane** with four houses (tea-house keeper, noodle cook, lantern maker, temple keeper) and a small temple court; a **covered footbridge** from the middle lane back to the lower street so the valley is a loop, not a line; low planters and a wall (Mantle shortcuts) between the terraces; a **market arcade** at the lower stop; two happenings: *lantern lane at dusk* and *dragon rehearsal* (a two-person parcel). |
| **Island** | 2 people, 4 spots | 6 people | A fishing hamlet by the ferry stop: a boatbuilder, a net-mender, a café, two cottages; a second beach for bottles. |
| **Lighthouse cliffs** | 2 people, 5 spots | 5 people | A clifftop hamlet reached with Mantle and the double jump; a weather station; a hand-off slot on a ledge. |
| **Hill** | 4 people, 6 spots | 6 people | A sled-run start hut and a chalet; a sled-down happening. |
| **Skerries** | 6 people, 115 m of islets | 8 people | A second ferry stop between the islets and a boardwalk loop; two cottages. |
| **Fog Point** | 6 people, one street | 8 people | A cobbled loop behind the net sheds; a pier happening. |

Each is JSON plus layout (`tools/layout.py`, the region file, `decor.py`) plus Blender kit for new buildings, plus NPC, dialogue, routine, quest and parcel content, and a map area: **big**. Sizing:

- **M32 (this plan):** the start mechanism, the ring, the post points, cards and UI, bots, and **content growth that reuses existing buildings** (the Island, cliffs and Hill NPCs and spots, Chinatown's four new people placed in its existing houses). No new meshes.
- **M33: Chinatown** (the new lane, footbridge, arcade, happenings, new meshes).
- **M34: Island, cliffs and Hill hamlets.**
- **M35: Skerries and Fog Point loops.**

Each of M33–M35 is its own session and review, per the repo's one-milestone rule.

## 5. Engineering steps (M32)

1. **Registry data:** `start`, `ring` and `post` per district in `regions.json`, with a load-time check that every district has them and every ring member exists; `level.ts` exposes `districtStart(id)`, `districtRing(id)`, `districtPost(id)`. Test the table above against the geometry (every start is on the ground, inside its district, with a walkable path to the post NPC).
2. **Sim:**
   - `PlanOptions.start`, `DayPlan.start`; `spawnFor(i, start)` and its callers (`createWorld`, `respawn`, `joinPlayer`).
   - `planDay`: ring-based `isOpen`, senders, spots and recipients; the far-parcel cap; the post fallback.
   - Measure the stream too (dawn mail is only 4–5 parcels), and put the stream's senders and recipients in the ring.
   - The 85% focus weight stays; the early-day limit and `unreachable` compose.
3. **Round:** `RoundDay.start`; cards with `focus: null` take the start's ring; `cardChoices` offers two different start districts, neither today's; day 1 Harbour and day 5 Festival rules; `outOfReach`.
4. **UI and render:** briefing, tomorrow dialog and card chips ("Dawn at ..."), map mark, arrival toast, music situation for the start's region at dawn (the streamer must load the region's meshes before the first frame: preload on `start`).
5. **Net:** the plan field; the guest fallback; mid-run join; protocol bump if needed; the e2e two-player start in a region.
6. **Bots and balance:**
   - Bot starts at the plan's start; model the bus (10 s plus walks to the stops) for cross-region legs.
   - 10 rounds × 5 couriers at A0, typical: overall win rate stays within 60–80%, and no courier moves more than 10 points from the current M31 numbers (Siri 90, Ronja 80, Kai 80, Wilma 70, Bruno 60) without a reason I can explain.
   - **A region start day scores within 10% of a town day** (so no start is a punishment).
7. **Content growth that reuses geometry** (section 4, M32 line): NPCs, dialogue, routines, parcels and spots in `npcs.json`, `dialogue.json`, `routines.json`, the region files.
8. **Tests and docs:** Vitest (start per day, the ring, the far cap, post fallback, cards offering different starts, the respawn at the start, the guest), an e2e that starts a day in each district, HELP, DESIGN item, CHANGELOG, `gen_help.py --check`, then deploy.

## 6. Risks

- **Too few people in a ring** → the same recipient again and again. The ring needs ≥ 8 townsfolk; a start with a thin ring (the Island, the cliffs) has the Harbour or Old Town in it. Step 7 adds people there first.
- **A start the courier cannot leave.** The Island needs the pier or the dash to reach *and* to leave; `outOfReach` already blocks the day then.
- **Streaming at the first frame.** Starting at Fog Point means the region's meshes must be loaded at dawn (the silhouette is not enough for a close start). Preload on the plan.
- **Spoiling the learning days.** Days 1–2 keep their rules; the first region start cannot come before day 3.
- **Ascension rules** that name districts (A11 cobbles on Old Town and Fog Point) need a pass.
- **Free play and the intro days** (`?intro=`) assume the Harbour; the intro paths stay Harbour-start.

## 7. Done when

- A round starts days 2–4 in three different districts, shown in the briefing and the tomorrow dialog, in solo and two-player co-op; a fall respawns at the day's start.
- On a region-start day, the median pickup → door is under 120 m and cross-region mail is under 30% (the table in 1.1, rerun, shows it); on a town day the far parcels are 1–2, not 45%.
- Bots: the ranges in step 6.
- Each outlying district has at least 6 townsfolk (Chinatown 10) after M32's content step; the M33–M35 targets are written down.
- All of it in HELP and the CHANGELOG; CI green; deployed.

## 8. Questions for review

1. **Who picks the start?** The two evening cards offer two different start districts (my recommendation), or a seeded tour fixed at the round's start, or the card's first focus only.
2. **Decouple place from card** for the five generic cards (section 3.2), so weather plays anywhere? (My recommendation: yes.)
3. **How local should mail be?** About 70% of mail in the ring and 1–2 far parcels a day (my recommendation), or keep more far mail as the errand flavour.
4. **Scope of the expansion in M32:** only reuse existing buildings (my recommendation, then M33 Chinatown), or start with Chinatown's new lane and meshes in this milestone.
5. **Free play:** rotate the start there too (my recommendation), or leave it in the Harbour.
