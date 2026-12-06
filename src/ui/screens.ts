import { getNpcDef } from '../sim/content';
import type { ViewState } from '../sim/view';
import { dayResults } from '../sim/world';

const el = (html: string, cls = 'ui screen', id?: string): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = cls;
  if (id) d.id = id;
  d.innerHTML = html;
  return d;
};

const starString = (n: number) => `<span class="stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;

export interface MorningOptions {
  parcelName: string;
  npcName: string;
  dayMinutes: number;
  role: 'host' | 'guest';
  /** Host only: create a room and resolve with the invite link. */
  onInvite?: () => Promise<string>;
}

export interface MorningUi {
  /** Resolves when the day starts (host: Start pressed; guest: the host started). */
  done: Promise<void>;
  /** Host: begin the day (same as pressing Start). Guest: close the lobby once the day is running. */
  start: () => void;
  setRoster: (names: readonly string[]) => void;
  setStatus: (text: string) => void;
}

/** Morning at the post office, doubling as the lobby for online play. */
export function showMorning(o: MorningOptions): MorningUi {
  const host = o.role === 'host';
  const html = `<div class="card">
    <h1>Onni town</h1>
    <p class="muted">Morning at the post office</p>
    <p>Forecast: <b>clear</b></p>
    <p>Today: <b>${o.parcelName}</b> for <b>${o.npcName}</b></p>
    <p class="muted">The day lasts about ${o.dayMinutes} minute${o.dayMinutes === 1 ? '' : 's'}. Read the time from the sky.</p>
    <p id="lobby-status" class="muted"></p>
    <div id="invite" style="display:none">
      <p class="muted">Share this link with up to 3 friends:</p>
      <input id="invite-link" readonly style="width:100%;padding:6px;border-radius:8px;border:1px solid #c9ccd3">
      <button class="btn" id="copy-link" style="margin-top:8px;padding:6px 16px;font-size:14px">Copy link</button>
    </div>
    <p id="roster" class="muted"></p>
    ${host ? `<button class="btn" id="start-day">Start day</button>
    <button class="btn" id="invite-btn" style="background:#6fa8dc;margin-left:8px">Invite friends</button>
    <p class="muted">Enter, F or controller X also starts</p>` : ''}
  </div>`;
  const root = el(html, 'ui screen', 'morning');
  document.body.appendChild(root);
  const q = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;

  let resolve!: () => void;
  const done = new Promise<void>((r) => (resolve = r));
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    root.remove();
    window.removeEventListener('keydown', onKey);
    resolve();
  };
  const onKey = (e: KeyboardEvent) => { if (host && e.code === 'Enter') finish(); };
  window.addEventListener('keydown', onKey);

  if (host) {
    q('#start-day').addEventListener('click', finish);
    q('#invite-btn').addEventListener('click', async () => {
      const btn = q<HTMLButtonElement>('#invite-btn');
      btn.disabled = true;
      q('#lobby-status').textContent = 'Opening the post office doors…';
      try {
        const link = await o.onInvite!();
        q<HTMLInputElement>('#invite-link').value = link;
        q('#invite').style.display = 'block';
        q('#lobby-status').textContent = 'Waiting for friends. Start whenever you are ready.';
        btn.style.display = 'none';
      } catch (err) {
        q('#lobby-status').textContent = `Could not open an online room: ${(err as Error).message}`;
        btn.disabled = false;
      }
    });
    q('#copy-link').addEventListener('click', () => {
      const input = q<HTMLInputElement>('#invite-link');
      void navigator.clipboard?.writeText(input.value);
      input.select();
      q('#copy-link').textContent = 'Copied!';
    });
  }

  return {
    done,
    start: finish,
    setRoster: (names) => { q('#roster').textContent = names.length > 1 ? `Couriers: ${names.join(', ')}` : ''; },
    setStatus: (text) => { q('#lobby-status').textContent = text; },
  };
}

/** Blocking overlay with one button (host left, room full, ...). */
export function showNotice(title: string, body: string, button: string, onClick: () => void, id = 'notice'): void {
  const root = el(`<div class="card"><h2>${title}</h2><p>${body}</p><button class="btn" id="notice-btn">${button}</button></div>`, 'ui screen', id);
  root.style.zIndex = '30';
  document.body.appendChild(root);
  root.querySelector('#notice-btn')!.addEventListener('click', onClick);
}

export function showResults(state: ViewState, onAgain: () => void, againLabel = 'Play again'): void {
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
    <button class="btn" id="play-again">${againLabel}</button>
  </div>`, 'ui screen', 'results');
  document.body.appendChild(root);
  root.querySelector('#play-again')!.addEventListener('click', onAgain);
}
