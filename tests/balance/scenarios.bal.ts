/**
 * M26 S6: each planning day played by the paced bot (real sim) at three skill levels, as day 2 of a round at A2.
 * Reports the share of the manifest delivered, the medal, and warmth against the day's target. The bot has no plan and
 * walks nothing (it teleports after a paced wait), so gates cost it nothing: read this as "what an unplanned courier
 * who is never blocked gets", an upper bound for a nearest-first player.
 * Run: BAL_SEEDS=8 npx vitest run -c vitest.balance.config.ts scenarios
 */
import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { initPhysics } from '../../src/sim/physics';
import { dayOutcome, newRun, roundDay, scenarioCards } from '../../src/sim/round';
import { PacedBot, roundWorld, SKILLS, type Skill } from './pacedBot';
import { rarityRanking } from './roundBot';

const SEEDS = Number(process.env.BAL_SEEDS ?? 8);
const COURIER = process.env.BAL_COURIER ?? 'ronja';

beforeAll(async () => { await initPhysics(); });

it('scenarios: the paced bot on each planning day', async () => {
  const rows: string[] = [`${'scenario'.padEnd(18)} ${'skill'.padEnd(8)} ${'orders'.padStart(8)} ${'none'.padStart(5)} ${'bronze'.padStart(7)} ${'silver'.padStart(7)} ${'gold'.padStart(5)} ${'warmth/tgt'.padStart(11)}`];
  for (const card of scenarioCards) {
    for (const skill of ['strong', 'typical', 'weak'] as Skill[]) {
      const hist = [0, 0, 0, 0];
      let frac = 0, ratio = 0, n = 0;
      for (let i = 0; i < SEEDS; i++) {
        const run = { ...newRun(4100 + i * 7919, { goodwill: true, slots: true }, COURIER, [], [], 2), day: 2, card: card.id };
        delete run.dawnPick;
        const w = await roundWorld(run);
        new PacedBot(w, SKILLS[skill], rarityRanking, i * 31 + 5).play();
        const o = dayOutcome(w.state, 0);
        const sc = o.scenario;
        if (!sc) continue;
        hist[sc.rating]!++; frac += sc.delivered / sc.total; ratio += o.warmth / roundDay(run).target; n++;
      }
      rows.push(`${card.scenario!.padEnd(18)} ${skill.padEnd(8)} ${(`${((100 * frac) / n).toFixed(0)}%`).padStart(8)} ${String(hist[0]).padStart(5)} ${String(hist[1]).padStart(7)} ${String(hist[2]).padStart(7)} ${String(hist[3]).padStart(5)} ${(`${((100 * ratio) / n).toFixed(0)}%`).padStart(11)}`);
    }
  }
  const out = ['', `scenario check (${COURIER}, ${SEEDS} seeds, day 2, A2): medals out of ${SEEDS}`, ...rows].join('\n');
  console.log(out);
  writeFileSync(process.env.BAL_OUT ?? 'docs/balance/scenarios.txt', out + '\n');
}, 3_600_000);
