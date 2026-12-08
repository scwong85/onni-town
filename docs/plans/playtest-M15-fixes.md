# Play-test fixes after M15

From the user's play test after M15 (2026-12-08). Five points. The sixth bullet was empty.

## 1. A pet won't take a small parcel while you carry a heavy one
**Cause:** `findInteraction` (`src/sim/parcels.ts`) only offers "let your pet carry it" and "slip it in your satchel" while the parcel in your hands can be thrown. Heavy parcels, two-person parcels on the cart and alive ones can't be thrown, so with one of those in your hands the pets and the satchel are never offered.
**Fix:**
- Offer both whatever you are holding.
- The two-person carry with a friend stays as it is: there, Interact means "set it down together".
- The goat still can't take a two-person parcel while you push another on your cart. One cart, one goat cart: that rule is unchanged.

## 2. The goat should carry the heavy things
**Today:**
- Pets carry only light parcels (what can be thrown), plus the goat's two-person parcel.
- A light parcel goes to the first pet with room that isn't the goat, and to the goat only if the others are full.
- Heavy single parcels (net bundle, toolbox, clock, …) go to no pet at all.

So with a corgi and a goat, the corgi takes whatever you hand over, and nothing goes to the goat unless it is a sofa-sized parcel.

**Fix:**
- **The goat:** pulls a two-person parcel, or carries one heavy parcel. Light ones too, but only when no other pet has room.
- **The others:** light parcels only, as now. The corgi and seal never take heavy ones.
- **The prompt names the pet** that will take it: "Hitch the Net bundle to your goat", "Let your corgi carry the Jam".

(If what you saw was something else, a two-person parcel drawn on the corgi for example, tell me what it was and I'll chase that too.)

## 3. You can't put down what isn't in your hands
**Today:** Drop (G / B) only drops what you hold. A parcel on a pet, in the satchel or on the cart stays there until it is delivered, so there's no way to give up on one you don't want, say one for someone at the far end of the map.

**Fix, two parts:**
- **Drop with empty hands** sets down what your pets and satchel carry, one parcel per press, newest first, at your feet. The prompt says so: "G: set down the Jam (corgi)".
- **Return to sender** from the delivery list. Each row gets a ✕, or press Drop on the focused row with a pad. The parcel goes back to its sender's counter, or the post office for mail-boat mail, from wherever it is. A friend (or you, later) can still take it. No penalty: it simply isn't yours any more. Quest parcels can't be returned, only dropped.

Both are sim actions (a new `RETURN` input with the parcel uid), so guests do the same.

## 4. Funny and unhinged parcels
Ten new parcel types in `src/data/parcels.json`, unrelated to anyone's job. Each has its own model and goes to anyone (no `recipient` and no usual senders), at about the weight of an everyday parcel. Existing traits only, so no rule changes:

| Parcel | Traits | Note |
|---|---|---|
| 40 left shoes | heavy | "No right ones. Don't ask." |
| A suspiciously warm egg | hot, fragile | it's warm. It's an egg. |
| Portrait of a goose, signed by the goose | fragile | |
| A box marked DO NOT OPEN: BEES | alive, secret | it hums |
| One enormous spoon | heavy | two metres of spoon |
| A rubber chicken (with a love letter) | secret | |
| Grandma's spare teeth | urgent | express, obviously |
| A haunted accordion | alive | escapes like the kitten, wheezing |
| A jar of Fog Point fog | fragile | needs the coast road |
| Unlabelled meat, still moving | alive, cold | "It's fine." |

Each also gets a line in the pickup toast from its sender, e.g. "Please. Just take it."

## 5. Unhinged gossip and townsfolk being weird
- **Gossip:** about 25 new lines in `dialogue.json` `gossip`, mixed in with the cosy ones, each naming a real townsperson. For example:
  - "Aino talks to her sourdough. Last week it talked back."
  - "Rasmus has been sorting the same letter since Tuesday. He says it keeps moving."
  - "Greta smoked a fish so long it became a different fish."
  - "Nobody has ever seen Pastor Leo blink."
- **Pair chats:** eight new absurd pair chats (two townsfolk who meet on their routines).
- **Odd activities:** a few new routine stops on quiet townsfolk, each drawn with an existing pose, for example:
  - "glaring at a seagull" (look-out pose);
  - "reading a book upside down" (reading);
  - "practising a speech to a fence" (chat gestures);
  - "walking a fish on a lead" (wander, with a fish prop).
- **Passers-by greetings:** add six odd ones, e.g. "Have you seen my other shoe? Either one."

No sim changes in 4 and 5 except the content. Routines change, so `tools/layout.py` reruns and every walk is still checked.

## Tests
- **Vitest (`playtest5.test.ts`):**
  - holding a heavy parcel, a pet takes a light one and the satchel a small one;
  - the goat gets the heavy parcel and the two-person one, the corgi the light one;
  - Drop with empty hands unloads the newest pet or satchel parcel;
  - return to sender puts it back at the counter or the post office, also for a guest online;
  - quest parcels can't be returned;
  - every new parcel has a model and turns up in plans;
  - every gossip line names a real townsperson.
- **Playwright:**
  - put the jam on the corgi while carrying the net bundle;
  - return a parcel from the delivery list.

## Review
Agreed: both ways to give up a delivery, no penalty for returning, the goat takes heavy and two-person parcels, no sixth point.

## As built
- As planned. `petTakes` and `petFor` route heavy and two-person parcels to the goat and light ones to the other pets first; `nextKept` fixes the unload order (satchel, then the last pet slot, then the newest parcel).
- Return to sender is a sim input (`Button.RETURN` plus `InputFrame.target`), so guests use it online; the input packet grew to 12 bytes (protocol v12).
- The new test caught a bug: the Return edge was read after `buttonsPrev` was updated, so it never fired. It is now read with the other edges.
- The Playwright check returns a parcel from the corgi through the ✕ instead of carrying the jam and net bundle; the heavy-plus-light case is covered in Vitest.

## Questions for review
1. **Dismissing a delivery:** both Drop-with-empty-hands and Return to sender from the list (recommended), or only one?
2. **Returning a parcel:** no penalty (recommended), or lose a little Warmth, so mail isn't skipped freely?
3. **The goat:** heavy single parcels too (recommended), or only two-person ones as now (just fix who gets what)?
4. The last bullet of your list was empty. Was there a sixth point?
