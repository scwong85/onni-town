# Research: more varied, more fun play than fetch quests (no implementation)

Status: research, 2026-12-17. Followed by `R-evening-loop-research.md` and `G1-gameplay-plan.md`, where the later building came from.

## 1. Why M26 failed

The three scenario days changed **where** you could walk and **when**. They did not change **what you do** from minute to minute. You still picked up A, carried it to B, and pressed Interact.

- **The balance bot already showed this.** It teleports between stops, and gates and darkness cost it nothing. If a bot can ignore a scenario, so can a player.
- **Tide Table:** the bridges already cross the canal, so the tide never mattered. A sandbar to the Skerries would only repeat the snow-day ice path.
- **Relocation Day:** it was more fetching. Ronja, Wilma and Bruno already do that well.
- **Blackout:** it was a sight rule, carried by visuals that did not work (section 4).

**Test for every idea below.** Does it give the player a new thing to do with their hands or their head in the moment? If it only moves the goalposts, drop it.

## 2. What other games do (what the research found)

| Game | What keeps it fresh | Lesson for Onni |
|---|---|---|
| Overcooked 1/2 | Each level starts from "how should players act here". The layout often **changes mid-level** (a ship tilts, ice floes drift). The scoring pushes players into **separate roles**. Levels are hand-made, not random. | A twist must force a new action, and in co-op a new split of jobs. Fewer, hand-made set pieces beat many random modifiers. |
| Easy Delivery Co. | **Packages act like real objects.** A quiet mystery runs under the routine. Light route planning under money pressure. | The parcel itself can be the interesting part, not just the address. |
| Mail Time, Kiki's | Deliveries are **personal**: every letter adds a bit of the world. The rhythm of the route is the reward. | Story chains through the mail give variety without new systems. |
| Untitled Goose Game | A **to-do list with many ways to solve each task**. Each NPC **cares about some things and reacts** when they are upset. | Open-ended tasks plus NPCs who react give surprises that are made, not scripted. |
| A Short Hike, Lil Gator Game | **Getting lost is part of the game.** Side paths and odd characters reward detours. Movement is fun on its own. | Reward wandering: secrets, shortcuts, odd one-off characters. |
| Death Stranding | **Terrain and cargo condition** decide your route. Graded on time, weight and condition. Things other players build **stay in the world** and help you. | Physical cargo, and helpers you build that last, make routes interesting. Critics also say the loop gets repetitive after a few hours, so it needs variety around it. |
| Spiritfarer | Many small activities, with **each character's requests as a roadmap**. Critics found the minigames repetitive once ground. | Variety from characters works, but a minigame repeated 50 times is a chore. Keep each one rare. |
| Wanderstop (GDC talk) | Some friction is deliberate, even in a cozy game. | A little gentle pressure (a melting ice cream) is fine. Failing must stay soft. |

## 3. Directions, ranked

### A. Parcel personalities: the parcel changes how you move (top pick)

The parcel itself sets the challenge. It reuses carrying, throwing and the five couriers, and every courier handles each type differently.

| Parcel | What you do differently | Courier angle |
|---|---|---|
| Wobbly cake | A balance meter. Jumps, ramming and stairs tip it. A tipped cake arrives as "slightly squished" (fewer stars), never lost. | Siri's glide is smooth; Bruno must walk it. |
| Hot soup / cold ice cream | A gentle timer you can see (steam, drips). Shade and the sun change how fast it goes. | Ronja's rush matters; Kai can throw it ahead to a friend. |
| Live goat, duckling, cat | It walks off if you put it down. You herd it, or lure it with a snack. | Wilma's pets herd it; Bruno can carry two. |
| Balloon bundle | It lifts you: longer jumps, floaty falls, and gusts push you. | Siri soars higher; Bruno is too heavy and walks it. |
| Very long item (ladder, rug) | It turns in doorways and bumps walkers. Two people can share it. | A co-op duo item that needs teamwork. |
| Secret letter | Do not let the recipient's nosy neighbour see you. They have the Goose-style cone of vision. | Pets can distract the neighbour. |

Why it beats M26: it changes the verb on every delivery, not one day. It is content in JSON (a `behaviour` field per parcel), a few at a time. It works in solo and co-op.

### B. "Who is it for?" deliveries: light detective work through townsfolk

There is already a riddle card ("Chat with townsfolk to find out"). Build on it with the routines system:

- **Clue addresses.** "For the lady with the red umbrella who feeds the ducks after lunch." You watch the town, ask around, and recognise someone.
- **Wrong door, kind ending.** Give it to the wrong person and they help: "Not me, try my sister at the bakery."
- **Pen-pal chains** that run over days: two townsfolk write to each other through you, and their story moves on (Mail Time, Kiki's). This needs dialogue only, no new systems.
- **NPC reactions** in the Goose style: each townsperson cares about something (their garden, their nap, their cat), so how you deliver changes the reaction.

This is cozy by nature, uses existing NPC routines and friendship, and makes the town the puzzle.

### C. Co-op set pieces with roles (Overcooked lesson), solo-friendly

A few hand-made events, each one forcing a different split of jobs. Solo uses pets or a stand-in.

- **Relay delivery:** a parcel that must keep moving. Throw it to a friend, glide it, hand it off (Kai to Siri). It lands with chain bonuses.
- **Market morning:** one courier at the stall sorts and throws, the others run. Mid-way the stall moves (the Overcooked mid-level layout change).
- **Wedding / parade:** flowers from five gardens must all arrive together. You plan, then move as a team.
- **Gull thieves:** seagulls snatch a loose parcel, and you chase them over rooftops. It is a cozy antagonist, not a punishment.

Each is a rare event: once a round at most, so it stays special.

### D. Things you build that stay (Death Stranding lesson)

Spend coins or Goodwill on a plank, a rope swing, a ladder or a zipline in a chosen spot. It stays for the round, or for good in free play. Co-op builds together. This makes route planning **visible and owned**. It is also the honest version of the Sorting table: you plan by changing the town, not by filling in a form.

### E. Wandering rewards (A Short Hike lesson)

- Hidden "lost mail" in odd places, with the clue on the letter itself.
- One-off odd characters on rooftops and islands who give a strange delivery.
- Stamp book entries for finding secrets.

Small, cheap and good for coziness. It pairs with B.

### Not recommended

- More map gates or timers on their own (the M26 lesson).
- Random daily modifiers that only change numbers.
- Any minigame that repeats every day (the Spiritfarer lesson).

## 4. Blackout and lighting: what is possible

**What the game does now.** The town's lamps are **decorative only**. They use a glowing (emissive) material, plus additive halo sprites and ground "pools" painted on. There are no real lights; `decor.ts` says so: "no real lights: cheap on phones". The Blackout attempt added 4 real point lights at intensity 70 on top of those pools, a sky that was not dark enough, a gold sky beam and rings. That is why it looked over-bright and broke immersion.

**Dynamic lighting is possible**, but every real light costs something on every pixel in three.js's normal (forward) renderer:

- **A few real lights.** About 4 to 8 point lights near the player, with no shadows, are fine even on phones. Each light with shadows costs 6 extra renders, so avoid shadows on lamps. Forum reports put the practical limit at around 15 per device without special techniques.
- **A light map for all 48 lamps.** A small top-down "light texture" of the town is redrawn on the CPU only when a lamp changes (a soft circle per lit lamp). The ground and building shaders darken by it. It is cheap on phones, lights every lamp at once, and a lamp going out dims exactly its patch. This is the standard pattern for night scenes: baked or mapped light for many lamps, plus a few real ones for warmth near the camera.
- **Clustered (Forward+) lighting or WebGPU** handles dozens of real lights, but it needs custom shader work. Too heavy for this game now.

**If Blackout comes back:** it would be a real night, with a moonlit blue ambient, the light map for the lamps and 4 low-intensity warm point lights near you. No sky beams. A lamp that is out would show itself in the world instead: a sputtering flicker, a spark sound, a moth. It still needs a verb (A or B above, for example a lantern parcel you carry that lights your way) before it is worth building.

## 5. Suggested next step (when you want to build)

1. **Prototype A** with two parcel types (wobbly cake and the goat) on ordinary days. Play-test for one session. Pass if players change how they move and laugh at least once.
2. **Prototype B** with five clue addresses and one pen-pal chain, written in JSON.
3. Only after that, pick one set piece from C.

Each step gets a small plan for review first, as usual.

## Sources

- [Overcooked 2 interview (Push Square)](https://www.pushsquare.com/news/2018/08/interview_chewing_the_fat_with_overcooked_2_developer_ghost_town_games)
- [Overcooked: How Design Creates Teamwork (Super Jump)](https://superjumpmagazine.com/overcooked-how-design-creates-teamwork)
- [Ghost Town Games interview (Cane and Rinse)](https://caneandrinse.com/ghost-town-games/)
- [Game Maker's Toolkit on Overcooked (transcript)](https://amara.org/videos/1kyGmzeQjsv6/en/2301030)
- [Overcooked review (Twinfinite)](https://twinfinite.net/pc/overcooked-review/)
- [Easy Delivery Co. review (Nintendo World Report)](http://www.nintendoworldreport.com/review/75553/easy-delivery-co-switch-review)
- [Easy Delivery Co. review (LadiesGamers)](https://ladiesgamers.com/easy-delivery-co-review/)
- [Best games about delivering things (Hardcore Gamer)](https://hardcoregamer.com/best-games-about-delivering-things/)
- [Untitled Goose Game, Road to the IGF (Game Developer)](https://www.gamedeveloper.com/game-platforms/road-to-the-igf-house-house-s-i-untitled-goose-game-i-)
- [Untitled Goose Game review (PC Gamer)](https://pcgamer.com/au/untitled-goose-game-review)
- [A Short Hike, Road to the IGF (Game Developer)](https://www.gamedeveloper.com/disciplines/road-to-the-igf-adam-robinson-yu-s-i-a-short-hike-i-)
- [Lil Gator Game (Wikipedia)](https://www.Wikipedia.org/wiki/Lil_Gator_Game)
- [Lil Gator Game review (Siliconera)](https://www.siliconera.com/review-lil-gator-game-is-a-love-letter-to-a-short-hike-and-botw/)
- [A design discussion on Death Stranding (Game Developer)](https://www.gamedeveloper.com/design/a-design-discussion-on-death-stranding)
- [Death Stranding review (Game Informer)](https://www.gameinformer.com/review/death-stranding/death-stranding-review-the-wanderer?amp)
- [Death Stranding Editors' Choice (PlayStation Blog)](https://blog.playstation.com/2019/12/21/editors-choice-death-stranding-delivers-an-addictive-open-world-journey/)
- [Spiritfarer review (NME)](https://www.nme.com/reviews/spiritfarer-review-a-beautiful-management-game-about-dying-too-mired-in-frustrating-busywork-2732038)
- [Spiritfarer review (Game Informer)](https://Www.Gameinformer.com/review/spiritfarer/spiritfarer-review-the-long-way-home)
- [Wanderstop GDC session listing](https://schedule.gdconf.com/session/the-tension-designing-for-discomfort-in-wanderstop/913699)
- [Optimizing point lights (three.js forum)](https://discourse.threejs.org/t/optimizing-point-lights/36153)
- [Point lights and performance, revisited (three.js forum)](https://discourse.threejs.org/t/point-lights-and-performance-revisited/49316)
- [Many lights in a city game (three.js forum)](https://discourse.threejs.org/t/performance-when-handling-large-number-of-lights-in-a-city-game/11802)
- [Three.js PointLight performance impact](https://salivity.github.io/three.js/article/three-js-pointlight-performance-impact)
