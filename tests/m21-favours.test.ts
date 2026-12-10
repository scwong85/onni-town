import { beforeAll, describe, expect, it } from 'vitest';
import { applyRoundDay, freshSave, storyDue } from '../src/save/save';
import { migrate } from '../src/save/migrate';
import { planDay } from '../src/sim/dayplan';
import { FAVOUR, favourPay, favourPool, favourRoute, nextChapter, pickFavour, storyChapters } from '../src/sim/favours';
import { Button } from '../src/sim/input';
import { level } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { getQuestDef } from '../src/sim/quests';
import { answerEvent, dayOutcome, daySeed, eventChoices, newRun, ROUND, roundPlanOptions, setStory, type RunState } from '../src/sim/round';
import { awaitingReply, createWorld, setCourier, teleportPlayer, TICK_RATE, type World } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const homes = new Map(level.npcs.map((n) => [n.id, n.pos]));
const home = (id: string) => homes.get(id);
const runAt = (day: number, seed = 11, stamps: string[] = []): RunState => ({ ...newRun(seed, { goodwill: true, slots: true }), day, dawnPick: undefined, stamps });
const press = (w: World, bit = Button.INTERACT) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };
const wait = (w: World, s: number) => { for (let i = 0; i < Math.round(s * TICK_RATE); i++) tickAs(w, 0); };

/** A round day with this favour on it, nobody wandering and no surprises. */
async function favourWorld(id: string, bonus?: number, stamps: string[] = []): Promise<World> {
  const run = runAt(2, 11, stamps);
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  plan.favour = { id, ...(bonus ? { bonus } : {}) };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: run.courier, stamps: run.stamps, skills: run.skills, gear: run.gear });
  return w;
}
function talk(w: World, npcId: string): void {
  const n = w.level.npcs.find((q) => q.id === npcId)!;
  const yaw = n.yaw ?? 0;
  teleportPlayer(w, 0, { x: n.pos[0] - Math.sin(yaw) * 1.2, y: n.pos[1] + CAPSULE_CENTER_Y + 0.05, z: n.pos[2] - Math.cos(yaw) * 1.2 });
  wait(w, 1);
  press(w);
}
function finishChat(w: World): void {
  const p = w.state.players[0]!;
  for (let i = 0; i < 12 && p.scene; i++) press(w, awaitingReply(p) ? Button.PICK1 : Button.INTERACT);
}
/** Do the favour to the end, as a courier would: fetch and deliver, walk to each spot, go back. */
function doFavour(w: World, id: string): void {
  const def = getQuestDef(id)!;
  talk(w, def.giver);
  finishChat(w);
  const p = w.state.players[0]!;
  expect(p.quests.map((q) => q.id), `${id} taken`).toEqual([id]);
  for (let guard = 0; guard < 6 && p.quests.length; guard++) {
    const step = def.steps[p.quests[0]!.step]!;
    if (step.carry) {
      const q = w.state.parcels.find((x) => !x.delivered && w.state.plan.parcels[x.uid]?.quest?.id === id)!;
      expect(botDeliver(w, 0, q.uid), `${id} parcel`).toBe(true);
      finishChat(w);
    } else if (step.visit) {
      for (const s of step.visit.spots) { teleportPlayer(w, 0, { x: s[0], y: s[1] + CAPSULE_CENTER_Y + 0.05, z: s[2] }); tickAs(w, 0); tickAs(w, 0); }
    } else if (step.back) {
      talk(w, def.giver);
      finishChat(w);
    }
  }
  expect(p.quests, `${id} finished`).toEqual([]);
}

describe('M21: favours on round days', () => {
  it('the favour pool holds only town favours that fit a short day', () => {
    const pool = favourPool(home);
    expect(pool.length).toBeGreaterThanOrEqual(8);
    for (const q of pool) {
      expect(q.kind).not.toBe('story');
      expect(favourRoute(q, home)!).toBeLessThanOrEqual(FAVOUR.budget);
    }
    expect(new Set(pool.map((q) => q.kind))).toEqual(new Set(['favour', 'lost', 'gather']));
    expect(favourPool(home, 'snow').some((q) => q.id === 'elsa_flowers')).toBe(false);
  });

  it('about half of days 2–4 bring one; none on day 1 or the Festival; the plan is the same for the same seed', () => {
    let some = 0, none = 0;
    for (let seed = 1; seed <= 30; seed++) {
      expect(planDay(roundPlanOptions(runAt(1, seed))).favour).toBeUndefined();
      expect(planDay(roundPlanOptions(runAt(ROUND.days, seed))).favour).toBeUndefined();
      for (const day of [2, 3, 4]) {
        const a = planDay(roundPlanOptions(runAt(day, seed))).favour;
        expect(planDay(roundPlanOptions(runAt(day, seed))).favour).toEqual(a);
        if (a) { some++; expect(favourPool(home).some((q) => q.id === a.id)).toBe(true); } else none++;
      }
    }
    expect(some).toBeGreaterThan(25);
    expect(none).toBeGreaterThan(25);
    // Errand Runner makes them more likely.
    let more = 0;
    for (let seed = 1; seed <= 30; seed++) if (planDay(roundPlanOptions(runAt(3, seed, ['errand_runner']))).favour) more++;
    expect(more).toBeGreaterThan(some / 3);
  });

  it('each kind can be done on a round day, and pays Warmth toward the target and coins', async () => {
    for (const id of ['aino_glasses', 'rasmus_odd', 'elsa_flowers']) {
      const w = await favourWorld(id);
      doFavour(w, id);
      const pay = favourPay(getQuestDef(id)!);
      const done = w.state.questLog.find((r) => r.questId === id)!;
      expect(done).toMatchObject({ coins: pay.coins, warmth: pay.warmth });
      const o = dayOutcome(w.state, 0);
      expect(o.favours).toBe(1);
      expect(o.warmth).toBeGreaterThanOrEqual(pay.warmth);
      // Nobody else offers one, and the giver doesn't offer it twice.
      talk(w, getQuestDef(id)!.giver);
      expect(w.state.players[0]!.quests).toEqual([]);
      finishChat(w);
    }
  });

  it('Good Neighbour and Errand Runner add to the pay; Hilda\'s letter pays half as much again', async () => {
    const base = favourPay(getQuestDef('aino_glasses')!);
    const w = await favourWorld('aino_glasses', FAVOUR.letterBonus, ['good_neighbour', 'errand_runner']);
    doFavour(w, 'aino_glasses');
    const r = w.state.questLog[0]!;
    expect(base.coins).toBeGreaterThan(0);
    expect(r.coins).toBe(favourPay(getQuestDef("aino_glasses")!, FAVOUR.letterBonus).coins + 15);
    expect(r.warmth).toBe(favourPay(getQuestDef('aino_glasses')!, FAVOUR.letterBonus).warmth + 4);
  });

  it('Hilda\'s letter: taking it makes tomorrow\'s favour sure', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = runAt(3, seed);
      run.event = { id: 'hilda', done: false };
      expect(eventChoices(run).map((c) => c.choice)).toEqual(['favour', 'leave']);
      expect(answerEvent(run, 'favour')).toBe(true);
      expect(run.favourDay).toBe(3);
      const f = planDay(roundPlanOptions(run)).favour;
      expect(f, `seed ${seed}`).toBeDefined();
      expect(f!.bonus).toBe(FAVOUR.letterBonus);
    }
  });

  it('a story chapter is due after each round won, in order, and is told on day 2 or 3', () => {
    const s = freshSave();
    expect(storyDue(s)).toBeUndefined();
    s.meta.couriers.ronja = { ascension: 1, bestScore: 100, wins: 1, rounds: 1, festivalsWon: 1 };
    expect(storyDue(s)).toBe('hilda_1');
    s.album.favours.hilda_1 = { done: 1 };
    expect(storyDue(s)).toBeUndefined();
    s.meta.couriers.kai = { ascension: 1, bestScore: 100, wins: 2, rounds: 2, festivalsWon: 2 };
    expect(storyDue(s)).toBe('hilda_2');
    expect(nextChapter(storyChapters())).toBeUndefined();
    const run = runAt(1, 5);
    setStory(run, 'hilda_1');
    expect([2, 3]).toContain(run.storyDay);
    const f = planDay(roundPlanOptions({ ...run, day: run.storyDay! })).favour;
    expect(f?.id).toBe('hilda_1');
    expect(pickFavour(1, { chance: 0, story: 'hilda_1' }, () => undefined)).toBeUndefined(); // nobody in town: not today
  });

  it('a finished favour goes in the album, with its letter; a run keeps its story and promise through the save', async () => {
    const w = await favourWorld('hilda_1');
    doFavour(w, 'hilda_1');
    const s = applyRoundDay(freshSave(), w.state, { courier: 'ronja', card: 'sunny_rounds', day: 2 }).save;
    expect(s.album.favours.hilda_1).toEqual({ done: 1, first: { courier: 'ronja', round: 1, day: 2 } });
    const run = runAt(2, 7);
    setStory(run, 'hilda_2');
    run.favourDay = 3;
    const back = migrate(JSON.parse(JSON.stringify({ ...freshSave(), run }))).run!;
    expect(back).toMatchObject({ story: 'hilda_2', storyDay: run.storyDay, favourDay: 3 });
  });
});
