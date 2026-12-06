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

WASD / left stick move · Space / A jump, hold in the air to glide · Q E / right stick rotate camera in 45° steps.
