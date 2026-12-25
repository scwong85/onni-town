# Research: could you play without steering, or in turns? (for review)

Status: **research, 2026-12-25; nothing here is built.** No spoilers.
How far to trust it: the numbers in section 2 are measured in our own game. The notes on other games come from search extracts; the
full articles could not be opened from here. Design ideas in sections 3 and 4 are mine.

## 1. Short answer

- **Turn-based: yes, and it fits.** Mail is a planning problem already, and the five couriers read like pieces on a board. It should be its own mode, not a switch on the game we have.
- **Passive: yes, but as a helper.** Couriers you leave at home can work while you play. A game that only runs by itself would leave out what we have built most of: the moves.
- **First step: a plain, playable day in turns,** to see if it is fun before any 3D work.

## 2. Is there a puzzle in our mail?

I took the first eight parcels of 32 real round days (Ronja, 16 seeds, days 2 and 4), with real walking routes and room for three parcels.

| How the stops are ordered | Walked, on average |
|---|---|
| The best possible order | 460 m |
| Always the nearest stop next | 588 m |
| Any order | 957 m |

- On a typical day "nearest next" walks **26% further** than the best order (from 9% to 53% on most days).
- It was as good as the best plan on **1 day of 32**.

So the obvious plan is decent and almost never the best. That is what a turn-based puzzle needs. This is with one courier and no due
times, weather or special moves. About 4% of the walks had no full route and are estimates. It does not show that it is *fun*.

**What the game has already:** the Dispatch board (Wilma's Dispatcher subclass), which stops the clock, lets you pick a sender on a map
and sends a pet to do the rest; route finding for pets and for people in cut scenes; a day that comes out the same from the same seed.
**What it lacks:** couriers who can play by themselves. The test bots teleport.

## 3. What other games show

| Game | What it does | For us |
|---|---|---|
| [Thurn and Taxis](https://rulespal.com/thurn-and-taxis/rulebook) (board game about the post) | Each turn: take a city card, add a city to your route. Can't add one? You lose the route. | Mail works as a turn-based game, and "one more stop, or cash in?" is a good question every turn |
| [Into the Breach](https://kotaku.com/into-the-breach-the-kotaku-review-1823365331) | Small 8x8 maps, and you see what is coming before you move. The designers [gave up cool ideas for clarity](https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-). | Show the coming mail and weather. Few pieces, small numbers |
| [Dorfromantik](https://www.gamedeveloper.com/disciplines/sparking-joy-through-tile-placement-in-idyllic-village-builder-i-dorfromantik-i-) | Calm tile placing; the high score is there for those who want it | Turns suit a cozy game; the score can be the pressure |
| [Loop Hero](https://www.pcgamer.com/best-design-2021-loop-hero/) | The hero walks alone and you place the world. [One critic](https://game-wisdom.com/?p=26046) found that no control made him play it safe. | Watching is fine if there are real choices. Reward the bold one |
| [Lake](https://www.whitethorngames.com/lake/accessibility) (delivering mail by truck) | An autopilot, as an option. Some reviewers liked it, others preferred to drive. | Walking by itself is a comfort option, not a mode |
| [Rusty's Retirement](https://en.wikipedia.org/wiki/Rusty%27s_Retirement) | An idle farm along the bottom of the screen; 550,000 sold by July 2025 | People want this, but it was built for it from the start |
| [Death Stranding 2](https://www.sportskeeda.com/esports/how-bulk-delivery-penalty-work-death-stranding-2) | Porters deliver for you, for most of the reward | Helpers can sit beside playing yourself |
| [X-COM: Apocalypse, Fallout Tactics, Arcanum](https://en.wikipedia.org/wiki/Timekeeping_in_games) | Real time or turns as a setting; Arcanum's modes were criticised as poorly balanced | Don't make turns a switch on the same rules |

## 4. Four ways to do it

| | What you do | Size | My view |
|---|---|---|---|
| **A. Auto-walk** | Tap a person; your courier walks there and hands over | Small to medium | Good for phones and tired evenings. No roofs or tricks, so playing yourself stays better |
| **B. Couriers at work** | In the morning, give each courier you left at home a district. In the evening they come back with coins and a short story | Small | **The best passive part.** Goes well with "one courier on duty" |
| **C. The Sorting Table** | A day in turns, with all your couriers as pieces | Large, but testable small | **The best new way to play** |
| **D. Live dispatcher** | Real time: you order couriers about on the map | Large | Skip. Needs self-playing couriers, and it is the busiest to play |

**Not recommended:** real-world timers ("come back in four hours") and rewards for being away. They turn a cozy game into a chore.

### C in detail: a day at the Sorting Table

You look down on the town as a board: about 20 stops joined by streets. A day is **eight turns**, one for each hour.

1. **See what's coming:** the mail and weather for this hour and the next.
2. **Give orders:** each of three couriers gets two steps. A step is walk to the next stop, pick up, or hand over.
3. **Play the hour:** they all move at once, and the town shows it. Then the next hour. Nothing is timed; you can take back an order until you press go.

| Piece | Rule | From today's game |
|---|---|---|
| **Ronja** | A hand-over right after another costs no step | Her chain |
| **Kai** | Hands over to the next stop without going there | Air Mail |
| **Wilma** | Sends a pet with a parcel; it arrives by itself two hours later | Send |
| **Bruno** | Carries three and anything heavy; everyone else carries one or two | Tower Carry |
| **Siri** | Crosses water and roofs, where there is no street; carries one | Stay up, Drop-off |

- **The choice every turn:** the safe parcel here, or the two that would link up if you get there in time?
- **Teamwork:** couriers on the same stop can pass parcels on, so Bruno can bring them and Kai throw them.
- **Trouble you can see:** ice closes a street next hour, a hot pie loses a star each hour.
- **Length:** a day in turns should take about five minutes, and you can stop after any turn. I have not tested that.

**Why it suits us:** the couriers differ by rule and not by finger skill, so it is also a way in for people who find the moves hard. It
is good on a phone. **What it costs:** new rules, a new screen, its own balance and tests. It would earn no Ascension or round records.

## 5. What I would do

1. **Test day (small).** One day of C on a flat map with simple pieces: three couriers, eight turns, no 3D and no saving. *Question: do you want to play a second day at once?*
2. **If yes:** all five couriers, weather, a week of five days, and the hour played out in the 3D town.
3. **If no:** stop there. Build B with "one courier on duty", and A if you play on a phone.

**Risks:** it splits our time between two games; the test day keeps that cheap. Best plans may feel like homework; if so, fewer stops and more surprises.

## 6. Questions for you

1. What is it for: resting while something runs (B, A), or thinking without needing quick fingers (C)?
2. The test day before, or after, "one courier on duty"?
