# Writing for story mode

A story is a folder of text files, `story/<id>/*.txt`. A script turns it into `src/data/story/<id>.json`, which the game plays.
Files are read in the order of their names, and anything in one file can be used in another.

```
python3 tools/story.py            write the JSON (commit it too)
python3 tools/story.py --check    is it up to date?
npx vitest run tests/story        play it: is everything reached, does every choice end?
```

Play it with `?story=<id>`. The title's *Story* button lists the real ones: `ronja` (30 days), `kai`, `wilma`, `bruno` and `siri` (12 each), in `story/<id>/` (spoilers). `blurb: Where did the recipe go?` at the top of a story is its line in that list. The example is `?story=demo`. **All examples below are made up or come from the demo**, so this page spoils nothing. In a story, `{name}` and the lines of `you` are the courier's, whatever the player calls themselves. A mistake is reported as `file:line: what is wrong`.

## An example

```
# A line that starts with # is a note to yourself.
story: The missing bun recipe
courier: ronja
cast aino = aino_baker            # your short name = the id in npcs.json
cast saga = saga_florist

fact missing: Aino's recipe card has gone missing.     # in the notes on the story page once known
flag asked_nicely                                      # remembered, never shown

day first quiet: A morning without buns
  goal: See who is up in the square.
  place saga: bench_w
  until: fact missing

scene aino_missing with aino
  day: first
  aino: No buns today. My recipe card is gone.
  * Who was in on Sunday?
    aino: Saga, for a bit of everything.
  * [if trust aino 1] You can count on me.
    aino: I know I can.
    ! trust aino +1
  ! fact missing
  > She looks at the empty shelf.

ending end: The end
  > And that was that.
```

Lines under a scene, a day, a letter or an ending are indented with spaces. Lines under a reply are indented once more.

## In a conversation

| Write | It means |
|---|---|
| `aino: Hello.` | someone in the cast speaks (`you:` is the courier; `{name}` is their name) |
| `> The lamps come on.` | told, not spoken |
| `* Is everything all right?` | a reply. The lines indented under it follow; then the talk goes on after the last reply |
| `! fact missing` | something changes (see below) |
| `= again` and `-> again` | a place to jump to, and a jump. `-> end` stops the talk |
| `[if …]` before any of these | only when that is so |
| `* [big who=friend] …` | a big choice: remembered, and the checker plays every combination |

At most three replies at once, and always at least one. A line is at most 180 letters, a reply 70.

## The question, and things in the way

- `question by third noon if fact asked: Who had the recipe card last?` (at the top of the story): the one thing the player wants to know. While its condition holds it stands on screen under the goal, on the morning card and on the story page, with the days left until the day `third`, and on that day "Today, by noon". Ask it in a scene of its own: said once in a long talk, it was missed. A story may have several: write the next one after the first, with its own condition, and it takes over once that holds. Its day may also be a number (`by 10`), for a day that isn't written yet.
- `trail if fact sunday: WHEN did it go missing? = On Sunday, after lunch.` (at the top, in order, four to six of them): the way to the answer. The story page and the evening card show the steps that are found and the next open one, and finding one has a card of its own. Everything that is only a `fact` is folded away under "Small things I noted", so whatever the player must know goes here. The `trail` lines belong to the `question` above them; what was found out for earlier questions stays on the story page in a fold. `trail: WHY?` with no `=` is a step whose answer isn't written yet: it stays open.
- `count 12 baked if fact oven_on:` under a `question`, with indented lines `4 if fact first_tray`: a number that grows, beside the days left ("4 of 12 baked"). It is the sum of the lines that hold, and shows while its own condition does.
- `deed if chose recipe new: You helped with the new bun.`, with indented `so if seen baking: Aino named it after you.` lines: something the courier did, and what came of it. Every choice with a consequence needs one, with at least one `so` that has come true by the end. A choice or a letter that leads to a deed says "What you choose here will be remembered" when it is on offer, without saying which reply does what.
- Under a day, `block raft: 26.8 0 -326 4 0.5 4`: something to jump on or over, only that day (`crate`, `raft`, `skiff`, `pole`, `plank` for scaffold boards, `stone` for a white marker stone; the middle of its **top**, then how wide, high and deep). `block tide: …` is water, not something to stand on: it rises while a clock runs and falls again after. A plain jump at a run crosses about 3 metres and rises 1.6; boards up to 1.85 metres apart can be climbed with no skills; `tests/story-chase.test.ts` plays such a run.
- A countdown has its own music. Falling into the water while one runs puts the courier back where they stood a moment before. The last leap to an `air` spot is seen in slow motion (not with *Reduce motion*).

## Scenes

- `scene id with aino`: when the courier talks to them. They wear a **!** while they have one.
- `scene id at dawn` or `at dusk`: by itself when the day begins or ends.
- `scene id at spot 4 0 9 shell`: when the courier walks up to that place (x, y, z). It looks like a `flower`, `shell`, `feather`, `herb`, `letterbox`, `mark` (a stone), `letter` (a big envelope in a pillar of light, for a chase) or `beacon` (a pillar of light, seen over the houses: somewhere to run to).
- `scene id at air 59 0.6 -326 beacon`: the same, but reached in the air: they have to jump, or glide, to it. A plain jump at a run carries about 4 metres, a glide with no skills about 10 at the same height. Say in the goal how it is done, and leave time for a second try.
- `scene id at call`: only when another scene (`! then id`) or a countdown opens it.

Under it, before the first spoken line, all optional: `day: first, second` · `if: …` · `priority: 2` (higher goes first; then the one that asks for more) · `again: daily` (else once in the whole story) · `time: morning, evening` · `weather: fog`.

## Cut scenes

Lines that begin with `@` are for the stage: they happen in between the spoken ones, and take no time unless they say `wait`.

```
scene buns at dawn
  @ film                                    # bars above and below; words become captions; it reads on by itself
  @ put aino corner                         # she stands there (a `stand`), now
  @ shot 6 6 -290 look -36 2 -308           # the camera there, looking there (x y z)
  @ shot 2 4 -296 look -36 2 -308 over 6    # and glides on from that picture, in six seconds
  @ go aino square stall                    # she walks, over the square, to the stall
  > The first bun of the day is always for the gulls.
  @ wait aino                               # until she is there (or `wait 1.5`: seconds)
  @ two you aino                            # over your shoulder, at her
  aino: Don't look so surprised.
  @ close you                               # your face
  * I'm not surprised.
```

| Cue | What it does |
|---|---|
| `@ film` | a film begins. It ends with the scene, or at `@ live`. A film that leads straight into another (`! then x`, where `x` starts with `@ film`) keeps its light and its people as they stand; the camera and a black screen start afresh. A film may ask something: it waits for the answer |
| `@ shot … look … [over s]`, `@ close who`, `@ two who whom` | the camera. Until the first one it stays where it was |
| `@ put who stand` · `@ go who stand [stand…]` · `@ run …` · `@ throw box stand` | being, walking, running and flying somewhere |
| `@ face who whom` · `@ do who act` · `@ gone who` | turn to · `idle sweep knit read chat eat work look doze` · leave the picture |
| `@ feel who sad` | how somebody looks from now on: see *Faces* |
| `@ light 0.5` (0 morning, 1 night) · `@ light off` · `@ black on`, `off` · `@ sound van` | also `horn bell catch paper heart gull splash` |
| `@ title The Missing Bun` | big letters in the middle |
| `@ wait 2`, `@ wait who` | take that long |

`who` is somebody in the cast, `you`, or a thing: `van`, `boat`, `box`, `gull`, `envelope`, `lantern`, `wall` (a closed doorway), `hole` (the same, open), `gate` and `opengate`, `mail` (a white letter), `flash` (a bright light, far off), `lens` (a big glass), `sack`, `table`, `chair` (with a cushion), `rowboat` (stand its people at y 0.15 when it is at -0.35), `ledger` (a big old book), `urn` (a box with a slot), `plaque` (a small plate on a stone), `stove` (cast iron), `board` (a green notice board), `barn` (a long open shed), `fullbarn` (the same, full), `suitcase`, `goat` (with a bell on). `[if …]` may stand before a cue. When the film is over everybody stays where it left them, so end each walk where the next scene needs them (`put` is enough). People find their own way round houses, benches, a parked van and each other, so a walk may take longer than the straight line; a `lantern` sent off together with somebody stays at their side. **Everybody in a film needs a `place` that day**, or they are not drawn: `place aino: nowhere` for one who is only in films. `tests/story-walks.test.ts` fails when somebody would stand in or walk through something. The player can press on, or skip as far as the next question. With *Reduce motion* there are cuts in place of glides. Whoever stands in front of the lens is left out. **Look at every shot in the game**: a lamp or a roof is easily in the way.

Keep a film under twenty seconds or so between two things to answer or do.

## Conditions and changes

In `if:`, `until:` and `[if …]`. A comma means *and*, ` or ` means *or* (and binds closer), `not` turns one round.

| Condition | Change |
|---|---|
| `fact id` | `! fact id` |
| `trust aino 1` (at least 1), `trust aino under 0` | `! trust aino +1` (from -3 to 3, shown in words) |
| `side id 1`, `clock id at least 2` | `! side id -1`, `! clock id +1` |
| `letter id bag`, `held`, `opened`, `delivered`, `returned` | `! letter id` (into the bag), `! decide id` (ask at once), `! post id` (it goes off without a word: for a letter whose reader is not in town) |
| `chose who friend` | `! big who=friend` |
| `seen sceneid`, `skill ear` (learned), `skill ear 2` (its second rank) | `! xp 40 You saved the buns` (experience; the words are shown), `! point` (a whole skill point, for something rare; `! point 2` gives two), `! teach hook` (may be bought from tomorrow), `! learn hook` (known at once, its point included) |
| `animal corgi` (it is with you) | `! animal corgi` (comes along, in the place of any other), `! animal none` |
| | `! then sceneid` (that scene follows at once), `! again` (this scene may be opened again) |
| | `! timer 30 sceneid: The buns are burning` (30 seconds, with those words on screen; at zero the scene opens), `! timer off`. While it runs, an arrow and the metres point at the nearest open `beacon` or `letter` spot, so give every countdown one, say the place in its words, and allow about the metres ÷ 6 × 2 + 15 seconds |
| `mail 4` (so many parcels handed over today, on a round) | |
| `passed`, `failed` (today's climb, storm or hand-over), `passed dayid` | `! end day`, `! end story`, `! evening` (the light turns, on a day without a clock; fog lifts) |

`town: bakery, cafe` at the top names the places that are restored in this story, whatever the player has restored in free play.

A story has its own animal, one at a time: `animal: corgi` at the top of the story for one that is there from the first day, or `! animal corgi` where it joins. With neither, the courier walks alone. The animals the player has met in the town never come along.

Also: `side id: Name` and `clock id 4: Name` make a side and a clock of four steps.

## Voices

Cover the names: you should still know who is talking. Before you write a person, fill in one row: how they build a sentence, what they notice, what they never say, in which one way they are funny, and **how you can hear that something is wrong** (somebody who is always chatty answers in one word). `python3 tools/voices.py ronja` compares everybody's numbers; `python3 tools/voices.py ronja <name>` prints one person's lines in a row. The rows for Ronja's story are in `docs/plans/S0-voices-SPOILERS.md`.

- Nobody says what the story is about. If the last line of a speech explains it, cut that line.
- An answer may miss the question.
- Things have a name and a number: "Number four wants two buns", not "people are hungry".
- What to do next, and where, is said plainly all the same.

## Faces

`aino (tired): You're late.` The word after the name is how they look while they say it. They go on looking like that until their next mood, or until the talk is over; everybody starts out `calm`. With another note: `aino (hides, tired): …`. For somebody who only listens, or while the text tells: `@ feel you worried`, on the line *before* the one it belongs to.

`calm` `warm` `happy` · `sad` `crying` `tired` `shy` · `angry` `stern` `brave` · `worried` `shocked` `wince` · `sly` `doubt` `thinking`

- The face may say what the words don't: "Nice bun" with `sad`. If it only repeats the words, try another.
- Change it where something changes. The strong ones (`crying`, `shocked`, `wince`) wear out: a few a day.
- Everybody keeps their own eyes, brows and lips; the paintings are in `MOOD_PAINT` in `src/render/facepaint.ts`. The mouth moves by itself while a line is said, and in `@ two` the camera goes over to whoever is speaking.

## Skills

The tree is in `src/data/storyskills.json`: a skill has a branch, up to three ranks, what it `needs`, and sometimes one it `closes`. What every skill does today is in `docs/COURIERS.md`. Every level is a point to spend. Experience comes by itself for people met, facts with a text, places looked at, parcels, the day's climb and the day itself; `! xp` adds the special moments (20 for a good reply, 40 to 80 for a countdown kept). Aim for about two levels a day.

- **A reply for a skill:** `* [if skill talk] You're lying.` It gets the skill's name in front by itself. Two to four of them a day. Leave at least one reply without a condition, and never more than three at once.
- **A line that leaves something out:** `saga (hides): I never saw any card.` With *Good ear* the player is told so. Use it for real lies and half-truths only.
- `skill eyes` is for lines about things in a place: `[if skill eyes] > There is flour on the window sill.`

A story must make sense to a courier with none of them.

## Days

`day id kind: Title`, in order. No two in a row may be of one kind, and at most half may be rounds.

| Kind | What it is |
|---|---|
| `round` | ordinary mail, five minutes, sunset |
| `climb`, `storm`, `handover` | the game's own; `task: id` picks one from `tasks.json`, `task: none` leaves it out (the story has its own). Only the storm has a clock |
| `question` | something to find out: no mail, no clock |
| `quiet` | no mail, no clock; skill points may be moved that morning |
| `follow` | planned; the checker does not let you use it yet |

Under it, all optional: `recap:` (where things stand that morning, in two or three plain sentences: it is on the morning card) · `goal:` · `goal if <condition>:` (what to do next, in its place: the last one that holds; it is always on screen, so write one for every step) · `until:` (the courier may call it a day once this holds, or when nothing is left) · `if:` (left out otherwise) · `weather:` · `start:` a district or a `stand` · `task:` · `place aino: bench_w` (a haunt from `routines.json`). Everyone else in the story is at home. Without a clock it is always `morning`.

`elsewhere fogpoint: Sample Bay` plays the day in that district under another name: only the people you `place` are there, and there is no bus out. It is for places Onni's people don't know.

## People and places of the story's own

```
person tilda: Tilda, who sells jam
  look: eino_fisher         # whose looks they borrow (npcs.json)
  coat: 7a4a3a              # optional
  hair: braids              # optional: short crop bald swept spiky bob long ponytail braids curly bun
  size: 0.72                # optional: 0.6 (a small child) to 1.2
stand stall -36 0 -290 0: the jam stall      # x, y, z, and the way they face in degrees
```

A `person` is in the cast, and in town only on days that `place` them (at a haunt or at a `stand`). One who is never placed can still be the sender of a letter. No other part of the game ever meets them. Check with the game that a stand isn't in a wall.

## Letters

```
letter note: Saga's note
  from: saga
  to: aino
  big
  on deliver:
    aino: She could have just said.
    ! trust saga +1
  on return:
    saga: You are right. I should tell her myself.
  on open:
    > "Aino, I am so sorry."
  on hold:
    > It can wait.
```

It takes a place in the bag until it is decided, day after day if need be. An opened one still has to be delivered, returned or held. `on hold` is optional; `big` makes the choice one the checker plays in every combination.

Also optional: `cover:` what is on the envelope (shown instead of who it is from and to) · `say deliver:` (or `return`, `open`, `hold`) the words on that button · `ready: <condition>`: until it holds nobody knows who the letter is for. It rides in the bag under its `cover`, and its reader is not marked. A letter whose reader is not in town that day waits the same way.

## Endings

The first one whose `if:` holds is told. The last must have no `if:`. A line may have its own: `[if fact a] > Only for some.`

`more` under an ending makes it the end of a part. The player is told their story is kept. **To write the next part, add its days after the last one, and move or delete the old endings as you like:** a slot that ended there (or at an ending that is gone) goes on with the first new day that can come, with everything it knew, its bag, its animal and its skills. That day must not be of the same kind as the last one played. Leave the `day` lines of the old part in place. The save has the same shape as before.

## A second story in the same places

`use: ronja` at the top lends this story the cast, persons and stands of that one. Names must still be unique over both, and one of your own with the same name takes the place of the lent one. Only what is used is packed.

```
run catch like <course>               # a course from story/courses.json, known to be winnable
  day: first
  if: fact kite_loose                 # a fact, not a flag
  late: catch_late                    # the scene when time runs out
  pace: 1.1                           # optional: more time (or less) for every stretch
  go: THE KITE IS LOOSE! To the pier!      # the words on the countdown, for the first stretch
  leg: OVER THE CRATES!                    # and one for each stretch after it
  then: catch_done                    # the scene at the end
```

A course is the way of a run on one of Ronja's days, with its seconds and with what stood in the way (that day's `block`s come along). The run makes the scenes `catch_1`, `catch_2`…, one per stretch, and starts its clock when `if:` comes true. `tests/story-runs.test.ts` plays every run without skills and wants 2 to 6.5 seconds left on each stretch: set `pace:` until it agrees. Snow makes a run slower and its jumps shorter; not every course can be won in it.

## A town to live in

A story with a `life.json` beside its texts (`story/town/`) is one you live as yourself: `courier: self`. Its days are of the kind `town`: the clock runs, waits at dusk, and the day ends when you go to bed. It has no skills and no blurb, so it is not on the Stories list.

`life.json` holds the things (`mat` to make something of, `lost` with an owner, `gift` to give away, `thing` for your room; `from` is what it is made of, `after` what has to be found first, `place` where it can stand), the dishes, what can be built, what lies in the canal and where, what else the water gives, your front door, the spots in your room, the stray, and what lies on the ground.

| In the text | What it does |
|---|---|
| `with lumi at show kite_reel` | what they say when you show them that thing (`any`: whatever you show). `{item}` is its name. Each is said once |
| `take kite_reel` in such a scene | the thing is given. **Always ask first**: a reply to give it, and one to keep it with `! again` and `-> end` (a test checks this) |
| `with saga at mail rose` | what they say the moment that parcel is theirs |
| `with elsa at supper` | at your table, once they were asked |
| `have fish 2`, `had fish`, `room odd_boot`, `built jetty`, `guest elsa`, `dish fish_soup`, `posted rose` | conditions: in the bag, ever found, in your room, stands, comes tonight, is on the table, was delivered |
| `give honey`, `take fish 2`, `dish fish_soup`, `guest elsa`, `build jetty` | changes: into the bag, out of it, a recipe learned, is coming to supper, stands from tomorrow |

Under a `day`: `route elsa: 0 home knitting, 0.3 garden with the bees` (where somebody is, by the part of the day), `absent: kai`, and `mail rose: florist_box to saga` for each parcel of the day. `weather: rain` is rain to look at and listen to; nobody slips. `evening: Go down to the wall` is what the bed's button says on a day whose evening is somewhere else.

At the top level, `scenery seat: 0 0.5 37 2.6 0.5 0.7 if built bench_square` puts a thing in town (x y z, then width, height, depth) from the first morning its condition holds; the kinds are in `BLOCKS` in `tools/story.py` and drawn in `src/render/stageprops.ts`. A day's own `block` can have an `if` too.

An ending with `card: door; table; cat if fact cat` ends on a picture postcard with those things on it (`CARD` in `tools/story.py`, drawn in `src/ui/postcard.ts`).

Whoever speaks in a supper scene has a seat; the first to speak gets the chair in front, a third person the crate behind.

`*word*` in any line is said with weight (italics).

`tries` in `life.json` is what there is to do, in the order it is suggested: `done` and `after` are `cast`, `lost`, `show`, `make`, `place`, `put`, `invite`, `supper`, `friend`, or `fact:`, `had:`, `dish:`, `build:` (the start of its name) or `big:` with an id; `at` is where; `days` is when it is on the list. Put only what is new on a day. A thing with `aside` is not the player's own (the mail): it is offered last. Also `wrote`, `plant`, `night` and `worked`.

`python3 tools/story.py` knows every thing by name and says so when one is misspelt; the checker plays the days with bots that fish, make, cook, show and invite, and fails if a scene, an answer or an ending can't be reached.

## A life without an end

`story/life/` is a town to live in that never ends: it has a `living.json`. Only the first `day` is written, and it is the frame for all the others; mail, weather, events and requests come from the seed.

`living.json` has the `skills` (teacher, how it is practised, and each level's `gives`, `practice`, `hearts`, `day`, `effects` and `lesson`; `ways` are the two at level 5), `fish`, `bakes`, `brews` (`heat` and `steep` are the real ones), `shop`, `folk` (what they like and love, and a birthday from 1 to 28, no two alike), `events`, `asks`, the pages of the `book`, the mornings' first words, and `models`: what can be shown in a lesson, with its caption.

For making and building: a thing has `from`, `makes`, `group` (its drawer), `need` (skill and level), `cosy`, and `gear` (works every day) or `use` (works until tonight) with `perks`, `effects` or `daily`. A build has `cost`, `coins`, `after` and the same effects. `places` are the houses (`door`, `keeper`, `art`, `menu`, and `ledger`, `board`, `reads`, `gossip` for what is inside); a menu item with `parcel` comes the next morning. `chat` is the first line of the day for each person, `reads` the pages in the library, and `visits` in `folk` the weekday of a visitor. `tools/story.py --check` knows all the names.

| In the text | What it does |
|---|---|
| `scene learn_fish_2 with eino at lesson fish 2` | the lesson for that level. Exactly one for each |
| `@ show herring` | the picture beside the talk; `@ show` alone takes it away. The models are in `src/render/lifemodels.ts` |
| `! right` | under the good answer: a little practice extra |
| `! way deep` | under a reply at level 5: this is the way chosen |
| `scene ferry_1 with halla at quest ferry 1` | what is said at that step of an errand. Exactly one for each |

An errand (`quests` in `living.json`) has a `day` or an `after` (`quest`, `built`), and `steps`: `with` whom, the `text` and `how` for the list, and if you like `needs`, `gives`, `coins`, `hearts`, `lays` (a build that stands the next morning) and `later` (a night has to pass first). A bus stop with `behind: ferry_line` opens, with everybody and every house there, once that build stands. A place has an `icon` for its sign and the map.

A lesson is about something true, with one question that can be worked out from what was just said. Wrong answers are answered kindly, and with the reason. Check facts before writing them, put the source in `CREDITS.md`, and let the person say it as they would. `tests/living.test.ts` walks through every answer of every lesson.

## For programmers

`src/sim/story.ts` has the rules (add a condition, a change or a kind of day there, and in `tools/story.py`), `stage.ts` who stands where in a cut scene, `storyworld.ts` runs them in the town, `storycheck.ts` checks and plays stories, `src/ui/story.ts` shows them. `storyskills.ts` has the rules for skills. The trees are in `src/data/storyskills.json`: each rank carries its own `effects`, on the same stats that Stamps use (`PerkStat` in `src/sim/stamps.ts`), and the courier has no Stamps in a story. A few stats need something else before they do anything: `glideFall` and `glideSpeed` need `canGlide`, `hurdler` and `longJump` need `stride`, `juggernaut` needs `ram`, `wideBerth` needs `formation`. A saved story is `save.story[<id>]`, as it was at the last dawn.

### What opens through the week

In `life.json`: `opens` (a day, and what is new from then on: `letters`, `bottles`, `garden`, `night`, `work`, with what the morning card says and what it `gives`), `garden` (where the pots stand, and the plants: seed, nights, three icons, what they give), `night` (how many fireflies, and round which places), `work` (the three jobs with their pay for 1, 2 or 3 stars and the scene `then`; flowers and wishes for the bouquets). In `sunk`, `bottle: true` floats, `scene` is read as it is pulled up, and `after` is the scene that must have been read on an earlier day.

`letters.json`: the `matters` you can write about, the `papers`, and for each person their favourite `paper`, what they `likes`, one answer for each matter, `thanks` (if they got what they like), `ps` (if it was their paper) and what they `sends` back.

Under a day, `night lumi: clock_square_e counting the lamps` puts somebody out after dark (once for each person). A scene with `time: night` plays only then; all others only by day. `! work dough` (or `bouquet`, `hive`) begins an hour's work; the scene after it can ask `if: work 3` (or 2) for how it went.
