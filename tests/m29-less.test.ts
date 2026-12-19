import { describe, expect, it } from 'vitest';
import { BRIDGE_WORKS, levelFor, planDay } from '../src/sim/dayplan';
import { level } from '../src/sim/level';
import { npcAt, planSchedule } from '../src/sim/routines';
import { npcDefs } from '../src/sim/content';
import { petCanWalk } from '../src/sim/petpath';
import type { Level } from '../src/sim/level';
import { carryLocks, movementMods, TIP_CARE, tipCareOf, type ModParcel } from '../src/sim/carry';
import { cracksOf, findInteraction, puffsOf, scoreDelivery, temperatureQuality, type ParcelState } from '../src/sim/parcels';
import { perksFor } from '../src/sim/stamps';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';
import { getParcelDef } from '../src/sim/content';
import { createWorld } from '../src/sim/world';
import { Button } from '../src/sim/input';
import { tickAs } from './bots';

/** Cells reached by a walk on a 1 m grid from `from` until `to` is near (or -1 if never). */
function walkCells(lv: Level, from: { x: number; z: number }, to: { x: number; z: number }): number {
  const key = (x: number, z: number) => `${x},${z}`;
  const start: [number, number] = [Math.round(from.x), Math.round(from.z)];
  const seen = new Set([key(...start)]);
  const q = [start];
  for (let n = 0; n < q.length && n < 60000; n++) {
    const [x, z] = q[n]!;
    if (Math.abs(x - to.x) < 2 && Math.abs(z - to.z) < 2) return n;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, nz = z + dz;
      if (Math.abs(nx) > 120 || nz < -140 || nz > 80 || seen.has(key(nx, nz))) continue;
      if (petCanWalk(lv, { x, z }, 0.5, { x: nx, z: nz }, 1)) { seen.add(key(nx, nz)); q.push([nx, nz]); }
    }
  }
  return -1;
}

describe('M29: Bridge works closes the Grand Bridge', () => {
  const open = ['harbour', 'oldtown', 'hill', 'cliffs', 'island'] as never;
  it('stands on the Grand Bridge, too tall to jump, and Old Town is still reachable the long way round', () => {
    expect(BRIDGE_WORKS[0]!.x).toBeCloseTo(-9.25);
    expect(BRIDGE_WORKS[0]!.h).toBeGreaterThan(3.1); // a rank-4 double jump tops out near 3 m
    const from = { x: -9.25, z: -16 }, to = { x: -9.25, z: -42 };
    const usual = walkCells(levelFor({ weather: 'clear', event: 'none', open }), from, to);
    const closed = walkCells(levelFor({ weather: 'clear', event: 'bridge', open }), from, to);
    expect(usual).toBeGreaterThan(0);
    expect(closed).toBeGreaterThan(usual * 5); // reachable, but much further
  });

  it('townsfolk never walk through the hoarding on a Bridge Works day, and still go about on other days', () => {
    const DAY = 900;
    const inTown = npcDefs.map((n) => n.id);
    let hits = 0, crossings = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const event of ['bridge', 'none'] as const) {
        const schedule = planSchedule({ seed, restored: [], open: ['harbour', 'oldtown', 'hill', 'cliffs', 'island'], inTown, weather: 'clear', event });
        for (const id of Object.keys(schedule)) for (let t = 0; t < DAY; t += 0.5) {
          const p = npcAt(level, id, t, schedule, DAY);
          if (!p.walking) continue;
          const inside = BRIDGE_WORKS.some((b) => Math.abs(p.x - b.x) < b.w / 2 + 0.3 && Math.abs(p.z - b.z) < 0.5);
          if (inside && event === 'bridge') hits++;
          if (inside && event === 'none') crossings++;
        }
      }
    }
    expect(hits).toBe(0);
    expect(crossings).toBeGreaterThan(0); // on other days the Grand Bridge is a way through as before
    expect(planDay({ seed: 1, players: 1 }).schedule).toBeTruthy();
  });
});

describe('M29 step 4: fragile, hot and cold take a verb away', () => {
  const at = { x: 0, y: CAPSULE_CENTER_Y, z: 0 };
  const carried = (defId: string, how: Partial<ModParcel> = {}): ModParcel => ({ defId, holder: 0, holder2: null, delivered: false, ...how });

  it('fragile mail in hand, on the stack or in the satchel: no jump, glide, double jump or wall kick; Dry Bag and Featherfall lift it', () => {
    const k = perksFor([]);
    for (const how of [{}, { holder: null, bag: true, petOf: 0 }]) {
      const m = movementMods({ id: 0, pos: at }, [], [carried('cake', how)], k);
      expect([m.noJump, m.noGlide, m.airJump, m.wallKick]).toEqual([true, true, false, false]);
    }
    // On a pet's back it is the pet's problem.
    expect(movementMods({ id: 0, pos: at }, [], [carried('cake', { holder: null, pet: true, petOf: 0 })], k).noJump).toBeFalsy();
    expect(movementMods({ id: 0, pos: at }, [], [carried('yarn')], k).noJump).toBeFalsy();
    for (const id of ['dry_bag', 'featherfall']) {
      const lifted = perksFor([id]);
      expect(lifted.fragileAir).toBe(1);
      const m = movementMods({ id: 0, pos: at }, [], [carried('cake')], lifted);
      expect([m.noJump ?? false, m.noGlide, m.airJump]).toEqual([false, false, true]);
    }
  });

  it('cold mail: no dash; Ice Pack gives it back', () => {
    expect(movementMods({ id: 0, pos: at }, [], [carried('ice_cream')], perksFor([])).dash).toBe(false);
    expect(movementMods({ id: 0, pos: at }, [], [carried('soup')], perksFor([])).dash).toBe(true);
    expect(movementMods({ id: 0, pos: at }, [], [carried('ice_cream')], perksFor(['ice_pack'])).dash).toBe(true);
    expect(carryLocks([carried('ice_cream')], 0, perksFor([]))).toEqual({ fragile: false, cold: true });
  });

  it('hot mail: hands only; the satchel and pets take other mail, and Hot Pocket lets them take it', async () => {
    const w = await createWorld(31, 1, { parcels: ['yarn', 'soup'], dayLength: 900 });
    const s = w.state, p = s.players[0]!;
    const [yarn, soup] = s.parcels as [ParcelState, ParcelState];
    yarn.holder = 0; yarn.withSender = false;
    soup.withSender = false; soup.pos = { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z + 0.4 };
    const act = (opts: Record<string, unknown>) => findInteraction(s.parcels, w.level, p, s.players, opts)?.kind;
    // With room in the satchel or on a pet, soup still goes to the hands (yarn to the satchel), never the other way.
    expect(act({ bagRoom: 1 })).toBe('swap');
    expect(act({ petRoom: 1 })).toBe('swap');
    expect(act({ stackRoom: 2 })).not.toBe('stackPickup');
    expect(act({ bagRoom: 1, hotStash: true })).toBe('bagPickup');
    expect(act({ petRoom: 1, hotStash: true })).toBe('petPickup');
    // Soup in hand, yarn on the ground: the soup can't be stashed to free the hands, but yarn goes in the satchel.
    yarn.holder = null; yarn.pos = { ...soup.pos }; soup.holder = 0;
    expect(act({ bagRoom: 1 })).toBe('bagPickup');
    expect(perksFor(['hot_pocket']).hotStash).toBe(1);
  });

  it('puffs and cracks: three stars while a puff is left, two once gone; a crack costs a star', () => {
    expect(puffsOf('soup', 1)).toBe(3);
    expect(puffsOf('soup', 0.75)).toBe(2);
    expect(puffsOf('soup', 0.6)).toBe(1);
    expect(puffsOf('soup', 0.5)).toBe(0);
    expect(puffsOf('ice_cream', 0)).toBe(3);
    expect(puffsOf('ice_cream', 0.45)).toBe(1);
    expect(puffsOf('yarn', 0.5)).toBe(-1);
    expect(scoreDelivery({ condition: 1, temperatureQuality: temperatureQuality('soup', 0.51) })).toBe(3);
    expect(scoreDelivery({ condition: 1, temperatureQuality: temperatureQuality('soup', 0.5) })).toBe(2);
    expect([1, 0.85, 0.84, 0.55, 0.54, 0.2, 0.19].map(cracksOf)).toEqual([0, 0, 1, 1, 2, 2, 3]);
    // Cracks are the star steps: each one is a star less.
    for (const c of [1, 0.7, 0.3]) expect(scoreDelivery({ condition: c })).toBe(3 - cracksOf(c));
  });

  it('care tip: fragile, hot and cold pay ×1.5, once, as their own part', () => {
    expect(tipCareOf(getParcelDef('cake'))).toBe(TIP_CARE);
    expect(tipCareOf(getParcelDef('warm_egg'))).toBe(TIP_CARE); // hot and fragile: still once
    expect(tipCareOf(getParcelDef('yarn'))).toBe(1);
    expect(tipCareOf(getParcelDef('toolbox'))).toBe(1);
  });

  it('a dash with cold mail is refused, and the sim says so for the HUD', async () => {
    const w = await createWorld(31, 1, { parcels: ['ice_cream'], dayLength: 900 });
    const q = w.state.parcels[0]!;
    q.holder = 0; q.withSender = false;
    tickAs(w, 0, { buttons: Button.DASH }); tickAs(w, 0);
    expect(w.state.players[0]!.dashTime).toBeLessThanOrEqual(0);
    expect(w.state.events.some((e) => e.type === 'blocked' && e.what === 'dash')).toBe(true);
  });
});
