# M23a: Subclasses (the system, Kai and Siri) — plan for review

Builds on the brainstorm in `M23-subclasses.md`. The user's review so far:
- Start with **Kai and Siri**.
- **Strongarm's Juggle picks the right parcel by itself.** This makes up for the 6 m throw cap.
- The other open questions use the brainstorm's recommendations (section 8 lists them); say if any should change.

## 1. Scope
- **The subclass system for all five couriers:**
  - generalist, converting, dormant Stamps and reverting;
  - the offer card and the pauses.
- **New verbs** for Kai (Aim, Juggle) and Siri (Soar, Flow), with ranks I–III.
- **Ronja, Wilma and Bruno:**
  - They convert too, but for now each subclass's rank I is today's style bonus and its restriction is today's style cost. Rank II is today's capstone.
  - Their verbs come in M23b and M23c.
  - That way no courier is left on the old automatic style rule.

## 2. The system

### 2.1 States
- **`subclass: 'a' | 'b' | null`** per courier, kept in the run and copied to the player for the day. `null` means generalist.
- **Generalist:**
  - Every Stamp works.
  - The courier set (today's rule, any 3 of the courier's Stamps) applies.
  - The new **hybrid set** applies at 2+ Stamps from *each* subclass.
  - No style bonus or cost turns on by itself any more.
- **Converted:**
  - Rank I at 3 Stamps of the subclass, rank II at 5, rank III at 7.
  - The restriction applies.
  - The other subclass's Stamps are **dormant**: they stay in the book, greyed, and give nothing.
  - The courier set and hybrid set are off; the ranks replace them.
- **Revert:** if fewer than 3 Stamps of the subclass remain (shop removal or an event trade), the courier is a generalist again.
  - A toast says so, and the dormant Stamps wake.
  - The shop's Remove button warns first: "Removing this makes Kai a generalist again".

### 2.2 The offer
- **When it appears:** when the 3rd Stamp of a subclass enters the book, from a pick, the shop or an event.
- **The card:**
  - **Gain:** the verb and rank I.
  - **Lose:** the restriction.
  - **Goes dormant:** the player's own Stamps from the other subclass, shown as chips.
  - **Buttons:** *Convert* (1 / ◀), *Not now* (2 / ▶).
- **With 3+ of both subclasses:** two Convert buttons and *Not now*.
- **Not now:**
  - The offer comes back with the next Stamp of that subclass.
  - The book chip gets a badge, and a *Convert…* button sits on the book's courier page, on the shop screen and in the pause menu.
- **Mid-day:** the offer rides on the same input path as Stamp picks (`p.drafts` and the pick keys). Local and online play keep one path.

### 2.3 Pausing
- **Solo:** `dialoguePause` grows into `soloPause`. The world doesn't step while the only active courier has a dialogue, a Stamp pick or a subclass offer open.
  - This is the same mechanism as M19a's dialogue pause: the clock, due times, chain, drift, mail and townsfolk all wait.
- **Co-op:** the shared world keeps running. The choosing courier is **on a break**:
  - their chain timer and the drift of what they carry freeze;
  - gulls and bumps skip them;
  - a "choosing…" tag shows over them.
  - Due times keep running, because they belong to the shared day.

### 2.4 Stamp offers once converted
- Each 3-card offer includes at least one Stamp of the courier's subclass while any is left to offer.
- Dormant Stamps can still be offered, marked *Dormant*, so a player may bank them for a later switch.

### 2.5 Switching
- Only by going back to generalist (dropping below 3 Stamps), then converting again. There is no paid re-train.

## 3. Kai

| | Sharpshooter (Marksman) | Strongarm (Quarterback) |
|---|---|---|
| **Fantasy** | Plant your feet and land it from across the square | Juggle the whole bag on the run |
| **Verb** | **Aim** (below) | **Juggle** (below) |
| **Rank I (3)** | Aim with a Perfect release; Long shot from 8 m | Juggle 3, with automatic pick and aim; heavy throws at full (capped) range |
| **Rank II (5)** | Every Long shot adds an extra chain link | Streak: each Air Mail within 2 s of the last tips +10% (up to +50%), and the 3rd in a streak gets +1 star |
| **Rank III (7)** | In the Zone (replaced Ricochet, 2026-12-11): after a Perfect Long shot, his next throw is a Perfect, with no time limit | Two-person parcels too (Heave-Ho for all), and a 5-throw streak heals 1 Goodwill |
| **Restriction** | No throws while running on the ground (over 1 m/s). Standing, or in the air (Trick Shot), is fine. | Throws reach 6 m at most, so there are no Long shots |
| **Hybrid set "Utility Player"** (generalist, 2+2) | Long shot from 9 m; throws charge 15% faster | (shared with Sharpshooter) |

### Aim (Sharpshooter)
- **Entering Aim:** hold Throw while standing still for 0.3 s.
  - The camera eases in and the arc preview (from M18) turns solid.
  - The charge meter becomes a **pulse**: it rises and falls every 0.8 s.
- **Releasing:**
  - Within the top 10% of a pulse is a **Perfect**: full power, and +1 star if it lands as Air Mail.
  - Elsewhere, it's a normal throw at that power.
- **The arc preview** takes the throw's bend (Curveball) and bounce (Bank Shot) into account, so those Stamps read clearly.
- **Sim and render:**
  - The sim keeps `aiming` and the pulse phase on the player; both are deterministic from ticks.
  - The camera zoom happens only in the render.

### Juggle (Strongarm)
- **Holding:** his hands hold up to **3 parcels**. A pickup with full hands goes to the satchel as now, and a pickup with room goes to the juggle.
- **Throwing:** Throw picks the parcel **by itself**:
  1. It looks at every juggled parcel whose recipient is within 6 m and in front of him (a 120° cone).
  2. It throws the one whose recipient is **nearest to where he is facing**, with nearness as the tie-break.
  3. The throw is **aimed at that recipient**: a solved lob to their arms, like today's assisted pass to a teammate. It lands as Air Mail if nothing is in the way.
  4. If no juggled parcel has its recipient in range, the top parcel goes along his facing, as now.
- **Charging:** throws in a juggle need no charge. Juggler's quick second throw is built in, and the auto-aim sets the power.
- **The prompt:** it names the parcel that would fly ("Throw: Tea Tin → Aino"), so the player always knows.
- **Catching:** a teammate's throw, or one of his own throws that bounces back, goes into the juggle if there is room.
- **Data:** a juggled parcel keeps `holder = Kai` with a new `hand` order (0–2). Its render goes above his hands with a small juggling bob.

### Kai's existing Stamps
- Sharpshooter's old cost ("no Air Mail from under 4 m") goes. The restriction replaces it.
- Strongarm's bonus (charge +25%) and capstone (heavy parcels don't slow him) stay as plain effects inside rank I.
- **Three new Strongarm Stamps:**
  - *No-look Pass* (c): the automatic pick also looks behind him.
  - *Hot Hands* (u): a catch refills the juggle streak.
  - *Quarterback* (r): a teammate who catches his throw gets +1 star on that delivery.

## 4. Siri

| | Sky Courier (Aeronaut) | Sprinter (Runner) |
|---|---|---|
| **Fantasy** | Never touch the ground | A street runner: momentum, slides, long jumps |
| **Verb** | **Soar** (below) | **Flow** (below) |
| **Rank I (3)** | Soar; glide +15%; one more air jump; Dive (Sled in the air) built in | Flow; momentum on, filling in 2 s, up to +40% (+80% with Running Start) |
| **Rank II (5)** | A delivery in the air gives back the dash and the double jump | Every jump at full momentum is a Long Jump |
| **Rank III (7)** | The chain holds in the air, and each air delivery adds 2 s to it | Full momentum holds the chain, and parcels don't drift |
| **Restriction** | Walk 20% slower on the ground; hard landings knock what she carries (25%) | No glide and no double jump (she keeps one dash and the wall kick) |
| **Hybrid set "Freerunner"** (generalist, 2+2) | Momentum up to +20% (fill 3 s); one more air jump | (shared) |

### Soar (Sky Courier)
- **Over a building** (the Thermals footprint: 3 m tall and wide, within 10 m above it): a glide **doesn't lose height**. Over open ground it falls as now.
- **Diving:** Sled in the air dives. **Releasing Sled pulls out** with a burst: the next 1 s of glide is 1.5× fast.
- **The HUD:** a small "updraft" ring appears while she is over a roof.

### Flow (Sprinter)
- **Momentum** as built in M22, now part of the subclass. Running Start still adds its +40% and the running drop.
- **The power slide:** Sled on the ground at full momentum is a slide.
  - **1 s** at full speed, low to the ground.
  - Walkers don't block her, and low barriers are passed under where the collider allows (otherwise they are passed through as walkers are).
  - The parcel in her hands is **handed over** to a recipient within 1.8 m as she slides past (Slide-by for everyone).
  - After the slide she keeps full momentum. It can be used again after 1.5 s.
- **Why Sled:** Siri has no sled, so the button is free.

### Siri's existing Stamps
- Never Land and Pacer stay as early versions of the rank III effect. They stack harmlessly: the chain simply holds.
- Dive stays useful to generalists. For a Sky Courier it becomes the dive tip only (+50%).
- Hurdler, Cornering and Steady Pace feed Flow unchanged.

## 5. Data, sim, save, protocol
- **`stamps.json`:**
  - `styles` becomes `subclasses`. Each has:
    - `verb` (a key the sim switches on);
    - `ranks` (three `{blurb, effects}`);
    - `restriction` (`{blurb, effects}`);
    - `hybrid` (the generalist 2+2 set, on style `a`'s entry for the courier).
  - The new Stamps are added as usual.
- **`sim/stamps.ts`:**
  - `perksFor(..., subclass)` skips dormant Stamps and applies ranks and the restriction, or the courier and hybrid sets for a generalist.
  - `activeStyles` is replaced by `subclassState(stamps, subclass)`.
- **`sim/round.ts`:**
  - `convert(run, style)`, `revertIfShort(run)`, and offers weighted toward the subclass.
- **`sim/world.ts`:**
  - the offer entry in `p.drafts` (kind `'subclass'`);
  - the `subclass` and `revert` events;
  - `soloPause` and the co-op break;
  - Aim, Juggle's pick and aim, Soar and the slide.
- **`sim/players.ts`:**
  - Soar's glide floor and the pull-out burst;
  - the slide (a `sliding` timer), shared with guest prediction.
- **Save v13:** `run.subclass`. The migration sets `null`, so every saved run starts as a generalist.
- **Protocol 17:** per player, `subclass`, `aiming` and the pulse, the juggle order, and `sliding`.
- **Render:** Aim's camera ease, the juggle bob, the slide pose and dust, the updraft ring, dormant chips, and the offer card.
- **Art:** glyphs for the 3 new Strongarm Stamps, subclass badges for converted couriers, and CREDITS for anything added.

## 6. Tests
- **Unit:**
  - **The system:** convert, dormant Stamps give no perks, revert on removal, the offer at the 3rd Stamp, and "Not now" bringing it back.
  - **Pauses:** solo pause during a pick or an offer; the co-op break freezes only the chooser's chain.
  - **Kai:**
    - Juggle picks the parcel whose recipient is ahead within 6 m, and the auto-aimed throw lands as Air Mail.
    - A Sharpshooter can't throw while running.
    - A Perfect release gives +1 star.
    - In the Zone (was Ricochet).
  - **Siri:**
    - Soar holds height over a roof and not over open ground.
    - The dive pull-out burst.
    - The slide hands over a parcel and keeps momentum.
    - A Sprinter can't glide or double jump.
  - **Save:** the v12 → v13 migration.
  - **Protocol:** the round-trip of the new fields.
- **E2e:**
  - The offer card appears and converts.
  - Dormant chips show.
  - The gallery count goes up by 3.
- **Balance:** a quick couriers check only if wanted (the user is play-testing).

## 7. Slices (each a PR, merged on green CI and deployed)
1. **System:**
   - States, offer, dormant, revert, pauses, save v13 and protocol 17.
   - Every courier's current bonus, cost and capstone are moved into rank I, the restriction and rank II.
2. **Kai:** Aim, Juggle (pick and aim), the ranks, the 3 new Stamps, the hybrid set.
3. **Siri:** Soar, the slide, the ranks, the Freerunner hybrid set.
4. **Docs:** CHANGELOG, play-test notes, and a light balance check if asked.

## 8. Defaults taken for open questions (change any at review)
- **Co-op:** the chooser is "on a break", and the world doesn't pause for everyone.
- **Hybrid set:** 2+ Stamps of each subclass.
- **Switching:** only by dropping below 3 Stamps; no paid re-train.
- **Ranks:** at 3, 5 and 7.
- **Restrictions:** as listed. Sprinter loses glide and the double jump; Sharpshooter only loses throwing while *running on the ground*, so Trick Shot (an air throw) still works.

## 9. As built

### PR 1: the system
- **Converting** is stored as an innate subclass badge Stamp in the book: `{courier}_sub_a` or `{courier}_sub_b`, which has no effects of its own.
- **No save version bump:** the plan's save v13 wasn't needed. Picks, drafts and saves already carry Stamps, so `PROTOCOL_VERSION` is 17 and the save schema is unchanged.
- **The offer** is a draft whose offers are the two badges:
  - Pick converts; "Not now" (skip) pays nothing.
  - It is queued after picking a style Stamp, and at dawn or on join when the courier can convert.
  - It appears in round days only.
- **Pausing** applies only in round days: solo pauses the day while any Stamp pick or offer is open; co-op puts the chooser on a break (still, chain held, held parcels don't drift).
- **Ranks:** a style's `bonus` is rank I, `cost` the restriction, `capstone` rank II, and the new `mastery` rank III. `hybrid` on style `a` is the generalist's 2+2 set.
- **Shop:** a subclass panel above the book converts, or shows the current subclass. Removing a Stamp that drops the count below 3 says "back to generalist" and reverts.
- **Fix:** a skipped offer now leaves a guest's screen.

### PR 2: Kai
- **Juggle reuses Bruno's stack:** the extra parcels are `stack` parcels kept by Kai (`stack +2` in rank I), not a new `hand` order. Empty hands take the next one off the juggle.
- **Juggle pick:** `jugglePick` picks by facing angle, with distance as the tie-break. `lobTo` solves the lob against the sim's own integrator.
- **Aim:** `aimStart` and `aimHold` on the player; `aimPulse(ticks)` is shared with the HUD.
- **Ricochet → In the Zone (2026-12-11):** Ricochet needed a second parcel, but a Sharpshooter holds one and has no satchel without the Satchel Strap, so it was replaced: `inZone` on the player, set by a Perfect Long shot released on the gold, makes the next release a Perfect. A Perfect it gave (`zonePerfect` on the parcel) doesn't set it again.
- **Streak heal:** once a day (like Postbag's run heal), using the day's best streak.

### PR 3: Siri
- **Soar** shares Thermals' roof test (`overRoof` in `carry.ts`). A soaring glide is held just below 0 m/s, so she stays in the glide.
- **The pull-out** ends the dive when Sled is let go in the air.
- **The power slide** replaces the Sprinter's plain sled. It moves in sled mode, so the render shows the sled pose. The hand-over reuses Slide-by's code at 1.8 m.
- **Rank II/III:** they reuse Long Jump, Pacer and Never Land's flags, plus the new `airChainAdd`.
