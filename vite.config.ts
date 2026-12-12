import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * The service worker (public/sw.js) learns this build's files, so a new deploy drops the old hashed ones
 * from players' caches instead of keeping every version forever. It also makes sw.js change on every
 * deploy, which is what tells browsers to update it.
 */
function swBuildList(): Plugin {
  let files: string[] = [];
  let outDir = 'dist';
  return {
    name: 'onni-sw-build-list',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    generateBundle(_o, bundle) { files = Object.keys(bundle).filter((f) => f.startsWith('assets/')).sort(); },
    closeBundle() {
      const sw = join(outDir, 'sw.js');
      if (!existsSync(sw)) return;
      const src = readFileSync(sw, 'utf8');
      writeFileSync(sw, src.replace('const BUILD = [];', `const BUILD = ${JSON.stringify(files)};`));
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [swBuildList()],
  test: { include: ['tests/*.test.ts'] },
});
