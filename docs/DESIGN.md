# Onni town — Design & Implementation Doc

6 Dec 2026

## Overview

Onni town is a browser-based 3D cozy delivery roguelite for 1–4 players: chibi anime couriers deliver parcels around a windy Nordic harbour town before sunset, online over WebRTC, with keyboard or controller.

> **This is the original design (6 Dec 2026) and it is partly superseded.** What the game is today (a *round* of five 5-minute days with a book of Stamps, five couriers, ascension, three streamed outer regions, free play and five stories) is in `docs/HELP.md`, and each courier in `docs/COURIERS.md`; what shipped and when is in `CHANGELOG.md`; what comes next is in `docs/plans/G1-gameplay-plan.md`; the open question of co-op is in `docs/plans/F1-free-play-and-co-op.md`. Passages below that describe a single 15-minute day, one-day Stamps and 3-minute test days are the original plan, kept for history.

**Pitch:** PlateUp's run structure meets A Short Hike's movement, in a cozy anime harbour town.

### Pillars

- **Movement is the joy.** Gliding, sledding and rooftop hopping feel good before any goal is added.
- **Nothing fails hard.** Bad deliveries are funny, never punishing. The day always ends at sunset.
- **Better together, fine alone.** Co-op adds verbs (carry, throw, relay); solo gets a companion and tuned parcel counts.
- **Small runs, lasting town.** *(Original: one run is one 15-minute day. Today a run is a round of five 5-minute days.)* The town and your courier grow across runs.

### Scope

- Platform: desktop browsers (Chrome, Firefox, Edge, Safari) on WebGL2, plus mobile browsers in landscape with touch controls (added in M10).
- Players: 1–4, online only (no split-screen).
- Input: keyboard + mouse, and standard gamepads via the Gamepad API.
- Content target for v1: one town with 4 districts, ~20 townsfolk, ~25 Stamps, ~15 parcel traits. *Reached and passed: by M25 the game has 5 districts plus a streamed village, ~26 townsfolk, 215 Stamps and 36 combos (227 Stamps, 60 townsfolk and 8 districts by M39).*
- Out of scope for v1: matchmaking with strangers, accounts, server-side saves, voice chat.

## Core gameplay

One run is one in-game day of about 15 real minutes, ending at sunset; unfinished parcels become next day's late mail rather than a failure.

### Day loop

1. **Morning at the post office (≈1 min):** see the forecast and today's event, pick up the satchel, choose a starting Stamp.
2. **Route (≈12 min):** free-roam the town, receive parcels from the townsfolk who send them (Aino's bread, Saga's flowers, the post office's letters), and deliver them to other townsfolk in any order. Name tags show who is who; the person you are carrying for is marked.
3. **Golden hour (last 3 min):** light turns gold, tips double, music swells.
4. **Sunset:** the day ends wherever players stand; a short walk-home montage.
5. **Evening at the post office:** results screen, spend Warmth and Coins, town upgrades, then save.

### Sunset clock

- Day length is a tuning constant (`DAY_SECONDS = 900`). The sun's angle and sky colour are driven by it, so time is read from the sky, with a small clock icon as backup.
- No countdown numbers during play. Golden hour is announced with a chime.

### Parcels and traits

Each parcel has a recipient, a district, a size (small, medium, large, two-person) and 0–2 traits. Traits change how it must be carried:

- **Fragile:** cracks on each hard landing or throw: a star less per crack, and three cracks break it. A small hop is safe.
- **Hot / Cold:** drifts toward room temperature over time, shown as three puffs. Hot mail is hands only; cold mail stops the dash.
- **Alive:** wiggles, occasionally escapes and must be caught.
- **Secret:** recipient only accepts it if no other NPC sees the hand-off.
- **Heavy:** slows the carrier, no gliding.
- **Urgent:** a bonus if delivered before noon.

### Deliveries and outcomes

- A delivery is a short scene: walk up, press Interact, a 2–4 line reaction.
- Quality is scored 0–3 stars from condition, temperature and timing. Stars set the Warmth and tip earned.
- Every outcome has a reaction line, including 0 stars (a squashed cake gets a laugh, not a fail screen). This keeps the cozy promise while still rewarding skill.

## Roguelite layer

Each day is seeded: the seed sets the forecast, event, parcel list and Stamp offers, and Stamps drafted during the day form the run's build.

### Stamps (the build)

- Offered as a pick-1-of-3 draft at the start of the day and after every 3rd delivery.
- Stamps last one day. Rarity: common, uncommon, rare.
- Examples:

| Stamp | Effect | Rarity |
|---|---|---|
| Tailwind | Glide 30% further | Common |
| Thermos Lining | Hot/Cold parcels drift 50% slower | Common |
| Gossip | Next recipient shows on the map | Common |
| Butterfingers Insurance | First breakage of the day is ignored | Uncommon |
| Postal Pigeon | Small parcels can be thrown twice as far | Uncommon |
| Sled Season | Kick-sled is faster on any surface, not only ice | Rare |
| Sweet Talk | 0-star deliveries count as 1 star | Rare |

- Synergies come from tags on Stamps (movement, throw, temperature, social). Owning 3 of a tag unlocks a bonus, e.g. 3 throw = catches restore stamina.
- In co-op, each draft offers one shared Stamp (applies to all) and each player picks one personal Stamp.

### Daily randomness

- **Weather:** clear, fog (shorter view distance, Gossip-style hints valued), snow (icy streets favour sleds), gale (gliding goes further downwind, light parcels blow away).
- **One town event per day:** market festival blocks the square, bridge works, lantern night (the seagull raid was cut in M29: nobody left parcels lying around, so it never happened), ferry strike, choir practice (Secret parcels harder).
- **Shortcut state:** some gates, ladders and ferry routes open or closed each day.
- Rare mystery parcel with no address, solved by asking townsfolk.

### Fairness rules

- The seed is shared in co-op, so all clients agree on the day.
- A day always has enough deliverable parcels to reach a 3-star day with no Stamps.

## Progression

Four things persist between runs: courier rank (per player), the townsfolk's stories told (per player; friendships until M30), town restoration (per save) and cosmetics (per player).

### Currencies earned per day

- **Warmth** (free play; rounds count stars): from delivery stars; spent on town restoration and rank-ups.
- **Coins:** from tips; spent on cosmetics and starting-Stamp rerolls.

### Courier rank (movement unlocks)

| Rank | Unlock | Opens up |
|---|---|---|
| 1 Trainee | Walk, jump, carry, throw | Harbour district |
| 2 Courier | Umbrella glide | Rooftops, Old Town |
| 3 Senior Courier | Kick-sled | Frozen canals, Hill district |
| 4 Postmaster's Pick | Wall kick + double jump | Lighthouse cliffs |
| 5 Wind Rider | Gale dash (ride wind gusts) | Island ferry routes |

Rank-ups need Warmth plus a short rank test delivery, so each new verb is introduced in a small tutorial moment.

### Stories (M30; friendships until then)

- Friendship (0–5 hearts per townsperson) is gone since M30: it was one more number to track for little in play.
- Each townsperson has a few little stories, told one at a time (at most three a day) after a day you delivered to them. They show on the sunset postcard and the evening screen. The save counts how many each has told (`album.told`).
- The personal shortcuts are always open, and the seven heart Stamps are ordinary shared Stamps.

### Town restoration

- A shared project board in the post office: lighthouse, café, sauna, ferry pier, bakery, ski hill.
- Each restored place changes the map (new route, new NPCs, new parcel types) and adds a cozy hangout spot.

### Cosmetics

Outfits, hats, satchels, sled and umbrella skins, and a pet companion (seal pup or cat) that follows you.

## Co-op design

Co-op adds three verbs that need a second player (two-person carry, relay throw, boost), and solo gets a pet companion so the same content stays playable alone.

### Co-op verbs

- **Two-person carry:** large items (sofa, cello, wedding cake) need two players holding opposite ends. Both must walk the same way; mismatched input makes it wobble and rotate. This is the main comedy engine.
- **Relay throw:** any small or medium parcel can be thrown to a teammate, who catches it with Interact. Throws across canals and up to rooftops save long walks.
- **Boost:** stand still and hold Interact to give a teammate a leg-up onto a ledge or a launch into a glide.

### Roles that emerge from Stamps

- **Glider scout** (movement Stamps): rooftops and far districts.
- **Hauler** (carry Stamps): heavy and two-person items.
- **Sweet-talker** (social Stamps): grumpy recipients, Secret parcels.

Roles are never chosen from a menu; they come from the personal Stamp picks.

### Solo mode

- A pet companion holds one small parcel and fetches thrown parcels back.
- Two-person items are replaced by a cart the solo player pushes.
- Boost is replaced by springboard props placed around town.

### Scaling by player count

| Players | Parcels per day | Two-person items | Stars needed for 3-star day |
|---|---|---|---|
| 1 | 8 | 0 (cart instead) | 18 |
| 2 | 12 | 2 | 28 |
| 3 | 15 | 3 | 36 |
| 4 | 18 | 4 | 44 |

These are starting values for playtesting, not final balance.

## Camera and controls

The camera is an angled follow camera at about 45° pitch that rotates in 45° steps, chosen because chibi models read best from above and throws need a wide view of the surroundings.

### Camera

- Follows the local player with smoothing (critically damped spring, ~0.15 s).
- Pitch ~45°, distance ~10 m; pulls back to ~14 m while gliding or carrying a two-person item.
- Yaw snaps in 45° steps (right stick left/right, or , / .). Snapping keeps throws and controls predictable.
- Occluding walls and roofs between camera and player fade to 30% opacity.
- Each online player has their own camera; no shared screen.

### Controller mapping (standard gamepad layout)

These are the defaults; every action can be rebound in Settings → Controls (`src/input/keymap.ts`, kept in localStorage).

| Action | Gamepad | Keyboard + mouse |
|---|---|---|
| Move | Left stick | WASD / arrows |
| Camera | Right stick | Mouse (pointer lock); , / . turn 45° |
| Jump / glide (hold in air) | A / Cross | Space |
| Interact / pick up / catch / deliver | X / Square | E (also F) |
| Throw (hold to aim, release to throw) | Right trigger | Left mouse |
| Drop | B / Circle | Q (also G) |
| Sled | Left trigger | Shift |
| Gale dash | RB | C |
| Mail Hook | Y / Triangle | V (also right mouse) |
| Send (a pet, or the subclass's move) | LB | X |
| Map | Select / Share | M |
| Quest log | D-pad ▼ | Tab (also J) |
| Follow a parcel (hold: give it back) | D-pad ▲ | R |
| Ping a spot for teammates | R3 | Middle mouse (also Z) |
| Menu | Start / Options | Esc (neither can be rebound) |

### Input rules

- Use the Gamepad API's standard mapping; poll every frame.
- Input is converted into an `InputFrame` (move vector, buttons bitmask) before the game reads it, so local play and networked play read the same thing.
- The prompt icons switch between gamepad and keyboard glyphs based on the last device used.

## Art direction and asset pipeline

The look is chibi low-poly with flat toon shading and outlines, built on CC0 kits (KayKit characters, Quaternius buildings) plus your own Blender models matched to the same palette.

### Look

- Chibi proportions (head ≈ 1/3 of height), flat colours from one gradient palette texture.
- Toon shading: `MeshToonMaterial` with a 3–4 step gradientMap, plus outlines via an inverted-hull mesh (done in Blender with a Solidify modifier, flipped normals, black material) or Three.js `OutlineEffect` as a quick start.
- Time of day drives a single hemisphere + directional light and a sky gradient; windows and street lamps get emissive materials that switch on at golden hour.
- Palette: cold blues and whites by day, warm orange and pink at golden hour.

### Free asset sources (CC0)

| Need | Source | Notes |
|---|---|---|
| Characters + animations | KayKit Adventurers, KayKit Character Animations | Rigged chibi bodies, one gradient atlas, 100+ free animations |
| Town buildings | Quaternius Downtown City MegaKit, Medieval Village MegaKit | Modular, glTF included |
| Extra townsfolk parts | OverScore Proxy | 315 clothing and accessory pieces |
| Toon avatar base | Tiby | Manga-style rig with IK |

Re-texture every kit onto your own palette texture so the kits look like one world. Keep a `CREDITS.md` even for CC0.

### Blender → Three.js pipeline

1. Model or import in Blender; apply scale; +Y up on export; 1 unit = 1 m.
2. Name objects with suffixes the loader understands: `_col` (collision only, hidden), `_spawn`, `_npc`, `_door`.
3. Export glTF binary (.glb) with Draco or Meshopt compression; animations as NLA actions.
4. One .glb per district plus one per character; load with GLTFLoader and swap materials to toon at load time.
5. Budget: ≤ 150k triangles visible, ≤ 150 draw calls, textures ≤ 1024².

## Technical architecture

The game is a static TypeScript site (Vite + Three.js + Rapier) where simulation and rendering are separate, so the same simulation code runs on the host in online play and locally in solo.

### Stack

| Layer | Choice | Why |
|---|---|---|
| Language / build | TypeScript, Vite | Fast dev server, static build for any host |
| Rendering | Three.js (WebGLRenderer) | Mature, toon material and glTF built in |
| Physics | Rapier (`@dimforge/rapier3d-compat`) | Deterministic-enough WASM physics, character controller included |
| Networking | Trystero + WebRTC data channels | Serverless signalling, P2P data |
| Audio | Howler.js or Web Audio | Simple music cross-fades for golden hour |
| UI | Plain DOM/CSS overlay | Menus and dialogue are easier in HTML than in WebGL |
| Tests | Vitest (simulation), Playwright (smoke) | Simulation is pure logic and testable headless |
| Hosting | GitHub Pages or Cloudflare Pages | Static files only (every merge to `main` publishes to GitHub Pages) |

### Folder layout

```
src/
  main.ts            boot, scene setup, mode select
  sim/               pure game state, no Three.js imports
    world.ts         fixed-step update(state, inputs, dt)
    day.ts           sunset clock, golden hour, day seed
    parcels.ts       traits, temperature, damage, scoring
    stamps.ts        draft, effects, tag synergies
    players.ts       movement states (walk, glide, sled, carry)
    physics.ts       Rapier world wrapper
    rng.ts           seeded RNG (mulberry32)
  render/            Three.js only, reads sim state
    scene.ts, camera.ts, toon.ts, sky.ts, animator.ts
  net/               Trystero room, protocol, snapshot interpolation
  input/             keyboard + Gamepad API -> InputFrame
  ui/                HUD, dialogue, menus, results
  data/              JSON: parcels, stamps, npcs, dialogue
  save/              localStorage save + schema migrations
assets/              .glb models, textures, audio
```

### Game loop

- Simulation runs at a fixed 60 Hz step with an accumulator; rendering runs at display rate and interpolates between the last two sim states.
- `sim/` never imports Three.js. `render/` never mutates sim state. This rule makes networking and testing possible.
- Each player is a Rapier kinematic character controller; parcels are dynamic rigid bodies when thrown and attached to a hand bone when carried.
- Two-person carry = the item is a dynamic body with two joint anchors, one per player.

### Performance targets

- 60 fps on a 2020-era laptop with integrated graphics at 1080p.
- Initial load ≤ 15 MB; districts stream in as players approach.

## Networking

Online play is host-authoritative peer-to-peer: the host's browser runs the only simulation, guests send inputs and render snapshots, and Trystero handles signalling so no game server is needed.

Signalling is used only to connect; after that, all game traffic flows directly between each guest and the host (star topology).

### Joining

1. The host clicks Host, which creates a random room ID and a link `https://…/?room=ABC123`.
2. Guests open the link; Trystero (Nostr strategy by default) finds peers in that room.
3. WebRTC data channels open directly between each guest and the host (star topology, max 4 players).
4. ICE servers: Cloudflare STUN always; Cloudflare TURN as relay for strict NATs (first 1,000 GB/month free). TURN credentials are short-lived, issued by a tiny Cloudflare Worker.

### Message protocol

| Message | Direction | Rate | Content |
|---|---|---|---|
| hello | guest → host | once | name, cosmetics, protocol version |
| welcome | host → guest | once | player ID, day seed, full state |
| input | guest → host | 60 Hz | tick, InputFrame (move vector, button bits) |
| snapshot | host → all | 20 Hz | tick, positions/rotations, parcel states, clock |
| event | host → all | on change | delivery result, Stamp offer, dialogue, sound cue |
| pick | guest → host | on change | Stamp choice, menu votes |

- `input` and `snapshot` use an unreliable, unordered channel (`ordered:false, maxRetransmits:0`); `event` and `pick` use a reliable one.
- Snapshots are binary (ArrayBuffer, quantised floats), not JSON, to stay under ~5 KB/s per guest.

### Smoothness

- Remote players and parcels: interpolate between snapshots with a ~100 ms buffer.
- Local player: client-side prediction of movement, reconciled to the host's position when the error exceeds 0.3 m (smooth correction, not a snap).
- Carried and thrown parcels are host-owned; the guest sees the throw start instantly as a visual, the host confirms the real trajectory.

### Host leaving

- If the host disconnects, guests see "The post office closed early" and return to the menu. Each guest's personal progress earned so far that day is saved locally.
- Host migration is out of scope for v1.

### Saves

- Personal data (rank, hearts, cosmetics, coins) lives in each player's localStorage.
- Town restoration belongs to the host's save slot. Guests see the host's town.
- No anti-cheat: play is among friends and nothing is competitive.

### Solo

Solo runs the same host code with zero guests and no Trystero room, so there is one code path.

## Data model

Content lives in JSON files under `src/data/` so parcels, Stamps and townsfolk can be added without code changes; runtime state and saves are typed in TypeScript.

```ts
// Content definitions (src/data/*.json)
type ParcelTrait = 'fragile' | 'hot' | 'cold' | 'alive' | 'secret' | 'heavy' | 'urgent';
type ParcelSize = 'small' | 'medium' | 'large' | 'duo';

interface ParcelDef {
  id: string;              // 'cello'
  name: string;
  size: ParcelSize;
  traits: ParcelTrait[];
  model: string;           // 'parcel_cello.glb'
  weight: number;          // spawn weight in the daily draw
}

interface StampDef {
  id: string;              // 'tailwind'
  name: string;
  rarity: 'common' | 'uncommon' | 'rare';
  tags: ('movement' | 'throw' | 'temperature' | 'social' | 'carry')[];
  scope: 'shared' | 'personal' | 'either';
  effects: { stat: string; op: 'add' | 'mul' | 'flag'; value: number }[];
}

interface NpcDef {
  id: string;              // 'aino_baker'
  name: string;
  district: string;
  homeSpawn: string;       // '_spawn' object name in the district .glb
  likes: ParcelTrait[];
  lines: { stars: 0 | 1 | 2 | 3; text: string }[];
  stories: string[];       // M30: told in order, after days you delivered to them (was heartRewards)
}

// Runtime (src/sim)
interface ParcelState {
  uid: number; defId: string; recipientId: string;
  condition: number;       // 0..1
  temperature: number;     // 0..1, drifts to 0.5
  holder: number | null;   // player id, or null if on ground
  delivered: boolean;
}

interface DayState {
  seed: number; tick: number; dayLength: number;
  weather: 'clear' | 'fog' | 'snow' | 'gale';
  event: string | null;
  parcels: ParcelState[];
  sharedStamps: string[];
}

// Save (localStorage key 'tuulipost.save.v1')
interface PlayerSave {
  version: 1;
  name: string;
  rank: 1 | 2 | 3 | 4 | 5;
  warmth: number; coins: number;
  // (hearts / friendship: removed in M30, save v25; the stories told are in album.told)
  cosmetics: { owned: string[]; equipped: Record<string, string> };
  town: { restored: string[]; day: number };  // used when this player hosts
}
```

Every save carries a version (30 as of M41; the net protocol is at 39); `save/migrate.ts` upgrades old saves step by step. The block above shows the original v1 shape; later versions add rounds, ascension, album, trophies and more (see `src/save/types.ts`).

## Milestones

Milestones M0–M7 were the original plan; M8 onward were added as the game grew. Each is small enough to test in a browser, with networking at M3 so online play shapes the code from the start.

1. **M0 — Skeleton.** Vite + TS + Three.js + Rapier; fixed-step loop; sim/ and render/ split; Vitest runs.
   - *Done when:* a capsule stands on a ground plane, the build deploys to GitHub Pages, one sim unit test passes.
2. **M1 — Courier moves.** KayKit chibi with toon shader and outline; walk, jump, umbrella glide; angled follow camera with 45° snap; keyboard and gamepad via InputFrame.
   - *Done when:* with a controller, the courier glides off a box tower on a test island at 60 fps.
3. **M2 — One delivery, one day.** Pick up, carry, deliver one parcel to one NPC; star scoring; sunset clock with sky colour and golden hour; results screen.
   - *Done when:* a full 3-minute test day plays start to finish solo.
4. **M3 — Online, two players.** Trystero room via share link; host sim, guest inputs; 20 Hz snapshots with interpolation; local prediction; STUN/TURN config.
   - *Done when:* two browsers on different networks move together with no visible jitter at 150 ms simulated latency.
5. **M4 — Co-op verbs.** Throw and catch, two-person carry, boost; parcel traits (fragile, hot/cold, heavy).
   - *Done when:* two players deliver a two-person sofa and relay a hot soup across a canal online.
6. **M5 — Run structure.** Day seed, weather, events, Stamp drafts (shared + personal), 10 Stamps, scaling by player count.
   - *Done when:* two seeds produce visibly different days, and the same seed gives identical days on host and guest.
7. **M6 — Persistence.** Saves, Warmth/Coins, courier ranks 1–3, hearts for 5 NPCs, first town restoration (café).
   - *Done when:* after reloading the page, rank, hearts and the restored café are still there.
8. **M7 — First playable town.** Two districts built from Quaternius kits, 10 NPCs, 15 parcels, solo pet companion, audio.
   - *Done when:* 4 friends play three 15-minute days online without a crash, and a solo player can finish a day.
9. **M8 — Depth.** Secret parcels, solo cart, rank-gated districts and heart shortcuts, heart Stamps, cosmetics shop and pet choice. Plan: `docs/plans/M8-depth.md`.
   - *Done when:* a secret parcel can only be delivered unseen, a solo courier carts a two-person parcel, and a bought hat is worn the next day.
10. **M9 — Growth.** Ranks 4–5 (double jump, wall kick, gale dash, gusts), Hill / Lighthouse Cliffs / Island districts, five more restorations. Plan: `docs/plans/M9-growth.md`.
   - *Done when:* a rank-5 courier reaches every district with the new moves, and guests predict them.
11. **M10 — Mobile browsers.** Touch controls, responsive UI, lighter rendering on phones. Plan: `docs/plans/M10-mobile.md`.
   - *Done when:* a full day is playable by touch on a phone in landscape.
12. **M11 — Living town.** Townsfolk daily routines (`src/data/routines.json`, routed walks, a pure function of sim time), conversations with reply choices and gossip (`src/data/dialogue.json`), friendship from chatting and in-person hand-overs, pairs chatting and passers-by greeting. Plan: `docs/plans/M11-living-town.md`.
   - *Done when:* a recipient away from home takes a parcel where they are, a chat with a reply earns friendship that is saved, and host and guest agree on where every townsperson is.
13. **M12 — Endless days and a purse.** A mail stream keeps parcels arriving until just before sunset (drawn from the day seed; the host sends each arrival as a `mail` event), due times shown on the sun clock, a chain bonus for quick deliveries, a purse in the HUD with the tip breakdown on the results, and signs at closed districts saying how to open them. Roadmap: `docs/plans/roadmap-enrichment.md` (M13 shops and pets, M14 quests and townsfolk, M15 streamed regions follow).
   - *Done when:* a solo bot still has mail to deliver 13 minutes into a 15-minute day; the purse matches the evening total; host and guest get identical parcels.
14. **M13 — Shops and pets.** Walk-in shops in town (outfitter, courier supply, pet shop), gear that adds to rank moves, five pets with their own abilities (no pet at the start), a pet per courier in co-op, the evening wardrobe. Save v3, protocol v8. Plan: `docs/plans/M13-shops-and-pets.md`.
   - *Done when:* you buy and wear something mid-day, a bought pet comes along the next morning and uses its ability, and the save migrates.
15. **M14 — Quests and more townsfolk.** Quests offered in chats (! over the giver, ? where to bring one back): favours, lost-address parcels whose recipient is a riddle until someone in town says, rounds of letterboxes, gathering, and Hilda's story chain about the lost postmaster Ragnar, ending in letters. Up to three at a time, a quest log (Tab / 📜), rewards in Coins, friendship and letters. Six new townsfolk and two ferry visitors (in town on some days). Save v4, protocol v9. Plan: `docs/plans/M14-quests-and-townsfolk.md`.
   - *Done when:* each quest kind works solo and online, finished quests and letters survive a reload, and a bot finishes a favour, a lost-address parcel and a round.
16. **M15 — Streamed regions: Fog Point.** The world grows past the town in regions: their colliders always in the sim, their meshes streamed in by the renderer as you come near (a silhouette from afar). First region: Fog Point, a fishing village up the coast road (rank 3, 80 Warmth, after Hilda's story). Six villagers, Fog Point mail and far mail between town and village, the chandlery, Fog Point light to restore, Torsti's story chapter, and a free post bus (20 s of day time). Protocol v11. Plan: `docs/plans/M15-regions.md`.
   - *Done when:* a courier walks from town into the village and back with no hitch over 100 ms, memory drops when the village unloads, host and guest agree on its colliders, and a parcel crosses regions.

17. **M16 — Handoff juice.** Flourish lines, stamp animation, coin roll, chain meter, hit-stop and confetti, and situational music. Plan: `docs/plans/M16-handoff.md`.
18. **M17 — Rounds (a, b).** A round is five days ending in a Festival, with Goodwill (replaced by star goals in M30), day cards, a round-long **book of Stamps** with slots, the dawn pick, the evening shop, courier Ronja, Skills, gold seals, happenings, snacks and events. Save v6–v7. Plans: `docs/plans/M17-rounds.md`, `M17b-surprises.md`.
19. **M18 — Couriers.** Five couriers (Ronja, Kai, Wilma, Bruno, Siri) with signatures, courier looks and animation styles, pets pack, courier challenge. Save v8.
20. **M19 — Ascension (a, b).** Ascension A1–A15 per courier, rare locks and unlocks, masteries, tier-2 sets, combos, book pages, black seals, Keepsakes, legendaries, badges, Stamp+ upgrades. Save v9–v10.
21. **Balancing and graphics passes.** Paced and round bots, Stamp value table, day curve; ten graphics PRs (UI foundation, Stamp art, couriers, pets, screens, districts). Save v11.
22. **M21 — Album and favours.** Album screen, favours on round days, story chapters. Save v12.
23. **M22 — Courier styles.** Play styles (a/b) per courier with their own Stamps and moves.
24. **M23 — Subclasses.** Ten subclasses (Kai Sharpshooter/Strongarm, Siri Sky Courier/Sprinter, Ronja Rush/Postbag, Wilma Shepherd/Dispatcher, Bruno Tower/Bulldozer) and their combos. Plans: `docs/plans/M23*.md`.
25. **UX.** Courier select, Tomorrow dialog, shop and wardrobe revamps, key mapping, PWA, custom music. Save v13.
26. **M24 — Climb and turf.** Level-scaled post stamps, courier milestones, seals in the Album, turf on day cards, the Lantern Market, Kite Hill and the Ice Fair, ascension festivals, commissions, town trophies, courier letters (save v14–v16), and the data-driven region registry (R0).
27. **M25 — The climb helps.** Balance bots that play every courier's verbs, temperature Stamps, role badges and trio combos, courier legendaries at A6 and A15, a catch-up ramp, A6/A11/A12/A14 turned into behaviour rules, shop gap highlight, full Stamp cards on event screens. Save v17–v18. Plan: `docs/plans/M25-the-climb-helps.md`.

28. **R2 — The Skerries.** A second streamed region of seven islets south of the Island: six islanders, their mail, a ferry line, spray in gale and fog, an ice path on snow days, Ilse's story and six Stamps, two day cards. Plan: `docs/plans/R2-the-skerries.md`.
29. **R3 — Fell Valley.** A third streamed region, a high valley east of the Hill on three tiers: six folk, 12 parcels, the pass road (route project) and a free lift between the village and the high farm, deep cold (hot and cold mail drift twice as fast), Marta's story closing Ragnar's trail, six Stamps and two day cards. Plan: `docs/plans/R3-fell-valley.md`.

30. **Chinatown pass and polish (2026-12).** Fell Valley re-themed as **Chinatown** (traditional red and orange halls, paifang gate, lantern shop, re-written folk, mail, quests and Stamps, new Stamp glyphs and parcel models); a boathouse store on the Skerries; the Skerries and Chinatown music; bus, ferry and lift trips made instant (10 s of the day); the Island ferry stop drawn; one bridge into Old Town; Quit to title from Settings during a round; pointer-lock release in menus; free-play days of 5 minutes. See `CHANGELOG.md`.

31. **M29–M30 — Less is more.** Message tiers, a quieter HUD while walking, surprises with a place and the first five days (M29); friendship replaced by stories, and rounds scored in stars alone: days 1–4 have a star goal that pays coins, the Festival's star target decides the round, Goodwill and Relaxed mode are gone (M30). Save v25, protocol 31. Plan: `docs/plans/M30-stars-only-rounds.md`.

32. **M31 — Mantle and Swoop.** Everyone climbs a ledge 0.35–1.3 m high by walking into it (a mid-air grab up to 2.2 m above the ground, so the cliffs stay a double jump's), with fragile mail too; not with a two-person parcel or the cart. **Swoop**, a skill that needs Gale Dash: a dash past the recipient hands over what you carry and gives the dash back. Protocol 32. Plan: `docs/plans/M31-mantle-and-swoop.md`.
33. **M32 — Dawn in a different district.** Every round day has a start district (day 1 the Harbour, the Festival its own, days 2–4 never the same as the day before; tomorrow's two cards dawn in different districts). The courier stands at the district's bus or ferry stop (or a fixed point) and returns there after a fall. On days 3–4 the mail stays in the start's ring (the districts on foot from it) with one far errand, and overflow waits with the district's own post, not Halla. Data: `start`, `ring` and `post` per district in `regions.json`; `start` or `generic` per day card. Free play from day 6 rotates too. No save change. Plan: `docs/plans/M32-dawn-in-a-different-district.md`; the district expansions are M33 (Chinatown) to M35.

34. **M33–M35 — Growing the outlying districts.** Seventeen new people so every start district can carry a day: Chinatown 6 → 10 (a terrace lane, a second flight of stairs and a back lane that make the valley a loop, a temple court with mantle-height planters, market stalls by the lift), Island 2 → 6, cliffs 2 → 5, Hill 4 → 6, Skerries 6 → 8, Fog Point 6 → 8. Each has a home, look, rating lines, stories, a routine, talks and two parcel types (with models). Reuses the existing building kit (no new Blender work). Plan: `docs/plans/M33-M35-district-growth.md`.
35. **M36 — Stamp supply and the parcel mix.** The shop shows five Stamps (A8: three) so the cures for fragile, cold and hot mail (Dry Bag, Featherfall, Ice Pack, Hot Pocket) turn up more often, with no guarantee; fragile parcels cut from 41 to 27 of 135 types (28% to 15% of the mail by weight).
36. **M37 — Mail Hook and Bargains.** A line to hook points in all eight districts that pulls the courier or a loose parcel; ten Stamps that change a rule and cost something. Plan: `docs/plans/G1-gameplay-plan.md`.
37. **M38 — Seven animals.** Met in the world rather than bought, one along at a time (Wilma four), matchups worth a star, naming and a field book. Save 26.
38. **M39 — Days that are not rounds.** Climb, storm and hand-over: one on day three of each round, and three district challenges with postmarks. Save 27, protocol 35.
39. **Moves slice (before M40).** Speed above running pace fades instead of being braked; hop, skip; Ronja's Vault and Kai's Pass; fragile mail may jump but must land softly (changes M29 step 4); the *fine line*: three different moves on the way, +1 ★, three a day (`src/sim/lines.ts`). Low crate rows in the Harbour and Old Town. Protocol 36, no save change. Plan: `docs/plans/R-platformer-moves.md`. The Mail Hook slings the courier on and chains. Slice 2: Wilma's Leapfrog, Bruno's Roll on, Siri's Stay up (protocol 38).
41. **L1 — Town life (a test).** A mode of its own (*Town life* on the title, `?story=town`): you live over the post office as yourself, with a few parcels a day and the rest of the day yours: hook-fishing, lost things, a bench, a stove, suppers by invitation, a room and a stray. The clock waits at dusk; bed ends the day. All seven days are built, with an ending in five versions and a picture postcard; it stays a test until the owner has played the week. Plan: `docs/plans/L1-town-week.md`; rules: `src/sim/town.ts`; it runs on story mode's engine.
42. **L2 — Town life: five more things to do.** One new activity a day from Tuesday to Saturday, each of which stays: letters of your own, bottles in the canal, a garden, night walks with fireflies, and an hour's work (three small games). Something waits each morning, something is there for your hands by day, and there is a reason to stay up. Plan: `docs/plans/L2-town-activities.md`; rules: `src/sim/town.ts`, `src/sim/townwork.ts`.
43. **L3 — Town life without an end (step A built, being play-tested).** *Town life* on the title (`?story=life`). Days are made from the seed; the mail is the daily job; five skills with six levels and three moves are learned in lessons from townsfolk, each lesson about real knowledge with a model of what is talked about; hearts, coins, a crate, tools, requests, birthdays, events, and a collection book. Fish are fought, tea is timed. No energy bar; a season is 14 days. Plan: `docs/plans/L3-town-life.md`; rules: `src/sim/living.ts`; content: `story/life/`; bots: `src/sim/livingcheck.ts`.
44. **L4 — Doors and hands (built, to be play-tested).** In Town life: a bench of 68 recipes in six drawers, seven craft skills (five taught by a visitor from another district on their weekday), six interiors, three jobs with questions, ten town projects paid for in bits, a parcel to order for yourself. Tools, wear, day goods, menus and projects share one list of effects (`helps` and `bonus` in `sim/living.ts`). Save v34. Plan: `docs/plans/L4-doors-and-hands.md`.
45. **L5 — Beyond the canal (built, to be play-tested).** In Town life: five other districts open, a post bus with a timetable, seven teachers who live there (goats, boats, the sky, tea, knots, sea angling, drums), a game in time, sea fishing at Fog Point, a daily parcel for further away, and the six interiors as rooms you walk about in (`sim/roomwalk.ts`). No save change. Plan: `docs/plans/L5-beyond-the-canal.md`.
46. **L6 — What a coin is for (built, to be play-tested).** In Town life: six jobs on your own home (39,700 coins; the room gets bigger, seen in 3D), a mail-order catalogue of eighteen pieces of furniture, four ranks of cosiness, and three treats for the whole town that can be had again every week. A bot that does everything every day has something left to save for until about week eight. Save v35. Plan: `docs/plans/L6-what-a-coin-is-for.md`.
47. **L7 — Moves, doors and the Skerries (built, to be play-tested).** In Town life: deeper levels for gliding, the second jump and the dash, four new movement skills, a one-button fish fight, signs on every house you can enter; errands (several visits in a row, `quests` in `living.json`), the first of which opens the Skerries with eight people, three teachers and three rooms. Save v36. Plan: `docs/plans/L7-moves-doors-skerries.md`.
40. **M40 — Story mode.** Rules, writing format, checker, letters, day kinds, skills, story page and a short example (`?story=demo`). The title's *Origin stories* button lists five stories: Ronja's (six parts, thirty days) and one each for Kai, Wilma, Bruno and Siri (six parts, twelve days). Each has its own save slot. Save 29. Skills are a tree with ranks, prerequisites, experience and levels (`sim/storyskills.ts`, `data/storyskills.json`). Cut scenes and countdowns are part of a scene (`sim/stage.ts`). How to write one: `docs/story-writing.md`.
41. **M41 — Three more animals, teaching, five challenges** (without the plan's swing, put off by the owner). Puffin, owl and reindeer, each with a way to be won (`land`, `creep`, `trail` in `sim/animals.ts`), a matchup and a use at your heel; an animal with a full page teaches its trick to another; a challenge for every district, with `weather` and `from` (where the day begins) in `tasks.json`. Free play only. Save 30, protocol 39.

*Next:* M42 onwards in `docs/plans/G1-gameplay-plan.md`; co-op catch-up (`docs/plans/F1-free-play-and-co-op.md`) waits for the owner.

## Risks, open questions and Claude Code notes

The biggest risk is networked physics (two-person carry and throws), so it is built at M3–M4 and kept host-owned.

### Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Two-person carry feels bad online | Core co-op verb fails | Host owns the item; guests see their hand follow with prediction; prototype at M4 before more content |
| Public Nostr relays slow or down | Players can't join | Trystero lets you swap strategy; fall back to MQTT or a self-hosted ws-relay on a free tier |
| Strict NATs block P2P | Some friends can't connect | Cloudflare TURN relay |
| Mixed asset kits look inconsistent | Cheap look | One palette texture, one toon material, one outline width for all models |
| Browser GPU limits | Low fps on laptops | Draw-call budget, instancing for props, district streaming |
| Scope creep | Never finishes | Milestone gates; no new feature until the current one's "done when" passes |

### Open questions

- Town name and district names.
- Is the pet companion also available in co-op, or solo only?
- Should a day's Stamps carry over in a lighter form (e.g. a "favourite Stamp" slot)?
- Music: commission, CC0 library, or generated?

### Working with Claude Code

- Put this doc in the repo as `docs/DESIGN.md` and add a short `CLAUDE.md` with the rules: `sim/` never imports Three.js; data in JSON; every milestone ends with tests and a deploy.
- Work one milestone per session: ask for a plan first, review it, then implement.
- Test multiplayer locally with two browser windows plus Chrome DevTools network throttling before testing across networks.
- Keep a `CHANGELOG.md` so each session starts by reading what changed last time.
