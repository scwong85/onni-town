import { describe, expect, it } from 'vitest';
import decor from '../src/data/decor.json';
import level from '../src/data/testIsland.json';
import town from '../src/data/town.json';
import fogpoint from '../src/data/regions/fogpoint.json';
import fell from '../src/data/regions/fell.json';
import skerries from '../src/data/regions/skerries.json';

const fog = { boxes: [...fogpoint.boxes, ...fell.boxes, ...skerries.boxes], colliders: [...fogpoint.colliders, ...fell.colliders, ...skerries.colliders] };

// Graphics PR 10: the districts' dressing is render-only (no colliders), so it must never stand where couriers walk
// or where it would float or sink. tools/decor.py applies the same rules when it places things.
type Box = { pos: number[]; size: number[]; mat?: string; hidden?: boolean };
const items = decor.items as [string, number, number, number, number, number][];
const radius = decor.radius as Record<string, number>;
const wall = new Set(decor.wall);
const boxes = [...level.boxes, ...fog.boxes] as Box[];
const solid = boxes.filter((b) => b.size[1]! > 0.1 && !b.hidden);
const overlay: Box[] = [...boxes.filter((b) => ['path', 'plaza', 'wood', 'wood2'].includes(b.mat ?? '')),
  ...Object.values(level.shortcuts).flatMap((s) => s.boxes as Box[])];
const colliders = [...town.colliders, ...fog.colliders, ...level.districts.flatMap((d) => d.walls)] as Box[];
const inside = (b: Box, x: number, z: number, pad = 0) => Math.abs(x - b.pos[0]!) <= b.size[0]! / 2 + pad && Math.abs(z - b.pos[2]!) <= b.size[2]! / 2 + pad;
const top = (x: number, z: number) => { let t: number | null = null; for (const b of solid) if (inside(b, x, z)) t = Math.max(t ?? -1e9, b.pos[1]! + b.size[1]! / 2); return t; };
const spots: [number, number][] = [];
const collect = (v: unknown): void => {
  if (Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((n) => typeof n === 'number')) spots.push([v[0] as number, v[2] as number]);
  else if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === 'object') Object.values(v).forEach(collect);
};
collect([level.spots, level.duoSpots, level.npcs, level.parcels, level.springboards, level.places, level.busStops, level.spawn, level.districts.map((d) => [d.gates, d.signs])]);

describe('Graphics PR 10: district decor', () => {
  const ground = items.filter((i) => !wall.has(i[0]));

  it('covers every district named in the plan', () => {
    const at = (x0: number, z0: number, x1: number, z1: number) => ground.filter((i) => i[1] >= x0 && i[1] <= x1 && i[3] >= z0 && i[3] <= z1).length;
    expect(at(50, -110, 100, 10), 'hill').toBeGreaterThanOrEqual(40);
    expect(at(-100, -110, -50, 10), 'cliffs').toBeGreaterThanOrEqual(40);
    expect(at(-35, 66, 35, 102), 'island').toBeGreaterThanOrEqual(30);
    expect(at(-60, -262, -20, -122), 'coast road').toBeGreaterThanOrEqual(20);
    expect(at(99, -50, 361, 50), 'chinatown').toBeGreaterThanOrEqual(150);
    expect(at(-34, 124, 39, 311), 'skerries').toBeGreaterThanOrEqual(100);
    expect(items.filter((i) => i[0] === 'window_box').length).toBeGreaterThanOrEqual(40);
    expect(decor.kerbs.length).toBeGreaterThan(500);
  });

  it('stands level on solid ground, at the ground height', () => {
    for (const [kind, x, y, z] of ground) {
      const r = radius[kind]!;
      const t = top(x, z);
      expect(t, `${kind} at (${x}, ${z})`).not.toBeNull();
      expect(Math.abs(y - t!), `${kind} at (${x}, ${z}) height`).toBeLessThan(0.01);
      for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) expect(top(x + dx!, z + dz!), `${kind} at (${x}, ${z}) edge`).toBeCloseTo(t!, 1);
    }
  });

  it('keeps off paths, bridges, colliders and NPC or parcel spots', () => {
    for (const [kind, x, y, z] of ground) {
      const r = radius[kind]!;
      const where = `${kind} at (${x}, ${z})`;
      expect(overlay.some((b) => inside(b, x, z, r + 0.25)), `${where} on a path`).toBe(false);
      expect(colliders.some((c) => c.pos[1]! + c.size[1]! / 2 > y + 0.05 && inside(c, x, z, r + 0.15)), `${where} in a collider`).toBe(false);
      expect(spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < r + 1.0), `${where} near a spot`).toBe(false);
    }
  });

  it('hangs window boxes on a house front', () => {
    const houses = (town.props as { type: string; pos: number[] }[]).filter((p) => p.type.startsWith('house'));
    for (const [, x, , z] of items.filter((i) => i[0] === 'window_box')) {
      expect(houses.some((h) => Math.hypot(h.pos[0]! - x, h.pos[2]! - z) < 4.5), `window box at (${x}, ${z})`).toBe(true);
    }
  });

  it('runs kerbs only along paths on ground level, never across another path', () => {
    for (const [x, z] of decor.kerbs as [number, number, number][]) {
      expect(top(x, z), `kerb at (${x}, ${z})`).toBeCloseTo(0, 1);
      const on = overlay.filter((b) => inside(b, x, z));
      expect(on.length, `kerb at (${x}, ${z}) inside a path`).toBe(0);
    }
  });
});
