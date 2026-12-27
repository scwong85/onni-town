# Changelog

## 2026-12-27 — A new title page

- **The title is the trailer's last picture**: the lighthouse at dusk, with *Onni town* in its light. The beam sweeps round, the lamp flares as it passes you and the stars twinkle (all still with *Reduce motion*).
- **The three ways to play stand side by side**: *Rounds*, *Origin stories* and *Town life*, each saying where you are in it. *Continue run* is on top while a round is under way. Wardrobe, Album and Commissions are under them, then *How to play* and *Settings*.
- **Lighter on a phone**: the town is no longer drawn behind the title.
- **Fixed**: a tip about moving (*Vault*) could pop up over the title.
- **Fixed**: in Settings → Controls, a key or button pressed very quickly after choosing what to rebind could be missed.

## 2026-12-27 — The whole screen, and a lighter field book

- **The black strip along the top on some phones** (installed game): Android keeps the hidden status bar's place free. The first tap now asks for the whole screen, and again when you come back to the game. Not yet tried on a real phone.
- **The field book is lighter on a phone**: the town behind it stands still while the book is open.

## 2026-12-27 — Out into the night, and a second trailer

- **Fixed: in Town life you could never go out again after dark.** *Out into the night* now stands at home every evening, once a night, with the fireflies and the fish that only bite then.
- **The title's *Story* button is now called *Origin stories***, as in the trailer.
- **For developers: the trailer scripts** are in `tools/trailer/` (one command films, sounds and joins both cuts). No videos in the repository.

## 2026-12-27 — The morning card on a phone

- **Fixed: cards in Town life and Story stood at a slant** with *Reduce motion* on. The picture postcard, which should, had the same style name.
- **Fixed: on some phones a card was taller than the screen**, with its buttons out of view. A card now measures the screen it stands in.
- **The morning card fits a phone**: wide and low, two rows side by side, date and coins in the corners. When three or more people have something to teach you, they share one row (on every screen).
- **A plan for a second trailer**, for review: `docs/plans/T2-trailer-three-modes.md` (rounds, origin stories, Town life).

## 2026-12-26 — Town life: the Skerries

- **The Skerries can be opened.** From day 6 Halla has an errand: a boat, planks and tar, a rope, the right day. The ferry sails the next morning, and the Skerries are in the bus timetable.
- **Errands**: several visits in a row, some with something to bring. They stand in the notebook (*Today → Errands*) and in the list on the left. Six of them, five on the islands, with rewards you can keep.
- **Eight people out there**, who chat, take presents, have birthdays, ask for things and get mail. **Three teach**, two lessons each: the tide (Brynja), lamps and lenses (Ilse), the stars (Pia).
- **Three houses to walk about in**: the lamp room, Odd's smokehouse, the island school. Sixteen new models, and a page of ten in the book.
- Tests: the browser tests of the couriers' stories no longer depend on a fast machine (a countdown, or a talk begun early by a key press, could pass before the test looked).
- For developers: `quests` and `behind` in `story/life/living.json`, scenes `at quest <errand> <step>` in `story/life/a-skerries.txt`, `render/seamodels.ts`. **Save v36.** No protocol change. Plan: `docs/plans/L7-moves-doors-skerries.md`.

## 2026-12-26 — Town life: more to learn on your feet, a fish that answers, and doors you can see

- **Four new things to learn about moving.** Juho teaches the long line (three levels), Matti the sled (two), Arvo the wind (two, once you can glide) and Mei the short cuts of the trade (two, once you can dash). Gliding, the second jump and the dash go on to levels 2 and 3. You practise by doing them, up to 40 points a day each.
- **Eleven new models** for the lessons, all built in code.
- **The fish fight tells you how you are doing** (play test). **One button does all of it**: the one that throws the Hook. Press it when the fish tugs, hold it to pull, let go to let the fish swim. A banner says what to do, and turns green (✔) when it is right or red (✖) when it is wrong. Arrows and metres show the fish coming in or swimming away, both bars have names, the reel clicks, and it waits for your first pull. If you lose it, it says why. Letting go while it swims costs less than it did.
- **When a fish bites**, the button to press stands large in the middle of the screen (on a phone the button itself lights up).
- **Houses you can go into have a sign**, a mat and a ring of light at the step, and an icon on the map. Your own home has a teal sign with a house on it, seen from further off.
- **Fixed: the controller could not reach a card opened inside a house** (a talk with a visitor in the café, an hour's work, the kettle at home): it moved about in the room under it.
- **Merges to `main` publish to GitHub Pages again.**

## 2026-12-26 — Free play is hidden

- **Town life takes free play's place.** The title no longer shows *Free play*, *Start free play over*, *Home*, *Field book* and *Challenges*: all of them belong to free play. *Town life* stands next to *Story* now.
- **Nothing is removed**, and saves keep it all. `?mode=endless` plays it, a co-op link still opens it, and `?free=1` puts the buttons back.
- For developers: `freeDoors` in `src/main.ts`.
- **Fixed in Town life:** with Halla sorting mail beside your pots, the prompt said *Talk to Halla* while the key opened the pots; at the pots and at your own door the key could also take the place of handing over a parcel. Now the prompt and the key agree: a parcel comes first, then the door or the pots, then a chat.

## 2026-12-26 — Town life: something to spend your coins on

- **Work on your home** (at home: *Room → Work on it*). Six jobs from 900 to 16,000 coins: fresh paint in a colour you can change whenever you like, shelves to the ceiling, a proper range, through to the attic (the room gets half as big again), a copper bath, a tiled stove. Done overnight, one at a time, and there to be seen in the room. Each also does something for you.
- **The catalogue** (*Room → The catalogue*). Eighteen pieces of furniture, each with a model of its own, from a hat rack to a piano. Six a week, another page every Monday. They come with the morning boat, and have a page in the book.
- **How cosy your room is** now has names, and each of the four does something for you.
- **A treat for the whole town**, at the counter in Noora's café: a long table on the square, the band for a day, or fireworks over the harbour. It is on the next day, you see and hear it, and everybody is fonder of you. Once a week each.
- When you can afford the next job on your home, the list on the left says so.
- Changed: only the first 40 points of cosiness count at supper; before, there was no limit.
- For developers: `works`, `paints`, `catalogue`, `treats` and `ranks` in `story/life/living.json`, `work` on a slot in `life.json`; `ui/house.ts`, `render/homemodels.ts`, fireworks in `render/townlife.ts`. **Save v35.** No protocol change. Plan: `docs/plans/L6-what-a-coin-is-for.md`.

## 2026-12-26 — Town life: beyond the canal, seven more teachers, and rooms you walk about in

- **The other districts are open**, from the first morning: the Hill and the Cliffs on foot, the Island on foot or by bus, Fog Point and Chinatown by bus. Press Interact at a stop for the timetable: where it goes, who lives there, and who has something to show you. A ride is free. The five café guests are at home on their other days, and teach there too.
- **Seven new skills, two lessons each**, with their teachers where they live: goats and cheese (Liisa), boats (Ole), the sky (Arvo), tea the long way (Lin), knots (Henrik), sea angling (Rolf) and drums (Ning). They come one after another from the sixth day on.
- **What they open:** about twenty things to make, five sea fish at Fog Point's pier, the weather of the days ahead in the notebook, a boat of your own, goat's milk on the step in the morning.
- **Six more jobs:** milking, rowing and drumming in time, reading the signs, tasting tea, and which knot for what.
- **A parcel for further away** each morning from post level 2. It pays more than twice what one in town pays.
- **You walk about in the six houses**: keys, left stick, or tap where you want to go. Go up to a person, the counter, the shelves, the town's list or the board, and only that opens. The door lets you out.
- For developers: `sim/roomwalk.ts` (what stands where, sliding along it, the way round it), `render/farmodels.ts`, `bus` and `waters` in `story/life/living.json`, the game in time in `sim/townwork.ts`. No change to the save or the protocol. Plan: `docs/plans/L5-beyond-the-canal.md`.

## 2026-12-26 — Town life: things to make, doors to go in at, and a town to build up

- **The bench has six drawers and 68 things in them**, each with a model of its own: materials, tools and wear (made once, and of use every day: a landing net, an apron, a crab pot, a waxed coat), goods for one day (foot salve, bait balls, candles, a packed lunch), things for the room (a cosier room makes suppers count for more), things to give or sell, and a larder (smoked herring, jam, cordial).
- **Seven new skills.** Lumi teaches making and Kaisu knitting. Five people come over from the other districts, one each weekday, and sit in Noora's café: Veikko (carving), Greta (smoking and keeping), Kerttu (herbs), Wei (paper) and Meri (painting). Two lessons each, about real things.
- **Six houses you can go into**: the café, the bakery, the post office, the clock tower, the school library and Elsa's honey kitchen. Stand on the step and press Interact. Something for the day at the counter, whoever is in, what the next table is saying, one page a day in the library.
- **Three more jobs**: letters with wet addresses, a café full of guests, and a clock with a wheel missing.
- **Ten projects for the town**, on the list in the post office. Bring what they take in bits; what is complete stands the next morning and is of use every day: Eino's jetty, flags, awnings, nest boxes, lanterns, a glasshouse, a bandstand.
- **A parcel for yourself**: order one from Halla, and see in the morning what is in it.
- **The night boat** pays the full price for the first three of a kind, and half for the rest: a mixed crate pays best.
- Fixed: what you drink, use or put on works at once, not from the next morning. The film bars of a lesson no longer lie over the answers. On a doorstep the prompt says what the button does.
- For developers: `places`, `chat`, `reads`, `gear`, `use`, `perks`, `daily`, `cost` in `story/life/*.json`; `sim/living.ts` (`helps`, `bonus`, `craft`, `chipIn`, `order`), `render/interior.ts`, `render/craftmodels.ts`, `ui/indoors.ts`. **Save v34** (what was given to projects). No protocol change. Plan: `docs/plans/L4-doors-and-hands.md`.

## 2026-12-26 — Town life without an end: the first two weeks of spring

*Town life* on the title is now a life that goes on, day after day. The written week stays at `?story=town`, and has a button of its own on the title if you had begun it; what you made and found there comes along when you move in.

- **Teachers.** The post with Halla, fishing with Eino, gardening with Saga, baking with Aino, coffee and tea with Noora: six levels each, and at level 5 a way of your own. Three moves from three more people. A level takes practice, and hearts with whoever teaches it.
- **Each level is a lesson of its own**, 33 in all, about real things: how to tell a herring from a sprat, what happens in a coffee bean, why green tea wants cooler water. What is talked about turns in a picture beside the talk. There is one question to think about; a good answer is a little practice extra.
- **Only one mark is left over people: 🎓, when they can show you more.** Nobody wants to look in your bag any more. Everything else people say is just who they are. The marks for the bag are gone from the written week too.
- **Fifteen kinds of fish**, each modelled and painted, each with its place, its hour and its size. A fish has to be brought in: hold while it rests, let go while it runs.
- **Your own oven and stove**: seven bakes and seven cups, with the real heat and the real minutes.
- **The book**: 88 things to find, catch, grow, make and learn, with a shadow and a hint for what is missing. A full page pays.
- **Hearts** you can see, **coins**, a crate that goes with the night boat, eight tools, presents, birthdays, people who ask for something, and twelve kinds of days with something on. The evening adds it all up and says what tomorrow brings.
- The mail is still the daily job, and Halla's lessons bring points for the way you carry it.
- For developers: `living.json`, `at lesson`, `@ show`, `! right`, `! way`; rules in `sim/living.ts`, fish and kettle in `sim/townwork.ts`, models in `render/lifemodels.ts`, screens in `ui/living.ts`, and bots that live weeks at a time in `sim/livingcheck.ts`. **Save v33.** No protocol change.

## 2026-12-26 — Plan: town life without an end

- `docs/plans/L3-town-life.md`: a daily job and a life around it, eight skills with teachers (and seven for later), hearts that open deeper levels, coins and upgrades, seasons, and the order to build it in. A plan only; nothing in the game changes.

## 2026-12-25 — Town life: five more things to do

The play test said "I only look forward because I want to know what else I can do". Now each day from Tuesday to Saturday brings a new kind of thing to do, and it stays. The morning card says what is new and how it works. A week that is already under way gets everything that has opened so far.

- **Tuesday: letters of your own.** At the desk at home: to whom, about what, on which paper, and something in the envelope if you like. The answer is there in the morning. Everybody likes one paper and one small thing best.
- **Wednesday: a bottle in the canal**, with a letter in it. Answer it, and there is another a day later.
- **Thursday: a garden.** Four pots by your door, five seeds, water once a day (rain does it for you). New dishes and gifts come out of it.
- **Friday: the night.** Go home in the evening, and out again. The town is dark and nearly everybody is in bed. A few are not. Catch a firefly while it glows.
- **Saturday: an hour's work** for the baker, the florist or the beekeeper: three small games, by key, touch or controller. Nobody fails.
- More to put in your room, and on the postcard at the end. Nothing of this is needed for the ending.
- Also: a tip no longer lies over your room.
- For developers: `opens`, `garden`, `night`, `work` in `life.json`, `letters.json`, `night` under a day, `time: night`, `! work`, `if: work 3`; rules in `sim/town.ts` and `sim/townwork.ts`, screens in `ui/townwork.ts`. **Save v32** (a life has pots, letters, nights and work). No protocol change.

## 2026-12-25 — Town life: the whole week

Monday and Tuesday were two days to try; now there are seven, with an ending.

- **Wednesday to Sunday.** New weather (fog and rain), a new face in town, and a last evening. The week ends in one of several ways, by what you chose and what you found out. A week that stopped after Tuesday goes on from there with everything in it.
- **Suppers go further.** More people can be asked, some a second time. They notice what is in your room and what is on the table. More dishes, each learned from somebody. On one evening there can be two guests.
- **More to find, mend and give**, and four more things to build for the town. They stand there the next morning.
- **The list only has what is new that day**, and gets shorter through the week.
- **A picture postcard at the end**, with what you built, mended and won over on it.
- Cut scenes at the end of a day are seen where they happen, no longer from the bed. Words said with weight are in italics. "Tips double" no longer comes up at golden hour in a story, where nobody tips.
- For developers: `scenery`, `block … if`, `weather: rain`, `evening`, endings with a `card`, `tries` with `days`, a `kite` for the stage; `ui/postcard.ts`. The checker's bots now also sleep through a week. No save or protocol change. What happens in the week is only in `story/town/` and the SPOILERS file.

## 2026-12-25 — Town life: you can see what there is to do

After the first play test ("I don't know which activity I can do"):

- **Things to do here**, a short list on the left with the way there: three at a time, ticked off as you do them. The one you are near says how. All of them are in the notebook.
- **A mark over people**: **…** has something new to say, **?** is curious about something in your bag.
- **The place for the day's letter is lit up**, and the water says that you can fish there, also when somebody stands beside you.
- **What you fish up is held up in the middle of the picture.**
- **To show is not to give.** Nothing leaves your bag unless you say so, and afterwards the game says where it went. Kept things can be shown again; the mail comes last on the list.
- **The stray no longer disappears.** It runs down the street and sits there. Beside it you are told what it wants, and a fish can win it over on the first day.
- Fixed: `{item}` in your own replies now reads as the thing's name. A tip no longer lies over a conversation.
- For developers: `tries` in `life.json` (`triesNow` in `sim/story.ts`), `aside` on a thing that is not yours. No save or protocol change.

## 2026-12-25 — Town life, a test: Monday and Tuesday

- **A new mode, *Town life* on the title screen** (`?story=town`). You are yourself, you live in the room over the post office, and there are no Stamps, coins, stars or levels. A few parcels a day; the rest of the day is yours. Rounds, free play and the five stories are untouched.
- **Fish the canal with the Mail Hook**: throw it in, wait for the tug, pull. The camera comes round so you can see the water. Something glints where something lies.
- **Things to find, mend, make, give back, give away or keep.** Open your bag to people: they have something to say about what is theirs, or was meant for them.
- **A home**: put things up on shelves, walls and floor; a bench; a stove; an invitation to write, and supper at your table with whoever comes.
- **The sun waits at dusk.** The day ends when you go to bed. Mail left over waits until tomorrow.
- Nobody has a mark over their head. Two days for now: they are there to be tried before the rest of the week is written.
- "Receive the A box of cogs" now reads "Receive the box of cogs", everywhere in the game.
- For developers: save version 31 (a life in a story slot; nothing changes for older saves). `sim/town.ts` (rules), `ui/town.ts` (the room), `render/townlife.ts` (door, line, glints, stray), `story/town/life.json`; the writing format is in `docs/story-writing.md`. New tests: `tests/town-life.test.ts`, and one in the browser suite.

## 2026-12-25 — Plan: a test week of town life

- `docs/plans/L1-town-week.md`, for review: a separate mode for testing, seven days, two districts, six people, things to make and four things to build. What happens in it is in `L1-town-week-SPOILERS.md`. Second version the same day, after the owner asked for more small-town life: hook-fishing, lost things to return or keep, mending, suppers by invitation, a room of your own and a stray. Nothing is built.

## 2026-12-25 — Research: small-town life

- `docs/plans/R-town-life.md`, for review: free play as a life in town with the mail as your job, what the engine already has for it, what it lacks, and a test week. Nothing is built.

## 2026-12-25 — Research: playing without steering, or in turns

- `docs/plans/R-passive-and-turn-based.md`, for review: what other games do, a check on 32 of our days (going to the nearest stop was the best plan on one of them), and four ways to do it. Nothing is built.

## 2026-12-25 — The lighthouse's light, and round stars

- **A mended lighthouse throws a long, soft beam** with a glow round its lamp, as in the trailer: faint by day, full at night. Fog Point's light has the same one. It was a short solid cone.
- **Stars are round dots**, not little squares.
- For developers: `src/render/beam.ts`, shared by both lights. Looks only: no save, protocol or sim change.

## 2026-12-25 — A trailer

- Two cuts, 76 and 17 seconds, made after `docs/plans/T1-trailer.md`. The videos are kept outside the repository. No game code changed.

## 2026-12-25 — "How Wilma moves": every courier's moves, played live

- **Pick a courier for the first time and a dialog plays their moves**: two or three short scenes on a loop with the real models, beside a few words and the buttons as you have them bound (keyboard, controller or touch). The buttons light up as the scene presses them. It lies over the dawn pick, so nothing waits for it: Skip, ✕, Esc or B closes it.
- **The first time you take a subclass, one scene shows the new move and what you give up.** In the middle of a day the day waits.
- **See them again** with *See moves* under the courier on the select screen, *See the move* at each subclass there and on your subclass card in the shop. Hiring a courier in free play shows their moves once too. Settings' replay of the guided steps brings the dialogs back.
- With reduced motion the scenes are stills, stepped through by hand.
- For developers: the scenes are data in `src/data/moves.json`, worked out by `render/movetrack.ts` (no Three.js) and drawn by `render/movestage.ts`; tests hold them to the sim's speeds, distances and gravity. Browser tests get the dialog by itself only with `?moves=1`. `E2E_PORT` picks the port. No save or protocol change (`onni.moves` in local storage keeps what was seen).

## 2026-12-25 — Story skills that did nothing

- **Seven story skills now do what they say.** Kai's Long slide and Wilma's Big shawl bring the glide they improve. Bruno's No brakes gets him up to speed in half the time and stops him slipping. Siri's Hurdler and The long one bring the momentum they need. Wilma's Room at heel is now *At your heel* (what an animal does there, it does half as well again), and The flock lets her walk through crowds. Points already spent count.
- **Bruno's Dumb waiter** hands over any parcel in the stack, as it said. Seven other skills now say what they really do.
- **Free play:** hiring Bruno no longer shortens your throws to 3 m.
- `tests/story-skills.test.ts`: every rank of every skill changes something, and has what it needs to work.

## 2026-12-25 — Documentation brought up to date

Every claim was checked against the code. What that check found in the game is fixed below.

- **New: `docs/COURIERS.md`**, a guide to the five couriers. For each one: signature, trade-off, kit, own move, both subclasses with what the button does, the hybrid set, and how to play them well. Buttons are given for keyboard, controller and phone. It also has the shared moves with their numbers, the *fine line* rule, what differs between the modes, and every story skill, without spoilers. `README.md` and `docs/HELP.md` link to it.
- **`docs/HELP.md`**: the three modes up front, a controls table with a phone column, real co-op verbs, how story mode's days and skills work, ranks and hired couriers in free play. Out-of-date numbers are fixed (save version, mail per player, legendary odds, Bruno's roll).
- **`README.md`**: three ways to play, all eight challenges, save 30 and protocol 39, what CI runs. **`docs/DESIGN.md`**: what comes next is M42.
- **`docs/story-writing.md`**: every example is now made up, so it spoils nothing. New: `town:`, `gate`, `opengate`, and which skill effects need something else to work.
- `CREDITS.md`, `docs/music.md` and the Status lines of seven plans.

## 2026-12-25 — Story mode: all six parts, for all five couriers

- **Ronja's story is complete**: parts 3 to 6, days 11 to 30. A story that stopped at day 10 goes straight on.
- **Kai, Wilma, Bruno and Siri each have a story of their own**: six parts, twelve days, with their own question, people, choices and endings. Each has a skill tree of their own as well. The title's *Story* button now asks whose story, and says where each one is. Each is saved by itself.
- **Every day has one run or task of its own to win.** A test plays each run without skills and has 2 to 6.5 seconds left.
- Endings depend on what you chose. Ronja's story is the best one to start with; the others happen in the same weeks.
- New places for a story: every district, by day, in snow and at night. New things in films: a rowing boat, a stove, a barn and more.
- Close-ups in films look past other people's heads, not only past walls.
- When one film led straight into another, the evening light jumped back to day and people turned away. They now stay as they were.
- For writers: `use:`, `hair:`, `blurb:`, and `run … like …` with `pace:` (courses in `story/courses.json`), in `docs/story-writing.md`.
- The checker plays every combination where it can and samples the rest. No save or protocol change.

## 2026-12-24 — Story mode: days 9 and 10, the end of part 2, and a button on the title

- **Story button on the title.** It opens the story, or goes on with it, and says at which day. The link `?story=ronja` works as before.
- **Days 9 and 10** end part 2: ten days in all. Both have a run with short clocks; a test wins each with 2 to 6 seconds to spare, without skills.
- The question on screen can have a number beside it that grows during the day (`count` in `docs/story-writing.md`).
- The checker plays every combination of choices, now over four thousand, so its test takes about a minute. No save or protocol change.

## 2026-12-24 — Story mode: day 8

- **Day 8.** A round again, with a run of its own. It has four short clocks; a test wins each with 3 to 6 seconds left, without skills. The story now waits for day 9.
- For writers: the things `sack`, `table` and `chair`. No save or protocol change.

## 2026-12-24 — Story mode: day 7, and climbing by the fingertips

- **Day 7.** The story now waits for day 8. After day 6 its run was called easy, so this one is harder: a climb, and a clock with only a few seconds to spare for somebody with no skills. A test plays it that way.
- **Nobody slides off an edge they just reached.** Coming down within 35 cm below a ledge used to be too low to climb and too high to step: the courier slipped off. Now they pull themselves up. It holds for every courier, in every mode. How high a ledge can be is measured from where they last stood as well as from the ground below, so a jump from one high board to the next works. Cliffs still need a double jump.
- **Ronja's vault only takes what they could vault from the ground.** Higher things they climb, and stay on.
- **The lighthouse at Fog Point is as solid as it looks.** An unseen wall stood across its rock, and the tower's top could be walked through.
- For writers: `plank`, `stone` and `tide` blocks, the thing `lens`, and `task: none`, in `docs/story-writing.md`. No save or protocol change.

## 2026-12-24 — M41: three more animals, tricks to teach, and the other five challenges

Free play only. The plan's swing for the Mail Hook is put off by the owner: the Hook is as it was.

- **Puffin** (cliff ledges, clear days and gales; good with fragile mail). Come down to its ledge from the cliff top with Jump held and land softly beside it, twice. At your heel, a jump no longer cracks fragile mail; a hard fall still does.
- **Owl** (the cliff top, in fog; good with mail in fog and at golden hour). Creep up while it looks away and stand still when it turns. At your heel you see further in fog, and in fog and at golden hour an arrow shows who the parcel in your hands is for (not for secret mail).
- **Reindeer** (the Hill, in snow; good with hot mail). Walk ahead of it: it follows in your footprints to a patch of lichen. At your heel, hot mail cools half as fast and you keep your footing on snow.
- **Teaching.** An animal whose field book page is full can teach its trick to any other you have met: *Learn a trick* on the pupil's page. The pupil is then good with the teacher's kind of mail too (+1 ★, still three a day). One learned trick at a time; a new one replaces it.
- **Five challenges**: Halla's quay (hand-over, urgent), Mrs Pip's canal (storm, secret), Liisa's stairs (climb, heavy, in snow), Maja's fog (storm, cold, in fog) and Brynja's boardwalk (hand-over, fragile). They bring their own weather, and four of the five begin where they are. All eight districts have one now, each with its postmark.
- The day's word about an animal can be about any that is out, not only the first in the list.
- On a guest's screen, an animal won over during the day is now the right one straight away (before, its kind came from the morning's plan).
- Tests: a bot wins each animal over and passes each new challenge on foot, without skills. Save 30, protocol 39.

## 2026-12-24 — Story mode: day 6

The first day of part 2, on its own, to see whether the style of days 1 to 5 carries on. The story then waits for day 7.

- **A finished story goes straight on to it**, with everything it knew, its bag, its animal and its skills. The endings of part 1 are now one card at the end of day 6.
- **A new question** takes over from the first one, with its own days left and its own steps. What was found out before is kept in a fold on the story page.
- **A run of its own**, in several stages, with things to catch. A test plays it with no skills.
- Fog Point's lighthouse no longer glows at night before its lamp is mended.
- For writers: several questions, a step whose answer isn't written yet, `letter` spots, `pole` blocks, and the things `mail` and `flash`, in `docs/story-writing.md`. No save or protocol change.

## 2026-12-24 — Story mode: what matters, and what a choice leads to

After the play test of all five days: the notes were too long, nothing showed how they belong together, and nobody could tell which choices had consequences.

- **The story page is a short chain**: the question, the steps to the answer that are found, and the one that is open now. Small notes are folded away.
- **A step nearer the answer has a card of its own.** Small notes no longer pop up.
- **A choice that will be remembered says so** when it is on offer. What came of it is told when it happens, on the evening card, on the story page and at the end of the part.
- **Each morning begins with where things stand**, in two or three sentences.
- **`!` is only for people who take the story further.** Somebody who only wants a chat has `…`.
- **Friday's last scene** says why Ronja wasn't there.
- For writers: `trail`, `deed` with `so`, and `recap`, in `docs/story-writing.md`. No save or protocol change: a story already begun shows all of it.

## 2026-12-24 — Story mode: days 2 to 5 rebuilt round the question

After the play test of day 1, which worked.

- **The countdown sign is gone.** It was too bright to read, and the line on screen says the same.
- **Every day gives a piece of the answer** to the big question, and it is answered on Friday.
- **Somebody's old notes go on** through days 2, 3 and 4.
- **A run with its own shape on every day**: over rafts, over boats, off a height, and against the clock. Two of them end in a slow-motion leap.
- **New choices that cost something**, on days 3 and 5, and a new last scene. The endings follow from them.
- A test plays every new run with no skills. To see it all, begin the story again. No save or protocol change.

## 2026-12-24 — Story mode: day 1, second rebuild

After the play test: the day did better, but nobody noticed its big question, and the chase did not stand out.

- **The question has a scene of its own**, and then stays on screen under the goal, with the days that are left. It is on the morning card and the story page too.
- **The deadline stands in the world**: something you walk past, and that changes every morning of days 1 to 5.
- **The chase is a set piece**: three crates, four things to jump on, and a last glide in slow motion, with its own music (CC0, see `CREDITS.md`). Falling into the water costs a moment, not the race. The other countdowns of the story have the music too.
- **There is more to find on day 1**, and the end of the day is new. Days 2 to 5 have only the few lines that follow from it.
- For writers: `question by …`, `block raft: …` and the `board`, in `docs/story-writing.md`. A test plays the chase with no skills.
- To see it, begin the story again. No save or protocol change.

## 2026-12-24 — Story mode: faces that go with the story

- **Sixteen moods on every face**: calm, warm, happy, sad, crying, tired, shy, angry, stern, brave, worried, shocked, wincing, sly, doubtful and thinking. Before, a townsperson had one painted face for the whole game, and Ronja's five were never used in the story. Everybody keeps their own eyes, brows and lips; the head goes with the mood too.
- **Every line of days 1 to 5 has its mood**, and people who only listen react as well. A mouth moves while its line is said, and people blink.
- **You see who is speaking**: in a shot of two the camera goes over to the speaker (it stayed behind Ronja's back), and people in a cut scene look at each other instead of about them.
- Outside the story: townsfolk nearby blink, and somebody who gets a parcel looks happy, touched, startled or cold with it.
- For writers: `name (sad): …` and `@ feel name sad`, under *Faces* in `docs/story-writing.md`. No save or protocol change.

## 2026-12-24 — Story mode: day 1 rebuilt, as a trial

- **Day 1 of Ronja's story is new**: another opening, somebody who wants something, and a question that is asked out loud. What you answer decides how day 2 begins and how much Halla asks of you. Days 2 to 5 are otherwise as they were, with a few lines that remember day 1.
- **Its chase is played, not only run**: a place to go to can now be in the air (`at air` in a story file), reached by jumping and gliding. A test plays it with no skills, and checks that there is room to spare.
- In a story's own places the passers-by of Onni no longer call out their greetings.
- A story in progress goes on as it was; begin a new one to see the new day. No save or protocol change.

## 2026-12-24 — Story mode: play-test fixes after days 1 to 5

- **People in a cut scene walk round things**: houses, benches, stalls, the parked van and each other (they went in a straight line). They follow the ground on steps, and a carried lantern stays with whoever carries it. A new test walks every film of the story and fails if anybody goes through something.
- **The gull is a proper gull**, sculpted like the animals: grey back, black wing tips, hooked bill, webbed feet and a scowl. It looks about and pecks on the ground, and beats its wings in the air. Its scenes are filmed from closer.
- **A countdown shows the way**: an arrow and the metres to go, under the seconds. The usual arrow was hidden while one ran. The chases on days 2 and 5 allow about twice the time, and the words say where to run.
- **Foggy days are foggy, not glaring**: the fog was painted brighter than the sky, and the sky, the sea and the ink lines ignored it. Now all of them go into one soft grey. This is so on every foggy day, in rounds too.
- No save or protocol change.

## 2026-12-24 — Talk to people from a few steps away

- **A conversation starts from 3.4 m** (it was 1.8 m, nearly touching), and from 3.8 m with someone walking past. Not through a house. In story mode a letter is handed over from as far, because it begins a conversation too.
- Beyond arm's length a shop, a bus stop or a parcel to pick up goes first, and somebody you have mail for, or who has mail waiting, is still walked up to. On a normal day the hand-over distance is as before (2.2 m).
- If you do stand right up against somebody, the conversation camera comes further round to the side, so the two no longer hide each other.
- No save or protocol change.

## 2026-12-24 — Story mode: everybody has their own voice

- **All the dialogue of days 1 to 5 of `?story=ronja` is rewritten** after some reading about how people really talk, and about what makes machine-written stories sound alike. Each of the 18 people has a voice sheet: how they build a sentence, what they notice, what they never say, and how you can hear that something is wrong. The events, choices and playable parts are the same.
- Nobody sums up the story any more, and far fewer scenes end on a clever line.
- For writers: a *Voices* section in `docs/story-writing.md`, and `tools/voices.py`, which puts one person's lines in a row and counts them.
- No save or protocol change. A story already begun goes on with the new words.

## 2026-12-24 — Story mode: a skill tree with levels, and days 2 to 5 written anew

- **Skills are a tree now**, with three branches (the road, the post, people), 20 skills and up to three ranks each. A skill opens when the ones before it are learned; two pairs at the top close each other, so a courier has to choose. Learn one on the morning card or on the story page, at any time of day.
- **Experience and levels.** Talking to people, finding things out, handing over parcels, keeping up with a countdown and getting through a day all give experience. Every level is a skill point, about two a day. The evening card shows where it came from.
- **Skills change conversations.** Some replies are there only with the right skill, and carry its name. *Good ear* tells you when somebody is leaving something out.
- **Days 2 to 5 of `?story=ronja` are new**, in the way of day 1: a film to open and to close each day, plain speech, one thing to play on every day, and choices that later days remember. The end cards are new too. No spoilers here. Start the story again to see it.
- A first click on a skill never spends a point; the day's clock makes way for a countdown; people with something to say in the story *want a word* (it said *has a favour to ask*).
- For writers: `! xp`, `skill id 2`, `(hides)`, `mail 4`, more things and sounds for the stage (`docs/story-writing.md`).
- Save version 29: skills learned before stay, at their first rank, and days already played count as experience. No protocol change.

## 2026-12-24 — Story mode: cut scenes, and day 1 written anew

- **Cut scenes.** The camera moves between set places with bars above and below, people walk and turn, a vehicle or a boat arrives, the light changes, and the words are captions. They read on by themselves; a press goes on sooner, and one button skips as far as the next question. *Reduce motion* cuts in place of gliding.
- **Something to play against the clock.** A story scene can start a countdown, shown at the top of the screen. When it runs out the story goes on a different way: nobody loses the day. A pillar of light marks where to go.
- **Day 1 of `?story=ronja` is new**: a clear goal from the first scene, fewer people, plain speech, choices that come back, a film to open and to close it, and a playable set piece. Days 2 to 5 have small changes so that they fit. Start the story again to see it.
- No name tags hang in the picture during a conversation or a film, and passers-by stay out of films.
- For writers: cues (`@ film`, `@ shot`, `@ go` …), `! then`, `! again`, `! timer`, `at call`, `beacon`, and a `size` for people (`docs/story-writing.md`).
- No save or protocol change.

## 2026-12-24 — Conversations up close (play test)

- **A conversation with something to answer is seen from over the courier's shoulder**, 45° to the side and close, with the two face to face. If a wall is in the way the camera takes the other side, or goes higher. Afterwards the view glides back to where the player had it. In story mode and for townsfolk's chats with replies; short thank-yous don't move it, and *Reduce motion* turns it off.
- Fix: in story mode the *Day can end here* label lay over the thank-you after a delivery. It and the goal now wait until any conversation is over.

## 2026-12-24 — Story mode, part 1 (behind `?story=ronja`; no button)

- **The first five days of Ronja's story**, about 9,200 words over all branches, with choices, letters to decide about, an animal, skills, and end cards that change with what you did. No spoilers here.
- **What to do next is always on screen** in story mode, and changes as the day goes on.
- **New for writers** (`docs/story-writing.md`): people and places of a story's own, days somewhere else, letters nobody can place yet, own words on envelopes and buttons, a skill that works the moment it is taught, evening light, ending lines for some, and parts: a slot that finished part 1 goes on when part 2 has days.
- In story mode the signs at closed gates say *closed* (not a rank), a foggy day looks foggy from close by, and the player's lines carry the courier's name.
- Fix: *Start this story again* was half hidden behind the buttons above it.
- No save or protocol change. Rounds and free play are as they were.

## 2026-12-24 — Checks: the browser suite in three parts; the guest left in the lobby

- The browser suite runs in three parts on three machines (`E2E_PART=1/3`); in one piece it took up to 74 minutes and ran out of time.
- Co-op tests: the test-only connection could swap two messages when a page had been busy, so a guest heard *start* before *welcome* and stayed in the lobby. The real connection keeps them in order.

## 2026-12-24 — Play test: naming with a controller, Siri's speed, the end of a story day

- **Naming an animal works with a controller.** The question takes the pad, *Suggest a name* offers one (nobody has to type), and the game waits meanwhile. A jump still being pressed when it opens is no answer.
- **Siri's Stay up is felt.** The first touch gives 2.5 m/s, the next two 1 each (it was 1.5 three times; the total is the same). Each touch has a puff and a rising note, and a wind trail grows behind her.
- **Story mode says when a day can end.** A label stays on screen until you go on (it was a message for four seconds), and *Call it a day* is the highlighted button on the story page.

## 2026-12-24 — Fix: Talk is offered only when it works

- For three quarters of a second after a conversation the game takes no Talk (so a tap on the last line can't start another), but the prompt already said *Talk to Saga*, and the press was lost. The prompt now waits too.
- *Wriggled free!* floats up over the courier instead of filling a second box beside *Catch!*.

## 2026-12-23 — A story has its own animal

- The animals the player has met stay in the town. A story brings its own, one at a time: from the first day (`animal: corgi`) or where it joins (`! animal corgi`). It walks with you at once and is there again the next morning.
- In the demo a corgi joins at Old Bram's bench. The checker finds a story that asks for an animal that never comes.
- The story screens are checked with a controller.

## 2026-12-23 — Story mode framework (M40, first part; not visible yet)

- **The tools for story mode, not the story.** Nothing changes for players: there is no button. `?story=demo` opens a three-day placeholder about a lost bun recipe, for one courier (a link with a room says so).
- **Writing:** stories are text files in `story/`, turned into JSON by `tools/story.py` (`--check` in the tests). How to: `docs/story-writing.md`.
- **What it can do:** scenes with branching replies, facts, trust and sides in words, letters to deliver, return, open or hold (a held one keeps its place in the bag), days of several kinds (never two alike in a row, a clock only on rounds and storms), a skill tree for Ronja that switches on Stamps the game already has, a story page, and a camera that moves in a little when two people talk (not with reduced motion).
- **The checker** (`tests/story-check.test.ts`) finds scenes nobody reaches, facts nobody sets and dead ends, and plays every combination of the big choices; a bot plays many seeds to an ending.
- **Not built yet:** the *follow* day, skill trees for the other couriers, story mode online, the story itself.
- Save 28: a `story` slot for each story, apart from rounds, coins and Stamps. No protocol change.

## 2026-12-23 — Fix: the HUD stays quiet on a slow device

- On a device that runs the game slower than the clock, a walk counted as standing still and the whole HUD came back. The courier's speed is now measured in the game's own time.
- Browser tests wait longer for things to appear, for slow CI machines; what they check is the same.

## 2026-12-23 — Small fixes: animals, golden hour, zoom

- **Animals say how to win them over:** within 10 m of one you have not met, its line shows in the prompt ("Jump beside it three times").
- **The clock says *Golden hour* when it starts:** in a round that is the last sixth of the day, not the last fifth; twice as long on Lantern night, and from midday with Night Owl.
- **Zooming no longer sends a pet:** on a controller LB is Send, and LB with the right stick zooms. A press with the stick is now only a zoom. A tap of Send counts as you let go, a hold after 0.2 s.

## 2026-12-23 — Fix: closing the Dispatch board put mail down in front of you (play test)

- **The cause:** B closes a panel and is also Drop. Still held a moment after the panel shut, it counted as a new Drop: what you held, or the next parcel from your satchel or a pet (even one far off on its errand), landed at your feet. It happened with the Dispatch board, the map, the settings and every other panel closed with B.
- **The fix:** a controller press made in a panel belongs to it until you let go.
- **Drop leaves pets on an errand alone:** with empty hands it takes the next parcel from your satchel or a pet at heel, no longer from one that is off delivering.
- **Keyboard and mouse on the board:** a click on it no longer throws the parcel in your hands, Q no longer sets it down, and Send (X) closes the board for good (letting go of the key opened it again).

## 2026-12-23 — Tutorials, tips and guides brought up to date

- **How to play and tips:** subclasses (you convert at three Stamps, and the other style's Stamps go dormant), when Stamp picks come, how fragile, hot and cold mail loses stars, and the Mail Hook as it works now, also on the controls page.
- **Keys:** tips name the button of the device in your hands (controller and phone showed the keyboard's), and the quest log, shop, briefing, morning and delivery list show your own bindings.
- **Blurbs:** Ronja's Vault, Siri's kit, the pet shop, the rank 2 unlock and the commissions say what the game does.
- `HELP.md`, `README.md`, `DESIGN.md`, `CREDITS.md` and the plans' status lines match the build. No rule, save or protocol change.

## 2026-12-23 — Moves, slice 2: Leapfrog, Roll on, Stay up

- **Wilma's Leapfrog:** when she jumps at a run, a pet runs ahead to where she comes down; Jump again bounces her off its back. A corgi sends her 3.9 m up and a goat 4.7 m (a jump is 1.6 m), at 9.5 m/s. Not with heavy or fragile mail. Each pet's `bounce` is in `pets.json`.
- **Bruno's Roll on:** running on builds up to 10 m/s with wide turns, through crowds and crates. 40 m take 4.4 s instead of 6.7 s. The more he carries, the longer the roll waits for him when he stops.
- **Siri's Stay up:** each roof, crate, wall or hook she touches without landing in the street makes her 1.5 m/s faster, three times, and gives back the double jump. 46 m over roofs take 5.8 s instead of 7.7 s. Her wall kick goes higher.
- **You can see them:** *Jump!*, *Kick!* and *Roll through!* markers, a glowing Jump button on a phone, and a bar by the purse for the roll and for Siri's touches. Each has a one-time tip.
- All three count in the fine line (15 moves).
- **Fixed for guests online:** a guest who was in the lobby when the day began was not told anyone's Stamps, so the game did not predict their courier's own moves. The start message now carries them.
- Protocol 38 (one more byte per courier, only while a move is in use). No save change.

## 2026-12-23 — Climb, Vault and Pass (play test)

- **Climbing starts almost at once:** about 0.2 s from the push to the top (was 0.6 s).
- **Vault now pays:** Ronja springs off the obstacle into a long leap at 10 m/s. New crate rows stand along the streets in every district.
- **Pass can be seen:** a **Jump!** marker (and a glowing Jump button on a phone) shows while a passed parcel is in the air, and a tap of up to 0.35 s now counts (was 0.2 s).
- Protocol 37.

## 2026-12-23 — The Mail Hook slings you on (play test)

- **It used to stop you:** a roof hook set you down slower than a run, a post only popped you up. Now, with the stick held, the hook slings you on at 10 m/s the way you steer, over the roof or round a corner. Let go of the stick to land on the roof as before.
- **Hooks chain:** pressing the Hook in the air, or while still on the line, goes to the next one. The line reaches 16 m (was 12), so 69 of 96 hooks lead on to another, at least four in each district. An umbrella keeps most of the sling's speed.
- **You can see it is ready:** on a phone the Hook button glows when there is something to catch and dims when there is not. Everywhere, a marker by the target shows the key and what it does (*Hook*, *Pull it in*, *Hand over*), with an arrow when it is off the screen. It knows about walls in the way; the old ring did not.
- Siri's sling is 20% faster than the others'.

## 2026-12-23 — Moves, slice 1: keep your speed

- **Kept speed.** Speed above running pace (dash, Hook, sled, stairs down) fades over about a second instead of being braked at once. Stopping and sharp turns brake as before.
- **Hop and skip.** A tap is a small hop, a held jump goes the full height and hangs a little at the top. Jumping again just as you land is a skip; pressed just above the ground it waits for the landing instead of spending the double jump.
- **Ronja's Vault:** she runs over low walls, benches and crates without stopping, a little faster each time. Everyone else still climbs.
- **Kai's Pass:** tap Throw at a run to send the parcel ahead; catching it in the air throws him up high.
- **Fragile mail may jump again,** but a full jump's landing cracks it (hands, stack and satchel). A hop, glide, climb, vault or skip does not. Dry Bag, Featherfall and Paper Wings now protect it from a jump's landing.
- **A fine line:** three different moves on the way without standing still score +1 ★, three times a day at most; the moves show on the Deliver-to card.
- Nineteen low crates in rows in the Harbour and Old Town (`LOW_ROWS` in `tools/layout.py`).
- Siri's Long Jump leaps from running pace, so leaps no longer multiply each other now that speed is kept.
- Not yet: Wilma's, Bruno's and Siri's own moves, and rows in the other six districts.
- Protocol 36 (a courier's record is smaller: hand-over and line fields are sent only when in use). No save change.

## 2026-12-23 — M39: days that are not rounds

- **Three kinds of day.** Climb (one parcel to the top), Storm (the water takes mail one piece at a time; save three of five) and Hand-over (ask neighbours to stand in a line; the parcel goes down it).
- **In rounds,** day three holds one of them on top of its usual mail.
- **Three district challenges** in free play, from the title screen: Meri's cliffs, Olli's storm, Mei's chain. Passing gives a postmark. There are no skill points yet: they come with the story.
- Protocol 35, save 27 (postmarks).

## 2026-12-23 — M38: seven animals

- **Animals are met, not bought:** cat, corgi, seal, pelican, goat, fox and otter, each with its own place, hour, weather and small moment to win it. A new game chooses one of cat, corgi or seal; pets you already own stay.
- **The field book:** name, where you met, eight tasks (any five fill a page), and moments it writes itself.
- **Matchups:** the right animal for a parcel pays +1 ★, three times a day at most, in rounds too.
- **One animal at a time** (two with a pet harness; Wilma brings four). The pet shop now sells coats, not animals.
- Not yet: each animal opening its own kind of place, and teaching.
- Protocol 34, save 26.

## 2026-12-23 — M37: the Mail Hook and Bargains

- **Mail Hook** (V, right click, pad Y, or the Hook button): a line to a brass ring on a roof eave, lamp or tower pulls the courier there; aimed at a loose parcel, it brings the parcel to your hands. 96 hooks, 8 to 14 in each district (`tools/hooks.py` writes `src/data/hooks.json`). Jump lets go early. Heavy parcels and the hand cart keep your feet on the ground.
- Couriers differ: Siri flies on further, Bruno reaches less far but reels parcels from further, Kai catches parcels in the air.
- In rounds it is a skill, on the shop's shelf until bought; in free play it comes at rank 2. Ping moves from the pad's Y to R3.
- **Ten Bargains:** Stamps that change a rule and cost something. The round shop always shows one; a book holds two at most. Hook and Line, Open Hands, Late Shift, Blind Post, Last In First Out, Hot Coals, Storm Contract, Slim Pickings, Paper Wings, On Credit.
- Not yet: swinging, Ronja's left-behind line and pets riding it.
- Protocol 33. No save change.

## 2026-12-22 — Fix: invisible wall at Jonne's house on the Island

- Jonne's house on the Island was a `net_loft`, a piece that only the Fog Point kit has: the town kit could not draw it, so its collider stood there with nothing to see. It is now a drawn house (`house_a`, at the same place, with one Island spot moved a step to make room).
- Test: every building type on the town map must exist in the town kit (`tests/m33-growth.test.ts`), so a missing mesh fails the build.

## 2026-12-22 — M36: more Stamps on the table, fewer fragile parcels

- **The shop shows five Stamps, not three** (A8 Thin stock: three, not five). Fragile, cold and hot mail now take away jump and glide, the dash and the satchel, so a courier needs room to find Dry Bag, Featherfall, Ice Pack or Hot Pocket; more on the table raises the chance of them without guaranteeing one, so the parcels' challenge stays.
- **Fragile is no longer a third of the mail.** Fourteen parcels lost the trait where it never made sense (bells, candles, jars of sea glass, a barometer, egg cartons, paper lanterns, school slates, buns and the like; the buns stay hot): 41 → 27 of 135 types, and by draw weight 28% → 15%. Heavy (23%) and hot (22%) are the next biggest.
- Tests: the Stamp counts in `m17-rounds` and `m19-ascension`; `m22-throws` uses another seed (the day's mail shifted again).

## 2026-12-21 — M33–M35: the outlying districts grow

Plan: `docs/plans/M33-M35-district-growth.md`.
- **Seventeen new people**, each with a home and hand-off slots, a look, six rating lines and three stories, a five-stop routine on its own haunts, four talks and two parcel types (each with a small model built from primitives):
  - **Chinatown** 6 → 10: Lin (tea house), Bao (noodles), Qiu (temple), Ning (dragon drums).
  - **Island** 2 → 6: Nella (café), Jonne (net-mender), Ole (boatbuilder), Vilja (eggs); a fifth bottle beach on the east shore.
  - **Cliffs** 2 → 5: Arvo (weather station on the plateau), Kerttu (herbs), Henrik (rope-maker).
  - **Hill** 4 → 6: Matti (sled run), Anneli (chalet).
  - **Skerries** 6 → 8: Gunnar (boardwalk carpenter), Tuva (lamplighter).
  - **Fog Point** 6 → 8: Ingrid (net-shed baker), Rolf (pier angler).
- **Chinatown is a loop:** a second flight of stairs from the terrace down to a lamp-lit back lane, joined to the gate street, so street → terrace → back lane → street is a round trip without retracing; four terrace houses and a temple court with 0.9 m planters (a mantle shortcut); market stalls by the lift stop; the tea house has its own model in the Chinatown kit.
- A Fog Point loop (paved lanes round the net sheds) and the Skerries' two boardwalks (already a loop) carry the new people there. **Left out:** no second Skerries ferry stop, no new Blender meshes, and no new happening kinds (the Island's extra bottle beach is the only new "place"): see the plan.
- Tools: `tools/layout.py` places the houses (fixed numbers, no rng, so no existing layout moved) and checks footprints, homes, haunts and walks; `SNAP_HAUNTS=1` nudges a blocked haunt to the nearest clear spot.
- Tests: `tests/m33-growth.test.ts`; counts in the R2, R3, M15 and M7 tests; several tests that picked a seed's first parcel now pin a plain one or a seed that suits them, since the day's mail shifts whenever the parcel pool grows (the same fixture fixes as always).
- **Measured:** 867 unit tests and 96 e2e pass; the typical-player bot (6 rounds per courier, routes restored) wins 17% (23% before, within the noise of 30 rounds; the Festival day is the hard one); mail per day is unchanged, only spread over more senders.
- *Next:* new Blender kit pieces (a pagoda, a boat shed, a chalet), a second Skerries stop, and happenings of each district's own.

## 2026-12-21 — M32: Dawn in a different district

Plan: `docs/plans/M32-dawn-in-a-different-district.md`.
- **A start district every day:** day 1 dawns in the Harbour, the Festival in its own place (the Harbour; Lighthouse Night at the cliffs), days 2–4 each in a district other than the day before. A day card with a place of its own starts there (`start` in `daycards.json`: Kite Hill on the Hill, the Skerries run at the ferry stop, Chinatown run at the lift...). The five weather cards (Sunny rounds, Quiet Sunday, Market rush, Fog morning, First snow) are `generic`: their start is a seeded order of the districts, the first that is open and reachable (a region needs its route restored, the cliffs and the Island their skills). Day 2 keeps the early rule: the Harbour's neighbour.
- **Tomorrow's two cards dawn in different districts**, neither today's (`cardChoices`, `dawnAt`); the Tomorrow dialog and the briefing say *Dawn in Old Town / at Fog Point...*, and a toast at dawn gives the place's one rule.
- **Where you stand:** the courier starts at the district's bus or ferry stop (or a fixed point), a step apart in co-op, and a fall into the canal, a mid-run join and the first frame use it (`DayPlan.start`, `spawnFor(i, plan)`; `physics.teleport` now updates the collider at once). Data: `start`, `ring`, `post` for each district in `regions.json`.
- **Local mail on days 3–4:** parcels wait in, and go to, the start district and the districts on foot from it (its *ring*, plus the card's own districts), with one far errand a day (a bus or ferry away; its tier pays for the trip) and yesterday's late mail unchanged. Overflow mail and the mail boat's parcels wait with the district's own post (Halla; Mrs Pip, Liisa, Meri, Olli, Maja, Brynja, Mei), not always the Harbour post office (`DayPlan.post`). The Festival keeps the whole town.
- **Free play** from day 6 rotates through the open districts too (its own random stream).
- **Measured** (40 seeds, Ronja, all routes restored, day 3): median pickup to door 90–120 m on weather days (was 157 m on a town day and 210–304 m on region days); starts spread over six districts instead of the Harbour.
- **No save change, no protocol change** (the plan is already sent whole to guests).
- **Bots:** the paced bot rides the bus or ferry to and from Fog Point and the Skerries (walk to the stop, 10 s, walk from the other); `BAL_RESTORED=1` plays rounds with the routes restored.
- Tests (`tests/m32-dawn.test.ts`): the registry (starts in their district, rings, posts who live there), a start away from yesterday's through whichever card is picked, cards' own starts, region and reach gating, determinism and the briefing agreeing with the plan, tomorrow's cards dawning apart, mail in the ring with at most a couple of errands, the Skerries post, the Festival, standing at the start, a fall returning to it. The e2e checks the day-1 briefing and plan.
- *Next:* M33–M35 (see above).

## 2026-12-21 — M31: Mantle and Swoop

Plan: `docs/plans/M31-mantle-and-swoop.md`.
- **Mantle (everyone, from the start):** walk into a ledge 0.35–1.3 m high (a low wall, a crate, a bench, a quay edge) and keep pushing for 0.15 s: the courier pulls up onto it in 0.45 s, rising and then stepping on, with a climb pose. Jump at a wall a little too high and the courier catches the edge in mid-air, up to 2.2 m above the ground below, so the Lighthouse cliffs (2.5 m steps) still need the double jump. A climb gives back the air jump and the dash.
- **Care:** fragile mail climbs too, slowly, and never cracks on a climb (it still takes the jump, the glide, the air jump and the wall kick). Bruno's stack climbs in 0.7 s and the climb jolts its sway like a landing. Two-person parcels and the hand cart cannot climb.
- **Swoop (new skill, 90 coins, needs Gale Dash):** dash past a parcel's recipient (within 1.8 m, and 1.5 m of their height) and they take what is in your hands, on the ground or in the air; the dash comes back at once. Not from the satchel, the stack or the cart. Siri can buy it from the start; others after Gale Dash (the shop offers a skill only once its prerequisite is met). Style line *Swooped!*, and its own Stamp picture.
- **Physics:** a ledge probe (a ray down ahead of the courier, then a check that the capsule fits on top) and a floor probe for the mid-air grab, in `src/sim/physics.ts`; the climb is a phase of `updatePlayer`, driven by `MoveMods.mantle`, so a guest's prediction climbs the same way.
- **Protocol 32:** a climbing player's snapshot carries the climb (8 bytes, only while climbing), so four couriers still fit the 5 KB/s budget.
- **Balance (bots, typical player, A0, 10 rounds each):** 76% of rounds won, from 68% (Siri 90%, Ronja 80%, Kai 80% from 70%, Wilma 70% from 50%, Bruno 60% from 50%). The bot models a climb as a shorter route for couriers without the double jump and anyone carrying fragile mail, and buys and uses Swoop when the shop offers it (Siri only, in practice).
- Tests: climbs a 1 m box and not a 1.6 m wall, the mid-air grab and its height cap, the air jump and dash given back, what you carry (fragile yes, two-person and cart no, a stack slower), climbs on real town walls; the snapshot round trip; Swoop's prerequisite in the shop, the hand-over, the dash given back and the style line. A bench is now climbed rather than walked into.

## 2026-12-21 — M30 steps 2–5: rounds count stars; Goodwill and Relaxed are gone

Plan: `docs/plans/M30-stars-only-rounds.md` (steps 2–5).
- **Stars are the score:** in a round each delivery scores its 1–3 ★ plus **bonus ★**: +1 in golden hour, +1 on time, +1 in Early Bird's first 30 s (it doubled before), and cards that made Warmth richer now add +1 ★ on every Nth delivery (Quiet Sunday every 4th, First Snow and the Ice Fair every 5th); the Wedding doubles every delivery's stars. The hand-over shows bonus stars as *+N*. Free play keeps Warmth.
- **Goals and the Festival:** days 1–4 have a star goal (**16, 32, 36, 40**) that pays the day card's coins; missing it costs only those coins. Every round plays all five days, and the Festival's star target decides it (Midsummer 40, Wedding 60, Lantern 38, Ice Fair 45, Lighthouse 51). The results, briefing, round bar, round end and round log speak in stars and goals.
- **Goodwill is gone,** with the *holiday* ending and **Relaxed** mode. A4 is now *Butterfingers* (a broken parcel takes 2 ★ off the day) and A13 *Sunset deadline* (each parcel still waiting at sunset takes 1 ★, 3 at most); below those levels breaks and waiting mail cost no stars. Stamps that healed Goodwill give bonus ★ at sunset instead (Signature Required, Postbag's capstone, Strongarm III, Head Office, Midas Post). The **Postmaster's Cap** takes 4 ★ off the Festival's target; the **ghost** asks 25 coins for its Keepsake. Favours give 5 bonus ★ (Errand Runner +2).
- **Stamp words:** in a round, Stamp, subclass and combo blurbs read "+N bonus ★" and "stars" for Warmth (`roundWords`).
- **Badges and commissions:** *Every Goal Met*, *Town Favourite* (every day's goal beaten by a quarter), *Close Call* and *By a Whisker* (within 3 ★).
- **Save v25** (with step 1): a saved Relaxed or Goodwill run plays on as a plain run; old round-log days keep their Goodwill line.
- **Balance (bots, typical player, A0, 10 rounds each):** 68% of rounds won (Siri 90%, Ronja 80%, Kai 70%, Wilma 50%, Bruno 50%). The couriers are further apart than ±10 points: Wilma's and Bruno's slower days 3–4 carry over into the Festival. That is written down here for a courier pass later; ten rounds a courier is also a small sample.
- Tests: sunset stars, a round that never ends before day 5, the Festival's win and loss, the Cap, bonus stars per delivery (starEvery, starMul), round words, the ghost's price, a Relaxed run's migration; the Goodwill tests became star tests.

## 2026-12-20 — M30 step 1: friendship is gone; the townsfolk tell stories

Plan: `docs/plans/M30-stars-only-rounds.md` (step 1).
- **No more hearts:** friendship points, the ♥ whispers after a chat or a hand-over, the bonds in snapshots and the hearts conditions on quests and dialogue are gone. Quests and favours pay Coins (and Warmth or letters as before), no friendship.
- **Stories instead:** each townsperson's old heart texts are now a short list of stories (`npcs.json` `stories`). After a day you delivered to someone, they tell you their next one, up to three a day; they show on the sunset postcard and on the evening screen under *Around town*.
- **Everything friendship gated is open:** the four shortcuts (Bram's plank, Eino's jetty, Kaisu's steps, Aarne's ladder) are always there, and the seven heart Stamps (Aino's Buns, Beacon, Clockwork, Express Franking, Green Thumb, Sea Legs, Wax On) are ordinary shared Stamps.
- **Pets cross narrow ways down the middle:** with Eino's jetty always open, pets were planned along its very edge, slid off the side and stood at the bank. Planned points now keep 0.25 m from any drop or water (`src/sim/petpath.ts`). Walls are measured from the floor a pet stands on, not its eased height, and step heights get a little rounding room (a stair top of 1.7999999999999998 m had read as too tall from 1.8): pets no longer wedge against the steps by the tide wall on the way to Tove.
- **Something shiny is a whisper:** the hint near a find (and a well-bonded pet's sniff) floats up over the courier instead of taking the note slot; it could show beside the day's mail banner, two notes at once (the screen-budget check caught it).
- **Save v25:** friendship points become stories already told (♥1, ♥3 and ♥5 each count one). **Protocol 31.**
- Tests: stories in order, other couriers' deliveries ignored and the daily cap; the v25 migration; shortcuts and former heart Stamps open to all; the pet errands to Kaisu and Tove.

## 2026-12-20 — M29 steps 6–8: surprises with a place, the first five days, the screen budget; the Seagull raid is gone

Plan: `docs/plans/UX-less-is-more.md` §7–§9.
- **Surprises with a place (step 6):** whatever lies somewhere to be found (a message in a bottle, the gull's parcel on its roof, the lucky postbox, the mailbag's letters) has a twinkling glint over it that stays readable from afar, one ✨ arrow on the screen's edge points at the nearest while it is off screen, and a soft chime plays once as you come within 14 m (`src/sim/finds.ts`). A bottle's story still shows as a moment, and now also on the sunset postcard (rounds and free play) under *Found today*. The Gull heist plays its gull flying off.
- **The first five days (step 7, free play):** day 1 plain mail only (no hot, cold, fragile, secret or wriggling parcels, no two-person parcel) and no event; day 2 hot and cold mail (at least two); day 3 fragile mail (at least two) and two-person parcels; day 4 Bridge works once Old Town is open, with one parcel on the harbour side for someone in Old Town (throw it over, or go round); day 5 a bottle washes ashore. New one-time tips for hot/cold mail, fragile mail, throwing and the glint come the first time each is in your hands. A save past day 5 never sees this; end-to-end runs keep it off unless `?intro=1`.
- **The screen budget (step 8):** a new e2e test walks a courier carrying mail and samples the HUD every second. It found 10 elements fully visible; now the delivery list (the Deliver-to card says the same), a prompt with nothing to press, and the book, quest, map and settings buttons fade while walking too (on a phone the buttons stay half visible). Walking now leaves the clock, the card, edge arrows and one message.
- **The Seagull raid is gone:** the day event and its *Gull season* card did nothing in play (a gull took only parcels left on the ground). Free-play days roll from the market, Bridge works and Lantern night. **Save v24**: a round saved on Gull season plays *Storm over the harbour* instead. The Gull heist happening stays.
- Tests: finds and the postcard's stories, the intro days (`tests/m29-intro.test.ts`), the v24 migration, the screen-budget e2e check; a bridge test now asks for a quiet day (seed 1 rolls Bridge works without the raid in the roll).

## 2026-12-20 — Play test: easier stairs

- The courier climbed a flight of steps one riser at a time (stopped at each, then lifted), at about 1.5 m/s. Each flight now has an unseen ramp for the courier only, just under the steps' front edges (`src/sim/stairs.ts` finds them in the level: 3+ even steps of 0.1–0.32 m). Up and down the Hill flights, Kaisu's and the Hill steps and the Chinatown stairs now go at about 4 m/s. The steps look the same; pets, townsfolk and the route planner still use the steps.
- Tests: what counts as a flight, every town flight has one, and a courier walks up and down a Hill flight at near walking pace.
- **The phone prompt stays swiped away:** a swiped prompt came back whenever its words changed, and the Dispatch board line (Goat → Lumi · Pelican → Ilmari) or a pet's send hint changes all the time. It now stays away until there is something new to do: a parcel to pick up, someone to talk or deliver to, a shop or a stop, or a different parcel in hand (`src/ui/promptkey.ts`, tested in `tests/promptkey.test.ts`).

## 2026-12-20 — M29 step 5: world labels by distance

Name boards no longer fill the street (plan: `docs/plans/UX-less-is-more.md` §6, §8).
- **Icons far, words near:** townsfolk tags show a small icon until you are within 8 m: 📦 (or 📦 3) for a sender, ❗/❓ for a favour, 📭 for someone waiting for mail, 💬 for a chat, a shop's own icon for its sign, 🚌/⛴️/🚡 for a stop. Plain names show only within 8 m.
- **Your mail first:** the recipient of a parcel you carry keeps "deliver here" in words out to 30 m (as ✉ with its stop number further off).
- **At most 3 tags with words at once:** the most important first (your mail, favours, senders, chatter, waiting, signs, names), then the nearest; the rest show their icon. Icons are drawn a little bigger so they read from afar.
- Tests: the near/far rule, the longer reach for your mail, the three-word budget and its order.

## 2026-12-20 — Fix: the Dispatch board offered hot mail

- Since M29 step 4 hot mail stays in your hands, but the board still listed a sender whose only waiting parcel was hot. A pet sent there turned back at once without a step, so it looked like the pets would not move once the board closed. The board now leaves hot mail out (unless you have Hot Pocket), and a pick always sends a pet that goes. Fragile and cold mail still go by pet.
- Test: a hot parcel is off the board and sends no pet; with Hot Pocket it is on, and the pet goes.

## 2026-12-19 — Play-test fixes: tap away, swipe away, pets on the stairs

- **Tap empty screen** (phone and mouse) moves a chat on, picks the first reply when one is asked, and shuts the Dispatch board, the map, the quest log and the shop. The Stamp pick (the draft) never shuts that way. A mouse click while the pointer is locked is still a throw.
- **Swipe away on phones:** the prompt, a note and a tutorial tip each go with a sideways flick; a swiped prompt stays away until it says something new.
- **Pets find the Hill stairs:** the route search gives walls more room (0.45 m), measures a step from the floor it stands on, keeps off the very edge of a box, and looks harder for the goal, so pets reach Kaisu, Liisa and Pekka up the Hill.
- **Pets no longer stand stuck by the tide wall:** a pet moves to its next corner early only when the way there is clear; sliding back and forth along a wall now counts; and a pet no nearer its goal by a metre in 8 s bounds there. A sweep of 40 townsfolk from 4 starts: 100/100 delivered (was 98, Kaisu missed twice), longest wait 3 s (was 145 s).
- **Quest log button on phones** sat half off the bottom of the screen (the button style's own position beat the fixed HUD position); it now lines up with Settings and Map, on PC too.
- Tests: routes up the Hill stairs; errands to Kaisu and Tove with no long stall; a swiped note brings up the next; a phone e2e for tap-away and swipe-away.

## 2026-12-19 — M29 step 4: fragile, hot and cold as rules

Both the designer and the tester ignored fragile and temperature as numbers, so each now takes one verb away while you carry it, like heavy's slow walk, pays more, and a Stamp gives the verb back (plan §11).
- **Fragile:** in your hands, on the stack or in the satchel (not on a pet) there is no jump, double jump, wall kick or glide. Damage shows as **cracks** on the Deliver-to card (the old condition read in the star steps, so padding and shield keep their meaning). Three cracks **break** it: it goes back to its sender for a fresh one, no tip, and in a round a break still costs 1 Goodwill.
- **Hot:** hands only: no satchel, stack, juggle or pet (Wilma's Send, Fetch!, Relay and the Dispatch board pass it by).
- **Cold:** no gale dash.
- **Stars:** three **puffs** (♨ or ❄) on the Deliver-to card replace the thermometer, and a wisp of steam (or frost) rises off the parcel itself until they are gone; three stars while a puff is left, two at best once gone. "Still warm!" needs two puffs.
- **Care tip:** fragile, hot and cold pay ×1.5, once, as a "Handled with care" line; like heavy they no longer raise the round tier.
- **Stamps that lift them** (same ids, no migration): Dry Bag and Featherfall (jump and glide with fragile mail), Hot Pocket (hot mail rides in the satchel, stack or with a pet), Ice Pack (dash with cold mail); their old effects stay.
- A whisper says the rule when you press a blocked button ("Fragile: no jumping"); a break is a note.
- On phones the care line keeps to one row and stands in for the sub line, so the card stays clear of the prompt.
- Fix: a pet whose goal sat just behind a thin wall crashed the path search (found by the balance bots); the bots also shut the Dispatch board a Send tap opens.
- Balance: coins rise 5–20% with the care tip, and win rates hold within noise (table in the plan's §11).
- Tests for each rule, the lifts, puffs and cracks, the care tip, the refused dash and the break; older tests moved off hot bread and coffee where they were only stand-ins.

## 2026-12-19 — M29 steps 1–3: less is more

After an outside play test ("the screen is too full to understand"; hot/cold and the bridge event never noticed). Study and plan: `docs/plans/UX-less-is-more.md`.
- **Three sizes of message:** routine news is a *whisper* that floats up over the courier and fades (friendship, coins, pet errands, new mail, plain hand-overs, a plain find); notes stay for things to read; *moments* (golden hour, happenings, today's mail areas, a bottle's story) share one slot under the Deliver-to card, one at a time, and the note steps down below it meanwhile. On phones the happening banner is back as a moment (it was a toast).
- **A quiet HUD while walking:** the purse, day info, wish chip and Stamp bar fade to about a fifth while the courier moves (the purse stays bright when coins change or a chain or meter runs). The controls line shows in the first 40 s of days 1–2 and after 6 s standing still. *Settings → Accessibility → Keep the HUD bright while walking* turns it off.
- **Bridge works, rebuilt:** a tall striped hoarding with scaffold and cones across the middle of the Grand Bridge, the one bridge from the harbour into Old Town (the old barriers stood on the east footbridge, removed on 2026-12-14, so the day did nothing). Too tall to jump; Old Town is still reachable the long way round; Bruno can barge it, a throw can clear it. Townsfolk skip a stop whose walk would cross it.
- Tests: the hoarding's place and height, Old Town reachable but much further, nobody walks through it on a Bridge Works day; e2e for whispers and the quiet HUD; e2e notes moved to whispers where the message moved.

## 2026-12-19 — M28: the day pulls toward the evening

After play test 2 (Home is opened every evening, but finds were only picked up by chance, the pin chip went unnoticed, and a phone had no map). Plan: `docs/plans/M28-the-day-pulls.md`.
- **A map on phones:** a 🗺 button beside the quest log and settings, and a tap on the today chip, open the map (with its ✦ finds and 🎁 gift-givers).
- **The today chip:** tonight's pet wish and the pinned project, at the top left; it flashes, and the pick-up toast says so, when something you gather counts ("🐾 for your cat's wish!", "📌 1 more for the cosy armchair (2/3)"). After a craft, the bench suggests the next piece to pin.
- **Fetch wishes:** each free-play day one pet wishes for a thing from the day (`home.json` `fetch`), named on the morning card with where it turns up. A wished find is always on the day; a wished gift is what the gift-givers give. At home, **Give** uses it for 4 ♥ (no evening point). That pet has no care wish that night.
- **Favours give materials:** twelve favours and gathering jobs carry `reward.mats` (honey, smoked fish, driftwood, jam …), given on free-play days only.
- **Less chore:** once a pet's wish is granted, its cares shrink to one Cuddle.
- **Fix:** cooking a pinned recipe now unpins it, as crafting did.
- Tests: fetch wishes (one a night, the same morning and evening, from the pet's list), the wished find always on the day, the wished gift, Give (once, uses the item, no point), favour materials on a free-play day and not otherwise; e2e for the phone Map button, the morning's fetch wish, the chip, Give and the Cuddle.

## 2026-12-19 — M27 step 6: the day feeds the evening

- **Pin a project:** a 📌 button on each Workbench and Kitchen card pins it (the card glows). On free-play days a chip on the HUD shows what it still needs, counting the bag and today's finds and gifts, and says when it is ready; the finds it needs glow on the map. Crafting or cooking it unpins it. The pin is saved (part of save v23).
- **Gift-givers:** each free-play day names 2–3 of its recipients (seeded from the day's mail); the morning card lists them and the map marks their homes 🎁. A 2-star delivery to one of them always gives a gift.
- Tests: gift-givers are 2–3, distinct, deterministic and among the day's mail (none on round days); the sure gift; what a pin still needs; the pin is sanitized on load; e2e pins a project, sees the morning's gift-givers and the HUD chip. The Dispatcher e2e now taps Send to open the board (it still held Send from before steps 2–3). Full e2e 93/93, unit 777/777.

## 2026-12-19 — M27 step 5: the long bond

- **Ten levels:** a pet's bond now has 10 levels, each a little dearer (3, 6, 10 … 50 points), and never resets. The speed bonus stays small and stops at ♥5 (15%).
- **Evenings:** the first visit each evening the pets **greet you at the door** (they come in at the door in the room, +1 free); only the first Feed, Brush and Play of each pet count each evening; each pet has a nightly **wish** worth 2 more.
- **Unlocks you can see:** ♥3 a happy hop and spin whenever you deliver; ♥5 a bandana in your colour; ♥6 sniffs out finds from twice as far and says so; ♥8 a gold star on the collar; ♥10 best friends, with a line in the Album (Couriers tab, "Pets at home"). The Pets tab shows the next one.
- **Save v23:** bonds are rescaled so every pet keeps the level it had (a migration); this evening's cares are saved.
- Tests: levels and costs, the wish, one care of each kind an evening, the greeting, unlock levels, the v22→v23 migration keeping levels; e2e for the greeting, the wish and the bandana and star on a bonded pet in town.

## 2026-12-19 — M27 step 4: Home moves to free play

- **Rounds keep their pace:** the round shop's Home chip is gone, and round days no longer scatter finds or give thank-you gifts.
- **Free play's evening at home:** free-play days have route finds and gifts; the evening at the post office has a **🏠 Home** button with the evening points (Workbench, Kitchen, Pets). Pet bonds now speed up free play's pets.
- **Free play's pockets:** Snacks cooked at home are kept in the save and come along on the next free-play days (protocol v30 carries them in the profile). Save v22 adds the pockets (a migration keeps the house as it was).
- **Home from the title screen:** a Home tile opens the house any time outside a day: craft furniture with materials only (no evening points) and arrange the room. No cooking or care there.
- **Souvenirs:** a finished round sends 2–3 seeded materials home (2 more for a win), listed on the round's end screen.
- Tests: souvenirs, free crafting, the v21→v22 migration, round days without finds, free play's Snacks reaching the day; e2e for free play's evening Home (craft, place, cook, care, the controller, the Snack the next day) and the title's Home.

## 2026-12-19 — M27 step 3b: Home is a room

- **A 3D room:** the Home screen is now a small cottage interior (`render/homeroom.ts`: plank floor, wainscot walls, a dusk window with curtains, a door, a shelf, a hanging lamp, warm light and shadows) that fills the screen, with the panels floating over it (a column at the right, narrower on phones).
- **Furniture you can see:** all eleven pieces are modelled (bench, rug, armchair, pet bed, flower pot, shell mobile, sea-glass window, kite, glow lamp, aquarium with a swimming fish, books). Each slot in `home.json` now has a place and a facing in the room.
- **Arranging:** on the Room tab the free spots glow and the one being filled pulses; click or tap a spot in the room, or in the list in the panel, then pick a piece.
- **Pets live there:** your pets wander, nap on the pet bed or rug, and answer Feed, Brush and Play in the room (hop, sway, spin) with emotes over them.
- **Looking round:** drag the room, or push the controller's right stick sideways, to turn the view a little. `?room=0` keeps the old flat layout.
- Tests: e2e checks the placed rug is in the room, a click on a spot in the room picks it, the pet is there and answers a cuddle; a phone check that the room shows beside the panel and a tap on a spot picks it.

## 2026-12-19 — M27 steps 2–3: pets that look alive, clearer Send verbs

- **Sculpted pets:** each pet's body and head is now one smooth, organic shape (a new sculpting module, `render/petsculpt.ts`, blends rounded shapes and meshes them finely), not a stack of spheres and cylinders: a muzzle that flows into the cheeks, ears that grow out of the skull, a neck that melts into the shoulders. Coat markings (a white chest and blaze, tabby stripes, patches, spots, pink inner ears) are painted in. Legs are one smooth tapered shape each with a paw (the goat has hooves), and the heads are a little bigger, like the couriers'.
- **Faces:** large glossy eyes with a catch-light that blink every few seconds (half shut when lying down), and a soft blush.
- **Home pet stage:** fixed a camera that could stay unframed when the canvas already had its size.
- **Dispatcher:** a **tap** of Send now opens the Dispatch board (it was a hold, and players never found it); holding Send sends a pet off with what it carries. On PC the HUD line is a clickable 🐾 Dispatch board chip. A first-time tip explains the board.
- **Postbag:** the Route line says a Route can be planned any time, again after each delivery, and a new tip says so after your first delivery with mail still in the bag.
- Tests: an e2e step checks that pets blink, another clicks the Dispatch board chip and sees the board open; the Dispatcher unit tests now cover tap-to-open and hold-to-send.

## 2026-12-19 — M27 step 1: pets find their way and follow smoothly

- **Out alone, pets take a route:** a pet sent on an errand, picking up a Dispatch job, fetching a parcel or running back plans a walkable route (`sim/petpath.ts`: a straight line when it is clear, else a search on a 1 m grid round walls, water and drops, straightened afterwards) instead of heading straight and feeling round walls. It replans when its goal moves away or it is held up. Hopping ahead (after 3 s stuck) is now a last resort.
- **At heel, no more stop-start:** the spot behind the courier swings round after a turn instead of jumping; the pet speeds up and slows down over a moment, slows in as it arrives, and stays settled through small moves. If its spot is behind a wall (the courier turned beside a house), it follows the courier's feet instead.
- Tests: a route round a wall and over the Grand Bridge, a pet coming home over the canal without hopping, and a courier turning, stopping and zigzagging with no sudden starts, stops or about-turns of the pet.

## 2026-12-18 — Album tidy-up

- **Parcels:** a parcel's picture no longer turns on hover or focus.
- **Days:** day, festival and event cards get wide columns on the full-screen Album, so they no longer overlap.
- **Couriers:** the courier cards stretch to fill the page's width.

## 2026-12-18 — Play-test fixes: Home, pets, legendaries

- **Home on a controller:** the Home screen takes the controller (it sat behind the shop before); LB / RB step through Room, Workbench, Kitchen and Pets; B goes back.
- **Home is full screen.**
- **Pets tab:** shows the pets walking with you this round (it used the free-play pets before, so care buttons could show with no pet). With no pet there is nothing to press. Each pet is live on its own little stage (its usual idles) and reacts to Feed (a happy hop), Brush (a sway) and Play (a spin), with an emote floating up. A dot on the Pets tab reminds you a pet would like some attention.
- **Legendaries later in a round:** none on day 1, then their odds rise each day (about a third of the old odds on day 2, above the old odds on days 4–5). Applies to Stamp picks, gold seals and the shop. Free play is unchanged.
- **Pet harness in a round:** the gear's extra pet now counts, so a second pet bought after it walks beside the first instead of replacing it.

## 2026-12-18 — Subclass offer on phones

- The "Convert to a subclass?" offer is two wide cards (about 340 px each on a landscape phone) with a narrow "Not now" card, a little smaller text and a lower start, so the whole description shows. A card scrolls if the screen is still too short. New e2e step checks the card width and that nothing is clipped.

## 2026-12-18 — Evening at home: small fixes

- The Room view fits short screens (smaller slots, still four across).
- A soft "Something shiny is lying close by" note appears when an untaken find is within 14 m (at most every 40 s).
- A new test checks a bonded pet really runs faster (by the bond's multiplier) while its courier is away.

## 2026-12-18 — Snacks on the D-pad

- On a controller, D-pad ◀ eats the first Snack and ▶ the second. While a Stamp offer is open the D-pad picks instead, so nothing is eaten by mistake. Both can still be rebound in Settings → Controls.

## 2026-12-18 — Evening at home (prototype)

- **Collect by day:** each round day scatters about eight small finds along the route (shells, sea glass, driftwood, flowers, wool; the district decides which). Walk near one to pick it up. Delivering with 2+ stars sometimes earns a thank-you gift (jam, honey, berries, fish).
- **Home, by night:** the round shop has a Home button. You get a few evening points each night (more for a cosy room) to spend on: the **Workbench** (craft furniture from finds), the **Room** (place it in eight slots), the **Kitchen** (cook gifts and finds into Snacks for your pockets) and **Pets** (feed, brush, play; each bond level makes that pet walk 3% faster, Wilma bonds twice as fast).
- Save v21 adds `home` (migration from v20 starts with an empty house). Content is in `src/data/home.json`; rules in `src/sim/home.ts`. Finds use their own seed stream, so the day's mail is unchanged.
- **Prototype limits:** finds are solo/host only (guests do not see them); the room is a slot picker, not a 3D interior.

## 2026-12-17 — See-through walls on by default

- See-through walls were already on for new players; a setting stored before that default could keep it off. It is now switched on once for everyone (Settings still turns it off, and it stays off after that).

## 2026-12-17 — Scenario days (M26) removed

- Play testing found the scenario days (Tide Table, Blackout, Relocation Day), the Sorting table, plan streaks and the Album Scenarios tab were not working well enough, so all of it is taken out. The code is back to the state before M26 began (save v20, protocol 30). The District banner and today's-mail-areas changes stay.
- The work remains in git history (commits 45a22bf to fb746cb) and the plan doc `docs/plans/M26-scenario-days.md`, if it is ever wanted again.

## 2026-12-16 — Where you are, and where the mail is
- **District banner:** walking into a new district shows its name in the middle of the screen for about a second, then fades. It waits until you have stayed a moment, so running along a border does not flicker.
- **Today's mail:** when a day starts running (after the morning card and any Stamp pick), a small card says which districts the day's mail waits in, busiest first, and fades after a few seconds.
- The scenario-days plan (`docs/plans/M26-scenario-days.md`) now records your decisions: cozy, Tide Table first, rounds and free play.

## 2026-12-16 — Scenario days plan
- **Plan only:** `docs/plans/M26-scenario-days.md` proposes scenario days: a known manifest, a forecast of how the world changes (tide, gates, lights, crowds, a moving post office), a planning table before the clock starts, and objectives other than a Warmth target. Route planning is part of it. Nothing is built.

## 2026-12-16 — Co-op design research
- **Plan only:** `docs/plans/C1-co-op-design.md` studies what co-op is today and proposes assists, a crew chain, give-and-take synergies for all five couriers and the custom free-play courier, Crew Stamps, team-shaped mail and quick-chat, with a build order and open questions. Nothing is built.

## 2026-12-15 — Carry-space hint
- **Deliver-to card:** when you still have room to carry (empty hands, or space in the satchel or on a pet), a green pill under it shows how much room is left (one box per place to carry, filled when taken) and names the nearest mail waiting to be picked up.

## 2026-12-15 — Skaters keep off the bridge and the boats
- **Ice Fair:** the skaters' rings on the frozen canal no longer cross the bridge or the moored boats (they have no collision, so they ran straight through). Five smaller rings now fit the gaps; a test checks every skater point stays clear.
- **"Why not 3 stars" card:** smaller, and just the reasons, without the heading.

## 2026-12-15 — A tidier title and a way to start free play over
- **Title:** three groups instead of eight buttons in a row. Play (Continue run, New run, Free play), your things as tiles (Wardrobe, Album, Commissions), then How to play and Settings small at the foot. The courier records fold away under "Courier records".
- **Start free play over:** a small button under Free play (shown once free play has any progress) asks first, then clears free play's Stamps, hired couriers, coins, Warmth, rank, gear, pets, quests and days. Rounds, the Album, post stamps, wardrobe, friendships and restored places are kept.
- The Pick up card hides while a Stamp pick is open, and the phone's pick sits a little higher so longer Stamp texts still fit.

## 2026-12-15 — Every Stamp open in free play, and an arrow to the mail
- **Free play:** the Stamps rounds unlock (six commons, each courier's rares, the Skerries and Fell sets) can now be offered and sold from the start, so Second Gear and the rest are reachable and the collection can be completed. A Stamp still needs its courier hired and its perk (Second Gear needs Running Start equipped); legendaries and badges stay round-only.
- **Pick up card:** when the nearest parcel to collect is off screen, an arrow on the screen's edge points to it, like the one for a recipient.

## 2026-12-15 — The card finds mail to collect
- **Deliver-to card:** with nothing to deliver, the top-centre card now says **Pick up** and points at the nearest parcel nobody carries (waiting with its sender, or lying where it was left), with the distance. With parcels in hand it works as before and follows the nearest recipient.

## 2026-12-15 — Free play: equip 8 Stamps, and an evening in tabs
- **Equip slots, no pages:** free play no longer has book pages or Bookbindings. You collect and upgrade every Stamp, but only 8 are equipped (work) at a time, whatever their rarity; Keepsakes are always on and take no slot. The number is `FREE.slots` in `sim/free.ts`. A new find goes into play if a slot is free, otherwise it waits in your collection (the pick card says so); an upgrade keeps its copy's place wherever it is. Swap Stamps in the evening.
- **Evening in tabs:** each part of the evening is its own full screen: Your day, Stamps, Stamp store, Couriers, Town, Wardrobe. The Stamps tab shows the 8 slots on top and the collection below with filters (equipped or not, rarity, courier). The evening header no longer sits flush against the screen edge on desktop.
- **Save v20, protocol 29:** the free-play book gains `equipped` (an old save equips its first 8 Stamps). Bookbinding purchases are retired; the counters stay in the save and do nothing.

## 2026-12-15 — Less lag in the air
- **Performance:** looking over the town from the air drew about three times the calls of standing on the street (about 1,200 against 400), because every hedge, fence, stall and crate stack in town was in view and each was dozens of meshes with an outline apiece. Those props are now merged to one mesh per material and drawn only within 95 m. The dev hook gained `toggle()` and `shadows()` for finding what costs frames.

## 2026-12-15 — Smoother frames and a steadier bridge
- **Performance:** streamed regions now load later (90 m, 70 m on phones; they were 150 m) and unload at 150 m; their decor is split into 64 m cells so far pieces are culled, and low clutter (flowers, shells, stones, tea bushes) no longer casts shadows or draws outlines. My new Chinatown tea bushes were the heaviest decor item (70k triangles); they are now a fifth of that. The dev hook gained `breakdown()` to see what the scene holds.
- **Flicker:** the sun's shadow camera now snaps to its texel grid, so shadow edges (the stepping stones to the Island, bridges) stop shimmering as you move, and the camera near plane moved from 0.1 to 0.25 for steadier depth on thin, flat tops.

## 2026-12-15 — Free play Stamp store, region maps, Chinatown and Skerries dressing
- **Free play evening:** a new **Stamp store** panel sells four Stamps a night (new stock each day) for coins: 50 common, 90 uncommon, 160 rare. A bought Stamp goes into the book like a pick (adds or upgrades), needs free pages, and counts for the collection.
- **Maps:** Fog Point and Chinatown keep their own shape on the map instead of being squeezed into the town's square.
- **Dressing:** Chinatown now has paper lanterns, banners, planters, bamboo, tea bushes, stone lions and boulders (about 390 pieces); the Skerries have pilings, buoys, fish crates, barrels, nets, pots, boats, rocks, grass and shells (about 170). Decor now shows per streamed region (it was tied to Fog Point). Placed by `tools/decor.py`, checked by `tests/decor.test.ts` for every region.

## 2026-12-15 — Free play: hired kits, pets, bridge, and the delivery note
- A hired courier's kit brings the verb **without its trade-off** in free play: no more "no heavy parcels in your hands" and slower walking (Wilma), no hand cart (Kai), one parcel at a time (Siri), or no glide (Bruno).
- Hiring **Wilma** now lets you bring **four pets** along (the pet limit counts the hired kit).
- Pets heading diagonally across a bridge no longer jam at the ramp: when held up on a narrow way they look ahead for the opening and head for it (backing off a post first).
- The note on why a delivery was under three stars is now its own solid card, large and dark, below the stamp, and stays up longer.
- **Bus stops, ferry and lift** now carry a floating label ("Post bus to Fog Point", "Ferry to the Island"…) within 40 m, with "Interact to ride" when close.
- The free-play Stamp pick no longer shows the same three cards when your book is full: Stamps that could only pay coins are left out of the offer while others exist.

## 2026-12-15 — Free play fixes
- A full book no longer leaves a single card: the choice always shows three. Stamps with no room in the book say "No room in your book: pays N 🪙" and pay that if taken. The Skip card now shows in free play too.
- A delivery under three stars says why on the DELIVERED stamp: knocked about (with the condition left), a hot parcel cooled or a cold one warmed, or late.

## 2026-12-15 — Free play button and guided first steps (F3)
- The title has a **Free play** button (solo endless day with your Stamp book); the morning card has **Back to rounds**.
- **Guided steps** replace the first-launch quick-start card: walk to the parcel, pick it up, follow the Deliver-to card, hand it over, then the throw (or send, for pet couriers), jump and dash. Each step stops the courier (and in solo the day) until the highlighted action is done; that action goes through, so it does its job. Words and keys follow the device last used (keyboard bindings, controller buttons, or the lit on-screen button on a phone).
- In co-op a step holds only your own courier; the day waits only when everyone is held, as for dialogue.
- Settings → Game: *Guided steps* on/off and *Replay*. A *Skip guide* link sits on every step. Progress is kept in the browser (`onni.guide`), not in the save.
- `docs/plans/F3-guided-steps.md`.

## 2026-12-14 — Free play enrichment (F2): your own Stamp book, hired couriers, instant shops
- **Time stops while you choose.** A Stamp choice now stops the clock in free play too (solo; in co-op the day waits only when every courier is held). Shops, menus and dialogues already did.
- **Tips are yours at once.** Opening a shop banks what you have earned today, so you can spend it straight away; the evening adds only the rest. Pets and gear take effect the moment you buy them (a pet comes along at once and one you switch off goes home).
- **A persistent Stamp book in free play.** Every 3rd delivery (and at dawn) you pick a Stamp from three; picks stay in your book from day to day. The book has **pages**: 6 to start, a new page every 8 deliveries you make (no ceiling: grinding pays), and Bookbindings you buy (+2 pages, dearer each time). Offers only show Stamps that fit your pages. Pick a Stamp you already hold and it **upgrades to its Stamp+** (or pays coins if it cannot); skipping pays coins. Stamps from different couriers stack with no limit.
- **Hire couriers at the end of the day.** Each hired courier brings their **kit verb** (their signature, never a subclass) and opens their Stamps; each costs more than the last. Legendary and seal Stamps and Stamps that need round state (favours, Goodwill, the round shop) stay in rounds.
- **A full-page evening** replaces the dialog: a sticky header with your purse and *Next day*, then panels for your day, the Stamp book (pages, take out for free, Bookbinding), couriers to hire, town restoration and the wardrobe.
- **Shops look like the wardrobe and the run shop.** Clothes shops show the wardrobe's tiles and your courier on a stage (point at clothes to try them on); gear and pets are shelf cards with icons.
- **Festival days in free play.** Every 5th day is a Festival (Wedding, Midsummer Market, Lantern Festival, Midwinter Ice Fair, and Lighthouse Night from rank 4) with its own weather, event and themed mail; the morning screen names it.
- **Fixes:** D-pad down on a controller only skips a Stamp choice; it no longer also opens the quest log. The map has tabs for every region open in the current mode and markers for the post bus, ferry, Chinatown lift and the gate of each closed district.
- Save v19 (`free`: couriers, Stamps, bindings, deliveries) with a migration; network protocol 28 (the free-play book rides in the profile; the host checks the ids). Data: `freePlay: false` on the Stamps that need round state. Plan: `docs/plans/F2-free-play-enrichment.md`. Tests: `tests/f2a-free-play-pause.test.ts`, `tests/f2c-free-book.test.ts`.

## 2026-12-14 — Snow glare, Postbag explained, a nearer start, a closer card
- **Snow no longer blinds in Storybook.** Snow is a soft blue-grey instead of paper white, the snow caps on the Hill are dimmer, and on a snow day the sun and sky come down a notch and the bloom is much weaker.
- **Postbag explained.** Ronja's Route text now says what it does (press Send: your parcels get numbers, nearest first; deliver them in order for +1 Warmth each and +2 stars on the last; out of order cancels it). The prompt line says the same in plain words, a one-time tip shows it the first time you carry two or more, and the guide's subclass page gives it as the example.
- **Days 1 and 2 stay close to home.** All mail is to and from the Harbour and one neighbouring district from the day card (the briefing shows the two); no region runs on those days. From day 3 every district is in play.
- **The "Deliver to" card follows the nearest parcel you can deliver**, not the one you took first. It only switches when another is clearly closer (3 m), and picking one yourself (R, or a tap on a row) keeps it until it is delivered. Parcels whose recipient is still a riddle are skipped.
- **Stamp unlock text:** Chinatown's Stamps now say "finish Mei's story in Chinatown" (they said Marta in Fell Valley).

## 2026-12-14 — Onboarding, a clearer "Deliver to" card and day clock
- **Where to deliver is obvious now.** A big **Deliver to** card sits top centre (clear on phones too): the recipient's name, an arrow that turns with the camera, the distance (turns green and says *here!* when you are next to them) and what they are doing or when it is due. Tap or click it to switch parcel. The old list in the top right stays for the full picture.
- **The day clock moved to the top centre and says what it is.** A wide track with the sun walking to sunset, the part of the day (*Morning, Midday, Afternoon, Golden hour*), minutes left, red marks for due times, and a pulse in the last stretch. On phones it is a slimmer version in the same place; toasts moved to the left so nothing overlaps.
- **Onboarding, kept short.** First launch shows one small *Quick start* card (the five controls that matter, for keyboard, phone or controller, from your own bindings). Everything else is taught on the live screen: the first time it matters, a pulsing outline and a one-line tip point at the *Deliver to* card, the day clock, the coin counter (after a delivery), the Stamp book (subclass bonus: 3 / 5 / 7 Stamps, hybrids, converting), plus tips for the Stamp pick, the shop and golden hour. The 8-page guide (annotated screen, delivering, days, Stamps, subclasses) is still there under *More help*, the title's *How to play* and Settings → Game, but never opens by itself.
- Words in `src/data/tutorial.json`; viewer in `src/ui/tutorial.ts`; remembered in the browser, not the save (no save change). Tests: `tests/onb-tutorial.test.ts` and an e2e block for desktop and phone.

## 2026-12-14 — Docs refresh, and CI skips Markdown-only changes
- **CI:** a change that touches only `*.md` files no longer runs the checks, build or deploy (`paths-ignore` in `deploy.yml`). Any other file in the change runs everything.
- **Docs:** README, DESIGN, HELP and CLAUDE.md now describe the game as it is (one bridge, instant travel, Chinatown, shops, music, Quit to title, `?mode=endless`) and point to the F1 plan for free play and co-op.

## 2026-12-14 — One bridge into Old Town, and no rock slabs round Chinatown
- **The two side footbridges (x ±42) are gone**; the Grand Bridge is the only way over the canal into Old Town. The houses blocked both side bridges anyway. Their rails, lamps, gate barriers and signs went with them (the closed Old Town now has a single barrier, on the Grand Bridge).
- **Chinatown's valley edges are invisible walls** instead of 14 m stone slabs. They are still solid, the district's own closed wall was already invisible, and the rope fence, barrier and paifang gate still show it is closed. The far-away silhouette no longer draws long walls either.

## 2026-12-14 — Skerries and Chinatown music
- The owner's two new tracks, `skerries.ogg` and `chinatown.ogg`, are in `src/assets/music/` and play in their districts (replacing the Fog Point and town fallbacks). Credited in `CREDITS.md`.

## 2026-12-14 — Instant travel and a visible ferry stop
- **Bus, ferry and lift are instant.** Pressing Interact at a stop takes you straight to the other end with your parcel and pets; the day clock moves on **10 s** (it was a 20 s ride you waited out). In co-op the clock is shared, so it moves for everyone.
- **The Island's ferry stop is drawn** (the shelter and the yellow horn sign). It was only a ring on the ground before, so players couldn't tell it was the ferry.

## 2026-12-14 — Quit to title, and music for the Skerries and Chinatown
- **Quit to title:** during a round, Settings → Game has **Quit to title** (a second tap confirms). The run is kept from its last dawn or shop visit, so Continue resumes it; today restarts. It is not shown on the title page or in free play.
- **Music:** the Skerries and Chinatown now ask for their own tracks (`skerries.ogg`, `chinatown.ogg` in `src/assets/music/`). Until the files exist, the Skerries play the Fog Point track and Chinatown plays the town track. `docs/music.md` has a generation prompt (BPM and key) for each.

## 2026-12-14 — Chinatown art pass and region shops
- **Art:** the six Chinatown Stamps have new glyphs (Cloud Steps: a cloud under stairs; Brazier Warm: a brazier with a flame; Dragon Descent: a dragon swooping down; Lion Dog: a guardian lion; Dumpling Express: a stacked bamboo steamer; Gatekeeper: a paifang gate), and the valley's parcels are drawn to match their new names (bamboo lantern ribs, a carved red beam, a tea cake, almond jelly, a brazier part, silk floss, a temple bell, soy milk, tea eggs).
- **Shops:** **The boathouse store** on the Skerries sells the *Net bag* (fragile parcels take 20 % less damage) and the *Waxed coat* (drift 10 % slower, 40 % less damage); **The lantern shop** in Chinatown sells *Cloud-step shoes* (heavy loads slow you 15 % less, walk 3 % faster) and the *Brazier flask* (deep cold 30 % weaker). Each opens with its district and sells its own gear only. They are free-play stalls like the others (rounds have no walk-in shops).

## 2026-12-14 — Chinatown: Fell Valley's new look
- **Fell Valley is now Chinatown** to look at: traditional Chinese buildings in red and orange (tiered hip roofs with gold up-curled corners, timber posts, gold-framed doors, lattice windows that glow at night, hanging lanterns), a **paifang gate** over the road in, red lamp posts with lanterns, a paved street, and a red-roofed silhouette from afar. The buildings are built in code (`src/render/chinatown.ts`; there is no Blender in the cloud build) and swap in for the old kit pieces, so footprints, colliders, quests and saves are unchanged.
- **Re-themed folk and mail:** Marta, Aslak, Birgit, Tuure, Kalle and Senja are now **Mei** (retired postwoman), **Wei** (lantern maker), **Lan** (tea merchant), **Jun** (lift attendant), **Hao** (koi keeper) and **Xiu** (high cook), with new lines, talks, gossip, pair chatter, routines and quests (Mei's *Lane markers*, *The bridge plan*, *The last bridge*; Lan's herbs). Parcels are now bamboo lantern ribs, a seven-year tea cake, chilled almond jelly, silk floss, a temple bell, hot soy milk, tea eggs and so on. The six Stamps are renamed (Cloud Steps, Brazier Warm, Dragon Descent, Lion Dog, Dumpling Express, Gatekeeper) with the same effects; the two day cards are Chinatown run and Snow lantern day. Plum-blossom trees replace the pines. Ids, positions and saves are unchanged.
- **Kept on purpose:** the deep cold. It is a gameplay rule (hot and cold parcels drift twice as fast, and Brazier Warm answers it), so Chinatown is a cold hill-town with braziers and steamers rather than a warm one. The Stamp glyphs and parcel models are still the old pictures (crampons, a cheese wheel, wool).

## 2026-12-14 — Free play day is five minutes
- The endless free-play day (reached by `?mode=endless`, no title button) is now 5 minutes instead of 15.

## 2026-12-14 — Fix: settings with a controller on the title page
- Settings opened over the title page (or any full screen) could not be focused with a controller, because the screen behind took the pad first. Settings now takes the pad ahead of the screens it draws over. Covered by an e2e test.

## 2026-12-14 — Fix: event and shop Stamp cards
- **Event pick screens** (Veikko's workbench, the ghost, trade, sell) no longer crop the top Stamps when the list is taller than the screen; the whole card is the button.
- **Shop:** clicking anywhere on a Stamp card buys it, not just the price tag (the Stamp art still opens its details).

## 2026-12-14 — Fix: menus dead to the mouse
- **The mouse works in menus again.** The camera captures the mouse (pointer lock), and while it was held clicks never reached buttons, so the Tomorrow day cards (and any menu opened over the game) ignored the mouse until Esc. The cursor is now given back whenever a menu or dialog is open, and clicking the game won't recapture it while one is. Covered by an e2e test.

## 2026-12-14 — R3: Fell Valley (first version)
- **A third streamed region**, a high valley east of the Hill on three tiers (village, sheep terrace with a frozen tarn, high farm), joined by stairs. Six folk (Marta, Aslak, Birgit, Tuure, Kalle and Senja) with routines, talks, gossip and pair chatter; 12 parcels.
- **Opening it:** the **pass road** (rank 4, the ferry line restored, Ilse's story told, 200 Warmth). A **free lift** runs between the village and the high farm.
- **Deep cold:** hot and cold parcels drift twice as fast in the valley. A new perk `cold` (the Stove Warm Stamp halves it).
- **Story:** Marta's three quests end with Ragnar's last letter and unlock six Stamps (Crampons, Stove Warm, Downhill Run, Sheepdog Slope, Cheese Wheel Express, Pass Keeper): 215 in all. Two snow day cards (Fell Valley run, Powder day).
- **Not yet:** a slope modifier, an avalanche warning, a shop, its own 3D kit, music. Listed in `docs/plans/R3-fell-valley.md`.
- Tests: `tests/r3-fell.test.ts` (14) and a Playwright smoke; the R0 registry tests include the valley; the NPC count is 43. The Wilma Night Shift test puts its far sender at 400 m since the world is now wider.

## 2026-12-14 — R2: The Skerries (first version)
- **A second streamed region** south of the Island: seven islets joined by boardwalks, six islanders (Brynja, Sune, Ilse, Aava, Odd and Pia) with homes, routines, talks, gossip and pair chatter, 13 parcel types (one quest parcel) with their own models, and cross-region mail with the existing far-mail rules. Layout from `tools/layout.py`; Fog Point's layout is byte-identical.
- **Opening it:** the post office board gets **The Skerries ferry line** (rank 5, 150 Warmth, Fog Point light restored and Torsti's story told). The post bus code now runs lines: a free ferry between the Island's south shore and the landing (20 s, same rules as the bus).
- **Spray:** in a gale or fog a fragile parcel held in the hands on the islets slowly gets wet; the satchel, a pet's pack, padding and sturdy boots keep it dry. **Ice:** on a snow day the strait and the sea between the islets freeze, so they can be walked.
- **Story:** Ilse's three quests (the lost prisms, the pouch in the wall, Ragnar's last mark) end with Ragnar's last letter and unlock six Stamps: Dry Bag, Ferry Fare, Gull's Errand, Spyglass, Lamp Keeper and Harbour Pilot (209 Stamps now). Two new hard day cards: Skerries run (gale) and Frozen Skerries (snow).
- **Not yet:** its own 3D kit (it reuses Fog Point's), a shop, the lamp restoration, region music, a ferry model. Listed in `docs/plans/R2-the-skerries.md`.
- Tests: `tests/r2-skerries.test.ts` (14), the R0 registry tests now include the Skerries, the NPC count is 37.

## 2026-12-13 — Docs brought up to date, and plans for R2 and R3
- `README.md` now describes the game after M25 (it still described M3–M9). `docs/DESIGN.md` lists milestones M16–M25 and the current save (v18) and protocol (27). `docs/HELP.md` gains the roles and gap highlight, the book's duplicate cue, event-screen cards, and the A6/A15 courier legendaries; its roadmap points at the new plans. Old plan statuses (M22, M23, M25) say built.
- **Plans for review:** `docs/plans/R2-the-skerries.md` (exposed island chain: ferry, spray, a frost ice path) and `docs/plans/R3-fell-valley.md` (cold steep valley: slope, deep cold, a cable lift). Nothing is built.

## 2026-12-13 — Full Stamp cards on event pick screens
- The event page's pickers (trade, sell, upgrade, workbench, ghost Keepsake) now show the full Stamp card (art, name, blurb, stack and owned notes) instead of a text button. Upgrades add a green "→ result" line, sells show the price. Button ids are unchanged; the Veikko e2e test checks the cards.

## 2026-12-13 — Second courier legendaries at A15 and the shop's gap highlight (M25 finish, save v18)
- **Five more courier legendaries** (Stamp count 203, 15 legendaries): Platinum Post (Ronja: +2 coins a delivery, due mail +1 Warmth), Quickdraw Legend (Kai: throws charge 50% faster, long shots +50%), Shepherd's Crown (Wilma: pet errands +50%, tips +10%), Mountain Mover (Bruno: stack tips, one more breakage ignored, tips +10%), Cloud Strider (Siri: drop-offs and dives +50%). They open at A15 (`locks.courier_legendary2`, only in their courier's pool), each with its own glyph. First-draft numbers: the bots do not pick unknown legendaries, so they are not measured yet.
- **Save v18:** a courier already at A15 opens them (`levelUnlocks`, same as the v17 migration).
- **Shop highlight:** an offer that plays a role your book lacks (Engine, Scaler, Multiplier or Safety; Utility never counts; judged once the book has 3 Stamps) shows "Fills a gap: no Safety Stamp in your book yet" and a green edge, in the shop, the dawn picks and the in-day draft (`gapNote`, `missingRoles`).

## 2026-12-13 — A6 weather shifts (M25 step 4, first rule conversion) and two fixes
- **A6 "Fickle weather" is now a rule, not a number.** Instead of "hot and cold parcels drift 25% faster" all day, each round day has one weather shift at a seeded time (25-70% of the day): a **Heat wave** (cold parcels warm 2x as fast) or a **Cold snap** (hot parcels cool 2x as fast) for 40 s. A banner warns 30 s ahead, so you can plan. `RoundDay.weatherShift` replaces `driftMul`; the shifts are happenings in `surprises.json` (`shift: true`), planned by `planShift`, kept out of the ordinary happening draw so older seeds still plan the same. No save change.
- **A11 Bumpy streets** (was "parcels take 50% more damage"): running fast (over 1.15x your walking pace, so Siri's and Ronja's momentum, Coffee) on Old Town or Fog Point cobbles shakes a fragile parcel in your hands, 0.03 condition a second; a toast warns you. Walking and sturdy boots are safe. Districts carry a `bumpy` flag in `regions.json` (`isBumpy`). `RoundDay.bumpy` replaces `damageMul`.
- **A12 Restless** (was "wriggle twice as often"): an alive parcel that wriggles free now scampers (3.5 m/s) for the nearest low roof or step, so you have to chase it. It stops when anyone has it again. `RoundDay.runaway` replaces `escapeMul`; `ParcelState.runTo`.
- **A14 Long memories** (was "waiting mail costs double Goodwill"): mail that has waited 2 minutes turns grumpy: it tips 40% less, but whoever delivers it earns an 8-coin rescue bonus. Goodwill for mail left at sunset is back to the normal cost. `RoundDay.grumpy`, `ParcelState.since`, `isGrumpy`.
- All four conversions need no save change. Bot read-out: `docs/balance/couriers-m25-a6.txt` (A5 vs A6), `couriers-m25-step4.txt` (A10 vs A15).
- **Shop book:** every card shows whether another copy stacks ("Stacks" or "1× only"), and a duplicate that adds nothing says so ("you can remove N").
- **Title -> Album no longer freezes:** the parcel pictures are drawn a few at a time while the title is idle (`warmParcelShots`) instead of all at once on the first click.
- **Album:** the new Stamps, the five courier legendaries and the six trio combos appear in the Stamps tab on their own (locked until open; trios show their riddle). Nothing in the Album shows roles or the weather shift; that is not planned.

## 2026-12-13 — Kai and Siri's signatures pay (M25 step 3, income)
- **Kai's Air Mail** tips 50% more and warms +2; **Siri's drop-off** tips 50% more and warms +3 (`SIGNATURE_TIP`, `SIGNATURE_WARMTH` in `world.ts`; their signature blurbs and HELP say so). Chain-timer Stamps and the catch-up ramp had not moved them: the bots showed their days fall short on Warmth per delivery, not on coins.
- **Read-out, A0, 12 rounds a cell:** typical bot Kai 0% -> 33%, Siri 0% -> 42% (Wilma 42-60%, Bruno 33-40%, Ronja 50-75% in the same runs; the noise at 12 rounds is about +-14 points). Strong bot: Ronja 100%, Bruno, Siri and Wilma 83%, Kai 75% (A5: 83/67/58/58/50%). Files: `docs/balance/couriers-m25-step3-signature.txt`, `-strong.txt`.
- **Still open:** the Step 1 target of the strong bot above 90% for every courier is not met (Kai 75%); the second courier legendary at A15; the shop highlight for roles the book lacks. Full unit suite passes (644).

## 2026-12-13 — Courier legendaries and the catch-up ramp (M25 step 3, save v17)
- **Five courier legendaries** (Stamp count 198): Postmaster General, Hall of Fame Arm, Master of the Flock, Immovable Object, Eye of the Storm. Open at A6, only in their courier's pool; from A6 the shop may show the courier's own, from A8 any open legendary. First-draft numbers, each with a glyph and a test. The second one at A15 is not built yet.
- **Dawn Keepsake pick from A8:** the round opens with one of two Keepsakes, free of pages (also at A10, where the dawn Stamp pick is skipped). `RunState.dawnKeepsake`, `takeDawnKeepsake`.
- **Near-miss pay:** a Festival lost within 20% of its target pays half a win's post stamps and the round end says what went wrong (`nearMiss`).
- **Pity pick:** three lost rounds in a row at a level for a courier open the next with a free choice of three Safety Stamps (`RunState.dawnSafety`).
- **Difficulty preview** on the courier-select screen: starting Goodwill, Festival target, the dawn Keepsake, the pity pick.
- **Save v17:** `lossStreak` per courier and level; the migration opens the courier legendaries for couriers already at A6+.
- **Read-out (typical bot, 10 rounds a cell, `docs/balance/couriers-m25-step3.txt`):** A0/A8/A15 win rates: Ronja 50/30/10%, Wilma 60/30/10%, Bruno 40/10/0%, Kai 0/0/0%, Siri 0/0/0%. The curve falls smoothly with level for the four couriers that can win, but the catch-up levers do not reach Kai and Siri: the typical bot earns them 200-300 coins a round and they never assemble a build. The Step 1 target (all five within 10 points at A0) is still open.
- Balance tooling: the Stamp-table bot no longer stalls (it skips drafts; a trip that changes nothing lets the clock run); `tests/m25-catchup.test.ts`.

## 2026-12-13 — Temperature Stamps, role badges, trio combos (M25 step 2)
- **Eight temperature Stamps** (Stamp count 185 -> 193): Hot Pocket, Ice Pack (common), Kettle Whistle, Frost Stamp (uncommon), Heat Exchange, Sunny Side, Fogbound Flask (rare), Perfect Brew (legendary, locked with the others at A5). Two new stats, `warmTip` and `warmWarmth`, apply to a hot or cold parcel handed over still warm (the existing "warm" flourish), in `deliver()`.
- **Role badge on every Stamp** (`role`: engine, scaler, multiplier, safety, utility): a coloured mark on the card and a line in the detail pop-up; display only, derived once from each Stamp's stats (first draft, 89 are utility). The shop's "roles your book lacks" highlight is not built yet.
- **Six trio combos** (36 combos): Rush Hour (Ronja), Perfect Arc (Kai), Well Trained (Wilma), Spirit Level (Bruno), Jet Stream (Siri), Cold Chain (any). `ComboDef.needs` is now any length.
- Tests: `tests/m25-temperature.test.ts`; counts updated (legendaries 5, seals 49, gallery 193). No save change. Bot value check (Ronja day pairs, 16 days each, `BAL_STAMPS`): every temperature Stamp lands within 0.7 Warmth and 1 coin of Thermos Lining (+3.3 to +3.9 Warmth over the no-Stamp day, against a stale baseline), so none is an outlier; they are also not stronger than the old commons, because the bot's days hold few hot or cold parcels.
- **Balance tooling fixes:** the Stamp-table bot stalled on every run (a round day's clock stops while a Stamp draft is open and picks were off): it now skips drafts; a trip that changes nothing now lets the clock run.

## 2026-12-13 — Chain engines for every courier (M25 step 1, tuning)
- **Four new common Stamps**, one per non-Ronja courier, each "the chain timer is 10 s longer" and stackable like Rounds: Pitching Rhythm (Kai, b), Flight Plan (Siri, a), Pack Walk (Wilma, b), Long Haul (Bruno, b). Own glyphs in `glyphs.svg`; Stamp count 181 -> 185; HELP regenerated. The bot ranking gives them Rounds' measured value.
- **Result: not enough on its own.** Typical bot at A0 (12 rounds): Kai 0% (242c -> 299c), Siri 0%, Bruno 33%, Wilma 42%, Ronja 75%. Kai takes Pitching Rhythm twice and Siri Flight Plan once. Ronja reaches six Rounds because she can afford rerolls (971c); Kai and Siri earn about 200-300c, so they rarely see the Stamp. The lever is their income, not the Stamps on offer: carried to Step 3's catch-up work.
- Table in `docs/balance/couriers-m25-step1.txt` unchanged; run files were `/tmp/chain-*.txt`.

## 2026-12-13 — Balance bots: Kai throws, Siri drops from height (M25 step 1)
- **Bots:** Kai's bot walks out to throw distance, chains throws when the next recipient is in reach, honours Strongarm's 6 m cap and lands Perfects on Aim throws; Siri's bot drops from 4.2 m (typical) or 6.5 m (strong). The courier check takes `BAL_SKILL`, `BAL_LEVELS` and `BAL_SUBCLASS`. A diagnostic, `tests/balance/diag.bal.ts`, prints one round's days and book.
- **Finding:** Kai and Siri stay near 0–8% (typical) because only Ronja has a stackable chain-timer engine (Rounds x6 is a 90 s chain). Recorded in `docs/plans/M25-the-climb-helps.md` for Step 3; numbers in `docs/balance/couriers-m25-step1.txt`.
- No game code changed: tests only.

## 2026-12-13 — Graphics: the courier revamp, for townsfolk too
- **One new doll for everyone** (`tools/blender/courier.py`, `courier.glb`), after the research mock-ups at their town level of detail: a sculpted head (soft jaw, cheeks, a nose bump, a flat face plane), a lathed coat with folds at the hem, a placket, pocket flaps and its own belt, mitten hands with thumbs, soled and laced shoes, a curved satchel with a strap that lies on the coat, and a knitted scarf. The node names are unchanged; new material names `face`, `hand`, `sole`, `lace`, `belt`, `bag_metal`, `hair_tie`, `beard`, `beard_light`.
- **Hair made of tapered locks**, every style modelled in the doll as its own node (`Hair_default`, `short`, `crop`, `bald`, `swept`, `spiky`, `bob`, `long`, `ponytail`, `braids`, `curly`, and `bun`, which one townsperson already asked for). `character.ts` keeps the one asked for and recolours it; the doll's upright strand goes under a hat. Beards and moustaches are modelled too (`Extra_beard`, `Extra_moustache`).
- **Painted faces for everyone** (`render/facepaint.ts`): anime eyes with a gradient iris, rim, pupil, lash shadow, lash line and highlights, brows, mouths, blush, freckles, wrinkles, stubble, painted on a canvas from the existing face settings and shown on the head as a texture. Identical faces share one texture and material. A courier gets an atlas of their five expressions plus closed-eye blinks; an expression or a blink is a texture offset, so no face meshes are built any more. Characters without a face of their own get a default one.
- **The couriers' hats are reshaped** to sit on the new hair: Ronja's kepi, Kai's backwards ball cap, Bruno's ribbed beanie and Wilma's headscarf. The shop's Courier's cap and Siri's flight goggles no longer show as a flower crown. Shoes now recolour the doll's own shoes; gloves recolour the mitten hands.
- **Shading:** a banded rim light on the sun side and an anime sheen band on hair, both small `Kit` material patches on characters only, set per art style (`StyleDef.character`).
- **Cost:** the closed umbrella is hidden instead of shrunk (two draw calls fewer per character), and tiny parts get no outline. In the town, draw calls went down by 3–30% and triangles up by 0–9% (measured at 1280×720 and 844×390; details in `docs/research/courier-graphics.md`).
- No gameplay, save or protocol change. Tests unchanged and passing.

## 2026-12-13 — Docs: the guide (`docs/HELP.md`)
- **One guide for players and developers:** what the game is, how to play, a round day by day, parcels and traits, the five couriers and ten subclasses, all 181 Stamps, synergies and 30 combos, the economy, Ascension A1–A15, every unlock condition, day cards, turf and festivals, pets, gear, cosmetics, townsfolk and quests, the album, badges, commissions and trophies, controls, co-op, saves, and a developer guide with a cookbook for adding content, the test and balance flow, the art pipeline and the roadmap.
- **Generated tables:** `tools/gen_help.py` fills the catalogue sections (Stamps, combos, Ascension, day cards and so on) from `src/data/*.json` between marker comments, so they cannot drift from the game. `--check` fails when they are stale. README links to the guide.

## 2026-12-13 — UX: playful game fonts
- **New fonts:** Lilita One, chunky and bold, for headings, buttons and numbers, and Nunito, rounded, for body text, the 3D name labels and the map. Most text used the system font before, which read as formal. Fredoka is removed. Both fonts are OFL-licensed Latin subsets from Fontsource (about 44 KB in all) and load up front, so canvas text uses them too. CREDITS updated.

## 2026-12-13 — UX: full-screen menus and a lively courier select
- **Courier select is full screen.** The courier stands on the left, whole and live (`render/showcase.ts`): they stand about (their own idle plays: Kai's ball, Bruno's stretch), shift their weight, look over each shoulder, walk or run a few steps and come back, hop (a double hop flips Siri), cheer and twirl, on a loop that varies. Reduce motion keeps them standing. The strip of couriers and Start sit under them; who they are, Ascension and the record on the right, the two subclasses beside. On a 720-line screen nothing scrolls: a wordy courier's text steps down in size (to 80% at most) instead. On a phone the strip runs along the top and only the right side scrolls.
- **The wardrobe is full screen**, the live courier on the left at all times; the clothes scroll on the right, so a coat at the bottom of the list is tried on in plain view.
- **Settings open front and centre** over a dimmed game, with a ✕ to close.
- **The Album, the round's shop, a walk-in shop in town and the day's briefing are full screen.** Their head and Start / Back / Close stay put while the inside scrolls: the shop's counter and book each scroll on their own; the briefing puts today beside your book.
- **The title's menu is one column**; on a phone held sideways the logo sits to its left.
- No gameplay, save or protocol change. e2e: the courier select's courier is live and does more than stand.

## 2026-12-12 — R0: data-driven region registry
- **Where districts and streamed regions lie is now data** (`src/data/regions.json`): an ordered list of districts, each with an area (strict bounds, open sides allowed; the first match wins, the last is the catch-all), the streamed region it lies in, and the rectangle the map shades for it; and the regions, each with its music. Adding a region (R2, R3) is a registry entry and a `regions/<id>.json`, no code.
- `districtAt` and `regionAt` read the registry, with the same results everywhere (a test compares them with the old rules on a 0.5 m grid and every boundary line). Region files load with `import.meta.glob`; `checkRegistry` fails at load if the registry, the region files and the town's districts (walls, gates, ranks) disagree. `DistrictId` is now a string; `FOG_Z` is gone.
- The map's closed-district shading (`districtMapArea`, `districtRegion`), the coast decor split (by `regionAt`, where the renderer had its own line at z -110) and the region music (`regionMusic`) read the registry too, as do `tools/layout.py` and `tools/decor.py` (both regenerate byte-identical data).
- No gameplay, save or protocol change. Tests: `tests/r0-regions.test.ts`.

## 2026-12-12 — Play-test fixes after A7
- **Bigger Book is no longer offered.** It adds 1 page but, as an uncommon, takes 2, so with Book pages on it cost a page; with Unlimited it did nothing. Any Stamp that only adds book room stays out of offers (`roundPool`). Pigeonholes (satchel +1 and a page, common) stays.
- **The shop marks Stamps you already own:** "✓ Owned" (×N for several). It adds "another copy stacks" for Stamps with numeric effects, and "another copy adds nothing" for on/off ones (`copiesStack`).
- **Every Stamp card says whether copies stack**, in the shop, the dawn pick, the in-day picks, the ghost's offers and the Stamp pop-up: "⧉ Stacks" or "1× only". The dawn and in-day picks also show the "✓ Owned" cue (`ui/stacking.ts`). Pigeonholes now says "page", not "slot".
- **The Stamp pop-up works on a controller**: it takes the pad focus over the Album, the shop or a pick, and B closes just the pop-up.
- **The round-roof house** (`house_d`) has a proper barrel vault: wall gables with a round attic window, an arched roof with an overhang and dark end rims, and a taller chimney that clears the curve. The old squashed sphere hung below the eaves and swallowed the chimney. Rebuilding `town.glb` also draws each house's low front step, which the script and colliders already had but the committed model did not.
- **Menus pause the day.** With settings, the map or an in-town shop open, the courier waits, and in solo so does the day, as it already did for conversations, Stamp picks and the Dispatch board. A new input bit `Button.AWAY` carries this. The quest log (Tab) is a side panel you play with, so it does not pause; protocol v27 sends buttons as 32 bits. In co-op the day waits once every courier is in a dialogue or a menu.
- **Pets keep out of water and off the terrain.** A pet no longer walks into the canal, off the island into the sea, or down a drop deeper than 1.3 m (`PET_DROP`); a snow day's ice and the bridges are fine. Blocked head-on, it now feels its way round, keeping to one side (the other only at a dead end), instead of slipping through walls after a second. A pet on an errand that is still held up after 3 s (`PET_BOUND`) bounds to just short of where it was going, never onto open water. A lost pet at heel hops to its courier only if the spot is solid ground.
- Tests: `tests/pt-shop-stamps.test.ts`, `tests/pt-menu-pause.test.ts`, `tests/pt-pet-water.test.ts`; e2e: settings and the map stop the clock; the Stamp pop-up in the Album takes the pad and closes on B.

## 2026-12-12 — A7: town trophies (save v16)
- **Town trophies** (`trophies.json`, `sim/trophies.ts`): three landmarks that the town builds for good, each the first time any courier wins a round at its level or higher.
  - A5: the bandstand, south of the harbour square (a round stage, red roof, bunting).
  - A10: the lantern arch, two stone pillars by the Old Town canal hung with lanterns.
  - A15: the courier statue on the harbour square: a bronze figure of the courier whose win built it, with that courier's props.
- Built trophies travel in the day plan like restored places (`plan.trophies`). They are solid where they stand (`planBoxes`), and `render/trophies.ts` draws them.
- **Round end:** "🎺 The town builds the bandstand south of the harbour square, in honour of Wilma!"
- **Album, Couriers tab:** a "Town trophies" row names who built each one and at what level; the rest say which level builds them.
- **Save v16:** `meta.trophies` (`{ id, courier, level }`). The migration builds what past wins already earned: a courier who opened A6 or A11 built the bandstand or the arch, and a won A15 round in the Round log built the statue. Each is credited to that courier.
- Tests: `tests/a7-trophies.test.ts`; e2e: a v15 save with an A12 Kai finds the bandstand and the arch in town and in the Album. Plan: `docs/plans/A7-town-trophies.md`.

## 2026-12-12 — A6: courier story letters
- **Story letters** (`courierletters.json`, `sim/letters.ts`): each courier gets five letters from someone in their life before Onni town. They arrive as that courier opens A2, A5, A8, A11 and A14, and the last lands just before the A15 title.
  - Ronja: Grandpa Aatos, a country postman for forty years.
  - Kai: Coach Marjatta, his old pesäpallo coach.
  - Wilma: her sister Aili, on the family farm up on the fells.
  - Bruno: Grandmother Hedvig.
  - Siri: Noa, her old rooftop-running partner.
- Letters are derived from the courier's opened level, so there is no save change. A player who is already high finds their letters waiting.
- **Round end:** the win that opens a letter's level says "✉ A letter for Bruno from Grandmother Hedvig: “Eat properly”".
- **Album, Couriers tab:** each courier shows their letters. Those that have arrived open in place; the rest say "✉ arrives at A8".
- Tests: `tests/a6-letters.test.ts`; e2e: an A5 Bruno reads his letters in the Album. Plan: `docs/plans/A6-courier-letters.md`.

## 2026-12-12 — A5: the Commissions board (save v15)
- **Commissions** (`commissions.json`, `sim/commissions.ts`): 16 one-off jobs, two for each courier and six for any courier. Each has a minimum Ascension level.
  - Examples: "Meet the target on the Lantern Market as Siri, A3+"; "Win the Lantern Festival as Bruno, A4+"; "Meet the target on two tough days in one round, A5+"; "Win a round with every courier".
  - They are checked when a round ends, from the finished run alone: a day card met, a Festival won, tough days met, a round badge, or every courier won.
  - Each pays once in post stamps (15–50). Three also give a wardrobe piece that is earned, never sold: the Lantern-gold satchel, the Storm umbrella and the Postmaster's cap.
- **The board:**
  - A **Commissions** button on the title, with a done count, opens a new Album tab. It lists the general jobs, then each courier's, as ✓ done, open, or 🔒 "Reach A4 with Bruno".
  - The round end names each commission done and what it paid.
  - The wardrobe shows commission pieces locked ("Commission: Dragon Bearer").
- **Save v15:** `meta.commissions`; the migration starts it empty.
- Tests: `tests/a5-commissions.test.ts`; e2e: the board's states and the locked piece, and a v14 save loading as v15. Plan: `docs/plans/A5-commissions.md`.

## 2026-12-12 — A4 PR 2: the Midwinter Ice Fair
- **Midwinter Ice Fair** (new Festival, opens at **A10**): a snow day on the frozen canal. It brings the Ice Fair's skaters and thin ice, with only its own mail. Target 60, bonus +35.
  - Six new festival-only parcels with models:
    - a flask of glögi (hot);
    - sharpened skates (urgent);
    - a paper star lantern (fragile);
    - a Midwinter ham (heavy and hot);
    - an ice lantern (fragile and cold);
    - the ice swan, a two-person parcel for Noora's café.
  - The first win earns the **Midwinter bobble hat**. It is earned, never sold, and shown locked in the wardrobe until then.
- The A10 rule line names the new Festival. The festival report (`docs/balance/festivals.txt`) now includes it.
- Tests: `tests/a4-festivals.test.ts` (renamed from `a4-lantern-festival`); e2e: an A10 Midwinter day.

## 2026-12-12 — A4: the Lantern Festival (Ascension festivals I)
- **Lantern Festival** (new Festival, opens at **A3**): the lantern walk on the harbour square and in Old Town. It brings the Lantern Market's crowd, stalls, dragon parade and lantern strings (no gliding beneath them), with only its own mail.
  - Six new festival-only parcels, each with its own model: paper lanterns (fragile), a box of candles (heavy), cardamom buns (hot), lingonberry sorbet (cold), a lantern wish (secret), and the parade dragon's head (two-person, one a day).
  - A Festival with its own parcel list may now roll a duo when the list has one. Lighthouse Night is unchanged.
  - The first win earns the **Lantern coat**, with any courier. It is earned, never sold, and derived from the Album, so there is no save change.
    - The wardrobe shows it locked ("Win the Lantern Festival").
    - The round end names it.
    - The Album shows an unopened Festival as "Opens at A3".
- `festivalPool` opens each Festival at its own `minAscension`. Lighthouse Night still opens at A7.
- The A3 rule line names the new Festival.
- Lantern Market and Lantern Festival days now play the festival track, like Midsummer.
- Target 50, bonus +25. Balance: a new festival report (`tests/balance/festivals.bal.ts` → `docs/balance/festivals.txt`).
- Tests: `tests/a4-lantern-festival.test.ts`; e2e: the locked coat in the wardrobe, and an A3 Lantern Festival day of festival mail.
- Plan: `docs/plans/A4-ascension-festivals.md`.

## 2026-12-12 — Play-test fixes: pets stop at walls, music levels
- **Pets no longer walk through obstacles.** `stepPet` checks each step against solid boxes (`petBlocked`: a 0.3 m radius, 0.6 m tall body, stepping up to the usual step height) and slides along walls one axis at a time. Broken breakables and visual-only boxes don't block.
  - A pet heeling or fetching that stays stuck for 2 s hops to its heel spot, or to your feet if that spot is blocked, so it never gets lost behind a hedge.
  - A pet out on its own (errand, pickup, return) that is stuck for 1 s squeezes through instead.
- **Music levels:** the market-day track (`festival.ogg`) was clipping far too loud, and the snow track was about 20 dB too quiet. Both are re-levelled to match the other tracks (about −14.5 LUFS).
- Tests: `tests/pet-walls.test.ts`; the corgi/seal play-test now gives held-up pets time to hop back.

## 2026-12-12 — M24 PR 4: The Ice Fair
- **Ice Fair** (new hard card, `icefair.json`): a snow day on the Harbour and Old Town. Turf for Ronja and Bruno; tough for Wilma (a coffee and a tip).
  - 14 skaters circle four rings on the frozen canal. They are solid, like the other passers-by.
  - Four patches of thin ice on the canal: anyone carrying a heavy parcel slows to ×0.6 and slides more (grip 0.2). The patches are drawn dark, with cracks.
- The crowd now comes per kind of day (`crowdLive('market' | 'ice')`) instead of a market flag.
- Fog on the cliffs is no longer tough for Ronja: it played easy for her, since she gets no cliff mail there.
- Tests: `tests/m24-icefair.test.ts`; e2e: an Ice Fair day for Bruno shows the turf badge and loads the skaters and thin ice.

## 2026-12-12 — M24 PR 3: Kite Hill and the turf report
- **Kite Hill** (new hard card, `kites.json`): a gale kite festival on the Hill and the Cliffs. Turf for Kai and Siri; tough for Ronja and Wilma (a coffee, and a tip on riding the wind).
  - The festival's gale is ×1.5, so throws carry further downwind and walking upwind is slow.
  - Small parcels in flight catch the wind ×1.6: letters blow off course.
  - Six updrafts on the Hill and the Cliffs lift any glider, not only a Wind Rider. Leaves spin up each one.
  - Nine kites sway over the two districts.
- **Turf report** (`tests/balance/turf.bal.ts`, `docs/balance/turf.txt`): each turf or tough card played by each courier on day 2. First read: Kite Hill's tough couriers score below their usual; Bruno's turf cards read low because the bot never barges; Fog on the cliffs is not really tough for Ronja (no cliff mail for her). Kai and Siri read low everywhere (the bot only walks).
- Tests: `tests/m24-kites.test.ts`; e2e: a Kite Hill day for Kai shows the turf badge and loads a stronger gale.

## 2026-12-12 — M24 PR 2: Courier turf and the Lantern Market
Plan: `docs/plans/M24-climb-and-turf.md`. Day cards now suit some couriers and test others.
- **Turf and tough cards** (`daycards.json`: `turf`, `tough`, `tipSnack`, `tipText`; numbers under `turf`).
  - On a courier's turf, tips are ×1.15 that day.
  - A card tough for the courier pays its reward ×1.5. At dawn, a local's tip puts the card's Snack in a pocket (once a day, if a pocket is free) and adds a hint line to the briefing.
  - Of tomorrow's two cards, one is always turf or tough for the courier, where one is open.
  - The briefing, the Tomorrow dialog and the shop's Tomorrow button show "★ Bruno's turf" or "⚑ Tough for Siri".
  - Tagged cards: Errands on the Hill (Ronja's turf, tough for Wilma), Gull season (Kai / Bruno), Quiet Sunday (Wilma / Kai), Bridge works (Siri / Bruno), Market rush (Bruno / Siri), Fog on the cliffs (tough for Ronja) and the Lantern Market.
- **The Lantern Market** (new hard card, `market.json`): Bruno's turf, tough for Siri. Harbour square and Old Town fill up.
  - 22 extra walkers, including a dragon parade across the square. They are solid like the rest of the crowd, so pushing through is slow for most couriers but easy for Bruno.
  - Eight more stalls, which Bruno can break (`lmarket:` ids).
  - Strings of lanterns over the square, the high street and Old Town: no gliding under them. Siri's Soar over the roofs still flies, so a tough Siri runs the roofs.
  - Secret parcels count the market crowd as watchers.
- Tests: `tests/m24-turf.test.ts` (turf resolution, the tip multiplier, the tough reward, the local tip, tomorrow's offer, the market crowd, push and the glide block); e2e: a Lantern Market day for Siri shows the badge, the tip and the coffee, and loads the market.

## 2026-12-12 — M24 PR 1: Climb rewards (save v14)
Plan: `docs/plans/M24-climb-and-turf.md`. Climbing Ascension now pays off beyond harder rules.
- **Post stamps grow with the level.** A win pays +10 plus 2 a level (+28 at A9) on top of a tenth of the score (`ascension.json`: `winPostStamps`, `winPostStampsPerLevel`). The round end shows the split, and the new-run screen says what a win pays at the picked level.
- **Round badges** (`src/data/badges.json`, `sim/badges.ts`). There are 11 short badges, such as Steady Hands, Every Target Met, Clean Desk, Town Favourite, Close Call and High Climber. Each is earned from the finished round's numbers.
  - The round end shows the rarest three.
  - They go into the Round log.
  - The Album's Couriers tab keeps a tally of every badge, with the ones not earned yet greyed.
- **Courier milestones.** Opening A3, A6, A9 and A12 with a courier earns a coat, hat, satchel and umbrella in their colours. That is 20 new pieces in `cosmetics.json`, with a `milestone` field; the hats reuse existing hat models through a `model` field. A15 earns a title (`couriers.json` `masterTitle`), such as "Master Hauler".
  - Ownership is worked out from the courier's level, so players already that high have their pieces at once.
  - Earned pieces can be worn by any courier. They are never sold.
  - The title wardrobe shows a courier's unearned pieces as locked ("Reach A9 with Bruno").
  - The round end announces a new milestone. The new-run screen names the next one, and the title screen and Album show titles.
- **Stamp wax seals (save v14).** Every Stamp in a winning book keeps a seal for the highest level it won at: plain, bronze at A3, silver at A6, gold at A10, aurora at A15.
  - The Album's Stamps tab shows each seal, with the level for the next tier.
  - The round end lists Stamps whose seal reached a new tier.
  - The migration seeds the seals from the Round log's won rounds, and the album's badge tally starts empty.
- Tests:
  - `tests/m24-climb.test.ts`: the post-stamp formula, each badge, milestones and ownership, seals, and the v13→v14 migration.
  - e2e: an A5 Bruno win shows the split, badges, the A6 milestone and a new seal; then the Album seal, the badge tally, and the wardrobe's earned and locked pieces.

## 2026-12-12 — Polish: evening try-on, shop keys follow Controls, a tidier offline cache
- **Evening wardrobe:** the Clothes tab shows your courier live, like the title wardrobe. Pointing at clothes (or moving the highlight onto them on a controller) tries them on; moving away shows what you wear again.
- **Shop keys follow Settings → Controls:** the see-through key (T) opens Tomorrow and the follow key (R) gets new Stamps, as bound. Both buttons' tooltips name the key, and the Controls tab says what those keys do in the shop.
- **Offline cache:** each build writes the list of its files into `sw.js` (a small plugin in `vite.config.ts`). When a new version arrives, the files the new build no longer has leave the cache, so a phone no longer keeps every old version (about 21 MB a build).
- `docs/research/gameplay-enrichment.md`: research and brainstorm on courier turf maps and making Ascension more rewarding (not built).

## 2026-12-12 — Controls: eat a Snack from the controller
- **Eat the first Snack** and **Eat the second Snack** can now go on a controller button in Settings → Controls. There's no default, because every button is already used in a day.
- A Snack can be eaten during a Stamp offer, so its key or button never shares with a Stamp pick. Binding ▶ to a Snack takes it from "Pick the third Stamp", and the line says so.
- The Snack pockets show the button you chose while you play on a controller.

## 2026-12-12 — Mobile: install it as an app, landscape only
- **Installable app (PWA):** a web manifest (`public/manifest.webmanifest`) and app icons (`public/icons/`). The game installs to a phone's home screen and opens full screen and sideways.
  - **Android / Chrome:** Settings → Game shows an **Install Onni town** button when the browser offers it.
  - **iPhone:** Settings → Game says how to install (Share → Add to Home Screen).
- **Works offline** once it has been played. A service worker (`public/sw.js`) fetches the page fresh when online, so a new deploy shows up at once, and falls back to the cached copy offline. Built files are served from the cache. Online play still needs a connection.
- **Landscape only** on touch screens:
  - In the browser, the first tap goes full screen and locks landscape where the browser allows it (Android).
  - Where it can't (iPhone Safari, or a phone held upright), a cover asks you to turn the phone sideways.
  - Desktops never see the cover.

## 2026-12-12 — Controls: rebind every key and button
- **Settings → Controls** lists every action with two keyboard/mouse bindings and a controller button.
  - Click (or press A on) one, then press the key, mouse button or controller button you want. Esc cancels; Backspace clears it.
  - A key used by another action moves to the new one, and the line says which action needs a new key.
  - The Stamp picks only work while an offer is up, so they can share keys with world actions (the D-pad does by default).
  - Reset to defaults. Esc and Start always open settings and can't be rebound.
- **New keyboard and mouse defaults**, closer to most PC games:
  - **E** interacts and **Q** drops (F and G still work).
  - The arrows also move, the middle mouse button or **Z** pings, and **Tab** (or **J**) opens the quest log.
  - The mouse turns the camera, so **,** and **.** now turn it in 45° steps (they used to be Q / E).
  - The controller defaults haven't changed.
- The HUD's controls line, the prompt keys, the Stamp and reply keys, the Snack pockets and the settings help all show your bindings.
- **Code:** everything reads `src/input/keymap.ts`: the InputManager (mouse buttons are bindings too), the R / M / Tab / T shortcuts and the controller shortcuts in `padnav.ts`. Bindings are stored in localStorage (`onni.keys`), not the save, so there's no save change.

## 2026-12-12 — UX: the subclass's combo seals on the shop card
- A converted courier's subclass card in the shop now shows that subclass's **two combo seals**. A combo that's on this round shows its seal, name and what it does, marked ✓ on. One that isn't on shows its riddle, as in the Album.

## 2026-12-12 — UX: try it on, and a live courier, in the wardrobe
- **Try-on:** in the title wardrobe, hover a clothes tile, Tab to it or move the pad highlight onto it, and the stage shows the courier wearing it, whole figure, whether you own it or not. The line under their name says what you're trying on. Moving away shows what they wear again.
- The stage now shows the whole courier as dressed (coat, hat, satchel and umbrella), not just the head portrait.
- **Render:** `renderer.dressed(courier, look)` bakes one figure for a look and keeps up to 64 in a cache. `renderPortraits` gains a whole-figure framing.
- **Save:** `tryOnLook` in `save.ts` is the worn look with one slot swapped. It's preview only and changes nothing in the save. No schema change.
- **Live courier:** the wardrobe stage is now a live 3D courier, turning slowly. It blinks and breathes with the game's idle animation, and you can drag it to turn it (it doesn't auto-turn with Reduce motion on). It runs on a small WebGL canvas of its own (`render/turntable.ts`), made once per visit and closed with the wardrobe. If that fails, the baked figure shows instead.
- **Touch:** the first tap on a tile you don't own tries it on ("Tap again to buy"), and the second tap buys it.

## 2026-12-12 — UX: the wardrobe, outfits per courier, pet coats (UX PR 5, save v13)
- **Title wardrobe** (clothes only):
  - ◀ ▶ (or [ ]) choose which courier you're dressing; each courier keeps their own outfit.
  - A strip shows all five slots of what they wear.
  - Every slot starts with a free "⟨courier⟩'s own" tile.
  - Tiles show Wearing, Wear, "Buy and wear · N ✉" or "Too dear".
- **Evening wardrobe** (free play) has tabs:
  - **Clothes:** what you own.
  - **Pets:** who comes along, within your limit, and each pet's **coat** (the colour variants), which you can now choose. Pets you haven't adopted are dimmed, with where to adopt them.
  - **Gear:** what you own, and what the courier supply sells.
- **Save v13:**
  - `cosmetics.outfits` holds each courier's own outfit. A courier without one wears the shared outfit, so every courier keeps their old look until you change it.
  - `pets.coats` holds the chosen coat per pet; a pet with none gets a coat picked for it, as before.
  - The migration (`save/migrate.ts`) drops couriers, pets and coats that don't exist.
- **Online:** a chosen coat travels inside the courier's look (`coat_<kind>`), so guests see it with no protocol change.
- **Not yet:** trying an item on before you buy it, and a live turntable preview. The stage shows the courier's portrait.

## 2026-12-12 — UX: the shop revamp (UX PR 4)
- **Two panes:** the counter on the left, with New Stamps (R) on its header; your Stamp book on the right, always in view, with its page meter.
- **Book cards:** each Stamp in your book is a full card, with its art, name, rarity and pages and what it does.
  - A courier's Stamps carry their subclass edge and tag.
  - A dormant Stamp is greyed out and says why.
  - Remove sits on each card.
- **Subclass card** at the top of the book:
  - Once converted: the badge with a rank rosette, "Wilma is a Dispatcher · Rank I", the I / II / III ladder with your progress, and what converting gave up.
  - As a generalist: one card per subclass, with a progress bar to 3, Become, and the terms.
- **Header pills:** coins, Goodwill, pockets and the day sit in pills at the top, next to the Tomorrow chip.
- **On phones** the counter and the book are tabs.

## 2026-12-12 — UX: the Tomorrow dialog (UX PR 3)
- **Choosing tomorrow's day card** moves out of the bottom of the shop into its own dialog:
  - "On to day N" always opens it, and so do the "Tomorrow: …" chip in the shop header and the T key.
  - Each card shows its weather, event, districts, tips and reward.
  - ◀ ▶, the controller or a click picks a card, and the focus stays on it.
  - "Set off: ⟨card⟩" leaves. Back, ✕, Esc, B or a click outside returns to the shop and keeps your choice.
  - On day 5 it shows the Festival alone.
- The focus stays inside the dialog while it is open and returns to the button that opened it.

## 2026-12-12 — UX: the courier select (UX PR 1–2)
- **Focus stays put:** picking a courier, a rank, an outfit or a pet re-draws the screen, and the keyboard focus and the controller highlight used to jump back to the first button. Both now stay on what you picked.
- **B goes back** from the new-run screen, the title wardrobe and the album.
- **The courier select** is laid out like a character select:
  - one large panel for the chosen courier, with the portrait, the signature Stamp, the drawback and kit;
  - both subclasses, each with its badge, the I / II / III ladder and what each rank needs, what it gives up and its dawn starter, plus the hybrid set;
  - a side column with an Ascension stepper (◀ ▶, or [ and ]), your record, the challenge parcel and Start;
  - the couriers in a strip along the bottom.
- **Picking:** moving onto a courier (◀ ▶, the controller or a tap) picks them. The highlight starts on the courier you picked last.
- **Run options** (Goodwill, book pages, seed) move into a drawer behind one summary button.
- **On phones** the strip moves up under the header. Landscape keeps two columns; portrait stacks them.
- **Shop rows:** the Stamp art in a book row no longer stretches.

## 2026-12-12 — The title plays the owner's Golden hour
- The title screen now plays your custom Golden hour track instead of Grieg's *Morning Mood*. It's shared, not copied, and the old `title.ogg` (1.9 MB) is removed.

## 2026-12-12 — Tips: the tier fix and the bot read-out
- **The bug:** taking `heavy` out of the tier (PR #70) also changed which parcels each day draws. Days pick mail by tier, so heavy mail fell to tier 1: it crowded the easy early days and nearly vanished from A3 up. Wilma (no heavy in hand) jumped to 72% at A5 (97% as a Dispatcher), and Bruno fell to 39% at A0.
- **The fix:** `tierOf` is back as it was and still picks the day's mail. The tip pays at `tipTierOf`: the tier less the step heavy gave it, so weight isn't paid twice.
- **Read-out** (typical bot, 36 rounds a cell, A0 / A5; full table in `docs/balance/couriers.txt`):
  - Win rates are back within noise of before the tips change. Coins a round are up 10–20% (Ronja 722 → 876 at A0, Bruno 464 → 530, Wilma 578 → 654).
  - Bruno is in band, so Big Mail Bonus stays ×2.
  - Dispatcher stays the outlier (64% / 44%), as before. Taking the distance bonus off pet errands would trim her coins (715 → 611) but not her lead, so it's not shipped.

## 2026-12-12 — Tips pay for distance and weight
- **Why:** long trips and heavy parcels earned nothing extra, so they were just a nuisance. Plan: `docs/plans/tips-distance-weight.md`.
- **Distance:** the trip from pickup to the recipient's home. ×1 up to 20 m, then +1% a metre, up to ×2 at 120 m. Fog Point mail keeps its ×1.5 on top.
- **Weight:** small ×1, medium ×1.2, medium heavy ×1.6, large ×1.8, two-person ×2.2. A parcel can set its own with the new optional `heft` field in `parcels.json`.
- **Base:** 4 coins a star (was 5), so a short trip with small mail pays a little less and a long heavy one up to about 3.5× more.
- **Tiers:** heavy no longer counts toward a parcel's tier, since weight now pays for itself.
- **On screen:** "Long haul +N" and "Heavy +N" lines at the hand-off, "long hauls" and "heavy mail" in the results, and a weight icon on heavy mail in the delivery list.
- **Coins only:** Warmth is unchanged. No protocol or save change.
- **Bot read-out:** the courier bot now reports coins a round too. The before/after read-out (and whether Bruno's Big Mail Bonus drops to ×1.5) follows in its own PR.
- **Tests:** new `tests/tips.test.ts`; tests that assumed 5 coins a star now use 4; a Bruno stacking test now picks parcels that can't be delivered by accident; the smoke test checks the results show heavy mail.

## 2026-12-12 — M23d, PR 4: balance read-out; M23 closed
- **Bot read-out:** the paced bot, typical play, 36 rounds a cell, with all 20 subclass combos and the hybrid sets live. Shown as A0 / A5.

  | Courier | Generalist | Subclass a | Subclass b |
  |---|---|---|---|
  | Ronja | 58% / 42% | Rush 67% / 36% | Postbag 58% / 39% |
  | Kai | 6% / 0% | Sharpshooter 6% / 0% | Strongarm 11% / 0% |
  | Wilma | 36% / 17% | Dispatcher 56% / 36% | Shepherd 36% / 14% |
  | Bruno | 58% / 8% | Tower 47% / 14% | Bulldozer 56% / 8% |
  | Siri | 0% / 0% | Sky Courier 0% / 0% | Sprinter 0% / 0% |

- **In the band:** Rush, Postbag, Shepherd and Bulldozer.
  - Shepherd caught up with the generalist (25% / 25% in M23c). Big Family is in the standard Shepherd book.
  - Tower is 1 point past the band at A0, inside the noise; the bot never braces.
- **Kai and Siri:** the bot can't play their throws and air moves, so these cells can't judge their subclasses.
- **Dispatcher, the one outlier:** about 20 points ahead.
  - Cutting errand tips by 40% or 55% (25% now) doesn't move her: 56% / 36% and 58% / 31%. Her lead is the Dispatch board, which the bot plays perfectly.
  - No change: she waits for a hand play-test.
- **M23 is closed.** All ten subclasses have their verbs, ranks I–III, restrictions and two combos each; every courier has a hybrid set.
- No code change in this PR.

## 2026-12-11 — M23d, PR 3: combos for Siri's subclasses
- **The 4 new combos.** Every subclass now has its two combos (20 in all, with the 10 general ones from M19a).

  | Subclass | Combo | Needs | Effect |
  |---|---|---|---|
  | Sky Courier | Kingfisher | Dive + High Dive | A dive drop-off from 4 m or more above gives back an air jump. |
  | Sky Courier | Jet | Second Dash + Slipstream | The gale dash is 25% faster again, and goes further with it. |
  | Sprinter | Flying Hand-off | Long Jump + Slide-by | A delivery made in the middle of a long jump gets +1 star. |
  | Sprinter | Flow State | Cornering + Steady Pace | The power slide lasts 50% longer, and momentum never drops below half while you hold a direction. |

- **Art:** 4 combo glyphs. All 20 combo glyphs are now drawn: each PR drew its own, so nothing was left for this one.
- **Tests:** `tests/m23d-combos.test.ts`, now 15. Flow State is tested on the movement code. A data test checks that every subclass has exactly two combos. No save or protocol change.

## 2026-12-11 — M23d, PR 2: combos for Wilma's and Bruno's subclasses
- **The 8 new combos:**

  | Subclass | Combo | Needs | Effect |
  |---|---|---|---|
  | Dispatcher | Round Trip | Recall Whistle + Relay | Relay picks up from 5 m (was 2.5), and pets run home 25% faster still. |
  | Dispatcher | Fetch Champion | Long Leash + Good Boy | Mail one of her pets caught from her throw gets +1 star. |
  | Shepherd | Heavy Herd | Flock + Bellwether | The seal pup carries heavy parcels too, and one more. |
  | Shepherd | Big Family | Kennel + Pack Leader | Formations are 25% stronger: Line trots faster, Fan spreads wider, Ring holds its parcels steadier. |
  | Tower | Steady Hands | Taller Tower + Balancing Act | The brace is ready again in 2 s (was 4), and landings sway half as much. |
  | Tower | Penthouse | Forklift + Skyscraper | Mail delivered off a stack of 8 or more gets +1 star. |
  | Bulldozer | Stampede | Shoulder Charge + Battering Ram | The Ram goes 50% further (9 m). |
  | Bulldozer | Moving Day | Big Mail Bonus + Removals Van | A Ram that stops within 4 m of the door delivers the large or two-person parcel he holds, even without rank III (no star then). |

- **Changed from the plan**, where the game already did what the plan's effect promised:
  - **Round Trip:** a relaying pet already runs home at Recall speed. The second half is now "25% faster still".
  - **Fetch Champion:** "counts as Air Mail" became +1 star, since a pet's delivery has no Air Mail bonuses to take.
  - **Stampede:** the Ram already goes through crowds. It's now only the 50% further.
- **Art:** 8 combo glyphs.
- **Tests:** `tests/m23d-combos.test.ts`, now 12. Heavy Herd and Big Family are tested on their functions, Moving Day in the world. No save or protocol change.

## 2026-12-11 — M23d, PR 1: combos for Ronja's and Kai's subclasses, and three hybrid sets
- **Combos for subclasses:** a combo now can belong to a subclass (`"subclass": "ronja.a"` in `stamps.json`). It pairs two of that subclass's own Stamps.
  - A generalist finds them too. The other subclass can't, because its Stamps are dormant.
  - The album lists them under their subclass, and their seals take the subclass colour.
- **The 8 new combos:**

  | Subclass | Combo | Needs | Effect |
  |---|---|---|---|
  | Rush | Same-day | Hand-off + Quick Sort | A delivery within 3 s of taking it adds an extra link to the chain. |
  | Rush | Curtain Call | Encore + Second Wind | Second Wind saves the chain twice a day, and Encore starts at ×1.5. |
  | Postbag | Big Bag | Pigeonholes + Envelope Folding | The satchel holds two more. |
  | Postbag | Paper Round | Letterbox Spree + The Round | While the satchel is full, post slots reach 2 m further and street-run deliveries tip 25% more. |
  | Sharpshooter | Around the Corner | Curveball + Bank Shot | A banked Air Mail also gets +1 star. |
  | Sharpshooter | Eagle Eye | Bullseye + Crow's Nest | Bullseye counts from 6 m, Crow's Nest from 2 m above. |
  | Strongarm | Flurry | Quick Release + Juggler | Juggler's quick throw works for 2.5 s after the last. |
  | Strongarm | Safe Hands | Catcher's Mitt + Soft Hands | Catch from 20% further; a fragile parcel you catch is mended. |

- **Hybrid sets** (a generalist with 2+ Stamps of each subclass):
  - Ronja's **Village Post:** the chain waits 2 s longer, and post slots reach 1 m further.
  - Wilma's **Whole Pack:** pets trot 15% faster, and pets at heel do their jobs 25% better.
  - Bruno's **Removal Man:** the barge charge builds 25% faster, and a tall stack sways 25% less.
- **Fix: Second Wind never worked.**
  - The chain broke on the tick its time ran out, before Second Wind could save it.
  - Now, while a save is left, the chain holds on for the 4 s.
  - The chain meter stays up during those 4 s, marked "second wind!".
- **Art:** 8 combo glyphs.
- **Tests:** `tests/m23d-combos.test.ts` (8). No save or protocol change.

## 2026-12-11 — M23c, PR 5: bot read-out and Dispatcher tuning
- **Bot read-out:** the paced bot, typical play, 36 rounds a cell, showing the share of rounds won. Each subclass is compared with the generalist (`BAL_SUBCLASS=none`).

  | Courier | Subclass | A0 | A5 |
  |---|---|---|---|
  | Wilma | generalist | 42% | 19% |
  | Wilma | Dispatcher, as built | 53% | 56% |
  | Wilma | **Dispatcher, tuned** | **56%** | **42%** |
  | Wilma | Shepherd | 25% | 25% |
  | Bruno | generalist | 58% | 8% |
  | Bruno | Tower | 47% | 14% |
  | Bruno | Bulldozer | 56% | 8% |

- **Dispatcher tuning:** this was the only clear outlier.
  - Rank I no longer makes pets on errands 15% faster.
  - Her cost adds: mail her pets deliver tips 25% less.
  - Of the four variants tried, this one is closest to the generalist. Dropping the extra pet changed nothing (53% / 56%); dropping only the speed gave 56% / 44%; pets 15% slower gave 61% / 44%.
  - She is still ahead at A5. The bot dispatches perfectly and never pays the board's pause, so a person will get less from it. Worth a play-test.
- **Limits of the bot's numbers:**
  - The bot teleports, so it never sways (Tower), never charges or rams (Bulldozer), and never changes formation mid-route (Shepherd).
  - Those three numbers show the passive parts only. Each is within noise of its generalist (36 rounds is about ±8 points).

## 2026-12-11 — M23c Bruno, PR 4: Bulldozer's Ram
- **The Ram, Bulldozer's verb:**
  - The barge charge builds as before: walk straight for 1.5 s, or 1 s with Battering Ram.
  - **At full charge, Send rams:** a 6 m burst straight ahead in half a second.
    - He goes through walkers and crowds.
    - He breaks crates, stalls and barriers on the way, as a full-charge barge does.
    - The charge empties.
  - Without full charge, Send does nothing.
  - The Ram gets a puff of dust and a camera punch. The HUD prompt says "Ram!" when it is ready, and the touch Send button gets a ram icon.
- **Ranks and restriction:**
  - **Rank I:** the Ram, and walk 5% faster.
  - **Rank II:** at full charge, nothing slips (as before).
  - **Rank III (new mastery):** a Ram that ends within 2.5 m of the recipient's door delivers the parcel in his hands, heavy and two-person parcels too, with +1 star.
  - **Restriction: a stack of 1.** He carries one parcel on top of the one in his hands. A hit at full charge still knocks it off.
- **New Bulldozer Stamps:**
  - **Steamroller** (common): the Ram reaches 9 m.
  - **Road Works** (uncommon): whatever a Ram breaks leaves a speed strip. For 30 s, anyone within 2 m of it walks 20% faster.
  - **Juggernaut** (rare): the Ram goes through garden fences and hedges too. A barge never does.
- Fences and hedges are now breakable props, so the renderer can hide them when broken.
- **Protocol 26:**
  - The Ram's flag, in bit 3 of the verbs byte.
  - The speed strips, sent after the broken props.
- **Tests:** 6 more in `tests/m23-bruno.test.ts`.

## 2026-12-11 — M23c Bruno, PR 3: Tower's Balance
- **Balance, Tower's verb:**
  - A stack of 4 or more now sways **to a side**. A turn throws it to the outside, and a landing to a random side.
  - **Steadying:** turn into the lean to catch it, or ease off (a gentle walk, or standing) and it settles 3× faster. Turning away throws it further, and at full sway the top parcel slides off, as before.
  - **Send braces:** Bruno stops dead for 0.5 s and the sway drops to nothing. It has a 4 s cooldown.
  - **A steady stack** (the needle in the green, under a third of full sway) tips **+5% for each parcel left on it**. Forklift stacks on top.
  - **The balance meter** floats over the stack: a needle that leans with it, green in the middle and red at the ends, blue while braced.
  - The HUD says which way it leans and what Send does. The touch Send button gets a brace icon.
- **Ranks and restriction:**
  - **Rank I:** Balance, and 2 more parcels on the stack (the generalist's courier set gave 1).
  - **Rank II:** **Dumbwaiter for the whole stack**: walking past the recipient of *any* parcel on it hands it over.
  - **Rank III (new mastery):** a delivery off a steady stack of 6 or more (counting the parcel in his hands) gets +1 star.
  - **Restriction: no barge and no heave.** The old capstone, "your stack never sways", is gone; it would switch the verb off.
- **New Tower Stamps:**
  - **Low Centre** (common): landings sway the stack half as much. *Changed from the plan: the sim has no slope sway, so it is the landing (steps, kerbs, jumps) that it halves.*
  - **Crate Stacker** (uncommon): heavy and large parcels count twice for a steady stack's tip. *Changed from the plan: heavy parcels already go on the stack.*
  - **Leaning Tower** (rare): steady the stack from red back to green and the next delivery gives +1 Warmth.
- Protocol 25: the sway is signed (one byte, to 1/127), and the brace is a bit in the verbs byte.
- Tests: `tests/m23-bruno.test.ts` (13).

## 2026-12-11 — M23c Wilma, PR 2: Dispatcher's Dispatch board
- **The Dispatch board, Dispatcher's verb:**
  - **Hold Send (0.3 s)** to open it; a tap still sends the pet carrying a parcel, as before.
  - The map becomes the board: every **waiting sender** pinned with how many parcels wait, nearest first in a list beside it.
    - A pin is grey when no idle pet can take that sender's mail.
    - The pets out show as 🐾 with a dotted line to where they are going.
  - **Pick a sender** (click or tap the pin, or the list with pad, mouse or touch): the next idle pet runs there, takes one of their parcels, carries it to its recipient and runs home. Each pet holds one job.
  - Send or Back closes it.
  - Solo, the day waits while the board is open; in co-op she is on a break (her chain waits, the others play on).
  - The HUD prompt lists each pet's job ("Biscuit → Aino"), and a toast shows each dispatch. The touch Send button gets a board icon; a long press opens the board.
- **Ranks and restriction:**
  - **Rank I:** the board, 1 more pet, and pets on errands 15% faster.
  - **Rank II:** a 3-star errand runs home at double speed (as before).
  - **Rank III, Busy Kennel (new mastery):** while 3 or more of her pets are out, her own deliveries get +1 star.
  - **Restriction: no pet jobs at heel.** This replaces "her own hand-overs tip 25% less".
- **New Dispatcher Stamps:**
  - **Kennel Club** (common): while 2 or more pets are out, they trot 20% faster. *Changed from the plan: pets never slowed in crowds, so "walk through crowds" did nothing.*
  - **Night Shift** (uncommon): sunset waits up to 10 s while one of her pets is out. *Changed from the plan: the day ends at sunset, so there was no time for errands to "finish".*
  - **Head Office** (rare): every 5 errands finished today heal 1 Goodwill.
- Courier Dogs counts pets out on a pickup too.
- Protocol 24:
  - The board's flag (the last free player flag bit).
  - Each pet: out or not, and who it is going to (guests can now see pets' errands).
- The paced bot dispatches every idle pet to the nearest sender it can serve. Tests: 11 more in `tests/m23-wilma.test.ts`.

## 2026-12-11 — M23c Wilma, PR 1: Shepherd's Formation
- **Formation, Shepherd's verb, on Send:**
  - A tap cycles **Line → Fan → Ring**; holding Send for 0.3 s picks the next lead, who moves to the front of the formation.
  - **Line:** single file behind her, lead first. The herd is 25% quicker, climbs steps up to 1.5 m, and a pet more than 6 m behind hops straight back.
  - **Fan:** the lead behind her, the others spread out to 3 m on each side (Wide Berth: 4 m). It sweeps both pavements.
  - **Ring:** a 1.5 m circle with the lead ahead. Walkers and crowds don't slow her, and hot or cold parcels on the pets drift 40% slower.
  - The HUD prompt shows the formation and what Send does next; a switch shows a toast; the touch Send button gets a herd icon.
- **Ranks and restriction:**
  - **Rank I:** Formation, and every pet at heel hands over what it carries within 1.5 m of its recipient. Plus +1 Warmth on mail from a pet's back (as before).
  - **Rank II:** +1 s of chain per pet at heel (as before).
  - **Rank III (new mastery):** pet jobs ×2 at heel; in co-op the herd's jobs also work for teammates within 5 m.
  - **Restriction:** no Send and **no Fetch!** (her pets don't catch her throws; the pelican still catches by nature).
  - **Toss to the Lead**, for a Shepherd, now adds +1 Warmth when the lead hands over (every pet hands over anyway).
- **New Shepherd Stamps:**
  - **Wide Berth** (common, needs Formation): Fan spreads to 4 m.
  - **Lost Lamb** (uncommon): mail on a pet's back is never late. *Changed from the plan: "a pet picks up parcels within 3 m" was Herding again.*
  - **Pied Piper** (rare, needs the herd's hand-overs): a hand-over from a pet gets +1 Warmth for each townsperson within 5 m of her (up to 3). *Simplified from the plan's followers.*
- **Fixes:**
  - The goat's job can no longer push drift below zero once jobs stack (rank III × lead × Flock).
  - The prompts no longer offer "send your pet" to a courier whose Send is off.
- Protocol 23: a player byte for the formation (2 bits; the rest is kept for Bruno's verbs).
- The paced bot sets Fan as a Shepherd. Tests: `tests/m23-wilma.test.ts`. In `m22-throws`, the lead is now picked by holding Send.

## 2026-12-11 — M23b Ronja, slice 3: bot read-out; pets stay on the ground
- **Sorting Office needs the Route** (Postbag only). Any Ronja could take it, and its auto-pickup of a sender's whole pile cost the generalist and Rush flow. Ronja's win rate on the typical bot (36 rounds a cell, A0 / A5): 53% / 33% before, 67% / 33% after (PR 1 was 69% / 47%). Generalist, Rush and Postbag are within noise of each other. Details in `docs/plans/M23b-ronja.md` §9.
- **Fix: pets no longer float.** A pet at heel took its height from Wilma's feet, so the herd rose whenever she jumped, glided or stood on a roof (most visible for a Shepherd, whose pets never leave her). Pets now stand on what is under their own paws: a step up to 0.6 m, else the ground. `tests/pets-ground.test.ts`.

## 2026-12-11 — Custom music
- Seven custom tracks from the project owner replace the M16 music: town day, afternoon (`busy`), golden hour, festival, shop, Fog Point and night. Each is about 2 minutes, converted from MP3 to Ogg Vorbis (q4, 44.1 kHz stereo) with its metadata stripped.
- The title screen and snow days keep their M16 tracks.
- Golden hour's track is now 2 minutes long (it was a 30 s loop).
- `CREDITS.md` updated.

## 2026-12-11 — Kai: Sharpshooter's rank III is now In the Zone
- **In the Zone** replaces Ricochet: after a Perfect Long shot, Kai's next throw is a Perfect however he lets it go (full power, +1 star as Air Mail), with no time limit. The charge meter glows gold until he uses it.
  - Only a Perfect he earned (released while the Aim meter is gold) arms it, so an In the Zone throw doesn't chain into the next one.
  - Why: Ricochet sent on "the next parcel he carries", but a Sharpshooter holds one parcel and has no satchel without the Satchel Strap, so it almost never fired.
- Protocol 22: a player flag bit for In the Zone.

## 2026-12-11 — M23b Ronja, PR 2: Postbag and the Route
- **Postbag (Route Carrier):**
  - **Rank I, the Route:** Send marks what she carries (hands, then satchel; up to 4) as a Route, nearest recipient next from where she stands.
    - Numbers show on the map (pins joined by a dotted line), in the delivery list and on the recipients' name tags.
    - In order: +1 Warmth each, and the last gets **+2 stars**.
    - Out of order: the Route breaks and its numbers clear, with no other penalty. Send again marks a new one (giving up the old).
    - It comes with 2 more satchel places (replacing the old +1), and the old capstone (a street run of 4 heals 1 Goodwill).
  - **Restriction: no chain.** No links, no chain stars, no ×2.0. This replaces "2% slower per satchel parcel".
    - Stamps that need a chain are marked `chain` and are dormant for a Postbag and never offered to her: Express Bag, plus the shared and borrowed chain Stamps (Brass Bell, Chain Letter, Overtime, Sheepdog Trials, Courier Dogs, Never Land, Pacer).
    - **Express Bag** moves from Postbag to Rush, since it is a chain Stamp.
  - **Rank II:** post slots from 6 m, and a second letter in her satchel goes in with the first if its letterbox is in reach and its recipient is home.
  - **Rank III:** Routes of up to 6; a finished Route of 6 doubles the tips of her next Route.
  - **New Stamps:** *Postcode* (c, a Route in one district gets +1 star more at the end), *Sorting Office* (u, taking a parcel from a sender takes the rest of their waiting mail into the satchel), *Rain or Shine* (r, with a Route open, no wind and no slipping).
- **Protocol 21:** a parcel's Route stop and owner.
- **Balance bot:** Rush stamps what is in hand Express, Postbag marks a Route and follows it; `BAL_SUBCLASS=a|b|none` picks the subclass.
- **Tests:** `m23-ronja.test.ts` now has 18 tests.

## 2026-12-11 — M23b Ronja, PR 1: Rush and the Express ticket
- **Rush (Express Courier):**
  - **Rank I, the Express ticket:** Send (X / LB) stamps the parcel in her hands, or else the first in her satchel, Express.
    - It keeps half the time it had left, or is due in 40 s if it had no due time. A parcel already late can't be stamped.
    - On time it gets **+1 star and adds 2 links** (a chain that wasn't running starts at 1). Late, the ticket is spent and the usual late rule applies.
    - One ticket at a time: Send on another parcel moves it, and the first goes back to its own due time.
    - It comes with the old bonus (one more pouch slot) and the old capstone (on-time due mail adds 2 s to the chain).
  - **Restriction:** no street runs, and the satchel holds 1 (the pouch still marks due mail in it). This replaces "a late delivery adds no link".
  - **Rank II:** an on-time Express delivery keeps the chain open twice as long. Every delivery already refills the chain timer, so "refills to full" from the plan became this.
  - **Rank III:** at chain ×2.0, every delivery that isn't late counts as Express.
  - **New Stamps:** *Stopwatch* (c, +1 Warmth for due mail beaten by 30 s), *Make Way* (u, walkers don't block her while she carries an Express parcel), *Photo Finish* (r, +2 stars for an Express delivery in its last 5 s).
- **HUD:** a red Express countdown in the prompt and the delivery list, a "Send: Express …" line, a toast, and a stamp icon on the touch Send button. The parcel gets a red band.
- **Generalist set:** Ronja keeps her courier set Postmistress as her generalist set (no separate hybrid set).
- **Protocol 20:** a parcel's Express time.
- **Tests:** new `m23-ronja.test.ts` (9 tests).

## 2026-12-11 — M23a Subclasses, PR 3: Siri's Sky Courier and Sprinter
- **Sky Courier (Soar):**
  - **Rank I:**
    - **Soar:** over a building, her glide loses no height.
    - Glide 15% faster and +1 air jump.
    - **Dive** is built in (Sled in the air). Letting go of a dive **pulls out with a burst**: 1.5× glide speed for 1 s.
  - **Restriction:** walk 20% slower, and hard landings knock what she carries (25% damage).
  - **Rank II:** any delivery in the air gives back the dash and double jump (as before).
  - **Rank III:** the chain holds while she is in the air, and a delivery in the air adds 2 s to it.
  - **Generalist hybrid set "Freerunner" (2+2):** momentum tops out 20% faster, and +1 air jump.
- **Sprinter (Flow):**
  - **Rank I, the power slide:** Sled at full momentum slides for 1 s.
    - It passes through walkers and hands over to a recipient within 1.8 m.
    - It keeps her momentum, then waits 1.5 s before the next slide.
    - It comes with the old bonus: momentum fills in 2 s and tops out 10% faster.
  - **Restriction:** no glide and no double jump. This replaces "glide 30% slower".
  - **Rank II:** every jump at full momentum is a Long Jump.
  - **Rank III:** at full momentum her chain holds, and hot and cold parcels don't drift.
- **Protocol 19:** the pull-out burst and the slide timers, for guest prediction.
- **Tests:** new `m23-siri.test.ts` (8 tests).

## 2026-12-11 — M23a Subclasses, PR 2: Kai's Sharpshooter and Strongarm
- **Sharpshooter (Aim):**
  - **Rank I:**
    - Hold Throw standing still for 0.3 s to aim. The meter then pulses, rising and falling every 0.8 s.
    - Letting go in the top 10% is a **Perfect**: full power, and +1 star if it lands as Air Mail.
    - A Long shot from 8 m.
  - **Restriction:** no throws while running on the ground (over 1 m/s). Standing, or in the air (Trick Shot), is fine. This replaces the old "no Air Mail from under 4 m".
  - **Rank II:** every Long shot adds an extra chain link (as before).
  - **Rank III, In the Zone** (replaced Ricochet on 2026-12-11; see the top entry): after a Perfect Long shot, his next throw is a Perfect, with no time limit.
  - **Generalist hybrid set "Utility Player" (2+2):** a Long shot from 9 m, and throws charge 15% faster.
- **Strongarm (Juggle):**
  - **Rank I:**
    - He **juggles 3 parcels**. With full hands, a pickup or a catch goes into the juggle before the satchel.
    - **Throw picks the parcel by itself:** of those whose recipient stands within 6 m and in front of him (a 120° cone), the one nearest where he faces.
    - The pick is lobbed into the recipient's arms with no charging, and the next parcel comes to hand.
    - The prompt names the parcel and the recipient.
    - Charge +25%, and heavy parcels don't slow him.
  - **Restriction:** throws reach 6 m at most, so there are no Long shots.
  - **Rank II, the streak:** each Air Mail within 2 s of the last tips 10% more (up to +50%), and every 3rd in a streak gets +1 star.
  - **Rank III:** Heave-Ho for all, and a 5-throw streak heals 1 Goodwill (once a day).
  - **New Stamps:**
    - No-look Pass (c): the automatic pick also looks behind him.
    - Hot Hands (u): a catch keeps the streak going.
    - Quarterback (r): a teammate who catches his throw gets +1 star when they hand it over.
- **Render and HUD:**
  - Juggled parcels circle above Kai's hands.
  - The throw meter turns blue while aiming and gold at a Perfect.
  - The prompt explains Aim, or "stop to throw" while running.
- **Protocol 18:** Kai's aiming flag and his streak. Bruno's stack and Kai's juggle are now sent to guests (before, guests saw a stack as the satchel).
- **Tests:**
  - New `m23-kai.test.ts` (10 tests).
  - The Sharpshooter and Strongarm style tests are updated.
  - The e2e gallery has 163 Stamps.

## 2026-12-11 — M23a Subclasses, PR 1: the subclass system
- **Generalist or subclass:**
  - Each courier's two M22 styles are now subclasses. Their parts no longer turn on by themselves at 3 Stamps.
  - Every courier starts each round as a **generalist**:
    - every Stamp works;
    - the courier set applies (Postmistress, Golden Arm and the rest).
- **Converting:**
  - With 3 Stamps of a subclass, the game **offers to convert**. The card lists:
    - the ranks (I at 3 Stamps, II at 5, III at 7, where a subclass has one);
    - what you lose (the old style cost);
    - which of your Stamps go dormant.
  - *Not now* pays nothing. The offer comes back with the next Stamp of that subclass, and at the start of each day.
  - The shop has the same choice, in a new panel above the Stamp book.
- **Converted:**
  - The other subclass's Stamps are **dormant**: greyed out and struck through, and they give nothing.
  - The ranks replace the courier set.
  - Conversion is stored as a subclass badge in the Stamp book. Saves and online play carry it, so no save migration is needed.
- **Back to generalist:** removing, selling or trading Stamps until fewer than 3 of the subclass remain. The shop's Remove button warns first.
- **Pausing (rounds):**
  - In solo, the day waits while a Stamp pick or a subclass offer is open, and the courier stands still. This is the same pause as dialogues.
  - In co-op the day runs on, but the chooser stands still and their chain and the drift of what they carry wait.
- **Protocol 17.**
- **Fixed:** a guest's skipped Stamp offer now leaves their screen.
- **Tests:** new `m23-subclass.test.ts` (8 tests). M22's style tests now convert first. The e2e gallery has 160 Stamps (10 subclass badges).

## 2026-12-10 — M22 Courier play styles, PR 6: play-test changes for Siri and Wilma
- **Sprinter (Siri) is faster and has more Stamps:**
  - Running Start's momentum now goes to +40%, not +20%.
  - The Sprinter bonus also adds +10% at full momentum.
  - Second Gear goes to +80%, not +35%.
  - New Stamps:
    - Spikes (c): run 10% faster.
    - Cornering (c): a hard turn keeps 3/4 of your momentum.
    - Steady Pace (c): a stop keeps half.
    - Flying Start (u): a gale dash on the ground fills your momentum.
    - Hot Streak (u): deliveries at full momentum tip +40%.
    - Pacer (r): the chain doesn't run down at full momentum.
- **Shepherd (Wilma) plays differently from the start:**
  - Toss to the Lead is now the common dawn starter.
  - Flock now makes pets at heel do their jobs 50% better.
  - Send with Send off names the new lead pet.
- **Styles are no longer a surprise:**
  - Style-tagged Stamp cards (picks and shop) show the count, e.g. *Shepherd 2/3*.
  - The card that turns a style on shows its bonus and cost.
  - A toast says when a style or its capstone turns on.
- **Balance bot:** it can lean into a style (`BAL_STYLE=a|b`, or the style it has most of). The full balance pass is skipped this time: the user is play-testing instead.
- **Tests:** four new Siri tests (Cornering, Steady Pace, Flying Start, Pacer and Hot Streak). The e2e gallery now has 150 Stamps.

## 2026-12-10 — M22 Courier play styles, PR 5: Siri's new Stamps
- **Sky Courier:**
  - Thermals (c): gliding over a rooftop lifts you.
  - Second Dash (u): two gale dashes per jump.
  - Dive (u): hold Sled in the air to dive; a drop-off in a dive tips +50%.
  - Dive Bomb (u): a drop throw from 6 m up gets +1 star.
  - Keystone, Never Land (r): the chain stops while you are in the air.
- **Sprinter:**
  - Momentum: run on without a stop or a hard turn, and a meter fills over 3 s.
  - Running Start (c, the new starter): momentum gives up to +20% speed, and at full momentum a drop-off reaches 4 m and tips +25%.
  - Hurdler (c): only a stop or a hard turn empties momentum.
  - Long Jump (u): a jump at full momentum goes 50% further.
  - Slide-by (u): at full momentum, hand over just by running past.
  - Keystone, Second Gear (r): momentum goes past full to +35%; a running drop at that speed gets +1 star. It is locked until a win with Siri.
  - Bonus: momentum fills in 2 s. Capstone: hot and cold parcels don't drift at full momentum.
- **Protocol 16:** momentum, Long Jump, dive and the dash count.
- **Tests:** new `m22-siri.test.ts` (seven tests, with movement on a stub body), plus protocol. The e2e gallery now has 144 Stamps.
- **Balance check** (typical bot, 12 rounds a cell, A0 / A5):
  - Siri 17% / 0%, against 25% / 0% before this PR. That is one round's difference.
  - The bot uses none of her new moves.
  - She stays the weakest courier with Kai; PR 6 re-baselines both.

## 2026-12-10 — M22 Courier play styles, PR 4b: Wilma's new Stamps
- **Pet jobs** (Wilma's signature): each pet at heel helps; the lead pet twice as much.
  - Corgi: hand-over reach. Goat: parcels cool slower. Pelican: a longer chain. Cat: later due times. Seal: she can carry heavy parcels.
- **Dispatcher:**
  - Long Leash (c): pets catch thrown parcels from 50% further.
  - Recall Whistle (c): pets run home 50% faster.
  - Relay (u): a pet on its way home picks up a waiting parcel near its path.
  - Keystone, Courier Dogs (r): the chain doesn't run down while a pet is on an errand.
  - Capstone: a 3★ errand sends the pet home at double speed.
- **Shepherd:**
  - Send picks the lead pet (a star over it).
  - Toss to the Lead (u): the lead pet hands over what it carries as it passes the recipient.
  - Flock (c): walk 10% faster.
  - Bellwether (u): heavy parcels don't slow her.
  - Keystone, Shepherd's Crook (r): every pet works as well as the lead. It is locked until a win with Wilma.
  - The bonus is now +1 Warmth for parcels carried to the door on a pet's back; the capstone is +1 s of chain per pet at heel.
- **Protocol 15:** the lead pet's slot.
- **Tests:** six new tests in `m22-throws.test.ts`, plus a protocol round-trip. The e2e gallery now has 134 Stamps.
- **Balance check** (typical bot, 12 rounds a cell, A0 / A5): Wilma 50% / 42%, against 58% / 33% just before this PR. That is within one round either way, so no change.

## 2026-12-10 — M22 Courier play styles, PR 4a: Kai's new Stamps
- **Sharpshooter:**
  - Steady Aim (c): +10% range for a full charge thrown standing still.
  - Bank Shot (u): the first wall a throw hits bounces it back; a banked Air Mail tips +50%.
  - Keystone, Crow's Nest (r): Air Mail from 3 m or more above its recipient gets +1 star and +1 Warmth.
- **Strongarm:**
  - Shot Put (c): heavy throws go 60% further and charge at the normal speed.
  - Juggler (u): a throw within 1.5 s of the last needs no charging.
  - Rapid Fire (u): each Air Mail within 4 s of the last tips 10% more, up to +50%.
  - Keystone, Heave-Ho (r): Kai carries two-person parcels alone and throws them a short way; heavy and two-person Air Mail gives +2 Warmth. It is locked until a win with Kai.
- Two-person parcels a partner is also holding can't be thrown.
- **Tests:** five new tests in `m22-throws.test.ts`. The e2e gallery now has 126 Stamps.
- **Balance check** (typical bot, 12 rounds a cell, A0 / A5):
  - Kai 17% / 0%, against 25% / 17% just before this PR.
  - Kai was already the bot's weakest courier, by far.
  - With 7 Strongarm Stamps the bot now often reaches 3 of them, which turns on the −30% range cost.
  - Flagged for PR 6, where the bot learns to prefer one style and all five couriers are re-baselined.

## 2026-12-10 — M22 Courier play styles, PR 3c: Bruno breaks through
- **Breakables:** at full barge charge, Bruno breaks through:
  - the town's crate stacks and plaza stalls;
  - the Market day's stalls;
  - the Bridge Works barriers, which close the east bridge to everyone else.

  Splinters fly and the camera punches in. What he breaks stands again after 20 s. They are existing obstacles, so no other courier has a new detour.
- **New Stamp, Clear the Way** (u, Bulldozer): what you break stays down all day. The e2e gallery now has 119 Stamps.
- **Wrecking Ball** also gives +2 Warmth to the first delivery within 10 s of a break.
- **Bulldozer's cost** applies to breaks too: each one knocks the top parcel loose.
- **Protocol 14:**
  - Snapshots carry what is broken, plus each courier's sway and charge, so guests now see the "Steady!" and Charge HUD and the stack's lean.
  - **Fix:** they also carry Ronja's pouch flag, which PR 3a had left out of the binary encoding.
  - Guest prediction switches broken colliders off too.
- **Tests:** two new tests in `m22-throws.test.ts` (bridge barrier, Clear the Way, Wrecking Ball Warmth) and one in `net-protocol.test.ts`.

## 2026-12-10 — M22 Courier play styles, PR 3b: Bruno's Tower and the barge
- **Sway** (Tower's mechanic and cost):
  - With 4 or more parcels on Bruno's stack, sharp turns and hard landings make it sway, more for each parcel above 4.
  - At full sway the top parcel slides off in front of him (Steady saves it from damage).
  - The stack's lean follows the sway, and the HUD shows "Steady!" when it's close.
- **Barge** (Bruno's signature, Bulldozer's mechanic): walking fast and straight for 1.5 s fills a charge (HUD bar). At full charge, walkers and townsfolk no longer block or push him. A turn or a stop resets it.
- **New Stamps:**
  - Tower:
    - Top Off (c): the throw sends the top of the stack. It is delivered by the letterbox when it lands near a home recipient.
    - Balancing Act (c): half sway.
    - Dumbwaiter (u): walk within 1.8 m of the top parcel's recipient to hand it over, no pause.
    - Keystone, Skyscraper (r): stack +6, and +1 Warmth for a delivery from a stack over 4.
  - Bulldozer:
    - Battering Ram (c): the charge builds in 1 s.
    - Over the Top (u): heaves and throws reach 6 m.
    - Keystone, Wrecking Ball (r): a heavy or two-person parcel delivered at full charge gets +1 star. It is locked until a win with Bruno.
- **Style parts now real:**
  - Tower: capstone, no sway.
  - Bulldozer: cost, stack −1 and a hit at full charge knocks the top parcel loose; capstone, full charge means no slips.
- **Still to come (PR 3c):** breakable shortcuts, Clear the Way, and Wrecking Ball's shortcut Warmth.
- **Known gap:** guests don't see sway, the charge or the lean yet. Player snapshots don't carry them.
- **Balance check** (typical bot, 12 rounds a cell): Bruno 83% / 58% at A0 / A5, against 92% / 58% before. The new Stamps aren't measured yet; PR 6 re-baselines all five.
- **Tests:** four new tests in `m22-throws.test.ts` (charge, knock, sway, Top Off and Dumbwaiter). The e2e gallery now has 118 Stamps.

## 2026-12-10 — M22 Courier play styles, PR 3a: Ronja's Rush and Postbag
- **Slice 3 is split in two:** 3a is Ronja; 3b is Bruno (sway, barge, breakable shortcuts).
- **Priority pouch** (Ronja's signature, Rush's mechanic):
  - A due parcel stowed in the satchel goes in the pouch. There it never drifts, and it gets 15 s more on its due time.
  - She starts with one pouch slot; Rush's bonus adds a second.
- **Street runs** (Ronja's signature, Postbag's mechanic): deliveries in one district within 10 s of each other form a run. Each one after the first gives +1 Warmth. The HUD shows "Run ×N" while it's open.
- **New Stamps:**
  - Hand-off (c): +1 star within 3 s of pick-up.
  - Second Wind (u): once a day, a chain that has just run out holds 4 s more.
  - Rush Slot (u): letterbox mail is always on time.
  - Letterbox Spree (u): post slots reach 6 m.
  - Keystone, First Class Rush (r): seals ride in the pouch, and a seal from it gets +1 star.
  - Keystone, The Round (r): with a full satchel, runs give +2 Warmth more. It is locked until a win with Ronja.
- **Style parts now real:**
  - Rush: bonus +1 pouch; capstone +2 s of chain per on-time due delivery.
  - Postbag: capstone, a run of 4+ heals 1 Goodwill at day's end.
- **Protocol 13:** the pouch flag travels in snapshots.
- **Balance bot:**
  - A Stamp not yet in the value table now counts as average (the median), not `rarity × 0.5`.
  - The old fallback ranked every new Stamp above all measured ones, so the bot bought weak new Stamps over proven ones. In a balance run, that alone dropped Ronja to 17% / 0%.
- **Balance check** (typical bot, 12 rounds a cell, A0 / A5, with the fixed ranking):
  - Ronja 83% / 67%.
  - Bruno 92% / 58%. Bruno is unchanged in this PR, yet his figure was 50% / 42% before, so the old fallback held every courier back.
  - All five couriers get a fresh baseline in PR 6.
- **Tests:** four new tests in `m22-throws.test.ts` (pouch, runs, Stamps, Rush thresholds). The e2e gallery now has 111 Stamps.

## 2026-12-10 — M22 Courier play styles, PR 2: the style system
- **Two styles per courier**, from the Stamps you collect:
  - Ronja: Rush and Postbag.
  - Kai: Sharpshooter and Strongarm.
  - Wilma: Dispatcher and Shepherd.
  - Bruno: Tower and Bulldozer.
  - Siri: Sky Courier and Sprinter.
  Every courier Stamp is tagged with one (`style` in `stamps.json`); the styles themselves are in `stamps.json` `styles`.
- **3 Stamps of a style** turn on its bonus *and* its cost. **5** add its capstone. Costs now in play:
  - Rush: late mail adds no chain link.
  - Postbag: −2% walk per satchel parcel.
  - Sharpshooter: throws from under 4 m aren't Air Mail.
  - Strongarm: throw range −30%.
  - Dispatcher: your own hand-overs tip −25%.
  - Shepherd: Send is off.
  - Bulldozer: stack −1.
  - Sky Courier: hard landings knock any parcel (25%).
  - Sprinter: glide −30%.
- **Bonuses and capstones now in play:**
  - Sharpshooter: a Long shot from 8 m; at 5, a Long shot adds two links.
  - Strongarm: charge +25%; at 5, heavy parcels don't slow you.
  - Sky Courier: glide +15%; at 5, any delivery in the air gives back the dash and double jump.
  - Postbag: satchel +1. Tower: stack +1.
  - The rest are interim until their mechanics arrive in PRs 3–5 (see the plan's "As built").
- **Dawn pick:** both style starters plus one general common. The general common is still drawn from the same seeded stream.
- **UI:**
  - Stamp cards (dawn pick, offers, shop) show a coloured style tag.
  - The Stamp bar shows active styles (★ at the capstone), with their bonus and cost on hover.
  - The Album's couriers tab lists each courier's styles.
- **Tests:**
  - New `tests/m22-styles.test.ts`: data, thresholds, both costs, Postbag weight, the dawn pick.
  - Two sim tests in `m22-throws.test.ts`: a Sharpshooter's close throw, and Shepherd's Send.
  - The e2e dawn pick checks the style tags.

## 2026-12-10 — M22 Courier play styles, PR 1: foundation fixes and everyone's throw
- **Plan:** `docs/plans/M22-courier-styles.md` (revision 2), agreed with the recommended answers.
- **Wilma:** a pet that delivers on an errand now **runs back** to her (`errand` = `RETURNING`). It never teleports, and it takes nothing new until it is within 3 m of her. Errands now cost the pet's round trip.
- **Kai:** heavy one-person parcels can be thrown a short way (about 4–5 m, half-speed charge). Air Mail works with them, but never as a Long shot. Two-person parcels still can't be thrown.
- **Siri:** a drop-off in the air gives back the gale dash and the double jump.
- **Every courier's own throw** (on their signature cards):
  - **Ronja, post slot:** small mail (not alive) thrown into its recipient's **letterbox** from up to 4 m is delivered, if they are home. Each townsperson now has a red letterbox beside their home spot. New flourish: "Through the letterbox!"
  - **Wilma, Fetch!:** any of her pets catches a parcel she throws to it, and sets off on the errand at once.
  - **Bruno, heave:** he can throw heavy parcels within his 3 m cap, and what he throws lands unharmed.
  - **Siri, drop throw:** from the air, a throw at a recipient below goes straight down. If it lands within 1.5 m of their feet, it is a drop-off.
- The carry prompt names each courier's throw, and the aim arc shows for all of them.
- **Balance bot:** it uses Ronja's post slot and Kai's shorter heavy throws. New `tests/balance/couriers.bal.ts` gives a quick win rate per courier.
- **Balance check** (typical bot, 12 rounds a cell, A0 / A5; before is M21 with favours):
  - Wilma 42% / 17% (was 58% / 42%): the nerf worked.
  - Ronja 75% / 33% (was 75% / 42%).
  - Bruno 50% / 42% (unchanged).
  - Kai 8% / 8% (unchanged).
  - Siri 8% / 0% (unchanged).
  Kai and Siri are still far behind. Their styles (PRs 4 and 5) are where they get stronger; the bot doesn't yet use the drop throw.
- **Tests:**
  - New `tests/m22-throws.test.ts` (10 tests).
  - The M18 errand test now expects the pet to run back.
  - New e2e "M22: every courier's throw": Ronja's post slot in the game (screenshots 180–181).

## 2026-12-10 — M21 Album and favours, PR 5: balance check and docs (M21 done)
- **Balance:**
  - The paced bot can take the day's favour (talk, carry, visit, go back), paying walking time for all of it.
  - The round bot takes Hilda's letter. `BAL_FAVOURS=0` turns both off.
  - New `tests/balance/favours.bal.ts` compares rounds with and without favours. Over 120 rounds each, wins went from 29.2% to 33.3% (+4.1 points; the plan allowed about 5). Results: `docs/balance/favours.txt`.
- **Plan:** `docs/plans/M21-album-and-favours.md` is marked done. It has a new section 7 on where the build differs: parcels grouped by size; no LB/RB tab keys; Warmth instead of Goodwill; Errand Runner reworked; a straight-line budget; no tint for favour parcels in the delivery list yet.
- **Fix (in #45):** the Stamp gallery e2e test now counts 105 Stamps.

## 2026-12-10 — M21 Album and favours, PR 4: favours on screen
- **Briefing:** a line names the story chapter due today, or says Hilda's letter promises a favour (`#brief-story`, `#brief-favour`).
- **In the day:** a "!" hangs over the day's favour giver until the favour is taken. The usual "?" marks and spots to visit lead the way, the same as on free days. The prompt says the person "has a favour for you".
- **Toasts:** "New favour" when taken, "Favour done: +X Warmth" when finished. The quest log (Tab) is open on round days with a favour, and a finished favour shows its Warmth.
- **Results:** a "Favours" row, kept in the run's day history.
- **Tests:** e2e "M21: favours" takes Hilda's letter, sees the briefing line and the "!", then takes Aino's glasses to her. Screenshots 170–173.

## 2026-12-10 — M21 Album and favours, PR 3: favours on round days
- **Favours** (`src/sim/favours.ts`):
  - When: on days 2–4, half the days bring one favour, planned from the day seed in `planDay` (`plan.favour`). Day 1 and the Festival have none.
  - Which: only town favours whose walk fits a short day, at most 150 m in straight lines (about a minute). Fog Point favours are too far. Everyone involved must be in town, and the weather must suit.
  - Who offers: only that day's giver, once. The quest machinery of M14 runs it: chats, quest parcels, spots to visit, back to the giver.
  - Pay: 8 Warmth toward the day's target, and 40% of the old quest's coins (`dayOutcome` counts both).
- **Stamps:** *Good Neighbour* (common, +15 coins per favour) and *Errand Runner* (common, +4 Warmth per favour, and favours come 25% more often). Each has its own glyph.
- **Hilda's letter:** a new between-day event. Taking it makes tomorrow's favour certain, and it pays half as much again.
- **Stories:** each round won (any courier) makes the next story chapter due, Hilda's first and then Torsti's. A new round tells it as a sure favour on day 2 or 3 (`storyDue`, `setStory`). A chapter whose people aren't in town that day waits for a later round.
- **Album:** finished favours and chapters are recorded in `album.favours`, and a chapter's letter is kept.
- The run gains `story`, `storyDay` and `favourDay`, all kept by the save (v12).
- **Tests:** `tests/m21-favours.test.ts`. It checks the pool and budget, chances and determinism, a bot finishing each kind, the pay and Stamps, Hilda's letter, story order, and the album and save.

## 2026-12-10 — M21 Album and favours, PR 2: the Album screen
- The title's **Album** button replaces "Stamp album". The Album has five tabs:
  - **Parcels:** every parcel model, rendered once into a strip of eight views (`render/parcelshots.ts`). The card in focus turns; reduce motion stops it. Undelivered parcels are dark silhouettes. Each delivered parcel shows times delivered, best stars, and who delivered it first, on which round and day. Parcels are grouped by size, because the data gives parcels no region (the plan said one page per region).
  - **Favours:** Hilda's and Torsti's stories as chapters, with their letters to read once a chapter is done, then every favour by who asks. They fill in from PR 3.
  - **Stamps:** the Stamp album from graphics PR 9. An unfound combo now shows "???" and a one-line hint (`hint` in `stamps.json`).
  - **Days:** day cards seen, Festivals won and between-day events seen. The rest show as "???".
  - **Couriers:** a portrait and the record for each courier: highest ascension, best round, rounds won and Festivals won.
- **Tests:** e2e "M21: the Album" seeds a save, visits every tab and saves screenshots 160–164. The graphics PR 9 test now opens the Stamps tab.

## 2026-12-10 — M21 Album and favours, PR 1: album records (save v12)
- **Plan:** `docs/plans/M21-album-and-favours.md`, agreed with the recommended answers.
- **Save v12:**
  - The album gains `favours` (done count and who did it first) and `events` (between-day events seen).
  - A parcel's first delivery now also records the day.
  - Each courier's record gains `festivalsWon`.
  - Migration v11 → v12 keeps everything recorded so far. Festivals won start at 0, because the old saves don't say who won them.
- **Tests:** `tests/m21-album.test.ts`.

## 2026-12-10 — Play test after M20: Wilma and Kai
- **Wilma (shepherd)** now starts with a corgi **and** a goat, so she can move heavy and two-person parcels from day one. She still can't lift heavy parcels in her own hands, but she can now take the other end of a two-person parcel a friend has lifted. Her pack is still four.
  - The goat carries a heavy or two-person parcel for her, but Send no longer sends it off alone with one: she walks it over. Without this rule the bots won almost every round as Wilma, even at A15.
  - Quick bot check (6 rounds a cell): typical A0 91% (was 25%), A5 66%, A10 16%, A15 16%; strong A15 16%. This is now in line with Ronja and Bruno.
- **Kai** still has no hand cart. On days he plays alone, the daily two-person parcel (and any two-person parcel in the mail stream) becomes a heavy one-person parcel. With friends, his days are unchanged.
  - Quick bot check: typical A0 83% (was 0%), A5 16%, A10 50%, A15 0%; strong A15 66%.
- Card texts updated (`couriers.json`). New `pack` field on courier defs; `noDuo` plan option in `sim/dayplan.ts`; goat loads are never sent on errands (`sim/world.ts`).
- **Tests:** `tests/m18-couriers.test.ts` covers Wilma's starting pack, her joining a lifted sofa, the goat staying with her, and Kai's solo plans.

## 2026-12-09 — Graphics PR 10: Districts
- **Dressing for every district** (`src/data/decor.json`, generated by the new `tools/decor.py`; drawn by `src/render/decor.ts`):
  - **The Hill:** a wattle goat pen with hay, a hay cart, beehives, an orchard, a washing line by the sauna, ski racks by the ski hill, drystone walls and boulders.
  - **The Cliffs:** a rope fence along the plateau's drop, a telescope near the lighthouse, cairns, rocks, sea thrift, gull nests, wind-bent pines, lobster pots and a rowing boat by the fishermen's huts.
  - **The Island:** beach huts, sand patches, a bonfire ring with deck chairs, a parasol, a lookout flag on the rock, driftwood, dune grass and shells.
  - **The coast road:** milestones, net posts along the sea wall, roadside stones, heather and a sheep.
  - **Harbour and Old Town:** flower window boxes under the house windows, barrels, nets, café terrace tables and wildflowers.

  Every piece is placed by the tool only where it stands level on solid ground, off every path, bridge and shortcut, clear of colliders, NPC and parcel spots and walkers' routes. It is render-only, with no colliders. Each kind is baked and instanced: about 70 draw calls for all 286 pieces.
- **Kerbs:** about 1,100 one-metre stones edge the paths, broken at junctions and bridges (one instanced mesh).
- **Lamp glow:** every lamp post and wall lantern gets a warm halo and a pool of light on the ground at dusk. These are additive sprites, not real lights, so they stay cheap on phones.
- **Night sky:** stars and a moon fade in from late golden hour.
- **Water:** foam now hugs every shore, including the Hill, the Cliffs and the Island, and all three canal bridges, with a second ring drifting outwards. The sun leaves a glint on the water, strongest when it is low.
- **Tests:** `tests/decor.test.ts` checks the placement rules on the data. The e2e test "Graphics PR 10: districts" checks the kinds, draw calls and the night sky, with screenshots.

## 2026-12-09 — Graphics PR 9: Screens
- **Title:** our own stamp logo (SVG), the last courier's portrait, a slow camera orbit behind the menu (off under reduce motion) and a Stamp album button.
- **Stamp album:** every Stamp grouped as General, each courier, and Keepsakes. Locked ones are greyed. A Seals page lists synergies and the combos found so far (unfound ones are blank).
- **Briefing:** three blocks (Today, Watch out, Your book). The rules fold into a details box. Start and quit sit in a sticky footer, so they stay on screen on phones.
- **Results:** a postcard with a snapshot of the town, a warmth bar, popping stars and hearts, and a coin count-up (skipped under reduce motion).
- **Shop:** shelves (Stamps, Pets, Snacks, Gear and services), price tags, a sold mark, the book's page slots and a sticky Done button.
- **Run end:** a banner and a strip of day cards.
- **Settings:** tabs (Game, Camera, Audio, Display, Access). New: UI size (small, normal, large) and colour-safe delivery tints (Okabe-Ito), with numbers on delivery rows and edge arrows.
- **Tests:** e2e "Graphics PR 9: screens" (logo, album, tabs, saved settings, briefing fits on desktop and phone).

## 2026-12-09 — Graphics PR 8: Pets
- **Coats** (`variants` in `pets.json`; render only):
  - Cat: ginger, grey tabby (with stripes), black and white, calico (with patches).
  - Corgi: red, tricolour (with tan cheeks).
  - Goat: white, brown, black-headed.
  - Seal: grey, spotted.
  - Pelican: white, pink-tinged.

  The renderer picks one from a hash of the owner's courier, the owner and the slot. It is deterministic and needs no sim change.
- **A collar in the owner's courier colour**, with a brass tag, so you can tell whose pet it is in co-op.
- **Idles:**
  - Four-legged pets sit after 2.5 s (as before) and now lie down after 6 s, legs tucked.
  - Every so often, standing or sitting, each pet sniffs the ground, or does its own trick: the cat washes, the corgi play-bows, the goat chews, the pelican stretches its wings, the seal claps.
- **Ride points:** carried parcels sit on the pet's back and follow its bounce, or in the pelican's pouch, following its nods. They used to float at a fixed height.
- **Baking:** pets are baked per moving part with the shared `render/bake.ts`, which `Character` now uses too. A pet draws in about 10–14 meshes instead of about 30.
- **Tests:**
  - `tests/pet-look.test.ts`: every kind has at least two distinct coats.
  - A new e2e checks:
    - pets are baked (at most 24 meshes);
    - a carrying pet stays standing;
    - an unloaded corgi lies down.

## 2026-12-09 — Graphics PR 7: Couriers
The five couriers no longer read as one recoloured doll.
- **A face for each courier** (`look.face` in `couriers.json`, drawn with `face.ts`):
  - Ronja: round eyes and freckles;
  - Kai: wide eyes, thick brows and a grin;
  - Wilma: smiling eyes with lashes, a cat mouth and blush;
  - Bruno: narrow eyes, bushy brows, a nose and a flat mouth;
  - Siri: wide teal eyes and a smirk.
- **Blinks and expressions:**
  - Each courier blinks every 2.5–5 s, on their own seeded rhythm (render-side, keyed by player id).
  - The face turns happy on a hand-off and "oops" on a scatter.
  - It strains under a heavy or shared parcel or a throw wind-up, and goes sleepy after 8 s standing idle.
  - Each expression's eyes and rest are built once and swapped; a blink squashes the eyes towards their own line.
- **Silhouette pieces and shoes**, built in code (`addProp`):
  - Ronja: a horn badge on the post cap, a whistle on a cord, envelopes fanned from the satchel, red hem piping, polished shoes with socks.
  - Kai: a number 7 on his back, sneakers with white soles and toe caps.
  - Wilma: a sheep bell on the crook, a cardigan toggle row with a lamb-patch pocket, yellow wellies.
  - Bruno: overall straps with brass buttons, chunky boots.
  - Siri: a wing pack on her back, a glint on her goggles, striped runners.
- **Baking:** couriers now go through the same `bake()` as townsfolk, so one courier draws in about 20 meshes instead of about 70. Siri's wings stay apart, because they open and close.
- **Portraits:** the new-run cards show each courier's head and shoulders, rendered once by the game's own renderer, in place of the emoji.
- **Tests:**
  - `tests/courier-look.test.ts`: every courier has their own face and one pair of shoes, and each expression changes the face.
  - A new e2e checks:
    - five portraits on the new-run screen;
    - a baked courier (at most 30 meshes);
    - the happy face after a hand-off.

## 2026-12-09 — Graphics PR 6: Stamp art II
Every Stamp has its own picture now, and so does every set and combo.
- **95 more glyphs** in the sprite:
  - the five courier sets (58: Ronja 14, the others 11 each);
  - the 10 Keepsakes and the 4 legendaries;
  - 23 seal pictures for the 13 sets and 10 hidden combos.
  
  No Stamp falls back to its tag picture, and no two Stamps share one.
- **Wax seals** for sets and combos (`sealSvg`): a round seal with a wavy rim and the picture on a paper disc.
  - Sets are red wax, a courier's mastery set is in their colour, combos are purple.
  - Seals show in the HUD book, the "Combo found" toast, the round-end "Combos found" line and the gallery.
- **Stamp detail pop-up:** tap or click any Stamp chip or seal. It shows the big stamp (180 px) or seal, the name, its kind, courier and pages, and what it does. Close, a tap outside, Esc or Back shuts it.
  - Book chips in the HUD and the briefing, the Keepsake shelf, the shop's book list and the set and combo chips all open it.
- **The pick flies into the book:**
  - a picked Stamp leaves its card (the dawn pick or the in-day draft), arcs to the book and lands with an ink ring and the Stamp-pick thump;
  - Reduce motion skips the flight (the thump still plays).
- **Tests:**
  - `tests/stampart.test.ts`:
    - every Stamp, set and combo has its own picture;
    - all 23 seals render balanced markup;
    - the glyphs are unique.
    
    Its markup-balance check now also counts bare tags like `<g>`.
  - A new e2e checks:
    - the gallery has no fallbacks and shows the seals;
    - the dawn pick flies;
    - a briefing chip opens the detail at 180 px, and Close shuts it.

## 2026-12-09 — Graphics PR 5: Stamp art I
Stamps look like postage stamps.
- **The frame** is generated (`src/ui/stampart.ts`):
  - a perforated edge, and paper coloured by rarity: cream, pale blue, warm gold, or purple foil with a slow shimmer for legendaries;
  - the picture on a background chosen by tag: sky (movement), parcel (carry), field (throw), hearth (temperature) or town (social);
  - the value in pages, and a country line: ONNI POST, or the courier's name on their colour band;
  - marks: the courier's initial, a RANK SKILL ribbon, a heart corner, a Keepsake's wax seal, a rarity gem;
  - at chip size, the picture alone with a rarity rim.
- **The pictures** are our own SVG drawings in one sprite (`src/assets/stamps/glyphs.svg`), 64×64 each, ink line and flat palette fills:
  - 31 Stamps: every general common and uncommon, the general rares and heart Stamps, and the four skills;
  - 5 tag fallbacks, used by any Stamp without its own picture yet (the courier sets, Keepsakes and legendaries come in PR 6).
  
  Each Stamp names its picture in `stamps.json` (`"art": {"glyph": …}`).
- **Where they show:**
  - the dawn pick, event and round-end unlock cards, and the shop's Stamp items (96 px);
  - the in-day draft cards (64 px, 40 px on a phone);
  - the book chips in the HUD, the briefing and the Keepsake shelf, and the shop's book list (18–28 px).
- **Reduce motion** stops the legendary shimmer.
- **`?gallery=stamps`** (DEV and E2E builds) lays out every Stamp by group, marks the fallbacks, and shows the three sizes.
- **Tests:**
  - New `tests/stampart.test.ts`:
    - the sprite is well formed, and every `art.glyph` exists in it;
    - every general common and uncommon and every skill has its own picture;
    - fallbacks work;
    - every Stamp renders balanced markup at every size, with the right marks;
    - the markup is stable, so the HUD's cache holds.
  - New e2e tests check the gallery (103 Stamps, the sprite in the page) and art on the dawn cards and the briefing chips. A phone test checks the draft cards carry art and stay in the top part of the screen.

## 2026-12-09 — Graphics PR 4: UI foundation
The menus and HUD share one look, the "post office" theme.
- **Font:** headings, buttons and numbers use Fredoka, a rounded display font (SIL OFL 1.1, self-hosted, two Latin weights, 32 KB). Body text stays `system-ui`.
- **Colour tokens:** paper, ink, accent, good, bad and the rarity colours are CSS variables in `:root`. The stylesheet uses them instead of hard-coded hexes.
- **Cards** are paper with a faint grain and a soft ink border. Headings get a perforated divider.
- **Buttons:** three styles, primary, `.secondary` and `.danger`. They press down when tapped and are at least 44 px tall on touch.
- **Icons:** a small SVG set of our own (`src/ui/icons.ts`, 18 icons) replaces emoji in the chrome:
  - the settings and quest buttons, the purse coin and the book chip;
  - the deliveries chip and its row icons;
  - the touch pads (hand, throw, drop, paw) and the touch prompt glyphs;
  - coin prices on the round screens.
  
  Flavour text keeps its emoji.
- **Screen transitions:**
  - Screens fade in over 180 ms, and cards stagger in by 40 ms.
  - Screens fade out over 120 ms as an inert ghost copy. The real screen goes at once, so the code and tests see it gone.
  - Reduce motion turns both off.
- **UI sounds**, synthesised like the rest:
  - a tick on hover and focus;
  - a tap on every button, and a lower one for Back, Close and Skip;
  - a page turn for the book chip;
  - coins on a purchase or reroll;
  - a lighter stamp when a Stamp is picked.
- **Sounds slider:** a new setting next to Music. All sound effects now go through one gain.
- **Haptics on touch** (Android; iOS has no vibrate API): 10 ms on a pick-up, 20 ms on a delivery, a double buzz on a scatter. A setting turns it off; it is on by default.
- **The warmth bar** pulses when Warmth goes up and bursts with a ✓ when the target is met.
- **Tests:**
  - New `tests/icons.test.ts`.
  - A new e2e checks that the font loads, the title leaves as an inert ghost, the icons are in place and the Sounds slider is saved.
  - A new phone e2e checks that the title fits, its buttons are at least 44 px and a pick-up buzzes.
  - The M17 purse check no longer looks for the coin emoji.

## 2026-12-09 — Graphics PR 3: mobile HUD
On a phone the HUD keeps to the edges, so the middle of the screen, where the courier is, stays clear.
- **Layout on touch:**
  - Top row: the round bar on the left; the purse and the clock on the right.
  - Second row: a 📖 book chip and the note counter on the left, the ticker in the middle (two lines at most), live chips on the right.
  - The deliveries list is a chip (📦 count · next name, arrow, distance). Tapping it opens a drawer; tapping a row follows that parcel. The drawer closes itself after 5 s, or when nothing is left to carry.
  - The action prompt sits above the pads and steps aside while a pick or the drawer is open. The dawn pick is one compact row.
  - Everything respects the safe-area insets.
- **Notifications queue by priority** (new `src/ui/notify.ts`):
  - Critical (seals, the gull, running late) comes first. Normal comes next. Low (pet finds, quest steps, mail, friendship) comes last.
  - While others wait, a note gives way after 1.5 s (a critical note only to another critical note), so a busy moment doesn't fall behind.
  - At most 3 wait. On a phone, low notes of a kind fold into a counter (♥ +2, ✉ +3) instead of queueing, and asides are trimmed.
  - Desktop shows the same notes in the same order, untrimmed.
- **Tests:**
  - New `tests/notify.test.ts`.
  - A new phone e2e runs at 844×390 and 667×375 with three parcels. It checks that the toast, prompt, deliveries, pads, purse and book chip don't overlap and keep the centre clear. It fires six notes and checks their order and counter, then opens the drawer and follows a row.
  - The M10 phone test opens the drawer to read its help line.

## 2026-12-09 — Graphics PR 2: props in the right place
- **Nothing stands in the way any more.** Changes in `tools/layout.py`, which regenerates `town.json`, `fogpoint.json` and `testIsland.json`:
  - The lamps in the middle of the hill stairs and the cliffs gate paths now stand beside them.
  - The lamps in the west and east bridge mouths are gone.
  - The promenade row of lamps stood in house backs and alleys and is gone. Wall lanterns on the canal-side house backs light the canal instead.
  - The far-bank lamps now stand beside their path, not in it.
  - The lamp inside the bakery moved, and the signpost buried in the stepped terrace moved.
  - Blossoms are off the side lanes and the south lane. One pine is no longer sunk into the upper hill terrace.
  - A crate stack stood in the post office's back wall and is gone.
  - At Fog Point: crates are off the coast road, a drying rack is off the lane, and two pines and a crate no longer stand off the edge of the ground.
- **Lantern night:** its lamps stood on the Grand Bridge and the other bridges, or hung over the water. They are now data (`src/data/dressing.json`) on land: 8 along the canal's far bank and 4 on the cliffs path, as the day card promises.
- **Closed-district gate signs** stood on bridge decks or past the sea wall. Each gate now has a sign in data (`signs` in `testIsland.json`), on the approach side beside the way in. The gate's lock label follows its sign.
- **The two grey blocks in the harbour** (left over from the movement test island) are a woodpile and a hay stack now. Same height and collider, so the hop is unchanged.
- **CI caches the Playwright browser,** keyed by the Playwright version. One run spent 14 minutes downloading it.
- Tests:
  - New `tests/placement.test.ts` covers every lamp, signpost, bench, tree, bush, crate, planter and mailbox in the town and Fog Point, plus the lanterns and gate signs. Each must:
    - stand on the ground and not be buried;
    - keep off bridge and shortcut decks (and 2 m into their mouths);
    - keep out of buildings and the middle of narrow paths;
    - keep 1 m from parcel spots, townsfolk, hand-off slots, springboards, bus stops and gates.
  - The diagonal run in `smooth-movement.test.ts` starts in a new open spot, because a moved blossom now stands on its old line.

## 2026-12-09 — Play-test fixes: Bruno sinking, Siri floating
Both had one cause.

- **The bug:** in solo, an open dialogue pauses the day. It also skipped the physics step, but the courier's position kept moving.
- **What players saw:** if a chat or a delivery scene opened while the courier was in the air or stepping up, the two never matched again.
  - A falling courier then walked around sunk into the ground, up to 3.5 m in the tests. Bruno's earlier fix only covered his animation.
  - A rising courier stood in the air. This happened to Siri after a drop-off that finished a quest, which opens the thanks scene in mid-air.
- **The fix:** the physics now steps during the pause too, so the courier lands while the dialogue is up. The clock, mail and townsfolk still wait.
- Tests: `tests/dialogue-physics.test.ts` (falling, rising after a jump, short fall: the courier lands at ground height and walks off at it). It fails without the fix.

## 2026-12-09 — Graphics PR 1: mobile controls
The first slice of `docs/plans/graphics-ux.md`.

- **Touch camera:** a drag to the right now turns the view right, as the mouse and the right stick do (it turned left before).
  - Settings → Touch camera adds **Invert left / right**, **Invert up / down** and **Drag speed** (0.5–2×).
  - Only touch screens show these options. They are stored with the other settings.
- **No keyboard keys on phones.** Browsers fire a pretend mouse click after a tap, which switched the prompts to keyboard keys ("G to drop · hold Mouse to throw") and could also count as a throw. Mouse events within 800 ms of a touch are now ignored.
- **Delivery list:** its help line uses the device's own words ("tap a row to follow" on a phone), and tapping a row follows that parcel.
- **Menus:** the touch pads hide while a menu screen is open.
- Tests: `tests/touch-camera.test.ts`. The phone e2e now checks the drag direction, that the device stays touch, and the pads on a menu.

## 2026-12-09 — Balancing pass, phase 2.3: Stamp outliers; graphics and UX plan
- **Lucky Penny: +1 coin a delivery** (was +2; Early Riser combo +3 → +2). Under the new economy it was worth 36%, about 4× a good common. It's still the top at 18%, but that is coins only.
- **Round Robin is uncommon** (2 pages, 70 coins). It was 17% a page as a common.
- **Flat coins are rounded**, so a Stamp+ never pays half a coin.
- **A fairer Stamp table:**
  - No in-day Stamp picks while measuring one Stamp. Before, they mixed other Stamps into every row: runs with nothing changed disagreed by up to 15 points.
  - 16 days a Stamp; the round grid plays 20 rounds a cell.
  - Stamps that leave the bot's day unchanged (throws, glides, shields, pets at heel) are marked "bot can't measure", not weak, and are left out of the median.
  - `BAL_STAMPS` / `BAL_DATA` give a quick before/after check.
- A first pass that also trimmed Good Boy, Deadlift, Early Bird, Whistle Stop and Rounds was put back: measured cleanly, they were normal.
- **Finding for review:** commons give 6–9% a page, uncommons and rares only 2–4% (they cost 2–3 pages). Options are in `docs/plans/balancing.md` → "Phase 2.3".
- **Plan for review:** `docs/plans/graphics-ux.md` covers:
  - Courier and pet models, and bare districts.
  - Misplaced lamps and signs, with ids, coordinates and a placement test.
  - Art for every Stamp; menus, UI and feel.
  - The reversed touch camera (`src/main.ts:472`).
  - The mobile HUD: toasts, prompts and the delivery list covering the screen.
  - Nothing is implemented yet.

## 2026-12-09 — Balancing pass, phase 2.2: coins and pages
- **Round tips × 0.08** (`ROUND.tipScale`, applied through each day's tip multiplier).
  - Chains, tiers, golden hour and flourishes had multiplied tips to about 35–90 a delivery: 450–2,400 coins a day against Stamps at 40–200.
  - A typical day now earns about 70 on day 1 and 130–170 later: one Stamp and a binding or a reroll.
  - Flat coins (card rewards, happenings, Lucky Penny) are now worth more relatively; the Stamp and surprise steps look at them.
- **Pages are left as they are.** The Stamp offer every 3 deliveries fills the book by day 2 (13 pages on 10 slots), so choosing what to remove starts early.
- **Wins at typical A0:**
  - Ronja holds at 70% (strong 100%).
  - Wilma drops 80% → 40% (fewer pets bought), Bruno 60% → 50%, Siri 40% → 20%, Kai 0%.
  - Closing that gap is step 4.
- The balance report's days table shows book slots beside pages, and late mail left again.

## 2026-12-09 — Balancing pass, phase 2.1: the day curve and Goodwill
Tuned on Ronja at A0 (the plan's order). Before and after are in `docs/plans/balancing.md` → "Phase 2.1".

- **Late mail, not all mail.** The stream keeps the day's mail waiting at all times, so about 5 parcels were always left at sunset. That cost −3 Goodwill a day whatever you did, and most rounds ended in a holiday. Now:
  - Everything unfinished still carries over to tomorrow as late mail (up to 3).
  - Goodwill drops only for late mail left a second day (−1 each, at most 3).
  - The day results show "Late mail left again".
- **Targets** were 2–3× too easy:
  - Days 1–5: 12/18/23/28/33 → **16/44/48/56/62**.
  - Festivals: wedding 52 → 80, midsummer 34 → 53, lighthouse 44 → 68.
- **Healing:** beating a target heals at most **+1** Goodwill (was +2), so a strong start no longer banks a huge cushion.
- **Ronja's wins at A0:** typical 100% → 70%, strong 100% → 100%, weak 30% → 40%. Kai and Siri now fall further behind; that is step 4 (the couriers).
- **Fair Wind:** the Tailwind + Quick Step combo was called Slipstream, the same name as one of Siri's Stamps. Saves that found it keep it under the new name.
- `tests/balance/tune-*.bal.ts` and `tune-report.mjs`: a quick tuning run (one courier, one skill, `BAL_TUNE_*` options).

## 2026-12-09 — Balancing pass, phase 1: the tools and the Round log
Plan `docs/plans/balancing.md` (reviewed; an "As built (phase 1)" section). Nothing is tuned yet: this phase measures.

- **`npm run balance`** (on demand, not in CI) plays rounds with a **paced bot** and writes `docs/balance/report.md`:
  - **The paced bot** plays real days in the real sim. It steers by teleport, but the clock runs for as long as each walk would take: distance × a route factor ÷ the courier's speed at the time (carried weight, the sled, Stamps). Everything else is the game's own.
  - **Skill levels:** strong, typical and weak (route factor, fumbles, knocks, whether it takes due mail first).
  - **Signatures, roughly:** Kai throws the last few metres, Wilma sends pets, and Bruno and the satchel carry extra parcels.
  - **Between days**, it plays the dawn pick, the shop, events and the Festival with simple greedy choices.
  - **Round wins** by courier × level (A0, A5, A10, A15) × skill, plus relaxed mode.
  - **Day by day:** warmth vs target, deliveries, coins, Goodwill, mail left waiting and idle time.
  - **A Stamp value table:** each Stamp alone vs a plain courier on the same days, per page, with outliers marked. The bots rank Stamps by it on the next run.
  - Files: `tests/balance/` (`*.bal.ts` shards, `vitest.balance.config.ts`), raw data in `docs/balance/data/`.
- **The baseline** (450 rounds; details in the plan's "As built"):
  - Most rounds end in a holiday: Goodwill drains about 1.5 a day from mail left waiting, even when the target is beaten 2–3 times over.
  - Couriers are far apart: Ronja and Bruno win 100% at A0, Kai 0%.
  - A15 is 0% for everyone.
  - Coins far exceed prices.
  - About 15 commons are worth well over twice the median Stamp, and about 15 Stamps are worth nothing.
- **The Round log (save v11).** Settings → **Round log** lists your last 20 finished rounds: each day's warmth and target, coins, Goodwill, breakages, mail left waiting, and the book at the end. **Copy** puts them on the clipboard for a play-test report. The v10 → v11 migration starts the log empty.

## 2026-12-09 — CI: the M4 co-op e2e test is skipped
- Since M19b, the guest page in the M4 co-op Playwright test sometimes never gets the day's start on CI (2 runs in 3). Co-op is parked, so the test is skipped when `CI` is set (your call). It still runs locally, where it passes. The cause is not yet known.
- The balancing plan (`docs/plans/balancing.md`) was reviewed: the targets as proposed, 5-minute days, relaxed mode tuned to the same win rates, and a round log in the save.

## 2026-12-09 — Play-test fixes after M19b
- **The camera is always free.** The fixed 45° camera and its toggle (V, R3, the settings checkbox) are gone. The camera works the same way on desktop, gamepad and touch:
  - The mouse looks around (click the game to capture it; Esc frees it), and a right-drag also works.
  - The right stick looks around.
  - The wheel, or LB + right stick, zooms.
  - Q / E still turn it 45°.
  - On a phone, dragging on the open right side of the screen orbits the camera. The ⟲ ⟳ buttons are gone.
- **Bruno no longer sinks into the floor.** His stomp and his idle used to drop his body up to 5 cm below his feet. Now the body never goes below the ground (`tests/animator.test.ts` checks every courier).

## 2026-12-09 — M19b Keepsakes, legendaries and the last events
Plan `docs/plans/M19-ascension.md`, sections 9–15 (with an "As built (M19b)" section).

- **Black-seal parcels:**
  - From day 3, the trickiest parcel of the day goes to someone outside the round's districts and is due 40 s after it arrives.
  - A0–A4: a 40% chance of one. A5+: always one. A12+: one on day 3 and one on day 4.
  - Black with a silver ring, and shown on the map. Left alone, it costs nothing.
  - 2+ stars: pick one of two **Keepsakes**.
- **Keepsakes (10)** last the whole round. They take no page, can't be removed, sold or traded, and sit on a shelf in the briefing and the shop:
  - Lucky Horseshoe, Grandfather's Watch, Pocket Compass, Brass Bell, Piggy Bank;
  - Wishbone, Seal Ring, Old Satchel Strap, Thermos Flask, Postmaster's Cap.
- **Legendaries (4), open at A5 with any courier:** Air Mail (for all), Chain Letter, Midas Post, Overtime.
  - Each takes 3 pages.
  - They turn up 1 in 15 in gold-seal offers and in the A8+ shop.
- **Borrowed badges, open at A8:**
  - Pen Pal: the shop also stocks one other courier's Stamps.
  - Union Card: the shop stocks every courier's Stamps.
  - Only Stamps that work without their courier's signature are offered.
- **Three new events between days:**
  - The old postmaster's ghost: 2 Goodwill for a Keepsake.
  - Veikko's workbench: upgrade one Stamp free, or two for 40 coins. **Stamp+** effects are 50% stronger, cost one more page and show a ✚.
  - A chain letter: promise a chain of three tomorrow. Keep it for a pick of three rares at the next dawn.
- **Save v10.** Book entries may end in `+`, and the run may carry a promise. Couriers already at A5 or A8 get the legendaries and badges.
- **Tests:** `tests/m19b-keepsakes.test.ts`, plus a Playwright test for the workbench, the black seal, the Keepsake pick and the shelf.

## 2026-12-09 — Play-test fixes after M19a
- **Day 1 is busier.** 5 parcels at dawn and 5 waiting at a time, and mail arrives twice as fast on day 1 (×0.6 to ×0.8 of the old gap on later days).
- **No mail where the courier can't go.** The lighthouse cliffs need a double jump, and the Island needs the gale dash or the restored ferry pier. Until a skill opens the way, nobody there sends or gets mail, and the briefing says so. Lighthouse Night only comes to a courier who starts with the double jump.
- **Wilma's Send works from her hands.** With a parcel in hand, Send (X / LB / 🐾) gives it to a free pet, who takes it to the door. The prompt shows this. Loading a pet first (Interact on a second parcel while holding one) still works.

## 2026-12-09 — M19a Ascension and unlocks
Plan `docs/plans/M19-ascension.md` (with an "As built" section). Answers from review: a book of pages instead of fixed slots, the clock stops in dialogue, M19 split in two, most rares locked until rounds are finished, A1–A15 as drafted (to revisit in balancing).

**Ascension A0–A15, per courier.** A win at the highest level a courier has open opens the next. Each level adds one lasting rule (data in `src/data/ascension.json`):
- A1 targets +10%; A2 shop prices +10%; A3 parcels a tier harder; A4 Goodwill starts at 8; A5 due times 20% shorter, and more parcels are due.
- A6 hot and cold drift faster; A7 Lighthouse Night joins the Festivals; A8 two Stamps in the shop; A9 harder day cards, from day 1; A10 no dawn pick.
- A11 parcels take 50% more damage; A12 live parcels wriggle free twice as fast; A13 a missed target costs 4 Goodwill; A14 mail left waiting costs double; A15 Festival targets +20%.
- The final score is +5% per level. The new-run screen has a level picker with the rules in force. The briefing shows "A5".

**The Stamp book has pages** (asked at review, replacing the 8 slots). A common Stamp takes 1 page, an uncommon 2 and a rare 3; signatures and skills take none.
- The book starts with 6 pages.
- **Bookbinding**, a shop skill, adds 2 pages (60 coins, +30 each time, one a visit).
- Every 6 deliveries in a round add a page.
- Pips show the pages used, and an over-full book must lose Stamps (free) before the next day.

**Rare Stamps to unlock.** 12 rares start locked: 6 common ones and each courier's best one or two.
- Every finished round unlocks the next common rare, and a win unlocks the courier's next.
- A courier's challenge may offer their next locked rare early; kept in the book to the round's end, it stays unlocked.
- The round end shows what opened.

**Courier masteries:** 3 of a courier's own Stamps give a set bonus (Postmistress, Golden Arm, Top Dog, Immovable, Cloud Walker).

**Tier-2 tag sets:** 5 Stamps of one tag give a second set bonus (Jet Stream, Pack Mule, Toast of the Town, Thermos, Sharpshooter).

**10 hidden combos** of two Stamps each. A combo shows as a toast when it is found and is recorded in the save.

**The clock stops in dialogue** in solo: the town, the mail and the day wait. Co-op keeps running.

**Lighthouse Night** (A7+): a Festival of lighthouse parcels only, with two new parcels (Lens case, Keeper's supper) and models for them.

**Save v9:** `meta.combos`, and a run's `bindings` and `delivered`. A v8 save that has finished a round gets every locked rare, so nobody loses Stamps they had.

## 2026-12-09 — M18 Couriers
Plan `docs/plans/M18-couriers.md` (with an "As built" section). Agreed before planning: all five couriers are open from the start, the milestone is built and merged in one go, and balancing comes after everything is in.

**Four new couriers join Ronja.** Each has a signature, a drawback, a kit, about 10 Stamps of their own (41 in all), a look, a way of moving and a challenge parcel:
- **Kai, the Pitcher (Air Mail).** A parcel thrown into its recipient's arms is delivered; from 10 m it is a "Long shot!".
  - Drawbacks: no hand cart.
  - Kit: Postal Pigeon and an aim arc drawn while he charges.
  - Look and moves: a backwards cap, a catcher's mitt, a bouncy run, a ball toss idle and a wind-up throw.
- **Wilma, the Shepherd (a pack of up to 4 pets).** Send (X / LB / 🐾) has a loaded pet trot off and deliver by itself ("Good dog!").
  - Drawbacks: she can't lift heavy parcels herself, and she walks 10% slower.
  - Kit: she starts with a corgi.
  - Look and moves: a crook, a shawl and braids, a swaying walk and a whistle idle.
- **Bruno, the Hauler (Tower carry).** Two more parcels stack on the one in hand. He pulls two-person parcels alone, and heavy parcels don't slow him.
  - Drawbacks: no glide, throws stop at 3 m, and a dropped stack scatters.
  - Look and moves: broad and bearded, with gloves and a lifting belt, a heavy stomp and a stretch idle.
- **Siri, the Skyrunner (Drop-off).** Let go in the air over the recipient and the parcel is delivered ("Special delivery from above!"). She has every move from the start.
  - Drawbacks: no satchel.
  - Look and moves: goggles, a long scarf and glider wings, a springy run, a flip on the air jump and a toe-bounce idle.

**Challenge parcels:** once a round, on a seeded day from 2 to 4, a parcel for the courier arrives with a goal. Done right, it offers a pick of that courier's own Stamps. Left waiting, it costs nothing.

**New run:** a courier picker (the last one played is selected). The briefing shows the signature and the day's challenge. The title shows each courier's best line.

**Stamps a courier can't use** (glide Stamps for Bruno, satchel Stamps for Siri) are never offered to them.

**Save v8:** a run gains `pack` (Wilma's extra pets) and `challengeDay`. v7 runs migrate with an empty pack and a challenge on day 3 if it is still ahead.

## 2026-12-08 — M17b The round's surprises, and play-test fixes
Plan `docs/plans/M17b-surprises.md` (with an "As built" section). Agreed at review: the 6 happenings at the proposed pace, the 6 between-day events on about half of the shop visits, and Snacks with 2 pockets.

**Surprises** (content in `src/data/surprises.json`, rules in `src/sim/surprises.ts`; all seeded by the run):
- **Gold seal:** one tier-4 parcel on days 2–4, arriving at 30–50% of the day and due a minute later. It glows, the map marks it, and 2+ stars opens an offer of three rare Stamps. Left waiting, it never costs Goodwill.
- **Happenings:** 1 a day on days 1–2, 2 on days 3–5, with a banner and a timer chip.
  - Rainbow: +1 star for 40 s.
  - Sudden downpour: 30 s; hot parcels cool twice as fast, gliding is 20% faster and floats longer.
  - Lucky postbox: 40 s; walk into it and your next Stamp offer is all rares.
  - Gull heist: a waiting parcel lands on a low roof or ledge nearby; take it within 30 s for +15 coins, or it goes back to its sender.
  - Mailbag burst: 6 letters for 30 s, +3 coins each and +10 for all six.
  - Message in a bottle: a tier-3 parcel on a beach, with a story line on delivery.
- **Events between days:** about half of the shop visits after days 2–4 open with an encounter card. Leave is always a choice.
  - The fortune teller: pay 15 to redraw tomorrow's cards.
  - Night market: trade a Stamp for a random one a rarity higher.
  - The stamp collector: sell a Stamp for its shop price.
  - A stray: adopt it as your pet, or feed it for a bun.
  - Sauna card game: bet 20, double or nothing.
  - Treasure map: tomorrow a hidden tier-4 parcel pays +30 coins.
- **Snacks:** two pockets; the shop sells one per visit for 25.
  - Coffee (walk +30% for 30 s), ice pack (the parcel in hand back to its best temperature), map (all waiting mail on the map), bun (+1 star next delivery).
  - Eat with 5 / 6, D-pad ▼ when no offer is showing, or tap a pocket button.
  - Snacks eaten in a day are gone; a reload mid-day replays the day with the dawn's pockets.
- **Save v7:** a run gains `snacks`, `event` and `treasure`. v6 saves migrate with empty pockets.

**Play-test fixes:**
- Round days are 5 minutes, not 3. Targets are now 12/18/23/28/33, the Festivals 52 (Wedding) and 34 (Midsummer), and Relaxed wins at 140.
- Day 1 has no secret letters or wriggling kittens.
- On round days only mail still waiting with a sender holds new mail back. Before, carrying a stuck parcel (a secret letter that could not be handed over) stopped the mail for the rest of the day. This is why day 1 could end after 2 deliveries.
- Parcel models matched the wrong parcel from day 2 on. Meshes were cached by uid, and uids start again each day. Now a mesh is rebuilt when the type changes, and the previous day's meshes are hidden.
- Holding a light parcel by a heavier one: Interact puts the light one in the satchel or on a pet and picks the heavy one up.
- The shop's Stamp book shows what each Stamp does and its rarity.
- Couriers have a colour theme (`src/data/couriers.json`). Ronja's own Stamps wear her colours in the shop, the dawn pick, in-day offers and the book.
- No shop stalls in town on round days: the round's shop is the one between days. The stalls, signs and map icons are gone, and so are their colliders.

## 2026-12-08 — M17a Rounds: the round core
Plan `docs/plans/M17-rounds.md` (with an "As built" section). Agreed at review:
- split into M17a and M17b;
- co-op hidden;
- story quests paused until M19–M20;
- cosmetics cost post stamps;
- start with the proposed numbers.

**The game is now a round:** five 3-minute days as Ronja, a shop between days, and a Festival on day 5.
- **Title screen:**
  - Continue run, New run, Wardrobe and Settings.
  - Ronja's best score and wins.
  - A one-time notice when an older save started fresh.
- **New run:** Goodwill or Relaxed, 8 Stamp slots or unlimited, and an optional seed.
- **Dawn pick** (day 1): one of three common Stamps.
- **Briefing:** the day's card (weather, event, districts, any twist and its reward), the Warmth target, the Festival ahead, and the Stamp book.
- **Days:**
  - Targets 10/14/18/22, and the Festival's on day 5.
  - Mail concentrates in the card's districts.
  - Parcel tiers 1–4 pay tips ×1 to ×2 (◉ rings in the pickup prompt).
  - An in-day bar shows the day, Warmth against the target, and Goodwill.
- **12 day cards and 2 Festivals** (The Wedding, Midsummer Market) in `src/data/daycards.json`. Tomorrow's card is chosen from two in the shop.
- **Goodwill:**
  - It starts at 10.
  - A missed target costs 3. A break costs 1, and so does each parcel left waiting (at most 3).
  - Warmth over the target heals up to 2.
  - At 0 the town gives you a holiday.
  - Relaxed has no Goodwill and is won on score.
- **Stamps last the round and stack:**
  - After every 3rd delivery: pick 1 of 3, or skip for 10 coins (key 4, D-pad ▼).
  - 8 new commons, and 13 of Ronja's own (chain time, Quick Sort, Momentum, Encore, Bulk Rate, Gold Standard, Special Delivery…).
  - Her signature: First-class (+1 star on every 3rd link), a satchel of 2, and the glide.
  - The sled, the double jump and the dash are shop skills.
- **The shop between days:**
  - 3 Stamps, a skill, a pet and gear, bought with the round's coins.
  - Reroll (15, +10 each time) and remove a Stamp (50, +25 each time).
  - A book over its slots must shed Stamps (free) before the next day.
- **Round end:** the score, post stamps, Ronja's ascension on a win, and the next place on the restoration board restored.
- **Save v6:** adds the meta (post stamps, courier records), the album (parcels, cards, Festivals) and the run in progress. Saved at each dawn and each shop visit; a reload mid-day replays the day.
  - Older saves start fresh, keeping the name, cosmetics and friendships.
- **Old endless days** are still reached by `?room=` links, `?parcels=` test days and `?mode=endless`; the town's shop counters and quests stay with them.
- **Tests:**
  - Vitest: `m17-rounds.test.ts` (17 tests), including a bot that plays a whole round and replays every day from the saved run. Older migration tests now check the steps up to v5.
  - Playwright: a round from title to day 2 with reloads in the shop and at dawn. The older browser tests use `?mode=endless`.
- **Not verified by me:** whether the targets, prices and coin flow feel right in real play. They are the plan's first guesses, tuned only against test bots.

## 2026-12-08 — M16 The hand-off
Plan `docs/plans/M16-handoff.md` (with an "As built" section), the first slice of `runs-and-couriers.md`. Agreed at review: the music comes in now, and flourishes add +10% of the base tip each.
- **Flourishes:** style lines a delivery earns (sim, deterministic). Each adds a tenth of the base tip, and the results list them as "style". Optional record fields; no protocol or save change.
  - "Still warm!" / "Still cold!"
  - "Not a scratch!"
  - "Before noon!" / "Right on time!"
  - "Chain ×N!" from the 3rd link
  - "All the way from / to Fog Point!"
  - "Golden hour!"
- **The moment of delivery** (render and UI only):
  - a red DELIVERED rubber stamp slams on with the stars inked under it ("Delivered… ish" for no stars), and the flourish lines pop up under it, each with its coins;
  - a 70 ms hit-stop and a short camera punch-in;
  - confetti in the parcel's own colours;
  - the purse rolls up with soft ticks.
- **Chain meter:** the purse's chain line shows the current ×, the next ×, and a draining bar. The jingle rises a tone per link. At ×2.0 the meter shines, the music brightens and gains a shaker, and your scarf glows. When the chain runs out: a soft "aww".
- **Recipients react:** they hold what you brought for 2.5 s with a pose, particles and a sound, from `src/data/reactions.json`. There are reactions per trait plus twelve signatures: the cello, the bees, the rubber chicken (it squashes), the haunted accordion, the soup, the 40 left shoes (they spill), the kitten, the bouquet, the jar of fog, the warm egg, the spare teeth, and the wedding cake (confetti).
- **Music:** nine CC0 and public-domain tracks (8.6 MB) replace the procedural loop, cross-fading by situation:

  | Situation | Track |
  |---|---|
  | Morning screen | Grieg's *Morning Mood* |
  | Town | Quaint Town |
  | Afternoon | Market Day |
  | Golden hour | Rejoicing |
  | Market festival | King's Feast |
  | Shop | Hot Springs Town |
  | Fog Point | A sailor's chant |
  | Snow | Snow Theme |
  | Night and results | Hush Hamlet |

  Credits are in `CREDITS.md`.
- **Settings:** "Reduce motion" (no hit-stop, punch-in or stamp slam).
- **Tests:**
  - 244 Vitest. New `m16-handoff.test.ts` covers the flourish rules, the tip shares, and that the reactions data names only known poses, particles and sounds. Four older tip totals now include the flourish.
  - 40 Playwright. A chain of six deliveries reaches ×2.0 with the stamp and lines, and Reduce motion stops the punch-in.
- **Not verified by me:** how the music sounds and loops on real speakers (headless Chrome plays nothing I can hear), and how the hit-stop feels at 60 fps on a real GPU.

## 2026-12-08 — Parcel models checked against their names
Every parcel model rendered on its own and compared with its name. Ten were remodelled:
- **Didn't read as the item:**
  - the cello (a flat paddle; now standing on its endpin with bouts, fingerboard, strings, bridge and scroll, about 1.4 m);
  - the bouquet (looked like an ice-cream cone; now paper, stems, leaves, a ribbon and five flowers);
  - the ice cream (a box; now a waffle cone with two scoops and a cherry);
  - the soup (a flowerpot; now a lidded pot with handles and steam);
  - Aino's glasses (a handbag; now a case with spectacles on it);
  - Grandma's spare teeth (now dentures on a cushion);
  - the jar of fog (a grey tin; now a labelled jar with fog leaking out);
  - the telescope (a log; now brass draw tubes and a lens in a cradle).
- **Clearer:** the coffee (takeaway cups with sleeves and lids) and the mantel clock (hands, a brass rim and feet).
- Tests: 239 Vitest pass. No sim change.

## 2026-12-08 — Play-test fixes after M15
Plan `docs/plans/playtest-M15-fixes.md` (with an "As built" section), from the user's play test after M15. Agreed at review: both ways to give up a delivery, no penalty for returning, the goat takes heavy and two-person parcels.
- Carrying something heavy (or pushing the cart), your pets and satchel still take light parcels. Only a two-person parcel carried together fills your hands.
- Several pets: the goat takes the heavy and two-person parcels, the others the light ones first. Heavy parcels ride behind the goat.
- Giving up a delivery: Drop (G) with empty hands sets down what the satchel and pets carry, one per press. Return to sender: the ✕ in the delivery list, or hold R / D-pad ▲ for a second, sends a parcel back to its sender (or the post office) from wherever it is, for anyone to take again. No penalty; quest parcels can't be returned. Protocol v12 (the input names the parcel). No save change.
- Ten odd parcels nobody's job explains: left shoes, a warm egg, a goose portrait, a box of bees, a giant spoon, a rubber chicken, spare teeth, a haunted accordion, a jar of fog and mystery meat. Each has a model and a note from its sender.
- Rumours: one about each townsperson, told only when they are in town. Eight more pair chats and greetings, and eighteen townsfolk do odder things (knitting a hat for a seagull, reading the notices to a pigeon).
- Fixed on the way: Return was read after the button state was stored, so it never fired.
- Tests: 239 Vitest (new `playtest5.test.ts`) and 39 Playwright (the ✕ sends a parcel back; G sets down the corgi's).
- Not verified by me: a real gamepad hold on ▲, and whether the new rumours read well in play.

## 2026-12-08 — M15 Streamed regions: Fog Point
Plan `docs/plans/M15-regions.md` (with an "As built" section). Agreed at review: the coast road needs rank 3, 80 Warmth and the end of Hilda's story; a free post bus costing 20 s of day time; the full village.
- Regions: the world grows past the town. A region's ground and colliders are always in the sim (host, guests and bots never wait). Only its meshes stream: a silhouette from afar, loaded within 150 m of the village (110 m on phones) one 32 m tile per frame, and disposed again past 250 m (180 m).
- Fog Point, a fishing village up the coast road: harbour, breakwater, smokehouse, net loft, fish market, chapel and Fog Point light (`fogpoint.glb`, 225 KB, from `tools/blender/fogpoint.py`). Thicker fog there.
- Six villagers (Greta, Edvin, Maja, Leo, Torsti, Tilda) with routines, chats and pair chats. Six parcels and three quest parcels, each with a model. Far mail between town and village pays ×1.5 tips and gets 120 s more when it has a due time.
- The chandlery: oilskins, sea boots, a sou'wester, a cable-knit and a net satchel.
- Restorations: the coast road (under "Routes" on the board) and Fog Point light (rank 4), which burns at night with a beam and thins the fog.
- Torsti's story, chapter 2: Ragnar's three marks, Leo's sealed parcel to Hilda, the lamp oil, and the letter under the lens. Plus two odd jobs.
- Post bus: Interact at a stop; you ride 20 s and get off at the other stop with your parcel and your pets. Protocol v11 (a riding flag). No save change.
- The map shows the village when you are there; the results list far-mail tips.
- Tests: 230 Vitest (new `m15-regions.test.ts`: region data, gating, the gate wall, far mail, a cross-region bot delivery, the bus, host and guest colliders hash the same online, Torsti's first quest) and 38 Playwright (walk the road into the village: frame times, the region streaming in, memory freed past the unload line, the bus home).
- Not verified by me: frame times on a real GPU and a phone, and how the 20 s bus feels against walking the road.

## 2026-12-08 — Play-test fixes after M14
Plan `docs/plans/playtest-M14-fixes.md` (with an "As built" section), from the user's play test after M14. The roadmap gains "After M15: replay value once everything is open".
- With the cart (or a one-hand parcel), Interact talks to townsfolk and shops again.
- A delivery list on the right: one row for each parcel you carry, in hands, cart, satchel or on a pet, with who it is for, what they are doing, how due it is, an arrow and the distance. Recipients off screen get an arrow on the screen's edge. R / D-pad ▲ follows the next one.
- Townsfolk who are walking can be talked to (their quests too). They stop for the chat, then catch up.
- Pets have rigs and gaits: legs, tails, ears and heads move, each kind walks its own way, and they sit, wag, preen and lean into turns.
- Several pets: two from rank 3, three at rank 5, plus one with the new pet harness (up to 4). Tick them in the wardrobe or the pet shop. Their abilities stack. Save v5 and protocol v10.
- The right stick scrolls any open panel, and D-pad ▲/▼ scrolls at the ends. Full-screen panels such as the results now scroll on short screens at all.
- Tests: 217 Vitest (new `playtest4.test.ts`) and 37 Playwright (two pets and the delivery list; the results scrolled by pad).
- Not verified by me: a real gamepad, and how the delivery list feels with four couriers and a full cart.

## 2026-12-07 — Play-test fixes after M13
Plan `docs/plans/playtest-M13-fixes.md` (with an "As built" section), from the user's play test up to M13.
- Every parcel has its own model (the birthday cake and the eleven quest items fell back to a gift box). `?gallery=1` in dev shows them all.
- Mail arriving through the day is never sent by its own recipient (the post office fallback could pick Halla for Halla's mail).
- Pushing the cart or carrying a two-person parcel keeps "for Name, title (where)" on top. The carrying hint goes below it.
- Townsfolk do something at their stops: sweeping, fishing, knitting, reading, chatting with gestures, sipping coffee, watering, chopping, looking out, painting, dozing. Each has a pose and a small prop, picked from the routine's "doing" text. They potter around their spot, and the quiet routines have more stops (62 walks).
- Controller for everything: the D-pad or stick moves a focus in any panel, A clicks, B closes. Start opens settings, Back the new map, D-pad ▼ the quest log, R3 the free camera, L3 see-through, LB + right stick zoom.
- A town map (M): shops, closed districts and their rank, quest marks, your parcel's recipient, the couriers.
- Old Town: a wide Grand Bridge on the west avenue opens at rank 2, and Old Town Way runs straight from it to the clock square. Every gate sign says what is inside. Ducks keep clear of every bridge and plank. The pet shop moved onto Old Town Way, just past the bridge.
- Performance: the static town is merged per 32 m tile, so what is off-screen is culled. Flower beds have no outline. Townsfolk are baked to about 16 draw calls each (from about 85), with detail levels by distance. Clock square: 429k → about 170k triangles, 328 → about 217 draw calls.
- Tests: 212 Vitest (new `playtest3.test.ts`: models for every parcel, sender ≠ recipient at dawn and through the day, the Grand Bridge closed at rank 1 and walkable at rank 2, the wall holding at the planks, the pet shop's place and duck clearances) and Playwright (a pad-only shop, quest log, map and settings; the cart prompt naming the recipient).
- Not verified by me: a real gamepad (only the mock gamepad in Playwright), and frame times on a real GPU. The software renderer in tests is fill-bound, so its frame times barely move.

## 2026-12-07 — M14 Quests and more townsfolk
Plan `docs/plans/M14-quests-and-townsfolk.md` (with an "As built" section), from the agreed roadmap.
- Quests (`src/data/quests.json`, `sim/quests.ts`): a townsperson with a quest for you shows **!** and offers it in a chat that ends in two replies, take it on or "not today". Kinds: favours (fetch something from another townsperson; the quest parcel waits with them like any sent parcel), lost addresses (a parcel whose recipient is a riddle, "for whoever bakes the bread", until anyone you chat with while carrying it says who), rounds (empty the red letterboxes, then bring the letters back), gathering (flowers, shells, feathers), and a story chain.
- The story: Hilda, the retired sorter, worked with the old postmaster Ragnar, who left the winter the mail boat stopped coming. Four steps, each unlocked by the one before and a heart more with Hilda, end in three of Ragnar's letters about the broken mail routes (Fog Point, the Skerries, the pass), which M15's regions will open.
- Up to three quests at a time. They last the day; finished quests and letters are saved, so the chain picks up the next day. Rewards: Coins (in the purse at once), friendship with the giver, letters. Anyone can carry a quest parcel in co-op; the quest belongs to whoever took it.
- Quest log (Tab or the 📜 button): quests on the go with their step and progress, those done today, and the letters to read. **?** marks where to bring a quest back. Letterboxes and the things to gather appear in town with a tag while you need them. The evening lists the quests done.
- Townsfolk: six new (Hilda, Juho, Rasmus, Elsa, Lumi, Veikko), each with a home, a routine, conversations and a quest. Two ferry visitors (Marit the bookseller, Albin the bird-watcher) are in town on about half the days. `tools/layout.py` places them, routes their walks (52 now) and keeps everyone clear of the shop stalls.
- Save v4 with a migration from v3 (`quests.done`, `letters`). Protocol v9: profiles carry finished quests; a `quest` event carries progress; the welcome carries everyone's quests so far.
- Tests: 206 Vitest (new `m14-quests.test.ts`: content is consistent, odd jobs on some days and the story whenever unlocked, three at a time, rank-gated quests, visitors on some days, bots finish a favour, a lost-address parcel and a round, "not today", the story continuing from the save with its letter, v3 to v4 migration, a guest doing a round online with both sides agreeing) and Playwright (! over Rasmus, accept, the quest log, the four letterboxes, ?, done with Coins in the purse).
- Not verified by me: how many **!** feel right in a busy town (odd jobs come on 60 % of days; the tags show within 40 m), and quest rewards against shop prices in real play.

## 2026-12-07 — M13 Shops and pets
Plan `docs/plans/M13-shops-and-pets.md`, from the agreed roadmap (walk-in shops, gear adds to rank moves, no pet for new couriers, existing saves keep the seal pup).
- Walk-in shops: three counters in town (`src/data/shops.json`), each a stall with a sign. The outfitter (Harbour, west) sells cosmetics, with five new ones. The courier supply (Harbour, by the post office) sells gear. The pet shop (Old Town, opens with Old Town) has the pets. Interact at a counter opens the shop beside the game; the day keeps going, and walking away or Esc closes it. Shops spend banked Coins (today's tips bank at sunset).
- Gear (`src/data/gear.json`), owned for good, adds to Perks on top of rank and Stamps, and works at once (also for guests, who predict with it): running shoes, pet whistle, insulated bag, padded box, storm umbrella, big satchel (a second small parcel rides in your satchel and is delivered from it). Some gear is stocked only from a rank.
- Pets (`src/data/pets.json`): no pet at the start. Harbour cat (fetches what you threw that nobody caught), seal pup (carries one), pelican (carries one, catches what you throw near it), corgi (carries two, an arrow on the ground points to their recipient), goat (pulls a two-person parcel alone). A pet adopted today comes along from tomorrow. In co-op every courier brings their own pet. The corgi, pelican and goat are built from primitives.
- The evening screen keeps a wardrobe: wear what you own and choose tomorrow's pet (or none).
- Save v3 with a migration from v2: pets leave the cosmetics; existing couriers keep the seal pup (and the cat if they bought it), with the one they wore chosen. Protocol v8: any number of pets in snapshots, and whose pet or satchel holds a parcel; profiles carry gear and the chosen pet.
- Tests: 195 Vitest (new `m13-shops-pets.test.ts`: migration, buying rules, gear perks, plans bring the chosen pets, satchel, seal, cat, corgi, goat, pelican, two couriers online each with their pet, guest gear mid-day, shop counters and the pet shop opening with Old Town) and Playwright (buy and wear a hat at the outfitter mid-day, buy shoes that work at once, adopt a corgi that comes along the next morning).
- Not verified by me: prices against real play (a first pet is meant to take 2–3 days), and how the shop panel feels with a gamepad (it is clicked or tapped; walking away closes it).

## 2026-12-07 — M12 Endless days and a purse
First milestone of the agreed enrichment roadmap (`docs/plans/roadmap-enrichment.md`; it supersedes `docs/plans/M12-busy-days.md`).
- Mail never runs out: the day's dawn parcels are unchanged, and a mail stream (`plan.stream`, its own random stream from the day seed) tops up the waiting mail whenever fewer than `mailTarget` parcels are undelivered (3 + couriers + half the team's rank above 1). The first arrives about 25 s in, then one every 18–36 s (scaled to the day length), until 93 % of the day. Each waits at its sender's counter, or at the post office when the counter is full or it came on the mail boat. A toast says who has something to send. The day still ends at sunset; mail that arrived during the day and is left over is not late mail.
- Due times: urgent dawn parcels are due at noon, and some stream parcels a few minutes after they arrive. They show as marks on the sun clock and in the prompt. On time doubles the tip and adds 1 Warmth; late costs a star.
- Chain bonus: a delivery within 30 s of your last builds a streak, ×1.2 per step up to ×2 tips.
- Purse: Coins (saved plus today's tips) under the Stamps, with a "+12" pop on each delivery and the chain bar. The results screen breaks the tips down (golden hour, due time, chain).
- Closed districts: a sign over each gate says how to open it ("🔒 Old Town · opens at rank 2 · Courier (10 Warmth + evening test)").
- Network: the host sends each arrival as a `mail` event; snapshots leave out parcels delivered more than 2 s ago, so they stay small on long days. Protocol v7. No save change.
- Tests: 184 Vitest (new `m12-mail.test.ts`: mail still waiting 13 minutes into a solo 900 s day with every parcel delivered as it comes, the purse equals the Coins saved, the same stream every time, nothing after 93 % of the day, guest and host agree on every arrival over a lossy link, due on time and late, chain and tip parts) and a Playwright check (purse, a mail toast, the gate sign).
- Not verified by me: pacing on a real day by hand (is 18–36 s between arrivals cozy or busy?), and how the gate sign reads at a distance.

## 2026-12-07 — Play-test fixes 3
From the user's third play test (walking looks natural; the far-off lights are gone).
- The interaction prompt ("Deliver to …") was hidden under the Stamp draft cards whenever a draft was waiting, which happens every third delivery. With a cart or a second parcel it was easy to have one pending, so the prompt seemed missing. The prompt now sits bottom-left, above the cards. On touch screens it stays at the top centre.
- The courier's modelled blush is hidden (it looked artificial). Townsfolk keep their own faces.

## 2026-12-07 — M11 Living town: routines and conversations
Plan `docs/plans/M11-living-town.md`, agreed with the user (counter, friendship, reply choices, difficulty curve next).
- Routines: the 17 townsfolk go about their day (`src/data/routines.json`: 32 haunts, 3–6 stops each, some only on market day, in snow, with the café restored, or by chance from the seed). `tools/layout.py` routes every walk a routine can make (40 routes) around everything solid and checks the haunts; everyone has stopped walking before the last tenth of the day. `sim/routines.ts` gives each person's position as a pure function of the day's schedule and sim time, so host and guests agree without sending positions. Nobody walks into a district the team hasn't opened.
- Delivering follows them: you deliver where the recipient is now, Secret parcels check who is near them now, and the carry prompt and tags say where they are ("fishing at the canal steps", "heading to the market").
- Conversations (`src/data/dialogue.json`): Interact next to a standing townsperson to chat. Lines are picked by what they are doing, the weather, the event, the time of day and your hearts (heart-3 stories). Some chats end in two replies, and they answer back. Gossip tells you where to find whoever you are carrying for, or what someone likes. Friendship: +1 for the first chat of the day, +1 for a kind reply, +1 when a sender hands you a parcel in person (it is left on their counter when they are out).
- Pairs chat in speech bubbles at lunch, passers-by greet you as you pass, and the person someone else is talking to shows "…".
- Townsfolk and passers-by are solid: walking into them stops you (before, a static townsperson could be walked into). Protocol v6 (chat in the snapshot); no save change (friendship already existed).
- Rendering fix (asked for with the plan review): the lights seen far off at a low camera angle were the sky dome clipped by the camera's far plane, the sky and clouds blooming, the occlusion cut-away punching through the ground, and fireflies spread over the whole map. Far plane 600, sky capped under the bloom threshold, cut-away never below the courier's feet, fireflies only near the courier at dusk.
- Tests: 178 Vitest (new `m11-living.test.ts`: same schedule on every client, everyone starts at home, routes clear of solids and on the ground for 8 seeds on the busiest day, settled before the last tenth of the day, never out of the open districts, market-day stops, delivery where they are and not at the empty door, pushed aside by a walking townsperson, line conditions, gossip about whoever you carry for, chat and reply friendship, in-person vs counter hand-over, bonds saved) and 30 Playwright (deliver to someone out and about, chat with a reply, two pages agree on every townsperson).
- Not verified by me: how the walking looks over a whole real-time day on a real GPU, whether the dialogue reads well at length, and balance (chats are worth up to 3 points a day per person).

## 2026-12-07 — Play-test fixes 2: faces, passers-by, doorsteps
From the user's second play test (plan in `docs/plans/playtest-2.md`).
- Faces and figures: townsfolk and passers-by get their own faces (eye style and colour, brows, mouth, lashes, lips, freckles, blush, nose, wrinkles, stubble), one of 10 hair styles, and a woman's or man's figure (skirt; broad shoulders and collar), built at runtime in `src/render/face.ts` from `npcs.json` (`look.figure`, `hairStyle`, `skirt`, `face`). Passers-by alternate women and men and vary by index. Tove's goggles are pushed up onto her forehead, and Pekka's headscarf no longer covers his face.
- Passers-by no longer walk through things: `tools/layout.py` routes them (A*, then line-of-sight shortcuts) around buildings, props, doorsteps, townsfolk, the parcels waiting with them, market stalls, bridge barriers and springboards, on ground only, and fails if any segment crosses something. The two canal-promenade walkers now stroll the west and east lawns.
- Doorsteps are solid: each door has a landing level with the plinth and a low step you can walk up (`tools/blender/town.py`, `town.glb` rebuilt, 2 colliders per building, 241 → 333 colliders). Noora, Liisa, Tove and Sanni stand a little further out.
- Tests: 161 Vitest (new `playtest2.test.ts`: walkers clear of every solid box on the busiest day and off the water, clear of hand-off slots, a doorstep per building, a courier climbs onto one). The smooth-running test's sideways start moved off a new doorstep.
- Not verified by me: how the faces read at normal camera distance on a real GPU, and whether the routed walkers' turns look natural.

## 2026-12-07 — Play-test fixes: camera, townsfolk, collisions, senders
From the user's play test. Not a milestone; plan agreed in chat (townsfolk hand parcels over), written up in `docs/plans/playtest-1.md`.
- Free camera: it only orbited while right-dragging, the right stick still snapped in 45° steps, and C both toggled it and dashed (so every dash flipped the camera). Now V toggles it; clicking the game captures the mouse (Esc frees it) so moving the mouse looks around; right-drag still works; the right stick looks smoothly.
- Telling people apart: each of the 17 townsfolk has headwear (chef hat, flat cap, captain's cap, top hat, straw hat, headscarf, bun, pigtails, beanie, beret, flower crown), face extras (glasses, beard, moustache, goggles), their own height and build, and their skin colour (it was never applied). Floating name tags (`src/render/labels.ts`): name and job up close, a gold "deliver here" tag and marker on whoever you carry for, a green tag on senders, other couriers' names. Gossip now tags everyone waiting for mail.
- Collisions: lamp posts, trees, benches, fences, signposts, the mailbox, bushes and flowerbeds (low enough to step on) have colliders (`tools/layout.py`, 133 → 241 colliders). Townsfolk have a body collider for the day (`planBoxes`). Passers-by nudge couriers aside through the character controller (`crowdPush`, a pure function of sim time; guests predict it from the host's time).
- Senders: parcels no longer lie on the ground; each waits with the townsperson who sends it (`senders` in `parcels.json`, hand-off slots in front of each townsperson in `testIsland.json`, up to 3 per sender, the rest and late mail at the post office). Interact to receive it ("Aino hands you the warm bread: please take it to Bram"), then deliver it to someone else. Protocol v5 (parcel flag `withSender`). Fixed test days (`?parcels=`) keep their ground spawns.
- Fixes found on the way: Eino faced the canal, so his hand-off spot was in the water; the layout script now checks every slot is clear, on land and in its owner's district. Plain white name tags bloomed into a glow under post-processing, so tags have darker backgrounds.
- Tests: 157 Vitest (new `playtest.test.ts`: senders, hand-over event, solid townsfolk and props, passers-by) and 27 Playwright (free camera by key, stick and mouse; receiving from a sender, the toast, walking into the recipient).
- Not verified by me: pointer-lock mouse look in a real browser (headless Chromium may not grant the lock; right-drag is tested), feel of the passers-by nudge, and whether the tags clutter busy streets.

## 2026-12-07 — M8 Depth, M9 Growth, M10 Mobile browsers
- Done in one session at the user's request (plans in `docs/plans/M8-*.md`, `M9-*.md`, `M10-*.md`, written but not reviewed before implementing). DESIGN.md gains M8–M10 and no longer lists mobile as out of scope.
- M8: secret parcels (refused while another NPC or a crowd walker is within 6 m of the recipient; the crowd is now a pure function of time in `sim/crowd.ts`), solo hand cart for two-person parcels (70 % speed, no jump or glide), districts gated by the team's best rank with walls and rope lines, heart shortcuts (plank, jetty, steps, ladder at 3 hearts), seven heart Stamps (5 hearts, personal drafts only), and an evening outfitter (`src/data/cosmetics.json`: outfits, hats, satchels, sled paint, umbrellas, cat pet) whose look reaches guests through the roster.
- M9: ranks 4 (double jump, wall kick) and 5 (gale dash on C / RB, gust riding); Hill, Lighthouse Cliffs and Island districts; restorations for bakery, sauna, ski hill, lighthouse (thins fog) and ferry pier, each rank-gated; 7 new NPCs (17 total) and 8 new parcels (24 total). Protocol v4 (31-byte players) and save v2 with a v1 migration.
- M10: touch controls (`src/input/touch.ts`: left stick, right-hand buttons filtered by rank, swipe camera; `?touch=1` forces them), tap-to-pick Stamp cards, responsive layout, no page zoom or scroll, low-quality rendering and pixel ratio ≤ 1.5 on touch devices.
- Tests: 151 Vitest (new `m8-depth`, `m9-growth`) and 25 Playwright (outfitter purchase survives a reload and is worn, a rank-5 day opens every district and dashes, a phone viewport walks with the touch stick, jumps and picks a Stamp by tapping). The M6 e2e save is now rank 2, since the café needs it.
- Not verified by me: real phones (only Chromium touch emulation), feel and balance of the new moves and prices, real multi-player sessions with the new districts.

## 2026-12-06 — M5 Run structure, M6 Persistence, M7 First playable town
- Done in one session at the user's request (three milestones; plans in `docs/plans/M5-*.md`, `M6-*.md`, `M7-*.md`, written but not reviewed before implementing).
- Default art style is now Lantern Diorama; the others stay in Settings.
- M5: `sim/dayplan.ts` plans a day from its seed (weather 40 % clear / 20 % fog / snow / gale, one of four events, parcels scaled 8/12/15/18 with 0/2/3/4 two-person parcels, recipients >12 m away, max 3 per person). Weather and events change the sim: snow = low grip + frozen canal you can walk on, gale = 3.5 m/s wind on gliders and throws, fog = short sight, market stalls and bridge barriers are solid, seagulls carry off parcels left lying for 6 s, lantern night doubles golden hour. Stamps (`src/data/stamps.json`, 10 + 3 synergies) fold into per-courier perks; drafts at day start and every 3rd delivery, picked with 1/2/3. New parcel traits: urgent (bonus before noon), alive (the kitten wriggles free), plus Butterfingers shield and Sweet Talk. Springboards, rank-gated glide (rank 2) and kick-sled (rank 3). Solo seal pup pet.
- M6: versioned saves (`src/save/`, v1 with a v0 migration): Warmth, Coins, friendship hearts with story lines, rank tests, late mail, town restoration (canal café: Noora the barista and coffee parcels). Evening screen; the next day starts in the same online session (protocol v3).
- M7: Old Town district (clock tower, houses on the hill, west bridge), 10 NPCs with outfits, 15 parcel types with their own meshes, 6 springboards, the café boarded/restored, day dressing (snow, wind streaks, gulls, stalls, lanterns), procedural music (pentatonic loop, waves, gulls) with a volume slider. 15-minute days by default.
- Fix found by the 4-player test: single parcels could spawn on top of two-person parcels (the spot lists overlap); single parcels now avoid two-person spots on days that have them.
- Tests: 126 Vitest (plans, Stamps, drafts, weather/events/traits, pet, saves, loopback host/guest plan agreement, next day, 4 couriers × three 900 s days online with 2 % loss, a solo bot finishing a 900 s day) and 22 Playwright (forecast differs by seed, draft pick, save survives reload with café + rank test + hearts, two pages play a day and start the next together). The M3 Playwright guest-prediction check now allows 2 hard resyncs (it flaked 1 in 3 at the old limit of 1 under headless software GL with the bigger town).
- CI fix: CI's headless browser renders at ~5–8 fps, and the fixed-step loop used to run at most 5 ticks per frame, so the day clock slowed below 12 fps and e2e days missed their timeouts. The loop now catches up to 0.5 s per frame (the sim costs well under 1 ms a tick); the host's input jitter buffer sizes itself from how bursty a guest's inputs arrive (still 2 frames at normal frame rates); keyboard taps shorter than a frame are latched for one tick. `E2E_CPU_THROTTLE=8` reproduces a slow runner locally. Two e2e steps held gamepad input for less than a frame (a 120 ms turn, 60 ms taps) and now hold it longer; the sofa step no longer assumes the host lifts first.
- Catching: holding Interact while a parcel flies in now catches it too (before, only a press in the last 0.25 s did). Easier at low frame rates; the catch is decided on the host only, so prediction is unaffected.
- E2E BroadcastChannel test transport: a peer now times out after 10 s of silence instead of 2 s (a slow runner can stall a page for seconds while loading the town); closing pages still leave at once via 'bye'. The M3 guest-prediction check keeps its limit of 2 hard resyncs at 10 fps or more and allows 12 below that, logging the measured fps.
- Known cost: at very low frame rates (under ~10 fps) a guest's input lag grows with the burst size, up to a few hundred ms.
- Left out of M5–M7 from DESIGN.md: secret parcel trait, cart, cosmetics shop, district rank-gating and shortcut gates; assets are in-house Blender models rather than Quaternius.
- Not verified by me: feel and balance (scaling, Stamp strength, prices, 15-minute pacing), real 4-player play over Trystero on real networks, real GPU performance with the larger town, how the music sounds.

## 2026-12-06 — Art/camera options
- Settings panel (gear button or Esc): free camera (C; right-drag orbit, wheel zoom; off = classic 45° snaps), see-through walls on/off (T), art style picker (1/2/3). Choices persist in localStorage.
- Courier eyes redone: smaller, flatter, one highlight and a lash line, no big white glints.
- Tests: 91 Vitest, 19 Playwright.

## 2026-12-06 — Art direction pass (three styles to evaluate)
- Real assets, generated in-house: `tools/blender/` builds `courier.glb` and `town.glb` headlessly with Blender as a Python module (`python -m venv /tmp/bpyenv && /tmp/bpyenv/bin/pip install bpy numpy`, then `/tmp/bpyenv/bin/python tools/blender/build_assets.py [courier|town]`). Procedural low-poly modelling, not hand-sculpted. Named materials are the contract: the game re-colours them per style.
- Town: `tools/layout.py` generates `src/data/town.json` (about 170 props, 73 hidden colliders, 25 chimneys, crowd paths) and tags `testIsland.json` with ground materials. Houses, shops, stalls, fountain, trees, lamps, bunting, boats, paved lanes, lawn tufts and flowers.
- Life (render-only, not synced between players): about 14 ambient villagers on loops, ducks, boats, chimney smoke, birds, petals/fireflies.
- Styles (`src/render/styles.ts`): Storybook, Cel Anime, Lantern Diorama. Press 1/2/3 in game, or `?style=storybook|cel|diorama` (remembered in localStorage). Other flags: `?fx=0|1` (post-processing), `?zoom=`, and `?tod=0..1` (force time of day, dev/e2e builds only). Screenshots in `docs/art/`.
- Renderer: toon materials, inverted-hull outlines, static batching, see-through cut-away between camera and courier, sky dome, bloom/tilt-shift/grade post. E2E builds use the low-quality path (no post).
- Gameplay side effect: houses and props now have colliders; tests that walk open ground use new start points.
- Tests: 90 Vitest and 19 Playwright pass. Not verified: real GPU/mobile performance (only software GL in headless), and the golden-hour look is only checked through forced `?tod=`.
- Next: pick a style, then M5 (plan first).

## 2026-12-06 — M4 Co-op verbs
- Throw and catch: hold Mouse / right trigger to charge, release to throw; a teammate within ±40° and 24 m is auto-aimed (speed solved, max 22 m/s, enough for the 14 m canal), otherwise 8–20 m/s along facing. Catch with Interact (0.25 s press buffer, ~2 m reach). Uncaught fragile parcels lose 0.3 condition; parcels that fall in the canal return to their spawn, soggy.
- Two-person carry (sofa): first Interact lifts one end (that courier waits), second Interact grabs the other. Speed x0.65, no gliding, 2.6 m tether so both must walk the same way; sofa sits between them and wobbles when velocities differ; either drops it, either delivers.
- Boost: stand still holding Interact for 0.3 s; a teammate within 1.4 m who jumps gets 13.5 m/s instead of 8.5.
- Temperature: hot/cold parcels drift to room temperature over `driftSeconds` (soup 50 s) and scale the star score; thermometer in the HUD.
- Level (data only): the ground is cut by a 14 m canal with a far-away bridge (x 42); Mrs Pip (soup) is across it, Old Bram (sofa) is not. Falling below y -3 respawns the courier. Parcel, NPC and level data in JSON; `?parcels=cake,soup,sofa` picks the day (default: cake + soup solo, plus the sofa with a friend).
- Parcels are host-owned analytic kinematics (ballistic flight, tether), not Rapier bodies as the doc sketched: deterministic and cheap to snapshot. No tumbling or stacking.
- Net: protocol v2 (player `boosting`/`throwCharge`, parcel `holder2`/`temperature`/`flying`; the start message carries the day's parcels). Guests predict their own carry/boost modifiers using the latest snapshot.
- Tests: 90 Vitest tests (throw/catch, flight, canal, sofa, boost, temperature, snapshot encoding, loopback relay and sofa at 150 ms); Playwright two-page run relays the soup across the canal (throw, catch, deliver) and carries the sofa to Old Bram at 150 ms, then compares results.
- Not verified by me: feel (throw range, sofa speed, boost height are first guesses), real network, real controller triggers, sound. Prediction while carrying uses a one-trip-old partner position, so soft corrections can show; the Playwright run tolerates teleports (hard resyncs) by design. No trajectory preview, no new sounds beyond blips.
- Next: M5 — plan first.

## 2026-12-06 — M3 Online, two players
- Host-authoritative star topology: the host runs the same sim as solo (solo = host with no transport); guests send inputs and render snapshots. Share link `?room=CODE` via the Invite button on the morning screen; the host starts the day.
- `src/net/`: `Transport` interface; Trystero (`@trystero-p2p`) for real play, in-memory loopback (virtual clock, latency/jitter/loss) for unit tests, BroadcastChannel for E2E only. Cloudflare STUN always; TURN credentials optional via a Worker (`worker/turn-credentials.js`, set `VITE_TURN_ENDPOINT`).
- Inputs: 10 B/frame, last 3 frames repeated in every packet, host jitter buffer (target 2, max 6 ticks). Snapshots: 20 Hz binary, 1 cm quantised, per-player input ack.
- Guest: prediction of its own courier with reconciliation (ignore <2 cm, soft blend up to 0.3 m, hard resync + replay beyond, eased visually); other players interpolated ~100 ms behind with an adaptive delay (max(100, 50 + jitter + 10) ms, capped 300).
- Renderer/HUD now read a `ViewState` so host and guest share one path.
- Measured over loopback at 150 ms one-way + 30 ms jitter: own courier max step 0.101 m/frame, 0 hard corrections; remote courier steps 0.097–0.103 m (std/mean 0.013).
- Tests: 74 unit tests (protocol, interpolation, session rig); Playwright two-page run over BroadcastChannel with 150 ms ± 20 ms simulated latency (lobby, start, both move, delivery, results on both, host leaves).
- Not verified by me: real Trystero signalling/relays, STUN/TURN and two different networks (not reachable from the build sandbox); subjective smoothness on real hardware; the TURN Worker is not deployed. Trystero 0.27 offers only one reliable ordered channel, so "unreliable" snapshots/inputs are really reliable (head-of-line blocking possible on bad links). Interact is confirmed after a round trip. Interpolation delay is adaptive (>= 100 ms), not fixed. Guests' "Play again" returns to the menu. Host leaving ends the day without saving (no saves until M6). Under shared-CPU headless GL the E2E allows one hard resync.
- M1/M2 manual checks (real controller at 60 fps, real 3-minute play) still open.
- Next: M4 — plan first.

## 2026-12-06 — Fix: running stutter
- Playtest report: the courier stuttered every now and then while running.
- Cause (measured in the sim): every tick the movement code asked Rapier's character controller to move slightly into the floor (gravity). With that downward nudge the controller returned zero horizontal movement for one tick about every 0.45 s, then the courier re-accelerated from 0. Any non-zero downward nudge reproduced it.
- Fix (`sim/players.ts`): while standing on the ground, request no vertical movement; snap-to-ground keeps the courier planted, and gravity applies again as soon as the ground is lost.
- Remaining: ~1 cm vertical blips every half second or so from the controller's ground snapping (about 1 px at the camera distance) and speed dips of up to ~3 %; left alone.
- Tests: `smooth-movement.test.ts` runs five paths (forward, diagonal, sideways, weaving, circling) and fails if speed ever drops below 90 % of walk speed. Two older tests had been passing by accident (one walked into the tower, one dropped a parcel onto its first step); they now use open ground.
- Not verified by me: that it feels smooth on your display and controller; frame pacing on real hardware.

## 2026-12-06 — M2 One delivery, one day
- Day clock (`sim/day.ts`): `dayLength` in seconds (test day 180 s, `?day=` override; real default `DAY_SECONDS = 900`), golden hour = last 20 %, day ends at sunset and freezes player input. Events (`pickup`, `drop`, `delivered`, `goldenHour`, `sunset`) are appended to `WorldState.events`; the UI reads them, so `sim/` stays DOM-free.
- Parcels (`sim/parcels.ts`): pick up / drop / deliver with Interact and Drop, one carried parcel per player. The cake is `fragile`: a hard landing while carrying damages it (gliding down or a normal jump is safe). `scoreDelivery` gives 0–3 stars from condition x temperature x timing (temperature and timing are placeholders until M4). Warmth = stars; tips = 5 per star, doubled in golden hour. Unfinished parcels are counted as late mail.
- Delivery dialogue is sim state (`PlayerState.scene`): Interact advances lines, movement is locked, the clock keeps running. Reactions come from `src/data/npcs.json` (2–3 lines per star rating, 0 stars is funny, not a fail).
- Seed (`?seed=`) is recorded and picks the recipient from the level's NPCs; with one NPC and no reaction variants yet, every seed currently plays the same.
- Sky and light (`render/sky.ts`) driven by the day fraction: cold blue by day, orange/pink in golden hour, dusk at sunset.
- UI (`src/ui/`): morning screen with Start (button, Enter, F or pad X), sun-arc clock with no countdown numbers, prompts with keyboard/gamepad glyphs, dialogue box, golden-hour banner with a Web Audio chime (no assets), fade, results screen with Play again.
- Tests: 47 Vitest unit tests (clock, scoring, pickup/drop/deliver, fall damage, golden-hour tips, a scripted full 180 s day that is deterministic per seed); Playwright covers the compressed 16 s day: morning, pickup, delivery, dialogue, golden hour, results.
- Not verified by me: a real 3-minute playthrough by a human, sound on real speakers, 60 fps on real hardware and a real controller. Scoring and sky colours are first guesses.
- Next: M3 — Online, two players (plan first).

## 2026-12-06 — M1 Courier moves
- Courier walks, jumps (coyote time + jump buffer) and glides (hold jump in air; fall speed capped) via a Rapier kinematic character controller; all tuning in `MOVEMENT` (`sim/players.ts`).
- `InputFrame` (world-space move vector + button bitmask) in `sim/input.ts`; `input/` turns keyboard, mouse and Gamepad API (standard mapping, polled each frame, radial deadzone) into frames. Camera-yaw steps (Q/E, right stick) are separate from sim input.
- Follow camera: 45° pitch, 10 m (14 m while gliding), critically damped ~0.15 s, 45° yaw snaps.
- Toon look: shared 4-step gradient `MeshToonMaterial` + `OutlineEffect`. The courier is a procedural placeholder (`render/character.ts`, `animator.ts`), not the KayKit model: GitHub access in the build environment was limited to this repo, so the pack could not be fetched. Swap only touches those two files.
- Test island (`src/data/testIsland.json`) with a stepped box tower; same data builds colliders and meshes.
- Tests: 27 Vitest unit tests; first Playwright smoke test (`npm run test:e2e`) with a mocked gamepad walks, teleports to the tower top, glides off and checks the fall-speed cap. CI runs it.
- Not verified by me: 60 fps on real hardware and a real physical controller (headless software GL only).
- Note: `window.__onni` debug hook exists in dev and `VITE_E2E` builds only.
- Next: M2 — One delivery, one day.

## 2026-12-06 — M0 Skeleton
- Vite + TypeScript (strict) + Three.js + Rapier; Vitest.
- `sim/` (rng, Rapier wrapper, world state) split from `render/`; architecture test and a DOM-free tsconfig for `sim/` enforce it.
- 60 Hz fixed-step loop with accumulator, step cap and render interpolation.
- A capsule drops onto a ground plane and rests there.
- GitHub Actions: typecheck, test, build on every push/PR; deploy to Pages from `main`.
- Not yet verified: the live Pages deploy (needs Pages source set to GitHub Actions and a push to `main`).
- Note: production bundle is ~4.9 MB (1.8 MB gzip), mostly inlined Rapier WASM; within the 15 MB load budget.
- Next: M1 — Courier moves (plan first).

## 2026-12-06
- Added `docs/DESIGN.md`, `CLAUDE.md`, `docs/plans/M0-skeleton.md` and this changelog.
