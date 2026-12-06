import { mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import { chromium, type Browser, type Page } from 'playwright';
import { build, preview } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SHOTS = process.env.E2E_SHOTS; // optional dir for screenshots
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let browser: Browser, server: Awaited<ReturnType<typeof preview>>;
const BASE = 'http://localhost:4174/';

type Vec = { x: number; y: number; z: number };
type Hook = {
  world: { state: { players: { mode: string; pos: Vec; vel: Vec }[]; parcels: { holder: number | null; delivered: boolean }[] } };
  fps: number;
};

async function open(url: string): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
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
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__onni);
  return { page, errors };
}

const setPad = (page: Page, axes: number[], pressed: number[] = []) =>
  page.evaluate(([a, b]) => { (window as any).__pad = { axes: a, pressed: b }; }, [axes, pressed] as const);
const tap = async (page: Page, button: number) => {
  await setPad(page, [0, 0, 0, 0], [button]);
  await page.waitForTimeout(150);
  await setPad(page, [0, 0, 0, 0]);
  await page.waitForTimeout(150);
};
const snap = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const teleport = (page: Page, x: number, y: number, z: number) =>
  page.evaluate(([a, b, c]) => (window as any).__onni.teleport(a, b, c), [x, y, z] as const);
const state = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __onni: Hook }).__onni.world.state;
    const p = s.players[0]!;
    return { mode: p.mode, pos: { ...p.pos }, vel: { ...p.vel }, parcel: { ...s.parcels[0]! } };
  });

beforeAll(async () => {
  process.env.VITE_E2E = '1';
  await build({ logLevel: 'warn', base: '/', build: { outDir: 'dist-e2e', emptyOutDir: true } });
  server = await preview({ logLevel: 'warn', base: '/', build: { outDir: 'dist-e2e' }, preview: { port: 4174, strictPort: true } });
  browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
  });
});

afterAll(async () => {
  await browser?.close();
  await new Promise<void>((r) => (server?.httpServer as Server | undefined)?.close(() => r()) ?? r());
});

describe('M1 movement', () => {
  let page: Page, errors: string[];
  beforeAll(async () => {
    ({ page, errors } = await open(`${BASE}?seed=1`));
    await snap(page, '0-morning');
    await page.click('#start-day');
  });
  afterAll(() => page?.close());

  it('courier lands and idles on the ground', async () => {
    await page.waitForTimeout(1500);
    expect((await state(page)).mode).toBe('grounded');
    await snap(page, '1-standing');
  });

  it('walks with a gamepad stick', async () => {
    const z0 = (await state(page)).pos.z;
    await setPad(page, [0, -1, 0, 0]);
    await page.waitForTimeout(600);
    await setPad(page, [0, 0, 0, 0]);
    expect(z0 - (await state(page)).pos.z).toBeGreaterThan(1);
  });

  it('glides off the tower with A held, fall speed capped', async () => {
    await teleport(page, 0, 4.55, 1.5);
    await page.waitForTimeout(300);
    expect((await state(page)).mode).toBe('grounded');
    await setPad(page, [0, 1, 0, 0], [0]); // stick down = walk +z off the edge, A held
    let glided = false, minVy = 0;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(50);
      const p = await state(page);
      if (p.mode === 'gliding') { glided = true; minVy = Math.min(minVy, p.vel.y); if (i > 12) await snap(page, '2-gliding'); }
    }
    expect(glided).toBe(true);
    expect(minVy).toBeGreaterThanOrEqual(-2.05);
    await setPad(page, [0, 0, 0, 0]);
    await page.waitForTimeout(1500);
    expect((await state(page)).mode).toBe('grounded');
  });

  it('reports a frame rate and no console errors', async () => {
    const fps = await page.evaluate(() => (window as any).__onni.fps as number);
    console.log(`headless software-GL fps (not representative): ${fps.toFixed(1)}`);
    expect(fps).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

describe('M2 one delivery, one day', () => {
  let page: Page, errors: string[];
  beforeAll(async () => {
    ({ page, errors } = await open(`${BASE}?seed=5&day=16`));
  });
  afterAll(() => page?.close());

  it('shows the morning screen with the day\'s parcel and waits for Start', async () => {
    const text = await page.textContent('#morning');
    expect(text).toContain('Birthday cake');
    expect(text).toContain('Aino');
    const t0 = await page.evaluate(() => (window as any).__onni.world.state.tick);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as any).__onni.world.state.tick)).toBe(t0);
    await page.click('#start-day');
    await page.waitForTimeout(300);
    expect(await page.$('#morning')).toBeNull();
  });

  it('picks up the parcel, delivers it, and reads the reaction', async () => {
    await teleport(page, -2.5, 0.92, 9);
    await page.waitForTimeout(300);
    expect(await page.textContent('#prompt')).toContain('Pick up');
    await snap(page, '3-pickup-prompt');
    await tap(page, 2);
    expect((await state(page)).parcel.holder).toBe(0);

    await teleport(page, 0, 0.92, -7.5);
    await page.waitForTimeout(300);
    expect(await page.textContent('#prompt')).toContain('Deliver to Aino');
    await tap(page, 2);
    await page.waitForSelector('#dialogue', { state: 'visible' });
    expect(await page.textContent('#dialogue')).toContain('Aino');
    await snap(page, '4-dialogue');
    for (let i = 0; i < 6 && (await page.isVisible('#dialogue')); i++) await tap(page, 2);
    expect(await page.isVisible('#dialogue')).toBe(false);
    expect((await state(page)).parcel.delivered).toBe(true);
  });

  it('announces golden hour, ends at sunset and shows the results screen', async () => {
    await page.waitForSelector('#golden-banner.show', { timeout: 20_000 });
    await snap(page, '5-golden-hour');
    await page.waitForSelector('#results', { timeout: 20_000 });
    await snap(page, '6-results');
    expect(await page.textContent('#res-stars')).toBe('3');
    expect(await page.textContent('#res-warmth')).toBe('3');
    expect(await page.textContent('#res-coins')).toBe('15');
    expect(await page.textContent('#res-late')).toBe('0');
    expect(errors).toEqual([]);
  });
});
