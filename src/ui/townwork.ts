/**
 * Town life: the pots by your door, and an hour's work for somebody (dough, bouquets, bees). Sheets over the town,
 * which waits meanwhile. The rules are in sim/town.ts and sim/townwork.ts; here is how they look and which key does it.
 */
import { pickupBlip, uiBack, uiTap, findChime } from './audio';
import { keepFocus, leave } from './feel';
import { nameThing } from './town';
import { keyIs } from '../input/keymap';
import { hashSeed } from '../sim/stamps';
import type { StoryContent } from '../sim/story';
import type { StoryPlay } from '../sim/storyworld';
import { jobOf, plantOf, ripe } from '../sim/town';
import {
  bouquetHits, bouquets, bouquetScore, DOUGH, doughHeight, doughOver, doughPush, doughScore, doughStep, hiveHand, hiveOver, hiveScore, hiveStep, humming, newDough, newHive,
  type Score, type WorkKind,
} from '../sim/townwork';
import type { World } from '../sim/world';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export interface Sheet { close: () => void }
const sheet = (id: string): HTMLElement => {
  const root = document.createElement('div');
  root.id = id;
  root.className = 'ui screen';
  document.body.appendChild(root);
  return root;
};

// ---- The garden --------------------------------------------------------------------------------------------

export function openGarden(o: { content: StoryContent; play: StoryPlay; onClose: () => void }): Sheet {
  const p = o.content.life!, l = o.play.run.state.life!, g = o.play.garden, s = o.play.run.state;
  const root = sheet('tw-garden');
  let note = '';
  /** The day it will be ready, if it gets its water. */
  const when = (nights: number): string => { const i = o.content.days.findIndex((d) => d.id === s.day) + nights, d = o.content.days[i]; return !d ? 'not before Sunday is over' : nights === 1 ? 'ready tomorrow' : `ready on ${d.title.replace(/[:,].*/, '')}`; };
  const render = () => {
    const thirsty = l.garden.some((q, i) => q && !q.wet && !ripe(p, l, i)), seeds = p.garden!.plants.filter((x) => l.bag[x.seed]);
    root.innerHTML = `<div class="card wide st-card tw-garden"><h2>The pots by your door</h2><div class="tw-pots">${l.garden.map((q, i) => {
      if (!q) return `<div class="tw-pot"><div class="hm-big">🪴</div><b>Empty</b>${seeds.map((x) => `<button class="btn tiny secondary" id="sow-${i}-${x.id}">${x.icons[2]} ${esc(x.name)} <small>×${l.bag[x.seed]}</small></button>`).join('') || '<span class="muted">No seeds left.</span>'}</div>`;
      const x = plantOf(p, q.plant)!, done = ripe(p, l, i);
      return `<div class="tw-pot${q.wet ? ' wet' : ''}"><div class="hm-big">${x.icons[done ? 2 : q.grown ? 1 : 0]}</div><b>${esc(x.name)}</b>${done ? `<button class="btn tiny" id="pick-${i}">Pick</button>` : `<span class="muted">${q.wet ? '💧 watered' : 'dry'}</span><span class="muted">${when(x.nights - q.grown)}</span>`}</div>`;
    }).join('')}</div><p class="muted">${note || (thirsty ? 'They grow at night, if they have had water that day.' : 'One seed in each pot. They grow at night.')}</p>
      <div class="sticky-foot st-foot"><button class="btn secondary" id="gd-done" data-back>Done</button><button class="btn" id="gd-water" ${thirsty ? 'data-pad-start' : 'disabled'}>💧 Water them</button></div></div>`;
    const on = (id: string, f: () => void) => root.querySelector(`#${id}`)?.addEventListener('click', keepFocus(() => { f(); if (alive) render(); }));
    l.garden.forEach((_, i) => {
      for (const x of seeds) on(`sow-${i}-${x.id}`, () => { if (g.plant(i, x.id)) { note = `${esc(x.name)}: in. Now some water.`; uiTap(); } });
      on(`pick-${i}`, () => { const got = g.pick(i); if (got) { note = `You picked ${Object.entries(got).map(([id, n]) => { const t = nameThing(p, id); return `${t.icon} ${esc(t.name.toLowerCase())}${n > 1 ? ` ×${n}` : ''}`; }).join(' and ')}.`; pickupBlip(); } });
    });
    on('gd-water', () => { if (g.water()) { note = '💧 They drink it all. You can hear it.'; uiTap(); } });
    root.querySelector('#gd-done')!.addEventListener('click', shut);
  };
  let alive = true;
  const shut = () => { if (!alive) return; alive = false; g.leave(); leave(root); o.onClose(); };
  render();
  return { close: shut };
}

// ---- An hour's work ----------------------------------------------------------------------------------------

const RATED: Record<Score, string> = { 1: '★☆☆', 2: '★★☆', 3: '★★★' };

export function openWork(o: { content: StoryContent; play: StoryPlay; world: World; onClose: () => void }): Sheet {
  const p = o.content.life!, kind = o.play.run.work as WorkKind, job = jobOf(p, kind)!, s = o.play.run.state;
  const seed = hashSeed(s.seed, s.n, 0x40b);
  const root = sheet('tw-work');
  root.dataset.kind = kind;
  let alive = true, raf = 0, last = 0, act: (() => void) | null = null, acted = -1e9;
  const $ = (q: string) => root.querySelector<HTMLElement>(q)!;
  const frame = (body: string, foot: string) => { root.innerHTML = `<div class="card wide st-card tw-work"><h2>${esc(job.name)}</h2><p class="muted tw-how">${esc(job.how)}</p>${body}<div class="sticky-foot st-foot">${foot}</div></div>`; };
  const shut = () => { if (!alive) return; alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); leave(root); o.onClose(); };
  const finish = (score: Score) => {
    cancelAnimationFrame(raf);
    act = null;
    const got = Object.entries(job.gives[score]).map(([id, n]) => { const t = nameThing(p, id); return `${t.icon} ${esc(t.name)}${n > 1 ? ` ×${n}` : ''}`; }).join(' · ');
    frame(`<div class="tw-rated" data-score="${score}">${RATED[score]}</div><p>For your trouble: <b>${got}</b></p>`, '<button class="btn" id="wk-over" data-pad-start>Show how it went</button>');
    findChime();
    const over = $('#wk-over');
    over.addEventListener('click', () => { if (!alive) return; o.play.worked(o.world, score); shut(); });
    over.focus({ preventScroll: true });
  };
  /** The one big button counts the moment it goes down: by hand, by key, or from a pad (which only clicks). */
  const bind = (b: HTMLElement, f: () => void) => {
    act = f;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); acted = performance.now(); act?.(); });
    b.addEventListener('click', () => { if (performance.now() - acted > 500) act?.(); });
  };
  const onKey = (e: KeyboardEvent) => {
    if (!act || document.getElementById('settings')?.classList.contains('show') || !(e.code === 'Space' || e.code === 'Enter' || keyIs(e.code, 'interact')) || (e.target as HTMLElement)?.id === 'wk-stop') return;
    e.preventDefault();
    e.stopPropagation();
    acted = performance.now();
    if (!e.repeat) act();
  };
  window.addEventListener('keydown', onKey, true);
  const run = (tick: (dt: number) => void) => {
    const go = (t: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(go);
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0);
      last = t;
      if (!document.getElementById('settings')?.classList.contains('show')) tick(dt);
    };
    raf = requestAnimationFrame(go);
  };
  const stop = '<button class="btn secondary" id="wk-stop">That will do</button>';

  if (kind === 'dough') {
    let d = newDough(), said = 'Wait for it to come up to the line.';
    frame(`<div class="tw-dough"><i class="line"></i><div class="lump"></div><div class="bowl"></div></div><p class="tw-said" aria-live="off"></p><p class="tw-marks"></p>`, `${stop}<button class="btn tw-big" id="wk-act" data-pad-start>Push!</button>`);
    const draw = () => {
      const h = doughHeight(d), top = Math.abs(d.t - 0) > 0 && h > Math.cos(Math.PI * DOUGH.good / 2);
      $('.lump').style.transform = `scale(${(1.06 - h * 0.12).toFixed(3)}, ${(0.4 + h * 0.6).toFixed(3)})`;
      $('.tw-dough').classList.toggle('now', top);
      $('.tw-said').textContent = said;
      $('.tw-marks').textContent = Array.from({ length: DOUGH.folds }, (_, i) => (d.marks[i] === undefined ? '·' : ['○', '◐', '●'][d.marks[i]!]!)).join(' ');
      root.dataset.top = top ? '1' : '';
    };
    const next = (n: typeof d) => {
      if (n.fold > d.fold) { const m = n.marks[n.marks.length - 1]!; said = ['Too soon, or too late. It sighs.', 'Nearly.', 'There! Just as it stood highest.'][m]!; if (m) uiTap(); else uiBack(); }
      d = n;
      if (doughOver(d)) finish(doughScore(d)); else draw();
    };
    bind($('#wk-act'), () => next(doughPush(d)));
    $('#wk-stop').addEventListener('click', () => finish(doughScore(d)));
    run((dt) => next(doughStep(d, dt)));
  } else if (kind === 'hive') {
    let h = newHive(seed), slips = 0, out = 0, said = 'They are quiet. Lift.';
    frame(`<div class="tw-hive"><div class="frame">🍯</div><div class="box"><span>🐝</span><span>🐝</span><span>🐝</span></div></div><p class="tw-said"></p><div class="tw-cross"><i></i></div><p class="tw-marks"></p>`, `${stop}<button class="btn tw-big" id="wk-act" data-pad-start>Lift</button>`);
    const draw = () => {
      const hum = humming(h);
      root.dataset.hum = hum ? '1' : '';
      $('.tw-hive').classList.toggle('hum', hum);
      $('.frame').style.transform = `translateY(${(-h.up * 92).toFixed(1)}px)`;
      $('.tw-cross i').style.width = `${Math.round(h.cross * 100)}%`;
      const text = h.lifting ? 'Hold still' : 'Lift';
      if ($('#wk-act').textContent !== text) $('#wk-act').textContent = text;
      $('.tw-said').textContent = said || (hum ? 'Hmmmmmm.' : h.lifting ? 'Slowly…' : 'They are quiet. Lift.');
      $('.tw-marks').textContent = `Frames out: ${h.out} of 3`;
    };
    let hold = 0;
    bind($('#wk-act'), () => { h = hiveHand(h); said = ''; draw(); });
    $('#wk-stop').addEventListener('click', () => finish(hiveScore(h)));
    run((dt) => {
      h = hiveStep(h, dt);
      if (h.slips > slips) { slips = h.slips; said = 'They tell you off. The frame goes back.'; hold = 1.8; uiBack(); }
      if (h.out > out) { out = h.out; said = 'One frame out, heavy and gold.'; hold = 1.4; pickupBlip(); }
      if (hold > 0 && (hold -= dt) <= 0) said = '';
      if (hiveOver(h)) finish(hiveScore(h)); else draw();
    });
  } else {
    const all = bouquets(p.work!.flowers, p.work!.wishes, seed), flower = (id: string) => p.work!.flowers.find((f) => f.id === id)!;
    let i = 0, hits = 0, picked: string[] = [], shown = false;
    const draw = () => {
      const { wish, choice } = all[i]!;
      frame(`<p class="muted">Customer ${i + 1} of ${all.length}</p><div class="tw-wish"><b>${esc(wish.who)}</b><p>“${esc(wish.text)}”</p></div>
        <div class="tw-flowers">${choice.map((id, k) => { const f = flower(id); return `<button class="btn secondary${picked.includes(id) ? ' on' : ''}${shown && wish.want.includes(id) ? ' right' : ''}" id="fl-${id}" aria-pressed="${picked.includes(id)}" ${shown ? 'disabled' : ''} ${!k && !shown ? 'data-pad-start' : ''}><span class="tw-ico">${f.icon}</span><span><b>${esc(f.name)}</b><small>“${esc(f.says)}”</small></span></button>`; }).join('')}</div>
        <p class="tw-said">${shown ? ['They thank you, and look at the flowers, and look at you.', 'They nod. One of the two is exactly it.', 'They say nothing for a moment. That is exactly it.'][bouquetHits(wish, picked)] : picked.length === 2 ? 'Tie them together?' : 'Which two say it?'}</p>`,
      shown ? `<button class="btn" id="fl-next" data-pad-start>${i + 1 < all.length ? 'The next one, please' : 'That was everybody'}</button>` : `${stop}<button class="btn" id="fl-give" ${picked.length === 2 ? '' : 'disabled'}>Tie them</button>`);
      for (const id of choice) $(`#fl-${id}`).addEventListener('click', keepFocus(() => { picked = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked.slice(-1), id]; uiTap(); draw(); }));
      root.querySelector('#fl-give')?.addEventListener('click', () => { shown = true; hits += bouquetHits(wish, picked); pickupBlip(); draw(); $('#fl-next').focus({ preventScroll: true }); });
      root.querySelector('#fl-next')?.addEventListener('click', () => { i++; picked = []; shown = false; if (i < all.length) { draw(); $('.tw-flowers button').focus({ preventScroll: true }); } else finish(bouquetScore(hits)); });
      root.querySelector('#wk-stop')?.addEventListener('click', () => finish(bouquetScore(hits)));
    };
    draw();
  }
  return { close: shut };
}
