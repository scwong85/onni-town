# M14 — Quests and more townsfolk: plan

From the agreed roadmap (`roadmap-enrichment.md`).

## Quests (`src/data/quests.json`)

A townsperson with a quest for you shows **!** over their head. Chat with them and the quest is the conversation, ending in two replies: take it on, or "not today".

| Kind | What you do |
|---|---|
| Favour | Fetch something from another townsperson and bring it back ("Could you get my glasses from Halla?"). Some have a due time. |
| Lost address | A parcel with only a hint ("for the one who fixes clocks"). Chat with anyone while you carry it and they tell you who it is. |
| Round | Empty the red letterboxes of a district (walk up to each), then bring the letters back. |
| Gather | Pick flowers (or shells, or herbs) at marked spots and bring them back. |
| Story | A chain of 3–5 of the above for one townsperson, each step unlocked by friendship hearts and the step before, ending in a lore letter. |

- Rewards: Coins, friendship, and lore letters for story chains.
- Quests last the day: one not finished by sunset can be taken again another day. Finished quests and letters are saved (save v4), so a story chain picks up where it left off.
- Up to three active quests per courier. Each courier takes their own; in co-op anyone can help carry a favour parcel.
- Quest log: Tab, or the 📜 button. It lists active quests and their steps, finished quests, and the letters to read.

## More townsfolk

Six new townsfolk with routines, conversations and quests: family of the current ones, and an old friend of the missing postmaster who starts the main story. Plus two **visitors** off the ferry, each in town on some days (from the seed) with a quest of their own.

## Lore

The old postmaster, Ragnar, left town the winter the mail boat stopped coming, and nobody knows why. The main story chain (from the new townsperson Hilda) and the letters found on rounds hint at the lost mail routes, which M15's regions open.

## Data and code

- `sim/quests.ts` (pure): which quest a townsperson offers a courier, quest progress, rewards. Quest parcels are added to the day like stream mail (the `mail` event), so guests get them without a new message. Progress travels as events (`quest`).
- Profile gains `questsDone` (the host offers the right step of a chain). Visitors are in town when the day plan lists them.
- Save v4: `quests: { done: string[] }`, `letters: string[]`.

## Done when

- Each quest kind works solo and online.
- Quest progress (done quests, letters) survives a reload.
- A bot finishes a favour, a lost-address parcel and a round.

## As built

- Townsfolk: Hilda (the retired sorter, Old Town; the main story), Juho (Eino's son), Rasmus (Halla's nephew), Elsa (Saga's grandmother), Lumi (Ilmari's granddaughter, Old Town), Veikko (the woodcarver, on the Hill). Ferry visitors at the south row of the Harbour: Marit (the travelling bookseller) and Albin (the bird-watcher), each in town on half the days. A visitor's `requires: "visitor:<id>"` is met by `planDay` adding that entry to the day's restored list, so every "who is in town" check works unchanged.
- 17 quests (`src/data/quests.json`): 5 favours, 4 lost addresses, 1 round, 3 gathers, and Hilda's chain of 4 (each step needs the one before and one more heart with her), with 3 of Ragnar's letters. A townsperson's odd job comes on about 60 % of days (from the seed); a story step is offered whenever it is unlocked.
- Steps are `carry` (a quest parcel waits with its sender, as stream mail does, and anyone can carry it), `visit` (walk up to each spot) and `back` (talk to the giver again). The thanks are spoken by whoever the last step ends with.
- The sim keeps each courier's quests; clients rebuild a quest book from `quest` events (the host sends its own in the welcome), which drives the ! and ?, the spots, the riddle on a parcel and the quest log.
- `tools/layout.py` now keeps townsfolk walks and passers-by clear of the shop stalls.
