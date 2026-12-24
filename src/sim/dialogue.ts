import data from '../data/dialogue.json';
import { getNpcDef, npcDefs } from './content';
import { type Level } from './level';
import { mulberry32 } from './rng';
import { questDefs } from './quests';
import { describeStop, haunts, nextStop, npcAt, type Stop } from './routines';
import { hashSeed } from './stamps';

/**
 * Conversations with townsfolk (M11). Content lives in src/data/dialogue.json. The host picks a conversation
 * (a sim decision), every client renders its text from the same index.
 */
export type TimeOfDay = 'morning' | 'midday' | 'afternoon' | 'evening';
export interface TalkCondition {
  time?: TimeOfDay[]; weather?: string[]; event?: string[];
  /** What they are doing (exact `doing` of their stop) or that they are away from home. */
  doing?: string[]; away?: boolean;
  restored?: string;
  /** The courier's rank, at least. */
  rank?: number;
  /** The courier is carrying a parcel. */
  carrying?: boolean;
}
export interface Choice { text: string; reply: string; good?: boolean }
export interface Talk { id: string; npc: string; when?: TalkCondition; lines: string[]; choices?: Choice[]; /** Rumours: who it is about. */ about?: string }
export interface PairChat { a: string; b: string; lines: [('a' | 'b'), string][] }

interface DialogueData { talks: Talk[]; gossip: Talk[]; greetings: string[]; pairs: PairChat[] }
const d = data as unknown as DialogueData;
/** Never picked as a chat: quest offers and thanks (M14), started by world.ts. */
export const QUEST_NPC = '#quest';
/**
 * Every conversation, townsfolk's own first, then gossip (npc '*'), then each quest's offer and thanks (M14). A
 * scene's `convo` indexes this list.
 */
export const talks: readonly Talk[] = [
  ...d.talks, ...d.gossip.map((g) => ({ ...g, npc: '*' })),
  ...questDefs.flatMap((q): Talk[] => [
    { id: `quest:${q.id}`, npc: QUEST_NPC, lines: q.offer, choices: [{ text: q.accept, reply: 'Thank you!', good: true }, { text: 'Not today.', reply: q.decline }] },
    { id: `thanks:${q.id}`, npc: QUEST_NPC, lines: q.thanks },
  ]),
];
const firstQuestTalk = d.talks.length + d.gossip.length;
/** The conversation that offers quest `i` (questDefs index), and the one that thanks you for it. */
export const questOfferConvo = (i: number): number => firstQuestTalk + 2 * i;
export const questThanksConvo = (i: number): number => firstQuestTalk + 2 * i + 1;
/** The quest a conversation offers (questDefs index), or -1. */
export const offeredQuest = (convo: number): number =>
  convo >= firstQuestTalk && (convo - firstQuestTalk) % 2 === 0 ? (convo - firstQuestTalk) / 2 : -1;
export const greetings: readonly string[] = d.greetings;
export const pairChats: readonly PairChat[] = d.pairs;
export const NO_ABOUT = 255;

export const timeOfDay = (fraction: number): TimeOfDay =>
  fraction < 0.3 ? 'morning' : fraction < 0.55 ? 'midday' : fraction < 0.8 ? 'afternoon' : 'evening';

export interface TalkContext {
  seed: number; playerId: number; npcId: string;
  /** How many times this courier has talked to them today (before this one). */
  count: number;
  fraction: number; weather: string; event: string; restored: readonly string[];
  rank: number;
  /** Their current stop (null: at their door on a day without routines). */
  stop: Stop | null;
  /** Recipient of the parcel the courier carries, if any. */
  carryingFor: string | null;
  /** Townsfolk in town today (gossip is only about them). */
  inTown: readonly string[];
  /** Conversation ids this courier already heard today. */
  heard: readonly string[];
}

const fits = (w: TalkCondition | undefined, c: TalkContext): boolean => {
  if (!w) return true;
  if (w.time && !w.time.includes(timeOfDay(c.fraction))) return false;
  if (w.weather && !w.weather.includes(c.weather)) return false;
  if (w.event && !w.event.includes(c.event)) return false;
  if (w.doing && !(c.stop && w.doing.includes(c.stop.doing))) return false;
  if (w.away !== undefined && w.away !== Boolean(c.stop && c.stop.haunt !== 'home')) return false;
  if (w.restored && !c.restored.includes(w.restored)) return false;
  if (w.rank !== undefined && c.rank < w.rank) return false;
  if (w.carrying !== undefined && w.carrying !== (c.carryingFor !== null)) return false;
  return true;
};
const specificity = (w: TalkCondition | undefined) => (w ? Object.keys(w).length : 0);

/** A scene of story mode, as far as picking goes: `when` as for any talk, and what the story itself asks (`StoryTalks.open`). */
export interface StoryTalk { id: string; npc: string; when?: TalkCondition; priority?: number }
export interface StoryTalks {
  talks: readonly StoryTalk[];
  /** The story's own conditions hold (facts, trust, seen or not, the day). */
  open: (t: StoryTalk) => boolean;
  /** How particular those conditions are, on top of `when`. */
  weight: (t: StoryTalk) => number;
}

/** The story scene that fits best: priority first, then the most particular, then by the day's seed. */
export function pickStory(c: TalkContext, story: StoryTalks): string | undefined {
  const own = story.talks.filter((t) => t.npc === c.npcId && fits(t.when, c) && story.open(t));
  if (own.length < 2) return own[0]?.id;
  const score = (t: StoryTalk) => (t.priority ?? 0) * 1000 + specificity(t.when) + story.weight(t);
  const best = Math.max(...own.map(score)), top = own.filter((t) => score(t) === best);
  const rng = mulberry32(hashSeed(c.seed, 0x5ce7e, npcDefs.findIndex((n) => n.id === c.npcId) + 1));
  return top[Math.floor(rng() * top.length)]!.id;
}

/**
 * Pick today's conversation: a hint about who you carry for first, then the most fitting unheard one. In story mode a
 * scene of the story comes before all of it (`scene`); with none to play, they chat as on any other day.
 */
export function pickTalk(c: TalkContext, story?: StoryTalks): { convo: number; about: number; scene?: string } {
  const scene = story && pickStory(c, story);
  if (scene !== undefined) return { convo: 0, about: NO_ABOUT, scene };
  const rng = mulberry32(hashSeed(c.seed, 0x7a1c, c.playerId, npcDefs.findIndex((n) => n.id === c.npcId), c.count));
  const others = c.inTown.filter((id) => id !== c.npcId);
  const gossip = talks.map((t, i) => ({ t, i })).filter(({ t }) => t.npc === '*');
  const gossipAbout = (id: string, kind: 'where' | 'likes') => {
    const g = gossip.filter(({ t }) => t.id.startsWith(kind) && fits(t.when, c));
    const pick = g[Math.floor(rng() * g.length)] ?? gossip[0]!;
    return { convo: pick.i, about: npcDefs.findIndex((n) => n.id === id) };
  };
  // Carrying something for someone else: they tell you where to find them (the useful part of chatting).
  if (c.carryingFor && c.carryingFor !== c.npcId && others.includes(c.carryingFor) && c.count === 0) return gossipAbout(c.carryingFor, 'where');
  const own = talks.map((t, i) => ({ t, i })).filter(({ t }) => t.npc === c.npcId && fits(t.when, c));
  const fresh = own.filter(({ t }) => !c.heard.includes(t.id));
  if (fresh.length && (c.count === 0 || rng() < 0.7 || !others.length)) {
    const best = Math.max(...fresh.map(({ t }) => specificity(t.when)));
    const top = fresh.filter(({ t }) => specificity(t.when) === best);
    return { convo: top[Math.floor(rng() * top.length)]!.i, about: NO_ABOUT };
  }
  if (others.length) {
    // Now and then a rumour about someone in town today (play test after M15), one not heard yet.
    const rumours = gossip.filter(({ t }) => t.id.startsWith('rumour') && t.about && t.about !== c.npcId && others.includes(t.about) && !c.heard.includes(t.id));
    if (rumours.length && rng() < 0.45) {
      const r = rumours[Math.floor(rng() * rumours.length)]!;
      return { convo: r.i, about: npcDefs.findIndex((n) => n.id === r.t.about) };
    }
    return gossipAbout(others[Math.floor(rng() * others.length)]!, rng() < 0.5 ? 'where' : 'likes');
  }
  const any = own.length ? own : talks.map((t, i) => ({ t, i })).filter(({ t }) => t.npc === c.npcId);
  return { convo: any[Math.floor(rng() * any.length)]?.i ?? 0, about: NO_ABOUT };
}

export interface TalkTextContext {
  level: Level; schedule: Record<string, Stop[]> | undefined; dayLength: number; seconds: number;
  /** The courier's name. */
  name: string;
}

const LIKE_WORDS: Record<string, string> = {
  fragile: 'anything that needs a careful hand', hot: 'something warm', cold: 'a cold treat', heavy: 'big deliveries',
  urgent: 'post that arrives early', alive: 'little animals', secret: 'a secret or two', wet: 'anything from the sea',
};

/** A conversation's lines and choices with names, pronouns and whereabouts filled in. */
export function talkText(convo: number, about: number, speaker: string, c: TalkTextContext): { lines: string[]; choices: Choice[] } {
  const t = talks[convo];
  if (!t) return { lines: ['…'], choices: [] };
  const other = about !== NO_ABOUT ? npcDefs[about] : undefined;
  const fill = (s: string): string => s.replace(/\{(\w+)\}/g, (_, k: string) => {
    const she = other?.look.figure === 'f';
    switch (k) {
      case 'name': return c.name;
      case 'npc': return getNpcDef(speaker).name;
      case 'other': return other?.name ?? 'someone';
      case 'they': return she ? 'she' : 'he';
      case 'They': return she ? 'She' : 'He';
      case 'them': return she ? 'her' : 'him';
      case 'their': return she ? 'her' : 'his';
      case 'job': return other?.title ?? '';
      case 'where': {
        if (!other) return 'around';
        const p = npcAt(c.level, other.id, c.seconds, c.schedule, c.dayLength);
        return p.stop ? describeStop(p.stop, p.walking).replace(/^home$/, 'at home') : 'at home';
      }
      case 'later': {
        if (!other) return 'around town';
        const n = nextStop(c.schedule, other.id, c.seconds / Math.max(1, c.dayLength));
        if (!n) return 'at home until evening';
        const where = n.haunt === 'home' ? 'back home' : `at ${haunts[n.haunt]?.name ?? 'town'}`;
        return `${where} in the ${timeOfDay(n.at)}`;
      }
      case 'likes': return LIKE_WORDS[other?.likes?.[0] ?? ''] ?? 'a kind word';
      default: return `{${k}}`;
    }
  });
  return { lines: t.lines.map(fill), choices: (t.choices ?? []).map((ch) => ({ ...ch, text: fill(ch.text), reply: fill(ch.reply) })) };
}

/** Raw conversation (no template filling): for the sim, which only cares about the choices' worth. */
export const talkAt = (convo: number): Talk | undefined => talks[convo];

/** Someone reads a riddle parcel's note (M14): "oh, that's {other}!", about its recipient. */
export function riddleTalk(seed: number, playerId: number, npcId: string, recipientId: string): { convo: number; about: number } {
  const options = talks.map((t, i) => ({ t, i })).filter(({ t }) => t.npc === '*' && t.id.startsWith('lost'));
  const r = mulberry32(hashSeed(seed, 0x1057, playerId, npcDefs.findIndex((n) => n.id === npcId)))();
  return { convo: options[Math.floor(r * options.length)]!.i, about: npcDefs.findIndex((n) => n.id === recipientId) };
}
