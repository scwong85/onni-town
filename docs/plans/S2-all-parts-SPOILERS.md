# Parts 3 to 6, and the other four couriers (SPOILERS: everything)

Status: **being built**, 2026-12-25. The owner asked for all six parts of all five couriers. They stay unspoiled: nothing from here goes into chat, the changelog, commits, PR text or test names. Follows `S0-story-bible-SPOILERS.md` and `S1-part-2-SPOILERS.md`; where they differ, this holds.

## What every part must have
One question that can be said in a sentence, with a deadline; five days, never two of a kind in a row, at most half of them rounds; a piece of the answer each day (`trail`); one run a day with its own shape, winnable without skills by 2 to 6 seconds; one big choice a day at most, each with a `deed` and a price seen the next day; one loss that can't be prevented; a last scene that opens the next part. Nobody dies. Voices: `S0-voices-SPOILERS.md`.

## Ronja

### Part 3, the Skerries (days 11 to 15): "Who put Ragnar's letter in the bag?"
Deadline: Hilda goes out in Bram's boat to look for him on day 15, in any weather. Trail:
1. WHEN was it written? This month: it mentions the yellow light. So he is alive.
2. WHO carries post that has no stamp? The Night Post: thirteen boats, led by Brynja.
3. WHY do they go at night? It is against the law, and it is the only way the islands get medicine.
4. WHAT is in the sack under Hilda's chair? The Skerries' letters. They don't ask for flour. They ask for a doctor.
5. WHERE does he sleep? Never two nights in one place. The tea house over the pass knows more.

| Day | Kind | What happens | Run | Choice |
|---|---|---|---|---|
| 11 | question | Hilda lays forty years of returned envelopes on the counter: who sent them back? Same knot, new string. Ilse's lamp counts boats | Over the islets after a boat with no light | `hilda=told|kept`: that the letter names the yellow light |
| 12 | climb | Brynja on the chapel rock. She won't talk to "Halla's post" | Up the bell rock before the tide, to ring the thirteen in | `boats=open|quiet` is asked, not settled |
| 13 | round | Onni: Rasmus has seen the thirteen as well, and Lindqvist pays for sightings | Rasmus's map, before it reaches the van | `map=burn|give` |
| 14 | hand-over | The sack is opened with the islanders. Gunnar's sister was the one who needed the doctor; she lived, and is lame | Medicine from boat to boat, thrown and caught | `boats=open` (flags by day, slower) or `quiet` (you carry for them) |
| 15 | storm | Hilda goes out. N.P. isn't at the meeting place: he has forgotten it. The loss: she comes home without him | Lanterns lit along the boardwalk ahead of the waves | what you say to Hilda about N.P. (`np=said|unsaid`) |

Last picture: his patched boot, left on Brynja's boat, and in it a tea label from over the pass.

### Part 4, over the pass (days 16 to 20): "Who are the names for?"
Lan, Mei, Wei and Lin are people with ordinary faults: no mystics, no accents. Deadline: the bridge opens on day 20, with a plaque. Trail: who built the bridge; who left the names out; where the Aalto family went (here: they run the noodle stall's back room, and their letter can be answered after all); where Lempi is; who N.P. is.
Days: climb (the shut gate), question (the plaque against Mei's ledger), quiet (Lempi: bossy, underlining, and the pudding dish), hand-over (lanterns over the gorge; the bridge isn't safe yet), storm (the pass in snow, to the hut above it).
Choices: `plaque=names|trade`; `lempi=letter|visit`; `np` pays off. The loss: Ragnar is found, and on that day he doesn't know who Hilda is.
Last picture: Ronja understands who has been walking beside them since day 4, and that he can't tell them why.

### Part 5, Onni itself (days 21 to 25): "Should everybody know?"
Ragnar comes to Onni. He asks if the post is in. The granary ledger with the five signatures: Ilmari wants it burned, Vesa wants to teach it, Lindqvist wants to buy it. Trail: what he did when he had opened the sack; the forty lanterns; what the ninth of December cost him; who sent Hilda's letters back (he did); what Halla has in her drawer.
Days: round (he walks along, and knows every door), question (Ilmari's clock), climb (the ledger is up in the clock tower), quiet (Hilda and Ragnar at the counter, sorting), handover (the town reads it aloud, or doesn't).
Choices: `ledger=read|burned|sold`; `hilda_why=ask|leave`. The loss: the good day ends.

### Part 6, the vote (days 26 to 30): "Who carries the post?"
Eight districts, one vote each. What each votes follows from what was done there: Fog Point (`five`, `lamp`, `boat_hit`), the Skerries (`boats`, `map`), over the pass (`plaque`), Old Town (`old`, `lempi`), the Harbour (`ledger`), the Hill, the cliffs and the Island (deeds of part 1). Lindqvist gets his two minutes, and uses them well.
Days: round (asking for votes), climb (the bells), hand-over (every route brings its ballot in), quiet (the vote), and **the last round**, walked with Ragnar from door to door.
Endings, none marked as the good one: One Post; Coast Line; a League of Routes; the Quiet kept. Then postcards, one for each person whose life was changed.

## The other four
**Not built like this: replaced by `S3-four-couriers-SPOILERS.md` (each has a mystery of their own, no shared days).** Kept for the record.

A courier's story is their own opening, the shared days, and one day in every part that only they have.

| | Opening (1 to 2 days) | Own question | Closest to | In the shared days they alone |
|---|---|---|---|---|
| **Kai** | the final, and the one throw | Can you be more than the worst thing you did? | Torsti, Ragnar | throw what others must carry; the team turns up in part 4 |
| **Wilma** | the village that hands its post over the river | Do you owe forgiveness to people who are sorry? | Mei, Maja | find a name of their own in the third sack; the dog finds N.P. |
| **Bruno** | the last house he emptied | Is "I only carried it" an answer? | Lindqvist, Wilma | carried the sack in part 2, so that day is played from inside the van |
| **Siri** | the morning they left Noa | When is leaving wrong? | Ragnar, Hilda | understand him first, and dislike it |

They already work in Onni in Ronja's story, so in each of these stories Ronja is one of the four in town, and Road 11 is somebody else's news.

## How it is built
**Point 1 was dropped:** `use: ronja` lends places and people instead. The rest is built.

1. **Shared days once.** `story/shared/` holds days any courier can play; `story/<id>/` holds the rest and may replace a scene by id. `tools/story.py` joins them. A new condition `courier kai` allows lines of their own. `you` already is whoever is played.
2. **Skill trees** for Kai, Wilma, Bruno and Siri in `storyskills.json`: the same people branch, two branches of their own.
3. **The title** asks which courier, once there is more than one story. One save slot per story exists already.
4. **The checker** samples when there are too many combinations: it needs coverage by part, or its test will take minutes for each courier.
5. **New for part 6:** a vote counted from facts, and endings that read as postcards.

## Order
Ronja 3, 4, 5, 6; then the shared-days step; then Kai, Wilma, Bruno, Siri. After each part: story checks, runs by bot, films looked at, a browser playthrough, a push.
