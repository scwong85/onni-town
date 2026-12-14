# Onni town

Browser-based 3D cozy delivery roguelite, 1–4 players, online over WebRTC. Full spec: `docs/DESIGN.md` (source of truth for scope, data model, milestones).

## Rules

- `src/sim/` is pure logic and must never import Three.js (or DOM APIs). `src/render/` reads sim state and never mutates it.
- Input becomes an `InputFrame` before the sim reads it; local and networked play use the same path.
- Content (parcels, Stamps, NPCs, dialogue) lives in JSON under `src/data/`, not in code.
- Sim is deterministic from the day seed (mulberry32 in `sim/rng.ts`); no `Math.random()` in `sim/`.
- Solo runs the same host code with zero guests; keep one code path.
- Saves carry a version; add a migration in `save/migrate.ts` for any schema change.
- Keep `CREDITS.md` current for every asset added.

## Workflow

- One milestone per session (M0–M7 in the design doc). Plan first, get it reviewed, then implement.
- No new feature until the current milestone's "Done when" passes.
- Every milestone ends with tests (Vitest for sim, Playwright smoke) and a deploy.
- Read `CHANGELOG.md` at the start of a session; update it at the end.
- A change that touches only Markdown files needs no CI: open the pull request and merge it (the workflow skips checks, build and deploy for it). Any other file in the change runs everything.
