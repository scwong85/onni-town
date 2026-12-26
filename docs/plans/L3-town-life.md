# L3: Town life without an end

Status: **step A is built (2026-12-26) and waits for the owner's play test.** Steps B to D are a plan. No spoilers.

**What the owner added when saying yes, and how it was built:**

- *No marks for people who want to see what is in your bag; a mark only when you can go up a level.* 🎓 is the only one.
- *Lessons share real knowledge, a different one for each level, like a small cut scene with a model of the thing.* 33 lessons, each with a picture that turns.
- *Models for the kinds of fish.* 15.
- *Coffee and tea.* Brought forward from the later skills: Noora teaches it from the start, beside the four of step A. Three moves (section 6) came along too.
- *The random talk stays, for people's own character.* It does.
- *A collection book.* Brought forward from step B: 88 things on seven pages.

**What the bots say** (`src/sim/livingcheck.ts`, four ways of living, 21 and 28 days): something new is learned every few days all through the first two weeks, the first tool comes on day 2 at the earliest, and the last lessons fall on days 17 to 20. After about day 15 coins have little left to buy: that is for step B (town projects, more room at home).

Names below that differ from the code: `sim/lifeday.ts`, `lifeskills.ts`, `hearts.ts` and `lifeshop.ts` became one file, `sim/living.ts`; the content is in `story/life/living.json`.

Asked for by the owner: less mystery, more to do every day; a life sim with a daily job; skills learned from people; friendship that opens deeper levels of them; the delivery skill tree kept; "the same loop as Stardew Valley, rewarding and engaging".

## 1. The loop

What makes that loop work is that every day pays into something you can't finish today. Ours:

| | Stardew Valley | Onni town |
|---|---|---|
| **Morning** | Water the crops, see what grew | See what grew, read your post, collect the day's mail |
| **Work that pays** | Farming | **The mail round**: a wage, and a reason to see people |
| **Your choice for the day** | Mine, fish, forage, talk | Fish, garden, bake, bees, bench, requests, visits |
| **What limits you** | Energy and the clock | **Daylight only.** No energy bar |
| **Before bed** | The shipping bin | **The parcel crate**: post what you made to buyers out of town |
| **The tally** | What you earned, levels gained | The same, then one line on **what is ready tomorrow** |
| **What it buys** | Better tools, buildings | Better bag, rod, oven, pots; a bigger home |
| **People** | Hearts, gifts, heart events | Hearts, and **they are your teachers** |
| **The big goal** | The community centre | Town projects that need things from every skill |

**Three clocks run at once**, so that something always is about to happen:
- **Tomorrow:** a plant is ripe, an answer comes, the dough has risen.
- **This week:** an upgrade you are saving for, a lesson, the market on Saturday.
- **This season:** a festival, the last days for a fish or a flower, a town project.

## 2. A day (about 15 minutes, as now)

1. **At home:** post on the mat, the pots, the stray.
2. **The post office:** 3 to 6 parcels, and the board with two requests.
3. **The round:** about 4 minutes. Each parcel pays, and pleases who gets it.
4. **The afternoon:** about 7 minutes of daylight. An hour's work or a lesson costs a little of it. You can't do everything, and that is the game.
5. **Evening and night:** no clock. Supper, bench, stove, desk, a walk.
6. **The crate, bed, the tally.**

Evenings have no clock, so whatever pays must have a limit of its own: each fishing place gives a few fish a day, each job is once a day.

## 3. The skills

### The eight to begin with

| Skill | Teacher | What you do | Where it stands today |
|---|---|---|---|
| **Post** | **Halla** | The round; keeps the delivery skill tree (section 5) | Delivering is there, the tree is in story mode |
| **Fishing** | **Eino** | Cast the Hook, wait for the bite, then play the fish | One press at the bite today. Needs the fight with the fish, and kinds of fish |
| **Baking and cooking** | **Aino** | Knead in time, watch the oven, cook for guests and to sell | 9 dishes and the dough game |
| **Gardening** | **Saga** | Sow, water, pick; bouquets | 4 pots, 4 plants and the bouquet game |
| **Beekeeping** | **Elsa** | Lift the frames slowly; honey tastes of what grows near | The hive game |
| **Making** | **Lumi** | Bench: mend, build, furnish | Bench, gifts and things for the room |
| **Finding** | **Albin** | Beachcomb, forage, watch birds, catch fireflies; fills the collection book | Finds, lost things and fireflies |
| **Moving** | **Several** | Hook, glide, double jump, dash (section 6) | All there |

### Later, one or two with each new season or district

| Skill | Teacher | What you do |
|---|---|---|
| **Animals** | Liisa, the goatherd | Befriend, train and send animals on errands |
| **Coffee and tea** | Noora, later Lin | Brew for guests; a cup makes you quicker for a while |
| **Knitting** | Kaisu | Wool into clothes, rugs and gifts |
| **Carving** | Veikko | Driftwood into furniture and figures |
| **Herbs** | Kerttu | Forage on the hill; teas and remedies |
| **Smoking and preserving** | Greta | Fish and berries that sell for more |
| **Painting** | Meri | Paint a place you like, hang it or give it away |

That is 15 in all. The first eight must be fun before any of these is added.

## 4. How a skill grows

**You get better by doing it. The people who know it show you how to go further.**

- Every skill has **10 levels**. Doing it gives practice; doing it well gives more.
- Each level gives **something to use**: a recipe, a plant, a fish that now bites, a place, a tool. Never only "+2%".
- **Hearts with the teacher open the next stretch:**

| Hearts with the teacher | Opens | How |
|---|---|---|
| 0 | Levels 1–2 | You meet, and they show you the basics |
| 2 | Levels 3–4 | **First lesson**, a scene in which you do it together |
| 4 | Levels 5–6 | Second lesson, and **you choose one of two ways** |
| 6 | Levels 7–8 | They trust you with their own recipe, place or tool |
| 8 | Levels 9–10 | Last lesson, and the second choice |
| 10 | – | **Their Stamp** (section 5) |

- **Practice is never lost.** If you are at the limit, it is saved up and counts the moment the lesson is done.
- The tally says what is missing: "Eino has more to show you. He likes to be asked in the rain."

### What the levels give

| Lv | Fishing (Eino) | Baking (Aino) | Gardening (Saga) |
|---|---|---|---|
| 1 | The canal; herring | Bread, buns | 4 pots; cress |
| 2 | See the shadow of what is there | Sell from the crate | Strawberries, sweet peas |
| 3 | The quay; cod, crab | Oven for two trays | 2 more pots |
| 4 | Bait | Cakes; a guest's favourite is noted | Compost: one night faster |
| **5** | **Deep water** (rarer fish) or **Nets** (a trap that fills overnight) | **Shop baker** (sells for more) or **Host** (suppers win more heart) | **Flowers** (bouquets) or **Kitchen garden** (harvests) |
| 6 | Night fish | Fillings from garden and hive | Window boxes on other people's sills |
| 7 | Eino's place | Aino's own recipe | Saga's rose |
| 8 | Fish in fog and storm | Large orders for the market | A greenhouse: any season |
| 9 | Two on one line | Baking that lasts a week | Plants that come back |
| **10** | **The old one**: one great fish a season; or **the whole quay** bites faster | **Signature bake** of your own; or **the café** sells it every day | **A flower you name**; or **a stall** on Saturdays |

| Lv | Beekeeping (Elsa) | Making (Lumi) | Finding (Albin) |
|---|---|---|---|
| 1 | Help at her hives | The bench; mending | The collection book |
| 2 | Honey to take home | Simple furniture | Glints show from further off |
| 3 | A hive of your own | Better watering can | Bird calls: who is where today |
| 4 | Candles | Better rod | Low tide finds |
| **5** | **Honey** (kinds, by what grows near) or **Wax** (candles, polish) | **Furniture** or **Gadgets** | **Birds** or **Treasure** |
| 6 | A second hive | Bigger bag | Old maps in bottles |
| 7 | Elsa's heather honey | Lumi's plans | Albin's hide |
| 8 | Bees help your garden | A bicycle cart | Rare birds by season |
| 9 | Mead for winter | Two things at once | Finds that belong in the museum |
| **10** | **Queen**: a swarm of your own; or **chandler** | **An invention**; or **a workshop** with orders | **The full book**; or **the lost-and-found** |

## 5. The mail, the skill tree and the Stamps

**Yes, keep the delivery tree. Keep Stamps too, but fewer, and earned from people.**

- **Post** is a skill like the others, with Halla as teacher. Each level gives **a point for the delivery tree** from story mode: bigger bag, soft hands, letterboxes from afar, take a sender's whole pile, plan a route. The branch *People* (good ear, kind word) comes with it.
- Your pay goes up with Post levels 3, 6 and 9, and new kinds of mail come: hot food, fragile, express, two-day parcels for another district.
- **A Stamp from each friend.** At 10 hearts they give you their own: a small helper that fits them (Eino: fish bite sooner in rain. Aino: warm mail stays warm). You wear **three at a time**.
- **Left out here:** the 150 Stamps of a round and picking one of three each dawn. Those make a run different each time; a life needs things that stay. Rounds and free play keep them.

## 6. Moves, learned from people

You start with run, jump and climb. Everything that opens a new way through town comes from somebody:

| Move | From | When |
|---|---|---|
| **Mail Hook** | Eino | Day 2, together with fishing |
| **Glide** | Albin | About day 5 |
| **Longer Hook** | Eino | 4 hearts |
| **Double jump** | Lumi | 4 hearts, with spring heels from the bench |
| **Dash** | Bram | 4 hearts: how to lean into the wind |
| **Wall kick** | Lumi | 6 hearts |

A life carried over from the test week keeps the Hook and the glide. Deeper levels and four more moves came with [L7](L7-moves-doors-skerries.md).

## 7. Friendship

Ten hearts, shown in the notebook, 100 points each. **They never go down.**

| What you do | Points | How often |
|---|---|---|
| Talk | 10 | Once a day each |
| Deliver their mail | 15 | Per parcel |
| Give something they like / love | 20 / 40 | Two gifts a week each; four times as much on a birthday |
| Do their request | 30 | As it comes up on the board |
| Have them to supper | 50 | Once a week each |
| Answer their letter, or write one | 10 | Once a week each |
| Work an hour or take a lesson with them | 15 | Once a day each |

- **Pace:** somebody you really look after gains a bit more than two hearts a week, so 8 hearts take three to four weeks. You can keep up with two or three people at that speed, so whom to visit is a real choice.
- The mail matters: **who has post today is a nudge to go and see them.**
- Each teacher has a scene at 2, 4, 6, 8 and 10 hearts. Existing scenes that don't belong to the mystery are used here.
- This **replaces "no hearts, no numbers"** in L1: you need to see how far the next lesson is.

## 8. Money

Coins of its own, only for Town life. First values, to be checked with bots before you play:

| Earns | Coins | | Costs | Coins |
|---|---|---|---|---|
| A parcel | 20 | | Seeds | 10–40 |
| A request | 40–100 | | Rod or watering can, first step | 250 |
| A fish | 10–80 | | Bigger bag | 400 |
| A tray of buns | 45 | | Oven | 600 |
| A pot of strawberries | 60 | | Furniture | 80–500 |
| A jar of honey | 50 | | Hive | 800 |
| | | | A second room | 2,000 |

- **Aim:** the first upgrade on day 3 or 4, then something new every two or three days.
- Early on the mail is most of your income; by the second season it is about a third. It stays worth doing for the people and the points.
- What you make is worth more than what it is made of, so the skills feed each other: garden and hive into the oven, driftwood into the bench.
- **Market on Saturdays:** one thing is wanted at double price, announced on Wednesday.

## 9. So that no day is like the last

Drawn each morning from the seed, by season, weather and hearts:

- **Weather**, told the evening before. Rain waters the garden and brings other fish. Fog, wind and storm each have something of their own.
- **Two requests on the board**, by people you know: deliver, find, make, or cook something. Two days' time for each.
- **One visitor or small event** on about half the days: a trader with things nobody else has, a boat with foreign post, a bird rarity, a power cut, somebody's birthday.
- **What bites and what blooms** changes by the week.
- The same request or event does not come back within ten days.

**Seasons** of **14 days** each, about three and a half hours of play: spring, summer, autumn, winter. Each has its own plants, fish, finds, dishes and light, and two festivals, taken from days the game already has: kites in spring, lanterns in autumn, the ice fair in winter.

## 10. Long goals

- **The collection book:** fish, flowers, finds, birds, dishes. Each page pays a reward.
- **Town projects**, one after another, each needing things from three or four skills: the jetty and awnings that exist, then a greenhouse, a bandstand, the way up to the Hill (a new district with new teachers).
- **Home:** a second room, a garden, a workshop.
- **At the end of a year:** a postcard of your town. Then it goes on.

## 11. The mystery

- Town life **no longer asks you to solve it**: no question on the screen, nothing about it on the list, no last day.
- The written week stays on the title as **The week**, complete with its endings.
- A save from the week can be **carried over**: room, recipes, garden, the stray, builds. A new life starts in spring.

## 12. What stays cozy

Nobody loses hearts, plants wait instead of dying, there is no fainting, no fine for mail that waits a day, and a festival missed comes again. The pull comes from what you gain.

## 13. What has to be built

| New | Note |
|---|---|
| **Days made from a seed** instead of written ones | The biggest change: today each day must exist in the story file (`dayOf` in `sim/story.ts`). New `sim/lifeday.ts` |
| Skills, practice, lessons, choices | New `sim/lifeskills.ts`, content in `story/town/skills.json`. The delivery tree comes from `storyskills.json` |
| Hearts | New `sim/hearts.ts`; what everyone likes, in JSON |
| Purse, crate, shop, upgrades, tally | New `sim/lifeshop.ts` and a tally screen |
| Playing a fish | New rules in `sim/townwork.ts`, on screen and by key, touch and controller |
| Request board, events, weather for tomorrow | From the seed, content in JSON |
| Notebook pages: skills, hearts, collection | `ui/town.ts` |
| **Words** | The largest part of the work: about 40 short everyday lines and 5 scenes for each teacher. They react to weather, season, hearts and what you did yesterday |
| Save | A new version with a migration. Rounds, free play, the stories and online play are untouched |
| Bots | Play 56 days in several styles and report coins, levels and hearts for each day, so that pace is measured, not guessed |

## 14. In what order

Each step ends with something you play. Nothing goes on until you say the last one was fun.

| Step | What | The question for you |
|---|---|---|
| **A. Two weeks of spring** | Endless days, purse, crate and tally, hearts. **Post, Fishing, Baking, Gardening** up to level 6 with Halla, Eino, Aino and Saga. Requests, weather, first upgrades | *Did you want one more day?* |
| **B. The other four** | Bees, Making, Finding, Moving; the collection book; the first town project; the market | Which skill did you leave alone? |
| **C. Levels 7–10 and summer** | Last lessons, friends' Stamps, first season change, festivals, birthdays | Does day 25 feel different from day 5? |
| **D. Autumn, winter, the Hill** | The later skills, one or two at a time | – |

**Step A is done when:** bots reach the first upgrade by day 4 and never go three days without something new; no two of 14 days have the same requests, event and weather; the old week still plays; full test suites pass; you have played it.

## 15. Risks

- **It turns into chores.** Then the round gets shorter and upgrades take work away: rain barrels, a trap that fills by itself, the stray carrying a letter.
- **People repeat themselves.** This is what most often breaks a life sim. Lines are not used twice within ten days, and the checker reports who runs out.
- **Too wide, too thin.** Hence four skills first.
- **One way earns far more than the others.** The bots show it.

## 16. My assumptions; tell me if you disagree

1. Hearts are visible, and never fall.
2. Daylight is the only limit, no energy.
3. A season is 14 days, not 28.
4. Three friends' Stamps at a time, and the delivery tree; not the round's Stamps.
5. No romance for now.
6. For one player for now.
