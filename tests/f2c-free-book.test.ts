import { beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { freshSave } from '../src/save/types';
import {
  applyPick, bindingPriceFree, collect, collectable, courierPriceFree, emptyFree, fitsBook, FREE, freePages, hireable, inFreePool, pagesLeft, resolvePick, signatureIds, simStamps,
} from '../src/sim/free';
import { planDay } from '../src/sim/dayplan';
import { festivalFor as festFor } from '../src/sim/free';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { bookPages, getStampDef, roundPerks, stampDefs } from '../src/sim/stamps';
import { createWorld, openDraftRound, setCourier, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';
import { perksFor } from '../src/sim/stamps';
import { petCap } from '../src/save/save';

beforeAll(async () => { await initPhysics(); });

const commonGeneral = stampDefs.find((s) => s.rarity === 'common' && !s.courier && !s.innate && !s.skill && s.freePlay !== false && s.effects.some((e) => e.op !== 'flag'))!;

describe('F2c: the free-play book', () => {
  it('pages grow with deliveries and bindings; prices rise with each courier hired', () => {
    const f = emptyFree();
    expect(freePages(f)).toBe(FREE.startPages);
    f.delivered = FREE.deliveriesPerPage * 5;
    f.bindings = 2;
    expect(freePages(f)).toBe(FREE.startPages + 5 + 2 * FREE.binding);
    expect(bindingPriceFree(f)).toBe(FREE.bindingPrice + 2 * FREE.bindingStep);
    const a = courierPriceFree(f);
    f.couriers.push('kai');
    expect(courierPriceFree(f)).toBeGreaterThan(a);
    expect(hireable(f)).not.toContain('kai');
  });

  it('a hired courier brings their kit verb but no subclass innate', () => {
    const ids = signatureIds(['ronja']);
    expect(ids.length).toBe(1);
    for (const id of ids) { expect(getStampDef(id).innate).toBe(true); expect(getStampDef(id).subclass).toBeFalsy(); }
    expect(simStamps({ couriers: ['ronja'], stamps: ['x'] })).toEqual([...ids, 'x']);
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

  it('pages decide what can be offered', () => {
    const commons = stampDefs.filter((d) => d.rarity === 'common' && !d.courier && !d.innate && !d.skill && d.freePlay !== false).map((d) => d.id);
    const book = commons.slice(0, 6); // six common Stamps: six pages
    expect(bookPages(book)).toBe(6);
    expect(fitsBook(book, 6, commons[7]!)).toBe(false);
    expect(fitsBook(book, 8, commons[7]!)).toBe(true);
    expect(fitsBook(book, 6, book[0]!)).toBe(false); // the upgrade takes one more page
    expect(fitsBook(book, 7, book[0]!)).toBe(true);
    expect(pagesLeft({ ...emptyFree(), stamps: book })).toBe(0);
  });

  it('in the world: offers come from the hired courier, picks join the book, a copy upgrades', async () => {
    const w = await createWorld(11, 1, { plan: planDay({ seed: 11, players: 1, dayNumber: 3 }), dayLength: 300 });
    const free = { ...emptyFree(), couriers: ['ronja'] };
    setCourier(w, 0, { courier: '', stamps: simStamps(free), free: { couriers: free.couriers, pages: freePages(free) } });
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

  it('a full book still offers three cards; one with no room pays coins when taken', async () => {
    const w = await createWorld(13, 1, { plan: planDay({ seed: 13, players: 1, dayNumber: 3 }), dayLength: 300 });
    const full = stampDefs.filter((d) => d.rarity === 'common' && !d.courier && !d.innate && !d.skill && d.freePlay !== false && d.effects.some((e) => e.op !== 'flag')).slice(0, 6).map((d) => d.id);
    setCourier(w, 0, { courier: '', stamps: full, free: { couriers: [], pages: bookPages(full) } });
    const p = w.state.players[0]!;
    p.drafts = [];
    openDraftRound(w);
    const offers = p.drafts[0]!.offers;
    expect(offers).toHaveLength(3);
    const coins0 = w.state.events.length;
    const stranger = offers.findIndex((o) => !full.includes(o));
    expect(stranger).toBeGreaterThanOrEqual(0); // a Stamp with no room is on offer
    const before = [...p.stamps];
    tickAs(w, 0, { buttons: [Button.PICK1, Button.PICK2, Button.PICK3][stranger]! }); tickAs(w, 0);
    expect(p.stamps).toEqual(before); // it did not join
    expect(w.state.events.slice(coins0).some((e) => e.type === 'skip' && e.coins > 0)).toBe(true);
  });

  it('offers from a full book vary from choice to choice (not the same three every time)', async () => {
    const w = await createWorld(14, 1, { plan: planDay({ seed: 14, players: 1, dayNumber: 3 }), dayLength: 300 });
    const held = stampDefs.filter((d) => d.rarity === 'common' && !d.courier && !d.innate && !d.skill && d.freePlay !== false && d.effects.some((e) => e.op !== 'flag')).slice(0, 3).map((d) => d.id);
    setCourier(w, 0, { courier: '', stamps: held, free: { couriers: [], pages: bookPages(held) } });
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
    expect(petCap(3, [], [])).toBe(2);
    expect(petCap(3, [], ['wilma'])).toBe(4);
    expect(petCap(3, [], ['kai'])).toBe(2);
  });

  it('skipping a free-play choice pays coins', async () => {
    const w = await createWorld(12, 1, { plan: planDay({ seed: 12, players: 1, dayNumber: 3 }), dayLength: 300 });
    setCourier(w, 0, { courier: '', stamps: [], free: { couriers: [], pages: 6 } });
    const p = w.state.players[0]!;
    p.drafts = [];
    openDraftRound(w);
    tickAs(w, 0, { buttons: Button.SKIP }); tickAs(w, 0);
    expect(p.drafts).toHaveLength(0);
    expect(w.state.events.some((e) => e.type === 'skip' && e.coins > 0)).toBe(true);
    void TICK_RATE; void pagesLeft;
  });

  it('save v19: an older save gains an empty book; a damaged one is cleaned', () => {
    const f = freshSave();
    expect(f.version).toBe(19);
    const old: Record<string, unknown> = { ...f, version: 18 };
    delete old.free;
    expect(migrate(old).free).toEqual(emptyFree());
    const bad = migrate({ ...f, free: { couriers: ['ronja', 'nobody'], stamps: ['tailwind', 'nope'], bindings: -3, delivered: 40, collected: ['tailwind+', 'nope'] } });
    expect(bad.free).toEqual({ couriers: ['ronja'], stamps: ['tailwind'], bindings: 0, delivered: 40, collected: ['tailwind'] });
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
    expect(pagesLeft(f)).toBe(FREE.startPages); // takes no pages
  });
});
