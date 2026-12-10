/**
 * M21 balance check: favours shouldn't move round win rates by more than about 5 points. The same rounds are
 * played by the typical bot twice, once taking every favour (and Hilda's letter) and once ignoring them.
 * Run: npx vitest run -c vitest.balance.config.ts favours
 */
import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { initPhysics } from '../../src/sim/physics';
import { ranking } from './grid';
import { playRound } from './roundBot';

const COURIERS = ['ronja', 'bruno', 'siri', 'wilma', 'kai'];
const LEVELS = [0, 5];
const SEEDS = Number(process.env.BAL_SEEDS ?? 8);

beforeAll(async () => { await initPhysics(); });

it('favours: win rates with and without', async () => {
  const rank = ranking();
  const rows: string[] = [];
  let worst = 0, offAll = 0, onAll = 0, n = 0;
  for (const c of COURIERS) for (const lv of LEVELS) {
    const res: Record<string, { won: number; favours: number; days: number }> = {};
    for (const mode of ['0', '1']) {
      process.env.BAL_FAVOURS = mode;
      const r = { won: 0, favours: 0, days: 0 };
      for (let i = 0; i < SEEDS; i++) {
        const rec = await playRound(c, lv, 'typical', 1000 + i * 7919, rank); // the grid's seeds and ranking
        if (rec.ended === 'won') r.won++;
        for (const d of rec.days) { r.favours += d.favours ?? 0; r.days++; }
      }
      res[mode] = r;
    }
    const off = (100 * res['0']!.won) / SEEDS, on = (100 * res['1']!.won) / SEEDS;
    worst = Math.max(worst, Math.abs(on - off));
    offAll += res['0']!.won; onAll += res['1']!.won; n += SEEDS;
    rows.push(`${c.padEnd(6)} A${String(lv).padEnd(2)}  off ${off.toFixed(0).padStart(3)}%  on ${on.toFixed(0).padStart(3)}%  favours ${res['1']!.favours}/${res['1']!.days} days`);
  }
  delete process.env.BAL_FAVOURS;
  const out = ['', ...rows, `all rounds: off ${((100 * offAll) / n).toFixed(1)}%, on ${((100 * onAll) / n).toFixed(1)}% (${n} rounds each); largest change in one cell: ${worst.toFixed(0)} points`].join('\n');
  console.log(out);
  writeFileSync('docs/balance/favours.txt', out + '\n');
});
