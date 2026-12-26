import { canForget, levelOf, missing, pointsLeft, rankOf, skillBlock, skillBranches, skillTree, xpFor, type SkillDef } from '../sim/storyskills';
import type { ShapeId } from '../sim/story';
import type { StoryState } from '../sim/storyslot';
import { findChime } from './audio';

/** Story mode's skill tree: drawn as a tree, bottom row first, with what a skill does and still needs beside it. */

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ROWS = 4, COLS = 2;
/** Where a skill stands in its branch's drawing, in percent. */
const spot = (d: SkillDef): [number, number] => [((d.at[0] + 0.5) / COLS) * 100, ((ROWS - 1 - d.at[1] + 0.5) / ROWS) * 100];

/** "Level 3 ▓▓▓░░ 40 more to level 4". */
export function levelBar(xp: number): string {
  const l = levelOf(xp), from = xpFor(l), to = xpFor(l + 1);
  return `<div class="st-level"><b>Level ${l}</b><span class="st-bar"><i style="width:${Math.round(((xp - from) / (to - from)) * 100)}%"></i></span><small>${to - xp} more to level ${l + 1}</small></div>`;
}

export interface TreeOptions {
  courier: string;
  /** Points come from lessons, not from levels: no experience is shown. */
  plain?: boolean;
  get(): StoryState;
  /** What kind of day it is, on the morning when points may be moved; undefined in the middle of a day. */
  morning?: ShapeId;
  learn(id: string): void;
  forget(id: string): void;
}

/** Draws the tree into `root`. `picked` is the skill shown at first. */
export function skillScreen(root: HTMLElement, o: TreeOptions, picked?: string): void {
  const tree = skillTree(o.courier), byId = (id: string) => tree.find((x) => x.id === id)!;
  let sel = picked ?? tree.find((x) => skillBlock(tree, o.get(), x.id) === null)?.id ?? tree[0]!.id;
  let sure = '';
  const kind = (d: SkillDef): string => {
    const s = o.get(), why = skillBlock(tree, s, d.id), n = rankOf(s, d.id);
    return `${n ? 'has' : ''} ${why === 'full' ? 'full' : why === null ? 'can' : why === 'points' ? '' : 'shut'}`;
  };
  const side = (): string => {
    const s = o.get(), d = byId(sel), n = rankOf(s, sel), why = skillBlock(tree, s, sel), cost = d.cost ?? 1, back = o.morning && canForget(tree, s, sel, o.morning);
    const need = Object.entries(d.needs ?? {}).map(([id, k]) => `<li class="${rankOf(s, id) >= k ? 'ok' : ''}">${rankOf(s, id) >= k ? '✓' : '🔒'} ${esc(byId(id).name)}${byId(id).ranks.length > 1 ? `, rank ${k}` : ''}</li>`).join('');
    const say = why === 'full' ? 'You know all there is to it.' : why === 'closed' ? `Closed: you chose ${esc(byId(d.closes!.find((x) => rankOf(s, x)) ?? tree.find((x) => rankOf(s, x.id) && x.closes?.includes(sel))!.id).name)}.`
      : why === 'taught' ? 'Nobody can work this out alone. Somebody has to show you.' : why === 'points' ? `It takes ${cost} point${cost > 1 ? 's' : ''}. ${o.plain ? 'Halla\'s lessons bring two each.' : 'Meet people, find things out, and get things done.'}` : why === 'needs' ? 'Not yet: something has to come before it.' : '';
    return `<h3>${d.icon} ${esc(d.name)}</h3><p class="muted st-rank">${n ? `Rank ${n} of ${d.ranks.length}` : d.ranks.length > 1 ? `${d.ranks.length} ranks` : 'One rank'}</p>
      <ol class="st-ranks">${d.ranks.map((r, i) => `<li class="${i < n ? 'ok' : i === n ? 'next' : ''}">${esc(r.text)}</li>`).join('')}</ol>
      ${need && why !== 'full' ? `<p class="st-need">Needs</p><ul class="st-needs">${need}</ul>` : ''}
      ${d.closes?.length && !n ? `<p class="st-warn">You can have this or ${esc(d.closes.map((x) => byId(x).name).join(' or '))}, not both.</p>` : ''}
      ${say ? `<p class="muted st-say">${say}</p>` : ''}
      ${why === null ? `<button class="btn" id="st-learn">${n ? 'Next rank' : 'Learn it'} · ${cost} point${cost > 1 ? 's' : ''}</button>` : ''}
      ${back ? `<button class="btn tiny secondary" id="st-forget">${sure === sel ? `Sure? You lose rank ${n}.` : `Take back rank ${n}`}</button>` : ''}`;
  };
  const branches = skillBranches(o.courier).map((b) => {
    const mine = tree.filter((x) => x.branch === b.id);
    const lines = mine.flatMap((d) => Object.keys(d.needs ?? {}).map((id) => {
      const [x1, y1] = spot(byId(id)), [x2, y2] = spot(d), mid = (y1 + y2) / 2;
      return `<path data-line="${id}>${d.id}" d="M${x1} ${y1} C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}"/>`;
    }));
    return `<section class="st-branch"><div class="st-grove"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>
      ${mine.map((d) => { const [x, y] = spot(d); return `<button class="st-node${d.cost ? ' top' : ''}" id="st-n-${d.id}" data-skill="${d.id}" data-nav style="left:${x}%;top:${y}%"><span class="ic" data-i="${d.icon}">${d.icon}</span><span class="nm">${esc(d.name)}</span><span class="pips">${d.ranks.map(() => '<i></i>').join('')}</span></button>`; }).join('')}</div>
      <h4>${b.icon} ${esc(b.name)}</h4></section>`;
  }).join('');
  root.innerHTML = `<div class="st-treehead"><h2>Skills</h2><div class="st-xp"></div><span class="st-points"></span></div><div class="st-treebody"><div class="st-forest">${branches}</div><aside class="st-side"></aside></div>`;
  const part = (q: string) => root.querySelector<HTMLElement>(q)!;
  const nodes = root.querySelectorAll<HTMLElement>('[data-skill]');
  const draw = () => {
    const s = o.get(), left = pointsLeft(tree, s);
    part('.st-xp').innerHTML = o.plain ? '<span class="muted">Halla\'s lessons bring two points each.</span>' : levelBar(s.xp);
    part('.st-points').innerHTML = `<b>${left}</b> point${left === 1 ? '' : 's'}`;
    part('.st-points').classList.toggle('some', left > 0);
    nodes.forEach((b) => {
      const d = byId(b.dataset.skill!), n = rankOf(s, d.id);
      b.className = `st-node${d.cost ? ' top' : ''} ${kind(d)}${sel === d.id ? ' on' : ''}${b.classList.contains('pad-focus') ? ' pad-focus' : ''}`;
      b.title = missing(s, d).length ? 'Not yet' : d.name;
      b.querySelectorAll('.pips i').forEach((p, i) => p.classList.toggle('on', i < n));
    });
    root.querySelectorAll<SVGElement>('[data-line]').forEach((l) => {
      const [a, b] = l.dataset.line!.split('>') as [string, string];
      l.classList.toggle('on', rankOf(s, a) >= byId(b).needs![a]!);
    });
    part('.st-side').innerHTML = side();
    root.querySelector('#st-learn')?.addEventListener('click', learn);
    root.querySelector('#st-forget')?.addEventListener('click', () => {
      if (sure !== sel) { sure = sel; draw(); return; }
      sure = ''; o.forget(sel); draw();
    });
  };
  const learn = () => {
    if (skillBlock(tree, o.get(), sel) !== null) return;
    o.learn(sel);
    findChime();
    draw();
    const b = root.querySelector<HTMLElement>(`#st-n-${sel}`)!;
    b.classList.add('new');
    setTimeout(() => b.classList.remove('new'), 700);
  };
  /** The skill the player has pointed at: the one that is open from the start is not, so a first click never spends a point. */
  let shown = '';
  const pick = (id: string) => { shown = id; if (id === sel) return; sel = id; sure = ''; draw(); };
  // A click shows a skill, and a second one learns it. A controller shows it on the way there, so one press does.
  nodes.forEach((b) => { b.addEventListener('padfocus', () => pick(b.dataset.skill!)); b.addEventListener('click', () => (b.dataset.skill === shown ? learn() : pick(b.dataset.skill!))); });
  draw();
}
