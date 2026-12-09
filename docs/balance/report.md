# Balance report

Made by `npm run balance` on 2026-12-09. The plan, the targets and what the bots can't measure: `docs/plans/balancing.md`.

The bots are stand-ins: they walk in time but steer by teleport, so treat differences between cells, not the absolute numbers, as the signal.

## Round wins

Rounds per cell: 20. Targets: typical A0 about 70%, strong A0 about 95%, strong A15 about 30%, couriers within ±10 points.

| Courier | typical A0 | typical A5 | typical A10 | typical A15 | strong A0 | strong A15 | weak A0 | weak A15 | relaxed (typical A0) |
|---|---|---|---|---|---|---|---|---|---|
| bruno | 80% | 60% | 40% | 25% | 100% | 85% | 15% | 0% | 100% |
| kai | 0% | 0% | 0% | 0% | 15% | 0% | 0% | 0% | 45% |
| ronja | 95% | 55% | 55% | 15% | 100% | 95% | 0% | 0% | 100% |
| siri | 10% | 5% | 0% | 0% | 95% | 25% | 0% | 0% | 90% |
| wilma | 25% | 10% | 5% | 0% | 15% | 5% | 10% | 0% | 80% |

**How rounds ended** (all cells): won 208, holiday 580, lost 12.

## Days (typical player, A0, all couriers)

| Day | Target met | Warmth / target | Deliveries | Coins earned | Coins spent | Goodwill change | Goodwill after | Late mail left again | Broken | Most waiting | Idle s | Book pages / slots (before the shop) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 100% | 36.4 / 16 | 13.3 | 57 | 29 | 1 | 11 | 0 | 0 | 5.1 | 3 | 5.6 / 7.8 |
| 2 | 34% | 40.5 / 44 | 13.1 | 98 | 72 | -2.3 | 8.7 | 0.6 | 0 | 7 | 11 | 13 / 10 |
| 3 | 35% | 44.5 / 48 | 12.5 | 135 | 102 | -2.7 | 5.9 | 1.1 | 0 | 7 | 20 | 17 / 13.1 |
| 4 | 45% | 52.9 / 56 | 13.9 | 180 | 109 | -2.4 | 4.6 | 1.2 | 0 | 7.2 | 19 | 21.6 / 17.1 |
| 5 | 77% | 115.1 / 63.9 | 18.1 | 342 | 0 | -0.7 | 7.1 | 0.8 | 0 | 7 | 8 | 27.1 / 23.8 |

## Days by level (typical player, all couriers): target met

| Level | Day 1 | Day 2 | Day 3 | Day 4 | Festival |
|---|---|---|---|---|---|
| A0 | 100% (100) | 34% (100) | 35% (100) | 45% (92) | 77% (57) |
| A5 | 100% (100) | 20% (100) | 26% (100) | 33% (78) | 93% (30) |
| A10 | 98% (100) | 16% (100) | 18% (100) | 24% (66) | 80% (25) |
| A15 | 98% (100) | 13% (100) | 12% (83) | 24% (33) | 77% (13) |

## Odds as played

- Black seals: on 18% of days; gold seals on 65%.
- Rerolls bought: 1.7 a round. Legendaries seen in the shop: 0.1 a round.

## Stamps

Each Stamp alone, on the same 16 days as a plain courier (days 2–4, a typical player). **Value** is the change in warmth plus half the change in coins, each as a share of a plain day; **per page** divides by its pages. Median per page (book Stamps without rule changes that the bot can measure): **2%**. Target: none above about 2× the median, none near zero.

| Stamp | Courier | Rarity | Pages | Δ warmth/day | Δ coins/day | Value | Per page | Note |
|---|---|---|---|---|---|---|---|---|
| Lucky Penny | ronja | common | 1 | 0 | 13 | 18% | 18% | **strong** |
| Whistle Stop | wilma | common | 1 | 0 | 7 | 10% | 10% | **strong** |
| Quick Step | ronja | common | 1 | 1.9 | 2 | 9% | 9% | **strong** |
| Strong Arms | ronja | common | 1 | 1.6 | 3 | 9% | 9% | **strong** |
| Round Robin | ronja | uncommon | 2 | 5.6 | 0 | 17% | 8% | **strong** |
| Treat Pouch | wilma | uncommon | 2 | 4.4 | 4 | 17% | 8% | changes play: test by hand |
| Fine Print | ronja | common | 1 | 2.7 | 0 | 8% | 8% | **strong** |
| Early Bird | ronja | common | 1 | 2.4 | 0 | 7% | 7% | **strong** |
| Rounds | ronja | common | 1 | 0.2 | 5 | 7% | 7% | **strong** |
| Thick Soles | ronja | common | 1 | 1.3 | 2 | 7% | 7% | **strong** |
| Sheepdog Trials | wilma | rare | 3 | 0 | 13 | 19% | 6% | changes play: test by hand |
| Big Mail Bonus | bruno | uncommon | 2 | 0 | 8 | 13% | 6% | changes play: test by hand |
| Quick Sort | ronja | uncommon | 2 | 0.5 | 7 | 12% | 6% | changes play: test by hand |
| Good Boy | wilma | common | 1 | 1.5 | 1 | 6% | 6% | **strong** |
| Woolly Socks | wilma | common | 1 | 1.6 | 1 | 5% | 5% | **strong** |
| Deadlift | bruno | common | 1 | 0.4 | 3 | 5% | 5% | **strong** |
| Kick-sled | ronja | common | 0 | 0.8 | 2 | 5% | 5% | skill |
| Special Delivery | ronja | rare | 3 | 0 | 10 | 14% | 5% | changes play: test by hand |
| Encore | ronja | rare | 3 | 1.9 | 3 | 10% | 3% |  |
| Grandfather's Watch | ronja | rare | 0 | 0 | 2 | 3% | 3% | Keepsake |
| Seal Ring | ronja | rare | 0 | 0.5 | 1 | 3% | 3% | Keepsake |
| Air Mail (for all) | ronja | legendary | 3 | 1.6 | 2 | 8% | 3% | changes play: test by hand |
| Herding | wilma | uncommon | 2 | 1.6 | 1 | 5% | 3% | changes play: test by hand |
| Removals Van | bruno | rare | 3 | 2.1 | 0 | 6% | 2% |  |
| Green Thumb | ronja | rare | 3 | 0 | 4 | 6% | 2% |  |
| Night Owl | ronja | uncommon | 2 | 0 | 3 | 4% | 2% |  |
| Momentum | ronja | uncommon | 2 | 0.5 | 2 | 4% | 2% |  |
| Thermos Lining | ronja | common | 1 | 0.4 | 0 | 2% | 2% |  |
| Aino's Buns | ronja | rare | 3 | 1.1 | 2 | 5% | 2% |  |
| Warm Hands | bruno | common | 1 | 0.4 | 0 | 2% | 2% |  |
| Envelope Folding | ronja | uncommon | 2 | 1 | 0 | 3% | 2% | changes play: test by hand |
| Brass Bell | ronja | rare | 0 | -0.1 | 1 | 2% | 2% | Keepsake |
| Thermos Flask | ronja | rare | 0 | 0.4 | 0 | 2% | 2% | Keepsake |
| Gold Standard | ronja | rare | 3 | 0 | 3 | 5% | 2% |  |
| Forklift | bruno | rare | 3 | 0 | 3 | 4% | 1% |  |
| Taller Tower | bruno | uncommon | 2 | 0.1 | 1 | 2% | 1% |  |
| Overtime | ronja | legendary | 3 | 0.6 | 1 | 2% | 1% |  |
| Bulk Rate | ronja | uncommon | 2 | 0 | 1 | 2% | 1% |  |
| Clockwork | ronja | rare | 3 | 0.3 | 0 | 1% | 0% | **weak** |
| Express Bag | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Adoption Day | wilma | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Bullseye | kai | uncommon | 2 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Doorstep Manner | ronja | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Iron Grip | bruno | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Long Ball | kai | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Pack Leader | wilma | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Piggy Bank | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Quick Release | kai | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Sea Legs | ronja | rare | 3 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Signature Required | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Sturdy Boots | bruno | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Bigger Book | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Butterfingers Insurance | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Cloud Nine | siri | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Express Lane | siri | rare | 3 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Gossip | ronja | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| High Dive | siri | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Kennel | wilma | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Lucky Horseshoe | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Pen Pal | ronja | rare | 3 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Pitch Perfect | kai | rare | 3 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Sky Mail | siri | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Spring Heels | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Sweet Talk | ronja | rare | 3 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Trick Shot | kai | uncommon | 2 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Wax On | ronja | rare | 3 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Catcher's Mitt | kai | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Curveball | kai | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Express Franking | ronja | rare | 3 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Homing Mail | kai | rare | 3 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Kind Words | wilma | rare | 3 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Overarm | ronja | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Postal Pigeon | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Pocket Compass | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Slipstream | siri | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Steady | bruno | uncommon | 2 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Tailspin | siri | rare | 3 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Union Card | ronja | rare | 3 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Beacon | ronja | rare | 3 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Featherfall | siri | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Hot Potato | siri | uncommon | 2 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Kite String | siri | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Midas Post | ronja | legendary | 3 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Postmaster's Cap | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Registered Post | ronja | uncommon | 2 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Shoulder Charge | bruno | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Umbrella Glide | ronja | common | 0 | 0 | 0 | 0% | 0% | skill |
| Soft Hands | kai | common | 1 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Tailwind | ronja | common | 1 | 0 | 0 | 0% | 0% | bot can't measure: test by hand |
| Updraft | siri | uncommon | 2 | 0 | 0 | 0% | 0% | changes play: test by hand |
| Wishbone | ronja | rare | 0 | 0 | 0 | 0% | 0% | Keepsake |
| Chain Letter | ronja | legendary | 3 | 0.1 | 0 | 0% | 0% | **weak** |
| Fastball | kai | common | 1 | 0 | -1 | -2% | -2% | **weak** |
| Pigeonholes | ronja | common | 1 | -0.4 | -3 | -5% | -5% | **weak** |
| Old Satchel Strap | ronja | rare | 0 | -0.4 | -3 | -5% | -5% | Keepsake |
| Gale Dash | ronja | common | 0 | -3.6 | -4 | -17% | -17% | skill |
| Double Jump | ronja | common | 0 | -4.9 | -7 | -25% | -25% | skill |

Baselines (plain courier, same days): ronja 32.8 warmth, 35 coins; kai 25.8 warmth, 29 coins; wilma 39.9 warmth, 35 coins; bruno 32.9 warmth, 33 coins; siri 23.2 warmth, 23 coins.

