# Onni town — the guide

*What the game is, how to play it, every rule and unlock, and how to keep building it.*

**Looking for one courier?** [`docs/COURIERS.md`](COURIERS.md) has a page on each: what they do, which button does it on keyboard, controller and phone, both subclasses, and how to play them well.

This guide has three parts. **Part 1** is for players: what the game is and how to win a round. **Part 2** is the reference: every courier, Stamp, combo, unlock and number. **Part 3** is for developers: how the code is laid out and how to add content. The tables in Part 2 are generated from the game's JSON data (`python3 tools/gen_help.py`), so they match the game exactly.

> Source of truth for scope and history: `docs/DESIGN.md` (the original design, partly superseded), `docs/plans/` (one plan per milestone) and `CHANGELOG.md` (what actually shipped). Where this guide and the data disagree, the data wins.

## Contents

1. [What the game is](#1-what-the-game-is)
2. [How to play](#2-how-to-play)
3. [A round, day by day](#3-a-round-day-by-day)
4. [Delivering well](#4-delivering-well)
5. [Couriers and subclasses](#5-couriers-and-subclasses)
6. [Stamps, synergies and combos](#6-stamps-synergies-and-combos)
7. [Shop and economy](#7-shop-and-economy)
8. [Ascension: the climb](#8-ascension-the-climb)
9. [Unlock conditions](#9-unlock-conditions)
10. [Day cards, turf and festivals](#10-day-cards-turf-and-festivals)
11. [Pets, gear and cosmetics](#11-pets-gear-and-cosmetics), and [Home](#home)
12. [The town, townsfolk and quests](#12-the-town-townsfolk-and-quests)
13. [Records: album, badges, commissions, trophies](#13-records-album-badges-commissions-trophies)
14. [Controls](#14-controls)
15. [Co-op and online play](#15-co-op-and-online-play), [Town life](#town-life), [Story mode](#story-mode) and [Free play](#free-play)
16. [Saves, options and URL switches](#16-saves-options-and-url-switches)
17. [Developer guide](#17-developer-guide)
18. [Cookbook: adding content](#18-cookbook-adding-content)
19. [Testing, balance, CI and deploy](#19-testing-balance-ci-and-deploy)
20. [Art pipeline](#20-art-pipeline)
21. [Roadmap and ideas](#21-roadmap-and-ideas)

---

# Part 1: Playing

## 1. What the game is

Onni town is a cozy 3D delivery roguelite that runs in the browser, for 1 to 4 players (online over WebRTC, no server needed). You are a courier in a small harbour town with a village up the coast and, across the strait, a chain of islets, the Skerries, and behind the Hill a lantern-lit hill town, Chinatown. Parcels and letters appear all day; you carry, throw and hand them over to the right townsperson before they spoil, break or run late.

It is a **roguelite**: you play *rounds* of five days. During a round you build a **book of Stamps** (passive perks, like cards in a deckbuilder). You choose a courier, pick Stamps, adapt to the day's weather and event, and meet each day's **star goal**; the Festival on day 5 has a star target that decides the round. Winning a round unlocks more Stamps, higher **Ascension** levels (harder rules), cosmetics and town trophies.

There are three ways to play, side by side on the title screen (under them: Wardrobe, Album, Commissions, *How to play* and *Settings*; *Continue run* stands on top while a round is under way):

| Mode | What it is |
|---|---|
| **Rounds** | Five days with one courier, a book of Stamps and a star goal each day. Solo. |
| **Town life** | A life of your own over the post office: the mail in the morning, and then skills, friends, crafts and your own home. Solo. |
| **Origin stories** | Five written stories, one for each courier, with choices and a skill tree. Solo. |

**Free play** is hidden for now: Town life takes its place. Everything this guide says about it still works with `?mode=endless` at the end of the address, and `?free=1` brings its buttons back to the title (Free play, Home, Field book, Challenges). It is also the only mode that can be played online.

The pillars:

- **Cozy, not stressful.** No game-over screen that punishes you: every round plays all five days, and a lost round simply ends.
- **Delivery is physical.** You really carry, throw, glide, sled and drop parcels. Fragile, heavy, hot, cold, urgent, secret and alive parcels each change how you move.
- **Builds matter.** Five couriers, ten subclasses, 227 Stamps and 36 combos make every round different.
- **Co-op is the same game.** Solo is the host code with zero guests; there is one code path.

## 2. How to play

**First time?** A small *Quick start* card shows the controls for your device (phone, keyboard or controller); *More help* opens the full guide (controls, the screen, delivering, days, Stamps, subclasses). After that the game points things out as they come up: a pulsing outline and a one-line tip the first time you carry a parcel (the *Deliver to* card), see the day clock, deliver, pick a Stamp, enter the shop, get a subclass bonus or reach golden hour. Reopen the full guide from the title screen (*How to play*) or Settings → Game.

**On screen:** the *day clock* and the *Deliver to* card are at the top centre. The clock shows the part of the day (Morning, Midday, Afternoon, Golden hour), how many minutes are left and red marks for parcels with a due time. The card names who the parcel you follow is for, with an arrow and the distance; tap or click it (or press the follow key) to switch parcel.

**Messages come in three sizes.** Small news (coins, a pet's errand, new mail, a parcel handed to you) floats up over your courier and fades. Things to read (a sender's words, a favour, a warning) are a note at the top. Big moments (golden hour, a happening, where today's mail waits, a bottle's story) take the slot under the *Deliver to* card, one at a time. While you walk, only the clock, the *Deliver to* card, the edge arrows and one message stay fully visible: the purse, day info, delivery list, a prompt with nothing to press and the corner buttons fade until you stop.

**A quieter screen while you walk:** coins, the day info, the wish chip and the Stamp bar fade while your courier moves and come back when you stop (coins stay bright while a chain runs). The controls line shows at the start of your first days and when you stand still. *Settings → Accessibility → Keep the HUD bright while walking* turns the fading off.

**A single delivery**

1. Pick up a parcel at the post office or at a sender's counter (walk up, press Interact).
2. The HUD shows who it is for. Press the follow key (R) for an arrow to the recipient, or open the map (M).
3. Carry it there and press Interact next to them, or throw it into their arms.
4. You get a **tip** in Coins, a 1–3 ★ rating (in a round, the stars are the score; in free play they become **Warmth**) and a few *flourish* lines ("Still warm!", "Right on time!"). "Warm mail" in Stamp text means a hot or cold parcel handed over while still at its temperature (the "Still warm!" line).

**Moving**: walk, jump, glide with an umbrella (hold jump in the air), sled downhill (Shift/LT), gale-dash (C/RB), cast the Mail Hook (V/Y). Which skills you start with depends on your courier and your Skill Stamps (in free play, on your rank). [`COURIERS.md`](COURIERS.md#2-moving-what-everyone-can-do) has every move with its numbers.

**Keep your speed**: whatever you have above running pace (from a dash, the Hook, a sled, a vault or stairs going down) fades over about a second while you keep running that way. Let go of the stick or turn sharply and you brake as usual. **Hop and jump**: tap jump for a small hop, hold it for the full height. **Skip**: jump again just as you land, on the move.

**Vault (Ronja)**: run straight at a low wall, bench or crate and she springs off it into a long, fast leap, far enough to clear the next one. It takes things 0.35–1.3 m high that she could vault from the ground; higher ones she climbs. Crates stand along the streets in every district. Not with heavy mail or the hand cart. Everyone else climbs, which takes a blink.

**Pass (Kai)**: tap Throw while running (a quick tap; holding it is a normal throw) and the parcel flies on ahead. While it is in the air a **Jump!** marker shows: jump, and the catch throws you up high and gives back your double jump. It works when the recipient is more than a few steps away or not in front of you. Run on under it without jumping and it drops into your hands.

**Leapfrog (Wilma)**: jump at a run and a pet at heel runs ahead to where you will come down. When **Jump!** shows over it, press Jump again: you bounce off its back, twice to three times as high as a jump, and on at 9.5 m/s. The goat and the reindeer bounce highest, so one of them goes first if it is with you. Keep pressing (or hold Jump, if you have no umbrella) to go from bounce to bounce. Press nothing and it is a plain jump. Not with a heavy parcel or fragile mail in your hands or satchel; a pet out on an errand cannot help.

**Roll on (Bruno)**: keep running and he builds up to 10 m/s in a little over a second; the *Roll on* bar shows it. Rolling, he turns wide (a sharp turn slows him down), crowds make way and he goes straight through crates and stalls (**Roll through!** shows over the next one). Let go to stop; the roll waits a moment for him, longer for each parcel he carries, so he picks his speed up again after a hand-over. Tower gives up breaking things, garden fences stay for Juggernaut, and the hand cart is too heavy to roll with.

**Stay up (Siri)**: every touch above the street (a roof, a stall, a crate, a wall kick, a hook) makes her faster, three times (2.5 m/s, then 1 and 1), up to 10 m/s, and gives back her double jump (and her dash, except from a wall). Her wall kick goes higher too; when **Kick!** shows, press Jump. Landing in the street ends it. Not with heavy mail.

**A fine line**: the moves you make since picking the mail up show on the Deliver-to card (*Vault · Skip · Hook*). Three different ones, without standing still for a second, make a fine line: that delivery scores +1 ★. Three a day at most, and each needs a move the paid ones did not have. The moves: Vault, Skip, Pass, Hook, Climb, Glide, Dash, Double jump, Wall kick, Sled, Spring, Dive, Leapfrog, Roll on, Stay up.

**Climbing**: everyone climbs. Walk into a ledge 0.35–1.3 m high (a low wall, a crate, a quay edge) and the courier pulls up onto it almost at once (about 0.2 s). Jump at a wall a little too high and you catch the edge in the air instead (up to about 2.2 m above the ground or above where you last stood; the cliffs still need a double jump). Come down no more than 35 cm below an edge and you pull yourself up. Fragile mail does not stop a climb, and it never cracks on one. A stack climbs a little slower (0.35 s) and wobbles as it goes. Two-person parcels and the hand cart cannot climb. A climb gives back the air jump and the dash.

**Mail Hook**: press V, right click or Y (the Hook button on a phone). The line goes the way you face, up to 16 m, to a brass ring on a roof eave, lamp or tower, or to a loose parcel, which comes to your hands. **Keep steering and the hook slings you on** at 10 m/s the way the stick points: straight on, over the roof, or round a corner. Let go of the stick to be set down on the roof instead. An umbrella carries the sling further, and pressing the Hook again in the air goes straight to the next ring. Jump lets go early and slings you too. A sling ends in a drop, so with fragile mail glide down or skip. **What you would catch** has a bright ring and a marker with the key, with an arrow when it is off the screen; on a phone the Hook button glows (and dims when there is nothing to catch). Heavy parcels and the hand cart keep your feet on the ground. In rounds it is a skill you buy in the shop; in free play it comes at rank 2; in a story it is a skill in the tree. Siri is slung 20% faster, Bruno reaches less far but reels parcels from further, and Kai catches parcels in the air.

**Bargains**: a Stamp that changes a rule and costs something. The round's shop always shows one, and a book holds two at most (section 6).

**Swoop (skill)**: with Gale Dash, buy Swoop in the shop. Dash past a parcel's recipient (within 1.8 m) and they take what is in your hands, on the ground or in the air; you get the dash back. Not from the satchel, the stack or the cart. Siri can buy it from the start.

**Throwing**: hold the throw button, aim the arc, release. A parcel that lands in the recipient's arms counts as delivered (Kai's Air Mail makes this a signature). Throwing far, accurately and at speed earns *Long shot* and *Perfect* bonuses. Heavy parcels cannot be thrown far; fragile ones crack if they land hard.

**Stamps**: your passive perks. You pick one before day 1 and one after every third delivery, buy more in the evening shop, and may find them as rewards. The book has a limited number of *pages* (see section 6).

## 3. A round, day by day

**Day three is not like the others.** On top of its mail, it holds one of three jobs:

- **Climb:** take a parcel up to someone waiting at the top.
- **Storm:** mail lies about and the water takes it one by one; save at least three of five.
- **Hand-over:** the parcel has to come down a line. Press the use key to ask a neighbour to stand where you are (no gap longer than 12 m; a pelican or otter adds 4 m), then take it to the start of the line.

In free play the title screen's **Challenges** (with `?free=1`) hold eight harder ones, one for each district:

| Challenge | District | Kind of day | Mail | Weather |
|---|---|---|---|---|
| Halla's quay | Harbour | Hand-over | Urgent | Gale |
| Mrs Pip's canal | Old Town | Storm | Secret | Gale |
| Liisa's stairs | The Hill | Climb | Heavy | Snow |
| Meri's cliffs | Lighthouse cliffs | Climb | Fragile | Any |
| Olli's storm | The Island | Storm | Wet and urgent | Any |
| Maja's fog | Fog Point | Storm | Cold | Fog |
| Brynja's boardwalk | The Skerries | Hand-over | Fragile | Gale |
| Mei's chain | Chinatown | Hand-over | Hot | Any |

Mrs Pip's, Liisa's, Maja's and Brynja's begin where they are; the others at the Harbour. Every district is open for a challenge, even one you haven't opened yet. Passing one puts its postmark on your satchel; try again any time.

A round is **5 days of 300 seconds** each.

| Phase | What happens |
|---|---|
| Dawn pick (day 1) | Choose 1 of 3 Stamps. (Skipped at A10+.) |
| Briefing | Today's day card: weather, event, the star goal (or the Festival's target), districts in focus, and which couriers it favours. |
| Day | Deliver. Mail keeps arriving. After every third delivery, pick a Stamp or skip it for 10 coins. Golden hour (the last sixth of the day) pays extra. |
| Results | Stars against the day's goal, bonus ★ at sunset, ★ lost (from A4 and A13). |
| Shop | Spend Coins (Stamps, skills, pets, gear, snacks, bindings; remove or reroll Stamps). |
| Tomorrow | Choose between two day cards. |

**Early days stay close to home.** On days 1 and 2 all the mail is to and from the Harbour and one neighbouring district from the day card (the briefing shows the two), and the first two days never draw a region run. From day 3 the whole map is in play.

**Every day dawns somewhere else.** Day 1 starts in the Harbour; after that each day starts in a district (the briefing says *Dawn in Old Town*, *at Fog Point*...), never the one you started yesterday in. A day card with a place of its own dawns there (Kite Hill on the Hill, the Skerries run at the ferry stop); the five weather cards (Sunny rounds, Quiet Sunday, Market rush, Fog morning, First snow) dawn in a district drawn for the day. Tomorrow's two cards always dawn in two different districts, so the card you pick also picks where you wake up. A region (Fog Point, the Skerries, Chinatown) can be a start only once its route is restored, and the cliffs and the Island only for couriers who can reach them. On days 3 and 4 the mail stays near: parcels wait in, and go to, the start's district and the districts on foot from it (the ring), with one far errand a day (a bus or ferry away, paid by its tier). Whatever does not fit at the senders' counters waits with the district's own post (Halla in the Harbour; Mrs Pip in Old Town, Liisa on the Hill, Meri at the cliffs, Olli on the Island, Maja at Fog Point, Brynja on the Skerries, Mei in Chinatown). A fall into the canal puts you back at the day's start. The Festival keeps the whole town. In free play from day 6 days rotate through the open districts too.

**Day 5 is the Festival**: a special event with its own rules and a star target. Meet it and you win the round; miss it and the round is lost. Days 1–4 never end a round.

**Stars.** Each delivery scores its 1–3 ★, plus **bonus ★**: +1 in golden hour, +1 on time (urgent mail), +1 in Early Bird's first 30 s, and some cards add +1 on every 4th or 5th delivery (the Wedding doubles every delivery's stars). Some Stamps add bonus ★ at sunset (for example Ronja's Signature Required, +1 for every three 3-star deliveries).

**Goals.** Days 1–4 have a star goal: **16, 32, 36, 40**. Meeting it pays the day card's coins; missing it costs only those coins. The Festival's target is on its card (about **40**; the Wedding **60**). Ascension raises them. Breakages cost stars only from A4, and mail left at sunset only from A13.

**Day-5 reward**: winning the round pays *post stamps* (a meta currency; see section 9), grows with Ascension level (`10 + 2 × level`).

## 4. Delivering well

**Parcel traits**:

<!-- BEGIN:parcels -->
135 parcel definitions. Sizes: small 81, medium 38, duo 8, large 8. Traits: fragile 27, heavy 26, hot 21, cold 16, urgent 12, secret 10, alive 8, wet 3.
<!-- END:parcels -->

| Trait | What it means |
|---|---|
| Fragile | While you carry it (hands, stack, satchel; not a pet) land softly: a full jump's landing cracks it. A small hop, a glide, a climb, a vault or a skip does not. Drops, hard throws and bumps crack it too: one star less per crack, shown on the Deliver-to card. Three cracks break it, and it goes back to its sender for a fresh one, with no tip (in a round from A4, a break takes 2 ★ off the day). Pays ×1.5 for the care. With Dry Bag, Featherfall or Paper Wings a jump's landing never cracks it. |
| Heavy | Slows you; cannot be thrown far. Bruno ignores the slowdown. |
| Hot / Cold | Its temperature drifts toward the air's, shown as three puffs (♨ or ❄) on the Deliver-to card. Three stars while a puff is left, two at best once gone; two puffs or more earn *Still warm!*. Hot mail is hands only (no satchel, stack or pet; Hot Pocket lifts it). Cold mail stops your dash (Ice Pack lifts it). Both pay ×1.5 for the care. Drift Stamps such as Thermos Lining buy time. |
| Urgent | Has a due time on the sun clock. Early delivery earns a bonus; late costs. |
| Secret | Hand it over when no other townsperson is close enough to see. |
| Alive | Wriggles free now and then. |
| Wet | Soaked mail. It has no rule of its own; in free play a seal along earns +1 ★ for it. |
| Duo | A two-person parcel: needs a partner or a hand cart (Bruno and the goat pull alone). |

**Sizes**: small, medium, duo (two-person) and large.

**Tiers** make parcels harder: tier 1 plain, tier 2 one trait, tier 3 two traits or far mail (Fog Point), tier 4 far plus due.

**Tips** (Coins) pay for distance and weight, and each day card scales them (the base conversion is 0.08 Coins per point). **Chains**: deliveries close together build a chain meter that multiplies your tips, up to ×2.0; some masteries trigger at ×2.0.

**Flourishes**: style lines under the DELIVERED stamp, each worth a bonus on the base tip:

<!-- BEGIN:flourishes -->
Each flourish adds 10% of the base tip.

| Flourish | Text |
|---|---|
| warm | Still warm! |
| perfect | Not a scratch! |
| early | Right on time! |
| chain | Chain ×{n}! |
| far | All the way from Fog Point! |
| golden | Golden hour! |
| longshot | Long shot! |
| goodpet | Good dog! |
| above | Special delivery from above! |
| letterbox | Through the letterbox! |
| swoop | Swooped! |
| line | A fine line! |
<!-- END:flourishes -->

**Surprises** (rounds are not just deliveries): a *Rainbow* (stars +1 for 40 s), a *Sudden downpour* (gliders fly further, hot parcels cool), a *Lucky postbox* (a rare Stamp offer), a *Gull heist* (fetch the parcel from a roof for 15 coins), a *Mailbag burst* (six loose letters), a *Message in a bottle*, a *Heat wave* or a *Cold snap* (cold or hot parcels drift fast; a warning comes 30 s ahead). Anything lying somewhere to be found (the bottle, the gull's parcel, the postbox, the letters) has a twinkling glint over it, a ✨ arrow on the screen's edge while it is off screen, and a soft chime as you come near; a bottle's story also goes on the sunset postcard under *Found today*. **Gold seals** and **black seals** are special parcels on days 2–4 and the Festival: urgent, high tier, worth fighting for.

## 5. Couriers and subclasses

**[The courier guide](COURIERS.md)** explains each one in full: moves, buttons, subclasses and how to play them well. This section is the short reference.

**See the moves in the game.** The first time you pick a courier for a round, or hire one in free play, a short animated dialog shows how they move and which buttons to press. The first time you take a subclass, it shows the new move and what you give up. Skip, ✕, Esc or B closes it. To watch again, press **See moves** under the courier on the select screen, or **See the move** by a subclass. With reduced motion on, you step through still pictures instead.

| Courier | Own move | How | Guide |
|---|---|---|---|
| Ronja | Vault | Run straight at a low wall, bench or crate | [Ronja](COURIERS.md#4-ronja-the-postie) |
| Kai | Pass | Tap Throw while running, then Jump | [Kai](COURIERS.md#5-kai-the-pitcher) |
| Wilma | Leapfrog | Jump at a run, then Jump again over the pet | [Wilma](COURIERS.md#6-wilma-the-shepherd) |
| Bruno | Roll on | Keep running | [Bruno](COURIERS.md#7-bruno-the-hauler) |
| Siri | Stay up | Touch roofs, walls and hooks, not the street | [Siri](COURIERS.md#8-siri-the-skyrunner) |

Where a text says *+1 Warmth*, a round pays +1 bonus ★.

Five couriers, each with a **signature**, a **drawback**, a **kit** and a **challenge** parcel once a round that, done the way it asks, gives you a pick of the courier's own Stamps.

<!-- BEGIN:couriers -->
| Courier | Pitch | Signature | Drawback | Kit | Challenge |
|---|---|---|---|---|---|
| 📮 Ronja the Postie | The all-rounder. Long chains and a satchel stuffed with small mail. | First-class: every 3rd link of a chain gets +1 star. The satchel holds 2. Post slot: throw a letter or small parcel into its recipient's letterbox from up to 4 m, and if they're home it is delivered. Vault: she springs off low walls, benches and crates into a long, fast leap. | None. Her Stamps are steady rather than wild. | Umbrella glide, a satchel | Deliver the registered letter without a scratch. |
| ⚾ Kai the Pitcher | The throw specialist. Mail goes in an arc, straight into waiting arms. | Air Mail: throw a parcel into its recipient's arms and it counts as delivered. 10 m or more is a Long shot. Heavy parcels can be thrown too, a short way. Pass: tap Throw at a run, then catch the parcel in the air for a high jump. | No hand cart: two-person parcels need a friend or a goat. Days on his own bring him a heavy parcel instead of a two-person one. | Postal Pigeon (throw +40%, catch +30%), the aim arc | Deliver the signed pennant by Air Mail from 12 m or more. |
| 🐑 Wilma the Shepherd | The pet tamer. A whole pack at her heels, sent off on errands of their own. | The Pack: four pets come along, and Send (X / LB) sets one off to deliver what it carries. Fetch!: throw a parcel to a pet and it sets off with it. Leapfrog: jump at a run and a pet runs ahead; Jump again as she comes down bounces her off its back. | No heavy parcels in her own hands, and she walks 10% slower. A pet back from an errand runs home to her before it can go again. The goat carries heavy and two-person parcels for her, but walks them over at her side rather than going alone; she can also take the other end of a two-person parcel. | a corgi and a goat, the pet whistle | Send a pet off to deliver the lost lamb. |
| 📦 Bruno the Hauler | The strong one. A tower of mail, the piano on his own, and never a slower step. | Tower Carry: stack 2 more parcels on the one in his hands. He pulls two-person parcels alone, and heavy ones don't slow him. Heave: he throws any parcel, heavy ones too, up to 3 m over a fence or canal, and it lands unharmed. Roll on: running on he goes faster and faster, through crates, but wide in the turns. | No glide (the shop sells it). Throws reach only 3 m. A dropped stack scatters. | Strong Arms | Carry the grand piano there in your own hands. |
| 🪂 Siri the Skyrunner | All movement. Rooftop to rooftop, and the mail dropped from above. | Drop-off: let go of a parcel in the air above its recipient, or throw it down to land at their feet, and it is delivered. A drop-off in the air gives back the gale dash and the double jump. Glide, double jump, wall kick and gale dash from the start. Stay up: each roof, wall or hook she touches without landing in the street makes her faster. | One parcel at a time: no satchel. | glide, double jump, wall kick, gale dash, Wax On (glide +15%) | Drop the kite letter from 4 m or more above its recipient. |
<!-- END:couriers -->

**Subclasses.** Every courier has two play styles (a and b). Stamps carry a style. Hold three of one style and you may **convert** to it, when the game offers it or later in the evening shop. From then on the number of its Stamps counts:

| Count of that style | What you get |
|---|---|
| 3 Stamps | **Bonus** (a new verb or perk) *and* a **cost** (a trade-off) |
| 5 Stamps | **Capstone** |
| 7 Stamps | **Mastery** |
| 2 of each style, not converted | **Hybrid** set |

Once you convert, the other style's Stamps go dormant. Drop below three and you are a generalist again. Free play has no subclasses. The full list:

<!-- BEGIN:subclasses -->
#### Ronja

| Style | Idea | Bonus (3 Stamps) | Cost | Capstone (5) | Mastery (7) |
|---|---|---|---|---|---|
| Rush (style a) | A few parcels, ever faster: a race against the clock. | Express ticket: Send stamps the parcel in your hands Express. It keeps half the time it had left (or is due in 40 s); on time it gets +1 star and adds 2 links. One more pouch slot, and on-time due mail adds 2 s to your chain. | No street runs, and the satchel holds 1 (the pouch still works). | An on-time Express delivery keeps your chain open twice as long. | At chain ×2.0, every delivery that isn't late counts as Express: +1 star and 2 links. |
| Postbag (style b) | A full bag and a planned round: the neatest route in town. | Route: press Send to plan a Route. Up to 4 parcels you carry get numbers 1, 2, 3… nearest recipient first. Deliver them in number order: +1 Warmth each and +2 stars on the last (delivering out of order cancels it). The satchel holds 2 more, and a street run of 4 gives +2 bonus ★ at sunset (once a day). | No chain: no links, no chain stars, no ×2.0. Chain Stamps are dormant. | Post slots work from 6 m, and a second letter in your satchel for a letterbox in reach goes in with the first. | Routes of up to 6. A finished Route of 6 doubles the tips of your next Route. |

Hybrid set (2 Stamps of each style): **Village Post** — The chain waits 2 s longer, and post slots reach 1 m further.

#### Kai

| Style | Idea | Bonus (3 Stamps) | Cost | Capstone (5) | Mastery (7) |
|---|---|---|---|---|---|
| Sharpshooter (style a) | Plant your feet and land it from across the square. | Aim: hold Throw standing still and release at the top of the pulse for a Perfect (+1 star as Air Mail). A Long shot from 8 m. | No throws while running on the ground. Standing, or in the air, is fine. | Every Long shot adds an extra link to your chain. | In the Zone: after a Perfect Long shot, your next throw is a Perfect, however you let it go. |
| Strongarm (style b) | Juggle the whole bag on the run. | Juggle: hold 3 parcels. Throw picks the one whose recipient is ahead within 6 m and lobs it into their arms, no charging. Heavy parcels don't slow you. | Throws reach 6 m at most, so there are no Long shots. | Streak: each Air Mail within 2 s of the last tips 10% more (up to +50%); every 3rd in a streak gets +1 star. | Heave-Ho for all: two-person parcels alone, and heavy Air Mail +2 Warmth. A 5-throw streak gives +2 bonus ★ at sunset (once a day). |

Hybrid set (2 Stamps of each style): **Utility Player** — A Long shot from 9 m; throws charge 15% faster.

#### Wilma

| Style | Idea | Bonus (3 Stamps) | Cost | Capstone (5) | Mastery (7) |
|---|---|---|---|---|---|
| Dispatcher (style a) | A fleet of pets sent all over town from the Dispatch board. | The Dispatch board: tap Send to send idle pets to waiting senders; they pick up and deliver (hold Send to send one with what it carries). 1 more pet. | No pet jobs at heel, and mail your pets deliver tips 25% less: your pets are workers, not companions. | A pet that delivers for 3 stars runs home at double speed. | Busy Kennel: while 3 or more of your pets are out, your own deliveries get +1 star. |
| Shepherd (style b) | A parade through town: the herd is the delivery. | Formation: tap Send for Line, Fan or Ring, hold it to pick the lead. Every pet hands over what it carries as it passes its recipient, with +1 Warmth. | No Send and no Fetch!: the herd never leaves you. | Your chain lasts 1 s longer for every pet at heel. | Pet jobs ×2 for every pet at heel. In co-op they work for teammates within 5 m too. |

Hybrid set (2 Stamps of each style): **Whole Pack** — Pets trot 15% faster, and pets at heel do their jobs 25% better.

#### Bruno

| Style | Idea | Bonus (3 Stamps) | Cost | Capstone (5) | Mastery (7) |
|---|---|---|---|---|---|
| Tower (style a) | A teetering tower of parcels, carried with balance and nerve. | Balance: the stack leans to a side; turn into the lean or ease off to steady it, and tap Send to brace. A delivery off a steady stack tips +5% for each parcel left on it. 2 more parcels on your stack. | No barge and no heave: your hands are full. | Walk past the recipient of any parcel on your stack and it is handed over. | A delivery off a steady stack of 6 or more gets +1 star. |
| Bulldozer (style b) | A battering ram with a parcel: straight lines through anything. | The Ram: at full barge charge, Send rams 6 m straight ahead, through walkers and breaking crates, stalls and barriers. Walk 5% faster. | A stack of 1: one parcel on the one in your hands. A hit at full charge knocks it off. | At full charge, nothing slips (snow, rain). | A Ram that ends at a recipient's door delivers what you hold, heavy and two-person parcels too, with +1 star. |

Hybrid set (2 Stamps of each style): **Removal Man** — The barge charge builds 25% faster, and a tall stack sways 25% less.

#### Siri

| Style | Idea | Bonus (3 Stamps) | Cost | Capstone (5) | Mastery (7) |
|---|---|---|---|---|---|
| Sky Courier (style a) | Stay off the ground: soar over the rooftops. | Soar: over a building your glide loses no height. Glide 15% faster, +1 air jump, and Dive (Sled in the air); let go of a dive for a burst (1.5x glide for 1 s). | Walk 20% slower, and hard landings knock what you carry (25% damage). | Any delivery made in the air gives back your dash and double jump. | Your chain holds while you are in the air, and a delivery in the air adds 2 s to it. |
| Sprinter (style b) | On the ground, at speed, with a jump at the end. | Power slide: Sled at full momentum slides for 1 s, past walkers, handing over to anyone within 1.8 m, and keeps your momentum. Momentum fills in 2 s and tops out 10% faster. | No glide and no double jump: you are a runner now. | Every jump at full momentum is a Long Jump. | At full momentum your chain holds, and hot and cold parcels don't drift. |

Hybrid set (2 Stamps of each style): **Freerunner** — Momentum tops out 20% faster; +1 air jump.
<!-- END:subclasses -->

---

# Part 2: Reference

## 6. Stamps, synergies and combos

<!-- BEGIN:counts -->
227 Stamps (86 common, 69 uncommon, 57 rare, 15 legendary), 13 synergies (tag sets and courier sets), 36 combos, 10 subclasses.
<!-- END:counts -->

**Rarity**: common, uncommon, rare and legendary. Legendaries are rare: about 1 offer in 15, with none on day 1 of a round, fewer on day 2 and more on days 4 and 5. The five general legendaries open at A5; each courier also has two personal legendaries, the first at A6 and a second at A15 (see section 9).

**Tags**: movement, social, carry, throw and temperature. Three Stamps sharing a tag trigger that tag's first **synergy**; five trigger a stronger second one. Three Stamps of one courier trigger that courier's **set**.

**Pages.** A round's book has a limited number of **pages** (six to start, one more for every six deliveries, two more for each Bookbinding; the run option *Unlimited* lifts the limit). Each Stamp costs pages: common 1, uncommon 2, rare 3, legendary 3 (+1 for an upgraded "+" Stamp). Skills, innate Stamps and keepsakes cost nothing.

**Stacking.** Taking the same Stamp again stacks any numeric effect (add or multiply). A pure on/off effect (a "flag") adds nothing the second time but still takes a slot, so the shop shows an *owned* cue and a *stacks* cue on each card, and your book in the shop shows the stack cue too, with "Extra copies add nothing: you can remove N" when you hold a duplicate that does not stack.

**Roles.** Every Stamp has a role: Engine, Scaler, Multiplier, Safety or Utility. Once your book holds three ordinary Stamps, an offer that fills a missing key role (Utility never counts) shows a green *Fills a gap* note in the shop, the dawn picks and the in-day draft.

**Event screens.** Trade, sell, upgrade, workbench and Keepsake events show the full Stamp card for each choice (an upgrade adds a green "→ result" line, a sell shows its price).

**Needs and requires.** Some Stamps need a skill (`requires`, for example Tailwind needs *glide*), or only work with a verb (`needs`, for example Letterbox Spree needs the post slot). They are not offered if they would do nothing for you.

**Removing and rerolling.** Removing a Stamp costs 50 Coins plus 25 per time used; rerolling the shop costs 15 plus 10 per time used.

### Tag synergies

<!-- BEGIN:synergies -->
| Synergy | Kind | Tag / courier | Effect |
|---|---|---|---|
| Featherweight | tag set (3 Stamps) | movement | 3 movement Stamps: glide and walk a little better still. |
| Packhorse | tag set (3 Stamps) | carry | 3 carry Stamps: one more breakage ignored, heavy loads lighter. |
| Town Favourite | tag set (3 Stamps) | social | 3 social Stamps: tips +25%. |
| Jet Stream | tag set (5 Stamps) | movement | 5 movement Stamps: walk +10%, jump +5%. |
| Pack Mule | tag set (5 Stamps) | carry | 5 carry Stamps: heavy parcels lighter still, one more breakage ignored. |
| Toast of the Town | tag set (5 Stamps) | social | 5 social Stamps: tips +25% more, +2 coins a delivery. |
| Thermos | tag set (5 Stamps) | temperature | 5 temperature Stamps: hot and cold drift half as fast. |
| Sharpshooter | tag set (5 Stamps) | throw | 5 throw Stamps: catch reach +30%, throws charge 30% faster. |
| Postmistress | courier set (3 of that courier's Stamps) | Ronja | 3 of Ronja's Stamps: the chain waits 3 s longer, and the satchel holds one more. |
| Golden Arm | courier set (3 of that courier's Stamps) | Kai | 3 of Kai's Stamps: Air Mail reach ×1.5, catch reach +20%. |
| Top Dog | courier set (3 of that courier's Stamps) | Wilma | 3 of Wilma's Stamps: pets run 50% faster, and errands tip 25% more. |
| Immovable | courier set (3 of that courier's Stamps) | Bruno | 3 of Bruno's Stamps: one more on the stack, and a fallen stack lands softly. |
| Cloud Walker | courier set (3 of that courier's Stamps) | Siri | 3 of Siri's Stamps: one more air jump, and drop-offs tip 25% more. |
<!-- END:synergies -->

### Combos

A combo triggers when you own *all* its Stamps. Hints show in the album before you find them.

<!-- BEGIN:combos -->
| Combo | Needs | Effect | Hint shown in game |
|---|---|---|---|
| Fair Wind | Tailwind + Quick Step | Tailwind + Quick Step: glide 15% faster, walk 5% faster. | Tailwind and something for quick feet. |
| Pigeon Post | Postal Pigeon + Express Franking | Postal Pigeon + Franking: thrown parcels steer toward their recipient. | A bird that carries, and a stamp that rushes. |
| Hot off the Press | Thermos Lining + Fine Print | Thermos + Fine Print: +1 Warmth more for on-time mail, drift 20% slower. | Keep it warm, and read the small print. |
| Steady Feet | Strong Arms + Thick Soles | Strong Arms + Thick Soles: heavy parcels 15% lighter. | Strong arms need good soles. |
| Kite | Spring Heels + Tailwind | Spring Heels + Tailwind: fall 15% slower in a glide, jump 5% higher. | A wind at your back and a spring in your heels. |
| Early Riser | Lucky Penny + Early Bird | Lucky Penny + Early Bird: +2 coins a delivery. | A lucky coin for whoever is up first. |
| Neighbourly | Gossip + Doorstep Manner | Gossip + Doorstep Manner: hand over from 20% further, tips +10%. | Good manners at the door, and a little gossip. |
| Long Arm | Overarm + Postal Pigeon | Overarm + Postal Pigeon: throws go 20% further. | A big throw, with a bird to help it along. |
| Sure-footed | Butterfingers Insurance + Thick Soles | Butterfingers Insurance + Thick Soles: one more breakage ignored. | Insurance for clumsy hands, and thick soles. |
| Charmer | Sweet Talk + Green Thumb | Sweet Talk + Green Thumb: tips +20%. | Sweet words and a gardener's touch. |
| Same-day | Hand-off + Quick Sort | Hand-off + Quick Sort: a delivery within 3 s of taking it adds an extra link to the chain. | Two Stamps for mail that's in and out in a blink. |
| Curtain Call | Encore + Second Wind | Encore + Second Wind: Second Wind saves the chain twice a day, and Encore starts at chain ×1.5. | Two Stamps for a show that won't end. |
| Big Bag | Pigeonholes + Envelope Folding | Pigeonholes + Envelope Folding: the satchel holds two more. | Two Stamps for a satchel that's bigger inside. |
| Paper Round | Letterbox Spree + The Round | Letterbox Spree + The Round: while the satchel is full, post slots reach 2 m further and street-run deliveries tip 25% more. | Two Stamps for a full bag and a street of letterboxes. |
| Around the Corner | Curveball + Bank Shot | Curveball + Bank Shot: a banked Air Mail also gets +1 star. | Two Stamps for throws that don't go straight. |
| Eagle Eye | Bullseye + Crow's Nest | Bullseye + Crow's Nest: Bullseye counts from 6 m, and Crow's Nest from 2 m above. | Two Stamps for a sharp eye, far and high. |
| Flurry | Quick Release + Juggler | Quick Release + Juggler: Juggler's quick throw works for 2.5 s after the last. | Two Stamps for throws in a hurry. |
| Safe Hands | Catcher's Mitt + Soft Hands | Catcher's Mitt + Soft Hands: catch from 20% further, and a fragile parcel you catch is mended. | Two Stamps for gentle hands. |
| Round Trip | Recall Whistle + Relay | Recall Whistle + Relay: Relay picks up from 5 m, and pets run home 25% faster still. | Two Stamps for a pet that never comes home empty-pawed. |
| Fetch Champion | Long Leash + Good Boy | Long Leash + Good Boy: mail one of your pets caught from your throw gets +1 star. | Two Stamps for the best catch in town. |
| Heavy Herd | Flock + Bellwether | Flock + Bellwether: the seal pup carries heavy parcels too, and one more. | Two Stamps for a herd that pulls its weight. |
| Big Family | Kennel + Pack Leader | Kennel + Pack Leader: formations are 25% stronger: Line trots faster, Fan spreads wider, Ring holds its parcels steadier. | Two Stamps for a bigger, busier pack. |
| Steady Hands | Taller Tower + Balancing Act | Taller Tower + Balancing Act: the brace is ready again in 2 s, and landings sway half as much. | Two Stamps for a tower that won't topple. |
| Penthouse | Forklift + Skyscraper | Forklift + Skyscraper: mail delivered off a stack of 8 or more gets +1 star. | Two Stamps for the top floor. |
| Stampede | Shoulder Charge + Battering Ram | Shoulder Charge + Battering Ram: the Ram goes 50% further. | Two Stamps for a charge nobody stops. |
| Moving Day | Big Mail Bonus + Removals Van | Big Mail Bonus + Removals Van: a Ram that stops within 4 m of the door delivers the large or two-person parcel you hold. | Two Stamps for the biggest deliveries. |
| Kingfisher | Dive + High Dive | Dive + High Dive: a dive drop-off from 4 m or more above gives back an air jump. | Two Stamps for a bird that fishes from on high. |
| Jet | Second Dash + Slipstream | Second Dash + Slipstream: the gale dash is 25% faster again, and goes further with it. | Two Stamps for dashing through the sky. |
| Flying Hand-off | Long Jump + Slide-by | Long Jump + Slide-by: a delivery made in the middle of a long jump gets +1 star. | Two Stamps for handing over without touching the ground. |
| Flow State | Cornering + Steady Pace | Cornering + Steady Pace: the power slide lasts 50% longer, and momentum never drops below half while you hold a direction. | Two Stamps for a run that never stops. |
| Rush Hour | Rounds + Quick Sort + Encore | Rounds + Quick Sort + Encore: the chain timer is 5 s longer and tips 5% more. | Three Stamps for a chain that never rests. |
| Perfect Arc | Fastball + Steady Aim + Long Ball | Fastball + Steady Aim + Long Ball: throw 10% further and tip 5% more. | A strong arm, a steady one, and a long one. |
| Well Trained | Good Boy + Long Leash + Recall Whistle | Good Boy + Long Leash + Recall Whistle: pets trot 15% faster. | Three lessons for a good dog. |
| Spirit Level | Low Centre + Balancing Act + Steady | Low Centre + Balancing Act + Steady: a stack sways 20% less. | Three ways to keep the pile straight. |
| Jet Stream | Kite String + Slipstream + Featherfall | Kite String + Slipstream + Featherfall: glide 10% faster and fall 10% slower. | Three Stamps for staying aloft. |
| Cold Chain | Thermos Lining + Hot Pocket + Ice Pack | Thermos Lining + Hot Pocket + Ice Pack: hot and cold parcels drift 20% slower, and handed over still warm they give +1 Warmth. | Keep it hot. Keep it cold. Keep it moving. |
<!-- END:combos -->

### Every Stamp

<!-- BEGIN:stamps -->
### Shared Stamps (53)

Any courier can take these.

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Brazier Warm | common | temperature | The deep cold of Chinatown only half-chills your parcels. | role: safety; locked: finish Mei's story in Chinatown |
| Cloud Steps | common | carry, movement | Heavy and two-person parcels slow you 20% less, and you walk 4% faster. | role: utility; locked: finish Mei's story in Chinatown |
| Doorstep Manner | common | social | Hand over from a little further away (+40%). | role: utility |
| Dry Bag | common | carry | A jump's landing never cracks fragile mail, and it takes 40% less damage, spray included. | role: safety; locked: finish Ilse's story on the Skerries |
| Early Bird | common | social | Deliveries in the first 30 s of the day get +1 bonus ★ each. | role: scaler |
| Errand Runner | common | social | +2 bonus ★ for each favour you finish, and favours come more often. | role: multiplier |
| Ferry Fare | common | social | Every delivery tips 1 coin more. | role: scaler; locked: finish Ilse's story on the Skerries |
| Fine Print | common | temperature | Parcels with a due time give +1 Warmth when on time. | role: multiplier |
| Good Neighbour | common | social | +15 coins for each favour you finish on a round day. | role: scaler |
| Gossip | common | social | Everyone waiting for mail today shows a tag, near or far. | role: utility |
| Hot Pocket | common | temperature | Hot mail rides in the satchel, on a stack or with a pet, and still-warm mail tips 25% more. | role: scaler |
| Ice Pack | common | temperature | You can dash with cold mail, and hot and cold parcels keep their temperature 25% longer. | role: safety |
| Lucky Penny | common | social | +1 coin on every delivery. | role: scaler |
| Overarm | common | throw | Throw 20% further. | role: utility |
| Quick Step | common | movement | Walk 12% faster. | role: utility |
| Strong Arms | common | carry | Heavy and two-person parcels slow you 25% less. | role: safety |
| Tailwind | common | movement | Glide about 30% further. | role: utility; needs the glide skill |
| Thermos Lining | common | temperature, carry | Hot and cold parcels drift 50% slower. | role: safety |
| Thick Soles | common | movement, carry | Walk 6% faster; heavy parcels slow you 10% less. | role: safety |
| Bigger Book | uncommon | social | One more slot in your Stamp book. | role: utility |
| Butterfingers Insurance | uncommon | carry | Your first breakage of the day is ignored. | role: safety |
| Dragon Descent | uncommon | movement | A drop-off from 4 m or more above gets +1 star, and tips are 4% higher. | role: multiplier; locked: finish Mei's story in Chinatown |
| Frost Stamp | uncommon | temperature | Warm hot or cold mail tips 50% more. | role: scaler |
| Gull's Errand | uncommon | social | Pet errands tip 30% more. | role: utility; locked: finish Ilse's story on the Skerries |
| Kettle Whistle | uncommon | temperature | Warm hot or cold mail gives +1 Warmth. | role: multiplier |
| Lion Dog | uncommon | social | Pets trot 25% faster and their errands tip 20% more. | role: utility; locked: finish Mei's story in Chinatown |
| Night Owl | uncommon | social | Golden hour pays ×2.5 instead of ×2. | role: scaler |
| Postal Pigeon | uncommon | throw, social | Throw 40% further and catch from further away. | role: utility |
| Spring Heels | uncommon | movement | Jump 15% higher. | role: utility |
| Spyglass | uncommon | throw | Long throws pay 25% more and fly a little further. | role: utility; locked: finish Ilse's story on the Skerries |
| Aino's Buns | rare | movement | Walk 8% faster and jump 5% higher. | role: utility; locked: any round finished |
| Beacon | rare | social, throw | Everyone waiting for mail shows a tag, and you catch from further away. | role: utility; locked: any round finished |
| Clockwork | rare | temperature | Hot and cold parcels drift 30% slower. | role: safety; locked: any round finished |
| Dumpling Express | rare | carry | Heavy loads slow you 30% less, and tips are 6% higher. | role: multiplier; locked: finish Mei's story in Chinatown |
| Express Franking | rare | throw | Throw 25% further and catch from a little further away. | role: utility; locked: any round finished |
| Fogbound Flask | rare | temperature | Hot and cold parcels drift 40% slower. | role: safety |
| Gatekeeper | rare | social | Every delivery tips 1 coin more, and due mail gives +1 Warmth. | role: scaler; locked: finish Mei's story in Chinatown |
| Green Thumb | rare | social | Tips +15%. | role: scaler; locked: any round finished |
| Harbour Pilot | rare | carry | Tips 8% higher, and one breakage a day is ignored. | role: multiplier; locked: finish Ilse's story on the Skerries |
| Heat Exchange | rare | temperature | Drift 25% slower; warm mail tips 30% more. | role: scaler |
| Lamp Keeper | rare | social | Due mail gives +1 Warmth, and tips are 5% higher. | role: scaler; locked: finish Ilse's story on the Skerries |
| Pen Pal | rare | social | The shop also offers Stamps of one other courier (chosen by the round's seed). | role: multiplier; locked: reach Ascension 8 |
| Sea Legs | rare | carry | Two breakages of the day are ignored. | role: safety; locked: any round finished |
| Sled Season | rare | movement | The kick-sled is fast on any surface, not only snow. | role: utility; needs the sled skill |
| Sunny Side | rare | temperature | Drift 15% slower; warm mail gives +1 Warmth. | role: multiplier |
| Sweet Talk | rare | social | 0-star deliveries count as 1 star. | role: scaler |
| Union Card | rare | social | The shop offers every courier's Stamps. | role: multiplier; locked: reach Ascension 8 |
| Wax On | rare | movement | Glide 15% faster. | role: utility; needs the glide skill |
| Air Mail (for all) | legendary | throw | Kai's signature for anyone: a parcel thrown into its recipient's arms is delivered. | role: utility; locked: reach Ascension 5 |
| Chain Letter | legendary | carry | Each link of a chain makes parcels 10% lighter (up to 50%). | role: engine; locked: reach Ascension 5 |
| Midas Post | legendary | social | Every 40 coins of tips in a day also pays +1 bonus ★ at sunset. | role: scaler; locked: reach Ascension 5 |
| Overtime | legendary | movement | Sunset waits while your chain lasts (up to 30 s). | role: engine; locked: reach Ascension 5 |
| Perfect Brew | legendary | temperature | Warm hot or cold mail: +2 Warmth, tips 75% more. | role: scaler; locked: reach Ascension 5 |

### Ronja the Postie (27)

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Hand-off | common | social | A delivery within 3 s of picking it up gets +1 star. | role: engine; Rush style |
| Pigeonholes | common | carry | Your satchel holds one more, and your Stamp book has one more page. | role: utility; Postbag style; needs the satchel skill |
| Postcode | common | social | A Route all in one district: its last parcel gets +1 star more. | role: utility; Postbag style; works with route |
| Rounds | common | social | The chain timer is 10 s longer. | role: engine; Rush style |
| Stopwatch | common | social | Beating a due time by 30 s or more gives +1 Warmth. | role: multiplier; Rush style |
| Bulk Rate | uncommon | carry, social | Tips +8% for every parcel you are carrying when you deliver. | role: scaler; Postbag style |
| Envelope Folding | uncommon | carry | Medium parcels fit in the satchel too. | role: scaler; Postbag style; needs the satchel skill |
| Express Bag | uncommon | carry, movement | Your chain timer is 5 s longer for each parcel in your satchel. | role: engine; Rush style; needs the satchel skill |
| Letterbox Spree | uncommon | throw | Post slots reach 6 m. | role: utility; Postbag style; works with postSlot |
| Make Way | uncommon | movement | While you carry an Express parcel, walkers step aside for you. | role: utility; Rush style; works with express |
| Momentum | uncommon | movement | Walk 3% faster for each link of your chain. No cap. | role: engine; Rush style |
| Quick Sort | uncommon | carry | Picking up a parcel refreshes your chain timer. | role: engine; Rush style |
| Registered Post | uncommon | carry | Your first two breakages of the day are ignored, and fragile parcels take 30% less damage. | role: safety; Postbag style |
| Round Robin | uncommon | carry | Delivering from the satchel gives +1 Warmth. | role: multiplier; Postbag style; needs the satchel skill |
| Rush Slot | uncommon | throw | Mail through a letterbox is always on time. | role: utility; Rush style |
| Second Wind | uncommon | social | Once a day, a chain that has just run out still holds for 4 s more. | role: engine; Rush style |
| Signature Required | uncommon | social | Every three 3-star deliveries give +1 bonus ★ at sunset. | role: utility; Postbag style |
| Sorting Office | uncommon | carry | Taking a parcel from a sender takes all their waiting parcels too, as far as your hands and satchel allow. | role: utility; Postbag style; works with route |
| Encore | rare | social | At chain ×2.0, every delivery adds 5 s of daylight. | role: engine; Rush style |
| First Class Rush | rare | carry | Gold and black seals ride in the priority pouch too, and a seal delivered from it gets +1 star. | role: safety; Rush style |
| Gold Standard | rare | social | Each 3-star delivery raises today's tips by 2%. No cap. | role: scaler; Rush style; locked: win a round as Ronja |
| Photo Finish | rare | social | An Express delivery in its last 5 s gets +2 stars more. | role: scaler; Rush style; works with express |
| Rain or Shine | rare | movement | While a Route is open, wind never pushes you and ice never slips. | role: safety; Postbag style; works with route |
| Special Delivery | rare | social | Your 3rd, 6th and 9th links pay double tips. | role: scaler; Rush style; locked: win a round as Ronja |
| The Round | rare | carry | While your satchel is full, each street-run delivery gives +2 Warmth more. | role: engine; Postbag style; locked: win a round as Ronja |
| Platinum Post | legendary |  | Every delivery tips 2 coins more, and due mail +1 Warmth. | role: scaler; Postbag style; locked: reach Ascension 15 (that courier only) |
| Postmaster General | legendary |  | Chain timer 10 s longer, due mail +1 Warmth, tips 10% more. | Rush style; locked: reach Ascension 6 (that courier only) |

### Kai the Pitcher (23)

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Catcher's Mitt | common | throw | Catch from 40% further; a catch keeps your chain going. | role: engine; Strongarm style |
| Fastball | common | throw | Throw 25% further. | role: utility; Sharpshooter style |
| No-look Pass | common | throw | Juggle: the automatic throw also finds recipients behind you. | role: utility; Strongarm style; works with airMail |
| Pitching Rhythm | common | social | The chain timer is 10 s longer. | role: engine; Strongarm style |
| Quick Release | common | throw | Throws charge 40% faster. | role: utility; Strongarm style |
| Shot Put | common | throw | Heavy parcels go 60% further and charge at the normal speed. | role: utility; Strongarm style; works with airMail |
| Soft Hands | common | throw, carry | Fragile parcels you throw take no damage when they land. | role: safety; Strongarm style |
| Steady Aim | common | throw | A full charge thrown while standing still goes 10% further. | role: utility; Sharpshooter style; works with airMail |
| Bank Shot | uncommon | throw | Your throws bounce once off a wall and can still be Air Mail. A banked Air Mail tips +50%. | role: utility; Sharpshooter style; works with airMail |
| Bullseye | uncommon | throw | Air Mail from 8 m or more gets +1 star. | role: multiplier; Sharpshooter style; works with airMail |
| Curveball | uncommon | throw | Your throws bend gently toward their recipient. | role: utility; Sharpshooter style |
| Hot Hands | uncommon | throw | A catch keeps your throw streak going. | role: engine; Strongarm style; works with airMail |
| Juggler | uncommon | throw | A throw within 1.5 s of your last one needs no charging. | role: engine; Strongarm style; works with airMail |
| Long Ball | uncommon | throw | Long shots pay +50% tips. | role: utility; Sharpshooter style; works with airMail |
| Rapid Fire | uncommon | throw | Each Air Mail within 4 s of the last tips 10% more, up to +50%. | role: engine; Strongarm style; works with airMail |
| Trick Shot | uncommon | throw, movement | A parcel thrown while you are in the air pays double tips. | role: utility; Sharpshooter style; works with airMail |
| Crow's Nest | rare | throw | Air Mail thrown from 3 m or more above its recipient gets +1 star and +1 Warmth. | role: multiplier; Sharpshooter style; works with airMail |
| Heave-Ho | rare | throw | Carry two-person parcels alone and throw them a short way. Heavy and two-person Air Mail gives +2 Warmth. | role: utility; Strongarm style; works with airMail; locked: win a round as Kai |
| Homing Mail | rare | throw | Your throws steer hard toward their recipient. | role: utility; Sharpshooter style |
| Pitch Perfect | rare | throw, social | Recipients catch your Air Mail from 60% further away. | role: utility; Sharpshooter style; works with airMail; locked: win a round as Kai |
| Quarterback | rare | throw | A teammate who catches your throw gets +1 star when they hand it over. | role: utility; Strongarm style; works with airMail |
| Hall of Fame Arm | legendary |  | Throw 30% further, and all tips 25% more. | Sharpshooter style; locked: reach Ascension 6 (that courier only) |
| Quickdraw Legend | legendary |  | Throws charge 50% faster, and long shots tip 50% more. | role: scaler; Strongarm style; locked: reach Ascension 15 (that courier only) |

### Wilma the Shepherd (27)

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Adoption Day | common | social | Pets in the shop cost 40% less. | role: utility; Dispatcher style |
| Flock | common | social | Pets at heel do their jobs 50% better. | role: utility; Shepherd style; works with petJobs |
| Good Boy | common | social | Pets trot 30% faster. | role: utility; Dispatcher style |
| Kennel Club | common | carry | While 2 or more of your pets are out, they trot 20% faster. | role: utility; Dispatcher style; works with dispatch |
| Long Leash | common | throw | Your pets catch thrown parcels from 50% further away. | role: utility; Dispatcher style |
| Pack Walk | common | social | The chain timer is 10 s longer. | role: engine; Shepherd style |
| Recall Whistle | common | movement | Pets run home from an errand 50% faster. | role: utility; Dispatcher style; works with petSend |
| Toss to the Lead | common | carry | Your lead pet hands over what it carries as it walks past the recipient (a Shepherd: +1 Warmth when it does). | role: utility; Shepherd style |
| Whistle Stop | common | social | Parcels your pets deliver on their own tip +25%. | role: scaler; Dispatcher style; works with petSend |
| Wide Berth | common | carry | Fan formation spreads out to 4 m on each side. | role: utility; Shepherd style; works with formation |
| Woolly Socks | common | movement | Walk 8% faster. | role: utility; Shepherd style |
| Bellwether | uncommon | carry | Heavy parcels no longer slow you down (with the seal at heel). | role: utility; Shepherd style |
| Herding | uncommon | carry | Your pets fetch loose parcels lying near you. | role: utility; Shepherd style |
| Kennel | uncommon | social | One more pet comes along. | role: utility; Shepherd style |
| Lost Lamb | uncommon | carry | Mail on a pet's back is never late: the herd brings it home. | role: utility; Shepherd style |
| Night Shift | uncommon | carry | Sunset waits up to 10 s while one of your pets is still out. | role: utility; Dispatcher style; works with petSend |
| Pack Leader | uncommon | carry | Every pet carries one more. | role: utility; Shepherd style |
| Relay | uncommon | carry | A pet on its way home picks up a parcel waiting within 2.5 m of its path and brings it to you. | role: engine; Dispatcher style; works with petSend |
| Treat Pouch | uncommon | social | Deliveries by your pets get +1 star. | role: utility; Dispatcher style; works with petSend |
| Courier Dogs | rare | social, movement | Your chain does not run down while a pet is out on an errand. | role: engine; Dispatcher style; works with petSend |
| Head Office | rare | carry | Every 5 errands your pets finish today give +2 bonus ★ at sunset. | role: utility; Dispatcher style; works with dispatch |
| Kind Words | rare | social | +1 Warmth on every delivery while 3 or more pets are with you. | role: multiplier; Shepherd style; works with petSend |
| Pied Piper | rare | social | A pet's hand-over gets +1 Warmth for each townsperson walking within 5 m of you (up to 3). | role: utility; Shepherd style; works with herdHandOver |
| Sheepdog Trials | rare | social, movement | Your pets' own deliveries count as links of your chain. | role: engine; Dispatcher style; works with petSend; locked: win a round as Wilma |
| Shepherd’s Crook | rare | social | Every pet at heel does its job as well as the lead. | role: utility; Shepherd style; locked: win a round as Wilma |
| Master of the Flock | legendary |  | Pets trot 30% faster, and all tips 15% more. | Dispatcher style; locked: reach Ascension 6 (that courier only) |
| Shepherd's Crown | legendary |  | Pet errands tip 50% more, and all tips 10% more. | role: scaler; Shepherd style; locked: reach Ascension 15 (that courier only) |

### Bruno the Hauler (27)

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Balancing Act | common | carry | A tall stack sways half as much. | role: safety; Tower style; works with stack |
| Battering Ram | common | movement | Your barge charge builds in 1 s. | role: utility; Bulldozer style; works with bargeTime |
| Deadlift | common | carry, movement | Walk 12% faster while carrying something. | role: utility; Tower style |
| Iron Grip | common | carry | Fragile parcels take 40% less damage. | role: safety; Bulldozer style |
| Long Haul | common | social | The chain timer is 10 s longer. | role: engine; Bulldozer style |
| Low Centre | common | carry | Landings and steps sway your stack half as much. | role: safety; Tower style; works with balance |
| Shoulder Charge | common | movement | Walk straight through crowds. | role: utility; Bulldozer style |
| Steamroller | common | movement | Your Ram reaches 9 m. | role: utility; Bulldozer style; works with ram |
| Sturdy Boots | common | carry, movement | Hard landings never damage what you carry. | role: safety; Bulldozer style |
| Top Off | common | throw | With a stack, Throw sends its top parcel (up to 3 m). Landed by the recipient's letterbox while they're home, it is delivered. | role: multiplier; Tower style; works with stack |
| Warm Hands | common | temperature, carry | Hot and cold parcels drift 40% slower. | role: safety; Bulldozer style |
| Big Mail Bonus | uncommon | carry, social | Large, heavy and two-person parcels tip ×2. | role: utility; Bulldozer style |
| Clear the Way | uncommon | movement | Crates, stalls and barriers you barge through stay down for the rest of the day. | role: utility; Bulldozer style; works with bargeTime |
| Crate Stacker | uncommon | carry | Heavy and large parcels count twice for a steady stack's tip. | role: utility; Tower style; works with balance |
| Dumbwaiter | uncommon | carry | Walk past the recipient of your stack's top parcel and it is handed over, without stopping. | role: utility; Tower style; works with stack |
| Over the Top | uncommon | throw | Heaves reach 6 m. | role: utility; Bulldozer style; works with heave |
| Road Works | uncommon | movement, social | Whatever a Ram breaks leaves a speed strip: anyone on it walks 20% faster for 30 s. | role: utility; Bulldozer style; works with ram |
| Steady | uncommon | carry | Dropping the stack sets it down neatly, with no damage. | role: safety; Tower style; works with stack |
| Taller Tower | uncommon | carry | +1 parcel on your stack. No cap. | role: utility; Tower style; works with stack |
| Forklift | rare | carry | Tips +10% for each parcel on your stack when you deliver. | role: utility; Tower style; works with stack |
| Juggernaut | rare | movement | Your Ram goes through garden fences and hedges too. | role: utility; Bulldozer style; works with ram |
| Leaning Tower | rare | carry | Steady your stack from red back to green and your next delivery gives +1 Warmth. | role: multiplier; Tower style; works with balance |
| Removals Van | rare | carry, social | Two-person parcels give +2 Warmth. | role: safety; Bulldozer style; works with duoSolo; locked: win a round as Bruno |
| Skyscraper | rare | carry | Your stack has no limit, and mail delivered off a stack taller than 4 gives +1 Warmth. | role: multiplier; Tower style; works with stack |
| Wrecking Ball | rare | movement | At full barge charge, heavy and two-person parcels get +1 star. A delivery within 10 s of breaking through something gives +2 Warmth. | role: multiplier; Bulldozer style; works with bargeTime; locked: win a round as Bruno |
| Immovable Object | legendary |  | Two more breakages ignored, heavy loads 30% lighter, tips 10% more. | Bulldozer style; locked: reach Ascension 6 (that courier only) |
| Mountain Mover | legendary |  | A stack tips more, one more breakage ignored, tips 10% more. | role: scaler; Tower style; locked: reach Ascension 15 (that courier only) |

### Siri the Skyrunner (29)

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Cornering | common | movement | A hard turn only drops your momentum to three quarters. | role: utility; Sprinter style; works with stride |
| Featherfall | common | movement, carry | No landing cracks fragile mail, however high you jump or fall. | role: safety; Sky Courier style |
| Flight Plan | common | social | The chain timer is 10 s longer. | role: engine; Sky Courier style |
| High Dive | common | movement, social | A drop-off from 4 m or more above gets +1 star. | role: multiplier; Sky Courier style; works with airDrop |
| Hurdler | common | movement | Bumping into things or slowing down doesn't empty your momentum: only a stop or a hard turn does. | role: utility; Sprinter style; works with stride |
| Kite String | common | movement | Glide 20% faster. | role: utility; Sky Courier style; needs the glide skill |
| Running Start | common | movement | Momentum: run on without a stop or a hard turn and you speed up, to +40% after 3 s. At full momentum, a drop-off reaches 4 m and tips +25%. | role: engine; Sprinter style |
| Slipstream | common | movement | The gale dash goes 25% further. | role: utility; Sky Courier style; works with canDash |
| Spikes | common | movement | Run 10% faster. | role: utility; Sprinter style |
| Steady Pace | common | movement | Stopping keeps half your momentum, ready for the next run. | role: utility; Sprinter style; works with stride |
| Thermals | common | movement | Gliding over a rooftop lifts you gently. | role: utility; Sky Courier style; works with canGlide |
| Cloud Nine | uncommon | movement | One more jump in the air. | role: utility; Sky Courier style; works with canAirJump |
| Dive | uncommon | movement | Hold Sled in the air to dive. A drop-off made in a dive tips +50%. | role: scaler; Sky Courier style |
| Dive Bomb | uncommon | throw | A drop throw from 6 m or more above its recipient gets +1 star. | role: utility; Sky Courier style; works with dropThrow |
| Flying Start | uncommon | movement | A gale dash on the ground fills your momentum. | role: utility; Sprinter style; works with stride |
| Hot Potato | uncommon | temperature, movement | Hot and cold parcels don't drift while you move fast. | role: safety; Sprinter style |
| Hot Streak | uncommon | social | Deliveries made at full momentum tip +40%. | role: scaler; Sprinter style; works with stride |
| Long Jump | uncommon | movement | A jump at full momentum goes 50% further and keeps its speed. | role: utility; Sprinter style; works with stride |
| Second Dash | uncommon | movement | Two gale dashes per jump. | role: utility; Sky Courier style; works with canDash |
| Sky Mail | uncommon | social | Drop-offs tip +50%. | role: utility; Sky Courier style; works with airDrop |
| Slide-by | uncommon | social | At full momentum, hand over what you carry just by running past its recipient. | role: utility; Sprinter style; works with stride |
| Updraft | uncommon | movement | Every delivery launches you into the air. | role: utility; Sky Courier style; works with canAirJump |
| Express Lane | rare | movement, temperature | A delivery made in the air is always on time. | role: safety; Sky Courier style; works with airDrop |
| Never Land | rare | movement | Your chain doesn't run down while you are in the air. | role: engine; Sky Courier style |
| Pacer | rare | movement | Your chain doesn't run down while you run at full momentum. | role: engine; Sprinter style; works with stride |
| Second Gear | rare | movement | Momentum goes past full, to +80% speed; a running drop at that speed gets +1 star. | role: engine; Sprinter style; works with stride; locked: win a round as Siri |
| Tailspin | rare | movement | A wall kick gives you the gale dash back. | role: utility; Sky Courier style; works with canAirJump; locked: win a round as Siri |
| Cloud Strider | legendary |  | Drop-offs and dives tip 50% more. | role: scaler; Sprinter style; locked: reach Ascension 15 (that courier only) |
| Eye of the Storm | legendary |  | Glide 25% faster and fall 20% slower; tips 25% more. | Sky Courier style; locked: reach Ascension 6 (that courier only) |

### Bargains (10)

Each changes a rule and costs something. The round's shop always has one; a book holds two at most.

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Blind Post | uncommon | social | +2 bonus ★ on every delivery. You give up: who a parcel is for stays hidden until you have been near them or asked anyone in town. | role: engine |
| Hook and Line | uncommon | throw | You have the Mail Hook, and its line hands mail to the recipient from a distance. You give up: the dash and the kick-sled. | role: engine |
| Hot Coals | uncommon | temperature | Nothing warms or cools while you keep moving. You give up: standing still, it drifts three times as fast. | role: engine |
| Last In, First Out | uncommon | carry | Tips are doubled, and +1 bonus ★ on every delivery. You give up: only the parcel you took most recently can be delivered. | role: engine |
| Late Shift | uncommon | social | Golden hour starts at midday and lasts until sunset. You give up: before it, deliveries tip nothing. | role: engine |
| On Credit | uncommon | social | 120 coins the moment you sign. You give up: tips are 40% lower for the rest of the round. | role: engine |
| Open Hands | uncommon | carry | A second parcel of any kind rides on your back, heavy ones too (not two-person mail). You give up: room for more than that one, and you walk 10% slower. | role: engine |
| Paper Wings | uncommon | movement | Umbrella glide, falling half as fast, and a jump's landing never cracks fragile mail. You give up: you cannot take heavy parcels in your hands. | role: engine |
| Slim Pickings | uncommon | social | Tips are tripled, and +3 bonus ★ on every delivery. You give up: half as much mail. | role: engine |
| Storm Contract | uncommon | movement | Gale Dash, gust riding and a second dash in the air. You give up: it is a gale every day. | role: engine |

### Keepsakes (10)

Found, not bought. They cost no book pages.

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Brass Bell | rare |  | The chain waits 2 s longer. | role: engine |
| Grandfather's Watch | rare |  | Golden hour is 30 s longer. | role: scaler |
| Lucky Horseshoe | rare |  | The first breakage each day does no harm. | role: safety |
| Old Satchel Strap | rare |  | The satchel holds one more. | role: utility; needs the satchel skill |
| Piggy Bank | rare |  | +10 coins at each dawn. | role: scaler |
| Pocket Compass | rare |  | Every waiting parcel shows on the map. | role: utility |
| Postmaster's Cap | rare |  | The Festival's star target is 4 ★ lower. | role: multiplier |
| Seal Ring | rare |  | Gold and black seals are due 30 s later. | role: safety |
| Thermos Flask | rare |  | The parcel in your hands doesn't cool or warm. | role: safety |
| Wishbone | rare |  | The first reroll in each shop is free. | role: utility |

### Skill Stamps (6)

Teach a movement skill. Other Stamps may need one.

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Double Jump | common |  | Jump again in the air, and kick off walls. | role: utility |
| Gale Dash | common |  | Dash (C / RB): a burst of speed, and ride wind gusts. | role: utility |
| Kick-sled | common |  | Hold Sled (Shift / LT) to slide downhill and on snow. | role: utility |
| Mail Hook | common |  | Hook (V, right click / Y): a line to roofs and lamps that slings you on the way you steer, or reels in a loose parcel. | role: utility |
| Swoop | common |  | Dash past a parcel's recipient and they take it from your hands, and you get the dash back. Needs Gale Dash. | role: utility; works with canDash |
| Umbrella Glide | common |  | Hold Jump in the air to glide. | role: utility |

### Innate and subclass Stamps (15)

Granted by a courier or a subclass; never sold.

| Stamp | Rarity | Tags | What it does | Notes |
|---|---|---|---|---|
| Air Mail | common |  | Throw a parcel into its recipient's arms and it counts as delivered, and an Air Mail delivery tips 50% more and warms +2. 10 m or more: Long shot! Heavy parcels can be thrown too, but only a short way. No hand cart. Pass: tap Throw at a run to send the parcel ahead; catch it in the air for a high jump. |  |
| Bulldozer | common |  | Converted to Bulldozer: Straight lines through town. | Bulldozer style |
| Dispatcher | common |  | Converted to Dispatcher: A fleet of pets sent all over town. | Dispatcher style |
| Drop-off | common |  | Let go of a parcel in the air above its recipient and it is delivered (tips 50% more, +3 Warmth); so is one thrown down from the air to land at their feet. A drop-off in the air gives back the dash and the double jump. Glide, double jump, wall kick and gale dash from the start. Stay up: every roof, wall or hook you touch without landing in the street makes you faster, three times. One parcel at a time. |  |
| First-class | common |  | Every 3rd link of a chain gets +1 star (up to 3). Satchel holds 2, with a priority pouch: a due parcel in it never drifts and gets 15 s more. Street runs: deliveries in one district within 10 s of each other give +1 Warmth each after the first. Post slot: a letter or small parcel thrown into its recipient's letterbox from up to 4 m is delivered, if they are home. Vault: she springs off low walls, benches and crates into a long, fast leap. |  |
| Postbag | common |  | Converted to Postbag: A full satchel and a planned round. | Postbag style |
| Rush | common |  | Converted to Rush: Urgent mail, on time. Ronja takes the parcels nobody else wants. | Rush style |
| Sharpshooter | common |  | Converted to Sharpshooter: Far, precise and flashy. | Sharpshooter style |
| Shepherd | common |  | Converted to Shepherd: The whole herd walks with her. | Shepherd style |
| Sky Courier | common |  | Converted to Sky Courier: Stay off the ground. | Sky Courier style |
| Sprinter | common |  | Converted to Sprinter: On the ground, at speed, with a jump at the end. | Sprinter style |
| Strongarm | common |  | Converted to Strongarm: Short, heavy and fast. | Strongarm style |
| The Pack | common |  | Four pets come along. Send (X / LB) sets a pet off to deliver what it carries; it runs back afterwards. Fetch!: throw a parcel to a pet and it sets off with it. Pets at heel do a job: the corgi lends reach, the goat keeps parcels warm, the pelican stretches your chain, the cat stretches due times, the seal carries heavy for you; the lead pet does it twice as well. Leapfrog: jump at a run and a pet runs ahead; press Jump again as you come down to bounce off its back. No heavy parcels in your own hands; walk 10% slower. |  |
| Tower | common |  | Converted to Tower: Many parcels, stacked high. | Tower style |
| Tower Carry | common |  | Stack 2 more parcels on the one in your hands. Pull two-person parcels alone; heavy ones don't slow you. Heave: throw any parcel up to 3 m, heavy ones too, over fences and canals, and it lands unharmed. Barge: walk straight for 1.5 s and crowds part before you. Roll on: keep running and you roll, faster and faster and through crates, but wide in the turns; the more you carry, the longer it lasts. No glide; a dropped stack scatters. |  |
<!-- END:stamps -->

## 7. Shop and economy

Three currencies (counting the score):

| Currency | Earned by | Spent on |
|---|---|---|
| **Stars** | Every delivery. The round's score (free play: Warmth). | Nothing; they are measured against the day's goal. |
| **Coins** | Tips, favours, happenings. Reset each round. | The evening shop and the town shops. |
| **Post stamps** | Playing rounds (more for a win), commissions. Kept for good. | Clothes in the wardrobe. |

**Evening shop prices** (before Ascension): common Stamp 40, uncommon 70, rare 120, legendary 200, skill 90, pet 60, gear 50. Ascension 2 raises prices 10%. The shop shows five Stamps (three from A8) and one Bargain.

The shop sells Stamps, skills, pets, gear, snacks (single-use boosts) and bindings. In free play, the **town shops** sell permanent upgrades:

- **The outfitter** (cosmetics), **Courier supply** (gear), **The pet shop** (choose which animals come along), **The chandlery** (sea gear at Fog Point), **The boathouse store** (net bags and waxed coats on the Skerries) and **The lantern shop** (cloud-step shoes and brazier flasks in Chinatown). The region shops open with their district.

## 8. Ascension: the climb

Ascension levels A1–A15 are *per courier*. Each is a harder rule on top of the last, and winning a round at your highest open level unlocks the next. The score bonus is `+5%` per level.

<!-- BEGIN:ascension -->
| Level | Name | Rule added |
|---|---|---|
| A1 | Busy town | Day goals +10%. |
| A2 | Dear stamps | Shop prices +10%. |
| A3 | Tricky mail | Parcels are a tier harder. The Lantern Festival joins the Festivals. |
| A4 | Butterfingers | A broken parcel takes 2 ★ off the day. |
| A5 | In a hurry | Due times 20% shorter, and more parcels are due. |
| A6 | Fickle weather | Once a day the weather turns for 40 s (a warning comes 30 s ahead): hot or cold parcels drift twice as fast. |
| A7 | Grand Festivals | Lighthouse Night joins the Festivals. |
| A8 | Thin stock | The shop shows 3 Stamps, not 5. |
| A9 | Rough days | No gentle first day; tomorrow's cards are the hard ones. |
| A10 | Cold start | No Stamp pick at dawn. The Midwinter Ice Fair joins the Festivals. |
| A11 | Bumpy streets | Running fast over the cobbles of Old Town and Fog Point shakes the fragile parcel in your hands. Walk, or wear sturdy boots. |
| A12 | Restless | An alive parcel that wriggles free does not just hop: it scampers for a nearby roof, and you have to catch it. |
| A13 | Sunset deadline | Each parcel still waiting at sunset takes 1 ★ off the day (3 at most). |
| A14 | Long memories | Mail left waiting for 2 minutes turns grumpy: it tips 40% less, but pays 8 coins to whoever rescues it. |
| A15 | The big day | Festival targets +20%. |
<!-- END:ascension -->

## 9. Unlock conditions

| You get | By |
|---|---|
| The next locked *common-pool* Stamp | Finishing a round (win or lose) |
| The next locked Stamp for that courier | Winning a round with that courier |
| A locked Stamp early | Finishing a round with it in your book (a courier challenge can offer one) |
| The next Ascension level | Winning at the highest level you have open |
| The five general legendary Stamps | Reaching **A5** |
| A courier's first and second personal legendary | Reaching **A6** and **A15** with that courier |
| Pen Pal and Union Card (badge Stamps) | Reaching **A8** |
| Post stamps | Winning (`10 + 2 × level`), commissions |
| A cosmetic | Your first Festival win, commissions |
| Seals on winning Stamps | Winning with a Stamp in your book at your best level (shown in the album) |
| Courier milestones (clothes, then a title) | Reaching A3, A6, A9, A12 and A15 with that courier |
| Story letters | Reaching A2, A5, A8, A11 and A14 with that courier |
| Town trophies | The first win at A5, A10 and A15 (see section 13) |
| Combos in the album | Owning all the Stamps once |
| Town restoration projects | Winning rounds (one each); in free play, paying Warmth at the board |

**Locked Stamps by group**

| Group | Stamps |
|---|---|
| Common pool | franking, sea_legs, aino_buns, green_thumb, clockwork, beacon |
| Ronja | the_round, gold_standard, special_delivery |
| Kai | heave_ho, pitch_perfect |
| Wilma | shepherds_crook, sheepdog_trials |
| Bruno | wrecking_ball, removals_van |
| Siri | second_gear, tailspin |
| Legendary | air_mail_all, chain_letter, midas_post, overtime, perfect_brew |
| Badges | pen_pal, union_card |
| Courier legendary (A6) | postmaster_general, hall_of_fame_arm, master_of_the_flock, immovable_object, eye_of_the_storm |
| Courier legendary (A15) | platinum_post, quickdraw_legend, shepherds_crown, mountain_mover, cloud_strider |
| The Skerries (Ilse's story) | dry_bag, ferry_fare, gulls_errand, spyglass, lamp_keeper, harbour_pilot |
| Chinatown (Mei's story) | crampons, stove_warm, downhill_run, sheepdog_slope, cheese_wheel_express, pass_keeper |

## 10. Day cards, turf and festivals

Each evening you choose tomorrow from **two day cards**. A card sets weather, an event, focus districts, where the day dawns, a reward and a tip multiplier. Gentle cards are easy; hard cards pay more.

**Turf**: every hard card names couriers it *favours* (their **turf**: tip ×1.15) and couriers it makes *tough* (a harder day, but the reward is ×1.5 when you meet the target anyway). Pick cards that match your courier, or dare the tough ones for the *Out of Your Depth* commission.

<!-- BEGIN:cards -->
| Day card | Kind | Weather | Event | Districts | Blurb |
|---|---|---|---|---|---|
| Sunny rounds | gentle | clear | none | harbour, oldtown | Clear skies over the town. |
| Harbour morning | gentle | clear | none | harbour, island | Boats in, crates out. Mail for the harbour and the Island. |
| Lantern night | gentle | clear | lanterns | oldtown, cliffs | Lanterns on the cliffs path; Old Town is out late. |
| Quiet Sunday | hard | clear | none | oldtown, hill | Few parcels, all of them hot. Don't let them cool. |
| Market rush | hard | clear | market | harbour, oldtown | The square is full of stalls, and mail comes twice as fast. |
| Lantern Market | hard | clear | lantern_market | harbour, oldtown | A sister town's lantern fair fills the harbour square and Old Town's street: shoulder to shoulder, stalls everywhere, and a dragon parade. |
| Fog on the cliffs | hard | fog | none | harbour, cliffs | Thick fog: you can see little past the next lamp. |
| First snow | hard | snow | none | hill, oldtown | The first snow: slippery steps, warm thanks. |
| Storm over the harbour | hard | gale | none | harbour, island | A gale off the sea. Tips ×1.3 for braving it. |
| Bridge works | hard | clear | bridge | oldtown, hill | The Grand Bridge is under repair: go round to Old Town, or throw over the hoarding. |
| Kite Hill | hard | gale | kites | hill, cliffs | Midsummer kites over the Hill and the cliffs. The gale is up: throws ride it, letters blow off course, and warm air rises off the slopes. |
| Ice Fair | hard | snow | ice_fair | harbour, oldtown | Midwinter on the frozen canal: skaters circle the ice, and dark patches of thin ice groan under anything heavy. |
| Errands on the Hill | hard | clear | none | hill, cliffs | Half the mail is due soon after it arrives. |
| Fog Point run | hard | fog | none | fogpoint | Mail to and from the village across the coast road. |
| Skerries run | hard | gale | none | skerries | Mail across the strait to the islets. The gale is up and the spray flies: keep fragile things in the satchel. |
| Frozen Skerries | hard | snow | none | skerries | A hard frost: the sea has frozen between the islets and across the strait. You can walk there, if your feet hold. |
| Chinatown run | hard | snow | none | fell | Mail up and down the gate road in the deep cold: hot and cold parcels drift twice as fast, so keep them moving and out of the wind. |
| Snow lantern day | hard | snow | none | fell, hill | Fresh snow over the lanes and the gate road. Nothing is cold enough to stay cold and nothing hot stays hot: everything drifts fast. |

| Festival (day 5) | Joins | Target | Blurb |
|---|---|---|---|
| The Wedding | always | 60 | Everything for the wedding is fragile, and every parcel counts double. |
| Midsummer Market | always | 40 | Stalls fill the square, mail comes twice as fast, and half of it is urgent. |
| Lighthouse Night | A7+ | 51 | The lamp is relit tonight: oil, the new lens and the keeper's supper, all up the cliff path before dark. |
| Lantern Festival | A3+ | 38 | The lantern walk at dusk: the harbour square and Old Town packed shoulder to shoulder, stalls everywhere, the dragon dancing through, and only festival mail. |
| Midwinter Ice Fair | A10+ | 45 | The longest night on the frozen canal: skaters race the rings, the thin ice groans, and every parcel is for the fair. |
<!-- END:cards -->

The **Lantern Market**, **Kite Hill** and **Ice Fair** are special minigames layered onto certain days (stalls, kites that send you skyward, canal skating).

## 11. Pets, gear and cosmetics

**Animals are met, not bought** (in free play). Ten live in and around town: a corgi, a seal, a cat, a pelican, a goat, a fox, an otter, a puffin, an owl and a reindeer. Each turns out in its own place, hour and often weather, and is won with a small moment, never luck. A new game starts with a choice of cat, corgi or seal. The **field book** (title screen) keeps each one's name, where you met and eight small tasks; any five fill its page. You bring one along (two with a pet harness; Wilma brings four), and the right one for a parcel pays +1 ★, up to three times a day. The pet shop and the wardrobe let you choose who comes; coats are free, in the wardrobe. In a round, animals work differently: the evening shop sells pets for that round only.

| Harder to find | Where and when | How it is won | At your heel |
|---|---|---|---|
| Puffin | The ledges on the east side of the lighthouse cliffs, clear days and gales | Step off the cliff top with Jump held and land softly beside it, on the upper ledge and then the lower | A jump doesn't crack fragile mail (a hard fall still does) |
| Owl | The top of the lighthouse cliffs, in fog | Come close while it looks away, stand still when it turns to you; seen moving, it flies to its other perch | You see further in fog; in fog and at golden hour an arrow points to who the parcel in your hands is for (not for secret mail) |
| Reindeer | The lowest terrace of the Hill, in snow | Walk ahead of it, never too far: it follows in your footprints to the patch of lichen | Hot mail cools half as fast, and you don't slide on snow |

**Teaching a trick.** An animal whose field book page is full can teach. Open the field book, find the animal that should learn, press **Learn a trick** and pick its teacher. From then on it is good with the teacher's kind of mail too, as well as its own (+1 ★, still up to three a day). It keeps one learned trick at a time: a new one takes the old one's place, as often as you like. The use at your heel is not taught, only what mail it suits.

**How pets move.** At heel a pet keeps its spot behind you, swings round after you when you turn, and settles when you stop. Sent off alone (an errand, a Dispatch pickup, a fetch, the run home) it plans a route round walls, water and drops; it only hops ahead if it is stuck for 3 seconds.

**Dispatcher (Wilma):** tap Send (or click the 🐾 Dispatch board chip on PC) to open the Dispatch board and pick a sender for your next idle pet; hold Send to send a pet off with what it already carries.

**Postbag (Ronja):** Send plans a Route for the parcels you carry. You can plan again at any time, for example after each delivery or when new mail lands in your bag.

<!-- BEGIN:gearpets -->
| Gear | Cost (Coins) | Effect |
|---|---|---|
| Running shoes | 300 | Light soles: walk a little faster. |
| Pet whistle | 250 | Your pet keeps up, and comes running. |
| Insulated bag | 400 | Hot and cold parcels drift 40 % slower in your hands. |
| Padded box | 600 | Fragile parcels take half the damage. |
| Storm umbrella | 900 | Glide 10 % faster and fall 20 % slower. |
| Big satchel | 1500 | A second small parcel rides in your satchel. |
| Pet harness | 900 | Room for one more pet on your walks. |
| Oilskins | 700 | Spray rolls off: hot and cold parcels keep their temperature longer. |
| Sea boots | 800 | Steady on wet stones: heavy loads slow you less. |
| Net bag | 650 | A salt-proof net bag: fragile parcels take 20 % less damage, in spray too. |
| Waxed coat | 900 | Spray and wind roll off: hot and cold parcels drift 10 % slower and fragile ones take 40 % less damage. |
| Cloud-step shoes | 850 | Soft soles for the lanes' stairs: heavy loads slow you 15 % less and you walk 3 % faster. |
| Brazier flask | 750 | A flask with a little charcoal brazier: Chinatown's deep cold chills your parcels 30 % less. |

| Pet | Carries | Ability |
|---|---|---|
| Harbour cat | 0 | Fetches parcels you threw that nobody caught. |
| Seal pup | 1 | Carries one extra parcel. |
| Pelican | 1 | Carries one, and catches parcels you throw to it. |
| Corgi | 2 | Carries two, and sniffs out the way to their recipient. |
| Goat | 1 | Pulls a two-person parcel on its own, or carries one small. |
| Hill fox | 1 | Good with secret mail. Met above the Hill at dusk. |
| River otter | 1 | Good with urgent mail. Met on the Island. |
| Puffin | 1 | Carries one. With it beside you, a jump does not crack fragile mail. Met on the cliff ledges. |
| Owl | 1 | Carries one. In fog and at dusk it sees further, and points to who your parcel is for. Met on the cliffs in fog. |
| Reindeer | 1 | Carries one. Hot mail beside it cools half as fast, and you keep your footing on snow. Met on the Hill when it snows. |
<!-- END:gearpets -->

**Cosmetics** are chosen in the wardrobe, per courier, with a live preview:

<!-- BEGIN:cosmetics -->
| Item | Slot | How to get it |
|---|---|---|
| Mint coat | outfit | 30 Coins |
| Plum coat | outfit | 30 Coins |
| Sunflower coat | outfit | 40 Coins |
| Navy pea coat | outfit | 50 Coins |
| Bobble beanie | hat | 20 Coins |
| Painter beret | hat | 25 Coins |
| Sailor cap | hat | 35 Coins |
| Flower crown | hat | 45 Coins |
| Post-red satchel | satchel | 20 Coins |
| Canvas satchel | satchel | 20 Coins |
| Starry satchel | satchel | 40 Coins |
| Red runner sled | sled | 25 Coins |
| Birch sled | sled | 25 Coins |
| Gilded sled | sled | 60 Coins |
| Sky umbrella | umbrella | 25 Coins |
| Sunset umbrella | umbrella | 30 Coins |
| Leaf umbrella | umbrella | 30 Coins |
| Forest duffel | outfit | 180 Coins |
| Rose raincoat | outfit | 240 Coins |
| Courier's cap | hat | 150 Coins |
| Quilted satchel | satchel | 160 Coins |
| Starry umbrella | umbrella | 220 Coins |
| Sou'wester | hat | 120 Coins |
| Cable-knit jumper | outfit | 160 Coins |
| Net bag | satchel | 90 Coins |
| Royal Mail coat | outfit | reward |
| Postmistress cap | hat | reward |
| First-class satchel | satchel | reward |
| Pillar-box umbrella | umbrella | reward |
| Varsity jacket | outfit | reward |
| Pitcher's cap | hat | reward |
| Kit bag | satchel | reward |
| Stadium umbrella | umbrella | reward |
| Fell walker's coat | outfit | reward |
| Shepherd's straw hat | hat | reward |
| Treat pouch | satchel | reward |
| Meadow umbrella | umbrella | reward |
| Workshop coat | outfit | reward |
| Harbour sou'wester | hat | reward |
| Hauler's strap bag | satchel | reward |
| Dockyard umbrella | umbrella | reward |
| Skyline jacket | outfit | reward |
| Flight goggles | hat | reward |
| Feather-light pack | satchel | reward |
| Aurora umbrella | umbrella | reward |
| Lantern coat | outfit | reward |
| Midwinter bobble hat | hat | reward |
| Postmaster's cap | hat | commission `every_courier` |
| Storm umbrella | umbrella | commission `tough_two` |
| Lantern-gold satchel | satchel | commission `bruno_lantern` |
<!-- END:cosmetics -->

## Home

**In free play** small finds lie along each day's route (walk close to pick them up), and a tip-top delivery sometimes earns a thank-you gift. In the evening at the post office, the **🏠 Home** button opens the house. Each night gives a few evening points: spend them at the Workbench (craft furniture), Kitchen (cook Snacks: they come along on the next free-play days, up to your pockets) or Pets (care raises the bond, which speeds the pet up). Arranging the room is always free. Finds and gifts are for the host and solo play only for now.

**The long bond.** A pet's bond has 10 levels (♥), each a little dearer, and it never resets. Each evening:
- your pets **greet you at the door** the first time you open Home (a free cuddle, +1);
- only the **first** Feed, Brush and Play of the evening count (a care you have given shows ✓);
- each pet has a **wish** (💭 one of the three): granting it gives 2 more;
- once its wish is granted, the three cares shrink to one **🤗 Cuddle**.

**Fetch wishes.** Each free-play day one of your pets wishes for a **thing from the day**: the cat smoked fish or wool, the corgi driftwood or berries, the pelican a shell or fish, the goat wild flowers or berries, the seal sea glass or a shell, the puffin fish or sea glass, the owl wool or driftwood, the reindeer berries or wild flowers. The morning card says which and where it turns up; a wished find is always somewhere on that day, and a wished gift is what that day's gift-givers give. Pick it up and the top-left chip flashes; at home, press **Give** on that pet's card for 4 ♥ (it costs no evening point).

**Favours give materials.** On free-play days, townsfolk's favours and gathering jobs also give 1–2 fitting things for the evening (Elsa honey, Juho and Bram smoked fish, Veikko driftwood, Aino a jar of jam, and so on).

Levels bring things you can see: ♥1 walks a little faster (up to 15% at ♥5, no more after that), ♥3 a happy trick whenever you deliver, ♥5 a bandana in your colour, ♥6 sniffs out finds from further away and tells you, ♥8 a gold star on the collar, ♥10 best friends (a line in the Album's Couriers tab). The Pets tab shows what the next level brings.

**Rounds keep their pace:** no finds, gifts or evenings in a round. A finished round sends 2–3 souvenir materials home (2 more for a win), shown on the round's end screen.

**Working towards something.** On the Workbench or in the Kitchen, press 📌 on a card to pin it (after a craft, the bench suggests the next piece to pin). On the next free-play days the chip at the top left shows what it still needs (your bag plus today's finds and gifts) and flashes when a find counts, and the finds it needs glow ✦ on the map. Crafting or cooking it unpins it. On a phone, tap the chip, or the 🗺 button by the settings gear, to open the map.

**Gift-givers.** Each free-play morning names 2–3 of the day's recipients who are feeling generous; they have a 🎁 over their home on the map, and a 2-star delivery to them always brings a gift home.

**From the title screen** (with `?free=1`) the **Home** tile opens the house any time outside a day: craft furniture (materials only, no evening points) and arrange the room. Cooking and pet care are for free play's evenings.

**The room.** Home is a little cottage room you can see: the furniture you craft stands in it, and your pets wander about, nap on the pet bed or the rug, and hop, sway or spin when you care for them. On the Room tab the free spots glow: click or tap one in the room (or in the list beside it) and pick what goes there. Drag the room, or push the right stick sideways, to look round a little.

## 12. The town, townsfolk and quests

The town is a harbour, Old Town, a hill, lighthouse cliffs and an island, with a **village, Fog Point,** up the coast, **the Skerries** across the strait once the ferry line is restored, and **Chinatown** behind the Hill once the pass road is cleared. The map (M) shows districts and shops. Fog Point, the Skerries and Chinatown stream in as you near them, each with its own music. **Which places are open** in a round depends on your save, not on a courier's ascension: each *won* round restores the next project on the board (cafe, bakery, sauna, ferry pier, ski hill, lighthouse, coast road, fog light, then the ferry line (the Skerries) on the 9th and the pass road (Chinatown) on the 10th). **Travel** (post bus, ferry, lift) is instant: press Interact at a stop and you arrive at the other end; the day moves on 10 s. **Old Town** is crossed by one bridge, the Grand Bridge.

- About 60 townsfolk each have a home, a daily routine, likes (a parcel trait they prefer), lines of dialogue for a 1–3 star delivery, and a few **little stories**. After a day you delivered to someone, they tell you their next story (up to three a day): it shows on the sunset postcard and the evening screen under *Around town*. The shortcuts (Bram's plank, Eino's jetty, Kaisu's steps, Aarne's ladder) are always open.
- **Quests** (`quests.json`): a townsperson with a `!` offers a task, from simple favours ("fetch Aino's glasses") to story chains. Open the quest log with Tab. The log does not pause the day; conversations and menus do.
- **Favours** on round days are small extra requests worth Coins.
- **The Skerries** (R2): seven islets joined by boardwalks, with eight islanders (Brynja the ferry-woman, Sune the net mender, Ilse the lamp keeper, Aava the chapel warden, Odd the smoker, Pia the schoolteacher, and on the chapel rock Gunnar the boardwalk carpenter and Tuva the lamplighter). Open it at the post office board with **The Skerries ferry line** (rank 5, Fog Point light restored, Torsti's story told). Ride the **ferry** from the little shelter on the Island's far south shore (about x 24, z 97, past Olli and Sanni; free; the trip is skipped and the day moves on 10 s). **The boathouse store** on the boardwalk sells the Net bag and the Waxed coat in free play; its music is `skerries.ogg`. *Spray:* in a gale or fog a fragile parcel held in your hands slowly gets wet; the satchel, a pet's pack, padding and sturdy boots keep it safe. *Ice:* on a snow day the strait and the sea between the islets freeze, so you can walk. Ilse's three-part quest line unlocks six Stamps (Dry Bag, Ferry Fare, Gull's Errand, Spyglass, Lamp Keeper, Harbour Pilot). Two day cards use it: Skerries run (gale) and Frozen Skerries (snow).
- **Chinatown** (R3; its id in the data is `fell`): a district behind the Hill on three tiers (the village street, the sheep terrace with the frozen tarn that is now the koi pond, and the high tea garden), built in a traditional Chinese style: red and orange timber halls with tiered tile roofs, gold trim and lanterns, a paifang gate over the road in, a paved street and plum-blossom trees. Its ten folk are Mei the retired postwoman, Wei the lantern maker, Lan the tea merchant, Jun the lift attendant, Hao the koi keeper and Xiu the high cook, and (M33) on the sheep terrace Lin the tea-house keeper, Bao the noodle cook, Qiu the temple keeper and Ning the dragon-drum maker. A second flight of stairs and a lantern-lit back lane make the valley a loop: the street, up to the terrace, down the north stairs, back along the lane. The temple court's planters are low enough to mantle. Walk east behind the Hill to the gate (it stays shut, with a rope fence, until the pass road is restored; in a round that is the 10th win). Open it at the post office board with **The pass road** (rank 4, the ferry line restored, Ilse's story told). The **lift** between the village street and the high tea garden is free; the ride is skipped and the day moves on 10 s. The valley has **deep cold**: hot and cold parcels drift to room temperature twice as fast there (Brazier Warm and its kin cut that). Mei's three quests unlock six Stamps (Cloud Steps, Brazier Warm, Dragon Descent, Lion Dog, Dumpling Express, Gatekeeper); there are two snow day cards (Chinatown run, Snow lantern day). **The lantern shop** (gear: Cloud-step shoes, Brazier flask) is in the village street and opens in free play with the district. Its own music is `chinatown.ogg`.
- **Regions**: districts are ordered in `src/data/regions.json`; the first match wins and the last is the catch-all. Each has music, a map area and a region, and the registry is checked at load.

## 13. Records: album, badges, commissions, trophies

**The Album** records every Stamp you have seen, its seals (bronze, silver, gold by level won), your combos, courier stats and more. It is full-screen.

**Badges** are awarded at the end of a round:

<!-- BEGIN:badges -->
| Badge | Earned by | Rarity |
|---|---|---|
| 🫖 Steady Hands | Nothing broke all round. | ★★ |
| 🎯 Every Goal Met | Met the star goal all five days. | ★★ |
| 🗂️ Clean Desk | No mail left over at sunset, all round. | ★★ |
| 🤝 Good Neighbour | Did three favours or more. | ★ |
| 🐝 Busy Bee | Forty deliveries or more. | ★ |
| 👛 Full Purse | Finished with 100 coins or more. | ★ |
| 💛 Town Favourite | Beat every day's star goal by a quarter. | ★★★ |
| 📒 Packed Book | Ten Stamps or more in the book. | ★ |
| 🚀 Overachiever | Beat a day's star goal by half again. | ★★ |
| 😅 Close Call | Won the Festival by 3 ★ or less. | ★★★ |
| 🏔️ High Climber | Won at A10 or higher. | ★★★ |
<!-- END:badges -->

**Commissions** are optional goals on the board, unlocked by Ascension, that pay post stamps and cosmetics:

<!-- BEGIN:commissions -->
| Commission | Appears | Goal | Reward |
|---|---|---|---|
| The Whole Post Office | always | Win a round with every courier. | 50 post stamps + hat_postmaster |
| By a Whisker | always | Earn the Close Call badge: win the Festival by 3 ★ or less. | 15 post stamps |
| Out of Your Depth | A5+ | Meet the star goal on two days that are tough for your courier, in one round. | 30 post stamps + umbrella_storm |
| Steady at Six | A6+ | Earn Steady Hands (nothing broken all round). | 25 post stamps |
| The Keeper's Friend | A8+ | Win Lighthouse Night. | 30 post stamps |
| The Longest Night | A10+ | Win the Midwinter Ice Fair. | 40 post stamps |
| Up and Down the Hill | A2+ | Meet the star goal on Errands on the Hill. | 15 post stamps |
| Canal Post | A4+ | Meet the star goal on the Ice Fair. | 20 post stamps |
| Riding the Gale | A2+ | Meet the star goal on Kite Hill. | 15 post stamps |
| Lanterns from Afar | A3+ | Win the Lantern Festival. | 25 post stamps |
| Through Thick and Thin | A3+ | Meet the star goal on a day that is tough for Wilma. | 20 post stamps |
| Everyone's Neighbour | A2+ | Earn the Good Neighbour badge (three favours in a round). | 15 post stamps |
| Shoulder to Shoulder | A2+ | Meet the star goal on the Lantern Market. | 15 post stamps |
| Dragon Bearer | A4+ | Win the Lantern Festival. | 25 post stamps + satchel_lantern |
| Under the Strings | A3+ | Meet the star goal on the Lantern Market, where gliding stops under the lanterns. | 25 post stamps |
| Kite Runner | A2+ | Meet the star goal on Kite Hill. | 15 post stamps |
<!-- END:commissions -->

**Town trophies** are built in the town for good:

<!-- BEGIN:trophies -->
| Trophy | Built by the first win at | Where |
|---|---|---|
| The bandstand | A5 | south of the harbour square |
| The lantern arch | A10 | in Old Town by the canal |
| The courier statue | A15 | on the harbour square |
<!-- END:trophies -->

## 14. Controls

| Action | Keyboard / mouse | Controller | Phone or tablet |
|---|---|---|---|
| Move | WASD or arrows | Left stick | Left thumb |
| Jump / glide | Space (hold in the air) | A | Jump |
| Sled | Shift | LT | Sled |
| Gale dash | C | RB | Dash |
| Mail Hook | V or right mouse | Y | Hook |
| Send (a pet, or your subclass's move) | X | LB (a tap) | Send |
| Interact / pick up / deliver / catch | E (or F) | X | Hand button |
| Drop | Q (or G) | B | Drop button |
| Throw | Hold left mouse | Hold RT | Throw button |
| Pick a Stamp | 1 2 3 (4 skips) | D-pad ◀ ▲ ▶ (▼ skips) | Tap the card |
| Eat a Snack (first / second pocket) | 5 / 6 | D-pad ◀ / ▶ (a Stamp offer takes the D-pad first) | Tap it |
| Quest log (the story page in a story) | Tab or J | D-pad ▼ | |
| Follow a parcel (hold: give it back) | R | D-pad ▲ | Tap the *Deliver to* card |
| Map | M | Back | 🗺 button |
| Turn the camera | Mouse, or , and . | Right stick | Swipe the right side |
| Zoom | | Hold LB, right stick up or down | |
| See-through walls | T | L3 | |
| Settings | Esc | Start | Settings button |
| Ping | Middle mouse or Z | R3 | |

Every key and button can be rebound in **Settings → Controls**, except Settings itself. On a phone the Sled, Dash, Hook and Send buttons show only when your courier can use them. The page can be installed as an app and plays in landscape.

## 15. Co-op and online play

> **Status:** online co-op runs the *free-play day*: open free play (`?mode=endless`; it is hidden on the title), then *Invite friends* on the morning screen copies a `?room=` link. The title has no Host/Join button. Free play now has its own persistent Stamp book and couriers you hire (see *Free play* below); guests send their book in their profile and the host checks it. Rounds are solo today. Plan: `docs/plans/F2-free-play-enrichment.md`.

Up to four couriers share a town over WebRTC peer-to-peer (Trystero). The host runs the sim; guests send *InputFrames* and receive snapshots. In free play, press *Invite friends* on the morning screen and share the link. What you can do together:

- **Throw and catch:** throw towards a friend and the aim helps. They press or hold Interact while the parcel is in the air.
- **Two-person parcels:** each lifts one end with Interact, then walk the same way. Drop with Drop.
- **Boost:** stand still with empty hands and hold Interact. A friend who jumps beside you goes up at 13.5 m/s in place of 8.5.
- **Ping:** middle mouse, Z or R3 marks a place.

More couriers bring more mail: about one more parcel waits at a time for each. The day waits for a dialogue or a menu only when everybody is in one. Stories and rounds are for one courier.


## Town life

*Town life* on the title screen. You are yourself, you live over the post office, and it goes on for as long as you like. No stars and no Stamps.

**A day.** The morning says what the weather is, what is on, who has a birthday and who can show you something. Halla hands over the day's parcels; what you don't deliver comes again tomorrow, for less. The rest of the day is yours. At dusk the sun waits; the day ends when you go to bed. The evening adds up coins, practice and hearts. Each morning is saved; leaving in the middle of a day starts that day again. There is no energy bar: daylight is the only limit.

**What there is to do** is on the left, with the way there. **🎓** over somebody is the only mark there is: they can show you more.

**Skills.** Each has a teacher. The next lesson needs practice, and from level 3 on hearts with the teacher. The notebook (Tab, D-pad ▼, or the book) has a page that says what is missing.

| Skill | With | Practice | What it opens |
|---|---|---|---|
| The post | Halla | Hand over mail | Points for the way you carry it (*Skills*), more parcels |
| Fishing | Eino | Land fish | The Mail Hook, then more water, more kinds of fish |
| Gardening | Saga | Sow, water, pick; help Saga or Elsa | Nine plants, up to eight pots |
| Baking | Aino | Bake at home, or help Aino | Your own oven, seven things to bake |
| Coffee and tea | Noora | Make a cup at home | Your own stove, seven cups |
| Making | Lumi | Make things at your bench | Planks and twine, a net, a crab pot, a cold frame, things with cogs in |
| Knitting | Kaisu | Make things of wool | Yarn, felt, mittens, insoles, a big blanket |
| Carving | Veikko, from the Hill, on Mondays | Carve | Spoons, bowls, a bird table |
| Smoking and keeping | Greta, from Fog Point, on Tuesdays | Fill the larder | Smoked fish, jam, pickles |
| Herbs | Kerttu, from the Lighthouse Cliffs, on Wednesdays | Make things of herbs | Dye, foot salve, soap, cordial |
| Paper | Wei, from Chinatown, on Thursdays | Make things of paper | Paper, ink, lanterns, kites |
| Painting | Meri, from the Lighthouse Cliffs, on Fridays | Paint | Watercolours, postcards, pictures |
| Goats and cheese | Liisa, on the Hill | Milk the goats, make cheese | Cheeses, a goat bell, milk on your step |
| Boats | Ole, on the Island | Row, make things for boats | Pine tar, a boat hook, a boat of your own |
| The sky | Arvo, on the Lighthouse Cliffs | Read the signs | The weather of the days ahead, in your notebook |
| Tea, the long way | Lin, in Chinatown | Taste, brew | Oolong, jasmine tea, one more pot a day |
| Knots | Henrik, on the Lighthouse Cliffs | Tie, make things out of rope | Rope, a net bag, a hammock |
| Sea angling | Rolf, at Fog Point | Fish from the pier there | Five sea fish |
| Drums | Ning, in Chinatown | Play together | Drums, clappers, a lion's head |
| Gliding, the second jump, the dash | Albin, Lumi, Bram | Do them | Three lessons each: slower falls and warm air over the roofs; a higher and then a third jump; two dashes, and a fresh one after a kick off a wall |
| The long line | Juho, by the nets | Swing on the Hook | A longer Hook, mail thrown further, and more speed when you let go |
| Sledding | Matti, on the Hill | Sled | A faster sled, and then dry streets as well |
| Riding the wind | Arvo, once you can glide | Glide in the wind | Three places where the wind lifts you, more of it in rain |
| Tricks of the trade | Mei, in Chinatown, once you can dash | Hand over mail as you dash by | Handing over without stopping, and three short cuts |
| The tide | Brynja, on the Skerries | Make things for the water | A tide table, a tide clock |
| Lamps and lenses | Ilse, on the Skerries | Make lanterns | A storm lantern, a ring of glass |
| The stars | Pia, on the Skerries | Draw the sky | A star chart, a sky that turns |

At level 5 you choose one of two ways, and keep it. A lesson has a question in it. No answer is a mistake; a good one is a little practice extra.

- **Fishing**: stand still at the canal and throw the Hook in; one button does all of it, the one that throws the Hook, and the screen shows which. Press it when the fish tugs. A small thing comes straight out. A fish has to be brought in: **hold** to pull while it rests, **let go** while it swims. The banner turns green (✔) when you are right and red (✖) when you are not, and the metres show whether it is coming in. If the line goes red it snaps. The reeds, the bridge and the harbour mouth have different fish, by day, at dusk, at night and in rain, and only so many bite in one place each day.
- **At home** (the door left of the post office): *Stove* bakes and makes coffee and tea. Take the water off while the marker is in the green, then pour in time. *Crate*: what you put in goes with the night boat, and the coins are there in the morning. The first three of a kind bring the full price, the rest half. *Room*, *Bench*, *Table* and *Desk* are for your things, for making, for supper and for letters.
- **The bench** has six drawers. *Tools and wear* are made once and work every day. *For the day*: press Use (at the bench or in the notebook), one of each a day, and it works until tonight. *For the room*: each thing makes it a little cosier, and a cosy room makes suppers count for more. A padlock says whose lessons bring the rest.
- **Houses**: one that you can go into has a sign, a mat and a ring of light at its step, and an icon on the map. **Your own home** has a teal sign with a house on it. Stand on the step and press Interact: the café, the bakery, the post office, the clock tower, the school, Elsa's, and three more on the Skerries. Inside you walk about: keys, left stick, or tap where you want to go. Next to a person, the counter, the shelves, the list or the board, Interact (A, or the button) opens just that; the door, or *Go out*, lets you out. A parcel in your hand is handed over first. Visitors from other districts sit in the café on their weekday; on other days they are at home.
- **The post bus**: Interact at any stop for the timetable. It says who lives where and who has something to show you (🎓). A ride is free. The Hill and the Cliffs are reached on foot from town, the Island either way. The Skerries are in it once a ferry sails (see *Errands*).
- **Errands**: some things take several visits, and now and then something you bring. The notebook (*Today → Errands*) says who is next and what is still missing. There is no hurry. The first is with Halla, **from day 6**: it opens **the Skerries**, where eight people live, three of them teach, and five more errands begin.
- **A game in time** (milking, rowing, drums): press when the mark meets the ring. Drums play something first, and you play it back.
- **A parcel for further away** comes each morning from post level 2, and pays more than twice as much.
- **The town's list** hangs in the post office: ten things to build. Give materials and coins in bits. What is complete stands the next morning, and is of use to you every day.
- **Work on your home** (at home, *Room → Work on it*): pay, sleep, and it is done. Paint (900 🪙), shelves to the ceiling (1,800), a proper range (3,500: one more tray and pot a day), through to the attic (7,500: more space on the floor and the walls), and once you have the attic, a copper bath (10,000: you walk a little faster) and a tiled stove (16,000: suppers count for more). One job a night.
- **The catalogue** (*Room → The catalogue*): furniture, 350 to 5,200 🪙. Six pieces a week, another page every Monday, all of them again after three weeks. It comes the next morning; put it up under *Room → As it is*. It can't be sold or given away.
- **How cosy your room is**: from 15 chats count for more, from 40 presents do, from 75 suppers do, and from 120 there is something on your step every morning. At supper itself, the first 40 points count.
- **A treat for the town**: at the counter in Noora's café. A long table (600 🪙), the band (1,800) or fireworks (4,500), on the next day, each once a week. Everybody grows fonder of you. For the fireworks, stand still from dusk on and you look up.
- **A parcel for yourself**: order it at the post office. It is there in the morning, and has four surprises in it.
- **People**: the first talk of a day is a chat. Talk again (or press Drop) for the rest: a present (one a day, two a week), what they asked you for, what they sell, an hour's work, an invitation to supper. At two hearts you know what they like, at four what they love. Hearts never fall. A birthday counts four times, and comes every four weeks.
- **The book** (in the notebook): everything there is to find, with a shadow and a hint for what is still missing. Tap a thing to look at it. A full page pays coins, once.
- **Night**: at home in the evening, *Out into the night*. Some fish only bite then, and there are fireflies.

**The written week** has an ending and stays as it was: `?story=town`, or its button on the title if you had begun it. There, **…** over somebody means they have something new to say.

## Story mode

**Origin stories** on the title screen asks whose story: Ronja's is thirty days in six parts, and Kai, Wilma, Bruno and Siri have one of their own each, twelve days in six parts. Any of them can be first, but Ronja's is the best to begin with: the others happen in the same weeks and speak of things from it. A story is for one courier, one day at a time, and each is saved by itself, so several can be under way. Each day begins with a recap and ends on *Call it a day*; the story is saved between days, so leaving in the middle of one starts that day again. The title button then says whose story and which day you go on with. How a story ends depends on what you chose. A story touches nothing in rounds or free play.

The *Story* button in the day's corner (or the quest key) opens the page with the question, what you know and the skills. Replies marked 📌 are remembered.

**The kinds of day:** a round of ordinary mail, a climb, a storm, a hand-over, a day to find something out, and a quiet day. Only the round and the storm have a clock.

**Skills.** You play with the courier's kit and own move, without Stamps or subclasses. Every level gives a point for that courier's tree of three branches: two of their own and *People*, which all five share. Every tree is in [`COURIERS.md`](COURIERS.md#9-story-mode-the-skill-trees), without spoilers.

## Free play

It is hidden on the title, as Town life takes its place. `?mode=endless` in the URL opens it, and `?free=1` brings its buttons back. Free play keeps its own persistent **Stamp book**, separate from a round's. You always play as yourself (rank, gear, pets, looks); hired couriers add Stamps and kit verbs.

- **Time stops** while a Stamp choice, a dialogue, a shop or a menu is open (solo). In co-op the day waits only when every courier is held.
- **Where you are:** a district name flashes in the middle of the screen for about a second when you walk into a new district, and when a day starts running a card says which districts the day's mail waits in.
- **Tips are spendable at once**; opening a shop banks today's tips. Gear, pets and clothes take effect the moment you buy them.
- **Stamp choices** come at dawn and every 3rd delivery: pick one of three, or skip for 10 coins. A Stamp you already hold upgrades to its Stamp+, or pays coins if it cannot.
- **Eight in play:** every Stamp you pick joins your collection for good, and up to eight are equipped at once, whatever their rarity (Keepsakes take no place). Swap them on the evening screen, which also has a small Stamp store. Stamps from different couriers stack.
- **Couriers:** hire at the evening screen (120 coins, +90 for each already hired). A hired courier brings their whole kit and their own move (Vault, Pass, Leapfrog, Roll on, Stay up) and opens their Stamps, but never a subclass. Their trade-off stays behind: no walking slower, no lost cart, satchel or glide. Your throws keep their full length with Bruno hired.
- **Ranks open moves:** glide and Mail Hook at rank 2, sled at 3, double jump and wall kick at 4, gale dash at 5. Legendary and seal Stamps and Stamps that need round state (favours, bonus ★ at sunset, the round shop) stay in rounds.
- **Collection:** every different Stamp you hold counts; milestones at 10, 25, 50, 100 and 150 pay coins, and the bigger ones also give a Keepsake.
- **Festival days:** every 5th day is a Festival with its own weather, event and mail.
- **Your first five days** bring one new thing each: day 1 plain mail, day 2 hot and cold mail, day 3 fragile mail (and two-person parcels), day 4 the Grand Bridge closed for works once Old Town is open (one parcel waits on the harbour side for someone in Old Town: throw it over or go round), day 5 a message in a bottle washes ashore. Each gets a one-line tip the first time it is in your hands. From day 6 days run as usual.
- **Evening:** a full-page screen with your day, the Stamp collection and store, couriers to hire, town restoration, the wardrobe and the way [home](#home).
- **Challenges and animals:** eight district challenges (section 3) and ten animals to meet (section 11).

## 16. Saves, options and URL switches

- Progress is saved in the browser (`localStorage`) with a **version number** (35 now); older saves are migrated automatically (`src/save/migrate.ts`).
- **Quit to title**: during a round, Settings → Game has *Quit to title* (tap twice). The run is kept from its last dawn or shop visit.
- **How to play**: the quick-start card on first launch, and the full guide, from the title screen or Settings → Game. It shows your own key bindings. The words are in `src/data/tutorial.json`; its viewer and the one-time tips are in `src/ui/tutorial.ts`. It is remembered in the browser (`onni.tutorial`, `onni.tips`), not in the save, and is off in the e2e build unless the URL has `?tutorial=1`.
- **Settings**: controls, camera, see-through, volumes, music (including *Custom music*), art style, reduce motion.
- **URL switches**: `?seed=…` fixes the day seed, `?day=…` (seconds per day; default 300), `?mode=endless` (free play, no rounds), `?free=1` (free play's buttons on the title), `?story=ronja|kai|wilma|bruno|siri|demo` (a story; `demo` is the writer's example), `?mode=endless&challenge=meri|olli|mei|halla|mrs_pip|liisa|maja|brynja` (a district challenge), `?wild=1` (animals out in dev and test builds, where they are otherwise off), `?weather=…`, `?event=…`, `?style=…` (art style), `?touch=1` forces touch controls, `?room=…` joins a room.

---

# Part 3: Developing

## 17. Developer guide

**Stack**: Vite + TypeScript, Three.js (render), Rapier (physics), Trystero (WebRTC), Vitest and Playwright (tests), Blender (art, scripted).

```
npm install
npm run dev            # http://localhost:5173
npm run typecheck      # app and sim projects
npm test               # unit tests (Vitest)
npm run test:e2e       # Playwright smoke (needs a VITE_E2E=1 build for the __onni hook)
npm run balance        # bot-driven balance reports into docs/balance/
```

**Layout**

| Folder | What lives there |
|---|---|
| `src/sim/` | **Pure logic.** The whole game's rules; deterministic from the day seed (`rng.ts`, mulberry32). Never imports Three.js or touches the DOM. A test (`tests/architecture.test.ts`) enforces this. |
| `src/render/` | Three.js scene, characters, pets, sky, animation. **Reads** sim state, never mutates it. |
| `src/ui/` | HTML overlays: HUD, shops, album, wardrobe, story page, settings, styles. |
| `src/input/` | Keyboard, pad and touch become an `InputFrame` before the sim reads them. Local and networked play share this path. |
| `src/net/` | Host, guest, protocol (`PROTOCOL_VERSION`), prediction, interpolation. |
| `src/save/` | Save types (`SAVE_VERSION`), migrations, the round log. |
| `src/data/` | **All content as JSON**: Stamps, parcels, couriers, day cards, NPCs, dialogue, quests, regions, cosmetics, hooks, animals, tasks. |
| `tools/` | `layout.py`, `decor.py` (read `regions.json`), `hooks.py` (writes `hooks.json`), `gen_help.py` (this guide), `story.py` (story text to JSON), `voices.py` (compares how story people talk), `blender/` (art). |
| `story/` | The stories as plain text, turned into `src/data/story/*.json` by `tools/story.py`. **Spoilers.** |
| `tests/` | Unit tests per milestone, `tests/balance/` (bots), `tests/e2e/`. |
| `docs/` | `COURIERS.md` (the courier guide), `story-writing.md`, `DESIGN.md`, `plans/` (one per milestone), `research/`, `balance/`, this guide. |

**The ground rules** (from `CLAUDE.md`):

1. `src/sim/` is pure: no Three.js, no DOM, no `Math.random()`.
2. Input becomes an `InputFrame` first.
3. Content is JSON in `src/data/`, not code.
4. Deterministic from the day seed.
5. Solo is the host code with zero guests: one code path.
6. Saves carry a version; any schema change needs a migration in `save/migrate.ts`.
7. Keep `CREDITS.md` current for every asset.
8. One milestone per session. Plan first, get it reviewed, then implement. No new feature until the current milestone's *Done when* passes. End with tests and a deploy (every merge to `main` publishes). Read `CHANGELOG.md` at the start of a session and update it at the end.

**Data flow of a tick**: `loop.ts` fixed-steps the sim. Input → `InputFrame` → `sim/world.ts` (`step`) → state. `render/` reads the state each frame and interpolates. In co-op the host steps the sim and broadcasts snapshots; guests predict their own courier and reconcile.

**Stamp effects**: a Stamp is data: `effects: [{ stat, op: add|mul|flag, value }]`. `sim/stamps.ts` folds the book, gear, subclass and synergies into one `Perks` object (`add` sums, `mul` multiplies, `flag` sets). The rest of the sim reads `Perks` stats, so a new Stamp usually needs *no code* if it reuses an existing stat.

## 18. Cookbook: adding content

**A Stamp.** Add an entry to `src/data/stamps.json` (`id`, `name`, `blurb`, `rarity`, `tags`, `scope`, `effects`, `art.glyph`; optionally `courier`, `style`, `requires`, `needs`). If it uses a *new* stat, add the stat to `PerkStat` and its default in `sim/stamps.ts` and use it where it matters. Add a glyph in `ui/stampart.ts`. Add a test. To lock it, list its id under `locks` in the same file.

**A combo or synergy.** Add to `combos` (`needs: [stampIds]`, `effects`, `hint`) or `synergies` (`tag`). Combos need a glyph too.

**A parcel.** Add to `src/data/parcels.json` (`id`, `name`, `senders`, `size`, `traits`, `weight`, `recipient`, optional `driftSeconds`, `startTemp`, `requires`, `special`). Add its model in `render/parcels.ts` if it needs a new shape; `parcel-models` tests check models against names.

**A day card or festival.** Edit `src/data/daycards.json` (`cards` for a day, `festivals` for day 5). Festival ids are handled in `sim/round.ts`.

**An Ascension rule.** Add a level to `src/data/ascension.json` (`rule`, `value`) and teach `sim/ascension.ts` the new `rule`. Bump `max` and add a test and a CHANGELOG line.

**A courier.** Add to `src/data/couriers.json` (signature, kit, look, challenge) and two entries to `styles` in `stamps.json`; add animation (`anim`) in `render/animator.ts`, a `look` in `character.ts`, and Stamps. Run the bot balance reports (`tests/balance/`).

**A story, or more days for one.** Text files in `story/<id>/`; then `python3 tools/story.py`. The format is in [`docs/story-writing.md`](story-writing.md). The rules are in `sim/story*.ts` and `sim/stage.ts`, the skill trees in `src/data/storyskills.json`.

**A townsperson, a quest, a line of dialogue.** `npcs.json` (look, home, likes), `routines.json` (where they go), `dialogue.json` and `quests.json`. No code.

**A district or region.** `src/data/regions.json` (ordered; first match wins; last is the catch-all) and `tools/layout.py` / `tools/decor.py` regenerate level data from it. `checkRegistry` validates it at load. Plan in `docs/plans/R0-region-registry.md`.

**A save field.** Add it to `src/save/types.ts`, bump `SAVE_VERSION`, add a step in `migrate.ts` and a test in `tests/m6-save.test.ts`.

**A network message.** Edit `src/net/protocol.ts` and bump `PROTOCOL_VERSION`; host and guest must match, or the host rejects the join.

**A hook point.** `tools/hooks.py` writes `src/data/hooks.json`; run it again after the town layout changes.

**An animal.** `src/data/animals.json` (where, when, how it is won, what mail it suits, what its trick is called) and `pets.json` (the pet); a new way of winning one goes in `sim/animals.ts`, its body in `render/pets.ts`.

**A climb, storm or hand-over.** `src/data/tasks.json` (kind, district, keeper, goal, parcels; `challenge: true` for free play, where `weather` and `from`, the courier's place at dawn, are allowed too). The rules are in `sim/tasks.ts` and `sim/world.ts`.

**A cosmetic, badge, commission or trophy.** The matching JSON file under `src/data/` (`cosmetics`, `badges`, `commissions`, `trophies`); badges need a `test` function in `sim/badges.ts`, commissions a `kind` handled in `sim/commissions.ts`.

**An asset.** Add it and note the source and licence in `CREDITS.md`.

## 19. Testing, balance, CI and deploy

- **Unit tests** (`npm test`): per-milestone files (`tests/m*-*.test.ts`) plus architecture, save, net and parcel tests. They run the real sim headless with *bots* (`tests/bots.ts`).
- **E2E smoke** (`npm run test:e2e`): Playwright drives a real browser against a build with `VITE_E2E=1`, which exposes the `__onni` test hook.
- **Balance** (`npm run balance`, not in CI): bot-driven *paced* and *round* bots play whole rounds per courier and ascension level and write `docs/balance/report.md`. Use it after any number change. See `docs/plans/balancing.md` for what "balanced" means.
- **CI and deploy** (`.github/workflows/deploy.yml`): every pull request runs typecheck, unit tests, a production build and the browser suite, which is split over three machines. A merge to `main` builds the game and publishes it to GitHub Pages; so does a manual run on `main`. A change that touches only Markdown files skips the checks.
- **A milestone is done when**: its *Done when* passes, tests are added and the CHANGELOG is updated.

## 20. Art pipeline

- **Characters, town and pets** are built procedurally in Blender (`tools/blender/*.py`, run with `build_assets.py`) and exported as `.glb` into `src/assets/`.
- **Rendering** uses toon shading with inverted-hull outlines (`render/toon.ts`) and three art styles chosen in Settings (or `?style=`).
- **Fonts**: Lilita One (headings, buttons, numbers) and Nunito (body, labels, map). Licences in `src/assets/fonts/`.
- **Research**: `docs/research/courier-graphics.md` has the high-detail courier mock-ups and the proposed three levels of detail (town, close-up, hero) for later.
- **Credits**: every asset is listed in `CREDITS.md`.

## 21. Roadmap and ideas

The build order after this point (each starts with a plan for review):

1. **R1** (done, M25): balance bots that play every courier's verbs. Still open: Kai's strong-bot win rate.
2. **R2** (built): *The Skerries*, a new island region with its own look, the boathouse shop and music. Plan: `docs/plans/R2-the-skerries.md`.
3. **R3** (built): *Chinatown*, a cold hill town with deep cold, a free lift, the lantern shop, its own look and music. Still open: the slope penalty and the avalanche. Plan: `docs/plans/R3-fell-valley.md`.
4. **F1**: free play is caught up (F2, built); co-op is still waiting for review: `docs/plans/F1-free-play-and-co-op.md`, `docs/plans/C1-co-op-design.md`.
5. **The gameplay plan** (M37–M41 and two move slices built, among them the animals, the challenges and all five stories; M42 is next): `docs/plans/G1-gameplay-plan.md`, `docs/plans/R-platformer-moves.md`.

Longer ideas live in `docs/plans/roadmap-enrichment.md`, `docs/plans/brainstorm-power-and-satisfaction.md` and `docs/research/gameplay-enrichment.md`. Good candidates for contributors: more Stamps for under-served tags (temperature has only a few), new day cards, more subclass combos, more townsfolk dialogue, and high-detail character LODs.

---

*This file is partly generated. Edit the prose freely, but leave the `<!-- BEGIN:name -->` / `<!-- END:name -->` markers in place and run `python3 tools/gen_help.py` after changing `src/data/`. `python3 tools/gen_help.py --check` fails if the tables are stale.*
