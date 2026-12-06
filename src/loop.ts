/** Fixed-step accumulator. Pure: the caller supplies timestamps. */
export interface FixedLoop {
  /** Advance by a frame's elapsed seconds; calls step() 0..maxSteps times. Returns interpolation alpha in [0,1). */
  advance(frameSeconds: number): number;
}

export function createFixedLoop(step: () => void, dt: number, maxSteps = 5): FixedLoop {
  let acc = 0;
  return {
    advance(frameSeconds) {
      acc += Math.max(0, frameSeconds);
      let n = 0;
      while (acc >= dt && n < maxSteps) {
        step();
        acc -= dt;
        n++;
      }
      if (acc >= dt) acc = 0; // spiral-of-death guard: drop the backlog
      return acc / dt;
    },
  };
}
