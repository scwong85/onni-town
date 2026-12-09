import { describe, expect, it } from 'vitest';
import level from '../src/data/testIsland.json';
import town from '../src/data/town.json';
import fog from '../src/data/regions/fogpoint.json';
import dressing from '../src/data/dressing.json';

/**
 * Graphics PR 2: props in the right place. Lamps, signs, trees, benches and crates stand on the ground, never in the
 * middle of a bridge, a narrow path, a building or a solid block, and never on a spot where someone stands or lands.
 * Pure data: town.json, the Fog Point region, the level, and the day dressing (lanterns, gate signs).
 */
type Box = { pos: number[]; size: number[]; mat?: string; visual?: boolean };
type Prop = { type: string; pos: number[] };
const CHECKED = new Set(['lamp', 'signpost', 'bench', 'tree_pine', 'tree_blossom', 'crate_stack', 'bush', 'mailbox', 'planter', 'drying_rack', 'lobster_pots']);

const inside = (b: Box, x: number, z: number, m = 0) =>
  Math.abs(x - b.pos[0]!) <= b.size[0]! / 2 - m && Math.abs(z - b.pos[2]!) <= b.size[2]! / 2 - m;
const top = (b: Box) => b.pos[1]! + b.size[1]! / 2;

const solids: Box[] = [...(level.boxes as Box[]), ...(fog.boxes as Box[])].filter((b) => !b.visual);
const paths: Box[] = [...(level.boxes as Box[]), ...(fog.boxes as Box[])].filter((b) => b.visual && b.mat === 'path');
const water = level.water as Box;
const shortcutBoxes: Box[] = Object.values(level.shortcuts as Record<string, { boxes: Box[] }>).flatMap((s) => s.boxes);
/** Bridges over the canal, and shortcut decks: their whole span, plus 2 m into each mouth, minus a 0.8 m kerb strip each side. */
const decks: Box[] = [...solids.filter((b) => b !== water && Math.abs(b.pos[2]! - water.pos[2]!) < 1 && b.size[0]! < 20 && b.size[2]! >= water.size[2]!), ...shortcutBoxes];
const onDeck = (b: Box, x: number, z: number) => {
  const narrowX = b.size[0]! < b.size[2]!;
  const hw = (narrowX ? b.size[0]! : b.size[2]!) / 2 - 0.8, hl = (narrowX ? b.size[2]! : b.size[0]!) / 2 + 2;
  const [a, c] = narrowX ? [x - b.pos[0]!, z - b.pos[2]!] : [z - b.pos[2]!, x - b.pos[0]!];
  return Math.abs(a) < hw && Math.abs(c) < hl;
};
const buildings: Box[] = [...(town.colliders as Box[]), ...(fog.colliders as Box[])].filter((c) => c.size[1]! >= 3.5 && Math.min(c.size[0]!, c.size[2]!) > 2);
type District = { id: string; gates: number[][]; signs?: number[][] };
const districts = level.districts as unknown as District[];
const keepClear: [string, number, number][] = [
  ...(level.spots as number[][]).map((s): [string, number, number] => ['parcel spot', s[0]!, s[2]!]),
  ...(level.npcs as { id: string; pos: number[]; handoff?: number[][] }[]).flatMap((n) => [
    [n.id, n.pos[0]!, n.pos[2]!] as [string, number, number],
    ...(n.handoff ?? []).map((h): [string, number, number] => [`${n.id} hand-off`, h[0]!, h[2]!]),
  ]),
  ...(level.springboards as number[][]).map((s): [string, number, number] => ['springboard', s[0]!, s[2]!]),
  ...Object.entries(level.busStops as Record<string, number[]>).map(([id, s]): [string, number, number] => [`bus stop ${id}`, s[0]!, s[2]!]),
  ...districts.flatMap((d) => d.gates.map((g): [string, number, number] => [`${d.id} gate`, g[0]!, g[2]!])),
];

function problems(what: string, x: number, y: number, z: number, kind: string): string[] {
  const out: string[] = [];
  const at = `${what} (${x}, ${y}, ${z})`;
  if (!solids.some((b) => inside(b, x, z, -0.05) && Math.abs(top(b) - y) <= 0.15)) out.push(`${at}: not standing on the ground`);
  if (solids.some((b) => inside(b, x, z, 0.1) && top(b) > y + 0.15)) out.push(`${at}: buried in a solid block`);
  const deck = decks.find((b) => onDeck(b, x, z));
  if (deck) out.push(`${at}: on a bridge or shortcut deck at (${deck.pos[0]}, ${deck.pos[2]})`);
  if (buildings.some((b) => inside(b, x, z, -0.2))) out.push(`${at}: inside a building`);
  for (const p of paths) {
    const narrowX = p.size[0]! < p.size[2]!, w = Math.min(p.size[0]!, p.size[2]!);
    if (w >= 4 || !inside(p, x, z)) continue;
    if (Math.abs(narrowX ? x - p.pos[0]! : z - p.pos[2]!) < w * 0.3) out.push(`${at}: in the middle of a ${w} m path`);
  }
  // A bush or tree may stand near a spot (they are part of a garden); posts and crates may not.
  const reach = kind === 'bush' || kind.startsWith('tree') ? 0.6 : 1.0;
  for (const [id, sx, sz] of keepClear) if (Math.hypot(x - sx, z - sz) < reach) out.push(`${at}: ${Math.hypot(x - sx, z - sz).toFixed(2)} m from ${id}`);
  return out;
}

describe('props in the right place', () => {
  it('town and Fog Point props: on the ground, off bridges, paths, buildings and spots', () => {
    const found: string[] = [];
    (town.props as Prop[]).forEach((p, i) => { if (CHECKED.has(p.type)) found.push(...problems(`town #${i} ${p.type}`, p.pos[0]!, p.pos[1]!, p.pos[2]!, p.type)); });
    (fog.props as Prop[]).forEach((p, i) => { if (CHECKED.has(p.type)) found.push(...problems(`fog #${i} ${p.type}`, p.pos[0]!, p.pos[1]!, p.pos[2]!, p.type)); });
    expect(found).toEqual([]);
  });

  it('lantern night lanterns and closed-district gate signs too', () => {
    const found: string[] = [];
    for (const [x, y, z] of dressing.lanterns as number[][]) found.push(...problems('lantern', x!, y!, z!, 'lamp'));
    for (const d of districts) {
      expect(d.signs?.length, `${d.id}: a sign for each gate`).toBe(d.gates.length);
      for (const [x, y, z] of d.signs ?? []) found.push(...problems(`${d.id} gate sign`, x!, y!, z!, 'signpost'));
    }
    expect(found).toEqual([]);
  });

  it('Lantern night keeps its promise: lanterns on the cliffs path and along the canal', () => {
    const l = dressing.lanterns as number[][];
    expect(l.some(([x]) => x! <= -50)).toBe(true);
    expect(l.filter(([, , z]) => z! > -40 && z! < -18).length).toBeGreaterThanOrEqual(8);
  });
});
