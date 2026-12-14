# M25: The climb helps (plan for review)

> **Status: built (steps 1–4, second courier legendaries, shop gap highlight; save v18).** Still open: Kai's strong-bot target above 90%, and measuring the A15 legendaries. Original status note: plan only. Pacts (the opt-in difficulty board) are deliberately left out; see "Not in this milestone".

Source: `docs/research/` design proposal on making the climb more fun and still achievable, checked against the data and `docs/balance/report.md`.

## Why

- Ascension A1–A15 is mostly numeric tax. Only A3, A7 and A10 add new content, and between A8 and A15 almost nothing *playable* is unlocked.
- Bot read-out (typical player): Ronja 95% at A0 falls to 15% at A15, Bruno 80% to 25%. Kai, Wilma and Siri are at 0–25% even at A0, because the bots can't use Air Mail, drop-offs or pet errands. So we cannot yet tell whether high levels are fair.
- Temperature is a tag with 6 Stamps, so its 5-Stamp synergy (Thermos) is out of reach.
- All 30 combos are pairs; there is no "engine" payoff for a three-Stamp build.

Goal: the climb keeps its challenge, but every stretch gives the player something new to play with, and a near-miss still pays.

## Order of work (each step is its own PR, reviewed and merged before the next)

### Step 1: R1, a bot that plays every courier

The gating item. Without it no win-rate target means anything.

- Teach `tests/balance/roundBot.ts` and `pacedBot.ts` the missing verbs: Kai's Air Mail and Long shots, Siri's drop-offs, Wilma's pet errands and formations, Bruno's Tower carry, Ronja's post slot.
- Re-run `npm run balance`; commit the new `docs/balance/report.md`.
- **Done when:** every courier's *typical* bot wins A0 within 10 points of the others, and the strong bot at A0 is above 90% for all five. If a courier cannot get there, that is a finding for the tuning list, not a reason to hide it.

#### Step 1 result (in progress)

What changed in the bots (`tests/balance/pacedBot.ts`): Kai's bot now walks out to its throw distance (7 m typical, 10.5 m strong, so strong earns Long shots), charges the throw and makes a caught Air Mail, with a miss chance; Siri's bot now drops from the air above the recipient (2.5 m typical, 4.5 m strong). Weak bots still hand over. The throw is set up the way the sim's own tests do (parcel in the recipient's arms), because real flights across the town's walls and slopes made the result a map test, not a balance test. The courier check takes `BAL_SKILL` and `BAL_LEVELS`.

12 rounds a cell, A0 / A5 (`docs/balance/couriers-m25-step1.txt`):

| Courier | typical | strong |
|---|---|---|
| Ronja | 75% / 50% | 100% / 92% |
| Bruno | 25% / 8% | 92% / 75% |
| Wilma | 75% / 50% | 67% / 58% |
| Kai | 0% / 0% | 33% / 17% |
| Siri | 0% / 0% | 17% / 8% |

**Not yet at "done when" (strong bot above 90% at A0 for all five).** Day-1 Warmth for Kai and Siri now matches Ronja's, so the verbs work. The gap opens from day 2 because the Stamps the value table picks for them pay off through things the bot does not do yet:

- **Kai:** Rapid Fire, Juggler and Quick Release need Air Mail thrown within seconds of each other. The bot makes one trip per parcel, 30–80 s apart. Fix: let Kai's bot gather nearby parcels and throw them in a run.
- **Siri:** Updraft, Kite String and Dive Bomb need rooftop and height routes. Fix: a roof route for her drop-offs.
- **Wilma (strong 67% against typical 75%):** worth a look; strong should not be below typical.
- Bruno's typical A0 dropped from about 58% to 25% against the old report. I did not change his bot; 12 rounds is noisy. Re-run with more seeds before concluding.

**Second pass (done).** Kai's bot now throws without moving when the next recipient is in reach (as Juggle plays), skips the charge when juggling, respects Strongarm's 6 m cap, and lands Perfects on Aim throws. Siri's bot drops from 4.2 m (typical) and 6.5 m (strong), so High Dive pays. Result, typical bot, A0, 12 rounds: Kai Sharpshooter 0%, Strongarm 8%, no subclass 8%; Siri 0%. The coins a round did not move (Kai about 175–230, Siri about 217, against Ronja's 970). So the missing verbs were not the cause.

**The finding: a chain-timer engine only Ronja has.** Ronja's bot takes Rounds (common, +10 s chain timer, stackable) six times: a 90 s chain window that never breaks, so the chain multiplier (up to x2.0) and its tips are on all day. Her other picks (Express Bag, Encore) feed the same chain. Kai's and Siri's best Stamps are small by comparison (Rapid Fire +10% per throw, High Dive +1 star) and neither courier has a stackable chain extender. Wilma's and Bruno's picks reach a similar engine by other routes.

**Step 1 closes here.** The bots model every courier's verbs well enough that the read-out is honest, and what it shows is a tuning problem, which moves to Step 3: give Kai and Siri (and Wilma and Bruno if the check says so) a chain engine of their own, or cap how far one Stamp can stack a chain timer. Re-measure with the same bots (`BAL_SKILL`, `BAL_LEVELS`, `BAL_SUBCLASS`) before and after.

### Step 2: Temperature Stamps, role icons, trios (mostly data)

- **8 temperature Stamps** so the tag reaches 5 comfortably: Hot Pocket, Ice Pack (common); Kettle Whistle, Frost Stamp (uncommon); Heat Exchange, Sunny Side, Fogbound Flask (rare); Perfect Brew (legendary, locked behind A5 with the others). Names and numbers are first drafts; each gets a test and a bot value-table check (`tests/balance/stamps-*.bal.ts`).
- **Role icon on every Stamp** (Engine, Scaler, Multiplier, Safety, Utility): a `role` field in `stamps.json`, a small icon on the card and in the album. Display only; no rule change. The shop highlights roles your book lacks.
- **6 trio combos**, one per courier plus Cold Chain (any courier). `combos` entries gain `needs` of length 3 (the loader already takes any length; add a test). Hints show in the album like pairs do.
- No save change (combos are recorded by id).
- **Done when:** the Stamp count, tag counts and combo list in `docs/HELP.md` regenerate cleanly; every new Stamp has a test; bots show no new Stamp above the outlier threshold in the value table.

### Step 3: Courier legendaries and a catch-up ramp

- **Five courier legendaries**, one per courier, locked behind A6 for that courier (shared legendaries stay at A5). Drafts: Postmaster General (Ronja), Hall of Fame Arm (Kai), Master of the Flock (Wilma), Immovable Object (Bruno), Eye of the Storm (Siri). Each needs a stat or two the sim already has, or one small new stat.
- **A Keepsake at dawn from A8:** pick one of two at the start of each round. This is the catch-up: small, permanent for the round, costs no pages.
- **Near-miss pays:** a Festival lost with at least 80% of the target gives half the post stamps and a one-line "what went wrong" (mail left at sunset, breakages, missed days).
- **Pity:** after 3 lost rounds in a row at a level for a courier, the next round starts with a free Safety Stamp pick (Butterfingers Insurance and its kind).
- **Difficulty preview** on the courier-select screen: the level's rules in one sentence each, expected Festival target, starting Goodwill.
- **Save v17:** `lossStreak` per courier and level; migration adds zeros. No protocol change.
- **Chain engines (from Step 1's finding; the four chain-timer Stamps are in, and did not close the gap: Kai and Siri still 0% typical A0 because they earn 200-300 coins against Ronja's ~970 and never reach a stack of them; the fix is income or the catch-up ramp below):** a stackable chain-timer or equivalent Stamp for each courier, or a cap on stacking one; the bots must then put every courier within 10 points at A0.
- **Done when:** bots at A8–A15 show win rates moving toward the targets below *and* the legendaries are not the top outliers; the migration test passes.

### Step 4: Rule conversions, one at a time

Replace some pure-number levels with a rule that changes how you play. Each conversion is its own small PR with a bot check, so a bad one can be reverted alone.

| Level | Today | Proposed |
|---|---|---|
| A6 | Hot/cold drift 25% faster | One weather shift per day, announced 30 s ahead |
| A11 | Parcels take 50% more damage | Bumpy streets: sprinting there damages fragile parcels |
| A12 | Alive parcels wriggle twice as often | A wriggled-free parcel runs for a rooftop or the canal edge (a short chase) |
| A14 | Waiting mail costs double Goodwill | Mail turns "grumpy" after 120 s: tips less, pays a bonus if rescued |

Smooth the A10 cliff in the same pass: A10 stays "no dawn pick" but the Keepsake pick from Step 3 softens it.

## Targets (competent bot, after Step 1)

| Level | Win rate |
|---|---|
| A1–A4 | 80–90% |
| A5–A9 | 60–75% |
| A10–A12 | 40–55% |
| A13–A15 | 25–40% |

These are goals to tune toward, not promises; Step 1 may move them.

## Rules for every step (from CLAUDE.md)

- Content in JSON; `src/sim` stays pure and deterministic; a save change gets a version bump and a migration; update `CHANGELOG.md`, `CREDITS.md` if assets are added, and regenerate `docs/HELP.md` (`python3 tools/gen_help.py`).
- Each step ends with unit tests, the Playwright smoke and a deploy.

## Not in this milestone (kept for later)

- **Pacts** (opt-in difficulty board): excluded by decision. Revisit after Step 4 with real bot numbers.
- Cross-courier **Duets**, **Town Council** meta perks, boss-style festival twists, Town Moments, daily seeds and co-op roles.
- **R2 (The Skerries)** and **R3 (Fell Valley)** regions move after this milestone.

## Open questions

1. Should the dawn Keepsake pick start at A8 as drafted, or earlier (A5), to smooth the A5–A9 band?
2. Courier legendaries at A6: one each now, with a second at A15 later?
3. Is "3 losses in a row" the right pity threshold, or should it count per round regardless of streak?

## Progress (2026-12-13)

- Step 1: bots play every courier's verbs. Chain-timer Stamps for Kai, Siri, Wilma, Bruno added; they did not lift Kai and Siri (income, not Stamps, is the gap).
- Step 2: done (8 temperature Stamps, role badges, 6 trios); value check shows no outliers.
- Step 3: done except the A15 second legendary and the bot read-out reaching the targets: Kai and Siri still 0% at A0 with the typical bot (`docs/balance/couriers-m25-step3.txt`).
- Step 4: A6 converted (weather shifts; typical bot A5 vs A6 unchanged within noise, `docs/balance/couriers-m25-a6.txt`). A11 (bumpy streets), A12 (runaways) and A14 (grumpy mail) converted too; see CHANGELOG.
- Done after step 4: the A15 second courier legendaries (save v18) and the shop's role-gap highlight.
- Open: what to do about Kai and Siri's income (a tip multiplier for throws and drops, more parcels per day, a courier-specific coin Stamp), the A15 legendaries, the shop highlight for missing roles.
