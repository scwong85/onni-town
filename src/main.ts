import { InputManager } from './input';
import { createFixedLoop } from './loop';
import { createRenderer } from './render/scene';
import { createWorld, teleportPlayer, TICK_DT, update } from './sim/world';

async function boot() {
  const world = await createWorld(1);
  const renderer = createRenderer(document.body, world.state.players.length);
  const input = new InputManager();

  const snapshot = () => world.state.players.map((p) => ({ ...p.pos }));
  let prev = snapshot();
  const loop = createFixedLoop(() => {
    prev = snapshot();
    update(world, [input.sample(world.state.tick, renderer.follow.yawTarget)], TICK_DT);
  }, TICK_DT);

  const hint = document.createElement('div');
  hint.style.cssText = 'position:fixed;left:12px;bottom:10px;font:13px system-ui;color:#33415c;opacity:.8';
  hint.textContent = 'WASD / left stick: move · Space / A: jump, hold in air to glide · Q E / right stick: rotate camera';
  document.body.appendChild(hint);

  if (import.meta.env.DEV || import.meta.env.VITE_E2E) {
    (window as unknown as Record<string, unknown>).__onni = {
      world, input, teleport: (x: number, y: number, z: number) => teleportPlayer(world, 0, { x, y, z }),
      fps: 0,
    };
  }

  let last = performance.now();
  let frames = 0, fpsStart = last;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    input.poll();
    renderer.follow.stepYaw(input.takeYawSteps());
    const alpha = loop.advance(dt);
    renderer.draw(prev, world.state.players, alpha, dt);
    if (++frames === 60) {
      const hook = (window as unknown as { __onni?: { fps: number } }).__onni;
      if (hook) hook.fps = (frames * 1000) / (now - fpsStart);
      frames = 0; fpsStart = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void boot();
