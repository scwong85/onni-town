// Summarise the quick tuning runs (tests/balance/tune.ts): node tests/balance/tune-report.mjs [folder]
import { readdirSync, readFileSync } from 'node:fs';
const dir = process.argv[2] ?? 'docs/balance/tune';
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–');
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const rs = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  const ok = rs.filter((r) => !String(r.ended).startsWith('stalled'));
  const ends = ok.reduce((a, r) => ({ ...a, [r.ended]: (a[r.ended] ?? 0) + 1 }), {});
  console.log(`${f}: ${ok.length} rounds, won ${Math.round(100 * (ends.won ?? 0) / ok.length)}%  ${JSON.stringify(ends)}  score ${f1(avg(ok.map((r) => r.score)))}`);
  for (let d = 1; d <= 5; d++) {
    const ds = ok.flatMap((r) => r.days.filter((x) => x.day === d));
    if (!ds.length) continue;
    console.log(`  day ${d} (${ds.length}): met ${Math.round(100 * avg(ds.map((x) => (x.met ? 1 : 0))))}%  stars ${f1(avg(ds.map((x) => x.stars ?? x.warmth)))}/${f1(avg(ds.map((x) => x.target)))}  sunset +${f1(avg(ds.map((x) => x.extra ?? 0)))} −${f1(avg(ds.map((x) => x.lost ?? 0)))}  stale ${f1(avg(ds.map((x) => x.leftover)))}  coins ${Math.round(avg(ds.map((x) => x.coins)))} spent ${Math.round(avg(ds.map((x) => x.spent)))}  book ${f1(avg(ds.map((x) => x.book)))} pages ${f1(avg(ds.map((x) => x.pages)))}/${f1(avg(ds.map((x) => x.slots ?? NaN)))}`);
  }
}
