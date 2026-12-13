# Onni town

Browser-based 3D cozy delivery roguelite for 1–4 players. **New here? Read the guide: `docs/HELP.md`** (how to play, every rule, Stamp, combo and unlock, and how to develop the game). Original design: `docs/DESIGN.md`.

```
npm install
npm run dev        # dev server
npm run typecheck  # app + sim (sim has no DOM types)
npm test           # Vitest unit tests
npm run test:e2e   # Playwright smoke (needs `npx playwright install chromium`; set PW_CHROMIUM to use an existing binary)
python3 tools/gen_help.py  # refresh the generated tables in docs/HELP.md after editing src/data/
npm run build      # production build into dist/ (set VITE_BASE=/onni-town/ for Pages)
```

Deploys to GitHub Pages from `main` via `.github/workflows/deploy.yml` (repo Settings → Pages → Source: GitHub Actions).

## Controls

WASD / left stick move · Space / A jump, hold in the air to glide (rank 2+), jump again in the air or against a wall to double-jump / wall-kick (rank 4+) · Shift / LT kick-sled (rank 3+) · C / RB gale dash (rank 5) · E (or F) / X interact (pick up, deliver, advance dialogue) · Q (or G) / B drop · hold Mouse / RT throw · 1 2 3 / d-pad pick a Stamp · mouse / right stick / , . camera · Tab quests · R follow a parcel · V free camera (click the game, then move the mouse to look, Esc frees the mouse; right-drag and the right stick also look) · Esc settings (controls, camera, see-through, music volume, art style). Every key and button can be rebound in Settings → Controls.

URL options: `?seed=<n>` day seed, `?day=<seconds>` day length (default 900 = 15 minutes), `?weather=clear|fog|snow|gale` and `?event=market|gulls|bridge|lanterns` force today's forecast, `?style=diorama|storybook|cel` (default: Lantern Diorama).

On phones and tablets (or with `?touch=1`): left thumb stick to move, buttons on the right, swipe the right side to turn the camera, tap Stamp cards to pick them. Play in landscape.

## Online play (M3)

Click **Invite friends** on the morning screen to copy a share link (`?room=CODE`); friends who open it join the lobby and the host starts the day. Up to 4 players; solo is the same host code with no guests.

- `VITE_TURN_ENDPOINT` (optional): URL of the TURN-credentials Worker (`worker/turn-credentials.js`). Without it, only STUN is used and some networks will not connect.
- E2E/dev only (`VITE_E2E=1`): `?net=bc` (BroadcastChannel transport), `lat=` / `jit=` simulated one-way latency and jitter in ms, `host=1`, `name=`.

## Co-op verbs (M4)

- **Throw:** hold left mouse / right trigger, release to throw; a teammate in front is auto-aimed. **Catch:** press or hold Interact while it is in the air.
- **Two-person parcels (sofa):** Interact to lift one end, a friend Interacts to grab the other; walk the same way. Drop with G / B.
- **Boost:** stand still holding Interact; a friend who jumps next to you goes much higher.
- Debug: `?parcels=cake,soup,sofa` chooses the day's parcels.

## Days, Stamps and saves (M5–M7)

- Every day is planned from its seed: weather (clear, fog, snow, gale), one town event (market festival, seagull raid, bridge works, lantern night), and 8–18 parcels scaled to the number of couriers. The morning screen shows the forecast.
- Stamp drafts: a shared Stamp for the team plus a pick-1-of-3 for each courier when the day starts and after every third delivery. Three Stamps of a kind unlock a synergy.
- Evening at the post office: Warmth, Coins and friendship hearts are saved in this browser (`localStorage` key `onni.save`). Spend Warmth on a rank test (the letter arrives the next morning) or on restoring the canal café. Unfinished parcels come back as late mail. The host's save decides the town; everyone keeps their own rank and hearts.
- Solo couriers get a seal pup that follows them and fetches parcels they threw and nobody caught.
- `?parcels=cake,soup,sofa` still gives the fixed M2–M4 test days (nothing is saved on those).

## Depth and growth (M8–M9)

- Five ranks: Trainee, then glide (2), kick-sled (3), double jump and wall kick (4), gale dash and gust riding (5). Districts open with the team's best rank: Harbour (1), Old Town (2), Hill (3), Lighthouse Cliffs (4), Island (5).
- Secret parcels: deliver only when nobody else is standing near the recipient. Solo couriers carry two-person parcels on a cart.
- Friendship: 3 hearts with some townsfolk opens a shortcut; 5 hearts unlocks their personal Stamp.
- Restore the café, bakery, sauna, ski hill, lighthouse and ferry pier in the evening (each needs a rank). The outfitter sells outfits, hats, satchels, sled paint, umbrellas and a cat for Coins.

## Who's who and where parcels come from

- Every parcel waits with the townsperson who sends it, in front of them (green tag: "has 2 parcels to send"). Walk up and press Interact to receive it; they tell you who it is for. Unfinished mail and rank letters wait at the post office with Halla.
- Townsfolk wear their own hats and glasses and come in different heights; their name and job show when you are close. The person you are carrying a parcel for has a gold tag and a marker, wherever they are. The Gossip Stamp tags everyone who is waiting for mail.
- Townsfolk, passers-by, lamp posts, trees, benches, fences and signposts are solid.

