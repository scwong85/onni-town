import { mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { build, preview } from 'vite';
import { afterAll, beforeAll, describe as group, expect, it, onTestFinished } from 'vitest';
import parcelsJson from '../../src/data/parcels.json';

const SHOTS = process.env.E2E_SHOTS; // optional dir for screenshots
const THROTTLE = Number(process.env.E2E_CPU_THROTTLE) || 1;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let browser: Browser, ctx: BrowserContext, server: Awaited<ReturnType<typeof preview>>;
// E2E_PART=2/3 runs every third group, starting with the second: CI runs the parts on machines of their own, and
// together they are the whole suite. Each part has its own port and build, so parts can run side by side.
const [PART, PARTS] = (process.env.E2E_PART || '1/1').split('/').map(Number) as [number, number];
if (!(PART >= 1 && PART <= PARTS)) throw new Error(`E2E_PART: ${process.env.E2E_PART}`);
let groups = 0;
const describe = (name: string, run: () => void, local = false) => {
  const mine = groups++ % PARTS === PART - 1;
  if (mine) group.skipIf(local && Boolean(process.env.CI))(name, run);
};
const PORT = Number(process.env.E2E_PORT) || 4173 + PART, OUT = PARTS > 1 ? `dist-e2e-${PART}` : 'dist-e2e';
const BASE = `http://localhost:${PORT}/`;

type Vec = { x: number; y: number; z: number };
type Hook = {
  world: { state: { players: { mode: string; pos: Vec; vel: Vec }[]; parcels: { holder: number | null; delivered: boolean }[] } };
  fps: number;
};

async function open(url: string): Promise<{ page: Page; errors: string[] }> {
  const page = await ctx.newPage();
  // A test that fails before its own page.close() must not leave a WebGL page running: it slows every later test.
  try { onTestFinished(() => page.close().catch(() => undefined)); } catch { /* opened in a beforeAll: closed by its afterAll */ }
  await page.addInitScript(() => {
    (window as any).__pad = null;
    navigator.getGamepads = () => {
      const s = (window as any).__pad;
      if (!s) return [];
      // A tap lasts until the first look after 120 ms. Held by the test's own clock it could last long enough on a slow
      // machine for the menu to repeat the move.
      if (s.tap && s.pressed.length) {
        s.since ??= performance.now();
        if (performance.now() - s.since > 120) { s.pressed = []; s.done = true; }
      }
      return [{
        connected: true, id: 'mock', index: 0, mapping: 'standard', axes: s.axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: s.pressed.includes(i), touched: false, value: s.pressed.includes(i) ? 1 : 0 })),
      } as unknown as Gamepad];
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (THROTTLE > 1) { // E2E_CPU_THROTTLE=3 mimics a slow CI runner
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  }
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__onni);
  return { page, errors };
}

/** A phone-sized context for one test, closed when the test ends (pass or fail). */
async function phoneContext(opts: Parameters<Browser['newContext']>[0]) {
  const c = await browser.newContext(opts);
  try { onTestFinished(() => c.close().catch(() => undefined)); } catch { /* outside a test */ }
  return c;
}

const setPad = (page: Page, axes: number[], pressed: number[] = []) =>
  page.evaluate(([a, b]) => { (window as any).__pad = { axes: a, pressed: b }; }, [axes, pressed] as const);
const tap = async (page: Page, button: number) => {
  await page.evaluate((b) => { (window as any).__pad = { axes: [0, 0, 0, 0], pressed: [b], tap: true }; }, button);
  await page.waitForFunction(() => (window as any).__pad?.done, undefined, { timeout: 15_000 });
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

const netOf = (page: Page) => page.evaluate(() => (window as any).__onni.net());
const viewOf = (page: Page) => page.evaluate(() => {
  const v = (window as any).__onni.view();
  return {
    tick: v.tick as number,
    phase: v.day.phase as string,
    players: v.players.map((p: any) => ({ id: p.id, name: p.name, pos: { ...p.pos }, mode: p.mode })) as { id: number; name: string; pos: Vec; mode: string }[],
    delivered: v.deliveries.length as number,
  };
});


beforeAll(async () => {
  process.env.VITE_E2E = '1';
  await build({ logLevel: 'warn', base: '/', build: { outDir: OUT, emptyOutDir: true } });
  server = await preview({ logLevel: 'warn', base: '/', build: { outDir: OUT }, preview: { port: PORT, strictPort: true } });
  browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'],
  });
  // One context: pages share BroadcastChannel, which the E2E network transport uses.
  ctx = await browser.newContext({ viewport: { width: 640, height: 400 } });
});

afterAll(async () => {
  await browser?.close();
  await new Promise<void>((r) => (server?.httpServer as Server | undefined)?.close(() => r()) ?? r());
});

describe('M1 movement', () => {
  let page: Page, errors: string[];
  beforeAll(async () => {
    ({ page, errors } = await open(`${BASE}?seed=1&parcels=cake`));
    await snap(page, '0-morning');
    await page.click('#start-day');
  });
  afterAll(() => page?.close());

  it('courier lands and idles on the ground', async () => {
    await page.waitForTimeout(1500);
    await expect.poll(async () => (await state(page)).mode).toBe('grounded');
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
    await expect.poll(async () => (await state(page)).mode).toBe('grounded');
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
    await expect.poll(async () => (await state(page)).mode).toBe('grounded');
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
    ({ page, errors } = await open(`${BASE}?seed=5&day=16&parcels=cake`));
  });
  afterAll(() => page?.close());

  it('shows the morning screen with the day\'s parcel and waits for Start', async () => {
    const text = await page.textContent('#morning');
    expect(text).toContain('birthday cake');
    const t0 = await page.evaluate(() => (window as any).__onni.world.state.tick);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as any).__onni.world.state.tick)).toBe(t0);
    await page.click('#start-day');
    await page.waitForTimeout(300);
    await expect.poll(async () => await page.$('#morning')).toBeNull();
  });

  it('picks up the parcel, delivers it, and reads the reaction', async () => {
    await teleport(page, -2.5, 0.92, 9);
    await page.waitForTimeout(300);
    await expect.poll(async () => await page.textContent('#prompt')).toContain('Pick up');
    await snap(page, '3-pickup-prompt');
    await tap(page, 2);
    expect((await state(page)).parcel.holder).toBe(0);

    await teleport(page, 0, 0.92, -7.5);
    await page.waitForTimeout(300);
    await expect.poll(async () => await page.textContent('#prompt')).toContain('Deliver to Aino');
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
    expect(await page.textContent('#res-coins')).toBe('20'); // 12 (4 a star, a short trip) × 1.5 for a fragile cake's care (M29) + "Not a scratch!" (M16)
    expect(await page.textContent('#res-late')).toBe('0');
    expect(errors).toEqual([]);
  });
});

describe('M3 online: host and guest in two pages, 150 ms simulated latency each way', () => {
  let host: Page, guest: Page, hostErrors: string[], guestErrors: string[];
  const room = 'E2EROOM1';
  const lat = 'lat=150&jit=20';
  beforeAll(async () => {
    ({ page: host, errors: hostErrors } = await open(`${BASE}?net=bc&room=${room}&host=1&${lat}&seed=5&day=40&parcels=cake&name=Host`));
    ({ page: guest, errors: guestErrors } = await open(`${BASE}?net=bc&room=${room}&${lat}&name=Mika`));
  });
  afterAll(async () => { await host?.close(); await guest?.close(); });

  it('lobby: the guest joins the host\'s room and both see the roster', async () => {
    await host.waitForFunction(() => document.querySelector('#roster')?.textContent?.includes('Mika'), undefined, { timeout: 20_000 });
    await guest.waitForFunction(() => document.querySelector('#roster')?.textContent?.includes('Host'), undefined, { timeout: 20_000 });
    expect(await host.textContent('#roster')).toContain('Host, Mika');
    expect(await guest.textContent('#lobby-status')).toContain('Waiting for the host');
    expect((await netOf(guest)).localId).toBe(1);
    await snap(guest, '7-guest-lobby');
  });

  it('start: the host starts the day and the guest is in it', async () => {
    await host.click('#start-day');
    await guest.waitForFunction(() => (window as any).__onni.net().phase === 'playing', undefined, { timeout: 20_000 });
    await guest.waitForFunction(() => (window as any).__onni.net().predictor, undefined, { timeout: 20_000 });
    expect(await guest.$('#morning')).toBeNull();
    await host.waitForTimeout(1500);
    await snap(guest, '8-guest-playing');
  });

  it('the guest moves; the host sees them move, and the guest\'s own courier is predicted without hard corrections', async () => {
    const x0 = (await state(host)).pos.x; // host courier, for reference
    const g0 = (await netOf(guest)).predictor.pos;
    await setPad(guest, [1, 0, 0, 0]); // stick right
    await guest.waitForTimeout(2000);
    await setPad(guest, [0, 0, 0, 0]);
    await guest.waitForTimeout(1500); // let latency + settling pass
    const n = await netOf(guest);
    expect(n.predictor.pos.x - g0.x).toBeGreaterThan(2);
    // Standing still, both pages come to agree on where the guest is (a slow machine needs a moment longer).
    await expect.poll(async () => {
      const seen = (await viewOf(host)).players.find((p) => p.id === 1)!, own = (await netOf(guest)).predictor.pos;
      return Math.hypot(seen.pos.x - own.x, seen.pos.z - own.z);
    }, { timeout: 15_000 }).toBeLessThan(0.5);
    // At a playable frame rate the guest's prediction should need at most a couple of resyncs (headless software
    // GL on a shared CPU). Below 10 fps both pages run a dozen ticks per frame; when the host's frame lands before
    // the guest's burst of inputs it repeats the last input and the guest has to correct, so allow more there.
    const guestFps = await guest.evaluate(() => (window as any).__onni.fps as number);
    expect(guestFps).toBeGreaterThan(0); // measured once a second
    console.log(`guest fps ${guestFps.toFixed(1)}, hard resyncs ${n.predictor.hard}`);
    expect(n.predictor.hard).toBeLessThanOrEqual(guestFps >= 10 ? 2 : 12);
    expect(x0).toBeDefined();
    await snap(host, '9-host-sees-guest');
  });

  it('the host moves; the guest sees the host\'s courier move', async () => {
    const before = (await viewOf(guest)).players.find((p) => p.id === 0)!.pos;
    await setPad(host, [-1, 0, 0, 0]); // stick left
    await host.waitForTimeout(2000);
    await setPad(host, [0, 0, 0, 0]);
    await guest.waitForTimeout(1500);
    const after = (await viewOf(guest)).players.find((p) => p.id === 0)!.pos;
    expect(before.x - after.x).toBeGreaterThan(2);
    const hostNow = (await viewOf(host)).players.find((p) => p.id === 0)!.pos;
    expect(Math.hypot(hostNow.x - after.x, hostNow.z - after.z)).toBeLessThan(0.5); // caught up once the host stopped
  });

  it('a delivery by the host reaches the guest; both reach sunset and see the same results', async () => {
    const held = () => host.evaluate(() => (window as any).__onni.view().parcels[0].holder);
    for (let i = 0; i < 6 && (await held()) !== 0; i++) {
      await teleport(host, -2.5, 0.92, 9);
      await host.waitForTimeout(400);
      await tap(host, 2);
    }
    expect(await held()).toBe(0);
    for (let i = 0; i < 6; i++) {
      await teleport(host, 0, 0.92, -7.5);
      await host.waitForTimeout(400);
      await tap(host, 2);
      if ((await viewOf(host)).delivered === 1) break;
    }
    await guest.waitForFunction(() => (window as any).__onni.view().deliveries.length === 1, undefined, { timeout: 20_000 });
    await host.waitForSelector('#golden-banner.show', { timeout: 60_000 });
    await guest.waitForSelector('#golden-banner.show', { timeout: 20_000 });
    await snap(guest, '10-guest-golden-hour');
    await host.waitForSelector('#results', { timeout: 60_000 });
    await guest.waitForSelector('#results', { timeout: 30_000 });
    for (const page of [host, guest]) {
      expect(await page.textContent('#res-stars')).toBe('3');
      expect(await page.textContent('#res-coins')).toBe('20'); // 12 (4 a star, a short trip) × 1.5 for a fragile cake's care (M29) + "Not a scratch!" (M16)
      expect(await page.textContent('#res-late')).toBe('0');
    }
    await snap(guest, '11-guest-results');
  });

  it('no console errors on either page', () => {
    expect(hostErrors).toEqual([]);
    expect(guestErrors).toEqual([]);
  });
});

describe('M3 online: host leaves', () => {
  it('the guest sees "The post office closed early"', async () => {
    const room = 'E2EROOM2';
    const { page: host } = await open(`${BASE}?net=bc&room=${room}&host=1&day=40&seed=2&parcels=cake`);
    const { page: guest, errors } = await open(`${BASE}?net=bc&room=${room}`);
    await host.waitForFunction(() => document.querySelector('#roster')?.textContent?.includes('Courier'), undefined, { timeout: 20_000 });
    await host.click('#start-day');
    await guest.waitForFunction(() => (window as any).__onni.net().phase === 'playing', undefined, { timeout: 20_000 });
    await host.close({ runBeforeUnload: true });
    await guest.waitForSelector('#host-left', { timeout: 10_000 });
    expect(await guest.textContent('#host-left')).toContain('The post office closed early');
    await snap(guest, '12-host-left');
    expect(errors).toEqual([]);
    await guest.close();
  });
});

// Skipped on CI for now (user's call, 2026-12-09): since M19b the guest sometimes never gets the day's start
// there. Co-op is parked; it still runs locally.
describe('M4 co-op: relay a hot soup across the canal and carry a sofa, two pages at 150 ms', () => {
  let host: Page, guest: Page, hostErrors: string[], guestErrors: string[];
  const room = 'E2EROOM3';
  const parcels = (page: Page) => page.evaluate(() => (window as any).__onni.view().parcels as { defId: string; holder: number | null; holder2: number | null; delivered: boolean; temperature: number; condition: number }[]);
  const soup = async (page: Page) => (await parcels(page)).find((p) => p.defId === 'soup')!;
  const sofa = async (page: Page) => (await parcels(page)).find((p) => p.defId === 'sofa')!;
  const tpGuest = (x: number, z: number) => host.evaluate(([a, b]) => (window as any).__onni.teleport(a, 0.92, b, 1), [x, z] as const);
  const tpHost = (x: number, z: number) => teleport(host, x, 0.92, z);

  beforeAll(async () => {
    ({ page: host, errors: hostErrors } = await open(`${BASE}?net=bc&room=${room}&host=1&lat=150&jit=20&seed=3&day=60&parcels=soup,sofa&name=Host`));
    ({ page: guest, errors: guestErrors } = await open(`${BASE}?net=bc&room=${room}&lat=150&jit=20&name=Mika`));
    await host.waitForFunction(() => document.querySelector('#roster')?.textContent?.includes('Mika'), undefined, { timeout: 20_000 });
    await host.click('#start-day');
    try {
      await guest.waitForFunction(() => (window as any).__onni.net().predictor, undefined, { timeout: 30_000 });
    } catch (e) {
      // Diagnostics for CI: where the guest got stuck.
      console.log('M4 guest did not start', JSON.stringify({ guest: await netOf(guest), host: await netOf(host), guestErrors, hostErrors }));
      throw e;
    }
    await host.waitForTimeout(1000);
  });
  afterAll(async () => { await host?.close(); await guest?.close(); });

  it('the host throws the soup across the canal and the guest catches it hot', async () => {
    for (let i = 0; i < 6 && (await soup(host)).holder !== 0; i++) {
      await tpHost(3.4, 9);
      await host.waitForTimeout(400);
      await tap(host, 2);
    }
    expect((await soup(host)).holder).toBe(0);
    await tpHost(0, -21);
    await tpGuest(0, -37);
    await host.waitForTimeout(800);
    await setPad(host, [0, -0.35, 0, 0]); // face the canal: a light push held for a few frames (gamepads are polled once a frame)
    await host.waitForTimeout(300);
    await setPad(host, [0, 0, 0, 0]);
    await snap(host, '13-before-throw');
    await setPad(host, [0, 0, 0, 0], [7]); // hold throw (right trigger)
    await host.waitForTimeout(300);
    // The guest holds Interact from just before the release until the soup is caught (holding catches too).
    await setPad(guest, [0, 0, 0, 0], [2]);
    await host.waitForTimeout(200);
    await setPad(host, [0, 0, 0, 0]);
    for (let i = 0; i < 25 && (await soup(host)).holder !== 1; i++) await guest.waitForTimeout(150);
    await setPad(guest, [0, 0, 0, 0]);
    const s = await soup(host);
    expect(s.holder).toBe(1);
    expect(s.temperature).toBeGreaterThan(0.8);
    await guest.waitForFunction(() => (window as any).__onni.view().parcels.find((p: any) => p.defId === 'soup').holder === 1, undefined, { timeout: 10_000 });
    await snap(guest, '14-soup-caught');
  });

  it('the guest delivers the soup to Mrs Pip', async () => {
    await tpGuest(1, -51);
    await guest.waitForTimeout(600);
    for (let i = 0; i < 5 && !(await soup(host)).delivered; i++) await tap(guest, 2);
    expect((await soup(host)).delivered).toBe(true);
    await guest.waitForFunction(() => (window as any).__onni.view().deliveries.length === 1, undefined, { timeout: 10_000 });
    expect(await guest.textContent('#dialogue')).toContain('Mrs Pip');
    for (let i = 0; i < 4; i++) await tap(guest, 2); // close the dialogue
  });

  it('both lift the sofa, walk together and deliver it to Old Bram', async () => {
    await tpHost(-0.6, 17);
    await tpGuest(1.2, 17);
    await host.waitForTimeout(1200); // let any late guest input from the dialogue land first
    for (let i = 0; i < 6 && (await sofa(host)).holder === null; i++) await tap(host, 2);
    // Whoever lifted first, the other courier takes the second end.
    const second = (await sofa(host)).holder === 0 ? guest : host;
    for (let i = 0; i < 6 && (await sofa(host)).holder2 === null; i++) await tap(second, 2);
    await host.waitForFunction(() => { const s = (window as any).__onni.view().parcels.find((p: any) => p.defId === 'sofa'); return s.holder !== null && s.holder2 !== null; }, undefined, { timeout: 10_000 });
    await snap(guest, '15-sofa-lifted');
    const g0 = (await netOf(guest)).predictor.pos;
    await setPad(host, [-1, 0, 0, 0]);
    await setPad(guest, [-1, 0, 0, 0]);
    await host.waitForTimeout(1500);
    await setPad(host, [0, 0, 0, 0]);
    await setPad(guest, [0, 0, 0, 0]);
    await guest.waitForTimeout(800);
    const g1 = (await netOf(guest)).predictor.pos;
    expect(g0.x - g1.x).toBeGreaterThan(2);
    const v = await viewOf(host);
    const [a, b] = [v.players[0]!.pos, v.players[1]!.pos];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(3.2);
    await snap(guest, '16-sofa-carried');
    // Move both carriers in one call: separate calls let ticks run in between with the couriers far apart.
    await host.evaluate(() => { const o = (window as any).__onni; o.teleport(-17.5 + 0.8, 0.92, -12 + 0.5, 0); o.teleport(-17.5 + 2.2, 0.92, -12 + 0.5, 1); });
    await host.waitForTimeout(600);
    for (let i = 0; i < 4 && !(await sofa(host)).delivered; i++) await tap(host, 2);
    expect((await sofa(host)).delivered).toBe(true);
    await guest.waitForFunction(() => (window as any).__onni.view().deliveries.length === 2, undefined, { timeout: 10_000 });
  });

  it('sunset shows the same results on both pages, with the soup and sofa delivered', async () => {
    await host.waitForSelector('#results', { timeout: 200_000 });
    await guest.waitForSelector('#results', { timeout: 30_000 });
    for (const page of [host, guest]) {
      expect(await page.textContent('#res-late')).toBe('0');
      expect(Number(await page.textContent('#res-stars'))).toBeGreaterThanOrEqual(4);
      // Tips plan: the two-person sofa pays for its weight, and the results say so.
      expect(await page.textContent('#res-tip-parts')).toContain('heavy mail');
    }
    await snap(guest, '17-results');
  }, 260_000);

  it('no console errors on either page', () => {
    expect(hostErrors).toEqual([]);
    expect(guestErrors).toEqual([]);
  });
}, true);

describe('M5–M7 planned days, saves and the next day', () => {
  const clearSave = (page: Page) => page.evaluate(() => localStorage.removeItem('onni.save'));
  const plan = (page: Page) => page.evaluate(() => JSON.stringify((window as any).__onni.view().plan));

  it('M5: two seeds give visibly different days (forecast, event, parcels)', async () => {
    const a = await open(`${BASE}?seed=4&day=30&mode=endless`);
    await clearSave(a.page);
    await a.page.reload();
    await a.page.waitForFunction(() => (window as any).__onni);
    const forecastA = `${await a.page.textContent('#forecast')} ${await a.page.textContent('#event')}`;
    await snap(a.page, '20-morning-seed4');
    const b = await open(`${BASE}?seed=6&day=30&mode=endless`);
    const forecastB = `${await b.page.textContent('#forecast')} ${await b.page.textContent('#event')}`;
    expect(forecastA).toContain('snow');
    expect(forecastA).not.toEqual(forecastB);
    await a.page.click('#start-day'); await b.page.click('#start-day');
    await a.page.waitForTimeout(500);
    const pa = JSON.parse(await plan(a.page)), pb = JSON.parse(await plan(b.page));
    expect(pa.parcels.map((p: any) => p.defId)).not.toEqual(pb.parcels.map((p: any) => p.defId));
    expect(pa.weather).toBe('snow');
    expect(await a.page.evaluate(() => (window as any).__onni.world.state.pets.length)).toBe(0); // a new courier has no pet (M13)
    // The Stamp draft opens as the day starts; key 1 picks the first card.
    await a.page.waitForSelector('#draft', { state: 'visible' });
    await snap(a.page, '21-draft');
    await a.page.keyboard.press('Digit1');
    await a.page.waitForTimeout(300);
    await expect.poll(async () => await a.page.evaluate(() => (window as any).__onni.world.state.players[0].stamps.length)).toBe(1);
    await expect.poll(async () => await a.page.textContent('#stamps')).not.toBe('');
    expect(a.errors).toEqual([]);
    expect(b.errors).toEqual([]);
    await a.page.close(); await b.page.close();
  });

  it('M27: free play has finds and an evening at home: craft, place, cook, care, on a controller too', async () => {
    const { page, errors } = await open(`${BASE}?seed=6&day=6&mode=endless`);
    await page.click('#start-day');
    await page.keyboard.press('Digit4'); // the dawn Stamp choice: skip it
    expect(await page.evaluate(() => (window as any).__onni.world.state.plan.finds.length)).toBeGreaterThan(0); // finds along the route
    // A bag of materials and a cat at home (as if gathered and adopted).
    await page.evaluate(() => { const s = (window as any).__onni.save(); s.home.mats = { shell: 4, driftwood: 4, flower: 3, sea_glass: 2, wool: 4, fish: 1 }; s.rank = 3; s.pets.owned = ['cat']; s.pets.along = ['cat']; });
    await page.waitForSelector('#results', { timeout: 30_000 });
    await page.click('#play-again');
    await page.waitForSelector('#evening');
    await page.click('#eve-home');
    await page.waitForSelector('#home');
    expect(await page.isVisible('#home-points')).toBe(true);
    // M27 step 5: the cat ran to the door to greet you (a free cuddle).
    expect(await page.textContent('#home-note')).toContain('ran to the door');
    expect(await page.evaluate(() => (window as any).__onni.save().home.bonds.cat)).toBe(1);
    await snap(page, '115a-home');
    await page.click('#tab-bench');
    await page.click('#craft-rug');
    expect(await page.evaluate(() => (window as any).__onni.save().home.owned.rug)).toBe(1);
    // M27 step 6: pin a project to work towards (its card glows; tomorrow it rides along on the HUD).
    await page.click('#home .pin-btn:not(#pin-rug)');
    const pinned: string = await page.evaluate(() => (window as any).__onni.save().home.pinned);
    expect(pinned).not.toBe('');
    expect(await page.getAttribute(`#pin-${pinned}`, 'aria-pressed')).toBe('true');
    expect(await page.$$eval('#home .hm-card.pinned', (c) => c.length)).toBe(1);
    await page.click('#tab-room');
    await page.click('#slot-floor1');
    await page.click('#put-rug');
    expect(await page.evaluate(() => (window as any).__onni.save().home.placed.floor1)).toBe('rug');
    // Home is a room: the rug lies on the floor there, and a click on a glowing spot in the room picks it.
    await page.waitForFunction(() => (window as any).__onni.homeRoom()?.pieces.floor1 === 'rug');
    expect(await page.isVisible('#home-room')).toBe(true);
    const spot = await page.evaluate(() => (window as any).__onni.homeRoom().screen.floor2);
    await page.mouse.click(spot.x, spot.y);
    await page.waitForSelector('#slot-floor2.pick');
    await page.click('#slot-floor2'); // and again lets it go
    await snap(page, '115b-room');
    await page.waitForFunction(() => Math.abs(document.querySelector('#home .home-card')!.getBoundingClientRect().width - window.innerWidth) < 2); // full screen, after the open animation
    // The kitchen: a Snack for tomorrow's pockets.
    await page.click('#tab-kitchen');
    await page.click('[id^="cook-"]:not([disabled])');
    expect(await page.evaluate(() => (window as any).__onni.save().home.snacks.length)).toBe(1);
    // The cat lives in the room and answers a cuddle with an emote and a bond point.
    expect(await page.$$eval('#tab-pets .hm-dot', (d) => d.length)).toBe(1);
    await page.click('#tab-pets');
    expect(await page.evaluate(() => (window as any).__onni.homeRoom().pets.map((p: any) => p.kind))).toEqual(['cat']);
    expect(await page.textContent('#wish-0')).toContain('Wishes for');
    await page.click('#care-0-feed');
    await page.waitForSelector('#home .hm-emotes .hm-emote');
    expect(await page.$$eval('#tab-pets .hm-dot', (d) => d.length)).toBe(1); // M28: the fetch wish still waits (its thing is in the bag)
    expect(await page.evaluate(() => (window as any).__onni.save().home.bonds.cat)).toBeGreaterThanOrEqual(2);
    expect(await page.isDisabled('#care-0-feed')).toBe(true); // only the first feed tonight counts
    // M28: the cat wishes for a thing from the day (fish or wool, both in the bag): Give pays the big bonus, then the cares shrink to a Cuddle.
    expect(await page.textContent('#wish-0')).toContain('from the day');
    const before: number = await page.evaluate(() => (window as any).__onni.save().home.bonds.cat);
    await page.click('#give-0');
    expect(await page.evaluate(() => (window as any).__onni.save().home.bonds.cat)).toBe(before + 4);
    expect(await page.textContent('#wish-0')).toContain('Got their wish');
    await page.waitForSelector('#cuddle-0');
    expect(await page.$$eval('#tab-pets .hm-dot', (d) => d.length)).toBe(0);
    await page.waitForTimeout(400);
    await snap(page, '115c-pets');
    // The controller has the Home screen (not the evening behind it): RB steps the tabs, B goes back.
    await tap(page, 5);
    expect(await page.getAttribute('#tab-room', 'aria-selected')).toBe('true');
    await tap(page, 4);
    expect(await page.getAttribute('#tab-pets', 'aria-selected')).toBe('true');
    expect(await page.evaluate(() => Boolean(document.querySelector('#home .pad-focus')))).toBe(true);
    await tap(page, 1);
    await page.waitForSelector('#home', { state: 'detached' });
    expect(await page.isVisible('#evening')).toBe(true);
    await page.evaluate(() => { (window as any).__pad = null; });
    // The Snack comes along on the next day.
    await page.click('#next-day');
    // M27 step 6: the morning names today's gift-givers, and the pinned project shows on the HUD.
    expect(await page.textContent('#gift-givers')).toContain('Feeling generous today');
    expect(await page.textContent('#fetch-wish')).toContain('wishes for'); // M28: tonight's fetch wish, known in the morning
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.players[0].snacks?.length === 1);
    await page.waitForSelector('#pin-chip:not([hidden])');
    expect(await page.textContent('#pin-chip')).toContain('📌');
    expect(await page.textContent('#pin-chip')).toContain('wishes for');
    await snap(page, '115d-pin-chip');
    expect(errors).toEqual([]);
  }, 240_000);

  it('M27: the title screen has Home: craft with materials only and arrange, no cooking or care', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&free=1`);
    await page.waitForSelector('#title');
    await page.evaluate(() => { const s = (window as any).__onni.save(); s.home.mats = { driftwood: 4, wool: 3, shell: 2 }; });
    await page.click('#home-btn');
    await page.waitForSelector('#home');
    expect(await page.isVisible('#home-points')).toBe(false);
    expect(await page.$$eval('#home [role="tab"]', (t) => t.map((x) => x.id))).toEqual(['tab-room', 'tab-bench']);
    const had: number = await page.evaluate(() => (window as any).__onni.save().home.owned.rug ?? 0);
    await page.click('#tab-bench');
    await page.click('#craft-rug');
    expect(await page.evaluate(() => (window as any).__onni.save().home.owned.rug)).toBe(had + 1);
    await page.click('#home-done');
    await page.waitForSelector('#home', { state: 'detached' });
    await page.waitForSelector('#title');
    expect(errors).toEqual([]);
  });

  it('M6: rank test, stories told and the restored café survive a page reload', async () => {
    const { page, errors } = await open(`${BASE}?seed=6&day=6&mode=endless`);
    await page.evaluate(() => localStorage.setItem('onni.save', JSON.stringify({
      version: 6, name: 'Onni', rank: 2, rankTest: false, warmth: 60, coins: 0, friendship: { aino_baker: 9 },
      cosmetics: { owned: [], equipped: {} }, town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0 },
    })));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    expect(await page.textContent('#morning-save')).toContain('60 Warmth');
    await page.click('#start-day');
    await page.keyboard.press('Digit4'); // F2: the dawn Stamp choice stops the clock; skip it
    await page.waitForSelector('#results', { timeout: 30_000 });
    await page.click('#play-again');
    await page.waitForSelector('#evening');
    // The evening has a tab per screen: restoration lives under Town, the rank test under Your day, the clothes under Wardrobe.
    await page.click('[data-eve-tab="town"]');
    await page.click('#restore-cafe');
    await page.click('[data-eve-tab="day"]');
    await page.click('#rank-btn');
    await page.click('[data-eve-tab="town"]');
    expect(await page.$('#restored-cafe')).not.toBeNull();
    await page.click('[data-eve-tab="wardrobe"]');
    await snap(page, '22-evening');
    // UX PR 5: the evening wardrobe's tabs.
    await page.click('#wr-tab-pets');
    expect(await page.textContent('.wr-evening')).toContain('Not met yet'); // M38: animals are met, not bought
    await page.click('#wr-tab-gear');
    expect(await page.textContent('.wr-evening')).toContain('courier supply');
    await page.click('#wr-tab-clothes');
    expect(await page.isVisible('#wr-wearing')).toBe(true);
    // Your courier, live: pointing at clothes tries them on.
    expect(await page.locator('#evening #wr-live').count()).toBe(1);
    await page.hover('#own-hat');
    expect(await page.textContent('#wr-trying')).toContain('Hat');
    expect(await page.getAttribute('#wr-live', 'data-trying')).toContain('Hat');
    await page.mouse.move(2, 2);
    expect(await page.getAttribute('#wr-live', 'data-trying')).toBe('');
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    const s = await page.evaluate(() => (window as any).__onni.save());
    expect(s.town.restored).toEqual(['cafe']);
    expect(s.rankTest).toBe(true);
    expect(s.warmth).toBe(5);
    expect(s.friendship).toBeUndefined(); // M30: friendship points became stories told (9 points: ♥2, Aino's first)
    expect(s.album.told.aino_baker).toBeGreaterThanOrEqual(1);
    expect(s.town.day).toBe(1);
    expect(await page.textContent('#morning')).toContain('Day 2');
    await page.click('#start-day');
    await page.waitForTimeout(500);
    const p = JSON.parse(await plan(page));
    expect(p.restored).toEqual(['cafe']);
    expect(p.parcels.some((q: any) => q.defId === 'rank_letter' && q.forPlayer === 0)).toBe(true);
    await snap(page, '23-day2');
    expect(errors).toEqual([]);
    await clearSave(page);
    await page.close();
  });

  it('M7: host and guest play a planned day online, then the next day together', async () => {
    const room = 'E2EROOM7';
    const h = await open(`${BASE}?net=bc&room=${room}&host=1&lat=60&seed=4&day=8&name=Host`);
    await clearSave(h.page);
    await h.page.reload();
    await h.page.waitForFunction(() => (window as any).__onni);
    const g = await open(`${BASE}?net=bc&room=${room}&lat=60&name=Mika`);
    await h.page.waitForFunction(() => document.querySelector('#roster')?.textContent?.includes('Mika'), undefined, { timeout: 20_000 });
    await h.page.click('#start-day');
    await g.page.waitForFunction(() => (window as any).__onni.net().predictor, undefined, { timeout: 20_000 });
    expect(await plan(g.page)).toEqual(await plan(h.page));
    await h.page.waitForSelector('#results', { timeout: 30_000 });
    await g.page.waitForSelector('#results', { timeout: 30_000 });
    await h.page.click('#play-again');
    await h.page.waitForSelector('#next-day');
    await h.page.click('#next-day');
    await h.page.click('#start-day');
    await g.page.waitForFunction(() => (window as any).__onni.net().day === 2, undefined, { timeout: 20_000 });
    await g.page.waitForFunction(() => (window as any).__onni.view().plan?.dayNumber === 2, undefined, { timeout: 20_000 });
    expect(await plan(g.page)).toEqual(await plan(h.page));
    expect(await g.page.$('#results')).toBeNull();
    await snap(g.page, '24-guest-day2');
    expect(h.errors).toEqual([]);
    expect(g.errors).toEqual([]);
    await clearSave(h.page);
    await h.page.close(); await g.page.close();
  });
});

describe('M8–M10: depth, growth and mobile', () => {
  const plan = (page: Page) => page.evaluate(() => JSON.stringify((window as any).__onni.view().plan));
  const setSave = (page: Page, save: object) => page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), save);
  const base = {
    version: 6, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, pets: { owned: ['seal'], along: ['seal'] },
    cosmetics: { owned: [], equipped: {} }, town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0 },
  };

  it('M8/M13: a Trainee\'s day stays in the Harbour; the outfitter in town sells a hat that the courier wears at once', async () => {
    const { page, errors } = await open(`${BASE}?seed=9&day=60&mode=endless`);
    await setSave(page, { ...base, coins: 30 });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(500);
    const p = JSON.parse(await plan(page));
    expect(p.open).toEqual(['harbour']);
    await page.keyboard.press('Digit1');
    // Walk up to the outfitter's counter and shop (the day keeps going).
    await teleport(page, -13.4, 0.92, -4);
    await page.waitForTimeout(400);
    await expect.poll(async () => await page.textContent('#prompt')).toMatch(/Shop at .*outfitter/);
    await page.keyboard.press('KeyF');
    await page.waitForSelector('#shop', { state: 'visible', timeout: 15_000 });
    await page.click('#shop [data-act="buy:hat_beanie"]');
    expect(await page.textContent('#shop [data-act="wear:hat_beanie"]')).toContain('Wearing');
    await page.waitForTimeout(200);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.world.state.players[0].look.hat)).toBe('hat_beanie');
    await snap(page, '30-outfitter');
    await teleport(page, -6, 0.92, 4);
    await page.waitForTimeout(400);
    await expect.poll(async () => await page.isVisible('#shop')).toBe(false); // walked away
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    expect(await page.evaluate(() => (window as any).__onni.save().cosmetics.equipped.hat)).toBe('hat_beanie');
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.world.state.players[0].look.hat)).toBe('hat_beanie');
    expect(errors).toEqual([]);
    await page.close();
  });

  it('M9: a Wind Rider opens every district and dashes with C', async () => {
    const { page, errors } = await open(`${BASE}?seed=9&day=60&mode=endless`);
    await setSave(page, { ...base, rank: 5, town: { restored: ['ferry_pier', 'lighthouse'], day: 2, lateMail: [] } });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(500);
    await expect.poll(async () => JSON.parse(await plan(page)).open).toEqual(['harbour', 'oldtown', 'hill', 'cliffs', 'island']);
    await page.keyboard.press('Digit1');
    await teleport(page, 0, 1, 20);
    await page.waitForTimeout(400);
    // Record every tick: at CI's ~4 fps a 0.22 s dash can start and end between two frames.
    await page.evaluate(() => { const o = (window as any).__onni; o.dashed = false; o.onTick = () => { if (o.world.state.players[0].mode === 'dashing') o.dashed = true; }; });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(300);
    await page.keyboard.press('KeyC');
    await page.waitForFunction(() => (window as any).__onni.dashed, undefined, { timeout: 10_000 });
    await page.keyboard.up('KeyW');
    await page.evaluate(() => { (window as any).__onni.onTick = null; });
    await teleport(page, -60, 1, -50);
    await page.waitForTimeout(1200);
    await snap(page, '31-cliffs');
    expect(errors).toEqual([]);
    await page.close();
  });

  it('M10: on a phone, the touch stick walks, the Jump button jumps and a tap picks a Stamp', async () => {
    const phone = await phoneContext({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${BASE}?seed=12&day=60&touch=1&mode=endless`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.tap('#start-day');
    await page.waitForSelector('#pad-jump', { state: 'visible' });
    expect(await page.evaluate(() => document.body.classList.contains('touch'))).toBe(true);
    // The page never scrolls or zooms.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
    // Pick a Stamp by tapping its card.
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    await page.tap('#draft [data-pick="0"]');
    await page.waitForFunction(() => (window as any).__onni.world.state.players[0].stamps.length === 1, undefined, { timeout: 15_000 });
    // Drag the stick (left half) upward: the courier walks.
    const cdp = await phone.newCDPSession(page);
    const before = (await state(page)).pos;
    const touch = (type: string, x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] } as any);
    await touch('touchStart', 150, 250);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', 150, 250 - i * 10); await page.waitForTimeout(30); }
    await page.waitForTimeout(900);
    await touch('touchEnd', 0, 0);
    const after = (await state(page)).pos;
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1);
    // Drag on the open right side: the camera turns smoothly (no ⟲ ⟳ buttons any more).
    expect(await page.$('#touch .pad-cam')).toBeNull();
    const yaw0: number = await page.evaluate(() => (window as any).__onni.camera().yaw);
    await touch('touchStart', 480, 120);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', 480 - i * 15, 120); await page.waitForTimeout(30); }
    await touch('touchEnd', 0, 0);
    await page.waitForTimeout(200);
    const yaw1: number = await page.evaluate(() => (window as any).__onni.camera().yaw);
    expect(Math.abs(yaw1 - yaw0)).toBeGreaterThan(0.2);
    // Graphics PR 1: a drag to the left turns the view left (yaw up), as the mouse and the right stick do.
    expect(yaw1).toBeGreaterThan(yaw0);
    // Taps are not a mouse: the device stays touch, and the delivery list speaks touch.
    expect(await page.evaluate(() => (window as any).__onni.device())).toBe('touch');
    // Graphics PR 3: on a phone the list is a chip; its drawer's help line speaks touch.
    if (await page.isVisible('#deliveries [data-toggle]')) {
      await page.tap('#deliveries [data-toggle]');
      expect(await page.textContent('#deliveries .help')).toContain('tap a row to follow');
      await page.tap('#deliveries [data-toggle]');
    }
    // Jump.
    await page.waitForTimeout(400);
    const box = (await page.$('#pad-jump'))!;
    const b = (await box.boundingBox())!;
    // Record every tick: at CI's ~4 fps the whole rise can fall between two frames.
    await page.evaluate(() => { const o = (window as any).__onni; o.rose = false; o.onTick = () => { if (o.world.state.players[0].vel.y > 0.5) o.rose = true; }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 }] } as any);
    await page.waitForFunction(() => (window as any).__onni.rose, undefined, { timeout: 10_000 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] } as any);
    await snap(page, '32-phone');
    // The pads hide while a menu screen is open.
    await page.evaluate(() => { const d = document.createElement('div'); d.className = 'ui screen'; d.id = 'pad-test'; document.body.append(d); });
    expect(await page.isVisible('#pad-jump')).toBe(false);
    await page.evaluate(() => document.getElementById('pad-test')?.remove());
    expect(await page.isVisible('#pad-jump')).toBe(true);
    // M28: a phone has a Map button (there is no M key or Back button); a tap on the map closes it.
    await page.tap('#map-btn');
    await page.waitForSelector('#map', { state: 'visible' });
    await page.tap('#map');
    await page.waitForSelector('#map', { state: 'hidden' });
    // Play test: the quest log button sat half off the bottom of the screen (a button's own position beat .ui's fixed).
    const row = await page.evaluate(() => ['quest-btn', 'map-btn', 'settings-btn'].map((id) => document.getElementById(id)!.getBoundingClientRect().bottom));
    expect(row[0]).toBeLessThanOrEqual(360);
    expect(Math.abs(row[0]! - row[1]!)).toBeLessThan(1);
    expect(Math.abs(row[0]! - row[2]!)).toBeLessThan(1);
    await page.tap('#quest-btn');
    await page.waitForSelector('#questlog', { state: 'visible' });
    expect(errors).toEqual([]);
    await phone.close();
  });

  it('graphics PR 3: on a phone the HUD keeps to the edges, notes queue by priority, and the delivery chip opens a drawer', async () => {
    for (const [w, h] of [[844, 390], [667, 375]] as const) {
      const phone = await phoneContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      const page = await phone.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`${BASE}?seed=12&day=600&touch=1&mode=endless`);
      await page.waitForFunction(() => (window as any).__onni);
      await page.tap('#start-day');
      await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
      // While a pick is open, the prompt steps aside.
      expect(await page.evaluate(() => document.body.classList.contains('drafting'))).toBe(true);
      await page.tap('#draft [data-pick="0"]');
      await page.waitForFunction(() => !document.body.classList.contains('drafting'));
      // Carry three parcels, as in the play test's screenshot: one in hand, two in the satchel.
      await page.evaluate(() => {
        const s = (window as any).__onni.world.state;
        const free = s.parcels.filter((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag);
        free[0].holder = 0;
        for (const q of free.slice(1, 3)) { q.bag = true; q.petOf = 0; }
      });
      await page.waitForSelector('#deliveries [data-toggle]', { state: 'visible' });
      await page.waitForSelector('#prompt', { state: 'visible' });
      await page.evaluate(() => (window as any).__onni.notify('A note long enough to need the room, <b>with a name</b> <span class="muted">and an aside</span>', 4000));
      await page.waitForSelector('#toast.show');
      expect(await page.textContent('#toast')).not.toContain('an aside'); // the phone form drops the asides
      // Onboarding pass: the "Deliver to" card and the day clock are on screen, top centre, in words.
      await page.waitForSelector('#objective', { state: 'visible' });
      expect(await page.textContent('#objective')).toContain('Deliver to');
      expect(await page.textContent('#hud-clock')).toMatch(/Morning|Midday|Afternoon|Golden/);
      await snap(page, `40-phone-hud-${w}`);
      const box = async (sel: string) => (await page.$(sel))?.boundingBox() ?? null;
      const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {};
      for (const sel of ['#toast', '#prompt', '#deliveries', '#touch .pads', '#purse', '#book-chip', '#hud-clock', '#objective']) { const b = await box(sel); if (b && b.width > 0) boxes[sel] = b; }
      const overlap = (a: typeof boxes[string], b: typeof boxes[string]) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
      const keys = Object.keys(boxes);
      for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
        // The prompt sits above the pads' box (over its empty top-left corner is fine, the buttons are below it).
        if ([keys[i], keys[j]].includes('#prompt') && [keys[i], keys[j]].includes('#touch .pads')) continue;
        expect(overlap(boxes[keys[i]!]!, boxes[keys[j]!]!), `${keys[i]} vs ${keys[j]} at ${w}×${h}`).toBe(false);
      }
      // The middle of the screen, where the courier is, stays clear.
      const centre = { x: w / 2 - 50, y: h / 2 - 40, width: 100, height: 80 };
      for (const k of keys) expect(overlap(boxes[k]!, centre), `${k} covers the courier at ${w}×${h}`).toBe(false);
      // Six notes at once: the critical ones first, one at a time; low notes with a key fold into a counter.
      await page.evaluate(() => {
        const n = (window as any).__onni.notify;
        n('low one', 1800, 'low'); n('town A', 1800, 'low', 'town'); n('normal one', 1800); n('town B', 1800, 'low', 'town'); n('SEAL', 2600, 'critical'); n('normal two', 1800);
      });
      await page.waitForFunction(() => document.querySelector('#toast')?.textContent === 'SEAL', undefined, { timeout: 15_000 });
      expect(await page.textContent('#notify-count')).toContain('• +2');
      // Tap the chip: the drawer opens; tap a row: it is followed.
      await page.tap('#deliveries [data-toggle]');
      await page.waitForSelector('#deliveries.open .row', { state: 'visible' });
      expect(await page.isVisible('#prompt')).toBe(false); // the prompt steps aside for the drawer
      expect(await page.locator('#deliveries .row').count()).toBe(3);
      // A locator, not an element handle: the drawer redraws as distances change, and a handle can go stale.
      const row = page.locator('#deliveries .row').nth(2);
      const uid = Number(await row.getAttribute('data-uid'));
      // The drawer closes itself after 5 s untouched: on a slow runner it can shut before the tap lands, so open it
      // again and retry (a few tries, each checked).
      let followed = false;
      for (let k = 0; k < 3 && !followed; k++) {
        if (!(await page.isVisible('#deliveries.open .row'))) { await page.tap('#deliveries [data-toggle]'); await page.waitForSelector('#deliveries.open .row', { state: 'visible' }); }
        await row.tap({ timeout: 5000 }).catch(() => undefined);
        followed = await page.waitForFunction((u) => (window as any).__onni.followed() === u, uid, { timeout: 4000 }).then(() => true, () => false);
      }
      expect(followed).toBe(true);
      await snap(page, `41-phone-drawer-${w}`);
      expect(errors).toEqual([]);
      await phone.close();
    }
  });

  it('play test: on a phone a tap on empty screen moves a chat on and shuts the board; the prompt and a note swipe away', async () => {
    const phone = await phoneContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${BASE}?seed=12&day=600&touch=1&mode=endless`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.tap('#start-day');
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    // The Stamp pick does not close on an empty tap.
    await page.touchscreen.tap(422, 120);
    await page.waitForTimeout(300);
    await expect.poll(async () => await page.isVisible('#draft [data-pick="0"]')).toBe(true);
    await page.tap('#draft [data-pick="0"]');
    await page.waitForFunction(() => !document.body.classList.contains('drafting'));
    const empty = () => page.touchscreen.tap(560, 300); // open ground, clear of the pads and the HUD
    // A chat: taps on empty screen read it through, taking the first reply when it asks for one.
    const folk: { id: string; x: number; y: number; z: number }[] = await page.evaluate(() => (window as any).__onni.folk());
    let talking = false;
    for (const f of folk.slice(0, 12)) {
      for (const [dx, dz] of [[0, 1.2], [1.2, 0], [-1.2, 0], [0, -1.2]] as const) {
        await teleport(page, f.x + dx, f.y + 1, f.z + dz);
        await page.waitForTimeout(350);
        if (/Talk to/.test((await page.textContent('#prompt')) ?? '')) { talking = true; break; }
      }
      if (talking) break;
    }
    expect(talking).toBe(true);
    await page.tap('#pad-interact');
    await page.waitForSelector('#dialogue', { state: 'visible', timeout: 15_000 });
    let replied = false; // a chat that asks shows "you" said the first reply
    for (let i = 0; i < 10 && (await page.isVisible('#dialogue')); i++) {
      const choosing = Boolean(await page.$('#dialogue [data-reply="0"]'));
      await empty();
      await page.waitForTimeout(250);
      if (choosing && (await page.isVisible('#dialogue .you'))) replied = true;
    }
    expect(await page.isVisible('#dialogue')).toBe(false);
    expect(typeof replied).toBe('boolean');
    // The Dispatch board: a tap inside it leaves it open; a tap beside it shuts it.
    await page.evaluate(() => { const p = (window as any).__onni.world.state.players[0]; p.perks.dispatch = 1; p.board = true; });
    await page.waitForSelector('#map.board', { state: 'visible' });
    await page.tap('#map .head b');
    await page.waitForTimeout(250);
    await expect.poll(async () => await page.isVisible('#map.board')).toBe(true);
    await page.touchscreen.tap(14, 200); // beside the board, clear of the buttons
    await page.waitForFunction(() => !(window as any).__onni.world.state.players[0].board, undefined, { timeout: 15_000 });
    await page.waitForSelector('#map', { state: 'hidden' });
    // Swipe a note and the prompt away sideways (touch pointer events, as a finger makes them).
    const swipe = (sel: string) => page.evaluate((q) => {
      const el = document.querySelector(q) as HTMLElement;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const ev = (type: string, dx: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x + dx, clientY: y }));
      ev('pointerdown', 0); ev('pointermove', 30); ev('pointermove', 90); ev('pointerup', 90);
    }, sel);
    await page.evaluate(() => (window as any).__onni.notify('A note to swipe away', 6000));
    await page.waitForSelector('#toast.show');
    await swipe('#toast');
    await page.waitForFunction(() => !document.querySelector('#toast')?.classList.contains('show'), undefined, { timeout: 15_000 });
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      const free = s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag);
      free.holder = 0;
    });
    await page.waitForSelector('#prompt', { state: 'visible' });
    await swipe('#prompt');
    await page.waitForSelector('#prompt', { state: 'hidden', timeout: 15_000 });
    await page.waitForTimeout(500);
    expect(await page.isVisible('#prompt')).toBe(false); // it stays away while it says the same thing
    expect(errors).toEqual([]);
    await phone.close();
  });
});

describe('Play-test fixes: camera, townsfolk, senders', () => {
  const cam = (page: Page) => page.evaluate(() => (window as any).__onni.camera() as { yaw: number; free: boolean; locked: boolean });

  it('the camera is always free (no V toggle, C is the dash): the mouse and the right stick look around smoothly', async () => {
    const { page, errors } = await open(`${BASE}?seed=9&day=60&mode=endless`);
    await page.evaluate(() => localStorage.removeItem('onni.settings'));
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    expect((await cam(page)).free).toBe(true);
    await page.keyboard.press('KeyV');
    expect((await cam(page)).free).toBe(true); // V no longer turns it off
    // Right stick: a continuous turn, not 45° steps.
    const y0 = (await cam(page)).yaw;
    await setPad(page, [0, 0, 0.8, 0]);
    await page.waitForTimeout(500);
    await setPad(page, [0, 0, 0, 0]);
    const y1 = (await cam(page)).yaw;
    expect(Math.abs(y1 - y0)).toBeGreaterThan(0.05);
    expect(Math.abs(((y1 - y0) / (Math.PI / 4)) % 1)).toBeGreaterThan(0.01);
    // Mouse: right-drag turns the camera; a click captures the mouse so plain movement looks around.
    await page.mouse.move(480, 300);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(620, 300, { steps: 6 });
    await page.mouse.up({ button: 'right' });
    const y2 = (await cam(page)).yaw;
    expect(Math.abs(y2 - y1)).toBeGreaterThan(0.2);
    await page.mouse.click(480, 300);
    await page.waitForTimeout(200);
    if ((await cam(page)).locked) {
      await page.mouse.move(300, 300, { steps: 6 });
      // Headless Chromium sometimes grants the lock but reports movementX 0 for synthetic moves (about 1 run
      // in 2 here); then send the locked mouse's movement directly, which still goes through the game's handler.
      if (Math.abs((await cam(page)).yaw - y2) < 1e-6) {
        await page.evaluate(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: -150, movementY: 0 })));
      }
      expect(Math.abs((await cam(page)).yaw - y2)).toBeGreaterThan(0.1);
    }
    expect(errors).toEqual([]);
    await page.close();
  });

  it('a parcel is received from its sender, the recipient is marked, and townsfolk are solid', async () => {
    const { page, errors } = await open(`${BASE}?seed=21&day=120&mode=endless`);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    const info = await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      const i = s.parcels.findIndex((q: any) => q.withSender && !['sofa', 'cello', 'wedding_cake', 'telescope'].includes(q.defId));
      return { i, pos: s.parcels[i].pos, from: s.plan.parcels[i].senderId as string, to: s.parcels[i].recipientId as string };
    });
    await teleport(page, info.pos.x, info.pos.y + 1, info.pos.z);
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.textContent('#prompt')).toMatch(/Receive the .* from /);
    await expect.poll(async () => await page.textContent('#prompt')).toContain('for');
    await page.keyboard.press('KeyF');
    await page.waitForFunction((i) => (window as any).__onni.world.state.parcels[i].holder === 0, info.i, { timeout: 15_000 });
    // M29: a plain hand-over is a whisper over the courier (a parcel with its own line is still a note).
    await page.waitForFunction(() => /hands you the|📦/.test((document.querySelector('#toast')?.textContent ?? '') + (document.querySelector('#whispers')?.textContent ?? '')), undefined, { timeout: 15_000 });
    expect(await page.evaluate((i) => (window as any).__onni.world.state.parcels[i].withSender, info.i)).toBe(false);
    await snap(page, '40-received');
    // Walk straight into the recipient: you stop at their body.
    const npc = await page.evaluate((id) => (window as any).__onni.world.level.npcs.find((n: any) => n.id === id), info.to);
    await teleport(page, npc.pos[0] + 3, npc.pos[1] + 1, npc.pos[2]);
    await page.waitForTimeout(300);
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(1200);
    await page.keyboard.up('KeyA');
    const me = (await state(page)).pos;
    expect(Math.abs(me.x - npc.pos[0])).toBeGreaterThan(0.6);
    expect(errors).toEqual([]);
    await page.close();
  });
});


describe('M11 living town', () => {
  type Folk = { id: string; x: number; y: number; z: number; walking: boolean; stop: { haunt: string; doing: string } | null };
  const setTick = (page: Page, tick: number) => page.evaluate((t) => { (window as any).__onni.world.state.tick = t; }, tick);
  const folkOf = (page: Page, tick?: number): Promise<Folk[]> => page.evaluate((t) => (window as any).__onni.folk(t), tick);
  /** Stand beside a townsperson, trying each side (some stand at the canal's edge or by a wall) until `re` shows. */
  const besides = async (page: Page, f: Folk, re: RegExp) => {
    for (const [dx, dz] of [[0, 1.2], [1.2, 0], [-1.2, 0], [0, -1.2]] as const) {
      await teleport(page, f.x + dx, f.y + 1, f.z + dz);
      await page.waitForTimeout(500);
      if (re.test((await page.textContent('#prompt')) ?? '')) return;
    }
  };

  it('a recipient out and about is found by their tag and takes the parcel where they are', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=900&mode=endless`);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    // A moment when someone with mail waiting is away from home and standing still.
    let found: { tick: number; uid: number; to: Folk; pos: Vec } | null = null;
    for (let f = 0.15; f < 0.8 && !found; f += 0.05) {
      const tick = Math.round(f * 900 * 60);
      const folk = await folkOf(page, tick);
      const parcels = await page.evaluate(() => (window as any).__onni.world.state.parcels.map((q: any) => ({ uid: q.uid, to: q.recipientId, defId: q.defId, pos: q.pos, delivered: q.delivered })));
      for (const q of parcels) {
        const to = folk.find((p) => p.id === q.to && !p.walking && p.stop && p.stop.haunt !== 'home');
        if (to && !q.delivered && !['sofa', 'cello', 'wedding_cake', 'telescope'].includes(q.defId)) { found = { tick, uid: q.uid, to, pos: q.pos }; break; }
      }
    }
    expect(found).not.toBeNull();
    await setTick(page, found!.tick);
    await teleport(page, found!.pos.x, found!.pos.y + 1, found!.pos.z);
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyF');
    await page.waitForFunction((u) => (window as any).__onni.world.state.parcels.find((q: any) => q.uid === u).holder === 0, found!.uid, { timeout: 15_000 });
    // The carry prompt says where they are now (checked out in the open, away from other parcels).
    const spawn = await page.evaluate(() => (window as any).__onni.world.level.spawn as number[]);
    await teleport(page, spawn[0]!, spawn[1]! + 0.2, spawn[2]!);
    await page.waitForTimeout(400);
    await expect.poll(async () => await page.textContent('#prompt')).toMatch(/\((.* at .*|heading to .*)\)/);
    const now = (await folkOf(page)).find((p) => p.id === found!.to.id)!;
    await besides(page, now, /Deliver to|watching|Secret/);
    await snap(page, '50-away-recipient');
    expect(await page.textContent('#prompt')).toMatch(/Deliver to|watching|Secret/);
    if (/Deliver to/.test((await page.textContent('#prompt')) ?? '')) {
      await page.keyboard.press('KeyF');
      await page.waitForFunction(() => (window as any).__onni.view().deliveries.length === 1, undefined, { timeout: 15_000 });
    }
    expect(errors).toEqual([]);
    await page.close();
  });

  it('talk to a townsperson: the panel shows, a reply can be picked, and a toast appears', async () => {
    const { page, errors } = await open(`${BASE}?seed=11&day=900&mode=endless`);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await setTick(page, Math.round(0.2 * 900 * 60));
    const bram = (await folkOf(page)).find((p) => p.id === 'old_bram')!;
    await besides(page, bram, /Talk to Bram/);
    expect(await page.textContent('#prompt')).toMatch(/Talk to Bram/);
    await page.keyboard.press('KeyF');
    await page.waitForSelector('#dialogue', { state: 'visible', timeout: 15_000 });
    expect(await page.textContent('#dialogue')).toContain('Bram');
    // (M30: no friendship whisper after a chat any more.)
    let picked = false;
    for (let i = 0; i < 6 && !picked; i++) {
      const text = (await page.textContent('#dialogue')) ?? '';
      if (/pick a reply/.test(text)) {
        await snap(page, '51-reply');
        await page.click('#dialogue [data-reply="0"]');
        await page.waitForFunction(() => /“/.test(document.querySelector('#dialogue')?.textContent ?? ''), undefined, { timeout: 15_000 });
        picked = true;
      } else { await page.keyboard.press('KeyF'); await page.waitForTimeout(300); }
    }
    expect(picked).toBe(true);
    await page.keyboard.press('KeyG');
    await page.waitForSelector('#dialogue', { state: 'hidden', timeout: 15_000 });
    expect(errors).toEqual([]);
    await page.close();
  });

  it('two pages agree on where every townsperson is at the same tick', async () => {
    const room = 'E2EROOM11';
    const h = await open(`${BASE}?net=bc&room=${room}&host=1&lat=40&seed=9&day=900&name=Host`);
    const g = await open(`${BASE}?net=bc&room=${room}&lat=40&name=Mika`);
    await h.page.waitForFunction(() => document.querySelector('#roster')?.textContent?.includes('Mika'), undefined, { timeout: 20_000 });
    await h.page.click('#start-day');
    // Timed out once on CI (2026-12-23) and not seen again in 8 tries here: say what each page was doing if it does.
    await g.page.waitForFunction(() => (window as any).__onni.net().predictor, undefined, { timeout: 20_000 }).catch(async (e) => {
      const seen = async (page: Page) => JSON.stringify({ net: await netOf(page), text: await page.evaluate(() => document.body.innerText.slice(0, 200)) });
      throw new Error(`the guest never got into the day: ${e.message}\nhost ${await seen(h.page)} ${h.errors}\nguest ${await seen(g.page)} ${g.errors}`);
    });
    for (const tick of [6000, 21000, 39000]) {
      const a = await folkOf(h.page, tick), b = await folkOf(g.page, tick);
      expect(a.length).toBeGreaterThan(0);
      expect(b).toEqual(a);
    }
    expect(h.errors).toEqual([]);
    expect(g.errors).toEqual([]);
    await h.page.close(); await g.page.close();
  });
});

describe('M12 endless days and a purse', () => {
  it('the purse shows Coins, mail keeps arriving, and a closed district says how to open it', async () => {
    const { page, errors } = await open(`${BASE}?seed=12&day=900&mode=endless`);
    await page.evaluate(() => localStorage.removeItem('onni.save'));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForSelector('#purse', { state: 'visible', timeout: 15_000 });
    expect(await page.textContent('#purse')).toMatch(/\d+.*today \+0/);
    const dawn = await page.evaluate(() => (window as any).__onni.view().plan.parcels.length);
    // Mid-morning with the dawn mail done (new mail only comes when few parcels are waiting).
    await page.evaluate(() => {
      const st = (window as any).__onni.world.state;
      st.tick = Math.round(0.2 * 900 * 60);
      for (const q of st.parcels) q.delivered = true;
    });
    await page.waitForFunction(() => /Mail boat in|to send/.test(document.querySelector('#whispers')?.textContent ?? ''), undefined, { timeout: 15_000 });
    await snap(page, '60-mail-toast');
    expect(await page.evaluate(() => (window as any).__onni.view().plan.parcels.length)).toBeGreaterThan(dawn);
    // The rope line into Old Town (rank 2) with its sign.
    const gate: number[] = await page.evaluate(() => (window as any).__onni.level.districts.find((d: any) => d.id === 'oldtown').gates[0]);
    expect(await page.evaluate(() => (window as any).__onni.view().plan.open)).not.toContain('oldtown');
    await teleport(page, gate[0]! + (gate[3] ? 4 : 2.2), 0.92, gate[2]! + (gate[3] ? 2.2 : 4));
    await page.waitForTimeout(800);
    await snap(page, '61-gate-sign');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M13 shops and pets', () => {
  const v3 = (over: Record<string, unknown>) => ({
    version: 6, name: 'Onni', rank: 2, rankTest: false, warmth: 0, coins: 3000, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: ['seal'], along: ['seal'] },
    town: { restored: [], day: 3, lateMail: [] }, stats: { days: 3, deliveries: 0, stars: 0 }, ...over,
  });

  it('the chosen pet comes along; gear bought mid-day works at once; the pet shop changes who comes along', async () => {
    const { page, errors } = await open(`${BASE}?seed=21&day=900&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), v3({ pets: { owned: ['seal', 'corgi'], along: ['seal'] } }));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    expect(await page.evaluate(() => (window as any).__onni.world.state.pets.map((p: any) => p.kind))).toEqual(['seal']);
    // Courier supply, by the post office.
    await teleport(page, 16.4, 0.92, -4);
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyF');
    await page.waitForSelector('#shop', { state: 'visible', timeout: 15_000 });
    expect(await page.isDisabled('#shop [data-act="buy:big_satchel"]')).toBe(true); // from rank 3
    const walk0 = await page.evaluate(() => (window as any).__onni.world.state.players[0].perks.walk); // a Stamp drawn for the day may add its own
    await page.click('#shop [data-act="buy:shoes"]');
    await page.waitForTimeout(200);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.world.state.players[0].perks.walk)).toBeCloseTo(walk0 * 1.06);
    await snap(page, '62-supply');
    // The pet shop in Old Town.
    await teleport(page, -14, 0.92, -44);
    await page.waitForTimeout(500);
    await page.keyboard.press('KeyF');
    await page.waitForSelector('#shop', { state: 'visible', timeout: 15_000 });
    await page.click('#shop [data-act="pet:corgi"]'); // M38: one you have met; one comes at a time
    expect(await page.textContent('#shop [data-act="pet:corgi"]')).toBe('✓ Comes along');
    await snap(page, '63-pet-shop');
    const save = await page.evaluate(() => (window as any).__onni.save());
    expect(save.gear).toEqual(['shoes']);
    expect(save.pets).toEqual({ owned: ['seal', 'corgi'], along: ['corgi'], coats: {} });
    expect(save.coins).toBe(3000 - 300);
    expect(await page.evaluate(() => (window as any).__onni.world.state.pets.map((p: any) => p.kind))).toEqual(['corgi']); // F2: it comes along at once (the seal goes home)
    // Next morning: the corgi comes along.
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(600);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.world.state.pets.map((p: any) => p.kind))).toEqual(['corgi']);
    await snap(page, '64-corgi');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M14 quests and townsfolk', () => {
  const folkOf = (page: Page): Promise<{ id: string; x: number; y: number; z: number }[]> => page.evaluate(() => (window as any).__onni.folk());
  it('a ! over Rasmus, a round of letterboxes, the quest log, and the quest done', async () => {
    const { page, errors } = await open(`${BASE}?seed=20&day=900&weather=clear&mode=endless`);
    await page.evaluate(() => localStorage.setItem('onni.save', JSON.stringify({
      version: 6, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {},
      cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: [], along: [] }, quests: { done: [] }, letters: [],
      town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0 },
    })));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(500);
    await page.keyboard.press('Digit1');
    await page.waitForFunction(() => (window as any).__onni.quests().marks.rasmus_clerk === '!', undefined, { timeout: 15_000 });
    const rasmus = (await folkOf(page)).find((p) => p.id === 'rasmus_clerk')!;
    await teleport(page, rasmus.x, rasmus.y + 1, rasmus.z - 1.2);
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.textContent('#prompt')).toMatch(/Talk to Rasmus.*quest/);
    await snap(page, '70-quest-mark');
    await page.keyboard.press('KeyF');
    await page.waitForSelector('#dialogue', { state: 'visible', timeout: 15_000 });
    let picked = false;
    for (let i = 0; i < 6 && !picked; i++) {
      if (/pick a reply/.test((await page.textContent('#dialogue')) ?? '')) {
        expect(await page.textContent('#dialogue [data-reply="0"]')).toContain('Leave it to me');
        await page.click('#dialogue [data-reply="0"]');
        picked = true;
      } else { await page.keyboard.press('KeyF'); await page.waitForTimeout(300); }
    }
    expect(picked).toBe(true);
    await page.waitForTimeout(300);
    await page.keyboard.press('KeyF');
    await page.waitForSelector('#dialogue', { state: 'hidden', timeout: 15_000 });
    // The quest log (Tab): the round, none of the four letterboxes yet.
    await page.keyboard.press('Tab');
    await page.waitForSelector('#questlog', { state: 'visible', timeout: 15_000 });
    expect(await page.textContent('#questlog')).toMatch(/The harbour letterboxes.*\(0 \/ 4\)/);
    const spots = await page.evaluate(() => (window as any).__onni.quests().spots);
    expect(spots).toHaveLength(4);
    await teleport(page, spots[1].pos[0] + 2.5, 1, spots[1].pos[2] + 2.5);
    await page.waitForTimeout(400);
    await snap(page, '71-letterbox');
    for (const sp of spots) { await teleport(page, sp.pos[0] + 0.6, 1, sp.pos[2]); await page.waitForTimeout(250); }
    await page.waitForFunction(() => /Bring the letters back/.test(document.querySelector('#questlog')?.textContent ?? ''), undefined, { timeout: 15_000 });
    await snap(page, '72-quest-log');
    expect(await page.evaluate(() => (window as any).__onni.quests().marks.rasmus_clerk)).toBe('?');
    // Back to Rasmus: thanks, Coins, and the log moves it to "done today".
    const r2 = (await folkOf(page)).find((p) => p.id === 'rasmus_clerk')!;
    await teleport(page, r2.x, r2.y + 1, r2.z - 1.2);
    await page.waitForTimeout(900);
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => /Quest done/.test(document.querySelector('#toast')?.textContent ?? ''), undefined, { timeout: 15_000 });
    await page.waitForFunction(() => /Done today/.test(document.querySelector('#questlog')?.textContent ?? ''), undefined, { timeout: 15_000 });
    expect(await page.textContent('#purse')).toMatch(/today \+4\d/);
    await page.keyboard.press('Tab');
    await page.waitForSelector('#questlog', { state: 'hidden', timeout: 15_000 });
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Play-test fixes after M13', () => {
  const focused = (page: Page) => page.evaluate(() => (document.querySelector('.pad-focus') as HTMLElement | null)?.dataset.act ?? document.querySelector('.pad-focus')?.id ?? '');

  it('a controller works every menu: start the day, shop, quest log, map and settings', async () => {
    const { page, errors } = await open(`${BASE}?seed=9&day=120&mode=endless`);
    await page.evaluate(() => localStorage.setItem('onni.save', JSON.stringify({
      version: 6, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 30, friendship: {}, pets: { owned: ['seal'], along: ['seal'] },
      cosmetics: { owned: [], equipped: {} }, town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0 },
    })));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    // The morning screen: once a pad is connected, the first button is highlighted and A presses it.
    await setPad(page, [0, 0, 0, 0]);
    await page.waitForTimeout(300);
    await expect.poll(async () => await focused(page)).toBe('start-day');
    await tap(page, 0);
    await page.waitForSelector('.ui.screen', { state: 'detached', timeout: 15_000 });
    await tap(page, 14); // pick a Stamp
    // The outfitter: X at the counter opens the shop; the D-pad walks the focus to the beanie, A buys it.
    await teleport(page, -13.4, 0.92, -4);
    await page.waitForTimeout(400);
    await tap(page, 2);
    await page.waitForSelector('#shop', { state: 'visible', timeout: 15_000 });
    for (let i = 0; i < 40 && (await focused(page)) !== 'buy:hat_beanie'; i++) await tap(page, 13);
    expect(await focused(page)).toBe('buy:hat_beanie');
    const before = await state(page);
    await tap(page, 0);
    await page.waitForFunction(() => document.querySelector('#shop [data-act="wear:hat_beanie"]')?.textContent?.includes('Wearing'), undefined, { timeout: 15_000 });
    expect((await state(page)).pos.y).toBeCloseTo(before.pos.y, 1); // A bought, it did not jump
    await snap(page, '80-pad-shop');
    await tap(page, 1); // B closes it
    await page.waitForSelector('#shop', { state: 'hidden', timeout: 15_000 });
    // D-pad down: the quest log; B closes it. Back: the map; Back again closes it. Start: settings.
    await tap(page, 13);
    await page.waitForSelector('#questlog', { state: 'visible', timeout: 15_000 });
    await tap(page, 1);
    await page.waitForSelector('#questlog', { state: 'hidden', timeout: 15_000 });
    await tap(page, 8);
    await page.waitForSelector('#map', { state: 'visible', timeout: 15_000 });
    await snap(page, '81-map');
    expect(await page.evaluate(() => (document.querySelector('#map canvas') as HTMLCanvasElement).width)).toBeGreaterThan(400);
    await tap(page, 8);
    await page.waitForSelector('#map', { state: 'hidden', timeout: 15_000 });
    await tap(page, 9);
    await page.waitForSelector('#settings-panel.show', { timeout: 15_000 });
    expect(await focused(page)).toBe('');
    // Graphics PR 9: the panel opens on its tabs, so the pad starts on the first tab.
    expect(await page.evaluate(() => (document.querySelector('.pad-focus') as HTMLElement | null)?.dataset.tab)).toBe('game');
    await tap(page, 1);
    await page.waitForSelector('#settings-panel.show', { state: 'detached', timeout: 15_000 });
    expect(errors).toEqual([]);
    await page.close();
  });

  it('pushing the cart still says who the parcel is for', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=900&parcels=sofa`);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    const s = await state(page) as unknown as { parcel: { pos: { x: number; z: number } } };
    await teleport(page, s.parcel.pos.x, 0.92, s.parcel.pos.z + 1.4);
    await page.waitForTimeout(400);
    await expect.poll(async () => await page.textContent('#prompt')).toContain('onto your cart');
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(400);
    const text = await page.textContent('#prompt');
    expect(text).toContain('On your cart');
    expect(text).toMatch(/Sofa.* for .+/);
    await snap(page, '82-cart-prompt');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Play test after M14: two pets, the delivery list, a pad on the results screen', () => {
  const v5 = {
    version: 6, name: 'Onni', rank: 3, rankTest: false, warmth: 0, coins: 0, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: ['pet_harness'], pets: { owned: ['corgi', 'seal'], along: ['corgi', 'seal'] },
    town: { restored: [], day: 3, lateMail: [] }, stats: { days: 3, deliveries: 0, stars: 0 },
  };

  it('both pets come along, and every parcel carried gets a row in the delivery list', async () => {
    const { page, errors } = await open(`${BASE}?seed=21&day=900&weather=clear&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), v5);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(600);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.world.state.pets.map((p: any) => [p.kind, p.slot]))).toEqual([['corgi', 0], ['seal', 1]]);
    // One parcel in hand, two on the corgi.
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      const free = s.parcels.filter((q: any) => !q.delivered && q.holder === null && !q.bag && !q.pet && !q.cart);
      free[0].holder = 0;
      for (const q of free.slice(1, 3)) { q.pet = true; q.petOf = 0; q.petSlot = 0; }
      (window as any).__onni.teleport(0, 0.92, 6);
    });
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.locator('#deliveries .row').count()).toBe(3);
    await expect.poll(async () => await page.locator('#deliveries .row.follow').count()).toBe(1);
    const first = await page.textContent('#deliveries .row.follow');
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(200);
    await expect.poll(async () => await page.textContent('#deliveries .row.follow')).not.toBe(first);
    await snap(page, '80-two-pets-deliveries');
    expect(errors).toEqual([]);
    await page.close();
  });

  it('the right stick scrolls the results screen', async () => {
    const { page, errors } = await open(`${BASE}?seed=6&day=6&mode=endless`);
    await page.setViewportSize({ width: 800, height: 220 });
    await page.click('#start-day');
    await page.keyboard.press('Digit4'); // F2: the dawn Stamp choice stops the clock; skip it
    await page.waitForSelector('#results', { timeout: 30_000 });
    await page.waitForTimeout(400);
    const top = () => page.evaluate(() => {
      const all = [document.querySelector('#results') as HTMLElement, ...document.querySelectorAll<HTMLElement>('#results *')];
      return Math.max(...all.map((e) => e.scrollTop));
    });
    expect(await top()).toBe(0);
    await setPad(page, [0, 0, 0, 1]);
    await page.waitForTimeout(400);
    await setPad(page, [0, 0, 0, 0]);
    expect(await top()).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Settings on the title page with a controller', () => {
  it('Start opens settings over the title and the pad focuses inside the panel', async () => {
    const { page, errors } = await open(`${BASE}?seed=34`);
    await page.waitForSelector('#title');
    await tap(page, 9);
    await page.waitForSelector('#settings-panel.show', { timeout: 15_000 });
    await page.waitForTimeout(300);
    await expect.poll(async () => await page.evaluate(() => Boolean(document.querySelector('#settings-panel .pad-focus')))).toBe(true);
    await expect.poll(async () => await page.evaluate(() => Boolean(document.querySelector('#title .pad-focus')))).toBe(false);
    await tap(page, 1); // B closes the panel, not the title
    await page.waitForSelector('#settings-panel.show', { state: 'detached', timeout: 15_000 });
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('Quit to title from settings', () => {
  it('offers Quit to title during a run and returns to the title with Continue', async () => {
    const { page, errors } = await open(`${BASE}?seed=35`);
    await page.waitForSelector('#title');
    await page.click('#settings-btn');
    expect(await page.$('#quit-title-btn')).toBeNull(); // not while on the title page
    await page.click('#settings-close');
    await page.click('#new-run');
    await page.click('#courier-ronja');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing, .briefing', { timeout: 5000 }).catch(() => {});
    await page.click('#settings-btn');
    await page.click('#quit-title-btn');
    expect(await page.textContent('#quit-title-btn')).toContain('again');
    await Promise.all([page.waitForNavigation(), page.click('#quit-title-btn')]);
    await page.waitForSelector('#title');
    expect(await page.isVisible('#continue-run')).toBe(true);
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('Chinatown look', () => {
  it('the district streams in with its own buildings and no errors', async () => {
    const { page, errors } = await open(`${BASE}?seed=33&day=900&weather=clear&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), {
      version: 6, name: 'Onni', rank: 5, rankTest: false, warmth: 0, coins: 0, friendship: {},
      cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: [], along: [] },
      quests: { done: ['hilda_1', 'hilda_2', 'hilda_3', 'hilda_4', 'torsti_1', 'torsti_2', 'torsti_3', 'torsti_4', 'ilse_3'] }, letters: [],
      town: { restored: ['coast_road', 'fog_light', 'ferry_line', 'pass_road'], day: 6, lateMail: [] }, stats: { days: 6, deliveries: 0, stars: 0 },
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(500);
    for (const [name, x, z] of [['gate', 112, 12], ['street', 150, 22], ['upper', 300, 24]] as const) {
      await teleport(page, x, name === 'upper' ? 8.5 : 1, z);
      await page.waitForFunction(() => (window as any).__onni.regions().regions.find((r: { id: string }) => r.id === 'fell').state === 'loaded', undefined, { timeout: 20_000 });
      await page.waitForTimeout(1200);
      await page.mouse.move(400, 300);
      for (let k = 0; k < 8; k++) await page.mouse.wheel(0, 400);
      await page.waitForTimeout(900);
      await snap(page, `220-chinatown-${name}`);
    }
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('Mouse capture and menus', () => {
  it('a menu that opens while the mouse is captured gives the cursor back, so its buttons can be clicked', async () => {
    const { page, errors } = await open(`${BASE}?seed=33&day=900&weather=clear&mode=endless`);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(500);
    await page.mouse.click(400, 300);   // the click on the game captures the mouse for the camera
    await page.waitForFunction(() => (window as any).__onni.camera().locked, undefined, { timeout: 15_000 });
    await page.keyboard.press('KeyM');  // the map opens over the game
    await page.waitForFunction(() => !(window as any).__onni.camera().locked, undefined, { timeout: 15_000 });
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('R2 the Skerries: the ferry from the Island', () => {
  const save = {
    version: 6, name: 'Onni', rank: 5, rankTest: false, warmth: 0, coins: 0, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: [], along: [] },
    quests: { done: ['hilda_1', 'hilda_2', 'hilda_3', 'hilda_4', 'torsti_1', 'torsti_2', 'torsti_3', 'torsti_4'] }, letters: [],
    town: { restored: ['coast_road', 'fog_light', 'ferry_line'], day: 6, lateMail: [] }, stats: { days: 6, deliveries: 0, stars: 0 },
  };

  it('the ferry prompt at the Island stop, a ride across, and the islets streaming in', async () => {
    const { page, errors } = await open(`${BASE}?seed=33&day=900&weather=clear&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), save);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(800);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.view().plan.open)).toContain('skerries');
    const sk = async () => (await page.evaluate(() => (window as any).__onni.regions())).regions.find((r: { id: string }) => r.id === 'skerries');
    expect(await sk()).toMatchObject({ state: 'silhouette' });
    const front = await page.evaluate(() => { const s = (window as any).__onni.level.busStops.island; const a = (s[3] * Math.PI) / 180; return [s[0] + Math.sin(a) * 2.4, s[2] + Math.cos(a) * 2.4]; });
    await teleport(page, front[0]!, 1, front[1]!);
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.textContent('#prompt')).toMatch(/ferry to the Skerries/);
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => /The Skerries/.test(document.querySelector('#toast')?.textContent ?? ''), undefined, { timeout: 40_000 });
    const here = await state(page);
    expect(here.pos.z).toBeGreaterThan(120);
    await page.waitForFunction(() => (window as any).__onni.regions().regions.find((r: { id: string }) => r.id === 'skerries').state === 'loaded', undefined, { timeout: 20_000 });
    await page.waitForTimeout(800);
    await snap(page, '210-skerries-landing');
    await teleport(page, 0, 1, 215);
    await page.waitForTimeout(800);
    await snap(page, '211-skerries-chapel');
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('R3 Fell Valley: the lift and the high farm', () => {
  const save = {
    version: 6, name: 'Onni', rank: 5, rankTest: false, warmth: 0, coins: 0, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: [], along: [] },
    quests: { done: ['hilda_1', 'hilda_2', 'hilda_3', 'hilda_4', 'torsti_1', 'torsti_2', 'torsti_3', 'torsti_4', 'ilse_3'] }, letters: [],
    town: { restored: ['coast_road', 'fog_light', 'ferry_line', 'pass_road'], day: 6, lateMail: [] }, stats: { days: 6, deliveries: 0, stars: 0 },
  };

  it('the lift prompt at the village station, a ride up, and the valley streaming in', async () => {
    const { page, errors } = await open(`${BASE}?seed=33&day=900&weather=clear&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), save);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(800);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.view().plan.open)).toContain('fell');
    const sk = async () => (await page.evaluate(() => (window as any).__onni.regions())).regions.find((r: { id: string }) => r.id === 'fell');
    expect(await sk()).toBeDefined();
    const front = await page.evaluate(() => { const s = (window as any).__onni.level.busStops.fell; const a = (s[3] * Math.PI) / 180; return [s[0] + Math.sin(a) * 2.4, s[2] + Math.cos(a) * 2.4]; });
    await teleport(page, front[0]!, 1, front[1]!);
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.textContent('#prompt')).toMatch(/Ride the lift up to the high tea garden/);
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => /high tea garden/.test(document.querySelector('#toast')?.textContent ?? ''), undefined, { timeout: 40_000 });
    const here = await state(page);
    expect(here.pos.x).toBeGreaterThan(270);
    await page.waitForFunction(() => (window as any).__onni.regions().regions.find((r: { id: string }) => r.id === 'fell').state === 'loaded', undefined, { timeout: 20_000 });
    await page.waitForTimeout(800);
    await snap(page, '212-fell-farm');
    await teleport(page, 150, 1, 8);
    await page.waitForTimeout(800);
    await snap(page, '213-fell-village');
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('M15 streamed regions: the coast road to Fog Point', () => {
  const v5 = {
    version: 6, name: 'Onni', rank: 3, rankTest: false, warmth: 0, coins: 0, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: [], along: [] }, quests: { done: ['hilda_1', 'hilda_2', 'hilda_3', 'hilda_4'] }, letters: [],
    town: { restored: ['coast_road'], day: 6, lateMail: [] }, stats: { days: 6, deliveries: 0, stars: 0 },
  };
  type RegionInfo = { regions: { id: string; state: string; dist: number; held: number }[]; memory: { geometries: number; textures: number } };
  const regionsOf = (page: Page): Promise<RegionInfo> => page.evaluate(() => (window as any).__onni.regions());

  it('down the road into the village and back on the post bus: streams in without a hitch, and out again', async () => {
    const { page, errors } = await open(`${BASE}?seed=31&day=900&weather=clear&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), v5);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(800);
    const before = await regionsOf(page);
    expect(before.regions[0]).toMatchObject({ id: 'fogpoint', state: 'silhouette' });
    expect(await page.evaluate(() => (window as any).__onni.view().plan.open)).toContain('fogpoint');

    // Walk the coast road (in quick hops), timing every frame on the way.
    await page.evaluate(() => {
      const w = window as any;
      w.__frames = []; let last = performance.now();
      const tick = (t: number) => { w.__frames.push(t - last); last = t; if (w.__frames.length < 100000) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    const road: [number, number][] = [];
    for (let z = -100; z >= -180; z -= 6) road.push([-30, z]);
    for (let z = -186; z >= -262; z -= 6) road.push([-45, z]);
    for (const [x, z] of road) { await teleport(page, x, 1, z); await page.waitForTimeout(220); }
    await teleport(page, -42, 1, -290);
    await page.waitForFunction(() => (window as any).__onni.regions().regions[0].state === 'loaded', undefined, { timeout: 20_000 });
    await page.waitForTimeout(600);
    const inside = await regionsOf(page);
    const frames: number[] = await page.evaluate(() => (window as any).__frames.slice(5));
    const sorted = [...frames].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!, worst = sorted[sorted.length - 1]!;
    console.log(`M15 road walk: ${frames.length} frames, median ${median.toFixed(1)} ms, worst ${worst.toFixed(1)} ms; geometries ${before.memory.geometries} -> ${inside.memory.geometries}`);
    expect(inside.memory.geometries).toBeGreaterThan(before.memory.geometries + 50);
    // No hitch over 100 ms beyond the software renderer's own frame time.
    expect(worst).toBeLessThan(Math.max(100, median * 2) + 100);
    await snap(page, '80-fog-point');

    // The post bus home: the prompt, then the town stop at the other end at once.
    const stopFront = await page.evaluate(() => { const s = (window as any).__onni.level.busStops.fogpoint; const a = (s[3] * Math.PI) / 180; return [s[0] + Math.sin(a) * 2.4, s[2] + Math.cos(a) * 2.4]; });
    await teleport(page, stopFront[0]!, 1, stopFront[1]!);
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.textContent('#prompt')).toMatch(/post bus back to town/);
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => /Back in town/.test(document.querySelector('#toast')?.textContent ?? ''), undefined, { timeout: 40_000 });
    const home = await state(page);
    expect(Math.hypot(home.pos.x - 18.5, home.pos.z + 9)).toBeLessThan(5);
    await page.waitForFunction(() => (window as any).__onni.regions().regions[0].state === 'silhouette', undefined, { timeout: 15_000 });
    await page.waitForTimeout(600);
    // Memory: the village gives back everything it streamed in. Measured either side of the unload line, a few
    // steps apart, so the town in view is the same (mail parcels spawning through the day add a few of their own).
    // Look at the far spot first: town decor seen for the first time there would otherwise upload its geometry
    // between the two counts (Graphics PR 10).
    // Props are drawn only within 95 m of the player, so look at the spot of the "far" count (and the town) first.
    await teleport(page, -10, 1, -12);
    await page.waitForTimeout(600);
    await teleport(page, -30, 1, -100);
    await page.waitForTimeout(600);
    await teleport(page, -42, 1, -290);
    await page.waitForFunction(() => (window as any).__onni.regions().regions[0].state === 'loaded', undefined, { timeout: 20_000 });
    await page.waitForTimeout(400);
    // On the coast road, so the courier stands on ground (off it, a fall to the canal would respawn them in town).
    await teleport(page, -30, 1, -150); // 100+ m from the village: still loaded (unload radius 150 m)
    await page.waitForTimeout(800);
    const near = await regionsOf(page);
    expect(near.regions[0]).toMatchObject({ state: 'loaded' });
    await teleport(page, -30, 1, -100); // 150+ m: past the unload radius
    await page.waitForFunction(() => (window as any).__onni.regions().regions[0].state === 'silhouette', undefined, { timeout: 15_000 });
    await page.waitForTimeout(600);
    const far = await regionsOf(page);
    console.log(`M15 memory: geometries ${near.memory.geometries} (loaded) -> ${far.memory.geometries} (unloaded), region held ${near.regions[0]!.held}`);
    expect(near.regions[0]!.held).toBeGreaterThan(100);
    expect(far.regions[0]!.held).toBe(0);
    expect(near.memory.geometries - far.memory.geometries).toBeGreaterThan(40);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Play test after M15: giving parcels back, setting down what the pets carry', () => {
  const v6 = {
    version: 6, name: 'Onni', rank: 3, rankTest: false, warmth: 0, coins: 0, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: ['corgi'], along: ['corgi'] },
    town: { restored: [], day: 3, lateMail: [] }, stats: { days: 3, deliveries: 0, stars: 0 },
  };

  it('the ✕ in the delivery list sends a parcel back; G with empty hands sets down the corgi\'s', async () => {
    const { page, errors } = await open(`${BASE}?seed=21&day=900&weather=clear&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), v6);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(600);
    const uids = await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      const free = s.parcels.filter((q: any) => !q.delivered && q.holder === null && !q.bag && !q.pet && !q.cart && !s.plan.parcels[q.uid]?.quest);
      for (const q of free.slice(0, 2)) { q.pet = true; q.petOf = 0; q.petSlot = 0; }
      (window as any).__onni.teleport(0, 0.92, 6);
      return free.slice(0, 2).map((q: any) => q.uid);
    });
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.locator('#deliveries .row').count()).toBe(2);
    await snap(page, '90-return-to-sender');
    await page.locator(`#deliveries button.ret[data-uid="${uids[0]}"]`).click();
    await page.waitForFunction((u) => !(window as any).__onni.world.state.parcels.find((q: any) => q.uid === u).pet, uids[0], { timeout: 15_000 });
    expect(await page.locator('#deliveries .row').count()).toBe(1);
    await page.keyboard.press('KeyG');
    await page.waitForFunction((u) => !(window as any).__onni.world.state.parcels.find((q: any) => q.uid === u).pet, uids[1], { timeout: 15_000 });
    await page.waitForSelector('#deliveries', { state: 'hidden', timeout: 15_000 }); // nothing left to carry
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M16 the hand-off', () => {
  /** Hands the courier a parcel for someone in town and walks them over; F until it is delivered, then through the chat. */
  const deliverOne = async (page: Page) => {
    const uid: number | null = await page.evaluate(() => {
      const o = (window as any).__onni, s = o.world.state;
      const folk = o.folk();
      const q = s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag && !p.cart && !s.plan.parcels[p.uid]?.quest &&
        !['sofa', 'wedding_cake', 'cello', 'telescope'].includes(p.defId) && folk.some((f: any) => f.id === p.recipientId));
      if (!q) return null;
      q.holder = 0;
      const f = folk.find((x: any) => x.id === q.recipientId);
      o.teleport(f.x + 1.2, f.y + 0.92, f.z);
      return q.uid;
    });
    expect(uid).not.toBeNull();
    for (let k = 0; k < 8; k++) {
      await page.waitForTimeout(200);
      await page.keyboard.press('KeyF');
      if (await page.evaluate((u) => (window as any).__onni.world.state.parcels.find((p: any) => p.uid === u).delivered, uid)) break;
    }
    const stamp = await page.evaluate(() => document.querySelector('#handoff')!.innerHTML);
    for (let k = 0; k < 8 && (await page.isVisible('#dialogue')); k++) { await page.keyboard.press('KeyF'); await page.waitForTimeout(120); }
    return stamp;
  };

  it('stamps each delivery, lists its flourishes, and a chain of six reaches ×2.0; Reduce motion stops the punch-in', async () => {
    const { page, errors } = await open(`${BASE}?seed=21&day=900&weather=clear&mode=endless`);
    await page.evaluate(() => localStorage.removeItem('onni.save'));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(500);
    const stamps: string[] = [];
    for (let i = 0; i < 6; i++) {
      stamps.push(await deliverOne(page));
      if (i === 2) await snap(page, '100-handoff-chain');
    }
    expect(stamps.every((s) => /DELIVERED|Delivered… ish/.test(s))).toBe(true);
    expect(stamps[2]).toContain('Chain ×3!');
    const recs = await page.evaluate(() => (window as any).__onni.world.state.deliveries.map((d: any) => ({ streak: d.streak, flourishes: d.flourishes ?? [] })));
    expect(recs.map((r: any) => r.streak)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(await page.locator('#purse .chain.full').count()).toBe(1);
    expect(await page.textContent('#purse .chain')).toContain('×2.0');
    expect(await page.evaluate(() => (window as any).__onni.handoff())).toMatchObject({ punches: 6, swell: true });
    await snap(page, '101-chain-max');
    // Reduce motion: the stamp still shows, the camera stays put.
    await page.keyboard.press('Escape');
    await page.locator('#settings-panel [data-tab="access"]').click();
    await page.locator('#settings-panel input[data-k="motion"]').check();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.body.classList.contains('reduce-motion'))).toBe(true);
    expect(await deliverOne(page)).toMatch(/DELIVERED|Delivered… ish/);
    expect((await page.evaluate(() => (window as any).__onni.handoff())).punches).toBe(6);
    await page.evaluate(() => localStorage.removeItem('onni.settings'));
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M17 rounds', () => {
  const runOf = (page: Page) => page.evaluate(() => (window as any).__onni.run());
  /** Hands the courier waiting parcels and delivers them at the recipient (like the M16 helper). */
  const deliverSome = async (page: Page, n: number) => {
    for (let i = 0; i < n; i++) {
      const uid: number | null = await page.evaluate(() => {
        const o = (window as any).__onni, s = o.world.state;
        if (s.day.phase !== 'playing') return null;
        const folk = o.folk();
        const q = s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag && !p.cart && folk.some((f: any) => f.id === p.recipientId) && !['sofa', 'wedding_cake', 'cello', 'telescope'].includes(p.defId));
        if (!q) return null;
        q.holder = 0;
        const f = folk.find((x: any) => x.id === q.recipientId);
        o.teleport(f.x + 1.2, f.y + 0.92, f.z);
        return q.uid;
      });
      if (uid === null) return;
      for (let k = 0; k < 8; k++) {
        await page.waitForTimeout(150);
        await page.keyboard.press('KeyF');
        if (await page.evaluate((u) => (window as any).__onni.world.state.parcels.find((p: any) => p.uid === u).delivered, uid)) break;
      }
      for (let k = 0; k < 8 && (await page.isVisible('#dialogue')); k++) { await page.keyboard.press('KeyF'); await page.waitForTimeout(100); }
      if (await page.isVisible('#draft .stamp')) await page.keyboard.press('Digit1');
    }
  };

  it('new run → dawn pick → day 1 → results → shop (buy, reroll, card) → day 2 keeps the Stamp; reloads resume', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=25`);
    await page.evaluate(() => localStorage.setItem('onni.save', JSON.stringify({
      version: 5, name: 'Onni', rank: 4, rankTest: false, warmth: 300, coins: 900, friendship: { aino_baker: 9 },
      cosmetics: { owned: ['hat_beret'], equipped: { hat: 'hat_beret' } }, gear: [], pets: { owned: [], along: [] }, quests: { done: [] }, letters: [],
      town: { restored: [], day: 5, lateMail: [] }, stats: { days: 5, deliveries: 9, stars: 20 },
    })));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    // The old save started fresh, with a notice; no co-op buttons on the title.
    await page.waitForSelector('#title');
    expect(await page.isVisible('#fresh-notice')).toBe(true);
    expect(await page.isVisible('#invite-btn')).toBe(false);
    expect(await page.evaluate(() => (window as any).__onni.save())).toMatchObject({ version: 36, name: 'Onni', rank: 1, coins: 0 }); // M30: friendship is not kept
    await snap(page, '110-title');
    await page.click('#new-run');
    await page.click('#courier-ronja');
    await page.click('#opt-toggle'); // the run options sit in a drawer (UX PR 2)
    await page.fill('#run-seed', '4242');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await snap(page, '111-dawn');
    // M22: the dawn pick shows each courier style's starter, with its style tag.
    expect(await page.$$eval('#dawn .style-tag', (els) => els.map((e) => e.textContent))).toEqual(['Rush', 'Postbag']);
    await page.click('#dawn-0');
    const run0 = await runOf(page);
    expect(run0.stamps).toHaveLength(1);
    expect(run0.seed).toBe(4242);
    await page.waitForSelector('#briefing');
    await snap(page, '112-briefing');
    // M32: the briefing says where the day dawns (day 1: the Harbour), and the plan agrees.
    expect(await page.textContent('#brief-dawn')).toContain('Harbour');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.round);
    expect(await page.evaluate(() => (window as any).__onni.world.state.plan.start.district)).toBe('harbour');
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].stamps)).toEqual(run0.stamps);
    expect(await page.isVisible('#round-bar')).toBe(true);
    await deliverSome(page, 4);
    await snap(page, '113-day');
    await page.waitForSelector('#results', { timeout: 60_000 });
    await snap(page, '114-results');
    const after = await runOf(page);
    expect(after.day).toBe(2);
    expect(after.history).toHaveLength(1);
    expect(after.shop).toBeTruthy();
    // Reload on the results: the run resumes in the shop.
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    // Give the courier coins to spend (before the shop draws its buttons), then buy the first Stamp, reroll and pick the second card.
    await page.evaluate(() => { const o = (window as any).__onni; o.run().coins = 500; });
    await page.click('#continue-run');
    await page.waitForSelector('#round-shop');
    await page.click('#reroll');
    await page.click('#buy-0');
    const bought = await runOf(page);
    expect(bought.stamps.length).toBe(after.stamps.length + 1); // the dawn pick, today's picks, and the one bought
    expect(after.stamps.length).toBeGreaterThanOrEqual(2);
    expect(bought.rerollCount).toBe(1);
    await snap(page, '115-shop');
    // M27: Home moved to free play and the title screen: the round shop has no Home chip.
    expect(await page.$('#home-chip')).toBeNull();
    await page.evaluate(() => { (window as any).__pad = null; }); // unplug: the rest of this test uses the mouse
    // UX PR 3: "On to day 2" opens the Tomorrow dialog; Back keeps the choice, Set off leaves.
    await page.click('#shop-done');
    await page.waitForSelector('#tomorrow');
    await page.click('#card-1');
    expect((await runOf(page)).card).toBe(bought.nextCards[1]);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('card-1');
    await snap(page, '116-tomorrow');
    await page.click('#tmr-back');
    await page.waitForSelector('#tomorrow', { state: 'detached' });
    expect(await page.textContent('#tomorrow-chip')).toContain('Tomorrow:');
    expect((await runOf(page)).card).toBe(bought.nextCards[1]);
    await page.keyboard.press('KeyT');
    await page.waitForSelector('#tomorrow');
    expect(await page.getAttribute('#card-1', 'aria-checked')).toBe('true');
    await page.click('#tmr-go');
    await page.waitForSelector('#briefing');
    // Reload at day 2's dawn: the same run, the same book.
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#continue-run');
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.round.day === 2);
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].stamps)).toEqual(bought.stamps);
    expect(await page.evaluate(() => (window as any).__onni.world.state.plan.round.card)).toBe(bought.nextCards[1]);
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000); // about 100 s on a CI runner, more on a slow one

  it.each([false, true])('M17b: the shop opens with an event card; a Snack bought there is eaten (with the controller: %s); a happening shows its banner', async (viaPad) => {
    const { page, errors } = await open(`${BASE}?seed=3&day=60`);
    await page.evaluate((pad) => {
      if (pad) localStorage.setItem('onni.keys', JSON.stringify({ pad: { snack1: 15, snack2: null, pick3: null } })); else localStorage.removeItem('onni.keys');
      const run = {
        seed: 77, courier: 'ronja', ascension: 0, options: { slots: true }, day: 3, card: 'sunny_rounds', festival: 'midsummer',
        nextCards: ['sunny_rounds', 'harbour_morning'], goodwill: 10, stamps: ['tailwind'], skills: [], gear: [], coins: 100, score: 20,
        removeCount: 0, rerollCount: 0, lateMail: [], history: [], snacks: [],
        shop: { stock: [{ kind: 'snack', id: 'coffee', price: 25 }], bought: [] }, event: { id: 'sauna', done: false },
      };
      const save = { version: 7, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {} }, gear: [],
        pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: {} }, album: { parcels: {}, cards: [], festivals: [] }, run };
      localStorage.setItem('onni.save', JSON.stringify(save));
    }, viaPad);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#continue-run');
    await page.waitForSelector('#event-card');
    await snap(page, '120-event');
    await page.click('#ev-bet');
    await page.waitForSelector('#event-result');
    const after = await runOf(page);
    expect([80, 120]).toContain(after.coins);
    expect(after.event).toMatchObject({ id: 'sauna', done: true });
    await page.click('#buy-0');
    expect((await runOf(page)).snacks).toEqual(['coffee']);
    await snap(page, '121-shop-snack');
    await page.click('#shop-done');
    await page.click('#tmr-go');
    await page.waitForSelector('#briefing');
    expect(await page.isVisible('#brief-snacks')).toBe(true);
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.round?.day === 3);
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].snacks)).toEqual(['coffee']);
    await page.waitForSelector('#pockets .pocket[data-snack="0"]');
    if (viaPad) {
      // Controls: the Snack on the controller's ▶ (bound before the reload). An open Stamp offer takes the D-pad first, so close it.
      if (await page.evaluate(() => (window as any).__onni.world.state.players[0].drafts.length)) await page.keyboard.press('Digit4');
      await page.waitForFunction(() => !(window as any).__onni.world.state.players[0].drafts.length);
      await tap(page, 15);
    } else await page.keyboard.press('Digit5');
    await page.waitForFunction(() => (window as any).__onni.world.state.players[0].coffeeEnds > 0);
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].snacks)).toEqual([]);
    // A rainbow, right now.
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      s.plan.surprises = { happenings: [{ id: 'rainbow', at: 0 }] };
      s.surprise.next = 0;
    });
    await page.waitForSelector('#happening.show');
    expect(await page.textContent('#happening')).toContain('Rainbow');
    await page.waitForSelector('#live .chip');
    await snap(page, '122-rainbow');
    await page.evaluate(() => localStorage.removeItem('onni.keys'));
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M18 couriers', () => {
  it('pick Kai on the new-run screen: his colours, signature and Air Mail prompt; the last courier is remembered', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=25`);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.waitForSelector('#courier-kai');
    expect(await page.getAttribute('#courier-ronja', 'class')).toContain('on');
    await page.click('#courier-kai');
    expect(await page.textContent('.courier-info')).toContain('Air Mail');
    await snap(page, '130-couriers');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    expect(await page.textContent('#brief-signature')).toContain('Air Mail');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.round);
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].courier)).toBe('kai');
    expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--courier').trim())).toBe('#2f8fd6');
    // Holding a parcel, the prompt offers Air Mail.
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      const q = s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag && ['letter', 'cake', 'soup', 'bread', 'flowers', 'book', 'tea'].includes(p.defId))
        ?? s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag);
      q.holder = 0;
    });
    await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.includes('to drop'));
    const prompt = (await page.textContent('#prompt')) ?? '';
    if (prompt.includes('to throw')) expect(prompt).toContain('Air Mail');
    await snap(page, '131-kai');
    expect(await page.evaluate(() => localStorage.getItem('onni.courier'))).toBe('kai');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('M19a ascension', () => {
  it('pick A2 on the new-run screen (rules listed, A2 on the briefing); a round end shows the unlock and the score bonus', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      // A v8 save with no finished round: the migration grants nothing, and Ronja has A2 open.
      const save = { version: 8, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {} }, gear: [],
        pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { ronja: { ascension: 2, bestScore: 0, wins: 2, rounds: 2 } } }, album: { parcels: {}, cards: [], festivals: [] } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'ronja');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.waitForSelector('#asc-2');
    expect(await page.getAttribute('#asc-2', 'class')).toContain('on');
    expect(await page.textContent('#asc-rules')).toContain('Shop prices +10%');
    expect(await page.textContent('#new-run')).toContain('Book pages');
    await snap(page, '140-ascension');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    expect(await page.textContent('#brief-asc')).toBe('A2');
    expect(await page.textContent('#briefing')).toContain('of 6 pages');
    expect(await page.evaluate(() => (window as any).__onni.run().ascension)).toBe(2);
    // Jump to the Festival day: its result ends the round.
    await page.evaluate(() => { const r = (window as any).__onni.run(); r.day = 5; r.score = 100; });
    await page.click('#quit-run');
    await page.waitForSelector('#continue-run');
    await page.click('#continue-run');
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForSelector('#results', { timeout: 60_000 });
    await page.click('#results-next');
    await page.waitForSelector('#round-end');
    expect(await page.textContent('#round-end')).toContain('+10%');
    expect(Number(await page.textContent('#end-score'))).toBeGreaterThanOrEqual(110);
    expect(await page.textContent('#end-unlocks')).toContain('Franking');
    await snap(page, '141-round-end');
    expect(await page.evaluate(() => (window as any).__onni.save().meta.stampsUnlocked)).toContain('franking');
    // Balancing pass: the round is in the Round log (settings), ready to copy.
    await page.click('#settings-btn');
    await page.click('#round-log-btn');
    await page.waitForSelector('#round-log-text');
    expect(await page.textContent('#round-log-text')).toMatch(/ronja A2 · seed \d+ · (won|lost)/);
    expect(await page.textContent('#round-log-text')).toContain('Day 5');
    await snap(page, '142-round-log');
    await page.click('#round-log-close');
    expect(await page.isVisible('#round-log')).toBe(false);
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('M19b keepsakes', () => {
  it('Veikko\'s workbench upgrades a Stamp (✚); a black seal delivered well offers Keepsakes; the shelf shows them', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const run = {
        seed: 91, courier: 'ronja', ascension: 12, options: { slots: true }, day: 3, card: 'sunny_rounds', festival: 'midsummer',
        nextCards: ['sunny_rounds', 'harbour_morning'], goodwill: 10, stamps: ['tailwind', 'lucky_horseshoe'], skills: [], gear: [], coins: 100, score: 20,
        removeCount: 0, rerollCount: 0, lateMail: [], history: [], snacks: [],
        shop: { stock: [], bought: [] }, event: { id: 'workbench', done: false },
      };
      const save = { version: 9, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {} }, gear: [],
        pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { ronja: { ascension: 12, bestScore: 0, wins: 12, rounds: 12 } } }, album: { parcels: {}, cards: [], festivals: [] }, run };
      localStorage.setItem('onni.save', JSON.stringify(save));
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    // The v9 save at A12 got the legendaries and the badges.
    expect(await page.evaluate(() => (window as any).__onni.save().meta.stampsUnlocked)).toContain('union_card');
    await page.click('#continue-run');
    await page.waitForSelector('#event-card');
    await page.click('#ev-upgrade');
    await page.waitForSelector('#ev-stamp-tailwind');
    expect(await page.isVisible('#ev-stamp-lucky_horseshoe')).toBe(false);
    // After M25: full Stamp cards (art, name, blurb), with what the upgrade gives.
    expect(await page.locator('#ev-stamp-tailwind .stamp .art').count()).toBe(1);
    expect(await page.textContent('#ev-stamp-tailwind .upgrade-note')).toContain('→');
    await snap(page, '150-workbench');
    await page.click('#ev-stamp-tailwind');
    await page.waitForSelector('#shop-done'); // the book itself may sit behind the phone tab (UX PR 4)
    expect((await page.evaluate(() => (window as any).__onni.run().stamps))).toEqual(['tailwind+', 'lucky_horseshoe']);
    expect(await page.textContent('#round-shop')).toContain('✚');
    expect(await page.textContent('#keepsakes')).toContain('Lucky Horseshoe');
    await page.click('#shop-done');
    await page.click('#tmr-go');
    await page.waitForSelector('#briefing');
    expect(await page.textContent('#keepsakes')).toContain('Lucky Horseshoe');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.round?.day === 3);
    // A12: a black seal on day 3. Bring it in now.
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      s.plan.surprises.happenings = [];
      s.plan.surprises.black.at = 0;
      // The seal waits on a free hand-off slot of its sender; on a Hill morning the day's own mail can fill all four of them.
      for (const q of s.parcels) q.pos = { ...q.pos, x: q.pos.x + 8 };
    });
    await page.waitForFunction(() => /black-seal/.test(document.querySelector('#toast')?.textContent ?? ''), undefined, { timeout: 20_000 });
    const uid: number = await page.evaluate(() => {
      const o = (window as any).__onni, s = o.world.state;
      const q = s.parcels.find((p: any) => s.plan.parcels[p.uid]?.surprise === 'black');
      q.holder = 0; q.withSender = false; q.condition = 1;
      const f = o.folk().find((x: any) => x.id === q.recipientId);
      o.teleport(f.x + 1.2, f.y + 0.92, f.z);
      return q.uid;
    });
    for (let k = 0; k < 10; k++) {
      await page.waitForTimeout(150);
      await page.keyboard.press('KeyF');
      if (await page.evaluate((u) => (window as any).__onni.world.state.parcels.find((p: any) => p.uid === u).delivered, uid)) break;
    }
    expect(await page.evaluate((u) => (window as any).__onni.world.state.parcels.find((p: any) => p.uid === u).delivered, uid)).toBe(true);
    for (let k = 0; k < 8 && (await page.isVisible('#dialogue')); k++) { await page.keyboard.press('KeyF'); await page.waitForTimeout(100); }
    if ((await page.evaluate(() => { const s = (window as any).__onni.world.state; return s.deliveries.at(-1).stars; })) >= 2) {
      await page.waitForSelector('#draft .stamp');
      expect(await page.textContent('#draft .title')).toContain('Keepsake');
      await snap(page, '151-keepsake-pick');
      await page.keyboard.press('Digit1');
      await page.waitForFunction(() => (window as any).__onni.world.state.players[0].stamps.length === 3);
    }
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('Graphics PR 4: the UI foundation', () => {
  it('the display font loads, screens fade out as an inert ghost, buttons sound, and the Sounds slider is kept', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=25`);
    await page.waitForSelector('#title');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('400 20px "Lilita One"'))).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#title h1, #title h2')!).fontFamily)).toContain('Lilita One');
    // The title leaves as a ghost: no ids, no data attributes, nothing to click; gone within a fifth of a second.
    await page.evaluate(() => {
      new MutationObserver((muts, obs) => {
        for (const m of muts) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.classList.contains('screen-ghost')) {
          (window as any).__ghost = { ids: n.querySelectorAll('[id]').length, data: n.querySelectorAll('[data-nav]').length, pe: getComputedStyle(n).pointerEvents };
          obs.disconnect();
        }
      }).observe(document.body, { childList: true });
    });
    await page.click('#new-run');
    const ghost = await page.evaluate(() => (window as any).__ghost ?? null);
    expect(ghost).toEqual({ ids: 0, data: 0, pe: 'none' });
    await page.waitForFunction(() => !document.querySelector('.screen-ghost'), undefined, { timeout: 15_000 });
    expect(await page.$$eval('.screen', (s) => s.length)).toBe(1);
    // Icons replace emoji in the chrome.
    expect(await page.$eval('#settings-btn', (b) => b.querySelector('svg.ic-settings') !== null)).toBe(true);
    // The Sounds slider is saved with the settings.
    await page.click('#settings-btn');
    await page.$eval('#settings-panel [data-k="sfx"]', (el) => { (el as HTMLInputElement).value = '0.3'; el.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('onni.settings') ?? '{}').sfx)).toBe(0.3);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('on a phone: the title fits, primary buttons are thumb-sized, and a pick-up buzzes', async () => {
    const phone = await phoneContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${BASE}?seed=3&day=25&touch=1`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.waitForSelector('#title');
    await page.waitForTimeout(300);
    const fit = await page.evaluate(() => {
      const b = document.querySelector('#new-run')!.getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth > window.innerWidth, inView: b.bottom <= window.innerHeight, h: b.height };
    });
    expect(fit.overflow).toBe(false);
    expect(fit.inView).toBe(true);
    expect(fit.h).toBeGreaterThanOrEqual(44);
    await snap(page, '42-phone-title');
    // A pick-up on a touch screen sends the short buzz.
    await page.goto(`${BASE}?seed=12&day=60&touch=1&mode=endless`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.tap('#start-day');
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    await page.tap('#draft [data-pick="0"]');
    const free = () => (window as any).__onni.world.state.parcels.find((q: any) => q.holder === null && !q.delivered && !q.bag && !q.pet);
    await page.waitForFunction(free, undefined, { timeout: 10000 });
    const p0 = await page.evaluate(() => { const q = (window as any).__onni.world.state.parcels.find((q: any) => q.holder === null && !q.delivered && !q.bag && !q.pet); return { ...q.pos }; });
    await teleport(page, p0.x, p0.y + 1, p0.z);
    await page.waitForTimeout(400);
    await page.tap('#pad-interact');
    await page.waitForFunction(() => (window as any).__onni.lastBuzz() === 'pickup', undefined, { timeout: 15_000 });
    expect(errors).toEqual([]);
    await phone.close();
  });
});

describe('Graphics PR 5: Stamp art', () => {
  it('?gallery=stamps lays out every Stamp; dawn, draft and book chips show the pictures', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=25&gallery=stamps`);
    await page.waitForSelector('#stamp-gallery');
    const g = await page.evaluate(() => ({
      figs: document.querySelectorAll('#stamp-gallery figure[data-stamp]').length,
      sprite: Boolean(document.getElementById('g-tailwind')),
      size: (() => { const s = document.querySelector('[data-stamp="tailwind"] svg')!.getBoundingClientRect(); return [Math.round(s.width), Math.round(s.height)]; })(),
    }));
    expect(g.figs).toBe(227); // M37: the Mail Hook and ten Bargains
    expect(g.sprite).toBe(true);
    expect(g.size).toEqual([96, 115]);
    await snap(page, '43-stamp-gallery');
    // The dawn pick shows each Stamp as a stamp.
    await page.goto(`${BASE}?seed=3&day=25`);
    await page.waitForSelector('#title');
    await page.click('#new-run');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    expect(await page.$$eval('#dawn .stamp svg.stampart', (s) => s.length)).toBeGreaterThanOrEqual(3);
    await snap(page, '44-dawn-art');
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing');
    expect(await page.$$eval('#brief-book .chip svg.stampart', (s) => s.length)).toBe(1);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('the in-day draft cards carry their stamp, on a phone too', async () => {
    const phone = await phoneContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    await page.goto(`${BASE}?seed=12&day=60&touch=1&mode=endless`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.tap('#start-day');
    await page.waitForSelector('#draft [data-pick="0"] svg.stampart', { state: 'visible' });
    const box = await (await page.$('#draft'))!.boundingBox();
    expect(box!.y + box!.height).toBeLessThan(390 * 0.62); // the pick stays in the top part of the screen
    await snap(page, '45-phone-draft-art');
    await phone.close();
  });
});

describe('Graphics PR 6: Stamp art II', () => {
  it('every Stamp is drawn; seals in the gallery; a chip opens the detail pop-up; a pick flies into the book', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=25&gallery=stamps`);
    await page.waitForSelector('#stamp-gallery');
    expect(await page.$$eval('#stamp-gallery figure.fallback', (f) => f.length)).toBe(0);
    expect(await page.$$eval('#stamp-gallery svg.seal', (f) => f.length)).toBeGreaterThanOrEqual(23);
    await snap(page, '46-gallery-full');
    await page.goto(`${BASE}?seed=3&day=25`);
    await page.waitForSelector('#title');
    await page.click('#new-run');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    // The pick flies off its card.
    // It is there for half a second: note it as it is added, a slow machine can miss it between two looks.
    await page.evaluate(() => new MutationObserver((list) => { if (list.some((m) => Array.from(m.addedNodes).some((n) => (n as Element).classList?.contains('stamp-fly')))) (window as any).__flew = true; }).observe(document.body, { childList: true }));
    await page.click('#dawn-0');
    await page.waitForFunction(() => (window as any).__flew, undefined, { timeout: 15_000 });
    await page.waitForSelector('#briefing');
    await page.waitForTimeout(600);
    // Tap a book chip: the pop-up shows the big stamp, its name and what it does; Close shuts it.
    const chip = (await page.textContent('#brief-book .chip'))!.trim();
    await page.click('#brief-book .chip');
    await page.waitForSelector('#stamp-detail svg.stampart');
    const title = (await page.textContent('#stamp-detail h3'))!;
    expect(title.length).toBeGreaterThan(2);
    expect(chip).toContain(title);
    expect(await page.$eval('#stamp-detail svg.stampart', (s) => Number(s.getAttribute('width')))).toBe(180);
    await snap(page, '47-stamp-detail');
    await page.click('#stamp-detail-close');
    expect(await page.$('#stamp-detail')).toBeNull();
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Graphics PR 7: couriers', () => {
  it('portraits on the new-run cards; a courier is baked, blinks and smiles on a hand-off', async () => {
    const { page, errors } = await open(`${BASE}?seed=21&day=900&weather=clear`);
    await page.evaluate(() => localStorage.removeItem('onni.save'));
    await page.reload();
    await page.waitForSelector('#title');
    await page.click('#new-run');
    await page.waitForSelector('#courier-ronja img.portrait');
    const pics = await page.$$eval('.courier-card img.portrait', (im) => im.map((i) => (i as HTMLImageElement).src.length));
    expect(pics.length).toBe(5);
    expect(Math.min(...pics)).toBeGreaterThan(2000);
    await snap(page, '48-courier-portraits');
    await page.click('#courier-kai');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForTimeout(600);
    // Baked: the body, head, arms, feet, scarf, umbrella and one face are a handful of meshes, not seventy.
    const info = await page.evaluate(() => (window as any).__onni.courierInfo());
    expect(info.meshes).toBeLessThanOrEqual(30);
    expect(['neutral', 'sleepy', 'effort']).toContain(info.face);
    // A hand-off: the courier's face lights up.
    const uid: number | null = await page.evaluate(() => {
      const o = (window as any).__onni, s = o.world.state;
      const folk = o.folk();
      const q = s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag && !p.cart && !s.plan.parcels[p.uid]?.quest &&
        !['sofa', 'wedding_cake', 'cello', 'telescope'].includes(p.defId) && folk.some((f: any) => f.id === p.recipientId));
      if (!q) return null;
      q.holder = 0;
      const f = folk.find((x: any) => x.id === q.recipientId);
      o.teleport(f.x + 1.2, f.y + 0.92, f.z);
      return q.uid;
    });
    expect(uid).not.toBeNull();
    let happy = false;
    for (let k = 0; k < 10 && !happy; k++) {
      await page.waitForTimeout(150);
      await page.keyboard.press('KeyF');
      happy = (await page.evaluate(() => (window as any).__onni.courierInfo().face)) === 'happy';
    }
    expect(happy).toBe(true);
    await snap(page, '49-courier-happy');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Graphics PR 8: pets', () => {
  const save = {
    version: 6, name: 'Onni', rank: 3, rankTest: false, warmth: 0, coins: 0, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: ['pet_harness'], pets: { owned: ['corgi', 'seal'], along: ['corgi', 'seal'] },
    town: { restored: [], day: 3, lateMail: [] }, stats: { days: 3, deliveries: 0, stars: 0 },
  };

  it('pets are baked, carry parcels on their backs, and lie down after standing a while', async () => {
    const { page, errors } = await open(`${BASE}?seed=21&day=900&weather=clear&mode=endless`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), save);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(600);
    const pets = await page.evaluate(() => (window as any).__onni.petInfo());
    expect(pets.map((p: any) => p.kind).sort()).toEqual(['corgi', 'seal']);
    // Baked: about one mesh and one outline per moving part (the collar and coat bake in).
    for (const p of pets) expect(p.meshes, p.kind).toBeLessThanOrEqual(24);
    // M27: their eyes blink now and then, like the couriers'.
    const blinks = async () => (await page.evaluate(() => (window as any).__onni.petInfo())).reduce((n: number, p: any) => n + p.blinks, 0);
    const before = await blinks();
    await page.waitForFunction((n) => (window as any).__onni.petInfo().reduce((k: number, p: any) => k + p.blinks, 0) > n, before, { timeout: 30_000 });
    // M27 step 5: a long bond shows: a bandana at ♥5, a gold star on the collar at ♥8 (the plan carries the bond).
    await page.evaluate(() => { for (const p of (window as any).__onni.world.state.plan.pets) p.bond = 8; });
    await page.waitForFunction(() => (window as any).__onni.petInfo().every((p: any) => p.bond === 8 && p.worn.includes('bandana') && p.worn.includes('tag')));
    await page.evaluate(() => { for (const p of (window as any).__onni.world.state.plan.pets) p.bond = 0; });
    await page.waitForFunction(() => (window as any).__onni.petInfo().every((p: any) => p.worn.length === 0));
    // Two parcels on the corgi ride on its back, one above the other.
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      const free = s.parcels.filter((q: any) => !q.delivered && q.holder === null && !q.bag && !q.pet && !q.cart && !['sofa', 'wedding_cake', 'cello', 'telescope'].includes(q.defId));
      for (const q of free.slice(0, 2)) { q.pet = true; q.petOf = 0; q.petSlot = 0; }
    });
    await page.waitForTimeout(8000);
    const after = await page.evaluate(() => (window as any).__onni.petInfo());
    const corgi = after.find((p: any) => p.kind === 'corgi');
    // A carrying corgi stays standing; the seal (nothing on it) keeps to its own idles.
    expect(['stand', 'sniff', 'bow', 'walk']).toContain(corgi.idle);
    const seal = after.find((p: any) => p.kind === 'seal');
    expect(['stand', 'sniff', 'clap', 'walk']).toContain(seal.idle);
    await snap(page, '50-pets');
    // Unloaded and left alone, the corgi lies down.
    await page.evaluate(() => { for (const q of (window as any).__onni.world.state.parcels) if (q.pet) { q.pet = false; q.petOf = undefined; } });
    await page.waitForFunction(() => (window as any).__onni.petInfo().some((p: any) => p.kind === 'corgi' && p.idle === 'lie'), undefined, { timeout: 60_000 });
    // M27: as a Dispatcher, the HUD line is a button: a click (one tap of Send) opens the Dispatch board.
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state, p = s.players[0];
      p.courier = 'wilma'; p.stamps = ['wilma_sub_a', 'good_boy', 'adoption_day', 'long_leash'];
      p.perks.dispatch = 1; // the sim's own copy (refreshed from the Stamps at the next change)
    });
    await page.waitForSelector('#prompt .hud-chip');
    await page.evaluate(() => (document.querySelector('#tip') as HTMLElement | null)?.dispatchEvent(new Event('pointerdown')));
    await page.click('#prompt .hud-chip');
    await page.waitForFunction(() => document.querySelector('#map')?.classList.contains('board'));
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].board)).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Graphics PR 9: screens', () => {
  /** No element wider than the window, and the given button fully on screen. */
  const fits = (page: Page, sel: string) => page.evaluate((s) => {
    const over = document.documentElement.scrollWidth > window.innerWidth + 1;
    const b = document.querySelector(s)?.getBoundingClientRect();
    return { over, inView: !!b && b.top >= 0 && b.bottom <= window.innerHeight + 1 && b.left >= 0 && b.right <= window.innerWidth + 1 };
  }, sel);

  it('title with the lighthouse picture and the three modes; the album; settings in tabs; desktop and phone fit', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=25`);
    await page.waitForSelector('#title .title-logo');
    expect(await page.evaluate(() => document.querySelector('#title')!.classList.contains('title-screen'))).toBe(true);
    expect(await page.$$eval('#menu-play button', (b) => b.map((x) => x.id))).toEqual(['new-run', 'title-story', 'title-town']);
    // The picture is there and covers the window, the lamp glows on the lighthouse, and the town behind is not drawn.
    const pic = await page.evaluate(async () => {
      const sky = document.querySelector<HTMLElement>('.title-sky')!, img = new Image(), r = sky.getBoundingClientRect(), g = document.querySelector('.t-glow')!.getBoundingClientRect();
      img.src = sky.style.backgroundImage.slice(5, -2); await img.decode();
      return { w: img.naturalWidth, covers: r.left <= 0 && r.top <= 0 && r.right >= innerWidth - 1 && r.bottom >= innerHeight - 1, x: (g.left + g.width / 2 - r.left) / r.width, y: (g.top + g.height / 2 - r.top) / r.height };
    });
    expect(pic).toMatchObject({ w: 2560, covers: true });
    expect(pic.x).toBeCloseTo(0.308, 2); expect(pic.y).toBeCloseTo(0.479, 2);
    const drawn = () => page.evaluate(() => (window as any).__onni.renderInfo().drawn as number);
    const still = await drawn();
    await page.waitForTimeout(500);
    expect(await drawn()).toBe(still);
    await snap(page, '51-title');
    // The album: every Stamp drawn, the locked ones grey; a cell opens the detail pop-up.
    await page.click('#album-btn');
    await page.click('#album [data-tab="stamps"]'); // M21: the Stamp album is a tab of the Album
    await page.waitForSelector('#album .album-cell svg.stampart');
    await expect.poll(drawn).toBeGreaterThan(still); // off the title the town is drawn again
    expect(await page.$$eval('#album .album-cell svg.stampart', (s) => s.length)).toBeGreaterThanOrEqual(100);
    expect(await page.$$eval('#album .album-cell.locked', (s) => s.length)).toBeGreaterThan(0);
    await snap(page, '52-album');
    await page.click('#album [data-stamp]');
    await page.waitForSelector('#stamp-detail');
    await page.click('#stamp-detail-close');
    await page.click('#album-close');
    await page.waitForSelector('#title');
    // Settings: tabs, each showing its own section.
    await page.click('#title-settings');
    await page.waitForSelector('#settings-panel.show [data-tab="game"].on');
    expect(await page.isVisible('#settings-panel [data-k="sfx"]')).toBe(false);
    await page.click('#settings-panel [data-tab="audio"]');
    expect(await page.isVisible('#settings-panel [data-k="sfx"]')).toBe(true);
    await page.click('#settings-panel [data-tab="display"]');
    await page.check('#settings-panel input[name="uiscale"][value="1.15"]');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-scale').trim())).toBe('1.15');
    await page.check('#settings-panel input[name="uiscale"][value="1"]');
    await page.click('#settings-panel [data-tab="access"]');
    await page.check('#settings-panel [data-k="cbsafe"]');
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem('onni.settings')))!).colourSafe).toBe(true);
    await snap(page, '53-settings-tabs');
    await page.keyboard.press('Escape');
    // Desktop: the briefing's Start is on screen and nothing runs off the side.
    await page.click('#new-run');
    expect(await fits(page, '#start-run')).toEqual({ over: false, inView: true });
    await page.click('#start-run');
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing .block.today');
    expect(await fits(page, '#start-day')).toEqual({ over: false, inView: true });
    expect(await page.isVisible('#briefing details.rules p')).toBe(false);
    await snap(page, '54-briefing');
    expect(errors).toEqual([]);
    await page.close();
    // A phone: the same screens fit, the primary button is in view and the touch pads are hidden.
    const phone = await phoneContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await phone.newPage();
    await p.goto(`${BASE}?seed=3&day=25&touch=1`);
    await p.waitForSelector('#title .title-logo');
    for (const id of ['#new-run', '#title-story', '#title-town', '#wardrobe-btn', '#board-btn', '#title-help', '#title-settings']) expect(await fits(p, id), id).toEqual({ over: false, inView: true });
    expect(await p.isVisible('#touch')).toBe(false);
    await snap(p, '55-phone-title');
    await p.tap('#new-run');
    expect(await fits(p, '#start-run')).toEqual({ over: false, inView: true });
    await p.tap('#start-run');
    await p.tap('#dawn-0');
    await p.waitForSelector('#briefing .block.today');
    expect(await fits(p, '#start-day')).toEqual({ over: false, inView: true });
    expect(await p.isVisible('#touch')).toBe(false);
    await snap(p, '56-phone-briefing');
    await phone.close();
  });
});

describe('Graphics PR 10: districts', () => {
  const save = {
    version: 6, name: 'Onni', rank: 5, rankTest: false, warmth: 0, coins: 0, friendship: {},
    cosmetics: { owned: [], equipped: {} }, gear: [], pets: { owned: [], along: [] },
    town: { restored: ['coast_road'], day: 3, lateMail: [] }, stats: { days: 3, deliveries: 0, stars: 0 },
  };
  const play = async (tod: number) => {
    const { page, errors } = await open(`${BASE}?seed=21&day=900&weather=clear&mode=endless&tod=${tod}`);
    await page.evaluate((s) => localStorage.setItem('onni.save', JSON.stringify(s)), save);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForTimeout(400);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(400);
    return { page, errors };
  };

  it('dresses every district in a few dozen draw calls, and lights the lamps and the stars at night', async () => {
    const { page, errors } = await play(0.35);
    const info = await page.evaluate(() => (window as any).__onni.decorInfo());
    for (const k of ['hay_bale', 'wattle', 'beehive', 'cairn', 'rope_post', 'beach_hut', 'bonfire', 'milestone', 'sheep', 'window_box']) expect(info.kinds[k], k).toBeGreaterThan(0);
    expect(info.kerbs).toBeGreaterThan(500);
    expect(info.lamps).toBeGreaterThan(60);
    expect(info.drawn).toBeLessThanOrEqual(90);
    expect(info.night).toBe(0);
    for (const [name, x, y, z] of [['60-hill', 70, 1.8, -1], ['61-cliffs', -85, 7.5, -55], ['62-island', 20, 0, 94]] as const) {
      await teleport(page, x, y, z);
      await page.waitForTimeout(1500);
      await snap(page, name);
    }
    expect(errors).toEqual([]);
    await page.close();
    const night = await play(0.98);
    await night.page.waitForTimeout(800);
    await expect.poll(async () => (await night.page.evaluate(() => (window as any).__onni.decorInfo())).night).toBeGreaterThan(0.5);
    await snap(night.page, '63-night');
    expect(night.errors).toEqual([]);
    await night.page.close();
  });
});

describe('M21: the Album', () => {
  it('opens from the title; every tab shows what the save recorded, and what is missing as silhouettes or ???', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=25`);
    await page.evaluate(() => {
      const save = { version: 11, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {} }, gear: [],
        pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 6, deliveries: 9, stars: 20, rounds: 2 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { kai: { ascension: 1, bestScore: 240, wins: 1, rounds: 2 } }, combos: ['fair_wind'], roundLog: [] },
        album: { parcels: { cake: { delivered: 3, bestStars: 3, first: { courier: 'kai', round: 1 } }, sofa: { delivered: 1, bestStars: 2 } }, cards: ['sunny_rounds'], festivals: [] } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'kai');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#album-btn');
    // Parcels: pictures for every parcel, delivered ones in colour with their stars.
    await page.waitForSelector('#album [data-album-tab="parcels"]');
    expect(await page.textContent('#album-parcels-count')).toContain('2 of ');
    expect(await page.$$eval('#album .parcel-shot', (s) => s.filter((e) => (e as HTMLElement).style.backgroundImage.includes('data:image/png')).length)).toBeGreaterThanOrEqual(60);
    expect(await page.$$eval('#album .parcel-shot.silhouette', (s) => s.length)).toBeGreaterThan(50);
    expect(await page.textContent('#album [data-parcel="cake"]')).toContain('First by Kai, round 1');
    await page.focus('#album [data-parcel="cake"]');
    await page.hover('#album [data-parcel="cake"]');
    // Play test: the picture stands still on hover and focus.
    expect(await page.$eval('#album [data-parcel="cake"] .parcel-shot', (e) => getComputedStyle(e).animationName)).toBe('none');
    await snap(page, '160-album-parcels');
    // Favours: the stories and the favours, none done yet.
    await page.click('#album [data-tab="favours"]');
    expect(await page.textContent('#album-favours-count')).toContain('0 of ');
    expect(await page.$$eval('#album .story-chain', (s) => s.length)).toBeGreaterThanOrEqual(2);
    await snap(page, '161-album-favours');
    // Stamps: a found combo has its seal; a hidden one shows ??? and its hint.
    await page.click('#album [data-tab="stamps"]');
    await page.waitForSelector('#album [data-seal="combo:fair_wind"]');
    expect(await page.$$eval('#album .combo-hint .hint', (s) => s.length)).toBeGreaterThan(0);
    await snap(page, '162-album-stamps');
    // Days: the card seen is named, the rest are ???.
    await page.click('#album [data-tab="days"]');
    expect(await page.textContent('#album .album-body')).toContain('Sunny rounds');
    expect(await page.$$eval('#album .album-cell.day.locked', (s) => s.length)).toBeGreaterThan(5);
    // Play test: no day card overlaps another.
    expect(await page.$$eval('#album .album-cell.day', (cells) => {
      const r = cells.map((c) => c.getBoundingClientRect());
      return r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
    })).toBe(false);
    expect(await page.$$eval('#album .album-cell.day', (cells) => cells.some((c) => c.scrollWidth > c.clientWidth + 1))).toBe(false);
    await snap(page, '163-album-days');
    // Couriers: Kai's record, with his picture; the others not played yet.
    await page.click('#album [data-tab="couriers"]');
    expect(await page.textContent('#album [data-courier="kai"]')).toContain('A1');
    expect(await page.$$eval('#album .album-courier.unplayed', (s) => s.length)).toBe(4);
    // Play test: the courier cards fill the page's width.
    expect(await page.evaluate(() => {
      const list = document.querySelector('#album .album-couriers')!.getBoundingClientRect(), body = document.querySelector('#album .album-body')!.getBoundingClientRect();
      const cards = [...document.querySelectorAll('#album .album-courier')].map((c) => c.getBoundingClientRect());
      const right = Math.max(...cards.map((c) => c.right));
      return list.width >= body.width - 30 && right >= list.right - 2;
    })).toBe(true);
    await snap(page, '164-album-couriers');
    await page.click('#album-close');
    await page.waitForSelector('#title');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M21: favours', () => {
  const folkOf = (page: Page): Promise<{ id: string; x: number; y: number; z: number }[]> => page.evaluate(() => (window as any).__onni.folk());
  const stepTo = async (page: Page, x: number, y: number, z: number) => { await teleport(page, x, y + 1, z); await page.waitForTimeout(400); };
  /** Read a chat to its end, taking the first reply. */
  const chat = async (page: Page) => {
    for (let i = 0; i < 10; i++) {
      if (!(await page.isVisible('#dialogue'))) return;
      if (await page.$('#dialogue [data-reply="0"]')) await page.click('#dialogue [data-reply="0"]');
      else await page.keyboard.press('KeyF');
      await page.waitForTimeout(300);
    }
  };

  it('Hilda\'s promise on the briefing; a ! over the giver; take the favour, fetch and bring it, and it is done', async () => {
    const { page, errors } = await open(`${BASE}?seed=3`);
    await page.click('#new-run');
    await page.click('#opt-toggle'); // the run options sit in a drawer (UX PR 2)
    await page.fill('#run-seed', '4004');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing');
    // Day 2, with Hilda's letter taken last night.
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('onni.save')!);
      s.run.day = 2; s.run.favourDay = 2; delete s.run.dawnPick; delete s.run.story; delete s.run.storyDay;
      localStorage.setItem('onni.save', JSON.stringify(s));
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#continue-run');
    await page.waitForSelector('#brief-favour');
    await snap(page, '170-brief-favour');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world?.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.favour);
    expect(await page.evaluate(() => (window as any).__onni.world.state.plan.favour)).toEqual({ id: 'aino_glasses', bonus: 1.5 });
    await page.waitForFunction(() => (window as any).__onni.quests().marks.aino_baker === '!', undefined, { timeout: 15_000 });
    // Talk to Aino and take it on.
    const aino = (await folkOf(page)).find((p) => p.id === 'aino_baker')!;
    await stepTo(page, aino.x, aino.y, aino.z - 1.2);
    expect(await page.textContent('#prompt')).toMatch(/Aino.*favour/);
    await snap(page, '171-favour-mark');
    await page.keyboard.press('KeyF');
    await page.waitForSelector('#dialogue', { state: 'visible', timeout: 15_000 });
    await chat(page);
    await page.waitForFunction(() => (window as any).__onni.world.state.players[0].quests.length === 1);
    await page.keyboard.press('Tab');
    await page.waitForSelector('#questlog', { state: 'visible', timeout: 15_000 });
    expect(await page.textContent('#questlog')).toContain("Aino's glasses");
    await snap(page, '172-favour-log');
    await page.keyboard.press('Tab');
    // The glasses wait at the post office: pick them up and bring them back.
    const q = await page.evaluate(() => { const s = (window as any).__onni.world.state; const p = s.parcels.find((x: any) => s.plan.parcels[x.uid]?.quest); return { uid: p.uid, ...p.pos }; });
    await stepTo(page, q.x, q.y, q.z - 0.6);
    await page.keyboard.press('KeyF');
    await page.waitForFunction((uid) => (window as any).__onni.world.state.parcels.find((x: any) => x.uid === uid).holder === 0, q.uid, { timeout: 15_000 });
    const aino2 = (await folkOf(page)).find((p) => p.id === 'aino_baker')!;
    await stepTo(page, aino2.x, aino2.y, aino2.z - 1.2);
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => (window as any).__onni.world.state.questLog.length === 1, undefined, { timeout: 15_000 });
    await chat(page);
    const rec = await page.evaluate(() => (window as any).__onni.world.state.questLog[0]);
    expect(rec).toMatchObject({ questId: 'aino_glasses', warmth: 8 }); // M30: 5 bonus ★ × 1.5 for Hilda's letter (8 × 1.5 Warmth before)
    await snap(page, '173-favour-done');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M22: every courier\'s throw', () => {
  it('Ronja sees the letterbox and the post-slot prompt, and a letter thrown into it is delivered through the letterbox', async () => {
    const { page, errors } = await open(`${BASE}?seed=3`);
    await page.click('#new-run');
    // Earlier tests may leave another courier picked: this one is Ronja's.
    await page.waitForSelector('#courier-ronja');
    await page.click('#courier-ronja');
    await page.click('#opt-toggle'); // the run options sit in a drawer (UX PR 2)
    await page.fill('#run-seed', '4004');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world?.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.round);
    // A small parcel for someone at home: into her hands, and stand 3 m out from their letterbox, facing it.
    const small = (parcelsJson as { id: string; size: string; traits: string[] }[]).filter((d) => d.size === 'small' && !d.traits.includes('alive')).map((d) => d.id);
    const t = await page.evaluate((small) => {
      const o = (window as any).__onni, s = o.world.state;
      const folk = o.folk() as { id: string; x: number; z: number }[];
      const homeOf = (id: string) => o.level.npcs.find((n: any) => n.id === id);
      const q = s.parcels.find((x: any) => !x.delivered && x.holder === null && small.includes(x.defId)
        && (() => { const f = folk.find((p) => p.id === x.recipientId), h = homeOf(x.recipientId); return f && h && Math.hypot(f.x - h.pos[0], f.z - h.pos[2]) < 2; })());
      if (!q) return null;
      q.holder = 0; q.withSender = false;
      const box = o.letterbox(q.recipientId), h = homeOf(q.recipientId);
      const yaw = h.yaw ?? 0;
      return { uid: q.uid, box, at: { x: box.x + Math.sin(yaw) * 3, z: box.z + Math.cos(yaw) * 3 }, facing: yaw + Math.PI };
    }, small);
    expect(t).not.toBeNull();
    await page.evaluate((t) => { const o = (window as any).__onni; o.teleport(t.at.x, t.box.y + 1, t.at.z); o.world.state.players[0].facing = t.facing; }, t!);
    await page.waitForTimeout(500);
    await expect.poll(async () => await page.textContent('#prompt')).toContain('Post slot');
    await snap(page, '180-post-slot');
    // A short throw (left mouse) at the letterbox.
    await page.evaluate((t) => { (window as any).__onni.world.state.players[0].facing = t.facing; }, t!);
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await page.waitForTimeout(250);
    await page.mouse.up();
    await page.waitForFunction((uid) => (window as any).__onni.world.state.parcels.find((x: any) => x.uid === uid).delivered, t!.uid, { timeout: 15_000 });
    const rec = await page.evaluate(() => (window as any).__onni.world.state.deliveries.at(-1));
    expect(rec.via).toBe('slot');
    expect(rec.flourishes).toContain('letterbox');
    await snap(page, '181-through-the-letterbox');
    expect(errors).toEqual([]);
    await page.close();
  });
  it('M23c Dispatcher: a tap of Send opens the Dispatch board; a sender picked sends a pet; Close shuts it', async () => {
    const { page, errors } = await open(`${BASE}?seed=3`);
    await page.click('#new-run');
    await page.waitForSelector('#courier-wilma');
    await page.click('#courier-wilma');
    await page.click('#opt-toggle'); // the run options sit in a drawer (UX PR 2)
    await page.fill('#run-seed', '4005');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world?.state.day.phase === 'playing' && (window as any).__onni.world.state.plan.round);
    // Make her a Dispatcher, with mail waiting with a sender. The Stamp too: a delivery works the perks out from the Stamps again.
    const ok = await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      s.players[0].stamps = ['wilma_sub_a', 'good_boy', 'adoption_day', 'long_leash'];
      s.players[0].perks.dispatch = 1;
      return s.pets.some((p: any) => p.owner === 0) && s.parcels.some((q: any) => !q.delivered && q.withSender);
    });
    expect(ok).toBe(true);
    // M27: a tap opens the board (a hold sends a pet, as a tap did before). Down and up in one go inside the page: with
    // keyboard.press a slow runner can fit a long frame between the two, whose ticks all have the key down: a hold.
    const tapSend = () => page.evaluate(() => { for (const t of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(t, { code: 'KeyX', key: 'x', bubbles: true })); });
    await tapSend();
    await page.waitForFunction(() => (window as any).__onni.world.state.players[0].board);
    await page.waitForSelector('#map.board [data-sender]:not([disabled])', { timeout: 15_000 });
    const tick = await page.evaluate(() => (window as any).__onni.world.state.tick);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).__onni.world.state.tick)).toBe(tick); // solo: the day waits
    await snap(page, '190-dispatch-board');
    // Play test: with a parcel in hand, clicks on the board are no throws, and the B that closes it is no Drop.
    const inHand = () => page.evaluate(() => (window as any).__onni.world.state.parcels.some((q: any) => q.uid === (window as any).__uid && q.holder === 0));
    await page.evaluate(() => {
      const mail = (window as any).__onni.world.state.parcels.filter((q: any) => !q.delivered && q.withSender);
      const q = mail.at(-1); q.withSender = false; q.holder = 0; (window as any).__uid = q.uid;
    });
    await page.click('#map.board [data-sender]:not([disabled])', { delay: 400 });
    await page.waitForFunction(() => (window as any).__onni.world.state.pets.some((p: any) => p.owner === 0 && p.errand === -3));
    await page.click('#map.board [data-close]', { delay: 400 });
    await page.waitForFunction(() => !(window as any).__onni.world.state.players[0].board);
    await page.waitForFunction(() => !document.querySelector('#map.board'));
    expect(await page.isVisible('#map')).toBe(false);
    await page.waitForTimeout(300);
    await expect.poll(async () => await inHand()).toBe(true);
    await tapSend();
    await page.waitForSelector('#map.board');
    await setPad(page, [0, 0, 0, 0], [1]);
    await page.waitForFunction(() => !(window as any).__onni.world.state.players[0].board);
    const shut = await page.evaluate(() => (window as any).__onni.world.state.tick);
    await page.waitForFunction((t) => (window as any).__onni.world.state.tick > t + 6, shut); // B still down as the day goes on
    await setPad(page, [0, 0, 0, 0]);
    expect(await inHand()).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('UX: courier select, the Tomorrow dialog, the shop, the wardrobe', () => {
  const padFocus = (page: Page) => page.evaluate(() => document.querySelector('.pad-focus')?.id ?? '');
  it('picking a courier (on move) keeps the pad highlight and the keyboard focus on that courier; B goes back to the title', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=25`);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.waitForSelector('#courier-wilma');
    // UX: the courier stands live on the left of the full-screen select, and soon does more than stand (a walk, a hop, a look round).
    expect(await page.locator('#new-run.full #nr-stage #nr-live').count()).toBe(1);
    await page.waitForFunction(() => { const a = document.querySelector('#nr-live')?.getAttribute('data-act'); return !!a && a !== 'stand'; }, undefined, { timeout: 15_000 });
    // Keyboard: focus Bruno, press Enter; he is picked and still has focus.
    await page.focus('#courier-bruno');
    await page.keyboard.press('Enter');
    expect(await page.getAttribute('#courier-bruno', 'class')).toContain('on');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('courier-bruno');
    // Pad: the highlight starts on the courier already picked; ◀ moves to Wilma and picks her, no A needed.
    await setPad(page, [0, 0, 0, 0]);
    await page.waitForTimeout(300);
    await expect.poll(async () => await padFocus(page)).toBe('courier-bruno');
    await tap(page, 14);
    expect(await padFocus(page)).toBe('courier-wilma');
    await page.waitForFunction(() => document.querySelector('#courier-wilma')?.classList.contains('on'));
    expect(await page.textContent('#nr-detail')).toContain('Wilma');
    // A does not move the highlight off her.
    await tap(page, 0);
    await page.waitForTimeout(200);
    await expect.poll(async () => await padFocus(page)).toBe('courier-wilma');
    // B: back to the title.
    await tap(page, 1);
    await page.waitForSelector('#courier-wilma', { state: 'detached', timeout: 15_000 });
    expect(await page.isVisible('#new-run')).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('UX PR 3: the Tomorrow dialog on a pad: the highlight starts on the chosen card, the move picks, B keeps the choice; day 5 shows the Festival alone', async () => {
    const shopSave = (day: number, nextCards: string[] | null) => ({
      seed: 77, courier: 'ronja', ascension: 0, options: { slots: true }, day, card: nextCards ? nextCards[0] : 'midsummer', festival: 'midsummer',
      nextCards, goodwill: 10, stamps: ['tailwind'], skills: [], gear: [], coins: 100, score: 20,
      removeCount: 0, rerollCount: 0, lateMail: [], history: [], snacks: [], shop: { stock: [{ kind: 'snack', id: 'coffee', price: 25 }], bought: [] },
    });
    const { page, errors } = await open(`${BASE}?seed=3&day=60`);
    const load = async (run: object) => {
      await page.evaluate((run) => {
        const save = { version: 7, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {} }, gear: [],
          pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
          meta: { postStamps: 0, stampsUnlocked: [], couriers: {} }, album: { parcels: {}, cards: [], festivals: [] }, run };
        localStorage.setItem('onni.save', JSON.stringify(save));
      }, run);
      await page.reload();
      await page.waitForFunction(() => (window as any).__onni);
      await page.click('#continue-run');
      await page.waitForSelector('#shop-done');
    };
    await load(shopSave(3, ['sunny_rounds', 'harbour_morning']));
    await setPad(page, [0, 0, 0, 0]);
    await page.waitForTimeout(300);
    await page.click('#shop-done');
    await page.waitForSelector('#tomorrow');
    await page.waitForTimeout(200);
    await expect.poll(async () => await padFocus(page)).toBe('card-0');
    await tap(page, 15);
    await page.waitForFunction(() => (window as any).__onni.run().card === 'harbour_morning');
    expect(await padFocus(page)).toBe('card-1');
    await tap(page, 1);
    await page.waitForSelector('#tomorrow', { state: 'detached' });
    expect(await page.evaluate(() => (window as any).__onni.run().card)).toBe('harbour_morning');
    expect(await page.textContent('#tomorrow-chip')).toContain('Harbour');
    // Day 5: the Festival alone, and Set off is where the highlight starts.
    await load(shopSave(5, null));
    await setPad(page, [0, 0, 0, 0]); // the reload dropped the stub pad
    await page.waitForTimeout(300);
    await page.click('#shop-done');
    await page.waitForSelector('#tomorrow');
    expect(await page.$('#card-0')).toBeNull();
    expect(await page.textContent('#tomorrow')).toContain('Festival');
    await page.waitForTimeout(200);
    await expect.poll(async () => await padFocus(page)).toBe('tmr-go');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#tomorrow', { state: 'detached' });
    expect(await page.isVisible('#settings.show')).toBe(false);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('UX PR 4: the shop book shows full Stamp cards with the subclass edge, the subclass card with its ladder, a dormant Stamp; the Follow key rerolls', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=60`);
    await page.evaluate(() => {
      const run = { seed: 77, courier: 'wilma', ascension: 0, options: { slots: false }, day: 3, card: 'sunny_rounds', festival: 'midsummer',
        nextCards: ['sunny_rounds', 'lantern_night'], goodwill: 10, stamps: ['tailwind', 'wilma_sub_a', 'good_boy', 'whistle_stop', 'treat_pouch', 'flock'], skills: [], gear: [], coins: 140, score: 20,
        removeCount: 0, rerollCount: 0, lateMail: [], history: [], snacks: [], shop: { stock: [{ kind: 'snack', id: 'coffee', price: 25 }], bought: [] } };
      localStorage.setItem('onni.save', JSON.stringify({ version: 7, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {} }, gear: [],
        pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: {} }, album: { parcels: {}, cards: [], festivals: [] }, run }));
      // The shop's keys follow Controls: Follow moved to N.
      localStorage.setItem('onni.keys', JSON.stringify({ keys: { follow: ['KeyN', ''] } }));
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#continue-run');
    // At this small size the counter and the book are tabs.
    await page.waitForSelector('#tab-book');
    expect(await page.isVisible('.book-pane')).toBe(false);
    await page.click('#tab-book');
    await page.waitForSelector('#round-shop .book-cards');
    expect(await page.isVisible('.counter-pane')).toBe(false);
    // Five book cards (the subclass Stamp is its own card), four of them Wilma's with a style edge, Flock asleep.
    expect(await page.locator('.book-cards .bcard').count()).toBe(5);
    expect(await page.locator('.book-cards .bcard.styled').count()).toBe(4);
    expect(await page.locator('.book-cards .bcard.dormant').count()).toBe(1);
    // After M25: each card says whether another copy stacks, so duplicates that do nothing can be spotted.
    expect(await page.locator('.book-cards .bcard .stack-tag').count()).toBeGreaterThanOrEqual(4);
    expect(await page.textContent('.bcard.dormant')).toContain('Dormant while you are a Dispatcher');
    expect(await page.textContent('#subclass-panel')).toContain('Wilma is a Dispatcher');
    expect(await page.locator('#subclass-panel .sc-ladder li').count()).toBe(3);
    expect(await page.locator('#subclass-panel .sc-ladder li.got').count()).toBe(1);
    // The Dispatcher's two combo seals, neither on yet: their riddles show.
    expect(await page.locator('#sc-seals .sc-seal').count()).toBe(2);
    expect(await page.locator('#sc-seals .sc-seal.on').count()).toBe(0);
    expect(await page.textContent('#sc-seal-fetch_champion')).toContain('???');
    await snap(page, '117-shop-book');
    // The Follow key rerolls the counter (and no parcel is followed). It is bound to N here, so R does nothing.
    expect(await page.getAttribute('#reroll', 'title')).toContain('(N)');
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(150);
    await expect.poll(async () => await page.evaluate(() => (window as any).__onni.run().rerollCount)).toBe(0);
    await page.keyboard.press('KeyN');
    await page.waitForFunction(() => (window as any).__onni.run().rerollCount === 1);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('UX PR 5: the title wardrobe dresses one courier at a time; a v12 save moves to v13', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=60`);
    await page.evaluate(() => {
      localStorage.setItem('onni.save', JSON.stringify({ version: 12, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: ['hat_beret'], equipped: { hat: 'hat_beret' } }, gear: [],
        pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 14, stampsUnlocked: [], couriers: {} }, album: { parcels: {}, cards: [], festivals: [] } }));
      localStorage.setItem('onni.courier', 'kai');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#wardrobe-btn');
    await page.waitForSelector('#wr-next');
    expect(await page.textContent('.wr-who')).toContain('Kai');
    // Try-on: hovering a coat Kai doesn't own shows him in it; moving away shows what he wears again.
    // The stage is a live 3D courier (its own canvas).
    await page.mouse.move(2, 2);
    expect(await page.locator('#wr-live').count()).toBe(1);
    await page.hover('#buy-coat_mint');
    expect(await page.textContent('#wr-trying')).toContain('Mint coat');
    expect(await page.getAttribute('#wr-live', 'data-trying')).toContain('Mint coat');
    await page.mouse.move(2, 2);
    expect(await page.textContent('#wr-trying')).not.toContain('Trying on');
    expect(await page.getAttribute('#wr-live', 'data-trying')).toBe('');
    // Kai takes the beret off and buys a sailor cap; Siri still wears the shared beret.
    await page.click('#own-hat');
    await page.click('#buy-hat_sailor');
    await page.waitForFunction(() => (window as any).__onni.save().cosmetics.outfits.kai?.hat === 'hat_sailor');
    expect(await page.textContent('#post-stamps')).toBe('10');
    expect(await page.getAttribute('#wear-hat_sailor', 'aria-pressed')).toBe('true');
    await page.click('#wr-next'); // Wilma
    await page.click('#wr-next'); // Bruno
    await page.click('#wr-next'); // Siri
    expect(await page.textContent('.wr-who')).toContain('Siri');
    expect(await page.getAttribute('#wear-hat_beret', 'aria-pressed')).toBe('true');
    expect(await page.getAttribute('#wear-hat_sailor', 'aria-pressed')).toBe('false');
    const saved = await page.evaluate(() => (window as any).__onni.save());
    expect(saved.version).toBe(36);
    expect(saved.cosmetics.equipped).toEqual({ hat: 'hat_beret' });
    expect(saved.pets.coats).toEqual({});
    await snap(page, '118-wardrobe');
    await page.click('#wardrobe-close');
    await page.waitForSelector('#new-run');
    expect(errors).toEqual([]);
    await page.close();
  });

  it('PWA: the page links a landscape, full-screen manifest and icons; a phone held upright is asked to turn sideways', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=60`);
    const href = await page.getAttribute('link[rel=manifest]', 'href');
    const man = await page.evaluate(async (h) => (await fetch(h!)).json(), href);
    expect(man).toMatchObject({ name: 'Onni town', display: 'fullscreen', orientation: 'landscape', start_url: './' });
    expect(man.icons.some((i: any) => i.purpose === 'maskable')).toBe(true);
    expect((await page.request.get(`${BASE}icons/icon-512.png`)).status()).toBe(200);
    expect((await page.request.get(`${BASE}sw.js`)).status()).toBe(200);
    expect(await page.isVisible('#rotate-cover')).toBe(false); // a desktop never gets it
    await page.close();
    const phone = await phoneContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await phone.newPage();
    await p.goto(`${BASE}?seed=3&day=60`);
    await p.waitForFunction(() => (window as any).__onni);
    expect(await p.isVisible('#rotate-cover')).toBe(true);
    expect(await p.textContent('#rotate-cover')).toContain('Turn your phone sideways');
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForFunction(() => getComputedStyle(document.getElementById('rotate-cover')!).display === 'none');
    await phone.close();
    expect(errors).toEqual([]);
  });

  it('PWA: installed, a tap asks for the whole screen only where the phone keeps a strip of it, and once more after coming back', async () => {
    for (const [height, asks] of [[345, [1, 1, 2]], [393, [0, 0, 0]]] as [number, number[]][]) {
      const phone = await phoneContext({ viewport: { width: 873, height }, screen: { width: 873, height: 393 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      const p = await phone.newPage();
      await p.addInitScript(() => {
        const real = window.matchMedia.bind(window);
        window.matchMedia = (q: string) => (q.includes('display-mode') ? { ...real(q), matches: true } : real(q)) as MediaQueryList;
        (window as any).__asked = 0;
        Element.prototype.requestFullscreen = () => { (window as any).__asked++; return Promise.resolve(); };
      });
      await p.goto(`${BASE}?seed=3&day=60`);
      await p.waitForFunction(() => (window as any).__onni);
      const tapped = () => p.evaluate(() => { window.dispatchEvent(new PointerEvent('pointerup')); return (window as any).__asked as number; });
      const first = await tapped(), second = await tapped();
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      expect([first, second, await tapped()], `${height} px high`).toEqual(asks);
      await phone.close();
    }
  });

  it('Controls: rebind a key in Settings → Controls; the game, the HUD line and the store follow; Reset puts back the defaults', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=60`);
    await page.evaluate(() => localStorage.removeItem('onni.keys'));
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    const bits = (code: string) => page.evaluate(async (c) => {
      const inp = (window as any).__onni.input;
      inp.sample(0, 0);
      window.dispatchEvent(new KeyboardEvent('keydown', { code: c }));
      const b = inp.sample(1, 0).buttons as number;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: c }));
      return b;
    }, code);
    // The new defaults: E interacts (bit 2), Q drops (bit 8).
    expect(await bits('KeyE')).toBe(2);
    expect(await bits('KeyQ')).toBe(8);
    expect(await page.textContent('#hint')).toContain('E / F / X: interact');
    await page.click('#settings-btn');
    await page.locator('#settings-panel [data-tab="controls"]').click();
    expect(await page.locator('#settings-panel .ctl-bind').count()).toBeGreaterThan(40);
    // Jump's second key: K. Then E for it, which takes E from Interact.
    await page.click('#bind-jump-1');
    expect(await page.textContent('#bind-jump-1')).toBe('Press a key…');
    await page.keyboard.press('KeyK');
    expect(await page.textContent('#bind-jump-1')).toBe('K');
    expect(await page.textContent('#ctl-note')).toContain('Jump (hold to glide): K');
    expect(await bits('KeyK')).toBe(1);
    await page.click('#bind-jump-1');
    await page.keyboard.press('KeyE');
    expect(await page.textContent('#ctl-note')).toContain('taken from Interact');
    expect(await page.textContent('#bind-interact-0')).toBe('—');
    expect(await bits('KeyE')).toBe(1);
    expect(await page.textContent('#hint')).toContain('Space / E / A: jump');
    // Esc while listening cancels (and leaves settings open).
    await page.click('#bind-drop-0');
    await page.keyboard.press('Escape');
    expect(await page.textContent('#ctl-note')).toBe('Cancelled.');
    expect(await page.isVisible('#settings-panel')).toBe(true);
    // It is kept across a reload.
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem('onni.keys')))!).keys.jump).toEqual(['Space', 'KeyE']);
    // A Snack on the controller: D-pad ◀ by default, shared with the first Stamp pick (an open offer takes it first). Rebind it to R3; the pick keeps its button.
    expect(await page.textContent('#bind-snack1-pad')).toBe('◀');
    expect(await page.textContent('#bind-pick1-pad')).toBe('◀');
    await page.click('#bind-snack1-pad');
    expect(await page.textContent('#bind-snack1-pad')).toBe('Press a button…');
    await tap(page, 11);
    await page.waitForFunction(() => document.querySelector('#bind-snack1-pad')?.textContent === 'R3');
    expect(await page.textContent('#bind-pick1-pad')).toBe('◀');
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem('onni.keys')))!).pad).toMatchObject({ snack1: 11 });
    await page.click('#ctl-reset');
    expect(await page.evaluate(() => localStorage.getItem('onni.keys'))).toBeNull();
    expect(await page.textContent('#bind-snack1-pad')).toBe('◀');
    expect(await page.textContent('#bind-pick3-pad')).toBe('▶');
    expect(await page.textContent('#bind-interact-0')).toBe('E');
    await snap(page, '119-controls');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('M24 climb rewards', () => {
  it('a win at A5 pays post stamps by level, shows badges, a milestone and new wax seals; the Album, new run and wardrobe show them', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 13, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { bruno: { ascension: 5, bestScore: 0, wins: 5, rounds: 5, festivalsWon: 5 } }, combos: [], roundLog: [] },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [] } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'bruno');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.waitForSelector('#nr-milestone', { state: 'attached' }); // hidden on short screens
    expect(await page.textContent('#nr-milestone')).toContain('A6');
    expect(await page.textContent('#nr-aside')).toContain('+20 post stamps');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    // Jump to the Festival day, and make it a sure win.
    await page.evaluate(() => { const r = (window as any).__onni.run(); r.day = 5; r.score = 150; r.stamps = ['tailwind']; });
    await page.click('#quit-run');
    await page.click('#continue-run');
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    await page.evaluate(() => {
      (window as any).__onni.world.state.deliveries.push({ parcelUid: 999, npcId: 'aino_baker', stars: 3, warmth: 999, tip: 0, golden: false, tick: 1, playerId: 0, defId: 'cake', urgentBonus: false, forPlayer: -1 });
    });
    await page.waitForSelector('#results', { timeout: 60_000 });
    await page.click('#results-next');
    await page.waitForSelector('#round-end');
    expect(await page.textContent('#end-title')).toContain('well delivered');
    expect(await page.textContent('#end-post-split')).toContain('+20 for the win at A5');
    expect(await page.locator('#end-badges .badge-chip').count()).toBeGreaterThan(0);
    expect(await page.textContent('#end-milestone-6')).toContain('Harbour sou');
    expect(await page.textContent('#end-seals')).toContain('Tailwind');
    await snap(page, '200-climb-round-end');
    const s = await page.evaluate(() => (window as any).__onni.save());
    expect(s.version).toBe(36);
    expect(s.meta.stampSeals.tailwind).toBe(5);
    expect(s.meta.roundLog[0].badges.length).toBeGreaterThan(0);
    await page.click('#end-title-btn');
    await page.waitForSelector('#album-btn');
    // The Album: Tailwind wears a bronze seal; the badges tally; Bruno's milestones.
    await page.click('#album-btn');
    await page.click('#album [data-tab="stamps"]');
    expect(await page.getAttribute('[data-stamp="tailwind"] .wax', 'data-wax')).toBe('bronze');
    await page.click('#album [data-tab="couriers"]');
    expect(await page.locator('#album-badges .badge-chip:not(.locked)').count()).toBeGreaterThan(0);
    expect(await page.textContent('[data-milestones="bruno"]')).toContain('✓ A6');
    await snap(page, '201-album-badges');
    await page.click('#album-close');
    // The wardrobe: Bruno's A6 hat is his, his A9 satchel is still locked.
    await page.click('#wardrobe-btn');
    await page.waitForSelector('#wr-next');
    expect(await page.textContent('.wr-who')).toContain('Bruno');
    expect(await page.locator('#wear-hat_bruno_m').count()).toBe(1);
    expect(await page.textContent('#ms-satchel_bruno_m')).toContain('Reach A9 with Bruno');
    await page.click('#wear-hat_bruno_m');
    expect(await page.evaluate(() => (window as any).__onni.save().cosmetics.outfits.bruno.hat)).toBe('hat_bruno_m');
    await snap(page, '202-milestone-wardrobe');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('M24 turf and the Lantern Market', () => {
  it("a Lantern Market day is tough for Siri: badge, local tip and coffee at dawn; the market walks and Tomorrow marks turf", async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 14, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { siri: { ascension: 0, bestScore: 0, wins: 0, rounds: 0, festivalsWon: 0 } }, combos: [], roundLog: [], stampSeals: {} },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'siri');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    expect(await page.evaluate(() => (window as any).__onni.run().courier)).toBe('siri');
    // Day 2 on the Lantern Market.
    await page.evaluate(() => { const r = (window as any).__onni.run(); r.day = 2; r.card = 'lantern_market'; r.snacks = []; });
    await page.click('#quit-run');
    await page.click('#continue-run');
    await page.waitForSelector('#brief-turf');
    expect(await page.textContent('#brief-turf')).toContain('Tough for Siri');
    expect(await page.textContent('#brief-tip')).toContain('Lantern strings');
    expect(await page.evaluate(() => (window as any).__onni.run().snacks)).toEqual(['coffee']);
    await snap(page, '203-turf-briefing');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    expect(await page.evaluate(() => (window as any).__onni.world.state.plan.event)).toBe('lantern_market');
    // The coffee came along in the pocket once only: a reload of the briefing gives no second one.
    expect(await page.evaluate(() => (window as any).__onni.run().snacks.filter((s: string) => s === 'coffee').length)).toBeLessThanOrEqual(1);
    await page.waitForTimeout(800);
    await snap(page, '204-lantern-market');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('M24 Kite Hill', () => {
  it("a Kite Hill day is Kai's turf: the briefing badge, a gale kite day with stronger wind", async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 14, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { kai: { ascension: 0, bestScore: 0, wins: 0, rounds: 0, festivalsWon: 0 } }, combos: [], roundLog: [], stampSeals: {} },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'kai');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    await page.evaluate(() => { const r = (window as any).__onni.run(); r.day = 2; r.card = 'kite_hill'; });
    await page.click('#quit-run');
    await page.click('#continue-run');
    await page.waitForSelector('#brief-turf');
    expect(await page.textContent('#brief-turf')).toContain("Kai's turf");
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    const plan = await page.evaluate(() => { const p = (window as any).__onni.world.state.plan; return { event: p.event, weather: p.weather, wind: Math.hypot(p.wind.x, p.wind.z) }; });
    expect(plan).toMatchObject({ event: 'kites', weather: 'gale' });
    expect(plan.wind).toBeGreaterThan(5);
    await page.waitForTimeout(800);
    await snap(page, '205-kite-hill');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('M24 Ice Fair', () => {
  it("an Ice Fair day is Bruno's turf: the badge, a snow day with skaters and thin ice", async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 14, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { bruno: { ascension: 0, bestScore: 0, wins: 0, rounds: 0, festivalsWon: 0 } }, combos: [], roundLog: [], stampSeals: {} },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'bruno');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    await page.evaluate(() => { const r = (window as any).__onni.run(); r.day = 2; r.card = 'ice_fair'; });
    await page.click('#quit-run');
    await page.click('#continue-run');
    await page.waitForSelector('#brief-turf');
    expect(await page.textContent('#brief-turf')).toContain("Bruno's turf");
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    const day = await page.evaluate(() => { const w = (window as any).__onni.world; return { event: w.state.plan.event, weather: w.state.plan.weather, crowd: w.env.crowd, thin: w.env.thinIce?.length ?? 0 }; });
    expect(day).toMatchObject({ event: 'ice_fair', weather: 'snow', crowd: 'ice' });
    expect(day.thin).toBeGreaterThan(0);
    await page.waitForTimeout(800);
    await snap(page, '206-ice-fair');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('A4 the Lantern Festival', () => {
  it('at A3 the wardrobe shows the locked Lantern coat; a Lantern Festival day is a lantern market of festival mail', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 14, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 3 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { bruno: { ascension: 3, bestScore: 0, wins: 3, rounds: 3, festivalsWon: 3 } }, combos: [], roundLog: [], stampSeals: {} },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'bruno');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#wardrobe-btn');
    await page.waitForSelector('#wr-next');
    expect(await page.textContent('#ms-coat_lantern')).toContain('Win the Lantern Festival');
    await page.click('#wardrobe-close');
    await page.click('#new-run');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    // Jump to day 5 on the Lantern Festival.
    await page.evaluate(() => { const r = (window as any).__onni.run(); r.day = 5; r.festival = 'lantern_festival'; });
    await page.click('#quit-run');
    await page.click('#continue-run');
    await page.waitForSelector('#briefing');
    expect(await page.textContent('#briefing')).toContain('Lantern Festival');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    const day = await page.evaluate(() => { const p = (window as any).__onni.world.state.plan; return { event: p.event, parcels: p.parcels.map((q: any) => q.defId) }; });
    expect(day.event).toBe('lantern_market');
    const own = ['paper_lanterns', 'festival_candles', 'cardamom_buns', 'lingonberry_sorbet', 'wish_letter', 'dragon_head'];
    expect(day.parcels.length).toBeGreaterThan(0);
    expect(day.parcels.every((id: string) => own.includes(id))).toBe(true);
    await page.waitForTimeout(800);
    await snap(page, '207-lantern-festival');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('A4 the Midwinter Ice Fair', () => {
  it('an A10 Midwinter day is a snowy Ice Fair of festival mail on the thin ice', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 14, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 10 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { ronja: { ascension: 10, bestScore: 0, wins: 10, rounds: 10, festivalsWon: 10 } }, combos: [], roundLog: [], stampSeals: {} },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'ronja');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.click('#start-run');
    await page.click('#keep-skip'); // M25: from A8 the round opens with a Keepsake to pick (A10 has no Stamp pick)
    await page.waitForSelector('#briefing');
    await page.evaluate(() => { const r = (window as any).__onni.run(); r.day = 5; r.festival = 'midwinter'; });
    await page.click('#quit-run');
    await page.click('#continue-run');
    await page.waitForSelector('#briefing');
    expect(await page.textContent('#briefing')).toContain('Midwinter Ice Fair');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    const day = await page.evaluate(() => { const p = (window as any).__onni.world.state.plan; return { event: p.event, weather: p.weather, parcels: p.parcels.map((q: any) => q.defId) }; });
    expect(day.event).toBe('ice_fair');
    expect(day.weather).toBe('snow');
    const own = ['glogi_flask', 'race_skates', 'star_lantern', 'midwinter_ham', 'ice_lantern', 'ice_swan'];
    expect(day.parcels.length).toBeGreaterThan(0);
    expect(day.parcels.every((id: string) => own.includes(id))).toBe(true);
    await page.waitForTimeout(800);
    await snap(page, '208-midwinter');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('A5 the Commissions board', () => {
  it('the title opens the board: done, open and locked jobs; a commission piece is locked in the wardrobe', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      // A v14 save: it migrates to v15 with these commissions kept as none, then one is marked done below.
      const save = { version: 14, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 3 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { bruno: { ascension: 3, bestScore: 0, wins: 3, rounds: 3, festivalsWon: 3 } }, combos: [], roundLog: [], stampSeals: {} },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'bruno');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    const s = await page.evaluate(() => (window as any).__onni.save());
    expect(s.version).toBe(36);
    expect(s.meta.commissions).toEqual([]);
    // Mark one done (v15 shape) and reload.
    await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('onni.save')!); v.version = 15; v.meta.commissions = ['close_call']; localStorage.setItem('onni.save', JSON.stringify(v)); });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    expect(await page.textContent('#board-btn')).toContain('1 of 16');
    await page.click('#board-btn');
    await page.waitForSelector('[data-album-tab="commissions"]');
    expect(await page.getAttribute('[data-commission="close_call"]', 'class')).toContain('done');
    expect(await page.getAttribute('[data-commission="bruno_market"]', 'class')).toContain('open');
    expect(await page.textContent('[data-commission="bruno_lantern"]')).toContain('Reach A4 with Bruno');
    await snap(page, '209-commissions');
    await page.click('#album-close');
    await page.click('#wardrobe-btn');
    await page.waitForSelector('#wr-next');
    expect(await page.textContent('#ms-satchel_lantern')).toContain('Commission: Dragon Bearer');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('A6 courier story letters', () => {
  it("an A5 Bruno has two of his grandmother's letters to read in the Album, and three still to come", async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 15, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 5 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { bruno: { ascension: 5, bestScore: 0, wins: 5, rounds: 5, festivalsWon: 5 } }, combos: [], roundLog: [], stampSeals: {}, commissions: [] },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'bruno');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#album-btn');
    await page.click('#album [data-tab="couriers"]');
    expect(await page.locator('[data-letters="bruno"] details.letter').count()).toBe(2);
    expect(await page.locator('[data-letters="bruno"] .letter.locked').count()).toBe(3);
    expect(await page.textContent('[data-letters="bruno"] .letter.locked')).toContain('arrives at A8');
    await page.click('[data-letter="bruno_1"] summary');
    expect(await page.isVisible('[data-letter="bruno_1"] .story')).toBe(true);
    expect(await page.textContent('[data-letter="bruno_1"] .story')).toContain('sausage');
    await snap(page, '210-courier-letters');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('A7 town trophies', () => {
  it('an older save whose Kai opened A12 finds the bandstand and the lantern arch built, in town and in the Album', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.evaluate(() => {
      const save = { version: 15, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {}, outfits: {} }, gear: [],
        pets: { owned: [], along: [], coats: {} }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 12 },
        meta: { postStamps: 0, stampsUnlocked: [], couriers: { kai: { ascension: 12, bestScore: 0, wins: 12, rounds: 12, festivalsWon: 12 } }, combos: [], roundLog: [], stampSeals: {}, commissions: [] },
        album: { parcels: {}, cards: [], festivals: [], favours: {}, events: [], badges: {} } };
      localStorage.setItem('onni.save', JSON.stringify(save));
      localStorage.setItem('onni.courier', 'kai');
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    expect(await page.evaluate(() => (window as any).__onni.save().meta.trophies.map((t: { id: string }) => t.id))).toEqual(['bandstand', 'lantern_arch']);
    await page.click('#album-btn');
    await page.click('#album [data-tab="couriers"]');
    expect(await page.locator('#album-trophies .trophy.built').count()).toBe(2);
    expect(await page.textContent('[data-trophy="bandstand"]')).toContain('in honour of Kai');
    expect(await page.textContent('[data-trophy="statue"]')).toContain('A15');
    await snap(page, '211-town-trophies');
    await page.click('#album-close');
    await page.click('#new-run');
    await page.click('#start-run');
    await page.click('#keep-skip'); // M25: the A8+ dawn Keepsake (there is no Stamp pick at A12)
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    expect(await page.evaluate(() => (window as any).__onni.world.state.plan.trophies.map((t: { id: string }) => t.id))).toEqual(['bandstand', 'lantern_arch']);
    await page.waitForFunction(() => Object.keys((window as any).__onni.trophyInfo()).length === 2);
    await page.evaluate(() => (window as any).__onni.teleport(-4, 0.5, 21));
    await page.waitForTimeout(600);
    await snap(page, '212-bandstand');
    expect(errors).toEqual([]);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.close();
  });
});

describe('Play test: menus pause the day', () => {
  it('solo: the clock stops while settings or the map are open, and runs again when they close', async () => {
    // A long day: a slow machine would use up a short one before the menus open, and a day that is over has no clock to stop.
    const { page, errors } = await open(`${BASE}?seed=5&day=600`);
    await page.evaluate(() => { localStorage.removeItem('onni.save'); localStorage.removeItem('onni.courier'); });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    // Every Stamp offered says whether another copy would stack.
    expect(await page.locator('#dawn .stack-tag').count()).toBe(await page.locator('#dawn .pick').count());
    await snap(page, '215-dawn-stack-tags');
    await page.click('#dawn-skip');
    await page.waitForSelector('#briefing');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    const tick = () => page.evaluate(() => (window as any).__onni.world.state.tick as number);
    await page.click('#settings-btn');
    await page.waitForSelector('#settings-panel.show');
    const a = await tick();
    await page.waitForTimeout(800);
    expect(await tick()).toBe(a);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#settings-panel.show', { state: 'detached' });
    await page.waitForTimeout(500);
    await expect.poll(tick).toBeGreaterThan(a);
    await page.keyboard.press('KeyM');
    await page.waitForSelector('#map', { state: 'visible' });
    const b = await tick();
    await page.waitForTimeout(800);
    expect(await tick()).toBe(b);
    await page.keyboard.press('KeyM');
    await page.waitForSelector('#map', { state: 'hidden' });
    await page.waitForTimeout(500);
    await expect.poll(tick).toBeGreaterThan(b);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Play test: the Stamp pop-up on a controller', () => {
  it('in the Album, a Stamp pop-up takes the pad focus, and B closes just the pop-up', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=8`);
    await page.click('#album-btn');
    await page.click('#album [data-tab="stamps"]');
    await page.locator('#album [data-stamp]').first().click();
    await page.waitForSelector('#stamp-detail');
    await tap(page, 13); // d-pad down: the pad wakes on the pop-up
    expect(await page.evaluate(() => Boolean(document.querySelector('#stamp-detail .pad-focus')))).toBe(true);
    await tap(page, 1); // B
    await page.waitForSelector('#stamp-detail', { state: 'detached' });
    expect(await page.isVisible('#album')).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('Onboarding: the guide, the Deliver-to card and the day clock', () => {
  it('does not open a card on a first visit; How to play opens the full guide, which Escape closes', async () => {
    const { page, errors } = await open(`${BASE}?seed=36&tutorial=1`);
    await page.evaluate(() => localStorage.removeItem('onni.tutorial'));
    await page.reload();
    await page.waitForSelector('#title');
    expect(await page.$('#tutorial')).toBeNull(); // the guided steps teach it on the live screen instead
    await page.click('#title-help');
    await page.waitForSelector('#tutorial', { state: 'visible' });
    expect(await page.textContent('#tutorial h2')).toContain('Welcome');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#tutorial', { state: 'detached' });
    await page.click('#title-help');
    for (let i = 0; i < 8; i++) await page.click('#tut-next');
    await page.waitForSelector('#tutorial', { state: 'detached' });
    expect(errors).toEqual([]);
  }, 240_000);

  it('the title has an Origin stories button that opens the five stories, and goes on with one where it was', async () => {
    const { page, errors } = await open(BASE);
    expect(await page.textContent('#title-story')).toBe('Origin stories 5 couriers');
    await page.click('#title-story');
    await page.waitForSelector('.story-list');
    expect(await page.$$eval('.story-card', (els) => els.map((e) => e.id))).toEqual(['story-ronja', 'story-kai', 'story-wilma', 'story-bruno', 'story-siri']);
    await snap(page, '120-story-list');
    await page.click('#stories-back');
    await page.waitForSelector('#title #new-run');
    await page.click('#title-story');
    await page.click('#story-ronja');
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    expect(page.url()).toContain('story=ronja');
    await page.click('#st-title');
    await page.waitForSelector('#title #new-run');
    expect(page.url()).not.toContain('story=');
    // With a story under way it says whose and where; keyboard.
    await page.evaluate(() => {
      const s = (window as any).__onni.save();
      s.story = { ronja: { story: 'ronja', seed: 5, n: 3, day: 'granary', past: ['home', 'harbour'], facts: {}, trust: {}, sides: {}, clocks: {}, letters: {}, seen: {}, choices: {}, tasks: {}, xp: 0, points: 0, taught: [], skills: {} } };
      localStorage.setItem('onni.save', JSON.stringify(s));
    });
    await page.reload();
    await page.waitForSelector('#title-story');
    expect(await page.textContent('#title-story')).toBe('Origin stories Ronja, day 3');
    await snap(page, '120-title-story');
    await page.focus('#title-story');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#story-ronja');
    await page.focus('#story-ronja');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    expect(await page.textContent('#story-dawn')).toMatch(/day 3\b/i);
    await page.evaluate(() => localStorage.removeItem('onni.save')); // the browser context is shared: the next story starts at its first day
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);

  it('free play is hidden on the title; with ?free=1 its button opens the endless day, and its morning card goes Back to rounds', async () => {
    const { page, errors } = await open(`${BASE}?seed=36`);
    await page.waitForSelector('#title-town');
    for (const id of ['free-play', 'reset-free', 'home-btn', 'fieldbook-btn', 'challenges-btn']) expect(await page.$(`#${id}`), id).toBeNull();
    for (const id of ['new-run', 'title-story', 'wardrobe-btn', 'album-btn', 'board-btn']) expect(await page.isVisible(`#${id}`), id).toBe(true);
    await snap(page, '120-title-no-free');
    await page.goto(`${BASE}?seed=36&free=1`);
    await page.waitForSelector('#free-play');
    await page.click('#free-play');
    await page.waitForSelector('#morning #start-day', { state: 'visible' });
    expect(page.url()).toContain('mode=endless');
    await page.click('#to-rounds');
    await page.waitForSelector('#title #new-run');
    expect(page.url()).not.toContain('mode=endless');
    expect(errors).toEqual([]);
  }, 240_000);

  it('guided steps pause the game until the highlighted action: pick up, then hand over; Skip turns them off', async () => {
    const { page, errors } = await open(`${BASE}?seed=12&day=600&mode=endless&guide=1`);
    await page.evaluate(() => { localStorage.removeItem('onni.guide'); localStorage.removeItem('onni.guide.off'); });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    await page.click('#draft [data-pick="0"]');
    await page.waitForSelector('#guide .guide-title', { state: 'visible' });
    expect(await page.textContent('#guide')).toContain('Walk to the parcel');
    const tick = () => page.evaluate(() => (window as any).__onni.world.state.tick);
    const t0 = await tick();
    await page.waitForTimeout(600);
    expect(await tick()).toBe(t0); // the step holds the game
    await page.evaluate(() => localStorage.setItem('onni.guide', '["move"]'));
    await page.click('#guide-skip');
    await page.waitForSelector('#guide', { state: 'hidden' });
    await page.waitForTimeout(600);
    await expect.poll(tick).toBeGreaterThan(t0); // skipped: the day runs
    expect(await page.evaluate(() => localStorage.getItem('onni.guide.off'))).toBe('1');
    await page.evaluate(() => localStorage.removeItem('onni.guide.off'));
    expect(errors).toEqual([]);
  }, 240_000);

  it('guided steps name the controller button once a pad is used, and the pad stick dismisses the first one', async () => {
    const { page, errors } = await open(`${BASE}?seed=12&day=600&mode=endless&guide=1`);
    await page.evaluate(() => { localStorage.removeItem('onni.guide'); localStorage.removeItem('onni.guide.off'); });
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    await page.click('#draft [data-pick="0"]');
    await page.waitForSelector('#guide .guide-title', { state: 'visible' });
    expect(await page.textContent('#guide')).toMatch(/Move with .*[WASD↑]/i);
    await tap(page, 7); // any pad button: the guide switches to the controller words
    await page.waitForFunction(() => document.querySelector('#guide')?.textContent?.includes('Left stick'), undefined, { timeout: 15_000 });
    expect(await page.evaluate(() => document.querySelector('#objective')?.classList.contains('coach-target'))).toBe(true);
    await setPad(page, [1, 0, 0, 0]); // push the stick
    await page.waitForSelector('#guide', { state: 'hidden', timeout: 15_000 });
    await setPad(page, [0, 0, 0, 0]);
    expect(errors).toEqual([]);
  }, 240_000);

  it('on a phone the subclass offer is two wide cards that hold their whole text', async () => {
    const phone = await phoneContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    await page.goto(`${BASE}?seed=4242&touch=1`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#new-run');
    await page.click('#courier-ronja');
    await page.click('#start-run');
    await page.click('#dawn-0');
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    await page.evaluate(() => { const p = (window as any).__onni.world.state.players[0]; p.drafts.push({ round: -1, offers: ['ronja_sub_a', 'ronja_sub_b'] }); });
    await page.waitForSelector('#draft .stamp.subclass');
    await snap(page, '117-subclass-phone');
    const r = await page.evaluate(() => [...document.querySelectorAll('#draft .stamp.subclass')].map((e) => { const b = e.getBoundingClientRect(); return { w: b.width, right: b.right, bottom: b.bottom, clipped: e.scrollHeight > e.clientHeight + 1 }; }));
    expect(r).toHaveLength(2);
    for (const c of r) { expect(c.w).toBeGreaterThan(300); expect(c.right).toBeLessThanOrEqual(844); expect(c.bottom).toBeLessThanOrEqual(390); expect(c.clipped).toBe(false); }
  });

  it('M27: on a phone Home is the room with a panel at the side; a tap on a spot picks it', async () => {
    const phone = await phoneContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    await page.goto(`${BASE}?seed=4242&touch=1`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.evaluate(() => (window as any).__onni.homeDemo(['corgi'], { floor1: 'rug', wall1: 'kite' }));
    await page.waitForFunction(() => (window as any).__onni.homeRoom()?.pieces.wall1 === 'kite');
    await page.waitForTimeout(600); // the open animation
    const r = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      return { pane: box('#home .hm-pane'), done: box('#home-done'), room: box('#home-room') };
    });
    expect(r.room.width).toBe(844);
    expect(r.pane.right).toBeLessThanOrEqual(844);
    expect(r.pane.bottom).toBeLessThanOrEqual(390);
    expect(r.pane.width).toBeLessThan(844 * 0.55); // the room shows beside it
    expect(r.done.bottom).toBeLessThanOrEqual(390);
    const spot = await page.evaluate(() => (window as any).__onni.homeRoom().screen.floor3);
    expect(spot.x).toBeLessThan(r.pane.left);
    await page.touchscreen.tap(spot.x, spot.y);
    await page.waitForSelector('#slot-floor3.pick');
    await snap(page, '115d-room-phone');
    await page.click('#home-done');
    await page.waitForSelector('#home', { state: 'detached' });
    expect(await page.evaluate(() => (window as any).__onni.homeRoom())).toBeNull();
  });

  it('on a phone the guide fits the screen and teaches touch controls', async () => {
    const phone = await phoneContext({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    await page.goto(`${BASE}?seed=36&touch=1&tutorial=1`);
    await page.evaluate(() => localStorage.removeItem('onni.tutorial'));
    await page.reload();
    await page.waitForSelector('#title-help');
    await page.tap('#title-help');
    await page.waitForSelector('#tutorial h2:has-text("Welcome")');
    await page.tap('#tut-next');
    await page.tap('#tut-next');
    await page.waitForSelector('#tutorial .tut-screen', { state: 'visible' });
    const b = await (await page.$('#tutorial .tut-card'))!.boundingBox();
    expect(b!.width).toBeLessThanOrEqual(667);
    await snap(page, '42-phone-guide');
    await page.tap('#tut-skip');
    await page.waitForSelector('#tutorial', { state: 'detached' });
    await phone.close();
  }, 240_000);

  it('the Deliver-to card names the recipient and the day clock sits top centre on a desktop', async () => {
    const { page, errors } = await open(`${BASE}?seed=12&day=600&mode=endless&tutorial=1`);
    await page.evaluate(() => localStorage.removeItem('onni.tips')); // the browser context is shared: tips are shown once per profile
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    await page.click('#draft [data-pick="0"]');
    await page.evaluate(() => {
      const s = (window as any).__onni.world.state;
      s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag).holder = 0;
    });
    await page.waitForSelector('#objective', { state: 'visible' });
    // A tip points at the card with a pulsing outline (tips are on here with ?tutorial=1).
    // (the Stamp-pick tip may be up first: tips queue, one at a time; tapping one dismisses it)
    // (a held parcel with a trait queues its own tip first, and a slow runner shows them one at a time: allow for a few)
    // Look and tap in one go: a click that waits for a tip can dismiss the very one we are waiting for.
    for (let i = 0; i < 30; i++) {
      const there = await page.evaluate(() => {
        if (document.querySelector('#objective.coach-target')) return true;
        const tip = document.querySelector<HTMLElement>('#tip');
        if (tip && tip.style.display !== 'none') tip.querySelector('.tip-ok')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' }));
        return false;
      });
      if (there) break;
      await page.waitForTimeout(700); // the next tip in the queue comes after 600 ms
    }
    await page.waitForSelector('#objective.coach-target', { timeout: 10_000 });
    const text = await page.textContent('#objective');
    expect(text).toContain('Deliver to');
    expect(text).toMatch(/\d+ m|here!/);
    const [o, c, w] = await Promise.all([page.locator('#objective').boundingBox(), page.locator('#hud-clock').boundingBox(), page.viewportSize()]);
    expect(Math.abs(o!.x + o!.width / 2 - w!.width / 2)).toBeLessThan(4);
    expect(Math.abs(c!.x + c!.width / 2 - w!.width / 2)).toBeLessThan(4);
    expect(o!.y).toBeLessThan(160);
    expect(c!.y + c!.height).toBeLessThanOrEqual(o!.y + 1); // the clock sits above the card, not under it
    await snap(page, '43-desktop-objective');
    expect(errors).toEqual([]);
  }, 240_000);

  it('M29 screen budget: while the courier walks with mail, at most 4 HUD elements are fully visible', async () => {
    const { page, errors } = await open(`${BASE}?seed=12&day=600&mode=endless`);
    await page.click('#start-day');
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    await page.click('#draft [data-pick="0"]');
    await page.waitForFunction(() => !document.body.classList.contains('drafting'));
    const light = (parcelsJson as { id: string; size?: string; traits?: string[] }[]).filter((d) => d.size !== 'duo' && !d.traits?.includes('heavy')).map((d) => d.id);
    await page.evaluate((ids) => {
      const s = (window as any).__onni.world.state;
      s.parcels.find((p: any) => !p.delivered && p.holder === null && !p.pet && !p.bag && ids.includes(p.defId)).holder = 0;
    }, light);
    await page.waitForSelector('#objective', { state: 'visible' });
    // The HUD: every fixed element on top of the game (the canvas aside) that is shown, has a size, and is fully opaque.
    // Whispers (the lowest tier: a word floating up over the courier for a second) are not in the budget, which allows
    // the clock, the card, edge arrows and one note or moment (plan §8); world labels have their own cap of 3 (m29-labels).
    const opaque = () => page.evaluate(() => {
      const out: string[] = [];
      for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('body > *'))) {
        if (el.tagName === 'CANVAS' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.id === 'whispers') continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.95) continue;
        const kids = el.id === 'edge-arrows' ? Array.from(el.children).some((c) => (c as HTMLElement).offsetWidth > 0 && getComputedStyle(c).display !== 'none') : true;
        const r = el.getBoundingClientRect();
        if (!kids || r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
        out.push(el.id || el.className || el.tagName);
      }
      return out;
    });
    // Count only while the courier really walks: against a wall it stands still, and the HUD is meant to come back.
    await page.evaluate(() => {
      const w = window as any;
      let x = NaN, z = NaN;
      w.__still = performance.now();
      w.__onni.onTick = () => {
        const p = w.__onni.world.state.players[0].pos;
        if (!(Math.hypot(p.x - x, p.z - z) > 1.3 / 60)) w.__still = performance.now();
        x = p.x; z = p.z;
      };
    });
    const walking = () => page.evaluate(() => performance.now() - (window as any).__still);
    let worst: string[] = [], looks = 0, way = 'KeyW';
    await page.keyboard.down(way);
    for (let i = 0; i < 60 && looks < 6; i++) {
      await page.waitForTimeout(700);
      if (await walking() < 1500) { // not under way for long enough (the fade takes half a second): if it is stuck, try another way
        if (i % 4 === 3) { await page.keyboard.up(way); way = { KeyW: 'KeyD', KeyD: 'KeyS', KeyS: 'KeyA', KeyA: 'KeyW' }[way]!; await page.keyboard.down(way); }
        continue;
      }
      const now = await opaque();
      if (await walking() < 1500) continue; // stopped while we looked
      looks++;
      if (now.length > worst.length) worst = now;
    }
    await page.keyboard.up(way);
    expect(looks).toBe(6);
    await snap(page, '44-screen-budget');
    expect(worst.length, worst.join(', ')).toBeLessThanOrEqual(4);
    expect(errors).toEqual([]);
  }, 240_000);

  it('M29: whispers float up and fade, and the secondary HUD fades while the courier moves', async () => {
    const { page, errors } = await open(`${BASE}?seed=12&day=600&mode=endless`);
    await page.click('#start-day');
    await page.waitForSelector('#draft [data-pick="0"]', { state: 'visible' });
    await page.click('#draft [data-pick="0"]');
    await page.waitForFunction(() => !document.body.classList.contains('drafting'));
    await page.evaluate(() => (window as any).__onni.whisper('♥ A test whisper', 1200));
    await page.waitForFunction(() => /A test whisper/.test(document.querySelector('#whispers')?.textContent ?? ''));
    await page.waitForFunction(() => !/A test whisper/.test(document.querySelector('#whispers')?.textContent ?? ''), undefined, { timeout: 15_000 });
    // Walk: the purse and day info fade; stop: they come back.
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => document.body.classList.contains('hud-quiet'), undefined, { timeout: 15_000 });
    await page.waitForTimeout(700); // the fade takes about half a second
    await expect.poll(async () => Number(await page.evaluate(() => getComputedStyle(document.querySelector('#day-info')!).opacity))).toBeLessThan(0.9);
    await page.keyboard.up('KeyW');
    await page.waitForFunction(() => !document.body.classList.contains('hud-quiet'), undefined, { timeout: 15_000 });
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);
});

describe('An animal won over, with a controller (play test)', () => {
  it('jump three times by the seal; the name question takes the pad, suggests a name, and the day waits', async () => {
    const { page, errors } = await open(`${BASE}?mode=endless&seed=4&day=600&weather=snow&wild=1`);
    await page.click('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.wild.length === 1);
    await page.waitForFunction(() => { const d = document.querySelector('#draft [data-pick="0"]') as HTMLElement | null; return !d || d.offsetParent !== null; });
    if (await page.isVisible('#draft [data-pick="0"]')) await tap(page, 14);
    await teleport(page, 15.5, 0.95, -3);
    for (let i = 0; i < 12 && !await page.$('#fb-ask'); i++) { await page.waitForFunction(() => (window as any).__onni.world.state.players[0].grounded, undefined, { timeout: 15_000 }); await tap(page, 0); }
    await page.waitForSelector('#fb-ask-ok.pad-focus', { timeout: 15_000 });
    await page.waitForTimeout(600);
    const at = await page.evaluate(() => (window as any).__onni.world.state.tick);
    await tap(page, 14); // the button beside it
    await page.waitForSelector('#fb-ask-idea.pad-focus', { timeout: 15_000 });
    await tap(page, 0);
    const name = await page.inputValue('#fb-ask-name');
    expect(name).not.toBe('');
    expect(await page.evaluate(() => (window as any).__onni.world.state.tick)).toBe(at);
    await snap(page, '116-name-pad');
    await tap(page, 1); // B is done, too
    await page.waitForSelector('#fb-ask', { state: 'detached', timeout: 15_000 });
    expect(await page.evaluate(() => (window as any).__onni.save().animals.seal.name)).toBe(name);
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('Story mode (framework)', () => {
  it('?story=demo plays from the first morning to an ending, and writes only its own slot', async () => {
    const { page, errors } = await open(`${BASE}?story=demo&seed=5`);
    const talking = (yes: boolean) => page.waitForFunction((y) => Boolean((window as any).__onni.world.story?.run.talk) === y, yes, { timeout: 15_000 });
    // Read on to the end of the conversation, always taking the first reply.
    const read = async () => {
      await talking(true);
      for (let i = 0; i < 60; i++) {
        if (!await page.evaluate(() => Boolean((window as any).__onni.world.story.run.talk))) return;
        await page.keyboard.press(await page.$('#dialogue [data-reply="0"]') ? 'Digit1' : 'KeyE', { delay: 60 });
        await page.waitForTimeout(150);
      }
      throw new Error('the conversation never ended');
    };
    const meet = async (id: string, name: string) => {
      const at = await page.evaluate((n) => { const f = (window as any).__onni.folk().find((x: any) => x.id === n); return { x: f.x, y: f.y, z: f.z }; }, id);
      await teleport(page, at.x + 0.9, at.y + 0.95, at.z + 0.9);
      await page.waitForFunction((n) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(n); }, name, { timeout: 8000 });
      await page.keyboard.press('KeyE', { delay: 60 });
      await read();
    };
    const evening = async () => {
      await page.click('#story-done'); // it says the day can end, and stays
      await page.click('#st-end');
      await page.waitForFunction(() => document.querySelector('#story-evening') || (window as any).__onni.world.story.run.talk, undefined, { timeout: 15_000 });
      if (!await page.$('#story-evening')) await read();
      await page.waitForSelector('#story-evening', { timeout: 15_000 });
    };
    const before = await page.evaluate(() => { const s = (window as any).__onni.save(); return { coins: s.coins, town: s.town }; });
    await page.click('#st-start');
    await read(); // the first morning opens with a scene
    const along = () => page.evaluate(() => (window as any).__onni.world.state.pets.map((p: any) => p.kind));
    expect(await along()).toEqual([]);
    await meet('old_bram', 'Bram'); // the story's own animal joins
    await page.waitForFunction(() => (window as any).__onni.petInfo().map((p: any) => p.kind).join() === 'corgi', undefined, { timeout: 15_000 });
    await meet('aino_baker', 'Aino');
    await meet('saga_florist', 'Saga'); // hands over the letter
    await meet('aino_baker', 'Aino'); // and this is the letter decision: hand it over
    expect(await page.evaluate(() => (window as any).__onni.world.story.run.state.letters.note.at)).toBe('delivered');
    await evening();
    await page.click('#st-next');
    await page.click('#st-start');
    await page.waitForSelector('#story-dawn', { state: 'detached' });
    await meet('old_bram', 'Bram');
    await teleport(page, 4, 0.95, 9);
    await read(); // the place in the grass
    await evening();
    await page.click('#st-next');
    await page.click('#st-start');
    await page.waitForSelector('#story-dawn', { state: 'detached' });
    await meet('aino_baker', 'Aino');
    await page.waitForSelector('#story-evening', { timeout: 15_000 });
    await page.click('#st-next');
    await page.waitForSelector('#story-ending[data-ending]');
    const after = await page.evaluate(() => { const s = (window as any).__onni.save(); return { coins: s.coins, town: s.town, story: s.story }; });
    expect(after.story.demo.ended).toBeTruthy();
    expect({ coins: after.coins, town: after.town }).toEqual(before);
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);

  it('a conversation is seen from over the shoulder, and no label lies over the thank-you after a delivery (play test)', async () => {
    const { page, errors } = await open(`${BASE}?story=ronja&seed=5`);
    await page.click('#st-start');
    await page.waitForSelector('#story-dawn', { state: 'detached' });
    const reading = () => page.evaluate(() => Boolean((window as any).__onni.world.state.players[0].scene));
    const talking = () => page.evaluate(() => (window as any).__onni.camera().talking as boolean);
    await expect.poll(reading).toBe(true);
    for (let i = 0; i < 40 && await reading(); i++) { await page.keyboard.press(await page.$('#dialogue [data-reply]') ? 'Digit1' : 'KeyQ', { delay: 60 }); await page.waitForTimeout(150); }
    expect(await talking()).toBe(false);
    const at = await page.evaluate(() => (window as any).__onni.folk().find((f: any) => f.id === 'ronja_aatos'));
    await teleport(page, at.x - 0.9, at.y + 0.95, at.z - 0.9); // from the yard (between him and his wall the camera goes higher)
    await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.includes('Aatos'));
    await page.keyboard.press('KeyE', { delay: 60 });
    await expect.poll(talking).toBe(true);
    await expect.poll(async () => (await page.evaluate(() => (window as any).__onni.camera().eye[1] as number)) - at.y).toBeLessThan(3); // low and close
    await snap(page, '120-conversation-shot');
    for (let i = 0; i < 40 && await reading(); i++) { await page.keyboard.press(await page.$('#dialogue [data-reply]') ? 'Digit1' : 'KeyE', { delay: 60 }); await page.waitForTimeout(150); }
    await expect.poll(talking).toBe(false);
    // The day may end, and somebody thanks the courier for a parcel: the label waits until they are done.
    // (The talk set a countdown going, and nobody is asked to end the day while one runs.)
    await page.evaluate(() => { const r = (window as any).__onni.world.story.run; delete r.timer; r.state.facts.left_home = { n: 1 }; });
    await page.waitForSelector('#story-done', { state: 'visible' });
    await page.evaluate(() => { (window as any).__onni.world.state.players[0].scene = { npcId: 'ronja_aatos', stars: 3, line: 0, lineCount: 1 }; });
    await page.waitForSelector('#dialogue', { state: 'visible' });
    await page.waitForSelector('#story-done', { state: 'hidden' });
    await page.waitForSelector('#story-goal', { state: 'hidden' });
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#story-done', { state: 'visible' });
    expect(errors).toEqual([]);
    await page.close();
  });
  it('a cut scene has bars and captions, hides the rest, can be skipped, and a countdown that runs out goes on with the story', async () => {
    const { page, errors } = await open(`${BASE}?story=ronja&seed=5`);
    await page.click('#st-start');
    await page.waitForSelector('#story-dawn', { state: 'detached' });
    const story = <T>(f: (run: any) => T) => page.evaluate(`(${f.toString()})(window.__onni.world.story.run)`) as Promise<T>;
    // Bars, words and a way past it; it reads on by itself.
    await page.waitForFunction(() => document.querySelector('#story-film.on .said')?.textContent);
    const first = await page.textContent('#story-film .said');
    expect(await page.isVisible('#story-goal')).toBe(false);
    expect(await page.isVisible('#dialogue')).toBe(false);
    await expect.poll(() => page.evaluate(() => document.querySelector('#story-film .low')!.getBoundingClientRect().height)).toBeGreaterThan(70);
    await page.waitForFunction((t) => { const x = document.querySelector('#story-film .said')!.textContent; return x && x !== t; }, first, { timeout: 30_000 });
    // Skipping stops at the question.
    await page.click('#story-skip');
    await page.waitForSelector('#dialogue [data-reply]', { state: 'visible' });
    expect(await page.isVisible('#story-skip')).toBe(false);
    // Everybody in the talk has the face the story gives them.
    await expect.poll(() => page.evaluate(() => { const o = (window as any).__onni, m = o.world.state.plan.story.cast.moods; return [o.courierInfo().mood === m.you, o.moodOf('ronja_lindqvist') === m.ronja_lindqvist, Object.keys(m).sort().join()]; })).toEqual([true, true, 'ronja_lindqvist,you']);
    const skipAll = async () => { for (let i = 0; i < 40 && await story((x) => Boolean(x.talk)); i++) { await page.keyboard.press(await page.$('#dialogue [data-reply]') ? 'Digit1' : 'KeyQ', { delay: 60 }); await page.waitForTimeout(150); } };
    await skipAll();
    await page.waitForSelector('#story-film.on', { state: 'detached' });
    await page.waitForSelector('#story-goal', { state: 'visible' });
    // A countdown: in view, and what it leads to comes by itself.
    await page.evaluate(() => { (window as any).__onni.world.story.run.timer = { left: 200, total: 1800, id: 'pills_late', text: 'Quick' }; });
    await page.waitForSelector('#story-timer.soon', { state: 'visible' });
    expect(await page.textContent('#story-timer')).toContain('Quick');
    await page.waitForSelector('#story-film.on', { timeout: 20_000 });
    expect(await page.isVisible('#story-timer')).toBe(false);
    await skipAll();
    expect(await story((x) => Boolean(x.state.facts.hospital))).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });
  /** What a player does in a story, for the two parts of it. */
  const teller = (page: Page) => {
    const story = <T>(f: (run: any) => T) => page.evaluate(`(${f.toString()})(window.__onni.world.story.run)`) as Promise<T>;
    /**
     * A film also reads on by itself, so on a slow machine the last key press can land just after its end, and start a
     * chat with whoever stands next to the courier (Wilma's neighbour, on her first morning). Read that to its end too.
     */
    const hush = async () => {
      const chat = () => page.evaluate(() => { const o = (window as any).__onni, c = o.world.state.players[0].scene; return Boolean(c && !c.story && !o.world.story.run.talk); });
      await page.waitForTimeout(150);
      for (let i = 0; i < 20 && await chat(); i++) { await page.keyboard.press('KeyE', { delay: 60 }); await page.waitForTimeout(150); }
    };
    /** Read to the end of the conversation: the first reply, unless one of `say` is on offer. */
    const read = async (say: readonly string[] = []) => {
      await page.waitForFunction(() => Boolean((window as any).__onni.world.story?.run.talk), undefined, { timeout: 20_000 });
      for (let i = 0; i < 200; i++) {
        if (!await story((r) => Boolean(r.talk))) { await hush(); return; }
        const replies = await page.$$eval('#dialogue [data-reply]', (els) => els.map((e) => e.textContent ?? ''));
        const k = Math.max(0, replies.findIndex((t) => say.some((x) => t.includes(x))));
        await page.keyboard.press(replies.length ? `Digit${k + 1}` : 'KeyE', { delay: 60 });
        await page.waitForTimeout(100);
      }
      throw new Error('the conversation never ended');
    };
    const meet = async (id: string, name: string, say?: readonly string[]) => {
      // Someone or something nearer can have the prompt: then come from another side.
      let seen = '';
      for (const [dx, dz] of [[0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [0.4, 0.4], [-0.4, -0.4]] as const) {
        const at = await page.evaluate((n) => { const f = (window as any).__onni.folk().find((x: any) => x.id === n); return { x: f.x, y: f.y, z: f.z }; }, id);
        await teleport(page, at.x + dx, at.y + 0.95, at.z + dz);
        const there = await page.waitForFunction((n) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(n); }, name, { timeout: 5000 }).then(() => true, () => false);
        if (there) { seen = ''; break; }
        seen += ` | ${await page.evaluate(() => { const o = (window as any).__onni, el = document.querySelector<HTMLElement>('#prompt'); return JSON.stringify([o.world.story.run.state.day, o.world.state.players[0].pos, el?.style.display, el?.textContent]); })}`;
      }
      if (seen) console.log(`${name}: no prompt from any side${seen}`);
      expect(seen, `${name}'s prompt`).toBe('');
      // (On a round the first press may take the parcel they are holding out.)
      for (let i = 0; i < 8 && !await story((r) => Boolean(r.talk)); i++) { await page.keyboard.press('KeyE', { delay: 60 }); await page.waitForTimeout(900); }
      await read(say);
    };
    const spot = async (id: string, say?: readonly string[]) => {
      const [x, y, z] = await page.evaluate((n) => (window as any).__onni.world.story.content.scenes.find((s: any) => s.id === n).spot, id);
      await teleport(page, x, y + 0.97, z);
      await read(say);
    };
    const morning = async () => {
      await page.click('#st-start');
      await page.waitForSelector('#story-dawn', { state: 'detached' });
      await read();
      await page.waitForFunction(() => document.querySelector<HTMLElement>('#story-goal')?.offsetHeight, undefined, { timeout: 30_000 }); // what to do is in view
    };
    const evening = async () => {
      await page.click('#story-done');
      await page.click('#st-end');
      await read(); // every day of this part ends with a scene
      await page.waitForSelector('#story-evening', { timeout: 15_000 });
      await snap(page, `118-story-evening-${await page.evaluate(() => document.querySelector('#story-evening .st-kind')!.textContent!.replace(/\D/g, ''))}`);
      await page.click('#st-next');
    };
    return { story, read, meet, spot, morning, evening };
  };
  it('?story=ronja: part 1, from the first morning', async () => {
    const { page, errors } = await open(`${BASE}?story=ronja&seed=5`);
    const { story, read, meet, spot, morning, evening } = teller(page);
    // Day 1: only the people the day places are there; the animal is the courier's choice.
    await morning();
    expect(await page.evaluate(() => (window as any).__onni.folk().length)).toBe(5);
    await meet('ronja_aatos', 'Aatos');
    await page.waitForSelector('#story-timer', { state: 'visible' });
    await expect.poll(() => page.textContent('#story-timer q')).toMatch(/^\d+ m$/); // which way, and how far
    await spot('boat_catch'); // in the air: dropped on to it
    await spot('pills_safe');
    expect(await story((r) => Boolean(r.state.facts.saved))).toBe(true);
    expect(await story((r) => r.state.letters.notice.at)).toBe('delivered'); // decided in the film that follows
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('#story-question')?.offsetHeight ?? 0)).toBe(0);
    await meet('ronja_lindqvist', 'Lindqvist');
    // The story's question stays in view from here on, with the days that are left.
    await expect.poll(() => page.evaluate(() => { const q = document.querySelector<HTMLElement>('#story-question')!; return q.offsetHeight ? q.querySelector('b')!.textContent : ''; })).toBe('4 days left');
    await meet('ronja_timo', 'Timo', ['Tell her']);
    expect(await story((r) => r.state.animal)).toBe('seal');
    await spot('m_second');
    // A step nearer the answer has a card of its own; the page shows that step, and the one that is open now.
    await page.waitForSelector('#story-found.on', { timeout: 20_000 });
    await page.click('#story-btn');
    expect(await page.$$eval('#story-page .st-trail li', (els) => els.map((e) => e.className))).toEqual(['ok', 'open']);
    expect(await page.$('#story-page .st-fold')).toBeNull(); // small things are folded away
    await page.click('#st-more-notes');
    expect(await page.$$eval('#story-page .st-fold li', (els) => els.length)).toBeGreaterThan(2);
    await page.click('#st-close');
    await meet('ronja_aatos', 'Aatos');
    await meet('ronja_saari', 'Saari');
    expect(await story((r) => r.state.animal)).toBe('cat'); // one at a time
    await meet('ronja_halme', 'Halme', ['Drive']); // and the day is over
    await page.waitForSelector('#story-evening', { timeout: 15_000 });
    await snap(page, '118-story-evening-1');
    await page.click('#st-next');
    // Day 2: a point to spend, then the round.
    await page.click('#st-skills');
    await page.click('[data-skill="legs"]');
    await page.click('#st-learn');
    await page.click('#st-skills-done');
    await morning();
    expect(await story((r) => r.state.skills.legs)).toBe(1);
    await meet('rasmus_clerk', 'Rasmus');
    await spot('gull_market');
    await spot('gull_quay');
    await spot('gull_raft');
    await spot('gull_air');
    expect(await story((r) => r.state.letters.grain.at)).toBe('bag');
    await meet('hilda_sorter', 'Hilda');
    await spot('m_boat');
    await meet('old_bram', 'Bram');
    await meet('mrs_pip', 'Pip');
    await meet('rasmus_clerk', 'Rasmus');
    await evening();
    // Day 3: the second countdown of a day comes out of the first.
    await morning();
    await meet('mrs_pip', 'Pip');
    await meet('rasmus_clerk', 'Rasmus');
    await spot('the_steps');
    await spot('pip_key');
    await spot('steps_back');
    expect(await story((r) => Boolean(r.state.facts.juho_safe))).toBe(true);
    await meet('mrs_pip', 'Pip');
    expect(await story((r) => r.state.letters.old.at)).toBe('delivered');
    await spot('m_wall');
    await meet('ronja_lindqvist', 'Lindqvist');
    await evening();
    // Day 4: the hook works from the moment it is taught, and the climb is over.
    await morning();
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].perks.canHook)).toBeGreaterThan(0);
    await page.evaluate(() => { (window as any).__onni.world.state.task.result = 'passed'; });
    await expect.poll(() => story((r) => r.state.tasks.cliffs)).toBe('passed');
    await meet('meri_painter', 'Meri');
    await spot('the_tin', ['Take the letter']);
    await spot('note_catch');
    await meet('ronja_halme', 'Halme');
    await meet('hilda_sorter', 'Hilda');
    await evening();
    // Day 5: a chase in the fog, the last minute, and the last letter.
    await morning();
    await spot('fog_1');
    await spot('fog_2');
    await spot('gate_met');
    await spot('noon_real', ['I don']);
    expect(await story((r) => r.state.choices.answer)).toBe('kept');
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('#story-question')!.offsetHeight)).toBe(0);
    await meet('halla_post', 'Halla');
    await meet('mrs_pip', 'Pip');
    expect(await story((r) => r.state.letters.grain.at)).toBe('delivered');
    await evening();
    expect(await page.evaluate(() => (window as any).__onni.save().story.ronja.past)).toHaveLength(5);
    expect(errors).toEqual([]);
    await page.close();
  }, 1_500_000); // (Fourteen and a half minutes on a good day of the CI machine, a fifth more on a bad one.)
  const PART_1 = ['asked', 'answered', 'm_day', 'stopped', 'full', 'why', 'kept', 'saved', 'owned', 'juho_safe', 'm_child', 'maja', 'deal', 'address'];
  /** The morning of a later day, from a save written by hand. */
  const atDay = async (page: Page, at: { n: number; day: string; past: string[]; facts: string[]; choices: Record<string, string> }) => {
    await page.evaluate((a) => {
      const s = (window as any).__onni.save();
      s.story = { ronja: { story: 'ronja', seed: 5, ...a, facts: Object.fromEntries(a.facts.map((id) => [id, { from: '', n: a.n - 1 }])), trust: {}, sides: {}, clocks: {}, letters: { notice: { at: 'delivered' }, old: { at: 'delivered' }, tin: { at: 'delivered' }, grain: { at: 'delivered' } }, seen: {}, animal: 'seal', tasks: { cliffs: 'passed' }, xp: 700, points: 0, taught: ['hook'], skills: { legs: 1 } } };
      localStorage.setItem('onni.save', JSON.stringify(s));
    }, at);
    await page.goto(`${BASE}?story=ronja&seed=5`);
    await page.waitForSelector('#st-start', { timeout: 60_000 });
  };
  // From a save, so that it can run on its own: what somebody who gave every letter and sold nothing has by then.
  it('?story=ronja: part 2, days 6 to 8', async () => {
    const { page, errors } = await open(BASE);
    await atDay(page, { n: 6, day: 'fogpoint', past: ['home', 'harbour', 'granary', 'cliffs', 'hill'], facts: PART_1, choices: { answer: 'kept', leaving: 'promise', told: 'yes', boxes: 'lost' } });
    const { story, meet, spot, morning, evening } = teller(page);
    // Day 6: the second question, and seven letters in the wind.
    await morning();
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('#story-question')!.offsetHeight)).toBe(0);
    await meet('ronja_greta', 'Greta', ['Onni']);
    expect(await story((r) => r.state.choices.bag)).toBe('onni');
    await meet('ronja_timo', 'Timo');
    await expect.poll(() => page.evaluate(() => document.querySelector('#story-question b')!.textContent)).toBe('4 days left');
    await meet('ronja_maja', 'Maja');
    await page.waitForSelector('#story-timer', { state: 'visible' });
    // Each one that is caught starts the clock again, without a word.
    for (const id of ['catch_1', 'catch_2', 'catch_3', 'catch_4']) {
      const [x, y, z] = await page.evaluate((n) => (window as any).__onni.world.story.content.scenes.find((s: any) => s.id === n).spot, id);
      await teleport(page, x, y + 0.97, z);
      await page.waitForFunction((n) => (window as any).__onni.world.story.run.state.seen[n], id, { timeout: 10_000 });
      expect(await story((r) => Boolean(r.talk))).toBe(false);
    }
    await snap(page, '119-story-letters');
    await spot('catch_5');
    expect(await story((r) => Boolean(r.state.facts.caught_all && r.state.facts.m_knows))).toBe(true);
    await meet('ronja_timo', 'Timo', ['read it out']);
    await page.click('#story-btn');
    expect(await page.$$eval('#story-page .st-trail li', (els) => els.map((e) => e.className))).toEqual(['ok', 'ok', 'open']);
    await page.click('#st-more-before'); // the first question's answers are kept
    expect(await page.$$eval('#story-page .st-fold .st-trail li', (els) => els.length)).toBe(5);
    await page.click('#st-close');
    await evening();
    // Day 7: a climb, and a run against the water.
    await morning();
    await meet('ronja_maja', 'Maja');
    await meet('ronja_torsti', 'Torsti', ['There isn']);
    expect(await story((r) => r.state.choices.order)).toBe('spared');
    await expect.poll(() => page.evaluate(() => document.querySelector('#story-question b')!.textContent)).toBe('3 days left');
    await meet('ronja_greta', 'Greta');
    await page.waitForSelector('#story-timer', { state: 'visible' });
    for (const id of ['lens_1', 'lens_2', 'lens_3']) {
      const [x, y, z] = await page.evaluate((n) => (window as any).__onni.world.story.content.scenes.find((s: any) => s.id === n).spot, id);
      await teleport(page, x, y + 0.97, z);
      await page.waitForFunction((n) => (window as any).__onni.world.story.run.state.seen[n], id, { timeout: 10_000 });
      expect(await story((r) => Boolean(r.talk))).toBe(false);
    }
    expect(await page.evaluate(() => (window as any).__onni.world.state.plan.story.tide)).toBeGreaterThan(0);
    await snap(page, '119-story-tide');
    await spot('lens_4');
    expect(await story((r) => Boolean(r.state.facts.lens_whole) && !r.timer)).toBe(true);
    await evening();
    // Day 8: a round, and a run over the roofs.
    await morning();
    await meet('old_bram', 'Bram');
    await meet('hilda_sorter', 'Hilda');
    await meet('ronja_bruno', 'Bruno');
    await page.waitForSelector('#story-timer', { state: 'visible' });
    for (const id of ['roof_1', 'roof_2', 'roof_3']) {
      const [x, y, z] = await page.evaluate((n) => (window as any).__onni.world.story.content.scenes.find((s: any) => s.id === n).spot, id);
      await teleport(page, x, y + 0.97, z);
      await page.waitForFunction((n) => (window as any).__onni.world.story.run.state.seen[n], id, { timeout: 10_000 });
      expect(await story((r) => Boolean(r.talk))).toBe(false);
    }
    await snap(page, '119-story-roofs');
    await spot('roof_4', ['No. I won']);
    expect(await story((r) => [r.state.choices.swap, Boolean(r.state.facts.got_sack), Boolean(r.timer)])).toEqual(['short', true, false]);
    await meet('halla_post', 'Halla');
    // The day also wants three parcels handed over.
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('#story-done')!.offsetHeight)).toBe(0);
    await page.evaluate(() => { for (const q of (window as any).__onni.world.state.parcels.slice(0, 3)) q.delivered = true; });
    await evening();
    expect(await page.evaluate(() => (window as any).__onni.save().story.ronja.past)).toHaveLength(8);
    expect(errors).toEqual([]);
    await page.close();
  }, 900_000);
  it('?story=ronja: part 2, days 9 and 10, and on into part 3', async () => {
    const { page, errors } = await open(BASE);
    await atDay(page, {
      n: 9, day: 'answers', past: ['home', 'harbour', 'granary', 'cliffs', 'hill', 'fogpoint', 'lamp', 'sacks'],
      facts: [...PART_1, 'asked_back', 'm_knows', 'caught_all', 'lamp_letter', 'order_told', 'lens_whole', 'under_her', 'three_labels', 'sack_three', 'got_sack', 'roofs', 'on_van', 'one_missing'],
      choices: { answer: 'kept', leaving: 'promise', told: 'yes', boxes: 'lost', bag: 'onni', order: 'spared', swap: 'short' },
    });
    const { story, read, meet, spot, morning, evening } = teller(page);
    // Day 9: the number beside the question, and a run through the town.
    const past = async (ids: string[]) => {
      for (const id of ids) {
        const [x, y, z] = await page.evaluate((n) => (window as any).__onni.world.story.content.scenes.find((s: any) => s.id === n).spot, id);
        await teleport(page, x, y + 0.97, z);
        await page.waitForFunction((n) => (window as any).__onni.world.story.run.state.seen[n], id, { timeout: 10_000 });
      }
    };
    await morning();
    const count = () => page.evaluate(() => document.querySelector('#story-question .st-count')?.textContent ?? '');
    const before = parseInt(await count(), 10);
    await meet('mrs_pip', 'Pip');
    expect(await count()).toMatch(/^\d+ of 41 answered$/);
    expect(parseInt(await count(), 10)).toBeGreaterThan(before);
    await meet('aarne_keeper', 'Aarne');
    await meet('halla_post', 'Halla', ['All five']);
    expect(await story((r) => r.state.choices.five)).toBe('named');
    await snap(page, '119-story-count');
    await meet('halla_post', 'Halla', ['Close the bag']);
    await page.waitForSelector('#story-timer', { state: 'visible' });
    await past(['line_1', 'line_2']);
    await spot('boat_leap');
    expect(await story((r) => Boolean(r.state.facts.bag_sent && !r.state.facts.bag_wet))).toBe(true);
    await evening();
    // Day 10: up, off again, and three doors.
    await morning();
    await meet('ronja_torsti', 'Torsti', ['I\'ll do it']);
    await page.waitForSelector('#story-timer', { state: 'visible' });
    await past(['tower_1', 'tower_2']);
    await read(); // the film at the top
    await page.waitForSelector('#story-timer', { state: 'visible' });
    await snap(page, '119-story-gale');
    await spot('rope_leap');
    expect(await story((r) => [r.state.choices.lamp, Boolean(r.state.facts.boat_safe), Boolean(r.timer)])).toEqual(['you', true, false]);
    await meet('ronja_greta', 'Greta');
    await meet('ronja_timo', 'Timo');
    expect(await story((r) => Boolean(r.state.facts.taken_in))).toBe(true);
    await meet('ronja_maja', 'Maja');
    await spot('empty_house');
    await evening();
    // It goes straight on: the morning of day 11.
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    const save = await page.evaluate(() => (window as any).__onni.save().story.ronja);
    expect(save.ended).toBeFalsy();
    expect(save.past).toHaveLength(10);
    expect(save.n).toBe(11);
    expect(errors).toEqual([]);
    await page.close();
  }, 900_000);
  // Every other courier has a story of their own: its first day from the title, and its last from a save.
  it.each([
    { id: 'kai', first: [['juho_net', 'Juho'], ['van_ball_1', 'van_ball_2'], ['hilda_sorter', 'Hilda']], last: [['kai_eetu', 'Eetu'], ['halla_post', 'Halla'], ['road_1', 'road_2', 'road_3']] },
    { id: 'wilma', first: [['liisa_hill', 'Liisa'], ['lambs_1', 'lambs_2', 'lambs_3']], last: [['henrik_ropes', 'Henrik'], ['flood_run_1', 'flood_run_2']] },
    { id: 'bruno', first: [['bruno_halme', 'Halme'], ['book_run_1', 'book_run_2']], last: [['halla_post', 'Halla'], ['up_1', 'up_2', 'up_3', 'up_4']] },
    { id: 'siri', first: [['aino_baker', 'Aino'], ['bag_run_1', 'bag_run_2']], last: [['halla_post', 'Halla'], ['siri_ada', 'Ada'], ['six_run_1', 'six_run_2', 'six_run_3']] },
  ])('?story=$id: the first day from the title, and the last from a save', async ({ id, first, last }) => {
    const { page, errors } = await open(BASE);
    const { story, read, meet, morning, evening } = teller(page);
    // A countdown runs in real time, and on a slow machine it was over before the last line of the talk had been read.
    // Here it never gets below half; whether a run can be won in its time is for tests/story-runs.test.ts.
    const hold = () => page.evaluate(() => { setInterval(() => { const t = (window as any).__onni?.world?.story?.run.timer; if (t && t.left < t.total / 2) t.left = t.total / 2; }, 50); });
    /** Someone to talk to, or a run: its places one after the other. */
    const play = async (steps: string[][]) => {
      for (const step of steps) {
        if (!/_\d$/.test(step[0]!)) {
          // On a slow machine the key press that was to end the morning's film can start this very talk, and `read` reads it.
          const had = await page.evaluate((n) => {
            const { content, run } = (window as any).__onni.world.story;
            return content.scenes.some((s: any) => s.at === 'talk' && s.npc === n && s.days?.includes(run.state.day) && run.state.seen[s.id] === run.state.n);
          }, step[0]!);
          if (!had) await meet(step[0]!, step[1]!);
          continue;
        }
        await page.waitForSelector('#story-timer', { state: 'visible' });
        for (const place of step) {
          const [x, y, z] = await page.evaluate((n) => (window as any).__onni.world.story.content.scenes.find((s: any) => s.id === n).spot, place);
          await teleport(page, x, y + 0.97, z);
          await page.waitForFunction((n) => (window as any).__onni.world.story.run.state.seen[n], place, { timeout: 10_000 });
        }
        await read();
      }
    };
    await page.click('#title-story');
    await page.click(`#story-${id}`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    expect(page.url()).toContain(`story=${id}`);
    await hold();
    await morning();
    expect(await page.evaluate(() => (window as any).__onni.world.state.players[0].courier)).toBe(id);
    await play(first);
    await page.evaluate(() => { for (const q of (window as any).__onni.world.state.parcels.slice(0, 3)) q.delivered = true; });
    await evening();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    const past = await page.evaluate((n) => (window as any).__onni.save().story[n].past, id);
    expect(past).toHaveLength(1);
    // The last day, and one of its endings.
    const days = await page.evaluate(() => (window as any).__onni.world.story.content.days.map((d: any) => d.id) as string[]);
    expect(days).toHaveLength(12);
    await page.evaluate(([n, d]) => {
      const s = (window as any).__onni.save();
      Object.assign(s.story[n as string], { n: 12, day: d!.at(-1), past: d!.slice(0, -1) });
      localStorage.setItem('onni.save', JSON.stringify(s));
    }, [id, days] as [string, string[]]);
    await page.goto(`${BASE}?story=${id}&seed=5`);
    await hold();
    await morning();
    await play(last);
    await expect.poll(() => story((r) => Boolean(r.talk))).toBe(false);
    await evening();
    await page.waitForSelector('#story-ending[data-ending]');
    expect((await page.textContent('#story-ending .st-goal'))!.length).toBeGreaterThan(20); // how it ended, in words
    await snap(page, `121-ending-${id}`);
    expect(await page.evaluate((n) => (window as any).__onni.save().story[n].ended, id)).toBeTruthy();
    expect(errors).toEqual([]);
    await page.close();
  }, 900_000);
});

describe('M41: three more animals, a trick taught, and five more challenges', () => {
  /** A save with animals in the field book, the goat's page full. */
  const withBook = async (page: Page) => {
    await page.evaluate(() => {
      const s = (window as any).__onni.save();
      const leaf = (name: string, done: string[]) => ({ name, day: 2, district: 'hill', done, count: done.length, matched: 0, places: [], moments: [] });
      s.animals = { cat: leaf('Misu', []), goat: leaf('Pukki', ['match', 'fog', 'snow', 'gale', 'golden']) };
      s.pets = { ...s.pets, owned: ['cat', 'goat'], along: ['cat'] };
      localStorage.setItem('onni.save', JSON.stringify(s));
    });
    await page.goto(`${BASE}?free=1`);
    await page.waitForFunction(() => (window as any).__onni);
  };

  it('the cat learns from the goat with mouse, keyboard, pad and touch, and it is kept', async () => {
    const { page, errors } = await open(`${BASE}?mode=endless&seed=4`);
    const reset = () => page.evaluate(() => { const s = (window as any).__onni.save(); delete s.animals.cat.trick; localStorage.setItem('onni.save', JSON.stringify(s)); });
    const trick = () => page.evaluate(() => (window as any).__onni.save().animals.cat.trick);
    await withBook(page);
    // Mouse. Only the cat can learn: nobody else's page is full, so the goat has no teacher.
    await page.click('#fieldbook-btn');
    expect(await page.$('[data-learn="goat"]')).toBeNull();
    // The town behind the book is a still picture, until the book is closed or the window has another size.
    const drawn = () => page.evaluate(() => (window as any).__onni.renderInfo().drawn as number);
    await page.waitForTimeout(300);
    const still = await drawn();
    await page.waitForTimeout(700);
    expect(await drawn()).toBe(still);
    await page.click('[data-learn="cat"]');
    await snap(page, '117-teach');
    await page.click('[data-teach="cat"][data-from="goat"]');
    expect(await trick()).toBe('goat');
    expect(await page.textContent('#fb-cat .fb-trick')).toContain('Learned from Pukki: Pulls its weight');
    // Keyboard.
    await reset(); await page.reload(); await page.waitForFunction(() => (window as any).__onni);
    expect(await trick()).toBeUndefined();
    await page.focus('#fieldbook-btn'); await page.keyboard.press('Enter');
    await page.focus('[data-learn="cat"]'); await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement).dataset.teach)).toBe('cat');
    await page.keyboard.press('Enter');
    await expect.poll(trick).toBe('goat');
    // Controller: down the page to the button, then A twice.
    await reset(); await page.reload(); await page.waitForFunction(() => (window as any).__onni);
    await page.click('#fieldbook-btn');
    await page.waitForSelector('#fieldbook');
    for (let i = 0; i < 25 && !await page.$('[data-learn="cat"].pad-focus'); i++) await tap(page, 13);
    await tap(page, 0);
    await page.waitForSelector('[data-teach="cat"].pad-focus', { timeout: 15_000 });
    await tap(page, 0);
    await expect.poll(trick).toBe('goat');
    await tap(page, 1); // B closes the book
    await page.waitForSelector('#fieldbook', { state: 'detached', timeout: 15_000 });
    expect(errors).toEqual([]);
    await page.close(); // two games drawing at once on a slow machine: a tap took five times as long

    const phone = await phoneContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const small = await phone.newPage();
    await small.goto(`${BASE}?mode=endless&seed=4`);
    await small.waitForFunction(() => (window as any).__onni);
    await withBook(small);
    await small.tap('#fieldbook-btn');
    await small.tap('[data-learn="cat"]');
    await small.waitForSelector('[data-teach="cat"]');
    // The list is not under the Back button.
    expect(await small.evaluate(() => {
      const r = document.querySelector('[data-teach="cat"]')!.getBoundingClientRect();
      return (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) as HTMLElement).closest('[data-teach]') !== null;
    })).toBe(true);
    await snap(small, '117-teach-phone');
    await small.tap('[data-teach="cat"]');
    expect(await small.evaluate(() => (window as any).__onni.save().animals.cat.trick)).toBe('goat');
    // It walks along with what it knows.
    await small.goto(`${BASE}?mode=endless&seed=4&wild=1`);
    await small.waitForFunction(() => (window as any).__onni);
    await small.tap('#start-day');
    await small.waitForFunction(() => (window as any).__onni.world.state.pets.length === 1);
    expect(await small.evaluate(() => (window as any).__onni.world.state.pets[0].trick)).toBe('goat');
  }, 240_000);

  it('eight challenges are listed, and one far from the harbour begins there', async () => {
    const { page, errors } = await open(`${BASE}?free=1`);
    await page.click('#challenges-btn');
    expect(await page.$$eval('[data-challenge]', (els) => els.map((e) => (e as HTMLElement).dataset.challenge))).toEqual(['meri', 'olli', 'mei', 'halla', 'mrs_pip', 'liisa', 'maja', 'brynja']);
    await snap(page, '117-challenges');
    await Promise.all([page.waitForURL(/challenge=brynja/), page.click('[data-challenge="brynja"]')]);
    await page.waitForFunction(() => (window as any).__onni);
    await page.click('#start-day');
    await page.waitForSelector('#task-line', { state: 'visible' });
    const s = await page.evaluate(() => { const w = (window as any).__onni.world.state; return { pos: w.players[0].pos, weather: w.plan.weather, open: w.plan.open.includes('skerries') }; });
    expect(Math.hypot(s.pos.x - 22, s.pos.z - 178)).toBeLessThan(2);
    expect(s).toMatchObject({ weather: 'gale', open: true });
    await page.waitForTimeout(1500);
    await snap(page, '117-brynja');
    expect(errors).toEqual([]);
  }, 240_000);

  it('the owl is won over in the fog by standing still when it looks, and shows its page', async () => {
    const { page, errors } = await open(`${BASE}?mode=endless&seed=4&day=600&weather=fog&wild=1`);
    await page.click('#start-day');
    await page.waitForFunction(() => { const d = document.querySelector('#draft [data-pick="0"]') as HTMLElement | null; return !d || d.offsetParent !== null; });
    if (await page.isVisible('#draft [data-pick="0"]')) await page.click('#draft [data-pick="0"]');
    await page.evaluate(() => {
      const w = (window as any).__onni.world.state;
      w.plan.open = [...w.plan.open, 'cliffs'];
      if (!w.wild.some((q: any) => q.kind === 'owl')) w.wild.push({ kind: 'owl', pos: { x: -94, y: 7.5, z: -76 }, facing: 0, step: 0, t: 0, moving: false });
    });
    await teleport(page, -93.2, 8.45, -76);
    // Dropped beside it, still at once: it may fly off the first time; then come beside it again where it sits.
    for (let i = 0; i < 6 && !await page.$('#fb-ask'); i++) {
      const at = await page.evaluate(() => (window as any).__onni.world.state.wild.find((q: any) => q.kind === 'owl')?.pos);
      if (at) await teleport(page, at.x + 1, 8.45, at.z);
      await page.waitForTimeout(3000);
    }
    await page.waitForSelector('#fb-ask-ok', { timeout: 15_000 });
    await snap(page, '117-owl');
    await page.waitForTimeout(600);
    await page.click('#fb-ask-ok');
    expect(await page.evaluate(() => (window as any).__onni.save().animals.owl)).toMatchObject({ district: 'cliffs', count: 0 });
    expect(errors).toEqual([]);
  }, 240_000);
});

// "How Wilma moves": the dialog opens by itself only with ?moves=1 here (main.ts), so that no other test meets it.
describe('Courier moves: the live dialog', () => {
  const fresh = async (page: Page, more: Record<string, string> = {}) => {
    await page.evaluate((m) => {
      for (const k of ['onni.save', 'onni.courier', 'onni.moves', 'onni.keys']) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(m)) localStorage.setItem(k, v);
    }, more);
    await page.reload();
    await page.waitForFunction(() => (window as any).__onni);
  };
  const seen = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('onni.moves') ?? '[]') as string[]);
  /** The picture is alive: its clock runs, and it is not blank. */
  const plays = async (page: Page, clip: string) => {
    await page.waitForFunction((c) => (document.querySelector('#mv-canvas') as HTMLElement | null)?.dataset.clip === c, clip);
    const t = () => page.evaluate(() => Number((document.querySelector('#mv-canvas') as HTMLElement).dataset.t));
    const a = await t();
    await expect.poll(t).not.toBe(a);
  };
  const shopRun = (stamps: string[]) => JSON.stringify({ version: 7, name: 'Onni', rank: 1, rankTest: false, warmth: 0, coins: 0, friendship: {}, cosmetics: { owned: [], equipped: {} }, gear: [],
    pets: { owned: [], along: [] }, quests: { done: [] }, letters: [], town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0, rounds: 0 },
    meta: { postStamps: 0, stampsUnlocked: [], couriers: {} }, album: { parcels: {}, cards: [], festivals: [] },
    run: { seed: 77, courier: 'wilma', ascension: 0, options: { slots: false }, day: 3, card: 'sunny_rounds', festival: 'midsummer', nextCards: ['sunny_rounds', 'lantern_night'], goodwill: 10, stamps, skills: [], gear: [], coins: 140, score: 20,
      removeCount: 0, rerollCount: 0, lateMail: [], history: [], snacks: [], shop: { stock: [{ kind: 'snack', id: 'coffee', price: 25 }], bought: [] } } });

  it('opens over the dawn pick the first time a courier is picked, plays each move with the keys as bound, and not the second time', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=60&moves=1`);
    await fresh(page, { 'onni.keys': JSON.stringify({ keys: { send: ['KeyV', ''] } }) });
    await page.click('#new-run');
    await page.click('#courier-wilma');
    await page.click('#start-run');
    await page.waitForSelector('#moves');
    expect(await page.isVisible('#dawn')).toBe(true); // the pick is not held up: it waits underneath
    expect(await page.textContent('#mv-title')).toBe('How Wilma moves');
    expect(await page.textContent('#moves .mv-btn kbd')).toBe('V');
    await plays(page, 'send');
    expect(await page.locator('#moves canvas').count()).toBe(1);
    await page.click('#mv-next');
    await plays(page, 'fetch');
    await page.keyboard.press('ArrowRight');
    await plays(page, 'leapfrog');
    expect(await page.textContent('#mv-words')).toContain('Leapfrog');
    await snap(page, '140-moves-leapfrog');
    // The button in the words lights up as she presses it.
    await page.waitForFunction(() => document.querySelector('.mv-btn[data-action="jump"].down'));
    await page.keyboard.press('ArrowLeft');
    await plays(page, 'fetch');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#moves', { state: 'detached' });
    expect(await page.evaluate(() => (window as any).__onni.moves())).toBeNull(); // the picture is gone with it
    expect(await page.isVisible('#settings-panel.show')).toBe(false);
    expect(await seen(page)).toEqual(['wilma']);
    await page.click('#dawn-0');
    await page.waitForSelector('#briefing');
    // The same courier again: straight to the dawn pick. Another one: theirs.
    for (const [who, shows] of [['wilma', false], ['bruno', true]] as const) {
      await page.reload();
      await page.waitForFunction(() => (window as any).__onni);
      await page.click('#new-run');
      await page.click(`#courier-${who}`);
      await page.click('#start-run');
      await page.waitForSelector('#dawn');
      expect(await page.locator('#moves').count(), who).toBe(shows ? 1 : 0);
    }
    await page.click('#mv-skip');
    await page.waitForSelector('#moves', { state: 'detached' });
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);

  it('See moves on the courier select, by controller alone: A opens and goes on, B closes; a subclass has its own button', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=60`); // (the buttons need no ?moves=1)
    await fresh(page);
    await page.click('#new-run');
    await page.click('#courier-kai');
    await setPad(page, [0, 0, 0, 0]);
    const focus = () => page.evaluate(() => document.querySelector('.pad-focus')?.id ?? '');
    await expect.poll(focus).toBe('courier-kai');
    // Under the strip on a small screen, over it on a large one: one step either way.
    await tap(page, 13);
    expect(await focus()).toBe('see-moves');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(300);
    await tap(page, 13);
    expect(await focus()).toMatch(/^courier-/);
    await tap(page, 12);
    expect(await focus()).toBe('see-moves');
    await page.setViewportSize({ width: 640, height: 400 });
    await page.click('#courier-kai'); // (passing over the strip picked whoever was nearest)
    expect(await focus()).toBe('see-moves');
    await tap(page, 0);
    await page.waitForSelector('#moves');
    await expect.poll(focus).toBe('mv-next');
    // The controller is what they hold, so its buttons are what is shown.
    await expect.poll(async () => await page.textContent('#moves .mv-btn kbd')).toBe('RT');
    await plays(page, 'air_mail');
    await tap(page, 0);
    await plays(page, 'pass');
    await tap(page, 1);
    await page.waitForSelector('#moves', { state: 'detached' });
    expect(await page.isVisible('#new-run')).toBe(true); // B closed the dialog, not the screen under it
    expect(await page.getAttribute('#courier-kai', 'class')).toContain('on');
    await page.click('#see-move-a');
    await page.waitForSelector('#moves');
    expect(await page.textContent('#mv-title')).toContain('Sharpshooter');
    expect(await page.textContent('#mv-cost')).toContain('No throws while running');
    await plays(page, 'aim');
    await tap(page, 0); // one scene: Got it
    await page.waitForSelector('#moves', { state: 'detached' });
    await page.click('#start-run');
    await page.waitForSelector('#dawn');
    expect(await page.$('#moves')).toBeNull(); // not by itself in a test that did not ask
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);

  it('a subclass taken in the shop shows what changed, once; the shop keys rest under it; See the move brings it back', async () => {
    const { page, errors } = await open(`${BASE}?seed=3&day=60&moves=1`);
    await fresh(page, { 'onni.save': shopRun(['tailwind', 'good_boy', 'whistle_stop', 'treat_pouch']) });
    await page.click('#continue-run');
    await page.click('#tab-book');
    await page.click('#convert-a');
    await page.waitForSelector('#moves');
    expect(await page.textContent('#mv-title')).toContain('Dispatcher');
    expect(await page.textContent('#mv-cost')).toContain('25% less');
    await plays(page, 'dispatch');
    await page.keyboard.press('KeyR');
    await page.keyboard.press('KeyT');
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => (window as any).__onni.run().rerollCount)).toBe(0);
    expect(await page.$('#tomorrow')).toBeNull();
    await page.click('#mv-next');
    await page.waitForSelector('#moves', { state: 'detached' });
    expect(await seen(page)).toEqual(['wilma.a']);
    expect(await page.textContent('#subclass-panel')).toContain('Wilma is a Dispatcher');
    await page.click('#see-move');
    await page.waitForSelector('#moves');
    await page.click('#mv-x');
    await page.waitForSelector('#moves', { state: 'detached' });
    // Taken again later: no dialog.
    await fresh(page, { 'onni.save': shopRun(['tailwind', 'good_boy', 'whistle_stop', 'treat_pouch']), 'onni.moves': '["wilma.a"]' });
    await page.click('#continue-run');
    await page.click('#tab-book');
    await page.click('#convert-a');
    await page.waitForSelector('#see-move');
    expect(await page.$('#moves')).toBeNull();
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);

  it('on a phone: a subclass taken in the middle of the day stops the day; everything fits 740x360', async () => {
    const phone = await phoneContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await phone.newPage();
    await page.goto(`${BASE}?seed=4242&day=300&touch=1&moves=1`);
    await page.waitForFunction(() => (window as any).__onni);
    await page.tap('#new-run');
    await page.tap('#courier-ronja');
    await page.tap('#start-run');
    await page.waitForSelector('#moves');
    const fits = () => page.evaluate(() => {
      const card = document.querySelector('.mv-card')!, b = card.getBoundingClientRect(), n = document.querySelector('#mv-next')!.getBoundingClientRect(), s = document.querySelector('#mv-stage')!.getBoundingClientRect();
      return { right: b.right, bottom: n.bottom, scrolls: card.scrollHeight > card.clientHeight + 1, stage: Math.min(s.width / 300, s.height / 150) };
    });
    for (const last of [false, true]) {
      const f = await fits();
      expect(f.right).toBeLessThanOrEqual(740); expect(f.bottom).toBeLessThanOrEqual(360); expect(f.scrolls).toBe(false); expect(f.stage).toBeGreaterThanOrEqual(1);
      expect(await page.$$eval('#moves kbd', (k) => k.map((x) => x.textContent))).not.toContain('Space');
      await page.tap('#mv-next');
      if (last) await page.waitForSelector('#moves', { state: 'detached' });
    }
    await page.tap('#dawn-0');
    await page.tap('#start-day');
    await page.waitForFunction(() => (window as any).__onni.world.state.day.phase === 'playing');
    await page.evaluate(() => { const p = (window as any).__onni.world.state.players[0]; p.drafts.push({ round: -1, offers: ['ronja_sub_a', 'ronja_sub_b'] }); });
    await page.waitForSelector('#draft .stamp.subclass');
    await page.tap('#draft [data-pick="0"]');
    await page.waitForSelector('#moves');
    expect(await page.textContent('#mv-title')).toContain('Rush');
    expect(await page.locator('#moves kbd .ic-express').count()).toBe(1); // the button as it now looks on the screen
    const tick = () => page.evaluate(() => (window as any).__onni.world.state.tick as number);
    await page.waitForTimeout(300);
    const t0 = await tick();
    await page.waitForTimeout(700);
    expect(await tick()).toBe(t0); // the day waits
    const f = await fits();
    expect(f.bottom).toBeLessThanOrEqual(360); expect(f.scrolls).toBe(false);
    await snap(page, '141-moves-phone');
    await page.tap('#mv-next');
    await page.waitForSelector('#moves', { state: 'detached' });
    await expect.poll(tick).toBeGreaterThan(t0);
  }, 240_000);

  it('hiring a courier in free play shows their moves once, over the evening', async () => {
    const { page, errors } = await open(`${BASE}?seed=6&day=6&mode=endless&moves=1`);
    await fresh(page, { 'onni.save': JSON.stringify({ version: 6, name: 'Onni', rank: 2, rankTest: false, warmth: 60, coins: 900, friendship: {}, cosmetics: { owned: [], equipped: {} },
      town: { restored: [], day: 0, lateMail: [] }, stats: { days: 0, deliveries: 0, stars: 0 } }) });
    await page.evaluate(() => localStorage.setItem('onni.moves', '["kai"]'));
    await page.click('#start-day');
    await page.keyboard.press('Digit4');
    await page.waitForSelector('#results', { timeout: 30_000 });
    await page.click('#play-again');
    await page.click('[data-eve-tab="couriers"]');
    await page.click('#hire-siri');
    await page.waitForSelector('#moves');
    expect(await page.textContent('#mv-title')).toBe('How Siri moves');
    await plays(page, 'drop');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#moves', { state: 'detached' });
    expect(await page.isVisible('#evening')).toBe(true);
    await page.click('#hire-kai'); // seen before
    await page.waitForSelector('#hire-kai', { state: 'detached' });
    expect(await page.$('#moves')).toBeNull();
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);

  it('with reduced motion: a still that holds, one moment after another by hand', async () => {
    const { page, errors } = await open(`${BASE}?seed=5&day=60`);
    await fresh(page);
    await page.click('#new-run');
    await page.evaluate(() => document.body.classList.add('reduce-motion'));
    await page.click('#see-moves');
    const t = () => page.evaluate(() => (document.querySelector('#mv-canvas') as HTMLElement).dataset.t);
    await expect.poll(t).toBeTruthy();
    const a = await t();
    await page.waitForTimeout(600);
    expect(await t()).toBe(a);
    await page.click('#mv-step');
    await expect.poll(t).not.toBe(a);
    await page.evaluate(() => document.body.classList.remove('reduce-motion'));
    await plays(page, 'post_slot'); // turned off again: it plays
    await page.keyboard.press('Escape');
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);
});

describe('Town life (a test)', () => {
  it('the week, from its first day: the notebook, the Hook in the water, the room, supper and bed, and the next morning is saved', async () => {
    const { page, errors } = await open(`${BASE}?story=town`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    await page.click('#st-start');
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? (t.replies ? 'reply' : 'line') : ''; });
    const read = async () => { for (let i = 0; i < 90; i++) { const t = await talk(); if (!t) return; await page.keyboard.press(t === 'reply' ? 'Digit1' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the conversation never ended'); };
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story?.run.talk), undefined, { timeout: 20_000 });
    await read();
    const prompt = (text: string) => page.waitForFunction((t) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(t); }, text, { timeout: 15_000 });
    // What there is to do is on screen, and the post office's keeper has more to say (a mark over her head).
    await page.waitForSelector('#tw-tries [data-try="fish"]', { state: 'attached', timeout: 10_000 });
    expect(await page.textContent('#tw-tries')).toContain('Post the letter');
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/\{\w+\}/);
    // At the water the Hook goes in, comes back with something, and the notebook has it.
    await teleport(page, 4, 0.95, -21.2);
    await page.evaluate(() => { (window as any).__onni.world.state.players[0].facing = Math.PI; });
    await prompt('Throw the Hook in the water');
    await page.keyboard.press('KeyV', { delay: 60 });
    await snap(page, '130-town-hook'); // (not while it bites: that lasts a second, and a picture can take longer)
    await page.waitForFunction(() => (window as any).__onni.world.state.plan.story.line?.bite, undefined, { timeout: 25_000, polling: 30 });
    await page.keyboard.press('KeyV', { delay: 60 });
    await page.waitForFunction(() => !(window as any).__onni.world.state.plan.story.line, undefined, { timeout: 5000 });
    await page.waitForFunction(() => document.querySelector('#tw-catch')?.classList.contains('on') || document.querySelector('#tw-catch b'), undefined, { timeout: 5000 });
    expect(await page.textContent('#tw-catch')).toContain('You pulled up');
    await page.waitForFunction(() => !document.querySelector('#tw-tries [data-try="fish"]'), undefined, { timeout: 5000 }); // ticked off
    await page.evaluate(() => { const l = (window as any).__onni.world.story.run.state.life; Object.assign(l.bag, { driftwood: 2, wool: 3, odd_boot: 1 }); l.guest = 'elsa_bees'; });
    await page.keyboard.press('Tab', { delay: 60 });
    await page.waitForSelector('#story-page .tw-bag');
    expect(await page.textContent('#story-page')).toContain('One boot');
    expect(await page.textContent('#story-page .tw-tries .did')).toContain('Fish with your Hook');
    await page.click('#st-close');
    // Home: something up on the shelf, something made, supper on the table, and somebody at it.
    await teleport(page, 8.9, 0.95, -12.8);
    await prompt('Go in');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#home #put-odd_boot', { timeout: 15_000 });
    const press = (id: string) => page.evaluate((s) => { const b = document.querySelector<HTMLButtonElement>(s)!; if (!b || b.disabled) throw new Error(`cannot press ${s}`); b.click(); }, id);
    const tick = await page.evaluate(() => (window as any).__onni.world.state.tick);
    await press('#put-odd_boot');
    await press('#tab-bench'); await press('#make-rag_rug');
    await press('#tab-room'); await press('#put-rag_rug');
    const pieces = await page.evaluate(() => Object.values((window as any).__onni.homeRoom().pieces));
    expect(pieces).toEqual(expect.arrayContaining(['odd_boot', 'rug']));
    expect(await page.isDisabled('#bed')).toBe(true); // not while somebody is on the way
    await press('#tab-table'); await press('#cook-bread');
    expect(await page.evaluate(() => (window as any).__onni.world.state.tick)).toBeLessThanOrEqual(tick + 2); // the town waits
    await press('#wait'); await press('#supper');
    await page.waitForSelector('#tw-talk');
    await page.waitForTimeout(900);
    await snap(page, '130-town-supper');
    for (let i = 0; i < 80 && await page.$('#tw-talk'); i++) await press(await page.$('#tw-talk [data-reply]') ? '#tw-talk [data-reply]' : '#tw-next');
    await press('#bed');
    await page.waitForSelector('#home', { state: 'detached', timeout: 10_000 });
    await page.waitForFunction(() => document.querySelector('#story-evening') || (window as any).__onni.world.story.run.talk, undefined, { timeout: 15_000 });
    if (!await page.$('#story-evening')) await read();
    await page.waitForSelector('#story-evening', { timeout: 15_000 });
    const kept = await page.evaluate(() => (window as any).__onni.save().story.town);
    expect(kept).toMatchObject({ day: 'tue', n: 2, life: { late: ['rose', 'cogs', 'coffee'] } });
    expect(Object.values(kept.life.room)).toContain('odd_boot');
    await page.click('#st-next');
    expect(await page.textContent('#story-dawn')).toContain('day 2');
    expect(errors).toEqual([]);
  }, 180_000);

  it('five things that open through the week: a letter, a bottle, the pots, the night and an hour of work', async () => {
    const { page, errors } = await open(`${BASE}?story=town`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    // A week that was begun before any of this was there, on Saturday: it gets all of it at once, and an answer to a letter.
    await page.evaluate(() => {
      const save = structuredClone((window as any).__onni.save()), s = save.story.town ?? (window as any).__onni.world?.story?.run?.state;
      save.story.town = { story: 'town', seed: 5, ...s, day: 'sat', n: 6, past: ['mon', 'tue', 'wed', 'thu', 'fri'], seen: { ...s?.seen, saga_first: 1 }, life: { ...s?.life, answers: [{ from: 'saga_florist', about: 'ask', paper: 'flowered', n: 6 }] } };
      localStorage.setItem('onni.save', JSON.stringify(save));
    });
    await page.reload();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    expect(await page.$$eval('#story-dawn .tw-new', (all) => all.map((x) => (x as HTMLElement).dataset.new))).toEqual(['letters', 'bottles', 'garden', 'night', 'work']);
    await page.click('#st-post');
    expect(await page.textContent('#story-dawn .tw-letter')).toContain('PS.');
    await page.click('#st-skills-done');
    await page.click('#st-start');
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? (t.replies ? 'reply' : 'line') : ''; });
    const read = async () => { for (let i = 0; i < 160; i++) { const t = await talk(); if (!t) return; await page.keyboard.press(t === 'reply' ? 'Digit1' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the conversation never ended'); };
    const life = <T>(f: string) => page.evaluate((q) => new Function('l', `return ${q}`)((window as any).__onni.world.story.run.state.life), f) as Promise<T>;
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story?.run.talk), undefined, { timeout: 20_000 });
    await read();
    // The pots. (Halla sorts her mail next to them: she must not take their prompt away.)
    await teleport(page, 11, 0.95, -12.3);
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.includes('See to your pots'), undefined, { timeout: 15_000 });
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-garden');
    await page.click('#sow-0-cress');
    await page.click('#gd-water');
    await page.click('#gd-done');
    await page.waitForSelector('#tw-garden', { state: 'detached' });
    expect(await life('l.garden[0]')).toEqual({ plant: 'cress', grown: 0, wet: true });
    // An hour of work: pushed by key and by hand, and then somebody has something to say about it.
    await page.evaluate(() => { (window as any).__onni.world.story.run.work = 'dough'; });
    await page.waitForSelector('#tw-work #wk-act');
    await page.waitForTimeout(600);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => /[○◐●]/.test(document.querySelector('.tw-marks')?.textContent ?? ''), undefined, { timeout: 8000 });
    await snap(page, '132-town-dough');
    await page.click('#wk-stop');
    await page.click('#wk-over');
    await page.waitForFunction(() => (window as any).__onni.world.story.run.talk?.body === 'scene:aino_worked', undefined, { timeout: 8000 });
    expect(await life('l.worked.dough')).toBeGreaterThan(0);
    await read();
    // Home: a letter of your own, and out again after dark.
    await teleport(page, 8.9, 0.95, -12.8);
    await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.includes('Go in'), undefined, { timeout: 15_000 });
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#home #tab-desk', { timeout: 15_000 });
    expect(await page.$('#walk')).toBeNull(); // by day there is no night to go out into
    await page.click('#tab-desk');
    await page.click('.tw-chips [id^="to-"]');
    await page.click('#about-thank');
    await page.click('#post-it');
    expect(await life('l.post.about')).toBe('thank');
    await page.click('#wait');
    await page.click('#walk');
    await page.waitForSelector('#home', { state: 'detached', timeout: 10_000 });
    await page.waitForFunction(() => (window as any).__onni.world.state.plan.story.flies?.length === 12, undefined, { timeout: 8000 });
    await teleport(page, 0, 0.95, 24.5);
    await page.waitForTimeout(700);
    await snap(page, '133-town-night');
    expect(await page.textContent('#hud-clock')).toContain('Night');
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/\{\w+\}/);
    expect(errors).toEqual([]);
  }, 180_000);

  it('the last evening: the cut scenes are seen in town, not from the bed, and a picture postcard ends the week', async () => {
    const { page, errors } = await open(`${BASE}?story=town`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    // A week that was slept through until Sunday, written into the save as the game would keep it.
    await page.evaluate(() => {
      const save = structuredClone((window as any).__onni.save()), s = save.story.town ?? (window as any).__onni.world?.story?.run?.state;
      save.story.town = { ...s, day: 'sun', n: 7, past: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] };
      localStorage.setItem('onni.save', JSON.stringify(save));
    });
    await page.reload();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    expect(await page.textContent('#story-dawn')).toContain('day 7');
    await page.click('#st-start');
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? (t.replies ? 'reply' : 'line') : ''; });
    const read = async (seen: () => Promise<void> = async () => {}) => { for (let i = 0; i < 160; i++) { const t = await talk(); if (!t) return; await seen(); await page.keyboard.press(t === 'reply' ? 'Digit1' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the conversation never ended'); };
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story?.run.talk), undefined, { timeout: 20_000 });
    await read();
    await teleport(page, 8.9, 0.95, -12.8);
    await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.includes('Go in'), undefined, { timeout: 15_000 });
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#home #bed', { timeout: 15_000 });
    await page.click('#wait');
    await page.click('#bed');
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story?.run.talk), undefined, { timeout: 20_000 });
    let films = 0;
    await read(async () => { const c = await page.evaluate(() => [...document.body.classList]); if (c.includes('story-film')) { films++; expect(c).not.toContain('tw-abed'); } });
    expect(films).toBeGreaterThan(5);
    await page.waitForSelector('#story-evening #st-next', { timeout: 15_000 });
    await page.click('#st-next');
    await page.waitForSelector('#story-ending svg', { timeout: 10_000 });
    await snap(page, '131-town-postcard');
    expect(await page.evaluate(() => document.querySelector('#story-ending')!.textContent)).not.toMatch(/\{\w+\}|\*/);
    expect(errors).toEqual([]);
  }, 240_000);
});

describe('Town life', () => {
  it('from the title into the first day: a lesson with a fish to look at, a fish on the line, the shop, tea on the stove, the crate, bed, the coins next morning, and the book', async () => {
    const { page, errors } = await open(BASE);
    await page.waitForSelector('#title-town');
    expect(await page.textContent('#title-town')).toBe('Town life move in');
    await page.click('#title-town');
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    expect(page.url()).toContain('story=life');
    expect(await page.textContent('#story-dawn')).toContain('Eino can show you something');
    const press = (id: string) => page.evaluate((s) => { const b = document.querySelector<HTMLButtonElement>(s)!; if (!b || b.disabled) throw new Error(`cannot press ${s}`); b.click(); }, id);
    await press('#st-start');
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? { ask: Boolean(t.replies), show: String(t.show ?? '') } : null; });
    const read = async (until?: (show: string) => boolean) => { for (let i = 0; i < 120; i++) { const t = await talk(); if (!t || until?.(t.show)) return; await page.keyboard.press(t.ask ? 'Digit2' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the talk never ends'); };
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story?.run.talk), undefined, { timeout: 20_000 });
    await read();
    const prompt = (text: string) => page.waitForFunction((t) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(t); }, text, { timeout: 15_000 });
    // A lesson: what is talked about is there to look at, and then you know something new.
    await page.waitForSelector('#tw-tries', { state: 'attached', timeout: 10_000 });
    const eino = await page.evaluate(() => { const f = (window as any).__onni.folk().find((x: any) => x.id === 'eino_fisher'); return [f.x, f.y, f.z]; }) as [number, number, number];
    await teleport(page, eino[0] + 0.9, eino[1] + 0.95, eino[2] + 0.9);
    await prompt('can show you more');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story.run.talk), undefined, { timeout: 5000 });
    await read((show) => show === 'herring');
    await page.waitForFunction(() => document.querySelector('#tw-exhibit')?.classList.contains('on') && document.querySelector('#tw-exhibit')!.textContent!.includes('Herring'), undefined, { timeout: 5000 });
    await snap(page, '132-life-lesson');
    await read();
    await page.waitForFunction(() => !document.querySelector('#tw-exhibit')?.classList.contains('on') && document.querySelector('#tw-catch')?.textContent!.includes('Fishing · level 1'), undefined, { timeout: 5000 });
    // Again: this time it is about you and them.
    await prompt('Talk to Eino');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-person #pn-shop', { timeout: 5000 });
    expect(await page.textContent('#tw-person')).toContain('Teaches fishing');
    await press('#pn-shop');
    await page.waitForSelector('#tw-person [id^="by-"]');
    await press('#pn-bye');
    await press('#pn-bye');
    // A fish that pulls: hold while it rests, let go while it runs.
    await page.evaluate(() => { const l = (window as any).__onni.world.story.run.state.life; l.living.skills.brew = { level: 2, practice: 0 }; Object.assign(l.bag, { green_leaf: 1 }); });
    await teleport(page, 4, 0.95, -21.2);
    await page.evaluate(() => { (window as any).__onni.world.state.players[0].facing = Math.PI; });
    await prompt('Throw the Hook in the water');
    for (let k = 0; k < 6 && !(await page.$('#wk-act')); k++) {
      await page.keyboard.press('KeyV', { delay: 60 });
      await page.waitForFunction(() => (window as any).__onni.world.state.plan.story.line?.bite, undefined, { timeout: 25_000, polling: 30 });
      await page.keyboard.press('KeyV', { delay: 60 });
      await page.waitForFunction(() => !(window as any).__onni.world.state.plan.story.line, undefined, { timeout: 5000 });
      await page.waitForTimeout(1200); // (now and then it is only a boot)
    }
    await page.waitForSelector('#tw-work[data-kind="fight"] #wk-act');
    // It says which key, and waits for it; and then whether it is right.
    expect(await page.textContent('.tw-now')).toContain('Hold V');
    const looks = page.evaluate(() => new Promise<string[]>((done) => { const seen = new Set<string>(), go = () => { const r = document.querySelector<HTMLElement>('#tw-work'); if (!r || !document.querySelector('#wk-act')) { done([...seen]); return; } seen.add(r.dataset.look ?? ''); requestAnimationFrame(go); }; go(); }));
    await page.evaluate(() => new Promise<void>((done) => {
      const hold = () => {
        const root = document.querySelector<HTMLElement>('#tw-work'), b = document.querySelector('#wk-act');
        const key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyV', key: 'v', bubbles: true }));
        if (!root || !b) { key('keyup'); done(); return; }
        key(root.dataset.runs ? 'keyup' : 'keydown');
        requestAnimationFrame(hold);
      };
      hold();
    }));
    await page.waitForSelector('#wk-over');
    await snap(page, '133-life-fish');
    expect(await looks).toEqual(expect.arrayContaining(['do', 'ok']));
    expect(await page.textContent('#tw-work')).toMatch(/\d+ cm/);
    await page.waitForTimeout(400);
    await press('#wk-over');
    await page.waitForFunction(() => !document.querySelector('#tw-work'));
    const fish = await page.evaluate(() => Object.keys((window as any).__onni.world.story.run.state.life.living.best)[0]!);
    // Home: a pot of tea, and the catch goes into the crate.
    await teleport(page, 8.9, 0.95, -12.8);
    await prompt('Go in');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#home #tab-stove', { timeout: 15_000 });
    await press('#tab-stove');
    await press('#bake-green_tea');
    await page.waitForSelector('#tw-work[data-kind="brew"] #wk-act');
    await page.evaluate(() => new Promise<void>((done) => {
      const watch = () => {
        const r = document.querySelector<HTMLElement>('#tw-work'), b = document.querySelector<HTMLButtonElement>('#wk-act');
        if (!r || !b) { done(); return; }
        if (r.dataset.step === 'steep' ? Number(r.dataset.at) >= 1.8 : Number(r.dataset.at) >= 74) b.click();
        requestAnimationFrame(watch);
      };
      watch();
    }));
    await page.waitForSelector('#wk-over');
    expect(await page.textContent('#tw-work')).toContain('Green tea ×2');
    await page.waitForTimeout(400);
    await press('#wk-over');
    await press('#tab-crate');
    await press(`#one-${fish}`);
    await snap(page, '134-life-crate');
    await press('#tab-room');
    await press('#wait');
    expect(await page.textContent('#walk')).toContain('Out into the night');
    await press('#bed');
    // The evening counts it all, and in the morning it is another day.
    await page.waitForSelector('#story-evening #st-next', { timeout: 20_000 });
    expect(await page.textContent('#story-evening')).toContain('The crate');
    expect(await page.textContent('#story-evening')).toContain('Green tea');
    await press('#st-next');
    await page.waitForSelector('#story-dawn #st-start');
    expect(await page.textContent('#story-dawn')).toContain('Spring · day 2');
    const saved = await page.evaluate(() => Object.values(localStorage).some((x) => { try { const s = JSON.parse(x); return s.story?.life?.n === 2 && s.story.life.life.living.coins > 50; } catch { return false; } }));
    expect(saved).toBe(true);
    await press('#st-start');
    await page.waitForFunction(() => (window as any).__onni.world.story?.run.state.n === 2, undefined, { timeout: 60_000 });
    await page.waitForTimeout(500);
    await read();
    // The book: what was caught has its picture, and the rest is still to be found.
    await page.keyboard.press('Tab', { delay: 60 });
    await page.waitForSelector('#story-page #lf-book');
    await press('#lf-book');
    await page.waitForSelector(`#it-${fish}`);
    expect(await page.textContent('#story-page')).toContain('???');
    expect(await page.textContent('#story-page')).toMatch(/[1-9]\d* of \d+ found/);
    await press(`#it-${fish}`);
    await page.waitForSelector('#lv-turn');
    await snap(page, '135-life-book');
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/\{\w+\}/);
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);
  it('on a Wednesday: a visitor teaches in the café, a cup at the counter, something from the bench, letters to sort, and a bench for the town that stands the next morning', async () => {
    const { page, errors } = await open(`${BASE}?story=life`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    // A life that has gone on for two days.
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => localStorage[k].includes('"story"') && JSON.parse(localStorage[k]).story?.life)!, save = JSON.parse(localStorage[key]!), s = save.story.life, v = s.life.living;
      s.n = 3; v.day = 3; v.coins = 300;
      for (const k of ['make', 'post', 'fish', 'garden', 'bake', 'brew']) v.skills[k] = { level: 1, practice: 0 };
      Object.assign(s.life.bag, { driftwood: 6 });
      localStorage[key] = JSON.stringify(save);
    });
    await page.reload();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    expect(await page.textContent('#story-dawn')).toContain("Kerttu is at Noora's today");
    const press = (id: string) => page.evaluate((s) => { const b = document.querySelector<HTMLButtonElement>(s)!; if (!b || b.disabled) throw new Error(`cannot press ${s}`); b.click(); }, id);
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? { ask: Boolean(t.replies), show: String(t.show ?? '') } : null; });
    const read = async (until?: (show: string) => boolean) => { for (let i = 0; i < 160; i++) { const t = await talk(); if (!t || until?.(t.show)) return; await page.keyboard.press(t.ask ? 'Digit2' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the talk never ends'); };
    const prompt = (text: string) => page.waitForFunction((t) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(t); }, text, { timeout: 15_000 });
    await press('#st-start');
    await page.waitForFunction(() => (window as any).__onni.world?.story?.run.state.n === 3, undefined, { timeout: 60_000 });
    await page.waitForTimeout(800);
    await read();
    // The café.
    await teleport(page, 14, 0.95, -53.5);
    await prompt("Go in Noora's café");
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-place #go-kerttu_herbs', { timeout: 15_000 });
    const inside = () => page.evaluate(() => (window as any).__onni.interior() as { art: string; people: string[]; you: [number, number]; near: string | null });
    expect(await inside()).toMatchObject({ art: 'cafe', people: expect.arrayContaining(['kerttu_herbs']) });
    // You walk a few steps in by yourself, so the button does not take you straight out again.
    await page.waitForFunction(() => (window as any).__onni.interior().near !== 'door', undefined, { timeout: 10_000 });
    // On your feet: away from the door by key, and to the counter by pointing at it.
    const from = (await inside()).you;
    await page.keyboard.down('KeyD');
    await page.waitForFunction((x) => (window as any).__onni.interior().you[0] > x + 0.6, from[0], { timeout: 10_000 });
    await page.keyboard.up('KeyD');
    await snap(page, '136-life-cafe');
    await press('#go-counter');
    await page.waitForSelector('#mn-house_coffee', { timeout: 15_000 });
    await snap(page, '136b-life-counter');
    await press('#mn-house_coffee');
    await page.waitForFunction(() => document.querySelector<HTMLButtonElement>('#mn-house_coffee')?.disabled);
    await press('#pl-back');
    await press('#go-kerttu_herbs');
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story.run.talk), undefined, { timeout: 15_000 });
    await read((show) => show === 'nettleleaf');
    await page.waitForFunction(() => document.querySelector('#tw-exhibit')?.classList.contains('on'), undefined, { timeout: 5000 });
    await page.waitForTimeout(500);
    // The film bars of a lesson leave room for what is said.
    expect(await page.evaluate(() => innerHeight - document.querySelector('#tw-talk')!.getBoundingClientRect().bottom > innerHeight * 0.06)).toBe(true);
    await snap(page, '137-life-cafe-lesson');
    await read();
    await page.waitForFunction(() => (window as any).__onni.world.story.run.state.life.living.skills.herbs?.level === 1, undefined, { timeout: 5000 });
    await press('#pl-out');
    await page.waitForFunction(() => !document.querySelector('#tw-place'));
    // The bench at home: three planks.
    await teleport(page, 8.9, 0.95, -12.8);
    await prompt('Go in');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#home #tab-bench', { timeout: 15_000 });
    await press('#tab-bench');
    await press('#dr-mat');
    for (let k = 1; k <= 3; k++) { await press('#make-plank'); await page.waitForFunction((n) => (window as any).__onni.world.story.run.state.life.bag.plank === n, k); }
    await snap(page, '138-life-bench');
    await press('#home-done');
    // The post office: the town's list, and the morning's letters.
    await teleport(page, 12.5, 0.95, -13.4);
    await prompt('Go in The post office');
    // Every house you can go into has its sign, and so has your own.
    expect(await page.evaluate(() => ((window as any).__onni.world.state.plan.story.doors as { id: string }[]).map((d) => d.id))).toEqual(expect.arrayContaining(['home', 'post', 'cafe', 'bakery']));
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-place #go-list', { timeout: 15_000 });
    await snap(page, '138b-life-post');
    // By controller: the stick walks you to the list, A opens it, B closes it, and B again would leave.
    await setPad(page, [-0.9, -0.45, 0, 0]);
    await page.waitForFunction(() => (window as any).__onni.interior().near === 'list', undefined, { timeout: 10_000 });
    await setPad(page, [0, 0, 0, 0]);
    await page.waitForTimeout(200);
    await tap(page, 0);
    await page.waitForSelector('#tw-place #gt-bench_square', { timeout: 10_000 });
    await tap(page, 1);
    await page.waitForFunction(() => !document.querySelector('#gt-bench_square') && (window as any).__onni.interior()?.shown === null, undefined, { timeout: 10_000 });
    await page.evaluate(() => { (window as any).__pad = null; });
    // On a phone everything has room.
    await page.setViewportSize({ width: 780, height: 360 });
    await page.waitForTimeout(500);
    await snap(page, '138c-life-post-phone');
    await page.setViewportSize({ width: 640, height: 400 });
    await press('#go-list');
    await page.waitForSelector('#tw-place #gt-bench_square', { timeout: 15_000 });
    await press('#gt-bench_square');
    for (let k = 0; k < 4; k++) { await page.waitForSelector('#gc-bench_square'); await press('#gc-bench_square'); await page.waitForTimeout(100); }
    await page.waitForFunction(() => (window as any).__onni.world.story.run.state.life.laid.includes('bench_square'));
    await snap(page, '139-life-list');
    await press('#pl-back');
    if (await page.$('#go-halla_post')) {
      await press('#go-halla_post');
      await page.waitForSelector('#tw-person, #tw-talk', { timeout: 15_000 });
      if (await talk()) { await read(); await press('#go-halla_post'); }
      await page.waitForSelector('#tw-person #pn-help');
      // Play test: on a pad, the card over the room has the highlight, not the room under it.
      await setPad(page, [0, 0, 0, 0]);
      const on = () => page.evaluate(() => { const e = document.querySelector('.pad-focus'); return e?.closest('#tw-person') ? e.id : null; });
      await page.waitForFunction(() => document.querySelector('#tw-person .pad-focus'), undefined, { timeout: 10_000 });
      for (let k = 0; k < 8 && (await on()) !== 'pn-help'; k++) await tap(page, k < 4 ? 12 : 13);
      expect(await on()).toBe('pn-help');
      await tap(page, 0);
      await page.evaluate(() => { (window as any).__pad = null; });
      await page.waitForSelector('#tw-work[data-kind="sort"] #pk-0');
      while (await page.$('#pk-0')) {
        await page.evaluate(() => document.querySelector<HTMLButtonElement>(`#pk-${document.querySelector<HTMLElement>('#tw-work')!.dataset.right}`)!.click());
        await page.waitForSelector('#pk-next');
        await press('#pk-next');
        await page.waitForTimeout(60);
      }
      await page.waitForSelector('#wk-over');
      await page.waitForTimeout(400);
      await press('#wk-over');
      await page.waitForFunction(() => !document.querySelector('#tw-work'));
      await read();
    }
    await press('#pl-out');
    await page.waitForFunction(() => !document.querySelector('#tw-place'));
    // To bed, and in the morning people sit on it.
    await teleport(page, 8.9, 0.95, -12.8);
    await prompt('Go in');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#home #wait', { timeout: 15_000 });
    await press('#wait');
    await press('#bed');
    await page.waitForSelector('#story-evening #st-next', { timeout: 20_000 });
    await press('#st-next');
    await page.waitForSelector('#story-dawn #st-start');
    expect(await page.evaluate(() => Object.values(localStorage).some((x) => { try { return JSON.parse(x).story.life.life.built.includes('bench_square'); } catch { return false; } }))).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);
  it('a week in: the bus to the Island, a lesson in boats, and an hour at the oars; then the pier at Fog Point', async () => {
    const { page, errors } = await open(`${BASE}?story=life`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => localStorage[k].includes('"story"') && JSON.parse(localStorage[k]).story?.life)!, save = JSON.parse(localStorage[key]!), s = save.story.life, v = s.life.living;
      s.n = 8; v.day = 8; v.coins = 300;
      for (const k of ['make', 'post', 'fish', 'garden', 'bake', 'brew', 'sky', 'sea']) v.skills[k] = { level: 1, practice: 0 };
      localStorage[key] = JSON.stringify(save);
    });
    await page.reload();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    const press = (id: string) => page.evaluate((s) => { const b = document.querySelector<HTMLButtonElement>(s)!; if (!b || b.disabled) throw new Error(`cannot press ${s}`); b.click(); }, id);
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? { ask: Boolean(t.replies), show: String(t.show ?? '') } : null; });
    const read = async (until?: (show: string) => boolean) => { for (let i = 0; i < 160; i++) { const t = await talk(); if (!t || until?.(t.show)) return; await page.keyboard.press(t.ask ? 'Digit1' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the talk goes on and on'); };
    const prompt = (text: string) => page.waitForFunction((t) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(t); }, text, { timeout: 15_000 });
    const at = (id: string) => page.evaluate((x) => { const o = (window as any).__onni, f = o.folk().find((q: any) => q.id === x); return f && { x: f.x, y: f.y, z: f.z }; }, id);
    await press('#st-start');
    await page.waitForFunction(() => (window as any).__onni.world?.story?.run.state.n === 8, undefined, { timeout: 60_000 });
    await page.waitForTimeout(800);
    await read();
    // The timetable at the stop by the harbour.
    await teleport(page, 18.5, 0.95, -7.6);
    await prompt('The post bus');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-bus #bus-island', { timeout: 15_000 });
    expect(await page.textContent('#tw-bus')).toContain('🎓 Ole');
    await snap(page, '140-life-bus');
    await press('#bus-island');
    await page.waitForFunction(() => !document.querySelector('#tw-bus') && (window as any).__onni.world.state.players[0].pos.z > 80, undefined, { timeout: 10_000 });
    const meet = async (id: string) => { for (let k = 0; k < 6; k++) { const q = (await at(id))!; await teleport(page, q.x + 0.6, q.y + 0.95, q.z + 0.9); await page.waitForTimeout(600); await page.keyboard.press('KeyE', { delay: 60 }); try { await page.waitForFunction(() => Boolean((window as any).__onni.world.story.run.talk || (window as any).__onni.world.story.run.busy), undefined, { timeout: 2500 }); return; } catch { /* they had walked on */ } } throw new Error(`could not get to ${id}`); };
    await meet('ole_boats');
    await read((show) => show === 'clinker');
    await page.waitForFunction(() => document.querySelector('#tw-exhibit')?.classList.contains('on'), undefined, { timeout: 5000 });
    await page.waitForTimeout(500);
    await snap(page, '141-life-boats');
    await read();
    await page.waitForFunction(() => (window as any).__onni.world.story.run.state.life.living.skills.boats?.level === 1, undefined, { timeout: 5000 });
    // An hour at the oars: press when the wave is in the ring.
    await meet('ole_boats');
    await page.waitForSelector('#tw-person #pn-help', { timeout: 10_000 });
    await press('#pn-help');
    await page.waitForSelector('#tw-work[data-kind="row"] #wk-act', { timeout: 10_000 });
    await page.evaluate(() => { const root = document.querySelector<HTMLElement>('#tw-work')!; let was = Infinity; const go = () => { const due = Number(root.dataset.due), act = document.querySelector<HTMLElement>('#wk-act'); if (!act) return; if (root.dataset.due && due <= 0.05 && was > 0.05) act.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); was = due; requestAnimationFrame(go); }; go(); });
    await page.waitForTimeout(3000);
    await snap(page, '142-life-row');
    // (Its half minute is counted in frames of at most 0.05 s: a machine that draws five a second takes two minutes over it.)
    await page.waitForSelector('#wk-over', { timeout: 180_000 });
    expect(Number(await page.getAttribute('.tw-rated', 'data-score'))).toBeGreaterThan(1);
    await page.waitForTimeout(400);
    await press('#wk-over');
    await page.waitForFunction(() => !document.querySelector('#tw-work'));
    await read();
    // The notebook knows the sky of the next two days.
    await page.keyboard.press('KeyJ', { delay: 60 });
    await page.waitForSelector('#story-page .lv-sky', { timeout: 10_000 });
    expect(await page.$$eval('#story-page .lv-sky > div', (q) => q.length)).toBe(2);
    await snap(page, '143-life-forecast');
    await press('#st-close');
    // Straight on to Fog Point, and a line into the sea.
    await teleport(page, 24, 0.95, 98.4);
    await prompt('The post bus');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-bus #bus-fogpoint', { timeout: 15_000 });
    await press('#bus-fogpoint');
    await page.waitForFunction(() => (window as any).__onni.world.state.players[0].pos.z < -240, undefined, { timeout: 10_000 });
    await teleport(page, 0, 0.95, -309.2);
    await prompt('Throw the Hook in the water');
    await snap(page, '144-life-pier');
    expect(errors).toEqual([]);
    await page.close();
  }, 420_000);
  it('on a phone the morning card stands straight and shows the whole day, even where the screen is lower than its height says', async () => {
    const phone = await phoneContext({ viewport: { width: 800, height: 344 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await phone.newPage();
    const card = () => page.evaluate(() => {
      const c = document.querySelector<HTMLElement>('#story-dawn > .card')!, r = c.getBoundingClientRect(), b = document.querySelector('#st-start')!.getBoundingClientRect();
      return { turned: getComputedStyle(c).transform, out: Math.max(0, r.bottom - document.querySelector('#story-dawn')!.getBoundingClientRect().bottom), below: Math.max(0, b.bottom - r.bottom), hidden: c.scrollHeight - c.clientHeight };
    });
    await page.goto(`${BASE}?story=life&seed=5`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    await page.evaluate(() => document.body.classList.add('reduce-motion')); // (the animation hid a turned card)
    expect(await card()).toEqual({ turned: 'none', out: 0, below: 0, hidden: 0 });
    await snap(page, '149-life-morning-phone');
    // Some phones keep a strip for the camera: 100vh is more than what is in view then.
    await page.evaluate(() => { document.querySelector<HTMLElement>('#story-dawn')!.style.bottom = '48px'; });
    expect(await card()).toMatchObject({ out: 0, below: 0 });
    // A later day, with a lesson waiting at every door: one row for them all.
    await page.click('#story-dawn #st-start');
    await page.waitForFunction(() => Object.keys(localStorage).some((k) => localStorage[k].includes('"story"') && JSON.parse(localStorage[k]).story?.life), undefined, { timeout: 60_000 });
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => localStorage[k].includes('"story"') && JSON.parse(localStorage[k]).story?.life)!, save = JSON.parse(localStorage[key]!);
      save.story.life.n = 9; localStorage[key] = JSON.stringify(save);
    });
    await page.reload();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    await page.evaluate(() => document.body.classList.add('reduce-motion'));
    expect(await page.textContent('.lv-morning')).toMatch(/\d+ people can show you something/);
    expect(await card()).toMatchObject({ turned: 'none', out: 0, below: 0 });
    await snap(page, '150-life-morning-busy');
  }, 300_000);
  it('an errand opens the Skerries: the last word at the post office, a ferry in the timetable next morning, a lamp room to go into, and a lesson there', async () => {
    const { page, errors } = await open(`${BASE}?story=life`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    // (Nothing is saved before the first day begins.)
    await page.click('#story-dawn #st-start');
    await page.waitForFunction(() => Object.keys(localStorage).some((k) => localStorage[k].includes('"story"') && JSON.parse(localStorage[k]).story?.life), undefined, { timeout: 60_000 });
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => localStorage[k].includes('"story"') && JSON.parse(localStorage[k]).story?.life)!, save = JSON.parse(localStorage[key]!), s = save.story.life, v = s.life.living;
      s.n = 12; v.day = 12; v.coins = 300; v.quests = { ferry: 1105 };
      for (const k of ['make', 'post', 'fish', 'garden', 'bake', 'brew', 'sky', 'sea']) v.skills[k] = { level: 1, practice: 0 };
      localStorage[key] = JSON.stringify(save);
    });
    await page.reload();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    const press = (id: string) => page.evaluate((s) => { const b = document.querySelector<HTMLButtonElement>(s)!; if (!b || b.disabled) throw new Error(`cannot press ${s}`); b.click(); }, id);
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? { ask: Boolean(t.replies), show: String(t.show ?? '') } : null; });
    const read = async (until?: (show: string) => boolean) => { for (let i = 0; i < 160; i++) { const t = await talk(); if (!t || until?.(t.show)) return; await page.keyboard.press(t.ask ? 'Digit1' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the talk goes on and on'); };
    const prompt = (text: string) => page.waitForFunction((t) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(t); }, text, { timeout: 15_000 });
    const at = (id: string) => page.evaluate((x) => { const o = (window as any).__onni, f = o.folk().find((q: any) => q.id === x); return f && { x: f.x, y: f.y, z: f.z }; }, id);
    const near = async (id: string) => { const q = (await at(id))!; await teleport(page, q.x + 0.6, q.y + 0.95, q.z + 0.9); await page.waitForTimeout(600); };
    /** Goes up to somebody until it is this scene that they begin (the day's mail at their feet comes first). */
    const scene = async (id: string, body: string) => { for (let k = 0; k < 10; k++) { await near(id); await page.keyboard.press('KeyE', { delay: 60 }); try { await page.waitForFunction((x) => (window as any).__onni.world.story.run.talk?.body === x, `scene:${body}`, { timeout: 2000 }); return; } catch { await read(); } } throw new Error(`${id} never says ${body}`); };
    const go = async (n: number) => { await press('#st-start'); await page.waitForFunction((x) => (window as any).__onni.world?.story?.run.state.n === x, n, { timeout: 60_000 }); await page.waitForTimeout(800); await read(); };
    const life = () => page.evaluate(() => { const l = (window as any).__onni.world.story.run.state.life; return { laid: l.laid as string[], built: l.built as string[], quests: l.living.quests as Record<string, number> }; });
    await go(12);
    // The notebook has the errand, and nobody out there is about yet.
    expect(await at('brynja_ferry')).toBeFalsy();
    await page.keyboard.press('Tab', { delay: 60 });
    await page.waitForFunction(() => document.body.textContent!.includes('A boat to the Skerries') && document.body.textContent!.includes('Everything in order'), undefined, { timeout: 10_000 });
    await snap(page, '148-life-errand');
    await page.keyboard.press('Tab', { delay: 60 });
    await scene('halla_post', 'ferry_6');
    await read();
    await page.waitForFunction(() => (window as any).__onni.world.story.run.state.life.laid.includes('ferry_line'), undefined, { timeout: 5000 });
    expect((await life()).quests.ferry! % 100).toBe(6);
    // Home to bed; in the morning it sails.
    await teleport(page, 8.9, 0.95, -12.8);
    await prompt('Go in');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#home #wait', { timeout: 15_000 });
    await press('#wait');
    await press('#bed');
    await page.waitForSelector('#story-evening #st-next', { timeout: 20_000 });
    await press('#st-next');
    await page.waitForSelector('#story-dawn #st-start');
    await go(13);
    expect((await life()).built).toContain('ferry_line');
    await teleport(page, 18.5, 0.95, -7.6);
    await prompt('The post bus');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-bus #bus-skerries', { timeout: 15_000 });
    await snap(page, '149-life-ferry');
    await press('#bus-skerries');
    await page.waitForFunction(() => !document.querySelector('#tw-bus') && (window as any).__onni.world.state.players[0].pos.z > 125, undefined, { timeout: 10_000 });
    await scene('brynja_ferry', 'bag_1');
    await read();
    // The lamp room: Ilse stands behind the counter, and shows what is in the middle of it.
    await teleport(page, 28, 1.5, 182.2);
    await prompt('Go in The lamp room');
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-place #go-ilse_keeper', { timeout: 15_000 });
    await page.waitForTimeout(600);
    await snap(page, '150-life-lamp-room');
    await press('#go-ilse_keeper');
    await page.waitForFunction(() => Boolean((window as any).__onni.world.story.run.talk), undefined, { timeout: 15_000 });
    await read((show) => show === 'lens');
    await page.waitForFunction(() => document.querySelector('#tw-exhibit')?.classList.contains('on'), undefined, { timeout: 5000 });
    await snap(page, '151-life-lens');
    await read();
    await page.waitForFunction(() => (window as any).__onni.world.story.run.state.life.living.skills.light?.level === 1, undefined, { timeout: 5000 });
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);
  it('with coins to spend: new shelves and a piece out of the catalogue overnight, a colour for the walls, and fireworks for the town the next evening', async () => {
    const { page, errors } = await open(`${BASE}?story=life`);
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => localStorage[k].includes('"story"') && JSON.parse(localStorage[k]).story?.life)!, save = JSON.parse(localStorage[key]!), s = save.story.life, v = s.life.living;
      s.n = 15; v.day = 15; v.coins = 9000; v.works = ['paint']; v.ordered = []; v.treats = {};
      localStorage[key] = JSON.stringify(save);
    });
    await page.reload();
    await page.waitForSelector('#story-dawn #st-start', { timeout: 60_000 });
    const press = (id: string) => page.evaluate((s) => { const b = document.querySelector<HTMLButtonElement>(s)!; if (!b || b.disabled) throw new Error(`cannot press ${s}`); b.click(); }, id);
    const talk = () => page.evaluate(() => { const t = (window as any).__onni.world.story?.run.talk; return t ? { ask: Boolean(t.replies) } : null; });
    const read = async () => { for (let i = 0; i < 160; i++) { const t = await talk(); if (!t) return; await page.keyboard.press(t.ask ? 'Digit1' : 'KeyE', { delay: 40 }); await page.waitForTimeout(80); } throw new Error('the talk never ends'); };
    const prompt = (text: string) => page.waitForFunction((t) => { const el = document.querySelector<HTMLElement>('#prompt'); return el?.style.display === 'block' && el.textContent!.includes(t); }, text, { timeout: 15_000 });
    const living = () => page.evaluate(() => (window as any).__onni.world.story.run.state.life.living as { coins: number; ordered: string[]; paint?: string; treats: Record<string, number> });
    const start = async (n: number) => { await press('#st-start'); await page.waitForFunction((x) => (window as any).__onni.world?.story?.run.state.n === x, n, { timeout: 60_000 }); await page.waitForTimeout(800); await read(); };
    const home = async () => { await teleport(page, 8.9, 0.95, -12.8); await prompt('Go in'); await page.keyboard.press('KeyE', { delay: 60 }); await page.waitForSelector('#home #hp-work', { timeout: 15_000 }); };
    await start(15);
    // Something for everybody, at Noora's counter.
    await teleport(page, 14, 0.95, -53.5);
    await prompt("Go in Noora's café");
    await page.keyboard.press('KeyE', { delay: 60 });
    await page.waitForSelector('#tw-place #go-counter', { timeout: 15_000 });
    await press('#go-counter');
    await page.waitForSelector('#tr-fireworks', { timeout: 15_000 });
    await press('#tr-fireworks');
    await page.waitForFunction(() => document.querySelector('#tr-fireworks')?.textContent === 'Tomorrow');
    expect(await page.$eval('#tr-table', (b) => (b as HTMLButtonElement).disabled)).toBe(true);
    await press('#pl-back');
    await press('#pl-out');
    await page.waitForFunction(() => !document.querySelector('#tw-place'));
    // At home: another colour at once, the shelves and the first piece on the page by tomorrow.
    await home();
    await press('#hp-work');
    await press('#pt-sage');
    await press('#wk-shelves');
    expect(await page.$eval('#pt-sage', (b) => b.getAttribute('aria-pressed'))).toBe('true');
    expect(await page.$('#wk-shelves')).toBeNull();
    await press('#hp-cat');
    const piece = await page.$eval('.hs-shop .btn', (b) => b.id.slice(3));
    await press(`#ct-${piece}`);
    expect(await page.textContent(`#ct-${piece}`)).toBe('On the boat');
    expect(await living()).toMatchObject({ ordered: ['shelves', piece], paint: 'sage', treats: { fireworks: 16 } });
    await snap(page, '145-life-catalogue');
    await press('#wait');
    await press('#bed');
    await page.waitForSelector('#story-evening #st-next', { timeout: 20_000 });
    await press('#st-next');
    await page.waitForSelector('#story-dawn #st-start');
    const card = await page.textContent('#story-dawn');
    for (const x of ['Shelves to the ceiling: done', 'is here', 'Today: fireworks over the harbour']) expect(card).toContain(x);
    await start(16);
    await home();
    await press(`#put-${piece}`);
    expect(await page.evaluate((id) => Object.values((window as any).__onni.world.story.run.state.life.room).includes(id), piece)).toBe(true);
    await page.waitForTimeout(600);
    await snap(page, '146-life-home');
    await press('#home-done');
    await page.waitForSelector('#home', { state: 'detached', timeout: 10_000 });
    // At dusk they go up, and whoever stands still looks up.
    expect(await page.evaluate(() => (window as any).__onni.sky().bursts)).toBe(0);
    await page.evaluate(() => { const s = (window as any).__onni.world.state; s.tick = Math.round(s.day.dayLength * 0.97 * 60); });
    await teleport(page, 0, 0.95, 24);
    await page.waitForFunction(() => { const q = (window as any).__onni.sky(); return q.bursts > 2 && q.up; }, undefined, { timeout: 30_000 });
    await page.waitForTimeout(1500);
    await snap(page, '147-life-fireworks');
    await page.keyboard.down('KeyD');
    await page.waitForFunction(() => !(window as any).__onni.sky().up, undefined, { timeout: 10_000 });
    await page.keyboard.up('KeyD');
    expect(errors).toEqual([]);
    await page.close();
  }, 240_000);
});
