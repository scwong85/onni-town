// Opens a shot: free play for the couriers (as in the first trailer), or a prepared day of Town life.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const DIST = path.join(__dirname, 'work/game/dist'), SAVE = path.join(__dirname, 'work/life-save.json');
const M = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const R = ['lighthouse', 'cafe', 'sauna', 'ferry_pier', 'bakery', 'ski_hill', 'coast_road', 'ferry_line', 'pass_road'];
exports.start = async (w, h) => {
  const server = http.createServer((q, r) => { let f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': M[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); });
  await new Promise((ok) => server.listen(0, ok));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  return { w, h, browser, port: server.address().port, close: async () => { await browser.close(); server.close(); } };
};
const clock = (plan) => {
  if (plan) window.__plan = plan; let now = 1000, q = [], n = 0; window.__real = performance.now.bind(performance);
  // Math.random is only used for looks; seed it so a shot is the same every time.
  let a = 7; Math.random = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32; };
  performance.now = () => now; window.requestAnimationFrame = (f) => { q.push(f); return ++n; };
  window.__step = (ms) => { now += ms; const r = q; q = []; for (const f of r) f(now); }; window.__pending = () => q.length;
};
const tick = (page, n = 1, ms = 50) => page.evaluate(([n, ms]) => { window.__skip = true; for (let i = 0; i < n; i++) window.__step(ms); window.__skip = false; }, [n, ms]);
/** Steps the game until `f` holds. */
const until = async (page, f, what, arg, tries = 160) => { for (let i = 0; i < tries; i++) { if (await page.evaluate(f, arg)) return; await tick(page, 2); await page.waitForTimeout(40); } throw new Error(`never: ${what}`); };
exports.tick = tick; exports.until = until;
const key = async (page, code) => { const k = { code, key: code.replace('Key', '').toLowerCase(), bubbles: true }; await page.evaluate((k) => window.dispatchEvent(new KeyboardEvent('keydown', k)), k); await tick(page, 2); await page.evaluate((k) => window.dispatchEvent(new KeyboardEvent('keyup', k)), k); await tick(page, 2); };
exports.key = key;
const click = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
const quiet = async (page) => { for (let i = 0; i < 150; i++) { const t = await page.evaluate(() => { const t = window.__onni.world.story.run.talk; return t ? (t.replies ? 'Digit1' : 'KeyE') : ''; }); if (!t) return; await key(page, t); await tick(page, 3); } throw new Error('the talk never ends'); };
exports.quiet = quiet;
const HIDE = 'body > *:not(canvas){visibility:hidden!important} body > * *{visibility:hidden!important}';

async function openLife(s, o, page) {
  const url = `http://localhost:${s.port}/?story=life&e2e=1&fx=1&seed=5${o.q ? `&${o.q}` : ''}`, dawn = () => Boolean(document.querySelector('#story-dawn #st-start'));
  if (!fs.existsSync(SAVE)) {
    await page.goto(url); await until(page, dawn, 'the first morning'); await click(page, '#st-start');
    await until(page, () => Object.values(localStorage).some((x) => x.includes('"story"') && JSON.parse(x).story?.life), 'a save');
    fs.writeFileSync(SAVE, await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage)))));
  }
  const store = JSON.parse(fs.readFileSync(SAVE, 'utf8')), k = Object.keys(store).find((x) => { try { return JSON.parse(store[x]).story?.life; } catch { return false; } }), save = JSON.parse(store[k]), st = save.story.life;
  const v = st.life.living; for (const x of ['make', 'post', 'fish', 'garden', 'bake', 'brew']) v.skills[x] = { level: 2, practice: 0 };
  o.life(st, st.life, v); v.day = st.n; store[k] = JSON.stringify(save);
  await page.addInitScript((x) => { for (const [k, y] of Object.entries(x)) localStorage.setItem(k, y); }, store);
  await page.goto(url); await until(page, dawn, 'the morning'); await page.addStyleTag({ content: HIDE }); await click(page, '#st-start');
  await until(page, (n) => window.__onni.world?.story?.run.state.n === n, 'the day', st.n);
  await tick(page, 10); await quiet(page);
  if (o.at) await page.evaluate(([x, y, z, f]) => { window.__onni.teleport(x, y, z); if (f !== undefined) window.__onni.world.state.players[0].facing = f; }, o.at);
  await tick(page, 6);
  if (o.enter) { await key(page, 'KeyE'); await until(page, () => Boolean(document.querySelector('#tw-place canvas, #home canvas')), 'the room'); await tick(page, 25); }
  if (o.steps) await o.steps({ page, tick: (n, ms) => tick(page, n, ms), until: (f, w, a) => until(page, f, w, a), key: (c) => key(page, c), click: (q) => click(page, q), quiet: () => quiet(page) });
  return page.evaluate(() => `life day ${window.__onni.world.story.run.state.n} ${window.__onni.world.state.plan.weather}`);
}
async function openFree(s, o, page) {
  await page.goto(`http://localhost:${s.port}/?mode=endless&fx=1&day=3600&seed=${o.seed ?? 7}&${o.q}`);
  await page.waitForFunction(() => window.__onni && window.__pending() > 0, undefined, { polling: 200, timeout: 30000 });
  await page.addStyleTag({ content: HIDE });
  await page.evaluate(() => document.querySelector('#start, .morning button, button.primary')?.click());
  for (let i = 0; i < 10 && !(await page.evaluate(() => window.__onni.session.started)); i++) { await page.evaluate(() => { window.dispatchEvent(new CustomEvent('onni:button', { detail: 2 })); window.__step(50); }); await page.waitForTimeout(150); }
  return page.evaluate((cast) => {
    const g = window.__onni, { sim } = g, w = g.host.world; if (!g.session.started) return 'NOT STARTED';
    cast.forEach((c, i) => {
      const info = { courier: c.courier, stamps: c.stamps ?? [], skills: c.skills ?? [], look: c.look ?? {}, rank: 5 };
      if (i) sim.addPlayer(w, c.courier, 5, i, info); else sim.setCourier(w, 0, info);
      w.state.players[i].drafts = []; sim.syncPets(w, i, c.pets ?? []);
      if (c.at) sim.teleportPlayer(w, i, { x: c.at[0], y: c.at[1], z: c.at[2] });
      if (c.face !== undefined) w.state.players[i].facing = c.face;
    });
    w.state.draftRound = 99; g.input.freeLook = true; return `${w.state.plan.weather}/${w.state.plan.event} players=${w.state.players.length}`;
  }, o.cast);
}
exports.open = async (s, o, id, file) => {
  const ctx = await s.browser.newContext({ viewport: { width: s.w, height: s.h }, serviceWorkers: 'block' }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERR', id, String(e.stack || e).slice(0, 400)));
  await page.addInitScript(clock, o.life ? null : { restored: R, teamRank: 5, ...(o.plan ?? {}) });
  const ok = o.life ? await openLife(s, o, page) : await openFree(s, o, page);
  await page.addScriptTag({ path: path.join(__dirname, 'page.js') }); await page.addScriptTag({ path: path.join(__dirname, file) });
  await page.evaluate((id) => { T.shot = SHOTS[id]; T.t = -1e-6; T.shot.setup?.(T); if (T.shot.tod !== undefined) window.__tod = T.shot.tod; if (T.shot.bot) { let t0 = null; window.__bot = (i, tick, w) => { if (!T.live) return T.shot.hold?.(i) ?? {}; t0 ??= tick; return T.shot.bot(i, tick - t0, w); }; } window.__step(16); }, id);
  for (let i = 0; i < (o.wait ?? 2); i++) { await page.evaluate(() => window.__step(100)); await page.waitForTimeout(350); }
  await page.evaluate((n) => { T.live = true; window.__skip = true; for (let i = 0; i < n; i++) window.__step(1000 / 30); window.__skip = false; }, Math.round((o.pre ?? 0.4) * 30));
  return [page, ok, () => ctx.close()];
};
