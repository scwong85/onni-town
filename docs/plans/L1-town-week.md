# L1: the test week in town (plan, for review)

Status: **plan, 2026-12-25; nothing built.** No spoilers: people, places and rules only. What the week is about, and what each person wants, is in `L1-town-week-SPOILERS.md`.
Comes from `R-town-life.md`. Agreed by the owner: **you play yourself, friendship first, and it is a new mode of its own for testing.**

## 1. What we want to find out

Is a town you live in, with the mail as your job, fun **on day 6**? Everything not needed to answer that is left out.

| Question for you afterwards | If the answer is no |
|---|---|
| Did you do something nobody and no marker told you to do? | Make the signs clearer |
| Did you use a way through town that you built? | Drop building, keep gifts |
| Did you want to know what happens to one of the six? | The writing is the problem, not the systems |
| Did day 6 feel different from day 2? | Stop here |

## 2. The mode

- A **Town (test)** button on the title screen, and `?story=town`. Its own save slot: rounds, free play and the five stories are not touched.
- You look as you do in your wardrobe and use your own name.
- **Seven days, Monday to Sunday, about 12 minutes each**: roughly an hour and a half. You can stop after any day.
- **Harbour and Old Town only.** The rest of town is closed off for the week.
- **Your moves, from the first day:** run, jump, climb onto things, glide and Mail Hook. No Stamps, skills, levels, coins or animals this time.

## 3. A day

| Part | Time | What you do |
|---|---|---|
| **Morning** | about 1 min | Halla gives you 3 to 5 parcels. Always the same ones, written for the week, never random |
| **Round** | about 4 min | Deliver in any order. One parcel each day leads somewhere |
| **Afternoon** | about 5 min | Yours. Find things, talk, build, or just look |
| **Lamplight** | as long as you like | **The clock stops at dusk.** Noora's café terrace has people in the evening. Go home when you want to |
| **At home** | about 1 min | Your bench: make something for tomorrow. The journal writes down what you saw |

- A parcel left over waits until tomorrow, and its owner says so. Nothing else is lost.
- You **cannot do everything in a day**. That is meant: you choose who gets your afternoon.

## 4. The six people

| Who | Where | Why them |
|---|---|---|
| **Saga**, florist | Harbour square | Her stall can change in plain sight |
| **Elsa**, beekeeper, Saga's grandmother | Harbour, west | Two in one family |
| **Marit**, travelling bookseller | Harbour, **only on ferry days** | You must plan for her |
| **Albin**, bird-watcher | Harbour, from midweek | Comes from outside, knows nobody |
| **Noora**, barista | Old Town, café | Everyone passes by her terrace |
| **Lumi**, inventor, about eleven | Old Town, clock square | Sees everything, tells most of it |

- **None of them has a big part in the five courier stories** (Elsa has one short chat in Wilma's), so this gives nothing away and can't contradict them.
- Halla hands out the mail. The other 53 townsfolk walk about and chat as they do now.
- Each of the six has a **day of their own** (places by the hour), and what they do changes as the week goes on.
- **No repeats.** Once someone has nothing new to say, they wave or say one short line. About 12 new conversations each.

## 5. Noticing, making, giving

1. **You notice.** Something is off: where they sit, what they stopped doing, what a neighbour lets slip. Each want shows itself in **at least three ways**, one of them something you *see*.
2. **The journal keeps what you saw, not what to do.** For example, "Eino keeps his hands in his sleeves." It never says "make gloves".
3. **You make it** at your bench from two or three things found on your way. Eight things can be made; some fit nobody this week.
4. **You wrap it,** with your name on it or without, and deliver it.
5. **It shows from then on,** in the town and in what they do. A thing that doesn't fit is thanked for and kept, and nothing is lost.

- Four of the six want something you can make at the bench. The other two want something you can *build*.
- **No hearts, no numbers, no list of what they like.**

## 6. Four things to build

| | What it does for you | What it does for others |
|---|---|---|
| **The jetty** over the canal | A second way to Old Town | People start to use it |
| **An awning** | Bounce from it onto the roofs | Keeps someone dry |
| **A hook** on a wall | A line over the square for the Mail Hook | Lumi has a use for it |
| **A bench** | A place to sit and watch the town | Two people meet there |

- **The jetty is worth building.** Measured on our map: from the post office to Lumi it is 80 m today and **47 m with the jetty**; to Noora 67 m, then 49 m. For this week the jetty and Bram's plank are missing at the start.
- Each has **two places to choose from** (the jetty has one). One is better for your round, one for a person.
- Built from things you find, ready the next morning. **About two days' finds each, so you won't build all four early.**

## 7. One question for the week

It is asked on Monday morning and must be answered by Sunday. It stays on screen the way it does in the stories, with the days left. You can answer it only by knowing people, and there is a choice at the end that is yours. Sunday ends with a postcard of the town as **you** left it.

## 8. What the code has, and what is new

**Kept from story mode:** days, conversations with choices, facts and trust, cut scenes and faces, the question and its trail, conditions on weather, hour and what someone is doing, things placed for a day, save slots, and the checker that plays every choice.

| New | Where |
|---|---|
| A kind of day, `town`: a 12-minute clock that stops at dusk, a short written mail list, free roaming | `sim/story.ts`, `sim/storyworld.ts` |
| Playing as yourself (a story needs a courier today) | `sim/story.ts`, `ui/story.ts`, `main.ts` |
| Days by the hour for the six (today a story's people stand in one place all day) | `sim/story.ts`, `tools/story.py` |
| Finds, bench, wrapping, giving | new `sim/town.ts`, new `ui/town.ts`; finds from `sim/home.ts` |
| Builds: walkable boxes exist; **the bouncy awning and the extra hook read fixed lists today** and must also read the day | `sim/players.ts`, `sim/hook.ts`, `render/hooks.ts` |
| Things that change in view (about ten small models) | `render/dressing.ts` |
| No `!` over people in this mode; only today's addresses are marked | `ui/story.ts` |

- **Save:** a story slot gets your finds, what you built and what you gave: version 31, with a migration. **Online play:** not affected; the week is for one player.
- `sim/` stays free of Three.js and of random numbers, as always.

## 9. Building it, in order

| Step | What | Checked by |
|---|---|---|
| 1 | The mode, the clock, playing as yourself, the six walking their days | Unit tests; a day runs from morning to home |
| 2 | Finding, making, wrapping, giving; what changes in view | Each gift given signed, unsigned and to the wrong person |
| 3 | The four builds | Every place can be reached and used; routes measured again |
| 4 | **Monday and Tuesday written** | The story checker |
| | **You play two days.** We fix what feels wrong before I write the rest | *Did you want Wednesday?* |
| 5 | Wednesday to Sunday, the ending and the postcard | The checker plays every choice; no want can be missed for good before Saturday |
| 6 | Full test run, browser test of the week, docs | Everything green, on the feature branch |

**Main is left alone** until you say the week is good.

## 10. Risks

- **The signs are too faint** and you wander about. Then gossip points more clearly from Wednesday on; a *Hints* switch comes only if you ask for it.
- **12 minutes is too long or too short.** It is one number; the two-day test will tell.
- **Six people still feel thin.** Then it's better to have four with more to say.
- **It turns into a list of tasks.** That is why there are no counters, no rewards list and no "4 of 6".

## 11. Left out on purpose
Romance, animals, coins and shops, seasons, insides of buildings, the other districts, co-op, courier colleagues, cooking.

## 12. My assumptions; tell me if you disagree
1. Two days first, then the rest.
2. The clock stops at dusk; it never sends you home.
3. No markers over people who have something to say.
4. Glide and Mail Hook from the start, no double jump or dash, so that what you build matters.
