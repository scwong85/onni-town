/**
 * A4 festival check: each Festival played by each courier as the typical bot, on day 5 with an empty book, at the
 * Festival's own opening level. Reports warmth against the target (and how often it is met). The bot plays walking
 * deliveries only, so Kai and Siri read low everywhere: compare Festivals for one courier, not couriers.
 * Run: BAL_SEEDS=8 npx vitest run -c vitest.balance.config.ts festivals
 */
import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { initPhysics } from '../../src/sim/physics';
import { dayOutcome, festivalDefs, newRun, ROUND, roundDay } from '../../src/sim/round';
import { PacedBot, roundWorld, SKILLS } from './pacedBot';
import { rarityRanking } from './roundBot';

const COURIERS = (process.env.BAL_COURIERS ?? 'ronja,kai,wilma,bruno,siri').split(',');
const SEEDS = Number(process.env.BAL_SEEDS ?? 8);

beforeAll(async () => { await initPhysics(); });

it('festivals: each Festival by courier', async () => {
  const rows: string[] = [`${'festival'.padEnd(18)} ${COURIERS.map((c) => c.padStart(12)).join('')}`];
  for (const fest of festivalDefs) {
    const cells: string[] = [];
    for (const courier of COURIERS) {
      let ratio = 0, met = 0;
      for (let i = 0; i < SEEDS; i++) {
        const run = { ...newRun(3000 + i * 7919, { goodwill: true, slots: true }, courier, [], [], fest.minAscension ?? 0), day: ROUND.days, festival: fest.id };
        delete run.dawnPick;
        const w = await roundWorld(run);
        new PacedBot(w, SKILLS.typical, rarityRanking, i * 31 + 5).play();
        const o = dayOutcome(w.state, 0);
        const target = roundDay(run).target;
        ratio += o.warmth / target;
        if (o.warmth >= target) met++;
      }
      cells.push(`${((100 * ratio) / SEEDS).toFixed(0).padStart(5)}% ${met}/${SEEDS}`.padStart(12));
    }
    rows.push(`${fest.id.padEnd(18)} ${cells.join('')}`);
  }
  const out = ['', `festival check: warmth as % of target on day 5 (typical bot, ${SEEDS} seeds, at each Festival's opening level)`, ...rows].join('\n');
  console.log(out);
  writeFileSync(process.env.BAL_OUT ?? 'docs/balance/festivals.txt', out + '\n');
});
