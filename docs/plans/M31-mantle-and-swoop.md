# M31: Mantle and Swoop

Status: **agreed 2026-12-21** (Mantle for everyone; the name Swoop; Siri may buy it; a swoop gives the dash back; Dash is its prerequisite). **Done 2026-12-21** (see `CHANGELOG.md`; the mid-air grab is capped at 2.2 m above the ground so the cliffs stay gated). Asked for on 2026-12-21: "Add mantle, and add a skill to dash into the person to
deliver it. Check how it can help with differential courier." Background: `docs/plans/R-mobility-and-care.md` §3A.

## 1. Mantle (climb a ledge)

**What it does**
- Walk into a ledge whose top is 0.35–1.3 m above your feet and the courier pulls up onto it in about 0.45 s:
  - low walls, quay edges, crates, planters, the tide wall's lips;
  - roofs of sheds that are low enough.
- No button. Pushing the stick into the ledge for 0.15 s starts it, so brushing a wall doesn't.
- Below 0.35 m the controller's autostep already climbs. Above 1.3 m you still need a jump.

**Mid-air grab**
- In the air, the same test runs against a ledge at chest height.
- Jump at a wall a little too high and the courier catches the edge and pulls up instead of sliding off.

**Care traits**
- **Fragile mail does not stop a mantle.** It is slow and careful, and never cracks.
  - This is the point: today fragile mail takes the jump away, so every low wall is a detour.
  - Fragile still takes the glide, the air jump and the wall kick.
- Hot and cold mail: no effect.

**Bruno**
- A mantle with a stack is slower (0.7 s).
- It adds the sway a sharp turn does (Tower's meter), so a tall stack can still topple.

**Two-person parcels and the hand cart:** no mantle. The tether and the cart can't climb.

**Pets:** they keep their own route planner. A pet left below a wall walks round, as it does now.

**How it works**
- A new physics query, a downward ray probe ahead of the courier, finds the ledge top and checks the capsule fits
  above it.
- `stepPlayer` gets a short `mantle` phase: rise, then step forward, with gravity off.
- The phase is driven by the same `MoveMods`, so the guest's prediction does the same thing.
- Sim only. `src/render/` shows a climb pose (the arms up, then a knee), and the camera eases up.

**Who gets it:** **everyone, from the start** (my recommendation; question 1). It is basic movement, and making it a
shop skill would leave fragile mail a lock for anyone who didn't find it.

## 2. Swoop (a new skill: dash into the recipient)

**What it does**
- During a gale dash, pass within 1.8 m of the person whose parcel is **in your hands** and it is handed over
  mid-dash.
- Pass the right person on the ground or in the air (within 1.5 m of their height) and they take it.
- **A swoop gives the dash back**, so a run of close recipients can be swooped one after another.
- This is the only extra. There is no tip or star bonus: the reward is the time saved and the flow.

**Shop**
- A common Skill Stamp (90 coins).
- It **needs the gale dash** (`needs: canDash`): the shop offers it only once your book can dash. Siri can dash from
  the start; anyone else buys *Dash* first.

**Care traits**
- **Cold mail:** it already takes the dash away (Ice Pack lifts that), so swoops don't help with cold mail unless you
  carry Ice Pack.
- **Hot mail:** a swoop is quick, so hot mail arrives warm. No special rule.
- **Fragile mail:** a swoop hands it over **safely** (a dash is level flight). It stays an answer for fragile mail,
  since fragile still lets you dash.
- **What it hands over:** only what is in your hands. Not the satchel, not a stack's lower parcels, not a two-person
  parcel.

**How it works**
- Next to Bruno's Dumbwaiter and Siri's Slide-by in `world.ts` (the same reach test).
- A new delivery `via: 'swoop'`, so the flourish line ("Swooped!") and the results can name it.

## 3. How each courier gains

| Courier | Today | Mantle | Swoop | Expected effect |
|---|---|---|---|---|
| **Wilma** (50% in the bots) | Walks 10% slower, no glide, no jump tricks; pets route round walls | **Big**: she climbs where she walked round. Her pets still walk round, so the Shepherd herd lags behind a climb | Small: she must buy Dash first, and her deliveries are mostly pets | Mantle should lift her most. A Shepherd who climbs leaves her herd behind, which is a fair trade-off to feel |
| **Bruno** (50%) | No glide; the stack holds fragile but a dropped stack cracks it | **Big**: over the low walls Bulldozer can't Ram. With a stack it is slower and sways (Tower risk) | **Good with Bulldozer:** dash down a straight street and swoop the top parcel. Needs Dash | Should lift him. A Tower swoop hands over only the top parcel |
| **Kai** (70%) | Throws are his delivery; no glide by default | Useful: a high spot to throw from (Crow's Nest +1 from a height) | Small: throws already deliver from range | Mild lift. Mantle onto a wall, then a long shot, is a nice new line |
| **Ronja** (80%) | Glides; chains; satchel | Moderate: shorter routes keep chains alive | **Rush**: urgent mail swooped on time keeps the chain. Only the parcel in her hands, not the satchel | Mild lift. Postbag gains little; Rush more |
| **Siri** (90%) | Every movement verb; drop-offs; Slide-by for Sprinters | Little: the double jump and wall kick already climb. The mid-air grab saves a missed wall kick | She already has Dash. Swoop gives an air-to-ground hand-over without a drop-off's height | Must not raise her ceiling: see question 3 |

**Balance check after building:**
- The paced bot teleports, with a route factor (walked ÷ straight distance). It will model Mantle as a shorter route
  for couriers without the double jump, and for anyone carrying fragile mail: 1.5 → 1.35 for typical.
- It will model Swoop as no hand-over fumble when the next recipient is close.
- Run 10 rounds per courier, as in M30. The aim is Wilma and Bruno up, Siri not up, and the typical A0 rate staying
  in 60–80%.

## 4. Steps (one pull request)

1. Physics ledge probe plus the `mantle` phase in `stepPlayer`.
2. Rules for fragile mail, two-person parcels, the cart and the stack.
3. The climb pose in render; a small grunt sound.
4. Swoop:
   - the Skill Stamp in `stamps.json` (`needs: canDash`);
   - the dash hand-over in `world.ts`;
   - `via: 'swoop'`;
   - the flourish line.
5. The bot model for both, then a bot run per courier.
6. Tests:
   - mantle onto a 1 m box, not onto 1.6 m;
   - mantle with fragile in hand;
   - no mantle with a two-person parcel;
   - the mid-air grab;
   - a swoop delivers only the held parcel;
   - a swoop refreshes the dash;
   - no Swoop in the shop without Dash;
   - an e2e check of a climb on a real wall.
7. Docs: HELP (moving, skills), the tutorial's one line ("Walk into a low wall to climb it"), the CHANGELOG.
   **Protocol 32** (a new player phase in snapshots). The save needs no change: Stamps are by id.

## 5. Questions for you

1. **Mantle for everyone from the start** (recommended), or a shop skill?
2. **The name**: *Swoop*? Or *Dash Delivery*, *Drive-by*, *Flying Hand-off*?
3. **Siri and Swoop**: may she buy it like anyone else, or should it be off her shelf so the strongest courier
   doesn't gain? She already has Slide-by on the ground.
4. **Should a swoop give the dash back** (chain several recipients)? I think yes; it is the fun part.
