# M18 Couriers

The third roguelite milestone (`runs-and-couriers.md` sections 3, 4 and 9). Four new couriers join Ronja: Kai, Wilma, Bruno and Siri. Each has a signature rule, a drawback, a starting kit, Stamps of their own, a look, a way of moving, and a challenge parcel once a round.

**Agreed with the user before planning:**
- All five couriers are open from the start, with no unlocking. This answers Q5 of `runs-and-couriers.md`.
- The plan is written and built in one go, then merged. There is no separate review stop.
- Balancing waits until everything is in. The numbers here are first guesses.
- Each courier must be distinct, with their own flair and flavour, in look and in animation.

Everything new in the sim is plain data and pure rules, seeded like the rest. The looks and animation are render only.

## 1. The couriers

Data lives in `src/data/couriers.json`: the name, title, colours, the signature and drawback lines, the starting kit, the look and the animation style. Rules live in Stamps (`stamps.json`): each courier has one **signature** Stamp (`innate`, always on, never offered), and the signature's effects are new `Perks` stats.

| | Ronja, the Postie | Kai, the Pitcher | Wilma, the Shepherd | Bruno, the Hauler | Siri, the Skyrunner |
|---|---|---|---|---|---|
| **Signature** | First-class: every 3rd link +1 star; the satchel holds 2 (as in M17) | **Air Mail:** a parcel thrown to within catching reach of its recipient counts as delivered. A throw of 10 m or more earns "Long shot!" | **Pack:** 4 pet slots. **Send** (X / LB): a pet carrying a parcel trots off and delivers it by itself | **Tower carry:** up to 2 more parcels stacked on the one in hand. Pulls two-person parcels alone (no cart). Heavy parcels don't slow him | **Drop-off:** let go of a parcel in the air above its recipient and it is delivered. Glide, double jump, wall kick and gale dash from the start |
| **Drawback** | none | No cart (can't take a two-person parcel alone). Can't throw heavy parcels (as everyone) | Can't carry heavy parcels in her own hands. Walks 10% slower | No glide (the shop sells it). Throws reach 3 m at most. A dropped stack scatters | One parcel at a time: no satchel, no stack |
| **Kit** | glide | Postal Pigeon (throw +40%, catch +30%), the aim arc | a corgi | Strong Arms | Wax On (glide +15%) |
| **Colour** | rose `#d9506a` | sky blue `#2f8fd6` | meadow green `#5a9e4b` | rust `#c8762e` | violet `#7b5cd6` |

**The aim arc:** while Kai charges a throw, the arc it would fly is drawn on the ground as dots (render only, from the same `aimThrow` the sim uses).

**Remote deliveries:** a delivery by throw, by a pet sent off, or by a drop-off opens no dialogue, so the courier keeps moving. The stamp, flourishes and coins still show. `DeliveryRecord.via` says how it went: `'throw' | 'pet' | 'drop'`.

**New flourishes:** "Long shot!" (Air Mail from 10 m), "Good dog!" (a pet sent off), "Special delivery from above!" (a drop-off). They are content in `flourishes.json`, like the others.

## 2. Their Stamps (about 10 each)

All are simple `Perks` stats, and copies stack. Courier Stamps carry `courier`, so only that courier is offered them and they wear the courier's colours.

**Kai:**
- Fastball (common): throw 25% further.
- Quick Release (common): a throw charges 40% faster.
- Catcher's Mitt (common): catch from 40% further; a catch keeps the chain going.
- Soft Hands (common): fragile parcels you throw take no landing damage.
- Curveball (uncommon): your throws bend gently toward their recipient.
- Bullseye (uncommon): Air Mail from 8 m or more gets +1 star.
- Trick Shot (uncommon): a parcel thrown while you are in the air pays double tips.
- Long Ball (uncommon): "Long shot!" pays +50% tips.
- Homing Mail (rare): your throws steer hard toward their recipient.
- Pitch Perfect (rare): recipients catch Air Mail from 60% further away.

**Wilma:**
- Good Boy (common): pets trot 30% faster.
- Woolly Socks (common): walk 8% faster.
- Whistle Stop (common): deliveries by a pet sent off tip +25%.
- Adoption Day (common): pets in the shop cost 40% less.
- Pack Leader (uncommon): every pet carries one more.
- Treat Pouch (uncommon): pet deliveries get +1 star.
- Kennel (uncommon): one more pet slot.
- Herding (uncommon): your pets fetch loose parcels lying near you.
- Kind Words (rare): +1 Warmth for each delivery while 3 or more pets are with you.
- Sheepdog Trials (rare): a pet's delivery counts as a link of your chain.

**Bruno:**
- Strong Arms (kit, also common): heavy parcels slow you 25% less.
- Iron Grip (common): fragile parcels take 40% less damage.
- Sturdy Boots (common): hard landings never damage what you carry.
- Shoulder Charge (common): walk straight through crowds.
- Deadlift (common): walk 12% faster while carrying something.
- Warm Hands (common): hot and cold parcels in your stack drift 40% slower.
- Taller Tower (uncommon): +1 stack height. No cap.
- Steady (uncommon): dropping the stack sets it down neatly, with no damage.
- Big Mail Bonus (uncommon): large, heavy and two-person parcels tip ×2.
- Forklift (rare): tips +10% for each parcel in your stack when you deliver.
- Removals Van (rare): two-person parcels give +2 Warmth.

**Siri:**
- Kite String (common): glide 20% faster.
- Featherfall (common): hard landings never damage what you carry.
- Slipstream (common): the gale dash goes 25% further.
- High Dive (common): a drop-off from 4 m or more gets +1 star.
- Updraft (uncommon): every delivery launches you into the air.
- Cloud Nine (uncommon): one more jump in the air.
- Sky Mail (uncommon): drop-offs tip +50%.
- Hot Potato (uncommon): hot and cold parcels don't drift while you move fast.
- Express Lane (rare): a delivery made in the air is always on time.
- Tailspin (rare): a wall kick gives the gale dash back.

**Only usable Stamps (agreed in `runs-and-couriers.md` section 4):** a Stamp can name what it needs (`requires`):
- `glide`: Tailwind, Wax On and Kite String;
- `satchel`: Ronja's satchel Stamps;
- `sled`: the kick-sled ones.

The shop, the dawn pick and the in-day offers skip a Stamp until the courier has what it needs. Bruno sees glide Stamps once he buys the glide skill; Siri never sees satchel Stamps.

## 3. Pets in a round

- **The run gains `pack: PetKind[]`:** pets beyond the first.
  - Only couriers with more than one slot use it: Wilma starts with 4 slots, and Kennel adds more.
  - The shop's pet joins her pack while she has room; for everyone else it replaces the pet.
- **Wilma starts the round with a corgi.**
- **Send (X on the keyboard, LB on a pad, a 🐾 touch button):**
  - The first pet carrying a parcel trots straight to its recipient and hands it over on arrival.
  - It then comes back to heel.
  - While on the errand, the pet takes no new parcels.
  - Only couriers with `petSend` can send (Wilma).

## 4. Challenge parcels (one per round)

- **When:** a seeded day from 2 to 4 (`run.challengeDay`). The parcel arrives at 20–40% of the day.
- **What:** it waits with a sender, glows in the courier's colour and shows on the map.
- **Reward:** done right, with 2+ stars, it opens an offer of three of that courier's own uncommon and rare Stamps.
- **No penalty:** left at sunset it costs no Goodwill (`surprise: 'challenge'`).

| Courier | Parcel | Done right when |
|---|---|---|
| Ronja | Registered letter (small, fragile) | it arrives without a scratch |
| Kai | Signed pennant (small) | delivered by Air Mail from 12 m or more |
| Wilma | Lost lamb (medium, alive) | delivered by a pet sent off |
| Bruno | Grand piano (two-person, heavy, fragile) | carried in his own hands (no cart, no goat) |
| Siri | Kite letter (small) | delivered by a drop-off from 4 m or more above |

## 5. Look and animation (render only)

`Outfit` gains `courier`, and `Character` adds that courier's pieces to the shared courier model. The `Animator` takes a style with numbers and an idle; nothing in the sim changes.

| | Look | Moves |
|---|---|---|
| **Ronja** | the modelled courier, rose coat, a postie cap | as now: the brisk all-rounder |
| **Kai** | sky-blue sports jacket with white trim, cap worn backwards, spiky hair, a catcher's mitt on the left hand | a bouncy, athletic jog. Idle: tosses a ball and catches it. Throwing: a big wind-up that grows with the charge |
| **Wilma** | green dress and cream shawl, a straw hat, braids, a shepherd's crook | an unhurried, swaying walk with the crook swinging. Idle: hand to mouth, whistling for the pets |
| **Bruno** | broad and tall, rust work jacket, beanie, beard, rolled sleeves | a heavy, wide stomp with a low cadence and a side-to-side roll. Idle: a stretch of the arms |
| **Siri** | slim, violet flight jacket, goggles up on the forehead, a ponytail, a long streaming scarf | a light, springy run, leaning forward, with long strides. A flip on the double jump; arms out like wings when she glides. Idle: bouncing on her toes |

The other pieces are drawn the same way:
- **Bruno's stack:** drawn on top of the parcel in his hands.
- **Wilma's pets on an errand:** they wear a little 📨 marker.
- **Siri's drop-off:** the parcel falls with a small parachute puff.

## 6. Flow and UI

- **New run:**
  - A row of five courier cards: colour, name, title, signature, drawback and kit. Pick one, then the usual options.
  - The last courier played is selected.
- **Title:** the best line of each courier played.
- **In the day:**
  - The courier's colours theme the HUD (from M17b).
  - Prompts: "F: stack it (2/3)" for Bruno, "X: send Bob to Aino" for Wilma, and "Let go over Aino" for Siri.
- **Briefing:** a line with the signature, and the challenge on its day.

## 7. Save v8

- **A run gains:**
  - `pack: PetKind[]` (empty for old runs);
  - `challengeDay` (old runs: day 3, or none if past it).
- **Migration:** a migration v7 → v8 adds both.
- **Couriers:** `meta.couriers` already keeps a record per courier.

## 8. Not in M18

These come later:
- Ascension A1–A15, rare unlocks, courier sets (mastery), borrowed badges and legendaries: M19.
- The album screen: M20.
- Kai's Ricochet and Juggler, Wilma's fetch-new-mail Herding, and Siri's Rooftop Route: they need new level work. Simpler Stamps stand in for them (section 2).

## 9. Tests

- **Vitest** (`tests/m18-couriers.test.ts`):
  - each signature in the sim: Air Mail delivers from a throw; a sent pet delivers; Bruno stacks 3 and scatters on Drop; Bruno pulls a two-person parcel alone; Siri's drop-off;
  - the drawbacks: Kai can't take a two-person parcel alone; Wilma can't lift a heavy one; Siri has no satchel;
  - a few Stamps of each courier;
  - the "only usable" filter;
  - Wilma's pack in the shop;
  - each challenge's condition;
  - save v7 → v8.
- **Playwright:** the new-run courier picker starts a round as Kai, the day starts, and the HUD wears Kai's colour. A smoke screenshot of the five couriers side by side, in a dev gallery (`?couriers=1`).

## As built

Built as planned, in one go. Differences and details:

- **Sim:** the signatures and all 41 courier Stamps are new `Perks` stats (`sim/stamps.ts`), applied in `sim/world.ts`, `sim/parcels.ts`, `sim/carry.ts` and `sim/players.ts`.
  - `throwVelocity` (world.ts) is shared by the sim and the renderer's aim arc.
  - Bruno's throw cap allows for the release height (about 1.2 m), so a throw lands within 3 m.
  - `courierOptsFor` gives the sim and the HUD's prompts the same pick-up rules.
- **Stamps a courier can't use are never offered:** `requires: 'glide' | 'sled' | 'satchel'`. Tailwind, Wax On and Kite String need a glide; Ronja's satchel Stamps need a satchel.
- **Challenge day:** drawn from its own seed (`hashSeed(seed, 0xc4a1)`), so the run's other draws are unchanged.
- **Looks (`render/character.ts`):**
  - Props sit on the rig's own parts: Kai's mitt, wristband and ball; Wilma's crook and shawl; Bruno's gloves and lifting belt; Siri's long scarf and knee pads.
  - Siri's satchel is hidden, and her glider wings open where the umbrella would.
  - Wilma wears a headscarf rather than the straw hat. From the game's camera, the straw hat hid her face.
- **Animation (`render/animator.ts`):** each courier has a gait (cadence, bob, lean, stride, arm swing, sway) and an idle that blends in after 1.2 s standing still.
  - Kai: tosses a ball; winds up while charging a throw; reaches up in the air.
  - Wilma: sways; whistles every few seconds.
  - Bruno: dips on each footfall, arms wide; stretches.
  - Siri: leans into a springy run; bounces on her toes; somersaults on an air jump; glides arms out.
- **Drawn as planned:** the stack on Bruno's hands sways as he walks. A pet on an errand wears a 📨 label with the recipient's name. The challenge parcel's glow is in its courier's colour.
- **Not built:**
  - Siri's parachute puff. A drop-off shows the usual confetti and the "Special delivery from above!" line.
  - The `?couriers=1` gallery. The Playwright test screenshots the courier picker and a Kai round instead.
- **UI:**
  - The new-run picker remembers the last courier in `localStorage` (`onni.courier`), not in the save.
  - The title lists the best line of each courier played.
  - The briefing names the courier and shows the signature, and the challenge on its day.
  - Prompts: stacking, Send, Air Mail and Drop-off. Toasts: a pet sent off, a scattered stack, a challenge done or missed. A 🐾 touch button shows for couriers who can send.
  - A pet's errand shows "Good dog!" for the corgi and "Good {pet}!" for other pets.

