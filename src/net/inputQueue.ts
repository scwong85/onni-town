import { emptyInput, type InputFrame } from '../sim/input';

export const INPUT_BUFFER_TARGET = 2;
export const INPUT_BUFFER_MAX = 6;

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
  /** Sequence number of the last fresh frame consumed. */
  ack = 0;
  starved = 0;
  dropped = 0;

  push(frames: readonly InputFrame[]): void {
    for (const f of frames) {
      if (f.tick > this.highest) { this.queue.push(f); this.highest = f.tick; }
    }
  }

  /** The frame to simulate this tick. `fresh` is false when the previous frame is being repeated. */
  next(): { frame: InputFrame; fresh: boolean } {
    if (!this.primed && this.queue.length >= INPUT_BUFFER_TARGET) this.primed = true;
    if (this.primed) {
      while (this.queue.length > INPUT_BUFFER_MAX) { this.queue.shift(); this.dropped++; }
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
