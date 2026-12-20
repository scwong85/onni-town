import { describe, expect, it } from 'vitest';
import { NotifyQueue, shortNote, touchMs, type Note } from '../src/ui/notify';

const n = (html: string, priority: Note['priority'] = 'normal', ms = 1000, merge?: string): Note => ({ html, priority, ms, ...(merge ? { merge } : {}) });

describe('notification queue (graphics PR 3)', () => {
  it('shows one note at a time, each for its own time, in the order they came', () => {
    const q = new NotifyQueue();
    q.push(n('a'), 0); q.push(n('b'), 0);
    expect(q.update(0)?.html).toBe('a');
    expect(q.update(999)?.html).toBe('a');
    expect(q.update(1000)?.html).toBe('b');
    expect(q.update(2000)).toBeNull();
    expect(q.nextChange()).toBeNull();
  });

  it('critical notes go first and cut a lesser note short; low ones wait their turn', () => {
    const q = new NotifyQueue();
    q.push(n('low', 'low'), 0); q.push(n('normal'), 0);
    expect(q.update(0)?.html).toBe('normal');
    q.push(n('seal', 'critical'), 100);
    expect(q.update(100)?.html).toBe('seal');
    expect(q.update(1100)?.html).toBe('low');
  });

  it('while others wait, a long note gives way after the hurry time; a critical one only to another critical one', () => {
    const q = new NotifyQueue({ cap: 3, mergeLow: false, counterMs: 2000, hurryMs: 1500 });
    q.push(n('long', 'normal', 4000), 0);
    expect(q.update(0)?.html).toBe('long');
    expect(q.nextChange()).toBe(4000); // alone, it keeps its time
    q.push(n('next'), 500);
    expect(q.nextChange()).toBe(1500);
    expect(q.update(1500)?.html).toBe('next');
    const c = new NotifyQueue({ cap: 3, mergeLow: false, counterMs: 2000, hurryMs: 1500 });
    c.push(n('seal', 'critical', 3000), 0); c.push(n('normal'), 0);
    expect(c.update(0)?.html).toBe('seal');
    expect(c.update(2000)?.html).toBe('seal');
    c.push(n('gull', 'critical', 3000), 2000);
    expect(c.update(2000)?.html).toBe('gull');
  });

  it('six at once: at most three wait, the oldest of the lowest priority go first', () => {
    const q = new NotifyQueue({ cap: 3, mergeLow: false, counterMs: 2000 });
    for (const [h, p] of [['l1', 'low'], ['c1', 'critical'], ['n1', 'normal'], ['l2', 'low'], ['n2', 'normal'], ['c2', 'critical']] as const) q.push(n(h, p), 0);
    const shown: string[] = [];
    for (let t = 0; t < 10_000; t += 100) { const c = q.update(t); if (c && shown[shown.length - 1] !== c.html) shown.push(c.html); }
    expect(shown).toEqual(['c1', 'c2', 'n2']); // the newer normal note is kept: it is the fresher news
  });

  it('on a phone, low notes with a merge key fold into a counter instead of taking turns', () => {
    const q = new NotifyQueue({ cap: 3, mergeLow: true, counterMs: 2000 });
    q.push(n('Ducks on the canal', 'low', 1800, 'town'), 0);
    q.push(n('Bells from the Hill', 'low', 1800, 'town'), 500);
    q.push(n('Mail boat in', 'low', 1800, 'mail'), 600);
    expect(q.update(600)).toBeNull();
    expect(q.counterText()).toBe('• +2 · ✉ +1'); // a key with no icon of its own counts with a dot
    expect(q.nextChange()).toBe(2500);
    q.update(2550);
    expect(q.counterText()).toBe('✉ +1');
    q.update(2700);
    expect(q.counterText()).toBe('');
    // On a desktop (no merging) the same notes take turns.
    const d = new NotifyQueue({ cap: 3, mergeLow: false, counterMs: 2000 });
    d.push(n('Ducks on the canal', 'low', 1800, 'town'), 0);
    expect(d.update(0)?.html).toBe('Ducks on the canal');
  });

  it('the phone form drops the grey asides and keeps its time short', () => {
    expect(shortNote('<b>Kaisu</b> hands you the <b>Yarn</b>: "For Mrs Pip." <span class="muted">♥ friendship</span>')).toBe('<b>Kaisu</b> hands you the <b>Yarn</b>: "For Mrs Pip."');
    expect(shortNote('Quest done: <b>X</b> <span class="muted">+5 🪙 · ♥ <b>Aino</b></span>')).toBe('Quest done: <b>X</b>');
    expect(touchMs(4200, 'normal')).toBe(2940);
    expect(touchMs(1600, 'low')).toBe(1800);
    expect(touchMs(9000, 'normal')).toBe(3600);
    expect(touchMs(2000, 'critical')).toBe(2600);
  });

  it('a note swiped away goes at once, and the next one waiting comes up', () => {
    const q = new NotifyQueue();
    q.push(n('a', 'normal', 5000), 0); q.push(n('b', 'normal', 5000), 0);
    expect(q.update(0)?.html).toBe('a');
    q.dismiss();
    expect(q.update(10)?.html).toBe('b');
    q.dismiss();
    expect(q.update(20)).toBeNull();
  });
});
