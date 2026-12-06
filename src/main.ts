import { InputManager } from './input';
import { createFixedLoop } from './loop';
import { GuestSession } from './net/guest';
import { HostSession } from './net/host';
import { createTransport } from './net/create';
import type { Session } from './net/session';
import { loadAssets } from './render/assets';
import { createRenderer } from './render/scene';
import { STYLES } from './render/styles';
import { Button } from './sim/input';
import { parcelDefs } from './sim/content';
import { initPhysics } from './sim/physics';
import { createWorld, teleportPlayer, TICK_DT, type WorldEvent } from './sim/world';
import { chime, deliverJingle, dropBlip, pickupBlip, sunsetTone, unlockAudio } from './ui/audio';
import { Hud } from './ui/hud';
import { showMorning, showNotice, showResults } from './ui/screens';
import { injectStyles } from './ui/styles';
import { createSettings, loadSettings } from './ui/settings';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 2 ** 31);
const dayLength = Math.min(3600, Math.max(3, Number(params.get('day')) || 180));
const roomParam = params.get('room');
const parcelIds = (params.get('parcels') ?? '').split(',').filter((id) => parcelDefs.some((d) => d.id === id));
/** Solo gets the cake and soup; a sofa needs two couriers, so it only appears with a friend. */
const parcelsFor = (couriers: number) => (parcelIds.length ? parcelIds : couriers > 1 ? ['cake', 'soup', 'sofa'] : ['cake', 'soup']);
const e2e = Boolean(import.meta.env.VITE_E2E);
const netKind = e2e ? params.get('net') : null;
const latencyMs = e2e ? Number(params.get('lat')) || 0 : 0;
const jitterMs = e2e ? Number(params.get('jit')) || 0 : 0;
const playerName = (params.get('name') || 'Courier').slice(0, 20);
const isGuest = Boolean(roomParam) && !(e2e && params.get('host') === '1');

const randomRoom = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
const menuUrl = () => `${location.origin}${location.pathname}`;
const transportOpts = () => ({ net: netKind, latencyMs, jitterMs });

async function boot() {
  injectStyles();
  await initPhysics();

  let session: Session;
  let host: HostSession | null = null;
  let guest: GuestSession | null = null;

  if (isGuest) {
    const transport = await createTransport(roomParam!, transportOpts());
    guest = new GuestSession(transport, { name: playerName, now: () => performance.now() });
    session = guest;
  } else {
    const world = await createWorld(seed, 1, { dayLength, parcels: parcelsFor(1) });
    host = new HostSession(world, { name: playerName });
    session = host;
  }

  // Guests join by link and never press Start, so unlock audio on the first interaction.
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, unlockAudio, { once: true });

  const assets = await loadAssets();
  const quality = params.get('fx') === '1' || (!e2e && params.get('fx') !== '0') ? 'high' : 'low';
  const savedStyle = params.get('style') ?? localStorage.getItem('onni.style') ?? STYLES[0]!.id;
  const renderer = createRenderer(document.body, { assets, style: savedStyle, quality });
  const toast = document.createElement('div');
  toast.id = 'style-toast';
  toast.className = 'ui';
  document.body.appendChild(toast);
  let toastTimer = 0;
  const showStyle = () => {
    const st = renderer.style;
    toast.innerHTML = `<b>${st.name}</b> <span class="muted">${st.blurb}</span><br><span class="muted">Press 1 / 2 / 3 to switch art styles, C free camera, T see-through</span>`;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 4500);
  };
  const stored = loadSettings({ freeCam: false, seeThrough: true, style: savedStyle });
  createSettings(STYLES, { ...stored, style: renderer.style.id }, {
    onFreeCam: (on) => renderer.follow.setFree(on),
    onSeeThrough: (on) => renderer.setSeeThrough(on),
    onStyle: (id) => { renderer.setStyle(id); localStorage.setItem('onni.style', id); showStyle(); },
  });
  // Free camera: right-drag orbits, wheel zooms.
  window.addEventListener('contextmenu', (e) => { if (renderer.follow.free) e.preventDefault(); });
  window.addEventListener('mousemove', (e) => {
    if (renderer.follow.free && (e.buttons & 2)) renderer.follow.orbit(e.movementX * 0.006, e.movementY * 0.005);
  });
  window.addEventListener('wheel', (e) => renderer.follow.dolly(e.deltaY > 0 ? 1.08 : 1 / 1.08), { passive: true });
  if (params.get('style') || !localStorage.getItem('onni.style')) window.setTimeout(showStyle, 1200);
  const input = new InputManager();
  const hud = new Hud();
  const fade = document.createElement('div');
  fade.id = 'fade';
  fade.className = 'ui';
  document.body.appendChild(fade);

  const loop = createFixedLoop(() => {
    session.tick((t) => input.sample(t, renderer.follow.yawTarget));
  }, TICK_DT);

  // ---- Morning screen / lobby ------------------------------------------------------------------
  const morning = showMorning({
    role: isGuest ? 'guest' : 'host',
    parcelName: 'a birthday cake and a hot soup, plus a sofa when a friend joins',
    dayMinutes: Math.round((dayLength / 60) * 10) / 10,
    onInvite: async () => {
      const room = roomParam ?? randomRoom();
      host!.attach(await createTransport(room, transportOpts()));
      return `${menuUrl()}?room=${room}`;
    },
  });
  void morning.done.then(() => { unlockAudio(); host?.start(parcelsFor(host.roster.length)); last = performance.now(); });

  if (host && e2e && params.get('host') === '1' && roomParam) {
    // E2E: open the room immediately so a second page can join.
    void createTransport(roomParam, transportOpts()).then((t) => host!.attach(t));
  }
  if (guest) morning.setStatus('Connecting to the post office…');

  if (import.meta.env.DEV || e2e) {
    (window as unknown as Record<string, unknown>).__onni = {
      session, input, fps: 0, world: host?.world,
      view: () => session.view(1).state,
      teleport: (x: number, y: number, z: number, id = 0) => { if (host) teleportPlayer(host.world, id, { x, y, z }); },
      net: () => ({
        phase: guest?.phase, localId: session.localId, roster: session.roster,
        predictor: guest?.prediction ? { soft: guest.prediction.softCorrections, hard: guest.prediction.hardCorrections, maxError: guest.prediction.maxError, pos: guest.prediction.state.pos } : null,
        snapshots: guest?.snapshotsReceived, resyncs: guest?.resyncs, queues: host?.queueStats,
      }),
    };
  }

  const onEvent = (e: WorldEvent) => {
    if (e.type === 'goldenHour') { chime(); hud.showGoldenBanner(); }
    else if (e.type === 'pickup') pickupBlip();
    else if (e.type === 'drop' || e.type === 'throw') dropBlip();
    else if (e.type === 'catch') pickupBlip();
    else if (e.type === 'delivered') deliverJingle(e.record.stars);
    else if (e.type === 'sunset') sunsetTone();
  };

  let seen = 0, endedAt = 0, resultsShown = false, noticeShown = false, rosterKey = '';
  let last = performance.now();
  let frames = 0, fpsStart = last;
  const connectStart = last;

  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    input.poll();
    renderer.follow.stepYaw(input.takeYawSteps());

    let alpha = 1;
    if (session.started) alpha = loop.advance(dt);
    else if (host && input.sample(0, 0).buttons & Button.INTERACT) morning.start();
    session.frame(now, dt * 1000);

    // Lobby bookkeeping
    if (!session.started) {
      const key = JSON.stringify(session.roster);
      if (key !== rosterKey) { rosterKey = key; morning.setRoster(session.roster.map((r) => r.name)); }
      if (guest?.phase === 'lobby') morning.setStatus('Waiting for the host to start the day…');
      else if (guest?.phase === 'connecting' && now - connectStart > 8000) morning.setStatus('Still looking for the host. Is the link right and is the host online?');
    } else if (guest) morning.start();

    // Guest-only overlays
    if (guest && !noticeShown) {
      if (guest.phase === 'hostLeft') {
        noticeShown = true;
        showNotice('The post office closed early', 'The host has left, so the day is over.', 'Back to menu', () => { location.href = menuUrl(); }, 'host-left');
      } else if (guest.phase === 'rejected') {
        noticeShown = true;
        const msg = guest.rejectReason === 'full' ? 'This room already has 4 couriers.' : 'This room runs a different version of the game.';
        showNotice('Cannot join', msg, 'Back to menu', () => { location.href = menuUrl(); }, 'rejected');
      }
    }

    const ev = session.events;
    while (seen < ev.length) onEvent(ev[seen++]!);

    const { state, positions } = session.view(alpha);
    renderer.draw(positions, state, dt, session.localId);
    hud.update(state, input.lastDevice, session.localId);

    if (state.day.phase === 'ended' && !(guest && guest.phase === 'hostLeft')) {
      if (!endedAt) { endedAt = now; fade.classList.add('on'); }
      if (!resultsShown && now - endedAt > 1500) {
        resultsShown = true;
        showResults(state, () => {
          if (guest) { location.href = menuUrl(); return; }
          const u = new URL(location.href);
          u.searchParams.set('seed', String(Math.floor(Math.random() * 2 ** 31)));
          u.searchParams.delete('room');
          location.href = u.toString();
        }, guest ? 'Back to menu' : 'Play again');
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
