# Research: mobility skills, and delivering hot, cold and fragile mail

Status: **research.** Mantle and Swoop were built from it as M31. Written 2026-12-21 after reading `src/sim/players.ts`,
`src/sim/carry.ts`, `src/sim/parcels.ts`, `src/sim/world.ts` (drift, damage, locks), `src/data/stamps.json`,
`src/data/couriers.json` and `src/data/parcels.json`. Keeps to the M29/M30 rule: *less is more*. Each idea is one
verb on a button the player already has, and it should replace a number rather than add one.

## 1. What there is today

### Moving

| Verb | Button | Who has it | Numbers |
|---|---|---|---|
| Walk | stick | everyone | 6 m/s (Wilma 5.4) |
| Jump | A / Space | everyone | 8.5 m/s up, coyote 0.1 s |
| Glide | hold Jump in the air | Ronja, Siri; others buy *Glide* | 7 m/s, falls 2 m/s; Bruno can only buy it |
| Kick-sled | hold Sled (Shift / LT) | bought (*Sled*) | 7.5 m/s, 10.5 on snow; drifty |
| Double jump + wall kick | Jump in the air / against a wall | Siri; others buy *Double* | air jump 92% |
| Gale dash | Dash (C / RB) | Siri; others buy *Dash* | 17 m/s for 0.22 s, once per air time; rides gusts |
| Siri extras | | Siri's subclasses | Momentum to +40% (+80%), Long Jump, Dive, Pull-out, Power slide, Soar |
| Springboards, post bus, ferry, Chinatown lift | Interact / walk on | everyone | fixed places |

Four Skill Stamps (*Glide, Sled, Double, Dash*) are the only way to add a verb. Everything else is a percentage:
about ten Stamps make you walk, glide or dash some percent faster (*Quick Step, Thick Soles, Aino's Buns, Woolly
Socks, Deadlift, Spikes, Tailwind, Wax On, Kite String, Slipstream*).

### What the care traits take away

| Trait | Carried by you (hands, stack, satchel; not a pet or the cart) | How it is lost | Pays for the care |
|---|---|---|---|
| **Fragile** (21 parcels) | no jump at all, so no glide, air jump or wall kick | hard landing (>9 m/s), a throw landing (not with *Soft Hands* or Bruno's Heave), a dropped stack, running on cobbles at A11, sea spray on the Skerries in a gale or fog. One crack is −1 ★; three cracks and it goes back to its sender | ×1.5 coins |
| **Hot** (12) | hands only (*Hot Pocket* lets it ride in the satchel, on a stack or with a pet) | drifts to room temperature in 35–70 s; twice as fast in rain; faster in Chinatown's deep cold; cools in flight | at temperature: ×1.5 coins; cooled: 2 ★ at best |
| **Cold** (8) | no dash (*Ice Pack*) | the same drift, 45–100 s; faster in a heat wave | the same |

**Tools that already protect them:**
- **Drift.** *Thermos, Clockwork, Warm Hands, Fogbound Flask, Heat Exchange, Sunny Side, Ice Pack, Hot Potato* and *Stove Warm*, plus Ronja's pouch, Wilma's goat and Ring formation, and the Thermos Flask Keepsake.
- **Cracks.** *Registered Post, Iron Grip, Soft Hands, Featherfall, Dry Bag*, and Safe Hands (a combo).

**What this shows.** Care is almost all passive. You buy a percentage and the problem gets smaller; there is little
to *do*. The only active answers are taking a shorter path, throwing short, walking the last stretch and using a pet.
That is why hot, cold and fragile mail feel like a tax, not a puzzle, and why there are so many near-identical
drift Stamps (nine).

## 2. What good games do

- **Death Stranding.** Cargo condition and temperature are the whole game, but the answers are verbs and places:
  - balance with the triggers;
  - ropes and ladders you place;
  - ziplines as the smooth, cargo-safe route;
  - a repair spray.
  
  A fragile load makes you choose the *route*, not a percentage.
- **A Short Hike.** One mobility upgrade (golden feathers) changes how you read the map; each new verb opens places
  you could already see.
- **Overcooked / pizza and food delivery games.** Heat as a visible clock, with *refresh points* (an oven, a hot box).
  The tension is the route between them.
- **Super Mario Odyssey, Sonic and skate games.** A landing roll keeps speed; rails give a fast, safe, readable line
  through a level.
- **Totally Reliable Delivery Service.** Fragile cargo is funny when the risk is visible and the save is a skill
  (catch it, cushion it), not a stat.

The lesson for Onni town: **give each care trait one active answer, and give mobility verbs that make careful routes
interesting**, then fold some of the percentage Stamps away.

## 3. New mobility skills (shop Skill Stamps, like the four today)

Four candidates. **A and B** are the strongest; C and D are optional.

### A. Mantle (climb)
- **Verb:** walk into a ledge up to 1.3 m high (a low wall, a doorstep, a quay edge, a crate) and the courier pulls up onto it. With Jump held near a higher ledge, they grab it at the top of the jump and pull up.
- **Button:** none new (walk into it; Jump for the high grab).
- **Why:** it is the answer to fragile mail. *Fragile takes the jump away*, so today a fragile parcel turns every low wall into a detour. Mantling works **with fragile mail in hand** (a slow, careful climb: 0.6 s, no crack). The trait stays a real cost (no glide, no air tricks) but no longer walls you in.
- **Level work:** none for the low climb (it uses the collision boxes already there). The high grab needs a ledge test against the static boxes.

### B. Washing lines (zipline)
- **Verb:** jump or mantle to a marked line strung between buildings (laundry lines in Old Town, net lines at the harbour, lantern strings in Chinatown) and ride it downhill, hands on the parcel.
- **Button:** Interact (or touch it in the air).
- **Why:** the **smooth route** for fragile, hot and cold mail.
  - Riding a line never cracks a parcel and is fast (12 m/s).
  - Lines run one way, downhill, so they shape routes (up the Hill on foot, down by line). That gives Postbag and Rush players something to plan around.
  - Hot and cold mail does not drift on a line ("the breeze up there"), but only for the ride.
- **Who needs the skill:** anyone can ride with the skill. Siri rides without it (it fits "every movement skill").
- **Level work:** 8–12 lines in `town.json`, a cable mesh, and the anchor points. This is the biggest cost here.

### C. Tuck and roll (landing roll)
- **Verb:** press Sled just before landing to roll: no landing damage, and the speed carries on.
- **Why:** it turns *hard landings* (today a fixed 9 m/s threshold) into a timing skill, which is fun on Siri and anyone with a glide. With fragile mail it saves the crack only while the parcel is in the satchel (you can't jump holding it anyway), so it matters mostly for Bruno's stack and for Sky Courier, whose hard landings knock any parcel.
- **As a skill or a Stamp:** this could also be a common Stamp rather than a skill.

### D. Post bike (instead of a new sled)
- **Verb:** the *Sled* skill becomes **Wheels**:
  - the kick-sled on snow and slopes;
  - a post bike on paved streets (8 m/s, no jump);
  - a wicker basket that carries one hot or cold parcel without drift.
- **Downside:** on cobbles (A11) the bike shakes fragile mail.
- **Why:** the sled is a niche skill today (snow days, the Hill). Making it the ground-speed verb gives non-Siri couriers a reason to buy it, and the basket is an active hot-mail answer.
- **Cost:** it needs a bike model and a mount animation.

**Leave out:** swimming, grappling hooks anywhere, a jetpack. Each adds a verb that ignores the town's shape, and
Siri already owns "ignore the shape".

## 4. Active answers for hot, cold and fragile mail

Pick **one per trait**:

| Trait | Active answer | How it plays |
|---|---|---|
| **Hot** | **Warm-up stops.** The bakery oven, a café counter, the smokehouse in Fog Point and the lantern braziers in Chinatown. Interact with a hot parcel in hand and it is back to 3 puffs (once per parcel). | Routing: deliver the far hot parcel via an oven. It reads at a glance (steam over the stop) and uses places that already exist. |
| **Cold** | **Ice boxes** at the fish market, the Skerries boathouse and the Ice Fair, the same way. **Also a consistency fix:** in Chinatown's deep cold and on snow, cold mail should *keep* its chill, not drift faster (today the cold speeds both). | The same rule as hot, once. Snow days become *good* for cold mail. |
| **Fragile** | **Careful carry:** hold Sled while walking with fragile mail to tiptoe (60% speed). Tiptooing ignores bumps and spray, and a parcel delivered whole after at least 5 s of tiptoe earns *Not a scratch!* +1 bonus ★ in rounds. Plus **Mantle** (3A) so fragile routes are slower, not blocked. | It turns fragile into a pace choice instead of a lock. |

**Then fold Stamps away (less is more):**
- Merge the nine drift Stamps into three:
  - a common one: *Thermos*, 30% slower;
  - a rare one: *Heat Exchange*, slower plus tips;
  - the legendary *Perfect Brew*.
- Retire *Clockwork, Fogbound Flask, Sunny Side, Warm Hands* and *Stove Warm*, or turn them into ones that buy the active answers: "warm-up stops refresh twice", "an ice box chills a whole stack".
- Keep the fragile Stamps that are verbs (*Soft Hands, Featherfall*). Make *Iron Grip* and *Dry Bag* one Stamp.

## 5. How each courier meets this

| Courier | Today with hot / cold / fragile | Mobility skills | Care answers | Risk |
|---|---|---|---|---|
| **Ronja**, the Postie (Rush / Postbag) | Best placed: the pouch freezes drift, the satchel holds fragile (it still locks the jump), *Registered Post* | **Washing lines** suit Postbag's planned round. Mantle helps Rush's straight lines | Warm-up stops become Postbag route nodes (an oven mid-round). Rush gets *on-time* plus *warm* stacking | Low. She becomes the "care" courier, which suits her |
| **Kai**, the Pitcher (Sharpshooter / Strongarm) | Throws cool hot mail and crack fragile (*Soft Hands* fixes the crack). Cold mail stops nothing he relies on | Tuck and roll is little use to him. **Mantle** is the one he needs (no glide by default) | Long shots over a warm-up stop: pick up, warm, throw. A *Hot Hands* idea: a hot parcel caught keeps its puffs | Throws skip careful carry. Keep fragile throws costing a crack unless he has *Soft Hands* |
| **Wilma**, the Shepherd (Dispatcher / Shepherd) | Pets carry hot mail only with *Hot Pocket*; pets ignore the fragile lock; the goat cuts drift | Slow walker (−10%), no glide: **Mantle** and **Wheels** help her most | Ice boxes and ovens *for pets*: a pet sent via a stop refreshes on the way (Dispatcher planning). Careful carry is natural (she is slow anyway) | The bots show her 50% Festival wins. Mobility for her is also a balance fix |
| **Bruno**, the Hauler (Tower / Bulldozer) | The stack holds fragile but a dropped stack cracks it. *Iron Grip* and *Warm Hands* | No glide by default. **Mantle** gets the stack over low walls (slow, the stack sways). Lines: one parcel only, or a stack of 2 at most | **Careful carry with a stack** halves sway; that answers Tower's fall risk. Bulldozer's Ram plus fragile is the fun tension | Also 50% in the bots. Mantle and careful carry should help him without new numbers |
| **Siri**, the Skyrunner (Sky Courier / Sprinter) | Fragile takes her whole kit away (only *Featherfall* helps). Cold takes the dash. *Hot Potato* and Sprinter's capstone freeze drift at speed | She has everything. Give her **lines for free** and **Tuck and roll** as a Sky Courier Stamp (hard landings knock any parcel for her) | Careful carry is anti-Siri. Her answer should stay *Featherfall* and the drop-off (a parcel dropped is never carried) | Already the strongest (90%). New mobility must not raise her ceiling; give her nothing that is pure speed |

**Balance read:** the two weakest couriers (Wilma, Bruno) are the ground-bound ones. Mantle, lines and Wheels close
the gap through verbs rather than percentages, and careful carry suits their pace. Siri should get the least.

## 6. Suggested order (if you want to build it)

1. **Mantle**, plus the care-lock fix: fragile allows mantling, and cold keeps its chill in deep cold.
   - Small and sim-only; it needs collision probes.
   - Re-run the bots: Wilma and Bruno should rise.
2. **Warm-up stops and ice boxes**, plus folding the drift Stamps.
   - Data in `town.json`, one interaction, a save migration for the retired Stamps (they turn into their merged one).
3. **Careful carry** for fragile mail (Sled with fragile in hand), with the Not a scratch! bonus ★.
4. **Washing lines.**
   - This is the level-design job: placing lines, the mesh, riding physics, pets not using them.
   - The biggest piece; it could be its own milestone.
5. Optional: Tuck and roll as a Sky Courier Stamp; Wheels if the sled stays unused.

## 7. Questions for you

1. Which mobility skills: **Mantle** and **Washing lines** (recommended), plus Roll and/or Wheels?
2. Should mantling be a **skill you buy**, or everyone's from the start (it fixes the fragile lock for all)? I'd make
   the low climb free and the high ledge grab the skill.
3. One active answer per trait (**warm-up stops / ice boxes / careful carry**): agreed, or a different one?
4. May I **retire or merge** the redundant drift and crack Stamps (nine drift, two crack Stamps down to about four)?
   That changes books in old saves (with a migration).
5. Should Siri get lines for free, or buy them like everyone else?
