# Changelog

## 2026-12-06 — M1 Courier moves
- Courier walks, jumps (coyote time + jump buffer) and glides (hold jump in air; fall speed capped) via a Rapier kinematic character controller; all tuning in `MOVEMENT` (`sim/players.ts`).
- `InputFrame` (world-space move vector + button bitmask) in `sim/input.ts`; `input/` turns keyboard, mouse and Gamepad API (standard mapping, polled each frame, radial deadzone) into frames. Camera-yaw steps (Q/E, right stick) are separate from sim input.
- Follow camera: 45° pitch, 10 m (14 m while gliding), critically damped ~0.15 s, 45° yaw snaps.
- Toon look: shared 4-step gradient `MeshToonMaterial` + `OutlineEffect`. The courier is a procedural placeholder (`render/character.ts`, `animator.ts`), not the KayKit model: GitHub access in the build environment was limited to this repo, so the pack could not be fetched. Swap only touches those two files.
- Test island (`src/data/testIsland.json`) with a stepped box tower; same data builds colliders and meshes.
- Tests: 27 Vitest unit tests; first Playwright smoke test (`npm run test:e2e`) with a mocked gamepad walks, teleports to the tower top, glides off and checks the fall-speed cap. CI runs it.
- Not verified by me: 60 fps on real hardware and a real physical controller (headless software GL only).
- Note: `window.__onni` debug hook exists in dev and `VITE_E2E` builds only.
- Next: M2 — One delivery, one day (plan first).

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
