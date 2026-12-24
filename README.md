# Onni town

Browser-based 3D cozy delivery roguelite for 1–4 players. **New here? Read the guide: `docs/HELP.md`** (how to play, every rule, Stamp, combo and unlock, and how to develop the game). Original design: `docs/DESIGN.md`. Per-change history: `CHANGELOG.md`; plans: `docs/plans/`.

```
npm install
npm run dev        # dev server
npm run typecheck  # app + sim (sim has no DOM types)
npm test           # Vitest unit tests
npm run test:e2e   # Playwright smoke (needs `npx playwright install chromium`; set PW_CHROMIUM to use an existing binary)
python3 tools/gen_help.py  # refresh the generated tables in docs/HELP.md after editing src/data/
npm run build      # production build into dist/ (set VITE_BASE=/onni-town/ for Pages)
```

Publishing to GitHub Pages on merge is off for now. A manual run of `.github/workflows/deploy.yml` on `main` still publishes there; uncomment its `push` lines to publish on every merge again (repo Settings → Pages → Source: GitHub Actions).

## Controls

WASD / left stick move · Space / A jump, hold in the air to glide, jump again to double-jump or wall-kick (with the skills) · Shift / LT kick-sled · C / RB gale dash · V or right mouse / Y Mail Hook · E (or F) / X interact (pick up, deliver, advance dialogue) · Q (or G) / B drop · hold left mouse / RT throw · X / LB send (a pet, or your subclass's move) · 5 6 / d-pad ◀ ▶ eat a Snack · 1 2 3 / d-pad pick a Stamp · mouse / right stick / , . camera · Tab quests · M map · R follow a parcel · T see-through walls · middle mouse (or Z) / R3 ping · Esc settings. Every key and button can be rebound in Settings → Controls.

URL options: `?seed=<n>` day seed, `?day=<seconds>` day length (default 300 = 5 minutes, the length of a round day and of a free-play day), `?weather=clear|fog|snow|gale` and `?event=market|bridge|lanterns|lantern_market|kites|ice_fair` force today's forecast, `?style=diorama|storybook|cel` (default: Lantern Diorama), `?mode=endless` plays *free play* instead of a round (the title's *Free play* button), and `&challenge=meri|olli|mei` a district challenge.

On phones and tablets (or with `?touch=1`): left thumb stick to move, buttons on the right, swipe the right side to turn the camera, tap Stamp cards to pick them. Play in landscape.

## Online play (M3) and Free play

Rounds are solo today: the title has no Host or Join button. Free play is on the title screen and online play is reached by URL; both are the free-play day: rank-based moves, plus a persistent Stamp book you grow by picking Stamps, couriers you hire at the evening, and Festival days (see `docs/HELP.md`, *Free play*). Open the game with `?mode=endless`, click **Invite friends** on the morning screen to copy a share link (`?room=CODE`); friends who open it join the lobby and the host starts the day. Up to 4 players; solo is the same host code with no guests. How to bring both modes up to the round game is in `docs/plans/F1-free-play-and-co-op.md` (waiting for review).

- `VITE_TURN_ENDPOINT` (optional): URL of the TURN-credentials Worker (`worker/turn-credentials.js`). Without it, only STUN is used and some networks will not connect.
- E2E/dev only (`VITE_E2E=1`): `?net=bc` (BroadcastChannel transport), `lat=` / `jit=` simulated one-way latency and jitter in ms, `host=1`, `name=`.

## Co-op verbs (M4)

- **Throw:** hold left mouse / right trigger, release to throw; a teammate in front is auto-aimed. **Catch:** press or hold Interact while it is in the air.
- **Two-person parcels (sofa):** Interact to lift one end, a friend Interacts to grab the other; walk the same way. Drop with Q / B.
- **Boost:** stand still holding Interact; a friend who jumps next to you goes much higher.
- Debug: `?parcels=cake,soup,sofa` chooses the day's parcels.

## The game today (after M39 and the two moves slices)

A *round* is five days ending in a Festival. You pick a courier (Ronja, Kai, Wilma, Bruno or Siri; each has two subclasses), build a **book of Stamps** (227 of them, 36 combos, ten of them *Bargains* that change a rule for a price, role badges Engine / Scaler / Multiplier / Safety / Utility), and meet each day's star goal; the Festival's star target on day 5 decides the round. Details for everything below are in `docs/HELP.md`.

- **Moving**: speed is kept for a moment instead of braked, a tap hops and a held jump goes high, a jump on landing skips. Ronja vaults low things, Kai passes the parcel ahead and catches it in the air, Wilma leapfrogs off a pet, Bruno rolls on faster and faster, and Siri speeds up while she stays off the street. Three different moves on the way are a *fine line*: +1 ★, three a day.
- **Days**: day three of a round is a climb, a storm or a hand-over, and free play has eight district challenges. Also weather (clear, fog, snow, gale), a town event, day cards with courier **turf** (favoured and tough days), happenings (gull heist, heat wave, cold snap and others) and a mail stream until sunset. Tips pay for distance and weight.
- **Mail Hook**: catches brass rings on roofs and lamps and slings you on the way you steer, or brings a loose parcel to you.
- **Animals** (free play): ten to meet, name and bring along, with a field book; one with a full page can teach another its trick.
- **Parcels**: fragile, heavy, hot, cold, urgent, secret, alive and two-person traits; you carry, throw, catch, sled and glide them.
- **Progress**: ranks 1–5 open movement and districts; **Ascension A1–A15 per courier** (A6 weather shifts, A11 bumpy cobbles, A12 runaway parcels and A14 grumpy mail are behaviour rules); courier legendaries at A6 and A15; masteries, seals, badges, commissions, town trophies and courier story letters; the Album records it all.
- **World**: harbour town, Old Town (one Grand Bridge over the canal), Hill, Lighthouse Cliffs, Island, the village of **Fog Point**, the islets of **the Skerries** (by ferry from the Island's south shore, with the boathouse store) and **Chinatown** (red and orange halls, a paifang gate, a lantern shop, a cable lift). All three outer places are streamed regions with their own music. Bus, ferry and lift trips are instant and cost 10 s of the day. Festivals: Market, Lantern, Lighthouse Night, Midwinter Ice Fair.
- **Shop and book**: evening shop with a "fills a gap" highlight for missing roles, a stack cue on every card, event pick screens (trade, sell, upgrade, workbench) with full Stamp cards.
- **Onboarding**: a small *Quick start* controls card on first launch, then one-time tips that point at the live HUD (plus a full *How to play* guide on request); the *Deliver to* card and the day clock sit top centre on desktop and phone.
- **Tech**: save version 29 (`save/migrate.ts` upgrades older saves), network protocol 38, co-op over WebRTC (host runs the sim, guests send inputs; endless day only for now), mobile landscape PWA, rebindable controls, Quit to title from Settings during a round.
- **Next**: `docs/plans/G1-gameplay-plan.md` (M40 onwards); co-op catch-up waits for the owner (`docs/plans/F1-free-play-and-co-op.md`).

## Balance and tests

`npm test` (Vitest, headless sim with bots), `npm run test:e2e` (Playwright), `npm run balance` (bot-played rounds per courier and level, output in `docs/balance/`). CI runs typecheck, unit tests and e2e on every pull request. A change that touches only Markdown files skips CI entirely (`paths-ignore: ['**/*.md']` in `.github/workflows/deploy.yml`).
