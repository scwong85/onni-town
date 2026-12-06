import { createFixedLoop } from './loop';
import { createRenderer } from './render/scene';
import { createWorld, TICK_DT, update } from './sim/world';

async function boot() {
  const world = await createWorld(1);
  const renderer = createRenderer(document.body);
  let prev = { ...world.state.capsule };
  const loop = createFixedLoop(() => {
    prev = { ...world.state.capsule };
    update(world, [], TICK_DT);
  }, TICK_DT);

  let last = performance.now();
  function frame(now: number) {
    const alpha = loop.advance((now - last) / 1000);
    last = now;
    renderer.draw(prev, world.state.capsule, alpha);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void boot();
