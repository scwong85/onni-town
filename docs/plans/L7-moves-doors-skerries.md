# L7: More to learn on your feet, doors you can see, and the Skerries

**Status: built, to be play-tested.**

**Asked for:** deeper levels of the movement skills and people to teach them; a fish fight with one button that says how you are doing; signs on houses you can go into, and a special one for home; and a way to open the Skerries, with errands, lessons and houses.

## 1. Moves

Gliding, the second jump and the dash each have three levels now. Levels 2 and 3 want practice (you get it by doing them, up to 40 points a day each) and hearts.

| Skill | With | Levels | What it does |
|---|---|---|---|
| Gliding | Albin | 3 | fall slower, steer better; then warm air over the roofs carries you up |
| The second jump | Lumi | 3 | jump higher; then a third jump |
| The dash | Bram | 3 | two in a row; then a kick off a wall gives you the dash back |
| The long line | Juho | 3 | a longer Hook; mail thrown much further; more speed when you let go, and mail hooked out of the air |
| Sledding | Matti, on the Hill | 2 | a faster sled; then on dry streets as well |
| Riding the wind | Arvo, on the Cliffs | 2 | three places where the wind lifts you; more of it in rain and storm |
| Tricks of the trade | Mei, in Chinatown | 2 | hand over mail without stopping; three short cuts |

## 2. The fish fight

One button, the one that throws the Hook: press when it tugs, hold to pull, let go to let it swim. A banner says what to do and whether you are doing it (✔ ✖).

## 3. Doors

A house you can go into has a sign, a mat, a ring of light on the step and an icon on the map. Your own home's sign is teal, with a house on it, and is seen from further off.

## 4. The Skerries

They are closed at first: not in the timetable, and nobody speaks of the people there. **From day 6 Halla has an errand.** An errand is a row of visits; some people need things brought. It stands in the notebook under *Errands*, and first in the list on the left.

| Errand | Opens with | Who | Bring | In the end |
|---|---|---|---|---|
| A boat to the Skerries | day 6 | Halla, Ole, Henrik, Arvo | 4 planks, 2 tar, 3 rope | the ferry sails the next morning, 160 🪙 |
| The first bag | the ferry | Brynja, Sune, Gunnar, Aava | – | a sou'wester (gear), 90 🪙 |
| The glass | the first bag | Ilse, Tuva | 2 felt | a lens, 60 🪙 |
| The bell | the first bag | Aava, Gunnar | 2 rope, 4 planks | a hand bell, 80 🪙 |
| Odd's fire | the first bag | Odd | 4 juniper, 2 salt | smoked fish, 60 🪙 |
| Night school | the glass | Pia, Ilse | 6 paper, 1 paint | a picture, 140 🪙; its last step wants a night in between |

**Eight people** live there. They talk, take presents, have birthdays, ask for things and get mail once the ferry sails. **Three teach**, two lessons each: Brynja (the tide), Ilse (lamps and lenses), Pia (the stars). **Three houses** to walk about in: the lamp room, Odd's smokehouse, the island school. A page of ten in the book.

## 5. Rules

- An errand never runs out, and nothing is lost by leaving it.
- What somebody asks you to bring can be bought, made or found in town. A test checks that.
- A teacher's errand comes before their lesson.
- Rules in `sim/living.ts` (`questsNow`, `questStep`, `stopsOpen`, `within`), content in `story/life/living.json` (`quests`, and `behind` on a bus stop) and `story/life/a-skerries.txt`. Bot: the busy one crosses within three weeks and has done all six within seven. Save version 36.
