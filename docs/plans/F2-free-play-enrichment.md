# F2: Free play enrichment (plan, for review)

Status: **built 2026-12-14** (see `CHANGELOG.md`; the book later became eight equipped Stamps from a collection, not pages). Follows `F1-free-play-and-co-op.md`; it settles F1's question 1 (free play stays, as its own mode) and part of question 5 (progress counts for restoration).

## 1. What you asked for, and where it lands

| # | Ask | Today | Plan |
|---|---|---|---|
| 1 | Keep rank / story region unlocks | Works | No change. |
| 2 | Keep a Stamp choice every 3rd delivery | Works (one-day drafts, `openDraftRound`) | Keep the cadence; the pick now goes into the **free-play book** (section 3). |
| 3 | Tips earned at once and spendable at once | Free-play purse already counts coins live | Verify every shop and the end-of-day shop read the live purse; no "banked at sunset" step. |
| 4 | Dialogs, shops and Stamp choices stop the clock | `dialoguePause` / `onBreak` only act when `plan.round` exists | Drop the `plan.round` condition for solo free play; co-op keeps its "everyone is held" rule. |
| 5 | Shop purchases apply at once | Pets are "bring tomorrow"; gear applies on the next day | Gear, pets and cosmetics apply to the live courier the moment they are bought. |
| 6 | Shop clothing UI = wardrobe UI | Walk-in shop uses the older row list (`shopRows`) | Mount the wardrobe stage and tabs (`liveStage`, `clothesHtml`) inside the shop, with Buy in place of Wear. |
| 7 | 5-minute days | Already `FREE_PLAY_SECONDS = 300` | Keep. Also checked: the sun, lamp and the weather schedule scale with it. |
| 8 | Buy couriers at end of day; no subclass innates; any Stamp from any courier; same-category Stamps from different couriers stack | None | Section 3. |
| 9 | A reason to keep playing: collect every Stamp | None | Collection counter and rewards (section 6). |
| 10 | Full-page end of day | `showEvening` dialog card | New full-page screen (section 5). |
| 11 | Town shops show icons like the run shop | Text rows | Shelf art in every walk-in shop (section 4). |

## 2. Free play after this change, in one paragraph

Same town, same ranks, same 300 s days, same mail. You earn coins from tips and spend them the moment you like: in a walk-in shop (clock stopped) or on the full-page evening screen. Every third delivery you pick a Stamp, and that Stamp is kept in a free-play book that survives the day. At night you can also hire couriers; each hired courier opens their Stamps to your book. You always play as your own free-play courier (cosmetics, gear, pets), plus whichever kit verbs you have bought; you never get a subclass innate.

## 3. The free-play courier and book (the big one)

Design decisions to confirm (marked **?**):

- **One persistent "free-play book"**, separate from any round book. Stored in the player save as `freePlay: { book: StampId[], couriers: CourierId[], day: number }`. Needs a save version bump and a `migrate.ts` step (empty book, no couriers).
- **Buying a courier** unlocks that courier's Stamp pool and signature kit verb (Kai's Air Mail, Siri's drop-off, and so on) but **not** their subclass innates (the 3 / 5 / 7 Stamp tiers and hybrids do not apply). Prices rise per courier owned. **?** Is the kit verb included, or only Stamps?
- **Stamps from any owned courier are draftable**, including stacking ones. Same-category Stamps from different couriers stack (for example two "tip" Stamps add). **?** Needs a cap per category so five tip Stamps cannot break the economy; proposal: each category stacks to a ceiling equal to 2x the best single Stamp in it, then diminishing returns.
- **Slots.** Rounds cap the book by page. **?** Free play proposal: unlimited stored Stamps, but a hand of 8 active (swap between days) so choice still matters.
- **Rarity locks.** Rare and legendary Stamps depend on courier unlocks, ascension and keepsakes. **?** Proposal: free play offers common and rare Stamps from owned couriers; legendary and seal Stamps stay round-only so rounds keep a prize.
- **Duplicate pick.** If the offered Stamp is already owned, it upgrades (rank 2) when the Stamp supports ranks, else it is replaced in the offer by a coin payout.
- **Stamps that need subclass or round state** (Postbag's Route, round cards, day-card bonuses) are filtered out of the free-play pool by `usable()`. The list is data-driven, a tag in `stamps.json` (`"freePlay": false`), no code branches by id.

## 4. Shops

- **Same panel as the wardrobe.** One shared component renders the 3D stage, slot tabs and item grid; it runs in `wardrobe` mode (Wear) or `shop` mode (Buy, price, locked-by-rank). The shop shows what you do not own with price tags and what you own as Wear.
- **Icons on every shelf.** The run shop's shelf icon set (`showRoundShop`) is reused for the outfitter, supply store, pet shop, chandlery, boathouse and lantern shop. Missing icons are added to `ui/icons.ts` (credits unaffected: they are drawn in code).
- **Immediate effect.** Buying gear updates `p.perks` in the live sim through an `InputFrame`-style command (`buy`), not a save-only change, so the host and guests agree. Pets spawn at the courier's feet; "Bring tomorrow" is replaced by On / Off. Cosmetics call the same live re-skin the wardrobe uses.
- **Clock stop.** Opening a walk-in shop, a dialogue, a Stamp choice, the map, the quest log or settings holds the day (solo). Timers that hold: sun, weather, parcel decay, Express countdowns, chains. Co-op: unchanged (everyone must be held).

## 5. Full-page end of day

A full-screen layout (not the card) with these panels:
1. **Day result:** parcels, stars, tips, Warmth, rank progress, restoration progress ("Restored 9 of 10").
2. **Shop shelf:** the day's gear / cosmetics / pets with live purse.
3. **Couriers:** hire row with the price and a preview of the Stamps they open.
4. **Stamp book:** your free-play book, filtered by category, with collection percentage.
5. **Friends and quests:** friendship changes, quest log, tomorrow's mail preview (weather, regions open).
6. **Next day** button, and a smaller Quit to title.
Phone layout stacks panels with a sticky footer for the button (as the tutorial cards do).

## 6. Gaps you did not mention (proposals)

**Economy and progression**
1. **Coin sinks.** Tips now spend instantly, so price curves need a pass: free-play couriers need a fast-then-slow price curve, and Stamp rerolls (a coin sink) at the choice screen.
2. **Collection goal.** A free-play Album page: Stamps collected out of the total, by courier and by category, with a small reward per milestone (cosmetic, title, coin). Without it "collect every Stamp" has no visible finish line.
3. **What rank and Warmth are for** once Stamps exist. Proposal: keep them as region and shop gates only; no more gameplay buffs.
4. **A reason after everything is bought.** Optional "Heatwave / Blizzard" modifiers that raise tips for riskier days, so the endgame loop does not go flat.

**Save and rules**
5. **Save schema:** version bump and migration; existing free-play saves carry over with an empty book.
6. **Which book is shown where.** A title-screen readout of the free-play book vs the round book so they cannot be confused; the wardrobe is shared (cosmetics apply to both).
7. **Does free play count toward Album, ascension, restoration?** Proposal: restoration yes (already shared); Album Stamp counts yes (separate page); ascension no (rounds only).
8. **Death / failure.** Free play has no fail state; confirm it stays that way.

**Mode behaviour**
9. **Early days (1-2) district limit** and **Postbag-style tips**: do they apply? Proposal: no district limit (the rank ladder already does that), keep onboarding tips.
10. **Day cards, festivals, happenings, surprises, Snacks.** Free play currently has none. Proposal: bring festivals and happenings (they are data-driven), leave day cards and run cards to rounds.
11. **Weather and snow** days use the same snow lighting as rounds.
12. **Co-op:** guests need the host's book and courier set; the host sends it in the lobby snapshot and the protocol version is bumped. The clock stop in co-op needs a rule for "one player in a shop": the day continues, but their courier stands still.
13. **Reconnect and tab switch.** Pausing while a menu is open must not desync a guest.

**Quality**
14. **Balance bots** run free-play days with a 4, 8 and 12 Stamp book to catch runaway stacking.
15. **Tests:** Vitest for book rules, stacking caps, courier purchase and migration; Playwright for shop-immediate-effect, clock stop in a shop, and the full-page evening on desktop and phone.
16. **Docs:** HELP (generated), README, CHANGELOG, a CREDITS check (no new assets are expected).

## 7. Delivery order (so each step can be deployed)

1. **F2a Pause and instant effect:** clock stop for free play, live gear / pets / cosmetics.
2. **F2b Shared shop and wardrobe panel + shelf icons.**
3. **F2c Free-play book and couriers:** save migration, stacking rules, Stamp pool filter.
4. **F2d Full-page evening and collection page.**
5. **F2e Co-op sync, balance bots, docs.**

Each step ends with Vitest and Playwright and a deploy, as the workflow requires.

## 8. Decisions (from review, 2026-12-14; the later answers replace the earlier ones)

1. **A hired courier brings their kit verb and their Stamps** (no subclass innates). **Price rises with each courier owned.**
2. **No stacking cap; the page cap is the control.** The free-play book has pages (slots) like a round's. Grinding raises the page count, so more Stamps can be equipped: grinding pays off.
3. **Legendary and seal Stamps stay round-only for now.** Keepsakes can be earned; combos apply.
4. **Duplicate pick:** the Stamp upgrades if it can, otherwise it pays coins.
5. **Stamps that need a subclass or round state are filtered out** (data tag, no code by id).
6. **Festivals and happenings come to free play.**
7. Save version and net protocol may be bumped.
8. Section 6 gap proposals are accepted as written.
9. No PR yet: the branch stays open until the play test and fixes are done.

## 9. Progress

- **F2a done:** a Stamp choice stops the free-play clock (solo; co-op unchanged); pets bought or switched in a shop come along at once (gear already applied at once); tips are banked into the purse when a shop opens, so they are spendable the moment they are earned; D-pad down no longer opens the quest log on a Stamp choice; the map has region tabs and ride / gate markers.
- **F2b done:** shops use the wardrobe's tiles and stage for clothes and shelf cards with icons for gear and pets.
- **F2c done:** save v19 `free` book, hired couriers (kit verb, no subclass), pages that grow with deliveries and Bookbindings, upgrade-or-coins for copies, `freePlay: false` filter, protocol 28.
- **F2d done:** the full-page evening (day, Stamp book, couriers, restoration, wardrobe).
- **Festival days (decision 6) done:** every 5th day, themed weather / event / mail. Not built: a Festival's tip bonus and target (free play has no target).
- **Still open:** keepsakes earned in free play; the free-play Album page and collection rewards; balance bots on a free-play book; Stamp rerolls as a coin sink; co-op check with a hired courier on both sides; HELP text for free play.
