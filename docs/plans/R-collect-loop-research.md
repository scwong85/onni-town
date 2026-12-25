# Research: what Pokémon's loop can teach Onni town (for review)

> **Superseded for gameplay and milestones by `G1-gameplay-plan.md`.** Kept for the research, sources and technical detail.

Status: **research; the animals were built from it as M38 and M41** (see `CHANGELOG.md`). 2026-12-22. Asked for: "can you still improve the gameplay? Pokémon has a shallow story but such a nice gameplay loop with collecting, battle, breeding, even in single player. What can we learn with what we have?" Goes with `S0-story-mode.md`. No spoilers.

## 1. The answer

**In Pokémon, the thing you collect is also the thing you play with.** One creature is a find, a tool, a tactic, a pet and a memory. So every fight makes you want a new one, and every new one changes the next fight.

In Onni those five jobs are spread over things that hardly touch each other:

| Job | Pokémon | Onni today | Problem |
|---|---|---|---|
| Something to **find** | A creature, in one place | Stamps, from a shop or a draw | Same shop, wherever you go |
| A **tool** | Its moves | Stamps | Mostly invisible numbers |
| A **tactic** | Types: who is good against what | 8 parcel traits, but few answers to them | You carry what you are given |
| **Attachment** | A name, a history | Pets: five kinds, bought with coins | In the evening play test, "pets were forgotten" |
| A **record** | The Pokédex | The Album | Fills by itself; you never set out to fill it |

**Proposal: let animals do all five jobs.** You meet them out in the world, each in its own place and weather. You win them over with your hands, and each is good with one kind of mail. We already have pets, bonds, traits, weather and districts. What is missing is the link between them.

## 2. What makes the loop work

| Lesson | Evidence | For us |
|---|---|---|
| **It began with bug hunting.** Tajiri wanted to pass on the joy of searching woods for insects [1]. | Strong (interviews) | Finding must be *searching*, not buying. |
| **Several small games around one object:** catching, battling, breeding, exploring [2]. | One critic | Don't add a mini-game. Give one object more uses. |
| **Matchups are learned by repetition.** The type chart is never really taught; "It's super effective!" is, about a thousand times [3]. The full chart is widely called hard to read [4]. | An analysis and fan forums | A small table, and loud, clear feedback. |
| **Catching once is a sticker book.** *Legends: Arceus* asks for varied observation, lets you pick which tasks to do, and reviewers called it the best the loop has been [5]. | Several reviews | A page fills by *doing things together*, and any five of eight tasks are enough. |
| **People bond with one, not with all.** A survey of 8,371 fans studied attachment to the starter alone [6]. Players invented Nuzlocke, where naming every creature is the rule, to feel more [7]. | A survey, player culture | Choose one at the start, name it, and let the game remember your days together. |
| **A friendly collecting game still needs depth.** *Ooblets* was praised for charm and dance-offs, and criticised for grind, stamina and shallowness [8]. | Reviews | Charm won't carry it. The matchup has to matter. |
| **Luck in getting and improving creatures puts people off** (*Pokémon Quest*) [9]. | One review | No random stats. |

**How far to trust this:** I read search summaries, not the full articles. I found nothing solid on gym design or breeding, so sections 3.4 and 3.5 rest on common knowledge of the games and my own judgement.

### The goals inside each other
What keeps a Pokémon player going "just a bit longer" is that several goals of different lengths are open at once (my reading). Ours today, for a player at A9 with a full book:

| Length | Pokémon | Onni today | With this proposal |
|---|---|---|---|
| Seconds | The right move | Throw, glide | Send the right animal |
| Minutes | What's in this grass? | *nothing* | "There's fog. The owl only comes out in fog." |
| An hour | The next gym | Finish the round | The next district's challenge |
| A week | The team | Ascension +1 | The team, and its pages |
| Always | The Pokédex | Stamp count | The field book |

The **minutes** row is empty, and that is where "every day feels the same" lives.

## 3. The proposal

### 3.1 The loop
**Meet → befriend → bring along → it opens new mail and new places → where someone else lives → meet.**

### 3.2 Meeting: weather and place start to matter
- Every animal has a place, a time and sometimes a weather. Today fog is a nuisance; tomorrow it is the only day the owl flies.
- Signs come first: tracks in snow, a feather, a neighbour who grumbles about missing fish. Townsfolk give the hints (the gossip system does this already).
- **Winning one over is a small hands-on moment, different for each.** No ball, no health bar, no luck:

| Animal | Where | How you win it over |
|---|---|---|
| Puffin | Cliffs, in a gale | Land beside it without a hard landing (glide or Hook) |
| Fox | Hill, at dusk | Walk with it. If you run, it runs |
| Otter | Island and harbour | It steals a parcel. Chase it, then let it keep a fish |
| Owl | Old Town roofs, in fog | Bring it a letter without being seen by anyone |
| Reindeer | Chinatown pass, in snow | It is stuck behind a drift; clear the way and wait |

- They are friends, not property. They live where you met them and come when you call.

### 3.3 Helping: the matchup
This is our "battle": **the mail and the weather are the opponent, and the animal is your answer.** One animal comes along (Wilma still brings her pack; that stays hers).

| Animal | Good with | Opens | Shy of |
|---|---|---|---|
| Corgi *(have)* | Riddle addresses: finds the way | | Ice |
| Seal *(have)* | Cold and wet mail | Swims a parcel over water | Hills |
| Cat *(have)* | Lost and dropped mail | Small gaps, over walls | Rain and spray |
| Pelican *(have)* | Thrown mail | Boats and islets | Crowds |
| Goat *(have)* | Heavy and two-person mail | Steep paths | Lifts and ferries |
| Puffin | Fragile mail: carries it down gently | Ledges | Heavy mail |
| Fox | Secret mail: distracts watchers | | Dogs |
| Otter | Urgent mail by canal | Under bridges | Dry districts |
| Owl | Any mail in fog or at night | High windows | Bright sun |
| Reindeer | Hot mail: keeps it warm | Deep snow, the frozen strait | Narrow lanes |

- A good match says so at once, loudly ("Just the right paws!") and pays a star. A bad match is never a failure, only slower.
- **It must act during the day, in view.** That is what the evening test showed: pets that only matter on a menu get forgotten.
- Tomorrow's card already shows weather and district. Now it asks a real question: *whom do I bring?*

### 3.4 Gyms: a challenge in each district
- We have eight districts, and each already has a named local post keeper: Halla, Mrs Pip, Liisa, Meri, Olli, Maja, Brynja and Mei.
- Each sets one **challenge day**, built on one kind of mail and one of the new day shapes (the climb, the storm, the hand-over). Passing gives a **postmark**, inked on your satchel.
- You can always come back with a different animal or route. All eight open a final one.
- In story mode these are the moments when a community starts to trust you. The set pieces were planned anyway, so this mostly gives them a purpose.

### 3.5 Breeding becomes teaching
Breeding does two things: it gives a second use to creatures you already have, and lets you *design* one. The usual price is hours of hatching for a lucky roll. We keep the first two:

- On a quiet evening, one animal **teaches** another its trick. A fox can learn the puffin's gentle carry.
- One learned trick each, and only from an animal whose page is full. No luck, and it can be changed.
- Ten animals with one taught trick each is 90 combinations, from ten tricks to build.
- Young ones (a litter in spring) can come later, for joy and for coats, never for stats.

### 3.6 The field book
- One page per animal: a drawing, a name you gave, where and when you met, and eight small tasks. **Any five fill it.** Examples: cross the strait together; deliver in a storm; find out what it is afraid of.
- It also writes down moments by itself: "Carried the wedding cake down the cliff, day 14." That is the attachment, and it costs almost nothing.
- A **new game starts with a choice of one of three:** cat, corgi or seal.

## 4. Where it goes in each mode

| Mode | What changes |
|---|---|
| **Free play** | Gets the goal it lacks: animals, postmarks, the field book |
| **Rounds** | Bring one animal you have befriended. Page tasks don't add power, so ascension stays fair |
| **Story** | The evening choice of an animal **replaces the three Stamp slots** in the plan: one system fewer |

## 5. What I would leave out
- **Levels and grinding.** Bonds exist (they make pets trot faster); they stay as they are.
- **Random stats, rare colours by luck, daily streaks, anything that is gone if you miss it.** A weather that is late can be hastened: Arvo at the weather station takes requests.
- **Fighting between animals.**
- **A hundred species.** Ten that each play differently beat a hundred that don't. That is the lesson of our own 216 Stamps.

## 6. Cost and risk
- **Exists:** five animals with rigs, coats, following, fetching, path-finding and bonds; parcel traits; weather; gossip; post keepers; the Album.
- **New:** five animals to sculpt (in code, like today's; a fox can start from the corgi, an otter from the seal, a puffin and an owl from the pelican, a reindeer from the goat), ten meetings, five or so tricks, the matchup table, the field book, a save bump.
- **Saves:** pets you bought stay yours. They get a page with "since the beginning".
- **Wilma.** If everyone's animal gets better, she must stay the best with them. She brings four and can combine their tricks.
- **Too much at once.** The Hook, Bargains, animals and story are four big things. So: one at a time, and play each before the next.

## 7. Effect on the plan

| | Was | Now |
|---|---|---|
| **M37** | Hook and Bargains | **Unchanged** |
| **M38** | Story slice | **Animals:** ten to meet, matchups, field book, choose one of three |
| **M39** | Swing and set pieces | **District challenges:** the storm, the climb and the hand-over; first three postmarks |
| **M40** | Rest of Act 1 | **Story slice** (Ronja), with an animal and the new day shapes in it |
| **Gate** | After M38 | After M40 |

**Why put the story later:** you said it yourself, a shallow story with a strong loop works. The reverse doesn't. The slice will also be a fairer test when its days use the finished toys. The cost is that you wait two milestones longer to see any story.

## 8. Questions
My recommendation is first.
1. **Animals before the story slice,** or the story slice first?
2. **One animal along** (Wilma: four), or as today? Free play now allows up to three at rank 5, four with the harness, so "one" takes something away there. I still recommend it: with three along there is no question of whom to bring.
3. **Existing pets:** meet all ten in the world and take pets out of the shop for new saves; or keep the shop for the first five?

## Sources
1. [Time: The Ultimate Game Freak](https://time.com/archive/6951818/the-ultimate-game-freak), [Kotaku: The origins of Pokémon](https://kotaku.com/the-origins-of-pokemon-5806664)
2. [Game criticism and analysis: Pokémon](https://kevinscwong.wordpress.com/category/itgm-402-game-criticism-and-analysis/)
3. [Game mechanics: Pokémon type chart](https://saschb2b.github.io/game-mechanics/games/pokemon-rse/type-chart)
4. [Smogon: Fixing the Pokémon type chart](https://smogon.com/forums/threads/fixing-the-pok%C3%A9mon-type-chart.3744527)
5. Pokémon Legends: Arceus reviews: [VGC](https://videogameschronicle.com/review/pokemon-legends-arceus), [Digital Trends](https://www.digitaltrends.com/game-reviews/pokemon-legends-arceus-review/), [Press Start](https://press-start.com.au/?p=132837)
6. [Best and Hsu: Why Choose You](https://l0rdr0b.github.io/assets/files/Why_Choose_You.pdf)
7. [Nuzlocke](https://en.wikipedia.org/wiki/Nuzlocke)
8. Ooblets: [Shacknews](https://shacknews.com/article/132110/ooblets-review), [OpenCritic](https://opencritic.com/game/9931/ooblets)
9. [Pokémon Quest](https://en.wikipedia.org/wiki/Pok%C3%A9mon_Quest)
