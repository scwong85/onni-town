# L2: five more things to do in town (plan)

Status: **2026-12-25, agreed by the owner ("plan and build those five").** No spoilers: rules only, never who says what.
**Built 2026-12-25** on the feature branch; waiting for the owner's play test.
Why: the play test said "I only look forward because I want to know what else I can do". The week had more story, but no new *kind* of thing to do after Tuesday.

## One a day, and each stays

| From | Activity | What you do | What waits for you |
|---|---|---|---|
| **Tue** | **Your own letters** | At home, at the desk: to whom, what about, which paper, and something in the envelope if you like. One a day | Their answer on the mat next morning |
| **Wed** | **A bottle in the canal** | It bobs near your door. Hook it, read it, answer it, throw it back | The next one, a day later |
| **Thu** | **A garden** | Four pots by your door. Plant, water once a day (rain does it for you), pick | Something has grown each morning |
| **Fri** | **Night walks** | At home in the evening: go out again. The town is dark, few are up, and there are fireflies: catch one while it glows | What people say only at night |
| **Sat** | **An hour's work** | Dough (in time), bouquets (what flowers say), a beehive (slowly). Ask Aino, Saga or Elsa | Flour, flowers, honey, and more the better it went |

- **The morning card says what is new**, once, with how. Somebody who joins later in the week (a save from before this) gets all that has opened so far.
- The to-do list has each on its first days. Sunday has nothing new: it is for the ending.
- Order: letters first, since the answers need the most mornings; the garden on the rainy day, which waters it; nights on Friday, when a walk after dark no longer gives anything away; the three small games last, as they need no waiting.

## Rules

- **Letters.** Only to people you have met. The same matter once to each. Two things please somebody: their paper, and what they like in the envelope. Then there is a line more, and something back. The last day has no post after it, so no writing either.
- **Bottles.** A chain: the next comes a day after you answered. Not answered is not lost: it waits.
- **Garden.** A pot grows a night's worth only if it was wet. A dry pot waits, nothing dies.
- **Night.** Not while a guest is expected. The clock stands. No mail trouble, no falling behind: bed ends the day as ever.
- **Work.** Each kind once a day; about a twentieth of the day passes. There is no failing: the worst is a small thank-you.
- Nothing here is needed for the ending.

## Built on

`src/sim/town.ts` (rules), `src/sim/townwork.ts` (the three games, no clock of their own: ticks in, state out), `story/town/life.json` (what opens when, plants, bottles, fireflies, work), `story/town/letters.json` (answers), `story/town/10-more.txt` (scenes), `src/ui/town*.ts`, `src/render/townlife.ts`. The save goes to **v32**: a life has pots, letters, what has opened, nights and work.

## Done when

1. The checker's bots write, answer bottles, plant, walk at night and work; every new scene and reply is met.
2. Unit tests for each rule above; an old save gets the new things.
3. Played in a browser: each of the five from start to finish, by keyboard, touch and pad buttons.
4. Docs and changelog, full suites green, pushed to the feature branch. `main` is left alone.
