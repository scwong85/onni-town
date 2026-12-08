# M16 Hand-off effect

From `runs-and-couriers.md` section 7, agreed as the first slice. Delivering should *feel* like something: a beat of impact, a stamp, coins rolling in, a chain that sings, and a recipient who reacts to what you brought.

There are no rule changes beyond one small, additive one: flourishes add a little to the tip. Everything else is render, UI and audio. Today's day loop, save (v5) and co-op stay as they are.

## 1. Sim: flourishes (pure, deterministic)

`deliver()` in `src/sim/world.ts` records which flourishes a delivery earned. Each adds a small part to the tip (+10% of the base tip each), shown as `tipParts.flourish`.

| Id | Line shown | When |
|---|---|---|
| `warm` | "Still warm!" / "Still cold!" | a hot or cold parcel at ≥ 90% temperature quality |
| `perfect` | "Not a scratch!" | a fragile parcel at full condition |
| `early` | "Before noon!" / "Right on time!" | an urgent parcel, or one with a due time, delivered on time |
| `chain` | "Chain ×N!" | the 3rd link and up |
| `far` | "All the way from Fog Point!" | far mail |
| `golden` | "Golden hour!" | delivered in golden hour |

- The flourish text lives in `src/data/flourishes.json` (content in JSON).
- `DeliveryRecord.flourishes?: string[]` is an optional field. Delivery records reach guests as reliable JSON events, so this needs no protocol bump and no save change.

## 2. The moment of delivery (render and UI only; it never touches sim state)

**Impact:**
- **Hit-stop:** about 70 ms in which only the *render* freezes: the courier's and NPCs' animation clocks and the particles. The sim keeps running, so solo and online stay one code path.
- **Camera punch-in:** a short ease toward the recipient and back, about 0.4 s.

**Stamp, confetti and lines:**
- **The DELIVERED rubber stamp:** a big red ink stamp slams onto the screen, tilted, with the stars inked under it. It fades after about 1.4 s. Zero stars gets a friendly "Delivered… ish" stamp in a softer colour.
- **Confetti:** about 60 particles in the parcel's own colours (read from its model's materials) burst from the hand-off point and fall with a little drift. One reusable pool, so no allocation per delivery.
- **Flourish lines:** they pop up under the stamp one by one, like a combo list. Each comes with a little "+N 🪙".

**Coins and the chain:**
- **Coins roll up:** the purse counts up to the new total, with a soft tick per step (capped at about 1 s).
- **Chain meter:** the existing "next ×1.2" line grows into a proper meter.
  - It shows the current multiplier (×1.0 → ×2.0) and a draining bar.
  - Each link raises the delivery jingle's pitch.
  - At ×2.0 the meter glows, the music adds a layer (a brighter melody and a soft shaker), and your scarf glows.
  - When the timer runs out: a soft descending "aww" and the meter fades. Never a fail sound.

## 3. Recipients react to the item
After the hand-off, the recipient holds the parcel for about 2.5 s and reacts, then it disappears as now.

The reactions are data, in `src/data/reactions.json`:
- per parcel id;
- otherwise per trait;
- otherwise a default.

The render code provides a few building blocks.

**Poses:**

| Pose | Movement |
|---|---|
| `lift` | hold it up high, a little hop |
| `hug` | hold it close, sway |
| `cradle` | slow careful rock |
| `blow` | lift it to the face |
| `shiver` | quick jitter |
| `recoil` | jump back |
| `play` | hold it out and bob to a beat |

**Particles:** hearts, steam, notes, bees, petals, fog, sparkles, shoes.

**Sounds:** squeak, slurp, meow, buzz, the cello phrase, accordion wheeze, chime.

**Generic reactions by trait:**

| Trait | Reaction |
|---|---|
| Alive | hug + hearts |
| Fragile | cradle |
| Hot | blow + steam |
| Cold | shiver |
| Secret | a quick look around |
| Otherwise | lift + sparkles |

**About 12 signature reactions:**

| Parcel | Reaction |
|---|---|
| Cello | play: notes and a short synth cello phrase |
| Box of bees | recoil: bees swarm around them, buzzing |
| Rubber chicken | squeak, the chicken squashes |
| Haunted accordion | it plays itself: notes and wheeze |
| Soup | slurp + steam |
| 40 left shoes | the shoes spill out around them |
| Kitten | hug, meow, hearts |
| Bouquet | hug + petals |
| Jar of fog | fog puffs out |
| Warm egg | cradle; a little chirp |
| Spare teeth | lift, a happy chime |
| Wedding cake | lift, hearts and confetti |

## 4. Options and tuning
- A **"Reduce motion"** setting turns off the hit-stop, the camera punch-in and screen shake, for comfort. The stamp still shows.
- Volumes follow the existing music and sound setting.

## 5. Tests
- **Vitest:**
  - flourishes for crafted deliveries (warm soup, a perfect fragile parcel, a chain of 3, far mail, golden hour);
  - each flourish adds its tip part;
  - every parcel and trait resolves to a known reaction and pose;
  - `reactions.json` and `flourishes.json` only name poses, particles and sounds that exist.
- **Playwright:**
  - deliver a parcel and see the stamp, the flourish lines, the coin roll and the reaction (screenshot);
  - make a 5-link chain and see the meter at ×2.0;
  - "Reduce motion" turns the camera punch-in off;
  - no console errors.

## Review
Agreed with the user:
- **Music in M16.** The recommended CC0 and public-domain set from `docs/music.md` replaces the procedural loop: town, busy afternoon, golden hour, night and results, Fog Point, snow and title. The ×2.0 chain swell fades in a brighter layer on top.
- **Flourishes:** +10% of the base tip each.

## Questions for review (answered above)
1. **Music:** the downloaded CC0 and public-domain tracks (see `docs/music.md`). Add them in M16 alongside the effect (the ×2.0 swell would then fade in a second track or stem), or keep the procedural music for now and bring the tracks in with M17's day phases and shop screen?
2. **Flourish tips:** +10% each (proposed), or flourishes for show only, no tip change?

## As built
- **Sim:** `flourishesFor()` in `src/sim/world.ts`, text in `src/data/flourishes.json`. `DeliveryRecord.flourishes` and `tipParts.flourish` are optional fields, so there is no protocol or save change. Each flourish adds `round(base × 0.1)` (all of them together are rounded once). The results screen's tip breakdown shows them as "style".
- **Stamp and lines:** `src/ui/handoff.ts` (`#handoff`), only for your own deliveries. Zero stars gets the soft "Delivered… ish". It shows for about 1.4 s plus 0.22 s per line, then fades.
- **Coins and the chain:** in `src/ui/hud.ts`. The purse rolls up over at most 1 s, with a tick at most every 45 ms. The chain meter shows the current ×, the next ×, and a draining bar. At ×2.0 it says "max!" and the bar shines. A chain running out plays `chainAww()`.
- **Render:** `src/render/reactions.ts` holds a pool of 60 instanced confetti pieces in the parcel model's own colours, and 48 reaction sprites. `Character.holdPose()` has eight poses: the plan's seven plus `peek` for secret parcels. Hit-stop: `draw()` runs the animation clocks at dt 0 for 70 ms; the camera and the sim keep going. Punch-in: `FollowCamera.punch()` eases about 16% closer and back over 0.4 s. At ×2.0 a soft glow sits at your scarf.
- **Reactions:** `src/data/reactions.json` has 12 signature reactions by parcel, five by trait, and a default. The lookup is in `src/ui/reactions.ts`. Sounds are in `src/ui/audio.ts` (`reactionSound`).
- **Music:** `Music` in `src/ui/audio.ts` now plays looped `<audio>` tracks through Web Audio, cross-fading (about 0.6 s) by situation. The situations, in order of priority:
  1. title (the morning screen, Grieg);
  2. night (day ended);
  3. shop (a shop panel open);
  4. Fog Point;
  5. golden hour;
  6. festival (market day);
  7. snow;
  8. busy (afternoon, from 55% of the day);
  9. town.

  The waves and gulls stay underneath. The ×2.0 swell adds a +6 dB high shelf and a quiet shaker; there are no separate stems. The nine tracks come to 8.6 MB (Vorbis q1–2), loaded only when first needed.
- **Reduce motion:** a Settings checkbox (`onni.settings.reduceMotion`). It turns off the hit-stop, the punch-in and the stamp's slam and line pops.
- **Not done:** the Holberg Suite recordings (one is downloaded, the other was refused by Commons rate limits), and the Apple Cider victory fanfare. Neither has a use until M17's festival and round ends.
