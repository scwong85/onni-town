import { isDuo } from '../src/sim/carry';
import { Button, emptyInput, type InputFrame } from '../src/sim/input';
import { CAPSULE_CENTER_Y } from '../src/sim/physics';
import { npcAt } from '../src/sim/routines';
import { teleportPlayer, TICK_RATE, update, type World } from '../src/sim/world';

/** One tick with `frame` for player `id` and nothing for everyone else. */
export function tickAs(w: World, id: number, f: Partial<InputFrame> = {}): void {
  // F2: an open Stamp choice stops the clock in free play too. Walking ticks wave the dawn choice away; a tick that
  // picks or skips keeps it, and the choices that deliveries open are left for the test to answer.
  const me = w.state.players[id];
  const choosing = ((f.buttons ?? 0) & (Button.PICK1 | Button.PICK2 | Button.PICK3 | Button.SKIP)) !== 0;
  if (me?.drafts.length && !choosing && !w.state.plan?.round && w.state.deliveries.length === 0) me.drafts = [];
  const inputs: (InputFrame | undefined)[] = [];
  inputs[id] = { ...emptyInput(w.state.tick), ...f };
  update(w, inputs);
}

const press = (w: World, id: number, bit: number) => { tickAs(w, id, { buttons: bit }); tickAs(w, id); };

/**
 * Test bot: teleports to a single-courier parcel (or a cart parcel when alone), picks it up, teleports to the recipient's door, hands it
 * over and clicks through the dialogue. Returns whether the parcel was delivered.
 */
export function botDeliver(w: World, id: number, uid: number): boolean {
  const s = w.state;
  const parcel = s.parcels.find((p) => p.uid === uid);
  if (!parcel || parcel.delivered || s.day.phase !== 'playing') return false;
  // Two-person parcels only alone (they go on the hand cart).
  if (isDuo(parcel.defId) && s.players.filter((q) => q.active).length > 1) return false;
  const p = s.players[id]!;
  if (!parcel.pet) {
    if (parcel.holder !== id) {
      teleportPlayer(w, id, { x: parcel.pos.x, y: parcel.pos.y + CAPSULE_CENTER_Y + 0.05, z: parcel.pos.z + 0.5 });
      tickAs(w, id); tickAs(w, id);
      press(w, id, Button.INTERACT);
      if (parcel.holder !== id) return false;
    }
  }
  for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
    // Wherever their routine has taken them right now.
    const npc = npcAt(w.level, parcel.recipientId, s.tick / TICK_RATE, s.plan.schedule, s.day.dayLength);
    teleportPlayer(w, id, { x: npc.x + dx * 0.9, y: npc.y + CAPSULE_CENTER_Y + 0.05, z: npc.z + dz * 0.9 });
    for (let i = 0; i < 3; i++) tickAs(w, id);
    if (parcel.holder !== id && !parcel.pet) return false; // a kitten got away, say
    press(w, id, Button.INTERACT);
    if (p.scene?.talk) press(w, id, Button.DROP); // started a chat instead: walk away
    if (parcel.delivered) break;
  }
  for (let i = 0; i < 8 && p.scene; i++) press(w, id, Button.INTERACT);
  return parcel.delivered;
}
