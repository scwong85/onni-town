# M23d: Combos for subclasses, hybrid sets and the close of M23 — plan for review

Builds on `M23-subclasses.md` §4.4, §5 and §7, and on M23a–c. Siri's verbs (Soar, Power slide) already shipped in M23a, so M23d is what is left: **the combos, the missing hybrid sets, art and a balance pass**.

## 1. Scope
- **20 combos for subclasses:** two for each subclass, each made of two of that subclass's own Stamps (the pairs named in M23 §5).
- **Hybrid sets for Ronja, Wilma and Bruno:** Kai (Utility Player) and Siri (Freerunner) have one. The other three don't yet.
- **Art:** a glyph for each new combo, plus the album and HUD hooks.
- **Balance:** a full bot read-out of all 10 subclasses against the generalist, with tuning where one is clearly out of the band.
- **Close M23:** CHANGELOG, the plan's §11 read-out, and updates to `builds-and-stamps.md`.
- **Not in scope:** new verbs, new Stamps, a shop re-train (M23 question 3 stays open).

## 2. Combos: the rules
- **Data:** the same shape as the 10 M19a combos, plus `"subclass": "<courier>.<a|b>"`. For example `{"id":"same_day", …, "subclass":"ronja.a"}`.
- **Who triggers them:**
  - A courier in that subclass does.
  - A courier in the *other* subclass doesn't, because those Stamps are dormant and `combosIn` already skips dormant Stamps. No new code is needed for this.
  - **A generalist also triggers them** (both subclasses are live for them; "the full kit", §4.4). *Question 1.*
- **Strength:** one notch above a single Stamp, like the M19a combos. A combo makes its pair better; it never adds a second verb.
- **Hints:** each has a `hint` for the album, like today ("Two Stamps for a quick sort…").
- **Album:** combos for subclasses are grouped under their subclass with its colour. The general combos keep their own page.

## 3. The 20 combos

Where an effect needs a new perk, it says **(new)**. Everything else is an existing stat.

### Ronja
| Subclass | Combo | Needs | Effect |
|---|---|---|---|
| Rush (a) | **Same-day** | Hand-off + Quick Sort | A delivery within 3 s of its pickup adds an extra link to the chain **(new)**. *(Changed in PR 1: every delivery already refills the timer.)* |
| Rush (a) | **Curtain Call** | Encore + Second Wind | Second Wind works twice a day, and Encore starts at chain ×1.5 instead of ×2.0. |
| Postbag (b) | **Big Bag** | Pigeonholes + Envelope Folding | The satchel holds two more. *(Changed in PR 1: a medium parcel already takes one place, like a small one.)* |
| Postbag (b) | **Paper Round** | Letterbox Spree + The Round | While the satchel is full, post slots reach 2 m more and street-run deliveries tip +25%. |

### Kai
| Subclass | Combo | Needs | Effect |
|---|---|---|---|
| Sharpshooter (a) | **Around the Corner** | Curveball + Bank Shot | A banked Air Mail also gets +1 star **(new)**. |
| Sharpshooter (a) | **Eagle Eye** | Bullseye + Crow's Nest | Bullseye counts from 6 m (was 8), and Crow's Nest from 2 m above (was 3). |
| Strongarm (b) | **Flurry** | Quick Release + Juggler | Juggler's window is 2.5 s (was 1.5). |
| Strongarm (b) | **Safe Hands** | Catcher's Mitt + Soft Hands | Catch reach +20% more, and a fragile parcel you catch is mended to full **(new)**. |

### Wilma
| Subclass | Combo | Needs | Effect |
|---|---|---|---|
| Dispatcher (a) | **Round Trip** | Recall Whistle + Relay | Relay picks up from 5 m (was 2.5), and pets run home 25% faster still. *(PR 2: a relaying pet already ran home at Recall speed.)* |
| Dispatcher (a) | **Fetch Champion** | Long Leash + Good Boy | Mail a pet caught from her throw gets +1 star **(new)**. *(PR 2: a pet's delivery has no Air Mail bonuses to count.)* |
| Shepherd (b) | **Heavy Herd** | Flock + Bellwether | The seal carries two heavy parcels **(new)**. |
| Shepherd (b) | **Big Family** | Kennel + Pack Leader | Formation's bonus is 25% bigger. |

### Bruno
| Subclass | Combo | Needs | Effect |
|---|---|---|---|
| Tower (a) | **Steady Hands** | Taller Tower + Balancing Act | Brace cools down in 2 s (was 4), and landings sway half as much. |
| Tower (a) | **Penthouse** | Forklift + Skyscraper | Delivering off a stack of 8 or more gets +1 star **(new)**. |
| Bulldozer (b) | **Stampede** | Shoulder Charge + Battering Ram | The Ram goes 50% further. *(PR 2: it already went through crowds.)* |
| Bulldozer (b) | **Moving Day** | Big Mail Bonus + Removals Van | A Ram that stops within 4 m of the door delivers a large or two-person parcel, without rank III too (no star then) **(new)**. |

### Siri
| Subclass | Combo | Needs | Effect |
|---|---|---|---|
| Sky Courier (a) | **Kingfisher** | Dive + High Dive | A dive drop-off from 4 m or more above gives back an air jump **(new)**. |
| Sky Courier (a) | **Jet** | Second Dash + Slipstream | The gale dash is 25% faster, as well as further. |
| Sprinter (b) | **Flying Hand-off** | Long Jump + Slide-by | A delivery made mid-leap gets +1 star **(new)**. |
| Sprinter (b) | **Flow State** | Cornering + Steady Pace | Power slide lasts 50% longer, and momentum never drops below half while you hold a direction **(new)**. |

**New perks: 10** (9 after PR 1's Big Bag change). Each is one flag in `Perks`, one check in `world.ts`, and one test.

## 4. Hybrid sets for Ronja, Wilma and Bruno
With 2+ Stamps of each subclass (unchanged rule, `HYBRID_EACH`), on style `a` as `hybrid`, as Kai and Siri have now. Their strength matches Kai's and Siri's: two small buffs, one from each side.

| Courier | Name | Effect |
|---|---|---|
| Ronja | **Village Post** | The chain waits 2 s longer, and post slots reach 1 m further. |
| Wilma | **Whole Pack** | Pets trot 15% faster, and pets at heel do their jobs 25% better. |
| Bruno | **Removal Man** | The barge charge builds 25% faster, and a tall stack sways 25% less. |

The courier sets (Postmistress, Top Dog, Immovable …) stay as they are, and still give way to subclass ranks.

## 5. Art and UI
- **Glyphs:** 20 `combo-<id>` glyphs in `glyphs.svg`, in the same style as the M19a combos; the seal is the subclass colour. Each PR draws its own combos, since a test needs a glyph for every combo. *(PR 1: the hybrid sets have no seal, as Kai's and Siri's haven't, so no hybrid glyphs.)*
- **Album:** the subclass groups (§2). A found combo shows its glyph, name and blurb; an unfound one shows the hint.
- **HUD:** the existing "Combo!" toast when a combo completes. No new UI element.
- **E2E gallery:** its count is of Stamps only, so it stays at 181; the seals grid grows by 20.

## 6. Sim, protocol and save
- **Sim:** `combosIn` and `roundPerks` already apply combos after Stamps. The `subclass` field is data only (album grouping and tests).
- **Protocol:** no change expected. Combos come from the Stamps, which already sync. If a new perk needs state the guest renders (none of the 10 do so far), it goes into the verbs byte.
- **Save:** no change. Found combos are already saved by id in the album.

## 7. Balance
- **Read-out:** bot, 36 seeds, A0 and A5, for the generalist and both subclasses of all 5 couriers (15 runs), with combos live.
- **Band:** each subclass within ±10 points of its own generalist's win rate at A0, and no subclass more than 15 points below at A5.
- **Known out of band from M23c:** Shepherd (25/25 against Wilma's 42/19), Bulldozer at A5 (8%), Tower at A0 (47% against 58%). The bot never uses Formation, the Ram or Brace, so these runs under-rate the verbs. Tuning only moves a number where a short hand play-test agrees.
- **Dispatcher:** play-test the -25% errand tip from PR #65 by hand: it should still feel worth converting.
- Results go into `docs/balance/couriers.txt` and the read-out table in §9 of this plan.

## 8. Slicing
1. **PR 1:** the `subclass` field, the album groups, the 3 hybrid sets, Ronja's and Kai's 8 combos, and tests.
2. **PR 2:** Wilma's and Bruno's 8 combos, and tests.
3. **PR 3:** Siri's 4 combos, all 23 glyphs, the gallery.
4. **PR 4:** the balance read-out and tuning, docs, and M23 closed.

Each PR: unit tests for every combo (completes, does what it says, dormant in the other subclass), Playwright smoke, and a deploy.

## 9. Questions for review
1. **Generalists and subclass combos:** a generalist can trigger them (proposed), or only a converted courier?
2. **The combo effects:** any that feel too strong (Same-day, Heavy Herd, Flying Hand-off) or too weak (Flurry, Jet)?
3. **The hybrid sets:** happy with the names and effects?
4. **The balance band:** ±10 points at A0 and -15 at A5, or something else?

## 10. Done in PR 1
- The `subclass` field, album groups and subclass-coloured seals.
- The 3 hybrid sets, and Ronja's and Kai's 8 combos, with their glyphs.
- Two combo changes, from what the code already did (marked in §3): Same-day and Big Bag.
- **A fix found on the way:** Second Wind (M22) never worked. The chain broke on the tick its time ran out, so it was gone before Second Wind looked. Now it holds on while a save is left, and the meter says "second wind!".

## 11. Done in PR 2
- Wilma's and Bruno's 8 combos, with their glyphs.
- Three effects changed where the game already did what they promised (marked in §3): Round Trip, Fetch Champion and Stampede.
- Moving Day also works without rank III, so that it does something for most Bulldozers.

## 12. Done in PR 3
- Siri's 4 combos, with their glyphs, as planned. Every subclass has its two.
- The art planned for this PR was done along the way: each PR drew its own combo glyphs.

## 13. PR 4: the read-out, and M23 closed
The paced bot, typical play, 36 rounds a cell, with all 20 subclass combos and the hybrid sets live. Output: `docs/balance/couriers.txt`. About ±8 points is noise at 36 rounds.

| Courier | Generalist | Subclass a | Subclass b |
|---|---|---|---|
| Ronja | 58% / 42% | Rush 67% / 36% | Postbag 58% / 39% |
| Kai | 6% / 0% | Sharpshooter 6% / 0% | Strongarm 11% / 0% |
| Wilma | 36% / 17% | **Dispatcher 56% / 36%** | Shepherd 36% / 14% |
| Bruno | 58% / 8% | Tower 47% / 14% | Bulldozer 56% / 8% |
| Siri | 0% / 0% | Sky Courier 0% / 0% | Sprinter 0% / 0% |

- **In the band** (±10 at A0, no worse than −15 at A5): Rush, Postbag, Shepherd, Bulldozer.
- **Shepherd caught up:** 25% / 25% in M23c, now level with the generalist. Big Family (Kennel + Pack Leader) is in the standard Shepherd book.
- **Tower:** 11 points under at A0, 1 past the band and well inside the noise. The bot never braces. No change.
- **Kai and Siri:** the bot models Kai's throws only as a shorter last stretch, and none of Siri's air moves, so every one of their cells is near 0%. These rows can't judge their subclasses.
- **Dispatcher, the one outlier:** about 20 points ahead at both A0 and A5.
  - A stronger cost doesn't move her: errand tips −40% gave 56% / 36%, and −55% gave 58% / 31%, against 56% / 36% at today's −25%.
  - So her lead is the Dispatch board itself. The bot dispatches perfectly and pays none of the board's pause.
  - **Decision (user):** no change here. She is left for a hand play-test, as §7 asked.
- **M23 is closed.** All ten subclasses have their verbs, ranks I–III, restrictions and two combos each. Every courier has a hybrid set.
