# M22 — Courier play styles

**Status: plan for review (2026-12-10).** Nothing is built yet. Section 9 lists the questions to answer before building starts.

## Why
Play-test feedback after M21:
- **Wilma is too strong.** A pet that finishes an errand pops back to her side: `world.ts` "lost: hop back to heel" teleports any pet more than 18 m away. That makes errands free. In the M21 balance check (typical bot, A0) she won 50–67% of rounds, the highest of the five.
- **Kai can't throw anything heavy**, so his signature does nothing for a third of the mail.
- **Siri wants more air movement.** Today she gets one gale dash per jump and a double jump.
- **The couriers blend together.** Each has a signature, but their Stamps mix general bonuses (walk faster, tips +x%) with their own. Two Ronja rounds play much like two Bruno rounds.

Goal: give each courier **two distinct play styles**, built on their foundation. Each style has its own Stamps, at least one new mechanic, and a keystone rare that changes a rule.

## Done when
- A pet on an errand runs back to Wilma; it never teleports.
- Kai can throw a heavy parcel a short distance.
- Siri has more to do in the air.
- Each of the 5 couriers has 2 styles, each with ≥4 Stamps (old and new), a set bonus and a keystone.
- A bot that drafts one style and a bot that drafts the other win within 10 points of each other at A0. Every courier's typical A0 win rate is between 35% and 65%.
- Saves from M21 load unchanged, and guests predict the new movement.

## 1. Fixes to the foundation (ship first, on their own)
| Courier | Change |
|---|---|
| **Wilma** | A pet that delivers on an errand **runs back** at its trot speed. It counts as *returning* and takes no new parcel until it reaches her (within 3 m). Pets at heel (following her, not on an errand) may still hop back if left more than 18 m behind; returning pets never do. The errand stays worth sending, because she keeps walking meanwhile. She just can't fire off a parcel every few seconds. |
| **Kai** | Heavy one-person parcels can be thrown at **40% of the normal range** (about 4–5 m at full charge). Air Mail works with them, but they never count as a Long shot. Two-person parcels still can't be thrown. A heavy parcel that lands on the ground takes the usual drop damage. Charging a heavy throw is 50% slower. |
| **Siri** | **Air dash refresh:** a drop-off gives the gale dash back, and so does landing on a rooftop (any surface above 3 m). She can chain roof → dash → drop-off → dash without touching the street. |

These three are small, testable and balance-relevant. They ship as PR 1, with a quick bot check.

## 2. The style system
- **Soft styles, no menu:** a style is the set of that courier's Stamps you collect. Each courier Stamp is tagged with style `a` or `b` (`stamps.json`: `"style": "a"`), and the card shows a small badge with the style's name and colour.
- **Set bonus:** reuses the M19a synergy machinery. 3 Stamps of one style give the style's **bonus**; 5 give its **capstone**. Both are listed below.
- **The dawn pick** (day 1) always offers one starter from each of the courier's styles plus one general Stamp. The first choice of the round points a direction without locking it.
- **The keystone** of each style is a courier rare that changes a rule. One keystone per courier is available from the start. The other unlocks after the first round won with that courier, using the M19a lock list.
- General Stamps (no courier) stay as they are, and either style can use them.
- The Album's Couriers tab shows the two styles and how often each was played to the end of a round.

## 3. Ronja: the all-rounder (chain + satchel)
**Style A, Express (keep the chain alive at speed).**
- Existing: Rounds, Quick Sort, Momentum, Encore, Special Delivery, Gold Standard.
- New:
  - *Hand-off* (c): a delivery within 3 s of its pick-up gets +1 star.
  - *Second Wind* (u): the first time each day your chain would break, it holds for 4 s more.
- Keystone, *Express Post* (r): at chain ×2.0 you walk 15% faster and pick up parcels without stopping (walk-over pick-up).
- Bonus (3): chain timer +3 s. Capstone (5): a chain that reaches ×2.0 stays at ×2.0 until it breaks.

**Style B, Postbag (a full satchel and a planned round).**
- Existing: Pigeonholes, Envelope Folding, Bulk Rate, Round Robin, Express Bag, Registered Post, Signature Required.
- New mechanic, **street runs:** deliveries in the same district within 10 s of each other form a run. Each delivery after the first in a run gives +1 Warmth.
- New:
  - *Street Map* (c): satchel parcels for the district you're in glow on the delivery list, and starting a run refills the chain timer.
  - *Doorstep Drop* (u): handing over from the satchel takes no pause.
- Keystone, *The Round* (r): while your satchel is full, street runs give +2 Warmth per delivery instead of +1.
- Bonus (3): satchel +1. Capstone (5): a street run of 4 or more heals 1 Goodwill (once a day).

## 4. Kai: the thrower
**Style A, Sharpshooter (far, precise, flashy).**
- Existing: Fastball, Curveball, Bullseye, Long Ball, Homing Mail, Pitch Perfect, Trick Shot.
- New:
  - *Steady Aim* (c): standing still while charging shows the landing ring, and full charge is 10% further.
  - *Bank Shot* (u): a throw that bounces once off a wall or roof still counts as Air Mail, and tips +50%.
- Keystone, *Crow's Nest* (r): Air Mail thrown from 3 m or more above the recipient gets +1 star and +1 Warmth.
- Bonus (3): Long shot range from 10 m down to 8 m. Capstone (5): every Long shot adds a chain link and refills its timer.

**Style B, Strongarm (short, heavy and fast).** Builds on the heavy throw from section 1.
- Existing: Quick Release, Catcher's Mitt, Soft Hands.
- New:
  - *Shot Put* (c): heavy throws reach 60% further and charge at normal speed.
  - *Juggler* (u): carry one small parcel in your other hand. A second throw within 1 s needs no charge.
  - *Rapid Fire* (u): each Air Mail within 4 s of the last tips +10% more, up to +50%.
- Keystone, *Heave-Ho* (r): Kai can throw a two-person parcel 3 m on his own, which fixes his drawback for this style. Heavy Air Mail gives +2 Warmth.
- Bonus (3): throws charge 25% faster. Capstone (5): heavy parcels don't slow you.

## 5. Wilma: the pet tamer
**Style A, Dispatcher (pets work far away, she stays central).** Built on errands, with the section 1 return trip as its limit.
- Existing: Good Boy, Whistle Stop, Sheepdog Trials, Treat Pouch.
- New:
  - *Recall Whistle* (c): hold Send to call every returning pet; they run back twice as fast.
  - *Relay* (u): a returning pet picks up a waiting parcel near its path and brings it to you.
  - *Dispatch Board* (c): the map shows each pet on an errand and its time to arrive. Errands are 10% faster.
- Keystone, *Courier Dogs* (r): pets on errands take shortcuts (they jump fences and walk through crowds), and your chain doesn't tick down while a pet is out.
- Bonus (3): one more pet can be out at once without slowing the others. Capstone (5): each errand that ends in 3★ sends the pet back at double speed.

**Style B, Shepherd (the whole herd walks with her, a caravan).** She never sends; capacity and her own deliveries are the strength.
- Existing: Kind Words, Pack Leader, Kennel, Herding, Woolly Socks.
- New:
  - *Flock* (c): walk +3% for each pet at heel (up to 4).
  - *Woolpack* (u): the goat at heel carries a heavy parcel *and* one small one. Parcels on pets' backs don't slow you.
  - *Bellwether* (u): crowds part for your herd, and pets at heel never get left behind.
- Keystone, *Shepherd's Crook* (r): while every pet is at heel, parcels you hand over from a pet's back get +1 star.
- Bonus (3): +1 Warmth on deliveries from a pet's back. Capstone (5): each pet at heel adds 1 s to the chain timer.

## 6. Bruno: the strong one
**Style A, Tower (many small parcels, stacked high).**
- Existing: Taller Tower, Forklift, Steady, Deadlift.
- New mechanic, **sway:** a stack of 5 or more sways when you turn sharply or land hard. Past a limit the top parcel slides off. The sway is shown on the stack and only affects tall towers.
- New:
  - *Balancing Act* (c): sway is halved.
  - *Dumbwaiter* (u): deliver the top parcel of the stack by walking past its recipient (no stop).
- Keystone, *Skyscraper* (r): the stack has no limit, and each parcel above the 4th gives +1 Warmth when delivered.
- Bonus (3): +1 stack. Capstone (5): no sway at all.

**Style B, Removals (few, huge parcels).**
- Existing: Big Mail Bonus, Removals Van, Shoulder Charge, Iron Grip, Sturdy Boots, Warm Hands.
- New mechanic, **removal jobs:** a house moves out. Three big parcels (for example a sofa, a chest and a lamp) go from one door to another, and delivering the whole set before sunset pays a bonus. New parcel set data goes in `parcels.json`.
- New:
  - *Heavy Momentum* (u): carrying something heavy, walking straight builds up to +20% speed over 4 s.
  - *Piano Mover* (u): two-person parcels get +1 star.
- Keystone, *Moving Day* (r): a removal job every day from day 2 to day 4, worth +6 Warmth and 40 coins for the full set.
- Bonus (3): heavy parcels take no damage from drops. Capstone (5): a finished removal job heals 1 Goodwill.

## 7. Siri: agility
**Style A, Sky Courier (stay off the ground).** Builds on the section 1 air-dash refresh.
- Existing: Kite String, Slipstream, Cloud Nine, Updraft, Tailspin, High Dive, Sky Mail, Express Lane.
- New:
  - *Second Dash* (u): two gale dashes per jump.
  - *Thermals* (c): gliding over a chimney or a sunny roof lifts you gently.
  - *Dive* (u): press Crouch in the air to dive. A drop-off from a dive tips +50%, and the landing is always soft.
- Keystone, *Never Land* (r): while you are in the air, the chain timer stops.
- Bonus (3): glide 15% faster. Capstone (5): any delivery made in the air refreshes the dash and the double jump.

**Style B, Sprinter (on the ground, momentum, jump at the end).**
- New mechanic, **momentum:** running without a hard turn or a stop fills a meter over 3 s. It is shown as a speed streak. Full momentum is a sprint, and a hard turn, a bump or a stop empties it. The meter lives in the player's movement state, so guests predict it too.
- New:
  - *Running Start* (c): momentum gives up to +20% walk speed.
  - *Long Jump* (u): a jump at full momentum goes 50% further and keeps its speed on landing.
  - *Slide-by* (u): hand over a parcel at full momentum without stopping, and keep the momentum.
  - *Hurdler* (c): vaulting low walls and fences keeps momentum.
- Keystone, *Running Drop* (r): at full momentum, a running jump-and-release counts as a drop-off at any height, with +1 star.
- Bonus (3): momentum fills in 2 s. Capstone (5): full momentum also stops hot and cold parcels drifting.

## 8. Tech notes
- **Data:** new Stamps, `style` tags, set bonuses (as synergies) and the removal-job parcel sets all go in JSON. Rule hooks (sway, momentum, street runs, the heavy throw, the errand return) go in `sim/`.
- **Save:** no schema change expected, since Stamps are ids. If the Album records styles played, that is save v13 with a migration.
- **Protocol:**
  - Momentum, sway, the second dash and the errand return are player and pet state that is snapshotted, so the protocol version goes up by one.
  - Movement changes go in the shared movement code (`players.ts`), so guest prediction matches.
- **Bots:** the paced bot gets a style preference. Its ranking favours one style's Stamps, so the balance grid can compare the two styles per courier. It also learns heavy throws (Kai) and running back (Wilma).
- **Art:** a style badge on Stamp cards. New glyphs for about 30 Stamps reuse the glyph pipeline from graphics PR 5–6. Simple UI for the sway and momentum meters.

## 9. Questions for review
1. **Soft or hard styles?** Recommend **soft**: styles come from the Stamps you pick, steered by the day-1 dawn pick. The alternative is choosing a style when starting a round, which is clearer but takes away mid-round pivots.
2. **Keystones:** recommend one per courier from the start and the second after the first win with that courier. The alternative is both from the start.
3. **Bruno's sway:** it's a new skill test, and a mild nerf to tall towers. Recommend **yes**, starting only at 5+ parcels.
4. **Kai's Heave-Ho** (throwing a two-person parcel): recommend **yes** as a keystone. It's the Strongarm fantasy.
5. **Wilma's return:** recommend that a returning pet is **unavailable until it's back** (strict), with Recall Whistle as the Stamp answer. The softer option is a pet that can be re-sent as soon as it turns around.
6. **Removal jobs** need new parcel sets (furniture models). Recommend reusing the existing large and two-person parcel models for the first version.

## 10. Slices (each its own PR)
1. **Foundation fixes:** Wilma's pets run back, Kai's heavy throws, Siri's dash refresh, and a quick balance check.
2. **Style system:** tags, badges, set bonuses, the dawn pick and keystone locks. Existing Stamps are tagged; no new Stamps yet.
3. **Ronja and Bruno:** street runs, sway, removal jobs and their Stamps.
4. **Kai and Wilma:** bank shots, juggling, relay and recall, and their Stamps.
5. **Siri:** momentum, second dash, dive, thermals and her Stamps.
6. **Balance** with the style-preferring bot, then docs and deploy.

## Not in M22
- New couriers.
- Co-op-only styles.
- Rebalancing general (non-courier) Stamps, except where a courier style duplicates one.
