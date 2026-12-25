import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import npcs from '../src/data/npcs.json';
import parcels from '../src/data/parcels.json';
import { ACTIONS, DEFAULT_KEYMAP, setKeymap } from '../src/input/keymap';
import { actorAt, floorAt, gaugeAt, heldAt, parcelAt, pressedAt, type MoveClip } from '../src/render/movetrack';
import { PET_KINDS } from '../src/sim/content';
import { DASH, LEAPFROG, MOVEMENT, ROLL, STAY, STRIDE, VAULT } from '../src/sim/players';
import { AIM, JUGGLE } from '../src/sim/world';
import { courierDefs } from '../src/sim/round';
import { stylesOf } from '../src/sim/stamps';
import { ICON_NAMES } from '../src/ui/icons';
import { allMoves, buttonHtml, firstMoves, forgetMoves, markMovesSeen, movesId, movesOf, movesSeen, setMovesAuto } from '../src/ui/moves';

/** "How Wilma moves" (src/data/moves.json): the little scenes are data, so the data is what can go wrong. */
const all: [string, MoveClip][] = Object.entries(allMoves).flatMap(([id, set]) => set.clips.map((c): [string, MoveClip] => [`${id}: ${c.id}`, c]));
const clip = (id: string) => all.find(([, c]) => c.id === id)![1];
const ids = (json: unknown, key: string): Set<string> => new Set((Array.isArray(json) ? json : (json as Record<string, unknown>)[key] as { id: string }[]).map((x: { id: string }) => x.id));
const NPCS = ids(npcs, 'npcs'), PARCELS = ids(parcels, 'parcels');
const every = (c: MoveClip, f: (t: number) => void) => { for (let t = 0; t < c.length; t += 1 / 60) f(t); };
const flat = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);

describe('every courier and subclass has its scenes', () => {
  it('two or three for a courier', () => {
    for (const c of courierDefs) expect(movesOf(c.id)?.clips.length, c.id).toBeGreaterThanOrEqual(2);
    for (const c of courierDefs) expect(movesOf(c.id)!.clips.length, c.id).toBeLessThanOrEqual(3);
  });
  it('one for a subclass, with what it gives up in a line', () => {
    let n = 0;
    for (const c of courierDefs) for (const s of stylesOf(c.id)) {
      const set = movesOf(c.id, s.id);
      n++;
      expect(set?.clips.length, s.name).toBe(1);
      expect(set!.cost!.length, s.name).toBeGreaterThan(10);
      expect(set!.cost!.length, s.name).toBeLessThan(90);
    }
    expect(n).toBe(10);
  });
  it('and nobody else', () => {
    const known = courierDefs.flatMap((c) => [movesId(c.id), ...stylesOf(c.id).map((s) => movesId(c.id, s.id))]);
    expect(Object.keys(allMoves).sort()).toEqual(known.sort());
  });
});

describe.each(all)('%s', (_name, c) => {
  it('names real buttons, people, pets and parcels', () => {
    const actions = [...ACTIONS.map((a) => a.id as string), 'move'];
    expect(c.buttons.length).toBeGreaterThan(0);
    for (const b of c.buttons) {
      expect(actions).toContain(b.action);
      if (b.touch) expect(ICON_NAMES).toContain(b.touch);
      // A button that is explained is also pressed in the scene.
      expect((c.press ?? []).map((p) => p.action), `${c.id} presses ${b.action}`).toContain(b.action);
    }
    for (const p of c.press ?? []) {
      expect(actions).toContain(p.action);
      if (p.row !== undefined) expect(c.buttons[p.row]?.action).toBe(p.action);
    }
    expect(c.actors.filter((a) => a.who === 'courier').map((a) => a.id)).toEqual(['me']);
    expect(new Set(c.actors.map((a) => a.id)).size).toBe(c.actors.length);
    for (const a of c.actors) {
      if (a.who === 'npc') expect(NPCS, a.npc).toContain(a.npc);
      if (a.who === 'pet') expect(PET_KINDS).toContain(a.pet);
      if (a.with) expect(c.actors.map((x) => x.id)).toContain(a.with);
    }
    for (const q of c.parcels ?? []) expect(PARCELS, q.def).toContain(q.def);
    expect(c.title.length).toBeGreaterThan(2);
    expect(c.caption.length).toBeGreaterThan(40);
    expect(c.caption.length, 'fits beside the picture on a phone').toBeLessThan(215);
  });

  it('has a well-formed timeline', () => {
    expect(c.length).toBeGreaterThan(2);
    expect(c.length).toBeLessThan(6);
    expect(c.stills.length).toBeGreaterThanOrEqual(2);
    for (const s of c.stills) { expect(s).toBeGreaterThan(0); expect(s).toBeLessThan(c.length); }
    const who = c.actors.map((a) => a.id);
    for (const track of [...c.actors.map((a) => a.track), ...(c.parcels ?? []).map((q) => q.track)]) {
      expect(track[0]!.t).toBe(0);
      track.forEach((k, i) => { if (i) expect(k.t, `${c.id} ${JSON.stringify(k)}`).toBeGreaterThan(track[i - 1]!.t); expect(k.t).toBeLessThanOrEqual(c.length + 0.011); });
    }
    for (const q of c.parcels ?? []) q.track.forEach((k, i) => {
      if (k.by) expect(who).toContain(k.by);
      if (k.fly) { expect(q.track[i - 1]?.by, 'thrown by somebody').toBeTruthy(); expect(q.track[i + 1], 'and comes down').toBeTruthy(); }
    });
    for (const s of [...(c.labels ?? []), ...(c.press ?? []), ...(c.gauges ?? [])]) {
      expect(s.until).toBeGreaterThan(s.t);
      expect(s.until).toBeLessThanOrEqual(c.length + 0.011);
      if ('on' in s && s.on) expect(who).toContain(s.on);
    }
  });

  it('keeps feet on the ground, a roof or a crate unless in the air, and to speeds the game has', () => {
    for (const a of c.actors) every(c, (t) => {
      const p = actorAt(c, a.id, t), speed = Math.hypot(p.vel[0], p.vel[2]);
      expect(p.pos.every(Number.isFinite) && Number.isFinite(p.facing)).toBe(true);
      if (p.doing === 'run' || p.doing === 'stand' || p.doing === 'slide') expect(p.pos[1], `${a.id} at ${t.toFixed(2)}`).toBeCloseTo(floorAt(c, ...p.pos, t), 1);
      else expect(p.pos[1], `${a.id} at ${t.toFixed(2)}`).toBeGreaterThan(-0.05);
      expect(speed, `${a.id} at ${t.toFixed(2)}`).toBeLessThanOrEqual(a.who === 'pet' ? 16.5 : DASH.speed);
      if (p.doing === 'dive') expect(-p.vel[1]).toBeCloseTo(STRIDE.dive, 0);
    });
  });
});

describe("the scenes keep to the game's own numbers", () => {
  const peak = (c: MoveClip, id = 'me') => { let v = 0; every(c, (t) => { const p = actorAt(c, id, t); v = Math.max(v, Math.hypot(p.vel[0], p.vel[2])); }); return v; };
  const thrown = (c: MoveClip, n = 0) => { const tr = c.parcels![n]!.track, i = tr.findIndex((k) => k.fly); return { from: actorAt(c, 'me', tr[i]!.t).pos, to: tr[i + 1]!, t: tr[i]!.t }; };
  it('Ronja: the post slot from up to 4 m, the vault at its own speed', () => {
    const t = thrown(clip('post_slot')), box = clip('post_slot').set!.find((s) => s.kind === 'letterbox')!;
    expect(flat(t.from, box.at)).toBeLessThanOrEqual(4);
    expect(peak(clip('vault'))).toBeCloseTo(VAULT.launch, 1);
  });
  it('Kai: a Long shot is 10 m or more, 8 m with Aim, a lob 6 m at most; the Pass is tossed as high as in town', () => {
    const far = (id: string) => { const c = clip(id), t = thrown(c); return flat(t.from, actorAt(c, t.to.by!, t.to.t).pos); };
    expect(far('air_mail')).toBeGreaterThanOrEqual(10);
    expect(far('aim')).toBeGreaterThanOrEqual(8);
    expect(far('aim')).toBeLessThan(10); // so that the lower limit is what makes it one
    for (const n of [0, 1, 2]) { const c = clip('juggle'), t = thrown(c, n); expect(flat(t.from, actorAt(c, t.to.by!, t.to.t).pos)).toBeLessThanOrEqual(JUGGLE.range); }
    const p = clip('pass'), at = thrown(p).t, up = (parcelAt(p, p.parcels![0]!, at + 0.01).pos[1] - parcelAt(p, p.parcels![0]!, at).pos[1]) / 0.01;
    expect(up).toBeGreaterThan(9); expect(up).toBeLessThan(11.5);
    const a = clip('aim'), g = a.gauges![0]!;
    expect(gaugeAt(g, thrown(a).t), 'let go at the top of the pulse').toBeGreaterThanOrEqual(AIM.perfect);
  });
  it('Wilma comes down on the pet, not beside it, and goes on at the speed of a bounce', () => {
    const c = clip('leapfrog'), b = c.press!.find((p) => p.row === 1)!, t = b.t + 0.1;
    expect(flat(actorAt(c, 'me', t).pos, actorAt(c, 'corgi', t).pos)).toBeLessThan(0.3);
    expect(actorAt(c, 'me', t).pos[1]).toBeLessThanOrEqual(LEAPFROG.high);
    expect(peak(c)).toBeCloseTo(LEAPFROG.speed, 1);
  });
  it('Bruno heaves up to 3 m and rolls at his top speed; Siri tops out at hers', () => {
    const h = clip('heave'), t = thrown(h);
    expect(flat(heldAt(h, { t: 0, by: 'me' }, t.t), t.to.at!)).toBeLessThanOrEqual(3);
    expect(peak(clip('roll'))).toBeCloseTo(ROLL.top, 1);
    expect(peak(clip('stay_up'))).toBeCloseTo(STAY.top, 1);
    expect(MOVEMENT.gravity).toBe(22); // what movetrack.ts falls with
  });
});

describe('the buttons', () => {
  afterEach(() => setKeymap(DEFAULT_KEYMAP));
  it('show the key as bound, the controller button, or the button on the screen', () => {
    setKeymap({ ...DEFAULT_KEYMAP, keys: { ...DEFAULT_KEYMAP.keys, send: ['KeyV', ''] } });
    expect(buttonHtml({ action: 'send', how: '' }, 'keyboard')).toBe('<kbd>V</kbd>');
    expect(buttonHtml({ action: 'send', how: '' }, 'gamepad')).not.toContain('V<');
    expect(buttonHtml({ action: 'send', how: '', touch: 'board' }, 'touch')).toContain('ic-board');
    expect(buttonHtml({ action: 'jump', how: '' }, 'touch')).toContain('Jump');
    expect(buttonHtml({ action: 'move', how: '' }, 'gamepad')).toContain('Left stick');
    expect(buttonHtml({ action: 'move', how: '' }, 'keyboard').match(/<kbd>/g)).toHaveLength(4);
  });
  it('light up while the scene presses them', () => {
    const c = clip('post_slot'), p = c.press![0]!;
    expect(pressedAt(c, p.t + 0.01).map((x) => x.action)).toEqual(['throw']);
    expect(pressedAt(c, p.until + 0.01)).toEqual([]);
  });
});

describe('once each', () => {
  let kept: Record<string, string>;
  beforeEach(() => {
    kept = {};
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; }, removeItem: (k: string) => { delete kept[k]; } });
    forgetMoves();
  });
  afterEach(() => { vi.unstubAllGlobals(); setMovesAuto(true); });
  it('a courier and each of their subclasses count apart, and it is remembered', () => {
    expect(movesSeen('wilma')).toBe(false);
    markMovesSeen('wilma'); markMovesSeen('wilma');
    expect(movesSeen('wilma')).toBe(true);
    expect(movesSeen('wilma.a')).toBe(false);
    markMovesSeen('wilma.a');
    expect(JSON.parse(kept['onni.moves']!)).toEqual(['wilma', 'wilma.a']);
    forgetMoves();
    expect(movesSeen('wilma')).toBe(false);
  });
  it('does not open by itself a second time, nor in browser tests that did not ask', () => {
    markMovesSeen('kai');
    expect(firstMoves('kai')).toBe(false);
    setMovesAuto(false);
    expect(firstMoves('bruno')).toBe(false);
    expect(movesSeen('bruno')).toBe(false); // not used up by a test build
  });
  it('a broken list, or no storage at all, does no harm', () => {
    kept['onni.moves'] = '{nonsense';
    expect(movesSeen('siri')).toBe(false);
    vi.stubGlobal('localStorage', { getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); }, removeItem() { throw new Error('private'); } });
    markMovesSeen('siri');
    expect(movesSeen('siri')).toBe(true); // for this visit
    expect(movesOf('siri', 'c')).toBeUndefined();
  });
});
