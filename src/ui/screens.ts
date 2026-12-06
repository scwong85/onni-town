import { getNpcDef, getParcelDef } from '../sim/content';
import { dayResults, type WorldState } from '../sim/world';

const el = (html: string, cls = 'ui screen', id?: string): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = cls;
  if (id) d.id = id;
  d.innerHTML = html;
  return d;
};

const starString = (n: number) => `<span class="stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;

/** Morning at the post office. Resolves when the player starts the day (button, Enter, or `start()`). */
export function showMorning(state: WorldState, dayMinutes: number): { start: () => void; done: Promise<void> } {
  const parcel = state.parcels[0]!;
  const html = `<div class="card">
    <h1>Onni town</h1>
    <p class="muted">Morning at the post office</p>
    <p>Forecast: <b>clear</b></p>
    <p>Today: <b>${getParcelDef(parcel.defId).name}</b> for <b>${getNpcDef(parcel.recipientId).name}</b></p>
    <p class="muted">The day lasts about ${dayMinutes} minute${dayMinutes === 1 ? '' : 's'}. Read the time from the sky.</p>
    <button class="btn" id="start-day">Start day</button>
    <p class="muted">Enter, F or controller X also starts</p>
  </div>`;
  const root = el(html, 'ui screen', 'morning');
  document.body.appendChild(root);
  let resolve!: () => void;
  const done = new Promise<void>((r) => (resolve = r));
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    root.remove();
    window.removeEventListener('keydown', onKey);
    resolve();
  };
  const onKey = (e: KeyboardEvent) => { if (e.code === 'Enter') start(); };
  window.addEventListener('keydown', onKey);
  root.querySelector('#start-day')!.addEventListener('click', start);
  return { start, done };
}

export function showResults(state: WorldState, onAgain: () => void): void {
  const r = dayResults(state);
  const rows = state.deliveries
    .map((d) => `<div class="row"><span>${getNpcDef(d.npcId).name}</span><span>${starString(d.stars)}${d.golden ? ' <span class="muted">golden hour</span>' : ''}</span></div>`)
    .join('');
  const root = el(`<div class="card">
    <h2>Sunset</h2>
    <p class="muted">The day ends wherever you stand.</p>
    ${rows || '<p class="muted">No deliveries today.</p>'}
    <hr style="border:0;border-top:1px solid #d8dbe2;margin:12px 0">
    <div class="row"><span>Warmth earned</span><b id="res-warmth">${r.warmth}</b></div>
    <div class="row"><span>Coins from tips</span><b id="res-coins">${r.tips}</b></div>
    <div class="row"><span>Stars</span><b id="res-stars">${r.stars}</b></div>
    <div class="row"><span>Late mail for tomorrow</span><b id="res-late">${r.lateMail}</b></div>
    <button class="btn" id="play-again">Play again</button>
  </div>`, 'ui screen', 'results');
  document.body.appendChild(root);
  root.querySelector('#play-again')!.addEventListener('click', onAgain);
}
