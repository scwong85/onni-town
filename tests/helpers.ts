import { Button, emptyInput, type InputFrame } from '../src/sim/input';
import { createWorld, update, type World } from '../src/sim/world';

export const frame = (over: Partial<InputFrame> = {}): InputFrame => ({ ...emptyInput(), ...over });

export function run(world: World, ticks: number, input: InputFrame | ((t: number) => InputFrame)): void {
  for (let t = 0; t < ticks; t++) {
    const f = typeof input === 'function' ? input(t) : input;
    // F2: an open Stamp choice stops the free-play clock; movement-style runs wave it away (a pick or skip keeps it).
    const me = world.state.players[0];
    if (me?.drafts.length && !world.state.plan?.round && !(f.buttons & (Button.PICK1 | Button.PICK2 | Button.PICK3 | Button.SKIP))) me.drafts = [];
    update(world, [f]);
  }
}

export async function settled(): Promise<World> {
  const w = await createWorld(1);
  run(w, 90, frame());
  return w;
}

import { level } from '../src/sim/level';
import { dayResults, teleportPlayer, TICK_DT } from '../src/sim/world';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';

export const interact = (w: World) => { run(w, 1, frame({ buttons: Button.INTERACT })); run(w, 1, frame()); };
export const dropIt = (w: World) => { run(w, 1, frame({ buttons: Button.DROP })); run(w, 1, frame()); };

/** Put the player on the ground next to a feet-level point. */
export function standAt(w: World, x: number, z: number, y = 0): void {
  teleportPlayer(w, 0, { x, y: y + CAPSULE_CENTER_Y + 0.02, z });
  run(w, 5, frame());
}

export const parcelPos = () => ({ x: level.parcels.cake![0], z: level.parcels.cake![2] });
export const npcPos = () => ({ x: level.npcs[0]!.pos[0], z: level.npcs[0]!.pos[2] });

/** Walk toward (x, z) with world-space input until within `tol` or `maxTicks`. */
export function walkTo(w: World, x: number, z: number, tol = 0.5, maxTicks = 1200): void {
  for (let t = 0; t < maxTicks; t++) {
    const p = w.state.players[0]!;
    const dx = x - p.pos.x, dz = z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (d <= tol) return;
    run(w, 1, frame({ moveX: dx / d, moveZ: dz / d }));
  }
}

export { dayResults, TICK_DT };
