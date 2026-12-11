# M23b: Ronja's subclasses (Rush and Postbag) — plan for review

Builds on `M23-subclasses.md` §5 (Ronja) and the system shipped in M23a (`M23a-subclasses-kai-siri.md` §9).
- Kai's verbs moved into M23a, so M23b is **Ronja only**.
- M23c stays **Wilma and Bruno**.

## 1. Scope
- **New verbs:**
  - Rush gets the **Express ticket**.
  - Postbag gets the **Route**.
- **Ranks I–III** for both subclasses, plus each one's restriction.
- **New Stamps:** three for each subclass.
- **Ronja's hybrid set:** the existing courier set **Postmistress** carries on as her generalist set (the chain waits 3 s longer, and the satchel holds 1 more). It moves onto style `a` as `hybrid`, the same way as for Kai and Siri.
- **Not in scope:** Wilma and Bruno (M23c), and a full balance pass. There will be a quick bot check only.

## 2. Rush (Express Courier)

| | Rush |
|---|---|
| **Fantasy** | A few parcels, ever faster: a race against the clock |
| **Verb** | **Express ticket** (below) |
| **Rank I (3)** | The Express ticket. One more priority-pouch slot (today's bonus). On-time due mail adds 2 s to the chain (today's capstone, now a plain effect). |
| **Rank II (5)** | An on-time Express delivery refills the chain timer to full |
| **Rank III (7)** | At chain ×2.0, every on-time delivery counts as Express (+1 star and 2 links) |
| **Restriction** | No street runs, and the satchel holds 1 (the pouch still works). Today's cost ("a late delivery adds no link") goes. |

### The Express ticket
- **Stamping:** press **Send** (X / LB; Ronja doesn't use it today) to stamp a parcel Express.
  - It stamps the parcel in her hands. With empty hands, it stamps the first parcel in her satchel.
  - Only **one** Express parcel can be active at a time. Pressing Send again moves the ticket to the parcel now in her hands.
- **The clock:**
  - A parcel with a due time keeps **half the time it has left**.
  - A parcel without one gets due **40 s** from now.
- **On-time delivery:** +1 star, and the delivery adds **2 links** to the chain instead of 1.
- **Late delivery:** the usual late rule (−1 star). The ticket is spent.
- **Feedback:**
  - The parcel gets a red Express band (render only).
  - The HUD shows a countdown next to the delivery list entry.
  - The prompt reads "Express: Tea Tin → Aino (0:40)".
  - On touch, the Send button shows a stamp icon instead of the paw.

### New Rush Stamps
- **Stopwatch** (c): beating a due time by 30 s or more gives +1 Warmth.
- **Make Way** (u): walkers step aside from Ronja while she carries an Express parcel.
  - This uses the walker-avoid code from PT4, with her as a moving obstacle.
- **Photo Finish** (r): an Express delivery in its last 5 s gets +2 stars more.

## 3. Postbag (Route Carrier)

| | Postbag |
|---|---|
| **Fantasy** | A full bag and a planned round: the neatest route in town |
| **Verb** | **Route** (below) |
| **Rank I (3)** | The Route, up to 4 parcels. The satchel holds 2 more (replacing today's +1). A street run of 4 heals 1 Goodwill once a day (today's capstone, now a plain effect). |
| **Rank II (5)** | Post slots work from 6 m and take two letters at once (the next letter in her satchel follows the first) |
| **Rank III (7)** | Routes of up to 6. A finished Route of 6 doubles the tips of the next Route. |
| **Restriction** | **No chain:** no links, no chain timer, no chain stars, and no ×2.0. The Route replaces it. Every chain Stamp is dormant (§3.1). Today's cost (2% slower per satchel parcel) goes. |

### The Route
- **Marking:** press **Send** to mark a Route.
  - Every parcel she carries (hands, then satchel, up to 4; 6 at rank III) becomes today's Route.
  - **The game orders it:** nearest recipient next, from where she stands.
  - Numbers 1–4 show on the map, on the delivery list, and over each recipient's head.
- **Delivering in order:** +1 Warmth each, and the last one gets **+2 stars**.
- **Out of order:**
  - Delivering a later parcel first **breaks** the Route. The remaining numbers clear.
  - There's no penalty beyond losing the bonus.
- **A new Route** can be marked once the current one is finished or broken.
- **Day end:** a Route still open at sunset simply ends.
- **Why Send, not "hold Interact at a pickup":**
  - Holding Interact already means talk or pick up.
  - Send is one button that works the same on keyboard, pad and touch.
  - Marking after stocking up lets her plan from a whole bag.

### 3.1 Chain Stamps go dormant
- A new tag **`chain`** marks every Stamp whose effect needs a chain.
- A converted Postbag treats those Stamps as dormant, using the M23a dormant rule extended to a tag. They aren't offered to her either.
- **Ronja's own chain Stamps:** most are already Rush (`a`) Stamps, so they are dormant for Postbag anyway. The rest get the tag.
- **Other chain Stamps:** `brass_bell`, `chain_letter`, `overtime`, plus other couriers' chain Stamps (`catchers_mitt`'s second half, `sheepdog_trials`, `courier_dogs`, `never_land`, `pacer`). Ronja can't take the other couriers' Stamps anyway, so the tag only matters for shared ones.
- **Ronja's signature "First-class"** (+1 star every 3rd link) does nothing without a chain.
  - **Route stars take its place:** the last parcel of a Route gets +2 stars.

### New Postbag Stamps
- **Postcode** (c): a Route all in one district gives +1 star more on its last parcel.
- **Sorting Office** (u): taking a parcel from a sender takes all of their waiting parcels, as far as hands and satchel allow.
- **Rain or Shine** (r): while a Route is open, weather and wind never slow her.

## 4. Data, sim, protocol, save
- **`stamps.json`:**
  - Ronja's two styles: `bonus`, `cost` and `capstone` are rewritten, and `mastery` is added.
  - `hybrid` (Postmistress) goes onto style `a`.
  - 6 new Stamps.
  - The `chain` tag.
  - 6 new glyphs in `glyphs.svg`.
- **New perks:**
  - Rush: `express`, `expressRefill`, `expressAll`, `stopwatch`, `makeWay`, `photoFinish`.
  - Postbag: `route` (max length), `noChain`, `slotPair`, `routeDouble`, `postcode`, `sortingOffice`, `rainOrShine`.
  - Both: `satchelMax` (the Rush cap of 1).
- **Parcel fields:** `express?: boolean` and `route?: number` (1-based order).
- **Player fields:** `routeNext`, `routeLen`, `routeBroken` and `routeDouble` (sim). The Express parcel is found by its flag.
- **Sim:**
  - The Send edge in `world.ts` goes to Express or the Route when the perk is set; otherwise it goes to Wilma's pets as now.
  - The delivery code adds the Express and Route bumps.
  - `noChain` skips everything that touches `chainEnds` and `chainLinks`, so the chain HUD stays hidden.
- **Protocol 20:** two new bits on the parcel slot byte (`express`, plus a `route` nibble), and `routeNext` on the player.
- **Save:** no change, as in M23a. Subclasses and Stamps already ride in the run.

## 5. UI and render
- **HUD:**
  - An Express countdown.
  - Route numbers in the delivery list.
  - A "Route 2/4" line in place of the chain meter for Postbag.
- **Map:** numbered pins and a thin dotted line in Route order.
- **World:** a number badge over the recipient's head, the Express band on the parcel, and walkers stepping aside (Make Way).
- **Touch:** the Send button's icon follows the verb (paw, stamp or route).
- **Prompts:** "Send: Express Tea Tin" and "Send: mark Route (3 parcels)".

## 6. Tests
- **Vitest `tests/m23-ronja.test.ts`:**
  - **Express:**
    - It halves the due time; one ticket at a time.
    - On time gives +1 star and 2 links; late spends it.
    - Rank II refills the chain timer; rank III makes every delivery Express at ×2.0.
    - The satchel cap of 1, and no street runs.
  - **Route:**
    - Marking orders parcels nearest-next, and caps at 4 (6 at rank III).
    - In order gives Warmth and the last +2 stars; out of order breaks it.
    - No chain for Postbag; `chain` Stamps are dormant and not offered.
    - The slot pair at rank II, and the doubled tips after a Route of 6.
  - **The 6 new Stamps.**
- **Existing tests:**
  - Ronja's old style checks are updated in `m22-styles` and `m23-subclass`.
  - The protocol round-trip covers the new fields.
- **Playwright:**
  - The gallery count goes up by 6.
  - A smoke test that converts Ronja to Postbag, marks a Route, and sees numbers on the map.
- **Bot check:**
  - The paced bot learns Send for both verbs: Express on its nearest parcel, and a Route after stocking up.
  - Report each subclass's average day score against the generalist. This is a read-out only, not a tuning pass.

## 7. Slices (each a PR, merged on green CI and deployed)
1. **Rush:** the Express ticket, ranks, restriction, 3 Stamps, HUD and prompts.
2. **Postbag:** the Route, the `chain` tag and dormant rule, ranks, restriction, 3 Stamps, map and HUD.
3. **Docs and the bot read-out:** CHANGELOG, play-test notes, §8 "As built".

## 8. Questions for review (defaults in bold)
1. **Route marking:** **Send marks everything carried, in an order the game picks.** Or: the player picks the order by marking parcels one at a time.
2. **Postbag's no-chain restriction:** **as in the brainstorm (no chain at all).** Or a softer version: the chain exists but caps at ×1.5.
3. **Express without a due time:** **due in 40 s.** Or: only parcels that already have a due time can be Express.
4. **Rush's satchel cap of 1:** **keep.** Or 2 (her generalist size).

## 9. As built

### PR 1: Rush
- **Rank II:** every delivery already refills the chain timer, so "refills the chain timer to full" would do nothing. It became "an on-time Express delivery keeps the chain open twice as long".
- **A chain that isn't running:** an on-time Express delivery starts it at 1 link (a plain one starts at 0).
- **The satchel cap:** Rush's satchel holds 1, and the pouch marks due mail inside it (it adds no room).
- **Stamping a parcel that is already late** does nothing.
- **Moving the ticket:** the first parcel goes back to its own due time.
- **No separate hybrid set:** Ronja's courier set Postmistress already is her generalist set, and it switches off when she converts. A `hybrid` copy would have counted twice.
- **Make Way and Photo Finish** need the ticket (`needs: express`), so they're only offered once she is Rush. Stopwatch works for anyone.

### PR 2: Postbag
- **Chain Stamps:** a `chain: true` field (not a tag), so tag sets don't count it. A subclass whose restriction is `noChain` sleeps them, and `usable()` keeps them out of her offers. M23a's rule ("dormant Stamps can still be offered") doesn't apply here: a chain Stamp can never work for a Postbag.
- **Express Bag** (chain seconds per satchel parcel) was a Postbag Stamp. It moved to Rush.
- **Marking again:** Send with a Route open gives the old one up (no bonus, no penalty) and marks a new one. This means a lost parcel can't leave a Route stuck.
- **Whose Route:** couriers needn't be unique in a team, so each numbered parcel carries `routeOf`. A teammate delivering one of her stops breaks her Route.
- **Slot pair:** the second letter is the first one in her satchel whose letterbox is within reach of where she threw from and whose recipient is home. "The next letter for the same letterbox" would almost never happen.
- **Rain or Shine:** wind and slipping (grip) are what weather does to walking, so it zeroes the wind and sets full grip while a Route is open.
- **Not tested by a unit test:** the slot pair, Postcode and Rain or Shine (the perks are checked; the effects are one-line conditions).

### Slice 3: bot read-out and tuning
Courier check (`couriers.bal.ts`), typical bot, **36 rounds a cell** (12 proved too noisy: one round is 8 points). A0 / A5 win rates:

| Ronja | A0 | A5 |
|---|---|---|
| Before M23b (`8807507`, 12 rounds) | 67% | 42% |
| After PR 1, Rush (`d0dd62a`) | 69% | 47% |
| After PR 2, Postbag (`b229552`) | 53% | 33% |
| **Now (Sorting Office needs the Route), bot's own choice** | **67%** | **33%** |
| Now, generalist (`BAL_SUBCLASS=none`) | 58% | 39% |
| Now, Rush (`a`) | 67% | 36% |
| Now, Postbag (`b`) | 58% | 36% |

- **The drop after PR 2 was Sorting Office.** It had no `needs`, so every Ronja was offered it, and it took a sender's whole waiting pile into her satchel whether or not it was on her way. It now needs the Route (`needs: route`), so only a Postbag gets it. That brought A0 back.
- **Ruled out** (each 36 rounds on `b229552`): the bot not using Send at all (36% / 19%: Send helps), and Express Bag moved back to Postbag (56% / 39%, within noise). Raising Rush's satchel cap to 2 (12 rounds) did not help either.
- **A5 stays about 10 points under PR 1.** That is about one standard error at 36 rounds. Every Ronja Stamp added since PR 1 reshuffles the seeded shops and drafts, so it is left as noise for the full balance pass after M23c.
- **The three paths are within noise of each other.** No subclass is a trap for the bot.
- **The bot** now runs an Express parcel first (a player would). `BAL_SUBCLASS=a|b|none` forces the subclass choice.
