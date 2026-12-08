# M15 — Regions loaded as you go, and Fog Point: plan

From the agreed roadmap (`roadmap-enrichment.md`, "M15 — Bigger world, loaded as you go"). Two halves: the engine that streams regions in and out, and the first region, **Fog Point**, the fishing village from Ragnar's letters.

## 1. The world in regions

- A **region** is a part of the world with its own files and an offset in world space:
  - `src/data/regions/<id>.json`: level boxes, colliders, props, scatter, townsfolk homes and hand-off spots, parcel spots, haunts and routed walks. Same shapes as `town.json` and `testIsland.json`, all in world coordinates.
  - `src/assets/models/<id>.glb`: the region's own kit (buildings and props that the town doesn't have), from `tools/blender/`.
  - An entry in `src/data/regions.json`: id, name, bounds (an x/z rectangle), the route that opens it, the rank, and its fast-travel stop.
- **The town stays one region.** Its files stay where they are (`town.json`, `town.glb`), so the first download stays the same size.
- **`sim/level.ts`** builds the level from the town plus every region that is **open today**. Colliders are small JSON boxes, so host and guests build the same physics without any meshes, and play never waits for a model to load. `districtAt` and `BOUNDS` grow to cover the regions; `regionAt(x, z)` says which region a point is in.
- **Region JSON is bundled with the code** (about 50–100 KB each, like `town.json`). Only the region's meshes are streamed. This keeps the sim synchronous and deterministic, and a guest needs no network fetch to agree with the host.

## 2. Streaming the meshes (render only)

- A `RegionStreamer` in `src/render/regions.ts` checks, every half second, how far the local courier (or the free camera) is from each open region's bounds:
  - nearer than **150 m**: load it;
  - farther than **250 m**: unload it (the gap stops it flickering at the edge).
- **Loading** fetches the region's `.glb` (a dynamic `?url` import, so Vite gives it its own file), then builds it **one 32 m tile per frame**, like the town's chunked static meshes. No single frame does all the work, so there's no hitch over 100 ms.
- **Unloading** removes the region's meshes and disposes their geometry, materials and textures. Shared kit materials stay.
- **Until a region is loaded**, a cheap silhouette stands in: a few dozen merged, flat-coloured boxes made from its collider data (rooftops, the lighthouse, the pier), drawn in one draw call. The coast never looks empty from afar.
- **Townsfolk, passers-by, parcels and pets in a region** keep their sim state everywhere. The renderer only draws them while their region is loaded or within 60 m.
- **Mobile** uses 110 m / 180 m.
- `__onni.regions()` in E2E reports each region's state (`silhouette`, `loading`, `loaded`) and `renderer.info.memory`, for the tests.

## 3. Opening a region: routes

- The restoration board gets a **Routes** column. A route is a project like the café, but bigger. To restore it you need:
  - the team rank;
  - enough Warmth;
  - the story step that leads there.

  It goes in `town.restored` like any project, so **no save change** is needed.
- **The coast road** opens Fog Point:
  - rank 3, 80 Warmth;
  - after Hilda's four-step story is finished; until then the board says "Hilda knows the way".
- **Until it is restored**, the road ends at a washed-out stretch with a sign ("The coast road to Fog Point: restore it at the post office"), and walls keep couriers out, like a closed district.
- **In co-op** a region is open when the host's save has its route, as with other restorations. Guests learn it from the day plan's `restored` list they already get, so **no protocol change** is needed.

## 4. Fog Point

**Where:** north-west of Old Town, up the coast. The coast road leaves Old Town's west lane, runs along the shore for about 120 m (cliffs on one side, sea on the other, a few lamp posts and a ruined way-station), and arrives at the village. The village is about 110 × 90 m, centred about 270 m from the post office, so it is unloaded while you're in town and loads on the road.

**What is there:**
- A harbour with a stone breakwater.
- The smokehouse, net lofts on stilts and a fish market.
- A chapel on the rocks and a few cottages.
- **Fog Point light**, dark since Ragnar's day, on a rocky point reached by a causeway that floods at high tide.
- The **post bus** stop.
- Fog, more often than in town: the day's weather rolls in from the sea here first.

**Townsfolk (6),** with routines, conversations and quests:
| Who | Does | Note |
|---|---|---|
| Saga | runs the smokehouse | warm, loud, sends a lot of mail |
| Edvin | mends nets in the loft | Saga's brother, quiet |
| Maja | fish-market seller | hears every rumour |
| Ilmari | the old light-keeper | Aarne's (the Lighthouse cliffs) cousin; knew Ragnar |
| Tilda | Ilmari's granddaughter | wants to see town; sends letters there |
| Father Leo | keeps the chapel | holds a sealed parcel of Ragnar's |

**Parcels (6 new):** smoked fish (warm), a net bundle (heavy), a crate of herring (two-person), a jar of cloudberry jam (fragile), a tide table, a bottle of lamp oil.
- **Cross-region mail:** once Fog Point is open, some town mail goes to the village and some village mail goes to town. These parcels have longer due times (by distance) and pay a little more.

**Shop:** the **chandlery** on the harbour sells:
- gear: an oilskin coat (the fog doesn't slow you), a tide watch (shows the causeway's flooding times);
- cosmetics: a sou'wester and a cable-knit jumper.

**Restoration in the region: Fog Point light** (rank 4, 60 Warmth). The fog lifts sooner across the whole map, and Ilmari moves back into the light.

**Story, chapter 2** (continues Hilda's chain), four steps, ending in a letter:
1. Ilmari has Ragnar's marks on an old chart: find the three mail-route marks Ragnar carved around the village (a gather quest on the rocks, the breakwater and the causeway).
2. Father Leo will give Ragnar's sealed parcel only to the town's postmaster, so carry it to Hilda in town (a cross-region favour).
3. Hilda opens it: a lamp-oil recipe. Bring Ilmari the oil from the town's lighthouse keeper (a favour back).
4. Ilmari's letter: Ragnar crossed to **the Skerries** from here, the winter the ice was good. This sets up the next region.

**Fast travel:** a **post bus** runs between the stop by the post office and the stop at Fog Point.
- Interact at a stop: a 2-second fade, and you're at the other stop, carrying whatever you held (a two-person parcel needs both carriers at the stop).
- It's free, but it takes 20 seconds of day time, so walking the road is often as quick.
- A sim action (`travel`), deterministic and the same for guests.

## 5. Tools

- `tools/layout.py` learns regions: it writes `src/data/regions/fogpoint.json` and checks it like the town: every spot and home on the ground and clear, walks routed around everything solid, routes between regions along the road.
- `tools/blender/fogpoint.py` builds `fogpoint.glb`: smokehouse, net loft, fish market, chapel, light, breakwater pieces, boats and nets. The cottages reuse the town's houses with new colours.
- Target: `fogpoint.glb` under 1 MB.

## 6. Tests and Done when

**Vitest (`m15-regions.test.ts`):**
- Region data is consistent: homes, spots and walks clear and on the ground; bounds hold every box.
- The road is walled until restored and walkable after.
- Rank, Warmth and story gate the route.
- Fog Point folk and parcels only appear once it's open.
- Cross-region parcels are planned with longer due times.
- `travel` works and carries the held parcel.
- A bot delivers a town parcel in Fog Point.
- Host and guest build identical colliders (a hash of the physics boxes), online too.
- Story chapter 2 runs start to end.

**Playwright:**
- A courier walks the coast road from Old Town into Fog Point and back. Checks:
  - the region state goes silhouette → loading → loaded → silhouette;
  - geometry and texture counts drop after the unload;
  - frame times are logged, and no frame takes over 100 ms (the software renderer is slow overall, so the check is against its own median, plus a hard cap).
- The post bus there and back.
- A screenshot of the village.

**Done when (from the roadmap):**
- A courier walks from the town into the fishing village and back with the frame rate steady and no hitch over 100 ms.
- Memory drops when the village unloads.
- Host and guest agree on its colliders.
- A parcel crosses regions.

## Not in M15
- The Skerries and the pass (later regions, one per milestone or as part of M16+).
- Streaming the town itself.
- Region-specific weather systems beyond more fog at Fog Point.
- Ferry crossings (the post bus is the only fast travel for now).

## Questions for review
1. **Where Fog Point opens:** rank 3 + 80 Warmth + Hilda's story finished (recommended), or rank alone?
2. **Fast travel:** a free post bus that costs 20 s of day time (recommended), or no fast travel in M15 (walk only)?
3. **Size:** the six townsfolk, six parcels, shop, restoration and a 4-step story chapter (recommended), or a smaller village first (3 townsfolk, no shop) to land the engine sooner?

## As built
Agreed at review: the coast road needs rank 3, 80 Warmth and the end of Hilda's story; a free post bus that costs 20 s of day time; the full village.

**Engine**
- Every region's data is bundled (`src/data/regions/fogpoint.json`, split off by `tools/layout.py` at `z < FOG_Z = -112`). The sim always has its ground and colliders (tagged `region`), so physics, guests and bots never wait for a download. Only the meshes stream.
- `RegionStreamer` (`src/render/regions.ts`) measures from the region's heart, the village's ground slab, not its whole bounds: those include the coast road, which starts at the town's edge, so measuring from them would load the village at spawn. Load at 150 m, unload at 250 m (110 / 180 m on touch devices), checked every 0.5 s. `fogpoint.glb` (225 KB) is a dynamic `?url` import in its own file. The village builds one 32 m tile per frame, then boats, the bus stop, the light, scatter and chimney smoke. Unloading disposes every geometry and material the region made, its outline materials (`Kit.releaseOutline`) and the kit models. The silhouette is the region's slabs and its building-sized colliders, merged into one vertex-coloured mesh.
- The town renderer leaves out region boxes, and its horizon hills keep clear of the road and the village.
- Fog Point is a district (`requires: 'coast_road'`, rank 3). The closed-district wall, gate sign, rope line, "not open yet" for townsfolk and parcels, and the shop rule all work as before. Day plans on days the road is closed are byte-identical to before M15: Fog Point's spots are dropped before the shuffle. Checked for seeds 1–60 × 1/2/4 couriers × rank 1/3/5.
- Post bus: a `travel` interaction at either stop (bus stops are drawn in code, `makeBusStop`). The courier is locked for `BUS_SECONDS = 20` (snapshot flag, protocol v11), then set down at the other stop with whatever they hold and their pets. The view veils over while you ride. A toast greets you at the other end.
- Far mail: parcels whose start and recipient are in different regions are marked `far`. They pay ×1.5 (its own `tipParts.far`, shown on the results as "far mail"), and stream parcels get 120 s more when due.
- Fog: Fog Point thickens the fog on top of the day's weather (×0.6, or ×0.8 with the light restored), easing in as you arrive.
- Map: in Fog Point (or on the road) the map shows the village and the road.

**Content**
- Six villagers. The names changed from the plan: Greta (smokehouse), Edvin (nets, her brother), Maja (fish market), Leo (the pastor), Torsti (the old light-keeper, Aarne's cousin), Tilda (his granddaughter). Each has routines, conversations and pair chats.
- Six parcels (smoked herring, net bundle, herring crate (two-person), cloudberry jam, tide table, lamp oil once the light is restored) and three quest parcels, each with its own model.
- The chandlery on the harbour: oilskins (less drift), sea boots (heavy parcels go a little quicker) and three wearables (sou'wester, cable-knit, net satchel).
- Restorations: the coast road (a route, listed under "Routes" on the board) and Fog Point light (rank 4, 60 Warmth, after the road). The light burns at night with a beam, thins the fog and gives Torsti two stops there.
- Torsti's story (chapter 2, after `hilda_4`): Ragnar's three marks, Leo's sealed parcel to Hilda, the lamp oil from Halla to Torsti, the letter under the lens (`ragnar_4`). Plus two odd jobs (Maja's shells, Tilda's paints).

**Deviations from the plan**
- The causeway doesn't flood, and there is no tide watch: the chandlery sells sea boots instead.
- Aarne's lamp oil comes by way of Halla at the post office. Aarne lives on the rank-4 cliffs, and the chain must be possible from rank 3.
- Region homes and spots stay in `testIsland.json` with the town's. The region file has its ground, props, colliders, smoke and scatter.
- A two-person parcel rides the bus only on the solo cart. Two carriers can't board together yet.
- No fade in the sim: the 20 s ride is the wait, and the render veils it.

**Tests**
- Vitest: `m15-regions.test.ts` (13 tests). Region data inside its bounds and tagged; villagers and their mail gated by the road; `projectLock` for the road and the light; the wall at the gate stops a courier; far mail across regions with more time; a bot delivers a town parcel in Fog Point and gets the far tip; the bus locks you, carries your parcel and pets, and doesn't run while the road is closed; host and guest hash identical colliders online; Torsti's chain is well formed, and his first quest is taken and done.
- Playwright: walk the coast road in hops into the village; the state goes silhouette → loaded; frame times are logged (median 33 ms, worst 83–100 ms on the software renderer, checked against its median plus 100 ms); geometry count up as it loads, then down across the unload line, with the region holding nothing after; the bus home, with the prompt, the veil and the town stop; a screenshot.
- Not verified by me: frame times on a real GPU and a phone, and how the 20 s ride feels against walking the road (about 40 s).
