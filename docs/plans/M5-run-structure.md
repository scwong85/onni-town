# M5 — Run structure: plan

**Done when** (DESIGN.md): two seeds produce visibly different days, and the same seed gives identical days on host and guest.

Scope: day seed, weather, events, Stamp drafts (shared + personal), 10 Stamps, scaling by player count.

## Decisions

1. **Day plan** (`sim/dayplan.ts`): `planDay({ seed, players, dayNumber, restored, lateMail, rankTests })` is a pure, seeded function that returns weather, event, the parcel list (type, recipient, spawn spot) and the golden-hour length. The host computes it when the day starts (player count is known then) and sends the whole plan to guests in `start`/`welcome`, so guests never re-derive it. A unit test checks that two seeds differ and that the same inputs give the same plan.
2. **Scaling** (DESIGN.md table): 1 player 8 parcels / 0 two-person, 2 → 12 / 2, 3 → 15 / 3, 4 → 18 / 4. "Stars for a 3-star day" 18 / 28 / 36 / 44 drives a day rating on the results screen. Solo gets no two-person items (the cart is not built; the pet arrives in M7).
3. **Parcels spawn at spots** listed in the level (doorsteps, market, post office). Each parcel instance keeps its own spawn (lost parcels return there). Recipients come from the parcel's `recipient` or a seeded pick among available NPCs, never the NPC standing at the spawn.
4. **Weather** (seeded: clear 40 %, fog, snow, gale 20 % each):
   - fog: render only (dense fog, shorter view); the Gossip stamp becomes valuable.
   - snow: slippery ground (ground acceleration x0.35), the canal freezes (an ice collider), kick-sled bonus (M6). Snowfall + white ground tint.
   - gale: a seeded wind direction; gliding and flying parcels drift downwind (3.5 m/s). Wind streaks.
5. **One event per day** (seeded):
   - Market festival: extra stalls block half the square (colliders), tips x1.5 all day.
   - Seagull raid: a parcel left on the ground for 6 s is snatched and dropped up to 8 m away (seeded).
   - Bridge repairs: the east bridge is closed (barriers); throw, glide or take the other way.
   - Lantern night: golden hour lasts twice as long.
6. **Stamps** (`data/stamps.json`, `sim/stamps.ts`): 10 Stamps with `{stat, op, value}` effects folded into per-player `Perks` (walk, jump, glide, carry speed, throw range, catch reach, temperature drift, breakage shield, Sweet Talk, Gossip, Sled Season). Tags give a bonus at 3 of a kind (data).
7. **Drafts:** at the start of the day and after every 3rd team delivery. Each draft gives the team one **shared** Stamp (seeded, applies to all) and offers each courier a pick-1-of-3 **personal** Stamp. Picks are **inputs** (keys 1/2/3, d-pad), so they go through `InputFrame` like everything else; the host applies them and emits `draft`/`stamp` events. Offers are seeded per (seed, round, player). Style hotkeys move to the settings panel only.
8. **Day length** default becomes 15 minutes (`DAY_SECONDS`); `?day=` still overrides. `?parcels=` keeps the M2–M4 fixed days (clear, no event) for tests; `?weather=` / `?event=` force a day for screenshots.
9. **Net:** protocol v3. `start` and `welcome` carry the plan plus current stamps/drafts; movement-relevant state (perks, weather, plan colliders) feeds the guest's predictor so prediction matches the host. Mode bits gain `sledding` (used in M6).

## Steps
1. Data: stamps.json, parcel spots, scaling table. 2. Sim: dayplan, stamps/perks, env (weather) in movement mods, events, drafts via inputs, plan colliders. 3. Net v3. 4. Render/UI: weather visuals, event props, draft cards, morning forecast, results day rating. 5. Tests: plan determinism and difference, scaling, stamp effects, draft via inputs, weather movement, events, host/guest identical plan over loopback; Playwright: forecast differs by seed, draft pick works.

## Risks
- Balance is first-guess. Drafting while moving is untested with real players.
