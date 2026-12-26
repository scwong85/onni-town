import { beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { freshSave } from '../src/save/types';
import {
  applyPick, collect, collectable, courierPriceFree, emptyFree, equip, FREE, hireable, inFreePool, landPick, resolvePick, signatureIds, simStamps, slotsLeft, unequip,
} from '../src/sim/free';
import { planDay } from '../src/sim/dayplan';
import { festivalFor as festFor } from '../src/sim/free';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { getStampDef, roundPerks, stampDefs } from '../src/sim/stamps';
import { createWorld, openDraftRound, setCourier, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';
import { perksFor } from '../src/sim/stamps';
import { petCap } from '../src/save/save';

beforeAll(async () => { await initPhysics(); });

const commonGeneral = stampDefs.find((s) => s.rarity === 'common' && !s.courier && !s.innate && !s.skill && s.freePlay !== false && s.effects.some((e) => e.op !== 'flag'))!;

describe('F2c: the free-play book', () => {
  it('prices rise with each courier hired', () => {
    const f = emptyFree();
    const a = courierPriceFree(f);
    f.couriers.push('kai');
    expect(courierPriceFree(f)).toBeGreaterThan(a);
    expect(hireable(f)).not.toContain('kai');
  });

  it('a hired courier brings their kit verb but no subclass innate', () => {
    const ids = signatureIds(['ronja']);
    expect(ids.length).toBe(1);
    for (const id of ids) { expect(getStampDef(id).innate).toBe(true); expect(getStampDef(id).subclass).toBeFalsy(); }
    expect(simStamps({ couriers: ['ronja'], equipped: ['x'] })).toEqual([...ids, 'x']);
  });

  it('the pool: no legendaries, skills, keepsakes or round-only Stamps; only hired couriers', () => {
    const perks = roundPerks('ronja', [], []);
    const pool = stampDefs.filter((s) => inFreePool(s, ['ronja'], [], perks));
    expect(pool.length).toBeGreaterThan(20);
    expect(pool.some((s) => s.rarity === 'legendary' || s.skill || s.keepsake || s.innate)).toBe(false);
    expect(pool.some((s) => s.freePlay === false)).toBe(false);
    expect(pool.some((s) => s.courier && s.courier !== 'ronja')).toBe(false);
    expect(pool.some((s) => s.courier === 'ronja')).toBe(true);
    expect(stampDefs.filter((s) => s.freePlay === false).map((s) => s.id)).toContain('good_neighbour');
  });

  it('rounds\' unlocks are open in free play for a hired courier; legendaries and badges stay shut', () => {
    const open = (id: string, couriers: string[]) => stampDefs.some((s) => s.id === id && inFreePool(s, couriers, [], roundPerks('siri', [], [])));
    expect(open('franking', [])).toBe(true); // a locked common
    expect(open('tailspin', [])).toBe(false); // Siri's rare: needs Siri hired...
    const perks = perksFor(signatureIds(['siri']), 5, [], true);
    const siri = stampDefs.filter((s) => ['second_gear', 'tailspin', 'crampons', 'dry_bag'].includes(s.id) && inFreePool(s, ['siri'], [], perks)).map((s) => s.id);
    expect(siri).toContain('tailspin');
    expect(siri).toContain('crampons'); // a Fell Stamp
    expect(stampDefs.some((s) => (s.rarity === 'legendary' || s.keepsake) && inFreePool(s, ['siri'], [], perks))).toBe(false);
  });

  it('a duplicate upgrades once, then pays coins; a new Stamp joins', () => {
    const id = commonGeneral.id;
    expect(resolvePick([], id)).toEqual({ kind: 'add', id });
    const up = resolvePick([id], id);
    expect(up).toEqual({ kind: 'upgrade', from: id, to: `${id}+` });
    const book = applyPick([id], up);
    expect(book).toEqual([`${id}+`]);
    expect(resolvePick(book, id).kind).toBe('payout'); // the Stamp+ is held already
    expect(resolvePick([`${id}+`], `${id}+`).kind).toBe('payout');
  });

  it('every Stamp takes one slot whatever its rarity; a full loadout sends new finds to the collection', () => {
    const pick = (r: string) => stampDefs.find((d) => d.rarity === r && !d.courier && !d.innate && !d.skill && !d.keepsake && d.freePlay !== false)!.id;
    const [c, u, r] = [pick('common'), pick('uncommon'), pick('rare')];
    const free = { ...emptyFree(), stamps: [c, u, r], equipped: [c, u, r] };
    expect(slotsLeft(free)).toBe(FREE.slots - 3);
    const full = stampDefs.filter((d) => !d.courier && !d.innate && !d.skill && !d.keepsake && d.freePlay !== false).slice(10, 10 + FREE.slots).map((d) => d.id);
    // a pick with every slot taken lands unequipped; an upgrade of an equipped copy keeps its place
    const add = landPick(['a'], full, FREE.slots, { kind: 'add', id: c });
    expect(add.owned).toEqual(['a', c]);
    expect(add.equip).toBe(false);
    const up = landPick([c], [c], FREE.slots, { kind: 'upgrade', from: c, to: `${c}+` });
    expect(up).toEqual({ owned: [`${c}+`], equipped: [`${c}+`], equip: true });
    // an upgrade of a copy left in the collection stays there
    expect(landPick([c], [], FREE.slots, { kind: 'upgrade', from: c, to: `${c}+` }).equipped).toEqual([]);
    expect(landPick([], [], FREE.slots, { kind: 'add', id: c }).equip).toBe(true);
  });

  it('equip and unequip move Stamps between the collection and play, within the slots', () => {
    const ids = stampDefs.filter((d) => !d.courier && !d.innate && !d.skill && !d.keepsake && d.freePlay !== false).slice(0, FREE.slots + 2).map((d) => d.id);
    let f = { ...emptyFree(), stamps: ids, equipped: ids.slice(0, FREE.slots) };
    expect(equip(f, ids[FREE.slots]!)).toBeNull(); // full
    expect(equip(f, 'not_owned')).toBeNull();
    f = { ...f, equipped: unequip(f, ids[0]!)! };
    expect(f.equipped).not.toContain(ids[0]);
    expect(f.stamps).toContain(ids[0]); // still owned
    expect(equip(f, ids[FREE.slots]!)).toEqual([...f.equipped, ids[FREE.slots]!]);
  });

  it('in the world: offers come from the hired courier, picks join the book, a copy upgrades', async () => {
    const w = await createWorld(11, 1, { plan: planDay({ seed: 11, players: 1, dayNumber: 3 }), dayLength: 300 });
    const free = { ...emptyFree(), couriers: ['ronja'] }; // nothing owned yet
    setCourier(w, 0, { courier: '', stamps: simStamps(free), free: { couriers: free.couriers, owned: free.stamps, equipped: free.equipped, slots: FREE.slots } });
    const p = w.state.players[0]!;
    p.drafts = [];
    openDraftRound(w);
    expect(p.drafts).toHaveLength(1);
    const offers = p.drafts[0]!.offers;
    expect(offers).toHaveLength(3);
    for (const o of offers) { const d = getStampDef(o); expect(d.rarity).not.toBe('legendary'); expect(!d.courier || d.courier === 'ronja').toBe(true); }
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    expect(p.stamps).toContain(offers[0]);
    expect(p.drafts).toHaveLength(0);
    // The same Stamp offered again upgrades it (when it can).
    const first = offers[0]!;
    p.drafts = [{ round: 9, offers: [first, offers[1]!, offers[2]!] }];
    tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
    const ev = w.state.events.filter((e) => e.type === 'stamp' || e.type === 'skip').at(-1)!;
    if (ev.type === 'stamp') { expect(ev.replaces).toBe(first); expect(p.stamps).toContain(`${first}+`); }
    else expect(ev.coins).toBeGreaterThan(0);
  });

  it('with every slot taken, a new pick goes to the collection and the perks stay as they were', async () => {
    const w = await createWorld(13, 1, { plan: planDay({ seed: 13, players: 1, dayNumber: 3 }), dayLength: 300 });
    const eight = stampDefs.filter((d) => d.rarity === 'common' && !d.courier && !d.innate && !d.skill && d.freePlay !== false && d.effects.some((e) => e.op !== 'flag')).slice(0, FREE.slots).map((d) => d.id);
    setCourier(w, 0, { courier: '', stamps: eight, free: { couriers: [], owned: eight, equipped: eight, slots: FREE.slots } });
    const p = w.state.players[0]!;
    let offers: readonly string[] = [], newOne = -1;
    for (let i = 0; i < 12 && newOne < 0; i++) {
      p.drafts = [];
      openDraftRound(w);
      offers = p.drafts[0]!.offers;
      expect(offers).toHaveLength(3);
      newOne = offers.findIndex((o) => !eight.includes(o) && resolvePick(eight, o).kind === 'add');
    }
    expect(newOne).toBeGreaterThanOrEqual(0);
    const n0 = w.state.events.length;
    tickAs(w, 0, { buttons: [Button.PICK1, Button.PICK2, Button.PICK3][newOne]! }); tickAs(w, 0);
    expect(p.free!.owned).toContain(offers[newOne]); // collected
    expect(p.free!.equipped).toEqual(eight); // not equipped
    expect(p.stamps).toEqual(eight);
    const ev = w.state.events.slice(n0).find((e) => e.type === 'stamp');
    expect(ev && ev.type === 'stamp' && ev.equipped).toBe(false);
  });

  it('offers from a full book vary from choice to choice (not the same three every time)', async () => {
    const w = await createWorld(14, 1, { plan: planDay({ seed: 14, players: 1, dayNumber: 3 }), dayLength: 300 });
    const held = stampDefs.filter((d) => d.rarity === 'common' && !d.courier && !d.innate && !d.skill && d.freePlay !== false && d.effects.some((e) => e.op !== 'flag')).slice(0, 3).map((d) => d.id);
    setCourier(w, 0, { courier: '', stamps: held, free: { couriers: [], owned: held, equipped: held, slots: FREE.slots } });
    const p = w.state.players[0]!;
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) { p.drafts = []; openDraftRound(w); expect(p.drafts[0]!.offers).toHaveLength(3); seen.add([...p.drafts[0]!.offers].sort().join(',')); }
    expect(seen.size).toBeGreaterThan(2);
  });

  it('a hired kit brings the verb without the trade-off, and Wilma brings her four pets', () => {
    const wilma = signatureIds(['wilma']);
    const withCost = perksFor(wilma, 3, []);
    const free = perksFor(wilma, 3, [], true);
    expect(withCost.noHeavy).toBe(1);
    expect(free.noHeavy).toBe(0); // heavy parcels stay in your own hands
    expect(free.walk).toBeCloseTo(perksFor([], 3, []).walk, 5);
    expect(free.petSend).toBe(1); // the verb stays
    expect(perksFor(signatureIds(['kai']), 3, [], true).noCart).toBe(0);
    expect(perksFor(signatureIds(['siri']), 3, [], true).noSatchel).toBe(0);
    expect(perksFor(signatureIds(['bruno']), 2, [], true).canGlide).toBe(1);
    expect(petCap(3, [], [])).toBe(1);
    expect(petCap(3, [], ['wilma'])).toBe(4);
    expect(petCap(3, [], ['kai'])).toBe(1);
  });

  it('skipping a free-play choice pays coins', async () => {
    const w = await createWorld(12, 1, { plan: planDay({ seed: 12, players: 1, dayNumber: 3 }), dayLength: 300 });
    setCourier(w, 0, { courier: '', stamps: [], free: { couriers: [], owned: [], equipped: [], slots: FREE.slots } });
    const p = w.state.players[0]!;
    p.drafts = [];
    openDraftRound(w);
    tickAs(w, 0, { buttons: Button.SKIP }); tickAs(w, 0);
    expect(p.drafts).toHaveLength(0);
    expect(w.state.events.some((e) => e.type === 'skip' && e.coins > 0)).toBe(true);
    void TICK_RATE;
  });

  it('save v20: an older save gains an empty book; a damaged one is cleaned; v19 books equip their first 8', () => {
    const f = freshSave();
    expect(f.version).toBe(35);
    const old: Record<string, unknown> = { ...f, version: 18 };
    delete old.free;
    expect(migrate(old).free).toEqual(emptyFree());
    const bad = migrate({ ...f, free: { couriers: ['ronja', 'nobody'], stamps: ['tailwind', 'nope'], bindings: -3, delivered: 40, collected: ['tailwind+', 'nope'] } });
    expect(bad.free).toEqual({ couriers: ['ronja'], stamps: ['tailwind'], equipped: ['tailwind'], bindings: 0, delivered: 40, collected: ['tailwind'] });
    const many = collectable().slice(0, 12);
    const v19 = migrate({ ...f, version: 19, free: { couriers: [], stamps: many, bindings: 0, delivered: 0, collected: [] } });
    expect(v19.free.stamps).toEqual(many);
    expect(v19.free.equipped).toEqual(many.slice(0, FREE.slots));
    // an equipped list can only hold owned Stamps, once each, up to the slots
    expect(migrate({ ...f, free: { couriers: [], stamps: many.slice(0, 2), equipped: [many[0], many[0], many[5]], bindings: 0, delivered: 0, collected: [] } }).free.equipped).toEqual([many[0]]);
  });

  it('every 5th free-play day is a Festival with its own weather, event and mail', () => {
    expect(festFor(4, 5)).toBeUndefined();
    const f = festFor(15, 5)!;
    expect(f).toBeDefined();
    expect(festFor(5, 1)).toBeDefined();
    expect(festFor(5, 1)!.id).not.toBe('lighthouse');
    const plan = planDay({ seed: 77, players: 1, dayNumber: 15, weather: f.weather, event: f.event, festival: { id: f.id, name: f.name, ...(f.onlyParcels ? { onlyParcels: f.onlyParcels } : {}) } });
    expect(plan.festival).toEqual({ id: f.id, name: f.name });
    if (f.onlyParcels) for (const q of plan.parcels.filter((x) => x.defId !== 'rank_letter')) expect(f.onlyParcels).toContain(q.defId);
  });

  it('the collection counts different Stamps and pays at milestones', () => {
    let f = emptyFree();
    const ids = collectable();
    expect(ids.length).toBeGreaterThan(100);
    expect(ids.some((id) => getStampDef(id).rarity === 'legendary')).toBe(false);
    let paid = 0;
    for (let i = 0; i < 10; i++) { const r = collect(f, ids[i]!); f = r.free; paid += r.coins; }
    expect(f.collected).toHaveLength(10);
    expect(paid).toBe(100);
    expect(collect(f, `${ids[0]!}+`).coins).toBe(0); // the Stamp+ is the same Stamp
    expect(collect(f, ids[0]!).free.collected).toHaveLength(10);
  });

  it('the bigger milestones also earn a Keepsake', () => {
    let f = emptyFree();
    const ids = collectable();
    let kept: string | undefined;
    for (let i = 0; i < 25; i++) { const r = collect(f, ids[i]!); f = r.free; if (r.keepsake) kept = r.keepsake; }
    expect(kept).toBeDefined();
    expect(getStampDef(kept!).keepsake).toBe(true);
    expect(f.stamps).toContain(kept);
    expect(f.equipped).toContain(kept); // always on
    expect(slotsLeft(f)).toBe(FREE.slots); // and takes no slot
  });
});
