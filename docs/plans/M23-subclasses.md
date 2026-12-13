# M23 (proposal): Subclasses — brainstorm and report

Status: **built (M23a–d, see the sub-plans and CHANGELOG).** Original note: brainstorm for review.

## 1. The idea (from the user)
- Each courier has two subclasses (today's M22 "styles").
- **Converting:**
  - When a courier holds 3 Stamps of one subclass, the game offers to **convert** to it. The player may decline.
  - Converting gives a **big advantage**, and in exchange takes away something the generalist has. For example, a Shepherd can no longer send pets away.
  - The choice can come up mid-day or in the shop. **Mid-day, the game pauses while it is open**, and it also pauses while a Stamp pick is open.
- **Stamps after converting:**
  - The player can still collect the other subclass's Stamps, but they do nothing while converted.
  - If the Stamps of the chosen subclass are removed (below 3), the courier **converts back** to a generalist.
- **The goal:** each converted subclass should *play* differently, not just add numbers.

## 2. Research: what other games show

| Game | Mechanic | What it teaches Onni town |
|---|---|---|
| **Hades / Hades II** (weapon Aspects) | Players say the best Aspects "fundamentally changed how the weapon works rather than just a stat change". The early-access complaint was Aspects that only changed one special. | A subclass must change a **verb**, not a percentage. |
| **Monster Train** (primary clan and Champion) | The primary clan gives a Champion with three upgrade paths of three levels each; the allied clan only lends cards. | A subclass needs a **centrepiece** that levels up as more of its Stamps are collected (3 → 5 → 7). |
| **Deified, Slay the Spire's boss relics, the "opportunity-cost loadout" pattern** | Each powerful pick comes with a built-in cost, and the pattern is recommended for "boss-tier rewards that should warp the run". The risk: "if there's a best trade, the choice is illusory". | Converting is exactly a run-warping trade. **Declining has to stay a real option**, so the generalist needs its own payoff. |
| **Forced-variety critique** | Forced variety gets the most "every run feels new" reactions, and also the most complaints about not being able to build what the player wanted. | Keep conversion **opt-in** (the user's idea already does) and **reversible**. |

Sources:
- [Hades II weapon and aspect overview (Maxroll)](https://maxroll.gg/hades-2/guides/hades-2-weapon-and-aspect-overview)
- [Hades aspects discussion (Steam)](https://steamcommunity.com/app/1145350/discussions/0/6369856944155749717)
- [Hades Infernal Arms & Aspects guide (RPG Site)](https://www.rpgsite.net/feature/10254-hades-infernal-arms-weapon-aspects-guide-every-weapon-aspect-and-upgrade-unlock)
- [Monster Train champion upgrade paths (Trainworks modding wiki)](https://github.com/Monster-Train-2-Modding-Group/Trainworks-Reloaded/wiki/Custom-Champions)
- [Monster Train review (PC Gamer)](https://www.pcgamer.com/monster-train-is-a-deckbuilder-that-tries-to-do-it-all-and-actually-pulls-it-off)
- [Opportunity-cost loadout](https://saschb2b.github.io/game-mechanics/concepts/opportunity-cost-loadout)
- [Deified review (KeenGamer)](https://www.keengamer.com/articles/reviews/pc-reviews/deified-review-powerful-relics-complicated-bargains-pc/)
- [Roguelites and build variety (Choost)](https://choostgames.com/blog/best-roguelites-build-variety/)

## 3. Audit: why the M22 styles don't feel distinct yet
- **Bonuses are mostly numbers.**
  - Examples: glide +15%, pets +15%, throws charge +25%.
  - Only Shepherd (Send off), Sprinter (momentum) and Tower (stack) change a verb.
- **The two styles of one courier share their rewards.**
  - The courier set (Postmistress, Golden Arm, Top Dog, Immovable, Cloud Walker) fires for either style. Some of them favour one side: Cloud Walker gives air jumps to a Sprinter, and Top Dog's errand tips do nothing for a Shepherd.
  - The tag sets also match within a courier:
    - Kai's two styles both lead to Sharpshooter.
    - Siri's both lead to Jet Stream.
    - Tower and Bulldozer both lead to Pack Mule.
- **No style has a combo.** All 10 hidden combos pair general Stamps.
- **The bonus and cost switch on by themselves** at 3 Stamps. The play-test showed this feels like a trap, not a choice.
- **Strongarm has 7 Stamps** against 9–14 for the others.

## 4. The proposed system

### 4.1 Three states per courier
1. **Generalist** (the start):
   - The whole signature kit.
   - Every Stamp works: both subclasses' and general ones.
   - Gets the generalist payoff (4.4).
2. **Converted to A, or to B:**
   - Gets the **subclass kit**: one new or changed verb, plus ranks.
   - Loses one generalist function (*the restriction*).
   - The other subclass's Stamps are **dormant**: they stay in the book, greyed out with a "dormant" tag, and do nothing.
3. **Back to generalist:**
   - Happens when Stamps of the chosen subclass are removed and fewer than 3 remain.
   - The dormant Stamps wake up, and a toast says so.

### 4.2 When the offer appears
- **Mid-day:** the moment a 3rd Stamp of one subclass enters the book (a pick, a shop buy or an event). The card shows three columns:
  - **Gain:** the verb and rank I.
  - **Lose:** the restriction.
  - **Goes dormant:** a list of the player's Stamps from the other subclass.
- **Buttons:** *Convert*, or *Not now*.
- **Choosing "Not now":**
  - The offer comes back at the next Stamp of that subclass, and at every shop visit, as a badge on the book.
  - It can be taken any time from the Stamp book, on the courier page, in the shop or in the pause menu.
- **Holding 3+ Stamps of both subclasses:** the offer shows both subclasses side by side.
- **Changing subclass:** only by falling back to generalist first (removing Stamps), then converting again. That keeps the choice weighty without a hard lock.

### 4.3 Ranks: the centrepiece grows
- **Rank I (on conversion, 3 Stamps):** the verb and the restriction.
- **Rank II (5 Stamps):** the verb's upgrade. This replaces today's capstone.
- **Rank III (7 Stamps):** a mastery, at legendary strength. This gives a reason to stay in one lane for a whole round.
- **Stamp offers once converted:** draft offers lean toward the subclass. Each offer has at least one subclass Stamp when one is available. The other subclass's Stamps can still appear, marked *Dormant*.

### 4.4 The generalist payoff
Declining must be a real build, not the "weak" choice.
- **Generalist set:** with at least 2 Stamps of *each* subclass, the courier gets a hybrid bonus (listed per courier below).
- **The full kit:** no restrictions, both subclasses' Stamps live, and general Stamps work.
- **Power level:** the generalist is meant to be broad and steady. A converted courier is spikier, with a higher ceiling and a hole in the kit.

### 4.5 Pausing
- **Solo:** the world stops while a conversion offer, a Stamp pick or a revert notice is open: the clock, due times, chain, drift and townsfolk. This uses the M19a dialogue-pause rule (section 6c of M19).
- **Co-op:** a shared world can't stop for one player. M19a decided the same for dialogues. Proposal:
  - The choosing player is "**on a break**": their own chain, due timers and drift freeze, and they can't be bumped or robbed.
  - The rest of the world runs.
  - A small "choosing…" tag shows over them for the others.
- **The shop:** already between days, so no pause is needed.

## 5. The ten subclasses

Every subclass follows the same template:
- **Fantasy:** who the player becomes.
- **Verb:** what changes in their hands.
- **Ranks:** I, II and III.
- **Restriction:** what the generalist keeps and the subclass loses.
- **The loop:** how a day plays.
- **New Stamps:** ideas.
- **Combos:** two hidden combos made of the subclass's own Stamps.
- **Generalist set:** the hybrid bonus, listed once per courier.

### Ronja — the postwoman
Signature (generalist): satchel of 2, priority pouch, street runs, post slot, and +1 star on every 3rd chain link.
**Generalist set "Postmistress"** (2+2): the chain waits 3 s longer, and the satchel holds one more. This is today's courier set, kept for generalists.

#### Rush (Express Courier)
- **Fantasy:** a few parcels, ever faster: a race against the clock.
- **Verb, the *Express ticket*:**
  - Rush has a button: press Send (unused for Ronja) to *stamp a parcel Express*.
  - Its due time halves, and an on-time delivery adds **+1 star and 2 links** to the chain.
  - One Express parcel can be active at a time.
- **Ranks:**
  - I: the Express ticket, plus one more priority-pouch slot.
  - II: an Express delivery refills the chain timer to full.
  - III: at chain ×2.0, every delivery is Express.
- **Restriction:** no street runs, and the satchel holds 1 (the pouch still works). Rush carries few parcels and moves fast.
- **The loop:** read due times, stamp the next Express parcel, run, and keep the chain alive.
- **New Stamps:**
  - *Stopwatch* (c): beating a due time by 30 s gives +1 Warmth.
  - *Make Way* (u): an Express parcel makes walkers step aside.
  - *Photo Finish* (r): an Express delivery in its last 5 s gets +2 stars.
- **Combos:** Hand-off + Quick Sort = "Same-day" (a delivery within 3 s of a pickup refills the chain). Encore + Second Wind = "Curtain Call".

#### Postbag (Route Carrier)
- **Fantasy:** a full bag and a planned round: the neatest route in town.
- **Verb, the *Route*:**
  - At a pickup, hold Interact to **mark up to 4 parcels as today's route**. The map shows the order.
  - Delivering them in that order gives +1 Warmth each, and the last one gives +2 stars.
- **Ranks:**
  - I: the Route, plus +2 satchel.
  - II: post slots work at 6 m and can take two letters at once.
  - III: a finished Route of 6 doubles the next Route's tips.
- **Restriction:** the chain doesn't exist. There are no links and no chain stars: the Route replaces it. Every chain-themed Stamp is dormant.
- **The loop:** stock up at a sender cluster, plan, and walk one street doing post slots.
- **New Stamps:**
  - *Sorting Office* (u): taking one parcel from a sender takes all of theirs.
  - *Postcode* (c): a Route all in one district gives +1 star more.
  - *Rain or Shine* (r): weather never slows a Route.
- **Combos:** Pigeonholes + Envelope Folding = "Big Bag" (medium parcels take no extra room). Letterbox Spree + The Round = "Paper Round".

### Kai — the thrower
Signature (generalist): Air Mail, Long shot at 10 m, short heavy throws, no hand cart.
**Generalist set "Golden Arm"** (2+2): Air Mail reach ×1.5, catch +20%.

#### Sharpshooter (Marksman)
- **Fantasy:** stand still, line up, and land it from across the square.
- **Verb, *Aim*:**
  - Hold Throw while standing still to enter Aim: the camera zooms, a **full arc preview** shows, and a wind marker appears.
  - Releasing at the peak of a pulse ring gives a **Perfect** (+1 star).
- **Ranks:**
  - I: Aim, and Long shot from 8 m.
  - II: every Long shot adds an extra chain link.
  - III: a Perfect Long shot also delivers the next parcel in hand to the same street (a ricochet).
- **Restriction:** **can't throw while moving.** Feet must be planted, so there is no run-and-gun and no air throws.
- **The loop:** find a vantage point (a bridge or rooftop), clear a street from one spot, and move on.
- **New Stamps:**
  - *Spotter* (c): in Aim, recipients show through walls.
  - *Crosswind* (u): Aim shows the bend and the bank line.
  - *One Shot* (r): a Long shot of 20 m+ gets +2 stars.
- **Combos:** Curveball + Bank Shot = "Around the Corner". Bullseye + Crow's Nest = "Eagle Eye".

#### Strongarm (Quarterback)
- **Fantasy:** a fast pair of hands, juggling the whole bag on the move.
- **Verb, *Juggle*:**
  - Kai can hold **up to 3 parcels in his hands**, and Throw fires them one after another with no charge.
  - Catching a teammate's throw, or his own bounce, **refreshes** the juggle.
- **Ranks:**
  - I: Juggle (3), and heavy throws at normal range.
  - II: every throw in a juggle streak adds +10% tip (up to +50%).
  - III: Heave-Ho (two-person parcels) on every throw, and a 5-throw streak heals 1 Goodwill.
- **Restriction:** **throws reach 6 m at most.** There are no Long shots, so he must get close.
- **The loop:** run through a busy street, fire parcels left and right, and catch relays from teammates (strong in co-op).
- **New Stamps:**
  - *No-look Pass* (c): a throw aims itself at the nearest recipient.
  - *Hot Hands* (u): a catch makes the next throw instant.
  - *Quarterback* (r): a teammate catching your throw gets +1 star on its delivery.
  - Three new Stamps bring Strongarm to 10.
- **Combos:** Quick Release + Juggler = "Flurry". Catcher's Mitt + Soft Hands = "Safe Hands".

### Wilma — the pet lady
Signature (generalist): four pets, Send, Fetch!, pet jobs, no heavy parcels in her own hands, walk −10%.
**Generalist set "Top Dog"** (2+2): pets 50% faster, errands +25%.

#### Dispatcher (Kennel Master)
- **Fantasy:** a dispatcher running a fleet from the square.
- **Verb, the *Dispatch board*:**
  - Hold Send to open a mini-map. Assign each pet a **pickup and delivery** (the pet fetches from the sender by itself).
  - The pets run the jobs while Wilma does her own.
- **Ranks:**
  - I: the Dispatch board, plus 1 more pet.
  - II: a 3-star errand sends the pet home at double speed.
  - III: the chain doesn't run down while 2+ pets are on errands.
- **Restriction:** **no pet jobs at heel.** The pets are workers, not companions, and Wilma carries one parcel at a time herself.
- **The loop:** plan assignments, keep every pet busy, and take the awkward deliveries yourself.
- **New Stamps:**
  - *Kennel Club* (c): pets ignore crowds.
  - *Night Shift* (u): pets keep working for 20 s after sunset.
  - *Head Office* (r): every 5 errands give +1 Goodwill.
- **Combos:** Recall Whistle + Relay = "Round Trip". Long Leash + Good Boy = "Fetch Champion".

#### Shepherd (Herder)
- **Fantasy:** a parade through town: the herd *is* the delivery.
- **Verb, *Formation*:**
  - Send cycles the formation: **Line** (pets follow in single file), **Fan** (pets spread 3 m to each side) or **Ring**.
  - **Every pet hands over** what it carries as it passes its recipient, which is Toss to the Lead for all pets.
- **Ranks:**
  - I: Formation, and pet jobs ×2.
  - II: +1 s of chain per pet at heel.
  - III: the herd's jobs apply to teammates within 5 m (strong in co-op).
- **Restriction:** **no Send and no Fetch!** The herd never leaves her.
- **The loop:** load the pets, pick a formation that fits the street, and walk a sweeping route.
- **New Stamps:**
  - *Sheepdog* (c): Fan reaches 4 m.
  - *Lost Lamb* (u): a pet picks up a parcel lying within 3 m of the herd.
  - *Pied Piper* (r): townsfolk follow the herd and give +1 Warmth each.
- **Combos:** Flock + Bellwether = "Heavy Herd" (the seal carries two heavy parcels). Kennel + Pack Leader = "Big Family".

### Bruno — the strongman
Signature (generalist): stack +2, two-person parcels alone, heave, barge, no glide.
**Generalist set "Immovable"** (2+2): +1 on the stack, and a fallen stack lands softly.

#### Tower (Stacker)
- **Fantasy:** a teetering tower of parcels, carried with balance and nerve.
- **Verb, *Balance*:**
  - A tall stack sways, and a **balance meter** shows it. Lean the stick against the sway to steady it (skill play).
  - A steady stack gives the **Tower multiplier**: +10% tips per parcel on the stack.
- **Ranks:**
  - I: Balance, plus +2 stack.
  - II: Top Off (throw the top parcel 3 m), plus Dumbwaiter (hand over the top parcel while walking past).
  - III: a stack has no limit, and a delivery off a stack of 6+ gets +1 star.
- **Restriction:** **no barge and no heave.** His hands are full.
- **The loop:** load up at a sender cluster, walk carefully, and peel parcels off the top as he passes.
- **New Stamps:**
  - *Low Centre* (c): sway is slower on the stairs.
  - *Crate Stacker* (u): heavy parcels stack too.
  - *Leaning Tower* (r): a stack that almost falls but is saved gives +1 Warmth.
- **Combos:** Taller Tower + Balancing Act = "Steady Hands". Forklift + Skyscraper = "Penthouse".

#### Bulldozer (Wrecker)
- **Fantasy:** a battering ram with a parcel: straight lines through anything.
- **Verb, *Charge*:**
  - Hold Sled to charge, and release to **ram**: a burst that knocks walkers aside and breaks crates, stalls and fences.
  - Ramming into a recipient's door **delivers a heavy parcel**.
- **Ranks:**
  - I: Charge, and big mail ×2.
  - II: broken shortcuts stay open all day.
  - III: at full charge nothing slips, and a ram delivery gets +1 star.
- **Restriction:** **stack capped at 1** (the parcel in his hands). He carries one big thing, fast.
- **The loop:** pick heavy and two-person mail, plan straight lines, and smash the shortcuts.
- **New Stamps:**
  - *Demolition* (c): the charge builds in 0.8 s.
  - *Road Works* (u): a broken prop leaves a speed strip.
  - *Juggernaut* (r): walk through walls of hedges and fences.
- **Combos:** Shoulder Charge + Battering Ram = "Stampede". Big Mail Bonus + Removals Van = "Moving Day".

### Siri — the acrobat
Signature (generalist): drop-off from the air, glide, double jump, wall kick, gale dash, one parcel.
**Generalist set "Freerunner"** (2+2): a new set, since Cloud Walker moves to Sky Courier. It gives:
- momentum (up to +20%, with no other Sprinter rules);
- one more air jump;
- generalists flowing between ground and air.

#### Sky Courier (Aeronaut)
- **Fantasy:** never touch the ground: rooftops and thermals.
- **Verb, *Soar*:**
  - Gliding over rooftops **doesn't lose height** (thermals everywhere).
  - Holding Sled in the air dives, and **pulling out of a dive** (releasing Sled) gives a speed boost.
- **Ranks:**
  - I: Soar, glide +15%, and one more air jump.
  - II: any delivery in the air gives back the dash and the double jump.
  - III: the chain doesn't run down in the air.
- **Restriction:** **slow on the ground** (walk −20%), and hard landings knock what she carries.
- **The loop:** climb once, chain deliveries along the rooftops, and drop-off from above.
- **New Stamps:**
  - *Perch* (c): standing on a roof edge charges the next dash.
  - *Skywriter* (u): a glide trail shows the next recipient.
  - *Migration* (r): travel to Fog Point by air.
- **Combos:** Dive + High Dive = "Kingfisher". Second Dash + Slipstream = "Jet".

#### Sprinter (Runner)
- **Fantasy:** a street runner: momentum, slides and long jumps.
- **Verb, *Flow*:**
  - Momentum doubles (+80% at full).
  - Sled at full momentum is a **power slide**: under barriers and through crowds, and it hands over parcels as she passes.
- **Ranks:**
  - I: Flow (with today's Running Start, Slide-by and the running drop built in).
  - II: Long Jump on every jump at full momentum.
  - III: full momentum holds the chain, and parcels don't drift.
- **Restriction:** **no glide and no double jump.** She is grounded and keeps one dash.
- **The loop:** read the streets, keep momentum through the corners, and slide-deliver.
- **New Stamps:** the PR 6 set (Spikes, Cornering, Steady Pace, Flying Start, Hot Streak, Pacer), plus:
  - *Parkour* (u): vault low walls without losing momentum.
  - *Relay Runner* (r): handing a parcel to a teammate at full momentum gives them full momentum.
- **Combos:** Long Jump + Slide-by = "Flying Hand-off" (a mid-leap delivery gets +1 star). Cornering + Steady Pace = "Flow State".

## 6. What is distinct after converting (one line each)

| Subclass | Plays like | Loses |
|---|---|---|
| Rush | Few parcels, Express race | Bag space and street runs |
| Postbag | A planned round of many parcels | The chain |
| Sharpshooter | A sniper at vantage points | Throwing on the move |
| Strongarm | Run-and-gun juggling | Long shots |
| Dispatcher | A map strategist | Jobs at heel |
| Shepherd | A parade with formations | Send and Fetch! |
| Tower | A balancing act | Barge and heave |
| Bulldozer | Straight lines and smashing | The stack |
| Sky Courier | Rooftops and dives | Ground speed |
| Sprinter | Momentum, slides and jumps | Glide and double jump |

## 7. Data, sim and save (for when it's built)
- **`stamps.json`:**
  - `subclasses` replaces `styles`. Each has `verb`, `ranks[3]` (effects and blurbs), `restriction` (effects) and `generalistSet`.
  - The new Stamps use `style` tags as now.
  - Combos get a `subclass` field.
- **Run state:** `run.subclass?: 'a' | 'b'`. Converting and reverting are pure functions in `sim/round.ts`, and the same rules apply mid-day in `world.ts` via an event.
- **Perks:** `perksFor` skips dormant Stamps and adds the rank effects.
- **Save v13:** adds `subclass`. The migration sets everyone to generalist.
- **Protocol 17:** `subclass` per player, plus each verb's state (for example Express uid, Aim, juggle count, formation, balance, charge).
- **Pause:** the solo world step is held while an offer or pick is open. In co-op, the player is on a "break" (4.5).
- **Bot:** a convert policy (always, never, or the best style) for later balance runs.

## 8. Suggested slicing
- **M23a, the system:**
  - Generalist, convert, dormant and revert, plus the offer UI and pauses.
  - Today's bonus, cost and capstone are moved into ranks I and II, so all ten subclasses work at once.
  - The two biggest play-test pains go first: Shepherd and Sprinter.
- **M23b:** Ronja and Kai's verbs (Express, Route, Aim, Juggle).
- **M23c:** Wilma and Bruno's verbs (Dispatch board, Formation, Balance, Charge).
- **M23d:** Siri's verbs (Soar, Flow), the combos, rank III masteries, art and balance. *(Done 2026-12-12; Siri's verbs came in M23a. See `M23d-combos-and-close.md` §13 for the final read-out.)*

## 9. Questions for review
1. **Co-op pause:** is the "on a break" freeze for the choosing player OK, or should co-op pause for everyone?
2. **The generalist payoff:** should the hybrid set need 2+2, as proposed?
3. **Switching subclass:** only by dropping below 3 Stamps (proposed), or also a paid "re-train" in the shop?
4. **Ranks at 3, 5 and 7:** or 3 and 5 only, as today?
5. **The verbs:** which feel most exciting? Some are big (the Dispatch board, Aim, Balance), and ordering them sets the slices.
6. **Restrictions:** any that feel too harsh? The candidates are Postbag losing the chain, and Sprinter losing glide.
