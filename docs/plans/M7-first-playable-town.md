# M7 — First playable town: plan

**Done when** (DESIGN.md): 4 friends play three 15-minute days online without a crash, and a solo player can finish a day.

Scope: two districts, 10 NPCs, 15 parcels, solo pet companion, audio. Art: the **Lantern Diorama** style becomes the default.

## Decisions
1. **Assets:** our own Blender-generated kit (tools/blender) instead of Quaternius kits, since the art pass already produced a matching set. CREDITS stays in-house.
2. **Two districts:** Harbour (the existing town south of the canal) and **Old Town** on the north bank, extended to a hill with terraces and stairs, a small square and its own houses. A second (west) bridge joins them; the east bridge stays.
3. **10 NPCs** with homes, generic reaction lines (so any parcel fits) and heart rewards: Aino, Bram, Mrs Pip, Halla (postmaster), Eino (fisher), Saga (florist), Ilmari (clockmaker), Kaisu (knitter, on the hill), Vesa (teacher), Noora (barista, only when the café is restored).
4. **15 parcels** using fragile, hot, cold, heavy, two-person, urgent (bonus before noon) and alive (wiggles out of your arms now and then and hops away). Secret parcels are left out: with NPCs standing still there is no gameplay in "nobody is watching" yet.
5. **Solo pet** (seal pup), solo days only: follows you, carries one extra small parcel (pick up a second parcel and the pet takes it), delivers it with you, and fetches parcels you throw that nobody catches.
6. **Springboards** around town (boost for solo, fun for all).
7. **Audio:** procedural Web Audio (no files): a gentle music loop that warms up at golden hour, waves and gulls, plus the existing blips. Volume in settings.
8. **Done-when check:** a loopback test runs 4 couriers (bots) through three full 15-minute days; a solo bot finishes a day delivering every parcel; Playwright runs 4 pages through short days and a solo day.

## Steps
1. Layout (Old Town, bridge, spots, homes, springboards). 2. Content JSON. 3. Sim: urgent, alive, pet, springboards. 4. Render: NPC looks, parcel meshes, pet, weather/event dressing, café. 5. Audio. 6. Tests + deploy.

## Risks
- Performance with the bigger town on integrated GPUs is unmeasured here.
- A full real 4-player session needs four people; the tests use bots over a simulated network.
