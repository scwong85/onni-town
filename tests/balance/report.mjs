// Turns docs/balance/data/*.json (from `npm run balance`) into docs/balance/report.md, and writes
// docs/balance/data/stamps.json (the Stamp table the bots rank by on the next run).
// Plain JS on purpose: it only reads JSON, so it needs no build step.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const DATA = 'docs/balance/data';
const read = (f) => JSON.parse(readFileSync(`${DATA}/${f}`, 'utf8'));
const files = existsSync(DATA) ? readdirSync(DATA) : [];
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (x) => `${Math.round(x * 100)}%`;
const r1 = (x) => (Math.round(x * 10) / 10).toString();
const out = [];
const line = (s = '') => out.push(s);

line('# Balance report');
line();
line(`Made by \`npm run balance\` on ${new Date().toISOString().slice(0, 10)}. The plan, the targets and what the bots can't measure: \`docs/plans/balancing.md\`.`);
line();
line('The bots are stand-ins: they walk in time but steer by teleport, so treat differences between cells, not the absolute numbers, as the signal.');
line();

// ---- Rounds ----------------------------------------------------------------------------------------
const rounds = files.filter((f) => f.startsWith('rounds-')).flatMap(read);
const goodwill = rounds.filter((r) => !r.relaxed), relaxed = rounds.filter((r) => r.relaxed);
const couriers = [...new Set(rounds.map((r) => r.courier))];
const stalled = (r) => r.ended.startsWith('stalled');
const won = (all) => { const rs = all.filter((r) => !stalled(r)); return rs.length ? rs.filter((r) => r.ended === 'won').length / rs.length : NaN; };
const cell = (c, l, s) => goodwill.filter((r) => r.courier === c && r.level === l && r.skill === s);

if (rounds.length) {
  line('## Round wins');
  line();
  line(`Rounds per cell: ${cell(couriers[0], 0, 'typical').length}. Targets: typical A0 about 70%, strong A0 about 95%, strong A15 about 30%, couriers within ±10 points.`);
  line();
  const cols = [['typical', 0], ['typical', 5], ['typical', 10], ['typical', 15], ['strong', 0], ['strong', 15], ['weak', 0], ['weak', 15]];
  line(`| Courier | ${cols.map(([s, l]) => `${s} A${l}`).join(' | ')} | relaxed (typical A0) |`);
  line(`|---|${cols.map(() => '---').join('|')}|---|`);
  for (const c of couriers) {
    line(`| ${c} | ${cols.map(([s, l]) => pct(won(cell(c, l, s)))).join(' | ')} | ${pct(won(relaxed.filter((r) => r.courier === c)))} |`);
  }
  line();
  line('**How rounds ended** (all cells): ' + Object.entries(goodwill.reduce((a, r) => ({ ...a, [stalled(r) ? 'stalled' : r.ended]: (a[stalled(r) ? 'stalled' : r.ended] ?? 0) + 1 }), {})).map(([k, v]) => `${k} ${v}`).join(', ') + '.');
  line();

  const stalls = rounds.filter(stalled);
  if (stalls.length) {
    line(`**Bot stalls** (left out of the win rates): ${stalls.length}.`);
    for (const r of stalls.slice(0, 10)) line(`- ${r.courier} A${r.level} ${r.skill} seed ${r.seed}: ${r.ended.slice(9, 200)}`);
    line();
  }

  line('## Days (typical player, A0, all couriers)');
  line();
  line('| Day | Target met | Warmth / target | Deliveries | Coins earned | Coins spent | Goodwill change | Goodwill after | Late mail left again | Broken | Most waiting | Idle s | Book pages / slots (before the shop) |');
  line('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const days = goodwill.filter((r) => r.level === 0 && r.skill === 'typical').flatMap((r) => r.days);
  for (let d = 1; d <= 5; d++) {
    const ds = days.filter((x) => x.day === d);
    if (!ds.length) continue;
    line(`| ${d} | ${pct(mean(ds.map((x) => (x.met ? 1 : 0))))} | ${r1(mean(ds.map((x) => x.warmth)))} / ${r1(mean(ds.map((x) => x.target)))} | ${r1(mean(ds.map((x) => x.deliveries)))} | ${Math.round(mean(ds.map((x) => x.coins)))} | ${Math.round(mean(ds.map((x) => x.spent)))} | ${r1(mean(ds.map((x) => x.goodwill)))} | ${r1(mean(ds.map((x) => x.goodwillAfter)))} | ${r1(mean(ds.map((x) => x.leftover)))} | ${r1(mean(ds.map((x) => x.broken)))} | ${r1(mean(ds.map((x) => x.peakWaiting)))} | ${Math.round(mean(ds.map((x) => x.idle)))} | ${r1(mean(ds.map((x) => x.pages)))} / ${r1(mean(ds.map((x) => x.slots ?? NaN)))} |`);
  }
  line();
  line('## Days by level (typical player, all couriers): target met');
  line();
  line('| Level | Day 1 | Day 2 | Day 3 | Day 4 | Festival |');
  line('|---|---|---|---|---|---|');
  for (const l of [0, 5, 10, 15]) {
    const ds = goodwill.filter((r) => r.level === l && r.skill === 'typical').flatMap((r) => r.days);
    line(`| A${l} | ${[1, 2, 3, 4, 5].map((d) => { const x = ds.filter((q) => q.day === d); return x.length ? `${pct(mean(x.map((q) => (q.met ? 1 : 0))))} (${x.length})` : '–'; }).join(' | ')} |`);
  }
  line();
  line('## Odds as played');
  line();
  const all = goodwill.flatMap((r) => r.days);
  line(`- Black seals: on ${pct(mean(all.map((d) => (d.black ? 1 : 0))))} of days; gold seals on ${pct(mean(all.map((d) => (d.seal ? 1 : 0))))}.`);
  line(`- Rerolls bought: ${r1(mean(goodwill.map((r) => r.rerolls)))} a round. Legendaries seen in the shop: ${r1(mean(goodwill.map((r) => r.legendariesSeen)))} a round.`);
  line();
}

// ---- The Stamp table -------------------------------------------------------------------------------
const shards = files.filter((f) => /^stamps-\d+\.json$/.test(f)).flatMap(read);
if (shards.length && files.includes('baselines.json')) {
  const base = read('baselines.json');
  const rows = shards.map((s) => {
    const b = base[s.courier];
    const dw = mean(s.days.map((d, i) => d.warmth - b[i].warmth)), dc = mean(s.days.map((d, i) => d.coins - b[i].coins));
    const bw = mean(b.map((d) => d.warmth)) || 1, bc = mean(b.map((d) => d.coins)) || 1;
    // One number: the change in warmth, plus half the change in coins, each as a share of the courier's plain day.
    const value = dw / bw + 0.5 * (dc / bc);
    return { ...s, dw, dc, value, perPage: value / Math.max(1, s.pages) };
  }).sort((a, b) => b.perPage - a.perPage);
  writeFileSync(`${DATA}/stamps.json`, JSON.stringify(rows.map(({ id, perPage, value }) => ({ id, perPage, value }))));
  // A Stamp whose day is exactly a plain day acts on something the bot doesn't do (throws, glides, breakages,
  // pets at heel): "the bot can't see it", not weak. The median is over the ones it can see.
  const blind = (r) => Math.abs(r.dw) < 0.05 && Math.abs(r.dc) < 0.5;
  const book = rows.filter((r) => !r.skill && !r.keepsake && !r.flags && !blind(r));
  const med = [...book].sort((a, b) => a.perPage - b.perPage)[Math.floor(book.length / 2)]?.perPage ?? 0;
  line('## Stamps');
  line();
  line(`Each Stamp alone, on the same ${shards[0].days.length} days as a plain courier (days 2–4, a typical player). **Value** is the change in warmth plus half the change in coins, each as a share of a plain day; **per page** divides by its pages. Median per page (book Stamps without rule changes that the bot can measure): **${pct(med)}**. Target: none above about 2× the median, none near zero.`);
  line();
  line('| Stamp | Courier | Rarity | Pages | Δ warmth/day | Δ coins/day | Value | Per page | Note |');
  line('|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const note = r.keepsake ? 'Keepsake' : r.skill ? 'skill' : r.flags ? 'changes play: test by hand' : blind(r) ? 'bot can\'t measure: test by hand' : r.perPage > 2 * med && med > 0 ? '**strong**' : r.perPage < 0.25 * med ? '**weak**' : '';
    line(`| ${r.name} | ${r.courier} | ${r.rarity} | ${r.pages} | ${r1(r.dw)} | ${Math.round(r.dc)} | ${pct(r.value)} | ${pct(r.perPage)} | ${note} |`);
  }
  line();
  line('Baselines (plain courier, same days): ' + Object.entries(base).map(([c, ds]) => `${c} ${r1(mean(ds.map((d) => d.warmth)))} warmth, ${Math.round(mean(ds.map((d) => d.coins)))} coins`).join('; ') + '.');
  line();
}

writeFileSync('docs/balance/report.md', out.join('\n') + '\n');
console.log(`docs/balance/report.md: ${rounds.length} rounds, ${shards.length} Stamps`);
