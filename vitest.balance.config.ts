import { defineConfig } from 'vitest/config';

/** The balancing tools (docs/plans/balancing.md): run on demand with `npm run balance`, not in CI. */
export default defineConfig({
  test: { include: ['tests/balance/*.bal.ts'], testTimeout: 3_600_000, hookTimeout: 120_000 },
});
