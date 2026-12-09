# Balancing pass

**Reviewed (2026-12-09).** Answers:
1. The targets in section 1 as proposed.
2. Keep 5-minute days.
3. Tune relaxed mode to the same win rates as Goodwill mode.
4. Build the round log (save v11).
5. Play so far feels right; no known sore spots.

Every system of the round now exists: the day curve, Goodwill, the shop, Stamps of four rarities, pages, couriers, ascension A0–A15, surprises and Keepsakes. All their numbers are first guesses. They came from separate plans and were never tuned against each other.

This pass tunes the numbers only. It adds no new rules, and the only new code is measuring tools.

---

## 1. What "balanced" means (targets for review)

These are proposed goals, so the tuning has something to aim at. Please change any that feel wrong.

| Goal | Proposed target |
|---|---|
| A0, a typical player, any courier | wins about **70%** of rounds |
| A0, a strong player | wins about **95%** |
| Each ascension level | about **3–5%** fewer wins; A15 for a strong player about **30%** |
| Couriers | win rates within **±10 points** of each other, at A0 and at A10 |
| Day 1 | met almost every time (it teaches the round) |
| Days 2–4 | met by a typical player about 80–85% of the time; one missed day is survivable |
| Festival day | the hardest day; met by a typical player about 75% of the time |
| Idle time | a typical day has under 15% of its time with nothing to carry |
| Mail waiting | rarely piles up past the day's mail target |
| Coins | a typical day buys about one Stamp; a good day buys a Stamp and a reroll or a removal |
| Pages | a typical book fills its pages by about day 3, so removing Stamps becomes a real choice |
| Stamps | no Stamp is worth more than about **2×** the median Stamp per page; none is worth almost nothing |

---

## 2. The tools (phase 1)

Bots can't judge fun, but they can show which numbers are clearly out of line. Two tools, both test-only (`tests/balance/`, run on demand, not in CI):

### 2a. A paced bot

Today's test bot (`tests/bots.ts`) teleports, so a day takes no time. The paced bot plays a real day in the real sim, with travel costing time:
- **Choosing the next parcel:** the nearest waiting parcel, preferring ones that are due or drifting (hot or cold).
- **Travel:** it advances the clock by the walking time, which is the straight-line distance × a route factor (about 1.4) ÷ the courier's speed with their perks. Then it teleports and hands the parcel over as the old bot does. Glide, dash and sled cut the time by their speed.
- **Skill levels:**
  - *Strong:* route factor 1.2, no damage.
  - *Typical:* route factor 1.5, a 10% chance per parcel of a knock, and some idle time between parcels.
  - *Weak:* route factor 1.9, more knocks, takes the nearest parcel even when another is due.
- **Signatures, roughly:**
  - Kai throws to doors within reach, which saves the last stretch.
  - Wilma sends a pet with every other parcel.
  - Bruno carries a stack of three going the same way.
  - Siri goes straight over rooftops (route factor 1.0 within a district).
  - Ronja gets her Signature Required healing.
- **Between days:**
  - The shop is greedy: the Stamp with the best value per page from the ranking in 2b, then a reroll if there's spare money.
  - Events take their safe choice.
  - Dawn picks take the highest-ranked Stamp.

It plays whole rounds: 5 days, Goodwill, shop, events, the Festival.

### 2b. A Stamp value table

For each Stamp, the paced bot plays a fixed set of 40 days with and without that one Stamp. The difference in warmth, coins and Goodwill is its value. Dividing by its page cost gives value per page. This finds the Stamps that are far too strong or far too weak. It can't measure Stamps that change how you play (Air Mail, Overtime), so those are listed separately for play-testing.

### 2c. The report

`npm run balance` writes `docs/balance/report.md`:
- Round wins by courier × level (A0, A5, A10, A15) × skill, from 200 seeded rounds each.
- Per day: warmth vs target, deliveries, idle time, mail waiting at the end, coins earned and spent, Goodwill.
- The Stamp value table, and the outliers.
- Costs and odds as they play out: how often a black seal or a legendary is seen, and how many rerolls are bought.

Each tuning PR includes its before and after reports, so every change can be checked against numbers.

---

## 3. The numbers to tune (phase 2)

All of these are already in data files or a few constants:

| Area | Where | What |
|---|---|---|
| Day curve | `round.ts` `DAY_CURVE`, `ROUND` | targets 12/18/23/28/33, mail waiting, dawn mail, pace, due share, tiers, day length 300 s |
| Goodwill | `ROUND` | start 10, miss −3, break −1, leftover −1 (max 3), heal +1 per 5 over the target (max 2) |
| Rewards | `parcels.ts` `REWARDS`, `flourishes.json` | warmth per star, tips per star, golden hour ×2, chain bonuses |
| Shop | `PRICES`, rarity weights | 40/70/120/200, skills 90, rerolls 15 +10, removal 50 +25 |
| Pages | `PAGE_COST`, book start 6 | 1/2/3/3; +1 page per 6 deliveries; Bookbinding 60 |
| Stamps | `stamps.json` | every effect value, especially the outliers from 2b |
| Couriers | `couriers.json`, signatures | drawbacks (Bruno's 3 m throws, Siri's satchel), signature strength |
| Ascension | `ascension.json` | each level's value; any level that costs far more or less than 3–5% gets retuned or swapped |
| Surprises | `surprises.json` | gold and black seal odds and due times, happenings, event costs, legendary 1 in 15 |
| Keepsakes | `stamps.json` | their values, so a Keepsake is worth about a good uncommon |

**Order:**
1. The day curve and Goodwill (A0, Ronja) until A0 hits its targets.
2. Coins and pages.
3. The Stamp outliers.
4. The couriers, to within ±10 points.
5. The ascension steps.
6. Surprises and Keepsakes last. They're rare enough to matter less.

Each step is a small PR with its report.

## 4. Play-testing (phase 3)

The bots stand in for players, so your play-tests decide in the end.

- A **"Round log" in the settings panel** lists your last 20 rounds: each day's warmth and target, coins, Goodwill, the book at the end, and how the round ended. It has a "Copy" button that copies them as text, so you can paste a session's numbers here.
- The round log needs a short history in the save: the finished rounds' day summaries, which `run.history` already holds until a round ends. That is a save change (**v11**, with a migration that starts the log empty).
- After each play-test, retune from your notes and the log, then run the report again to check nothing else moved.

---

## 5. Not in this pass

- New Stamps, events or rules. Weak Stamps are tuned up rather than replaced; replacing any is noted for later.
- Co-op balance: parked with co-op itself (the co-op e2e test currently fails on CI, set aside for now).
- The Album (M20).

## 6. Questions for review

1. **The targets in section 1:** do 70% (typical, A0), 95% (strong, A0) and 30% (strong, A15) feel right? Or should A0 be gentler or harsher?
2. **Day length:** keep 5-minute days, or try 4 minutes with fewer, denser parcels?
3. **Relaxed mode:** should its win score (140) be tuned to the same win rates as Goodwill mode, or kept easy?
4. **The round log and save v11** (section 4): OK? Or would you rather just tell me the numbers after each play-test?
5. **Your feel from play so far:** which days, couriers or Stamps felt too easy, too hard or pointless? That goes into the first tuning step, alongside the bot numbers.

## As built (phase 1)

- **`npm run balance`** runs the Stamp table (`tests/balance/stamps-*.bal.ts`, `baselines.bal.ts`) and then the round grid (`rounds-<courier>.bal.ts`), each followed by `tests/balance/report.mjs`, which writes `docs/balance/report.md` and `docs/balance/data/*.json`. It takes about 35 minutes on 4 cores. `BAL_ROUNDS` and `BAL_DAYS` shrink it for a quick look. The everyday `vitest run` doesn't pick these files up.
- **The paced bot** (`tests/balance/pacedBot.ts`) waits real sim time for each walk: distance × route factor ÷ the courier's speed now, plus a fumble. It uses the strong, typical and weak skills from section 2. It reads a walking recipient's position again after the wait. If the day's clock stops (a dialogue it can't close), it throws instead of spinning, and the grid records that round as `stalled` and leaves it out of the win rates.
- **The round bot** (`tests/balance/roundBot.ts`) plays whole rounds with a greedy shop: the event, the best Stamp by the value table, a binding or swap when the book is full, Wilma's pets and rerolls when rich.
- **Round log** (save v11): the last 20 rounds, kept in `meta.roundLog` and shown under Settings → Round log with a Copy button.

### Baseline (450 rounds, 10 a cell; `docs/balance/report.md`)

- **Wins, typical A0:**
  - Ronja and Bruno 100%, Wilma 80%, Siri 50%, Kai 0%.
  - Every courier gets 0% at A15, even strong.
  - Couriers are far outside ±10 points.
- **How rounds end:** most losses are holidays, not missed Festivals. Goodwill falls 1–2 every day because about 5 parcels are always still waiting at sunset, even on days whose target is met 2–3 times over.
- **Targets are easy at A0:** warmth runs 2–3× the target on every day (day 1: 35 vs 12).
- **Coins run far ahead of prices:** 450–2,100 earned a day, about 200 spent. The book reaches about 27 pages.
- **Stamps:** the median value is 2% a page.
  - Above 2× the median: about 15 cheap commons, led by Round Robin, Good Boy, Deadlift, Early Bird and Whistle Stop.
  - At zero: Kai's throw Stamps, Overarm, Tailwind, Spring Heels, Sea Legs, Wax On and some Keepsakes.
  - The bot can't read the rows marked "changes play", nor movement skills (Double Jump and Gale Dash show as losses because the bot gains nothing from them). Those get tested by hand.
- **Known bot limits:**
  - Kai's throws are modelled only as a shorter last stretch, so his 0% is partly the bot.
  - Talk scenes waiting on a reply stalled 2 rounds. The bot now leaves them with Drop.

Phase 2 starts with the day curve and Goodwill's leftover drain, then coins and pages.

## Phase 2.1: the day curve and Goodwill (as built)

**Goodwill.** Mail left at sunset was structural: the stream refills to the day's mail target, so about 5 were always waiting, −3 every day.
- First try: count only mail that had waited 90 s or more. It still left about 3 a day, even for the strong bot (far parcels sit all day), and players can't see a parcel's age.
- Shipped: only **late mail left a second day** costs Goodwill. Late mail is already labelled in the HUD, so the risk is visible.
- Healing is capped at +1 a day.

**Targets** were set near the typical bot's 15th–25th percentile of warmth for Ronja at A0:

| | Day 1 | Day 2 | Day 3 | Day 4 | Day 5 | Wedding | Midsummer | Lighthouse |
|---|---|---|---|---|---|---|---|---|
| Before | 12 | 18 | 23 | 28 | 33 | 52 | 34 | 44 |
| After | 16 | 44 | 48 | 56 | 62 | 80 | 53 | 68 |

**Ronja at A0** (10 rounds a cell in the grid; the quick runs had 20):

| | typical | strong | weak |
|---|---|---|---|
| Before | 100% | 100% | 30% |
| After | 70% | 100% | 40% |

**Other couriers (typical A0, before → after):** Bruno 100% → 60%, Wilma 80% → 80%, Siri 50% → 40%, Kai 0% → 0%. The courier gap is now the biggest problem: step 4.

**For the coins step next:** warmth climbs through the round (the typical bot's festival is about 2× its day 4) because coins buy too much. Reining in coins will lower late-round warmth, so the day 4 and Festival targets get a second look after it.

## Phase 2.2: coins and pages (as built)

**Coins.**
- Before: 450 / 870 / 1,015 / 1,180 a day (typical, all couriers), with about 200 spent.
- Every round tip is now × 0.08 (`ROUND.tipScale`). Tried first: 0.14, which still bought 2–3 Stamps a day.
- After: 69 / 128 / 134 / 168 a day, with 40–120 spent. That's the plan's "about one Stamp a day".

**Pages.**
- Stamps come mostly from the free offer every 3 deliveries (about 4 a day), not the shop.
- The book is over its slots from day 2 (13 pages on 10 slots before the shop), so the removal choice starts early.
- Left as is. Slowing the offer to every 4 deliveries is the lever if play-testing finds the book too crowded.

**Ronja at A0:** typical 70%, strong 100%, weak 20% (quick runs: 70–75%, 100%, 15%).

**Typical A0, before → after:** Wilma 80% → 40% (her greedy bot buys fewer pets), Bruno 60% → 50%, Siri 40% → 20%, Kai 0% → 0%.

**Next:** the Stamp outliers (step 3), then the couriers (step 4). The couriers are now the biggest gap.

## Phase 2.3: Stamp outliers (as built)

**The measurement was wrong first.**
- While measuring one Stamp, the bot still took the free Stamp offered every 3 deliveries. So every measurement (and the plain baseline) carried a few other Stamps, and tuning those moved every row.
- Two runs with nothing changed disagreed by up to 15 points (Quick Step 5% → 20%).
- Now: no in-day picks while measuring, 16 days a Stamp (was 8), and the same Stamp measured twice gives the same number.
- `BAL_STAMPS=a,b` with `BAL_DATA=<folder>` measures just those Stamps elsewhere, for a quick before/after check.
- The round grid now plays 20 rounds a cell (was 10, which left about ±20 points of noise).

**Bot-blind Stamps.**
- About half the Stamps (53) leave the bot's day exactly as it was: throws, glides and jumps, breakage shields, pets at heel, the stack, Siri's air tricks.
- The report marks them "bot can't measure: test by hand" and takes the median over the rest (2% a page).
- They are not "weak" on this evidence and were not touched.

**Changes (clean method, before → after):**

| Stamp | Change | Before | After |
|---|---|---|---|
| Lucky Penny | +2 → +1 coin a delivery | 36% | 18% (still the top: coins only, so it doesn't win days by itself) |
| Early Riser combo | +3 → +2 coins a delivery | – | – |
| Round Robin | common → uncommon (2 pages, 70 coins) | 17% a page | 8% a page |

A first pass also trimmed Good Boy, Deadlift, Early Bird, Whistle Stop and Rounds. Measured cleanly, they were in the normal range (5–10%), so they were put back.

**Finding for review: commons are the best buy per page.**

| Rarity | Value per page | Price |
|---|---|---|
| Common | 6–9% | 40 |
| Uncommon | 2–4% | 70 |
| Rare | 2–3% | 120 |

Uncommons and rares cost 2–3 pages and more coins without being 2–3 times stronger. Options:
- (a) Page costs 1/1/2/3 (uncommon 1, rare 2).
- (b) Rares and uncommons about 1.5× stronger.
- (c) Keep it: rarer Stamps are about new rules and synergies, not raw value.

Not changed yet; the owner decides.

**Round grid after 2.3 (20 rounds a cell), typical A0:** Ronja 95%, Bruno 80%, Wilma 25%, Siri 10%, Kai 0%; strong Ronja 100%, weak 0%.
- Ronja rose from 70% mostly because the bot now buys by the clean value table (better books), not because of the two Stamp changes.
- The round numbers depend a lot on the bot's shopping. The day targets are therefore left alone until real Round logs come in.
