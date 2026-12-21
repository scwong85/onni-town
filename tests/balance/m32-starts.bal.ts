/** M32: rounds per courier at A0 as a typical player, with a per-day, per-start breakdown. BAL_OUT=file BAL_ROUNDS=n (BAL_RESTORED=1: the routes are restored, so days can start in the regions). */
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { initPhysics } from '../../src/sim/physics';
import { playRound, type DayRecord } from './roundBot';
import { rarityRanking } from './roundBot';

it('m32 quick', async () => {
  await initPhysics();
  const N = Number(process.env.BAL_ROUNDS) || 10;
  const lines: string[] = [];
  const allDays: DayRecord[] = [];
  let all = 0, won = 0;
  for (const c of ['siri', 'ronja', 'kai', 'wilma', 'bruno']) {
    let w = 0, stalled = 0;
    const days: DayRecord[] = [];
    for (let i = 0; i < N; i++) {
      try { const r = await playRound(c, 0, 'typical', 1000 + i * 7919, rarityRanking); if (r.ended === 'won') w++; days.push(...r.days.map((d) => ({ ...d, courier: c } as DayRecord & { courier: string }))); } catch { stalled++; }
    }
    allDays.push(...days);
    lines.push(`${c}: ${w}/${N} won${stalled ? `, ${stalled} stalled` : ''}`); all += N; won += w;
  }
  const by: Record<string, { n: number; met: number; ratio: number; deliv: number }> = {};
  for (const d of allDays) { const k = `d${d.day} ${d.start ?? '?'}`; const b = by[k] ??= { n: 0, met: 0, ratio: 0, deliv: 0 }; b.n++; b.met += d.met ? 1 : 0; b.ratio += d.warmth / d.target; b.deliv += d.deliveries; }
  const per = Object.entries(by).sort(([a], [b]) => a.localeCompare(b)).map(([k, b]) => `${k}: n${b.n} met ${Math.round(100 * b.met / b.n)}% stars/goal ${(b.ratio / b.n).toFixed(2)} deliveries ${(b.deliv / b.n).toFixed(1)}`).join('\n');
  writeFileSync(process.env.BAL_OUT!, per + '\nM32 BOTS ' + lines.join(' | ') + ` | overall ${Math.round(100 * won / all)}%\n`);
});
