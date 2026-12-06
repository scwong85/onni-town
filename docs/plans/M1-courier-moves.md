# M1 — Courier moves: plan

**Done when** (DESIGN.md): with a controller, the courier glides off a box tower on a test island at 60 fps.

Scope from DESIGN.md: KayKit chibi with toon shader and outline; walk, jump, umbrella glide; angled follow camera with 45° snap; keyboard and gamepad via `InputFrame`.

## Decisions to confirm

1. **`InputFrame.move` is world-space.** The input layer rotates the stick/WASD vector by the local camera yaw before building the frame. The host then needs no knowledge of any client's camera, which matters at M3 (each player has their own camera).
2. **Character model:** try the KayKit Adventurers pack (CC0) from its GitHub repo. If it can't be fetched or the rig is awkward, fall back to the M0 capsule with a placeholder umbrella so the movement work is not blocked. Model swap is isolated to `render/`.
3. **Outlines:** use Three.js `OutlineEffect` now (the doc's "quick start"). Inverted-hull outlines in Blender come with the custom assets later.
4. **All verbs unlocked.** Rank gating (glide at rank 2) is M6; M1 has no ranks.
5. **Playwright smoke test starts here** (deferred from M0), using a mocked Gamepad.

## Steps

1. **Input types in the sim** (`src/sim/input.ts`, no DOM): `InputFrame { tick, moveX, moveZ, buttons }`, button bit constants (JUMP, INTERACT, THROW, DROP, SLED, MAP, PING, MENU), helpers `emptyInput()`, `isDown()`. M1 uses only JUMP; the rest are defined now so the bitmask is stable for networking.
2. **Input layer** (`src/input/`): `keyboard.ts` (WASD, Space, F, G, Shift, Q/E), `gamepad.ts` (standard mapping, polled every frame, 0.15 radial deadzone), `index.ts` merges them into one `InputFrame` per sim tick and tracks the last-used device (for prompt glyphs later). Camera yaw steps (Q/E, right stick) are returned separately: they are camera state, not sim input.
3. **Level data** (`src/data/testIsland.json`): ground and a box tower as boxes `{pos, size}`. A shared loader feeds both the Rapier colliders in `sim/physics.ts` and the render meshes, so they cannot drift apart.
4. **Player movement** (`src/sim/players.ts`): movement state machine `grounded | airborne | gliding`, driven by a Rapier kinematic character controller (`computeColliderMovement`, autostep for small ledges, snap-to-ground, slope limit).
   - Walk: acceleration/deceleration toward target velocity, facing follows movement.
   - Jump: fixed impulse, coyote time (~0.1 s), jump buffer (~0.1 s).
   - Glide: hold JUMP while airborne and falling. Fall speed capped (~-2 m/s), forward speed maintained and steerable, stamina-free. Releasing JUMP ends it.
   - All tunables live in one `MOVEMENT` constants object, so the Tailwind-style Stamp multipliers (M5) have one place to hook in.
5. **World integration** (`sim/world.ts`): `update(world, inputs, dt)` now applies inputs per player id; `WorldState.players[]` holds position, velocity, facing, movement state. Capsule test body from M0 is replaced by the player.
6. **Follow camera** (`src/render/camera.ts`): pitch 45°, distance 10 m (14 m while gliding), critically damped spring (~0.15 s) for position and for distance. Yaw snaps in 45° steps with a short eased rotation. Occluder fading is out of scope (no walls yet).
7. **Toon rendering** (`src/render/toon.ts`): `MeshToonMaterial` with a 4-step `gradientMap` built from a `DataTexture`, `OutlineEffect` pass, one palette, one outline width. Day/sky lighting stays the single hemisphere + directional pair from M0.
8. **Character + animation** (`src/render/character.ts`, `animator.ts`): load the glb with GLTFLoader, swap materials to toon at load, `AnimationMixer` driven from sim movement state (idle, run, jump, fall, glide). Interpolates position between sim ticks as in M0.
9. **Tests**:
   - Vitest, `players.test.ts`: walks at the expected speed; jump height within tolerance; coyote and buffered jumps; glide caps fall speed and ends on release; cannot glide while grounded; same inputs give identical state (repeatability).
   - Vitest, `input.test.ts`: deadzone, WASD diagonal normalisation, camera-yaw rotation of the move vector, bitmask encode/decode.
   - Playwright smoke (`tests/e2e/`): load the built site, inject a fake gamepad via `navigator.getGamepads`, walk the courier off the tower and assert via an exposed debug hook (`window.__onni` in dev/test builds only) that the state reaches `gliding` and the fall speed stays capped.
10. **Housekeeping**: add CREDITS entries for KayKit (CC0), update CHANGELOG, extend CI with the Playwright job, update README controls.

## Risks

- **"60 fps" can't be measured faithfully here.** Headless Chromium uses software GL. I will report frame-time from the sim/render loop as a rough number, and ask you to check on a real controller and a real GPU, which is what the "done when" actually requires.
- **Real controller untested by me.** The gamepad path is verified with a mocked Gamepad only; button mappings differ across browsers/devices, so a real pad check is yours.
- **Character controller feel.** Tuning constants are guesses; expect one round of adjustment after you try it.
- **KayKit rig and licensing.** Need to confirm the pack's licence file and animation names at download time; fallback is described above.
- **Draw calls and bundle size.** Adding GLTFLoader, the outline effect and a model grows the bundle; I will check against the 15 MB load and 150 draw call budgets.

## Verification before calling it done

- `npm run typecheck`, `npm test` and the Playwright smoke pass locally and in CI.
- Headless screenshots of: standing, mid-jump, and mid-glide off the tower (camera pulled back to 14 m).
- Deploy to Pages succeeds; you confirm with a real gamepad that the glide off the tower feels right at 60 fps.

## Out of scope

Parcels, delivery, NPCs, sled/dash, wall kick, occluder fade, HUD and prompt glyph UI, networking and prediction, sky/time of day.
