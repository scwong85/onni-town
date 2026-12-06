# Onni town

Browser-based 3D cozy delivery roguelite for 1–4 players. See `docs/DESIGN.md`.

```
npm install
npm run dev        # dev server
npm run typecheck  # app + sim (sim has no DOM types)
npm test           # Vitest unit tests
npm run test:e2e   # Playwright smoke (needs `npx playwright install chromium`; set PW_CHROMIUM to use an existing binary)
npm run build      # production build into dist/ (set VITE_BASE=/onni-town/ for Pages)
```

Deploys to GitHub Pages from `main` via `.github/workflows/deploy.yml` (repo Settings → Pages → Source: GitHub Actions).

## Controls

WASD / left stick move · Space / A jump, hold in the air to glide · F / X interact (pick up, deliver, advance dialogue) · G / B drop · Q E / right stick rotate camera in 45° steps.

URL options: `?seed=<n>` day seed, `?day=<seconds>` day length (default 180).

## Online play (M3)

Click **Invite friends** on the morning screen to copy a share link (`?room=CODE`); friends who open it join the lobby and the host starts the day. Up to 4 players; solo is the same host code with no guests.

- `VITE_TURN_ENDPOINT` (optional): URL of the TURN-credentials Worker (`worker/turn-credentials.js`). Without it, only STUN is used and some networks will not connect.
- E2E/dev only (`VITE_E2E=1`): `?net=bc` (BroadcastChannel transport), `lat=` / `jit=` simulated one-way latency and jitter in ms, `host=1`, `name=`.

## Co-op verbs (M4)

- **Throw:** hold left mouse / right trigger, release to throw; a teammate in front is auto-aimed. **Catch:** Interact while it is in the air.
- **Two-person parcels (sofa):** Interact to lift one end, a friend Interacts to grab the other; walk the same way. Drop with G / B.
- **Boost:** stand still holding Interact; a friend who jumps next to you goes much higher.
- Debug: `?parcels=cake,soup,sofa` chooses the day's parcels.
