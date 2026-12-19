/**
 * The notification queue (graphics PR 3). Before, `Hud.toast()` had one slot: every new note replaced the last, so on a
 * busy moment all but one were lost, and each covered the middle of the screen. Now notes queue and show one at a time,
 * the most important first. On a phone, low-importance notes of one kind (friendship, new mail) merge into a small
 * counter ("♥ +3") instead of taking a turn each. Pure: no DOM, the time is passed in.
 */
export type Priority = 'critical' | 'normal' | 'low';

export interface Note {
  html: string;
  priority: Priority;
  /** How long it shows, in ms. */
  ms: number;
  /** Low notes with the same key merge into one counter on a phone (see MERGE_ICONS). */
  merge?: string;
}

/** The counters merged notes fold into. */
export const MERGE_ICONS: Record<string, string> = { friend: '♥', mail: '✉' };

const RANK: Record<Priority, number> = { critical: 0, normal: 1, low: 2 };

export interface QueueOptions {
  /** Notes waiting at most (the one showing not counted); past it the oldest of the lowest priority is dropped. */
  cap: number;
  /** Fold low notes that have a merge key into a counter (phones). */
  mergeLow: boolean;
  /** How long a merged counter stays up after its last note, in ms. */
  counterMs: number;
  /** While others wait, a note shows at most this long (a critical one only gives way to another critical one). */
  hurryMs?: number;
}

export class NotifyQueue {
  readonly waiting: Note[] = [];
  current: Note | null = null;
  private until = 0;
  private shownAt = 0;
  /** Merged counters: key -> count, and when each goes away. */
  readonly counters = new Map<string, { n: number; until: number }>();

  constructor(readonly opts: QueueOptions = { cap: 3, mergeLow: false, counterMs: 2600, hurryMs: 1500 }) {}

  push(note: Note, now: number): void {
    if (this.opts.mergeLow && note.priority === 'low' && note.merge) {
      const c = this.counters.get(note.merge);
      this.counters.set(note.merge, { n: (c && c.until > now ? c.n : 0) + 1, until: now + this.opts.counterMs });
      return;
    }
    // In priority order, first come first served within a priority.
    const at = this.waiting.findIndex((w) => RANK[w.priority] > RANK[note.priority]);
    if (at < 0) this.waiting.push(note); else this.waiting.splice(at, 0, note);
    while (this.waiting.length > this.opts.cap) {
      // Drop the oldest of the lowest priority waiting (never a critical one while a lesser one waits).
      const worst = Math.max(...this.waiting.map((w) => RANK[w.priority]));
      this.waiting.splice(this.waiting.findIndex((w) => RANK[w.priority] === worst), 1);
    }
    // A critical note cuts a lesser note short.
    if (this.current && RANK[note.priority] < RANK[this.current.priority] && note.priority === 'critical') this.until = Math.min(this.until, now);
  }

  /** Move on: returns the note to show now (null for none). */
  update(now: number): Note | null {
    if (this.current && now >= this.end()) this.current = null;
    if (!this.current && this.waiting.length) {
      this.current = this.waiting.shift()!;
      this.shownAt = now;
      this.until = now + this.current.ms;
    }
    for (const [k, c] of this.counters) if (c.until <= now) this.counters.delete(k);
    return this.current;
  }

  /** The note showing goes now (swiped away); the next one waiting comes up on the next update. */
  dismiss(): void { this.current = null; }

  /** When the next change is due (the note showing ends, or a counter goes), or null when nothing is up. */
  nextChange(): number | null {
    const times = [...(this.current ? [this.end()] : []), ...[...this.counters.values()].map((c) => c.until)];
    return times.length ? Math.min(...times) : null;
  }

  /** When the note showing ends: its own time, or sooner while others wait their turn. */
  private end(): number {
    const next = this.waiting[0];
    const hurry = this.opts.hurryMs ?? Infinity;
    if (!this.current || !next || (this.current.priority === 'critical' && next.priority !== 'critical')) return this.until;
    return Math.min(this.until, this.shownAt + hurry);
  }

  /** The counters' text, e.g. "♥ +3 · ✉ +2". */
  counterText(): string {
    return [...this.counters].map(([k, c]) => `${MERGE_ICONS[k] ?? '•'} +${c.n}`).join(' · ');
  }
}

/** The short form of a note for the phone's one-line ticker: the grey asides go. */
export const shortNote = (html: string): string => html.replace(/\s*<span class="muted">[^<]*(<[^/][^>]*>[^<]*<\/[^>]+>[^<]*)*<\/span>/g, '').trim();

/** How long a note shows on a phone: shorter, since the asides are gone (critical notes keep their time). */
export const touchMs = (ms: number, priority: Priority): number => (priority === 'critical' ? Math.max(ms, 2600) : Math.min(3600, Math.max(1800, Math.round(ms * 0.7))));
