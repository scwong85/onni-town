import { blindHidden } from './blind';
import { icon } from './icons';
import { getNpcDef } from '../sim/content';
import { TICK_RATE } from '../sim/constants';
import { level } from '../sim/level';
import {
  bitCount, getLetter, getQuestDef, parcelRiddle, questOffer, type QuestProgress, type VisitItem,
} from '../sim/quests';
import type { ViewState } from '../sim/view';
import { townNow } from '../sim/world';
import { bindingLabel, keyIs } from '../input/keymap';

/** `…`: a story's small talk, nothing the day waits for. */
export type QuestMark = '!' | '?' | '…' | '🎓';
export interface VisitSpot { key: string; item: VisitItem; pos: [number, number, number] }
/** What the local courier sees of quests in town: ! over givers with a quest for them, ? where to bring one back. */
export interface QuestView { marks: Map<string, QuestMark>; spots: VisitSpot[]; story: Set<string> }

const ITEM_NAMES: Record<VisitItem, [string, string]> = {
  letterbox: ['letterbox', 'letterboxes'], flower: ['flower', 'flowers'], shell: ['shell', 'shells'], feather: ['feather', 'feathers'], herb: ['herb', 'herbs'], mark: ["Ragnar's mark", "Ragnar's marks"], beacon: ['place', 'places'], letter: ['letter', 'letters'],
};
export const itemWord = (item: VisitItem, n: number): string => ITEM_NAMES[item][n === 1 ? 0 : 1];

/** The local courier's quest marks and spots, from the view (the same on a host and a guest). */
export function questView(state: ViewState, localId: number, mine: { done: readonly string[] }): QuestView {
  const marks = new Map<string, QuestMark>();
  const story = new Set<string>();
  const spots: VisitSpot[] = [];
  const plan = state.plan;
  const me = state.players.find((p) => p.id === localId);
  if (!plan?.drafts || !me || state.day.phase !== 'playing') return { marks, spots, story };
  const active = state.quests.active[localId] ?? [];
  for (const q of active) {
    const def = getQuestDef(q.id);
    const step = def?.steps[q.step];
    if (step?.back) marks.set(def!.giver, '?');
    step?.visit?.spots.forEach((s, i) => { if (!(q.got & (1 << i))) spots.push({ key: `${q.id}:${i}`, item: step.visit!.item, pos: s }); });
  }
  // M21: on a round day, only today's favour is on offer (sim/favours.ts).
  if (plan.round) {
    const f = plan.favour ? getQuestDef(plan.favour.id) : undefined;
    if (f && !marks.has(f.giver) && !active.some((a) => a.id === f.id) && !(state.quests.today[localId] ?? []).includes(f.id)) {
      marks.set(f.giver, '!');
      if (f.kind === 'story') story.add(f.giver);
    }
    return { marks, spots, story };
  }
  const now = townNow(level, plan, state.tick / TICK_RATE, state.day.dayLength);
  const inTown = plan.schedule ? Object.keys(plan.schedule) : now.talkable.map((t) => t.id);
  for (const id of inTown) {
    if (marks.has(id)) continue;
    const offer = questOffer({
      seed: plan.seed, npcId: id, rank: me.rank, weather: plan.weather, restored: plan.restored,
      done: mine.done, today: state.quests.today[localId] ?? [], active, inTown,
    });
    if (offer) { marks.set(id, '!'); if (offer.chain) story.add(id); }
  }
  return { marks, spots, story };
}

/** A riddle parcel's note while nobody has told its courier who it is for (null otherwise). */
export const riddleFor = (state: ViewState, uid: number): string | null =>
  parcelRiddle(state.plan?.parcels[uid]?.quest, state.quests) ?? state.plan?.parcels[uid]?.letter?.hint ?? (blindHidden(uid) ? 'someone you have not placed yet' : null);

/** One line on where a quest is at. */
export function stepLine(q: QuestProgress): string {
  const def = getQuestDef(q.id);
  const step = def?.steps[q.step];
  if (!def || !step) return '';
  if (step.visit) return `${step.say} <span class="muted">(${bitCount(q.got)} / ${step.visit.spots.length})</span>`;
  if (step.carry?.hint) return q.known ? `${step.say} <span class="muted">(it's for ${getNpcDef(step.carry.to).name})</span>` : step.say;
  return step.say;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * The quest log (M14): Tab or the 📜 button. Quests under way and their steps, those finished today, and the
 * letters kept in the save. The game keeps going while it is open.
 */
export class QuestLog {
  private root = document.createElement('div');
  private button = document.createElement('button');
  private open = false;
  private reading: string | null = null;
  private key = '';

  constructor() {
    this.root.id = 'questlog';
    this.root.className = 'ui';
    this.button.id = 'quest-btn';
    this.button.className = 'ui btn tiny';
    this.button.innerHTML = icon('quests');
    this.button.title = 'Quest log';
    document.body.append(this.root, this.button);
    this.button.addEventListener('click', () => this.toggle());
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const letter = t.closest('[data-letter]') as HTMLElement | null;
      if (letter) { this.reading = this.reading === letter.dataset.letter ? null : letter.dataset.letter!; this.key = ''; }
      if (t.closest('[data-close]')) this.toggle(false);
    });
    window.addEventListener('keydown', (e) => {
      if (!keyIs(e.code, 'quests') || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      e.preventDefault();
      this.toggle();
    });
  }

  get isOpen(): boolean { return this.open; }

  toggle(on = !this.open): void {
    this.open = on;
    this.key = '';
    this.root.style.display = on ? 'block' : 'none';
  }

  /** Show the button during a day; redraw the panel when what it shows has changed. */
  update(state: ViewState, localId: number, saved: { letters: readonly string[] }, visible: boolean): void {
    this.button.style.display = visible ? 'flex' : 'none';
    if (!visible && this.open) this.toggle(false);
    if (!this.open) return;
    const active = state.quests.active[localId] ?? [];
    const done = state.quests.records.filter((r) => r.playerId === localId);
    const letters = [...new Set([...saved.letters, ...done.flatMap((r) => (r.letter ? [r.letter] : []))])];
    const key = JSON.stringify([active, done.map((r) => r.questId), letters, this.reading]);
    if (key === this.key) return;
    this.key = key;
    const act = active.map((q) => {
      const def = getQuestDef(q.id)!;
      return `<div class="quest" data-quest="${q.id}"><b>${esc(def.title)}</b> <span class="muted">for ${getNpcDef(def.giver).name}</span><br>${stepLine(q)}</div>`;
    }).join('') || '<p class="muted">No quests on the go. Look for <b class="qmark">!</b> over townsfolk.</p>';
    const fin = done.map((r) => `<div class="quest done">✔ ${esc(getQuestDef(r.questId)?.title ?? r.questId)} <span class="muted">${r.warmth ? `+${r.warmth} Warmth · ` : ''}+${r.coins} 🪙</span></div>`).join('');
    const let_ = letters.map((id) => {
      const l = getLetter(id);
      if (!l) return '';
      const body = this.reading === id ? `<p class="letter-text">${esc(l.text)}</p>` : '';
      return `<div class="letter" data-letter="${id}"><b>✉ ${esc(l.title)}</b> <span class="muted">from ${esc(l.from)}</span>${body}</div>`;
    }).join('');
    this.root.innerHTML = `<div class="head"><b>📜 Quests</b><button class="btn tiny" data-close="1">Close${bindingLabel('quests') ? ` (${bindingLabel('quests')})` : ''}</button></div>
      ${act}${fin ? `<div class="sub">Done today</div>${fin}` : ''}${let_ ? `<div class="sub">Letters</div>${let_}` : ''}
      <p class="muted small">Up to three at a time. Quests last the day: one left unfinished can be taken again another day.</p>`;
  }
}
