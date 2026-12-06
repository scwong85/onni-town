# Changelog

## 2026-12-06 — M0 Skeleton
- Vite + TypeScript (strict) + Three.js + Rapier; Vitest.
- `sim/` (rng, Rapier wrapper, world state) split from `render/`; architecture test and a DOM-free tsconfig for `sim/` enforce it.
- 60 Hz fixed-step loop with accumulator, step cap and render interpolation.
- A capsule drops onto a ground plane and rests there.
- GitHub Actions: typecheck, test, build on every push/PR; deploy to Pages from `main`.
- Not yet verified: the live Pages deploy (needs Pages source set to GitHub Actions and a push to `main`).
- Note: production bundle is ~4.9 MB (1.8 MB gzip), mostly inlined Rapier WASM; within the 15 MB load budget.
- Next: M1 — Courier moves (plan first).

## 2026-12-06
- Added `docs/DESIGN.md`, `CLAUDE.md`, `docs/plans/M0-skeleton.md` and this changelog.
