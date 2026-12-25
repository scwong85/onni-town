/**
 * M38: the field book. One page per animal: the name you gave it, where you met, eight small tasks (any five fill the
 * page) and the book's own notes. A full page means that animal can teach its trick to another (M41). Animals not met yet show only what people say about them. A new book starts with a
 * choice of one of three. Plain DOM over the game, like `album.ts`.
 */
import { animalDefs, animalDef, FIRST_CHOICE, PAGE_FULL, pageFull, TASKS, teachersFor } from '../sim/animals';
import { getPetDef, type PetKind } from '../sim/content';
import { meetAnimal, nameAnimal, teachTrick, togglePet, type PlayerSave } from '../save/save';
import { pageTurn } from './audio';
import { leave } from './feel';
import { icon } from './icons';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const sentence = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

export interface FieldBookOptions {
  save: () => PlayerSave;
  change: (next: PlayerSave) => void;
  onClose: () => void;
}

/** The keys of a text box stay in it: they must not walk the courier or move the menu. */
const keepKeys = (input: HTMLInputElement) => { for (const type of ['keydown', 'keyup'] as const) input.addEventListener(type, (e) => { if (e.code !== 'Escape') e.stopPropagation(); }); };

/** M41: what it knows, and (open) who could teach it something: the ones whose own page is full. */
function tricks(save: PlayerSave, kind: PetKind, open: boolean): string {
  const a = animalDef(kind)!, p = save.animals[kind]!, name = (k: PetKind) => esc(save.animals[k]?.name || getPetDef(k).name);
  const learned = p.trick && animalDef(p.trick)!, teachers = teachersFor(save.animals, kind).filter((k) => k !== p.trick);
  return `<p class="fb-trick">Own trick: <b>${esc(a.trick)}</b>${learned ? `<br>Learned from ${name(learned.id)}: <b>${esc(learned.trick)}</b> <span class="muted">(good with ${esc(learned.good.toLowerCase())} too)</span>` : ''}</p>
    ${teachers.length ? `<button class="btn tiny" data-learn="${kind}" data-nav aria-expanded="${open}">${open ? 'Not now' : learned ? 'Learn another trick' : 'Learn a trick'}</button>` : ''}
    ${open && teachers.length ? `<div class="fb-teach"><p class="muted">Who teaches ${name(kind)}? It keeps one learned trick at a time.</p>${teachers.map((k) => `<button class="btn small" data-teach="${kind}" data-from="${k}" data-nav>${name(k)}: ${esc(animalDef(k)!.trick)} <span class="muted">${esc(animalDef(k)!.good.toLowerCase())}</span></button>`).join('')}</div>` : ''}`;
}

function page(save: PlayerSave, kind: PetKind, learning: PetKind | null): string {
  const a = animalDef(kind)!, p = save.animals[kind], species = getPetDef(kind).name;
  if (!p) return `<section class="fb-page unmet" id="fb-${kind}"><h3>${icon('paw', 20)} Not met yet</h3><p class="muted">${esc(a.hint)}</p></section>`;
  const along = save.pets.along.includes(kind);
  const met = p.day ? `Met on day ${p.day}${p.district ? `, ${esc(a.place.toLowerCase())}` : ''}.` : 'With you since the beginning.';
  return `<section class="fb-page${pageFull(p) ? ' full' : ''}" id="fb-${kind}">
    <h3>${icon('paw', 20)} ${esc(p.name || species)} <small class="muted">${esc(species)}</small></h3>
    <p class="muted">${met} Good with: ${esc(a.good.toLowerCase())}.</p>
    <label class="fb-name">Name <input data-name="${kind}" maxlength="16" value="${esc(p.name)}" placeholder="${esc(species)}" autocomplete="off"></label>
    <button class="btn tiny${along ? ' on' : ''}" data-along="${kind}" data-nav>${along ? '✓ Comes along' : 'Bring along'}</button>
    ${tricks(save, kind, learning === kind)}
    <ul class="fb-tasks">${TASKS.map((t) => `<li class="${p.done.includes(t.id) ? 'done' : ''}">${p.done.includes(t.id) ? '✓' : '○'} ${esc(sentence(t.text(a)))}</li>`).join('')}</ul>
    <p class="muted">${pageFull(p) ? '★ The page is full: it can teach its trick.' : `${p.done.length} of ${PAGE_FULL} to fill the page`} · ${p.count} deliveries together</p>
    ${p.moments.length ? `<details><summary>Moments</summary>${p.moments.map((m) => `<p class="muted">${esc(m)}</p>`).join('')}</details>` : ''}
  </section>`;
}

export function showFieldBook(o: FieldBookOptions): { close: () => void } {
  const root = document.createElement('div');
  root.className = 'ui screen full';
  root.id = 'fieldbook';
  document.body.appendChild(root);
  /** M41: the page whose list of teachers is open. */
  let learning: PetKind | null = null;
  /** Draws the book again; `focus` keeps the keyboard and the controller where they were. */
  const render = (focus?: string) => {
    const save = o.save(), scrolled = [root.scrollTop, root.firstElementChild?.scrollTop ?? 0];
    const none = !Object.keys(save.animals).length;
    const met = animalDefs.filter((a) => save.animals[a.id]).length;
    root.innerHTML = `<div class="card wide album">
      <h2>Field book</h2>
      <p class="muted album-count">${met} of ${animalDefs.length} met</p>
      ${none ? `<div class="fb-first" id="fb-first"><p><b>Who walks with you first?</b> The others are out in the town.</p>${FIRST_CHOICE.map((k) => `<button class="btn" data-first="${k}" data-nav>${esc(getPetDef(k).name)} <span class="muted">${esc(animalDef(k)!.good.toLowerCase())}</span></button>`).join('')}</div>` : ''}
      <div class="fb-pages">${animalDefs.map((a) => page(save, a.id, learning)).join('')}</div>
      <div class="sticky-foot"><button class="btn" id="fb-close" data-nav data-back>Back</button></div>
    </div>`;
    root.querySelectorAll<HTMLInputElement>('input[data-name]').forEach((input) => {
      keepKeys(input);
      input.addEventListener('change', () => { o.change(nameAnimal(o.save(), input.dataset.name as PetKind, input.value)); render(); });
    });
    root.scrollTop = scrolled[0]!; root.firstElementChild!.scrollTop = scrolled[1]!;
    const at = focus ? root.querySelector<HTMLElement>(focus) : null;
    if (at) { at.dataset.padStart = ''; at.focus({ preventScroll: true }); }
    if (at?.dataset.teach) at.closest('.fb-teach')!.scrollIntoView({ block: 'center' }); // clear of the Back button on a small screen
  };
  render();
  pageTurn();
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const first = t.closest<HTMLElement>('[data-first]');
    if (first) {
      const next = meetAnimal(o.save(), first.dataset.first as PetKind, 0, '');
      if (next) { o.change(next); render(); pageTurn(); }
      return;
    }
    const along = t.closest<HTMLElement>('[data-along]');
    if (along) {
      const next = togglePet(o.save(), along.dataset.along!);
      if (next) { o.change(next); render(`[data-along="${along.dataset.along}"]`); }
      return;
    }
    const learn = t.closest<HTMLElement>('[data-learn]');
    if (learn) {
      const kind = learn.dataset.learn as PetKind;
      learning = learning === kind ? null : kind;
      render(learning ? `[data-teach="${kind}"]` : `[data-learn="${kind}"]`);
      return;
    }
    const teach = t.closest<HTMLElement>('[data-teach]');
    if (teach) {
      const kind = teach.dataset.teach as PetKind, next = teachTrick(o.save(), kind, teach.dataset.from as PetKind);
      learning = null;
      if (next) { o.change(next); pageTurn(); }
      render(`[data-along="${kind}"]`);
      return;
    }
    if (t.closest('#fb-close')) o.onClose();
  });
  return { close: () => leave(root) };
}

/** The moment an animal is won over: a small card to name it, over the town. */
/** How long (ms) the question stays up before it takes an answer. */
const ASK_WAIT = 500;

export function askName(kind: PetKind, done: (name: string) => void): void {
  const a = animalDef(kind)!, species = getPetDef(kind).name;
  const root = document.createElement('div');
  root.className = 'ui fb-ask';
  root.id = 'fb-ask';
  root.innerHTML = `<div class="card" role="dialog" aria-label="A new friend"><h2>${icon('paw', 24)} ${esc(species)} is with you</h2>
    <p class="muted">Good with ${esc(a.good.toLowerCase())}. It has a page in your field book now.</p>
    <label class="fb-name">What will you call it? <input id="fb-ask-name" maxlength="16" placeholder="${esc(species)}" autocomplete="off"></label>
    <div class="fb-ask-row"><button class="btn secondary" id="fb-ask-idea" data-nav>Suggest a name</button><button class="btn" id="fb-ask-ok" data-nav data-pad-start>That's it</button></div></div>`;
  document.body.appendChild(root);
  const input = root.querySelector('input')!;
  keepKeys(input);
  const opened = performance.now();
  let idea = Math.floor(Math.random() * a.names.length);
  root.querySelector('#fb-ask-idea')!.addEventListener('click', () => { input.value = a.names[idea++ % a.names.length]!; });
  // It opens in the middle of play (the third jump beside the seal): a button still being tapped then is no answer.
  const close = () => { if (performance.now() - opened < ASK_WAIT || !root.isConnected) return; done(input.value); leave(root); };
  root.querySelector('#fb-ask-ok')!.addEventListener('click', close);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') close(); });
}
