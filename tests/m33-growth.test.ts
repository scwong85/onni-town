import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import town from '../src/data/town.json';
import dialogue from '../src/data/dialogue.json';
import routines from '../src/data/routines.json';
import surprises from '../src/data/surprises.json';
import { npcDefs, parcelDefs } from '../src/sim/content';
import { districtAt, level, regions } from '../src/sim/level';

// M33–M35: the outlying districts grow to carry a start day on their own.
const NEW: Record<string, string[]> = {
  fell: ['lin_teahouse', 'bao_noodles', 'qiu_temple', 'ning_drum'],
  island: ['nella_cafe', 'jonne_nets', 'ole_boats', 'vilja_eggs'],
  cliffs: ['arvo_weather', 'kerttu_herbs', 'henrik_ropes'],
  hill: ['matti_sled', 'anneli_chalet'],
  skerries: ['gunnar_boards', 'tuva_lamps'],
  fogpoint: ['ingrid_bakes', 'rolf_angler'],
};
const TARGET: Record<string, number> = { fell: 10, island: 6, cliffs: 5, hill: 6, skerries: 8, fogpoint: 8 };
const talks = (dialogue as { talks: { id: string; npc: string; when?: { doing?: string[] } }[] }).talks;
const R = routines as unknown as { haunts: Record<string, { pos: number[] }>; routines: Record<string, { at: number; haunt: string; doing: string }[]> };

describe('M33–M35: district growth', () => {
  it('every outlying district meets its people target', () => {
    for (const [d, n] of Object.entries(TARGET)) expect(npcDefs.filter((x) => x.district === d).length, d).toBeGreaterThanOrEqual(n);
  });

  for (const [district, ids] of Object.entries(NEW)) {
    describe(district, () => {
      for (const id of ids) {
        it(`${id} is a whole person`, () => {
          const n = npcDefs.find((x) => x.id === id)!;
          expect(n, 'npcs.json').toBeTruthy();
          expect(n.district).toBe(district);
          expect(n.lines.map((l) => l.stars).sort()).toEqual([0, 1, 2, 2, 3, 3]);
          expect(n.stories.length).toBe(3);
          const home = level.npcs.find((x) => x.id === id)!;
          expect(home, 'a home in the level').toBeTruthy();
          expect(districtAt(home.pos[0]!, home.pos[2]!)).toBe(district);
          expect((home.handoff ?? []).length).toBeGreaterThanOrEqual(2);
          const stops = R.routines[id]!;
          expect(stops[0]!.haunt).toBe('home');
          expect(stops.length).toBeGreaterThanOrEqual(4);
          for (const s of stops) if (s.haunt !== 'home') expect(R.haunts[s.haunt], s.haunt).toBeTruthy();
          const mine = talks.filter((t) => t.npc === id);
          expect(mine.length).toBeGreaterThanOrEqual(3);
          // every routine activity a talk mentions exists, and every talk without a condition is the catch-all
          const doings = new Set(stops.map((s) => s.doing));
          for (const t of mine) for (const d of t.when?.doing ?? []) expect(doings.has(d), `${t.id}: ${d}`).toBe(true);
          expect(mine.some((t) => !t.when)).toBe(true);
          expect(parcelDefs.filter((p) => p.senders?.includes(id)).length).toBeGreaterThanOrEqual(2);
        });
      }
    });
  }

  it('Chinatown is a loop: two flights of stairs lead up to the terrace lane', () => {
    const fv = regions.find((r) => r.id === 'fell')!;
    const flights = fv.boxes.filter((b) => b.pos[0]! > 187 && b.pos[0]! < 197 && Math.abs(b.pos[2]! - -24) < 0.1 && b.size[1]! < 4);
    expect(flights.length).toBe(12);
    const upper = fv.boxes.filter((b) => b.pos[0]! > 187 && b.pos[0]! < 197 && Math.abs(b.pos[2]! - 6) < 0.1 && b.size[1]! < 4);
    expect(upper.length).toBe(12);
  });

  it('the temple court planters are low enough to mantle (one metre or less above the terrace)', () => {
    const fv = regions.find((r) => r.id === 'fell')!;
    const planters = fv.boxes.filter((b) => b.pos[2]! === -21 && b.size[0]! === 5);
    expect(planters.length).toBe(2);
    for (const p of planters) expect(p.size[1]!).toBeLessThanOrEqual(1.0);
  });

  it('the Island has a second bottle beach', () => {
    expect(surprises.beaches.length).toBeGreaterThanOrEqual(5);
  });

  it('every building on the town map has a mesh in the town kit (a prop with a collider and no mesh is an invisible wall)', () => {
    const b = readFileSync(new URL('../src/assets/models/town.glb', import.meta.url));
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { nodes: { name?: string }[] };
    const kit = new Set(json.nodes.map((n) => n.name).filter((n): n is string => Boolean(n) && !n!.includes('__')));
    const missing = [...new Set((town.props as { type: string }[]).map((p) => p.type))].filter((t) => !kit.has(t) && t !== 'bus_stop'); // the bus stop is built in code
    expect(missing).toEqual([]);
  });
});
