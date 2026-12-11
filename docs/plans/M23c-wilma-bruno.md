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
- **The clock doesn't stop** while the board is open (she stands still), so it is a quick choice, not a pause. In co-op, only she sees it.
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
| **Rank I (3)** | Formation, and **every pet hands over** what it carries as it passes its recipient (Toss to the Lead for all pets). +1 Warmth on every parcel carried to its door on a pet's back (today's bonus). |
| **Rank II (5)** | The chain lasts 1 s longer for every pet at heel (today's capstone, now a plain effect) |
| **Rank III (7)** | **Pet jobs ×2** for every pet at heel. In co-op, the herd's jobs also work for teammates within 5 m. *(The brainstorm's III was the co-op half alone, which does nothing solo.)* |
| **Restriction** | **No Send and no Fetch!** The herd never leaves her. (Today's cost is "no Send"; Fetch! goes too.) |

### Formation
- **Send cycles** the formation: **Line** → **Fan** → **Ring**.
  - **Line:** pets follow in single file behind her (narrow streets, bridges).
  - **Fan:** pets spread out to 3 m on each side (wide streets: more recipients passed).
  - **Ring:** pets circle her at 1.5 m (crowds: walkers keep off).
- **The lead** is the pet at the front of the formation (Line: first in the file; Fan: the middle one; Ring: the one ahead). Today's "Send picks the lead" goes, since Send now cycles.
- **Handing over:** a pet hands its parcel to a recipient within 1.5 m of where it walks. Fan's spread is what makes it strong.
- **Feedback:** a small formation icon by the pet row, and a faint shape on the ground under the herd for a second after switching.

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
| **Restriction** | **No stack:** he carries one thing, in his hands. (Today's cost is stack −1 and a hit at full charge knocks the top off.) |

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
  - Bulldozer: `ram`, `ramDeliver`, `stackMax`, `steamroller`, `roadWorks`, `juggernaut`.
- **Pet fields:** `job?: { senderId, uid? }` for a dispatched pickup.
- **Player fields:** `formation` (0–2), `sway` becomes signed, `braceUntil`, `ramUntil`, `heelFollowers` (Pied Piper).
- **Sim:**
  - The Send edge in `world.ts`: tap → send pet (Wilma generalist), hold → board (Dispatcher); Formation cycle (Shepherd); brace (Tower); Ram (Bulldozer).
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
- **Prompts:** "Send: Fan", "Hold Send: Dispatch board", "Send: brace", "Send: Ram!".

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

## 10. Questions for review
1. **Send as the subclass button for Bruno too** (brace and Ram)? The alternative is the Sled button, which Bruno also uses for the kick-sled.
2. **Dispatch board:** a map overlay you pick from (proposed), or simpler: a tap on Send with empty hands sends the next idle pet to the **nearest** waiting sender, no board?
3. **Board and the clock:** the clock runs while it's open (proposed), or does it pause solo, like the Stamp offer?
4. **Shepherd's lead:** the front pet of the formation (proposed), or keep a way to pick it (for example, hold Send)?
5. **Tower's restriction:** no barge and no heave (proposed). Too harsh with no capstone "never sways" any more?
6. **Bulldozer's restriction:** no stack at all (proposed, from the brainstorm), or a stack of 1?
7. **Busy Kennel** (Dispatcher III, +1 star on her own deliveries while 3+ pets are out) and **Pet jobs ×2** (Shepherd III): OK as replacements for the brainstorm's ranks?
8. **The Ram knocking walkers aside:** fine for a cozy game, or should walkers just step back (as Make Way)?
