# M12 — Busy days: plan (for review)

> **Superseded** by `docs/plans/roadmap-enrichment.md` (M12 "Endless days and a purse"). Kept for its analysis.

Requested after the third play test: a solo courier delivered everything in about a minute and then had nothing to do for the rest of a 15-minute day.

**Why it happens.** Every parcel of the day exists at dawn: 8 for a solo courier (12 / 15 / 18 for 2 / 3 / 4). At rank 1 only the Harbour is open, so they are all close together, and nothing new arrives after that. Rank, Stamps and moves make you faster, but the amount of work never grows.

Nothing below is built until this plan is agreed.

## 1. Mail arrives through the day (core)

- About a third of the day's parcels are waiting at dawn. The rest arrive in **waves** about every 90 s (scaled to the day length) until golden hour:
  - the mail boat's horn brings a sack to the post office;
  - townsfolk post new parcels at their counters as their routines take them home.
- A wave is planned from the day seed like everything else (a `wave` time on each planned parcel), so host and guests agree, and the parcels simply appear at that tick.
- A toast says "Mail boat in!" with a count. Gossip tags and the HUD show what is waiting.
- **More work as you grow:** parcels per day scale with the team's rank as well as the number of players. Roughly: solo rank 1 has 14, and each rank adds 3. Two-person parcels scale the same way.

## 2. Reasons to be quick (core)

- **Due times.** Some parcels say when they are wanted: "by noon", "before the café closes". They are shown on the sun clock. On time adds a bonus star's worth of tips; late costs a star. This replaces the urgent trait's fixed "before noon" with a due time per parcel.
- **Chain bonus.** Deliveries within 30 s of the previous one build a streak (×1.2, ×1.4, up to ×2 tips), shown next to the clock.
- **Close up early.** Once the bag is empty, no wave is left and the day's star target is met, the post office bell offers "Close up early": the day ends, and unused daylight becomes bonus Warmth. Finishing fast is rewarded instead of leaving you idle.

## 3. Something to do between waves (pick any)

- **Lost-address parcels** (from the M11 plan): only a hint ("for the one who fixes clocks"). Ask around in chats to learn who it is; one or two a day.
- **Letterbox round:** red letterboxes in each open district fill up during the day. Empty them and bring the letters to the post office for a small Warmth bonus.
- **Favours:** a townsperson asks you in a chat to fetch something from someone else ("Could you get my glasses from Halla?"). These are parcels created by a chat, with friendship as the reward.

## Data and code

- `DayPlan.parcels[].wave` (tick when it appears; 0 = dawn) and `due` (fraction of the day, optional). Old plans without these behave as today.
- The sim spawns a parcel when `tick >= wave` (a `waves` event per wave). There is no new message type: guests learn about a parcel from the snapshot and the event, as today.
- Scaling moves to `src/data/` (parcels per player count and per rank).
- Save: none of this needs a schema change unless Favours are kept across days (not planned).

## Tests (done when)

- A solo 900 s day by the bot still has undelivered mail arriving after the first 5 minutes, and the last wave arrives before golden hour.
- Waves are identical on host and guest; a late joiner sees the parcels already spawned.
- Due-time and chain bonuses are scored as described; late costs a star.
- "Close up early" appears only with an empty bag, no waves left and the target met, and it ends the day with the bonus.
- Playwright: a wave arrives (toast and new beacons), and close up early leads to the results screen.

## Questions for review

1. **Waves:** mail through the day as above (recommended), or keep everything at dawn and just add more parcels?
2. **Close up early:** yes (recommended), or always play to sunset?
3. **Between waves:** which of lost-address parcels, letterbox round and favours? (Recommended: lost-address parcels and the letterbox round now, favours later.)
4. **Day length:** keep 15 minutes, or shorten it to 10 (more waves per minute, faster sessions)?
