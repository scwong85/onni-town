/**
 * Plays whole rounds with the paced bot (docs/plans/balancing.md, 2a): dawn picks, five days, the shop,
 * events between days and the Festival, with the run rules the game uses (round.ts).
 */
import { getEvent } from '../../src/sim/surprises';
import {
  answerEvent, buy, chooseCard, dayOutcome, eventChoices, ghostOffers, newRun, openShop, overSlots, removeStamp, reroll, rerollPrice, settleDay,
  slotsOf, takeDawnKeepsake, takeDawnPick, upgradableIn, type RunOptions, type RunState,
} from '../../src/sim/round';
import { bookPages, getStampDef, isKeepsake, levelUnlocks, pageCost, rareLocks, stampDefs, styleCounts, styleDefs, styleOf } from '../../src/sim/stamps';
import { BOT_RESTORED, PacedBot, roundWorld, SKILLS, type DayStats, type Ranking, type Skill } from './pacedBot';

export interface DayRecord {
  day: number; card: string; warmth: number; target: number; met: boolean; deliveries: number; coins: number;
  /** M30: bonus ★ at sunset and ★ lost (A4, A13); `warmth` is the day's stars before them. */
  extra: number; lost: number; stars: number; broken: number; leftover: number; idle: number; peakWaiting: number; spent: number; book: number; pages: number; slots: number;
  black: boolean; seal: boolean; favours?: number; throws?: string;
  /** M32: the district the day dawned in. */
  start?: string;
}

export interface RoundRecord {
  courier: string; level: number; skill: Skill; seed: number; ended: string; score: number; days: DayRecord[];
  stamps: string[]; rerolls: number; legendariesSeen: number;
}

/** The Stamps a player has open by this level: none at A0 (a new save); every rare from A1 (they've finished rounds). */
export const unlockedAt = (level: number): string[] => (level === 0 ? [] : [...rareLocks(), ...levelUnlocks(level)]);

/** Rarity first (the shop prices them that way), then fewer pages. A stand-in until the value table exists. */
export const rarityRanking: Ranking = (id) => {
  const d = getStampDef(id);
  const r = { common: 1, uncommon: 2, rare: 3, legendary: 4 }[d.rarity] ?? 0;
  return r + (d.keepsake ? 2 : 0) - 0.1 * pageCost(id);
};

/** The shop, greedily: the best Stamp that fits (or replaces a worse one), then pages, then one reroll if rich. */
function shop(run: RunState, rank: Ranking, unlocked: string[]): { spent: number; rerolls: number; legendaries: number } {
  const start = run.coins;
  let rerolls = 0, legendaries = 0;
  const sh = openShop(run, unlocked);
  // The event first, taking the choice a careful player would.
  if (run.event && !run.event.done) {
    const ok = new Set(eventChoices(run).filter((c) => c.ok).map((c) => c.choice));
    const id = run.event.id;
    if (ok.has('ghost')) answerEvent(run, 'ghost', ghostOffers(run).sort((a, b) => rank(b) - rank(a))[0]);
    else if (ok.has('upgrade')) answerEvent(run, 'upgrade', upgradableIn(run).sort((a, b) => rank(b) - rank(a))[0]);
    else if (ok.has('promise')) answerEvent(run, 'promise');
    else if (ok.has('take')) answerEvent(run, 'take');
    else if (ok.has('adopt') && run.courier === 'wilma') answerEvent(run, 'adopt');
    else if (ok.has('favour') && process.env.BAL_FAVOURS !== '0') answerEvent(run, 'favour');
    else answerEvent(run, 'leave');
    void getEvent(id);
  }
  for (let pass = 0; pass < 3; pass++) {
    const stock = sh.stock.map((it, i) => ({ it, i })).filter(({ it, i }) => !sh.bought.includes(i));
    legendaries += stock.filter(({ it }) => it.kind === 'stamp' && getStampDef(it.id).rarity === 'legendary').length;
    // Pages first when the book is full and a good Stamp is on the table.
    const stamps = stock.filter(({ it }) => it.kind === 'stamp').sort((a, b) => rank(b.it.id) - rank(a.it.id));
    const best = stamps[0];
    const room = slotsOf(run) - bookPages(run.stamps);
    if (best && run.coins >= best.it.price) {
      if (pageCost(best.it.id) <= room) buy(run, best.i);
      else {
        const binding = stock.find(({ it }) => it.kind === 'binding');
        if (binding && run.coins >= binding.it.price + best.it.price) { buy(run, binding.i); buy(run, best.i); } else {
          // Swap out the weakest Stamp if this one is clearly better (removal is free while over the limit).
          const worst = run.stamps.filter((s) => !isKeepsake(s) && !getStampDef(s).innate).sort((a, b) => rank(a) - rank(b))[0];
          if (worst && rank(best.it.id) > rank(worst) + 0.5) buy(run, best.i);
        }
      }
    }
    // Wilma fills her pack.
    const pet = stock.find(({ it }) => it.kind === 'pet');
    if (run.courier === 'wilma' && pet && run.coins >= pet.it.price + 20) buy(run, pet.i);
    // M31: Swoop, once the courier can dash (the bot buys no other skill).
    const swoop = stock.find(({ it }) => it.kind === 'skill' && it.id === 'skill_swoop');
    if (swoop && !sh.bought.includes(swoop.i) && run.coins >= swoop.it.price + 20) buy(run, swoop.i);
    if (pass < 2 && run.coins >= rerollPrice(run) + 70) { if (reroll(run, unlocked)) rerolls++; } else break;
  }
  // Over the page limit: take out the weakest (free).
  for (let guard = 0; guard < 10 && overSlots(run) > 0; guard++) {
    const worst = run.stamps.filter((s) => !isKeepsake(s) && !getStampDef(s).innate).sort((a, b) => rank(a) - rank(b))[0];
    if (!worst || !removeStamp(run, worst)) break;
  }
  // The day card: the first (the gentler draw); the Festival has none.
  if (run.nextCards) chooseCard(run, 0);
  delete run.shop;
  return { spent: start - run.coins, rerolls, legendaries };
}

/**
 * M22 PR 6: a player builds towards one style. Once the book leans to a style, its Stamps rank one `unit` higher
 * and the other style's one lower (`unit`: the median size of this courier's Stamp values). BAL_STYLE=0: off.
 */
export function preferStyle(rank: Ranking, courier: string, book: () => readonly string[]): Ranking {
  if (process.env.BAL_STYLE === '0') return rank;
  const sizes = stampDefs.filter((d) => d.courier === courier && !d.innate).map((d) => Math.abs(rank(d.id))).sort((x, y) => x - y);
  const unit = sizes[Math.floor(sizes.length / 2)] || 1;
  // BAL_STYLE=a or b: that style from the first pick (to measure each style on its own).
  const forced = styleDefs.find((d) => d.courier === courier && d.id === process.env.BAL_STYLE);
  return (id) => {
    const base = rank(id), st = styleOf(id);
    if (!st) return base;
    const lead = forced ?? styleCounts(book()).sort((x, y) => y.count - x.count)[0]?.def;
    if (!lead) return base;
    return base + (st === lead ? unit : -unit);
  };
}

export async function playRound(courier: string, level: number, skill: Skill, seed: number, baseRank: Ranking = rarityRanking, options: RunOptions = { slots: true }): Promise<RoundRecord> {
  const unlocked = unlockedAt(level);
  const run = newRun(seed, options, courier, BOT_RESTORED, unlocked, level);
  // The book the bot is building: the run's between days, its courier's during a day.
  let live: () => readonly string[] = () => run.stamps;
  const rank = preferStyle(baseRank, courier, () => live());
  const rec: RoundRecord = { courier, level, skill, seed, ended: '', score: 0, days: [], stamps: [], rerolls: 0, legendariesSeen: 0 };
  for (let guard = 0; guard < 8 && !run.ended; guard++) {
    if (run.dawnPick) {
      const best = run.dawnPick.map((id, i) => ({ id, i })).sort((a, b) => rank(b.id) - rank(a.id))[0]!;
      takeDawnPick(run, best.i);
    }
    if (run.dawnKeepsake) takeDawnKeepsake(run, run.dawnKeepsake.map((id, i) => ({ id, i })).sort((a, b) => rank(b.id) - rank(a.id))[0]!.i);
    const w = await roundWorld(run);
    live = () => w.state.players[0]!.stamps;
    const bot = new PacedBot(w, SKILLS[skill], rank, seed * 31 + run.day);
    bot.play();
    live = () => run.stamps;
    const me = w.state.players[0]!;
    run.stamps = [...me.stamps];
    run.snacks = [...me.snacks];
    const plan = w.state.plan;
    const day = run.day, target = plan.round!.target, card = plan.round!.card;
    const o = dayOutcome(w.state, 0);
    const sm = settleDay(run, o);
    const st: DayStats = bot.stats;
    const d: DayRecord = {
      day, card, warmth: o.warmth, target, met: sm.met, deliveries: o.deliveries ?? 0, coins: sm.coins, extra: sm.extra ?? 0, lost: sm.lost ?? 0, stars: sm.warmth,
      broken: o.broken, leftover: o.overdue ?? 0, idle: st.idle, peakWaiting: st.peakWaiting, spent: 0, book: run.stamps.length, pages: bookPages(run.stamps), slots: slotsOf(run),
      start: plan.start?.district, black: Boolean(plan.surprises?.black), seal: Boolean(plan.surprises?.seal), favours: o.favours ?? 0, throws: `${st.throwHits}/${st.throws} drops ${st.dropHits}/${st.drops}${st.swoops ? ` swoops ${st.swoops}` : ''}${run.skills.length ? ` skills ${run.skills.join("+")}` : ''}`,
    };
    rec.days.push(d);
    if (!run.ended) {
      const s = shop(run, rank, unlocked);
      d.spent = s.spent; rec.rerolls += s.rerolls; rec.legendariesSeen += s.legendaries;
    }
  }
  rec.ended = run.ended ?? 'unfinished';
  rec.score = run.score;
  rec.stamps = [...run.stamps];
  return rec;
}
