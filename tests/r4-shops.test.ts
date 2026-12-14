import { beforeAll, describe, expect, it } from 'vitest';
import { buyGear, freshSave } from '../src/save/save';
import { gearDefs, shopDefs } from '../src/sim/content';
import { planBoxes, planDay, shopFront } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { districtAt, regionAt, regions } from '../src/sim/level';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { shopRows, shopAction } from '../src/ui/shop';
import { createWorld, openShops, setCourier, teleportPlayer, type World, type WorldEvent } from '../src/sim/world';
import { perksFor } from '../src/sim/stamps';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const RESTORED = ['coast_road', 'fog_light', 'ferry_line', 'pass_road'];
const press = (w: World, bit = Button.INTERACT) => { tickAs(w, 0, { buttons: bit }); tickAs(w, 0); };

describe('R2 and R3: the region shops', () => {
  it('the boathouse store is in the Skerries and the lantern shop in Chinatown', () => {
    const b = shopDefs.find((s) => s.id === 'boathouse')!, l = shopDefs.find((s) => s.id === 'lantern_shop')!;
    expect(districtAt(b.counter[0], b.counter[2])).toBe('skerries');
    expect(districtAt(l.counter[0], l.counter[2])).toBe('fell');
  });

  it('each shop sells only its own gear, and the gear is nowhere else', () => {
    const mine = (id: string) => gearDefs.filter((g) => g.shop === id).map((g) => g.id).sort();
    expect(mine('boathouse')).toEqual(['net_bag', 'waxed_coat']);
    expect(mine('lantern_shop')).toEqual(['brazier_flask', 'cloud_shoes']);
    const s = freshSave();
    expect(shopRows('supply', s)).not.toContain('waxed_coat');
    expect(shopRows('boathouse', s)).toContain('data-act="buy:net_bag"');
    expect(shopRows('lantern_shop', s)).toContain('data-act="buy:brazier_flask"');
    expect(shopRows('lantern_shop', s)).not.toContain('net_bag');
  });

  it('buying takes the coins, needs the rank, and the gear works at once', () => {
    let s = { ...freshSave(), coins: 2000, rank: 5 };
    s = shopAction('lantern_shop', s, 'buy:brazier_flask')!;
    expect(s.coins).toBe(2000 - 750);
    expect(s.gear).toContain('brazier_flask');
    expect(perksFor([], 5, s.gear).cold).toBeCloseTo(0.7);
    expect(buyGear({ ...s, rank: 3 }, 'cloud_shoes')).toBeNull();      // rank 4 gear
    expect(buyGear({ ...s, coins: 10 }, 'cloud_shoes')).toBeNull();
    const shoes = shopAction('lantern_shop', s, 'buy:cloud_shoes')!;
    expect(perksFor([], 5, shoes.gear).heavy).toBeGreaterThan(perksFor([], 5, []).heavy);
    const bag = shopAction('boathouse', s, 'buy:waxed_coat')!;
    expect(perksFor([], 5, bag.gear).padding).toBeCloseTo(0.6);
  });

  it('the shops open only with their district', () => {
    const ids = (restored: string[]) => openShops(planDay({ seed: 5, players: 1, teamRank: 5, restored })).map((s) => s.id);
    expect(ids(['coast_road', 'fog_light'])).not.toContain('boathouse');
    expect(ids(['coast_road', 'fog_light', 'ferry_line'])).toContain('boathouse');
    expect(ids(['coast_road', 'fog_light', 'ferry_line'])).not.toContain('lantern_shop');
    expect(ids(RESTORED)).toContain('lantern_shop');
  });

  it('a counter stands clear of buildings and its front is open ground, and Interact there opens it', async () => {
    for (const id of ['boathouse', 'lantern_shop']) {
      const sh = shopDefs.find((s) => s.id === id)!;
      const front = shopFront(sh);
      const plan = planDay({ seed: 5, players: 1, teamRank: 5, restored: RESTORED });
      const boxes = planBoxes(plan);
      // nothing (a building, a lamp, a tree) stands where the courier shops
      const reg = regions.find((r) => r.id === regionAt(sh.counter[0], sh.counter[2]))!;
      for (const c of reg.colliders) {
        const hit = Math.abs(front.x - c.pos[0]!) < c.size[0]! / 2 + 0.35 && Math.abs(front.z - c.pos[2]!) < c.size[2]! / 2 + 0.35 && c.pos[1]! - c.size[1]! / 2 < 1.6;
        expect(hit, `${id}: collider at ${c.pos}`).toBe(false);
      }
      expect(boxes.length).toBeGreaterThan(0);
      const w = await createWorld(5, 1, { plan, dayLength: 900 });
      setCourier(w, 0, { rank: 5 });
      tickAs(w, 0, { buttons: Button.PICK1 }); tickAs(w, 0);
      teleportPlayer(w, 0, { x: front.x, y: CAPSULE_CENTER_Y + 0.05, z: front.z });
      tickAs(w, 0); tickAs(w, 0);
      press(w);
      const ev = w.state.events.filter((e): e is Extract<WorldEvent, { type: 'shop' }> => e.type === 'shop');
      expect(ev.map((e) => e.shopId), id).toEqual([id]);
    }
  });
});
