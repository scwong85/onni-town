import {
  askOf, bakesNow, bite, bitesLeft, bookOf, brewsNow, buy, canMake, claim, costOf, delivered, feasted, foundOn, fulfil, gathered, giftsLeft, giveTo, goodsOf, greet, heartsOf, helpAt, helped, chooseWay,
  landed, lessonsReady, levelIn, levelUp, made, note, pack, practise, PRACTICE, sellable, tasteOf, type Area, type Hour,
} from './living';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';
import { beginDay, dayOf, mailOf, newStory, nextMorning, type StoryContent, type StoryState } from './story';
import { give, pick, plant, ripe, water } from './town';
import type { Score } from './townwork';

/**
 * Town life without an end, played by a bot without a world: whole days at a time, by the rules only. It tells how fast
 * things come to you (tests/living.test.ts). Only the tests load this file.
 */
export interface Style { mail: number; talks: number; casts: number; garden: boolean; kitchen: boolean; help: boolean; gifts: boolean; supper: boolean; score: Score }
export const STYLES: Record<string, Style> = {
  /** Does a bit of everything that fits into a day. */
  easy: { mail: 1, talks: 5, casts: 6, garden: true, kitchen: true, help: false, gifts: false, supper: false, score: 2 },
  busy: { mail: 1, talks: 9, casts: 12, garden: true, kitchen: true, help: true, gifts: true, supper: true, score: 3 },
  post: { mail: 1, talks: 3, casts: 0, garden: false, kitchen: false, help: false, gifts: false, supper: false, score: 1 },
  fisher: { mail: 0.5, talks: 2, casts: 14, garden: false, kitchen: false, help: false, gifts: false, supper: false, score: 2 },
};
export interface DayLog { n: number; coins: number; earned: number; lessons: string[]; bought: string[]; fresh: number; hearts: number; found: number }

export function live(c: StoryContent, seed: number, days: number, style: Style): { log: DayLog[]; state: StoryState } {
  const p = c.life!;
  let s = beginDay(c, newStory(c, seed));
  const log: DayLog[] = [];
  for (let day = 0; day < days; day++) {
    const l = s.life!, v = l.living!, n = s.n, rng = mulberry32(hashSeed(seed, 0xb07, n)), was = Object.keys(v.book).length, bought: string[] = [], folk = Object.keys(p.living!.folk);
    // Lessons first: that's what the mark over their heads is for.
    const learn = () => { for (const q of lessonsReady(p, l, n)) { if (levelIn(l, q.id) === 4 && q.ways) chooseWay(l, q.id, q.ways[Math.floor(rng() * 2)]!.id); taughtThings(c, l, `${q.id}:${levelIn(l, q.id) + 1}`); levelUp(p, l, q.id); if (rng() < 0.6) practise(p, l, q.id, PRACTICE.answer); greet(p, l, q.teacher, seed, n); } };
    learn();
    const mail = mailOf(c, s).filter(() => rng() < style.mail);
    for (const m of mail) { l.posted.push(m.id); delivered(p, l, m.to, l.late.includes(m.id), 0.4); }
    const near = [...new Set([...p.living!.skills.map((q) => q.teacher), ...folk])];
    for (const id of near.slice(0, style.talks)) greet(p, l, id, seed, n);
    for (let i = 0; i < 5; i++) { const id = ['driftwood', 'shell', 'wool', 'flower', 'sea_glass'][Math.floor(rng() * 5)]!; give(l, id); note(l, id); }
    if (levelIn(l, 'fish')) for (let i = 0; i < style.casts; i++) {
      const area = (['bridge', 'mouth', 'reeds'] as Area[])[Math.floor(i / 5) % 3]!, hour: Hour = i < style.casts * 0.6 ? 'day' : i < style.casts * 0.85 ? 'dusk' : 'night';
      if (bitesLeft(p, l, area) <= 0) continue;
      l.casts++;
      const got = bite(p, l, { area, hour, rain: Boolean(dayOf(c, s).rain) }, seed);
      if ('thing' in got) { give(l, got.thing); note(l, got.thing); continue; }
      v.today.did[`cast:${area}`] = (v.today.did[`cast:${area}`] ?? 0) + 1;
      const f = p.living!.fish.find((x) => x.id === got.fish)!;
      if (rng() < 0.95 - f.pull * (style.score === 3 ? 0.04 : 0.09)) landed(p, l, got.fish, got.cm, style.score);
    }
    if (style.garden && levelIn(l, 'garden')) {
      l.garden.forEach((_, i) => { if (ripe(p, l, i)) { const got = pick(p, l, i); if (got) gathered(p, l, got); } });
      l.garden.forEach((q, i) => {
        if (q) return;
        const best = p.garden!.plants.filter((x) => (x.level ?? 0) <= levelIn(l, 'garden')).reverse();
        const own = best.find((x) => l.bag[x.seed]) ?? best.find((x) => { const g = goodsOf(p, l, 'saga_florist').find((y) => y.id === x.seed); return g && v.coins > g.price * 6 && buy(p, l, x.seed, 'saga_florist', seed, n); });
        if (own && plant(p, l, i, own.id)) practise(p, l, 'garden', PRACTICE.sow);
      });
      const dry = l.garden.filter((q) => q && !q.wet).length;
      if (water(p, l)) { practise(p, l, 'garden', PRACTICE.water * dry); v.today.did.water = 1; }
    }
    if (style.kitchen) for (const b of [...bakesNow(p, l), ...brewsNow(p, l)].sort((a, b) => b.price * b.makes - a.price * a.makes)) for (let k = 0; k < 2; k++) {
      for (const [id, k2] of Object.entries(b.from)) for (const npc of folk) while ((l.bag[id] ?? 0) < k2 && v.coins > 60 && goodsOf(p, l, npc).some((g) => g.id === id) && buy(p, l, id, npc, seed, n)) { /* one more */ }
      if (canMake(p, l, b.id)) made(p, l, b.id, style.score);
    }
    if (style.help) for (const npc of folk) { const k = helpAt(l, npc); if (k && levelIn(l, 'post') > 1) { helped(p, l, k, style.score); break; } }
    for (const npc of folk) if (askOf(p, l, npc)) fulfil(p, l, npc);
    if (style.gifts) for (const npc of folk) if (giftsLeft(l, npc) > 0) { const id = Object.keys(l.bag).find((x) => tasteOf(p, npc, x) !== 'plain'); if (id) giveTo(p, l, npc, id, n); }
    if (style.supper) { const id = near.find((x) => heartsOf(l, x) < 10 && !v.week[`supper:${x}`]); if (id) feasted(p, l, id); }
    for (const t of sellable(p, l)) if (t.kind !== 'mat') pack(p, l, t.id, true);
    learn();
    for (const npc of folk) for (const g of goodsOf(p, l, npc)) if (g.tool && v.coins >= costOf(p, g, seed, n) + 30 && buy(p, l, g.id, npc, seed, n)) bought.push(g.id);
    claim(p, l);
    const lessons = v.today.lessons.map((id) => `${id}${levelIn(l, id)}`);
    s = beginDay(c, nextMorning(c, { state: s, facts: new Set() } as never));
    const now = s.life!.living!;
    log.push({ n, coins: now.coins, earned: Object.values(now.last?.earned ?? {}).reduce((a, b) => a + b, 0), lessons, bought, fresh: Object.keys(now.book).length - was, hearts: Object.values(now.hearts).reduce((a, b) => a + Math.floor(b / 100), 0), found: bookOf(p).reduce((a, q) => a + foundOn(s.life!, q), 0) });
  }
  return { log, state: s };
}
/** What the text of a lesson puts in your bag. */
function taughtThings(c: StoryContent, l: NonNullable<StoryState['life']>, item: string): void {
  for (const x of c.scenes) if (x.at === 'lesson' && x.item === item) for (const b of x.body) for (const q of b.steps) if ('do' in q && q.do.k === 'give') give(l, q.do.id);
}

