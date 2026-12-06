# M0 — Skeleton: plan

**Done when** (from DESIGN.md): a capsule stands on a ground plane, the build deploys to GitHub Pages, one sim unit test passes.

## Decisions to confirm

1. **Package manager:** npm (default, no extra tooling in CI). Alternative: pnpm.
2. **Capsule physics:** Rapier owns the capsule body in `sim/physics.ts`; the sim exposes plain positions. M0 uses a simple dynamic/kinematic capsule on a static ground collider (no character controller yet, that is M1).
3. **Pages base path:** Vite `base` set from `VITE_BASE` env (`/onni-town/` in CI, `/` locally).
4. **Playwright smoke:** deferred to M1 (needs real gameplay to assert). M0 deploy gate is lint + typecheck + Vitest + build.

## Steps

1. **Scaffold**: `package.json`, `tsconfig.json` (strict, `noUncheckedIndexedAccess`), `vite.config.ts`, `index.html`, `.gitignore`. Deps: `three`, `@dimforge/rapier3d-compat`; dev: `typescript`, `vite`, `vitest`, `@types/three`.
2. **Enforce the sim/render split**: a Vitest test (`tests/architecture.test.ts`) that scans `src/sim/**` and fails on imports of `three`, `render/`, `ui/`, `input/` or DOM globals; plus a TS config for `sim/` without the `DOM` lib so `document`/`window` don't typecheck.
3. **Sim core** (`src/sim/`, no Three.js):
   - `rng.ts`: mulberry32.
   - `physics.ts`: async Rapier init wrapper, ground collider, one capsule body, `step(dt)`.
   - `world.ts`: `createWorld()`, `update(state, inputs, dt)` (inputs empty in M0), plain-data `WorldState` with `tick` and player capsule position.
4. **Fixed-step loop** (`src/loop.ts`): 60 Hz accumulator, clamped max steps per frame (avoids spiral of death), returns interpolation alpha. Pure and unit-testable (takes a time source).
5. **Render** (`src/render/`): `scene.ts` (renderer, light, ground plane, capsule mesh), `camera.ts` (fixed angled camera for now). Keeps previous and current sim positions and lerps by alpha. Never mutates sim state.
6. **Boot** (`src/main.ts`): init Rapier, create world, start loop; capsule drops onto the ground and rests there.
7. **Tests (Vitest)**:
   - `rng.test.ts`: same seed gives the same sequence; different seeds differ.
   - `world.test.ts`: after N ticks the capsule rests at ground height (the required "one sim unit test"), and two runs from the same state are identical.
   - `loop.test.ts`: accumulator steps correctly for uneven frame times and clamps.
   - `architecture.test.ts` as above.
8. **CI + deploy**: `.github/workflows/deploy.yml`: on push to `main`: `npm ci`, typecheck, test, build, upload `dist/`, deploy via `actions/deploy-pages`. A second job runs the same checks on PRs without deploying. Repo setting required: Pages source = GitHub Actions.
9. **Housekeeping**: `README.md` (run/test/build commands), `CREDITS.md` (empty, lists three/rapier licences), update `CHANGELOG.md`.

## Risks

- **Rapier WASM under Vite/Pages:** the `-compat` build inlines the WASM, so no extra asset config. Verify in the production build.
- **Vitest + Rapier:** WASM init in Node can differ from the browser; tests use the compat build and `await RAPIER.init()` in setup.
- **Determinism:** Rapier is only "deterministic enough"; M0 asserts same-process repeatability only. Cross-client determinism is revisited at M3/M5.

## Verification before calling it done

- `npm run typecheck && npm test && npm run build` pass locally.
- `npm run dev` in headless Chromium (Playwright): screenshot shows the capsule resting on the ground, no console errors.
- Production build served with `vite preview` behaves the same with the `/onni-town/` base.
- Deploy workflow green on `main` and the live Pages URL loads. This needs Pages enabled in repo settings, which I can't do from here.

## Out of scope

Character controller, input, gamepad, toon shader, networking, assets, Playwright suite.
