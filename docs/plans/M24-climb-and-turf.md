# M24 plan: Climb rewards and courier turf

12 Dec 2026. This builds the first steps from `docs/research/gameplay-enrichment.md`. The owner asked me to plan, recommend and build in the same go, so the choices below are my recommendations and are being built as written. Anything in the research left out here is listed under "Later".

## Why

- **Ascension.** Today almost every lasting reward stops at A8. From A9 to A15 the only "reward" is harder rules, and the post-stamp win bonus is the same flat +10 at every level.
- **Couriers.** Every day card plays the same for every courier. Nothing in a round says "this one is your place to shine".

## PR 1: Climb rewards (save v14)

### 1a. Post stamps that grow with the level
- The win bonus goes from a flat +10 to **+10 plus 2 a level**, so A9 pays +28.
- In `postStampsFor` (`sim/round.ts`), the bonus comes from `ascension.json` (`winPostStamps`, `winPostStampsPerLevel`), not code.
- The round end shows the split: "+12 for the score, +28 for the win at A9".

### 1b. Round badges
- `src/data/badges.json` holds about 10 small badges. Each is decided from the finished run by a named test in `sim/badges.ts`. The sim is pure and deterministic.
- Examples: No Breakages, Every Target Met, Clean Desk (no late mail), Good Neighbour (favours), Busy Bee (40+ deliveries), Full Purse (100+ coins left), Steady Goodwill (Goodwill never dropped), Packed Book.
- The round end shows the **best 3** a run earned, by rarity. They go into the Round log entry (`badges`, optional) and the Album's tally (`album.badges`: badge id → count).

### 1c. Courier milestones (A3, A6, A9, A12, A15)
- Each courier gets four milestone cosmetics plus a title:
  - A3: a coat;
  - A6: a hat (reusing a hat model in their colours: a `model` field on the cosmetic);
  - A9: a satchel;
  - A12: an umbrella;
  - A15: a title ("Master Postie" …) on their courier card and the round end.
- They live in `cosmetics.json` with `milestone: { courier, level }`. They can't be bought.
- **Ownership is derived** (`owns(save, id)`): the courier's opened level ≥ the milestone. So a player who already reached A9 gets their pieces at once, with no migration.
- **Title wardrobe:** a milestone piece shows as a locked tile, "Reach A6 with Bruno", until it is earned. Other couriers can wear it once earned, because outfits are per courier.
- **Round end:** "Milestone: Bruno's Workshop coat is in the wardrobe." **Courier select:** the next milestone ("Next: A6, Harbour hat").

### 1d. Stamp seals (Balatro stickers)
- Each Stamp in a **winning** book records the highest level it won at: `meta.stampSeals: Record<id, level>`.
- **Save v14.** The migration seeds this from the Round log's won rounds.
- **Album → Stamps:** each Stamp wears a wax seal: plain (A0), bronze (A3), silver (A6), gold (A10), aurora (A15). It shows "Won at A7" and the next tier ("Win at A10 for gold").
- **Round end:** "New seals: Tailwind → silver".

### Tests
- Unit:
  - the post-stamp formula;
  - each badge rule, plus determinism;
  - milestone ownership and its effect on buy and wear;
  - seal updates on a win only;
  - the v13→v14 migration from a Round log.
- e2e: a won round at A9 shows the split post stamps, badges, a milestone and new seals. The Album shows a seal. The title wardrobe shows a locked milestone tile.

## PR 2: Courier turf and the Lantern Market

### 2a. The turf framework
- Day cards get `turf?: string[]` and `tough?: string[]` (courier ids).
- **Briefing and Tomorrow dialog:** a badge, "Bruno's turf" or "Tough for Siri".
- **Turf bonus:** the run's courier is on turf, so tips are ×1.15 that day, and the shop's offer of tomorrow's two cards may show it.
- **Local tip** (the courier is tough):
  - one free Snack in the pocket at dawn (`tip` on the card: a Snack id);
  - a hint line in the briefing (`tipText`).
- **The choice:** where a turf or tough card is possible, one of tomorrow's two cards is one. A tough card pays its `reward` ×1.5 (Goodwill), so playing against type is worth it.
- **Co-op:** the turf bonus applies to the team when any player's courier matches, and tough tips go to each player (rounds are solo today; the field is ready).

### 2b. Lantern Market (Bruno's turf; tough for Siri)
- **The card:** `lantern_market`, in Harbour and Old Town at dusk. `turf: ["bruno"]`, `tough: ["siri"]`. Its local tip for Siri is a coffee Snack, plus "Run the stall roofs; drop-throw into the square".
- **Crowds:** `crowdScale` on the card. The sim adds the market crowd: extra walkers (×2.5) on the Harbour square and the Old Town alleys. They are solid, as now, so Bruno's barge and Ram, Wilma's Ring, the Sprinter's slide and Rush's Make Way all get through. Others push slowly.
- **Lantern strings:** `glideCeiling` zones (data: boxes over the alleys). Inside one, gliding is capped at 4 m above the ground and Soar is off, but jumps still work. The render draws strings of lanterns along each zone.
- **A dragon parade:** an event every 60 s. A line of walkers crosses the square, and the existing crowd push applies.
- **In the pool:** a hard card from day 2 on. Later it becomes a Festival at A3 (not in this PR).

> **As built (PR 2):** no gliding at all under a lantern string (the zones stand 6 m high), and Soar over the roofs still flies: running the roofs is how a tough Siri gets through. The dragon parade is a line of walkers on a back-and-forth path, not a timed event. The balance-bot cell per courier is left for later. Fog on the cliffs is also tough for Ronja, so every courier has a tough card.

### Tests
- Unit:
  - `turf`/`tough` resolution;
  - the tip multiplier;
  - the Snack granted at dawn;
  - tomorrow's offer including a turf or tough card;
  - market crowd counts and determinism;
  - the glide ceiling.
- Balance bot: a Lantern Market cell per courier, recorded in the report only (Bruno should do best).
- e2e: the briefing shows the turf badge; a Lantern Market day loads with lantern strings and more walkers; Siri's glide is capped under a string.

## PR 3: Kite Hill (T3) and the turf report

Built straight after PR 2 (the owner: "go next").
- **The card:** `kite_hill`, a hard gale card on the Hill and the Cliffs, event `kites`. Turf for Kai and Siri; tough for Ronja and Wilma (coffee, and "throw with the wind at your back, glide up where the leaves spin").
- **Stronger gale:** the kite festival's wind is ×1.5 (`kites.json` `windMul`). It already pushes walkers, gliders and parcels in flight, so throws downwind carry further and upwind walking is slow.
- **Letters blow away:** small parcels in flight feel the wind ×1.6 (`lightWind`).
- **Updrafts:** six columns of rising air on the Hill and the Cliffs lift **any** glider (5 m/s; a Wind Rider's gust stays stronger). Leaves spin up each column so they can be seen.
- **Kites:** nine kites on strings sway over the two districts (render only).
- **Turf report:** `tests/balance/turf.bal.ts` plays each marked card with each courier on day 2 and writes `docs/balance/turf.txt` (warmth as a % of target). The bot walks its deliveries, so it under-rates Kai and Siri: read a courier across cards.

## PR 4: The Ice Fair (T4)

Built next (the owner: "go next").
- **The card:** `ice_fair`, a hard snow card on the Harbour and Old Town, event `ice_fair`. Turf for Ronja and Bruno; tough for Wilma (coffee, and "keep heavy parcels off the thin ice, let the pack take the bridges").
- **Skaters:** 14 skaters circle four rings on the frozen canal (`icefair.json`). They are solid like any passer-by. The crowd code now takes a crowd day (`'market' | 'ice'`), not a market flag, so each day brings its own walkers (`crowdLive`).
- **Thin ice:** four dark patches on the canal. Anyone carrying a heavy parcel there moves at ×0.6 and has grip 0.2 (the snow's ice is 0.35). Empty hands cross as usual.
- **Fog on the cliffs** is no longer tough for Ronja: she gets no cliff mail there, so it played easy (the PR 3 turf report). Kite Hill stays her tough card.
- Left for later: sauna steam that warms hot parcels, and the Midwinter Festival at A10.

## Later (not in M24)
- Commissions board, Ascension festivals (the Lantern Festival at A3), courier story letters, town trophies.
- The region registry, then the Skerries and Fell Valley.
- A balance-bot upgrade for Kai and Siri.
- Postmarks.
