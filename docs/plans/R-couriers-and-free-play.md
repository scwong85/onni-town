# Research: is each courier distinct, and what does free play need? (for review)

Status: **research, 2026-12-25; nothing in section 3 or 4 is built.** No spoilers. Numbers come from the code and from bots.
The bots deliver, throw, drop, stack and send pets, but they do not chain movement moves, do not use Ronja's post slot, and cannot
tell what is fun. A win rate from 16 rounds is good to about ±12 points; the free-play rows are the mean of 6 days.

## 1. Short answer

- **In rounds: yes for four, not enough for Ronja.** Each courier moves differently, and Kai, Siri, Bruno and Wilma also *deliver* differently. The mail and the map treat all five the same, so the difference stops at the door and on the way there.
- **In free play: no.** You hire all five, get every kit at once and none of the trade-offs. After that every player is the same courier. This is the biggest thing to fix.

## 2. What I measured

### Rounds (typical bot, no Ascension / Ascension 5)

| | How mail gets delivered | Rounds won at A0 | at A5 |
|---|---|---|---|
| Ronja | 100% by hand | 81% | 63% |
| Kai | 71% thrown, 29% by hand | 88% | 81% |
| Wilma | 27% by pets, the rest by hand | **50%** | **19%** |
| Bruno | 79% by hand, 21% off the stack in passing | 75% | 63% |
| Siri | 84% dropped from the air | 94% | 56% |

What keeps them apart: own move, own hand-over, 26 to 32 own Stamps, two subclasses that change a button.

What makes them alike:
1. **The same mail.** One seed gives everyone nearly the same parcels and people. Kai's day swaps the two-person parcel, and each has one challenge parcel a round. That is all.
2. **The same first Stamp.** All five have a common Stamp "the chain timer is 10 s longer" under five names. It is what the bot picks most for Ronja, Kai and Siri.
3. **Legendaries are only numbers.** All ten give percentages (throw further, tip more). The rarest Stamp should change how you play.
4. **Ronja has no way of delivering that shows.** Her post slot needs a small letter, a letterbox and someone at home.

**Wilma is weak, not dull.** She is 25 to 60 points behind the others. She walks 10% slower and the heavy mail is closed to her.

### Free play (typical bot, one day, corgi along, clear weather)

| Hired | Deliveries | Coins | How |
|---|---|---|---|
| Nobody | 10 | 380 | by hand |
| Ronja | 11 | 435 | by hand |
| Kai | 10 | 490 | 70% thrown |
| Wilma | 15 | 507 | 40% by pets |
| Bruno | 13 | 601 | by hand |
| Siri | 10 | 522 | 84% dropped |
| **All five** | 15 | 692 | a bit of everything |
| All five and eight good Stamps | 16 | **2,001** | a bit of everything |

- All five cost 1,500 coins together: about four days' tips.
- With eight good Stamps a day pays 2,001. A rare Stamp costs 160, and the dearest gear 1,500. **Coins stop mattering early.**
- Restoring the whole town takes 775 Warmth, at 26 to 61 a day. The 31 quests, ten animals and eight challenges are each done once. **After that only the Stamp collection is left,** and nothing asks you to play *well*.

## 3. Free play: what I would do, in order

1. **Choose who is on duty each morning.** One hired courier, whole: their kit, their look, *and* their trade-off and subclasses. A second one lends only their move. Everything stays collected; what you equip follows who is on duty. Five couriers become five ways to spend a day.
   *Cost: medium. Risk: people who like having everything lose it, so keep "Everyone" as a choice that pays less.*
2. **Timed routes.** One line through each district for each courier (start with one each: five), with bronze, silver and gold, your own ghost to race and a best time that is kept. This gives the moves a use, and free play a reason to come back. It is slice 3 of `R-platformer-moves.md`.
   *Cost: medium. No clock pressure in the normal day.*
3. **Requests that suit who is on duty.** Two a day: "throw it up to my balcony" (Kai), "the whole piano, please" (Bruno), "no footprints on my new floor" (Siri). *Cost: small; also works in rounds.*
4. **Hard days by choice.** At dawn you may take a gale, a blackout or double mail for more pay. *Cost: small.* It gives coins and good Stamps something to be for.
5. **Something to save up for.** Things for the home and the town that cost thousands. *Cost: small, mostly art.*

## 4. Rounds: what I would do, in order

1. **Requests for the courier,** as above: one or two parcels a day that ask for their way.
2. **Ronja's own delivery.** Let her hand over while running past, once her chain is at three or more. "Never stops" fits her Vault and her chain.
3. **Help Wilma.** First take away the 10% slower walk and measure again.
4. **Ten legendaries that change a rule** instead of a number.
5. **Five different first Stamps** instead of the same timer five times.

## 5. Fixed while looking

- Hiring Bruno cut *all* your throws to 3 m in free play. It no longer does.

## 6. Questions for you

1. Free play: one courier on duty each day, with "Everyone" as an easier choice? *I recommend yes.*
2. Which first: on-duty couriers, or timed routes? *I recommend on duty: the routes are better once couriers differ.*
3. Is Wilma hard for you too, or only for the bot?
