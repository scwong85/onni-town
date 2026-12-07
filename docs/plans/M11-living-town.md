# M11 — Living town: plan (for review)

Requested after the second play test: the town feels static (every townsperson stands at their door all day, so a day is a known route and every parcel gets delivered), and townsfolk have nothing to say outside a delivery. Two parts: **daily routines** and **conversations**.

Not started. Nothing below is built until this plan is agreed.

## 1. Daily routines

**What the player sees.** Townsfolk go about their day. Aino bakes at her counter until mid-morning, takes bread to the market, and has coffee on the café terrace in the afternoon. Bram fishes off the jetty in the morning and dozes on a plaza bench after lunch. Everyone heads home at golden hour. To deliver, you first have to find the recipient. Their name tag shows what they are doing ("Bram · fishing at the jetty"), and the carry prompt says where they usually are at this hour.

**Data** (`src/data/routines.json`, content not code):
- *Haunts:* named places with a feet position and facing: `bakery_counter`, `jetty`, `plaza_bench_w`, `market`, `cafe_terrace`, `clock_square`, `school_steps`, `goat_meadow` and so on, about 30 across the five districts. Each townsperson's home door is a haunt.
- *Routine per townsperson:* 3–5 stops over the day. Each stop has a start time as a fraction of the day, a haunt and an activity (`work`, `shop`, `chat`, `fish`, `rest`, `home`). Optional stops depend on the day: market day sends people to the market, snow keeps the old folks home, a restored café gets visitors. Which optional stops happen is drawn from the day seed.
- *Chat stops:* two townsfolk at the same haunt at the same time (for example Saga and Meri at the fountain at noon) have a conversation together (part 2).

**Movement (sim).** `npcAt(id, seconds, plan)` is a pure function of sim time and the day plan, like `crowdAt` today:
- Between stops a townsperson walks a route at about 1.3 m/s.
- Routes between haunts are planned offline by `tools/layout.py`, with the same A* router the passers-by use now, and stored in `town.json`.
- Host and guests compute positions independently from the clock, so there is **no network protocol change**, and solo and online behave the same.

**What changes in the sim because townsfolk move:**

| Today | M11 |
|---|---|
| Deliver within reach of the recipient's fixed home position | Within reach of where they are now (`npcAt`) |
| Townsfolk are static box colliders (`planBoxes`) | They push couriers aside with the passers-by code (`crowdPush`), since a static box can't move |
| Parcels wait in hand-off slots in front of the sender | Slots move to the sender's *workplace* (counter, stall, post office). Parcels can be taken whenever the sender is away ("left on the counter"); receiving in person adds the hand-over line and a friendship point |
| Secret parcels: is anyone near the recipient's door? | Is anyone near the recipient now (they may be somewhere quiet, or in the middle of the market) |
| Gossip tags everyone waiting for mail | Also shows each one's next stop |

**Fairness.**
- Recipients never walk off into a district the team has not unlocked.
- A route never takes anyone more than about 90 s of walking from where the day started.
- Nobody is on the move in the last 10 % of the day, so a final delivery isn't lost to a walk home.

## 2. Conversations

**Talking (couriers ↔ townsfolk).** Press Interact next to a townsperson when you have nothing to deliver to or receive from them:
- A speech panel opens with a short exchange of 1–3 lines.
- Some exchanges end in two replies to choose from (for example kind / cheeky), and the townsperson answers back.
- The game does not pause (this is co-op). The panel closes when you walk away. Other couriers see a "…" bubble over the person you are talking to.

**What they talk about** (`src/data/dialogue.json`). Lines are picked by conditions, most specific first:
- *Situational:* the current activity and haunt, time of day, weather, today's event, restored places.
- *Relationship:* friendship hearts. New faces get small talk; at 3+ hearts they share stories, and story lines that heart rewards already unlock can continue here.
- *Useful gossip:* hints about other townsfolk ("Looking for Bram? He's always on the jetty before lunch."), what someone likes (fragile, warm, flowers), or a Secret recipient's quiet hour. This ties conversations to the delivery game rather than making them flavour only.
- *About you:* yesterday's deliveries, your rank, the hat you just bought.

Each townsperson gets about 15–25 lines plus shared templates. The line is picked deterministically from the day seed and the number of times you have talked to them, so it is not random per frame and host and guests agree.

**Townsfolk talking to each other.** At chat stops, pairs trade speech bubbles above their heads: short, deterministic exchanges from `dialogue.json` (`pairs`). Passers-by sometimes greet a courier who walks close. These are render only.

**Friendship.**
- The first conversation of the day with each townsperson gives +1 friendship point (4 points = 1 heart), and a well-chosen reply gives +1 more. Deliveries stay the main way to earn hearts.
- Talking is a sim action: the host decides it, and a `talk` event carries the line id. Friendship from talks goes into the day summary and the save like delivery friendship does, so **no save schema change** is needed (the `friendship` map already exists).

## 3. Optional: difficulty curve (could go into M12 instead)

You delivered every parcel, so later days could ask more:
- more parcels per courier as the rank rises;
- a tighter urgent window;
- a small "chain" bonus for deliveries made within 30 s of each other;
- 1–2 "lost address" parcels a day, where you only get a hint ("for the one who fixes clocks") until you ask around in conversation.

## Tests (done when)

**Vitest:**
- `npcAt` is deterministic, and identical for host and guest in a loopback session.
- Every route is clear of solids and off the water (same check as the passers-by).
- Each stop is reachable; nobody leaves the unlocked districts.
- Deliveries work at a townsperson's current position and fail at their old door while they are away.
- A courier is pushed aside by a walking townsperson.
- Secret parcels use the current position.
- Talking:
  - Interact with nothing to deliver gives a `talk` event;
  - the first talk of the day gives friendship and a second does not;
  - the reply choice is applied;
  - the line conditions pick a market line on market day and a heart-3 line only at 3 hearts.
- The solo bot still finishes a 900 s day.

**Playwright:**
- Find a townsperson away from home by the tag and deliver to them.
- Talk to a townsperson: the panel shows, a reply can be picked, and a toast appears.
- Two pages agree on where a townsperson is at the same tick.

## Out of scope

Voice acting; branching quests; townsfolk reacting to being bumped; indoor scenes.

## Questions for review

1. **Senders when away:** parcels left on the workplace counter (recommended), or only receivable from the sender in person (you might have to chase them)?
2. **Friendship from talking:** +1 per townsperson per day plus a reply bonus (recommended), or conversations as flavour only?
3. **Reply choices:** sometimes two replies (recommended), or lines only?
4. **Difficulty curve:** in this milestone, or next (recommended: next, after you have play-tested the living town)?
