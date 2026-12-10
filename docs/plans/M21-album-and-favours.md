# M21 — The Album and favours

**Status: done 2026-12-10.** Agreed with the recommended answers to every question below and built in the slices of section 6 (PR #44, then #45 for slices 2–4, then the balance check). Section 7 lists where the build differs from this plan.

M20 was "Look and feel" (graphics PRs 1–10). M21 picks up the milestone that `runs-and-couriers.md` called "M20 Album". That plan's milestones were renumbered when the graphics work took the M20 slot.

## Why this, and why now
- The save has recorded the album since M17: parcels delivered, best stars, the first courier, day cards and Festivals. Players can't see any of it yet. Only the Stamp album (Graphics PR 9) is on screen.
- Quests were paused in M17. Rounds have no side jobs. Hilda's and Torsti's stories, and the "Hilda's letter" event, have waited for "favours reworked for rounds" since M19.
- After this, the roguelite plan in `runs-and-couriers.md` is complete.

## Done when
- From the title, the Album opens with five tabs: Parcels, Favours, Stamps, Days and Couriers. Each tab shows what this save has recorded. Anything not yet found shows as a silhouette or "???" with a hint.
- On a round day, a townsperson can offer a favour. Taking it, finishing it before sunset and getting the reward works for a bot, and the favour shows in the Album after a reload.
- A v11 save migrates to v12 and keeps everything the album already recorded.
- Vitest covers the album records, favour planning (deterministic from the day seed) and the migration. A Playwright test opens every Album tab and finishes one favour. The build deploys.

## 1. The Album screen (`src/ui/album.ts`)
The title's "Stamp album" button becomes **Album**. Today's Stamp album moves in as one tab.

| Tab | Shows | Data |
|---|---|---|
| **Parcels** | One page per region: Town, then Fog Point. Each card has the parcel's model, times delivered, best stars, and who delivered it first, on which round and day. Undelivered parcels show as a dark silhouette with "?". Counter: "41 of 63 delivered". | `album.parcels` (adds `day` to `first`) |
| **Favours** | Every favour, grouped by who asks. Each shows done or not, how often, and the first courier to do it. The story chapters (Hilda, Torsti) sit at the top as a chain of letters. Read letters open as today's letter view. | new `album.favours` |
| **Stamps** | Today's Stamp album and seals page, unchanged, except that an unfound combo shows "???" with a one-line hint instead of a blank seal. | `meta.combos`, new `hint` on each combo in `stamps.json` |
| **Days** | Day cards, Festivals and between-day events seen, each with its art or icon. Unseen ones are greyed with their name hidden. | `album.cards`, `album.festivals`, new `album.events` |
| **Couriers** | Per courier: portrait (from PR 7), highest ascension, best round score, wins, rounds played and Festivals won. | `meta.couriers`, adds `festivalsWon` |

**Parcel pictures.** One hidden WebGL renderer draws each parcel model once into a 96 px snapshot, cached for the session. The card under the cursor, or with pad focus, turns slowly; reduce motion turns this off. Recommended over a live 3D grid: 63 live models is too heavy on phones.

Pad and keyboard navigation follow the existing `data-nav` grid. The tabs are reached with LB/RB, as in Settings.

## 2. Favours on round days (`src/sim/favours.ts`)
Today's quests (`quests.json`, 23 of them) were sized for 15-minute days. Favours are the same data, trimmed to fit a 3-minute day.

- **Which kinds:** favour (fetch one thing), lost-address (the riddle parcel) and gather (2–3 pickups nearby). The letterbox round becomes a 3-stop gather. Story chapters: see section 3.
- **When:** from day 2, the day plan may add one favour. The chance is 50% on days 2–4 and 0% on the Festival day. Hilda's letter (section 3) makes it certain for the next day. It is drawn in `planDay` from the day seed, so host and guest agree.
- **Where:** the giver is a townsperson inside the day card's districts. Their spot is chosen so that the whole favour fits in about 60 s of walking (a distance budget measured on the route graph).
- **Taking it:** talk to the giver (a "!" over them, on the map and on the edge arrows). The offer uses the round's dialogue pause from M19a. A favour parcel goes in the delivery list with its own tint.
- **Reward:** coins, plus Goodwill on Goodwill runs, about a 2-star delivery's worth (the balance tools check this). An unfinished favour costs nothing, and its pickups vanish at sunset.
- **Stamps:** two new commons reward favours: *Good Neighbour*, +coins for each favour, and *Errand Runner*, favour parcels count for the chain. Both are measured with the Stamp value table before they ship.
- **Couriers:** Wilma's pets can fetch gather pickups. Kai can throw a favour parcel to its giver. No new rules are needed; both use the existing signatures.

## 3. Stories and Hilda's letter
- **Hilda's letter** (the between-day event planned in M19b): the next day is sure to have a favour, its reward is shown now, and it pays 50% more.
- **Story chapters** (Hilda 1–4, Torsti 1–4): after each round win, the next unread chapter becomes a special favour in the next round's day 2–3, offered by its teller. Finishing it gives its letter (the old quest letters, unchanged) and records it in `album.favours`. Torsti's chain needs the coast road on the day card; until then, Hilda's chapters come first.

## 4. Save v12 and protocol
- `album.favours: Record<id, { done: number; first?: { courier; round; day } }>`, `album.events: string[]`, `album.parcels[*].first.day`, and `meta.couriers[*].festivalsWon`.
- `run.favour?`: the favour promised by Hilda's letter, so a resumed round keeps it.
- `run.storyNext?`: the next story chapter, when one is due.
- Migration v11 → v12 fills the new fields with empty values. `festivalsWon` starts at 0, because the old album doesn't record who won a Festival. Existing `first` records keep no day.
- Rounds are solo, so the protocol doesn't change. The favour runs through the same world code as the old quests, so it works the same with guests.

## 5. Tests
- `tests/m21-album.test.ts`:
  - album records after a bot day: a parcel's first delivery has its day; events and Festivals won are recorded;
  - favour planning is deterministic and fits the distance budget for every giver;
  - a bot finishes each favour kind on a round day;
  - Hilda's letter forces tomorrow's favour;
  - a story chapter follows a round win;
  - v11 → v12 migration.
- e2e "M21: album and favours": opens the Album from the title and visits every tab, saving screenshots to `E2E_SHOTS`. It also takes and finishes a favour in a fixed-seed round (pad and touch).
- Balance: one grid run with favours on, to check that they don't move win rates by more than about 5 points.

## 6. Slices (each its own PR)
1. **Album records and save v12.** Records, migration and tests. No UI yet.
2. **Album screen.** Tabs, parcel snapshots and combo hints.
3. **Favours sim.** Planning, the world integration and Stamps.
4. **Favours UI.** The "!" marker, offer, delivery list and results line; Hilda's letter; story chapters.
5. **Balance check**, docs and deploy.

## 7. As built: differences from this plan
- **Album, Parcels tab:** grouped by size, not one page per region, because the parcel data has no region.
- **Album, tabs:** chosen by click, Tab-order or the `data-nav` grid. LB/RB don't switch tabs yet.
- **Reward:** 8 Warmth toward the day's target, plus 40% of the old quest's coins. Goodwill is not paid directly; Warmth feeds it through the day's target, as for any delivery.
- **Errand Runner:** +4 Warmth per favour, and favours come 25% more often. Counting favour parcels for the chain did little when a day has at most one favour. *Good Neighbour* is as planned (+15 coins).
- **Budget:** 150 m of straight-line walking from the giver through each stop and back, not a route-graph measure. Givers are everyone in town that day, not limited to the day card's districts, and Fog Point favours are out of reach.
- **The "!":** hangs over the giver and shows on the map, from the same quest marks as M14. The edge arrows still point only at parcels, and a favour parcel has no tint of its own in the delivery list yet (the quest log names it).
- **Run fields:** `favourDay` (the day Hilda's letter promised), with `story` and `storyDay`, instead of `run.favour` and `run.storyNext`. A chapter waits for a later round if its people aren't in town on its day.
- **e2e:** the favour test plays with the keyboard; pad and touch use the same chat and interact paths already covered by the M14 and M10 tests.
- **Balance:** `tests/balance/favours.bal.ts` plays the same rounds twice with the typical bot (the grid's seeds and Stamp ranking): once taking every favour and Hilda's letter, once ignoring them. Over 120 rounds each (five couriers, A0 and A5, 12 seeds), wins went from 29.2% to 33.3%, +4.1 points, inside the ~5 the plan allowed. Single cells move by up to 25 points either way at 12 seeds, which is noise. Favours help Ronja, Bruno and Wilma a little. Siri and Kai find fewer favours that fit their day, and a favour costs them slightly. Output: `docs/balance/favours.txt`.

## Not in M21
- The chain-lock and mystery parcels.
- The parade, lost tourist, stampede and photo-op happenings.
- Co-op rounds.

## Questions for review
1. **Favour frequency:** a 50% chance of one favour on days 2–4 (recommended), one favour every day from day 2, or only when a day card or Hilda's letter asks for one?
2. **Reward:** coins plus Goodwill (recommended), coins only, or a free Stamp pick (stronger, closer to a "side room" in other roguelites)?
3. **Story chapters:** one chapter after each round win (recommended), or unlock them by ascension level?
4. **Parcel pictures:** cached snapshots that turn on focus (recommended), or flat icons only (cheaper; no 3D in menus)?
5. **Favour Stamps:** add *Good Neighbour* and *Errand Runner* (recommended), or ship favours without Stamps first and add Stamps after a play test?
