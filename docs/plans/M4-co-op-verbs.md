# M4 — Co-op verbs: plan

**Done when** (DESIGN.md): two players deliver a two-person sofa and relay a hot soup across a canal online.

Scope from DESIGN.md: throw and catch, two-person carry, boost; parcel traits (fragile, hot/cold, heavy).

## Decisions to confirm

1. **Parcels stay analytic, not Rapier bodies.** The design doc sketches dynamic rigid bodies for thrown parcels and joints for the sofa. I use simple host-owned kinematics instead: ballistic flight with box collisions in `sim/flight.ts`, and a tether constraint for the sofa. It is deterministic, cheap to snapshot and easy to predict on guests. Cost: no tumbling or stacking physics. Revisit only if it feels wrong.
2. **Throw** (hold THROW to charge for ~0.8 s, release to throw; mouse button / right trigger). Aim follows facing, with aim assist: a teammate within ±40° and 24 m is targeted (the speed is solved so the parcel arrives at them; max 22 m/s, so a ~20 m canal is crossable). With no teammate in the cone the throw is 8–20 m/s along facing. Heavy and two-person parcels cannot be thrown.
3. **Catch** with Interact within ~2 m of a flying parcel (a 0.25 s press buffer makes early presses count). An uncaught fragile parcel takes 0.3 damage on landing; a catch costs nothing; a parcel that falls into the void/canal returns to its spawn with 0.3 damage.
4. **Two-person carry.** The sofa (`size: duo`, trait `heavy`) needs two holders. First Interact lifts one end (that player waits, speed 0), second Interact joins. While both hold: speed x0.65, no gliding, and a 2.6 m tether (the part of a move that would stretch it is removed) so both must walk the same way. The sofa is shown between them and wobbles with mismatched velocities. Drop by either player releases both; either holder delivers when the midpoint is at the door.
5. **Boost.** Stand still and hold Interact (with nothing to interact with) for 0.3 s: you are `boosting`. A teammate within 1.4 m who jumps gets jump speed 13.5 instead of 8.5 (about 4 m up, and a glide launch).
6. **Temperature.** Hot/cold parcels drift linearly to 0.5 over `driftSeconds` (soup: 50 s). Temperature quality multiplies into the star score (`min(1, 0.4 + 1.5 * distance-from-room-temperature in the right direction)`); the HUD shows a small thermometer.
7. **Level** (data only): the 100 m ground is cut by a 14 m canal at z -22..-36 with a bridge far to the east (x 42) so walking works but is slow; Mrs Pip lives across the canal (soup), Old Bram on the near side (sofa). Falling below y -3 respawns the player (parcels they hold return to their spawn).
8. **Content in JSON:** parcel defs gain `recipient`, `startTemp`, `driftSeconds`; two new NPCs with reactions. A day's parcel set is a world option (`?parcels=cake,soup,sofa`); the unit tests keep `['cake']` as the default so M2 behaviour is unchanged.
9. **Networking.** Snapshot grows: per player `boosting` + `throwCharge`; per parcel `holder2`, `temperature`, `flying`. Protocol version 2. Guests predict their own courier with the same movement modifiers (speed multiplier, no glide, tether to the partner's last snapshot position, boost jump) so carrying and boost feel immediate; the tether uses a stale partner position, so expect occasional soft corrections while carrying (known risk, flagged below).
10. **Not in M4:** sled, wall kick, stamina, pet, throw trajectory preview, sound for new verbs beyond a blip, Thermos Stamp (M5).

## Steps

1. Content: parcels/npcs JSON, level data (canal, bridge, spawns, water), `Level.parcels`.
2. Sim: `players.ts` movement mods (+ `throwCharge`, `boosting`, `interactBuf`), `carry.ts` (mods, holders), `flight.ts` (aim, flight, landing), `parcels.ts` (temperature, interactions, scoring), `world.ts` (throw/catch/join/boost/void/events).
3. Net: protocol v2, interpolation, host snapshot, guest view + predictor mods.
4. Render/UI: parcel meshes per type, sofa between two couriers, water, beacons per parcel, charge + thermometer + new prompts, camera far while duo-carrying.
5. Tests: Vitest for throw/catch, flight, void, sofa tether and delivery, boost jump, temperature scoring, snapshot encoding, and a two-guest net test (relay soup, carry sofa over loopback at 150 ms); Playwright two-page scenario (relay soup across the canal, carry sofa, both delivered).
6. Docs: README controls, CHANGELOG, CREDITS unchanged (no assets).

## Risks

- Prediction while carrying uses stale partner data: soft corrections likely, hard ones possible under heavy latency.
- Throw/catch timing at 150 ms: Interact-to-catch is confirmed by the host; the 0.25 s press buffer and ~2 m radius are there to absorb this. Needs a human check.
- Feel (throw range, sofa speed, boost height) is all first-guess tuning in constants.
- Real network, controllers and sound are unverified here, as in M3.
