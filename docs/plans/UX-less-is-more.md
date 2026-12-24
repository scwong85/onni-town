# Less is more: a streamlining study

Status: **agreed 2026-12-19; built as M29 (2026-12-20).** Decisions are in section 10.

## 1. The feedback

A play tester who is not the designer played about 20 minutes (days 1–4, free play). In their words:

1. They never needed to throw anything. They chose a map without the bridge and never saw a missing bridge. The relationship
   mechanics were not noticeable. Hot, cold and stacking did not seem to matter: "too much visual clutter on screen to see
   those matter".
2. "The screen is a bit too full with information to properly understand." Their strategy was to scan the screen for things to
   pick up, dash to those people, and repeat. That earned plenty of coins, stars and friendship. They never paid attention to
   hot and cold. Special events got lost in the clutter. The message-in-a-bottle note kept popping up, but they could not find
   the bottle, so they ignored it until day 3.
3. When they found it, it was out of the way, and they could not say what the reward was because it was drowned out.
4. Some of this is because 20 minutes is short.

The designer agrees with all of it, especially hot and cold, and asked: "Less is more. Keep the cozy vibe without the
clutter."

Point 4 is real, but it does not excuse the rest. The first 20 minutes decide whether a player comes back, and point 2
describes a dominant strategy (scan and dash) that wins without engaging the systems at all.

## 2. What is on screen today

Counted from `src/ui/hud.ts` (753 lines), `src/render/labels.ts` and live screenshots (seed 21, day 4, free play, 1280×720
and an 844×390 phone).

**HUD elements that can show during play.** There are 21:

| Always or nearly always | Often | Now and then |
|---|---|---|
| Day clock (centre top) | Deliver-to card | Golden-hour banner |
| Controls hint line (PC, two lines at the bottom) | Toast (49 kinds in hud.ts and 4 in main.ts) | District banner |
| Day info (weather · event) | Pin and wish chip | "Today's mail waits in…" banner |
| Purse (coins, today +n) | Thermometer bar (hot and cold mail) | Happening banner |
| Settings button | Throw-charge meter | Stamp pick (draft) |
| Edge arrows (deliveries off screen) | Pockets, stamp bar or book chip | Dialogue box |
| | Quest button, guide, tips (10 onboarding tips) | Live (multiplayer) strip |

**World labels.** These are a name and "deliver here" over each recipient, an orange "! Name, has a favour to ask" over each
favour giver, a green "Name, has 3 parcels to send" over senders, shop signs ("Courier supply, interact at the counter to
shop"), speech bubbles, and quest marks.

**The measured count.** One mid-morning screenshot, two seconds after picking up a parcel (1280×720), shows 10 HUD layers
at once: clock, golden-hour banner, hint, toast, mail-areas banner, day info, purse, edge arrows, pin chip and settings.
It also shows 5 large world labels (Halla, Aino, Rasmus, the shop sign and a parcel glow). The phone shows the same 10,
with the toast **on top of** the pin chip and the golden-hour banner covering the clock.

On top of that come the morning screen (day card, fetch wish, gift givers, find spots) and the dawn Stamp pick, which shows
the shiny-find toast, the chip, the hint and three cards together.

## 3. Diagnosis

### 3.1 No hierarchy: everything shouts equally

Every one of those messages uses the same weight: a white rounded card with dark text. A once-a-day event ("Golden hour,
tips double!"), a routine hand-over ("Halla hands you the Cello"), and a permanent reminder (the controls line) look alike.
The player cannot tell which matters, so they read none of it. The play tester did exactly that: "scan for things to pick
up, dash, repeat".

### 3.2 A parcel's information lives away from the parcel

Temperature is a bar in a screen corner. The trait shows on the pick-up card for a moment. Stacking shows only as a number.
Nothing on the courier or the parcel says "this is hot, hurry". The rule of thumb in game UX is to show information where the
player is already looking, and only when it is needed
([uxdesign.cc, "How to not overwhelm players"](https://uxdesign.cc/how-to-not-overwhelm-players-c0e1d14c6b4c)). In a
delivery game the player looks at their courier and the road ahead, not at the corners.

### 3.3 Mechanics with no felt consequence

- **Hot and cold.** Quality is `0.4 + 1.5 × (temp − 0.5)`. A hot parcel drifts fully in about 50 s, and the delivery score
  multiplies temperature by condition. A cooled soup quietly costs stars, and the loss shows only as a lower rating. The
  player never feels the loss at the moment it happens. It reads as a hidden penalty, not a play choice. Only 23 of 101
  parcels drift at all (hot 13, cold 12), so on many days nothing drifts, and the system feels random when it does appear.
- **Throwing.** Nothing requires it. Walking always works. It is a speed bonus for players who already know about it.
- **Bridge works.** The event puts two small barriers on one east bridge (`BRIDGE_WORKS`, x 42). Every other bridge stays
  open, so a player who never uses that bridge never meets the event. The day card promises "find another way up the Hill",
  and the town does not deliver on that.
- **Friendship.** It goes up quietly, with a "♥ friendship" tag in a toast. Nothing visible changes in the world until a
  favour unlocks much later.

### 3.4 The scan-and-dash strategy bypasses the systems

The fastest play is to grab whatever is nearest and run. It wins because the systems that should change that choice
(temperature, fragility, stacking, routes) cost too little, and their warnings do not register. More warnings will not fix
this. A system that does not change the player's choice of what to do next does not earn screen space.

### 3.5 Surprises without a place

The bottle toast announces a parcel "lying somewhere", but nothing in the world points to it, and the map shows it only with
the Map Snack or a Compass. Its reward (a story) appears as a 5.2 s toast, which is easy to miss mid-run. The surprise asks
for attention it cannot give back.

### 3.6 The permanent controls line

On PC, two lines of controls ("WASD / stick: move · Space / A: jump, hold to glide · E / F / X: interact …") sit at the bottom
for the whole game. That is the single largest block of text on screen, and it is the one a day-4 player needs least.

## 4. What cozy games do

- **A Short Hike** uses almost no HUD. It guides with terrain, sightlines, signposts and NPC chatter; the world itself points
  the way ([Fiction Horizon, games with minimal UI](https://fictionhorizon.com/25-games-with-minimal-ui-that-still-guide-you/)).
- **Sable** makes the bike and the world the interface; there are few overlays.
- **Firewatch** keeps information in objects the character holds (the map, the radio) and shows them on demand
  ([Game Developer, Firewatch's UI](https://gamedeveloper.com/design/how-firewatch-s-ui-enhances-player-immersion)).
- **Dead Space** puts health and stasis on the character's back; that is the classic case for diegetic UI
  ([Gfinity, "the less you see the better"](https://www.gfinityesports.com/article/the-less-things-you-see-in-a-video-games-ui-the-better)).
- **Progressive disclosure:** introduce a system when the player needs it, not all at once. A bloated UI pushes players away
  as surely as a missing one ([itch.io, "Why your UI design is pushing players away"](https://itch.io/blog/1040432/why-your-ui-design-is-pushing-players-away);
  [Corey Hobson, minimising cognitive load](https://medium.com/@coreyhobson/minimizing-cognitive-load-strategies-for-simplifying-complex-systems-in-game-ux-fcc72544c8e3)).
- **Delivery trackers** work by "saying less and showing more": one clear status, not a feed
  ([uxdesign.cc, the perfect delivery tracker](https://uxdesign.cc/the-perfect-delivery-tracker-is-about-saying-less-and-showing-more-68a12d9c4c82)).
- **General basics:** group by priority, keep the centre of the screen clear, and make one thing primary
  ([Unity, UI/UX basics](https://unity.com/blog/video-game-ui-ux-basics); [Toptal, game UI](https://www.toptal.com/designers/gui/game-ui)).

A caveat: several of these sources are blog posts and opinion pieces, not studies. They agree with each other and with the
play test, which is the evidence that matters most here.

## 5. Principles for Onni town

1. **One thing is primary.** While walking, the Deliver-to card is the one always-on prompt. Everything else is secondary
   or appears only when needed.
2. **Show it on the thing.** Steam rises from a hot parcel; frost on a cold one; a crack on a hurt fragile one; a wobble in
   a tall stack. The courier and the parcel carry the information, not a corner of the screen.
3. **A mechanic earns screen space only if it changes a decision.** If it does not change which parcel to take, which way
   to go, or when to throw, it gets no HUD element.
4. **Quiet by default, with three tiers of message:**
   - *Whisper:* a small "+3 🪙" or "♥" that floats up from the courier or recipient and fades in about 1 s. Not a card.
   - *Note:* the current toast, kept for things the player must read (a hand-over line, a favour). At most one at a time,
     and no queue of more than two.
   - *Moment:* a centred banner, for once-a-day things (golden hour, the bottle found, a bond level). Only one moment on
     screen, and other messages wait while it shows.
5. **Teach one new system per day.** Day 1 is pick up and deliver. Hot and cold, fragile, stacking, throwing, the bottle
   and favours each get their own first day, with a single tip.
6. **Fade what is not needed.** While the courier moves, secondary HUD (purse, day info, chip) fades to about 30% opacity.
   It returns when the courier stops, or on demand (hold Tab or tap the clock).

## 6. Element by element: keep, merge, change or cut

| Element | Proposal | Why |
|---|---|---|
| **Hot and cold** | Turn the penalty into a bonus. A hot parcel delivered while it still steams earns a "Still warm!" flourish and extra tip. A cold one, "Still chilled!". Steam or frost particles on the parcel and over the courier's head show it; they thin out as it drifts. **Remove the thermometer bar.** Make the drift slower and the window visible: the steam is the timer. | A reward the player sees happen is a choice (hurry for the bonus or not); a hidden penalty is a punishment they never noticed. Steam on the parcel answers 3.2 and 3.3. |
| **Fragile** | A small crack decal appears on the parcel as it takes damage, and a "clink" sound plays. No new HUD. | Shows on the thing. |
| **Stacking** | The stack is already drawn on the courier. Add a wobble when it gets tall, and drop the number from the HUD. | Shows on the thing. |
| **Throwing** | Teach it on the day it is needed: one early day puts a recipient on a balcony or across a stream, so a throw is the obvious way. Keep the charge meter, shown only while aiming. | It earns its place by being needed once. |
| **Bridge works** | Close *every* way up the Hill but one or two, with visible barriers and a "detour" signpost, so the player meets it. Or retire the card. | The event should change the route, not hide on one bridge. |
| **Friendship** | When it rises, a small heart floats up over the recipient (a whisper). At each new level the NPC says one new line and the name label gains a heart. | Turns a number into a felt change. |
| **Bottle and other surprises** | Show the bottle in the world: a glint and a soft chime when the courier is within about 30 m, plus a ✨ on the edge arrows. Its reward is a *moment* when found, and it appears again on the results postcard. At most one surprise a day for the first five days. | A surprise needs a place and a pay-off. |
| **Toasts** | Most become whispers (coins, stars, friendship, gathered finds). Keep notes for a hand-over, a favour or a wish. One note at a time. | 49 toast kinds is the main source of noise. |
| **Controls hint line** | Show it on days 1–2, or after about 8 s idle, or while a new verb is being taught. Otherwise hide it. The Settings Controls tab keeps the full list. | Largest block of text; least needed. |
| **Day info** (weather · event) | Fold it into the clock as a small icon. The full text shows on the morning card and on tap. | One less card. |
| **Purse** | Show it when it changes, then fade it after a few seconds; always visible in the evening and in menus. | Coins matter at the shop, not mid-run. |
| **Golden-hour, district and mail-areas banners** | All become *moments* in one shared slot below the clock, never covering it. One at a time. | Today they stack and cover the clock (seen on the phone). |
| **Pin and wish chip** | Keep it, but faded while moving, and bright for 3 s when a find counts towards it. On the phone it must never sit under a toast. | Kept from M28, made quieter. |
| **Stamp bar or book chip** | Hidden during play; shown at dawn, in the evening and on demand. | It does not change a mid-run choice. |
| **World labels** | Show "deliver here" only for parcels the courier carries (or the Deliver-to target). Favour givers and senders get a small icon over the head, and expand to text when near (about 8 m). Shop signs only when near. | Today the screen fills with big name boards from across the street. |
| **Edge arrows** | Keep. Maybe limit them to the next two deliveries. | They answer "where now?", the one question that matters. |
| **Settings button** | Keep, smaller. | Needed. |

## 7. What the player meets on days 1–5 (free play and a new round)

| Day | New this day | Tip (one) |
|---|---|---|
| 1 | Pick up, deliver, the Deliver-to card, edge arrows | "Bring each parcel to the name on the card." |
| 2 | Hot and cold mail: steam and "Still warm!" | "Hot mail steams. Deliver it before it cools for a bonus." |
| 3 | Fragile mail and stacking | "Fragile mail cracks if you fall. Tall stacks wobble." |
| 4 | Throwing (a recipient that needs it) | "Hold to throw to someone out of reach." |
| 5 | Surprises (the bottle) and favours | "Something shiny is lying close by. Follow the glint." |

From day 6, the day cards and events run as now. A returning player (an existing save past day 5) skips this schedule.

The current 10 onboarding tips in `tutorial.json` would be reordered to this schedule rather than rewritten.

## 8. A screen budget, and how to check it

- **While walking:** at most 4 HUD elements fully visible: the clock, the Deliver-to card, edge arrows, and one note or
  moment. Everything else is faded or hidden.
- **World labels:** at most 3 with text at once; the rest are icons.
- **An automated check:** an e2e test walks a scripted minute of day 4 and samples the visible HUD elements every
  second, as the screenshot script for this study did. It fails if more than 4 are fully opaque while the courier moves.
- **Questions for the next play test:**
  1. "What did your last delivery earn you?"
  2. "Was any parcel hot or cold? What happened?"
  3. "What surprise did you find today?"
  4. "What was today's event?"

  If the player can answer each without guessing, the screen is saying the right things.

## 9. Order of work (M29)

1. **Message tiers.** Add whisper, note and moment to the HUD, move each toast call to a tier, and add the shared
   moment slot under the clock. This step alone removes most of the noise.
2. **Fade while moving.** Purse, day info, chip, stamp bar fade while the courier moves (a setting keeps them on). The
   controls hint line only on early days or when idle.
3. **Bridge works, rebuilt.** The barriers stand on the Grand Bridge (harbour to Old Town), the one used every day. The
   bridge is visibly broken; the way round the side still works, only slower. The gap is shorter than a throw, so parcels
   can be thrown across, and Siri can glide over.
4. **Fragile, hot and cold as rules, not numbers** (§11). Each takes one verb away while you carry it, pays a care tip,
   and a Stamp gives the verb back. Fragile: no jump or glide. Hot: hands only. Cold: no dash. The thermometer goes;
   puffs and cracks show on the Deliver-to card instead. Same Stamp ids, no save migration. Balance bots re-run.
5. **World labels by distance.** Icons far, text near; "deliver here" only for carried mail. *Done 2026-12-20: words within 8 m (30 m for your mail), at most 3 at once (`src/render/labelpick.ts`).*
6. **Surprises with a place.** Bottle glint and chime, a ✨ edge arrow, its reward as a moment and on the postcard. *Done 2026-12-20: every find (the bottle, the gull's parcel, the postbox, the letters) glints and chimes, one ✨ arrow points at the nearest (`src/sim/finds.ts`); the story goes on both postcards under "Found today".*
7. **Days 1–5 schedule.** Reorder the tips; a day that needs a throw. *Done 2026-12-20 for free play (`INTRO` in `src/sim/dayplan.ts`): the mail each day may hold, Bridge works on day 4 once Old Town is open (rank 2) with one harbour parcel for Old Town, a bottle on day 5 (on a beach once the Island is open, else the harbour's southern edge). Four new one-time tips (hot, fragile, throw, glint) come the first time each is in your hands.*
8. **Tests and the screen-budget check,** docs, deploy. *Done 2026-12-20: the e2e check walks a courier with mail and samples the HUD; it found 10 fully visible elements, so the delivery list, a prompt with nothing to press and the corner buttons now fade while walking too. Whispers are outside the budget (the lowest tier); world labels keep their own cap of 3.*

Also cut in M29 (designer, 2026-12-20): the **Seagull raid** day event and its *Gull season* card. A gull took only parcels left on the ground, which nobody does, so the day played like any other. Save v24 moves a round saved on that card to *Storm over the harbour*. The *Gull heist* happening (a parcel snatched onto a roof) stays: it does something, and now has a place.

## 10. Decisions (designer, 2026-12-19)

1. **Fragile and temperature:** as numbers nobody cared about them, so they become rules the player can feel, like
   heavy's slow walk: each takes away one verb while carried, pays more, and a Stamp loosens it (designer, after the
   first draft that made them bonus-only). Detail in §11.
2. **Bridge works:** rebuild it on the bridge between the harbour and Old Town. Its old barriers stood at x 42, on a side
   footbridge removed on 2026-12-14, so the event did nothing. No plank crossing is needed: going round the side works,
   only slower.
3. **HUD fades while moving:** yes, on by default, with a setting to keep it always visible.
4. Days 1–5 schedule: free play first; new rounds to be decided after the play test.

## 11. Fragile, hot and cold (M29 step 4)

Heavy already slows you down, so these three take a verb away instead. You see the rule the moment you break it: a
whisper ("Fragile: no jumping") when you press the button.

| Trait | While you carry it (hands, Bruno's stack, the satchel, the juggle) | Stars | Stamp that lifts it |
|---|---|---|---|
| Fragile | No jump, double jump, wall kick or glide. Walking off a ledge still drops you, and a hard landing cracks it. | One star less per crack. Three cracks break it: it goes back to its sender, no tip. | Dry Bag (shared), Featherfall (Siri) |
| Hot | Hands only: no satchel, stack, juggle or pet. | 3★ while it still steams (puffs left), 2★ once cold. | Hot Pocket (shared) |
| Cold | No dash (gale dash). | 3★ while it still frosts, 2★ once warm. | Ice Pack (shared) |

**Cracks** are the old condition, read in steps: 85% and up is whole, below 85% one crack, below 55% two, below 20%
broken. So padding, shield and the other damage Stamps keep their meaning; you just see it now as cracks on the card.
Only a broken parcel changes: it is no longer handed over for 0 stars, it goes back to its sender.

**Puffs** are the temperature, read in thirds: three puffs when it starts, none once it reaches room temperature. Stars
need only one puff left, so drift Stamps (slower cooling) buy time, not stars. A hot or cold parcel with two puffs or
more still earns the "Still warm!" flourish.

**Care tip:** fragile, hot and cold each pay ×1.5, like heavy's weight. Like heavy, they no longer raise the round tier,
so the tip is paid once, and it shows as its own "care" line. Tuned between ×1.3 and ×1.6 by the balance bots.

**Stamps** (same ids, new text):
- Dry Bag: you can jump and glide with fragile mail; it takes 40% less damage.
- Featherfall (Siri): you can jump and glide with fragile mail; hard landings never crack it.
- Hot Pocket: hot mail rides in the satchel, on the stack or with a pet; still-warm mail tips 25% more.
- Ice Pack: you can dash with cold mail; hot and cold drift 25% slower.
- Every other padding, drift and shield Stamp stays as it is.

**Bots:** they skip jumps, dashes and stashing that the rules forbid, and the balance report is compared with M28's.


**Balance check (typical bot, 12 rounds per cell, win % and coins at A0 / A5):**

| Courier | Before step 4 | After step 4 |
|---|---|---|
| Ronja | 33% 796c / 42% 676c | 42% 886c / 33% 732c |
| Bruno | 25% 483c / 0% 377c | 17% 506c / 0% 372c |
| Siri | 42% 549c / 25% 441c | 42% 603c / 25% 566c |
| Kai | 50% 453c / 25% 405c | 50% 527c / 17% 472c |
| Wilma | 0% 250c / 0% 211c | 0% 242c / 0% 247c |

Coins rise 5–20% (the care tip), and win rates move by about one round in twelve, which is within this sample's
noise. The care tip stays at ×1.5. Wilma's 0% shows on both sides: the bot plays her poorly since the Dispatch board
(a separate bot problem, not this step). This run also found and fixed a pet-pathing crash when a pet's goal sits
just behind a thin wall.
