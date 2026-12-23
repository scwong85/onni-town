import type { Profile } from '../src/net/protocol';
import { GuestSession } from '../src/net/guest';
import { HostSession } from '../src/net/host';
import { LoopbackNetwork, VirtualClock, type LinkOptions } from '../src/net/loopback';
import { emptyInput, type InputFrame } from '../src/sim/input';
import { initPhysics } from '../src/sim/physics';
import { createWorld } from '../src/sim/world';
import type { Vec3 } from '../src/sim/types';

export const FRAME_MS = 1000 / 60;
export type Pad = (t: number) => Partial<InputFrame>;
export const idle: Pad = () => ({});
export const toFrame = (p: Partial<InputFrame>, tick: number): InputFrame => ({ ...emptyInput(tick), ...p, tick });

export interface Rig {
  clock: VirtualClock;
  net: LoopbackNetwork;
  host: HostSession;
  guests: GuestSession[];
  hostPad: Pad;
  guestPads: Pad[];
  /** Per rendered frame: guest 0's view positions keyed by player id. */
  views: Map<number, Vec3>[];
  hostHistory: { tick: number; pos: Record<number, Vec3> }[];
  step(): void;
  run(seconds: number): void;
  addGuest(name?: string): GuestSession;
}

export async function makeRig(link: LinkOptions, opts: { dayLength?: number; guests?: number; started?: boolean; parcels?: string[]; profile?: Profile } = {}): Promise<Rig> {
  await initPhysics();
  const clock = new VirtualClock();
  const net = new LoopbackNetwork(clock, link);
  const world = await createWorld(11, 1, { dayLength: opts.dayLength ?? 600, parcels: opts.parcels });
  const host = new HostSession(world, { name: 'Host' });
  host.attach(net.join('host'));
  const rig: Rig = {
    clock, net, host, guests: [], hostPad: idle, guestPads: [], views: [], hostHistory: [],
    addGuest(name = `G${rig.guests.length + 1}`) {
      const g = new GuestSession(net.join(`guest${rig.guests.length + 1}`), { name, now: () => clock.now, ...(opts.profile ? { profile: opts.profile } : {}) });
      rig.guests.push(g);
      rig.guestPads.push(idle);
      return g;
    },
    step() {
      clock.advance(FRAME_MS);
      host.tick((t) => toFrame(rig.hostPad(t), t));
      rig.guests.forEach((g, i) => g.tick((seq) => toFrame(rig.guestPads[i]!(seq), seq)));
      rig.guests.forEach((g) => g.frame(clock.now, FRAME_MS));
      const pos: Record<number, Vec3> = {};
      for (const p of host.world.state.players) if (p.active) pos[p.id] = { ...p.pos };
      rig.hostHistory.push({ tick: host.world.state.tick, pos });
      const g0 = rig.guests[0];
      if (g0 && g0.started) {
        const v = g0.view(1);
        rig.views.push(new Map(v.state.players.map((p, i) => [p.id, { ...v.positions[i]! }])));
      }
    },
    run(seconds) { for (let i = 0; i < Math.round(seconds * 60); i++) rig.step(); },
  };
  for (let i = 0; i < (opts.guests ?? 1); i++) rig.addGuest();
  if (opts.started !== false) host.start();
  return rig;
}

export const circle: Pad = (t) => ({ moveX: Math.sin(t / 25), moveZ: Math.cos(t / 25) });
