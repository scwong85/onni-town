# M30: rounds count stars; no friendship, no Goodwill

Status: **agreed 2026-12-20; steps 1–5 done 2026-12-21** (goals tuned by the bots to 16, 32, 36, 40; Festival targets 38–60; see `CHANGELOG.md`). Review answers are in section 10.

## 1. Decisions (designer, 2026-12-20)

From the "Less is more, part 2" study (`UX-less-is-more-2.md`): cut three numbers, keep everything else as it is now.

1. **Cut friendship**, everywhere. What hearts used to unlock is open from the start: heart shortcuts are always there,
   the 7 heart Stamps join the normal Stamp pools, and favours and dialogue lines no longer wait for hearts.
2. **Cut Warmth from rounds.** A round counts **stars** (★). Free play keeps Warmth (rank tests and restoration).
3. **Cut Goodwill.** Every round plays all five days. Days 1–4 each have a **star goal**: reaching it pays the day card's
   coin reward, and missing it costs nothing else. **Day 5 (the Festival) has a star target: meet it and the round is
   won, miss it and it is lost.**
4. **Remove Relaxed mode.** There is one way to play rounds.
5. **Stamps that gave Warmth or healed Goodwill are rewritten** to give stars or coins in rounds. Free play keeps their
   Warmth versions.

The rest of the study's ideas (banked Stamp picks, the flourish cap, fewer screens, the Stamp ladder, section 5) are
**not** part of M30.

## 2. Stars as the round's score

**What a day's stars are.** Each delivery already rates 1–3 ★ (care, time, temperature, cracks). A day's score is the sum
of those ratings plus **bonus stars**: gold ★ that some Stamps, golden hour and favours add on top of a delivery's 1–3.
The delivery stamp shows them as "★★★ +1".

- In code, the round's per-delivery Warmth (`world.ts` around line 2340: `extraWarmth`, the card's `warmthMul`, Early
  Bird) becomes the bonus-star count. The base Warmth from `rewardsFor()` is dropped in rounds; the rating replaces it.
- **Golden hour:** +1 bonus ★ per delivery (it paid more Warmth before).
- **The Wedding** ("every parcel counts double") doubles stars. **First snow** (`warmthMul 1.1`) becomes +1 bonus ★ on
  every 5th delivery, or loses the line: I suggest the former.
- **Favours on a round day** pay **5 bonus ★** (was 8 Warmth, "about three deliveries' worth") and their coins as now.
- **Breakages:** a broken parcel earns 0 ★ and goes back to its sender, as now. There is no other cost at A0.
- **Mail left at sunset:** no cost at A0 (it cost Goodwill before). Ascension brings costs back (§4).

**HUD and screens.** The round strip shows `Day 3 · ★ 21 / 28` instead of Warmth and hearts. The day card, the results
postcard, Tomorrow's two cards, the round log and the Album show stars and goals. On day 5 the line reads
`Festival · ★ 34 / 46`.

## 3. Goals and the Festival target

A first guess from the last balance report (typical player, A0: about 13 deliveries a day on days 1–4 and 18 at the
Festival, so about 30 ★ and 42 ★ at an average of 2.3 ★):

| Day | Old Warmth target | New star goal (first guess) |
|---|---|---|
| 1 | 16 | 12 |
| 2 | 44 | 24 |
| 3 | 48 | 27 |
| 4 | 56 | 30 |
| Festival | 62 | 40 |

The bots set the real numbers (step 4) against the targets agreed in `balancing.md`: typical A0 wins about 70% of rounds,
a strong player about 95%; a day goal met by a typical player about 80–85% of the time. Co-op scaling, the day cards'
target changes and Ascension's `targets` rule apply to stars the same way they applied to Warmth.

**The Festival decides the round.** Days 1–4 now matter through the coins they pay (the card's reward when the goal is
met, plus tips), which buy the book that wins day 5. There is no early end: the `holiday` ending goes.

## 4. What Goodwill did, and where it goes

| Goodwill did | M30 |
|---|---|
| Ended the round at 0 (`holiday`) | Gone. Every round reaches the Festival. |
| A missed day cost 3 | Gone. A missed goal pays no card reward. |
| Each break cost 1; late mail cost 1 each (max 3) | Gone at A0. |
| A4 *Wary town* (Goodwill starts at 8) | **A4 Butterfingers:** a broken parcel takes 2 ★ off the day. |
| A13 *Hard to please* (a miss costs 4) | **A13 Sunset deadline:** each parcel still waiting at sunset takes 1 ★ off (max 3). |
| The Ghost event cost 2 Goodwill | Costs **25 coins**. |
| Badge *Town Favourite* (Goodwill never fell) | Replaced by **Steady Hand:** every day's goal met. Already earned copies stay in the Album. |
| Badges *Close Call* and *Overachiever* (Warmth) | Same tests in stars: win the Festival by 3 ★ or less; a day at 1.5× its goal. Commission *By a Whisker* follows. |
| The tutorial: "Hearts are Goodwill" | Rewritten for stars and goals. |
| Pity Safety Stamp after 3 lost rounds | Stays (a lost round still counts). |

## 5. Stamps rewritten

The rule: **+N Warmth becomes +N bonus ★** where that is not too strong (bonus stars are worth about a third more than
Warmth was, since a day had ~40 Warmth and has ~30 ★). Step 4 measures each one; any above twice the median value drops
to "every other time" or a coin tip instead. Goodwill heals become something for the Festival.

| Stamp | Was | M30 (rounds) |
|---|---|---|
| Errand Runner | +4 Warmth per favour | +2 bonus ★ per favour |
| Early Bird | first 30 s: double Warmth | first 30 s: +1 bonus ★ each |
| Fine Print, Stopwatch | +1 Warmth for on time / 30 s early | +1 bonus ★ |
| Round Robin, The Round | satchel Warmth | +1 / +2 bonus ★ (same conditions) |
| Ronja's signature (street runs), Siri's signature (+3 air drop), Crow's Nest, Heave-Ho, Kind Words, Toss to the Lead, Pied Piper, Removals Van, Skyscraper, Wrecking Ball, Leaning Tower | +1 to +3 Warmth | same number of bonus ★, measured; Siri's +3 likely becomes +2 |
| Kettle Whistle, Sunny Side, Perfect Brew | warm mail Warmth | warm mail bonus ★ (Perfect Brew +2 ★ and tips +75%) |
| Postmaster General, Platinum Post, Lamp Keeper, Pass Keeper | due mail +1 Warmth | due mail +1 bonus ★ |
| Subclass ranks: Route (+1 Warmth in order), Air Mail +2, etc. | Warmth | bonus ★, same numbers |
| **Signature Required** (Ronja) | every three 3-★ deliveries heal 1 Goodwill | every three 3-★ deliveries: +1 bonus ★ |
| **Head Office** (Wilma) | every 5 errands heal 1 | every 5 errands: +2 bonus ★ |
| **Postmaster's Cap** | +2 Goodwill at the Festival | Festival target −4 ★ |
| **Midas Post** (legendary) | 40 coins of tips: 1 Goodwill | every 40 coins of tips: +1 bonus ★ |
| Postbag capstone (run of 4 heals 1) | Goodwill | a street run of 4: +2 bonus ★ (once a day) |
| Strongarm rank III (5-throw streak heals 1) | Goodwill | a 5-throw streak: +2 bonus ★ (once a day) |

Stamp text has one blurb today. Each rewritten Stamp gets a round blurb (stars) and keeps its free-play blurb
(Warmth); the card shows the one for the mode you are in.

## 6. Friendship, removed

| Friendship did | M30 |
|---|---|
| `save.friendship` points and hearts per townsperson | Removed (save v25 drops it). |
| Heart shortcuts (`shortcut:<id>` heart rewards) | Always walkable. |
| Heart Stamps (7: Aino's Buns, Sea Legs, Franking, Green Thumb, Clockwork, Wax On, Beacon) | Ordinary Stamps in the pools they belonged to; their `heart` flag goes. |
| Story heart rewards (`story`) | Open from the start, in the order they had. |
| 10 favours with `when.hearts` | The hearts condition goes; rank, `after` and restoration conditions stay. |
| 33 dialogue lines with `hearts` / `maxHearts` | Conditions go. I read each line: a "stranger" line that contradicts an "old friend" line of the same person is dropped, the rest stay. |
| Friendship from chats, kind replies and hand-overs (`bonds`) | Removed; replies still pick a line. |
| The "♥" whisper, hearts on the map, the town tab and the Album | Removed. |
| Quest reward `friendship` | Removed from `quests.json`. |

**Not friendship, so it stays:** a pet's bond at Home (tricks, bandana) is the pet's, not a townsperson's.

## 7. Saves and the network

- **Save v25** (`save/migrate.ts`): drop `friendship`; drop `run.goodwill` and `run.options.goodwill`; a round in
  progress keeps its day and book, its remaining goals are recomputed in stars, and its earlier days keep their old
  numbers in the history (shown as they were); a round saved in Relaxed mode continues as a normal round; round log
  entries keep their old fields.
- **Protocol version** goes up (31): the plan no longer carries hearts or heart shortcuts, and the delivery record
  carries bonus stars.

## 8. Order of work

1. **Friendship out:** gates opened, heart Stamps into the pools, shortcuts always on, dialogue lines read and trimmed,
   save v25 (friendship part), UI.
2. **Stars as the round's score:** bonus stars in the sim, goals and the Festival target, the HUD strip, the day card,
   the postcard, Tomorrow, the round log, the Album.
3. **Goodwill and Relaxed out:** the ending rules, Ascension A4 and A13, the Ghost's price, badges and the commission,
   the new-round screen, save v25 (round part), the tutorial.
4. **Stamps rewritten** (§5) with round and free-play blurbs; the bots record stars; balance pass to set the goals, the
   Festival target and any Stamp over twice the median.
5. **Tests, docs, deploy.** `HELP.md` (sections 1, 3, 4, 7, 8, 9, 12, 13), `DESIGN.md`, the tutorial, `CHANGELOG.md`.

Each step is its own pull request, like M29.

## 9. Done when

- A round always reaches day 5; only the Festival's star target decides won or lost.
- No screen in rounds shows Warmth, Goodwill or hearts; free play shows Warmth and no hearts.
- Every former heart unlock is open on a fresh save.
- An old save (v24, mid-round, with friendships and Relaxed) loads and plays on.
- The bots' typical A0 win rate is within 60–80% and every courier within ±10 points of the others, or the gap is
  written down with a reason.
- Unit and e2e tests pass; the screen-budget test still passes.

## 10. Review answers (designer, 2026-12-20)

1. The first-guess goals (12, 24, 27, 30, Festival 40) are the bots' starting point.
2. Breakages cost stars only from A4 (*Butterfingers*), as in §4.
3. Postmaster's Cap: Festival target −4 ★.
4. Pets' bond at Home stays.
