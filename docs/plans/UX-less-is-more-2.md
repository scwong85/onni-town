# Less is more, part 2: fewer interruptions, more play

Status: **research for review, 2026-12-20. The cuts agreed from it were built as M30 (`M30-stars-only-rounds.md`).** Part 1 (`UX-less-is-more.md`, M29) cleared the screen
while walking. This part looks at the next layer of load: how often the game stops you, how many numbers it asks you to
track, and how many screens sit between two days. It also asks the other half of the question: what makes a day *fun*,
not only calm.

## 1. Where M29 left things

While walking, the screen now shows the clock, the Deliver-to card, edge arrows and one message, and an e2e test keeps
it that way. Mechanics that did nothing (the thermometer, the Seagull raid, Bridge works on a side bridge) were made into
rules you can feel, or removed. Finds have a place, and days 1–5 of free play teach one thing each.

What M29 did not touch is the load *around* the walking: the pauses, the menus and the scores.

## 2. What the game asks of a player today

Counted from the code and `docs/HELP.md`.

### 2.1 Stops in the middle of the day

- **A Stamp pick every 3rd delivery** (`world.ts`: `deliveries.length % 3 === 0` opens a draft), in rounds and in free
  play, plus one at dawn. Time stops; the player reads three Stamp cards out of 215 and picks one (or skips for 10 coins in
  free play). A day with 15–20 deliveries means **5–7 picks in 300 seconds**: a modal roughly every 45 seconds, each asking
  for the most reading the game ever asks for.
- Dialogue with senders and favour givers, the shop counters and the Dispatch board also stop the day, but the player
  chooses those.

The draft is the one stop the player does not choose, and it comes most often. It breaks the flow at the moment the
player is doing well (a delivery just landed), and it pulls them out of the town into a card game.

### 2.2 Numbers to keep in mind

| Number | Where it matters |
|---|---|
| Warmth | The round's score (spent on nothing). In free play it is *spent* on rank tests and restoration. |
| Coins | The evening shop, town shops, skipping a draft. Reset each round. |
| Post stamps | Kept for good; restoration and meta unlocks. |
| Goodwill | The round's lives (starts 10). |
| Stars | Per delivery, 1–3; feed Stamps and Goodwill. |
| Friendship | Per townsperson; favours and lines. |
| Pages / slots | How many Stamps fit. |
| Chain | Tip multiplier up to ×2.0. |
| Rank, Ascension | Long-term progress. |

That is nine running numbers, and one word (Warmth) means "score" in one mode and "money" in the other. Cozy games that
feel light usually have one thing you earn and one thing you spend.

### 2.3 Screens between two days

- **Rounds:** Results → Shop → Tomorrow (pick a day card) → Dawn pick → Briefing → play. Five screens before the next day
  runs.
- **Free play:** the evening page has six tabs (*Your day, Stamps, Stamp store, Couriers, Town, Wardrobe*) plus Home.

### 2.4 Breadth that arrives at once

Five couriers, ten subclasses, 215 Stamps, 36 combos, 10 flourish lines, Ascension 0–15, three regions, favours, quests,
turf, festivals, pets, gear, cosmetics, Home, album, badges, commissions and trophies. All of it is good content; the
question is only *when* a player meets it. A new save already has 169 of the 215 Stamps in its pool (see §4 item 6).

## 3. What other games do

- **Teach in layers.** Depth should come from things combining, not from things to memorise up front, and the best
  roguelites teach through the design, not through tutorial text
  ([Bad beginnings, Gameroom](https://gameroom.substack.com/p/bad-beginnings-solving-roguelikes);
  [UX flows and tutorials, Wayline](https://www.wayline.io/blog/rogues-doom-ux-flows-save-tutorials);
  [gradual tutorials through meta progression](https://notes.hamatti.org/Gaming/Video-games/Meta-progression-with-gradual-tutorial-in-roguelike-games)).
- **Meta as variety, not power.** Balatro's unlocks add new decks and cards rather than stronger base numbers; Hades adds
  power. Both work, but a game should pick one stance
  ([meta as variety, not power](https://saschb2b.github.io/game-mechanics/concepts/meta-as-variety-not-power);
  [roguelite meta progression](https://bugnet.io/blog/how-to-design-a-roguelite-meta-progression)).
- **A familiar core with few numbers.** Balatro keeps poker at the front and avoids "tons of health bars or attack
  numbers" ([TouchArcade interview](https://toucharcade.com/2024/03/18/balatro-interview-mobile-port-localthunk-dlc-plans-updates-new-jokers-demo-feedback/);
  [Game Wisdom on scaffolding](https://game-wisdom.com/analysis/balatro)). For Onni town the familiar core is "carry
  this to that person".
- **A calm place between runs.** A hub between runs gives downtime that eases repetition
  ([Gameroom](https://gameroom.substack.com/p/bad-beginnings-solving-roguelikes);
  [Loop Hero's camp](https://medium.com/@sacitsivri/game-design-breakdown-loop-hero-4a86d55142b8)). Onni town's
  Home already is that place. The menus around it are what feel heavy.
- **Juice makes actions feel significant, but too much hides what matters.** A survey of game feel warns that heavy
  feedback "makes it hard to learn what aspects of interactivity have mechanical importance"; a second paper separates
  *oil* (smoothness) from *juice* (excitement) and says both are needed
  ([game feel survey, arXiv 2011.09201](https://arxiv.org/pdf/2011.09201);
  [impact feel, arXiv 2208.06155](https://arxiv.org/pdf/2208.06155)). A test from the game-feel literature: the game
  should be engaging even with the points, music and level design removed
  ([Game feel, Wikipedia](https://www.wikipedia.org/wiki/Game_feel)).
- **Cozy means your own pace, without timers and pressure**, and the open question cozy developers name is how to make
  a game that wants to be played without danger
  ([Epic Games Store, why cozy](https://store.epicgames.com/en-US/news/best-cozy-games-why-cozy-feature-interview)).

The usual caveat: these are blogs, interviews and two academic papers, not studies of this game. The play test is still
the evidence that counts.

## 4. Fewer interruptions and numbers (less)

Ranked by value for the cost.

1. **Take the Stamp pick out of the walking.** Every 3rd delivery *earns* a pick instead of opening one: a small 🎁 on
   the clock counts them ("🎁 2"). The player opens them when they choose: standing still, at the post office, or all
   at once at sunset. Unopened picks carry to the evening. On day 1 of a new player, open the first one for them, once,
   with a tip. This alone removes 5–7 stops a day.
2. **Flourishes: at most two lines,** the two worth most, the rest folded into the tip. Ten possible lines under one
   stamp is the juice that hides what mattered ("Still warm!" is the one the player should notice).
3. **One word per meaning.** Warmth is the score in both modes. In free play, rank tests and restoration cost something
   else (post stamps already exist for restoration, or a new "Town spirit" that grows *from* Warmth). During the day show
   one number: Warmth against today's target. Coins show in the shop, Goodwill on the results card unless it is low.
4. **Fewer screens between days (rounds).** Merge Results and Tomorrow into the sunset postcard (the two day cards for
   tomorrow sit at its bottom). Merge the Dawn pick and the Briefing into one morning card. Five screens become three:
   postcard, shop, morning.
5. **Three evening tabs, not six (free play).** *Your day* (the postcard), *Book* (Stamps and the Stamp store),
   *Town* (couriers, restoration, wardrobe). Home stays its own room.
6. **Breadth on a ladder.** Today a new save has 169 of the 215 Stamps open (`stamps.json` locks only 46: a few commons
   and rares per courier, the legendaries, badges and the two regions' sets), and free play opens more from the start.
   Instead, a new save could start with a small pool (about 40 shared commons plus the first courier's), and each round
   or rank opens a named set ("Kai's Stamps are in the shop now"). Combos show only when the book is one Stamp away from
   one. Subclasses show once a courier has finished a round. The content all stays; the first hour meets a fifth of it.
   Existing saves keep what they have open.

An **interruption budget** test, like the screen budget: a scripted day counts every modal the player did not open and
fails above one per day (the morning card), once item 1 is built.

## 5. A better day (more fun)

Less is half of it. A clearer screen also has room for the things that make a day feel good.

1. **The toy test.** Walk, jump, glide, sled and throw on an empty street. Does it feel good with no mail? The stairs
   fix showed that movement still has rough spots. A short list to check: landing from a glide, turning at speed, the
   throw arc and catch, climbing onto a doorstep, bumping a walker. Each is *oil*: small, invisible when right.
2. **The day has a shape.** Morning calm (fewer, closer parcels), midday busy, golden hour a felt climax: the light
   warms, the music lifts, townsfolk step out onto doorsteps to wait for mail, tips glow. Today golden hour is a banner
   and a multiplier.
3. **Choices about the road, not about numbers.** The best parcels pose a small question: two parcels for opposite ends
   of town; a hot pie across the harbour while a fragile vase waits next door; a shortcut over roofs for the brave; a
   throw across the canal. Mail generation can aim for one such pair an hour of play, and the Deliver-to card can say
   nothing about it: the player sees it.
4. **The town answers.** Every delivery already gets a reaction. Make a few of them *last*: the recipient puts the
   parcel's object in their window, wears the scarf, plants the seeds. Friendship shows as a wave when you pass, then a
   greeting line, then the favour. The town changes because you delivered.
5. **A hook for tomorrow.** The sunset postcard ends with one line about tomorrow: "Aino is expecting something from Fog
   Point", "The lantern market sets up at dawn". One line, a reason to start the next day.
6. **Small surprises that are made, not scripted.** A dog that follows the courier for a block; a walker who drops a
   letter; a gull on a parcel left on a wall. One every few minutes, never announced, found by looking.
7. **Co-op moments.** A two-person parcel already needs a partner. A throw caught by a friend should feel like a
   celebration (both couriers' reactions, a shared flourish); the results postcard can name one shared moment.

## 6. Questions for the next play test

1. How many times did the game stop you when you did not ask it to? Did any stop feel welcome?
2. What number were you trying to raise today?
3. What did you do between two days, and did any screen feel like a chore?
4. Name one thing in the town that changed because of you.
5. Was there a moment you chose a route, not just walked to the arrow?
6. Did anything make you want to start the next day?

## 7. Decisions needed (designer)

1. Stamp picks: banked 🎁 (recommended), fewer (every 5th delivery), or as now?
2. Warmth spent in free play: keep, or move rank and restoration to another currency?
3. Merge the between-day screens in rounds (five to three)?
4. Stamp ladder for new saves: yes, and how small a first pool?
5. Which of section 5 to build first? Recommended order: toy-test fixes, the day's shape (golden hour), the hook for
   tomorrow, lasting reactions, road choices.

A suggested M30, if agreed: (1) banked Stamp picks and the interruption-budget test; (2) flourish cap and one score
word; (3) fewer between-day screens and evening tabs; (4) the Stamp ladder; (5) golden-hour climax and the hook for
tomorrow; (6) lasting reactions; (7) tests, docs, deploy.
