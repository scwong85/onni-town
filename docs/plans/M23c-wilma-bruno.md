# M23c: Wilma's and Bruno's subclasses — plan for review

Builds on `M23-subclasses.md` §5 (Wilma, Bruno), the system shipped in M23a (`M23a-subclasses-kai-siri.md`) and Ronja's verbs in M23b (`M23b-ronja.md`).
- After M23c, every courier's subclasses have their own verbs. The old M22 bonus/cost/capstone rule is gone everywhere.
- **Send is the subclass verb button.** Wilma already uses it, Ronja's Express and Route took it in M23b, and Bruno has never had it. M23c keeps that rule: each subclass's verb sits on Send (X / LB, the touch Send button).

## 1. Scope
- **New verbs:**
  - Dispatcher gets the **Dispatch board**.
  - Shepherd gets **Formation**.
  - Tower gets **Balance**.
  - Bulldozer gets the **Ram**.
- **Ranks I–III** for all four subclasses, plus each one's restriction.
- **New Stamps:** three for each subclass (12).
- **Hybrid sets:** Wilma's courier set **Top Dog** and Bruno's **Immovable** carry on as the generalist sets, moved onto style `a` as `hybrid`, as for the other couriers.
- **Not in scope:** combos for subclasses (M23d), and a full balance pass. There is a bot read-out, plus tuning where a subclass is clearly broken (as Ronja's slice 3).

### 1.1 A rule for the ranks
The M23 brainstorm gave several ranks the same effect as a Stamp that M22 already made (for example Bulldozer's "broken shortcuts stay open all day" is Clear the Way; Tower's "a stack has no limit" is Skyscraper). **A rank never repeats a Stamp.** Where the brainstorm did, this plan picks another effect, and says so.

## 2. Wilma — Dispatcher (Kennel Master)

| | Dispatcher |
|---|---|
| **Fantasy** | A dispatcher running a fleet of pets from the square |
| **Verb** | **Dispatch board** (below) |
| **Rank I (3)** | The Dispatch board, and 1 more pet. Pets on errands trot 15% faster (today's bonus). |
| **Rank II (5)** | A 3-star errand runs home at double speed (today's capstone, now a plain effect) |
| **Rank III (7)** | **Busy Kennel:** while 3 or more pets are out on errands, her own deliveries get +1 star. *(The brainstorm's "the chain doesn't run down while 2+ pets are out" is Courier Dogs, so it is replaced.)* |
| **Restriction** | **No pet jobs at heel.** The pets are workers, not companions. Today's cost (her own hand-overs tip 25% less) goes. |

### The Dispatch board
- **Opening:** hold **Send** for 0.3 s. A tap still sends the pet carrying a parcel, as today.
- **The board** is the town map with every **waiting sender** pinned, and her idle pets listed down the side.
  - Pick a sender pin (stick and Interact, mouse click, or a tap); the next idle pet takes the job.
  - The pet runs to the sender, takes one of their parcels, carries it to the recipient and runs home: a **full errand**, pickup included.
  - Each pet holds one job at a time. Picking another pin gives it to the next idle pet. Close the board with Send or Back.
- **The board pauses solo play**, like a Stamp offer. In co-op, Wilma is "on a break" while it's open (the M23a rule): her chain waits, the others play on. Only she sees it.
- **What a pet can take:** what it could carry today (its kind's size limit). A pin a pet can't serve is greyed out.
- **Feedback:**
  - Each pin shows the pet's icon once it is assigned.
  - The HUD's pet row shows each pet's job ("Biscuit → Aino").
  - The map shows the pets' routes as thin lines.

### New Dispatcher Stamps
- **Kennel Club** (c): pets on errands walk through crowds without slowing.
- **Night Shift** (u): pets still out at sunset finish their errands (today they drop the parcel).
- **Head Office** (r): every 5 errands finished today give +1 Goodwill (once per 5).

## 3. Wilma — Shepherd (Herder)

| | Shepherd |
|---|---|
| **Fantasy** | A parade through town: the herd *is* the delivery |
| **Verb** | **Formation** (below) |
| **Rank I (3)** | Formation, and **every pet hands over** what it carries as it passes its recipient. +1 Warmth on every parcel carried to its door on a pet's back (today's bonus). |
| **Rank II (5)** | The chain lasts 1 s longer for every pet at heel (today's capstone, now a plain effect) |
| **Rank III (7)** | **Pet jobs ×2** for every pet at heel. In co-op, the herd's jobs also work for teammates within 5 m. *(The brainstorm's III was the co-op half alone, which does nothing solo.)* |
| **Restriction** | **No Send and no Fetch!** The herd never leaves her. (Today's cost is "no Send"; Fetch! goes too.) |

### Formation
- **Tap Send** cycles the formation: **Line** → **Fan** → **Ring**. Each changes where the pets walk, and so what the herd does:

| Formation | Where the pets walk | What it gives |
|---|---|---|
| **Line** | Single file behind her, the lead first | The herd keeps up anywhere: no pet snags on a prop, a bridge or a doorway, and none is left behind on stairs. Hand-over reach 1.5 m from each pet. |
| **Fan** | Spread out to 3 m on each side, the lead in the middle | **Sweeps a street:** a pet hands over to a recipient within 1.5 m of where *it* walks, so Fan reaches recipients on both pavements while she walks the middle. |
| **Ring** | Circling her at 1.5 m, the lead ahead | **A moving fence:** walkers and crowds keep off (she walks through a crowd without slowing), and hot and cold parcels on the pets drift 40% slower. |

- **Hold Send** (0.3 s) picks the next **lead**, as Send does for a Shepherd today. The new lead moves to the front of the formation.
- **What the lead does** (it exists today and stays):
  - **Its job counts double.** Every pet at heel does a job by its kind: the corgi lends reach, the goat keeps parcels warm, the pelican stretches the chain, the cat stretches due times, the seal carries heavy for her. The lead does it twice as well (rank III doubles every pet's job, so the lead's ×2 becomes ×4).
  - **Picking the lead is picking the job you need right now:** the cat before a due delivery, the goat with a pie, the pelican to stretch a chain.
  - Shepherd's Crook (rare) already makes every pet work as well as the lead.
- **Handing over:** at rank I every pet hands over what it carries when it walks within 1.5 m of the recipient (today only the lead does, with the Toss to the Lead Stamp, which then gives +1 Warmth on a lead hand-over instead, so it isn't wasted).
- **Feedback:** a formation icon by the pet row with the lead's portrait, and a faint shape on the ground under the herd for a second after switching.

### New Shepherd Stamps
- **Wide Berth** (c): Fan reaches 4 m. *(The brainstorm's "Sheepdog" is renamed: Sheepdog Trials exists.)*
- **Lost Lamb** (u): a pet in the herd picks up a parcel lying within 3 m.
- **Pied Piper** (r): a townsperson the herd passes follows it for 10 s; each follower gives +1 Warmth on the herd's next hand-over (up to 3).

## 4. Bruno — Tower (Stacker)

| | Tower |
|---|---|
| **Fantasy** | A teetering tower of parcels, carried with balance and nerve |
| **Verb** | **Balance** (below) |
| **Rank I (3)** | Balance, and +2 on the stack (today's bonus is +1). |
| **Rank II (5)** | **Dumbwaiter for the whole stack:** walking past the recipient of *any* parcel on the stack hands it over. *(The brainstorm's II was Top Off plus Dumbwaiter, which are two Stamps.)* |
| **Rank III (7)** | A delivery off a **steady** stack of 6 or more gets +1 star. *(The brainstorm also had "no limit", which is Skyscraper.)* |
| **Restriction** | **No barge and no heave.** His hands are full. Tower has no cost today. |

Today's capstone, "your stack never sways", **goes**: it would switch the verb off.

### Balance
- **Sway gets a side.** Today a stack of 4+ builds sway from turns and landings, and slides its top parcel off at full sway. Now sway leans **left or right**: a turn pushes it to the outside, and a landing to a random side.
- **Steadying:** hold the stick a little **against** the lean (sideways, relative to where he faces) and the sway falls 3× faster. Pushing the same way makes it worse.
- **The balance meter** shows over his head while the stack is 4+: a needle that leans, green in the middle, red at the ends.
- **Steady** means the needle is in the green (under a third of full sway).
- **The Tower multiplier:** a delivery off a steady stack tips **+5% per parcel** left on the stack. Forklift (+10% per parcel, any stack) stacks on top.
- **Send:** a short **brace**. Bruno stops dead for 0.5 s and the sway drops to zero (a 4 s cooldown). It's the panic button for a bad corner.

### New Tower Stamps
- **Low Centre** (c): sway builds half as fast on stairs and slopes.
- **Crate Stacker** (u): heavy parcels go on the stack too.
- **Leaning Tower** (r): a stack saved from red back to green gives +1 Warmth on the next delivery.

## 5. Bruno — Bulldozer (Wrecker)

| | Bulldozer |
|---|---|
| **Fantasy** | A battering ram with a parcel: straight lines through anything |
| **Verb** | **Ram** (below) |
| **Rank I (3)** | The Ram. Walk 5% faster (today's bonus). |
| **Rank II (5)** | At full charge, nothing slips (snow, rain) (today's capstone, now a plain effect) |
| **Rank III (7)** | A Ram that ends at a recipient's door **delivers** what he carries, heavy and two-person parcels too, with +1 star. *(The brainstorm's "ram delivery +1 star" without the delivery overlapped Wrecking Ball.)* |
| **Restriction** | **A stack of 1:** one parcel on the one in his hands, two in all. (Today's cost is stack −1 and a hit at full charge knocks the top off; the knock-off stays.) |

### The Ram
- **The charge** builds as the barge does today: walk straight for 1.5 s (Battering Ram: 1 s).
- **Send at full charge:** Bruno **rams**: a 6 m burst straight ahead in 0.5 s.
  - Walkers in the way are knocked aside (they stumble, nothing worse).
  - Crates, stalls and fences in the way **break**, as a full-charge barge breaks them today.
  - The charge empties. It builds again from zero.
- **Without full charge** Send does nothing (the HUD's charge ring flashes).
- **Feedback:** the charge ring under his feet (exists), a dust trail and camera punch on the Ram, and the break effects that exist.

### New Bulldozer Stamps
- **Steamroller** (c): the Ram reaches 9 m. *(The brainstorm's "Demolition", a faster charge, is Battering Ram.)*
- **Road Works** (u): a prop broken by a Ram leaves a speed strip (+20% walk speed for 30 s, for everyone).
- **Juggernaut** (r): a Ram goes through hedges and garden fences that block paths.

## 6. Data, sim, protocol, save
- **`stamps.json`:**
  - Wilma's and Bruno's styles: `bonus`, `cost` and `capstone` are rewritten, and `mastery` is added.
  - `hybrid` (Top Dog, Immovable) goes onto style `a`.
  - 12 new Stamps and 12 new glyphs in `glyphs.svg`.
- **New perks:**
  - Dispatcher: `dispatch`, `busyKennel`, `kennelClub`, `nightShift`, `headOffice`.
  - Shepherd: `formation`, `herdHandOver`, `herdJobs`, `noFetch`, `wideBerth`, `lostLamb`, `piedPiper`.
  - Tower: `balance`, `stackDumbwaiter`, `steadyStar`, `noBarge`, `noHeave`, `lowCentre`, `crateStacker`, `leaningTower`.
  - Bulldozer: `ram`, `ramDeliver`, `stackMax` (1), `steamroller`, `roadWorks`, `juggernaut`.
- **Pet fields:** `job?: { senderId, uid? }` for a dispatched pickup.
- **Player fields:** `formation` (0–2, the lead stays `lead`), `sway` becomes signed, `braceUntil`, `ramUntil`, `heelFollowers` (Pied Piper).
- **Sim:**
  - The Send edge in `world.ts`: tap → send pet (Wilma generalist), hold → board (Dispatcher); tap → formation, hold → lead (Shepherd); brace (Tower); Ram (Bulldozer).
  - Dispatch is an input with a target (the sender's id), as Return and Snack are. The board itself is UI.
  - Pet AI gains a "go to sender, take, deliver" errand (the delivery half exists).
  - Formation sets each pet's heel offset; the hand-over check runs for every pet at heel.
  - The Ram is a short forced move, like the gale dash, with the barge's break and push code at its front.
- **Protocol 23:** formation (2 bits) and the brace/Ram flags on the player; a signed sway byte; a pet's job sender on the pet slot.
- **Save:** no change, as in M23a/b.

## 7. UI and render
- **Dispatch board:** a map overlay with sender pins and the idle-pet list, made for pad, mouse and touch.
- **HUD:** the pet row shows jobs (Dispatcher) or the formation (Shepherd); the balance meter (Tower); the charge ring flashes when the Ram is ready.
- **World:** pets in formation; the ground shape on a switch; the balance needle over Bruno; the Ram's dust and break effects.
- **Touch:** the Send button's icon follows the verb (paw, board, formation, brace, ram); a long press opens the board.
- **Prompts:** "Send: Fan · hold: lead", "Hold Send: Dispatch board", "Send: brace", "Send: Ram!".

## 8. Tests
- **Vitest `tests/m23-wilma.test.ts` and `tests/m23-bruno.test.ts`:** each verb, each rank, each restriction and the 12 new Stamps, in the same style as `m23-ronja`.
- **Existing tests:** Wilma's and Bruno's old style checks in `m22-styles` and `m23-subclass`; protocol round-trips for the new fields.
- **Playwright:** the gallery count +12; a smoke test that opens the Dispatch board and assigns a pet.
- **Bot:**
  - **Baseline first:** a 36-round courier check of Wilma and Bruno on main before any change, since the last one is from M22 (Ronja's slice 3 showed that 12 rounds a cell is too noisy).
  - The paced bot learns each verb: dispatch the nearest waiting sender for each idle pet; Fan on open streets; counter-steer and brace; Ram on straight runs to a door.
  - A read-out of each subclass against the generalist, with tuning only where one is clearly broken.

## 9. Slicing
1. **PR 1, Shepherd:** Formation, ranks, restriction, 3 Stamps. Smallest verb, and the biggest play-test pain (M23 §8).
2. **PR 2, Dispatcher:** the Dispatch board (the biggest UI piece) and pet pickups.
3. **PR 3, Tower:** Balance, the signed sway, the meter and the brace.
4. **PR 4, Bulldozer:** the Ram.
5. **PR 5:** bot read-out, any tuning, docs.

## 10. Review answers (2026-12-11)
1. **Send for Bruno too** (brace and Ram): yes.
2. **Dispatch board:** the full map board, as planned.
3. **Board and the clock:** it **pauses** solo (co-op: on a break). §2 updated.
4. **Shepherd's lead:** keep picking it (hold Send). §3 now says what the lead and each formation do.
5. **Tower's restriction** (no barge, no heave): keep.
6. **Bulldozer:** a **stack of 1**, not none. §5 updated.
7. **Busy Kennel and Pet jobs ×2** as the rank IIIs: OK.
8. **The Ram knocks walkers aside:** yes.

## 11. As built
### PR 1, Shepherd (2026-12-11)
- As planned: Formation (tap cycles, hold 0.3 s picks the lead), Line, Fan and Ring, the ranks, no Send and no Fetch!, and Toss to the Lead's +1 Warmth.
- **Line in numbers:** pets 25% quicker, step up 1.5 m, a pet more than 6 m off hops back.
- **Lost Lamb changed:** "a pet picks up a parcel within 3 m" was Herding (uncommon, already Shepherd's). It is now "mail on a pet's back is never late".
- **Pied Piper simplified:** no followers state. At a hand-over from a pet's back, each townsperson within 5 m of her gives +1 Warmth (up to 3). It needs the herd's hand-overs, and only counts on days with routines (the townsfolk are out).
- **Feedback:** a toast and the HUD line instead of the ground shape; the shape can come with the graphics pass.
- **Protocol 23:** a new player byte (formation in bits 0–1; the rest is kept for the Tower's and Bulldozer's flags).

### PR 2, Dispatcher (2026-12-11)
- **As planned:**
  - The board opens with a hold of Send, and a tap still sends a pet.
  - Full pickup errands.
  - It pauses solo; in co-op she is on a break.
  - The ranks, Busy Kennel, no pet jobs, Head Office.
- **Input:** a pick is Send with a target (the sender's townsperson index); Send alone closes the board. No new button bit; the input format is unchanged.
- **The board is the map panel** in a board mode: pins, routes and a list. The list covers the pad (focus moves through it), and pins and list both take a click or tap.
- **Kennel Club changed:** pets never slowed in crowds (the sim doesn't push them), so it is "+20% errand pace while 2 or more are out".
- **Night Shift changed:** sunset ends the day at once, so it now holds sunset for up to 10 s while a pet is out (like Overtime).
- **Protocol 24:**
  - The board in the player flags (bit 128, the last free one).
  - A byte per pet: out, and who it is going to.

### PR 3, Tower (2026-12-11)
- **As planned:**
  - The signed sway (a turn throws it to the outside, a landing to a random side).
  - The meter over his head.
  - +5% a parcel left on a steady stack.
  - The brace on Send (0.5 s, 4 s cooldown).
  - The ranks, and no barge or heave.
- **Steadying changed:** the sim turns him to face the stick at once, so "the stick held a little against the lean" is never sideways for more than a tick. Instead:
  - A turn into the lean catches it (the turn's push is signed).
  - Easing off (the stick under 60%, or standing) steadies it 3× faster.
- **Low Centre** halves the sway from landings; the sim has no sway from slopes.
- **Crate Stacker:** heavy parcels already went on the stack, so it is "heavy and large parcels count twice for the steady tip".
- **The bot** teleports, so it never sways. Its Tower read-out gets the +2 stack and the steady tip for free; that is an upper bound.
- **Protocol 25:** a signed sway byte, and the brace in bit 2 of the verbs byte.

### PR 4, Bulldozer (2026-12-11)
- **As planned:**
  - The Ram: full charge, then Send.
  - 6 m in 0.5 s, through walkers, breaking what the barge breaks.
  - The ranks.
  - The stack of 1 with the knock-off kept.
  - Steamroller, Road Works and Juggernaut.
- **"Ends at the door"** means the Ram stops within 2.5 m of the recipient of the parcel in his hands.
- **Walkers** are passed through, not knocked over. There is no stumble animation yet.
- **Juggernaut's fences and hedges** are the town's `fence` and `bush` props, which now get breakable colliders. Only a Juggernaut Ram breaks them.
- **The bot** teleports, so it never charges or rams. Its Bulldozer read-out sees only the stack of 1 and the walking speed, so it is a lower bound.
- **Protocol 26:**
  - The Ram flag in bit 3 of the verbs byte.
  - The live strips after the broken list.

### PR 5, read-out and tuning (2026-12-11)
| Subclass (36 rounds a cell, typical bot) | A0 | A5 |
|---|---|---|
| Wilma generalist | 42% | 19% |
| Dispatcher as built (PR 2) | 53% | 56% |
| Dispatcher, no faster errands | 56% | 44% |
| Dispatcher, no extra pet | 53% | 56% |
| Dispatcher, no faster errands, pets 15% slower | 61% | 44% |
| **Dispatcher, no faster errands, pet deliveries tip 25% less (shipped)** | **56%** | **42%** |
| Shepherd | 25% | 25% |
| Bruno generalist | 58% | 8% |
| Tower | 47% | 14% |
| Bulldozer | 56% | 8% |

- **Dispatcher** is the only outlier. The tuned version is the closest to the generalist, but it is still ahead at A5. The bot dispatches every idle pet at every trip, with no thought and no pause, so this is an upper bound. Check it in a play-test.
- **Shepherd, Tower and Bulldozer:** the bot doesn't use their verbs (it teleports). The numbers show only their passive parts, and each is within noise of the generalist. No tuning.
