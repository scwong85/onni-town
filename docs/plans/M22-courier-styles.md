# M22 — Courier play styles

**Status: agreed 2026-12-10 (revision 2) with the recommended answers to every question in section 10.** Built (M22 PR 1–6). Was being built in the slices of section 11. Revision 2:
- Every style now has a **cost** as well as its bonuses.
- Every courier gets a **reason to throw**.
- Express becomes **Rush**, Removals becomes **Bulldozer**, and Shepherd gets **pet jobs**.
- Sprinter's running drop is part of the style, not only its rare.

Section 10 lists the questions to answer before building starts.

## Why
Play-test feedback after M21:
- **Wilma is too strong.** A pet that finishes an errand pops back to her side (`world.ts`, "lost: hop back to heel", for any pet more than 18 m away), so errands are free. In the M21 balance check (typical bot, A0) she won 50–67% of rounds, the highest of the five.
- **Kai can't throw anything heavy.**
- **Siri wants more air movement.** Today she gets one gale dash per jump.
- **Only Kai has a use for throwing.** Anyone can throw, but only Air Mail delivers. For the others a throw passes to a friend, lands in a pelican, or puts a parcel down further away. Rounds are solo, so for four couriers the throw button is nearly dead.
- **The couriers blend together.** Their Stamps mix general bonuses with their own. Two rounds with different couriers can play much the same.

**Goal:** each courier gets **two styles**, built on their foundation. A style is:
- a way of playing, with **at least one decision you make again and again**;
- a **cost** that the other style doesn't have;
- its **own use of the throw**;
- Stamps, a set bonus and a keystone rare.

## Done when
- A pet on an errand runs back to Wilma; it never teleports.
- Kai can throw a heavy parcel a short distance.
- Siri has more to do in the air.
- Every courier has a solo use for the throw button. Only Kai delivers by throwing into someone's arms.
- Each of the 5 couriers has 2 styles, each with a cost, a throw use, ≥4 Stamps (old and new), a set bonus and a keystone.
- A bot that drafts one style and a bot that drafts the other win within 10 points of each other at A0. Every courier's typical A0 win rate is between 35% and 65%.
- Saves from M21 load unchanged, and guests predict the new movement.

## 1. Fixes to the foundation (ship first, on their own)
| Courier | Change |
|---|---|
| **Wilma** | A pet that delivers on an errand **runs back** at its trot speed. It counts as *returning* and takes no new parcel until it reaches her (within 3 m). Pets at heel (following her, not on an errand) may still hop back if left more than 18 m behind; returning pets never do. |
| **Kai** | Heavy one-person parcels can be thrown **a short way** (15% of his range, about 4–5 m), with a 50% slower charge. Air Mail works with them, but they never count as a Long shot. Two-person parcels still can't be thrown. |
| **Siri** | **Air refresh:** a drop-off made in the air gives back the gale dash *and* the double jump. (As built: the dash already came back on any landing, roofs included, so the roof rule added nothing; the double jump came instead.) |

## 2. The style system
- **Styles come from the Stamps you collect** (no menu). Each courier Stamp is tagged with style `a` or `b` in `stamps.json`, and the card shows a badge with the style's name and colour.
- **Set bonus:** 3 Stamps of one style give its **bonus**; 5 give its **capstone**. This reuses the M19a synergy machinery.
- **Costs come with commitment:** a style's cost applies once you hold its **bonus** (3 Stamps). Holding 3 of each style means paying both costs, so dabbling is allowed but leaning one way is better.
- **Dawn pick (day 1):** always offers one starter from each of the courier's styles plus one general Stamp.
- **Keystones:** each style has one, a courier rare that changes a rule. One per courier is available from the start; the other unlocks after the first round won with that courier (M19a lock list).
- **The throw:** each courier's own throw use comes from their signature (section 3) or their style. Kai keeps the only throw that delivers into someone's arms.
- **Album:** the Couriers tab shows the two styles and how often each was played through a round.
- **As built (PR 2):**
  - Styles live in `stamps.json` `styles` (courier, id, name, colour, blurb, starter, bonus, capstone, cost). `perksFor` applies them after combos, via `activeStyles()`. Badge counterfeits (Pen Pal, Union Card) count too, as masteries do.
  - Every existing courier Stamp is tagged. Kai's Strongarm and Siri's Sprinter have few Stamps until PRs 4 and 5 add theirs.
  - Parts that need a later mechanic are left out until it exists: Rush's pouch, Postbag's capstone, Tower's capstone (sway), Bulldozer's (barge), Shepherd's capstone, Dispatcher's (errand speed-up) and Sprinter's momentum.
  - Interim bonuses until then: Rush gives +2 s of chain per on-time due delivery; Dispatcher's pets trot 15% faster; Shepherd's pets carry one more; Bulldozer and Sprinter walk 5% and 6% faster.
  - Keystones and their locks come with their Stamps in PRs 3–5. The Album shows each courier's styles; how often each was played comes with PR 6.

## 3. Everyone's throw
Kai delivers by throw. The others get a throw that **feeds their own plan**, not a weaker Air Mail. The signature uses below are added to each courier's signature card, so every round has them; the styles extend them.

| Courier | Throw use (signature) | Why it's theirs |
|---|---|---|
| **Ronja** | **Post slot:** a *letter or small parcel* thrown into a house's **letterbox** (a fixed target on the door, within 4 m) is delivered when the recipient lives there and is home. Letterboxes, not people. | The postie's own trick. It only covers small mail at home addresses, so it leaves Kai's niche alone. |
| **Wilma** | **Fetch!:** throw a parcel near a pet and it catches it. If that parcel has a recipient, the pet sets off on an errand straight away. | Her pets are her hands. It's quicker than load-then-Send, and aim decides which pet goes. |
| **Bruno** | **Heave:** with no glide, he throws a parcel **over** an obstacle (a fence, a canal, a wall up to 3 m) to a spot he then walks round to. A heaved parcel takes no drop damage. Heavy parcels can be heaved 3 m. | Short, strong throws around the town's barriers. |
| **Siri** | **Drop throw:** from the air, a parcel thrown **downward** that lands within 1.5 m of its recipient's feet is a drop-off. | Her drop-off, extended to a dive-bomb; only from above. |

## 4. Ronja: the all-rounder (chain + satchel)
**Style A, Rush (urgent mail, on time).** Ronja takes the hard parcels nobody else wants.
- New mechanic, **priority pouch:** one *due* parcel can ride in a pouch where it never drifts and gets 15 s more on its due time.
- Cost: your chain grows only from deliveries **made on time**. A late delivery keeps the chain but adds no link.
- Throw: *Rush Slot* (u): a post-slot delivery of a due parcel always counts as on time.
- Stamps:
  - Existing: Rounds, Quick Sort, Encore, Special Delivery.
  - New: *Hand-off* (c): a delivery within 3 s of its pick-up gets +1 star. *Second Wind* (u): the first time each day your chain would break, it holds for 4 s more.
- Keystone, *First Class Rush* (r): gold and black seals go in the priority pouch too, and a seal delivered from the pouch gets +1 star.
- Bonus (3): +1 pouch. Capstone (5): every on-time due delivery adds 2 s to the chain timer.

**Style B, Postbag (a full satchel and a planned round).**
- New mechanic, **street runs:** deliveries in the same district within 10 s of each other form a run. Each delivery after the first in a run gives +1 Warmth.
- Cost: your **walk speed drops 2% for each parcel** in the satchel.
- Throw: *Letterbox Spree* (u): post slots reach 6 m, and two thrown within 2 s count as a run.
- Stamps:
  - Existing: Pigeonholes, Envelope Folding, Bulk Rate, Round Robin, Express Bag, Registered Post.
  - New: *Street Map* (c): satchel parcels for this district glow on the list, and starting a run refills the chain timer. *Doorstep Drop* (u): handing over from the satchel takes no pause.
- Keystone, *The Round* (r): while your satchel is full, runs give +2 Warmth per delivery.
- Bonus (3): satchel +1. Capstone (5): a run of 4 or more heals 1 Goodwill (once a day).
- **As built (PR 3a):** the pouch and street runs are in Ronja's signature, so both styles have them; Rush's bonus is +1 pouch, as planned, but Postbag's bonus stays satchel +1 from PR 2. Street Map and Doorstep Drop were not added: Hand-off and Second Wind cover Rush, and Letterbox Spree (post slots reach 6 m) covers Postbag. A seal in the pouch also gets the 15 s.

## 5. Kai: the thrower
**Style A, Sharpshooter (far, precise, flashy).**
- Cost: **throws from closer than 4 m don't count as Air Mail**; you must walk up and hand those over.
- Stamps:
  - Existing: Fastball, Curveball, Bullseye, Long Ball, Homing Mail, Pitch Perfect, Trick Shot.
  - New: *Steady Aim* (c): standing still while charging shows the landing ring, and full charge is 10% further. *Bank Shot* (u): a throw that bounces once off a wall or roof still counts as Air Mail, and tips +50%.
- Keystone, *Crow's Nest* (r): Air Mail from 3 m or more above the recipient gets +1 star and +1 Warmth.
- Bonus (3): a Long shot from 8 m (was 10 m). Capstone (5): every Long shot adds a chain link and refills its timer.

**Style B, Strongarm (short, heavy, fast).**
- Cost: **throw range −30%**; Long shots become rare.
- Stamps:
  - Existing: Quick Release, Catcher's Mitt, Soft Hands.
  - New:
    - *Shot Put* (c): heavy throws reach 60% further and charge at normal speed.
    - *Juggler* (u): carry one small parcel in your other hand; a second throw within 1 s needs no charge.
    - *Rapid Fire* (u): each Air Mail within 4 s of the last tips +10% more, up to +50%.
- Keystone, *Heave-Ho* (r): Kai can throw a two-person parcel 3 m on his own, and heavy Air Mail gives +2 Warmth.
- Bonus (3): throws charge 25% faster. Capstone (5): heavy parcels don't slow you.
- **As built (PR 4a):**
  - Every Sharpshooter and Strongarm part was already live from PR 2.
  - Steady Aim: +10% range for a full charge thrown standing still. The aim arc already shows the landing, so no new ring was added.
  - Bank Shot: the first wall a throw hits sends it back at 75% speed instead of dropping it. A banked Air Mail tips +50%.
  - Crow's Nest is the open keystone. Heave-Ho is locked until a win with Kai, at the front of his lock list.
  - **Juggler is simplified:** a throw within 1.5 s of the last needs no charge. A second parcel in the other hand would need a two-hands carry model that nothing else uses, so it is left out.
  - Heave-Ho clears Kai's no-cart rule. He carries two-person parcels himself (as Bruno does) and throws them the short heavy distance. With it, solo rounds deal him two-person mail again. A two-person parcel a partner is also holding can't be thrown.

## 6. Wilma: the pet tamer
**Style A, Dispatcher (a fleet sent around town).** Built on errands, with the section 1 return trip as its limit.
- Cost: **the parcels you deliver yourself tip −25%**. Your pets are the business.
- Throw: Fetch! (section 3), plus *Long Leash* (c): Fetch! reaches pets up to 12 m away.
- Stamps:
  - Existing: Good Boy, Whistle Stop, Sheepdog Trials, Treat Pouch.
  - New: *Recall Whistle* (c): hold Send to call every returning pet; they run back twice as fast. *Relay* (u): a returning pet picks up a waiting parcel near its path and brings it to you.
- Keystone, *Courier Dogs* (r): pets on errands take shortcuts (jumping fences, walking through crowds), and your chain doesn't tick down while a pet is out.
- Bonus (3): one more pet can be out at once without slowing the others. Capstone (5): an errand that ends in 3★ sends the pet back at double speed.

**Style B, Shepherd (the herd walks with her, and each pet has a job).**
- New mechanic, **pet jobs at heel:** each kind of pet does something for her while it walks beside her. She chooses which pet walks closest (Send taps cycle the lead pet), and the lead pet's job is twice as strong.
  - Goat: pushes doors and gates open, so hand-overs at closed doors work.
  - Corgi: barks a recipient who is out walking over towards her.
  - Pelican: catches parcels she tosses up and hands them back. A toss-and-catch keeps the chain going for 2 s.
  - Seal: carries the heavy load, so she isn't slowed.
  - Cat: warns of the next parcel due within 30 s.
- Cost: **Send is disabled** while you hold the bonus. The herd never leaves.
- Throw: *Toss to the Lead* (u): a parcel thrown to the lead pet is caught and handed over by the pet at the next door. It counts as her own delivery, with no tip penalty.
- Stamps:
  - Existing: Kind Words, Pack Leader, Kennel, Herding, Woolly Socks.
  - New: *Flock* (c): walk +3% for each pet at heel (up to 4). *Bellwether* (u): crowds part for the herd.
- Keystone, *Shepherd's Crook* (r): every pet's job counts as if it were the lead.
- Bonus (3): +1 Warmth on deliveries from a pet's back. Capstone (5): each pet at heel adds 1 s to the chain timer.
- **As built (PR 4b):**
  - **Pet jobs are in Wilma's signature,** so both styles have them; the lead pet (2×) matters most to Shepherd, who picks it with Send. The jobs, per level:
    - Corgi: +0.25 m hand-over reach.
    - Goat: her parcels (in hand, satchel or on a pet) cool 25% slower.
    - Pelican: +1 s on the chain timer.
    - Cat: +5 s on due times.
    - Seal: lifts her no-heavy rule.
  - **The planned jobs were swapped for ones the sim already models:** door pushing, barking walkers over, toss-and-catch and the 30 s warning would each need new systems. A pet on an errand or fetching does no job. A star marks the lead pet over the network (protocol 15).
  - **Dispatcher:**
    - Long Leash: pets catch from 50% further away, not 12 m.
    - Recall Whistle: pets run home 50% faster, always (no hold).
    - Relay: as planned, within 2.5 m.
    - Courier Dogs (open keystone): only the chain part. The fence and crowd shortcuts are left out.
    - The bonus stays the PR 2 errand speed (+15%). The capstone is as planned.
  - **Shepherd:**
    - With Send off, Fetch! catches stay on the pet's back.
    - Toss to the Lead: the lead pet hands over what it carries when it walks within 1.8 m of the recipient (via a hand-over, so no errand tip cut).
    - Flock: a flat +10% walk.
    - Bellwether: heavy parcels don't slow her (crowds parting was left out).
    - Shepherd's Crook is locked until a win with Wilma, at the front of her lock list. The bonus and capstone are as planned.

## 7. Bruno: the strong one
**Style A, Tower (many parcels stacked high).**
- New mechanic, **sway:** a stack of 5 or more sways when you turn sharply or land hard. Past a limit, the top parcel slides off.
- Cost: sway itself. Tall towers need care at corners.
- Throw: *Top Off* (c): throw the top parcel of the stack (normal 3 m range) without breaking stride. It lands at the recipient's door and is delivered when they're home, like Ronja's post slot but for any small parcel, at shorter range.
- Stamps:
  - Existing: Taller Tower, Forklift, Steady, Deadlift.
  - New: *Balancing Act* (c): sway is halved. *Dumbwaiter* (u): deliver the top parcel by walking past its recipient (no stop).
- Keystone, *Skyscraper* (r): the stack has no limit, and each parcel above the 4th gives +1 Warmth when delivered.
- Bonus (3): +1 stack. Capstone (5): no sway at all.

**Style B, Bulldozer (straight lines through town).** Bruno makes his own routes.
- New mechanic, **barge:** walking straight for 1.5 s builds a charge. At full charge he knocks crowds aside, pushes carts, and breaks through **marked shortcuts**: weak fences, crates and market stalls, placed at a few spots in each district and reset each day. Day cards like Bridge Works and Market Rush add more.
- Cost: **stack −1**, and a hit at full charge knocks the **top** parcel loose.
- Throw: Heave (section 3), extended by *Over the Top* (u): heaves reach 6 m and can go over rooftops.
- Stamps:
  - Existing: Shoulder Charge, Big Mail Bonus, Iron Grip, Sturdy Boots, Warm Hands, Removals Van.
  - New: *Battering Ram* (c): charge builds in 1 s. *Clear the Way* (u): a shortcut he breaks stays open for the rest of the day.
- Keystone, *Wrecking Ball* (r): at full charge, heavy and two-person parcels give +1 star, and a broken shortcut gives +2 Warmth.
- Bonus (3): heavy parcels take no drop damage. Capstone (5): full charge also makes you immune to slips (snow, rain).
- **As built (PR 3b):**
  - Sway counts the parcels **on** the stack: it starts at 4 there, plus the one in his arms. Each parcel over the limit makes it build faster. It builds from turns faster than about 170°/s and from hard landings, and settles by itself. At full sway the top parcel slides off in front of him. Steady saves it from damage.
  - The barge is in Bruno's signature, so both styles have it. The charge builds while he walks fast and straight, and resets on a turn or a stop. At full charge, walkers and townsfolk don't block him and he isn't pushed. A HUD bar shows the charge.
  - Top Off sends the stack's top parcel with the normal throw. It is delivered by the letterbox, like Ronja's post slot, if it lands within reach of a home recipient. Dumbwaiter hands the top parcel over within 1.8 m without the thank-you pause.
  - Over the Top lifts the heave and the throw cap to 6 m. Rooftop arcs come with the normal throw physics.
  - Skyscraper gives +6 stack, not "no limit": the HUD and the bot still need a number.
  - Bulldozer's bonus stays the interim +5% walk. Heavy parcels hardly take drop damage once heaved, so the planned bonus would add little.
  - **Moved to PR 3c:** breakable shortcuts, Clear the Way, and Wrecking Ball's +2 Warmth per broken shortcut. Wrecking Ball's +1 star is in.
  - Guests didn't see sway, the charge or the lean until PR 3c added them to the player snapshot.
- **As built (PR 3c):**
  - **Breakables are existing obstacles, not new ones.** The town is open, with few chokepoints, and the passers-by's routes are baked. New barriers would make other couriers walk round and break those routes. So Bruno breaks what is already there:
    - the town's three crate stacks and four plaza stalls;
    - the Market day's six stalls;
    - the Bridge Works day's two barriers, which close the east bridge to everyone else: a real shortcut.
  - The barriers on rank-locked district gates are not breakable: they gate progression.
  - Breaking: at full charge, walking into one switches its collider off (`physics.setBroken`). It stands again after 20 s, once nobody is inside it, or stays down all day with Clear the Way. Splinters and a beat of hit-stop show it.
  - Bulldozer's cost (top parcel knocked loose) applies to every break.
  - Wrecking Ball's Warmth: Warmth only comes from deliveries and favours, so the +2 goes on the first delivery within 10 s of a break.
  - Protocol 14: snapshots carry what is broken, as indices into the day's breakable list, the same on every peer. They also carry the player's sway and charge, and the pouch flag (PR 3a had mapped it on the host but never encoded it). Guest prediction switches the same colliders off.
  - The plan's "a few spots in each district" and Market Rush additions are not built; the district layouts would need new chokepoints first.

## 8. Siri: agility
**Style A, Sky Courier (stay off the ground).** Builds on the section 1 dash refresh.
- Cost: **hard landings break the parcel you carry** (25% damage, where others take none). The street is dangerous for her.
- Throw: the drop throw (section 3), plus *Dive Bomb* (u): a drop throw from 6 m or more gets +1 star.
- Stamps:
  - Existing: Kite String, Slipstream, Cloud Nine, Updraft, Tailspin, High Dive, Sky Mail, Express Lane.
  - New:
    - *Second Dash* (u): two gale dashes per jump.
    - *Thermals* (c): gliding over a chimney or a sunny roof lifts you gently.
    - *Dive* (u): press Crouch in the air to dive. A drop-off from a dive tips +50%.
- Keystone, *Never Land* (r): while you're in the air, the chain timer stops.
- Bonus (3): glide 15% faster. Capstone (5): any delivery made in the air refreshes the dash and the double jump.

**Style B, Sprinter (on the ground, momentum, jump at the end).**
- New mechanic, **momentum:** running without a hard turn or a stop fills a meter over 3 s. Full momentum is a sprint; a hard turn, a bump or a stop empties it. It lives in movement state, so guests predict it.
- **Running drop** (part of the style; it unlocks with the starter Stamp *Running Start*): at full momentum, a jump-and-release within 2 m of the recipient counts as a drop-off at any height.
- Cost: **glide −30%** while you hold the bonus. She's a ground runner now.
- Throw: *Pass on the Run* (u): at full momentum, a parcel thrown forward lands where you'll be 1 s later, so you can catch it again without slowing. Use it to get past crowds and gaps without losing momentum. Catching it back adds +5% momentum.
- Stamps:
  - New:
    - *Running Start* (c): momentum gives up to +20% walk speed, and unlocks the running drop.
    - *Long Jump* (u): a jump at full momentum goes 50% further and keeps its speed.
    - *Slide-by* (u): hand over at full momentum without stopping, and keep the momentum.
    - *Hurdler* (c): vaulting low walls and fences keeps momentum.
  - Existing, moved here: Hot Potato.
- Keystone, *Second Gear* (r): momentum can go past full to +35%, and a running drop at that speed gets +1 star.
- Bonus (3): momentum fills in 2 s. Capstone (5): full momentum stops hot and cold parcels drifting.
- **As built (PR 5):**
  - **Sky Courier:**
    - Second Dash: two gale dashes per jump.
    - Thermals: gliding up to 10 m over a building at least 3 m tall and 3 m wide rises at up to 1.5 m/s. The level has no chimney or sunny-roof data, so any building counts.
    - Dive: *Sled held* in the air (there is no Crouch button) drops her at 18 m/s with no glide. She lands no harder than a long drop, so the Sky cost doesn't punish it. A drop-off made in a dive tips +50%.
    - Dive Bomb: a drop throw from 6 m above its recipient gets +1 star.
    - Never Land (open keystone): the chain stops while she is in the air.
    - The bonus and capstone were already built in PR 2.
  - **Sprinter:**
    - Momentum is part of movement state and the snapshot (protocol 16), so guests predict it. It fills over 3 s (2 s with the bonus) while she runs at 80% of her speed or more. A stop, a turn faster than 5 rad/s or a bump empties it. A HUD bar shows it.
    - Running Start (the starter, replacing Hot Potato) turns momentum on, adds up to +20% speed, and adds the running drop.
    - **The running drop was reworked:** her signature drop-off already reaches about 3 m sideways at any jump height, so "a drop-off at any height within 2 m" would add nothing. Instead, at full momentum a drop-off reaches 4 m and tips +25%.
    - Long Jump: 1.5× speed, kept until landing.
    - Slide-by: the held parcel is handed over within 1.8 m while running past.
    - Hurdler: there is no vault move, so only a stop or a hard turn empties momentum.
    - Second Gear (locked until a win with Siri, at the front of her lock list): momentum goes to 1.75, which is +35% speed; a drop-off at 1.5 or more gets +1 star.
    - The capstone stops drift at full momentum.
    - **Pass on the Run is left out:** a self-pass would need a new catch-your-own-throw rule, and the running drop already gives Sprinter her "throw".
- **Play-test changes (PR 6), from the user's own play-test:**
  - **Siri:** Sprinter had 6 Stamps to Sky's 14, and running was slower than gliding with glide Stamps (glide about 11 m/s against a run at 7.2 m/s), so there was no reason to stay on the ground.
    - Momentum is faster: Running Start now goes to +40% (8.4 m/s). The Sprinter bonus adds +10% at full. Second Gear goes to 2.0, which is +80% (+100% with the bonus).
    - Six new Sprinter Stamps:
      - Spikes (c): run 10% faster.
      - Cornering (c): a hard turn drops momentum to 3/4.
      - Steady Pace (c): a stop keeps half.
      - Flying Start (u): a ground gale dash fills momentum.
      - Hot Streak (u): +40% tips at full momentum.
      - Pacer (r): the chain holds at full momentum, Sprinter's answer to Never Land.
    - Sprinter now has 12 Stamps.
  - **Wilma:** the two styles played alike until the third Shepherd Stamp silently turned Send off.
    - Shepherd's dawn starter is now Toss to the Lead (made common), so a Shepherd pick changes how she delivers from day one.
    - Flock is now "pets at heel do their jobs 50% better" (it was a second walk-speed Stamp).
    - Every style-tagged card, in a pick or the shop, now says where it takes its style (*Shepherd 2/3*). The card that would turn a style on spells out the bonus and the cost.
    - A toast says when a style turns on (with its cost) and when its capstone does.
    - Send with Send off names the new lead pet.
  - **The balance pass is skipped** at the user's request; they play-test instead. The style-leaning balance bot (`BAL_STYLE`) stays in `roundBot.ts` for later. Its first runs showed it losing with styles because the Stamp value table predates M22.

## 9. Tech notes
- **Data:** new Stamps, `style` tags, set bonuses and costs (as synergies with negative perks), letterbox positions (`town.json` doors), and breakable shortcuts (`dressing.json` with a `breakable` flag). All of it goes in JSON.
- **Rules in `sim/`:** sway, momentum, barge, street runs, the priority pouch, pet jobs, the heavy throw, the errand return, and the four new throw results (post slot, Fetch!, heave, drop throw).
- **Save:** no schema change expected, since Stamps are ids. If the Album records styles played, that is save v13 with a migration.
- **Protocol:**
  - Momentum, sway, barge charge, the second dash, pet jobs and the errand return are snapshotted state, so the protocol version goes up by one.
  - Breakable shortcuts are world state that comes from the day seed, with a `broken` event.
  - Movement changes go in shared `players.ts`, so guest prediction matches.
- **Bots:** the paced bot gets a style preference (its ranking favours one style's Stamps) and learns the throw uses (as time saved), heavy throws and running back, so the balance grid can compare styles.
- **Art:** style badges, about 40 new glyphs (graphics PR 5–6 pipeline), a sway wobble, a momentum streak, a barge dust trail, letterboxes on doors, and breakable shortcut props.

## 10. Questions for review
1. **Soft or hard styles?** Recommend **soft**: styles come from the Stamps you collect, and costs apply from 3 Stamps of a style.
2. **Keystones:** one per courier from the start and the second after the first win with that courier, or both from the start? Recommend the first.
3. **Style costs:** recommend **yes**, as above. Without costs the styles blur together again.
4. **Bruno's sway:** recommend **yes**, from 5+ parcels.
5. **Kai's Heave-Ho** (throwing a two-person parcel): recommend **yes**, as the Strongarm keystone.
6. **Wilma's return:** recommend that a returning pet is unavailable until it's back (strict), with Recall Whistle as the answer.
7. **Breakable shortcuts:** they need new props and a few per district. Recommend reusing existing fence, crate and stall props, with about 3 per district.
8. **Signature throw uses for everyone** (post slot, Fetch!, heave, drop throw): recommend **yes**, in PR 1, so every courier has a solo use for the throw from the start.

## 11. Slices (each its own PR)
1. **Foundation:** Wilma's pets run back, Kai's heavy throws, Siri's dash refresh, the four signature throw uses (with letterboxes), and a quick balance check.
2. **Style system:** tags, badges, set bonuses and costs, the dawn pick, keystone locks. Existing Stamps are tagged.
3. **Ronja and Bruno:** priority pouch, street runs, sway, barge and breakable shortcuts, and their Stamps. (Built as 3a Ronja, 3b Bruno's Tower and barge, 3c breakable shortcuts.)
4. **Kai and Wilma:** bank shots, juggling, relay and recall, pet jobs, and their Stamps.
5. **Siri:** momentum and the running drop, the second dash, dive, thermals, and her Stamps.
6. **Balance** with the style-preferring bot, then docs and deploy.

## Not in M22
- New couriers.
- Co-op-only styles.
- Rebalancing general (non-courier) Stamps, except where a courier style duplicates one.
