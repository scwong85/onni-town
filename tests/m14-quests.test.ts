import { beforeAll, describe, expect, it } from 'vitest';
import { migrate, upTo5 } from '../src/save/migrate';
import { applyDay, freshSave, loadSave, writeSave } from '../src/save/save';
import { isAvailable, npcDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { talkAt } from '../src/sim/dialogue';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { getQuestDef, questDefs, questOffer, type OfferContext } from '../src/sim/quests';
import { awaitingReply, createWorld, setCourier, teleportPlayer, TICK_RATE, type World, type WorldEvent } from '../src/sim/world';
import { botDeliver, tickAs } from './bots';
import { makeRig } from './net-helpers';

beforeAll(async () => { await initPhysics(); });

const press = (w: World, bit = Button.INTERACT, id = 0) => { tickAs(w, id, { buttons: bit }); tickAs(w, id); };
const wait = (w: World, s: number) => { for (let i = 0; i < Math.round(s * TICK_RATE); i++) tickAs(w, 0); };
const placement = (w: World, id: string) => w.level.npcs.find((n) => n.id === id)!;
/** Stand just behind a townsperson (clear of the parcels waiting in front of them) and press Interact. */
function talk(w: World, npcId: string): void {
  const n = placement(w, npcId);
  const yaw = n.yaw ?? 0;
  teleportPlayer(w, 0, { x: n.pos[0] - Math.sin(yaw) * 1.2, y: n.pos[1] + CAPSULE_CENTER_Y + 0.05, z: n.pos[2] - Math.cos(yaw) * 1.2 });
  wait(w, 1); // past the pause after the last dialogue
  press(w);
}
/** Read a chat to its end, answering with `choice` (0: take the quest on) if it asks. */
function finishChat(w: World, choice = 0): void {
  const p = w.state.players[0]!;
  for (let i = 0; i < 12 && p.scene; i++) {
    if (awaitingReply(p)) press(w, choice === 0 ? Button.PICK1 : Button.PICK2);
    else press(w);
  }
}
const questEvents = (w: World, id: string) => w.state.events.filter((e): e is Extract<WorldEvent, { type: 'quest' }> => e.type === 'quest' && e.progress.id === id);
const questParcel = (w: World, id: string) => w.state.parcels.find((q) => w.state.plan.parcels[q.uid]?.quest?.id === id)!;

/** Offer context as a fixed test day (everyone at their door) sees it. */
const fixedCtx = (seed: number, npcId: string, over: Partial<OfferContext> = {}): OfferContext => ({
  seed, npcId, rank: 5, hearts: 0, weather: 'clear', restored: [], done: [], today: [], active: [],
  inTown: npcDefs.filter((n) => isAvailable(n, [])).map((n) => n.id), ...over,
});
/** A seed on which `npcId` has an odd job today. */
const seedFor = (npcId: string, quest?: string) => {
  for (let s = 1; s < 500; s++) { const q = questOffer(fixedCtx(s, npcId)); if (q && (!quest || q.id === quest)) return s; }
  throw new Error(`no seed for ${npcId}`);
};
const fixedDay = (seed: number) => createWorld(seed, 1, { parcels: ['cake'], dayLength: 900 });

describe('M14 quest content', () => {
  it('every quest names real townsfolk, parcels, spots and letters, and its chats fill in', () => {
    const ids = new Set(npcDefs.map((n) => n.id));
    for (const q of questDefs) {
      expect(ids.has(q.giver)).toBe(true);
      expect(q.offer.length).toBeGreaterThan(0);
      expect(q.thanks.length).toBeGreaterThan(0);
      for (const st of q.steps) {
        expect(Boolean(st.carry) || Boolean(st.visit) || Boolean(st.back)).toBe(true);
        if (st.carry) { expect(ids.has(st.carry.from)).toBe(true); expect(ids.has(st.carry.to)).toBe(true); }
        if (st.visit) expect(st.visit.spots.length).toBeGreaterThanOrEqual(q.kind === 'story' ? 1 : 3);
      }
      if (q.when?.after) expect(getQuestDef(q.when.after)).toBeTruthy();
    }
    expect(questDefs.filter((q) => q.chain === 'hilda').length).toBeGreaterThanOrEqual(3);
    expect(new Set(questDefs.map((q) => q.kind))).toEqual(new Set(['favour', 'lost', 'round', 'gather', 'story']));
  });

  it('odd jobs come on some days, the next story step whenever it is unlocked', () => {
    const days = Array.from({ length: 60 }, (_, s) => questOffer(fixedCtx(s + 1, 'aino_baker')));
    expect(days.filter(Boolean).length).toBeGreaterThan(15);
    expect(days.filter((d) => !d).length).toBeGreaterThan(10);
    expect(questOffer(fixedCtx(3, 'hilda_sorter'))?.id).toBe('hilda_1');
    expect(questOffer(fixedCtx(3, 'hilda_sorter', { done: ['hilda_1'] }))).toBeNull(); // needs a heart with Hilda
    expect(questOffer(fixedCtx(3, 'hilda_sorter', { done: ['hilda_1'], hearts: 1 }))?.id).toBe('hilda_2');
    expect(questOffer(fixedCtx(3, 'hilda_sorter', { done: ['hilda_1', 'hilda_2', 'hilda_3', 'hilda_4'], hearts: 5 }))).toBeNull();
    // Three at a time, and Old Town quests wait for rank 2.
    const three = [{ id: 'a', step: 0, got: 0 }, { id: 'b', step: 0, got: 0 }, { id: 'c', step: 0, got: 0 }];
    expect(questOffer(fixedCtx(3, 'hilda_sorter', { active: three }))).toBeNull();
    const lumi = seedFor('lumi_tinker');
    expect(questOffer(fixedCtx(lumi, 'lumi_tinker', { rank: 1 }))).toBeNull();
  });

  it('ferry visitors are in town on some days only', () => {
    const days = Array.from({ length: 40 }, (_, s) => planDay({ seed: 900 + s, players: 1 }));
    const marit = days.filter((p) => p.schedule?.marit_books).length;
    expect(marit).toBeGreaterThan(8);
    expect(marit).toBeLessThan(32);
    for (const p of days) expect(Boolean(p.schedule?.albin_birds)).toBe(p.restored.includes('visitor:albin_birds'));
  });
});

describe('M14 quests in play (a bot)', () => {
  it('finishes a favour: fetch Aino\'s glasses from Halla', async () => {
    const w = await fixedDay(seedFor('aino_baker'));
    talk(w, 'aino_baker');
    const p = w.state.players[0]!;
    expect(talkAt(p.scene!.talk!.convo)!.id).toBe('quest:aino_glasses');
    finishChat(w, 0);
    expect(p.quests.map((q) => q.id)).toEqual(['aino_glasses']);
    const glasses = questParcel(w, 'aino_glasses');
    expect(w.state.plan.parcels[glasses.uid]!.senderId).toBe('halla_post'); // it waits with Halla
    expect(botDeliver(w, 0, glasses.uid)).toBe(true);
    expect(p.quests).toEqual([]);
    expect(questEvents(w, 'aino_glasses').map((e) => e.status)).toEqual(['accept', 'done']);
    expect(w.state.questLog).toMatchObject([{ playerId: 0, questId: 'aino_glasses', giver: 'aino_baker', coins: 30 }]);
    expect(w.state.bag).toEqual([]); // no evening at home on this day: no materials
    // Done for today: Aino doesn't ask again.
    talk(w, 'aino_baker');
    expect(talkAt(p.scene!.talk!.convo)!.id.startsWith('quest:')).toBe(false);
  });

  it('M28: on a free-play day (with finds) a favour also gives materials for the evening', async () => {
    const w = await fixedDay(seedFor('aino_baker'));
    w.state.plan.finds = [];
    talk(w, 'aino_baker');
    finishChat(w, 0);
    expect(botDeliver(w, 0, questParcel(w, 'aino_glasses').uid)).toBe(true);
    expect(w.state.bag).toEqual([{ playerId: 0, kind: 'jam', why: 'gift' }]);
    expect(w.state.events.some((e) => e.type === 'gather' && e.kind === 'jam' && e.from === 'aino_baker')).toBe(true);
  });

  it('finishes a lost-address parcel: someone in town reads the riddle', async () => {
    const w = await fixedDay(seedFor('rasmus_clerk', 'rasmus_odd'));
    talk(w, 'rasmus_clerk');
    finishChat(w, 0);
    const p = w.state.players[0]!;
    const odd = questParcel(w, 'rasmus_odd');
    expect(odd.recipientId).toBe('aino_baker');
    // Pick it up from Rasmus's counter.
    teleportPlayer(w, 0, { x: odd.pos.x, y: odd.pos.y + CAPSULE_CENTER_Y + 0.05, z: odd.pos.z + 0.5 });
    wait(w, 0.1);
    press(w);
    expect(odd.holder).toBe(0);
    expect(p.quests[0]!.known).toBeFalsy();
    // Ask Halla: she knows who bakes the bread.
    talk(w, 'halla_post');
    expect(talkAt(p.scene!.talk!.convo)!.id.startsWith('lost')).toBe(true);
    expect(p.scene!.talk!.about).toBe(npcDefs.findIndex((n) => n.id === 'aino_baker'));
    expect(p.quests[0]!.known).toBe(true);
    finishChat(w);
    expect(botDeliver(w, 0, odd.uid)).toBe(true);
    expect(questEvents(w, 'rasmus_odd').map((e) => e.status)).toEqual(['accept', 'reveal', 'done']);
  });

  it('finishes a round: four letterboxes, then back to Rasmus', async () => {
    const w = await fixedDay(seedFor('rasmus_clerk', 'rasmus_round'));
    talk(w, 'rasmus_clerk');
    expect(talkAt(w.state.players[0]!.scene!.talk!.convo)!.id).toBe('quest:rasmus_round');
    finishChat(w, 0);
    const p = w.state.players[0]!;
    const spots = getQuestDef('rasmus_round')!.steps[0]!.visit!.spots;
    for (const [i, [x, y, z]] of spots.entries()) {
      teleportPlayer(w, 0, { x: x + 0.6, y: y + CAPSULE_CENTER_Y + 0.05, z });
      wait(w, 0.1);
      if (i < spots.length - 1) expect(p.quests[0]!.got).toBe((1 << (i + 1)) - 1);
    }
    expect(p.quests[0]!.step).toBe(1); // all four: now bring them back
    talk(w, 'rasmus_clerk');
    expect(talkAt(p.scene!.talk!.convo)!.id).toBe('thanks:rasmus_round');
    finishChat(w);
    expect(p.quests).toEqual([]);
    expect(w.state.questLog.map((r) => r.questId)).toEqual(['rasmus_round']);
  });

  it('"not today" leaves the quest for another day; the chat goes on as usual', async () => {
    const w = await fixedDay(seedFor('aino_baker'));
    talk(w, 'aino_baker');
    finishChat(w, 1);
    const p = w.state.players[0]!;
    expect(p.quests).toEqual([]);
    expect(p.questsToday).toEqual(['aino_glasses']);
    expect(questEvents(w, 'aino_glasses').map((e) => e.status)).toEqual(['decline']);
    talk(w, 'aino_baker');
    expect(talkAt(p.scene!.talk!.convo)!.npc).not.toBe('#quest');
  });

  it('the story picks up where the save left off, and its letter is kept', async () => {
    const w = await fixedDay(5);
    setCourier(w, 0, { questsDone: ['hilda_1'], hearts: { hilda_sorter: 1 } });
    talk(w, 'hilda_sorter');
    const p = w.state.players[0]!;
    expect(talkAt(p.scene!.talk!.convo)!.id).toBe('quest:hilda_2');
    finishChat(w, 0);
    for (const [x, y, z] of getQuestDef('hilda_2')!.steps[0]!.visit!.spots) {
      teleportPlayer(w, 0, { x: x + 0.6, y: y + CAPSULE_CENTER_Y + 0.05, z });
      wait(w, 0.1);
    }
    talk(w, 'hilda_sorter');
    finishChat(w);
    expect(w.state.questLog).toMatchObject([{ questId: 'hilda_2', letter: 'ragnar_1' }]);
    // The evening keeps it: Coins, friendship, the letter, and the chain's next step for another day.
    const before = { ...freshSave(), quests: { done: ['hilda_1'] } };
    const { save, summary } = applyDay(before, { ...w.state, quests: { records: w.state.questLog } }, 0, true);
    expect(save.quests.done).toEqual(['hilda_1', 'hilda_2']);
    expect(save.letters).toEqual(['ragnar_1']);
    expect(save.friendship.hilda_sorter).toBeGreaterThanOrEqual(3);
    expect(save.coins).toBe(60);
    expect(summary.quests.map((q) => q.questId)).toEqual(['hilda_2']);
    const store = new Map<string, string>();
    const kv = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    writeSave(save, kv);
    expect(loadSave(kv)).toEqual(save);
  });

  it('a v3 save migrates to v4 with no quests yet', () => {
    const v3 = { ...freshSave(), version: 3, coins: 12 } as Record<string, unknown>;
    delete v3.quests; delete v3.letters;
    expect(upTo5(v3)).toMatchObject({ version: 5, coins: 12, quests: { done: [] }, letters: [] });
    expect(migrate({ ...freshSave(), quests: { done: ['hilda_1', 'nonsense'] }, letters: ['ragnar_1', 'x'] })).toMatchObject({ quests: { done: ['hilda_1'] }, letters: ['ragnar_1'] });
  });
});

describe('M14 quests online', () => {
  it('a guest takes a quest, does the round, and both sides agree on the quest log', async () => {
    const rig = await makeRig({ latencyMs: 40, jitterMs: 5, loss: 0 }, { guests: 1, started: false, dayLength: 900 });
    rig.run(1);
    const seed = seedFor('rasmus_clerk', 'rasmus_round');
    rig.host.start({ plan: { ...planDay({ seed, players: 2 }), schedule: undefined } }); // everyone at their door
    rig.run(1.5);
    const w = rig.host.world;
    const g = rig.guests[0]!;
    const n = placement(w, 'rasmus_clerk');
    const put = (x: number, y: number, z: number) => { teleportPlayer(w, 1, { x, y: y + CAPSULE_CENTER_Y + 0.05, z }); rig.run(0.6); };
    const tap = (bit: number) => { rig.guestPads[0] = () => ({ buttons: bit }); rig.run(0.15); rig.guestPads[0] = () => ({}); rig.run(0.25); };
    put(n.pos[0], n.pos[1], n.pos[2] - 1.2);
    tap(Button.INTERACT);
    const me = w.state.players[1]!;
    expect(talkAt(me.scene!.talk!.convo)!.id).toBe('quest:rasmus_round');
    for (let i = 0; i < 10 && me.scene; i++) tap(me.scene.talk && me.scene.line === talkAt(me.scene.talk.convo)!.lines.length - 1 && me.scene.talk.choice < 0 ? Button.PICK1 : Button.INTERACT);
    expect(me.quests.map((q) => q.id)).toEqual(['rasmus_round']);
    rig.run(0.5);
    expect(g.view(1).state.quests.active[1]?.map((q) => q.id)).toEqual(['rasmus_round']);
    for (const [x, y, z] of getQuestDef('rasmus_round')!.steps[0]!.visit!.spots) put(x + 0.6, y, z);
    rig.run(0.5);
    expect(g.view(1).state.quests.active[1]?.[0]).toMatchObject({ id: 'rasmus_round', step: 1 });
    put(n.pos[0], n.pos[1], n.pos[2] - 1.2);
    rig.run(0.6);
    tap(Button.INTERACT);
    for (let i = 0; i < 10 && me.scene; i++) tap(Button.INTERACT);
    rig.run(0.5);
    const gv = g.view(1).state.quests;
    expect(gv.records.map((r) => `${r.playerId}:${r.questId}`)).toEqual(['1:rasmus_round']);
    expect(gv.active[1]).toEqual([]);
    expect(rig.host.view(1).state.quests.records).toEqual(gv.records);
  }, 60_000);
});
