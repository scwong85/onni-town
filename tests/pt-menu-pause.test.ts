import { beforeAll, describe, expect, it } from 'vitest';
import { decodeInputs, encodeInputs } from '../src/net/protocol';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { createWorld, dialoguePause, TICK_RATE } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

describe('play test after A7: menus pause the day', () => {
  it('solo: with a menu open (AWAY) the clock stops; closing it starts it again', async () => {
    const run = newRun(5, { goodwill: true, slots: true }, 'ronja');
    const w = await createWorld(daySeed(run), 1, { plan: planDay(roundPlanOptions(run)), dayLength: ROUND.dayLength });
    for (let i = 0; i < TICK_RATE; i++) tickAs(w, 0);
    const tick = w.state.tick;
    for (let i = 0; i < TICK_RATE * 2; i++) tickAs(w, 0, { buttons: Button.AWAY });
    expect(w.state.tick).toBe(tick);
    tickAs(w, 0);
    expect(w.state.tick).toBe(tick + 1);
  });

  it('co-op: the day waits only once every courier is in a dialogue or a menu', () => {
    expect(dialoguePause({ players: [{ active: true, scene: null, away: true }, { active: true, scene: null }] })).toBe(false);
    expect(dialoguePause({ players: [{ active: true, scene: null, away: true }, { active: true, scene: {} }] })).toBe(true);
    expect(dialoguePause({ players: [{ active: true, scene: null, away: true }, { active: false, scene: null }] })).toBe(true);
  });

  it('the AWAY bit survives the network', () => {
    const f = decodeInputs(encodeInputs([{ tick: 9, moveX: 0, moveZ: 0, buttons: Button.AWAY | Button.JUMP, target: 3 }]))[0]!;
    expect(f.buttons).toBe(Button.AWAY | Button.JUMP);
    expect(f.target).toBe(3);
  });
});
