# Balance report

Made by `npm run balance` on 2026-12-09. The plan, the targets and what the bots can't measure: `docs/plans/balancing.md`.

The bots are stand-ins: they walk in time but steer by teleport, so treat differences between cells, not the absolute numbers, as the signal.

## Round wins

Rounds per cell: 10. Targets: typical A0 about 70%, strong A0 about 95%, strong A15 about 30%, couriers within ±10 points.

| Courier | typical A0 | typical A5 | typical A10 | typical A15 | strong A0 | strong A15 | weak A0 | weak A15 | relaxed (typical A0) |
|---|---|---|---|---|---|---|---|---|---|
| bruno | 100% | 70% | 80% | 0% | 100% | 0% | 10% | 0% | 100% |
| kai | 0% | 10% | 0% | 0% | 20% | 0% | 0% | 0% | 44% |
| ronja | 100% | 100% | 90% | 0% | 100% | 0% | 30% | 0% | 100% |
| siri | 50% | 10% | 0% | 0% | 100% | 0% | 0% | 0% | 100% |
| wilma | 80% | 70% | 50% | 0% | 60% | 0% | 70% | 0% | 100% |

**How rounds ended** (all cells): won 130, holiday 267, lost 2, stalled 1.

**Bot stalls** (left out of the win rates): 2.
- kai A0 typical seed 44595: Error: paced bot stalled: tick 11975, phase playing, scene {"npcId":"halla_post","stars":0,"line":1,"lineCount":3,"talk":{"convo":24,"about":255,"choice":-1}}
- wilma A15 strong seed 48514: Error: paced bot stalled: tick 11917, phase playing, scene {"npcId":"halla_post","stars":0,"line":1,"lineCount":3,"talk":{"convo":24,"about":255,"choice":-1}}

## Days (typical player, A0, all couriers)

| Day | Target met | Warmth / target | Deliveries | Coins earned | Coins spent | Goodwill change | Goodwill after | Left waiting | Broken | Most waiting | Idle s | Book pages |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 100% | 34.9 / 12 | 12.6 | 455 | 206 | -1 | 9 | 4.7 | 0 | 5.1 | 4 | 5.3 |
| 2 | 96% | 49.5 / 18 | 14 | 874 | 178 | -1.2 | 7.7 | 4.6 | 0 | 7 | 5 | 15.6 |
| 3 | 86% | 50.7 / 23 | 12.8 | 1025 | 201 | -1.9 | 5.5 | 4.9 | 0 | 7.1 | 6 | 19.1 |
| 4 | 85% | 55.2 / 28 | 13.3 | 1190 | 211 | -1.8 | 4.5 | 4.6 | 0 | 7.3 | 14 | 24.2 |
| 5 | 90% | 103.5 / 40.6 | 15.3 | 2126 | 0 | -1.6 | 3.9 | 5 | 0 | 7 | 4 | 27 |

## Days by level (typical player, all couriers): target met

| Level | Day 1 | Day 2 | Day 3 | Day 4 | Festival |
|---|---|---|---|---|---|
| A0 | 100% (50) | 96% (50) | 86% (50) | 85% (47) | 90% (41) |
| A5 | 100% (50) | 90% (50) | 76% (50) | 88% (34) | 100% (28) |
| A10 | 100% (50) | 90% (50) | 83% (48) | 84% (37) | 86% (29) |
| A15 | 100% (50) | 90% (50) | 100% (3) | – | – |

## Odds as played

- Black seals: on 8% of days; gold seals on 60%.
- Rerolls bought: 4.9 a round. Legendaries seen in the shop: 0.1 a round.

## Stamps

Each Stamp alone, on the same 8 days as a plain courier (days 2–4, a typical player). **Value** is the change in warmth plus half the change in coins, each as a share of a plain day; **per page** divides by its pages. Median per page (book Stamps without rule changes): **2%**. Target: none above about 2× the median, none near zero.

| Stamp | Courier | Rarity | Pages | Δ warmth/day | Δ coins/day | Value | Per page | Note |
|---|---|---|---|---|---|---|---|---|
| Round Robin | ronja | common | 1 | 6.9 | 1 | 17% | 17% | **strong** |
| Good Boy | wilma | common | 1 | 2.5 | 114 | 15% | 15% | **strong** |
| Deadlift | bruno | common | 1 | 2.5 | 70 | 13% | 13% | **strong** |
| Early Bird | ronja | common | 1 | 3.3 | 54 | 12% | 12% | **strong** |
| Whistle Stop | wilma | common | 1 | -1 | 184 | 12% | 12% | **strong** |
| Rounds | ronja | common | 1 | 0.3 | 131 | 11% | 11% | **strong** |
| Treat Pouch | wilma | uncommon | 2 | 3.6 | 141 | 19% | 10% | changes play: test by hand |
| Sheepdog Trials | wilma | rare | 3 | -1 | 395 | 28% | 9% | changes play: test by hand |
| Fine Print | ronja | common | 1 | 3.6 | 0 | 9% | 9% | **strong** |
| Strong Arms | ronja | common | 1 | 1.4 | 66 | 9% | 9% | **strong** |
| Special Delivery | ronja | rare | 3 | 0.3 | 259 | 22% | 7% | changes play: test by hand |
| Encore | ronja | rare | 3 | 3.8 | 137 | 20% | 7% | **strong** |
| Lucky Penny | ronja | common | 1 | 0 | 82 | 7% | 7% | **strong** |
| Momentum | ronja | uncommon | 2 | 2.3 | 89 | 13% | 6% | **strong** |
| Big Mail Bonus | bruno | uncommon | 2 | 0.1 | 125 | 12% | 6% | changes play: test by hand |
| High Dive | siri | common | 1 | 0.4 | 22 | 5% | 5% | changes play: test by hand |
| Grandfather's Watch | ronja | rare | 0 | 0 | 61 | 5% | 5% | Keepsake |
| Envelope Folding | ronja | uncommon | 2 | 2.1 | 55 | 10% | 5% | changes play: test by hand |
| Gossip | ronja | common | 1 | 0 | 60 | 5% | 5% | changes play: test by hand |
| Quick Sort | ronja | uncommon | 2 | 0.5 | 92 | 9% | 4% | changes play: test by hand |
| Doorstep Manner | ronja | common | 1 | 0 | 54 | 4% | 4% | **strong** |
| Green Thumb | ronja | rare | 3 | 0 | 158 | 13% | 4% |  |
| Night Owl | ronja | uncommon | 2 | 0 | 104 | 8% | 4% |  |
| Gold Standard | ronja | rare | 3 | 0.3 | 136 | 12% | 4% |  |
| Bulk Rate | ronja | uncommon | 2 | 0.3 | 87 | 8% | 4% |  |
| Quick Step | ronja | common | 1 | 1 | 10 | 3% | 3% |  |
| Warm Hands | bruno | common | 1 | 0.8 | 10 | 3% | 3% |  |
| Thermos Lining | ronja | common | 1 | 0.8 | 13 | 3% | 3% |  |
| Thick Soles | ronja | common | 1 | 0.6 | 15 | 3% | 3% |  |
| Signature Required | ronja | uncommon | 2 | 0.3 | 56 | 5% | 3% |  |
| Brass Bell | ronja | rare | 0 | 0 | 29 | 2% | 2% | Keepsake |
| Slipstream | siri | common | 1 | 0.4 | 5 | 2% | 2% |  |
| Featherfall | siri | common | 1 | 0.4 | 5 | 2% | 2% | changes play: test by hand |
| Kite String | siri | common | 1 | 0.4 | 5 | 2% | 2% |  |
| Herding | wilma | uncommon | 2 | 1.1 | 26 | 5% | 2% | changes play: test by hand |
| Chain Letter | ronja | legendary | 3 | 1.1 | 48 | 7% | 2% |  |
| Removals Van | bruno | rare | 3 | 1.9 | 16 | 7% | 2% |  |
| Bigger Book | ronja | uncommon | 2 | 0 | 54 | 4% | 2% |  |
| Postal Pigeon | ronja | uncommon | 2 | 0 | 54 | 4% | 2% |  |
| Overtime | ronja | legendary | 3 | 1.8 | 25 | 6% | 2% |  |
| Woolly Socks | wilma | common | 1 | 1.3 | -10 | 2% | 2% |  |
| Aino's Buns | ronja | rare | 3 | 1.3 | 33 | 6% | 2% |  |
| Adoption Day | wilma | common | 1 | -1 | 54 | 2% | 2% |  |
| Seal Ring | ronja | rare | 0 | 0.4 | 10 | 2% | 2% | Keepsake |
| Forklift | bruno | rare | 3 | 0.1 | 53 | 5% | 2% |  |
| Thermos Flask | ronja | rare | 0 | 0.4 | 8 | 2% | 2% | Keepsake |
| Pen Pal | ronja | rare | 3 | 0 | 54 | 4% | 1% | changes play: test by hand |
| Sweet Talk | ronja | rare | 3 | 0 | 54 | 4% | 1% | changes play: test by hand |
| Union Card | ronja | rare | 3 | 0 | 54 | 4% | 1% | changes play: test by hand |
| Beacon | ronja | rare | 3 | 0 | 54 | 4% | 1% | changes play: test by hand |
| Midas Post | ronja | legendary | 3 | 0 | 54 | 4% | 1% | changes play: test by hand |
| Taller Tower | bruno | uncommon | 2 | 0.8 | 8 | 3% | 1% |  |
| Sky Mail | siri | uncommon | 2 | 0 | 16 | 2% | 1% |  |
| Cloud Nine | siri | uncommon | 2 | 0.4 | 5 | 2% | 1% |  |
| Hot Potato | siri | uncommon | 2 | 0.4 | 5 | 2% | 1% | changes play: test by hand |
| Updraft | siri | uncommon | 2 | 0.4 | 5 | 2% | 1% | changes play: test by hand |
| Fastball | kai | common | 1 | 0.3 | 1 | 1% | 1% |  |
| Kennel | wilma | uncommon | 2 | -1 | 54 | 2% | 1% |  |
| Express Lane | siri | rare | 3 | 0.4 | 5 | 2% | 1% | changes play: test by hand |
| Tailspin | siri | rare | 3 | 0.4 | 5 | 2% | 1% | changes play: test by hand |
| Air Mail (for all) | ronja | legendary | 3 | 1 | -3 | 2% | 1% | changes play: test by hand |
| Clockwork | ronja | rare | 3 | 0.5 | 10 | 2% | 1% |  |
| Kind Words | wilma | rare | 3 | -1 | 54 | 2% | 1% |  |
| Iron Grip | bruno | common | 1 | 0.1 | 2 | 1% | 1% | **weak** |
| Sturdy Boots | bruno | common | 1 | 0.1 | 2 | 1% | 1% | changes play: test by hand |
| Shoulder Charge | bruno | common | 1 | 0.1 | 2 | 1% | 1% | changes play: test by hand |
| Express Bag | ronja | uncommon | 2 | 0.3 | 1 | 1% | 0% | **weak** |
| Registered Post | ronja | uncommon | 2 | 0.3 | 1 | 1% | 0% | **weak** |
| Steady | bruno | uncommon | 2 | 0.1 | 2 | 1% | 0% | changes play: test by hand |
| Pitch Perfect | kai | rare | 3 | 0 | 4 | 1% | 0% | **weak** |
| Bullseye | kai | uncommon | 2 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Long Ball | kai | uncommon | 2 | 0 | 0 | 0% | 0% | **weak** |
| Piggy Bank | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Quick Release | kai | common | 1 | 0 | 0 | 0% | 0% | **weak** |
| Sea Legs | ronja | rare | 3 | 0 | 0 | 0% | 0% | **weak** |
| Butterfingers Insurance | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | **weak** |
| Lucky Horseshoe | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Spring Heels | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | **weak** |
| Trick Shot | kai | uncommon | 2 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Wax On | ronja | rare | 3 | 0 | 0 | 0% | 0% | **weak** |
| Catcher's Mitt | kai | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Curveball | kai | uncommon | 2 | 0 | 0 | 0% | 0% | **weak** |
| Express Franking | ronja | rare | 3 | 0 | 0 | 0% | 0% | **weak** |
| Homing Mail | kai | rare | 3 | 0 | 0 | 0% | 0% | **weak** |
| Overarm | ronja | common | 1 | 0 | 0 | 0% | 0% | **weak** |
| Pocket Compass | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Postmaster's Cap | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Umbrella Glide | ronja | common | 0 | 0 | 0 | 0% | 0% | skill |
| Soft Hands | kai | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Tailwind | ronja | common | 1 | 0 | 0 | 0% | 0% | **weak** |
| Wishbone | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Kick-sled | ronja | common | 0 | 0.3 | -16 | -1% | -1% | skill |
| Pack Leader | wilma | uncommon | 2 | -1 | -3 | -3% | -1% | **weak** |
| Pigeonholes | ronja | common | 1 | -2.7 | -82 | -13% | -13% | **weak** |
| Old Satchel Strap | ronja | rare | 0 | -3.2 | -97 | -16% | -16% | Keepsake |
| Gale Dash | ronja | common | 0 | -7.6 | -192 | -35% | -35% | skill |
| Double Jump | ronja | common | 0 | -9 | -212 | -40% | -40% | skill |

Baselines (plain courier, same days): ronja 40 warmth, 620 coins; kai 28.3 warmth, 418 coins; wilma 44 warmth, 645 coins; bruno 36.5 warmth, 539 coins; siri 24.6 warmth, 322 coins.

