# M10 — Mobile browsers: plan

Added at the user's request; DESIGN.md previously had mobile out of scope. Plan written and implemented in the same session, not reviewed first.

**Done when:** on a phone in landscape, a player can start a day, walk with a thumb stick, jump, pick up, deliver, throw, pick Stamps and use every menu by touch, without the page scrolling or zooming; Playwright checks this in a touch-enabled phone viewport.

## Decisions
1. **Touch controls** (`src/input/touch.ts`): a floating stick on the left 45 % of the screen, buttons on the right (Jump, Interact, Throw, Drop, Sled, Dash; the ones above your rank are hidden), and a swipe on the right side turns the camera. Touch writes the same `InputFrame` as keyboard and gamepad.
2. **Detection:** `pointer: coarse` or touch points, or `?touch=1` to force it.
3. **UI:** draft cards and menu buttons work as taps; the layout reflows for small screens; the viewport blocks zoom and scrolling.
4. **Performance:** touch devices use the low-quality path (no post-processing) and a pixel ratio of at most 1.5.

## Risks
- Only checked in emulation (headless Chromium with touch events); not on real phones or Safari.
