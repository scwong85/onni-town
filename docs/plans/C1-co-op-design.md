# C1: making co-op fun (research and design proposal, for review)

Status: research and plan only. Nothing here is built. Written 2026-12-16 after reading `docs/plans/F1-free-play-and-co-op.md`, `F2-free-play-enrichment.md`, `M4-co-op-verbs.md`, `M23c-wilma-bruno.md`, `docs/HELP.md` §15, `src/sim/{world,carry,dayplan,stamps}.ts`, `src/data/{couriers,stamps}.json`, plus outside research (section 3).

Assumption from the brief: each player can bring **any of the five couriers** (Ronja, Kai, Wilma, Bruno, Siri) **or the custom free-play courier** (your own rank, gear, pets, looks, an equipped book of 8 Stamps, and the kit verbs of any couriers you hired).

## 1. Short version

Today's co-op is **parallel solo play in the same town**. The verbs that need a partner exist (hand over, pass a two-person parcel, throw and catch, boost jump, ping), but almost nothing in the scoring, the Stamps or the couriers' kits *rewards* using them. The chain, the Stamp book, the pets and the kit verbs are all per player. The one team Stamp (Quarterback) is the only Stamp of 215 that mentions a teammate.

The plan, in one line each:

1. **Assists.** Every hand-off, catch, boost and relayed parcel pays *both* players. This makes the partner verbs the best way to earn, not an optional extra.
2. **Crew chain.** A second, shared chain that any courier can extend, kept alongside each player's own. The team earns a crew multiplier by passing the work around.
3. **Every courier gets a "give" and a "take".** A verb that makes a teammate better, and a verb that gets better because a teammate is near. This is the pair-synergy table in section 5.
4. **Crew Stamps.** A small set of Stamps that only do something with a teammate (range-based, like Shepherd rank III), so a 2–4 player book has team-shaped choices. The custom courier slots these in like any other Stamp.
5. **Mail that needs the team.** Relay mail (legs), group orders (several parcels, one door, a time window), rendezvous (two recipients) and rooftop or canal mail that only makes sense with Siri, Kai or a boost.
6. **Quick-chat and pings.** Cheap communication, because Overcooked-style coordination only works if players can say "mine", "throw to me", "need a hand".
7. **Fair scaling for mixed teams.** A free-play custom courier with a fresh book must not be a passenger next to a Wilma with a full kennel.

Build order (section 8): assists and crew chain first, because they change what every existing verb is worth without new content, then pair synergies and Crew Stamps, then team mail, then quick-chat.

## 2. What co-op is today (verified in the code and docs)

**Reachable how.** Only through a `?room=` link, and only on the free-play day (`?mode=endless`). Rounds are solo. The title has no Host or Join button. Protocol v29.

**What works.** Host-authoritative sim, guest prediction, interpolation, up to 4 couriers over WebRTC. Guests send their free-play book in their profile and the host checks it (`sanitizeFree`, F2). Mail volume scales with players (`SCALING` in `dayplan.ts`):

| Players | Parcels | Two-person parcels | Stars for a 3-star day |
|---|---|---|---|
| 1 | 8 | 1 (goes on a hand cart) | 18 |
| 2 | 12 | 2 | 28 |
| 3 | 15 | 3 | 36 |
| 4 | 18 | 4 | 44 |

**Partner verbs that exist.**
- Hand a parcel to a teammate; pass one end of a two-person parcel (tether 2.6 m, speed x0.65, no glide).
- Throw and catch (aim assist toward a teammate within about 40° and 24 m; catch with Interact; a 0.25 s press buffer for latency).
- Boost: stand still holding Interact and a teammate who jumps next to you goes about 4 m up (jump speed 13.5).
- Ping: point out a recipient.

**Co-op hooks already in the sim.** `Quarterback` (a teammate who catches your throw gets +1 star), Shepherd rank III (pets' jobs work for teammates within 5 m), `dialoguePause` and `onBreak` (the day waits only while *everyone* is held), `SCALING`, and M24's "tough tips go to each player" field.

**What is per player, with no team layer.** The chain (`chainLinks`, `chainEnds`), the Stamp book and its perks, pets, kit verbs, tips and coins. `Stamps` have `scope` of `personal` (191) or `either` (24); none is `team`.

**Mismatch with the kits.** Most kit verbs are *self*-powered: Kai's Aim and Juggle, Ronja's Route and Express, Bruno's Tower and Ram, Siri's Drop-off, Wilma's Dispatch. In co-op they have no partner angle (the Dispatch board even puts Wilma "on a break" while it is open, so she is out of play for the others), and Quarterback is the only throw that credits the catcher.

## 3. What other co-op games teach (and the limits of this research)

Source note: the page fetches were blocked by this session's network allowlist (`game-wisdom.com`, `superjumpmagazine.com`, `meeplemountain.com`, `pcgamesn.com` all failed with DNS errors). Everything below comes from **search-result summaries only**, not from reading the articles, and I did not find a rigorous design analysis for several of the games. Treat it as direction, not evidence. Nothing here depends on a single claim.

- **Overcooked and Moving Out: the level forces the talk.** Coverage describes Overcooked's kitchens as built to *break plans* so players must improvise and talk, with roles swapped on the fly, failure spread across the team, and timers that stop players settling into fixed roles ([PC Gamer on Overcooked](https://www.pcgamer.com/uk/overcooked-review/), [Super Jump](https://medium.com/super-jump/overcooked-how-design-creates-teamwork-ed55215261b2), [GMTK on Overcooked](https://amara.org/subtitles/1kyGmzeQjsv6/en/3/download/How%20Overcookeds%20Kitchens%20Force%20You%20to%20Communicate%20%20Game%20Makers%20Toolkit.en.vtt)). Moving Out copies the formula around carrying furniture, and reviewers found its inconsistent controls the weak point ([Game Informer](https://www.gameinformer.com/review/moving-out/moving-out-review-packed-with-frustration)); its sequel's developers used "does it make the players communicate more?" as a test for new mechanics ([GamesRadar](https://www.gamesradar.com/uk/moving-out-2-is-more-brilliantly-chaotic-removal-work-fun-but-now-with-more-silliness/)). **Lesson for us:** our two-person carry is already the Moving Out verb; the *mail* should force coordination, not only the verbs allow it, and the carry must feel reliable first.
- **Deep Rock Galactic: unique roles let designers build content knowing what the team has** ([Game Wisdom](https://game-wisdom.com/critical/creating-compelling-coop-design), via the search summary). Community guides say its best synergy is "dynamic role fulfilment and complementary utility", not fixed builds ([guide](https://www.xmodhub.com/info/?p=31098); informal). **Lesson:** our five couriers are already distinct roles; the missing half is mail and rewards that *assume* a mixed crew.
- **Risk of Rain 2: stacking snowballs, and whoever falls behind gets left behind** ([GamesRadar](https://www.gamesradar.com/au/risk-of-rain-2-is-the-best-co-op-game-you-arent-playing)). **Lesson:** free play lets a veteran with a full book join a new player. Crew effects should lift the *team* to a floor, not widen the gap.
- **Slay the Spire 2: separate builds, shared threats, a few co-op-only cards.** Reports agree each player keeps their own deck and rewards, with some multiplayer-only cards (for example one that gives allies energy), and a Mega Crit lead said co-op "won't fully shine" until it has mechanics, enemies and relics designed for teamwork ([PC Gamer](https://www.pcgamer.com/games/roguelike/slay-the-spire-2-multiplayer-co-op), [PC Gamer opinions](https://www.pcgamer.com/games/card-games/slay-the-spire-2-opinions/), [PCGamesN](https://www.pcgamesn.com/slay-the-spire-2/co-op-impressions)). One source said relic sharing is disputed; I did not resolve it. **Lesson:** this is exactly our position: independent books plus a thin layer of team-only content, and the thin layer is what makes it feel like co-op.
- **The quarterback (alpha player) problem.** Designers argue the harm is one player taking others' decisions away, that fixed roles can *make it worse* because the role tells everyone the "correct" play, and that shared strategy plus enough *execution-level* decisions per player is the reliable remedy; personal goals also dilute a bossy player's authority ([Justin Gary](https://justingarydesign.substack.com/p/the-quarterback-problem), [Meeple Mountain](https://www.meeplemountain.com/articles/benching-the-quarterback-how-to-deal-with-alpha-players-in-co-op-games/), [Alpha-Player Problem](https://moontower.substack.com/p/the-alpha-player-problem)). A three-player study found asymmetric roles and *concurrency* engage everyone, and that "separation gates" (one player blocked while another works) frustrate ([Chalmers thesis](https://odr.chalmers.se/bitstreams/93a94a8e-f8ee-4827-a2e5-d960aee3a0cf/download), search summary). **Lessons:** this is a real-time game, which suits concurrency; avoid designs where a player waits on a partner (the day-waits-for-everyone rule and shop pauses are our separation gates); give each courier something only *they* can do so nobody can micromanage the whole town.

## 4. Diagnosis: why current co-op would feel flat

1. **No team stake.** Stars, tips, chain and Stamps are all personal, so the best plan is to split up and play two solos. The shared "stars for a 3-star day" is the only link, and it does not show *how* you helped.
2. **Partner verbs cost time and pay nothing extra.** A hand-over costs both players a beat. Nothing pays for it, so players skip it.
3. **Kits do not meet.** Kai's Aim and Juggle ignore a partner; Bruno's Tower and Ram are solo power; Wilma's pets only help teammates at rank III with a 7-Stamp commitment.
4. **Mail is not team-shaped.** Only the (few) two-person parcels need a partner, and a solo player gets a cart for them, so the *loop* is the same.
5. **No shared feedback.** Nothing on screen says "we did that together", which is the moment players retell.
6. **Mixed power.** A custom courier with a thin book beside a fully built one has no crew mechanic that closes the gap.
7. **Waiting.** One player in a shop, evening screen or Stamp choice holds the day for everyone (separation gate).

## 5. Proposal

### 5.1 Assists: the partner verbs pay both players

One rule: **when a parcel changes hands between couriers, the courier who delivers it records an Assist for the courier who gave it**. Both get the reward, paid when the parcel is delivered (so it cannot be farmed by passing back and forth: only the last hand-off before a delivery counts, and a parcel can pay an assist once).

| Partner action | Today | Proposed |
|---|---|---|
| Hand-off to a teammate | Nothing | Both +1 link on their own chains; the giver gets half the tip of the parcel |
| Throw caught by a teammate | Quarterback only | The thrower gets +1 star (non-Kai too); a throw into the arms of the recipient still counts as Air Mail |
| Boost jump | Nothing | If the boosted player delivers within 6 s, the booster gets +1 Warmth |
| Two-person carry delivered | Tips only | Both get the tip, plus a "Duet" +1 star |
| Relay (several hands) | Nothing | Every courier in the chain of custody gets a share |

Why: it makes the partner verbs the best money in the game, without adding a verb, and the only data needed is "who last held it before the deliverer" (the sim already tracks `holder`/`holder2`).

### 5.2 Crew chain

Each player keeps their own chain. Add a **crew chain**: any delivery by any courier within the crew window (longer than a personal window, for example 12 s against 8 s) extends it. It gives a **crew multiplier** (x1.0 up to x2.0, by links) on top of personal multipliers.
- **Passing keeps it alive.** A hand-off or catch resets the crew window, so a relay can keep the chain going across a canal while no one has delivered yet.
- **Separation rule:** being held (Stamp choice, shop) does not stop the chain for the others, but *pauses the held courier's share*, so nobody is punished for a break.
- **Team-wide feedback:** a crew chain ribbon on the HUD with each courier's colour, and a shared "x2.0 swell" stinger that the music already has for solo.

### 5.3 Pair synergies for the five couriers

Every courier gets a **give** (makes a teammate better) and a **take** (gets better near a teammate). They are built from verbs that already exist so most are small.

| Courier | Give (what they do for the crew) | Take (what a teammate does for them) |
|---|---|---|
| **Ronja** | **Post slot for the crew:** her letterbox throw (4 m) delivers any teammate's small mail too, and her chain's every-3rd-link bonus also tips the crew chain. | **Back-up satchel:** teammates can drop a small parcel into her 2-slot satchel (hand-off) and she delivers it with First-class. |
| **Kai** | **Conveyor:** his throws never hurt fragile mail for a teammate to catch, and a caught Perfect gives the catcher a one-shot catch-extend (Quarterback made basic). | **Target practice:** a teammate who stands still with Interact held becomes a Perfect-zone target; he gets Long-shot bonus to them. |
| **Wilma** | **Kennel for hire:** her pets' errands also serve a teammate within range (Shepherd rank III made basic at half strength); the goat takes the other end of any two-person parcel. | **Pack mate:** a teammate who rides alongside lets one pet "mind" them, doubling that pet's speed. |
| **Bruno** | **Heavy lifter:** pulls a two-person parcel with any partner or alone and, in co-op, takes a teammate's parcel into his stack from up to 3 m (Heave in reverse). | **Spotter:** a teammate who runs ahead and pings clears a Ram path (breakable obstacles are marked and cost no stack drop). |
| **Siri** | **Lift:** her Boost gives a teammate a gale-dash charge as well as height. | **Landing spot:** a teammate on the ground below a drop-off turns it into a hand-off, so she can drop to a friend, not only to the recipient. |

Pairs that fall out of this, and how a **custom free-play courier** meets them (it has your 8 Stamps and any hired kit verbs):

| Pair | What they can do together |
|---|---|
| Kai + Siri | Throw to a Siri who is in the air, who drops it on the recipient: a two-courier "alley-oop" for far or rooftop mail. |
| Kai + Bruno | Bruno stacks, Kai throws from the stack's top: the stack becomes ammunition. |
| Bruno + Wilma | The goat and Bruno take both ends of a two-person parcel, freeing the other couriers. |
| Ronja + anyone | Ronja as the "sorter": everyone hands small mail to her, she delivers in a Route, the crew chain stays alive. |
| Wilma + Siri | Pets fetch mail, Siri delivers rooftop mail; Wilma's Dispatch board sends a pet to wait under Siri's drop. |
| Custom + any | The custom courier brings **Crew Stamps** (5.4) so it fills whatever the crew lacks. |

### 5.4 Crew Stamps (the custom courier's way to meet the team)

Add a Stamp `scope: 'crew'` with **range and condition**, in the same style as Shepherd rank III (a 5 m radius). Examples:
- **Tailwind (common):** teammates within 6 m run 5% faster.
- **Safety Net (common):** a teammate's dropped parcel within 4 m goes back to their hands instead of the street.
- **Spotter (uncommon):** pings last longer, and a teammate that delivers a parcel you pinged gets +1 star.
- **Group Order (rare):** while 2+ couriers are within 6 m, tips x1.1.
- **Standby (rare):** a courier held at a Stamp choice, shop or dialogue still contributes half to the crew chain.
- **Rescue Line (uncommon):** a courier who falls in the canal or is stranded is pulled back to your side.

Rules: they cost one slot like any Stamp (F2c's 8 equip slots), cannot stack, and in a solo run are not offered. They give the custom courier a *job* in the crew without a kit verb, and they give every player a reason to bring one.

The shop already highlights roles the book lacks (M25). Extend it to **the crew's** missing roles, so the second player sees "your crew has no safety" and picks accordingly. It also helps the quarterback problem: the screen suggests, the player decides.

### 5.5 Mail that needs the team

Mail is where Overcooked forces coordination, so add team-shaped parcels (in the day plan, only when 2+ players):
- **Relay mail:** a parcel with 2–3 legs ("pick up at the harbour, hand to someone at the market, deliver to the hill"). Each leg is a different courier; the tip is split and the whole route gets a bonus if the time is short.
- **Group order:** three parcels for one door that pay a bonus when all arrive within 20 s.
- **Rendezvous:** two recipients far apart who each need a parcel in the same minute.
- **Rooftop and canal mail:** only reachable with a Siri drop or a Kai throw, or a boost jump; solo players get a cart or a long walk instead.
- **Heavy parcels beyond Bruno:** large ones that need two hands even for him.

Keep `SCALING` for volume, but cap team mail at about a third of the day so a crew that prefers solo play is still allowed to.

### 5.6 Communication tools

- **Quick-chat wheel** (hold a key, tap the stick): "Mine!", "Throw to me", "Need a hand", "Going to the hill", "Wait for me", plus 4 emotes. Shown as a bubble above the courier and a chip on the Deliver-to card (it pairs with the new Pick up card).
- **Ping everything:** extend the recipient ping to a parcel, a sender, a spot ("meet here"). A pinged parcel becomes the other courier's Deliver-to target.
- **Team readout** on the HUD: a small "who is carrying what" strip, so you can plan a hand-off without asking.
- **Co-op-aware card:** the Deliver-to / Pick up card shows when a teammate is closer to the same parcel ("Aino is nearer"), so two couriers do not both walk to the same sender.

### 5.7 Pacing, fairness and waiting

- **Never hold the whole day for one player.** Replace "day waits only when everyone is held" with: the *held* courier's own clock and chain wait, and the day runs for the others (a held courier is invulnerable and parcels held in hand stay fresh). A day with all four held still waits. This removes the biggest separation gate.
- **Ready-up evening.** The evening screen is per player; the next day starts when all are ready, with a 30 s nudge. Dawn picks are simultaneous.
- **Mixed power.** Crew effects that scale with the *lowest* equipped book: a common crew bonus (for example, +1 star on any assisted delivery) is the same for everyone, so a new player always helps.
- **Offer bias.** Stamp offers in co-op include one Crew Stamp per draft, and the offers lean toward roles the crew lacks (the research doc's earlier proposal).
- **Scaling.** Keep the table in section 2. Add +10% to the star target for each *extra* courier whose hired kit and book overlap, so four Kai-style throwers do not trivialise it.

### 5.8 Rewards and memory

- **Crew awards** at the end of the day, positive only: "Best Hand-off", "Longest Relay", "Crew chain x2.0". No leaderboard of who delivered most.
- **Album page for crews:** a post-stamp per pair of couriers (for example Kai + Siri: "Alley-oop"), unlocked by doing the pair's signature move 5 times.
- **Crew ladder** (the earlier research's idea): when co-op returns to rounds, a separate crew ascension so mixed teams are not locked to one player's solo level.

## 6. What to avoid

- **A "right" role per courier.** Fixed roles signal a correct play and invite bossing. The give/take table is a menu, and every courier can still deliver alone.
- **Forced waiting.** A courier standing still for a partner is the worst moment in co-op. Every co-op rule above is built to be concurrent.
- **Punishing the weak link.** The crew chain pauses a held player's share; it does not break.
- **Hidden rules.** The assist reward must show on screen each time (a floating "+1 assist" on both couriers), or players will not learn it.

## 7. Technical notes

- **Authority.** All of 5.1–5.5 is sim state on the host (the sim stays pure: no DOM, no `Math.random`, seeded). Guests see events (`assist`, `crewChain`) in the snapshot, so the HUD and effects stay a render concern.
- **Data.** Crew Stamps and relay mail live in `stamps.json` and `parcels.json`; pair synergies are Stamp-like `effects` with a new `scope: 'crew'` and a `range` field, folded in a `teamPerks(players)` step next to `perksOf`.
- **Save and protocol.** `scope: 'crew'` and relay parcels need a protocol bump; the free-play save does not change shape (Crew Stamps are ordinary Stamp ids), so no save migration is expected for 5.4. A crew award tally (5.8) would be new save data.
- **Latency.** Assists depend on "who last held it". The host owns that, so a 150 ms guest cannot cheat or lose credit; the visual of a hand-off should show on the giver instantly (as throws already do).
- **Bots.** The paced balance bot (M25) plays solo. For co-op, run 2–4 bots with different couriers and report assists per minute, crew chain length and the stars gap between a full book and a fresh one. This is the main check on balance before any human play test.
- **Tests.** Vitest for assist crediting (one parcel, one assist, no pass-back farming), crew chain windows, the held courier's share, `teamPerks`; a loopback net test for a hand-off with 150 ms; a Playwright smoke of two pages (host and guest) doing a relay.

## 8. Order of work

| Step | What | Size | Done when |
|---|---|---|---|
| C1a | Assists (5.1) and the "who is carrying what" strip | S–M | Two bots swap a parcel and both are credited once; the HUD shows "+1 assist" on both |
| C1b | Crew chain (5.2) and the held-courier rule (5.7) | M | A relay across the canal keeps the crew chain alive; a held courier does not stall the day |
| C1c | Give and take per courier (5.3) | M | Each of the five has a tested give and take; three pairs in the table work end to end |
| C1d | Crew Stamps and the crew-roles shop highlight (5.4) | M | The custom courier, with no kit verb, can fill a missing role |
| C1e | Team mail (5.5) | M | A 2-player day contains a relay and a group order; solo days are unchanged |
| C1f | Quick-chat, pings and the nearer-teammate card (5.6) | S–M | Two players can ask for a throw without voice chat |
| C1g | Crew awards and album page (5.8); balance bots | S | Report on a 2-player and 4-player mixed crew |

Per CLAUDE.md: one step per session, plan reviewed first. C1a and C1b come first because they make the *existing* verbs worth using before new content is added.

## 9. Questions for you

1. **Rounds or free play first?** Co-op is only reachable in free play today. Do you want C1 to stay in free play, or start bringing rounds into co-op (the F1 "team run")?
2. **Crew chain: shared or on top?** I proposed a shared chain alongside each personal chain. The alternative is one chain per crew only, which is simpler to read but takes away a solo-style flow. Which do you prefer?
3. **Should a solo player lose anything?** Every proposal is co-op-only. Is it fine if Crew Stamps and relay mail never appear in solo, or should a pet stand in?
4. **Assist rewards: stars, tips or Warmth?** I used stars and links. Warmth also unlocks places, so it can make co-op the faster way to restore the town; do you want that?
5. **Quick-chat: how much?** A short wheel, or free text? Free text needs moderation if rooms are public; the link-only room avoids that today.
6. **Mixed power:** is a fixed floor (everyone helps equally on an assist) enough, or do you want crew scaling that handicaps a stronger book?

## 10. What I could not check

- The four most useful design articles could not be fetched (network allowlist), so section 3 rests on search summaries only; several claims are second-hand.
- I read the sim for how hand-offs, throws and chains work, but did not run a two-player session; the "flat" diagnosis in section 4 is from reading, not from playing.
- Whether a shared chain and the held-courier rule are safe for the guest's prediction is untested; the net layer's loopback tests do not cover them.
- No numbers here (windows, ranges, bonuses) are tuned; they are starting values for a balance bot to test.
