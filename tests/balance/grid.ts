/**
 * The runs behind the report (docs/plans/balancing.md, 2b and 2c). Each `*.bal.ts` file runs one shard and
 * writes JSON under docs/balance/data/; `tests/balance/report.mjs` turns them into docs/balance/report.md.
 * BAL_ROUNDS (default 20) sets the rounds per cell; BAL_DAYS (default 16) the days per Stamp; BAL_STAMPS=a,b measures only those; BAL_DATA writes elsewhere (a quick check).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { initPhysics } from '../../src/sim/physics';
import { courierDefs, dayOutcome, newRun, type RunState } from '../../src/sim/round';
import { getStampDef, keepsakeDefs, pageCost, roundPool, stampDefs } from '../../src/sim/stamps';
import { PacedBot, roundWorld, SKILLS, type Skill } from './pacedBot';
import { playRound, rarityRanking, unlockedAt, type RoundRecord } from './roundBot';
import type { Ranking } from './pacedBot';

export const DATA = 'docs/balance/data';
/** Where this run writes (BAL_DATA: a scratch folder for a quick before/after check). */
const OUT = process.env.BAL_DATA ?? DATA;
const ROUNDS = Number(process.env.BAL_ROUNDS) || 20;
const DAYS = Number(process.env.BAL_DAYS) || 16;
export const LEVELS = [0, 5, 10, 15];

const save = (name: string, data: unknown) => { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data)); };

/** The bot's Stamp ranking: value per page from the last Stamp table, or rarity until there is one. */
export function ranking(): Ranking {
  const f = `${DATA}/stamps.json`;
  if (!existsSync(f)) return rarityRanking;
  const rows = JSON.parse(readFileSync(f, 'utf8')) as { id: string; perPage: number }[];
  const v = new Map(rows.map((r) => [r.id, r.perPage]));
  // The other couriers' chain-timer Stamps (M25) do what Rounds does: they share its measured value.
  for (const id of ['pitching_rhythm', 'flight_plan', 'pack_walk', 'long_haul']) if (!v.has(id) && v.has('rounds')) v.set(id, v.get('rounds')!);
  // A Stamp not measured yet (new since the table was made) counts as an average one, not as a sure pick (M22).
  const sorted = rows.map((r) => r.perPage).sort((x, y) => x - y);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return (id) => v.get(id.replace(/\+$/, '')) ?? median;
}

/** Couriers × levels × skills: every courier at every level as a typical player; strong and weak at A0 and A15. */
/** One round; a bot stall (a scene it can't close) is recorded as `stalled: …` rather than hanging the run. */
async function safeRound(...a: Parameters<typeof playRound>): Promise<RoundRecord> {
  try { return await playRound(...a); } catch (e) {
    const [courier, level, skill, seed] = a;
    return { courier, level, skill, seed, ended: `stalled: ${String(e).slice(0, 300)}`, score: 0, days: [], stamps: [], rerolls: 0, legendariesSeen: 0 };
  }
}

export async function runCourier(courier: string): Promise<void> {
  await initPhysics();
  const rank = ranking();
  const out: RoundRecord[] = [];
  const cells: [number, Skill][] = [...LEVELS.map((l) => [l, 'typical'] as [number, Skill]), [0, 'strong'], [0, 'weak'], [15, 'strong'], [15, 'weak']];
  for (const [level, skill] of cells) {
    for (let i = 0; i < ROUNDS; i++) out.push(await safeRound(courier, level, skill, 1000 + i * 7919, rank));
  }
  // Relaxed mode (review: tuned to the same win rates), a typical player at A0.
  for (let i = 0; i < ROUNDS; i++) out.push({ ...(await safeRound(courier, 0, 'typical', 5000 + i * 7919, rank, { goodwill: false, slots: true })), relaxed: true } as RoundRecord);
  save(`rounds-${courier}`, out);
}

/** Who a Stamp is measured with: its own courier, or Ronja (the plain postie). */
const ownerOf = (id: string) => getStampDef(id).courier ?? 'ronja';

/** Every Stamp a round can hold (not signatures): commons to legendaries, couriers' own, Keepsakes and skills. */
export function measurable(): string[] {
  const all = unlockedAt(15);
  const ids = new Set<string>();
  for (const c of courierDefs) for (const d of roundPool(c.id, all)) if (!d.courier || d.courier === c.id) ids.add(d.id);
  for (const d of stampDefs) if (d.rarity === 'legendary' || d.skill) ids.add(d.id);
  for (const d of keepsakeDefs) ids.add(d.id);
  return [...ids].sort();
}

interface DayResult { warmth: number; coins: number; deliveries: number; broken: number; leftover: number }

async function oneDay(courier: string, stamps: string[], day: number, seed: number): Promise<DayResult> {
  const run: RunState = { ...newRun(seed, { goodwill: true, slots: true }, courier, [], unlockedAt(15), 0), dawnPick: undefined, day };
  for (const id of stamps) { if (getStampDef(id).skill) run.skills.push(id); else run.stamps.push(id); }
  const w = await roundWorld(run);
  // No in-day picks: they would mix other Stamps (and their tuning) into every measurement.
  new PacedBot(w, SKILLS.typical, rarityRanking, seed, false).play();
  const o = dayOutcome(w.state, 0);
  return { warmth: o.warmth, coins: o.coins, deliveries: o.deliveries ?? 0, broken: o.broken, leftover: o.leftover.length };
}

const daysFor = (i: number) => ({ day: 2 + (i % 3), seed: 300 + i * 104729 });

/** The same days with no Stamp, per courier (the baseline the table compares to). */
export async function runBaselines(): Promise<void> {
  await initPhysics();
  const out: Record<string, DayResult[]> = {};
  for (const c of courierDefs) {
    out[c.id] = [];
    for (let i = 0; i < DAYS; i++) { const { day, seed } = daysFor(i); out[c.id]!.push(await oneDay(c.id, [], day, seed)); }
  }
  save('baselines', out);
}

/** One shard of the Stamp table: the same days with just this Stamp. */
export async function runStamps(shard: number, of: number): Promise<void> {
  await initPhysics();
  // BAL_STAMPS=a,b measures just those (a before/after check while tuning).
  const only = process.env.BAL_STAMPS?.split(',');
  const ids = measurable().filter((id) => !only || only.includes(id)).filter((_, i) => i % of === shard);
  const out: { id: string; name: string; courier: string; rarity: string; pages: number; skill: boolean; keepsake: boolean; flags: boolean; days: DayResult[] }[] = [];
  for (const id of ids) {
    const days: DayResult[] = [];
    for (let i = 0; i < DAYS; i++) { const { day, seed } = daysFor(i); days.push(await oneDay(ownerOf(id), [id], day, seed)); }
    const d = getStampDef(id);
    out.push({
      id, name: d.name, courier: ownerOf(id), rarity: d.rarity, pages: pageCost(id), skill: Boolean(d.skill), keepsake: Boolean(d.keepsake),
      // Rule changes (flags) that a bot can't play well: listed for play-testing.
      flags: d.effects.some((e) => e.op === 'flag'), days,
    });
  }
  save(`stamps-${shard}`, out);
}
