# Story mode: research and plan (for review)

> **Superseded for gameplay and milestones by `G1-gameplay-plan.md`.** Kept for the research, sources and technical detail.

Status: **built as M40 (2026-12-25)**, in the shape that `G1-gameplay-plan.md` gave it. Plan written 2026-12-22. The questions in section 12 are answered; the skill tree in 5.2b waits for a yes. Asked for: "Every day feels the same and the stamps don't feel different from each other. Moves that allow grappling sound good too. ... enriched into a story mode with RPG elements, deep lore between districts, mystery, meaning of life, stories between couriers intertwined. Something like Dragon Age: Origins, with great lore, flexible gameplay, politics, choices."

**This file has no story spoilers.** The mystery's answer, the choices and the endings are in `S0-story-bible-SPOILERS.md`. You can review the plan without reading it.

## 1. The answer in short

- **Yes, the engine can carry it.** About two thirds of what a story mode needs already exists (section 3). What is missing: story state, conditions on dialogue, staged scenes, companions, and hands-on set pieces.
- **The game already contains the start of the plot.** Nobody planned it as one story, but about 20 existing lines about Ragnar, the lost postmaster, fit a single mystery with very little changed. The question is in his third letter: *why did every route to Onni break at once?*
- **The RPG verb is not fighting. It is deciding what to do with a letter:** deliver it, hold it, return it or open it. It uses the thing the game is already about.
- **A story does not cure sameness by itself.** If the play between scenes is still "carry A to B", it will bore you with better dialogue. So the first milestone is not story: it is the grapple, and Stamps that change the rules. The story then uses both.
- **Build one origin to the end of its first act, play it, then decide about the rest.** Full size is roughly eight times all the dialogue in the game today.

## 2. What the research says

| Game | What it does | What we take | What we leave |
|---|---|---|---|
| **Dragon Age: Origins** | Six playable origins; people from yours come back later as friends or enemies [1][2]. Companions approve or object, and may leave [3]. At the Landsmeet, nobles you helped earlier back you in the vote [4]. | Five courier origins, companions with opinions, districts to win over in any order, and one big vote where earlier help counts. | Combat, gifts that only raise a number (a GDC review calls most of them empty [2]), and romance. |
| **Hades** | Lines sit in a pool with a priority and conditions; the game says the most fitting one next [5]. The writers found it hard to track by release, with no view of how events connect [6]. | Priority and conditions, **plus a checker from day one**. | 20,000 lines. |
| **Storylets** (Failbetter, Emily Short) | Small scenes, unlocked by state, each changing the state. Easy to start broad and add specific ones later [7]. | The format for every story scene. | Showing the player long lists of open scenes. |
| **Branch and bottleneck** (S. K. Ashwell) | Paths split, then meet again, and remembered state makes the meeting feel different. Without that state, the choices are erased [8]. | The shape of each act. It is the only one a small team can finish. | A true branching tree. |
| **Citizen Sleeper** | Made mostly by one person: few mechanics, "clocks" for progress and deadlines, and failure as part of the story [9]. | Clocks shown as dials; nothing ends in "game over". | Dice. |
| **Pentiment** | One small town over 25 years. The game never confirms who did it; you live with whom you accused [10]. | Consequences seen in a community; some questions stay open. | |
| **Spiritfarer** | "A cozy management game about dying", built around care; most characters were drawn from people the team knew [11]. | Proof that cozy and serious can share a game, and that a **chore can be the act of love**. | |
| **Real mail history** | Åland's farmers were obliged to carry the Stockholm–Turku mail over sea and ice, hauling boats across floes. From 1682 travellers had to give way to the post horn [12]. | Texture for the lore: the duty, the horn, the ice crossing. | |

**On sameness in roguelites:** two hundred pickups still feel the same if most are small stat bumps; what counts is how many decisions really differ [13].

**How far to trust this:** I worked from search summaries, not from the full talks and papers. The Landsmeet details come from fan wikis and forums, and [13] is a developer blog. Nothing here is a measurement of our players.

### Our own numbers, and a correction

I told you earlier that very little in the Stamps changes what your hands do. I have now counted, and that was too harsh:

| Of 201 Stamps you can pick | |
|---|---|
| Change only a number (tips, speed, drift, range) | 111 |
| Switch on a rule | 90 |
| ...of those, a new move or a new way to hand over mail (my reading) | about 20 |
| **Make you give something up** | **0** |

- Subclasses are not in this count: turning one on does cost something (Rush loses street runs and satchel room). That trade is why they feel different, and what Bargains copy.
- The last line is the real finding. No Stamp has a cost, so no pick is a decision about *how to play*, only about how much.
- Day cards: 18, but each one changes the weather, the place or the pay. The job never changes. That is the same mistake `R-gameplay-variety-research.md` found in M26.

## 3. What the engine already has

| Story mode needs | We have | Missing |
|---|---|---|
| A cast | 60 townsfolk with looks, routines, homes and stories; 5 couriers, each with letters from their past | A few new people (the company's agent, families from the origins) |
| Conversations | Lines plus up to 3 replies, the most specific fitting line wins, clock pauses while you talk | Conditions on story state; replies that change it; branches longer than one reply |
| Quests | Carry, visit, talk again, riddle addresses, chains | Two ways to finish; steps that aren't walking |
| A world with districts | 8 districts, 3 of them streamed regions, travel, start-in-district | The places changing with your choices |
| Clues | Letters, quest log, Album | A "What I know" page |
| Weather, events | Fog, snow, gale, ice, lantern crowds, parades, bridge works | Triggering them on cue |
| Companions | Pets that follow, path-find and carry | The same for people, and what they say |
| Consequences | Restored places change the map | Smaller, more frequent marks |
| Endings | Postcards with a snapshot | Epilogue cards built from what you did |
| Conversation staging | Portraits, faces, expressions | A camera that frames two people |

## 4. The story, without spoilers

**Premise.** Forty years ago every route into Onni closed in one winter. Everyone knows the reasons: fog, ice, a broken road. Ragnar the postmaster went out to mend them and never came home. You are the first new courier in a long time, the routes are opening again, and old mail is coming in. Some of it does not fit the story everyone tells.

**The question underneath** is about the post, so it can be asked by playing: *what do we owe people we would rather not hear from?* Around it: whether a truth that comes too late should still come; whether a life of small rounds is enough; whether leaving is the same as abandoning. No character gives the answer. They disagree, for good reasons.

**Politics.** The open routes are suddenly worth something. Three sides want them, and each is right about something:

| Side | Wants | Right about | Wrong about |
|---|---|---|---|
| **The Post Office** (Halla, Hilda) | One post for everyone, however far | Nobody should be too small for a letter | It can't pay for it, and it isn't telling you everything |
| **Coast Line** (Mr Lindqvist, who already offered Bruno a job) | Fast vans, new jobs, no stops that lose money | The outer villages need work and medicine now, not a promise | What happens to a place when the last stop closes |
| **The Outer Routes** (Fog Point, the Skerries, Chinatown) | To run their own mail | The town forgot them for forty years | Alone, each is one bad winter from silence |

**Shape:** origins, then a free middle, then one vote.

1. **Origin (1–2 days).** Your courier's last day in their old life, and the reason they left. You play a different person in a different place.
2. **Act 1: The round (about 5 days).** Onni, the people, the first letter that doesn't fit.
3. **Act 2: The routes (about 12 days, any order).** Four outer communities, each with a problem that has two decent answers. What you settle in one changes the next.
4. **Act 3: The Moot (about 4 days).** Midsummer. Each district has a vote on who carries the mail. They judge what you did, what you found out, and whom you told.
5. **The last round,** then epilogue postcards, one per person you affected.

**Five origins that cross.** They already have the material in their letters:

| Courier | What they carry | Whose story it runs into |
|---|---|---|
| Ronja | Her grandfather's one undelivered letter, addressed to Onni | Mrs Pip; the company that replaced his round with a van |
| Kai | The one throw that lost everything | Someone in Onni who has lived forty years with one mistake |
| Wilma | A village that passed its mail hand to hand over a river | Chinatown and the pass: the *other* side of the closed road |
| Bruno | The removal firm he walked out on | Coast Line: he knows what is in the crates |
| Siri | A friend she left without a word | Everyone Ragnar left without a word |

- You play one. The other four are in town, with their own opinions, and each knows a piece you don't.
- One can come along each day. They bring **their move** (Kai catches, Bruno shifts what blocks the way, Siri goes ahead over the roofs, Wilma's dog tracks), so whom you bring changes how a day is played as well as what is said.
- No single origin shows the whole truth. That is the reason to play a second.

## 5. How it plays

### 5.1 The letter decision
At some deliveries (about 25 in the whole story), Interact opens a choice:

- **Deliver** it, whatever it does to them.
- **Hold** it. It stays in your satchel and **takes a slot until you decide**. Things you put off get heavy.
- **Return** it to who wrote it.
- **Open** it. You learn something, and the seal shows that you did.

### 5.2 RPG systems, kept small

| System | Rule |
|---|---|
| **Four ways:** Heart, Wit, Nerve, Craft | They grow from what you do, not from points you spend. A reply marked with one opens when it is high enough. The main path never needs one. |
| **Trust** (companions) | Shown in words ("Bruno is wary of you"), never as hearts. M30 removed friendship because it was a number that did nothing; here, trust decides who stands up at the Moot, and who leaves. |
| **Standing** (the three sides) | Three dials on the story page. |
| **Moves** | Earned from people, not a shop: the grapple comes from Henrik the rope-maker. |
| **What I know** | A page of facts and who told you. Facts are what you can say at the Moot. Two facts can contradict each other. |
| **Losing** | You can't. Missing a delivery or a deadline is remembered and the story goes on. |

### 5.2b Skills: a tree in the story, Stamps in rounds (built, 2026-12-24)
> **As built** (the owner asked for an RPG's tree with prerequisites and progress): three branches (road, post, people), 20 skills with one to three ranks, prerequisites by rank, two pairs that close each other, **experience and levels** (this replaces "no XP" below; nothing can be ground, as everything gives it once), about two points a day. The people branch opens replies and shows who leaves something out; the ways of section 5 are folded into it. No Stamp slots. Rules: `src/sim/storyskills.ts`; the tree: `src/data/storyskills.json`. What follows is the proposal.

Asked: should story mode unlock skills like a normal RPG, or the way rounds do?

**A tree.** Stamps are drawn by luck and lost at the end of a round, which suits a run you replay. A story is one long character: progress should stay, and be chosen.

- **Three branches per courier, about 12 skills.** Two branches are the courier's existing subclasses (starter, bonus, capstone and mastery become the steps). The third is moves everyone can learn: glide, double jump, dash, Hook, swing.
- **You can't have everything:** about 8 points in one origin. The top skill of one subclass branch closes the top of the other. Mixing the lower halves gives today's hybrid bonus.
- **Only skills that change what you do.** No "+5% speed" steps; that is the Stamp problem again.
- **No XP and no grinding.** A point comes with each chapter and each settled community. Moves are taught by a person, in a scene (Henrik teaches the Hook).
- **You can change your mind:** points can be moved on a quiet day, free.
- **Stamps stay, small:** three slots, filled each evening from Stamps found in the story, to prepare for tomorrow's kind of day. No shop, no rarity, no draw.
- **Ways are separate** (Heart, Wit, Nerve, Craft): the tree is what your courier can do, the ways are who they are.
- **Rounds don't change,** and a skill learned in the story doesn't carry into them, so ascension stays fair.

Effect on M37: the Hook is built as steps from the start (pull, pull things, swing), so a Skill Stamp and a tree step can both switch them on.

### 5.3 Days that differ: seven shapes
**Rule: no two days in a row share a shape.** Each must pass the test from the variety research: *does it give you a new thing to do with your hands or your head?*

| Shape | What you do | Built from |
|---|---|---|
| **The round** | A normal delivery day, with story mail in it. At most half of all days. | Exists |
| **The climb** | Get one thing to the top of somewhere: grapple, glide, wall kick. No clock. | Grapple, mantle |
| **The follow** | Keep someone in sight without being seen, over the roofs | Routines, the Secret trait's line of sight |
| **The question** | Work out who, where or when from routines, handwriting and contradicting accounts | Riddle addresses, routines |
| **The storm** | Ropes, lamps and people to bring in before the sea does. You can't save all of it, and you choose | Gale, spray, grapple, carry |
| **The hand-over** | A chain of people passing mail across a gap; you place them | Throw, catch, companions |
| **The quiet day** | No parcels. Walk, sit, talk, help cook. | Routines, home evening |

The storm, the climb and the hand-over also go into ordinary **rounds**, one on day 3, so this helps the game you play now.

## 6. The grapple: the Mail Hook

`R-mobility-and-care.md` advised against "grappling hooks anywhere", because they ignore the town's shape. That still holds, so this one **only catches fixed hooks**: lamp brackets, bell frames, cranes, masts, pulleys. The town becomes a set of lines to read.

- **Tap:** pull yourself to the hook and fly off with the speed you had. **Hold:** hang and swing; let go to launch.
- Reach about 12 m, chosen within a cone where you look, and only with a clear line. The hook you would catch glows.
- **It also pulls things to you:** loose parcels, crates, a boat's mooring line.
- **Fragile mail:** pull yes, swing no. It keeps its identity without a flat ban.

| Courier | Difference |
|---|---|
| Siri | Swings further and keeps her chain while in the air |
| Bruno | Too heavy to be pulled far; pulls heavy crates and stacks to himself instead |
| Kai | Hooks a parcel in flight, his own throw included |
| Ronja | Leaves a line behind for 20 s that anyone can ride |
| Wilma | Pets ride the line too |

**In the code:**
- A new state in `updatePlayer` beside the mantle. The rope is a distance limit, the same maths as the two-person parcel's tether; no physics joints.
- `hooks` in the level data, 8–15 per district, placed by `tools/layout.py`. Each can need a rank, so the cliffs stay gated.
- A new button bit (there is room) and two fields in the player snapshot, so protocol 33. Guests predict it because they run the same function.
- Controls: V or the right mouse button. On a pad every good button is taken: Hook gets Y and Ping moves to R3.
- **Risk:** swing feel. The sources agree it is the hard part [14]. So the pull ships first, and the swing only if it feels good in your hands.
- In rounds it is a Skill Stamp, like the double jump.

## 7. Stamps: Bargains

- **A new kind, "Bargain": it changes a rule and costs you something.** At most two per book. The shop always shows at least one, and at least two of its five Stamps switch on a rule instead of adding a number.
- First ten (names and numbers to tune):

| Bargain | You get | You give up |
|---|---|---|
| Hook and Line | The Hook hands mail over at a distance | No dash, no sled |
| Open Hands | Carry two parcels at once, of any kind | No satchel |
| Night Owl | Golden hour lasts half the day | Tips pay nothing before it |
| Blind Post | +2 stars on every delivery | Names are hidden until you ask someone |
| Last In, First Out | Each delivery in order pays double | Only your newest parcel can be delivered |
| Hot Coals | Nothing cools while you keep moving | All your mail is hot |
| Storm Contract | Gusts refill your dash and glide | It is a gale every day |
| Slim Pickings | Every parcel pays triple | Half as many, each with two traits |
| Paper Wings | Glide from any height, never tiring | Heavy mail can't be carried |
| On Credit | 120 coins now | Sunset takes 40% of your tips |

- **Not in this step:** thinning out the 111 number Stamps. Merging them would probably help too, but it touches saves, the Album and the balance, so measure Bargains first.

## 8. Technical plan

- **Story state is pure sim:** `src/sim/story.ts`, with facts, ways, trust, standing, clocks, held letters and the day's shape. No Three.js, seeded, one code path for solo.
- **Scenes are data:** `src/data/story/*.json`. Each has an id, a place and cast, conditions, a priority, lines, replies with effects, and once or repeatable. `pickTalk` already picks the most specific fitting line; it gains priority and story conditions.
- **Writing format:** long branching scenes are miserable to write in JSON. A small text format in `story/` is compiled by a `tools/` script, as the help page is today. I looked at **ink**: free (MIT) and good [15], but it keeps its own state beside ours, and the host, guests and save all need that state. Our own is simpler here.
- **A checker, in the unit tests** (the Hades lesson): every scene can be reached, every fact used is set somewhere, no conversation is a dead end, every combination of the big choices reaches an ending, and nothing takes more than three replies.
- **Story bot:** plays each origin to the end making random choices, over many seeds.
- **Save v26:** one story slot per origin, apart from rounds, with a migration. Stamps, coins and ascension don't cross over; finishing an origin unlocks a Keepsake and an outfit for rounds.
- **Solo first.** Co-op story is out: who gets to choose is its own design problem.
- **Load:** story text is fetched only when story mode opens. CI already takes about 45 minutes, so story checks go in the fast unit tests, with one browser test.

## 9. Size

| | Now | First slice (M38) | Whole story |
|---|---|---|---|
| Dialogue | about 7,600 words | +8,000 | about 60,000 |
| Big choices | 0 | 2 | about 12 |
| Letter decisions | 0 | 4 | about 25 |
| Story days | 0 | 5 | about 25 per origin, most of them shared |
| Day shapes | 1 | 4 | 7 |

These are targets, not measurements. Writing quality is the main risk, more than code.

## 10. Milestones (one per session)

> **Proposed change, waiting for a yes:** `R-collect-loop-research.md` puts animals (M38) and district challenges (M39) before the story slice (M40), and lets the evening choice of an animal replace the three story Stamp slots in 5.2b.

| | What | Done when |
|---|---|---|
| **M37** | **Mail Hook (pull) and 10 Bargains, in the rounds you play now** | Hooks in all 8 districts; a bot crosses a hook line in each; Bargains in the shop; balance run within 5 points of today's win rate; **you have played it and say days feel different** |
| **M38** | **The slice:** story engine, checker, Ronja's origin and Act 1's first three days; the climb, the question and the quiet day | A bot finishes it every way; you play it start to end |
| **Gate** | **You decide:** go on, change it, or stop | If you stop here, the game still has M37 and a finished short story |
| M39 | Swing; the storm, the follow and the hand-over, in rounds too | |
| M40 | Rest of Act 1; companions; trust | |
| M41–M44 | One outer community each, with its two outcomes | |
| M45 | The Moot, the last round, the epilogue | One origin complete |
| M46–M49 | One more origin each | |

**Why this order:** M37 answers both of your complaints even if story mode is never built. M38 is the cheapest honest test of whether this can be good.

## 11. Risks

- **Tone.** The pillar "nothing fails hard" and a plot about guilt can pull apart. Rule: the past may be sad; the present is always kind to the player. No deaths on screen.
- **Two games in one.** Story and rounds share movement, people and places, but not balance.
- **Chinatown.** A story about who was left out of the town's history needs care. No mystical elders, no accents, people with ordinary faults. Best read by someone who knows that culture before it ships.
- **Existing lines** become canon. About 20 need checking, a few need a changed word.
- **Repetition across origins.** If the shared middle reads the same a second time, build fewer origins and make them deeper.

## 12. Decisions (2026-12-22)

1. **Order:** M37 first, the Hook and Bargains.
2. **First origin:** Ronja.
3. **Tone:** several endings, warm or bitter, decided by what the player does. None is marked as the right one.
4. **Clock:** none on story days, except rounds and storms.
5. **Spoilers:** the owner stays unspoiled. Story decisions are made in the bible without asking. Nothing from it goes into chat, `CHANGELOG.md`, PR text, commit messages or test names; they say "story scene 12", not what happens in it.

**Open:** the skill tree (5.2b).

## Sources

1. [PC Gamer: choosing your origin in Dragon Age: Origins](https://www.pcgamer.com/au/games/rpg/great-moments-in-pc-gaming-choosing-your-origin-in-dragon-age-origins/)
2. GDC narrative reviews of Dragon Age: Origins, 2014: [Truesdell](https://media.gdcvault.com/GDC2014/GameNarrativeReview/Truesdell_Zachary_DragonAgeOrigins.pdf), [Beem](https://media.gdcvault.com/GDC2014/GameNarrativeReview/Beem_Mariah_DragonAgeOrigins.pdf)
3. [Characters of Dragon Age: Origins](https://www.wikipedia.org/wiki/Characters_of_Dragon_Age:_Origins)
4. [Possible Landsmeet Outcomes](https://dragonage.fandom.com/wiki/Possible_Landsmeet_Outcomes), [The Landsmeet Mechanism](https://dragonage.fandom.com/wiki/Forum:The_Landsmeet_Mechanism) (fan wiki)
5. [Film Stories: Hades vs Pyre](https://filmstories.co.uk/?p=83138)
6. [GameSpot: Hades writer on script philosophy](https://gamespot.com/articles/hades-writer-explains-script-philosophy-after-player-discovers-incredible-detail/1100-6482650/), [GDC 2021 talk announcement](https://gdconf.com/news/dive-dialogue-hades-gdc-2021)
7. [Emily Short: Beyond Branching](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/), [storylets](https://emshort.blog/tag/storylets/)
8. [Standard Patterns in Choice-Based Games](https://heterogenoustasks.wordpress.com/2015/01/26/standard-patterns-in-choice-based-games/)
9. [Game Developer: how Citizen Sleeper was inspired by tabletop RPGs](https://www.gamedeveloper.com/business/how-citizen-sleeper-was-inspired-by-tabletop-rpgs-and-gig-work)
10. [PC Gamer: don't expect to know if you ID'd the right killer](https://www.pcgamer.com/au/in-obsidans-murder-mystery-pentiment-dont-expect-to-know-if-you-idd-the-right-killer/), [Game Developer: the value of small storytelling](https://gamedeveloper.com/design/the-value-of-small-storytelling-in-obsidan-s-next-rpg-pentiment)
11. [Spiritfarer](https://en.wikipedia.org/wiki/Spiritfarer), [GameSpot: Spiritfarer's creative director](https://gamespot.com/articles/spiritfarer-creative-director-when-creating-art-you-have-to-be-vulnerable/1100-6494493/)
12. [Finnish Postal Museum: Post roads](https://postimuseo.fi/verkkonayttelyt/postitiet/en/1.html), [Stockholm–Turku mail route](https://en.wikipedia.org/wiki/Stockholm%E2%80%93Turku_mail_route)
13. [Overbaked Studio: What makes a good roguelike?](https://overbaked.studio/blog/what-makes-a-good-roguelike/)
14. [Bugnet: how to implement a grappling hook](https://bugnet.io/blog/how-to-implement-a-grappling-hook), [Coding grappling hooks](https://coolasjake.github.io/projects/grappling-hooks.html)
15. [inkjs](https://www.npmjs.com/package/inkjs)
