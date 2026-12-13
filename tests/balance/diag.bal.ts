import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { initPhysics } from '../../src/sim/physics';
import { ranking } from './grid';
import { playRound } from './roundBot';
beforeAll(async () => { await initPhysics(); });
it('diag', async () => {
  const rank = ranking();
  const out: string[] = [];
  const log = (x: string) => out.push(x);
  for (const c of (process.env.BAL_COURIERS ?? 'ronja,kai,siri').split(',')) {
    const r = await playRound(c, 0, 'typical', 1000, rank);
    log(`${c} ${r.ended} ${r.score} stamps: ${r.stamps.join(',')}`);
    for (const d of r.days) log(`  d${d.day} ${d.card.padEnd(16)} warmth ${d.warmth.toFixed(0).padStart(4)}/${d.target} deliv ${d.deliveries} broken ${d.broken} left ${d.leftover} idle ${d.idle.toFixed(0)} peak ${d.peakWaiting} coins ${d.coins} throws ${d.throws}`);
  }
  writeFileSync(process.env.BAL_OUT ?? '/tmp/diag.txt', out.join('\n') + '\n');
}, 600000);
