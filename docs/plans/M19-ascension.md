# M19 Ascension and unlocks

The fourth roguelite milestone (`runs-and-couriers.md` sections 2.4, 4, 5b and 9). It gives the couriers a ladder to climb (A0–A15) and gives runs reasons to differ: locked rares to unlock, sets and hidden combos to find, Keepsakes, legendaries and borrowed Stamps.

**Reviewed (2026-12-09).** Numbers are first guesses for the balancing pass that follows.

**Agreed at review:**
- Split into M19a and M19b.
- Lock most rares; finishing rounds opens them.
- A1–A15 as listed; they can be revised in balancing.
- Stamp+ upgrades are in (M19b).
- **New from review:** the Stamp book's fixed slots become page costs (section 6b), and the day clock stops while a dialogue is open (section 6c).

It is too big for one milestone, so it is split like M17:
- **M19a:** the ladder and the unlocks.
- **M19b:** black seals, Keepsakes, legendaries, borrowed badges and the last events.

Each part gets its own PR, tests and deploy.

Like M18, everything new in the sim is plain data and pure rules, seeded from the run. Ascension rules are numbers in a data file (`src/data/ascension.json`), not code paths scattered around.

---

# M19a: the ladder and the unlocks

## 1. Ascension A0–A15, per courier

- **Choosing a level:** the new-run screen gets an ascension picker (‹ A3 ›) under the courier cards. You can play any level from A0 up to the highest you have opened with that courier.
  - It lists the rules in force at that level, newest first.
- **Opening the next level:** winning a round at your highest level opens the next one, up to A15.
  - Wins at lower levels still count toward the record and the town, but don't open a level.
  - Today any win raises `meta.couriers[c].ascension`. That field becomes "highest level opened", and the rule above replaces the current one.
- **Relaxed mode** opens levels the same way, by reaching the score threshold (as now).
- **Rules stack:** each level adds one rule and keeps all the ones below it.

| Level | Rule (first guess) | Built on |
|---|---|---|
| A1 | Day targets +10% | `DAY_CURVE.target` |
| A2 | Shop prices +10% | `PRICES` |
| A3 | Parcel tiers one step harder (tier weights shift right) | `tierWeights` |
| A4 | Goodwill starts at 8 (not 10) | `ROUND.goodwill` |
| A5 | Due times 20% shorter, and a few more parcels are due | `dueShare`, `due` |
| A6 | Hot and cold parcels drift 25% faster | temperature drift |
| A7 | A harder Festival joins the pool: **Lighthouse Night** (new, see below) | `festivalDefs` |
| A8 | The shop shows 2 Stamps, not 3 | `shopStock` |
| A9 | Day 1 is no longer gentle; tomorrow's two cards come from the harder cards | `daycards.json` gains `hard: true` |
| A10 | No dawn pick | `newRun` |
| A11 | Tier 2+ parcels get one more trait stamped on | the tier traits |
| A12 | Alive parcels wriggle free twice as often | the escape timer |
| A13 | A missed target costs 4 Goodwill (not 3) | `ROUND.missCost` |
| A14 | Mail left waiting at sunset costs double | `leftoverCost` |
| A15 | Festival targets +20% | `FestivalDef.target` |

- **Lighthouse Night (new Festival, A7+):** the Lighthouse cliffs at dusk. Lamp oil (heavy, fragile), a lens case (fragile) and supper for the keeper (hot), all up the cliff path before dark.
  - It is content in `daycards.json` and `parcels.json`, with two new parcel models.
  - Its target is higher than the Wedding's.
- **Scoring:** the round score is multiplied by `1 + 0.05 × level`, so a hard run shows as one.

## 2. Rare Stamps to unlock

Today every rare Stamp is in the pool from the first run. M19a locks most of them, so that finishing rounds opens new things.
- **Open from the start:** 3 common rares (Wax On, Franking, Sea Legs), and each courier's first rare.
- **Common rares:** every finished round, won or lost, opens the next locked common rare. There are 6 of them, in a fixed order.
- **Courier rares:** a win with a courier opens their next locked rare (Kai: Homing Mail, then Pitch Perfect).
- **The challenge parcel:** done right, it offers its pick of the courier's Stamps as now. If that courier still has a locked rare, the offer includes it, and taking it opens it for good (the "early unlock" from the design).
- **The round end** shows what opened: "New in the shop: Homing Mail".
- **Storage:** `meta.stampsUnlocked` already exists (heart Stamps use it). The rares join it. `roundPool` filters on a new `locked: true` field in `stamps.json`.

## 3. Courier sets (mastery)

Own 3 of a courier's own Stamps and their **mastery** switches on. It shows like today's tag sets, in the courier's colour.

| Courier | Mastery | Effect (first guess) |
|---|---|---|
| Ronja | Postmistress | satchel deliveries count as chain links; First-class on every 2nd link |
| Kai | Golden Arm | Air Mail reach ×1.5; a throw that misses its recipient lands at their feet (no damage) |
| Wilma | Top Dog | pets sent off run 50% faster; +1 Warmth per pet errand |
| Bruno | Immovable | the stack never scatters; +1 stack slot |
| Siri | Cloud Walker | one more air jump; every drop-off counts as High Dive (+1 star) |

**Built on:** `synergies` gains `courier` (counts that courier's Stamps) besides `tag`.

## 4. Tag sets, tier 2

Five of a tag gives a second, stronger bonus on top of the 3-of bonus.
- **Movement (Jet Stream):** walk +10%, dash cooldown −25%.
- **Carry (Pack Mule):** heavy parcels no slower, one more breakage ignored.
- **Social (Toast of the Town):** tips +25%, chats give double friendship.
- **Temperature (Thermos):** hot and cold parcels drift half as fast.
- **Throw (Sharpshooter):** catch reach +30%, the throw charges 30% faster.

These are data only: `synergies` gains `count` (default 3).

## 5. Hidden combos

Pairs of Stamps that together switch on a bonus. Nothing tells you about them until you own both. Then a toast: "Combo found: **Slipstream**".
- A found combo is recorded for good in `meta.combos`. The album shows it in M20.
- Until then, the shop marks a Stamp that would complete a combo you have found before (🔗).
- **About 10 to start.** A few examples:
  - Tailwind + Quick Step → **Slipstream**: dashing in a glide refills the glide.
  - Postal Pigeon + Franking → **Pigeon Post**: thrown parcels home in a little, for anyone.
  - Warm Hands + Aino's Buns → **Bakery Run**: hot parcels from Aino arrive at full heat.
  - Good Boy + Iron Grip → **Tug of War**: the goat pulls two-person parcels at full speed.
- The full list goes in `stamps.json` as `combos: [{ id, name, needs: [a, b], effects, blurb }]`. It is pure data, applied in `perksFor` like the synergies.

## 6b. Book pages (replaces the fixed 8 slots)

Asked at review: instead of "8 Stamps of any kind", each Stamp costs pages to keep in the book, and the book grows during the round.
- **Page costs:** common 1, uncommon 2, rare 3; legendary 4 (M19b). A Stamp+ costs one page more than its Stamp.
  - Signatures, skills and Keepsakes cost nothing.
- **The book starts with 6 pages.**
- **It grows two ways:**
  - **Bookbinding (a shop skill):** +2 pages. One a visit. 60 coins, then 30 more each time.
  - **Deliveries:** every 6 deliveries in the round add a page. The HUD shows the next page filling.
  - The existing `slots` perk (Stamps that add room) adds pages.
- **Over the limit:** as now. An in-day pick may go over, and the shop asks you to take Stamps out (free) before the next day.
- **The run option** "8 slots / Unlimited" becomes "Book pages / Unlimited".
- **The book shows** "7 of 9 pages", and each Stamp shows its cost as page pips (▮▮).
- **Save:** the run gains `pages` (pages earned so far) and `delivered` (deliveries this round).

## 6c. The clock stops in a dialogue

Asked at review: while a chat or a hand-over dialogue is open, the day doesn't run.
- **In solo,** while the courier is in a dialogue, the world doesn't step:
  - the clock, due times, the chain timer, temperature drift, mail arrivals, happenings and townsfolk all wait;
  - the dialogue itself still advances with Interact.
- **In co-op,** the clock runs as now. Pausing a shared world for one player's chat would stop everyone's day.

## 6. Flow and UI (M19a)

- **New run:** the ascension picker and the rules in force. The courier card shows the highest level opened.
- **Title:** each courier's best line shows their highest level (as now, read the new way).
- **Briefing and shop:** "A5" next to the courier name; a tooltip lists the rules.
- **Round end:** levels opened, Stamps opened, and combos found this round.
- **Stamp book:** masteries and tier-2 sets show under the book; found combos show with 🔗.

## 7. Save v9 (M19a)

- `meta.combos: string[]` (found combos).
- The run gains `pages` and `delivered` (section 6b). Old runs get 6 + the slots they had over 6, so nobody's book shrinks.
- `meta.couriers[c].ascension` keeps its name but means "highest level opened". Old saves keep their value: wins so far counted as levels.
- `meta.stampsUnlocked` gains the rares that were open before (none were locked), so nobody loses what they had.
  - The migration from v8 adds all rares for any save with a finished round.
  - Only new saves start with rares locked.
- The run already has `ascension`; it is now set from the picker.

## 8. Tests (M19a)

- **Vitest:**
  - each ascension rule changes what it should, and stacks;
  - only a win at the top level opens the next one;
  - rare unlocks after a round and after a win;
  - the challenge's early unlock;
  - the `locked` filter;
  - each mastery and tier-2 set switches on at the right count;
  - combos switch on with both Stamps and are recorded once;
  - page costs, Bookbinding, pages from deliveries, and over-the-limit removal;
  - the clock stops in a solo dialogue and runs in co-op;
  - the v8 → v9 migration.
- **Playwright:** the picker starts an A2 run and the briefing shows A2; a round end lists what opened.

---

# M19b: Keepsakes, legendaries and the last events

## 9. Black-seal parcels

- **When:** about one a round from day 3. The chance rises with ascension (A0: 40%; A5+: always one; A12+: one on day 3 and one on day 4).
- **What:**
  - three traits;
  - a recipient in a different district from the day's focus;
  - due 40 s after it arrives;
  - the recipient keeps walking their rounds (their routine runs at double speed until it's delivered).
- **Optional:** left waiting, it costs nothing.
- **Reward (2+ stars):** pick one of two **Keepsakes**.
- **Look:** like the gold seal but black with a silver ring; it shows on the map.

## 10. Keepsakes

Run-long relics. They take no book slot and can't be sold or removed. They show as a shelf in the briefing and the shop. Ten to start:

| Keepsake | Effect |
|---|---|
| Lucky Horseshoe | the first breakage each day does no harm |
| Grandfather's Watch | golden hour is 30 s longer |
| Pocket Compass | every waiting parcel shows on the map |
| Brass Bell | the chain waits 2 s longer |
| Piggy Bank | +10 coins at each dawn |
| Wishbone | the first reroll in each shop is free |
| Seal Ring | gold and black seals are due 30 s later |
| Old Satchel Strap | satchel +1 (does nothing for Siri, so she is never offered it) |
| Thermos Flask | the parcel in hand doesn't drift |
| Postmaster's Cap | +2 Goodwill at the start of the Festival |

**Built on:** stamps with `keepsake: true`, kept in `run.keepsakes`. They are applied through `roundPerks` like the signature, and filtered with `usable`.

## 11. Legendaries

A fourth rarity, **legendary**, that changes a rule. They open at **A5** with any courier, then can turn up (about 1 in 15) in gold-seal and black-seal offers and in the A8+ shop.

| Legendary | Effect |
|---|---|
| Air Mail (for all) | Kai's signature for any courier |
| Chain Letter | each link of a chain makes parcels 10% lighter (up to 50%) |
| Midas Post | every 40 coins of tips in a day also pays 1 Goodwill |
| Overtime | sunset waits while your chain lasts (up to 30 s) |

## 12. Borrowed badges

Two rare Stamps that open at **A8** with any courier:
- **Pen Pal:** the shop also offers Stamps of one other courier, chosen by the run's seed.
- **Union Card:** the shop offers every courier's Stamps.

**Which Stamps can be borrowed:** only those that work without their courier's signature. Each courier Stamp gets `portable: true` or not. Pitch Perfect needs Air Mail, so it isn't portable, unless you own Air Mail (for all).

## 13. The last events between days

They join the pool from M17b:
- **The old postmaster's ghost:** give 2 Goodwill for a Keepsake (of two), or leave politely.
- **Veikko's workbench:** upgrade a Stamp for free, or pay 40 to upgrade two.
  - **Stamp+:** an upgraded Stamp's effects are 50% stronger. It is stored as `id+` in the book, shown with a ✚, and counts as one Stamp.
- **A chain letter:** promise a 3-link chain tomorrow. Keep it and you pick a rare Stamp at sunset; break it and nothing happens.

## 14. Save v10 (M19b)

- The run gains `keepsakes: string[]` and `promise?: 'chain3'`.
- Book entries may end in `+`.
- The migration adds empty Keepsakes.

## 15. Tests (M19b)

- **Vitest:**
  - black-seal odds by ascension;
  - its due time and wandering recipient;
  - the Keepsake offer;
  - each Keepsake's effect;
  - legendaries (Air Mail for all on Ronja, Overtime, Midas Post);
  - borrowed badges only offer portable Stamps;
  - Stamp+ effects;
  - the three events;
  - the v9 → v10 migration.
- **Playwright:** a black seal delivered, the Keepsake pick, and the Keepsake on the shelf.

---

## Not in M19

- **The album screen:** M20. M19 records combos, so nothing is lost before then.
- **Rare parcels the design lists but no milestone took:** the chain-lock parcel (Stamp+ at ×2.0) and the mystery parcel (clues from townsfolk). They could follow M20.
- **Happenings the design lists but no milestone took:** parade, lost tourist, stampede and photo op. They could follow M20.
- **Hilda's letter:** it needs favours (quests reworked for rounds), which is M20 work.
- **Kai's Ricochet and Juggler, Siri's Rooftop Route:** they need level work.
- **Balancing:** after M19 (the user's plan). The ascension numbers above are placeholders for it.

## Questions for review (answered above)

1. **Split** into M19a (ladder, unlocks, sets, combos) and M19b (black seals, Keepsakes, legendaries, badges, events)? (Proposed: yes.)
2. **Locking rares:** lock most rares on new saves, as above? Or keep everything open and unlock only courier rares, or nothing?
3. **Ascension rules:** is the A1–A15 list the right kind of difficulty? Any you'd drop? A5 replaces the design's "recipients wander", which black seals use instead.
4. **Score multiplier** for ascension (+5% per level): yes or no?
5. **Stamp+ upgrades** (Veikko's workbench): in M19b, or leave them out with the chain-lock parcel?

---

## As built (M19a)

Built as planned, with these differences:

- **A11** is "parcels take 50% more damage", not "an extra trait on each parcel". Parcels have no per-instance traits, so an extra trait would have meant a new parcel field and new rules in many places. The damage multiplier keeps the level's intent (more care needed) with one line in the sim.
- **Rares open from the start:** Sled Season, Sweet Talk, Wax On, and each courier's first rare. The plan said Wax On, Franking and Sea Legs. Franking and Sea Legs are now the first two common unlocks, so a new save gets them after one or two rounds.
- **Wax On's heart gate is gone.** The lock list covers it, and `roundPool` checks `isLocked` instead of hearts.
- **Unlocks reach a round** as `stamp:` ids in the profile's unlocks, as heart Stamps already did. Nothing new crosses the network.
- **Combos are recorded at the round end**, from the final book, not the moment they are found. The HUD still toasts when one is found in play.
- **Bookbinding** shows only with the page limit on (the "Book pages" option). With "Unlimited", there are no pages to bind.
- **Selling a Stamp** at an event pays the base price; the A2 price rise applies to buying only.
- **A3's tier shift:** each tier's weight moves up one tier, and the top tier keeps its own as well, so the total weight stays the same.
- **A5** also adds 0.1 to the day's share of parcels that are due, capped at 0.9.
- **Lighthouse Night** uses only its six parcels, ignoring their usual weights and gates. It has no two-person parcels.

## As built (M19b)

Built as planned, with these differences:

- **Keepsakes live in `run.stamps`**, not a new `run.keepsakes` list. They are Stamp defs with `keepsake: true`: they take 0 pages and are left out of the book list, removal, trades and sales. The UI shows them on a "Keepsakes" shelf. This needed no new run field and no new network field.
- **Borrowed Stamps use a `needs` field**, not `portable`. `needs` names the perk a Stamp can't work without (`airMail`, `petSend`, `stack`, `duoSolo`, `airDrop`, `canAirJump`, `canDash`), and `usable` checks it. Stamps without `needs` can be borrowed. Air Mail (for all) gives the `airMail` perk, so Kai's throwing Stamps become usable.
- **The black-seal recipient doesn't wander faster.** Their routine runs as usual. Instead, the seal goes to someone outside the day's focus districts.
- **Black-seal odds:** below A5, a 40% chance of one, on day 3 or day 4. From A5, one; from A12, one on each of days 3 and 4. The numbers are in `surprises.json`.
- **The chain letter's reward** is a pick of three rare Stamps at the next dawn, not at sunset. A pick at sunset would have needed a second results screen.
- **Stamp+** (`id+`) costs one more page than its base Stamp. Its multipliers grow by 50% of their bonus (×1.2 becomes ×1.3), its additions by 50%, and its flags stay the same. Each Stamp can be upgraded once, and combos and sets count it as its base Stamp. Upgraded Stamps and legendaries can't be traded at the market.
- **Legendaries** cost 3 pages. They show up in gold-seal offers at 1 in 15 and in the A8+ shop. They also appear in black-seal offers, but those offer only Keepsakes, so in practice gold seals and the shop are where they appear.
- **The v10 migration** opens the legendaries and badges for any courier already at A5 or A8, keeps `id+` entries in the book, and makes sure the promise and the shop's Wishbone flag are valid.
