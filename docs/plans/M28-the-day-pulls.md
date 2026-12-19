# M28: The day pulls toward the evening

Status: built 2026-12-19 (agreed as written). One fetch wish every night (the cat, if it is your only pet with a wish list, every night). Written 2026-12-19 after play test 2 of the evening loop (M27).

## What the play test showed

| Finding | Read |
|---|---|
| Home is opened every evening, unprompted. | The evening pulls. Keep it. |
| Finds are picked up by chance while delivering; nobody goes looking. | The day does not pull toward the evening. The pin chip and the 🎁 gift-givers do not change where you go. |
| Evenings are "the usual chores": pet care, craft when possible. | Fine, but routine. Over many evenings it could feel like a checklist. |
| The pin chip went unnoticed on a phone. | It shows (checked at 844×390, top left), but only once something is pinned, and nothing happens when a find counts toward it. |
| A phone has no Map button. | Confirmed: the touch pads are Jump, Interact, Throw, Drop, Sled, Dash and Send. The map, and so the ✦ finds and 🎁 marks, cannot be opened on touch at all. |

The designer picked **fetch wishes** (a pet asks for something from the day) as the fun one, and suggested **town favours that reward materials**.

## Steps

1. **A map on phones.**
   - A small Map button on the touch layout (above the settings gear, bottom left), sending `Button.MAP` like the M key and the pad's Back button.
   - The today chip (step 2) is tappable on touch and opens the map too.
   - Tests: e2e on a phone-size touch page: the button opens and closes the map.

2. **One "today" chip, and it reacts.**
   - The pin chip becomes the chip for the day: tonight's fetch wishes (step 3) first, then the pinned project. It shows whenever there is either, so a fetch wish always gives it something to say.
   - Picking up something that counts flashes the chip and says so in a toast: "🐾 Feather for Miu!" or "🧶 1 more wool for the armchair (2/3)".
   - Pinning gets easier to find: after crafting or cooking something, the bench suggests pinning the next thing you can't afford yet.

3. **Fetch wishes (the core of the milestone).**
   - Each evening, each pet at home may wish for one **thing from the day** instead of a care: a find or a gift, chosen per pet from data (`home.json` `fetch`). Examples: the cat wants smoked fish or a tuft of wool; the corgi a stick of driftwood; the pelican a shell; the goat wild flowers; the seal sea glass.
   - The wish is **known in the morning**: the morning card says "💭 Miu wishes for a tuft of wool tonight (the Hill has plenty)", using the material's `at` weights to name where it turns up. The today chip carries it all day.
   - The find spots get a nudge so a wished-for find is always on the day: if the day's scatter has none of that kind, one find is swapped to it, in a district that has it.
   - At home, the Pets tab shows **Give 🧶** on that pet once it is in the bag. Giving it uses the item and pays the big bonus (+4 ♥, against +2 for a care wish), with its own reaction in the room: the pet carries it to its bed or plays with it.
   - Seeded from the day (no save change: "given" goes in tonight's `cared` list, like a care).
   - At most one fetch wish a night across all pets for the first few evenings, so it is a treat, not a shopping list.
   - Tests (unit): the wish is the same in the morning and the evening; a day with a fetch wish always has that find; giving pays once and uses the item; no wish for a kind the pet's data lacks.

4. **Favours that give materials (free play).**
   - Favours and gather quests can carry `reward.mats` in `quests.json`: Elsa (bees) gives honey, Juho (net) and Bram (tackle) smoked fish, Veikko (carver) driftwood, Lumi (tinker) sea glass, Aino (baker) a jar of jam, and so on, 1 or 2 each.
   - On free-play days the materials go into the day's bag (shown in the quest's thanks line and the toast); round days keep their coins and Warmth only.
   - Tests (unit): a free-play favour adds its materials to the bag; a round favour does not.

5. **Less chore (small).**
   - Care buttons collapse to one **Cuddle** per pet once its wish is done or given, so the Pets tab is the wish first and the routine second.
   - Docs: HELP, CHANGELOG; e2e: the morning names a fetch wish, picking it up flashes the chip, giving it at home pays the bonus.

## Not in this milestone

New materials, Bruno's bench and the other couriers' evening activities, visitors, co-op finds. All wait for the next play test: does a fetch wish change where you walk?

## Play-test questions for after

- Did you change your route for a pet's wish?
- Did you open the map on your phone during a day?
- Does the Pets tab still feel like chores?
