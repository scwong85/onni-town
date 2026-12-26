import { TICK_RATE } from './constants';
import type { Cue, Mood } from './stage';
import { taskDefs, type TaskKind } from './tasks';
import { getNpcDef, npcDefs, type NpcDef, type PetKind } from './content';
import { planDay, type DayPlan, type StoryBlock, type Weather } from './dayplan';
import { pickStory, type StoryTalk, type StoryTalks } from './dialogue';
import { districtAt, districtStart, level as baseLevel } from './level';
import { haunts, routineDefs, type Haunt } from './routines';
import { hashSeed, MAX_RANK } from './stamps';
import type { LetterPlace, LetterState, StoryState } from './storyslot';
import { newLife, type Life } from './storyslot';
import { dayFinds, fitLife, give, has, INVITE, inRoom, newToday, nightLife, openUp, showable, take, thingOf, type LifePlan, type Opening, type Try } from './town';
import { openNow, questStep, questWith, stopsOpen, bonus, treatOn, eventOf, feasted, levelUp, livingDay, livingKit, newLiving, parcelBy, PRACTICE, practise, readyWith, restLiving, wake, chooseWay, skyOf, pathsOf, type Lesson, type QuestGot } from './living';
import { learnSkill, moreTime, rankOf, skillBlock, skillKit, skillTree, XP } from './storyskills';

export * from './storyskills';
export type { LetterPlace, LetterState, StoryState };

/**
 * Story mode's rules: what a story knows and remembers, its scenes, letters, days and skills. Pure data and functions:
 * the text comes from `story/` through `tools/story.py` (see docs/story-writing.md), the world runs it through
 * `storyworld.ts`, and `storycheck.ts` plays it without a world. Nothing here draws a random number of its own.
 */

// ---- Content (compiled from story/<id>/*.txt) ------------------------------------------------------

export type Cond =
  | { k: 'fact'; id: string } | { k: 'seen'; id: string } | { k: 'skill'; id: string; min?: number } | { k: 'animal'; id: string }
  | { k: 'trust' | 'side' | 'clock'; id: string; min?: number; max?: number }
  | { k: 'letter'; id: string; is: 'bag' | 'held' | 'opened' | 'delivered' | 'returned' }
  | { k: 'chose'; id: string; is: string }
  /** So many parcels handed over today (a round). */
  | { k: 'mail'; min: number }
  /** How a climb, storm or hand-over went: today's, or another day's. */
  | { k: 'task'; is: 'passed' | 'failed'; day?: string }
  /** Town life (sim/town.ts): in the bag; ever had; in the room; standing in town; invited tonight; on the stove; a piece of the written mail handed over. */
  /** How the hour's work that a scene follows went (1 to 3). */
  | { k: 'work'; min: number }
  | { k: 'have'; id: string; min?: number } | { k: 'had' | 'room' | 'built' | 'guest' | 'dish' | 'posted'; id: string }
  | { k: 'not'; c: Cond } | { k: 'all' | 'any'; of: Cond[] };

export type Effect =
  | { k: 'fact'; id: string } | { k: 'trust' | 'side' | 'clock'; id: string; by: number }
  /** A letter goes in the bag; `decide` asks what to do with it as soon as this conversation is over. */
  /** (`post`: it goes off to where it belongs, without a word from anyone.) */
  | { k: 'letter' | 'decide' | 'post'; id: string }
  | { k: 'big'; id: string; is: string }
  /** `learn`: shown and known at once, with the point it costs (`teach`: it can be bought from tomorrow). */
  | { k: 'point'; by: number } | { k: 'xp'; by: number; why: string } | { k: 'teach' | 'learn'; id: string }
  /** This animal comes along from now on, in the place of any other ('': none does). */
  | { k: 'animal'; id: string }
  /** The light turns to evening for the rest of a day without a clock. */
  | { k: 'evening' }
  /** Another scene follows at once; this scene may be opened again; seconds to do something in, or `scene` plays. */
  | { k: 'then'; id: string } | { k: 'again' } | { k: 'timer'; s: number; id: string; text: string } | { k: 'timerOff' }
  | { k: 'endDay' } | { k: 'endStory' }
  /** Life without an end (sim/living.ts): the right answer in a lesson; and the way chosen in a skill. */
  | { k: 'right' } | { k: 'way'; id: string; is: string }
  /** Town life: something changes hands, a dish is learned, somebody will come to supper, something is paid for and stands in the morning. */
  | { k: 'give' | 'take'; id: string; n?: number } | { k: 'dish' | 'guest' | 'build'; id: string }
  /** An hour's work begins when this conversation is over (sim/townwork.ts). */
  | { k: 'work'; id: string };

/** `beat`: nothing said, the picture has the floor for so long; or a title. */
/** `hides`: they aren't telling everything, and a courier with a good ear notices. */
export interface Line { who: string; text: string; hides?: boolean; mood?: Mood; beat?: { s?: number; who?: string; title?: true } }
/** One step of a conversation: something said, something that changes, or a jump. */
export type Step = { if?: Cond } & (Line | { do: Effect } | { go: number } | { cue: Cue });
export interface Reply { text: string; if?: Cond; to: number; big?: { id: string; is: string } }
/** `next` is another node, or -1 for the end. With `ask`, the replies say where it goes. */
export interface Node { steps: Step[]; ask?: Reply[]; next: number }
export type Body = Node[];

/** `call`: only another scene or a timer opens it. */
/** Town life: `show`: something from the bag is held out to them; `mail`: the moment a piece of the written mail is theirs; `supper`: at your table. */
export type SceneAt = 'talk' | 'dawn' | 'dusk' | 'spot' | 'call' | 'show' | 'mail' | 'supper' | 'lesson' | 'quest';
export type SpotLook = 'letterbox' | 'flower' | 'shell' | 'feather' | 'herb' | 'mark' | 'beacon' | 'letter';
export interface Scene extends StoryTalk {
  at: SceneAt;
  /** Days it may play on (any day without). */
  days?: string[];
  if?: Cond;
  /** Once a day instead of once in the story. */
  repeat?: boolean;
  /** Only on a walk after dark; without it, never then. */
  night?: true;
  spot?: [number, number, number];
  /** Reached in the air, by jumping and gliding to it (the deck of a boat, say). */
  air?: true;
  look?: SpotLook;
  /** What is shown (a thing's id, or `any`), or which piece of mail, or which lesson (`fish:2`: what takes you to level 2). */
  item?: string;
  body: Body;
  /** Where it was written, for the checker's messages. */
  src: string;
}
export type LetterChoice = 'deliver' | 'return' | 'open' | 'hold';
export interface StoryLetter {
  id: string; name: string; from: string; to: string;
  /** A big choice: the checker plays every combination of these. */
  big?: boolean;
  /** What is written on the envelope, in place of "from … to …". */
  cover?: string;
  /** Until this holds nobody knows who it is for: it rides in the bag, and no one is waiting for it. */
  ready?: Cond;
  /** Own words for the choices. */
  say?: Partial<Record<LetterChoice, string>>;
  on: Partial<Record<LetterChoice, Body>>;
  src: string;
}
export type ShapeId = 'round' | 'climb' | 'storm' | 'handover' | 'question' | 'quiet' | 'follow' | 'town';
export interface StoryDay {
  id: string; shape: ShapeId; title: string;
  goal?: string;
  /** What to do next as the day goes on, in place of `goal`: the last one that holds. */
  goals?: { if: Cond; text: string }[];
  /** Where things stand that morning, in two or three plain sentences. */
  recap?: string;
  /** The day is somewhere else: a district played under another name, with only the story's people in it and no way out. */
  away?: { district: string; name: string };
  weather?: Weather; /** Rain, on a day in town. */ rain?: boolean; start?: string; task?: string;
  /** Left out of the story unless this holds when its turn comes. */
  if?: Cond;
  /** You may call it a day once this holds. Without it: once there is nothing left to do. */
  until?: Cond;
  /** Things to run and jump over, only on this day. */
  blocks?: (StoryBlock & { if?: Cond })[];
  /** Who stands where all day (npc id to haunt); everyone else in the story is at home. */
  places?: Record<string, string>;
  /** Town life: who goes where, and when (fraction of the day); who is not in town yet; and the day's own mail. */
  routes?: Record<string, { at: number; haunt: string; doing?: string }[]>;
  absent?: string[];
  /** Who is still up after dark, and where. */
  night?: Record<string, { haunt: string; doing: string }>;
  /** What going to bed is called on a day that has its evening somewhere else. */
  evening?: string;
  mail?: { id: string; def: string; to: string }[];
  src: string;
}
/** `more`: the end of a part, not of the story. Once there are later days, a slot that ended here goes on with them. */
export interface Ending { id: string; title: string; text: (string | { if: Cond; text: string })[]; if?: Cond; more?: boolean; /** What is on the picture postcard at the end (src/ui/postcard.ts). */ card?: { show: string; if?: Cond }[]; src: string }
/** Someone or somewhere of the story's own, not in the town's files: see `openBook`. */
export type StoryPerson = Pick<NpcDef, 'id' | 'name' | 'title' | 'look'>;
/** `trail`: the way to its answer, in order: a smaller question, and what the courier knows once `if` holds (without one the answer is in a part still to come). */
/** `count`: a number that everybody can see beside it ("12 of 41 answered"): the sum of the parts that hold. */
export interface Question { text: string; by: number; when: string; if?: Cond; count?: { of: number; word: string; if?: Cond; parts: { n: number; if: Cond }[] }; trail: { ask: string; told?: string; if?: Cond }[] }
export interface StoryContent {
  id: string; title: string; courier: string;
  /** The animal along from the first day. A story has its own: the ones the player has met in the town stay there. */
  animal?: string;
  /** Places already restored in this story's town. */
  town?: string[];
  /** What can be known; hidden ones (no text) are never shown. */
  facts: Record<string, string>;
  clocks: Record<string, { name: string; size: number }>;
  sides: Record<string, string>;
  people?: StoryPerson[];
  stands?: Record<string, Haunt>;
  /** What stands in the town on every day it holds, as things are in the morning. */
  scenery?: (StoryBlock & { if?: Cond })[];
  days: StoryDay[]; scenes: Scene[]; letters: StoryLetter[]; endings: Ending[];
  /** The one thing the player wants to know, one for each part: always in view while `if` holds, with the days left until day number `by`. */
  questions?: Question[];
  /** Runs over a course that has been tried (story/courses.json): what the tests need to play them. */
  runs?: { id: string; course: string; day: string; late: string; if: string; secs: number[] }[];
  /** What the courier did that mattered, and what came of it. */
  deeds?: { text: string; if: Cond; so: { text: string; if?: Cond }[] }[];
  /** Life in the town between the conversations: a bag, a home, a canal. Only a story of `town` days has it. */
  life?: LifePlan;
}

// ---- Kinds of day ----------------------------------------------------------------------------------

export interface Shape {
  name: string;
  /** Sunset comes by itself. Only rounds and storms: on every other story day the clock stands still. */
  clock: boolean;
  /** Ordinary mail arrives. */
  mail: boolean;
  task?: TaskKind;
  /** False: planned, not playable yet. The checker refuses a story that uses it. */
  built: boolean;
  /** Town life: the sun goes down and waits there. Only your own bed ends the day, and any number of such days may follow each other. */
  bed?: true;
}
/** To add a kind of day: give it an entry here, and what it needs in `planStoryDay`. */
export const SHAPES: Record<ShapeId, Shape> = {
  round: { name: 'A round', clock: true, mail: true, built: true },
  climb: { name: 'A climb', clock: false, mail: false, task: 'climb', built: true },
  storm: { name: 'A storm', clock: true, mail: false, task: 'storm', built: true },
  handover: { name: 'A hand-over', clock: false, mail: false, task: 'handover', built: true },
  question: { name: 'A question', clock: false, mail: false, built: true },
  quiet: { name: 'A quiet day', clock: false, mail: false, built: true },
  follow: { name: 'Following someone', clock: false, mail: false, built: false },
  town: { name: 'A day in town', clock: true, mail: false, built: true, bed: true },
};
/** Seconds in a story day with a clock, and how slowly the sun crosses one without. */
export const STORY_DAY = { clock: 300, calm: 3600, town: 840 } as const;

// ---- A story being played ----------------------------------------------------------------------------

/** What the conditions can ask about besides the story itself. */
export interface StoryEnv {
  weather: string; fraction: number;
  /** Parcels handed over today. */
  mail?: number;
  /** Town life: out after dark; and how the work went that has just been done. */
  night?: boolean;
  work?: number;
}
export interface Talking {
  /** `scene:<id>`, `letter:<id>:<choice>`, or `ask:<id>` for the choice itself. */
  body: string;
  /** The next step to take. */
  node: number; step: number;
  line: Line | null;
  /** The reply just given. */
  you?: string;
  /** Waiting for a reply: the ones on offer (indexes into the node's `ask`). */
  replies?: number[];
  /** Nothing follows the line showing. */
  last: boolean;
  /** How everybody looks: a mood stays until the next one, or the end of the talk. */
  moods?: Record<string, Mood>;
  /** What is held up for you to look at (render/lifemodels.ts). */
  show?: string;
}
export interface StoryRun {
  state: StoryState;
  talk: Talking | null;
  /** Letters to decide about as soon as nobody is talking. */
  queue: string[];
  /** Letters already asked about today. */
  asked: string[];
  dawned: boolean;
  dayOver: boolean;
  storyOver: boolean;
  /** The light has turned to evening. */
  late?: boolean;
  /** Cut scenes (stage.ts): whether a film runs, and the cues the world has yet to carry out. */
  film?: boolean;
  cues: Cue[];
  /** The scene that follows this conversation. */
  next?: string;
  /** Experience gained today, and what for. */
  gained: { n: number; why: string }[];
  /** Ticks left to do something in, and the scene that plays when they run out. */
  timer?: { left: number; total: number; id: string; text: string };
  /** Town life: at home (the town waits); what is being held out to somebody; supper is over. */
  indoors?: boolean;
  /** ...at the pots by the door, or at work for somebody; and out again after dark. */
  busy?: 'garden' | 'work' | 'person' | 'fight' | 'bus';
  /** Inside one of the houses of the town, by its id. */
  place?: string;
  /** Whom you are having a longer word with; what pulls on the line; and what you have just been taught. */
  person?: string; fight?: { fish: string; cm: number }; right?: boolean; learned?: Lesson[]; errands?: QuestGot[];
  work?: string;
  night?: boolean;
  showing?: string;
  supped?: boolean;
}

const CALM: StoryEnv = { weather: 'clear', fraction: 0 };

export const newStory = (c: StoryContent, seed: number): StoryState => ({
  story: c.id, seed, n: 1, day: c.days[0]!.id, past: [], facts: {}, trust: {}, sides: {}, clocks: {}, letters: {}, seen: {}, choices: {}, tasks: {},
  xp: 0, points: 0, taught: [], skills: {}, ...(c.animal ? { animal: c.animal } : {}), ...(c.life ? { life: { ...newLife(), ...(c.life.living ? { living: newLiving() } : {}) } } : {}),
});
/** The tree a story's points go into. */
export const treeOf = (c: StoryContent) => skillTree(c.life?.living ? 'life' : c.courier);
export const newRun = (state: StoryState): StoryRun => ({ state: structuredCloneOf(state), talk: null, queue: [], asked: [], cues: [], gained: [], dawned: false, dayOver: false, storyOver: false });
const structuredCloneOf = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Every animal a story can bring along. */
export const animalsOf = (c: StoryContent): string[] => {
  const bodies = [...c.scenes.map((x) => x.body), ...c.letters.flatMap((l) => Object.values(l.on))];
  const brought = bodies.flat().flatMap((n) => n.steps.flatMap((x) => ('do' in x && x.do.k === 'animal' && x.do.id ? [x.do.id] : [])));
  return [...new Set([...(c.animal ? [c.animal] : []), ...brought])];
};

/** A saved slot made to fit the story as it is written now (a scene or a day may have gone). Null: it can't be continued. */
export function fitSlot(c: StoryContent, s: StoryState): StoryState | null {
  if (s.story !== c.id || !c.days.some((d) => d.id === s.day)) return null;
  // The end of a part, and there are days after it now (the ending itself may have been written out): go on from there.
  const end = s.ended === undefined ? undefined : c.endings.find((e) => e.id === s.ended);
  const on = s.ended !== undefined && s.past[s.past.length - 1] === s.day && (!end || end.more) ? dayAfter(c, s) : undefined;
  if (s.ended !== undefined && !end && !on) return null;
  const keep = <T>(r: Record<string, T>, ok: (id: string) => boolean) => Object.fromEntries(Object.entries(r).filter(([id]) => ok(id)));
  const tree = treeOf(c);
  const out: StoryState = {
    ...structuredCloneOf(s), facts: keep(s.facts, (id) => id in c.facts), sides: keep(s.sides, (id) => id in c.sides), clocks: keep(s.clocks, (id) => id in c.clocks),
    letters: keep(s.letters, (id) => c.letters.some((l) => l.id === id)), seen: keep(s.seen, (id) => c.scenes.some((x) => x.id === id)),
    taught: s.taught.filter((id) => tree.some((x) => x.id === id)), skills: {},
  };
  // Skills are learned again rank by rank, so a tree that changed never leaves more than the points allow.
  for (let more = true; more;) {
    more = false;
    for (const [id, n] of Object.entries(s.skills)) if (rankOf(out, id) < n && skillBlock(tree, out, id) === null) { out.skills = learnSkill(tree, out, id).skills; more = true; }
  }
  if (c.life) out.life = fitLife(c.life, out.life ?? newLife(), c.days.flatMap((d) => d.mail ?? []).map((m) => m.id)); else delete out.life;
  if (on) { out.day = on.id; out.n += 1; delete out.ended; }
  if (out.animal && !animalsOf(c).includes(out.animal)) { if (c.animal) out.animal = c.animal; else delete out.animal; }
  return out;
}

/** Days without end are made from the seed on the frame of the one that is written; the last one asked for is kept. */
let made: { c: StoryContent; key: string; day: StoryDay } | undefined;
export const dayOf = (c: StoryContent, s: StoryState): StoryDay => {
  const day = c.days.find((d) => d.id === s.day)!;
  if (!c.life?.living) return day;
  const key = `${s.seed}:${s.n}:${s.life?.living?.today.did.mail ?? 0}`;
  if (made?.c !== c || made.key !== key) made = { c, key, day: livingDay(c.life, day, s.seed, s.n, s.life?.living ? s.life : undefined) };
  return made.day;
};
const limit = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function holds(c: Cond | undefined, s: StoryState, env: StoryEnv): boolean {
  if (!c) return true;
  switch (c.k) {
    case 'fact': return c.id in s.facts;
    case 'seen': return c.id in s.seen;
    case 'skill': return rankOf(s, c.id) >= (c.min ?? 1);
    case 'animal': return s.animal === c.id;
    case 'trust': case 'side': case 'clock': {
      const n = (c.k === 'trust' ? s.trust : c.k === 'side' ? s.sides : s.clocks)[c.id] ?? 0;
      return n >= (c.min ?? -Infinity) && n <= (c.max ?? Infinity);
    }
    case 'letter': {
      const l = s.letters[c.id];
      if (!l) return false;
      return c.is === 'opened' ? Boolean(l.opened) : c.is === 'held' ? l.at === 'bag' && Boolean(l.held) : l.at === c.is;
    }
    case 'chose': return s.choices[c.id] === c.is;
    case 'mail': return (env.mail ?? 0) >= c.min;
    case 'task': return s.tasks[c.day ?? s.day] === c.is;
    case 'work': return (env.work ?? 0) >= c.min;
    case 'have': return Boolean(s.life && has(s.life, c.id, c.min ?? 1));
    case 'had': return Boolean(s.life?.had.includes(c.id));
    case 'room': return Boolean(s.life && inRoom(s.life, c.id));
    case 'built': return Boolean(s.life?.built.includes(c.id));
    case 'posted': return Boolean(s.life?.posted.includes(c.id));
    case 'guest': case 'dish': return s.life?.[c.k] === c.id;
    case 'not': return !holds(c.c, s, env);
    case 'all': return c.of.every((x) => holds(x, s, env));
    case 'any': return c.of.some((x) => holds(x, s, env));
  }
}
const parts = (c: Cond | undefined): number => (!c ? 0 : c.k === 'all' ? c.of.reduce((n, x) => n + parts(x), 0) : 1);

/** Experience, and what it was for. */
function gain(run: StoryRun, n: number, why: string): void {
  if (run.state.life?.living) return; // there you learn from people, and by doing
  run.state.xp += n;
  run.gained.push({ n, why });
}
/** Has a day's climb, storm or hand-over come off? Either way something was learned. */
export function taskOver(run: StoryRun, result: 'passed' | 'failed'): void {
  if (run.state.tasks[run.state.day]) return;
  run.state.tasks[run.state.day] = result;
  gain(run, XP[result], result === 'passed' ? 'It came off' : 'It went wrong, and now you know how');
}
export const mailOver = (run: StoryRun, parcels: number): void => { if (parcels > 0) gain(run, parcels * XP.parcel, 'Mail handed over'); };

function apply(c: StoryContent, run: StoryRun, e: Effect, from: string): void {
  const s = run.state;
  switch (e.k) {
    case 'fact':
      if (!(e.id in s.facts) && c.facts[e.id]) gain(run, XP.fact, 'Things you found out');
      s.facts[e.id] ??= { from, n: s.n };
      break;
    case 'trust': s.trust[e.id] = limit((s.trust[e.id] ?? 0) + (e.by > 0 && rankOf(s, 'heart') ? e.by * 2 : e.by), -3, 3); break;
    case 'side': s.sides[e.id] = limit((s.sides[e.id] ?? 0) + e.by, -3, 3); break;
    case 'clock': s.clocks[e.id] = limit((s.clocks[e.id] ?? 0) + e.by, 0, c.clocks[e.id]!.size); break;
    case 'letter': s.letters[e.id] ??= { at: 'bag' }; break;
    case 'decide': if (s.letters[e.id]?.at === 'bag' && !run.queue.includes(e.id)) run.queue.push(e.id); break;
    case 'post': if (s.letters[e.id]?.at === 'bag') s.letters[e.id] = { ...s.letters[e.id]!, at: 'delivered' }; break;
    case 'big': s.choices[e.id] = e.is; break;
    case 'point': s.points += e.by; break;
    case 'xp': gain(run, e.by, e.why); break;
    case 'teach': if (!s.taught.includes(e.id)) s.taught.push(e.id); break;
    case 'animal': if (e.id) s.animal = e.id; else delete s.animal; break;
    case 'learn': {
      const d = treeOf(c).find((x) => x.id === e.id)!;
      if (!s.taught.includes(e.id)) s.taught.push(e.id);
      if (!rankOf(s, e.id)) { s.points += d.cost ?? 1; s.skills = { ...s.skills, [e.id]: 1 }; }
      break;
    }
    case 'evening': run.late = true; break;
    case 'then': run.next = e.id; break;
    case 'again': {
      const [kind, id] = run.talk?.body.split(':') ?? [];
      if (kind === 'scene' && id) delete s.seen[id];
      if (s.life && run.showing) s.life.shown = s.life.shown.filter((x) => x !== `${sceneById(c, id!)?.npc}:${run.showing}`);
      break;
    }
    case 'timer': { const n = Math.round(e.s * moreTime(treeOf(c), s) * TICK_RATE); run.timer = { left: n, total: n, id: e.id, text: e.text }; break; }
    case 'timerOff': delete run.timer; break;
    case 'work': run.work = e.id; break;
    case 'right': run.right = true; break;
    case 'way': if (s.life?.living) chooseWay(s.life, e.id, e.is); break;
    case 'endDay': run.dayOver = true; break;
    case 'endStory': run.dayOver = run.storyOver = true; break;
    default: if (s.life) applyLife(s.life, e);
  }
}

function applyLife(l: Life, e: Extract<Effect, { k: 'give' | 'take' | 'dish' | 'guest' | 'build' }>): void {
  switch (e.k) {
    case 'give': give(l, e.id, e.n); break;
    case 'take': take(l, e.id, e.n); break;
    case 'dish': if (!l.dishes.includes(e.id)) l.dishes.push(e.id); break;
    case 'guest': l.guest = e.id; delete l.bag[INVITE]; break;
    case 'build': if (!l.built.includes(e.id) && !l.laid.includes(e.id)) l.laid.push(e.id); break;
  }
}

// ---- Conversations -----------------------------------------------------------------------------------

/** The scenes of a story by name, by who they are with and by kind (a story has hundreds, and its text never changes while it plays). */
interface SceneIndex { of: readonly Scene[]; id: Map<string, Scene>; npc: Map<string, Scene[]>; at: Map<SceneAt, Scene[]> }
const indexes = new WeakMap<StoryContent, SceneIndex>();
function scenesOf(c: StoryContent): SceneIndex {
  const was = indexes.get(c);
  if (was && was.of === c.scenes) return was;
  const x: SceneIndex = { of: c.scenes, id: new Map(), npc: new Map(), at: new Map() };
  for (const s of c.scenes) {
    if (!x.id.has(s.id)) x.id.set(s.id, s);
    if (s.at === 'talk') x.npc.set(s.npc, [...(x.npc.get(s.npc) ?? []), s]);
    x.at.set(s.at, [...(x.at.get(s.at) ?? []), s]);
  }
  indexes.set(c, x);
  return x;
}
export const sceneById = (c: StoryContent, id: string): Scene | undefined => scenesOf(c).id.get(id);
export const letterById = (c: StoryContent, id: string): StoryLetter | undefined => c.letters.find((x) => x.id === id);

export function bodyOf(c: StoryContent, ref: string): Body {
  const [kind, id, choice] = ref.split(':') as [string, string, LetterChoice];
  return (kind === 'scene' ? sceneById(c, id)?.body : kind === 'letter' ? letterById(c, id)?.on[choice] : undefined) ?? [];
}
/** The letter being decided about, while the choice is open. */
export const askedLetter = (run: StoryRun): string | null => (run.talk?.body.startsWith('ask:') ? run.talk.body.slice(4) : null);
/** Who a conversation is with, for facts ("Aino told you"). */
const speakerOf = (c: StoryContent, ref: string): string => {
  const [kind, id, choice] = ref.split(':') as [string, string, string];
  if (kind === 'scene') return sceneById(c, id)?.npc ?? '';
  return choice === 'open' ? '' : letterById(c, id)?.to ?? '';
};

/** Can this scene play now (its day, its story conditions, not seen yet)? Time and weather are pickTalk's part. */
export function sceneOpen(c: StoryContent, run: StoryRun, scene: Scene, env: StoryEnv): boolean {
  const s = run.state, last = s.seen[scene.id];
  if (scene.item !== 'any' && last !== undefined && !(scene.repeat && last < s.n)) return false;
  if (scene.days && !scene.days.includes(s.day)) return false;
  if ((scene.at === 'talk' || scene.at === 'spot') && Boolean(scene.night) !== Boolean(env.night)) return false;
  return holds(scene.if, s, env);
}

/** What `pickTalk` needs to offer the story's scenes before the town's small talk. */
export const storyTalks = (c: StoryContent, run: StoryRun, env: StoryEnv): StoryTalks => ({
  talks: scenesOf(c).at.get('talk') ?? [],
  open: (t) => sceneOpen(c, run, t as Scene, env),
  weight: (t) => parts((t as Scene).if) + ((t as Scene).days ? 1 : 0),
});

const contextFor = (c: StoryContent, run: StoryRun, env: StoryEnv, npcId: string) => ({
  seed: hashSeed(run.state.seed, run.state.n), playerId: 0, npcId, count: 0, fraction: env.fraction, weather: env.weather, event: 'none', restored: c.town ?? [],
  rank: MAX_RANK, stop: null, carryingFor: null, inTown: [], heard: [],
});
/** The story scene a townsperson has for the courier now, if any: the same pick the world makes. */
export const sceneWith = (c: StoryContent, run: StoryRun, env: StoryEnv, npcId: string): Scene | undefined => {
  const talks = scenesOf(c).npc.get(npcId);
  const id = talks && pickStory(contextFor(c, run, env, npcId), { ...storyTalks(c, run, env), talks });
  return id === undefined ? undefined : sceneById(c, id);
};
/** The next scene of a kind that nobody has to be spoken to for (dawn, dusk, a spot), in the same order of preference. */
export function sceneAt(c: StoryContent, run: StoryRun, env: StoryEnv, at: SceneAt, where?: (x: Scene) => boolean): Scene | undefined {
  const talks = storyTalks(c, run, env);
  const id = pickStory(contextFor(c, run, env, ''), { ...talks, talks: (scenesOf(c).at.get(at) ?? []).filter((x) => (!x.days || x.days.includes(run.state.day)) && (!where || where(x))).map((x) => ({ ...x, npc: '' })) });
  return id === undefined ? undefined : sceneById(c, id);
}

export function openScene(c: StoryContent, run: StoryRun, env: StoryEnv, id: string): void {
  const s = run.state, x = sceneById(c, id);
  if (x && !(id in s.seen) && !x.repeat) {
    if (x.npc && rankOf(s, 'friend') && s.trust[x.npc] === undefined && !c.scenes.some((q) => q.npc === x.npc && q.id in s.seen)) s.trust[x.npc] = 1;
    if (x.at === 'talk') gain(run, XP.meet, 'People you talked to');
    else if (x.at === 'spot') gain(run, XP.meet, 'Places you looked at');
  }
  s.seen[id] = s.n;
  begin(c, run, env, `scene:${id}`);
}
function begin(c: StoryContent, run: StoryRun, env: StoryEnv, body: string, you?: string): void {
  run.talk = { body, node: 0, step: 0, line: null, last: false, ...(you ? { you } : {}) };
  pump(c, run, env);
}
export function askLetter(run: StoryRun, id: string): void {
  if (!run.asked.includes(id)) run.asked.push(id);
  run.talk = { body: `ask:${id}`, node: 0, step: 0, line: null, last: false };
}
// ---- Showing somebody something, and supper (town life)

/** What they would say to this thing: words of their own for it, or what they say to anything. */
export const showScene = (c: StoryContent, run: StoryRun, env: StoryEnv, npc: string, item: string): Scene | undefined => {
  const mine = (scenesOf(c).at.get('show') ?? []).filter((x) => x.npc === npc && sceneOpen(c, run, x, env));
  return mine.find((x) => x.item === item) ?? (item === INVITE || thingOf(c.life!, item)?.aside || scenesOf(c).at.get('show')!.some((x) => x.npc === npc && x.item === item) ? undefined : mine.find((x) => x.item === 'any'));
};
/** Everything in the bag this person has something to say to. */
export const offers = (c: StoryContent, run: StoryRun, env: StoryEnv, npc: string): string[] =>
  (c.life && run.state.life && !run.dayOver ? showable(c.life, run.state.life, npc).filter((id) => showScene(c, run, env, npc, id)) : []);
/** Hold the bag open to somebody. */
export function askShow(run: StoryRun, npc: string): void { run.talk = { body: `show:${npc}:0`, node: 0, step: 0, line: null, last: false }; }
/** Who is looking into the bag, while the choice is open. */
export const askedShow = (run: StoryRun): string | null => (run.talk?.body.startsWith('show:') ? run.talk.body.split(':')[1]! : null);
/** The things on offer now, three at a time (`null`: something else). */
export function showChoices(c: StoryContent, run: StoryRun, env: StoryEnv): (string | null)[] {
  const [, npc, page] = run.talk!.body.split(':') as [string, string, string], all = offers(c, run, env, npc);
  return all.length <= 3 ? all : [...all.slice(Number(page) * 2, Number(page) * 2 + 2), null];
}
/** Put it away again. */
export function hideBag(c: StoryContent, run: StoryRun, env: StoryEnv): void { if (askedShow(run)) close(c, run, env); }
function show(c: StoryContent, run: StoryRun, env: StoryEnv, i: number): boolean {
  const npc = askedShow(run)!, list = showChoices(c, run, env), id = list[i];
  if (id === undefined) return false;
  if (id === null) { const n = Number(run.talk!.body.split(':')[2]) + 1; run.talk = { ...run.talk!, body: `show:${npc}:${n * 2 >= offers(c, run, env, npc).length ? 0 : n}` }; return true; }
  const x = showScene(c, run, env, npc, id)!;
  run.state.life!.shown.push(`${npc}:${id}`);
  run.showing = id;
  openScene(c, run, env, x.id);
  return true;
}
/** What they say the moment a piece of the day's mail is theirs (once it has been handed over). */
export const mailScene = (c: StoryContent, run: StoryRun, env: StoryEnv, npc: string): Scene | undefined =>
  (scenesOf(c).at.get('mail') ?? []).find((x) => x.npc === npc && run.state.life?.posted.includes(x.item!) && sceneOpen(c, run, x, env));
/** Everybody at the table: the guest, and whoever else speaks there. */
export const atTable = (c: StoryContent, run: StoryRun): string[] => {
  const x = run.talk && sceneById(c, run.talk.body.replace(/^scene:/, ''));
  return x?.at === 'supper' ? [...new Set([...x.body.flatMap((n) => n.steps.flatMap((q) => ('text' in q && 'who' in q ? [q.who] : []))), x.npc])].filter((id) => id && id !== 'you') : [];
};
export const supperScene = (c: StoryContent, run: StoryRun, env: StoryEnv): Scene | undefined =>
  (run.supped ? undefined : (scenesOf(c).at.get('supper') ?? []).find((x) => x.npc === run.state.life?.guest && sceneOpen(c, run, x, env)));
/** The guest sits down. False: nobody is coming, or nothing is cooked. */
export function sitDown(c: StoryContent, run: StoryRun, env: StoryEnv): boolean {
  const x = run.state.life?.dish ? supperScene(c, run, env) : undefined;
  if (!x) return false;
  openScene(c, run, env, x.id);
  run.supped = true;
  if (c.life?.living && run.state.life?.living) feasted(c.life, run.state.life, x.npc);
  return true;
}

/** What can be done with a letter, in the order the reply buttons show it. An opened one can't be opened again. */
export const letterChoices = (s: StoryState, id: string): LetterChoice[] => ['deliver', 'return', ...(s.letters[id]?.opened || s.letters[id]?.peeked ? [] : ['open'] as const), 'hold'];

/** More steps than this without a word said is a loop in the text. */
const LOOP = 500;

/** `{item}`, wherever it stands, is the thing being shown: with a capital where a sentence begins. */
export const withItem = (c: StoryContent, run: StoryRun, text: string): string => {
  if (!text.includes('{item}')) return text;
  const name = ((run.showing && c.life && thingOf(c.life, run.showing)?.name) || 'this').toLowerCase();
  return text.replace(/\{item\}/g, (_, at: number) => (/(^|[.!?…]\s+)$/.test(text.slice(0, at)) ? name[0]!.toUpperCase() + name.slice(1) : name));
};
/** Is there something in the bag that this person, and not just anybody, would like to see? */
export const curious = (c: StoryContent, run: StoryRun, env: StoryEnv, npc: string): boolean =>
  offers(c, run, env, npc).some((id) => id !== INVITE && !thingOf(c.life!, id)?.aside && showScene(c, run, env, npc, id)!.item === id);

/** What there is to do in town: the things to try that have come up, and which of them are done. */
export function triesNow(c: StoryContent, s: StoryState): (Try & { did: boolean })[] {
  const p = c.life, l = s.life;
  if (!p?.tries || !l) return [];
  const been = (at: Scene['at'], item?: string) => (scenesOf(c).at.get(at) ?? []).some((x) => x.id in s.seen && (!item || x.item === item));
  const kind = (id: string) => thingOf(p, id);
  const is = (what: string): boolean => {
    if (what.startsWith('fact:')) return what.slice(5) in s.facts;
    if (what.startsWith('dish:')) return l.dishes.includes(what.slice(5));
    if (what.startsWith('build:')) return [...l.built, ...l.laid].some((id) => id.startsWith(what.slice(6)));
    if (what.startsWith('had:')) return l.had.includes(what.slice(4));
    if (what.startsWith('big:')) return what.slice(4) in s.choices;
    switch (what) {
      case 'wrote': return Boolean(l.post) || l.answers.length > 0;
      case 'plant': return l.garden.some(Boolean) || (p.garden?.plants ?? []).some((x) => Object.keys(x.gives).some((id) => l.had.includes(id) && kind(id)?.kind !== 'seed'));
      case 'night': return l.nights > 0;
      case 'worked': return Object.keys(l.worked).length > 0;
      case 'cast': return l.casts > 0;
      case 'lost': return Object.keys(l.bag).some((id) => ['lost', 'gift'].includes(kind(id)?.kind ?? '') && !kind(id)!.aside);
      case 'show': return l.shown.some((x) => { const t = kind(x.split(':')[1]!); return Boolean(t && !t.aside); });
      case 'make': return l.had.some((id) => Boolean(kind(id)?.from));
      case 'place': return l.had.some((id) => Boolean(kind(id)?.place));
      case 'put': return Object.keys(l.room).length > 0;
      case 'supper': return been('supper');
      case 'invite': return Boolean(l.guest) || been('supper') || been('show', INVITE);
      case 'friend': return Boolean(s.animal);
      default: throw new Error(`town life: no such thing to try: ${what}`);
    }
  };
  return p.tries.filter((t) => !t.days || t.days.includes(s.day)).map((t) => ({ ...t, did: is(t.done) })).filter((t) => t.did || !t.after || is(t.after));
}

/** Take steps up to the next line, then look past it: is a reply wanted, or is that the end? */
function pump(c: StoryContent, run: StoryRun, env: StoryEnv): void {
  const t = run.talk!, body = bodyOf(c, t.body), from = speakerOf(c, t.body);
  let said = false;
  for (let guard = 0; guard < LOOP; guard++) {
    const node = body[t.node];
    if (!node) return finish(c, run, env, said);
    const step = node.steps[t.step];
    if (step) {
      if (step.if && !holds(step.if, run.state, env)) { t.step++; continue; }
      if ('do' in step) { apply(c, run, step.do, from); t.step++; continue; }
      if ('go' in step) { t.node = step.go; t.step = 0; continue; }
      if (said) return; // there is more to say after this line
      if ('cue' in step) {
        t.step++;
        const q = step.cue;
        if (q.c === 'feel') { t.moods = { ...t.moods, [q.who]: q.mood }; continue; }
        if (q.c === 'show') { t.show = q.what; continue; }
        if (q.c === 'film') run.film = true;
        if (q.c === 'wait' || q.c === 'title') { t.line = { who: '', text: q.c === 'title' ? q.text : '', beat: q.c === 'title' ? { title: true } : { ...(q.s ? { s: q.s } : {}), ...(q.who ? { who: q.who } : {}) } }; said = true; }
        else run.cues.push(q);
        if (q.c === 'live') delete run.film;
        continue;
      }
      t.line = { who: step.who, text: withItem(c, run, step.text), ...(step.hides ? { hides: true } : {}) };
      if (step.mood) t.moods = { ...t.moods, [step.who]: step.mood };
      if (step.hides && rankOf(run.state, 'fool')) gain(run, XP.seenThrough, 'Seeing through people');
      t.step++;
      said = true;
      continue;
    }
    if (node.ask) {
      t.replies = node.ask.flatMap((r, i) => (holds(r.if, run.state, env) ? [i] : [])).slice(0, 3);
      if (t.replies.length) return;
      delete t.replies;
      return finish(c, run, env, said); // the checker calls this a dead end; the game just goes on
    }
    t.node = node.next;
    t.step = 0;
  }
  throw new Error(`story: ${t.body} goes round in circles`);
}
function finish(c: StoryContent, run: StoryRun, env: StoryEnv, said: boolean): void {
  if (said) { run.talk!.last = true; return; }
  close(c, run, env);
}
/** Is the first thing in this scene, before anybody speaks, the start of a film? */
function opensWithFilm(c: StoryContent, id: string): boolean {
  for (const q of sceneById(c, id)?.body[0]?.steps ?? []) {
    if ('cue' in q) { if (q.cue.c === 'film') return true; } else if (!('do' in q)) return false;
  }
  return false;
}
function close(c: StoryContent, run: StoryRun, env: StoryEnv): void {
  const lesson = run.talk?.body.startsWith('scene:') ? sceneById(c, run.talk.body.slice(6)) : undefined;
  if (lesson?.at === 'quest' && c.life?.living && run.state.life?.living) { const got = questStep(c.life, run.state.life, lesson.item!.split(':')[0]!, run.state.n); if (got) (run.errands ??= []).push(got); }
  if (lesson?.at === 'lesson' && c.life?.living && run.state.life?.living) taught(c, run, lesson.item!.split(':')[0]!);
  run.talk = null;
  delete run.showing;
  // A film that leads straight into the next one stays on the stage: the same light, and everybody as they stood.
  run.cues.push({ c: run.film && run.next && opensWithFilm(c, run.next) ? 'cut' : 'live' });
  delete run.film;
  if (run.next) { const id = run.next; delete run.next; openScene(c, run, env, id); return; }
  const next = run.queue.shift();
  if (next !== undefined && run.state.letters[next]?.at === 'bag') askLetter(run, next);
}

/** What a lesson leaves you with. The right answer is worth a little practice towards the next one. */
function taught(c: StoryContent, run: StoryRun, id: string): void {
  const s = run.state, l = s.life!;
  // (Chosen in the last lines, before the level itself is there.)
  const q = levelUp(c.life!, l, id);
  if (!q) return;
  s.points += q.points;
  if (run.right) practise(c.life!, l, id, PRACTICE.answer);
  (run.learned ??= []).push({ ...q, right: Boolean(run.right) });
  delete run.right;
}
/** The lesson somebody has for you now, if any: the only thing worth a mark over their head. */
export const lessonWith = (c: StoryContent, run: StoryRun, npc: string): Scene | undefined => {
  const l = run.state.life, k = c.life?.living && l?.living && !run.night ? readyWith(c.life, l, npc, run.state.n) : undefined;
  return k && (scenesOf(c).at.get('lesson') ?? []).find((x) => x.item === `${k.id}:${(l!.living!.skills[k.id]?.level ?? 0) + 1}`);
};

/** The next step of an errand with them, if you have what it takes. No mark for that: it is on the list of things to do. */
export const errandWith = (c: StoryContent, run: StoryRun, npc: string): Scene | undefined => {
  const l = run.state.life, q = c.life?.living && l?.living && !run.night ? questWith(c.life, l, npc, run.state.n) : undefined;
  return q && (scenesOf(c).at.get('quest') ?? []).find((x) => x.item === `${q.quest.id}:${q.at}`);
};

/** On to the next line (never past a question). */
export function advance(c: StoryContent, run: StoryRun, env: StoryEnv): void {
  const t = run.talk;
  if (!t || t.replies || askedLetter(run) || askedShow(run)) return;
  if (t.last) { close(c, run, env); return; }
  delete t.you;
  pump(c, run, env);
}

/** Give the `i`th reply on offer, or choose the `i`th thing to do with a letter. */
export function choose(c: StoryContent, run: StoryRun, env: StoryEnv, i: number): boolean {
  const t = run.talk;
  if (!t) return false;
  if (askedShow(run)) return show(c, run, env, i);
  const id = askedLetter(run);
  if (id) {
    const what = letterChoices(run.state, id)[i];
    if (!what) return false;
    decide(c, run, env, id, what);
    return true;
  }
  const at = t.replies?.[i];
  if (at === undefined) return false;
  const r = bodyOf(c, t.body)[t.node]!.ask![at]!;
  delete t.replies;
  t.you = withItem(c, run, r.text); t.node = r.to; t.step = 0; t.line = null;
  pump(c, run, env);
  return true;
}

function decide(c: StoryContent, run: StoryRun, env: StoryEnv, id: string, what: LetterChoice): void {
  const l = letterById(c, id)!, st = run.state.letters[id]!;
  const again = what === 'hold' && st.held;
  if (what === 'deliver') st.at = 'delivered';
  else if (what === 'return') st.at = 'returned';
  else if (what === 'open') { if (rankOf(run.state, 'eyes') > 1) st.peeked = true; else st.opened = true; run.queue.unshift(id); } // read, and still to be decided
  else st.held = true;
  if (l.big && what !== 'open') run.state.choices[`letter:${id}`] = what;
  // Putting it off a second time needs no words.
  if (l.on[what]?.length && !again) begin(c, run, env, `letter:${id}:${what}`);
  else close(c, run, env);
}

/** Is there somebody here today to give it to? */
export const letterFor = (c: StoryContent, l: StoryLetter, s: StoryState): boolean => letterReady(l, s) && hereOn(c, dayOf(c, s)).includes(l.to);
/** Does the courier know who a letter is for? (No weather or time in it: it is asked everywhere.) */
export const letterReady = (l: StoryLetter, s: StoryState): boolean => holds(l.ready, s, CALM);
/** The letter in the bag that this person is waiting for. `again`: also one already put off today. */
export const letterDue = (c: StoryContent, run: StoryRun, npcId: string, again: boolean): string | undefined =>
  c.letters.find((l) => l.to === npcId && letterReady(l, run.state) && run.state.letters[l.id]?.at === 'bag' && (again || !run.asked.includes(l.id)))?.id;

// ---- A day, start to end -------------------------------------------------------------------------------

/** Everyone the story may need in town. */
export const castOf = (c: StoryContent): string[] => [...new Set([...c.scenes.map((x) => x.npc), ...c.letters.flatMap((l) => [l.from, l.to]), ...c.days.flatMap((d) => Object.keys(d.places ?? {}))])].filter(Boolean);
/** What to do now: the day's goal, or the last of its later ones that holds. */
export const goalNow = (c: StoryContent, s: StoryState, env: StoryEnv = CALM): string | undefined => {
  const d = dayOf(c, s);
  return d.goals?.filter((g) => holds(g.if, s, env)).pop()?.text ?? d.goal;
};
/** The story's question, while it is open, and how many days are left. */
export const questionNow = (c: StoryContent, s: StoryState, env: StoryEnv = CALM): { text: string; left: number; when: string; count?: string } | undefined => {
  const day = c.days.findIndex((d) => d.id === s.day) + 1, q = c.questions?.filter((x) => holds(x.if, s, env) && x.by >= day).pop();
  const n = q?.count && holds(q.count.if, s, env) ? q.count : undefined;
  return q && { text: q.text, left: q.by - day, when: q.when, ...(n ? { count: `${n.parts.reduce((k, x) => k + (holds(x.if, s, env) ? x.n : 0), 0)} of ${n.of} ${n.word}` } : {}) };
};
export interface TrailStep { ask: string; told?: string; missed?: boolean }
const knows = (x: Question['trail'][number], s: StoryState): boolean => Boolean(x.told) && holds(x.if, s, CALM);
/** Which question the courier is on: the last one that was asked, or that something is known about already. */
const questionOn = (c: StoryContent, s: StoryState): number => (c.questions ?? []).reduce((n, q, i) => (holds(q.if, s, CALM) || q.trail.some((x) => knows(x, s)) ? i : n), -1);
/** What was found out for the questions before this one. */
export const trailBefore = (c: StoryContent, s: StoryState): { text: string; steps: TrailStep[] }[] =>
  (c.questions ?? []).slice(0, Math.max(0, questionOn(c, s))).map((q) => ({ text: q.text, steps: q.trail.map((x) => ({ ask: x.ask, ...(knows(x, s) ? { told: x.told } : { missed: true }) })) }));
const trailOf = (c: StoryContent) => (c.questions ?? []).flatMap((q) => q.trail);
/** The way to the answer as far as it is known, and the one question that is open now. */
export function trailNow(c: StoryContent, s: StoryState): TrailStep[] {
  const q = c.questions?.[questionOn(c, s)];
  if (!q) return [];
  const all = q.trail.map((x) => ({ ask: x.ask, told: knows(x, s) ? x.told : undefined }));
  const last = all.reduce((n, x, i) => (x.told ? i : n), -1);
  return all.slice(0, last + 2).map((x, i) => ({ ask: x.ask, ...(x.told ? { told: x.told } : i < last ? { missed: true } : {}) }));
}
/** What the courier did that mattered, and what has come of it by now. */
export const deedsNow = (c: StoryContent, s: StoryState, env: StoryEnv = CALM): { text: string; so: string[] }[] =>
  (c.deeds ?? []).filter((d) => holds(d.if, s, env)).map((d) => ({ text: d.text, so: d.so.filter((x) => holds(x.if, s, env)).map((x) => x.text) }));
const atomsOf = (q: Cond | undefined): Cond[] => (!q ? [] : q.k === 'all' || q.k === 'any' ? q.of.flatMap(atomsOf) : q.k === 'not' ? atomsOf(q.c) : [q]);
const setsFact = (b: Body, ids: Set<string>): boolean => b.some((n) => n.steps.some((x) => 'do' in x && x.do.k === 'fact' && ids.has(x.do.id)));
const deedFacts = (c: StoryContent): Set<string> => new Set((c.deeds ?? []).flatMap((d) => atomsOf(d.if)).flatMap((q) => (q.k === 'fact' ? [q.id] : [])));
/** Will what is chosen here be remembered as a deed? Said over the choice as a whole, never which reply does it. */
export function weighs(c: StoryContent, run: StoryRun): boolean {
  const t = run.talk, id = t && askedLetter(run);
  if (!t) return false;
  if (id) return (c.deeds ?? []).some((d) => atomsOf(d.if).some((q) => q.k === 'letter' && q.id === id)) || Object.values(letterById(c, id)!.on).some((b) => setsFact(b, deedFacts(c)));
  const body = bodyOf(c, t.body), ask = body[t.node]?.ask;
  return Boolean(ask && t.replies?.some((i) => ask[i]!.big || setsFact([body[ask[i]!.to]!], deedFacts(c))));
}
/** What the courier wrote down that is neither on the trail nor a deed. */
export const notesOf = (c: StoryContent, s: StoryState): string[] => {
  const told = new Set([...deedFacts(c), ...trailOf(c).flatMap((x) => atomsOf(x.if)).flatMap((q) => (q.k === 'fact' ? [q.id] : []))]);
  return Object.keys(s.facts).filter((id) => c.facts[id] && !told.has(id));
};
/** Does a scene take the day or the question further (so not only small talk)? */
export function matters(c: StoryContent, s: StoryState, x: Scene): boolean {
  const day = dayOf(c, s), want = new Set<string>();
  const need = (q: Cond | undefined): void => { for (const a of atomsOf(q)) if (a.k === 'fact' || a.k === 'seen' || a.k === 'letter') want.add(`${a.k}:${a.id}`); };
  need(day.until);
  day.goals?.forEach((g) => need(g.if));
  trailOf(c).forEach((t) => { if (!knows(t, s)) need(t.if); });
  // A scene that leads on to another one matters for what comes there.
  const chain = [x];
  for (const y of chain) for (const n of y.body) for (const q of n.steps) if ('do' in q && q.do.k === 'then') { const id = q.do.id, z = c.scenes.find((k) => k.id === id); if (z && !chain.includes(z)) chain.push(z); }
  return chain.some((y) => want.has(`seen:${y.id}`) || y.body.some((n) => n.ask?.some((r) => r.big)
    || n.steps.some((q) => 'do' in q && ((q.do.k === 'fact' && !(q.do.id in s.facts)) || (q.do.k === 'letter' && !(q.do.id in s.letters))) && want.has(`${q.do.k}:${q.do.id}`))));
}
/** An ending as it reads for this courier. */
export const endingText = (e: Ending, s: StoryState): string[] => e.text.flatMap((x) => (typeof x === 'string' ? [x] : holds(x.if, s, CALM) ? [x.text] : []));

/** What is on its postcard. */
export const endingCard = (e: Ending, s: StoryState): string[] => (e.card ?? []).filter((x) => holds(x.if, s, CALM)).map((x) => x.show);

/** Who a letter seems to be for while nobody knows (`ready`), or while they are not here: never in town. */
export const NOBODY = 'story_nobody';
const personNeeds = (id: string) => `story:${id}`;
/**
 * The story's own people and places join the town's, before the town is built. They are in no list a round or free play
 * looks at: each needs a "restored place" that only a story day which places them has.
 */
export function openBook(c: StoryContent): void {
  Object.assign(haunts, c.stands ?? {});
  const nobody: StoryPerson = { id: NOBODY, name: 'Somebody', title: 'who, nobody knows', look: getNpcDef('hilda_sorter').look };
  for (const p of [...(c.people ?? []), nobody]) {
    if (npcDefs.some((n) => n.id === p.id)) continue;
    const first = c.days.map((d) => d.places?.[p.id]).find(Boolean), at = first ? haunts[first] : undefined;
    npcDefs.push({ district: '', homeSpawn: '', likes: [], lines: [], stories: [], ...p, requires: personNeeds(p.id) });
    baseLevel.npcs.push({ id: p.id, pos: at ? [...at.pos] : [0, -60, 0], yaw: at?.yaw ?? 0 });
  }
}
/** Who of the story is about on a day: on a day away only who is placed there, else everyone but its own people, who need a place too. */
export const hereOn = (c: StoryContent, day: StoryDay): string[] =>
  castOf(c).filter((id) => !day.absent?.includes(id) && (day.away || c.people?.some((p) => p.id === id) ? id in (day.places ?? {}) : true));

/** Something is still waiting today: someone with a scene, a spot, or a letter not yet asked about. */
export const thingsLeft = (c: StoryContent, run: StoryRun, env: StoryEnv): boolean =>
  Boolean(sceneAt(c, run, env, 'spot')) || hereOn(c, dayOf(c, run.state)).some((id) => sceneWith(c, run, env, id) || letterDue(c, run, id, false));

/** May the courier call it a day? */
export function canCallIt(c: StoryContent, run: StoryRun, env: StoryEnv, taskOpen = false): boolean {
  const day = dayOf(c, run.state);
  if (run.talk || run.timer || run.dayOver || !run.dawned || SHAPES[day.shape].bed) return false;
  if (day.until && holds(day.until, run.state, env)) return true;
  return !taskOpen && !thingsLeft(c, run, env);
}

/** The day is over: play what is left for the evening. True when there is nothing more and the day can close. */
export function closing(c: StoryContent, run: StoryRun, env: StoryEnv): boolean {
  if (run.talk) return false;
  const x = sceneAt(c, run, env, 'dusk');
  if (!x) return true;
  openScene(c, run, env, x.id);
  return !run.talk && closing(c, run, env);
}

/** The next day that can come: not of the same kind as this one. */
function dayAfter(c: StoryContent, s: StoryState): StoryDay | undefined {
  if (c.life?.living) return c.days[0];
  const at = c.days.findIndex((d) => d.id === s.day);
  return c.days.slice(at + 1).find((d) => (d.shape !== c.days[at]!.shape || SHAPES[d.shape].bed) && holds(d.if, s, CALM));
}
/** The written mail for a day: what was left over first. */
export const mailOf = (c: StoryContent, s: StoryState): { id: string; def: string; to: string; late: boolean }[] => {
  const p = c.life?.living ? c.life : undefined;
  const all = p ? (s.life?.late ?? []).flatMap((id) => parcelBy(p, s.seed, id) ?? []) : c.days.flatMap((d) => d.mail ?? []);
  return [...(s.life?.late ?? []).flatMap((id) => all.filter((m) => m.id === id).map((m) => ({ ...m, late: true }))), ...(dayOf(c, s).mail ?? []).map((m) => ({ ...m, late: false }))]
    .filter((m) => !s.life?.posted.includes(m.id));
};
/** A parcel goes back to where it came from after so many days. */
const KEPT = 3;
/** The day after this one, or the ending: what is saved overnight. No two days in a row are of one kind. */
export function nextMorning(c: StoryContent, run: StoryRun): StoryState {
  const s = structuredCloneOf(run.state);
  s.xp += XP.day;
  if (s.life && c.life?.living) {
    const l = s.life, wet = restLiving(c.life, l, s.seed, s.n);
    nightLife(l, mailOf(c, run.state).map((m) => m.id).filter((id) => { const n = Number(/^[df](\d+)_/.exec(id)?.[1]); return s.n - n < KEPT; }), c.life, s.n + 1, dayOf(c, s).rain);
    if (wet) l.garden = l.garden.map((q) => q && { ...q, wet: true });
    l.posted = [];
    delete s.animal;
    s.n += 1;
    return s;
  }
  if (s.life) { nightLife(s.life, mailOf(c, s).map((m) => m.id), c.life, s.n + 1, dayOf(c, s).rain); delete s.animal; }
  const next = run.storyOver ? undefined : dayAfter(c, s);
  s.past.push(s.day);
  if (next) { s.day = next.id; s.n += 1; } else s.ended = (c.endings.find((e) => holds(e.if, s, CALM)) ?? c.endings[c.endings.length - 1]!).id;
  return s;
}

/** Town life: what is new to do today; and the day begins with it (nothing happens when it has). */
export const openings = (c: StoryContent, s: StoryState): Opening[] => (c.life && !c.life.living && s.life ? newToday(c.life, s.life, s.day, c.days.map((d) => d.id)) : []);
export const beginDay = (c: StoryContent, s: StoryState): StoryState => { if (c.life && s.life) { openUp(c.life, s.life, s.day, c.days.map((d) => d.id)); if (c.life.living) wake(c.life, s.life, s.seed, s.n); } return s; };
/** Whom you could write to: people you have met, on any day but the last (nobody would bring the answer). */
export const penFriends = (c: StoryContent, s: StoryState): string[] =>
  (s.day === c.days[c.days.length - 1]!.id ? [] : Object.keys(c.life?.post?.people ?? {}).filter((id) => c.scenes.some((x) => x.npc === id && x.id in s.seen)));

/** Does the day have a climb, storm or hand-over of the game's own? `task: none`: its way up is made of the day's blocks. */
export const hasTask = (d: StoryDay): boolean => Boolean(SHAPES[d.shape].task) && d.task !== 'none';

/** Where the day's written mail waits: at Halla's counter. */
const POST_OFFICE: [number, number, number] = [12.5, 0, -10.6];

/** What the courier of a story can do: their skills, or (as yourself, in a town) what the story says. */
export const kitOf = (c: StoryContent, s: StoryState): ReturnType<typeof skillKit> => (c.life?.living && s.life?.living ? { stamps: [], skills: [], talents: [...livingKit(c.life, s.life, skyOf(s.seed, s.n)), ...skillKit(treeOf(c), s).talents] }
  : c.life ? { stamps: [], skills: [], talents: c.life.kit } : skillKit(skillTree(c.courier), s));

/** The town for a story day: an ordinary planned day, with the clock, the mail and the townsfolk the kind of day asks for. */
export function planStoryDay(c: StoryContent, s: StoryState): DayPlan {
  const day = dayOf(c, s), shape = SHAPES[day.shape];
  const task = hasTask(day) ? day.task ?? taskDefs.find((t) => t.kind === shape.task && t.challenge)!.id : undefined;
  const here = hereOn(c, day);
  const needs = here.map((id) => getNpcDef(id)).flatMap((n) => [...(n.requires ? [n.requires] : []), ...(n.visitor ? [`visitor:${n.id}`] : [])]);
  const route = day.away && baseLevel.districts.find((d) => d.id === day.away!.district)?.requires;
  const plan = planDay({
    seed: hashSeed(s.seed, 0x5709, s.n), players: 1, dayNumber: Math.min(5, s.n), weather: day.weather ?? 'clear', event: 'none', teamRank: MAX_RANK,
    restored: [...new Set([...(c.town ?? []), ...needs, ...(route ? [route] : [])])], pets: s.animal ? [{ owner: 0, kind: s.animal as PetKind }] : [], ...(task ? { task } : {}),
  });
  const keeper = taskDefs.find((t) => t.id === task)?.keeper;
  const schedule = day.away ? {} : { ...plan.schedule };
  for (const id of here) if (id !== keeper) schedule[id] = [{ at: 0, haunt: day.places?.[id] ?? 'home', doing: day.places?.[id] ? 'taking a moment' : routineDefs[id]?.find((r) => r.haunt === 'home')?.doing ?? 'at work' }];
  const life = shape.bed && s.life ? c.life : undefined;
  if (life) {
    // An ordinary day for everybody, but for those the story sends somewhere.
    for (const id of here) if (!day.places?.[id]) schedule[id] = plan.schedule?.[id] ?? schedule[id]!;
    for (const [id, stops] of Object.entries(day.routes ?? {})) schedule[id] = stops.map((q) => ({ at: q.at, haunt: q.haunt, doing: q.doing ?? routineDefs[id]?.find((r) => r.haunt === q.haunt)?.doing ?? 'taking a moment' }));
  }
  // What you treat the town to today: tables or a band on the square, who comes to it, and what is in the sky at dusk.
  const treat = life?.living && s.life?.living ? treatOn(life, s.life) : undefined;
  for (const { npc, haunt } of treat?.folk ?? []) if (schedule[npc]) schedule[npc] = [...schedule[npc]!.filter((q) => q.at < TREAT[0]), { at: TREAT[0], haunt, doing: 'having a wonderful time' }, { at: TREAT[1], haunt: 'home', doing: 'humming' }];
  const blocks: StoryBlock[] = [...(treat?.blocks ?? []), ...(c.scenery ?? []), ...(day.blocks ?? [])].filter((b) => holds((b as { if?: Cond }).if, s, CALM)).map((b) => { const { if: _, ...rest } = b as StoryBlock & { if?: Cond }; return rest; });
  const at = day.start !== undefined ? c.stands?.[day.start] : undefined, district = at ? districtAt(at.pos[0], at.pos[2]) : day.start;
  return {
    ...plan, drafts: false, schedule, story: { clock: shape.clock, ...(day.away ? { place: day.away.name } : {}), ...(blocks.length ? { blocks } : {}), ...(day.rain ? { rain: true } : {}), ...(treat?.fest ? { fest: treat.fest } : {}), ...(life?.living ? { bus: stopsOpen(life, s.life).filter((q) => !q.walk).map((q) => q.id) } : {}) },
    ...(shape.mail ? {} : { parcels: plan.parcels.filter((p) => p.task), stream: [], mailTarget: 0 }),
    ...(life ? {
      parcels: mailOf(c, s).map((m) => ({ defId: m.def, recipientId: m.to, spawn: POST_OFFICE, senderId: 'halla_post', post: m.id })), giftGivers: [],
      open: life.living ? openNow(life, s.life) : ['harbour', 'oldtown'], shortcuts: life.builds.filter((b) => b.shortcut && s.life!.built.includes(b.id)).map((b) => b.shortcut!).concat(life.living && s.life!.living ? pathsOf(life, s.life!) : []), finds: dayFinds(life, hashSeed(s.seed, 0xf1d5, s.n), baseLevel.spots, life.living ? (eventOf(life, s.seed, s.n)?.finds ?? 0) + bonus(life, s.life!, 'finds') : 0),
    } : {}),
    ...(day.away ? { open: [day.away.district] } : {}),
    ...(district ? { start: { district, pos: at ? [at.pos[0], at.pos[1] + 1, at.pos[2]] : districtStart(district, baseLevel.busStops) } } : {}),
  };
}
/** From when to when people stand about on the square on a day like that. */
const TREAT = [0.35, 0.86] as const;
export const storyDayLength = (c: StoryContent, s: StoryState): number => (SHAPES[dayOf(c, s).shape].bed ? STORY_DAY.town : SHAPES[dayOf(c, s).shape].clock ? STORY_DAY.clock : STORY_DAY.calm);
