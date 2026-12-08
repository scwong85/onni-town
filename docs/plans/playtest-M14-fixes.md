# Play-test fixes after M14: plan

From the play test after the M13 fixes. Each item says what was found in the code and what will change.

## 1. No talking while pushing a cart
**Found:** `findInteraction` (`sim/parcels.ts`) returns nothing to talk to while you hold a two-person parcel, and a parcel on your cart counts as one.
**Fix:**
- On a cart, talking works as with any parcel in your hands.
- With a real two-person carry (two couriers on one sofa), it still doesn't, because Interact there means "set it down together".
- **Test:** Vitest checks that a courier with a sofa on their cart, standing next to a townsperson, gets a Talk prompt and opens a chat.

## 2. Tracking every parcel you are responsible for
**Found:**
- The prompt follows only the parcel in your hands.
- Parcels on a pet, in the satchel or on the cart under the one you hold get a 3D marker over the recipient, but nothing on screen when that person is out of view.
- The map (M) already marks all of them.

**Fix:**
- **Delivery list:** a small card under the purse, always on while you carry anything. It has one row per parcel (hands, cart, satchel, each pet). Each row shows:
  - an icon for where the parcel is (✋ 🛒 🎒 🐾);
  - the parcel and who it is for;
  - where that person is now ("fishing at the canal steps");
  - the due time;
  - the distance, with a small arrow pointing their way, relative to the camera.
- **Edge arrows:** when a recipient is off screen, a small arrow on the screen edge points to them, tinted per row.
- With a controller, D-pad ▲ cycles which row is "followed". The followed row gets a brighter arrow and is the one the prompt talks about.
- **Test:** Playwright gives the corgi two parcels and puts one in your hands, then checks that the list shows three rows with three edge arrows.

## 3. Talking to someone who is walking
**Found:** only townsfolk standing at a stop can be talked to (`townNow().talkable` leaves out walkers). Someone walking past with a quest **!** can't be stopped.
**Fix:**
- Walkers can be talked to (from a little further, 2.2 m, since they move).
- When a chat starts, the walker stops and turns to you for as long as it lasts. After it, they hurry to where their routine says they should be (render only, at 1.5× walking speed) and carry on.
- Their sim position keeps following the routine, so host and guests stay in step. Deliveries to them also work while they hurry back, because handing over checks the sim position as now.
- **Test:** Vitest finds a walking townsperson with a quest, talks to them and takes the quest. Playwright checks that the walker stands still during the chat.

## 4. Pets move like toys
**Found:** a pet is one rigid model that hops: the whole group bobs on a sine wave and turns toward where it is going.
**Fix (render only):**
- **Rigs:**
  - the cat, corgi and goat get four legs, a head and a tail;
  - the pelican gets two legs, wings, a bill pouch and a head;
  - the seal (a Blender model) gets a flipper and tail sway on its existing nodes, or a re-export with named parts if they are merged.
- **Animation** from the pet's speed:
  - a walk or trot cycle with a gait per kind (corgi short and quick, goat bouncy, pelican waddle, seal humping crawl, cat slink);
  - idle: sit, look around, tail wag, scratch, the pelican preening;
  - carrying: head up, slower;
  - a little hop when it catches something, and a spin when you come back to it.
- Facing turns smoothly, with the body banking into turns.
- **Test:** a render test checks that every pet kind builds its rig and moves its legs over a walk cycle.

## 5. More than one pet at a time
**Found:** the save holds one `pets.chosen`, the sim keeps one pet per courier (`petOf` is the owner's id), and the renderer keeps one pet view per owner.
**Fix:**
- **How many come along:** one pet at rank 1–2, two from rank 3, and three at rank 5. Gear: a "pet harness" (courier supply) adds one more.
- **Choosing:** the wardrobe gets "Taking along" with a tick box per pet you own.
- **Abilities stack.** For example, the corgi carries two and the pelican catches throws. Each pet follows at its own offset behind you so they don't bump into each other.
- **Sim:** pets get an id (owner + slot). A parcel's `petOf` becomes the pet's id, and pet logic handles each pet in turn.
- **Save v5:** `pets.chosen` becomes `pets.along: string[]`, with a migration from v4 (the chosen pet becomes the one taken along).
- **Protocol v10:** the profile carries the list, and snapshots carry the pet id per parcel.
- **Test:** Vitest covers the migration, the rank limits, and a corgi plus a pelican together (one carries, one catches). Playwright: tick two pets in the wardrobe, and both follow the next morning.

## 6. Results screen won't scroll with a controller
**Found:** the pad layer only moves focus between buttons. The results card scrolls, but its only buttons are at the bottom, so the top can't be read with a pad.
**Fix:**
- In any open panel, the right stick scrolls its scrolling area.
- D-pad ▲/▼ scrolls too when there is no button in that direction, instead of wrapping.
- Focus moves keep the highlighted button in view.
- The help line and the settings list say "right stick: scroll".
- **Test:** Playwright opens the results with a long list, then uses the mock pad: the right stick scrolls the card down and D-pad ▲ scrolls it back up.

## Order
1, 3 and 6 are small. 2 is medium. 4 is medium (mostly modelling). 5 is the biggest: save, protocol and sim. All of it is one round, with tests, CHANGELOG and a PR; I merge only on your go-ahead.

## As built
- **1. Cart talk:** with the cart (or anything but a two-person parcel held alone), Interact talks or shops when someone is near. Pushing the cart, you can chat and take on quests.
- **2. Delivery list** (`ui/deliveries.ts`): one row for each parcel you answer for (✋ hands, 🛒 cart, 🎒 satchel, 🐾 pet), with the recipient, what they are doing, how due it is, and an arrow and distance. Recipients off screen get a tinted arrow on the screen's edge. R or D-pad ▲ follows the next row, which gets highlighted with a brighter arrow. The prompt at the bottom still names the parcel in your hands, not the followed row. D-pad ▲ does nothing while a Stamp draft is waiting (its ◀▲▶ pick a Stamp).
- **3. Walkers:** walkers can be talked to within 2.2 m (2 m for others). The walker stops for the chat, then catches up on its route at 1.5× walking speed. Rendering only; the sim's routine timing is unchanged.
- **4. Pet movement** (`render/pets.ts`): each pet is a small rig with legs, tail, ears and a head that move. Each kind has its own gait: the corgi trots, the cat slinks, the goat bounces, the pelican waddles and the seal galumphs. Pets sit while you stand still; the corgi wags, the pelican preens, and they lean into turns. The seal pup is built from primitives now, not the Blender model.
- **5. Several pets:** 1 pet at rank 1–2, 2 at rank 3–4, 3 at rank 5. The pet harness (courier supply, 900 Coins, from rank 2) adds 1, up to 4. Pets follow at fixed spots behind you (`PET_HEEL`). A parcel rides a goat if it is a two-person one, otherwise the first pet with room. Save v5 (`pets.along`, migrated from `chosen`), protocol v10 (profile `pets`, pet slot per pet and parcel in snapshots).
- **6. Pad scrolling:** the right stick scrolls an open panel. D-pad ▲/▼ scroll at the ends instead of wrapping. The play test found a second cause: the full-screen panels (`.screen`) did not scroll at all on short screens, by pad or by touch. They scroll now, keeping their card centred when it fits.
- **Tests:** 217 Vitest (new `playtest4.test.ts`: cart talk, walker talk, pet limits and the v4→v5 migration, corgi + seal slots and spacing, two pets for a guest online). Playwright, 37: two pets come along and the delivery list has a row for each parcel (R moves the highlight), and the right stick scrolls the results on a short screen.
