/**
 * Play test: "I open the dispatch board, send the pet, close it with button B, and the item appears in front of me."
 * B closes a panel and is also Drop: still held a frame after the panel shut, it reached the sim as a fresh Drop. A
 * press made in a panel belongs to that panel until it is let go.
 */
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { InputManager } from '../src/input';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions } from '../src/sim/round';
import { createWorld, HERD, setCourier, TICK_RATE, type World } from '../src/sim/world';
import { PadNav, type PadShortcuts } from '../src/ui/padnav';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });
afterEach(() => { vi.unstubAllGlobals(); });

const B = 1, A = 0, LT = 6;

/** One panel, the real menu navigation and the real input manager, polled in the order main.ts does each frame. */
function rig() {
  let pressed: number[] = [], stick = 0;
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [0, 0, 0, stick], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) }] });
  const panel = { open: false, onClose: () => {} };
  const el = { id: 'map', offsetParent: {}, querySelectorAll: () => [], querySelector: () => null } as unknown as HTMLElement;
  const nav = new PadNav([{ root: () => (panel.open ? el : null), close: () => { panel.open = false; panel.onClose(); } }], { zoom: () => {} } as unknown as PadShortcuts);
  const target = new EventTarget();
  const input = new InputManager(target as unknown as Window);
  let now = 0;
  /** One frame with these buttons down: what the sim gets from it. */
  const frame = (...down: number[]) => {
    pressed = down; now += 16;
    nav.poll(now, 0.016);
    input.padCaptured = nav.captured;
    input.poll();
    return input.sample(0, 0);
  };
  const time = vi.spyOn(performance, 'now').mockImplementation(() => now);
  onTestFinished(() => time.mockRestore());
  return { panel, target, frame, tilt: (y: number) => { stick = y; } };
}

async function dispatcher(): Promise<World> {
  const run = { ...newRun(11, { slots: true }, 'wilma'), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier: 'wilma', stamps: ['wilma_signature', 'wilma_sub_a', 'good_boy', 'adoption_day', 'long_leash'], skills: [], gear: [] });
  w.state.players[0]!.drafts = [];
  tickAs(w, 0); tickAs(w, 0);
  return w;
}
const openBoard = (w: World) => { tickAs(w, 0, { buttons: Button.SEND }); tickAs(w, 0); expect(w.state.players[0]!.board).toBe(true); };

describe('a press made in a panel stays with the panel', () => {
  it('B that closed a panel is no Drop while it is still held; the next B is', () => {
    const { panel, frame } = rig();
    panel.open = true;
    expect(frame().buttons).toBe(0);
    expect(frame(B).buttons).toBe(0);
    expect(panel.open).toBe(false);
    for (let i = 0; i < 9; i++) expect(frame(B).buttons & Button.DROP).toBe(0); // about 150 ms, a normal press
    expect(frame().buttons).toBe(0);
    expect(frame(B).buttons & Button.DROP).toBe(Button.DROP);
  });

  it('the same for A on a Close button (Jump); a button held since before the panel opened works on', () => {
    const { panel, frame } = rig();
    expect(frame(LT).buttons).toBe(Button.SLED);
    panel.open = true;
    expect(frame(LT).buttons).toBe(0);
    frame(LT, A);
    panel.open = false;
    expect(frame(LT, A).buttons).toBe(Button.SLED);
    expect(frame(LT).buttons).toBe(Button.SLED);
    expect(frame(LT, A).buttons).toBe(Button.SLED | Button.JUMP);
  });

  it.each(['bag', 'pet', 'hand'] as const)('the Dispatch board closed with B leaves the parcel where it was (%s)', async (where) => {
    const w = await dispatcher();
    const p = w.state.players[0]!, pet = w.state.pets.find((x) => x.owner === 0)!;
    const q = w.state.parcels.find((x) => !x.delivered && x.withSender)!;
    q.withSender = false;
    if (where === 'hand') q.holder = 0;
    if (where === 'bag') { q.bag = true; q.petOf = 0; }
    if (where === 'pet') { q.pet = true; q.petOf = 0; q.petSlot = pet.slot; }
    const { panel, target, frame } = rig();
    openBoard(w);
    panel.open = true;
    panel.onClose = () => { target.dispatchEvent(new CustomEvent('onni:dispatch', { detail: -1 })); };
    const from = w.state.events.length;
    for (let i = 0; i < 10; i++) tickAs(w, 0, frame(B));
    tickAs(w, 0, frame());
    expect(p.board).toBe(false);
    expect(w.state.events.slice(from).filter((e) => e.type === 'drop')).toEqual([]);
    expect([q.holder === 0, Boolean(q.bag), q.pet]).toEqual([where === 'hand', where === 'bag', where === 'pet']);
  });
});

describe('Send that closed the Dispatch board (the X key)', () => {
  it('stays closed when the key comes up, and sends no pet if it is held on', async () => {
    for (const ticks of [1, 5, Math.ceil(HERD.hold * TICK_RATE) + 5]) {
      const w = await dispatcher();
      openBoard(w);
      const from = w.state.events.length;
      for (let i = 0; i < ticks; i++) tickAs(w, 0, { buttons: Button.SEND });
      tickAs(w, 0);
      expect(w.state.players[0]!.board).toBe(false);
      expect(w.state.events.slice(from).map((e) => e.type).filter((t) => t === 'board' || t === 'petSend')).toEqual(['board']);
      openBoard(w); // and the next tap opens it again
    }
  });
});

describe('Drop with empty hands', () => {
  it('takes a parcel from a pet at heel, and leaves one that is off on an errand alone', async () => {
    const w = await dispatcher(), s = w.state;
    const [near, far] = s.pets.filter((q) => q.owner === 0);
    const [a, b] = s.parcels.filter((q) => !q.delivered && !q.pet && !q.bag);
    for (const [q, pet] of [[a!, near!], [b!, far!]] as const) Object.assign(q, { withSender: false, holder: null, pet: true, petOf: 0, petSlot: pet.slot });
    far!.errand = b!.uid;
    const drop = () => { tickAs(w, 0, { buttons: Button.DROP }); tickAs(w, 0); };
    drop();
    expect(a!.pet).toBe(false);
    drop();
    expect(b!.pet).toBe(true);
    expect(far!.errand).toBe(b!.uid);
  });
});

describe('LB is Send, and with the right stick it zooms', () => {
  const LB = 4, sent = (f: { buttons: number }) => (f.buttons & Button.SEND) !== 0;
  it('a zoom sends nothing, whichever goes first, even held on after the stick is let go', () => {
    const { frame, tilt } = rig();
    const seen = [frame(LB)]; // LB, then the stick
    tilt(1); for (let i = 0; i < 40; i++) seen.push(frame(LB));
    tilt(0); for (let i = 0; i < 40; i++) seen.push(frame(LB));
    seen.push(frame(), frame());
    tilt(1); seen.push(frame(), frame(LB), frame(LB)); // the stick, then LB
    tilt(0); seen.push(frame(), frame());
    expect(seen.some(sent)).toBe(false);
  });
  it('a tap is one press of Send as it comes up; a hold is Send held', () => {
    const { frame } = rig();
    const tap = [frame(LB), frame(LB), frame(), frame(), frame()].map(sent);
    expect(tap).toEqual([false, false, true, false, false]);
    const hold = Array.from({ length: 40 }, () => sent(frame(LB)));
    expect(hold.indexOf(true)).toBeLessThanOrEqual(13); // 0.2 s at 60 fps
    expect(hold.slice(13).every(Boolean)).toBe(true);
    expect(sent(frame())).toBe(false);
  });
  it('LB let go into a menu sends nothing', () => {
    const { frame, panel } = rig();
    const seen = [frame(LB)]; panel.open = true; seen.push(frame(LB), frame()); panel.open = false; seen.push(frame(), frame());
    expect(seen.some(sent)).toBe(false);
  });
});
