import { emptyInput, type InputFrame } from '../src/sim/input';
import { createWorld, update, type World } from '../src/sim/world';

export const frame = (over: Partial<InputFrame> = {}): InputFrame => ({ ...emptyInput(), ...over });

export function run(world: World, ticks: number, input: InputFrame | ((t: number) => InputFrame)): void {
  for (let t = 0; t < ticks; t++) update(world, [typeof input === 'function' ? input(t) : input]);
}

export async function settled(): Promise<World> {
  const w = await createWorld(1);
  run(w, 90, frame());
  return w;
}
