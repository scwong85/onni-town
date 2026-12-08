# M17 Rounds

From `runs-and-couriers.md` (section 9, item 2) and `builds-and-stamps.md`, with the decisions already agreed in their Review sections.

The game becomes a run: you pick an option set, then play a **round of five 3-minute days** as Ronja. Between days there is a **shop screen** off the map. Stamps last the whole round, and day 5 is a Festival.

This is a plan for review. Nothing is implemented yet.

**Agreed so far (from earlier reviews):**
- Goodwill or Relaxed, chosen at the start of a run.
- Stamp slots on by default (8 slots); unlimited is an option.
- In-day Stamp offers are kept.
- Old saves start fresh, with a notice.
- All couriers are open from the start (only Ronja exists in M17).
- Co-op is not planned for now.
- Rank is removed; restoration, friendships and quests fold into the meta.

The milestone is large, so it splits in two: **M17a, the round core**, and **M17b, the round's surprises** (section 9, question 1).

---

## 1. The run, screen by screen

```
Title → New run (options) → Day 1 dawn pick → Day 1 (3 min) → Results
  → Between days: [encounter card?] → Shop → choose tomorrow from 2 day cards → Day 2 …
  → Day 5 (Festival) → Round end (score, ascension +1 on a win, unlocks) → Title
```

**Title screen** (replaces today's menu):
- *Continue run* (when one is saved), *New run*, *Host / join co-op* (see Q2), *Settings*.

**New run options:**
- Goodwill or Relaxed (agreed).
- Stamp slots on or off (agreed).
- A seed field (optional; random by default).
- Ascension A0 only for now (M19 adds levels), shown as "A0".

**Dawn pick (day 1 only):** choose 1 of 3 common Stamps, free.

**Results** (today's screen, trimmed):
- Stars, tips and style (M16).
- The day's target: met or missed, and the Goodwill change.

**Round end:**
- Score: Warmth over the five days, plus a Festival bonus.
- Win or loss.
- What was unlocked; the album entries recorded this round.

**Leaving mid-day** loses the day: the run resumes at that day's dawn, with the day replayed from its seed. Leaving between days resumes exactly there.

## 2. Days: 3 minutes, a curve, cards and districts

- **Day length:** `dayLength` = 180 s.
  - Golden hour is the last 30 s (`goldenFraction` 1/6).
  - Mail pacing (`MAIL`) already scales with the day length.
  - Due times and the far-mail extension are scaled to a 180 s day.
  - The URL `?day=` stays for tests.
- **Day-number curve.** `planDay` gets a `round` input (day 1–5, ascension, card), replacing `teamRank`:

  | Day | Tiers | Mail waiting (`mailTarget`) | Warmth target | Districts |
  |---|---|---|---|---|
  | 1 | 1, a few 2 | 3 | 10 | 2 |
  | 2 | 1–2, one 3 | 4 | 14 | 2–3 |
  | 3 | 2–3 | 4 | 18 | 3 |
  | 4 | 2–3, one 4 | 5 | 22 | 3 |
  | 5 | Festival | set piece | 26 | the Festival's |

  The targets are first guesses. A bot round in Vitest checks that a "decent" bot meets them and a "lazy" one doesn't.
- **Parcel tiers:**

  | Tier | Made of |
  |---|---|
  | 1 | a plain parcel |
  | 2 | one trait |
  | 3 | two traits, or far mail |
  | 4 | two traits, far and a due time |

  - A parcel's own traits count toward its tier.
  - To reach a higher tier, the planner adds a trait on top. Only "urgent" (a due time) and "fragile" are added in M17, and they show as a red label on the parcel.
  - Tips scale with tier: ×1, ×1.25, ×1.5, ×2.
  - The tier shows as postmark rings on the parcel's tag.
- **Districts:** all of town is reachable (the rank gates go). Each day concentrates mail in 2–3 neighbouring districts named on the day card. Mail elsewhere is rare.
- **Day cards** (`src/data/daycards.json`, about 10 in M17):
  - Each card is weather × event × twist × districts, with a reward that matches its risk.
  - After day 1, you choose tomorrow in the shop from 2 cards (seeded).
  - Day 1's card is drawn for you and is always a gentle one.
  - Today's weather and events (fog, snow, gale, gulls, bridge repairs, lantern night, market) become card ingredients. Some new twists:
    - *Quiet Sunday*: few parcels, all hot.
    - *Market rush*: the square is blocked, and mail comes twice as fast.
    - *Fog Point run*: mail goes to and from the village only.
    - *Storm over the harbour*: a gale, and tips ×1.3.
  - Elite cards (harder, with a rare reward) come in M19.
- **Festival (day 5):** two Festivals in M17, one rolled per round and shown from day 1 (like the act boss):
  - **The Wedding:**
    - the cake, the cello, the flowers and the wedding cake all go to the chapel square before sunset;
    - every parcel is fragile, and each one also counts double toward the target.
  - **Midsummer Market:**
    - mail arrives twice as fast, and half of it is urgent;
    - the square is full of stalls (today's market colliders).
  - Win the Festival: reach its target. Its bonus counts toward the round score.

## 3. Goodwill (run health) and the Relaxed option

**Goodwill:**
- It starts at 10 hearts (🫶).
- Losses:
  - a missed day target costs 3;
  - a broken parcel costs 1;
  - a parcel still waiting at sunset costs 1, for at most 3 a day.
- Warmth over the target heals 1 per 5 over, up to 2 a day.
- At 0 the round ends: "The town gives you a holiday". This is a gentle screen, but the run is over. Ascension goes up only on a full win (5 days played and the Festival won).

**Relaxed:**
- No Goodwill and no early end; always 5 days.
- A score threshold decides the "win" that raises ascension.

The score is shown in both modes.

## 4. Stamps for a round

- **Round-long.** Stamps go in the run's Stamp book and last the whole round. Today they last one day.
- **Slots** (option, on by default):
  - You start with 8.
  - Two kinds of Stamp give one more slot each: Ronja's *Pigeonholes* and the shop's *Bigger Book*.
  - Taking a Stamp with the book full means choosing one to remove first. The UI offers that, or a skip.
- **Copies stack without limit.** `perksFor` already applies each copy.
- **In-day offers** (agreed): after every 3rd delivery you pick 1 of 3, or skip for +10 coins. This reuses today's draft (`openDraftRound`) with round-long results.
- **Today's shared Team Stamp goes:** solo only.
- **Pool:** 25 common Stamps (today's 17, rebalanced for a five-day build, plus 8 new) and 12 for Ronja.
  - The new common Stamps cover the five threat axes (Reach, Load, Care, Clock, Chaos). Examples: *Bigger Book* (+1 slot), *Ice Pack Pocket* (cold parcels start 10% colder), *Doorstep Manner* (a recipient walks 2 m toward you), *Early Bird* (the first 30 s of the day count double toward the target).
  - **Ronja's 12** follow `builds-and-stamps.md`: *Rounds*, *Quick Sort*, *Shortcut Map*, *Momentum*, *Encore*, *Pigeonholes*, *Envelope Folding*, *Bulk Rate*, *Round Robin*, *Registered Post*, *Gold Standard*, *Signature Required*, plus the bridge *Express Bag*.
  - Some of these need new perk fields (chain time, a chain walk bonus, satchel-size rules, a "can't break" parcel). They go in `Perks`, the same as today.
- **Ronja's signature:**
  - *First-class*: every 3rd link of a chain gets +1 star (up to 3).
  - Her satchel holds 2 from the start, and she starts with the glide.
- **The rest of today's rank verbs:**
  - The kick-sled, the double jump and wall kick, and the gale dash become **shop skills** (one offered per shop).
  - A skill is a Stamp with a `skill` flag that sets `canSled` and the like; it needs no slot.

## 5. The shop screen (off the map)

The shop is a full-screen card table between days. It works with a gamepad, through today's `padnav`.

**For sale (seeded per visit):**

| Item | Count | Price |
|---|---|---|
| Stamps (Ronja + common) | 3 | common 40, uncommon 70, rare 120 coins |
| Skill | 1 (one she lacks) | 90 |
| Pet | 1 (bring one; buying swaps it) | 60 |
| Gear | 1 | 50 |
| Snack | 1 (M17b) | 25 |

The odds of rarer Stamps rise with the day number.

**Services:**
- *Remove a Stamp*: 50, rising by 25 each time.
- *Reroll*: 15, rising by 10 each time.

**Next:** choose tomorrow from 2 day cards, each with its weather, twist, districts and reward.

**What changes in town:**
- The on-map shop counters (outfitter, supply, pets, chandlery) become scenery, and Interact there talks to the shopkeeper.
- Cosmetics are kept, bought from the title screen's wardrobe with **post stamps**, the meta currency (Q4).
- **Coins are the run currency.** You earn them from tips and they reset each round.
- **Gear and pets** last the round.

## 6. What happens to today's systems

| System today | In M17 |
|---|---|
| Rank 1–5, rank tests and the rank letter | Removed. Glide is innate to Ronja; the other verbs are shop skills. |
| District gates by rank | Removed. Day cards concentrate mail instead. |
| Warmth (saved) | Per day: the target. Per round: the score. |
| Restoration board | Meta: each round won restores the next place, in the board's order. A restored place adds parcels and townsfolk, as today. The coast road and Fog Point light unlock the Fog Point card. |
| Friendships (hearts) | Kept in the meta save. Heart shortcuts and heart Stamps stay, the Stamps as "unlocked" in the pool. |
| Story quests | Paused in M17: quest parcels don't spawn. Hilda's and Torsti's chains come back as Festival story events and album favours (M19–M20). The coast road's quest requirement goes (Q3). |
| Pairs of days, `lateMail` | Leftover mail comes back the next day, within the round. |
| `?parcels=` fixed test days | Kept as they are, for tests and the old smoke tests. |
| Co-op (online) | See Q2. |
| Save v5 | Save v6 (section 7). |

## 7. Save v6

```ts
interface PlayerSave {
  version: 6; name: string;
  meta: {
    stampsUnlocked: string[];          // rares unlocked by finishing rounds (M19 fills this)
    restored: string[];                // places, by round wins
    friendship: Record<string, number>;
    cosmetics: { owned: string[]; equipped: Record<string, string> };
    postStamps: number;                // meta currency (Q4)
    couriers: Record<string, { ascension: number; bestScore: number; wins: number; rounds: number }>;
  };
  album: {                             // recorded from M17; the screen comes in M20
    parcels: Record<string, { delivered: number; bestStars: number; first?: { courier: string; round: number } }>;
    cards: string[]; festivals: string[]; combos: string[];
  };
  run?: RunState;                      // the round in progress, saved at each dawn and each shop visit
  stats: { rounds: number; days: number; deliveries: number; stars: number };
}
interface RunState {
  seed: number; courier: 'ronja'; ascension: number; options: { goodwill: boolean; slots: boolean };
  day: number; card: string; nextCards?: [string, string]; festival: string;
  goodwill: number; slots: number; stamps: string[]; skills: string[]; pet?: string; gear: string[]; snacks: string[];
  coins: number; score: number; removeCount: number; rerollCount: number;
  lateMail: { defId: string; recipientId: string }[];
  shop?: { stock: ShopItem[]; bought: number[] };   // so reloading the shop shows the same stock
}
```

- **Migration:** v5 → a fresh v6 with a one-time notice (agreed), recorded in `migrate.ts`.
- **What a v5 save keeps (proposal):** the name, cosmetics and friendship hearts, since they cost nothing to keep. Everything else starts fresh.

## 8. Tests

**Vitest:**
- Plans:
  - `planDay` for each day of a round: tier counts, `mailTarget`, the districts named on the card;
  - the same seed gives the same round (cards, shop stock, Festival).
- Goodwill: the losses, the overflow heal, and the early end.
- Stamps:
  - Stamps persist across days;
  - the slot limit;
  - removal;
  - copies stack;
  - skills set their perks.
- Ronja:
  - First-class on every 3rd link;
  - a satchel of 2.
- Shop: prices, reroll and remove costs rise, stock is seeded.
- A bot plays a whole round (headless), and the run saves and resumes at every dawn and every shop visit.
- Save: the v5 → v6 migration keeps the name, cosmetics and hearts.
- Day 1 is beatable by a "decent" bot. Day 5's Festival needs a few Stamps.

**Playwright:**
- New run → dawn pick → play day 1 (shortened) → results → shop: buy a Stamp, reroll, pick a day card → day 2 starts with the Stamp still in the book.
- Reload in the shop and on day 2's dawn: the run resumes.
- No console errors.
- The old fixed-day smoke tests stay.

## 9. Split, and what M17b adds

**M17a (this milestone):** sections 1–8.

**M17b, the round's surprises** (from `runs-and-couriers.md` 5b):
- Gold-seal parcels: about 1 a day from day 2, tier 4; at 2+ stars you choose 1 of 3 rare Stamps.
- About 6 happenings during the day: gull heist, mailbag burst, rainbow, sudden downpour, lucky postbox, message in a bottle.
- About 6 events between days: fortune teller, night market, stamp collector, Veikko's workbench, a stray at the door, treasure map.
- Snacks: coffee, ice pack, map, bun.

## Review
Agreed with the user:
- **Split:** M17a (the round core, sections 1–8) now, and M17b (the surprises) next.
- **Co-op:** hidden until it is revisited. The host and join buttons go; the net code and its tests stay.
- **Story quests:** paused until M19–M20. Quest parcels stop spawning, and the coast road loses its quest requirement.
- **Cosmetics:** bought with post stamps, a meta currency earned each round (more for a win), in a wardrobe on the title screen.
- **Numbers (Q5, not asked again):** start with the proposed targets, Goodwill and prices, and tune from play.

## Questions for review (answered above)
1. **Split:** M17a (round core) now and M17b (gold-seal parcels, happenings, between-day events, Snacks) next? Or all of it in one milestone?
2. **Online co-op while rounds are solo:**
   - (a) keep today's endless days as a "Free play" mode for co-op only (more code to keep working); or
   - (b) hide co-op until it is revisited (simplest; the net code and its tests stay); or
   - (c) rounds work in co-op from the start, with Stamps per courier and a shared shop (most work).
3. **Story quests:** pause them in M17 (proposed), or keep them running inside the 3-minute days as they are? Kept, they are long for 3-minute days.
4. **Cosmetics:** bought with a meta currency, "post stamps", earned per round (proposed); or simply all unlocked?
5. **Numbers:** the day targets (10 → 26), Goodwill (10, −3 for a missed target), and the shop prices. Start with these and tune from play, or do you want something gentler or harsher from the start?

## As built (M17a)

The round core, as planned, with these differences and choices:

**The flow** (`src/ui/round.ts`, `src/main.ts`):
- Title → New run (Goodwill or Relaxed, 8 slots or unlimited, optional seed) → dawn pick → the day's briefing → a 3-minute day → results → the shop → the next briefing … → the round's end → title.
- The run is saved at each dawn, after the results and at every purchase. Reloading mid-day replays that day from its dawn; reloading after the results opens the shop.
- Co-op is hidden: the title has no host or join buttons. A `?room=` link, a `?parcels=` fixed day and `?mode=endless` still play the old endless day; the older browser tests use `?mode=endless`.
- The town's shop counters are closed on round days; story quests are paused there (no offers, no quest marks).

**Days** (`src/sim/round.ts`, `src/data/daycards.json`):
- Day curve as in the table. The tier weights per day are `DAY_CURVE`.
- A parcel's tier comes from its own traits, far mail and a due time. The planner doesn't add traits on top yet. The tier shows as postmark rings (◉) in the pickup prompt, not on the tag.
- 85% of the mail goes to townsfolk in the card's districts.
- 12 day cards. Three are gentle (day 1). Fog Point run needs the coast road.
- Two Festivals:
  - **The Wedding:** fragile parcels only, Warmth ×2, target 40. It has no fixed list of wedding parcels.
  - **Midsummer Market:** as planned.
- Golden hour is the last sixth of a round day (doubled on lantern night).

**Goodwill and score:**
- Goodwill as planned. Signature Required heals 1 per three 3-star deliveries.
- Leftover mail (up to 3) comes back the next day.
- In Relaxed, a score of 110 wins.
- Post stamps from a round are score/10, plus 10 for a win.
- A won round restores the next place on the board, in board order (rank and quest gates don't apply).

**Stamps** (`src/data/stamps.json`, `src/sim/stamps.ts`):
- The book lasts the round, and copies stack.
- In-day offers come after every 3rd delivery from the courier's pool. Skip pays 10 coins: key 4, or D-pad ▼ on a controller.
- No dawn draft on round days, and no Team Stamp.
- 8 new commons:
  - Bigger Book
  - Doorstep Manner: hand-over reach ×1.4, in place of "the recipient walks toward you"
  - Early Bird
  - Thick Soles
  - Lucky Penny
  - Night Owl
  - Overarm
  - Fine Print
- Today's 17 commons are kept as they were (not rebalanced). Ice Pack Pocket is not in.
- Ronja's own:
  - Rounds
  - Quick Sort
  - Momentum
  - Encore
  - Pigeonholes
  - Envelope Folding
  - Bulk Rate
  - Round Robin
  - Registered Post
  - Gold Standard
  - Signature Required
  - Express Bag
  - Special Delivery: double tips on every 3rd link, in place of Shortcut Map
- Her signature: First-class (+1 star on every 3rd link), a satchel of 2, and the glide.
- Skills: the sled, the double jump with wall kick, and the dash with gusts. One is for sale per shop (90 coins), and skills take no slot.
- The chain is per courier now (`chainEnds`, `chainLinks`, `chainWindow` on the player). Its time is 30 s plus Stamps.

**Shop:**
- 3 Stamps (rarer later in the round), a skill, a pet and a piece of gear.
- Pets cost at least 60 coins, or a twentieth of their old price if that is more. Gear costs at least 50, or a fifteenth of its old price.
- A reroll replaces only the Stamps.
- Removing a Stamp is free while the book is over its slots, and the next day can't start until it fits.

**Save v6** (`src/save/types.ts`, `migrate.ts`):
- `meta` holds post stamps, unlocked Stamps and per-courier records. `album` holds parcels (count, best stars, first delivered), cards played and Festivals won. `run` holds the round in progress. `notice` is the one-time notice.
- Restored places stay in `town.restored`; friendship and cosmetics stay where they were.
- The old fields (rank, Warmth, Coins, gear, pets, quests) remain for the endless day.
- A v5 (or older) save starts fresh, keeping the name, cosmetics and friendships. If it had played any days, the title shows a notice.
- The wardrobe on the title sells cosmetics for post stamps: a tenth of the old coin price, at least 2.

**Tests:**
- `tests/m17-rounds.test.ts` (17 Vitest) covers:
  - seeded runs;
  - each day's plan against the curve;
  - Goodwill;
  - Relaxed;
  - cards;
  - the shop's prices, reroll, removal and slots;
  - Ronja's perks, skills and stacking;
  - picks and skip;
  - First-class and the chain time;
  - a bot playing a whole round, saved and replayed at every shop visit;
  - the save migration, run round-trip, album, round end and the wardrobe.
- The older migration tests now check the steps up to v5 (`upTo5`).
- Playwright "M17 rounds":
  - an old save starts fresh with the notice;
  - new run → dawn pick → day 1 → results;
  - reload → shop (reroll, buy, choose a card);
  - reload at dawn → day 2 with the same book and the chosen card.

**Not done in M17a:** postmark rings on the parcel tag, the planner adding traits for tiers, Ice Pack Pocket, talking to shopkeepers at the closed counters, and tuning from play.
