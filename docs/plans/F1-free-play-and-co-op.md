# F1: catching Free play and Co-op up to the round game (research and plan, for review)

Status: research. The free-play half was built as F2 (2026-12-14); the co-op half is not built. Written 2026-12-14 after reading `src/main.ts`, `src/net/*`, `src/sim/round.ts`, `src/sim/world.ts`, `src/sim/dayplan.ts`, `src/ui/shop.ts` and the M17 / M24 plans.

## 1. Where the two modes stand today

**How you get into them**
- Rounds are the default. Free play (the "endless day") is reached only by the URL `?mode=endless`; co-op only by a `?room=` link. The title has no button for either, by the M17 decision ("co-op hidden until revisited").
- The *Invite friends* button exists only on the endless day's morning screen, so co-op can only be started from free play.
- The older browser tests (`tests/e2e/smoke.test.ts`) run on `?mode=endless`, so that path must keep working or the tests move with it.

**What Free play has** (the pre-M17 loop, kept alive)
- An endless mail stream, the sun clock, a purse, walk-in shops (outfitter, supply, pets, chandlery, and the new boathouse and lantern shops), gear, pets, friendships, quests, the old rank / Warmth / rank-test progression, one-day Stamp drafts, an evening wardrobe, saves per day, and a 5-minute day.

**What Free play lacks (everything built since M17)**

| Round feature | In Free play? | Why not |
|---|---|---|
| Courier choice, signature kit, styles, subclasses (M18, M22, M23) | No | `courierInfo()` in `src/net/host.ts` only sets a courier when the profile carries `round`; free play sends none, so you are a generic courier with rank moves |
| Ascension, milestones, trophies, courier letters (M19, A2, A6, A7) | No | per courier, written at round end |
| The persistent Stamp book, rare / legendary / keepsake / seal / combo / skills / book pages | No | free play drafts one-day Stamps (`openDraftRound`, only `plan.drafts && !plan.round`) |
| Day cards, Festivals, happenings, surprises, between-day events, Snacks, treasure map | No | `plan.round` only |
| Favours, Hilda's letter, story chapters, the Album, post stamps | No | round only |
| The between-day shop screen | No | free play uses walk-in shops instead |
| Restoration by wins | No | free play restores places with coins and Warmth; rounds restore the next place on a win. Both write the same `save.town.restored` |

Two side effects worth knowing:
- The **walk-in shops** (including the two new region shops) are closed on round days (`openShops` needs `!plan.round`), so they can only be used in free play. In rounds, gear comes from the between-day shop.
- Rank gating (Fell Valley rank 4, Island rank 5, and so on) still applies in free play, while rounds give everyone `MAX_RANK`. Free play therefore plays like a different, older game.

**What Co-op has**
- A complete, tested net layer (protocol v27): host-authoritative sim, guest prediction, interpolation, trystero / WebRTC, TURN fallback, host / guest sessions, co-op verbs (two-person carry, relay throw, boost), per-player pets, gear and rank. `tests/net-*.test.ts` and the M3 e2e cover it.
- It runs the **endless day only**. A guest's profile is sanitised in `sanitize()` (`src/net/host.ts`) and drops `round`, so **guests never have a courier, a Stamp book or skills**. The protocol comment says it plainly: round data is "solo only; never sent by guests".
- Several round rules already know about co-op, but nothing uses them yet: `dialoguePause` (the day waits for one player in solo, runs in co-op), `onBreak` (a player choosing a Stamp is on a break), `SCALING` by player count (parcels, two-person items, stars for three), and M24's "tough tips go to each player (rounds are solo today; the field is ready)". `planDay` for a round hard-codes `players: 1` (`src/sim/round.ts`).
- Rounds keep all run state in one client-side `RunState` (Goodwill, score, coins, shop stock, history, lateMail). That is the real blocker for co-op rounds: there is no notion of a team run.

## 2. What the current game gives us to reuse

1. **`RunState` already has a "Relaxed" mode** (`options.goodwill = false`): no Goodwill, no holiday ending, a win is just a score. A Relaxed run that does not stop at day 5 is, in effect, a better free play.
2. **`profile.round`** already carries `{courier, stamps, skills, snacks}` through the host to the sim, per player. Co-op couriers are mostly a matter of letting guests send it (with validation) and of showing a picker.
3. **The day plan** (`planDay`) already takes `players`, `teamRank` and per-player pets, and the rest of the sim is per-player (`p.courier`, `p.stamps`, `p.drafts`).
4. **The shop screen, dawn pick, day briefing and results** are plain UI over `RunState`; they can be reused per player if each player owns a small run-like record.
5. **Co-op verbs and Wilma's formations / Bruno's ram / the Dispatch board** are designed for teams; they are mostly untested outside the 1-player rounds.

## 3. Options

### Free play

**A. "Relaxed endless run" (recommended).** Free play becomes a run that never ends: pick a courier, take the dawn pick, play day after day with day cards (no Festival finale, no Goodwill, no fail state), Stamp offers, the between-day shop, favours and the Album. It reuses almost everything. The walk-in shops either stay on as an extra, or their stock moves into the between-day shop.
- Cost: medium. New run slot (`save.free`), a save version bump and migration, a "no end" rule in `finishDay`, a decision on what counts for the Album, ascension and restoration.
- Risk: balance (no fail state means no pressure), and what the Album and post stamps should record.

**B. Courier-ise the old endless day.** Keep today's loop but give it couriers: add a courier picker, send `profile.round` with an empty book, offer the dawn pick, and unlock the ranks (MAX_RANK).
- Cost: small. Free play stays the old economy (Warmth, coins, rank tests) with the new couriers on top.
- Risk: two progression systems that overlap (rank / Warmth versus wins / ascension).

**C. Retire Free play** as a separate mode and make "Relaxed" plus "endless days" an option on *New run*. Least code to keep alive, but the walk-in shops and rank progression go.

### Co-op

**1. Co-op free play first (recommended).** Let guests carry a courier and a fresh book; show a courier picker in the lobby; apply `SCALING`. The team plays the endless day together. Small to medium: sanitise `round` (ids exist, limits), bump the protocol, lobby UI, and a few net tests. It proves the net layer against the new kits (Wilma, Bruno, Siri, Kai, Ronja) before any round logic changes.

**2. Co-op rounds ("team run").** One host-owned run for the room: shared Goodwill and score (summed warmth against a target scaled by player count), a per-player book, coins and shop, ready-up at each dawn and shop, and rewards (post stamps, ascension, trophies) credited to each player's courier. Large: the `RunState` split, shop-screen sync, round-end accounting, save format for guests, and balance. Do it after 1 and after A.

**3. Leave co-op hidden** and only keep the net code green. Cheapest, but it leaves the "better together" pillar (DESIGN.md) unplayable.

## 4. Recommended order

| Step | What | Size |
|---|---|---|
| F1a | Courier picker and `profile.round` in free play and co-op (guest data validated), MAX_RANK unlock or a rank rule, dawn pick | S |
| F1b | Entry: a title entry for Free play and Co-op (you asked to remove the Free play button once; confirm where it should live, e.g. under a "More" menu) | S |
| F1c | Free play as a Relaxed endless run (option A): run slot, card draw, shop screen, no end | M |
| F1d | Co-op rounds (option 2): team run, shared Goodwill, per-player shop | L |
| F1e | Tests: unit (sanitise, scaling, run without end), net (guest courier, 2-player day), e2e (title entry, co-op join with a courier), and a bot pass for balance | with each step |

Per CLAUDE.md, one step per session, plan reviewed first, "Done when" before the next.

## 5. Questions for you

1. Free play: **A** (a Relaxed endless run that reuses rounds), **B** (the old loop plus couriers), or **C** (retire it)?
2. Co-op: start with **1** (co-op free play) and go on to team rounds later, or go straight for team rounds?
3. Where should the entries live on the title? (You removed the Free play button once; do you want them back at all, or only on a settings or "More" screen?)
4. Should free play keep the **walk-in shops** (and the rank / Warmth ladder), or should everything move to the between-day shop and wins?
5. Should free play and co-op progress count for the **Album, ascension and restoration**, or stay separate from the round game's progress?

## 6. What I could not check

- How Relaxed rounds are balanced for an endless run (no bots run that).
- Whether the guest's own save should hold a free-play run or only the host's; this needs a decision on question 5.
- Real-network behaviour with the new kits (Soar, Dispatch, Ram) over WebRTC; the net tests use a loopback transport.
