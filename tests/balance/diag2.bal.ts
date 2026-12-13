import { writeFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { initPhysics } from '../../src/sim/physics';
import { newRun, ROUND } from '../../src/sim/round';
import { PacedBot, roundWorld, SKILLS } from './pacedBot';
import { ranking } from './grid';
import { unlockedAt } from './roundBot';
beforeAll(async () => { await initPhysics(); });
it('diag2', async () => {
  const rank = ranking(); const out: string[] = [];
  for (const c of (process.env.BAL_COURIERS ?? 'ronja,kai,siri').split(',')) {
    const run = newRun(1000, { goodwill: true, slots: true }, c, [], unlockedAt(0), 0);
    const w = await roundWorld(run);
    const bot = new PacedBot(w, SKILLS.typical, rank, 1000 * 31 + 1);
    bot.play();
    const d = w.state.deliveries;
    const sum = (f: (x: typeof d[number]) => number) => d.reduce((a, x) => a + f(x), 0);
    out.push(`${c}: ${d.length} deliveries, warmth ${sum((x) => x.warmth).toFixed(0)}, stars avg ${(sum((x) => x.stars) / d.length).toFixed(2)}, tip ${sum((x) => x.tip).toFixed(0)}, ${ROUND.dayLength}s`);
    out.push('  gaps(s): ' + d.map((x, i) => i ? ((x.tick - d[i - 1]!.tick) / 20).toFixed(0) : '-').join(' '));
    out.push('  ' + d.map((x) => `${x.defId.slice(0, 10)}:${x.stars}★ w${x.warmth} t${x.tip} ${x.via ?? 'hand'} s${x.streak ?? 0} ${(x.flourishes ?? []).join('+')} trip${x.trip}`).join('\n  '));
  }
  writeFileSync('/tmp/diag2.txt', out.join('\n') + '\n');
}, 600000);
