# Plan: rounds, couriers, the shop and the album (a roguelite rework)

Build depth, the Stamp catalogue and the Slay the Spire research: `builds-and-stamps.md`.

From the user's answers to `brainstorm-power-and-satisfaction.md`:
- **Day difficulty:** random, but also tied to which day of the round it is.
- **Brokenness:** no limit.
- **First slice:** the hand-off effect.
- **Co-op:** not planned for now.

The game becomes a Slay-the-Spire-style roguelite:
- You pick a **courier**. Each courier has a playstyle and their own Stamps.
- You play a **round of 5 short days** (3 minutes each). Between days you buy Stamps, pets and gear in an **off-map shop**.
- Finishing a round raises that courier's **ascension** and unlocks rarer Stamps for later runs.
- An **album** records every parcel delivered and favour done.

This is a plan for review. Nothing is implemented yet. It is too big for one milestone, so it is split into five (M16–M20, section 9).

## Answer: can you deliver by throwing today?
**No.** A delivery happens only when you hold the parcel next to the recipient and press Interact (`src/sim/world.ts:383`). A thrown parcel lands on the ground, and you have to pick it up again. "Throw to deliver" is new: the Pitcher's signature, and a legendary Stamp for everyone else (below).

---

## 1. The run structure

```
Choose courier + ascension
  └ Round: Day 1 → shop → Day 2 → shop → Day 3 → shop → Day 4 → shop → Day 5 (Festival day)
       └ Round end: score, unlocks, ascension +1 on a win
```

- **A day is 3 minutes** (`dayLength` 180 s).
  - Mail pacing already scales with the day.
  - Golden hour becomes the last 30 s.
  - Due times and far-mail extensions are rescaled.
- **Stamps last the whole round.** Today they last one day. Stamps are the build, and they grow over five days.
- **Coins are the run currency.** You earn them from tips and spend them in the shop. They reset each round.
- **The goal is a day target.** Each day sets a Warmth target. Meet it to keep your **Goodwill**.

  Goodwill is the run's health (proposal; see Q1). Missed targets, broken parcels and parcels left at sunset cost Goodwill. At 0, the round ends: "The town gives you a holiday". This is a soft, cosy end, but it is still an end.

  So that a bad start isn't fatal, extra Warmth above the target carries over as a small Goodwill heal.
- **Leftover mail** becomes the next day's late mail, as now: an early-day chance to catch up.

## 2. Difficulty: day number × ascension × a random day card

Difficulty has three parts, all seeded. Same seed gives the same round.

1. **The day number sets the base curve.** Day 1 is gentle so the build has time to form.

   | Day | Parcel tiers (1 plain → 4 nightmare) | Target | Notes |
   |---|---|---|---|
   | 1 | mostly 1, some 2 | low | near mail, no regions |
   | 2 | 1–2, one 3 | | first two-person parcel |
   | 3 | 2–3 | mid | far mail can appear |
   | 4 | 2–3, one 4 | | two day cards to pick from (below) |
   | 5 | Festival day | high | a set piece with a fixed finale (below) |

2. **A random day card** (weather × event × a twist) gives each day its own character. After day 1, you **choose the next day from 2 cards** in the shop, like choosing a path in Slay the Spire. Each card shows a reward to match its risk. Examples:

   | Card | Twist | Reward |
   |---|---|---|
   | Storm over the harbour | gale, light parcels blow away | tips ×1.3 |
   | Market rush | the square is blocked, mail arrives twice as fast | |
   | Fog Point run | regional mail only | |
   | Quiet Sunday | few parcels, all hot | |
   | Gull raid | gulls steal parcels left on the ground | |

3. **Festival day (day 5)** is the "boss". Examples:
   - **The Wedding:** cake, cello and flowers to the chapel, all before sunset, all fragile.
   - **Lighthouse Night:** lamp oil up the cliffs in the dark.
   - **Midsummer Market:** a flood of urgent mail.

   One Festival is rolled per round, from a pool that grows with ascension.

4. **Ascension (A0–A15, per courier)** adds one lasting rule per level. Examples:
   - A1: day targets +10%.
   - A2: shop prices +10%.
   - A3: more tier-3 parcels.
   - A4: Goodwill starts lower.
   - A5: recipients wander.
   - A6: hot and cold drift faster.
   - A7: a harder Festival pool.
   - A8: fewer shop items.
   - A9: elite day cards only.
   - A10: one fewer Stamp at the start.
   - A11–A15: double-trait parcels, alive parcels flee, and similar.

**Parcel tiers** replace "random parcel from the pool".

| Tier | What it is |
|---|---|
| 1 | Plain |
| 2 | One trait |
| 3 | Two traits, or far |
| 4 | Two traits + far + due |

Tier sets the tip, and the tier shows as postmark rings on the label. The existing parcels keep their own traits; a tier adds traits on top (e.g. "urgent" or "fragile" stamped on).

## 3. The five couriers

Every courier walks, jumps, carries and throws. The rest of their kit differs.

Movement verbs that are rank unlocks today (glide, kick-sled, double jump and wall kick, gale dash) become:
- **innate** for some couriers;
- **shop skills** for the others.

Each courier has:
- a **signature** rule;
- a **drawback**;
- a **starting kit**;
- about **12 Stamps of their own** in the shop.

**Pets:** every courier can bring **one pet**, bought in the shop or swapped there for another. Only Wilma brings several. The pet harness gear is dropped: a second pet is Wilma's alone.

### Ronja, the Postie (the all-rounder; unlocked at start)
- **Signature:**
  - *First-class*: every 3rd delivery in a chain gets +1 star (up to 3).
  - The satchel holds 2 from the start.
- **Drawback:** none. Her Stamps are steady rather than wild.
- **Kit:** glide, Tailwind.
- **Her Stamps:**
  - *Sorting Office:* see all of today's mail at dawn.
  - *Rounds:* the chain timer is +10 s.
  - *Registered Post:* a chosen parcel can't break.
- **Build directions:** a long chain; a satchel stuffed with small mail.

### Kai, the Pitcher (throw specialist)
- **Signature:** *Air Mail*: a parcel **thrown into the recipient's arms counts as delivered**.
  - The recipient catches anything within their catch radius.
  - A longer throw earns a "Long shot!" flourish and tip.
- **Drawback:** no cart, and heavy parcels can't be thrown. Kai is slower with big mail.
- **Kit:** aim arc shown, Postal Pigeon.
- **His Stamps:**
  - *Curveball:* bend throws around corners.
  - *Ricochet:* a throw bounces once off a wall.
  - *Homing Mail:* a throw steers to its recipient.
  - *Juggler:* hold 2 small parcels and throw both.
  - *Trick Shot:* a glide throw pays double.
- **Build directions:** sniper (long shots); machine-gun (many small throws); homing (pure range).

### Wilma, the Shepherd (pet tamer)
- **Signature:**
  - She is the only courier with more than one pet: **4 pet slots from the start** (everyone else has 1).
  - New: she can **send a pet** with a parcel to its recipient (a command). The pet delivers on its own.
- **Drawback:** she can't carry anything heavy in her own hands, and walks 10% slower.
- **Kit:** corgi, pet whistle.
- **Her Stamps:**
  - *Good Boy:* pets run 30% faster.
  - *Pack Leader:* every pet carries +1.
  - *Herding:* pets fetch new mail from senders.
  - *Treat Pouch:* pet deliveries get +1 star.
  - *Kennel:* one more pet slot, up to 6.
- **Build directions:** an army of runners; one big goat train; pelican air-drops.

### Bruno, the Hauler (strength)
- **Signature:**
  - *Tower Carry*: he carries a **stack** in his hands, up to 3 parcels.
  - He pulls two-person parcels alone.
  - Heavy parcels don't slow him.
- **Drawback:** no glide, and he can't throw farther than 3 m. A dropped stack scatters.
- **Kit:** cart, Strong Arms.
- **His Stamps:**
  - *Taller Tower:* +1 stack height per copy, no cap ("don't limit brokenness").
  - *Shoulder Charge:* dash through crowds and gulls.
  - *Big Mail Bonus:* large and two-person parcels tip ×2.
  - *Steady:* fragile parcels in a stack never break.
- **Build directions:** a mountain of mail; the furniture mover.

### Siri, the Skyrunner (movement)
- **Signature:**
  - Glide, double jump, wall kick and gale dash from the start.
  - *Drop-off*: let go of a parcel mid-air above the recipient, and it is delivered.
- **Drawback:** she carries one parcel only, and has no satchel. Like everyone but Wilma, she can bring one pet, so a pelican or corgi is her way to carry a second parcel.
- **Kit:** all movement verbs, Wax On.
- **Her Stamps:**
  - *Updraft:* every delivery launches you into the air.
  - *Express Lane:* due times freeze while you're airborne.
  - *Hot Potato:* hot parcels never cool while you're moving fast.
  - *Featherfall:* fragile parcels can't break while you're gliding.
  - *Rooftop Route:* rooftops get gale gusts.
- **Build directions:** never touch the ground; a speedrun chain.

**Unlocking couriers:** Ronja is open from the start. Each round you finish (win or lose) unlocks the next, in an order you choose from the locked ones (or by a fixed order; see Q5).

## 4. Stamps, synergies and breaking the game

- **Only usable Stamps are offered (agreed):** the shop skips common Stamps a courier can't use yet (glide Stamps for Bruno until he buys the glide skill; satchel Stamps for Siri). This extends today's `requires` field (Sled Season needs the sled).
- **Pools:** a common pool (today's 17 Stamps, rebalanced for a 5-day build) + each courier's own pool + **rares unlocked by finishing rounds**.
  - Example: finishing a round with Kai unlocks *Homing Mail* in the shop for later Kai runs.
  - Unlocks are per courier; some are shared.
- **No limit on stacking.** Owning the same Stamp twice stacks its effect (two Tailwinds glide further still). Legendaries change rules:

  | Legendary | Effect |
  |---|---|
  | Air Mail (all) | throw-to-deliver for any courier |
  | Chain Letter | parcels get lighter with each link of a chain |
  | Midas Post | tips also pay Goodwill |
  | Overtime | sunset waits until your chain breaks |

- **Synergies, three layers:**
  1. **Tag sets (exist today):** 3 of a tag gives a bonus. Add 5-of-a-tag tier-2 bonuses.
  2. **Hidden pair combos** found by owning both, for example:
     - Tailwind + Quick Step → *Slipstream*;
     - Postal Pigeon + Express Franking → *Pigeon Post*: homing.
     - Found combos are recorded in the album.
  3. **Courier sets:** 3 of a courier's own Stamps gives their "mastery" (e.g. Bruno: the stack never falls).
- **Borrowed badges (cross-courier):** rare Stamps unlocked at high ascension (A8+ on any courier). With one, the shop also offers **another courier's Stamps**:
  - *Pen Pal* (one other courier, chosen at random);
  - *Union Card* (all couriers).

  This is how a Kai with Wilma's Pack Leader happens.

## 5. The shop (off the map)

- **A screen between days,** not a place in town. The on-map shop counters and the pet shop become scenery; Interact there does nothing (or talks to the shopkeeper).
- **What it sells (seeded per visit, so the same seed gives the same stock):**

  | Item | Notes |
  |---|---|
  | 3 Stamps (courier + common) | rarity odds rise with the day number |
  | 1 skill | a movement verb the courier lacks, e.g. glide for Bruno |
  | 1 pet | |
  | 1 gear item | |
  | 1 consumable | a one-day item: coffee (+speed today), a spare satchel, a map |

- **Shop services:**
  - **Remove a Stamp:** thinning the build, like card removal.
  - **Reroll:** costs coins, more each time.
- **Next day:** you pick it here from 2 day cards.
- **Pets and gear last the round.** They are no longer owned for good; the courier's kit replaces that.

## 5b. Rare parcels and random events

The user asked for difficult deliveries that can grant rare Stamps, and for more random events. These follow Slay the Spire's elites (optional risk for a better reward) and its "?" rooms (choices with trade-offs).

Every rare parcel and event is seeded, so the same seed gives the same round. Odds rise with the day number and ascension. A *pity rule* keeps them coming: each day without a rare parcel raises tomorrow's odds.

### Rare parcels (hard deliveries, rare rewards)
They glow and show on the map. All of them are optional: return to sender any time, with no penalty beyond the time spent.

| Parcel | How often | What makes it hard | Reward (at 2+ stars) |
|---|---|---|---|
| **Gold-seal parcel** | ~1 a day from day 2 | tier 4: two traits, far, due soon | choose 1 of 3 **rare Stamps** (courier and common rares you've unlocked) |
| **Black-seal parcel** | ~1 a round, more at high ascension | three traits, a different district, a 40 s due time, and the recipient wanders | choose 1 of 2 **Keepsakes** |
| **Chain-lock parcel** | appears only at chain ×2.0, vanishes if the chain breaks | delivering it without breaking the chain | **upgrade** a Stamp (Stamp+) |
| **Mystery parcel** (from the design doc) | ~1 in 3 days | no address: ask townsfolk for clues | a random roll: a rare Stamp, a Snack, coins, or **Junk Mail** (below) |
| **Courier challenge** | 1 per round, per courier | built for that courier | that courier's rarest Stamp, or an early unlock of a locked one |

The courier challenges:

| Courier | Challenge |
|---|---|
| Ronja | a registered letter that must arrive at 100% condition |
| Kai | throw it through the bell-tower arch to the far side |
| Wilma | herd three lost lambs home with your pets |
| Bruno | a grand piano, solo |
| Siri | a message to the top of Fog Point light, without touching the ground |

**Junk Mail:** Slay the Spire's curses, played for laughs. A junk Stamp takes a slot (when slots are on) with a small, silly drawback. The shop removes it, or a later event can turn it good.

| Junk Stamp | Drawback |
|---|---|
| *Chain Letter* | break your chain and a gull follows you |
| *Wet Socks* | walk 5% slower |
| *Pen Pal* | someone keeps writing; a letter to deliver appears every minute, worth nothing |
| *Sticky Stamp* | the first parcel you pick up each day can't be thrown |

### Happenings during the day (short, surprising, 20–40 s)
About 1–2 a day, more on later days. Each is announced by a sound and a banner.

| Happening | What happens |
|---|---|
| **Gull heist** | a gull snatches a parcel; chase it. Catch it for coins, or lose a star |
| **Rival courier** | Speedy Svante, a recurring cocky rival, races you for one parcel. Win for a rare Stamp; he gloats if you lose. He gets faster with ascension |
| **Mailbag burst** | six letters scatter across the square: a scramble, each worth a little |
| **Rainbow** | the next 3 deliveries get +1 star |
| **Sudden downpour** | hot parcels cool and umbrellas glide further |
| **Parade** | it crosses the square, blocking the way; deliveries along its route tip double |
| **Lucky postbox** | a glowing postbox appears; post a letter in it and the next Stamp offer is all rares |
| **Lost tourist** | walk them to a landmark for a Snack |
| **Message in a bottle** | it washes ashore and someone in town wants it: a surprise delivery with a story |
| **Stampede** | the goats got out: everything on four legs runs through Old Town |
| **Photo op** | the mayor poses at the fountain; deliver in frame for an album postcard |

### Events between days (choices with trade-offs)
Sometimes the shop screen opens with an encounter card first. Each has 2–3 choices, and some cost something:

| Event | Choices |
|---|---|
| **The fortune teller** | pay coins to see tomorrow's day cards and the Festival's twist |
| **Night market** | trade a Stamp for a random one of higher rarity |
| **The old postmaster's ghost** | lose some Goodwill for a Keepsake, or leave politely |
| **A stray at the door** | adopt it (it replaces your pet, or joins Wilma's pack), or feed it for a Snack |
| **Sauna card game** | bet coins, double or nothing (seeded) |
| **The stamp collector** | sell a Stamp for many coins |
| **Veikko's workbench** | upgrade a Stamp for free, but it gains a random quirk (good or junk) |
| **Hilda's letter** (story) | take on tomorrow's favour with a known reward |
| **Treasure map** | tomorrow, a hidden parcel spot is marked on the map |
| **A chain letter** | promise a 3-link chain tomorrow: keep it for a rare Stamp, break it for Junk Mail |

### Where these land in the milestones
- **M17 (rounds):** gold-seal parcels, about 6 happenings and about 6 between-day events.
- **M18 (couriers):** courier challenge parcels.
- **M19 (ascension):** black-seal parcels and Keepsakes, Junk Mail, the rival courier, and the rest of the events.
- **M20 (album):** pages for events seen, rare parcels delivered and the rival's record.

## 6. The album

A new screen from the title menu. It persists across all rounds.
- **Parcels:** one page per region. Each parcel shows:
  - its model, turning (reusing the parcel models);
  - times delivered;
  - best stars;
  - first delivered by which courier, and on which day.

  Parcels not yet delivered show a silhouette.
- **Favours:** today's quests, reworked as in-day side jobs for 3-minute days. Each shows done or not done, and who asked.
- **Stamps and combos:** every Stamp seen and every combo found. Unfound combos show "???" with a hint.
- **Couriers:** each courier's highest ascension, best round score and Festivals won.

## 7. Hand-off effect (the first slice, M16)

This needs no change to the rules, so it fits before the rework and carries over into it.
- **At the moment of delivery:**
  - a short hit-stop (about 60 ms);
  - the camera punches in;
  - a big **rubber-stamp THUNK** "DELIVERED" on screen, with the stars inked in;
  - confetti in the parcel's colours.
- **Coins and Warmth** roll up with a tick per coin.
- **A chain meter:**
  - it grows from ×1.2 to ×2.0, rising in pitch with each link;
  - at ×2.0 the music swells and the scarf glows;
  - when the chain breaks: a soft "aww", never a fail sound.
- **Flourish lines** pop up and stack. Each is a small tip bonus:
  - "Still warm!"
  - "Before noon!"
  - "Long shot!" (later)
  - "Chain ×5!"
- **Recipients react with the item:**
  - a generic reaction per trait: hug the alive ones, cradle the fragile ones, blow on the hot ones;
  - plus about 10 signature reactions:
    - the cello plays a phrase;
    - the bees escape;
    - the rubber chicken squeaks;
    - the accordion plays itself;
    - the soup gets slurped;
    - the 40 shoes spill.

## 8. What happens to today's systems

| System today | In the rework (proposal) |
|---|---|
| Courier rank 1–5, rank tests | Removed. Movement verbs come from the courier and the shop. |
| Districts gated by rank | Each day plays on its day card's area. The whole town is reachable, but mail concentrates in 2–3 districts that day. Regions come from day cards (see Q3). |
| Warmth | The day target and Goodwill. |
| Town restoration | Meta progression: round wins restore places, which add day cards and Festivals (see Q2). |
| Coins | Run currency, reset per round. |
| Gear, pets (owned for good) | Bought in the shop, for the round only. |
| One-day Stamps, draft after every 3rd delivery | Round-long Stamps, bought in the shop, plus one free pick at dawn on day 1. |
| Friendships, story quests | Favours in the album; story chains continue as Festival events (see Q2). |
| Cosmetics | Kept, per courier. |
| Co-op | Not planned now. Code stays one path (solo = host with no guests). Rounds are solo-only until co-op is revisited. |
| Save v5 | Save v6 holds: the couriers unlocked, their ascension, the Stamps unlocked, the album, cosmetics, and the run in progress (resume after closing the tab between days). |

## 9. Milestones

1. **M16 Hand-off effect:**
   - Contents: everything in section 7.
   - Tests: Vitest for chain and flourish values; Playwright snapshots of the effect.
2. **M17 Rounds:**
   - 3-minute days.
   - 5-day rounds: day number curve, day cards, the Festival day.
   - Day target and Goodwill.
   - Round-long Stamps.
   - Off-map shop screen.
   - Run save and resume; save v6 with migration.
   - Ronja only.
3. **M18 Couriers:**
   - Kai, Wilma, Bruno and Siri, with their signatures (throw-to-deliver, pet send, tower carry, drop-off).
   - Courier Stamp pools; character select.
4. **M19 Ascension and unlocks:**
   - A0–A15 per courier.
   - Rare Stamp unlocks; hidden combos; courier sets.
   - Borrowed badges; legendaries.
5. **M20 Album:**
   - Parcels, favours, Stamps and combos, courier records.
   - The album also starts recording in M17, so no data is lost before its screen exists.

## Review
Agreed with the user:
- **Losing:** a game option, chosen when a run starts.
  - *Goodwill*: run health; the round can end early, and ascension rises only on a full win.
  - *Relaxed*: score only; always 5 days, and a score threshold raises ascension.
- **Old progression:** folded into the meta (the proposal in section 8). Rank is removed. Round wins restore places, which add day cards and Festivals. Quests become favours and Festival story events.
- **Map per day:** the day card concentrates mail in 2–3 neighbouring districts. Regions come from specific cards.
- **Couriers:** all five are open from the start. Unlocks come from Stamps and ascension only. The courier-unlock line in section 3 no longer applies.
- **Old saves:** start fresh. Save v6 replaces v5, and the old save is dropped with a one-time notice. `migrate.ts` records v5 → fresh, so the rule "a migration for every schema change" still holds.
- **Names and playstyles:** keep Ronja, Kai, Wilma, Bruno and Siri as written.
- **Co-op:** not planned now.
- **Pets:** every courier brings one pet; only Wilma brings several (agreed after review).
- **Next:** M16 Hand-off effect first.

## Questions for review (answered above)
1. **Losing:** Goodwill as run health (the round can end early), or a softer score-only round (no early end, the score decides the ascension unlock)?
2. **Old progression:** fold restoration, friendships and story quests into the meta (proposed), or drop them for a clean roguelite?
3. **Map per day:** mail concentrated in the day card's districts (proposed), the whole town every day, or a Spire-style route map choosing districts?
4. **Old saves:** convert (rank 5 → all couriers unlocked, owned pets and gear → album entries), or start fresh?
5. **Courier unlocks:** you choose the next courier to unlock, a fixed order, or all five open from the start?
6. **Names and couriers:** Ronja, Kai, Wilma, Bruno and Siri (none clash with townsfolk). Happy with these five playstyles, or swap one?
