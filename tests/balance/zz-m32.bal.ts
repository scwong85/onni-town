import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { initPhysics } from '../../src/sim/physics';
import { playRound } from './roundBot';
import { rarityRanking } from './roundBot';

it('m32 quick', async () => {
  await initPhysics();
  const N = Number(process.env.BAL_ROUNDS) || 10;
  const lines: string[] = [];
  let all = 0, won = 0;
  for (const c of ['siri', 'ronja', 'kai', 'wilma', 'bruno']) {
    let w = 0, stalled = 0;
    for (let i = 0; i < N; i++) {
      try { const r = await playRound(c, 0, 'typical', 1000 + i * 7919, rarityRanking); if (r.ended === 'won') w++; } catch { stalled++; }
    }
    lines.push(`${c}: ${w}/${N} won${stalled ? `, ${stalled} stalled` : ''}`); all += N; won += w;
  }
  writeFileSync(process.env.BAL_OUT!, 'M32 BOTS ' + lines.join(' | ') + ` | overall ${Math.round(100 * won / all)}%\n`);
});
