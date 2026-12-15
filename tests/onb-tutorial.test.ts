import { describe, expect, it } from 'vitest';
import stamps from '../src/data/stamps.json';
import { DEFAULT_KEYMAP, setKeymap } from '../src/input/keymap';
import { nearestPickup, pickFollow } from '../src/ui/deliveries';
import { controlRows, QUICK_ROWS, screenHtml, tipTargets, tutorialPages, tutorialTips } from '../src/ui/tutorial';

/** Onboarding: the guide's content is data, its controls follow the bindings, and every claim names something real. */
describe('tutorial content', () => {
  it('has the pages the player needs, in order', () => {
    expect(tutorialPages.map((p) => p.id)).toEqual(['welcome', 'controls', 'screen', 'deliver', 'day', 'stamps', 'subclass', 'ready']);
    for (const p of tutorialPages) { expect(p.title.length).toBeGreaterThan(3); if (!p.kind) expect(p.body.length).toBeGreaterThan(40); }
  });

  it('names every subclass of every courier (and only real ones)', () => {
    const names = (stamps as unknown as { styles: { courier: string; name: string }[] }).styles;
    const page = tutorialPages.find((p) => p.id === 'subclass')!.body;
    expect(names.length).toBe(10);
    for (const s of names) expect(page, `${s.courier}: ${s.name}`).toContain(s.name);
  });

  it('teaches the subclass thresholds the sim uses (3, 5 and 7 Stamps)', () => {
    const page = tutorialPages.find((p) => p.id === 'subclass')!.body;
    for (const n of [3, 5, 7]) expect(page).toContain(`${n} Stamps`);
  });

  it('describes the screen with every HUD part on both layouts', () => {
    const legend = tutorialPages.find((p) => p.kind === 'screen')!.legend!;
    for (const device of ['keyboard', 'touch'] as const) {
      const html = screenHtml(device, legend);
      expect((html.match(/class="tut-dot/g) ?? []).length).toBe(7);
      for (const [title] of Object.values(legend)) expect(html).toContain(title);
    }
    expect(Object.keys(legend)).toEqual(expect.arrayContaining(['clock', 'deliver', 'list']));
  });

  it('has the one-time tips the game asks for', () => {
    for (const id of ['parcel', 'clock', 'delivered', 'draft', 'shop', 'subclass', 'golden']) expect(tutorialTips[id], id).toBeTruthy();
  });
});

describe('quick start and tips', () => {
  it('the quick card needs only controls every device has', () => {
    for (const d of ['keyboard', 'touch', 'gamepad'] as const) {
      const names = controlRows(d).map(([n]) => n);
      for (const q of QUICK_ROWS) expect(names, `${d}: ${q}`).toContain(q);
    }
    expect(QUICK_ROWS.length).toBeLessThanOrEqual(5);
  });
  it('every pointed-at HUD part has a tip, and the subclass tip carries the thresholds', () => {
    for (const id of Object.keys(tipTargets)) expect(tutorialTips[id], id).toBeTruthy();
    expect(tipTargets.parcel).toBe('#objective');
    expect(tipTargets.clock).toBe('#hud-clock');
    expect(tutorialTips.subclass).toMatch(/Three.*Five.*seven/i);
  });
});

describe('tutorial controls', () => {
  it('lists the same verbs for every device', () => {
    const names = (d: 'keyboard' | 'touch' | 'gamepad') => controlRows(d).map(([n]) => n);
    for (const must of ['Move', 'Look around', 'Jump', 'Interact', 'Throw', 'Drop']) for (const d of ['keyboard', 'touch', 'gamepad'] as const) expect(names(d)).toContain(must);
  });

  it('teaches a rebound key as bound', () => {
    const rebound = { ...DEFAULT_KEYMAP, keys: { ...DEFAULT_KEYMAP.keys, interact: ['KeyV', ''] as [string, string] } };
    setKeymap(rebound);
    try {
      const row = controlRows('keyboard').find(([n]) => n === 'Interact')![1];
      expect(row).toContain('V');
      expect(row).not.toContain('>E<');
    } finally { setKeymap(DEFAULT_KEYMAP); }
  });

  it('shows touch buttons rather than keys on a phone', () => {
    const rows = controlRows('touch').map(([, t]) => t).join(' ');
    expect(rows).toContain('left half');
    expect(rows).not.toContain('Esc');
  });
});

describe('the Deliver-to card follows the nearest deliverable parcel', () => {
  const it3 = [{ uid: 1, dist: 80, riddle: false }, { uid: 2, dist: 12, riddle: false }, { uid: 3, dist: 5, riddle: true }];
  it('picks the nearest with a known recipient, not the first taken or a riddle', () => {
    expect(pickFollow(it3, null)).toBe(2);
    expect(pickFollow(it3, 1)).toBe(2);
  });
  it('stays on the current parcel unless another is clearly closer', () => {
    expect(pickFollow([{ uid: 1, dist: 20, riddle: false }, { uid: 2, dist: 18, riddle: false }], 1)).toBe(1);
    expect(pickFollow([{ uid: 1, dist: 20, riddle: false }, { uid: 2, dist: 10, riddle: false }], 1)).toBe(2);
  });
  it('has nothing to follow when every recipient is a riddle', () => {
    expect(pickFollow([{ uid: 3, dist: 5, riddle: true }], null)).toBeNull();
  });
});

describe('with empty hands the card points at the nearest parcel to collect', () => {
  const parcel = (uid: number, x: number, over: Record<string, unknown> = {}) => ({ uid, defId: 'cake', recipientId: 'aino_baker', pos: { x, y: 0, z: 0 }, holder: null, holder2: null, pet: false, flying: false, delivered: false, ...over });
  const at = { x: 0, z: 0 };
  it('picks the nearest one nobody carries, skipping delivered, carried, bagged and flying parcels', () => {
    const state = { parcels: [parcel(1, 40), parcel(2, 3, { holder: 1 }), parcel(3, 4, { delivered: true }), parcel(4, 5, { bag: true }), parcel(5, 6, { flying: true }), parcel(6, 12), parcel(7, 7, { cart: true })] } as never;
    expect(nearestPickup(state, at)?.q.uid).toBe(6);
    expect(nearestPickup(state, at)?.dist).toBe(12);
  });
  it('is null when nothing waits', () => {
    expect(nearestPickup({ parcels: [parcel(1, 3, { holder: 0 })] } as never, at)).toBeNull();
  });
});
