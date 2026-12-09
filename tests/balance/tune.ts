/**
 * A quick look while tuning (phase 2): one courier, one skill, BAL_TUNE_ROUNDS rounds (default 20) at BAL_TUNE_LEVEL
 * (default 0), written as JSON to BAL_TUNE_OUT (a folder). Not part of `npm run balance`; summarise with `tune-report.mjs`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { initPhysics } from '../../src/sim/physics';
import { playRound } from './roundBot';
import type { Skill } from './pacedBot';
import { ranking } from './grid';

export async function tune(skill: Skill): Promise<void> {
  await initPhysics();
  const courier = process.env.BAL_TUNE_COURIER ?? 'ronja';
  const level = Number(process.env.BAL_TUNE_LEVEL ?? 0);
  const n = Number(process.env.BAL_TUNE_ROUNDS) || 20;
  const relaxed = process.env.BAL_TUNE_RELAXED === '1';
  const out = process.env.BAL_TUNE_OUT ?? 'docs/balance/tune';
  const rank = ranking();
  const rounds = [];
  for (let i = 0; i < n; i++) {
    try {
      rounds.push(await playRound(courier, level, skill, 1000 + i * 7919, rank, { goodwill: !relaxed, slots: true }));
    } catch (e) { rounds.push({ courier, level, skill, ended: `stalled: ${String(e).slice(0, 200)}`, days: [] }); }
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/${courier}-A${level}-${skill}${relaxed ? '-relaxed' : ''}.json`, JSON.stringify(rounds));
}
