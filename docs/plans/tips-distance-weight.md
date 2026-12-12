# Tips for distance and weight — plan for review

**The request:** long trips and heavy parcels are "pure nuisance" today. Make the tip reward them.

## 1. What the tip is today
`tip = stars × 5 × Stamps × tier (round days) × courier bonuses × far × golden × on time × chain`.
- **Distance:** counts for nothing in town. Only mail between the town and Fog Point gets ×1.5 (`FAR_TIP`), for the bus ride.
- **Weight:** a heavy parcel counts as one "trait" toward its tier (M17). That's ×1.25 on round days, and nothing on other days.
- **What they cost:**
  - Heavy: 75% walking speed (two-person: 65%), no throw, both hands full, and no satchel or stack.
  - Long: chain time and due time spent walking.
- **How far mail goes** (156 round parcels, 12 seeds × days 1, 3, 5): 23 m at the 10th percentile, 38 m at the 25th, **59 m at the median**, 82 m at the 75th, 103 m at the 90th, 126 m at the longest.
- **How heavy:** 62% small, 23% medium, 15% heavy (most of those two-person).

## 2. The new parts of the formula
Two new multipliers, applied with the others:

`tip = … × distance × weight`

### 2.1 Distance
- **Measured:** straight line from where the parcel was **picked up** (its spawn: the sender's hand-off spot, a counter, a doorstep) to the **recipient's door**.
  - It doesn't count where it was thrown from or dropped. A throw, a pet errand or a Ram still earns the full trip; the courier's moves are what make the trip quicker.
- **Curve:** ×1 up to 20 m, then +1% a metre, capped at ×2 at 120 m.

  | Trip | 20 m | 40 m | 60 m (median) | 80 m | 100 m | 120 m+ |
  |---|---|---|---|---|---|---|
  | × | 1.0 | 1.2 | 1.4 | 1.6 | 1.8 | 2.0 |

- **Fog Point mail** keeps its ×1.5 on top (it pays for the bus).

### 2.2 Weight
By what the parcel is, from `size` and the `heavy` trait in `parcels.json`:

| Parcel | small | medium | medium + heavy | large (heavy) | two-person |
|---|---|---|---|---|---|
| × | 1.0 | 1.2 | 1.6 | 1.8 | 2.2 |

- In `parcels.json`, `weight` already means "how often it turns up", not how heavy it is. So this goes in a table in code, next to `CARRY.heavySpeed`, keyed by size and trait. A parcel can override it with a new optional `heft` field, for odd ones like a heavy small anvil.
- Two-person mail: today the courier who hands it over gets the tip. That stays.
- **No double counting:** `heavy` stops counting toward the tier (`tierOf`), since weight now pays for it. Fragile, hot, cold and due still do.

### 2.3 Keeping the economy in line
Together the two multipliers lift an average tip by about 45% (median trip ×1.4, average weight ×1.1).
- **Proposed:** lower the base from 5 to 4 coins a star.
- Then a short, light parcel pays about 20% less than now, an average one about the same, and a long heavy one up to 3.5× more.
- The shop and page prices stay as they are.

## 3. What the player sees
- **The tip lines** (the coin roll at the hand-over, and the results screen) gain "Long haul +N" and "Heavy +N", like today's Golden and Far.
- **The delivery list:** a small weight icon on heavy mail, and the distance in metres beside each parcel, so a player can choose the long heavy one on purpose.
- **Prompt:** no change.

## 4. Couriers and Stamps that stack with it
These multiply, so the read-out checks them:
- **Bruno's Big Mail Bonus** (×2 for large, heavy and two-person): with weight ×1.8–2.2, that's ×3.6–4.4.
  - If the read-out shows Bruno out of band, Big Mail Bonus drops to ×1.5. That still pays, now on top of a base that already rewards weight.
- **Bruno's stack tips** (Forklift, a steady Tower): unchanged, and they don't stack with weight, since stacked mail is light.
- **Kai, Siri and Wilma's pets:** they shorten the trip, but the tip still counts the whole distance, so their moves pay off more.
- **Fog Point (far) parcels:** ×1.5 × distance. They're the longest trips, so expect the top tips here.

## 5. Sim, protocol and save
- **Sim:** `deliver()` in `world.ts` gains the two multipliers. `tierOf` drops `heavy`. `REWARDS.tipPerStar` goes 5 → 4. The tables are `TIP_DISTANCE = { free: 20, perMetre: 0.01, max: 2 }` and `TIP_WEIGHT`.
- **The delivery record:** `tipParts` gains `distance` and `weight`. It lives in the day's records, which are already free-form.
- **Protocol:** no change. Tips are host-side, and guests see the delivery events as now.
- **Save:** no change. Coins are stored as totals.

## 6. Tests and balance
- **Unit tests:**
  - The two curves.
  - A heavy two-person parcel over 100 m pays more than a small one over 20 m with the same stars.
  - A thrown parcel earns its full pickup-to-door distance.
  - `tierOf` no longer counts heavy.
- **Bot read-out:** 36 rounds, all 15 courier and subclass cells, before and after. Watch Bruno (Big Mail Bonus) and the coins per round. The bot's win rates come from Warmth, so they should barely move. Coins and Stamps bought are the real check.
- **Playwright:** the results screen shows the new tip lines.

## 7. Questions for review
1. **Warmth too?** This plan changes coins only. Should a long or heavy delivery also give more Warmth (+1 for 80 m+, +1 for heavy)? That would change win rates as well.
2. **The curves:** are ×2 at 120 m and ×2.2 for two-person mail the right size, or bigger or smaller?
3. **The base going from 5 to 4 coins a star:** OK, or keep 5 and let the economy grow?
4. **Bruno's Big Mail Bonus:** pre-emptively lower it to ×1.5, or wait for the read-out (proposed)?
