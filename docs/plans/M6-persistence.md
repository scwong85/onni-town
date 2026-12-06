# M6 — Persistence: plan

**Done when** (DESIGN.md): after reloading the page, rank, hearts and the restored café are still there.

Scope: saves, Warmth/Coins, courier ranks 1–3, hearts for 5 NPCs, first town restoration (café).

## Decisions
1. **Save** (`src/save/`): one `PlayerSave` per browser in localStorage (`onni.save`), `version: 1`, shaped like DESIGN.md (`friendship` points per NPC instead of raw hearts: hearts = floor(points / 4), max 5). `save/migrate.ts` upgrades step by step; unknown or broken data starts fresh. `save/` is outside `sim/` (it touches localStorage).
2. **Earnings:** at sunset each player adds the team's Warmth and Coins (co-op shares earnings) and the friendship points for deliveries **they** made. A guest whose host leaves keeps what was earned so far. Deliveries now record who delivered.
3. **Ranks 1–3:** 1 Trainee (walk, jump, carry, throw — no glide), 2 Courier (umbrella glide), 3 Senior Courier (kick-sled). Ranking up costs Warmth (10, then 30) and sets a **rank test**: the next day includes a sealed letter for that courier; delivering it (≥1 star, anyone may help) promotes them. Rank is sent to the host in `hello` so the host sim (and the guest's prediction) applies it. The sim default stays "everything unlocked" so tests and `?parcels=` days are unchanged.
4. **Kick-sled:** hold Sled (Shift / LT) on the ground: higher top speed with slow, drifty acceleration; much faster on snow (or anywhere with Sled Season). No sled while carrying something heavy.
5. **Hearts** for every NPC (5 in M6, 10 after M7), shown on the evening screen with heart rewards (a story line at 1/3/5 hearts).
6. **Town restoration:** a project board in the evening screen. The café (25 Warmth) belongs to the host's save; restoring it changes the map: the boarded-up café becomes a lit café with a barista and coffee parcels. The plan carries `restored`, so guests see the host's town.
7. **Days continue in-session:** after the evening the host starts the next day without reloading (new world, same room); guests get a new `start` and reset. Late mail (unfinished parcels) is saved by the host and comes back first the next day.

## Steps
1. save/ + migrate + tests. 2. Sim: rank perks, sled mode, rank-test parcel, delivery attribution, restored places. 3. Host next-day flow, guest reset, protocol. 4. Evening screen (earnings, hearts, rank, board), morning shows day number. 5. Render: café states, sled pose. 6. Tests: migrate, earnings, rank test, sled, café plan; Playwright: restore café + rank → reload → still there.

## Risks
- Guests' saves trust the host's results (fine among friends, as DESIGN.md says).
