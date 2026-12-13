# R0 · Data-driven region registry

Status: built (approved with both recommendations: walls and gates stay put; district ids are strings).

Build order item 11 (`docs/research/gameplay-enrichment.md` §7, Part 4). A refactor: **no gameplay change**. After it,
adding a region (R2 The Skerries, R3 Fell Valley) means adding JSON, not editing `if` chains in five files.

## Today

Where things are decided by hard-coded lines:

| Place | What | Hard-coded |
|---|---|---|
| `sim/level.ts` `districtAt` | district of a point | `z < -112` fogpoint, `x > 50` hill, `x < -50` cliffs, `z > 50` island, `z < -22.4` oldtown, else harbour |
| `sim/level.ts` `regionAt` | streamed region of a point | `z < FOG_Z ? 'fogpoint' : null` |
| `sim/level.ts` `regions` | region data list | `[fogpoint]` (one import) |
| `ui/map.ts` `AREAS` | map shading per district | a copy of the rules as rectangles |
| `render/decor.ts` | splits scatter into town / coast | its own `FOG_Z = -110` (differs from the sim's -112) |
| `main.ts` `situationOf` | Fog Point music | `regionAt(...) === 'fogpoint'` |
| `tools/layout.py`, `tools/decor.py` | layout split, district mirror | their own `FOG_Z` and `district_at` |

## Design

### 1. `src/data/regions.json`: the registry

```json
{
  "districts": [
    { "id": "fogpoint", "region": "fogpoint", "area": [null, null, null, -112] },
    { "id": "hill",     "area": [50, null, null, null] },
    { "id": "cliffs",   "area": [null, null, -50, null] },
    { "id": "island",   "area": [null, 50, null, null] },
    { "id": "oldtown",  "area": [null, null, null, -22.4] },
    { "id": "harbour",  "area": [null, null, null, null] }
  ],
  "regions": [
    { "id": "fogpoint", "music": "fogpoint" }
  ]
}
```

- `area` is `[minX, minZ, maxX, maxZ]`, strict bounds, `null` = open on that side. **First match wins**, in list
  order, exactly as today's chain; the last entry is the catch-all. Points on a boundary line fall where they do now.
- A district with `region` lies in that streamed region; `regionAt(x, z)` is the region of `districtAt(x, z)`, or `null`.
- A region's geometry stays in `src/data/regions/<id>.json` (written by `tools/layout.py`). `level.ts` loads them with
  `import.meta.glob('../data/regions/*.json', { eager: true })` (works in Vite and Vitest, no DOM; `sim/env.d.ts`
  types it for the sim's own tsconfig), and `checkRegistry` throws at load if a registry region has no file or a file
  has no registry entry.
- `music` names the music situation for being inside the region (today only Fog Point has one).

### 2. `sim/level.ts`

- `districtAt`, `regionAt`, `regions` read the registry. Same signatures and results.
- `DistrictId` becomes `string`. A load-time check makes sure every district in `testIsland.json`'s `districts` (walls,
  gates, ranks) has a registry entry and vice versa, so a typo fails at start, not in play.
- New `districtMapArea(id)` and `districtRegion(id)` (for the map). *As built:* the map's rectangles cannot be derived
  from first-match rules (they use the map's own extents, x to 100 and z to 102, and stop at z -112), so each district
  carries its `map` rectangle in `regions.json` instead.
- New `regionMusic(x, z)`: the music situation of the region there, or `null`.
- `FOG_Z` goes away (its uses move to the registry).

### 3. Callers

- `ui/map.ts`: `AREAS` comes from `districtMapArea`, and which view (town or Fog Point) shades a district comes from
  `districtRegion`. A test checks the rectangles match the old `AREAS`. The map's two views (`VIEWS`) stay in the UI.
- `render/decor.ts`: splits by `regionAt` instead of its own `FOG_Z = -110`. The 2 m band between -110 and -112
  holds no scatter today (checked by a test on `decor.json`), so nothing moves.
- `main.ts`: `regionMusic(me.pos.x, me.pos.z) ?? (the other rules)` instead of the `'fogpoint'` literal.
- `tools/layout.py`, `tools/decor.py`: read `regions.json` for the split line and `district_at`. Re-running
  `layout.py` must give byte-identical `town.json` and `regions/fogpoint.json`.

## Tests

- `tests/r0-regions.test.ts`:
  - **Equivalence:** a 0.5 m grid over `BOUNDS`, plus every boundary line ±0.01 m, gives the same `districtAt` and
    `regionAt` as the old formulas (copied into the test as the reference).
  - `districtMapArea` equals the old map `AREAS` for every district.
  - Load checks: a registry region with no file, or a district with no registry entry, throws.
  - No `decor.json` scatter lies between z -110 and -112.
- Existing suites unchanged: `m15-regions`, `m8-depth`, `m11-living`, `playtest3/6`, `m17-rounds`, `m19b-keepsakes`.
- e2e: the full smoke run (Fog Point streaming, the map, music situations) with no snapshot changes.
- `python3 tools/layout.py && git diff --exit-code src/data`.

## Not in R0

- No new region, district or music. No save or protocol change (district ids stay the same strings).
- District walls, gates, ranks and `requires` stay in `testIsland.json`; only the area rules move. (Folding them into
  the registry could come with R2, when a second region needs its own gates.)
- `BOUNDS` stays a constant; R2 widens it when the Skerries need room.

## Questions

1. **Walls and gates:** keep them in `testIsland.json` for now (as planned), or move them into `regions.json` in R0 so a
   district is described in one place? I recommend waiting for R2: moving them now is churn with nothing to test it.
2. **`DistrictId` as `string`:** fine, with the load-time check? The alternative keeps the TypeScript union, but then
   every new region needs a code edit, which is what R0 is meant to remove.
