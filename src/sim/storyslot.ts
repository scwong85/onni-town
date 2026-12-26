/**
 * Story mode: what is saved. One slot per story, apart from everything a round or free play keeps (no Stamps, coins or
 * Ascension in here). This small file is all of story mode that the main game loads: the rest (`story.ts`, the text and
 * the screens) is fetched when a story is opened.
 */
export type LetterPlace = 'bag' | 'delivered' | 'returned';
export interface LetterState {
  at: LetterPlace;
  /** Put off at least once. */
  held?: boolean;
  /** The seal is broken. */
  opened?: boolean;
  /** Read against the light: the seal is whole. */
  peeked?: boolean;
}

/** What a story of town life (sim/town.ts) remembers besides: v31. */
export interface Life {
  /** Finds, lost things, gifts and what the cook needs: item id to how many. */
  bag: Record<string, number>;
  /** Everything ever fished up or found once (a lost thing is not lost twice). */
  had: string[];
  /** Standing in town; and paid for today, ready in the morning. */
  built: string[]; laid: string[];
  /** The written mail handed over, and what is still waiting from an earlier day. */
  posted: string[]; late: string[];
  /** The room: place to thing. */
  room: Record<string, string>;
  dishes: string[];
  /** Who comes to supper tonight, and what is on the stove. */
  guest?: string; dish?: string;
  /** Who has been shown what (`npc:item`). */
  shown: string[];
  /** Casts that came to something, for what bites next. */
  casts: number;
  /** v32. What there is to do that has opened (sim/town.ts, `Opening`); the pots by the door; the letter written today, and the answers that came. */
  opened: string[];
  garden: (Pot | null)[];
  post?: OwnLetter; answers: Answer[];
  /** Nights out, and how well each kind of work went at best. */
  nights: number; worked: Record<string, number>;
  /** v33. Town life without an end (sim/living.ts), in the story that is one. */
  living?: Living;
}
export interface SkillState { level: number; /** Towards the next level; it goes on counting past what that needs. */ practice: number; /** The way chosen at level 5. */ way?: string }
/** Somebody's request: gone on the morning of day `until`. */
export interface Ask { id: string; until: number }
export interface Living {
  coins: number;
  skills: Record<string, SkillState>;
  /** How fond of you people are, in points (100 are a heart). They never fall. */
  hearts: Record<string, number>;
  /** The collection book: what was caught, grown, made and learned, and how often; the biggest of each fish; the full pages paid for. */
  book: Record<string, number>; best: Record<string, number>; pages: string[];
  tools: string[];
  /** Packed for the night boat. */
  crate: Record<string, number>;
  asks: Ask[]; /** The day each request was last up. */ asked: Record<string, number>;
  /** Small talk heard, so that it is new for a while. */
  heard: string[];
  /** Counted by the week and by the day: gifts, suppers, casts, trays, wages. */
  week: Record<string, number>;
  today: { talked: string[]; lessons: string[]; did: Record<string, number>; earned: Record<string, number>; /** Drunk today. */ cup?: string; /** Used up today, or bought at a counter: good until tonight. */ used?: string[] };
  /** What has been put towards the town's projects: `<project>:<thing>`, or `<project>:coins`. */
  gave: Record<string, number>;
  /** v35. Work done on your home, what is ordered for tomorrow (work or furniture), the colour of the walls, and the treats for the town: the day each was last on (or will be tomorrow). */
  works: string[]; ordered: string[]; paint?: string; treats: Record<string, number>;
  /** v36. Errands for people: the day of the last step × 100, and how many steps are done. */
  quests: Record<string, number>;
  /** The day that was woken up to, and what the last one brought in. */
  day?: number; last?: { earned: Record<string, number>; sold: Record<string, number>; /** What was in the parcel you ordered for yourself. */ sent?: Record<string, number>; /** What was ordered, and is here now. */ came?: string[] };
}
export interface Pot { plant: string; /** Nights it has grown. */ grown: number; wet: boolean }
export interface OwnLetter { to: string; about: string; paper: string; /** Something in the envelope. */ with?: string }
/** `n`: the day it came. */
export interface Answer { from: string; about: string; paper: string; with?: string; n: number }
export const newLife = (): Life => ({ bag: {}, had: [], built: [], laid: [], posted: [], late: [], room: {}, dishes: [], shown: [], casts: 0, opened: [], garden: [], answers: [], nights: 0, worked: {} });

/** A story as it stands at a dawn: plain data, saved as it is. */
export interface StoryState {
  story: string;
  seed: number;
  /** Days played, counting today: 1 on the first. */
  n: number;
  /** Today (a day id), and the days before it in order. */
  day: string;
  past: string[];
  /** What the courier knows: who told them (a townsperson's id, or '') and on which day. */
  facts: Record<string, { from: string; n: number }>;
  /** How far people trust you, and where each side stands: -3 to 3, shown in words only. */
  trust: Record<string, number>;
  sides: Record<string, number>;
  clocks: Record<string, number>;
  letters: Record<string, LetterState>;
  /** Scenes seen, and the last day each was. */
  seen: Record<string, number>;
  /** The big choices made: choice id to option. */
  choices: Record<string, string>;
  /** How each day's climb, storm or hand-over went. */
  tasks: Record<string, 'passed' | 'failed'>;
  /** Experience (a level is worth a skill point: `storyskills.ts`), and points the story itself gave. */
  xp: number;
  points: number;
  /** Skills someone has taught, and the ranks learned. */
  taught: string[];
  skills: Record<string, number>;
  /** The animal that comes along, if any. */
  animal?: string;
  /** The ending reached, once there is one. */
  ended?: string;
  /** Town life, in a story that has it. */
  life?: Life;
}

const MAX_ENTRIES = 2000;
type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const whole = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const strings = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((s): s is string => typeof s === 'string'))].slice(0, MAX_ENTRIES) : []);
/** The entries of a stored record that read right. */
function only<T>(x: unknown, read: (v: unknown) => T | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  if (isObj(x)) for (const [k, v] of Object.entries(x).slice(0, MAX_ENTRIES)) { const y = read(v); if (y !== undefined) out[k] = y; }
  return out;
}
const mark = (v: unknown) => (whole(v) ? Math.max(-3, Math.min(3, v)) : undefined);

function readLiving(x: Raw): Living {
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(9_999_999, Math.floor(v)) : undefined), text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  const today = isObj(x.today) ? x.today : {}, last = isObj(x.last) ? x.last : undefined, cup = text(today.cup), day = count(x.day);
  return {
    coins: count(x.coins) ?? 0,
    skills: only(x.skills, (v) => (isObj(v) ? { level: Math.min(9, count(v.level) ?? 0), practice: count(v.practice) ?? 0, ...(text(v.way) ? { way: v.way as string } : {}) } : undefined)),
    hearts: only(x.hearts, count), book: only(x.book, count), best: only(x.best, count), pages: strings(x.pages), tools: strings(x.tools), crate: only(x.crate, count),
    asks: Array.isArray(x.asks) ? x.asks.slice(0, 20).flatMap((a) => (isObj(a) && text(a.id) && whole(a.until) ? [{ id: a.id as string, until: a.until }] : [])) : [], asked: only(x.asked, count),
    heard: strings(x.heard), week: only(x.week, count),
    today: { talked: strings(today.talked), lessons: strings(today.lessons), did: only(today.did, count), earned: only(today.earned, count), ...(cup ? { cup } : {}), ...(strings(today.used).length ? { used: strings(today.used) } : {}) },
    gave: only(x.gave, count), works: strings(x.works), ordered: strings(x.ordered), ...(text(x.paint) ? { paint: x.paint as string } : {}),
    treats: only(x.treats, count), quests: only(x.quests, count),
    ...(day ? { day } : {}), ...(last ? { last: { earned: only(last.earned, count), sold: only(last.sold, count), ...(last.sent ? { sent: only(last.sent, count) } : {}), ...(strings(last.came).length ? { came: strings(last.came) } : {}) } } : {}),
  };
}

function readLife(x: Raw): Life {
  const count = (v: unknown) => (whole(v) && v > 0 ? Math.min(999, v) : undefined), text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  const guest = text(x.guest), dish = text(x.dish);
  const letter = (v: unknown): OwnLetter | undefined => (isObj(v) && text(v.to) && text(v.about) && text(v.paper) ? { to: v.to as string, about: v.about as string, paper: v.paper as string, ...(text(v.with) ? { with: v.with as string } : {}) } : undefined);
  const post = letter(x.post);
  const pot = (v: unknown): Pot | null => (isObj(v) && text(v.plant) ? { plant: v.plant as string, grown: whole(v.grown) ? Math.max(0, v.grown) : 0, wet: v.wet === true } : null);
  const answer = (v: unknown): Answer[] => { const q = isObj(v) ? letter({ ...v, to: v.from }) : undefined; return q && isObj(v) ? [{ from: q.to, about: q.about, paper: q.paper, ...(q.with ? { with: q.with } : {}), n: whole(v.n) ? v.n : 1 }] : []; };
  return {
    bag: only(x.bag, count), had: strings(x.had), built: strings(x.built), laid: strings(x.laid), posted: strings(x.posted), late: strings(x.late), room: only(x.room, text), dishes: strings(x.dishes),
    ...(guest ? { guest } : {}), ...(dish ? { dish } : {}), shown: strings(x.shown), casts: whole(x.casts) ? Math.max(0, x.casts) : 0,
    opened: strings(x.opened), garden: Array.isArray(x.garden) ? x.garden.slice(0, 12).map(pot) : [], ...(post ? { post } : {}), answers: Array.isArray(x.answers) ? x.answers.slice(0, MAX_ENTRIES).flatMap(answer) : [],
    nights: whole(x.nights) ? Math.max(0, x.nights) : 0, worked: only(x.worked, count),
    ...(isObj(x.living) ? { living: readLiving(x.living) } : {}),
  };
}

/** One slot as stored, or null when it is not a story at all. What only the story's own text can judge is left to `fitSlot`. */
export function readSlot(x: unknown): StoryState | null {
  if (!isObj(x) || typeof x.story !== 'string' || typeof x.day !== 'string' || !whole(x.n) || x.n < 1) return null;
  return {
    story: x.story, seed: whole(x.seed) ? x.seed : 1, n: x.n, day: x.day, past: Array.isArray(x.past) ? x.past.filter((s): s is string => typeof s === 'string').slice(0, MAX_ENTRIES) : [],
    facts: only(x.facts, (v) => (isObj(v) ? { from: typeof v.from === 'string' ? v.from : '', n: whole(v.n) ? v.n : 1 } : undefined)),
    trust: only(x.trust, mark), sides: only(x.sides, mark),
    clocks: only(x.clocks, (v) => (whole(v) && v > 0 ? v : undefined)),
    letters: only(x.letters, (v) => (isObj(v) && (v.at === 'bag' || v.at === 'delivered' || v.at === 'returned')
      ? { at: v.at, ...(v.held === true ? { held: true } : {}), ...(v.opened === true ? { opened: true } : {}), ...(v.peeked === true ? { peeked: true } : {}) } : undefined)),
    seen: only(x.seen, (v) => (whole(v) && v > 0 ? v : undefined)),
    choices: only(x.choices, (v) => (typeof v === 'string' ? v : undefined)),
    tasks: only(x.tasks, (v) => (v === 'passed' || v === 'failed' ? v : undefined)),
    xp: whole(x.xp) ? Math.max(0, x.xp) : 0, points: whole(x.points) ? Math.max(0, x.points) : 0, taught: strings(x.taught),
    skills: only(x.skills, (v) => (whole(v) && v > 0 ? v : undefined)),
    ...(typeof x.animal === 'string' && x.animal ? { animal: x.animal } : {}),
    ...(typeof x.ended === 'string' ? { ended: x.ended } : {}),
    ...(isObj(x.life) ? { life: readLife(x.life) } : {}),
  };
}

/** Every slot in a save that reads right; a broken one is dropped and never touches the rest of the save. */
export const readSlots = (x: unknown): Record<string, StoryState> => {
  const out: Record<string, StoryState> = {};
  if (isObj(x)) for (const [k, v] of Object.entries(x)) { const s = readSlot(v); if (s && s.story === k) out[k] = s; }
  return out;
};
