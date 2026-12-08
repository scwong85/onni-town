# Brainstorm: harder days, breaking the game, and a satisfying hand-off

From the user's request after the play test after M15: "increasingly difficult delivery … how to utilise skills, Stamps, pets and other mechanics to 'break the game' so that players feel stronger and more accomplished … and how to increase satisfaction when delivering".

This is a brainstorm, not a plan. It builds on what exists today:
- **Stamps:** 17 Stamps, with 3-of-a-tag synergies (Featherweight, Packhorse, Town Favourite).
- **Movement:** ranks 1–5 (glide, sled, wall kick and double jump, gale dash).
- **Pets:** five pets, up to four along.
- **Gear:** nine items.
- **Tips:** a 30-second chain that adds +20% per delivery, up to +100%, plus golden hour, due times and far mail.

It also builds on M16 Postmarks (`roadmap-enrichment.md`).

The core idea: **the day ramps up, and the build ramps up faster.** A run should start cosy and manageable, get crowded by afternoon, and end with the player doing something that would have been impossible at 9 am.

---

## 1. Difficulty that climbs through the day (and across days)

The problem today: a day is flat. Mail arrives at a steady rate, and the afternoon feels like the morning.

**A. The day's three acts.** These are mostly tuning on the existing mail stream.

| Act | Pace | What arrives |
|---|---|---|
| Morning | Gentle: 2–3 waiting parcels | Mostly small, near, no traits |
| Midday | 4–5 waiting | Traits stack ("hot and urgent"), far mail starts, one heavy |
| Afternoon | The rush: 6+ waiting | Two-person parcels, regions, due times that overlap |

Golden hour is the finale. One **Big Delivery** appears: a wedding cake to the chapel, the telescope to the lighthouse, a sofa to the Island. It's worth a big share of the day and needs your build to pull off.

**B. Parcel tiers.** Instead of random parcels, each parcel gets a tier from 1 to 4, rolled up as the day goes on:

| Tier | What it adds | Example |
|---|---|---|
| 1 | Plain | |
| 2 | One trait | |
| 3 | Two traits, or far mail | |
| 4 | "Nightmare" | "Hot soup, urgent, to the top of the lighthouse, while it rains" |

Tier sets the tip, and the tier shows as postmark rings on the label, so a tier-4 parcel looks scary before you pick it up.

**C. Mail that fights back.** This makes the existing traits sharper, in later acts only:
- **Alive** parcels run *toward water*.
- **Secret** recipients only meet in alleys.
- **Fragile** parcels crack on hard stops, not only on falls.
- **Recipients on the move:** an urgent recipient walks across town while you chase them, so the corgi's sniffing and Gossip suddenly matter.

**D. Across days.** M16 Postmarks is the dial. Before rank 5, a gentler version could work: a **streak of good days** raises the next day's tier odds and its tips. It's opt-in, shown as a "Busy season" badge, and resets on a bad day with no penalty except the lost bonus.

## 2. Breaking the game: builds that combine

The aim: by afternoon, a good build should feel *unfair*, in a good way. This needs Stamps that change rules, not just add +12%.

**A. Rule-breaking rare Stamps (the "legendaries").** One can be offered per day, after the 9th delivery or from a heart-5 friend. Examples:
- **Air Mail:** thrown parcels never break, and a catch by any townsperson counts as a delivery (they're all couriers now).
- **Chain Letter:** each delivery in a chain makes the next parcel lighter (heavy → normal → small). A long chain lets you carry a sofa in your satchel.
- **Hot Potato:** hot parcels never cool while you're moving fast (gliding, sledding, dashing).
- **Pack Leader:** every pet carries one more, and pets deliver on their own to recipients within 10 m of you.
- **Second Wind:** your first glide after each delivery is free (no height lost for 2 s).
- **Express Lane:** due times freeze while you're airborne.

**B. Two-Stamp combos (hidden).** Already on the roadmap as "smaller ideas"; this is the main way to *discover* power. Revealed with a flash and a name the first time, then kept in a combo book:
- **Slipstream:** Tailwind + Quick Step. You leave a trail that speeds up co-op partners and pets.
- **Pigeon Post:** Postal Pigeon + Express Franking. Throws lock on to the recipient, a mail homing missile.
- **Cold Chain:** Thermos + Clockwork. Temperature *improves* in your hands (soup gets hotter).
- **Unbreakable:** Butterfingers + Sea Legs. Fragile parcels bounce.

**C. Pets that combo with Stamps and each other.**
- **Pelican + Postal Pigeon:** the pelican flies a caught parcel to the recipient by itself (an air drop).
- **Corgi + Gossip:** the corgi runs ahead and waits at the recipient's door, a living waypoint.
- **Goat + Strong Arms:** the goat pulls the cart with two two-person parcels.
- **Cat + Butterfingers:** the cat catches anything that would break.
- **Full team (four pets):** they parade behind you. Townsfolk cheer, and tips get +10% per pet carrying something.

**D. Movement that turns into delivery skill.** Deliver *while moving*:
- **Drive-by:** a toss that lands in the recipient's arms counts as a delivery from range, as a bonus not a requirement.
- **Glide-drop:** let go mid-glide above the recipient.
- **Sled hand-off:** slide past and hand it over.

Each style has its own tip bonus and reaction, so rank 4–5 movement turns into delivery style, not just getting around.

**E. A power curve you can see.** The day's results draw the build as a chart: Stamps, combos found, pets used, best chain. An end-of-day title sums it up ("The Flying Postmaster: 14-delivery chain, 3 combos").

## 3. Satisfaction at the moment of delivery

Today a delivery is: press Interact, a toast, stars. The moment needs more weight.

**A. Juice.** Mostly render and UI, no sim change:
- a short hit-stop (60 ms) and camera punch-in on hand-off;
- confetti in the parcel's colours;
- a rubber-stamp **THUNK** with "DELIVERED" in the corner;
- the coin count rolls up with a tick sound per coin.

**B. The recipient reacts with the item.** The NPC opens it:
- the cello gets a short tune;
- the bees escape and chase them;
- the rubber chicken squeaks;
- the soup gets slurped;
- the haunted accordion plays itself.

One reaction animation per parcel type (or per trait as a fallback), using the models just fixed.

**C. Chain feedback that escalates.** The chain is the best existing system, but it's invisible. Show a chain meter that grows ×1.2 → ×2.0, with a pitch that rises each link. At ×2.0 the music swells and the courier's scarf glows. Breaking the chain is a soft "aww", never a fail sound.

**D. Grade the style.** Stars stay for quality. Add a **flourish** line ("Drive-by! Glide-drop! Still warm! Before noon!"), each with a small tip bonus. These stack in a list that pops up like a fighting-game combo.

**E. The town remembers.** A delivered parcel shows up in the world afterwards:
- the bouquet in Saga's window;
- the telescope on the lighthouse balcony;
- the 40 left shoes on Bram's porch.

A walk through town at day's end shows your work. This is the cosy version of a trophy room.

**F. Milestone moments.** The 100th delivery to a townsperson, the first tier-4 parcel, the first combo: each gets a one-time scene with a gift or a Stamp.

---

## Suggested first slice (one milestone)
This gives the most feel for the least content:
1. **Three acts + the Big Delivery** (1A): tuning plus one finale parcel per day.
2. **Delivery juice + chain meter** (3A, 3C): render and UI only.
3. **Four rule-breaking Stamps + four hidden combos** (2A, 2B): data plus a few sim flags.
4. **Drive-by and glide-drop deliveries** (2D) with flourish lines (3D).

Recipient reactions with the item (3B) and the town remembering (3E) are the next slice: they are content-heavy, one per parcel.

## Questions for the user
1. Should the day ramp up (acts) for everyone, or only when opted in (Busy season / Postmarks)?
2. How "broken" may it get? Air Mail and Pack Leader can trivialise a day. Is that the fun, or should legendaries cost something (e.g. no more drafts that day)?
3. Slice first: juice + chain meter (fast, pure feel), or acts + legendaries (deeper, more tuning)?
