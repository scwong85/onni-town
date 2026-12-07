# Play-test fixes after M13: plan

From the play-test up to M13. Each item says what was found in the code and what will change.

## 1. Items that don't match their model
**Found:** the Birthday cake and all 11 M14 quest items have no model of their own. They fall back to the pink gift box.
**Fix:**
- Build a model for each: a cake, a glasses case, a tackle box, a box of cogs, honey jars, a chisel, a book, a ledger, a logbook and a letter.
- Add a test that fails when any parcel type falls back to the gift box.
- Add a dev page (`?gallery=1`) that shows every parcel next to its name, so mismatches are easy to spot.

## 2. Sender and recipient are the same person
**Found:** two causes.
- `parcels.json` makes the cake both from and for Aino.
- When a sender's counter is full, stream mail moves to the post office counter, even when it is addressed to Halla at the post office.

**Fix:**
- The cake goes to someone else.
- When the post office would be both sender and recipient, the parcel waits instead.
- A plan test checks every parcel of many seeded days: the sender is never the recipient.

## 3. The cart prompt hides who to deliver to
**Found:** while pushing the cart, or carrying a two-person parcel, the prompt shows only the carrying hint.
**Fix:** these prompts keep the "for <b>Name</b>, title (where they are)" line, the due time and the riddle. The carrying hint moves below them in small text.

## 4. Townsfolk mostly stand still
**Found:** at each stop, "doing" is only label text. They stand still for most of the day.
**Fix (render only, the sim is unchanged):**
- Activity poses with a small prop, chosen by keywords in "doing":
  - sweeping: a broom;
  - fishing: a rod;
  - knitting, reading or writing: a book or needles;
  - chatting: gestures and turning toward their partner;
  - eating or coffee: a cup;
  - watering or tending: a can;
  - other activities: looking around and shifting weight.
- At a stop they wander a little (within about 1.5 m, idle steps). Their sim position stays put, so talking and deliveries still work.
- More stops for the quiet routines (Halla, Kaisu, Vesa, Noora, Liisa, Pekka, Lumi, Veikko, Marit), so each takes about 5–6 walks a day. Halla stays at the post office most of the day, because she hands out the mail.

## 5. Controller for every button
**Fix:** a pad navigation layer for menus.
- When a panel is open (shop, wardrobe, settings, quest log, morning and evening screens, dialogue replies), the D-pad or left stick moves a highlighted focus between its buttons. A clicks the highlighted button and B closes the panel.
- Spare buttons get the shortcuts that are keyboard-only today:
  - **Start**: settings and options (Esc today);
  - **Back/Select**: quest log (Tab);
  - **LB + right stick up/down**: zoom (mouse wheel);
  - **R3**: free camera (V);
  - **L3**: see-through (T).
- The help line and the settings panel list the pad buttons.
- A Playwright test buys an item and opens and closes the quest log with the mock gamepad only.

## 6. Getting into Old Town
**Found:**
- The only bridges are at the far east and west ends (x = ±42), behind the rank 2 gates.
- The town's main avenue (x = 0) ends at the canal.
- Bram's plank and Eino's jetty are the "small bridges". They are heart shortcuts, and the duck paths ignore them.
- Past the far bank, Old Town's square is reached only through a narrow gap between the row houses, and Mrs Pip's house blocks the avenue's line.

**Fix:**
- **Grand Bridge:** a wide stone bridge (8 m) on the main avenue (x = 0), with lamps and railings. It has a rank 2 gate whose sign shows the unlock rule, like the other gates.
- **Old Town Way:** a straight 8 m avenue from the bridge to the clock-tower square. Mrs Pip's house (with her hand-off slots and routines) and the row house in the way move one plot aside, and the far-bank row gets a proper opening with an arch.
- The side bridges stay. Bram's plank and Eino's jetty stay as heart shortcuts.
- `layout.py` reroutes walks and passers-by.
- Ducks steer around every bridge, plank and jetty (their paths are checked against those boxes in `layout.py`, as walks are).
- I'll check that the Old Town wall still holds at the planks for couriers below rank 2.

## 7. Old Town is laggy
**Found (profiling):**
- The whole static town is merged into one mesh per material, so nothing is culled. About 410k triangles (plus the outline hulls and the shadow pass) are drawn every frame, wherever you stand.
- Old Town adds the most draw calls (283, against 160 at the harbour), because many townsfolk stand there at once, each with outline and face meshes.

**Fix:**
- **Chunked static town:** merge per material and per 32 m tile, so frustum culling drops what is off-screen.
- **Shadows:** only meshes near the player cast them (the shadow box is already 34 m around the player).
- **Townsfolk detail levels:**
  - beyond about 45 m: no outline or face detail;
  - beyond about 90 m: hidden, except a recipient with their tag.
- Measure draw calls and triangles before and after at the harbour, the square and the Hill, using a dev hook (`__onni.renderInfo()`). Target: at least 40 % fewer triangles in Old Town.

## 8. Where is the pet shop?
**Found:** it is on the far-bank row of Old Town, at (-24, -52), so it only opens at rank 2, and nothing in the harbour points to it.
**Fix:**
- It moves onto Old Town Way, just past the Grand Bridge, with a big sign.
- The map (M) shows every shop's icon, with "opens at rank 2" while Old Town is closed.
- The Grand Bridge gate sign lists what is inside: "Old Town: the pet shop, the café, the clock square".

## Tests and deploy
- **Vitest:** the plan checks (sender, models), the post office fallback, and the shop positions.
- **Playwright:** the pad-only shop and quest log; walking over the Grand Bridge into the square at rank 2; the cart prompt naming the recipient.
- **Then:** CHANGELOG, then a PR and merge (on your go-ahead).

## Not in this round
- M15 (streamed regions) stays next. The chunking above is a first step toward it.

## As built
1. **Models:** `src/render/parcels.ts` holds one builder per parcel type, the twelve missing ones included. A test fails if a parcel type has no model. `?gallery=1` (dev and e2e builds) lines every parcel up near the spawn with its name.
2. **Sender = recipient:** the dawn plan already skipped the sender (the cake was never actually sent to Aino by Aino). The real cause was mail arriving through the day: when the sender's counter was full it fell back to the post office, even for mail addressed to Halla. Now the fallback never picks the recipient (another townsperson's counter, or a retry in 5 s). Tests cover 120 seeded plans and two whole days of arriving mail.
3. **Cart prompt:** every carrying prompt starts with "for Name, title (where)" and the due time. The how-to line goes underneath: "On your cart: no jumping · G to unload", "Waiting for a partner…", "Walk the same way together…".
4. **Townsfolk activities** (`src/render/activity.ts`, render only):
   - What they do comes from keywords in the stop's "doing": sweep (broom), fish (rod), knit (needles), read/write/sort (book), chat (gestures, facing their partner), eat/coffee (cup), water/tend (can), chop (axe), look out (binoculars), paint (brush), doze, work (hands busy). Anything else is idle: looking around, shifting weight.
   - At their stop they potter a little, forward only (up to 1.1 m), then walk back.
   - New stops for Halla, Kaisu, Vesa, Noora, Liisa, Pekka, Lumi, Veikko and Marit, and two new haunts on the Grand Bridge. There are 62 routed walks now (from 52).
5. **Controller** (`src/ui/padnav.ts`):
   - In any open panel, the D-pad or left stick moves a highlighted focus, A clicks and B closes. Sliders step left and right.
   - Shortcuts: **Start** settings; **Back** map; **D-pad ▼** quest log (with no panel open); **R3** free camera; **L3** see-through; **LB + right stick** zoom.
   - The game ignores the pad while a panel has it.
   - New: a town map (**M** or Back) shows the shops, closed districts with their rank, quest marks, where your parcel goes and everyone's position.
6. **Old Town:**
   - The Grand Bridge (8 m, stone, lamps, railings) is on the west avenue (x -9.25), not x 0. That avenue already ran from the post office, and a bridge at x 0 would have landed on Mrs Pip's house.
   - Old Town Way runs straight from the bridge to the clock square. Two row houses on each bank moved aside, and Bram, Juho and Hilda's homes moved with them.
   - The bridge has a rank 2 gate whose barrier spans its width. Its sign says what is inside. Every gate now lists what is inside.
   - Bram's plank moved to x -34. Ducks keep 1 m clear of every bridge, plank and jetty (computed in `layout.py`, asserted in a test).
   - Tested: at rank 1 the Grand Bridge gate and the planks still hold; at rank 2 a 12 s walk north from the harbour reaches the clock square.
7. **Performance:**
   - Static town: one mesh per material per 32 m tile. Flower beds have no outline hull (52k triangles for lines too small to see).
   - Townsfolk and passers-by are baked into one vertex-coloured mesh and one outline per moving part. That is about 16 draw calls each instead of about 85, and the colours follow art-style changes.
   - Detail levels: full detail within 18 m; beyond that, no outline, face or shadow; hidden beyond 90 m (75 m for passers-by), except someone you carry a parcel for.
   - Not done: limiting shadow casters to near the player. The tiles and detail levels covered the target.
   - Measured with `__onni.renderInfo()` in a software-GL browser (draw calls / triangles, main → now). Old Town numbers move with where the townsfolk are.

     | Spot | main | now |
     |---|---|---|
     | Clock square (0, -82) | 328 / 429k | ~217 / 170k (−60 % triangles) |
     | Old Town east (30, -90) | — | ~185 / 154k |
     | Harbour (0, 10) | 160 / 414k | ~357 / 242k |

     The harbour has more draw calls than before only because more townsfolk now stand there (Grand Bridge, new stops).
