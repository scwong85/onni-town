/**
 * M24 turf check: each marked day card played by each courier as the typical bot, on day 2 with an empty book.
 * Reports warmth against the target (and how often it is met), so turf cards should read high and tough ones low.
 * The bot plays walking deliveries only (no Air Mail or air moves), so Kai and Siri cells read low everywhere: compare
 * a courier across cards, not couriers on one card.
 * Run: BAL_SEEDS=8 npx vitest run -c vitest.balance.config.ts turf
 */
import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { initPhysics } from '../../src/sim/physics';
import { dayCards, dayOutcome, newRun, roundDay, turfOf } from '../../src/sim/round';
import { PacedBot, roundWorld, SKILLS } from './pacedBot';
import { rarityRanking } from './roundBot';

const COURIERS = (process.env.BAL_COURIERS ?? 'ronja,kai,wilma,bruno,siri').split(',');
const SEEDS = Number(process.env.BAL_SEEDS ?? 8);

beforeAll(async () => { await initPhysics(); });

it('turf: each marked card by courier', async () => {
  const cards = dayCards.filter((c) => c.turf?.length || c.tough?.length);
  const rows: string[] = [`${'card'.padEnd(16)} ${COURIERS.map((c) => c.padStart(12)).join('')}`];
  for (const card of cards) {
    const cells: string[] = [];
    for (const courier of COURIERS) {
      let ratio = 0, met = 0;
      for (let i = 0; i < SEEDS; i++) {
        const run = { ...newRun(2000 + i * 7919, { goodwill: true, slots: true }, courier), day: 2, card: card.id };
        delete run.dawnPick;
        const w = await roundWorld(run);
        new PacedBot(w, SKILLS.typical, rarityRanking, i * 31 + 2).play();
        const o = dayOutcome(w.state, 0);
        const target = roundDay(run).target;
        ratio += o.warmth / target;
        if (o.warmth >= target) met++;
      }
      const t = turfOf(card, courier);
      cells.push(`${t === 'turf' ? '★' : t === 'tough' ? '⚑' : ' '}${((100 * ratio) / SEEDS).toFixed(0).padStart(4)}% ${met}/${SEEDS}`.padStart(12));
    }
    rows.push(`${card.id.padEnd(16)} ${cells.join('')}`);
  }
  const out = ['', `turf check: warmth as % of target on day 2 (typical bot, ${SEEDS} seeds; ★ turf, ⚑ tough)`, ...rows].join('\n');
  console.log(out);
  writeFileSync(process.env.BAL_OUT ?? 'docs/balance/turf.txt', out + '\n');
});
