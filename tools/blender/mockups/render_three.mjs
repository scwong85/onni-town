// Screenshot the courier mock-up viewer with Playwright (research only).
//   npx vite --port 5199 &            (from the repo root)
//   node tools/blender/mockups/render_three.mjs <outdir> <job> [<job> ...]
// A job is a query string for viewer/index.html plus "&out=name", e.g.
//   "model=current&id=kai&cam=full&out=kai_current"
// Prints each job's triangle and draw-call stats as JSON lines.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [outdir, ...jobs] = process.argv.slice(2);
mkdirSync(outdir, { recursive: true });
const base = process.env.VIEWER ?? 'http://localhost:5199/tools/blender/mockups/viewer/index.html';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const job of jobs) {
  const p = new URLSearchParams(job);
  const out = p.get('out');
  const w = Number(p.get('w') ?? 600), h = Number(p.get('h') ?? 800);
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.goto(`${base}?${job}`);
  await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 120000 });
  const err = await page.evaluate(() => window.__error);
  if (err) { console.error(job, err); await page.close(); continue; }
  await page.waitForTimeout(150);
  await page.locator('canvas').screenshot({ path: join(outdir, `${out}.png`), omitBackground: true });
  console.log(JSON.stringify({ out, ...(await page.evaluate(() => window.__stats)) }));
  await page.close();
}
await browser.close();
