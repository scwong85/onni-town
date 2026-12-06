import { mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import { chromium, type Browser, type Page } from 'playwright';
import { build, preview } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SHOTS = process.env.E2E_SHOTS; // optional dir for screenshots
let browser: Browser, page: Page, server: Awaited<ReturnType<typeof preview>>;

type Hook = {
  world: { state: { players: { mode: string; pos: { x: number; y: number; z: number }; vel: { x: number; y: number; z: number } }[] } };
  teleport(x: number, y: number, z: number): void;
  fps: number;
};
const player = () => page.evaluate(() => {
  const p = (window as unknown as { __onni: Hook }).__onni.world.state.players[0]!;
  return { mode: p.mode, pos: { ...p.pos }, vel: { ...p.vel } };
});
const setPad = (axes: number[], pressed: number[] = []) =>
  page.evaluate(([a, b]) => { (window as any).__pad = { axes: a, pressed: b }; }, [axes, pressed] as const);
shot();
function shot() { if (SHOTS) mkdirSync(SHOTS, { recursive: true }); }
const snap = async (name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

beforeAll(async () => {
  process.env.VITE_E2E = '1';
  await build({ logLevel: 'warn', base: '/', build: { outDir: 'dist-e2e', emptyOutDir: true } });
  server = await preview({ logLevel: 'warn', base: '/', build: { outDir: 'dist-e2e' }, preview: { port: 4174, strictPort: true } });
  browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
  });
  page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  await page.addInitScript(() => {
    (window as any).__pad = null;
    navigator.getGamepads = () => {
      const s = (window as any).__pad;
      if (!s) return [];
      return [{
        connected: true, id: 'mock', index: 0, mapping: 'standard', axes: s.axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: s.pressed.includes(i), touched: false, value: s.pressed.includes(i) ? 1 : 0 })),
      } as unknown as Gamepad];
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  (page as any).__errors = errors;
  await page.goto('http://localhost:4174/');
  await page.waitForFunction(() => (window as any).__onni);
});

afterAll(async () => {
  await browser?.close();
  await new Promise<void>((r) => (server?.httpServer as Server | undefined)?.close(() => r()) ?? r());
});

describe('smoke', () => {
  it('courier lands and idles on the ground', async () => {
    await page.waitForTimeout(1500);
    const p = await player();
    expect(p.mode).toBe('grounded');
    await snap('1-standing');
  });

  it('walks with a gamepad stick', async () => {
    const z0 = (await player()).pos.z;
    await setPad([0, -1, 0, 0]);
    await page.waitForTimeout(600);
    await setPad([0, 0, 0, 0]);
    expect(z0 - (await player()).pos.z).toBeGreaterThan(1);
  });

  it('glides off the tower with A held, fall speed capped', async () => {
    await page.evaluate(() => (window as any).__onni.teleport(0, 4.55, 1.5));
    await page.waitForTimeout(300);
    expect((await player()).mode).toBe('grounded');
    await setPad([0, 1, 0, 0], [0]); // stick down = walk +z off the edge, A held
    let glided = false, minVy = 0;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(50);
      const p = await player();
      if (p.mode === 'gliding') { glided = true; minVy = Math.min(minVy, p.vel.y); if (i > 12) await snap('2-gliding'); }
    }
    expect(glided).toBe(true);
    expect(minVy).toBeGreaterThanOrEqual(-2.05);
    await setPad([0, 0, 0, 0]);
    await page.waitForTimeout(1500);
    expect((await player()).mode).toBe('grounded');
  });

  it('reports a frame rate and no console errors', async () => {
    const fps = await page.evaluate(() => (window as any).__onni.fps as number);
    console.log(`headless software-GL fps (not representative): ${fps.toFixed(1)}`);
    expect(fps).toBeGreaterThan(0);
    expect((page as any).__errors).toEqual([]);
  });
});
