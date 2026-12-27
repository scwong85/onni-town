// node film.cjs W H outdir every shots.js ids...   (every=1: each frame; n: every nth is kept)
const L = require('./lib.cjs'), fs = require('fs'), path = require('path');
const [W, H, out, every, file, ...ids] = process.argv.slice(2), FPS = 30, { SHOTS } = require(path.resolve(file));
(async () => { const s = await L.start(+W, +H); try { for (const id of ids.length ? ids : Object.keys(SHOTS)) { try {
  const o = SHOTS[id], dir = `${out}/${id}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const t0 = Date.now();
  const [p, ok, done] = await L.open(s, o, id, file), t1 = Date.now(), N = Math.round(o.dur * FPS); let k = 0;
  for (let i = 0; i < N; i++) {
    const u = await p.evaluate(([t, ms, keep]) => { T.t = t; const c = document.querySelector('canvas'), draw = T.shot.card?.(T, innerWidth, innerHeight); const room = document.querySelector('#tw-place canvas, #home canvas'); window.__skip = !keep || Boolean(room) || Boolean(draw); window.__step(ms * (T.shot.speed ? T.shot.speed(t) : 1)); if (draw && keep) { const g = T.out.getContext('2d'); draw(g); return T.out.toDataURL('image/jpeg', 0.98).slice(23); } if (keep && T.shot.bubble) return T.bubble(T, c, T.shot.bubble).toDataURL('image/jpeg', 0.98).slice(23); return keep ? (room ?? c).toDataURL('image/jpeg', 0.98).slice(23) : null; }, [i / FPS, 1000 / FPS, i % +every === 0]);
    if (u) fs.writeFileSync(`${dir}/${String(k++).padStart(4, '0')}.jpg`, Buffer.from(u, 'base64'));
  }
  const info = await p.evaluate(() => JSON.stringify(T.W().state.players.map((q) => [q.courier, q.mode, ...['x', 'y', 'z'].map((a) => +q.pos[a].toFixed(1))])) + (T.note ? ' ' + JSON.stringify(T.note) : ''));
  console.log(id, ok, `${N}f open ${((t1 - t0) / 1000).toFixed(0)}s film ${((Date.now() - t1) / 1000).toFixed(0)}s`, info); await done();
} catch (e) { console.log(id, 'FAILED', String(e.message).slice(0, 300)); } } } finally { await s.close(); } })();
