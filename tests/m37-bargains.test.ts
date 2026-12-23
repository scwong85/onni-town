import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { buy, daySeed, newRun, ROUND, roundDay, roundPlanOptions, shopStock, type RunState } from '../src/sim/round';
import { bargainDefs, getStampDef, MAX_BARGAINS, perksFor, personalOffers, roundPerks, roundPool, sharedOffer } from '../src/sim/stamps';
import { createWorld, setCourier, teleportPlayer, type World } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const runWith = (stamps: string[], over: Partial<RunState> = {}): RunState => ({ ...newRun(5, { slots: true }, 'ronja'), day: 2, stamps, ...over }) as RunState;

describe('M37: Bargains', () => {
  it('there are ten, each changing a rule, none in any ordinary draw', () => {
    const ids = bargainDefs().map((d) => d.id);
    expect(ids).toHaveLength(10);
    const drawn = new Set(roundPool('ronja', []).map((d) => d.id));
    for (const id of ids) {
      expect(drawn.has(id), id).toBe(false);
      expect(getStampDef(id).freePlay).toBe(false);
    }
    for (let seed = 0; seed < 40; seed++) {
      expect(ids).not.toContain(sharedOffer(seed, 1, []));
      for (const id of personalOffers(seed, 1, 0, [])) expect(ids).not.toContain(id);
    }
  });

  it('the shop always has one on the table, and none once the book holds two', () => {
    const bargains = (run: RunState) => shopStock(run).filter((q) => q.kind === 'stamp' && getStampDef(q.id).bargain);
    for (let day = 1; day <= 4; day++) expect(bargains(runWith([], { day }))).toHaveLength(1);
    const one = runWith(['late_shift']);
    expect(bargains(one)).toHaveLength(1);
    expect(bargains(one)[0]!.id).not.toBe('late_shift');
    expect(bargains(runWith(['late_shift', 'hot_coals']))).toHaveLength(0);
    expect(MAX_BARGAINS).toBe(2);
  });

  it('On Credit pays at once', () => {
    const run = runWith([], { coins: 500, shop: { stock: [{ kind: 'stamp', id: 'on_credit', price: 70 }], bought: [] } });
    expect(buy(run, 0)).toBe(true);
    expect(run.coins).toBe(500 - 70 + 120);
    expect(perksFor(['on_credit']).tips).toBeCloseTo(0.6);
  });

  it('Storm Contract brings the gale; Slim Pickings halves the mail', () => {
    expect(roundPlanOptions(runWith(['storm_contract'])).weather).toBe('gale');
    const plain = roundDay(runWith([])), slim = roundDay(runWith(['slim_pickings']));
    expect(slim.dawn).toBe(Math.ceil(plain.dawn! / 2));
    expect(slim.mailTarget!).toBeLessThan(plain.mailTarget!);
  });

  it('Hook and Line gives the Hook and takes the dash and the sled, skills bought or not', () => {
    const k = roundPerks('ronja', ['hook_and_line'], ['skill_dash', 'skill_sled']);
    expect([k.canHook, k.hookLine, k.canDash, k.canSled]).toEqual([1, 1, 0, 0]);
  });

  it('Paper Wings glides and slows the fall, and refuses heavy mail', () => {
    const k = roundPerks('ronja', ['paper_wings'], []);
    expect([k.canGlide, k.fragileAir, k.noHeavy]).toEqual([1, 1, 1]);
    expect(k.glideFall).toBeLessThan(roundPerks('ronja', [], []).glideFall);
  });
});

/** A round day with one plain parcel in hand and another carried, at the recipient's door. */
async function atDoor(stamps: string[]): Promise<{ w: World; hand: World['state']['parcels'][number]; other: World['state']['parcels'][number]; deliver: () => void }> {
  const run = runWith(stamps);
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'ronja', stamps: ['ronja_signature', ...stamps], skills: [], gear: [] });
  const plain = parcelDefs.find((d) => d.size === 'small' && !d.traits.length)!.id;
  const hand = w.state.parcels.find((q) => getParcelDef(q.defId).size !== 'duo')!;
  // A second parcel of our own (Slim Pickings days may start with only one).
  const other = { ...hand, uid: 99, pos: { ...hand.pos }, vel: { ...hand.vel }, spawn: { ...hand.spawn } };
  w.state.parcels.push(other);
  hand.defId = plain; hand.holder = 0; hand.withSender = false; hand.takenAt = 10;
  other.defId = plain; other.bag = true; other.petOf = 0; other.withSender = false; other.takenAt = 500;
  other.recipientId = w.level.npcs.find((n) => n.id !== hand.recipientId)!.id;
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === hand.recipientId ? { ...n, pos: [x, 0, z + 1.5] as [number, number, number], yaw: 0 } : n)) };
  const { Button } = await import('../src/sim/input');
  teleportPlayer(w, 0, { x, y: CAPSULE_CENTER_Y + 0.05, z });
  w.state.players[0]!.facing = 0;
  return { w, hand, other, deliver: () => { for (let i = 0; i < 30; i++) tickAs(w, 0); tickAs(w, 0, { buttons: Button.INTERACT }); for (let i = 0; i < 5; i++) tickAs(w, 0); } };
}

describe('M37: Bargains at the door', () => {
  it('Last In, First Out refuses the older parcel and takes it once the newer is gone', async () => {
    const d = await atDoor(['last_in']);
    d.deliver();
    expect(d.hand.delivered).toBe(false);
    d.other.delivered = true;
    d.w.state.players[0]!.scene = null;
    d.deliver();
    expect(d.hand.delivered).toBe(true);
  });

  it('Late Shift tips nothing before midday and adds nothing to the stars', async () => {
    const d = await atDoor(['late_shift']);
    d.deliver();
    expect(d.hand.delivered).toBe(true);
    expect(d.w.state.deliveries.at(-1)!.tip).toBe(0);
  });

  it('Slim Pickings adds three bonus stars and triples the tip', async () => {
    const a = await atDoor([]), b = await atDoor(['slim_pickings']);
    a.deliver(); b.deliver();
    const x = a.w.state.deliveries.at(-1)!, y = b.w.state.deliveries.at(-1)!;
    expect(y.warmth - x.warmth).toBe(3);
    expect(y.tip).toBeGreaterThan(x.tip * 2.5);
  });
});
