# M2 — One delivery, one day: plan

**Done when** (DESIGN.md): a full 3-minute test day plays start to finish solo.

Scope from DESIGN.md: pick up, carry, deliver one parcel to one NPC; star scoring; sunset clock with sky colour and golden hour; results screen.

## Decisions to confirm

1. **Test day length 180 s** via the `dayLength` field in `DayState` (the `DAY_SECONDS = 900` constant stays the real default). A `?day=<seconds>` URL override exists for testing; e2e uses ~8 s.
2. **Stars need something to lose, so the one parcel is a fragile cake** with simplified hard-landing damage (fall speed above a threshold at touchdown while carried, or a drop from height). The full trait system is M4; this is only the minimum so 0–3 stars is meaningful and testable. Temperature and urgent timing are in the scoring function's signature but unused until M4.
3. **The clock keeps running during the delivery dialogue.** Only that player's input is locked. This matches how it must behave in co-op, and the dialogue is short (2–4 lines).
4. **Audio is synthesised with Web Audio** (golden-hour chime), so no asset or licence is needed. It is unlocked by the "Start day" click.
5. **Results are shown but not saved.** Warmth and Coins are computed and displayed; persistence is M6.
6. **No walk-home montage**, just a fade to the results screen.

## Steps

1. **Day clock** (`sim/day.ts`): pure functions over `tick` and `dayLength`: `dayFraction`, `isGoldenHour` (last 20 %, i.e. 3 of 15 min), `hasEnded`. `DayState` gets `phase: 'playing' | 'ended'`; `update` stops advancing the day and freezes player input once ended.
2. **Content** (`src/data/`): `parcels.json` (the cake, matching `ParcelDef`), `npcs.json` (one NPC with 0–3 star reaction lines of 2–4 lines each, matching `NpcDef`). `testIsland.json` gains `parcelSpawn` and NPC positions.
3. **Parcels** (`sim/parcels.ts`): `ParcelState` as in the data model. Interact near a parcel on the ground picks it up (radius ~1.5 m), Drop puts it down, and Interact near the recipient while holding it delivers. Fragile damage on hard landing. `scoreDelivery({condition, temperature, onTime}) → 0..3` is a pure function with documented thresholds.
4. **Rewards and events**: Warmth = stars; tip coins scale with stars and double in golden hour (constants in one place). The sim appends `WorldEvent`s (`delivered`, `goldenHour`, `sunset`) to a queue the UI drains, so `sim/` stays DOM-free. Unfinished parcels are counted as "late mail".
5. **Day seed**: seed from `?seed=` or random; used for picking the reaction line variant, so the same seed gives the same day. Recorded in `DayState`.
6. **Sky and light** (`render/sky.ts`): one gradient keyframe set (cold blue/white by day, orange and pink at golden hour, dusk at the end) driving the background, hemisphere and directional light colours and the sun angle from `dayFraction`.
7. **Render additions**: parcel mesh (on ground, or carried above the head), NPC using the placeholder character with an idle animation, and a pickup/delivery prompt marker when in range.
8. **UI** (`src/ui/`, plain DOM/CSS): title/morning screen with "Start day"; HUD with a small sun-arc clock icon and no countdown numbers; dialogue box (advance with Interact); golden-hour banner with the chime; results screen (stars, Warmth, tips, late mail, "Play again" with a new seed).
9. **Prompt glyphs**: the Interact prompt switches between keyboard (F) and gamepad (X) glyphs using `InputManager.lastDevice`.
10. **Tests**:
    - Vitest `day.test.ts`: phase boundaries, golden-hour window, day ends and freezes input.
    - Vitest `parcels.test.ts`: pickup range, drop, deliver, fragile landing damage, star thresholds, tip doubling in golden hour.
    - Vitest full-day sim: a scripted 180 s day (walk to parcel, pick up, carry, deliver, run out the clock) ends with the expected score; same seed gives identical results.
    - Playwright: short day with a mocked gamepad delivers the parcel, reaches sunset and shows the results screen.
11. **Housekeeping**: CHANGELOG, README controls, CREDITS unchanged (no assets).

## Risks

- **A real 3-minute playthrough is yours.** I can run the full 180 s day headlessly in the sim and a compressed one in the browser, but whether it plays well start to finish needs a human.
- **Scoring balance** and **sky colours** are first guesses.
- **Audio autoplay rules**: the chime only works after a user gesture, hence the Start button.
- **Branch dependency:** M2 builds on M1, which is still in open PR #1. I would branch from the current branch and keep M2 in separate commits, so merge order is M1 then M2.
- **Interact is overloaded** (pick up, deliver, advance dialogue); the sim must consume its edge once per press to avoid delivering and skipping a line at the same time.

## Verification before calling it done

- `npm run typecheck`, `npm test` and `npm run test:e2e` pass locally and in CI.
- Screenshots at morning, mid-day, golden hour, dialogue and results.
- Deploy succeeds; you play a full 3-minute day.

## Out of scope

Parcel traits beyond the test fragile hit, multiple parcels, Stamps, weather and events, persistence, pet companion, walk-home montage, networking.
