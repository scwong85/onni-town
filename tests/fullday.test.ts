import { describe, expect, it } from 'vitest';
import { level } from '../src/sim/level';
import { createWorld, dayResults, type World } from '../src/sim/world';
import { frame, interact, npcPos, parcelPos, run, walkTo } from './helpers';

/** Clicking on after a delivery starts a chat with the recipient (M11): not what these tests are about. */
const CHAT_EVENTS: string[] = ['talk', 'reply', 'bond'];

/** Walk the courier around the tower: parcel -> west side -> behind the tower -> Aino. */
async function playDay(seed: number): Promise<World> {
  const w = await createWorld(seed); // 180 s test day
  walkTo(w, parcelPos().x, parcelPos().z + 0.5);
  interact(w);
  for (const [x, z] of [[-14, 10], [-14, -9], [npcPos().x - 0.5, npcPos().z + 1]] as const) walkTo(w, x, z);
  interact(w); // deliver
  for (let i = 0; i < 4; i++) interact(w); // click through the dialogue
  run(w, 180 * 60, frame()); // run out the clock
  return w;
}

describe('full 180 s test day', () => {
  it('plays start to finish: pick up, carry, deliver, sunset', async () => {
    const w = await playDay(7);
    expect(level.npcs.length).toBeGreaterThan(0);
    expect(w.state.deliveries).toHaveLength(1);
    expect(w.state.deliveries[0]!.stars).toBe(3);
    expect(w.state.deliveries[0]!.golden).toBe(false);
    expect(w.state.day.phase).toBe('ended');
    expect(w.state.events.map((e) => e.type).filter((t) => !CHAT_EVENTS.includes(t))).toEqual(['pickup', 'delivered', 'goldenHour', 'sunset']);
    // 12 for three stars, ×1.5 for the care a fragile cake takes (M29), plus the M16 "Not a scratch!" flourish (a tenth, rounded).
    expect(dayResults(w.state)).toEqual({ deliveredCount: 1, stars: 3, warmth: 3, tips: 20, lateMail: 0 });
  }, 60_000);

  it('same seed gives an identical day', async () => {
    const a = await playDay(3), b = await playDay(3);
    expect(a.state).toEqual(b.state);
  }, 60_000);
});
