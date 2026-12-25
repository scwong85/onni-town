# M27: Home and pets in free play, pet polish, clearer Send verbs

Status: **built** (see `CHANGELOG.md`); agreed with the designer on 2026-12-18 after play test 1 of the evening prototype (see
`R-evening-loop-research.md` §10). Built in the order below, one commit per step.

## Decisions

| Question | Decision |
|---|---|
| Where does the evening loop live? | **Free play only.** Rounds keep their pace (Warmth target, shop); the evening (cooking, pets, finds, gifts) suits free play's slower days, the town's stories and collectibles. |
| How do round players decorate? | The house is **one shared house** in the save. A **Home button on the title screen** opens it at any time outside a day: craft and place furniture (no evening points needed there). A finished round sends a few **souvenir materials** home (more for a win), shown on the results screen. |
| Pet bond | **Long and never reset.** 10 levels, each a little dearer. Only the first care of each kind per day counts, plus a **daily wish** worth more. Levels unlock things you can see (tricks, looks, an Album line, sniffing toward finds), not just speed; the speed bonus stays small and caps early. |
| Is Home a place or a menu? (2026-12-19) | **A place.** The Home screen opens on a small 3D cottage room in the town's toon style. Crafted furniture stands in its spots as real models, the pets live there, and caring happens on the pet itself. The Workbench, Kitchen and Pets panels sit over the room's side, so the room stays in view. |
| Send verbs that hide behind a hold | A **tap** of Send opens the Dispatch board for a Dispatcher (a tap did nothing). The HUD line becomes a clickable chip on PC. Ronja's Route gets a first-time tip when it first applies, and a reminder that a Route can be replanned after each delivery. |

## Steps

1. **Pet movement.**
   - At heel: the heel spot lags the courier's turns (smoothed), a small dead zone stops chasing tiny moves, and the pet speeds up and slows down instead of stopping dead.
   - Out alone (errands, Dispatcher jobs, fetching): a coarse walkable grid built once from the level, an A* path per errand, smoothed waypoints. The bound (teleport) stays only as a last resort.
   - Tests: a pet following a turning courier never reverses its speed abruptly; a pet sent round a building arrives without bounding.
2. **Pet look.** Match the couriers: the same toon shading, outline and rim, rounder shapes, and eyes that blink. Check side by side in town.
3. **Send verbs.** Dispatcher tap opens the board; clickable board chip on PC; Route tips. Fix the stale code comment.
3b. **The 3D room.** (Added 2026-12-19.)
   - A cottage interior drawn in its own canvas behind the Home panels: plank floor, walls, a window with the time of day outside, a door, a shelf and a windowsill, warm light.
   - Every slot in `home.json` gets a place in the room (`at`, `facing`). Furniture is modelled in code (`render/homeroom.ts`, like the pets), and every piece has its own model.
   - Arranging: the free spots glow; click or tap one, or step through them with the controller, then pick a piece from the panel. Placed pieces stand on their spots.
   - The pets live in the room: they wander between spots, nap on the pet bed or rug, and look up when cared for. Feed, Brush and Play show on the pet in the room (hop, sway, spin and an emote).
   - Camera: a fixed cosy three-quarter view that you can turn a little (drag, the right stick); no walking character.
   - Tests: e2e opens Home, sees the room canvas, places a piece and finds its model in the room (a test hook), and checks the room on a phone.
4. **Home moves to free play.**
   - Round shop loses the Home chip; round days lose finds and gifts.
   - Free play: finds and gifts by day, Home each evening (between days), with evening points.
   - Title screen: Home button (craft and place only).
   - Round end: souvenir materials (2–3, +2 on a win).
   - Free play gets its own Snack pockets (save v22) so the Kitchen has a purpose there.
5. **The long bond.** 10 levels (save change: bond points stay, levels rescaled; a migration keeps earned progress), first-care-of-the-day rule, a daily wish (play, brush, a cooked treat or a found toy), unlocks per level, the pet greets you at the door with a free cuddle.
6. **Day feeds the evening.** *(done)* Pin a project (furniture or recipe): the HUD shows what it still needs and needed finds glow on the map. Known gift-givers: 2–3 recipients a day marked 🎁 on the map and in the morning card; a 2★ delivery to them always gives the gift.

## Not in this milestone

The other couriers' evening activities, the dusk-town stroll, housemates, walking round the room as a courier, co-op finds.
