import { challengeDefs } from '../sim/tasks';
import { getNpcDef } from '../sim/content';

/** M39: the district post keepers' hard days. Passing one puts its postmark on your satchel; try again any time. */
export function showChallenges(o: { postmarks: readonly string[]; play: (id: string) => void; onClose: () => void }): { close: () => void } {
  const root = document.createElement('div');
  root.id = 'challenges';
  root.className = 'ui screen full';
  root.innerHTML = `<div class="card"><h2>District challenges</h2>${challengeDefs.map((t) => `
    <button class="tile" data-challenge="${t.id}" data-nav><b>${o.postmarks.includes(t.id) ? '📮 ' : ''}${t.name}</b><span class="muted">${getNpcDef(t.keeper).name} · ${t.brief}</span></button>`).join('')}
    <div class="sticky-foot"><button class="btn" id="challenges-back" data-nav data-back>Back</button></div></div>`;
  document.body.appendChild(root);
  const close = () => root.remove();
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-challenge]')) b.addEventListener('click', () => o.play(b.dataset.challenge!));
  root.querySelector('#challenges-back')!.addEventListener('click', () => { close(); o.onClose(); });
  return { close };
}
