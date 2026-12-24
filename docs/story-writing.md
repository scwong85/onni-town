# Writing for story mode

A story is a folder of text files, `story/<id>/*.txt`. A script turns it into `src/data/story/<id>.json`, which the game plays.
Files are read in the order of their names, and anything in one file can be used in another.

```
python3 tools/story.py            write the JSON (commit it too)
python3 tools/story.py --check    is it up to date?
npx vitest run tests/story        play it: is everything reached, does every choice end?
```

Play it with `?story=<id>`: the example is `?story=demo` (in `story/demo/`), the real one `?story=ronja` (in `story/ronja/`; spoilers). In a story, `{name}` and the lines of `you` are the courier's, whatever the player calls themselves. A mistake is reported as `file:line: what is wrong`.

## An example

```
# A line that starts with # is a note to yourself.
story: The missing bun recipe
courier: ronja
cast aino = aino_baker            # your short name = the id in npcs.json
cast saga = saga_florist

fact missing: Aino's recipe card has gone missing.     # shown on the story page once known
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

## Scenes

- `scene id with aino`: when the courier talks to them. They wear a **!** while they have one.
- `scene id at dawn` or `at dusk`: by itself when the day begins or ends.
- `scene id at spot 4 0 9 shell`: when the courier walks up to that place (x, y, z). It looks like a `flower`, `shell`, `feather`, `herb`, `letterbox` or `mark` (a stone).

Under it, before the first spoken line, all optional: `day: first, second` · `if: …` · `priority: 2` (higher goes first; then the one that asks for more) · `again: daily` (else once in the whole story) · `time: morning, evening` · `weather: fog`.

## Conditions and changes

In `if:`, `until:` and `[if …]`. A comma means *and*, ` or ` means *or* (and binds closer), `not` turns one round.

| Condition | Change |
|---|---|
| `fact id` | `! fact id` |
| `trust aino 1` (at least 1), `trust aino under 0` | `! trust aino +1` (from -3 to 3, shown in words) |
| `side id 1`, `clock id at least 2` | `! side id -1`, `! clock id +1` |
| `letter id bag`, `held`, `opened`, `delivered`, `returned` | `! letter id` (into the bag), `! decide id` (ask at once), `! post id` (it goes off without a word: for a letter whose reader is not in town) |
| `chose who friend` | `! big who=friend` |
| `seen sceneid`, `skill dash` | `! point`, `! teach hook` (may be bought from tomorrow), `! learn hook` (known at once, its point included) |
| `animal corgi` (it is with you) | `! animal corgi` (comes along, in the place of any other), `! animal none` |
| `passed`, `failed` (today's climb, storm or hand-over), `passed dayid` | `! end day`, `! end story`, `! evening` (the light turns, on a day without a clock; fog lifts) |

A story has its own animal, one at a time: `animal: corgi` at the top of the story for one that is there from the first day, or `! animal corgi` where it joins. With neither, the courier walks alone. The animals the player has met in the town never come along.

Also: `side id: Name` and `clock id 4: Name` make a side and a clock of four steps.

## Days

`day id kind: Title`, in order. No two in a row may be of one kind, and at most half may be rounds.

| Kind | What it is |
|---|---|
| `round` | ordinary mail, five minutes, sunset |
| `climb`, `storm`, `handover` | the game's own; `task: id` picks one from `tasks.json`. Only the storm has a clock |
| `question` | something to find out: no mail, no clock |
| `quiet` | no mail, no clock; skill points may be moved that morning |
| `follow` | planned; the checker does not let you use it yet |

Under it, all optional: `goal:` · `goal if <condition>:` (what to do next, in its place: the last one that holds; it is always on screen, so write one for every step) · `until:` (the courier may call it a day once this holds, or when nothing is left) · `if:` (left out otherwise) · `weather:` · `start:` a district or a `stand` · `task:` · `place aino: bench_w` (a haunt from `routines.json`). Everyone else in the story is at home. Without a clock it is always `morning`.

`elsewhere fogpoint: Koivu Bay` plays the day in that district under another name: only the people you `place` are there, and there is no bus out. It is for places Onni's people don't know.

## People and places of the story's own

```
person aatos: Aatos, your grandfather
  look: torsti_light        # whose looks they borrow (npcs.json)
  coat: 7a4a3a              # optional
stand oven -36 0 -290 0: the bread oven      # x, y, z, and the way they face in degrees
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

## For programmers

`src/sim/story.ts` has the rules (add a condition, a change or a kind of day there, and in `tools/story.py`), `storyworld.ts` runs them in the town, `storycheck.ts` checks and plays stories, `src/ui/story.ts` shows them. Skills are in `src/data/storyskills.json`: each one switches on Stamps the game already has. A saved story is `save.story[<id>]`, as it was at the last dawn.
