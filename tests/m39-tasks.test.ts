import { beforeAll, describe, expect, it } from 'vitest';
import { planDay } from '../src/sim/dayplan';
import { initPhysics, CAPSULE_CENTER_Y } from '../src/sim/physics';
import { createWorld, teleportPlayer, type World } from '../src/sim/world';
import { Button } from '../src/sim/input';
import { TICK_RATE } from '../src/sim/constants';
import { taskDef, taskDefs, challengeDefs, chainReady } from '../src/sim/tasks';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

async function day(id: string, pets: { owner: number; kind: 'pelican' }[] = []) {
  const plan = planDay({ seed: 7, players: 1, teamRank: 5, weather: 'clear', task: id, pets });
  plan.drafts = false; // no Stamp choice stopping the clock mid-test
  const w = await createWorld(7, 1, { plan, dayLength: 600 });
  return { w, plan };
}
const wait = (w: World, n: number) => { for (let i = 0; i < n; i++) tickAs(w, 0); };
const at = (w: World, x: number, y: number, z: number) => { teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.05, z }); wait(w, 20); };
const press = (w: World) => { tickAs(w, 0, { buttons: Button.INTERACT }); wait(w, 5); };
const mine = (w: World) => w.state.parcels.filter((q) => q.task);
/** Take a task parcel where it lies. */
const take = (w: World, i: number) => { const q = mine(w)[i]!; at(w, q.pos.x, q.pos.y, q.pos.z - 0.8); press(w); expect(q.holder, q.defId).toBe(0); };

describe('M39 task days', () => {
  it('has three for rounds, one of each kind, and one challenge for each district with a post keeper', () => {
    const kinds = ['climb', 'handover', 'storm'];
    expect(taskDefs.filter((t) => !t.challenge).map((t) => t.kind).sort()).toEqual(kinds);
    expect([...new Set(challengeDefs.map((t) => t.kind))].sort()).toEqual(kinds);
    expect(challengeDefs.map((t) => t.district).sort()).toEqual(['cliffs', 'fell', 'fogpoint', 'harbour', 'hill', 'island', 'oldtown', 'skerries']);
  });

  for (const def of taskDefs) {
    it(`${def.id}: the keeper waits at the goal and the task can be passed`, async () => {
      const { w, plan } = await day(def.id);
      if (def.challenge) { expect(plan.parcels.every((p) => p.task)).toBe(true); expect(plan.stream).toEqual([]); }
      else expect(plan.parcels.length).toBeGreaterThanOrEqual(def.parcels.length);
      const [gx, gy, gz] = def.goal;
      if (def.kind === 'handover') {
        const [sx, sy, sz] = def.start!;
        for (const f of [1 / 3, 2 / 3]) { at(w, sx + (gx - sx) * f, sy + (gy - sy) * f, sz + (gz - sz) * f); press(w); }
        expect(w.state.task!.helpers).toHaveLength(2);
        expect(chainReady(def, w.state.task!.helpers, 12)).toBe(true);
        // Taking it at the start of a standing line passes it on at once.
        const q = mine(w)[0]!;
        at(w, q.pos.x, q.pos.y, q.pos.z - 0.8);
        press(w);
        expect(q.delivered).toBe(true);
      } else {
        for (let i = 0; i < (def.need ?? 1); i++) {
          take(w, i);
          at(w, gx, gy, gz - 1);
          press(w);
          for (let n = 0; n < 6 && w.state.players[0]!.scene; n++) press(w);
          expect(mine(w)[i]!.delivered, mine(w)[i]!.defId).toBe(true);
        }
        if (def.kind === 'storm') wait(w, 100 * TICK_RATE);
      }
      expect(w.state.task!.result).toBe('passed');
      if (def.kind === 'storm') expect(w.state.task!.lost).toBe(def.parcels.length - def.need!);
    }, 20_000); // the storm runs 100 s of the game
  }

  it('a storm left alone is lost', async () => {
    const { w } = await day('round_storm');
    wait(w, 45 * TICK_RATE);
    expect(w.state.task).toMatchObject({ result: 'failed', lost: 5, saved: 0 });
  });

  it('a hand-over parcel cannot be walked there', async () => {
    const { w } = await day('round_handover');
    const [gx, gy, gz] = taskDef('round_handover')!.goal;
    take(w, 0);
    at(w, gx, gy, gz - 1);
    press(w);
    expect(mine(w)[0]!.delivered).toBe(false);
  });
});
