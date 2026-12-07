import { emptyInput, type InputFrame } from '../sim/input';

export const INPUT_BUFFER_TARGET = 2;
/** Above one frame's catch-up burst (main.ts runs up to 30 ticks in a slow frame), so bursts are not dropped. */
export const INPUT_BUFFER_MAX = 32;
/** Burst estimate decay per tick (halves in about 6 s). */
const BURST_DECAY = 0.998;

/**
 * Host-side queue of one guest's inputs. The host consumes exactly one frame per tick, in order, so its
 * simulation of that guest matches the guest's own prediction. A small jitter buffer smooths arrival
 * bunching; if starved the last frame repeats, if far behind the oldest frames are dropped.
 */
export class InputQueue {
  private queue: InputFrame[] = [];
  private highest = 0;
  private primed = false;
  private last: InputFrame = emptyInput();
  private arrived = 0;
  /** Recent peak of frames arriving between two ticks: a guest at low frame rate sends its ticks in bursts. */
  private burst = 1;
  /** Sequence number of the last fresh frame consumed. */
  ack = 0;
  starved = 0;
  dropped = 0;

  push(frames: readonly InputFrame[]): void {
    for (const f of frames) {
      if (f.tick > this.highest) { this.queue.push(f); this.highest = f.tick; this.arrived++; }
    }
  }

  /** The frame to simulate this tick. `fresh` is false when the previous frame is being repeated. */
  /** Frames to hold before consuming: 2 normally, about one burst when the guest's frames come in bunches. */
  get target(): number { return Math.min(INPUT_BUFFER_MAX - 2, Math.max(INPUT_BUFFER_TARGET, Math.ceil(this.burst))); }

  next(): { frame: InputFrame; fresh: boolean } {
    this.burst = Math.max(this.arrived, this.burst * BURST_DECAY);
    this.arrived = 0;
    const target = this.target;
    if (!this.primed && this.queue.length >= target) this.primed = true;
    if (this.primed) {
      while (this.queue.length > Math.max(INPUT_BUFFER_MAX, target * 2)) { this.queue.shift(); this.dropped++; }
      const f = this.queue.shift();
      if (f) {
        this.last = f;
        this.ack = f.tick;
        return { frame: f, fresh: true };
      }
      this.primed = false;
    }
    if (this.highest > 0) this.starved++;
    return { frame: this.last, fresh: false };
  }
}
