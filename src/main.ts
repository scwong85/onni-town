import { InputManager } from './input';
import { createFixedLoop } from './loop';
import { createRenderer } from './render/scene';
import { Button } from './sim/input';
import { createWorld, teleportPlayer, TICK_DT, update, type WorldEvent } from './sim/world';
import { chime, deliverJingle, dropBlip, pickupBlip, sunsetTone, unlockAudio } from './ui/audio';
import { Hud } from './ui/hud';
import { showMorning, showResults } from './ui/screens';
import { injectStyles } from './ui/styles';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 2 ** 31);
const dayLength = Math.min(3600, Math.max(3, Number(params.get('day')) || 180));

async function boot() {
  injectStyles();
  const world = await createWorld(seed, 1, { dayLength });
  const renderer = createRenderer(document.body, world.state.players.length);
  const input = new InputManager();
  const hud = new Hud();
  const fade = document.createElement('div');
  fade.id = 'fade';
  fade.className = 'ui';
  document.body.appendChild(fade);

  const snapshot = () => world.state.players.map((p) => ({ ...p.pos }));
  let prev = snapshot();
  const loop = createFixedLoop(() => {
    prev = snapshot();
    update(world, [input.sample(world.state.tick, renderer.follow.yawTarget)], TICK_DT);
  }, TICK_DT);

  let started = false;
  const morning = showMorning(world.state, Math.round(dayLength / 60 * 10) / 10);
  void morning.done.then(() => { unlockAudio(); started = true; last = performance.now(); });

  if (import.meta.env.DEV || import.meta.env.VITE_E2E) {
    (window as unknown as Record<string, unknown>).__onni = {
      world, input, fps: 0,
      teleport: (x: number, y: number, z: number) => teleportPlayer(world, 0, { x, y, z }),
    };
  }

  let seen = 0;
  const onEvent = (e: WorldEvent) => {
    if (e.type === 'goldenHour') { chime(); hud.showGoldenBanner(); }
    else if (e.type === 'pickup') pickupBlip();
    else if (e.type === 'drop') dropBlip();
    else if (e.type === 'delivered') deliverJingle(e.record.stars);
    else if (e.type === 'sunset') sunsetTone();
  };

  let endedAt = 0, resultsShown = false;
  let last = performance.now();
  let frames = 0, fpsStart = last;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    input.poll();
    renderer.follow.stepYaw(input.takeYawSteps());

    let alpha = 1;
    if (started) alpha = loop.advance(dt);
    else if (input.sample(0, 0).buttons & Button.INTERACT) morning.start();

    const ev = world.state.events;
    while (seen < ev.length) onEvent(ev[seen++]!);

    renderer.draw(prev, world.state, alpha, dt);
    hud.update(world.state, input.lastDevice);

    if (world.state.day.phase === 'ended') {
      if (!endedAt) { endedAt = now; fade.classList.add('on'); }
      if (!resultsShown && now - endedAt > 1500) {
        resultsShown = true;
        showResults(world.state, () => {
          const u = new URL(location.href);
          u.searchParams.set('seed', String(Math.floor(Math.random() * 2 ** 31)));
          location.href = u.toString();
        });
      }
    }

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
