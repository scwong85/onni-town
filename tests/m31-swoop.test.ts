/** M31 Swoop: a dash past the recipient hands over what you carry, and gives the dash back. Needs Gale Dash. */
import { beforeAll, describe, expect, it } from 'vitest';
import { getParcelDef, parcelDefs } from '../src/sim/content';
import { planDay } from '../src/sim/dayplan';
import { Button } from '../src/sim/input';
import { CAPSULE_CENTER_Y, initPhysics } from '../src/sim/physics';
import { daySeed, newRun, ROUND, roundPlanOptions, skillsFor } from '../src/sim/round';
import { getStampDef, roundPerks } from '../src/sim/stamps';
import { createWorld, flourishesFor, setCourier, teleportPlayer, type World } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

async function townWith(courier: string, skills: string[], stamps: string[] = []): Promise<World> {
  const run = { ...newRun(11, { slots: true }, courier), day: 2, dawnPick: undefined };
  const plan = planDay(roundPlanOptions(run));
  delete plan.schedule;
  plan.surprises = { happenings: [] };
  const w = await createWorld(daySeed(run), 1, { plan, dayLength: ROUND.dayLength });
  setCourier(w, 0, { courier, stamps: [`${courier}_signature`, ...stamps], skills, gear: [] });
  return w;
}
/** Move the recipient to the spawn square (open ground). */
const doorOf = (w: World, npcId: string) => {
  const [x, , z] = w.level.spawn;
  w.level = { ...w.level, npcs: w.level.npcs.map((n) => (n.id === npcId ? { ...n, pos: [x, 0, z] as [number, number, number], yaw: 0 } : n)) };
  return { x, y: 0, z };
};
const plain = (id: string) => { const d = getParcelDef(id); return d.size === 'small' && !d.traits.some((t) => ['heavy', 'fragile', 'secret', 'alive'].includes(t)); };
const inHands = (w: World) => {
  const q = w.state.parcels.find((p) => !p.delivered && getParcelDef(p.defId).size !== 'duo')!;
  q.defId = parcelDefs.find((d) => plain(d.id))!.id;
  q.holder = 0; q.withSender = false;
  return q;
};
/** Stand 3.5 m short of the recipient, facing them, then dash (or just run) past. */
async function past(courier: string, skills: string[], dash: boolean) {
  const w = await townWith(courier, skills);
  const q = inHands(w);
  const d = doorOf(w, q.recipientId);
  teleportPlayer(w, 0, { x: d.x + 0.9, y: d.y + CAPSULE_CENTER_Y + 0.05, z: d.z - 3.5 });
  for (let i = 0; i < 5; i++) tickAs(w, 0);
  const p = w.state.players[0]!;
  p.facing = 0;
  tickAs(w, 0, { moveZ: 1, buttons: dash ? Button.DASH : 0 });
  let refreshed = false;
  for (let i = 0; i < 20 && !q.delivered; i++) tickAs(w, 0, { moveZ: 1 });
  if (q.delivered) refreshed = !p.dashUsed && (p.dashCount ?? 0) === 0;
  return { via: q.delivered ? w.state.deliveries.at(-1)!.via : null, refreshed, rec: w.state.deliveries.at(-1) };
}

describe('M31: Swoop', () => {
  it('is a skill that needs Gale Dash', () => {
    const d = getStampDef('skill_swoop');
    expect(d.skill).toBe(true);
    expect(d.needs).toBe('canDash');
    expect(roundPerks('ronja', [], ['skill_dash', 'skill_swoop']).swoop).toBe(1);
  });

  it('the shop offers it only once you can dash (Siri at once; others after Gale Dash)', () => {
    const run = (courier: string, skills: string[]) => ({ ...newRun(3, { slots: true }, courier), skills });
    expect(skillsFor(run('ronja', []))).not.toContain('skill_swoop');
    expect(skillsFor(run('ronja', ['skill_dash']))).toContain('skill_swoop');
    expect(skillsFor(run('siri', []))).toContain('skill_swoop');
    expect(skillsFor(run('ronja', ['skill_dash', 'skill_swoop']))).not.toContain('skill_swoop');
  });

  it('a dash past the recipient hands the parcel over and gives the dash back', async () => {
    const got = await past('ronja', ['skill_dash', 'skill_swoop'], true);
    expect(got.via).toBe('swoop');
    expect(got.refreshed).toBe(true);
    expect(got.rec?.flourishes).toContain('swoop');
  });

  it('no Swoop: the dash just runs past; Swoop without a dash: a walk past does not hand over', async () => {
    expect((await past('ronja', ['skill_dash'], true)).via).toBeNull();
    expect((await past('ronja', ['skill_dash', 'skill_swoop'], false)).via).toBeNull();
  });

  it('"Swooped!" is a style line of its own', () => {
    expect(flourishesFor({ traits: [], temperatureQuality: 1, condition: 1, onTime: false, streak: 0, far: false, golden: false, via: 'swoop' })).toEqual(['swoop']);
  });
});
