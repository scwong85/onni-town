/**
 * Quick courier check (M22): each courier's win rate as the typical bot, at A0 and A5, on the grid's seeds and Stamp
 * ranking. Faster than the full grid, for a before/after on a courier change.
 * Run: BAL_SEEDS=12 npx vitest run -c vitest.balance.config.ts couriers
 */
import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { initPhysics } from '../../src/sim/physics';
import { ranking } from './grid';
import { playRound } from './roundBot';

const COURIERS = (process.env.BAL_COURIERS ?? 'ronja,bruno,siri,wilma,kai').split(',');
const LEVELS = [0, 5];
const SEEDS = Number(process.env.BAL_SEEDS ?? 12);

beforeAll(async () => { await initPhysics(); });

it('couriers: win rates', async () => {
  const rank = ranking();
  const rows: string[] = [];
  for (const c of COURIERS) {
    const cells = [];
    for (const lv of LEVELS) {
      let won = 0;
      for (let i = 0; i < SEEDS; i++) if ((await playRound(c, lv, 'typical', 1000 + i * 7919, rank)).ended === 'won') won++;
      cells.push(`A${lv} ${((100 * won) / SEEDS).toFixed(0).padStart(3)}%`);
    }
    rows.push(`${c.padEnd(6)} ${cells.join('  ')}`);
  }
  const out = ['', `typical bot, ${SEEDS} rounds a cell`, ...rows].join('\n');
  console.log(out);
  writeFileSync('docs/balance/couriers.txt', out + '\n');
});
