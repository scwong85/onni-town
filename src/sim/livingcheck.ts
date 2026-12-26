import {
  cataloguePage, cosiness, orderPiece, orderTreat, orderWork, ownsPiece, worksOpen,
  folkNow, questsNow, questStep, chipIn, craft, order, visitorOn, projects, readPage, stillNeeds, useUp,
  askOf, bakesNow, bite, bitesLeft, bookOf, brewsNow, buy, canMake, claim, costOf, delivered, feasted, foundOn, fulfil, gathered, giftsLeft, giveTo, goodsOf, greet, heartsOf, helpAt, helped, chooseWay,
  landed, lessonsReady, levelIn, levelUp, made, moved, MOVES, note, pack, practise, PRACTICE, sellable, tasteOf, type Area, type Hour,
} from './living';
import { mulberry32 } from './rng';
import { hashSeed } from './stamps';
import { beginDay, dayOf, mailOf, newStory, nextMorning, type StoryContent, type StoryState } from './story';
import { give, pick, plant, put, slotFor, thingOf, recipes, ripe, water } from './town';
import type { Score } from './townwork';

/**
 * Town life without an end, played by a bot without a world: whole days at a time, by the rules only. It tells how fast
 * things come to you (tests/living.test.ts). Only the tests load this file.
 */
export interface Style { mail: number; talks: number; casts: number; garden: boolean; kitchen: boolean; help: boolean; gifts: boolean; supper: boolean; /** Goes to the bench, reads a page, has something at the counter and gives to the town. */ hands: boolean; score: Score }
export const STYLES: Record<string, Style> = {
  /** Does a bit of everything that fits into a day. */
  easy: { mail: 1, talks: 5, casts: 6, garden: true, kitchen: true, help: false, gifts: false, supper: false, hands: true, score: 2 },
  busy: { mail: 1, talks: 9, casts: 12, garden: true, kitchen: true, help: true, gifts: true, supper: true, hands: true, score: 3 },
  post: { mail: 1, talks: 3, casts: 0, garden: false, kitchen: false, help: false, gifts: false, supper: false, hands: false, score: 1 },
  fisher: { mail: 0.5, talks: 2, casts: 14, garden: false, kitchen: false, help: false, gifts: false, supper: false, hands: false, score: 2 },
};
export interface DayLog { n: number; coins: number; earned: number; lessons: string[]; bought: string[]; fresh: number; hearts: number; found: number; crafted: string[]; built: number; cosy: number }

export function live(c: StoryContent, seed: number, days: number, style: Style): { log: DayLog[]; state: StoryState } {
  const p = c.life!;
  let s = beginDay(c, newStory(c, seed));
  const log: DayLog[] = [];
  for (let day = 0; day < days; day++) {
    const l = s.life!, v = l.living!, n = s.n, rng = mulberry32(hashSeed(seed, 0xb07, n)), was = Object.keys(v.book).length, bought: string[] = [], crafted: string[] = [], away = !v.today.did.far && n % 2 === 0, folk = folkNow(p, l).filter((id) => !p.living!.folk[id]!.far || !away || visitorOn(p, n) === id);
    // Lessons first: that's what the mark over their heads is for.
    const learn = () => { for (const q of lessonsReady(p, l, n)) { if (!folk.includes(q.teacher)) continue; if (levelIn(l, q.id) === 4 && q.ways) chooseWay(l, q.id, q.ways[Math.floor(rng() * 2)]!.id); taughtThings(c, l, `${q.id}:${levelIn(l, q.id) + 1}`); levelUp(p, l, q.id); if (rng() < 0.6) practise(p, l, q.id, PRACTICE.answer); greet(p, l, q.teacher, seed, n); } };
    learn();
    const mail = mailOf(c, s).filter(() => rng() < style.mail);
    for (const m of mail) { l.posted.push(m.id); delivered(p, l, m.to, l.late.includes(m.id), 0.4); }
    const near = [...new Set([...p.living!.skills.map((q) => q.teacher).filter((id) => folk.includes(id)), ...folk])];
    for (const id of near.slice(0, style.talks)) greet(p, l, id, seed, n);
    const lying = Object.entries(p.finds.kinds).flatMap(([id, k]) => Array<string>(k).fill(id));
    for (let i = 0; i < 8; i++) { const id = lying[Math.floor(rng() * lying.length)]!; give(l, id); note(l, id); }
    if (levelIn(l, 'fish')) for (let i = 0; i < style.casts; i++) {
      const area = ((levelIn(l, 'sea') && !away ? ['pier', 'bridge', 'mouth'] : ['bridge', 'mouth', 'reeds']) as Area[])[Math.floor(i / 5) % 3]!, hour: Hour = i < style.casts * 0.6 ? 'day' : i < style.casts * 0.85 ? 'dusk' : 'night';
      if (bitesLeft(p, l, area) <= 0) continue;
      l.casts++;
      const got = bite(p, l, { area, hour, rain: Boolean(dayOf(c, s).rain) }, seed);
      if ('thing' in got) { give(l, got.thing); note(l, got.thing); continue; }
      v.today.did[`cast:${area}`] = (v.today.did[`cast:${area}`] ?? 0) + 1;
      const f = p.living!.fish.find((x) => x.id === got.fish)!;
      if (rng() < 0.95 - f.pull * (style.score === 3 ? 0.04 : 0.09)) landed(p, l, got.fish, got.cm, style.score);
    }
    // On the way: whatever your legs have learned, they use.
    for (const q of p.living!.skills) if (q.move) { const id = q.id as Exclude<keyof typeof MOVES, 'day'>; moved(p, l, id, id === 'trade' ? Math.min(2, mail.length) : style.score * 7); }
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
    if (style.hands) {
      readPage(p, l, seed, n);
      if (v.coins > 80) order(p, l, 'house_coffee');
      const shop = (from: Record<string, number>, keep: number) => { for (const [id, k] of Object.entries(from)) for (const npc of folk) while ((l.bag[id] ?? 0) < k && v.coins > keep && goodsOf(p, l, npc).some((g) => g.id === id) && buy(p, l, id, npc, seed, n)) { /* one more */ } };
      // What was never made before first, then whatever teaches a hand something: four things a day are plenty.
      for (const t of [...recipes(p, l)].sort((a, b) => (v.book[a.id] ?? 0) - (v.book[b.id] ?? 0) || (b.price ?? 0) - (a.price ?? 0))) {
        if (crafted.length >= 4) break;
        shop(t.from!, 90);
        if (craft(p, l, t.id)) { crafted.push(t.id); useUp(p, l, t.id); }
      }
      const get = (id: string, k: number, deep = 0): void => { for (let i = 0; i < 6 && (l.bag[id] ?? 0) < k; i++) { const t = recipes(p, l).find((x) => x.id === id); if (!t) return; if (deep < 2) for (const [x, m] of Object.entries(t.from!)) get(x, m, deep + 1); shop(t.from!, 90); if (!craft(p, l, id)) return; } };
      // Errands: whoever is near, and what they need as far as it can be bought or made. Several steps a day, if it goes on.
      for (let k = 0; k < 6; k++) {
        for (const q of questsNow(p, l, n)) if (q.step.needs) { for (const [id, m] of Object.entries(q.step.needs)) if (!p.things.some((t) => t.id === id && t.kind === 'crop')) get(id, m); shop(q.step.needs, 60); }
        const q = questsNow(p, l, n).find((x) => x.ready && folk.includes(x.step.with));
        if (!q) break;
        questStep(p, l, q.quest.id, n);
      }
      const next = projects(p, l).filter((b) => !l.built.includes(b.id) && !l.laid.includes(b.id)).sort((a, b) => (a.coins ?? 0) - (b.coins ?? 0))[0];
      if (next) {
        const need = stillNeeds(l, next).things;
        for (const [id, k] of Object.entries(need)) get(id, k);
        shop(need, 120); chipIn(p, l, next.id, 'things'); if (v.coins > 150) chipIn(p, l, next.id, 'coins');
      } else if (v.coins > 500) order(p, l, 'far_parcel');
    }
    for (const t of sellable(p, l)) if (t.kind !== 'mat') pack(p, l, t.id, true);
    learn();
    for (const npc of folk) for (const g of goodsOf(p, l, npc)) if (g.tool && v.coins >= costOf(p, g, seed, n) + 30 && buy(p, l, g.id, npc, seed, n)) bought.push(g.id);
    // What is left over: the house, the catalogue, and something for everybody.
    if (style.hands) {
      for (const id of Object.keys(l.bag)) if (thingOf(p, id)?.cosy && slotFor(p, l, id)) put(p, l, id);
      const job = worksOpen(p, l)[0], piece = cataloguePage(p, n).items.filter((x) => !ownsPiece(l, x.id)).sort((a, b) => a.price - b.price)[0];
      if (job && v.coins > job.price + 200 && orderWork(p, l, job.id)) bought.push(job.id);
      if (piece && v.coins > piece.price + 300 && orderPiece(p, l, piece.id, n)) bought.push(piece.id);
      for (const t of p.living!.treats) if (v.coins > 3 * t.price && orderTreat(p, l, t.id)) bought.push(t.id);
    }
    claim(p, l);
    const lessons = v.today.lessons.map((id) => `${id}${levelIn(l, id)}`);
    s = beginDay(c, nextMorning(c, { state: s, facts: new Set() } as never));
    const now = s.life!.living!;
    log.push({ n, cosy: cosiness(p, s.life!), crafted, built: s.life!.built.length, coins: now.coins, earned: Object.values(now.last?.earned ?? {}).reduce((a, b) => a + b, 0), lessons, bought, fresh: Object.keys(now.book).length - was, hearts: Object.values(now.hearts).reduce((a, b) => a + Math.floor(b / 100), 0), found: bookOf(p).reduce((a, q) => a + foundOn(s.life!, q), 0) });
  }
  return { log, state: s };
}
/** What the text of a lesson puts in your bag. */
function taughtThings(c: StoryContent, l: NonNullable<StoryState['life']>, item: string): void {
  for (const x of c.scenes) if (x.at === 'lesson' && x.item === item) for (const b of x.body) for (const q of b.steps) if ('do' in q && q.do.k === 'give') give(l, q.do.id);
}

