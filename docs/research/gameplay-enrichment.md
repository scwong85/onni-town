# Research: maps that favour couriers, and a more rewarding Ascension

12 Dec 2026 · research and brainstorm, no code changed. Grounded in `docs/DESIGN.md`, `CHANGELOG.md` (M17–M23 and the UX PRs), `src/data/*.json`, and `src/sim/{ascension,round,crowd,level,world,dayplan}.ts`, `src/save/save.ts`.

## 1. Summary and top recommendations

**Maps.** Today's town already has the raw ingredients for "courier turf": solid crowd walkers (`crowd.ts`), breakable stalls, crates, fences and hedges (Bruno's barge and Ram), rooftops and thermals (Siri), letterboxes (Ronja), weather (snow grip 0.35, gale wind), events (market, bridge, gulls, lanterns), and one streamed region (Fog Point). Each day card already picks the districts the mail comes from. So the cheapest way in is **turf day cards on the districts we have**, not new regions:

1. **Lantern Market** (a dense, Chinatown-style night market in the Harbour square and Old Town alleys). Two to three times the crowd, stalls on the alleys, lantern strings that cap glide height. It is Bruno's turf. Mostly data, plus a small crowd-density change in the sim. Build this first.
2. Add a **"turf" field to day cards**, with a small home-turf bonus and a "local tip" for the courier who struggles there. Then add turf cards one at a time.
3. Build new regions only after that. The best two are **the Skerries** (an archipelago: Kai and the pelican) and **Fell Valley** (a mountain valley: Siri and the Sprinter's sled). Both need art and one new mechanic each: ferries for the Skerries, a goods lift for the valley.

**Ascension.** Today, climbing mostly means harder rules. Almost every lasting reward stops at A8 (legendaries at A5, Lighthouse Night at A7, borrowed badges at A8). Rare unlocks and restorations come from a win at *any* level, and the +5% score a level only nudges post stamps. Well-liked roguelites make the climb appealing in three ways:

- rewards you can see, marked per character or per item (Balatro's stickers, Monster Train's golden frames, Hades' Skelly statues);
- bounties that tie character, place and difficulty together (Hades and Hades II, Ball x Pit's gears);
- content that only appears higher up (Dead Cells' Boss Cell blueprints and doors).

My top five ascension ideas:

1. **Courier milestones** at A3, A6, A9, A12 and A15: a wardrobe piece, a title, and a story letter.
2. **Stamp seals:** every Stamp in a winning book takes a seal for the level it won at, shown in the Album.
3. **Commissions:** a board of bounties for each courier, each tied to a turf map and a minimum level.
4. **Ascension festivals:** new Festivals open at A3, A6, A10 and A13 on the turf maps (Lighthouse Night already sets the pattern).
5. **Post stamps that grow with the level,** so climbing also pays for cosmetics faster.

## 2. Courier strengths in the code

| Courier | Signature verbs (code) | Subclass verbs (M23) | Thrives on | Weak on |
|---|---|---|---|---|
| **Ronja**, the Postie | First-class chain (+1★ every 3rd link); satchel of 2; **post slot** (throws small mail into a letterbox from 4 m if the recipient is home) | **Rush:** Express ticket (+1★, +2 links), *Make Way* lets her pass walkers. **Postbag:** a **Route** of 4–6 numbered stops (+2★ on the last), no chain, a big satchel, *Sorting Office*, *Rain or Shine* (no wind, no slipping) | Dense streets of homes with letterboxes; lots of small mail; tight due times | Heavy and two-person mail; long empty distances |
| **Kai**, the Pitcher | **Air Mail** (a throw into the recipient's arms is delivered); Long shot from 10 m; can throw heavy mail a short way; no hand cart | **Sharpshooter:** Aim meter, Perfect (+1★), Long shot from 8 m, cannot throw while running, *In the Zone*. **Strongarm:** **juggles 3**, auto-lob to a recipient within 6 m in a 120° cone, streaks | Open sightlines; recipients across water, on ledges or on balconies | Two-person mail when solo; crowds that block a standing Sharpshooter |
| **Wilma**, the Shepherd | **Pack** of up to 4 pets; Send puts a loaded pet on an errand; *Fetch!*; corgi + goat; walks 10% slower, can't lift heavy mail herself | **Dispatcher:** the **Dispatch board** (send idle pets to senders on the map), Busy Kennel. **Shepherd:** **Formations** (Line climbs 1.5 m steps, Fan sweeps both pavements, **Ring** stops crowd push and slows drift 40%) | Wide, flat maps with many senders spread out (errands run in parallel); temperature mail | Vertical maps (pets stand on what is under their paws; step-up 0.6 m) |
| **Bruno**, the Hauler | **Tower** (stack +2), pulls two-person mail alone, heavy mail doesn't slow him, heave 3 m, no glide | **Tower:** Balance (sway, brace, a steady stack tips +5% per parcel, +1★ off a stack of 6). **Bulldozer:** the **Ram** (6–9 m burst through walkers and crowds, breaks crates, stalls and barriers, *Juggernaut* also fences and hedges, *Road Works* leaves speed strips, Moving Day delivers at the door) | Crowds and clutter (barge and Ram); flat, smooth freight areas; heavy and two-person mail | Gaps, water and heights (no glide, 3 m throw); landings and turns sway a Tower |
| **Siri**, the Skyrunner | **Drop-off** from the air or a drop throw; every movement skill; no satchel (one parcel) | **Sky Courier:** **Soar** (no height loss over buildings), Dive with a pull-out burst, thermals, an extra air jump. **Sprinter:** momentum, **power slide** through walkers, Long Jump, Slide-by, no glide | Rooftops, cliffs, gusts, height; long open runs for the Sprinter | Lots of small mail (one at a time); low ceilings; flat open ground for the Sky Courier |

Notes that matter for map design:

- **Already-built crowd counters.** These all stop crowd push: Bruno's charged barge, the Ram, Siri's power slide, Ronja's *Make Way* (with an Express parcel), and Wilma's Ring (`world.ts` ~574–590). A crowded map is therefore a *contest of counters*, not a Bruno monopoly. That helps fairness.
- **Secret parcels** fail if anyone stands within 6 m of the recipient (`watched()`), so dense crowds make them very hard. That suits a "back alleys" sub-mechanic.
- **The balance bot can't play Kai's throws or Siri's air moves** (M23d read-out: 6% and 0%). Any map built for Kai or Siri needs hand play-testing, or a bot upgrade first.

## 3. Map concepts

All of these assume the round format (five 5-minute days, a Festival on day 5) and the existing `daycards.json` fields (`focus`, `event`, `weather`, `tipMul`, `mailPace`, `onlyTrait`, `minAscension`).

### 3.1 Lantern Market (Chinatown-style night market). Turf: Bruno
- **Setting:** a sister-town lantern fair fills the Harbour square and Old Town's alleys. It is golden-lit, with dumpling steam and paper dragons.
- **Signature obstacle:** shoulder-to-shoulder walkers on narrow alleys, plus stalls.
- **Favours:** Bruno. The Ram and the full barge go through crowds and stalls. *Road Works* strips help teammates too, and Tower stacks pay on the flat plaza.
- **Also good:** Shepherd's Ring, and Rush with *Make Way*.
- **Struggles:** Siri. Lantern strings over the alleys cap glide height at about 4 m, and she holds one parcel at a time. Sharpshooter Kai also struggles, because he must stand still.
- **Counterplay:** Siri runs the stall-roof rows and drop-throws onto plaza recipients. The Sprinter's power slide passes walkers. Strongarm Kai's auto-lob goes over heads within 6 m.
- **Mechanics:**
  - crowd density ×2–3 on market paths;
  - lantern strings: zones that end a glide, but Soar still works above the roofs;
  - "quiet back alleys" where Secret mail can be handed over unseen;
  - a dragon parade: a moving crowd line that crosses the square every 60 s.
- **Slots in:** first as a hard day card (`event: "lanterns_market"`); later as the **Lantern Festival** at A3.
- **Cost:** low to medium. The data is the card plus crowd paths from `tools/layout.py`. The sim needs a crowd-density multiplier and a glide-ceiling zone. The art is lantern strings and stall dressing in `decor.json`.

### 3.2 Fell Valley (mountain valley). Turf: Siri (both subclasses)
- **Setting:** a new region inland: a fell lake, switchback farm road, a summer pasture, a hut at the top, and snow above the tree line.
- **Signature traversal:** height. Thermals rise off the sun-warmed scree, and the switchbacks wind down to the valley.
- **Favours:**
  - Sky Courier: Soar, Dive pull-outs, gusts, and drop-offs from 4 m+ (her challenge parcel already asks for that).
  - Sprinter: the snow band means sled speed 10.5 and long momentum runs downhill.
- **Struggles:** Bruno. He has no glide, and landings on steps sway the Tower.
- **Counterplay:** a **goods lift** (cable car) takes a full stack straight up. Heavy mail pays more there (heft tips). Bulldozer's *chargeGrip* means nothing slips on snow. Wilma's Line formation climbs 1.5 m steps.
- **Mechanics:** a goods lift on a timetable; thermal columns; a snow band at the top (grip 0.35); valley wind that changes direction at noon.
- **Slots in:** a region route on the restoration board ("The fell road", after Torsti's story), then a `fell_run` day card.
- **Cost:** high. It needs a region JSON, a lift mechanic and art.

### 3.3 The Skerries (archipelago). Turf: Kai, plus Wilma's pelican
- **Setting:** rocky islets, jetties and boathouses. Recipients fish from rowing boats moored offshore.
- **Signature obstacle:** water gaps of 6–14 m, and a ferry on a timetable.
- **Favours:** Kai. Air Mail across the water, Long shots to boats, and Perfect shots from a standing jetty. Wilma's pelican catches throws.
- **Struggles:** Bruno (a 3 m heave, no glide). Siri can cross but has no satchel.
- **Counterplay:**
  - Bruno: the **mail barge** (a moving platform). He loads his whole Tower and rides it, and heavy freight pays double.
  - Siri: gusts between islets, and drop-offs into the boats.
- **Mechanics:** ferries as moving platforms; recipients on boats (they move slowly on a seeded path); the tide opens a causeway at midday.
- **Slots in:** a region unlock, then the **Regatta** Festival at A6.
- **Cost:** high. It needs moving platforms in the sim (the M22 barge is a start) and region art.

### 3.4 Letterbox Lane (terraced suburb). Turf: Ronja
- **Setting:** rows of small houses on the Hill's far side, each with a red letterbox, garden hedges and a front gate.
- **Signature obstacle:** many small letters to many doors, and the hedges.
- **Favours:** Ronja.
  - Post slots from 4–6 m.
  - The Postbag Route (with the *Postcode* Stamp: a Route in one district gets +1★ more).
  - Street runs.
  - *Mailbag burst* happenings fit here.
- **Also good:** Bulldozer with *Juggernaut*, which goes through the hedges.
- **Struggles:** Siri (one letter at a time) and Bruno Tower (tall stacks of letters pay little).
- **Counterplay:** Siri chains drop-offs along the rooftops, since every house is a short hop. Strongarm Kai juggles 3 letters to doors in the cone.
- **Mechanics:** high letter share (`onlyTrait`-like `sizeMix: small`); "not home": recipients out on routines, so letterboxes reward timing; a paperboy rival NPC who sets a pace to beat.
- **Slots in:** a gentle day card. It is a good day 1 for new players.
- **Cost:** low to medium if placed in existing districts (needs more letterboxes and homes via the layout tool). It needs art only if it becomes a new block.

### 3.5 Pelto Farmsteads (open farmland). Turf: Wilma (Dispatcher), and the Sprinter
- **Setting:** wide fields of rye and hay. Farms sit 60–120 m apart, linked by gravel lanes, with a milk stand.
- **Signature obstacle:** distance. Long haul tips go up to ×2 at 120 m.
- **Favours:** Wilma.
  - The Dispatch board runs several errands across open flat ground at once.
  - Fan formation sweeps the lanes.
  - The goat moves milk churns.
- **Also good:** the Sprinter, with long straight lanes for full momentum.
- **Struggles:** Sky Courier Siri (no rooftops to Soar from, so glides lose height) and Ronja (few letterboxes, big parcels).
- **Counterplay:** hay-bale stacks and tractor ramps act as springboards. Ronja's Rush Express tickets beat the long due times.
- **Mechanics:** livestock crowds that drift (sheep flocks block lanes, and Shepherd's Ring parts them); farm gates that open and close; a hay wagon as a moving springboard.
- **Slots in:** a region, or a large district on the coast road between town and Fog Point (that reuses the road).
- **Cost:** medium to high (art for fields and farms; the crowd system can drive the sheep).

### 3.6 The Shipyard (freight docks). Turf: Bruno Tower, and Kai Sharpshooter
- **Setting:** a slipway with a half-built ferry, crane cabs, timber stacks, and scaffold walkways.
- **Signature obstacle:** freight and height. Recipients work up in crane cabs and on scaffolds.
- **Favours:**
  - Tower Bruno: flat smooth quays for 6+ stacks and +1★, lots of heavy and two-person freight, and Big Mail Bonus.
  - Sharpshooter Kai: Long shots up into cabs.
- **Struggles:** Wilma, whose pets can't climb scaffolds.
- **Counterplay:** foremen at ground level take mail for the crane crews, so a pet errand to the foreman counts. A freight lift serves the scaffolds.
- **Mechanics:** swinging crane loads (moving obstacles); a fork-lift that Bruno can carry two-person loads onto; a whistle for the shift change that sends a crowd wave across the quay.
- **Slots in:** a day card on the Harbour (`focus: harbour`) with a shipyard event; or the **Launch Day** Festival.
- **Cost:** medium (event props and moving-obstacle sim).

### 3.7 Chimney Quarter (rooftop Old Town). Turf: Sky Courier Siri
- **Setting:** tall, narrow houses, washing lines between them, ziplines, and a rooftop café.
- **Signature traversal:** rooftops. Many recipients live upstairs and take mail from the balcony.
- **Favours:** Sky Courier Siri (Soar over buildings, *Thermals*, Dive Bomb).
- **Struggles:** Bruno and Wilma on the ground.
- **Counterplay:** a dumbwaiter at each balcony house, where Tower rank II's walk-past hand-over works. Kai lobs mail up to balconies.
- **Mechanics:** ziplines (ride with a parcel; anyone can use them); washing lines that bounce you; balcony recipients.
- **Slots in:** an Old Town day card. Ziplines also help everyone in other cards.
- **Cost:** medium (zipline sim and balcony NPC spots).

### 3.8 Ice Fair on the frozen lake. Turf: the Sprinter, and Bulldozer
- **Setting:** a midwinter fair on the frozen bay: skating rings, ice-fishing huts and a sauna hole.
- **Signature obstacle:** ice everywhere (grip 0.35), and thin-ice patches.
- **Favours:**
  - The Sprinter: the sled, momentum, and power slides on ice.
  - Bulldozer: the charge grip capstone means nothing slips.
- **Struggles:** Tower Bruno (slides sway the stack) and fragile mail.
- **Counterplay:** *Low Centre*, the brace, and grit paths that a teammate's Road Works strip extends.
- **Mechanics:** thin ice that cracks under heavy carriers (it re-freezes after 20 s); skater crowds moving in rings; sauna steam that warms hot parcels.
- **Slots in:** a snow-weather card variant; the **Midwinter** Festival at A10.
- **Cost:** low to medium (the snow patch already exists in `dayplan.ts`; it needs crack zones).

### 3.9 Kite Hill at Midsummer (windy meadow). Turf: Kai and Siri
- **Setting:** a kite festival on the Hill and the Cliffs, in a steady gale.
- **Signature obstacle:** wind that carries throws and gliders.
- **Favours:** a wind-assisted Long shot for Kai, and long downwind glides and gusts for Siri.
- **Struggles:** Ronja's light letters blow away; Wilma's pets are slower upwind.
- **Counterplay:** Postbag's *Rain or Shine* (no wind with a Route open). Wilma's Line formation trots 25% faster.
- **Mechanics:** wind that also bends throws (today wind only pushes movement); kites as moving pick-up spots; a gust map shown on the day card.
- **Slots in:** a gale day card that reuses `storm_harbour`.
- **Cost:** low (one sim change, wind on thrown parcels).

### 3.10 Fog Point Night Shift (dark village). Turf: Wilma's corgi, and the Postbag Route
- **Setting:** the existing Fog Point region after dark, lit only by lanterns and Torsti's light.
- **Signature obstacle:** low visibility. Name tags only show inside lamp pools.
- **Favours:** Wilma (the corgi "sniffs out the way") and the Postbag Route (numbered map pins).
- **Struggles:** Siri and Kai, who need sightlines.
- **Counterplay:** relighting the Fog Point light widens the lamp pools. The *Map* snack and *Gossip* show recipients.
- **Mechanics:** darkness radius; lanterns you carry; fishermen coming home in the dark.
- **Slots in:** the A12 Festival, or a hard card after `fog_light` is restored.
- **Cost:** low to medium (render fog and a tag-visibility rule in the sim; no new region).

### Comparison

| Map | Favours | Struggles | Key mechanics | Cost |
|---|---|---|---|---|
| Lantern Market | Bruno (Ram/barge), Shepherd Ring, Rush | Siri, Sharpshooter | Crowd ×3, stalls, glide ceiling, parade | Low–med (data + small sim) |
| Fell Valley | Sky Courier, Sprinter | Bruno | Thermals, goods lift, snow band | High (region) |
| The Skerries | Kai, pelican | Bruno, Siri (no satchel) | Ferries, boat recipients, tide causeway | High (region + platforms) |
| Letterbox Lane | Ronja (post slot, Route) | Siri, Tower | Letter-heavy mail, "not home", rival paperboy | Low–med |
| Pelto Farmsteads | Dispatcher, Sprinter | Sky Courier, Ronja | Distance, sheep flocks, gates | Med–high |
| Shipyard | Tower, Sharpshooter | Wilma | Crane loads, heavy freight, scaffolds | Med |
| Chimney Quarter | Sky Courier | Bruno, Wilma | Ziplines, balconies, washing lines | Med |
| Ice Fair | Sprinter, Bulldozer | Tower, fragile mail | Ice, thin ice, skater rings | Low–med |
| Kite Hill | Kai, Siri | Ronja, Wilma | Wind bends throws, kites | Low |
| Fog Point Night | Wilma (corgi), Postbag | Siri, Kai | Darkness, lamp pools | Low–med |

Each courier is favoured at least twice: Ronja on Letterbox Lane and Fog Point Night; Kai on the Skerries, Shipyard and Kite Hill; Wilma on Pelto, the Market (Ring) and Fog Point Night; Bruno on the Market, Shipyard and Ice Fair; Siri on Fell Valley, Chimney Quarter and Kite Hill.

## 4. Structural options for maps

**Modifiers or new regions?** Do modifiers first.

- **Modifiers** are day cards and events on districts that already exist. They are cheap, they need no streaming, and they fit the 5-minute day.
- **New regions** cost a lot: `regionAt`/`districtAt` in `level.ts` are hard-coded to Fog Point's `FOG_Z` line and need to become a data-driven region registry before a second region can exist. They also stretch travel time; the post bus already eats 20 s.
- A good rule: a turf map is a **modifier** unless its signature mechanic needs ground we don't have (water gaps, a valley, fields).

**Home-turf bonus.** Add `turf: ["bruno"]` (and optionally `tough: ["siri"]`) to a card.

- **Turf courier:** the briefing shows "Bruno's turf", and the card pays a small bonus: Goodwill heals +1 more when the target is met, or tips ×1.1. Keep it small. The map's mechanics are already the real advantage.
- **Tough courier:** gets a **local tip**, which is a free, card-specific helper. Examples: a *Map* snack in the pocket, a "lantern-string" Stamp offered at dawn, or a guide NPC who points out the stall-roof route. This turns "my courier is bad here" into "I have a puzzle", which fits the "nothing fails hard" pillar.

**Daily rotation.** The shop already offers **tomorrow's card from two**. Make one of the two a turf card when possible, so players often *choose* whether to play to their courier's strength (an easier day) or against it (a higher reward). Turf cards for the courier being played could pay a lower `reward`, and tough ones a higher one. A "district of the day" on the title screen, seeded by the date, could also feed a weekly seed later.

**Ascension maps.** `minAscension` already exists on Festivals (Lighthouse Night at A7). Use it to open one new turf Festival every few levels, so climbing reveals new places (section 6, idea 4).

**Fairness in 1–4 player co-op with mixed couriers:**

- **Scope of the turf bonus:** turf bonuses apply to the **team** when any player's courier matches. Local tips go to each tough courier personally.
- **Every turf map gets a second strong courier and a crowd/terrain counter for every courier.** Section 3 lists one for each. Write these into the card's design note so balance can check them.
- **Shared Stamp offers** in co-op can lean towards counters for the tough courier (for example, *Make Way*-like effects).
- **Testing:** a balance-bot cell per turf card × courier, as `couriers.bal.ts` does per ascension. Kai and Siri cells stay meaningless until the bot can throw and fly, so plan a bot upgrade (Air Mail and drop-offs) before the Kai and Siri maps.

## 5. Ascension research findings

**What Onni town rewards today** (from `round.ts`, `save.ts`, `stamps.ts`, `ascension.json`):

| Reward | Gate |
|---|---|
| Next level opens | A win at your highest level, per courier, up to A15 |
| Score | +5% a level, so post stamps (score/10, +10 on a win) rise slightly |
| Legendaries | Open at A5 with any courier |
| Lighthouse Night Festival | Joins the pool at A7 (a harder Festival) |
| Borrowed badges (Pen Pal, Union Card) | Open at A8 |
| Black seals and Keepsakes | More black seals at A5+ (always one) and A12+ (two) |
| Rare unlocks | One common rare per finished round, and the courier's next rare on a win, **at any level** |
| Restoration | One place per win, **at any level** |
| Visibility | Album courier tab shows the highest level; title shows the best line |

**The gap:** nothing new opens after A8, and the biggest lasting rewards (rares, restorations) ignore the level. From A9 to A15, harder rules are their own only reward.

**Patterns from well-regarded roguelites:**

- **Hades: per-weapon bounties, and milestone statues.** Heat is built from chosen Pact conditions. Bounties are tracked **per weapon**: each new Heat level cleared with a weapon pays a rare resource (Titan Blood, Diamonds, Ambrosia), and repeat clears pay only Darkness ([Kotaku](https://kotaku.com/1845240291), [RPG Site](https://rpgsite.net/feature/10287-hades-pact-of-punishment-heat-modifiers-and-how-to-maximize-your-rewards)). Bounties stop at Heat 20, while the Pact goes to 63 for bragging ([Steam discussion](https://steamcommunity.com/app/1145360/discussions/0/4931980436568010166)). **Skelly's statues** at Heat 8, 16 and 32 are pure trophies placed in the hub ([TrueAchievements](https://www.trueachievements.com/game/Hades/walkthrough/7), [The Gamer](https://www.thegamer.com/hades-heat-pact-punishment-trivia/)). *Extreme Measures* changes the bosses themselves, so high Heat shows new content.
- **Hades II: Testaments, Fear and Gifts.** Testaments are bounties for a weapon (or aspect) at a minimum Fear, paying Nightmare to upgrade aspects. The Oath unlocks after the first Chronos win, and "Gifts of the Veil" statues open at 8, 16 and 24 Fear. Guides note there is "no reward for going overboard", so players pick the lowest Fear that meets a Testament ([Mobalytics](https://mobalytics.gg/hades-2/guides/oath-of-the-unseen), [Rogueranker](https://rogueranker.com/?p=12271), [Vandal](https://vandal.elespanol.com/en/hades-2/hades-2-how-to-get-schelemeus-gifts-of-the-veil.html)).
- **Slay the Spire: a pure ladder per character.** Twenty fixed levels, each adding one rule, per character, ending with a double boss. There is no tangible reward; the ladder itself is the draw ([PocketGamer](https://www.pocketgamer.com/slay-the-spire/ascension-guide), [The Gamer](https://www.thegamer.com/slay-the-spire-a20-tips-help/)). **Slay the Spire 2** keeps co-op Ascension as a separate track from solo, not tied to characters ([PC Gamer](https://www.pcgamer.com/games/roguelike/slay-the-spire-2-multiplayer-co-op), [allthings.how](https://allthings.how/slay-the-spire-2-co-op-multiplayer-every-mechanic-and-rule-explained/)). It also added **end-of-run badges** that say what was unique about each run ([PC Gamer](https://www.pcgamer.com/games/card-games/slay-the-spire-2-adds-end-of-run-badges-to-let-you-know-what-was-unique-about-each-adventure-in-latest-beta-patch)).
- **Balatro: stickers on every Joker.** Each of the 8 stakes adds a rule. Higher stakes add Eternal, Perishable and Rental Jokers, which change the build itself rather than raising numbers. Winning puts that stake's coloured **sticker on every Joker used** and on the deck, and the completionist goal is a Gold sticker on every Joker ([Balatro wiki, Stickers](https://balatrogame.fandom.com/wiki/Stickers), [Dot Esports](https://dotesports.com/indies/news/all-balatro-stakes-in-unlock-order)). This turns hundreds of items into personal collection goals.
- **Monster Train: Covenant.** Card and clan unlocks don't need Covenant. Climbing earns **golden card frames** and a **win-streak cup** scaled by Covenant level ([Steam discussion](https://steamcommunity.com/app/1102190/discussions/0/2254560552295577086), [Bloxodes](https://bloxodes.com/articles/monster-train-2-covenant-levels-explained)). Cosmetic proof, not power.
- **Risk of Rain 2: Eclipse.** Eight stacking levels per survivor, one level per win, and a completion marker for each character ([RoR2 wiki.gg](https://riskofrain2.wiki.gg/wiki/Eclipse)). Players find the 8 × survivors grind long; mods exist to shorten it ([Thunderstore](https://thunderstore.io/package/Nuxlar/EasierEclipseClimb/)). A lesson on length.
- **Dead Cells: Boss Cells.** Each cell opens more cell drops, **new blueprints that only drop at higher Boss Cells** (mostly outfits), the Legendary Forge's levels and bonus doors ([TrueAchievements](https://www.trueachievements.com/game/Dead-Cells/walkthrough/9), [Dead Cells wiki](https://deadcells.fandom.com/wiki/Boss_Stem_Cells?oldid=9665)). Content and cosmetics appear as you climb.
- **Vampire Survivors: risk for reward.** Curse and Inverse mode make enemies tougher but multiply gold (Inverse +200% gold, +20% luck), and Inverse sells extra Arcanas ([GameRant](https://gamerant.com/vampire-survivors-inverse-game-mode/), [Rogueranker](https://rogueranker.com/vampire-survivors-curse/)). Difficulty *is* the economy.
- **Ball x Pit: gears per character.** A level's gear is earned by clearing it with a character who hasn't cleared it yet. The next level needs 2–5 gears, so the game pulls you through the whole roster ([xboxplay.games](https://xboxplay.games/ball-x-pit/how-to-unlock-all-levels-in-ball-x-pit-68284), [fdaytalk](https://www.fdaytalk.com/?p=61837)).
- **Dome Keeper: Guild Assignments.** Each assignment has a regular and a challenge difficulty, and each pays a badge. Badges buy small permanent conveniences (more gadget offers, rerolls, extra stats). There is also a Prestige score mode with friend leaderboards ([GamingOnLinux](https://www.gamingonlinux.com/2024/07/dome-keeper-a-keepers-duty-is-a-big-free-upgrade-out-now), [Steam discussion](https://steamcommunity.com/app/1637320/discussions/0/598515730029275433)).

**Patterns to borrow:**

1. **Mark the item, not only the character.** Balatro stickers and Monster Train frames turn every Stamp into a collection goal.
2. **Bounties tied to character × place × level** (Hades, Hades II, Ball x Pit). They point players at things they haven't tried, which suits turf maps.
3. **Trophies in the hub at round-number milestones** (Skelly statues, Gifts of the Veil). Onni town's equivalent is the town itself.
4. **New content higher up** (Dead Cells, Extreme Measures, Lighthouse Night here). The Album's silhouettes already create that pull.
5. **Pick-your-own difficulty after a fixed first ladder** (Pact, Oath). This is where the roadmap's "Postmarks" idea fits.
6. **Keep the ladder short per character, or share progress.** RoR2's grind is a warning. With five couriers × 15 levels, rewards should not *require* every level with every courier.
7. **Proof you can show.** Badges, frames, cups, and end-of-run badges.

Research note: wiki hosts (fandom, balatrowiki) were blocked from this session's network, so the findings above come from web-search summaries of guides and press. Exact numbers (stake effects, Testament counts) differ by patch and should be checked before quoting them in game text.

## 6. Ascension proposals

1. **Courier milestones (A3, A6, A9, A12, A15).**
   - *Hook:* "Reach A6 with Bruno: his workshop coat."
   - *Reward:*
     - A3: a coat recolour;
     - A6: a hat;
     - A9: an umbrella or sled skin;
     - A12: a pet coat;
     - A15: a gold title plaque ("Master Hauler") and a portrait frame in the courier select.
   - *Systems:* wardrobe (outfits per courier, save v13), `cosmetics.json`, courier select, Album couriers tab.
   - Cheap, and a reward every three levels.
2. **Stamp seals (Balatro stickers).**
   - *Hook:* "Your Tailwind has a silver seal. Win at A10 to turn it gold."
   - *Reward:* every Stamp in a winning book records the highest level it won at. The Album's Stamps tab shows a coloured wax seal (A0 plain, A3 bronze, A6 silver, A10 gold, A15 aurora), and a full page of gold seals unlocks a cosmetic.
   - *Systems:* album, the save's `stampsUnlocked` list, the round log (it already stores the book).
3. **Commissions board (Hades bounties and Ball x Pit gears).**
   - *Hook:* the post office board pins jobs such as "Win the Lantern Market Festival as Bruno at A4+" or "Deliver a black seal by Air Mail at A8+".
   - *Reward:* each pays once: a Keepsake joins the black-seal pool, a decor piece for town, or an Album page.
   - *Systems:* turf maps from section 3, black seals, Keepsakes, the restoration board UI.
   - It is what makes players try other couriers on other maps.
4. **Ascension festivals.**
   - *Hook:* "A3 opens the Lantern Festival."
   - *Reward:* a new Festival in the day-5 pool at A3 (Lantern), A6 (Regatta or Launch Day), A10 (Midwinter Ice Fair) and A13 (Fog Point Night). Each has its own parcels to fill Album silhouettes, plus a festival-only cosmetic for the first win.
   - *Systems:* `festivalPool` with `minAscension`, parcels, Album parcels and Days tabs.
5. **Post stamps that grow with the level.**
   - *Hook:* the results show "A9 bonus +18 post stamps".
   - *Reward:* the win bonus becomes +10 plus 2 a level (today it is a flat +10). Climbing then buys wardrobe items faster, like Vampire Survivors' gold for Curse.
   - *Systems:* `postStampsFor`, the wardrobe.
   - A one-line change; balance it against cosmetic prices.
6. **Courier story letters.**
   - *Hook:* "A letter from Bruno's grandmother arrived."
   - *Reward:* each courier gets a five-letter personal story (who they were before Onni town). Letters arrive at A2, A5, A8, A11 and A14, and the last one is a favour chapter in town.
   - *Systems:* story chapters and letters (M21 `story`, `album.favours`), dialogue JSON.
   - The Hades lesson: the story moves only if you climb.
7. **Town trophies (Skelly statues).**
   - *Hook:* "Your first A8 win: the town puts up a bandstand."
   - *Reward:* the first A5, A10 and A15 win with any courier restores a **grand place**: a bandstand, a lantern arch, a courier statue in the square showing the courier who did it. These are render-only decor plus a townsfolk line.
   - *Systems:* restoration board (`PROJECTS`), `decor.json`, dialogue.
8. **Keepsake polish.**
   - *Hook:* "Grandfather's Watch: polished ×3."
   - *Reward:* a Keepsake carried to a win at A5+ gains polish (cosmetic shine, and an Album line on where it has been). At full polish its black-seal offer shows it as a "favourite" you can pick first. This is not extra power, to avoid creep.
   - *Systems:* Keepsakes, black seals, Album.
9. **Pet ribbons.**
   - *Hook:* "Biscuit the corgi wears an A10 ribbon."
   - *Reward:* pets that came along on a high win earn ribbons, then a new idle trick at three ribbons. This is mostly for Wilma, but every courier with a pet gets them.
   - *Systems:* pets, pet coats (wardrobe), the animator.
10. **Postmarks after A10, and a weekly seed.**
    - *Hook:* "Pick your Postmarks: Fog all day (+2), Fragile everything (+3)…"
    - *Reward:* from A10 (or after an A15 win), players may swap one fixed rule for chosen Postmarks with heat values. Total heat sets a Seal for the round: a score multiplier, and a seal on the Album record. A weekly seeded round with a share code lets friends compare without a server.
    - *Systems:* `ascension.json` rules, the `roadmap-enrichment.md` Postmarks idea, the round log, the `?seed` option.
11. **Crew ascension for co-op (Slay the Spire 2).**
    - *Hook:* "Your crew is at A4."
    - *Reward:* co-op rounds climb a separate crew ladder, so mixed couriers aren't blocked by one player's solo level. The crew earns a shared banner and post-office pennant.
    - *Systems:* rounds when co-op is un-parked, and the host save.
12. **End-of-round badges.**
    - *Hook:* "Badges: Steady Hands, Air Mail Ace, No Breakages."
    - *Reward:* two or three short badges on the results screen and in the round log, chosen from the run's stats. Rare badges count toward Commissions.
    - *Systems:* results screen, round log, flourishes data.

## 7. Suggested build order (one PR each)

**Part 1: ascension rewards (cheap, and they make climbing rewarding at once)**

1. **A1 · Level-scaled post stamps and end-of-round badges** (ideas 5 and 12). Sim and UI only, no save change.
2. **A2 · Courier milestones** (idea 1). It needs about 25 new cosmetics, or recolours of existing ones, and a reward line on the results screen. The reward is granted into `cosmetics.owned`, so there is no schema change.
3. **A3 · Stamp seals** (idea 2). Save v14: per-Stamp best level, with a migration that seeds it from the round log. Then the Album seal display.

**Part 2: turf maps on today's districts**

4. **T1 · Turf framework:**
   - `turf` and `tough` fields on day cards;
   - the briefing badge;
   - the home-turf bonus and local tip;
   - balance-bot cells per card.
5. **T2 · Lantern Market:**
   - a crowd-density multiplier for market paths (layout tool);
   - a glide-ceiling zone;
   - a hard card.
6. **T3 · Kite Hill:** wind bends thrown parcels; a turf card.
7. **T4 · Ice Fair:** thin-ice zones on the snow card.

**Part 3: ascension content**

8. **A4 · Ascension festivals I:** the Lantern Festival at A3 (it reuses T2) and the Ice Fair Festival at A10.
9. **A5 · Commissions board** (idea 3). Save: commissions done.
10. **A6 · Courier story letters**, Bruno and Ronja first (idea 6). Then **A7 · Town trophies** (idea 7).

**Part 4: regions (the big ones)**

11. **R0 · Data-driven region registry** (a refactor of `regionAt`/`districtAt` in `level.ts`). No gameplay change.
12. **R1 · Bot upgrade:** the balance bot plays Air Mail and drop-offs, so that Kai and Siri maps can be judged.
13. **R2 · The Skerries** (moving platforms, ferries), then **R3 · Fell Valley** (goods lift, thermals), each with its Festival.

Later: Postmarks and the weekly seed (idea 10); crew ascension when co-op returns.

Per `CLAUDE.md`, each part is a milestone: plan, review, build, then tests and a deploy.

## 8. Open questions for the owner

1. **Turf strength:** should a turf map be clearly easier for its courier (a chosen easy day), or only slightly better with a counter for everyone? I recommend slightly better, plus a local tip.
2. **The Lantern Market's theme:** a visiting sister-town fair inside the Nordic harbour, or a permanent quarter of town? It affects art scope and whether it is a card or a district.
3. **Regions or cards:** are you happy for the first four turf maps to reuse current districts as day cards, with new regions (Skerries, Fell Valley) waiting until after the region refactor?
4. **Ascension pace:** should rares and restorations stay unlocked by wins at *any* level (kind to casual players), or should some move behind levels (more pull to climb)? I propose keeping them as they are and adding new rewards on top.
5. **Cosmetic budget:** courier milestones need about 25 cosmetics. Are recolours of existing pieces acceptable, or should each be new art?
6. **Postmarks:** after A15 only, or instead of part of the fixed ladder from A10?
7. **Co-op:** when co-op returns, should it get its own crew ladder (Slay the Spire 2's model) or use the host's courier level?
8. **Bot work:** is it worth a PR to teach the balance bot Kai's throws and Siri's air moves before building their maps? Without it, their balance relies on hand play-tests.
