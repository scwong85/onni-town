# Research: what platformers can teach our couriers (for review)

Status: **slices 1 and 2 built (2026-12-23), slice 2 waiting for a play test**: 3.1, 3.3, 3.4 and all five couriers' moves. As built, Siri's Stay up also makes her faster, and Bruno goes through crates and stalls (the town has no snowbanks to break). Slice 3 not started. No spoilers. The numbers about our game come from the code. The outside
sources were read as search excerpts, not full pages (the network here blocks them), so the lessons
below also lean on general knowledge of the games.

## 1. What makes the walk between two doors flat today

1. **Speed is thrown away.** Anything above walking pace is braked at 50 m/s² on the ground, so a 17 m/s dash is back to 6 m/s
   about 0.2 s after it ends. The Hook keeps 40% of its pull. No move sets up the next one.
2. **Only Siri has momentum.** Long Jump, dive and slide are hers. The other four walk and jump the same, and buy the same
   Glide, Double, Dash, Sled and Hook in the shop. Their differences start at the door, not on the way.
3. **How you came hardly counts.** Of the flourishes, five notice the manner of a delivery (long shot, from above,
   letterbox, swoop, pet), each for 10% of the tip and no star. The chain counts deliveries within 30 s, not moves.
4. **Mail switches moves off.** Fragile stops jumping, heavy stops gliding and dashing, cold stops the dash. That touches
   60 of 135 parcel types, and the answer is usually to walk.

## 2. What to borrow

| From | Lesson | For us |
|---|---|---|
| Mario Odyssey | The fun is building momentum and keeping it; the thrown cap does not stop him and is also a step to jump from | Let speed carry over; let the *parcel* be the cap |
| Sonic 3 & Knuckles | Rock-breaking let the team make routes only Knuckles could use | One town, a different best line for each courier |
| Tony Hawk | The manual and the revert linked separate tricks into one line; critics say it also made endless combos | A small linking move, with a cap |
| Crazy Taxi | The stunts on the way pay, not only the arrival | A delivery remembers how you got there |
| Celeste | Forgiveness: late jumps, early jumps, clipped corners, a softer top of the jump | We have the first two and the climb; add the rest |
| Death Stranding | The load changes how you walk | A trait should bend a move, not remove it |

## 3. The proposal

### 3.1 Everyone: keep your speed
- Speed above walking pace fades over about a second instead of at once.
- **Skip:** press jump just as you land and the speed stays. No new button.
- Downhill gives speed. Tap jump for a hop, hold it for the full height; the top of the jump hangs a little.

### 3.2 One move each, from the first day
| Courier | Move | How it works | The line they look for |
|---|---|---|---|
| **Ronja** | **Vault** | Runs over low walls, crates and benches without stopping, a little faster each time | Streets full of low things |
| **Kai** | **Pass** | Throws the parcel ahead, runs free while it flies, and gets a high jump for catching it in the air | Gaps and drops: throw across, then follow |
| **Wilma** | **Leapfrog** | Whistles a pet ahead and bounces off its back; the goat bounces higher than the corgi | Anywhere her pack can stand |
| **Bruno** | **Roll on** | Slow to start and wide in the turns, but the more he carries the longer he keeps his speed, and he goes through crates and snowbanks | Long straights and downhill |
| **Siri** | **Stay up** | Unchanged moves; a roof, wall or hook touched without landing in the street keeps her line going | Rooftops |

Kai's Pass is the strongest idea: with the parcel in the air his hands are empty, so heavy and fragile mail stop locking him.
Fragile still cracks if he misses. Vault builds on the climb (M31), Pass on throwing (he can already catch his own throw after 0.4 s), Roll on on the Bulldozer's charge.

### 3.3 The line
Moves since you picked up the parcel show as small words under *Deliver to* (Vault · Skip · Hook). **Three different moves and no
stop** before the hand-over is a *Fine line*: one star, at most three a day, like the animals. Repeating a move adds nothing, which
avoids the endless combo. Missing it costs nothing.

### 3.4 Mail that bends a move
Fragile may jump again, but a plain landing cracks it; a Skip, a climb, a glide or Kai's catch does not. This undoes part of an
earlier choice (M29); agreed 2026-12-23. As built, a small hop is safe too. Heavy and cold stay as they are for now.

### 3.5 The town
Each district gets one short line per courier, mostly by moving crates, walls and hooks that exist. Free play can later time them.

## 4. What to leave out
Trick buttons, combo multipliers, instant-fail jumps, a sixth shop skill, more percentage Stamps.

## 5. Risks
- **Kept speed on small streets and phones** may feel slippery. It must be tuned by hand; a bot cannot tell.
- **Siri** is already strong and gains least on purpose. If she still leads, the skip should be weaker for her.
- **Bots do not chain moves**, so the win rate will not show what a good player gains. The cap of three stars is the guard.
- **Co-op:** guests predict their own movement, so the new state goes in the snapshot and the protocol goes up.

## 6. Order
1. **Slice:** 3.1, Ronja's Vault, Kai's Pass, and the line, tuned in the Harbour and Old Town.
   *Done when* the same parcel is carried by a different way as Kai than as Ronja, without being told to.
2. Wilma, Bruno and Siri; lines in the other six districts.
3. Timed lines in free play.

This comes before the story slice (M40), as agreed, since the story's days are walked with the same feet.

## Sources
- [Mario, Sonic, and the Economy of Motion](https://twobuttoncrew.com/2017/12/24/mario-sonic-and-the-economy-of-motion/); [Odyssey jumps guide](https://www.pocketgamer.com/super-mario-odyssey/super-mario-odyssey-tips-and-tricks-guide-to-marios-jumps-new-and-old/); [Game Maker's Toolkit transcript](https://amara.org/subtitles/FdY2wmfG1zgC/en/1/download/How%20to%20Turn%20Movement%20into%20a%20Game%20Mechanic.en.txt)
- [Sonic 3 interview, GamesRadar](https://gamesradar.com/30-years-later-sonic-the-hedgehog-3-is-still-a-stone-cold-classic-we-wanted-to-make-the-third-game-more-epic-than-sonic-2); [Sonic 3 & Knuckles design lessons](https://www.gamedeveloper.com/design/sonic-3-knuckles-design-lessons-in-transition-travel-and-pantomime)
- [How the manual ruined Tony Hawk](https://www.osftw.com/features/1547/how-the-manual-ruined-tony-hawks-pro-skater); [Revert, Giant Bomb](https://giantbomb.com/wiki/Concepts/Revert)
- [Crazy Taxi, Wikipedia](https://en.wikipedia.com/wiki/Crazy_Taxi_(video_game)); [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html); [A design discussion on Death Stranding](https://www.gamedeveloper.com/design/a-design-discussion-on-death-stranding)
