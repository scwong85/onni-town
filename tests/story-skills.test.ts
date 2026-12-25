import { describe, expect, it } from 'vitest';
import { courierDefs } from '../src/sim/round';
import { perksFor, stampDefs, type Perks, type StampEffect } from '../src/sim/stamps';
import { skillTree, type SkillDef } from '../src/sim/storyskills';
import { createWorld, setCourier } from '../src/sim/world';
import { initPhysics } from '../src/sim/physics';
import { signatureIds } from '../src/sim/free';

/** What an effect rests on: without it the number changes and the courier does not. */
const RESTS_ON: Partial<Record<string, (k: Perks) => boolean>> = {
  glideFall: (k) => k.canGlide >= 1, glideSpeed: (k) => k.canGlide >= 1, thermals: (k) => k.canGlide >= 1,
  hurdler: (k) => k.stride >= 1, longJump: (k) => k.stride >= 1, strideWalk: (k) => k.stride >= 1,
  juggernaut: (k) => k.ram >= 1, wideBerth: (k) => k.formation >= 1, chargeGrip: (k) => k.bargeTime > 0,
  dashes: (k) => k.canDash >= 1, dashMul: (k) => k.canDash >= 1, airJumps: (k) => k.canAirJump >= 1, tailspin: (k) => k.canWallKick >= 1 && k.canDash >= 1,
  hookReach: (k) => k.canHook >= 1, hookKeep: (k) => k.canHook >= 1, sway: (k) => k.stack > 0, skyscraper: (k) => k.stack > 0,
  dive: (k) => k.canGlide >= 1, herdJob: (k) => k.petJobs >= 1, recall: (k) => k.petSend >= 1, sheepdog: (k) => k.petSend >= 1,
};

describe('story skills (every rank does something)', () => {
  it.each(courierDefs.map((c) => c.id))('%s', async (courier) => {
    await initPhysics();
    const w = await createWorld(1, 1);
    const tree = skillTree(courier);
    const perks = (talents: StampEffect[]): Perks => {
      setCourier(w, 0, { rank: 5, courier, stamps: signatureIds([courier]), skills: [], talents });
      return { ...w.state.players[0]!.perks };
    };
    /** Everything a skill needs first, all the way down. */
    const under = (d: SkillDef, seen = new Map<string, number>()): Map<string, number> => {
      for (const [id, n] of Object.entries(d.needs ?? {})) { seen.set(id, Math.max(seen.get(id) ?? 0, n)); under(tree.find((x) => x.id === id)!, seen); }
      return seen;
    };
    const dead: string[] = [];
    for (const d of tree) {
      const base = [...under(d)].flatMap(([id, n]) => tree.find((x) => x.id === id)!.ranks.slice(0, n).flatMap((r) => r.effects ?? []));
      d.ranks.forEach((r, i) => {
        if (!r.effects) return;
        const before = [...base, ...d.ranks.slice(0, i).flatMap((x) => x.effects ?? [])];
        const a = perks(before), b = perks([...before, ...r.effects]);
        for (const e of r.effects) {
          const k = e.stat as keyof Perks;
          if (a[k] === b[k] && e.stat !== 'stride') dead.push(`${d.name} ${i + 1}: ${e.stat} stays ${String(a[k])}`);
          if (RESTS_ON[e.stat] && !RESTS_ON[e.stat]!(b)) dead.push(`${d.name} ${i + 1}: ${e.stat} has nothing to work on`);
        }
      });
    }
    expect(dead).toEqual([]);
  });

  it('a hired Bruno does not shorten your throws in free play', () => {
    expect(perksFor(signatureIds(['bruno']), 5, [], true).throwCap).toBe(0);
    expect(perksFor(signatureIds(['bruno']), 5).throwCap).toBe(3);
    expect(stampDefs.length).toBeGreaterThan(0);
  });
});
