# Research: more refined couriers

Status: research and mock-ups only. Nothing here changes the game. The mock-up models are made by
`tools/blender/mockups/courier_hd.py`, a standalone script; the game's `tools/blender/courier.py` and
`src/assets/models/courier.glb` are untouched.

**The short answer.** The couriers look simple today because of how they are built: spheres, cylinders and boxes,
faces made of flat decals, and the same body for all five. They do not look simple because of a low triangle count.
A model built with sculpted shapes (swept, tapered hair locks, a coat with a lathed outline and folds, mitten hands,
soled shoes) and a painted face texture looks much better **at the same triangle cost as today**. Spending 2x on top
of that buys smoother curves for close-ups. A hero model at about 140k triangles is only worth it for menus and
pre-rendered art.

![Today](img/courier-hd/lineup_current.png)
![Mock-up](img/courier-hd/lineup_hd.png)

---

## 1. What the couriers are today

**One body for everyone.** `tools/blender/courier.py` builds a single chibi doll from primitives (`lib.py`:
`sphere`, `cyl`, `cone`, `box`, `torus`). `src/render/character.ts` clones it for every courier and townsperson, then:

- recolours it by material name (`coat`, `coat_trim`, `scarf`, `hair`, `skin`, `leather`, ...);
- scales it per courier with `build` and `height` (Bruno is 1.32 x 1.1);
- adds hats, hair styles, face extras and props in code (`makeHat`, `makeHair`, `makeExtra`, `addProp`), all from
  Three.js primitives;
- builds the face in code (`face.ts`): flat `CircleGeometry` and `PlaneGeometry` decals placed on the head sphere.
  There is one face group per expression (neutral, happy, oops, effort, sleepy), and visibility is switched between
  them. A blink squashes the eye group on y.

**Rig.** There is no skeleton. The rig is a node hierarchy of rigid parts: `root`, `Head`, `ArmL`, `ArmR`, `FootL`,
`FootR`, `ScarfTail` and `Umbrella`. `animator.ts` moves those nodes procedurally: gait per courier, idles, Siri's
flip, glide.

**Shading.** `MeshToonMaterial` with the art style's gradient ramp (4–5 nearest-filtered steps; Lantern Diorama is
`[78, 122, 182, 240]`), hemisphere light plus one directional sun, PCF soft shadows on the high-quality path.
Colours pass through the style's tone grade (`Kit.tone`).

**Outline.** An inverted hull: a smooth-normal copy of each mesh (`Kit.hull`), pushed out along its normals in the
vertex shader and drawn back-faces-only in the outline colour (`Kit.outlineMaterial`).

**Batching.** Graphics PR 7 bakes each node's rigid pieces into one vertex-coloured mesh plus one hull
(`bake.ts`). That brings a courier down to about 15–18 meshes plus 8 hulls.

**Measured** with the game's own `Character` class (the viewer in `tools/blender/mockups/viewer/`, which counts
visible geometry only):

| Courier | Body triangles | Outline triangles | Body + outline | Meshes (body + hull) |
|---|---|---|---|---|
| Ronja | 6,108 | 4,248 | 10.4k | 15 + 8 |
| Kai | 6,506 | 2,936 | 9.4k | 15 + 8 |
| Wilma | 9,808 | 2,936 | 12.7k | 17 + 8 |
| Bruno | 7,958 | 2,936 | 10.9k | 18 + 8 |
| Siri | 6,198 | 2,644 | 8.8k | 15 + 8 |

**Budgets.** `DESIGN.md` (Blender pipeline, item 5) sets ≤ 150k triangles visible, ≤ 150 draw calls and textures
≤ 1024² for the whole frame, with 60 fps on a 2020 laptop with integrated graphics. `docs/plans/graphics-ux.md`
sets the mobile per-courier budget at **≤ 9k triangles including the hull, ≤ 18 draw calls after baking**, and
≤ 46k for four couriers and four pets. Four of the five couriers are already slightly over the 9k figure.

---

## 2. What makes them look simple (and what the mock-ups change)

| Area | Today | Mock-up |
|---|---|---|
| Head | A UV sphere | A quad sphere sculpted by a function: a soft jaw and small chin, fuller cheeks, a flatter face plane, a nose bump the toon ramp catches, small ears |
| Face | Flat decals: circle eyes, a box lash line, plane brows | One painted texture per courier (section 4): shaped eye whites, gradient irises with a rim and pupil, lash shadow, a thick upper lash with a flick, two highlights, blush with hatching, freckles |
| Hair | One big sphere with cones for a fringe, or `face.ts` primitive styles | 15–25 swept locks: ribbons that lie on the head, wide at the root and tapering to a point, plus a base shell pulled inside the head where the face shows. Braids are chains of twisted lobes; the ponytail is three locks |
| Body | A sphere on a cylinder | A lathed coat outline (neck, shoulders, chest, waist, flared hem) with folds rippling round the hem, a trim band that follows the folds, a placket, buttons, pocket flaps, a belt |
| Arms and hands | A cylinder and a ball | A tapered sleeve with a slight elbow bend, rounded shoulders, a cuff, a mitten hand that curls a little, and a separate thumb |
| Feet | A squashed sphere and a box | A shaped shoe (rounder, lower toe), a separate sole, laces; wellies, boots and runners per courier |
| Props | Boxes and tori | Curved peaks that follow the cap, cap panel seams, a strap that lies on the coat over the shoulder and down the back, goggles with lenses and a band, a plaited crook with a bell, folded glider wings, a sculpted beard |
| Each courier | The same doll in other colours | Own proportions (Siri a short jacket, Wilma a cardigan and skirt, Bruno broad), own silhouette pieces |

![Ronja](img/courier-hd/compare_ronja.png)
![Kai](img/courier-hd/compare_kai.png)
![Wilma](img/courier-hd/compare_wilma.png)
![Bruno](img/courier-hd/compare_bruno.png)
![Siri](img/courier-hd/compare_siri.png)

The mock-ups keep the game's **node contract** (`root`, `Head`, `ArmL`, `ArmR`, `FootL`, `FootR`, `ScarfTail`,
`Umbrella`, with the same positions) and its **material names**. So `animator.ts`, recolouring by name and baking
would all work on them unchanged.

### How the shapes are made (Blender, all in code)

`courier_hd.py` adds a few modelling helpers on top of `bmesh`:

- `quadsphere(level, fn)`: a subdivided cube pushed onto a sphere, then deformed by a Python function. All quads,
  so it subdivides cleanly. Used for the head, hair shell, headscarf, beard and pompom.
- `rbox(size, n)`: a rounded box made as a superellipsoid. It has smooth normals with no bevel artefacts, which suits
  toon ramps and the hull outline. Used for the satchel, shoes, soles, cap peaks and wing panels. An optional `bend`
  function curves it, for example a cap peak wrapped round the crown.
- `sweep(points, radius(t), flat, normal)`: a tube along a Catmull-Rom spline, with a tapering radius. `flat`
  squashes the profile into a ribbon whose thin side faces a given direction: hair locks lie on the head, straps lie
  on the coat. `square` gives a rounded-rectangle profile for belts and straps. `rmod` ripples the radius: knitted
  ribs on the scarf, folds at the elbow.
- `lathe(profile, wave)`: a surface of revolution with an optional ripple by angle. Used for the coat with hem folds,
  cap crowns, the beanie's ribbing, the skirt, wellies, the bell and goggle rims.
- A Subdivision Surface modifier per part, with levels set by the LOD preset. Parts are joined per (node, material)
  at the end, like `lib.join_by_material`.

This is still "box modelling in code", but each primitive is shaped (tapered, curved, rippled) instead of left as a
plain sphere or cylinder. Most of the improvement comes from that. A hand-sculpted model in Blender's sculpt mode,
retopologised, would go further, but it needs an artist and cannot be regenerated from a script.

---

## 3. Levels of detail: the cost is in the shapes, not the triangles

The same script writes three levels of detail through presets (`Q` in `courier_hd.py`: head grid, tube sides,
spline samples, lathe segments, subdivision levels):

![LODs](img/courier-hd/lods_ronja.png)

| Courier | lod2 (town) | lod1 (close-up) | lod0 (hero) |
|---|---|---|---|
| Ronja | 5,840 | 12,442 | 142,360 |
| Kai | 6,104 | 12,356 | 137,696 |
| Wilma | 6,822 | 14,638 | 172,700 |
| Bruno | 5,720 | 12,656 | 142,924 |
| Siri | 5,912 | 12,172 | 125,684 |

These are body triangles. Add about the same again for an inverted-hull outline. For comparison, today's couriers
are 6.1k–9.8k body triangles.

- **lod2 costs about what today's couriers cost** (5.7k–6.8k body triangles, about 11–13k with the hull) and already
  looks clearly better. At the game's camera distance it holds up well; the face texture and hat shapes carry the
  read:

  ![At the game camera](img/courier-hd/town_distance.png)

- **lod1** (about 12–15k, roughly 2x today) only shows a difference close up: rounder hair locks, smoother sleeves.
  It is worth it for the local player's own courier and for the results and hand-off moments.
- **lod0** (125–175k) is for the wardrobe turntable, portraits, posters and pre-rendered art. Hull outlines would
  double it to about 300k, so in a live menu it should use a post-process outline (section 6).

File sizes as `.glb` with AO colours and the face texture embedded: lod2 about 0.2 MB, lod1 about 0.4 MB, lod0 about
3.5 MB. Meshopt or Draco compression (both mentioned in `DESIGN.md`) would cut these by about 3–5x.

---

## 4. Faces: texture instead of geometry

![Face atlas](img/courier-hd/face_atlas_ronja.png)

`tools/blender/mockups/faces.py` paints a **2 x 2 atlas** per courier with Pillow: neutral, happy, oops and sleepy.
Each cell is the front of the head projected flat, in the same metre coordinates `face.ts` uses (eyes at y −0.07,
x ±0.175; mouth at y −0.215). The head mesh gets a planar UV projection, and the faces behind it use a plain `skin`
material, so the projection does not mirror onto the back of the head. Switching expression is one texture offset
(`map.offset`): no extra meshes, and no new draw calls.

![Expressions](img/courier-hd/expressions.png)

**Why texture.** A painted eye can have a shaped white, a gradient iris, an iris rim, lash shadow, a tapering lash
line and soft blush. Flat decal geometry cannot do that without many layered meshes, each with z-fighting risk and
draw calls. Today's courier face is 5 expressions x (eyes + rest) of decal meshes.

**Costs and limits.**
- Texture memory: a 1024² RGBA atlas is 4 MB on the GPU (about 5.3 MB with mipmaps). Four couriers come to about
  21 MB, which is too much for phones. A **512² atlas** (256 px per expression) is enough at play distance (1.3 MB
  each). Keep 1024² for menus only. KTX2/Basis compression cuts GPU memory by about 4–8x and is supported by
  `KTX2Loader` ([three.js docs](https://threejs.org/docs/pages/KTX2Loader.html),
  [A-Frame discussion of the memory savings](https://github.com/aframevr/aframe/pull/5101)). Note that it falls back to
  RGBA32 on devices without a suitable format.
- A blink needs a closed-eye cell. Use a 3 x 2 atlas (add "blink" and "effort"), or keep today's eye-group squash on
  a separate eye mesh.
- Painted lines pixelate when the camera gets very close. Arc System Works makes the same point in its talk on mixing
  2D and 3D anime looks ([GDC 2015 talk](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The),
  [handout](https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf)). For the hero model, either use a 2048² atlas or
  keep the lash line as a thin mesh.
- The face texture has to stay out of `bake.ts`, which drops UVs and keeps only position and normal. Mark the head
  `userData.noBake`: one extra draw call per courier.
- glTF's `KHR_texture_transform` extension (offset, rotation and scale on a texture) is the standard way to store the
  atlas cell in the file
  ([gltf-transform implementation](https://cdn.jsdelivr.net/npm/@gltf-transform/extensions@4.3.0/src/khr-texture-transform/texture-transform.ts)).
  The game can also simply set `map.offset` at runtime, as the viewer does.

Bruno's bushy brows and moustache are geometry. They need to read at 10 m under a beanie, and geometry outlines
them.

---

## 5. Materials and shading

![Shader comparison](img/courier-hd/shader_compare.png)

The right-hand image is the same lod1 mesh with three additions, all cheap:

1. **Baked ambient occlusion in vertex colours.** `courier_hd.py --ao` bakes AO with Cycles into a colour attribute,
   lifted to 0.4–1.0 so it reads as a soft hint rather than dirt, and exports it as glTF `COLOR_0`. `MeshToonMaterial`
   multiplies it in with `vertexColors: true`. It costs 4 bytes per vertex and no texture. It darkens under the hat
   peak, under the fringe, inside the collar and between the arms and body. `bake.ts` already writes vertex colours;
   it would multiply the AO into them instead of dropping it.
2. **A banded rim light** on the lit side (an `onBeforeCompile` patch: a smoothstep of `1 − N·V`, masked by the sun
   direction). It separates the courier from busy backgrounds, which matters most in the town.
3. **An anime hair sheen**: a broken light band where the hair normal tilts up toward the camera. It is a
   screen-space trick and good enough at play distance. For close-ups, a painted band on the hair or a proper
   anisotropic highlight would be better.

The test also used a 5-step ramp (`[96, 140, 186, 226, 255]`) and a thinner, warmer outline.

**Other options, considered:**

| Technique | Verdict |
|---|---|
| Normal maps baked from a high-poly sculpt onto the low-poly mesh | Little gain for flat toon shading. The ramp turns subtle normal detail into noisy band edges. Arc System Works reports building its anime characters without normal maps for the same reason ([press write-up](https://game.watch.impress.co.jp/docs/news/20150307_691725.html)). It needs UVs on every part, plus a normal map texture (memory). Skip it. |
| **Face normal editing** (copy sphere normals onto the face with Blender's Data Transfer modifier) | Recommended for the face. It gives clean, round shadow shapes across the cheeks instead of the nose bump and jaw breaking up the bands. It is free at runtime. Try it in the first PR. |
| Matcaps (`MeshMatcapMaterial`) | They look good in menus but ignore the scene's time-of-day light. Hero turntable only. |
| A custom toon `ShaderMaterial` or TSL `NodeMaterial` | The game uses `WebGLRenderer`. Patching `MeshToonMaterial` with `onBeforeCompile`, as `Kit` already does for occlusion and outlines, is enough for AO, rim light and sheen. Move to TSL only if the game moves to `WebGPURenderer` ([three.js TSL docs](https://threejs.org/docs/TSL.html)). |
| Hatching or halftone in the shadow band | It fits Storybook more than Lantern Diorama. It could be a style option later, as a screen-space pattern in the darkest ramp step. |
| SSAO / GTAO post-process | Baked AO gets most of the effect for free. Screen-space AO costs too much fill-rate on phones. Desktop high quality only, if ever. |
| SMAA / FXAA | The high-quality path turns off MSAA because of post-processing (`antialias: !high` in `scene.ts`). Thin painted lashes and hulls shimmer without anti-aliasing. Add an SMAA pass on the high-quality path. |
| Shadow quality | The sun's 2048² shadow map covers 68 m, so a courier gets only a few shadow texels. A small second shadow map (or a cascade) round the local player would give crisp self-shadows under the hat. This is a desktop-only option. |

---

## 6. Outlines

| | Inverted hull (today) | Post-process edges (depth + normal Sobel) |
|---|---|---|
| Geometry cost | Doubles the triangles (lod1: 12k body + 12k hull) | None |
| Draw calls | +1 per baked part (+8 per courier) | One full-screen pass for the frame |
| Look | Thickness in world units; clean silhouettes; inner lines only where parts overlap | Also finds inner creases (sleeves against the coat, hair locks); constant pixel width |
| Phones | Vertex cost, which scales with the number of couriers | Fill-rate cost, which scales with screen pixels; costly at a high pixel ratio |

The mock-up hulls work well because the parts have smooth, rounded shapes (superellipsoids, tubes). Rules for
modelling: no open shells, and parts that are too small for a line are named `*_noline` (laces, dots, glints).

**Recommendation.** Keep the hull for in-game couriers (it already exists, and its cost per courier is predictable).
Use a post-process edge pass for the lod0 turntable and portraits, where a hull would add 140k triangles. three.js
has `OutlinePass` for `WebGLRenderer`, and for WebGPU an `OutlineNode` and a Sobel example in the
[post-processing manual](https://threejs.org/manual/en/webgpu-postprocessing.html). Maxime Heckel's
[stylised post-processing write-up](https://blog.maximeheckel.com/posts/moebius-style-post-processing) explains the
depth-plus-normal Sobel approach well. A per-vertex hull width (vertex colour alpha, thinner at hair tips and on the
face) is a cheap later refinement.

---

## 7. Animation upgrades

The rigid node rig suits the chibi style and the procedural animator. The upgrades, cheapest first:

1. **Secondary motion with springs (render-side, no new rig).** Split `ScarfTail`, the ponytail, the braids, the
   satchel and Siri's long scarf into chains of 2–3 nodes. Give each joint a damped spring that follows the parent's
   velocity and acceleration (a few lines per joint in `animator.ts`; deterministic is not needed because it is
   render-only). This is the biggest "alive" gain for the effort. The mock-ups already model these as separate
   locks, so they can be parented to their own nodes.
2. **Squash and stretch** on landing and jump take-off: scale `root` (y 0.85 / x and z 1.08 for about 0.12 s). It is
   already listed in `graphics-ux.md` section C. It is safe with rigid parts as long as the scale is about the feet.
3. **Expressions** from the face atlas (section 4), driven by the existing `Character.express()`. Add morph targets
   only for the mouth on the hero model (talking in dialogue), as glTF shape keys.
4. **Skinning (a real armature)** for bending sleeves and a coat that follows the legs. It needs weight painting,
   `SkinnedMesh`, and skinned outline hulls (hulls must be skinned too), and it breaks the bake into vertex colours
   per node. Only worth it if animations move to authored clips. Not recommended now.

---

## 8. Cost summary and mobile

| | Today | lod2 | lod1 | lod0 |
|---|---|---|---|---|
| Body triangles | 6.1–9.8k | 5.7–6.8k | 12.1–14.6k | 126–173k |
| With hull outline | 8.8–12.7k | 11–13.6k | 23–29k | (post-process) |
| Draw calls after baking | ~23–26 | ~9 + 8 hulls + 1 face | same | n/a (menu) |
| Textures | none | 512² face atlas (1.3 MB, ~0.3 MB as KTX2) | 512²–1024² | 1024²–2048² |
| Four couriers on screen | ~42k | ~50k | ~105k | — |

Draw calls stay flat because `bake.ts` merges each node's parts whatever the number of materials. The textured
face adds one call. The mock-up `.glb` files are not baked: 32–38 meshes each in the viewer.

**Recommended LOD policy:**

- **Phones:** lod2 for everyone (the same budget as today).
- **Desktop:** lod1 for the local player's courier within about 12 m of the camera, and lod2 for guests and
  townsfolk.
- **Menus:** lod0 in the wardrobe turntable and for portraits, loaded lazily when the menu opens and disposed after.
  The turntable renderer is separate from the game's, so its cost does not touch the town frame.

Switching LOD means swapping meshes on the same nodes, so the animator does not notice. `Character.setDetail()`
already exists for townsfolk; extend it with a mesh swap.

---

## 9. Hero renders

The lod0 models rendered in Blender Cycles (CPU, headless, 48 samples, denoised) with Freestyle ink lines, a light
pose per courier, and a three-area-light setup (`render_cycles.py`). These show the ceiling of the shapes. They use
the raw colours, without the game's tone grade.

![Hero line-up](img/courier-hd/lineup_cycles.png)

<img src="img/courier-hd/hero_ronja.png" width="360"> <img src="img/courier-hd/hero_siri.png" width="360">

Pre-rendering these for the new-run cards, the courier letters and the album would cost nothing at runtime.
`portraits.ts` renders portraits live today; a static PNG per courier (and per outfit, if needed) would replace it.

---

## 10. Recommendation and PR breakdown

**Recommendation.** Adopt the mock-up approach at **lod2 for play** (the same triangle budget as today), lod1 for the
local courier on desktop, and lod0 only in menus. Add the face atlas, baked AO and rim light. Leave normal maps,
SSAO and skinning out.

| PR | Scope | Size |
|---|---|---|
| 1. Per-courier models | Move `courier_hd.py` into `tools/blender/` as the courier builder. Export `courier_<id>_lod1.glb` and `_lod2.glb` (Meshopt compressed) with the node contract and material names unchanged. `assets.ts` loads them; `character.ts` uses the courier's own model and drops the code-built hats, hair and props for couriers (townsfolk keep the shared doll). Face-normal transfer on the head. Hand-tune each courier in Blender before committing. | L |
| 2. Face atlas | Courier faces from a 3 x 2 atlas (neutral, happy, oops, sleepy, effort, blink), 512² KTX2. `express()` and blinks set the texture offset; `makeFace` stays for townsfolk. The head is `noBake`. | M |
| 3. Shading | AO vertex colours kept through `bake.ts` (multiplied into the baked colours). Rim light and hair sheen as `Kit` material patches, tuned per art style. SMAA on the high-quality path. | S–M |
| 4. LOD switch and menus | LOD policy (section 8). lod0 lazily loaded in the turntable, with a post-process outline there. Static hero portraits. | M |
| 5. Secondary motion | Spring chains for scarf, ponytail, braids, satchel and wings; landing squash. Extend `tests/animator.test.ts` (feet on the ground, no NaN). | M |
| 6. Budgets and tests | A Playwright scene asserting triangles and draw calls via `__onni.renderInfo()` at phone size. Update the per-courier budget in `graphics-ux.md` (it is already exceeded today). | S |

Each PR keeps the game playable. PR 1 is the only one that changes how couriers look by default, so it is the one to
playtest.

**Risks.**
- Clipping between hats and hair, and with cosmetics. Hats from the shop (`makeHat`) are sized for today's head and
  hair. They need re-fitting, or a hat-anchor node per courier.
- Proportions of the outfits. Cosmetic coats recolour by name, so they still work, but a hat that replaces the
  modelled cap needs the cap hidden by name.
- Art direction. The mock-ups are a direction, not final art. A pass by hand in Blender (sculpt mode for the hair
  silhouettes, the beard, the hands) would lift them further.

---

## 11. What was implemented (2026-12-13)

The game now uses this direction, with one change from section 10: one shared doll for every courier and every
townsperson, not per-courier models, so the town stays cohesive and the cost stays flat.

- **The doll** (`tools/blender/courier.py`, about lod2) uses the mock-up shapes: `head_fn`, the lathed coat with hem
  folds, mitten hands, soled shoes, the curved satchel and the knitted scarf. The node contract is unchanged.
- **Hair:** every `face.ts` style (plus `default` and `bun`) is a hidden `Hair_<style>` node of tapered locks.
  `character.ts` keeps one of them. Beards are `Extra_beard` and `Extra_moustache`.
- **Faces** are painted at runtime (`src/render/facepaint.ts`, a canvas port of `faces.py`) on a head mesh with planar
  UVs (`FACE_SPAN` 0.72 m). The back of the head samples the plain-skin edge of the cell. Couriers get a 4 x 2 atlas
  (5 expressions plus 3 blinks, 256 px cells); townsfolk get one 160 px cell, cached by face, skin and hair. The head
  is the one mesh left out of the bake: +1 draw call, and its outline bakes with the head's.
- **Shading:** a banded rim light and a hair sheen band (`Kit.patchCharacter`) on characters only, tuned per style.
  Baked AO and the lod0/lod1 switch were not done.
- **Hats:** the four signature hats were rebuilt in `character.ts` (lathe, crescent peak, headscarf shell).

**Measured in game** (`__onni.renderInfo()`, VITE_E2E build, low quality). Triangles include outlines.
Draw calls before → after:

| Scene | Calls | Triangles |
|---|---|---|
| Town, densest townsfolk, 1280×720 | 282 → 290 | 252.7k → 274.9k |
| Same, phone 844×390 | 353 → 337 | 276.6k → 285.3k |
| Fog Point villagers, 1280×720 | 184 → 130 | 79.7k → 86.9k |
| Fog Point, phone | 214 → 157 | 86.8k → 95.5k |
| Ronja in play, 1280×720 | 436 → 393 | 307.9k → 308.0k |
| Ronja in play, phone | 431 → 395 | 303.6k → 308.1k |

Per courier in the viewer (body + outline triangles): Ronja 10.4k → 12.3k, Kai 9.4k → 12.4k, Wilma 12.7k → 15.2k,
Bruno 10.9k → 12.1k, Siri 8.8k → 9.8k. In-game comparisons: `img/courier-hd/ingame_*.png`.

---

## How to reproduce

```
/tmp/bpyenv/bin/pip install bpy pillow numpy                                    # bpy 5.x was used
/tmp/bpyenv/bin/python tools/blender/mockups/courier_hd.py --lod lod1,lod2,lod0 --ao   # models -> tools/blender/mockups/out/
/tmp/bpyenv/bin/python tools/blender/mockups/render_cycles.py --out /tmp/courier-hd-raw    # hero renders (slow)
npx vite --port 5199 &                                                          # serves the viewer
RAW=/tmp/courier-hd-raw tools/blender/mockups/render_all.sh                     # Three.js renders + stats
/tmp/bpyenv/bin/python tools/blender/mockups/compose.py /tmp/courier-hd-raw     # sheets -> docs/research/img/courier-hd/
```

Files:
- `tools/blender/mockups/courier_hd.py`: the models (helpers, the five couriers, LOD presets, AO bake, export).
- `tools/blender/mockups/faces.py`: the painted face atlas.
- `tools/blender/mockups/render_cycles.py`: Cycles hero renders.
- `tools/blender/mockups/viewer/` and `render_three.mjs`: the Three.js viewer. It uses the game's own `Character`,
  `Kit` toon materials and hull outlines, so "today" is exactly what the game draws. It screenshots through Playwright.
- `tools/blender/mockups/render_all.sh` and `compose.py`: the batch render and the comparison sheets.
- `tools/blender/mockups/out/*_lod1.glb`: the lod1 models (lod0, lod2 and the face PNGs are git-ignored and
  regenerated by the script).

No external assets were used. All shapes, face art and lighting are generated by the scripts. The comparison sheets
use the DejaVu Sans font installed on the build machine; it is not shipped or committed.

## Sources

- Junya C. Motomura, "GuiltyGearXrd's Art Style: The X Factor Between 2D and 3D", GDC 2015:
  [GDC Vault](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The),
  [handout PDF](https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf),
  [Game Watch write-up (Japanese)](https://game.watch.impress.co.jp/docs/news/20150307_691725.html). Cited for
  techniques only (custom cel shading, no normal maps, painted lines pixelating up close).
- three.js documentation: [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html),
  [TSL](https://threejs.org/docs/TSL.html),
  [post-processing with WebGPURenderer](https://threejs.org/manual/en/webgpu-postprocessing.html).
- [A-Frame PR on KTX2 GPU memory savings](https://github.com/aframevr/aframe/pull/5101).
- [glTF-Transform KHR_texture_transform](https://cdn.jsdelivr.net/npm/@gltf-transform/extensions@4.3.0/src/khr-texture-transform/texture-transform.ts).
- Maxime Heckel, [Moebius-style post-processing and other stylized shaders](https://blog.maximeheckel.com/posts/moebius-style-post-processing).
