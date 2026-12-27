# T2: a trailer for the three ways to play

Status: **done, 2026-12-27**: 87.7 s and 17.2 s, 1920×1080. The videos are not in the repository; the scripts are in `tools/trailer/`. It follows [`T1-trailer.md`](T1-trailer.md), whose trailer (76 s and 17 s) was finished on 2026-12-25.

**No story spoilers.** The story shots show a person, a place and a mood. No line, question or event from any story is in the trailer or in this file.

## 1. The idea

The lighthouse comes on, as in the first trailer. This time its beam goes round three times, and each time it finds the same town lived in another way. **First you run for the town, then you choose for somebody in it, then you stay.** The feeling goes from quick to close to at home, and the last picture is everybody looking up together.

| Mode | One word | What the viewer should think |
|---|---|---|
| **Rounds** | Run | "That looks fun to move in" |
| **Origin stories** | Choose | "Who are these people?" |
| **Town life** | Stay | "I could do all *that*?" |

Town life is the longest part, and it is built out of **things you can do**: one activity after another, each with a plain verb on screen.

## 2. The same as last time, and what changes

![The five under the beam, from the first trailer](img/trailer2/five-under-the-beam.jpg)

| Stays | Changes |
|---|---|
| Quiet opening, one reveal exactly on the lift of the music | The reveal comes at 10.5 s, not 20.1 |
| The lighthouse beam; five couriers in a row | The beam also opens each mode: it swings over the lens, the picture goes warm white, and we are in the next mode |
| Golden hour, dusk, violet night; no plain midday | Town life adds rooms with the lamps on, which are new since then |
| Cuts on the bars of the music (2.4 s, or half a bar) | Each mode gets a section of the music, so the music changes when the mode does |
| White rounded lettering (Lilita One), a big name with a coloured line under it | Used for the mode names as well |
| Real play from the game, no HUD | Two exceptions: the three Stamp cards, and a fish shown as the game shows it in a lesson |
| 1920×1080, 30 pictures a second | |
| Shots of ten animals, a sofa for two, and a long look at each courier's move | Left out: seen already, or not in these modes |

**Co-op: leave it out.** Rounds, stories and Town life are all for one player. Playing together works only in free play, which is hidden on the title. A trailer that says "together" would promise something people cannot find. Free play is not shown or named either.

## 3. How each mode looks

| | Rounds | Origin stories | Town life |
|---|---|---|---|
| **Light** | golden hour, and a different weather in each shot | blue hour and lamps | morning, then rooms, then evening and night: one day |
| **Camera** | low, fast, runs along | slow push in, close to faces | nearly still, at the height of a person |
| **Cuts** | 1.2 s | 2.4 to 4.8 s | 1.2 to 2.4 s, then 2.4 to 4.8 s in the evening |
| **Frame** | full picture | dark bars above and below, as in the game's own story scenes | full picture |
| **Colour of the line under the name** | red | violet | teal, like the sign on your own front door |
| **Who** | Ronja, Kai, Wilma, Bruno, Siri at work | the same five, standing still | you: the person you play in Town life |

**What makes it one game:** the same streets, the same lighthouse, the same lettering and one piece of music. The same doorstep comes back in all three: run past in the first, stood in front of in the second, your own in the third.

## 4. Shot list: main cut, 87.7 s

**From T1** = the finished clip can be used again. **New** = to film with the tools of T1. **New +** = also needs something built first (section 9).

"Cast" means that the capture script puts the person there by itself, without opening the story: nothing of the story can slip into the picture.

### Opening, 0.0 to 15.3

| # | Time | Picture | Camera | Who, where | Words | Sound | How to capture |
|---|---|---|---|---|---|---|---|
| 1 | 0.0–3.3 | Black, then the canal at dusk. A line comes down and the float settles. | still, low over the water | you (only the line); canal, by the steps | *One small town by the sea.* | water, one gull, plop | **New +** Town life, float and rings; stand at `4, 0.95, -21.2`, Hook button |
| 2 | 3.3–5.7 | A letter on a doorstep, under a lamp | slow push in | nobody; a door in the Old Town | | paper, wind | **New** same doorstep as T1 shot 5, with the `envelope` prop |
| 3 | 5.7–8.1 | A shadow crosses the roofs | still, from below | Siri | | one flap | **From T1** (`s04`) |
| 4 | 8.1–10.5 | The lighthouse, dark | slow push in | the cliffs | *Three ways to live in it.* | wind drops away | **From T1** (`s06`) |
| 5 | **10.5–15.3** | **The lamp comes on; the beam swings and finds all five** | up, then hold | the cliffs | *Five couriers. And you.* | **lift**, bell | **From T1** (`s07a`, `s07c`, 2.4 s each) |

### Rounds, 15.3 to 29.7

| # | Time | Picture | Camera | Who, where | Words | Sound | How to capture |
|---|---|---|---|---|---|---|---|
| 6 | 15.3–17.7 | Off with a parcel, over a row of crates | runs beside her | Ronja, the street by the bakery, golden hour | **Rounds** · *Five days. One courier.* | whoosh | **New** T1's input script for `s08a`, new angle |
| 7 | 17.7–20.1 | Three Stamps drop over the picture; one is picked with a thump | the picture behind slows down | Ronja | *Pick a Stamp. Change how you play.* | three taps, one thump | **New +** the real Stamp art (`ui/stampart.ts`): Momentum, Mail Hook, Early Bird |
| 8 | 20.1–21.3 | Throws ahead, jumps, catches | side | Kai, the square, clear | *Kai* | catch | **New** `s09a`'s inputs |
| 9 | 21.3–22.5 | Bounces from pet to pet | low, wide | Wilma and her pack, snow | *Wilma* | boing | **New** `s10a`'s inputs, `weather=snow` |
| 10 | 22.5–23.7 | Straight through the crates with a tower of mail | head on | Bruno, lantern night | *Bruno* | crash | **New** `s11b`'s inputs, `event=lanterns` |
| 11 | 23.7–24.9 | The Hook catches, and she is slung out over the roofs | behind her | Siri, gale | *Siri* | zip, wind | **New** a roof with a hook from `hooks.json`; give her `skill_hook` |
| 12 | 24.9–29.7 | The Lantern Festival: a full square, stalls, lights. The last parcel flies into a pair of arms, and stars go up. | glides forward, then holds on the face | Ronja and Noora, the square | *Day five: the Festival.* | drum, chime | **New** `event=lantern_market` with the crowd switched on, as in T1 shot 16 |

### Origin stories, 29.7 to 48.9

| # | Time | Picture | Camera | Who, where | Words | Sound | How to capture |
|---|---|---|---|---|---|---|---|
| 13 | 29.7–34.5 | The beam passes; dark bars close in. A road by the sea at first light, and somebody in a red coat | very slow push in | Ronja, the coast road (first morning of her story) | **Origin stories** · *Five couriers. One story each.* | the sea, wind | **New** cast, `-45.4, 0, -289.6`; wait until that far region has loaded |
| 14 | 34.5–36.9 | Under the lamp, a small parcel in his hands | close, a little from the side | Kai, in front of the post office | *Kai* | paper | **New** cast, `12.6, 0, -8.9`, light 0.95 |
| 15 | 36.9–39.3 | Looks out over the valley, the dog beside her | from behind, comes round | Wilma and her corgi, a hut on the Hill | *Wilma* | wind, dog tag | **New** cast, `67.8, 1.8, -6.2`, light 0.92 |
| 16 | 39.3–41.7 | Alone by the water, hands empty | still, then his face | Bruno, by the canal | *Bruno* | water | **New** cast, `4, 0, -22.4`, light 0.95 |
| 17 | 41.7–44.1 | Sits still above the lit windows | slides along the roof | Siri, a roof in the Old Town | *Siri* | gull, far off | **New** cast, `36.6, 8.4, -18`, light 0.9 |
| 18 | 44.1–48.9 | The doorstep of shot 2. A sealed letter in her hand. She lifts her hand to knock, and waits. | slow push in to the letter, then her face | Ronja | *Hand it over? Open it? Keep it?* | the music thins; one heartbeat | **New** cast; the letter is a prop with no name on it. Those are real choices in the game (`ui/story.ts`). A raised hand is a pose to make: without it she stops in front of the door. |

### Town life, 48.9 to 77.7: things to do

| # | Time | Picture | Camera | Who, where | Words | Sound | How to capture |
|---|---|---|---|---|---|---|---|
| 19 | 48.9–51.3 | Morning. The door with the teal sign; you come out, and the cat gets up and comes along. | still, at your height | you, your door by the post office | **Town life** · *Stay as long as you like.* | door, one bird | **New +** your door `8.9, 0.95, -12.8` |
| 20 | 51.3–53.7 | The float dips, the line goes tight, and up comes a perch (1.2 + 1.2) | over the shoulder, then the fish | you, the canal | *Catch something.* | splash, reel | **New +** the 3D line, then the perch model on its warm card |
| 21 | 53.7–56.1 | Three pots with shoots; same frame, days later: strawberries, a tall sunflower, lavender | locked, close | the pots by your door | *Grow something.* | water, a small pop for each plant | **New +** two saves, one camera (section 5) |
| 22 | 56.1–58.5 | The fire in the big oven, Aino behind the counter; then cardamom buns | push in to the oven, then the buns | you and Aino, the bakery | *Bake something.* | fire, oven door | **New +** room camera; bun model |
| 23 | 58.5–60.9 | Eino nods at the water; a herring turns in the picture beside him | over your shoulder | you and Eino, by the canal | *Learn from the neighbours.* | reel clicks | **New +** first fishing lesson |
| 24 | 60.9–63.3 | You walk in at the café. Noora at the counter, a visitor at her place. | still, a little from above | you, Noora, Kerttu | *See who's at the café.* | cups, door bell | **New +** day 3, a Wednesday; door at `14, 0.95, -53.5` |
| 25 | 63.3–65.7 | Four things you made, on the beat: a lantern, a scarf, a kite, a bird table. Then Eino gets the scarf, and his face lights up. | locked; then close | your bench; Eino | *Make it. Give it away.* | four taps, chime | **New +** models from `lifemodels.ts` and `craftmodels.ts`; Eino really does love a scarf (`living.json`); his face with T1's reaction |
| 26 | 65.7–68.1 | Off the ferry onto bare rock; then a great glass lens, taller than you (1.2 + 1.2) | glides in; still | you, the Skerries; Ilse, the lamp room | *Take the ferry.* | sea, buoy bell | **New +** a save in which the ferry sails; lamp room door `28, 1.5, 182.2` |
| 27 | 68.1–72.9 | **Music goes quiet.** Your room over the post office: bare; then blue walls and shelves; then through to the attic; then the copper bath, the piano, the tiled stove | locked; soft fades | your room | *Make it yours.* | clock, a piano note at the end | **New +** the room with four lists of work (section 5) |
| 28 | 72.9–75.3 | Soup, a candle, and Aino laughing | close, at the table | you and Aino | *Ask someone to supper.* | spoons | **New +** supper view without its text |
| 29 | 75.3–77.7 | Night. Dark streets, and fireflies round you | walks with you | you, the fountain | *Go out again after dark.* | crickets, steps | **New +** the night walk |

### The lift and the end, 77.7 to 87.7

| # | Time | Picture | Camera | Who, where | Words | Sound | How to capture |
|---|---|---|---|---|---|---|---|
| 30 | **77.7–78.9** | Out over the whole town, letters flying | behind her | Siri, gale and kites | **Run.** | **lift**, drum | **From T1** (`s12`, another piece of it) |
| 31 | 78.9–80.1 | The door of shot 18 opens, and light falls on her face | close | Ronja | **Choose.** | drum, door | **New** warm light on cue; we don't see who is there |
| 32 | 80.1–82.5 | Fireworks over the square; you and the neighbours standing, seen from behind, looking up | rises slowly | you, Noora, Aino, Eino, Kerttu; the square | **Stay.** | drum, fireworks | **New +** fireworks and long table on one evening |
| 33 | 82.5–87.7 | The beam sweeps over and leaves the name behind | still | the cliffs | **Onni town** · *Rounds · Origin stories · Town life* · *Play free in your browser* | last chord, gull | **From T1** (`s17`), new words |

**Check:** opening 3.3 + 2.4×3 + 4.8 = 15.3 · Rounds 2.4×2 + 1.2×4 + 4.8 = 14.4 (29.7) · Origin stories 4.8 + 2.4×4 + 4.8 = 19.2 (48.9) · Town life 2.4×8 + 4.8 + 2.4×2 = 28.8 (77.7) · lift 1.2×2 + 2.4 = 4.8 (82.5) · title 5.2 = **87.7 s**.

**From T1:** about 16 s (shots 3, 4, 5, 30, 33). **New:** about 72 s.

| | |
|---|---|
| ![Café](img/trailer2/cafe.jpg) Shot 24, the café | ![Bakery](img/trailer2/bakery.jpg) Shot 22, the bakery |
| ![Supper](img/trailer2/supper.jpg) Shot 28, supper: the best new picture | ![Finished room](img/trailer2/home-finished.jpg) Shot 27, the room at the end |
| ![Lamp room](img/trailer2/lamp-room.jpg) Shot 26, the lens on the Skerries | ![Fireworks](img/trailer2/fireworks.jpg) Shot 32, the fireworks |

These are cut out of test pictures of the game as it is now, with bits of the screen still on them. They are not framed for the trailer.

## 5. Town life: the activities

I went through the guide, `living.json`, `life.json` and the code of the screens. The rule for the choice: **can you tell what it is in one or two seconds, with no text to read?** Fishing on the canal, the pots, the rooms, the people and the evening all happen in the 3D picture. Baking, brewing, the bench and the hour's work are played on **flat cards** over the town. Those I show by their result, not by the card.

### In the trailer

| Activity | What is seen | How to capture it |
|---|---|---|
| Fishing with the Hook | line, float, rings in the water; then the fish, turning | save with fishing at level 1; stand at the canal, face the water, Hook button. The fight itself is a card: leave it out. The fish is `lifemodels.ts` on its own canvas |
| Gardening | pots by the door: shoots, then full plants | one camera; `life.garden` set to three young plants, then to three ripe ones. The game draws both stages. No watering movement exists, so the water is only heard |
| Baking | Aino's oven with its fire; a tray of buns | go in at the bakery, `0, 0, -12.7`; then the bun model. Kneading is a flat card: not shown |
| A lesson from a neighbour | teacher and you, and the thing they talk about beside them | first day, talk to Eino until the herring shows; hide the text box |
| The café and its visitors | door, counter, a guest from another district | `n: 3` (a Wednesday), go in, walk by key; hide the labels |
| Making things | four finished things, one a beat | models on plain warm cards; no bench card |
| Presents | a face that lights up | the same reaction as T1 shot 15. The present card itself is not shown |
| Travelling; the Skerries | the landing place, then the lamp room | save as in the browser test "the ferry" (`ferry_line` built, day 13); bus stop, *The Skerries* |
| Your home | one room, four stages | the home view built with `works` = none; `paint, shelves`; `+ range, attic`; `+ bath` and the tiled stove, and furniture put up from the catalogue; panels hidden |
| Supper | two people, soup, a candle | invite Aino, go to *Table*; hide the text |
| Night walk | dark streets, fireflies | at home in the evening, *Out into the night*; walk to the fountain, `0, 0, 25` |
| A treat for the town | the long table, fireworks | order at Noora's counter the day before. The game allows one of them on a day, so **both in one picture needs the capture copy to add the table**. If you prefer it strictly true: fireworks only, with the neighbours standing on the square |
| The cat | gets up and comes along | it really joins you once you have met it (`cat_near` in `0-life.txt`); start from a save where it has |

### Left out, and why

| Activity | Why |
|---|---|
| Coffee and tea, kneading, bouquets, bees, sorting letters, serving, mending the clock | played on flat cards; reads as a menu in a trailer |
| Milking, rowing, drums | a ring and a mark on a card; the goats and the boat are not in the picture while you play |
| Reeling in a fish | card with bars; the tug and the fish tell it better |
| Skills page, hearts, the book (287 things) | lists to read. The book is a good reason to play, but needs more than two seconds |
| Letters at your desk, bottles, the night boat, ordering a parcel | need explaining |
| Building for the town (jetty, bandstand, glasshouse) | good before-and-after pictures, but the same trick as the pots and the room; third time is too much. **First reserve** |
| Learning to glide, swing, dash, sled | looks like Rounds, and would blur the two |
| The daily mail in Town life | the first third of the trailer is all mail |
| The clock tower, honey kitchen, school, library, smokehouse | lovely rooms, but three rooms are enough. The clock tower is **second reserve** |
| The other districts (Chinatown, the Hill, Fog Point) | one journey is enough; T1 showed Chinatown |
| The band, the days with something on (fish market, craft fair) | mostly prices and words; the band's stage has instruments, but nobody plays them |

## 6. All the words on screen

| Shot | Words |
|---|---|
| 1 | One small town by the sea. |
| 4 | Three ways to live in it. |
| 5 | Five couriers. And you. |
| 6 | **Rounds** · Five days. One courier. |
| 7 | Pick a Stamp. Change how you play. |
| 8–11 | Kai · Wilma · Bruno · Siri |
| 12 | Day five: the Festival. |
| 13 | **Origin stories** · Five couriers. One story each. |
| 14–17 | Kai · Wilma · Bruno · Siri |
| 18 | Hand it over? Open it? Keep it? |
| 19 | **Town life** · Stay as long as you like. |
| 20–26 | Catch something. · Grow something. · Bake something. · Learn from the neighbours. · See who's at the café. · Make it. Give it away. · Take the ferry. |
| 27–29 | Make it yours. · Ask someone to supper. · Go out again after dark. |
| 30–32 | **Run.** · **Choose.** · **Stay.** |
| 33 | **Onni town** · Rounds · Origin stories · Town life · Play free in your browser |

- The title screen says *New run*, *Story* and *Town life*. The trailer's names have to lead people to the right button (decision 2).
- The story list in the game has a line for each story. I left those lines out on purpose, and don't quote them here, so that you stay unspoiled.

## 7. Music

**Recommendation: `fogpoint.ogg` again.** I measured it anew (I can't listen to it): 100 beats a minute, bars of 2.4 s, and its biggest changes at 20.1 s and 106.5 s, with smaller ones at 39.3, 58.5 and 96.9. Those points fit this trailer very well:

| In the trailer | In the track | What happens |
|---|---|---|
| 0.0–10.5 | 9.6–20.1 | quiet |
| **10.5** | **20.1** | lift: the lamp comes on |
| 29.7 | 39.3 | new section: Origin stories |
| 48.9 | 58.5 | new section: Town life |
| 68.1 | jump from 77.7 to 96.9 (8 bars) | goes quiet: the evening at home |
| **77.7** | **106.5** | second lift: Run, Choose, Stay |
| 87.7 | 116.5 | dies away |

| Alternative | Licence | Note |
|---|---|---|
| `night.ogg` | supplied by you | the best fit of the others: 119 s, lifts at about 20 and 106 s like `fogpoint.ogg` |
| `town.ogg`, `festival.ogg`, `golden.ogg` | supplied by you | about as long, but no clear second lift; `golden.ogg` is the title tune |
| Apple Cider (OpenGameArt) | CC0, page checked 2026-12-08 (`docs/music.md`) | livelier; not in the game, not measured |
| *Morning Mood*, Musopen recording | public domain on Commons (`docs/music.md`) | very well known; not measured |

**Still open from T1:** `CREDITS.md` only says that you supplied the custom tracks. If a music service made them, check that its terms allow a video in public.

**Sound effects** come from the recipes in the game's own `ui/audio.ts`, as last time. Fireworks, reel, page and stamp sounds are there already. Splash, fire, spoons and crickets would have to be made. No outside recordings.

## 8. Short cut, 17.2 s

Music from 99.3 to 116.5 s of the track, as in T1, with the lift at 7.2.

| Time | Length | Shot | Words |
|---|---|---|---|
| 0.0–2.4 | 2.4 | the line in the canal (1) | One small town by the sea. |
| 2.4–4.8 | 2.4 | the letter on the doorstep (2) | |
| 4.8–7.2 | 2.4 | the dark lighthouse (4) | Three ways to live in it. |
| 7.2–9.6 | 2.4 | the lamp, and the five (5) | |
| 9.6–10.8 | 1.2 | Siri over the roofs (11) | **Rounds** |
| 10.8–12.0 | 1.2 | the letter in Ronja's hand (18) | **Origin stories** |
| 12.0–14.4 | 2.4 | the fish, the pots, supper, fireworks: 0.6 each (20, 21, 28, 32) | **Town life** |
| 14.4–17.2 | 2.8 | title (33) | Onni town · Play free in your browser |

## 9. How to make it

**What is left from T1.** The scripts, clean clips and both videos are in the working folder of an earlier session (`scratchpad/film`, not `scratchpad/trailer`, which holds only the first tests). **That folder is temporary and can be cleared.** Worth keeping: the capture script and its fixed clock (`film.cjs`, `lib.cjs`), camera, light and beam (`page.js`), every shot (`shots.final.js`), lettering (`text.cjs`), sound (`sfx.cjs`, `mix.sh`), the edit (`edit.cjs`) and the clips.

**What does not work by itself any more.** The clips were filmed in a copy of the game from 25 December with about a dozen small hooks in it: camera, time of day, where people stand, button presses, faces, five players. The game itself has none of these hooks, and has moved on a good deal since. The hooks have to be put into a fresh copy.

| Step | What | Done when |
|---|---|---|
| 1 | **Save the old tools** (scripts and clips) somewhere lasting. Scripts could go to `tools/trailer/`; videos stay out of the repository. | they are out of the temporary folder |
| 2 | **A fresh copy of the game with the hooks.** Filmed again, one old shot looks like the old one. | T1 shot 12 matches |
| 3 | **Town life in the capture script.** T1 started everything in free play. This needs `?story=life`, a prepared save for each shot, and a way through the morning card and the first talk. The browser tests in `tests/e2e/smoke.test.ts` do exactly that and give the steps. | shot 20 films from start to end |
| 4 | **Rooms.** Your home and the houses are drawn on canvases of their own, with their own fixed camera. The script must save the right canvas, set that camera, fill the frame (today you see dark space round the walls), and hide labels and panels. | shots 24, 27 and 28 |
| 5 | **Rough cut, small and with the music. You look at the timing here.** | you say yes |
| 6 | **Polish:** the Stamp cards (7), the light wipe between modes, grain and colour of the rooms matched to the streets, more people on the square (12, 32), the door that opens (31) | |
| 7 | **Final render**, both cuts and a still. If a new track or font comes in: `CREDITS.md`. | |

**Rendering time.** T1 measured 1.21 s for each picture. About 72 s of new film is about 2,160 pictures: **some 45 minutes of machine time for one full pass**, one after another, plus second takes. The rooms are not measured.

## 10. Risks

| Risk | What to do |
|---|---|
| **Too much in it.** Town life shows eleven things in 29 seconds. | The rough cut decides. Cut 25 first, then 22; give the time to 24 and 28 |
| **Rooms look like a doll's house** with dark space round them | Camera closer, so that the walls fill the frame. If that fails, a warm vignette |
| **Fishing seen from above** is dark, and heads cover the water | A low camera on the other side of the canal |
| **Fireworks in a red sky** lose their colour | Later hour, violet sky; they start at dusk and go on |
| **The three modes look like three games** | Same grain, colour and lettering everywhere; the doorstep that comes back |
| **Old and new clips don't match** (the game's beam and stars changed after T1) | Film the old shot again when it shows; the script is there |
| **A story slips into a picture** | Story shots are cast by the script and never open a story. Nobody who belongs only to a story is in them |
| **The trailer shows something people can't do** | Every shot was checked against the code; the exceptions are the long table on the same evening as the fireworks (section 5) and the hand raised to knock (18) |

## 11. Checked in the game

- **There now:** the five couriers and their moves; Stamps Momentum, Mail Hook and Early Bird; snow, gale, lantern night and the Lantern Festival; the pots and their stages; the line and float; the fish and craft models; the café, bakery and lamp room; six jobs on your home and eighteen pieces of furniture; supper; night with fireflies; the ferry to the Skerries; the long table; fireworks; the cat that joins you.
- **Not there, so not promised:** anyone kneading, watering or milking in the 3D picture; musicians playing in the band; more than one treat on a day; playing together in any of the three modes.
- **Not filmed yet, so not proven:** every shot marked *New*. The places are taken from the game's data and tests; the framing is my proposal.

## 12. Decisions

Decided on 2026-12-27: 1 yes; 2 *Origin stories* in both; 3 co-op left out; 4 the same music, and the project owner confirms it is fine for a public video; 5 **fireworks only**, no long table; 6 yes, without videos.

| # | Question | Recommendation |
|---|---|---|
| 1 | Run, Choose, Stay as the thread, with Town life the longest? | **Yes** |
| 2 | The trailer says *Origin stories*; the button in the game says *Story*. Which name? | **Origin stories in both**: it tells more. That is a small change to the button. Otherwise the trailer says *Stories* |
| 3 | Leave co-op out? | **Yes**, until it has a button on the title |
| 4 | `fogpoint.ogg` again, or another track? | **Again**: it fits to the bar, and the two trailers sound like one family. Please confirm its terms |
| 5 | Long table and fireworks in one picture, though the game gives you one a day? | **Yes, if** the game is changed to allow both; otherwise fireworks only |
| 6 | Keep the scripts in the repository (`tools/trailer/`)? | **Yes**: a third trailer would then be much less work. No videos |
