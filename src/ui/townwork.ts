/**
 * Town life: the pots by your door, and an hour's work for somebody (dough, bouquets, bees). Sheets over the town,
 * which waits meanwhile. The rules are in sim/town.ts and sim/townwork.ts; here is how they look and which key does it.
 */
import { drumTap, reelClick, pickupBlip, uiBack, uiTap, findChime } from './audio';
import { keepFocus, leave } from './feel';
import { nameThing } from './town';
import { keyIs, keymap } from '../input/keymap';
import { getNpcDef } from '../sim/content';
import { hashSeed } from '../sim/stamps';
import type { StoryContent } from '../sim/story';
import type { StoryPlay } from '../sim/storyworld';
import { jobOf, plantOf, ripe, type LifePlan } from '../sim/town';
import { seasonDay, WAGE } from '../sim/living';
import {
  bouquetHits, bouquets, bouquetScore, DOUGH, doughHeight, doughOver, doughPush, doughScore, doughStep, hiveHand, hiveOver, hiveScore, hiveStep, humming, newDough, newHive,
  BREW, brewOver, brewPress, brewScore, brewStep, fightHand, fightOver, fightScore, fightStep, heatAt, newBrew, newFight, steepAt,
  BEAT, mendRounds, newTune, pickScore, quizRounds, serveRounds, sortRounds, tuneOver, tunePress, tuneScore, tuneStep,
  type PickRound, type Score, type WorkKind,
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
  const when = (nights: number): string => { if (p.living) return nights === 1 ? 'ready tomorrow' : `ready on day ${seasonDay(s.n + nights)}`; const i = o.content.days.findIndex((d) => d.id === s.day) + nights, d = o.content.days[i]; return !d ? 'not before Sunday is over' : nights === 1 ? 'ready tomorrow' : `ready on ${d.title.replace(/[:,].*/, '')}`; };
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

const wage = (n: Score) => WAGE[n];
const RATED: Record<Score, string> = { 1: '★☆☆', 2: '★★☆', 3: '★★★' };

/** A small game over the town: an hour's work, the oven, the kettle, a fish on the line. */
export interface GameOptions {
  kind: WorkKind | 'fight' | 'brew';
  plan: LifePlan;
  name: string; how: string;
  seed: number;
  /** It's over (0: nothing came of it). What it brought is done here, and said in a few lines. */
  over: (score: Score | 0) => string;
  /** The word on the last button. */
  bye?: string;
  /** How strong the fish is; what the pot wants; the better reel or kettle. */
  pull?: number; pot?: { heat: readonly [number, number]; steep: readonly [number, number] }; good?: boolean;
  /** The key or button to hold for the fish, as it is on what you play with now (none on a phone: it is on screen). */
  hold?: () => string;
  /** Something of its own at the end (a model that turns). */
  after?: (root: HTMLElement, score: Score | 0) => (() => void) | void;
  /** Questions with a few answers each (letters, tables, wheels). */
  rounds?: PickRound[];
  onClose: () => void;
}
/** Who sits in the café, for the tables. */
const GUESTS = ['The lady with the umbrella', 'The man with the paper', 'The two sisters', 'The one with the dog', 'The very tall one', 'The child in the raincoat', 'The one who is reading', 'The captain'];
export function openWork(o: { content: StoryContent; play: StoryPlay; world: World; onClose: () => void }): Sheet {
  const p = o.content.life!, kind = o.play.run.work as WorkKind, job = jobOf(p, kind)!, s = o.play.run.state;
  let score: Score = 1;
  return openGame({
    kind, plan: p, ...(kind === 'sort' ? { rounds: sortRounds(Object.entries(p.living?.folk ?? {}).filter(([, f]) => !f.far).map(([id]) => getNpcDef(id).name), hashSeed(s.seed, s.n, 0x50f)) } : kind === 'serve' ? { rounds: serveRounds(GUESTS, [...(p.living?.brews ?? []), ...(p.living?.bakes ?? [])].slice(0, 11).map((b) => `${b.icon} ${b.name}`), hashSeed(s.seed, s.n, 0x5e7)) } : kind === 'mend' ? { rounds: mendRounds(hashSeed(s.seed, s.n, 0x3e2)) } : p.work?.quiz?.[kind] ? { rounds: quizRounds(p.work.quiz[kind]!, hashSeed(s.seed, s.n, 0x9a2)) } : {}), name: job.name, how: job.how, seed: hashSeed(s.seed, s.n, 0x40b), bye: 'Show how it went',
    over: (n) => {
      score = n || 1;
      const got = Object.entries(job.gives[score]).map(([id, k]) => { const t = nameThing(p, id); return `${t.icon} ${esc(t.name)}${k > 1 ? ` ×${k}` : ''}`; }).join(' · ');
      return `<p>For your trouble: <b>${got}${p.living ? ` · 🪙 ${wage(score)}` : ''}</b></p>`;
    },
    onClose: () => { o.play.worked(o.world, score); o.onClose(); },
  });
}
export function openGame(o: GameOptions): Sheet {
  const p = o.plan, kind = o.kind, seed = o.seed;
  const root = sheet('tw-work');
  root.dataset.kind = kind;
  let alive = true, raf = 0, last = 0, act: (() => void) | null = null, acted = -1e9, bye: (() => void) | void;
  const $ = (q: string) => root.querySelector<HTMLElement>(q)!;
  const frame = (body: string, foot: string) => { root.innerHTML = `<div class="card wide st-card tw-work"><h2>${esc(o.name)}</h2><p class="muted tw-how">${esc(o.how)}</p>${body}<div class="sticky-foot st-foot">${foot}</div></div>`; };
  const shut = () => { if (!alive) return; alive = false; bye?.(); cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onUp, true); leave(root); o.onClose(); };
  let ended = 0;
  const finish = (score: Score | 0, why = '') => {
    cancelAnimationFrame(raf);
    ended = performance.now();
    bye?.();
    act = null; holds = null;
    const text = o.over(score);
    frame(`<div class="tw-rated" data-score="${score}">${score ? RATED[score] : '〰️'}</div>${text}${why ? `<p class="tw-why">${why}</p>` : ''}`, `<button class="btn" id="wk-over" data-pad-start>${esc(o.bye ?? 'Good')}</button>`);
    if (score) findChime(); else uiBack();
    bye = o.after?.(root, score);
    const over = $('#wk-over');
    const since = performance.now();
    over.addEventListener('click', () => { if (performance.now() - since > 300) shut(); });
    over.focus({ preventScroll: true });
    if (kind === 'fight') { // (On a pad too, the same button puts the fish away.)
      let was = true;
      const poll = () => { if (!alive) return; raf = requestAnimationFrame(poll); const on = [...(navigator.getGamepads?.() ?? [])].some((g) => g?.buttons[keymap().pad.hook ?? 0]?.pressed); if (on && !was && performance.now() - ended > 700) over.click(); was = on; };
      raf = requestAnimationFrame(poll);
    }
  };
  /** ...and this one is held down (a pad's click takes hold and lets go). */
  let holds: ((on: boolean) => void) | null = null;
  const mine = (code: string) => code === 'Space' || code === 'Enter' || keyIs(code, 'interact') || (kind === 'fight' && keyIs(code, 'hook'));
  const letGo = () => { acted = performance.now(); holds?.(false); };
  const onUp = (e: KeyboardEvent) => { if (holds && mine(e.code)) holds(false); };
  window.addEventListener('keyup', onUp, true);
  /** The one big button counts the moment it goes down: by hand, by key, or from a pad (which only clicks). */
  const bind = (b: HTMLElement, f: () => void) => {
    act = f;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); acted = performance.now(); act?.(); });
    b.addEventListener('click', () => { if (performance.now() - acted > 500) act?.(); });
  };
  const onKey = (e: KeyboardEvent) => {
    // (Still held down when it was over: that isn't a press of the button that came up.)
    // (The same button puts the fish away.)
    if (!act && kind === 'fight' && !e.repeat && keyIs(e.code, 'hook')) { e.preventDefault(); e.stopPropagation(); if (performance.now() - ended > 700) root.querySelector<HTMLElement>('#wk-over')?.click(); return; }
    if (!act && e.repeat) { e.preventDefault(); e.stopPropagation(); return; }
    if (!act || document.getElementById('settings')?.classList.contains('show') || !mine(e.code) || (e.target as HTMLElement)?.id === 'wk-stop') return;
    e.preventDefault();
    e.stopPropagation();
    acted = performance.now();
    // (Still held from the tug: that is the first pull.)
    if (!e.repeat || holds) act();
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

  if (o.rounds) {
    const all = o.rounds;
    let i = 0, hits = 0, left = 0, picked: number | null = null, looking = Boolean(all[0]?.look), wait = all[0]?.look?.secs ?? 0;
    const draw = () => {
      const q = all[i]!, marks = all.map((_, k) => `<i class="${k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join('');
      if (looking) {
        frame(`<div class="tw-look">${q.look!.rows.map((x) => `<p>${esc(x)}</p>`).join('')}</div><div class="tw-cross calm"><i></i></div><p class="tw-said">Remember who ordered what.</p>`, `<button class="btn" id="pk-seen" data-pad-start>I have it</button>`);
        $('#pk-seen').addEventListener('click', () => { looking = false; start(); });
        return;
      }
      frame(`<div class="tw-round">${marks}</div>${q.big ? `<div class="tw-big-text">${esc(q.big)}</div>` : ''}<p class="tw-ask">${esc(q.ask)}</p>
        <div class="tw-options">${q.options.map((x, k) => `<button class="btn secondary${picked !== null && k === q.right ? ' right' : ''}${picked === k && k !== q.right ? ' wrong' : ''}" id="pk-${k}" ${picked === null ? '' : 'disabled'} ${!k && picked === null ? 'data-pad-start' : ''}>${esc(x)}</button>`).join('')}</div>
        ${q.secs ? '<div class="tw-cross calm"><i></i></div>' : ''}<p class="tw-said">${picked === null ? '' : `${picked === q.right ? '✔' : '✘'} ${esc(q.so)}`}</p>`,
      picked === null ? stop : `<button class="btn" id="pk-next" data-pad-start>${i + 1 < all.length ? 'Next' : 'Done'}</button>`);
      q.options.forEach((_, k) => $(`#pk-${k}`).addEventListener('click', () => answer(k)));
      root.querySelector('#wk-stop')?.addEventListener('click', () => finish(pickScore(hits, all.length)));
      root.querySelector('#pk-next')?.addEventListener('click', () => { i++; if (i >= all.length) { finish(pickScore(hits, all.length)); return; } picked = null; looking = Boolean(all[i]!.look); wait = all[i]!.look?.secs ?? 0; start(); });
      if (picked !== null) $('#pk-next').focus({ preventScroll: true }); else $('#pk-0').focus({ preventScroll: true });
    };
    const start = () => { left = all[i]!.secs ?? 0; root.dataset.right = looking ? '' : String(all[i]!.right); draw(); };
    const answer = (k: number) => { if (picked !== null) return; picked = k; if (k === all[i]!.right) { hits++; pickupBlip(); } else uiBack(); draw(); };
    run((dt) => {
      if (i >= all.length || picked !== null) return;
      const bar = root.querySelector<HTMLElement>('.tw-cross i'), q = all[i]!;
      if (looking) { wait -= dt; if (bar) bar.style.width = `${Math.max(0, wait / q.look!.secs) * 100}%`; if (wait <= 0) { looking = false; start(); } return; }
      if (!q.secs) return;
      left -= dt;
      if (bar) bar.style.width = `${Math.max(0, left / q.secs) * 100}%`;
      if (left <= 0) answer(-1);
    });
    start();
  } else if (kind === 'dough') {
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
  } else if (kind === 'milk' || kind === 'row' || kind === 'drum') {
    // Marks come along the lane, and count in the ring.
    const LOOK = { milk: { ico: ['🫲', '🫱'], word: 'Pull', say: ['Gustav looks round at you.', 'It goes in, mostly.', 'Straight into the pail.'] }, row: { ico: ['🌊', '🌊'], word: 'Pull', say: ['You hit the air. The boat turns a little.', 'Nearly.', 'She runs!'] }, drum: { ico: ['🥁', '🥁'], word: 'Tok!', say: ['Not there!', 'Nearly there!', 'Yes! That!'] } }[kind];
    let n = newTune(kind, seed), said = kind === 'drum' ? 'Listen first…' : 'Wait for the ring.', heard = 0, lost = 0, flash = 0, wait = 0;
    frame(`<div class="tw-lane"><u></u>${n.beats.map((b, i) => `<i data-i="${i}" class="${b.heard ? 'heard' : ''}">${LOOK.ico[b.side]}</i>`).join('')}</div><p class="tw-said"></p><div class="tw-cross calm"><i></i></div>`, `${stop}<button class="btn tw-big" id="wk-act" data-pad-start>${LOOK.word}</button>`);
    const marks = [...root.querySelectorAll<HTMLElement>('.tw-lane i')], ring = $('.tw-lane u');
    const draw = () => {
      n.beats.forEach((b, i) => { const x = (b.t - n.t) / BEAT.ahead, el = marks[i]!, m = n.marks[i]; el.style.display = x > 1.1 || x < -0.12 || m ? 'none' : ''; el.style.left = `${16 + x * 84}%`; el.classList.toggle('lost', m === 0); });
      ring.classList.toggle('hit', flash > 0);
      $('.tw-said').textContent = said;
      $('.tw-cross i').style.width = `${Math.min(100, (n.t / n.beats[n.beats.length - 1]!.t) * 100)}%`;
      const next = n.beats.findIndex((b, i) => !b.heard && n.marks[i] === undefined);
      root.dataset.due = next < 0 ? '' : (n.beats[next]!.t - n.t).toFixed(3);
      const listen = kind === 'drum' && n.beats.some((b) => b.heard && b.t > n.t - 0.1 && b.t < n.t + 0.9);
      ring.classList.toggle('listen', listen);
      if (kind === 'drum' && wait <= 0) said = listen ? 'Listen…' : 'Your turn!';
    };
    bind($('#wk-act'), () => { const r = tunePress(n); if (!r.hit) return; n = r.tune; said = LOOK.say[r.hit]!; wait = 0.5; flash = 0.12; if (kind === 'drum') drumTap(); else if (r.hit === 2) uiTap(); draw(); });
    $('#wk-stop').addEventListener('click', () => finish(tuneScore(n)));
    run((dt) => {
      n = tuneStep(n, dt); flash -= dt; wait -= dt;
      const h = n.beats.filter((b) => b.heard && b.t <= n.t).length, gone = n.marks.filter((m) => m === 0).length;
      if (h > heard) { heard = h; flash = 0.1; drumTap(); }
      if (gone > lost) { lost = gone; said = LOOK.say[0]!; wait = 0.5; }
      if (tuneOver(n)) finish(tuneScore(n)); else draw();
    });
  } else if (kind === 'fight') {
    let f = newFight(seed, o.pull ?? 1, o.good), ran = false, begun = false, click = 0, idle = 0;
    // Play test: "I could not tell if it was right, or if the fish came in". So: one line in big with a tick or a cross for
    // what you do now, the metres that are left, arrows for the way it goes, and both bars with their names.
    frame(`<div class="tw-now" aria-live="polite"><b></b><span></span></div>
      <div class="tw-fight"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="rod" d="M97 34 L88 6"/><path class="cord"/></svg><div class="fish"><em></em><span>🐟</span></div><div class="shore"></div><div class="you">🧍</div></div>
      <div class="tw-bars"><span>Reeled in</span><div class="tw-near"><i></i></div><b class="m"></b><span>Line</span><div class="tw-line"><i></i></div><b class="l"></b></div>`,
      `<button class="btn tw-big" id="wk-act" data-pad-start></button>`);
    let said = '', padHeld = false;
    const draw = () => {
      const key = o.hold?.(), cap = key ? `<kbd class="tw-key">${esc(key)}</kbd>` : '👆', soon = begun && f.left < 0.45;
      const [look, big, small] = !begun ? ['do', `Hold ${cap} to pull`, 'When it swims away, let go. Then hold again.']
        : f.runs ? (f.hold ? ['bad', '✖ Let go!', 'It swims away. The line will snap.'] : soon ? ['do', 'Get ready to hold', 'It is getting tired.'] : ['ok', '✔ Good. Let it swim', 'Wait until it is tired.'])
          : f.hold ? (soon ? ['do', 'Get ready to let go', 'It is about to swim away.'] : ['ok', '✔ Good. It is coming in!', 'Keep holding.']) : ['do', `Hold ${cap} now!`, 'It is tired.'];
      root.dataset.runs = f.runs ? '1' : ''; root.dataset.look = look!;
      if (big! + small !== said) { said = big! + small; $('.tw-now b').innerHTML = big!; $('.tw-now span').innerHTML = small!; $('.tw-now').className = `tw-now ${look}`; }
      const x = 6 + f.near * 74, way = !begun ? '' : f.hold && !f.runs ? 'in' : 'out';
      $('.tw-fight').classList.toggle('runs', f.runs);
      $('.tw-fight .fish').style.left = `${x.toFixed(1)}%`;
      const em = $('.tw-fight .fish em'); if (em.dataset.way !== way) { em.dataset.way = way; em.textContent = way === 'in' ? '▸▸▸' : way ? '◂◂' : ''; }
      const cord = $('.tw-fight .cord'); cord.setAttribute('d', `M88 6 Q${(88 + x) / 2} ${(f.tight > 0.15 || f.hold ? 34 : 62)} ${x + 3} 66`); cord.style.stroke = f.tight > 0.65 ? '#ff6a48' : f.tight > 0.35 ? '#ffd76a' : '#ffffff';
      $('.tw-near i').style.width = `${(f.near * 100).toFixed(1)}%`;
      $('.tw-bars .m').textContent = `${((1 - f.near) * 10).toFixed(1)} m to go`;
      $('.tw-line i').style.width = `${(f.tight * 100).toFixed(1)}%`;
      $('.tw-line').classList.toggle('hot', f.tight > 0.65);
      $('.tw-bars .l').textContent = f.tight > 0.65 ? 'snaps soon!' : f.tight > 0.35 ? 'tight' : 'safe';
      $('#wk-act').classList.toggle('on', f.hold);
    };
    // One button for all of it, and it always says the same: the one that threw the Hook. Held it pulls, and let go it lets go.
    const b = $('#wk-act'), key = o.hold?.();
    b.innerHTML = `Hold ${key ? `<kbd class="tw-key">${esc(key)}</kbd>` : ''} to pull`;
    holds = (on) => { if (on) begun = true; f = fightHand(f, on); };
    act = () => holds?.(true);
    // (By hand: anywhere on the screen.)
    root.addEventListener('pointerdown', (e) => { if (!holds) return; e.preventDefault(); acted = performance.now(); holds(true); });
    root.addEventListener('pointermove', (e) => { if (e.buttons && !f.hold) holds?.(true); });
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, letGo, true);
    bye = () => { for (const n of ['pointerup', 'pointercancel']) window.removeEventListener(n, letGo, true); };
    // A pad's button is held like a key. (Its click, which comes as well, is not a second press.)
    const padDown = () => [...(navigator.getGamepads?.() ?? [])].some((g) => g && [0, 2, keymap().pad.hook ?? 0].some((i) => g.buttons[i]?.pressed));
    b.addEventListener('click', () => { if (performance.now() - acted > 500 && !padDown()) holds?.(!f.hold); });
    run((dt) => {
      const pad = padDown();
      if (pad !== padHeld) { padHeld = pad; acted = performance.now(); holds?.(pad); }
      // It waits a while for your first pull: there is time to read. (After that, not to pull is to let it go.)
      if (!begun) { idle += dt; if (idle > 8) begun = true; draw(); return; }
      f = fightStep(f, dt);
      // The reel clicks while it comes in.
      if (f.hold && !f.runs && (click += dt) > 0.16) { click = 0; reelClick(); }
      if (f.runs !== ran) { ran = f.runs; if (ran) uiBack(); else uiTap(); }
      const end = fightOver(f);
      if (end) finish(fightScore(f), end === 'snapped' ? 'The line snapped: it was held while the fish pulled away.' : end === 'away' ? 'It got too far away: hold while it is tired.' : ''); else draw();
    });
  } else if (kind === 'brew') {
    const pot = o.pot!, zone = ([a, z]: readonly [number, number], to: number) => `left:${(a / to) * 100}%;width:${((z - a) / to) * 100}%`;
    let q = newBrew(o.good), boiled = false;
    frame(`<div class="tw-brew"><div class="hm-big">🫖</div><div class="tw-dial" id="wk-heat"><small>Water</small><div class="track"><em style="${zone(pot.heat, 100)}"></em><i></i></div><b></b></div>
      <div class="tw-dial" id="wk-steep"><small>In the pot</small><div class="track"><em style="${zone(pot.steep, BREW.minutes)}"></em><i></i></div><b></b></div></div><p class="tw-said"></p>`, `<button class="btn tw-big" id="wk-act" data-pad-start>Take it off</button>`);
    const draw = () => {
      const heat = q.heat ?? heatAt(q.t, q.good), min = q.steep ?? (q.heat === undefined ? 0 : steepAt(q.t));
      $('#wk-heat i').style.left = `${heat}%`; $('#wk-heat b').textContent = `${Math.round(heat)} °C`;
      $('#wk-steep i').style.left = `${(min / BREW.minutes) * 100}%`; $('#wk-steep b').textContent = `${min.toFixed(1)} min`;
      $('#wk-steep').classList.toggle('off', q.heat === undefined);
      $('.tw-brew').classList.toggle('hot', heat > 97 && q.heat === undefined);
      root.dataset.at = q.heat === undefined ? heat.toFixed(1) : min.toFixed(2);
      root.dataset.step = q.heat === undefined ? 'heat' : 'steep';
      const text = q.heat === undefined ? 'Take it off' : 'Pour';
      if ($('#wk-act').textContent !== text) $('#wk-act').textContent = text;
      $('.tw-said').textContent = q.heat === undefined ? (heat >= 99 ? 'It boils.' : 'The kettle is on.') : 'It draws. Wait…';
      if (heat >= 99 && !boiled) { boiled = true; uiTap(); }
    };
    const next = (n: typeof q) => { q = n; if (brewOver(q)) finish(brewScore(q, pot.heat, pot.steep)); else draw(); };
    bind($('#wk-act'), () => { uiTap(); next(brewPress(q)); });
    run((dt) => next(brewStep(q, dt)));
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
