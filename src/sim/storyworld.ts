import type { PetKind } from './content';
import { dayFraction, hasEnded } from './day';
import { TICK_RATE } from './constants';
import { CAPSULE_CENTER_Y } from './physics';
import type { PlayerState } from './players';
import {
  advance, askedLetter, askLetter, canCallIt, choose, closing, dayOf, letterById, letterChoices, letterDue, letterFor, newRun, NOBODY, skillKit, skillTree, nextMorning, learnSkill, mailOver, openScene, taskOver, SHAPES, sceneAt, sceneOpen, sceneWith, questionNow,
  type Line, type StoryContent, type StoryEnv, type StoryRun, type StoryState, type Talking,
} from './story';
import type { Box } from './level';
import { PATH, walkRoute } from './petpath';
import { actorPose, arrived, cueStage, isProp, newStage, readTime, sayTime, type ActorPose, type Route, type Stage } from './stage';
import type { StoryHook } from './storyhook';
import type { Vec3 } from './types';
import { giveLetter, refreshPerks, syncPets, teleportPlayer, townNow, type World } from './world';

/** How close (m) the courier walks to a spot for its scene to begin. */
export const SPOT_REACH = 1.8;
/** ...and to one they have to fly to: a little more, and any height on the way down on to it. */
export const AIR_REACH = 2.4, AIR_HEIGHT = 3;

export interface StoryPlay extends StoryHook {
  readonly content: StoryContent;
  readonly run: StoryRun;
  env(world: World): StoryEnv;
  /** May the courier call it a day now? */
  canCallIt(world: World): boolean;
  /** Learn the next rank of a skill, in the middle of the day. */
  learn(world: World, id: string): void;
  /** The last leap of a run: the picture slows down for it. */
  leaping(world: World): boolean;
  /** Once the day is over: the next morning, or the ending. */
  morning(): StoryState;
}

/** Ticks on their feet to go back after a fall: far enough from the edge to stop. */
const ASHORE = 24;
/** Metres from a spot in the air at which the last leap begins. */
const LEAP = 9;

/** Story mode for one day: put it on the world (`world.story`) before the first tick. */
/** People in a film walk round houses, benches, the van and each other. Where there is no way at all, they go as written. */
export const filmRoute = (w: World, s: Stage, where: (who: string) => ActorPose): Route => (who, from, to) => {
  const solid: Box[] = [];
  const stand = (id: string, q: Vec3, size: [number, number, number]) => {
    const r = Math.max(size[0], size[2]) / 2 + PATH.radius + 0.1;
    if ([from, to].every((e) => Math.hypot(e.x - q.x, e.z - q.z) > r)) solid.push({ pos: [q.x, q.y + size[1] / 2, q.z], size, color: '' }); // (not when that is where they come from or go)
  };
  const van = s.actors.van;
  if (van) {
    const q = actorPose(van, s.t), along = Math.abs(Math.cos(q.yaw)) > 0.7;
    if (!q.moving) stand('van', q, along ? [2, 2, 4] : [4, 2, 2]);
  }
  const folk = townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength).folk.map((f) => f.id);
  for (const id of new Set(['you', ...folk, ...Object.keys(s.actors).filter((k) => !isProp(k))])) {
    if (id === who || s.gone.includes(id)) continue;
    const a = s.actors[id], q = a ? actorPose(a, s.t) : where(id);
    if (!q.moving && Math.hypot(q.x - from.x, q.z - from.z) < 60) stand(id, q, [0.5, 1.6, 0.5]);
  }
  return walkRoute(w.level, from, to, solid) ?? [from, to];
};

export function playStory(content: StoryContent, state: StoryState): StoryPlay {
  const run = newRun(state);
  let known = JSON.stringify(run.state.skills), mailed = 0;
  /** The line up now, and since when: a film reads on by itself. */
  let beat = '', beatAt = 0, clock = 0;
  /** Where they stood while a countdown runs, the newest last: a fall into the water costs a second or two, not the race. */
  let stood: Vec3[] = [];
  const tree = skillTree(content.courier);
  const clocked = SHAPES[dayOf(content, state).shape].clock;
  const env = (w: World): StoryEnv => ({
    weather: w.state.plan.weather, fraction: clocked ? dayFraction(w.state.tick, w.state.day.dayLength) : 0, mail: mailed,
  });
  /** Carry out the cues: people, things, the camera and the light. When it is over, everyone stays where they ended up. */
  const perform = (w: World, p: PlayerState, hurry = false): void => {
    const plan = w.state.plan.story;
    if (!plan || (!run.cues.length && !hurry)) return;
    if (!plan.stage && run.cues.every((q) => q.c === 'live')) { run.cues = []; return; } // an ordinary conversation
    const tick = w.state.tick;
    const where = (who: string): ActorPose => {
      if (who === 'you') return { x: p.pos.x, y: p.pos.y - CAPSULE_CENTER_Y, z: p.pos.z, yaw: p.facing, moving: false };
      const n = townNow(w.level, w.state.plan, tick / TICK_RATE, w.state.day.dayLength).folk.find((x) => x.id === who);
      return { x: n?.x ?? 0, y: n?.y ?? 0, z: n?.z ?? 0, yaw: 0, moving: false };
    };
    let s: Stage = plan.stage ?? { ...newStage(), t: clock };
    for (const q of run.cues.splice(0)) {
      if (q.c === 'live') { s = leave(w, p, s); if (run.dayOver) continue; } // the evening card comes over the last picture
      s = cueStage(s, q, where, filmRoute(w, s, where));
    }
    if (hurry) s = { ...s, actors: Object.fromEntries(Object.entries(s.actors).map(([id, a]) => [id, { ...a, start: -1e6 }])) };
    w.state.plan.story = { ...w.state.plan.story!, stage: s };
  };
  const leave = (w: World, p: PlayerState, s: Stage): Stage => {
    const schedule = { ...w.state.plan.schedule }, actors: Stage['actors'] = {};
    for (const [id, a] of Object.entries(s.actors)) {
      const end = a.path[a.path.length - 1]!;
      if (isProp(id)) actors[id] = a;
      else if (id === 'you') { teleportPlayer(w, p.id, { x: end.x, y: end.y + CAPSULE_CENTER_Y + 0.05, z: end.z }); p.facing = a.yaw; }
      else if (a.at) schedule[id] = [{ at: 0, haunt: a.at, doing: 'taking a moment' }];
    }
    for (const id of s.gone) if (!isProp(id)) delete schedule[id];
    if (s.gone.length || Object.keys(s.actors).length) w.state.plan.schedule = schedule;
    return { ...s, actors, gone: [] };
  };
  /** The courier's own part in a film: they are moved, not steered. */
  const actYou = (w: World, p: PlayerState): void => {
    const a = w.state.plan.story?.stage?.actors.you;
    if (!a || !run.talk) return;
    const q = actorPose(a, clock);
    teleportPlayer(w, p.id, { x: q.x, y: q.y + CAPSULE_CENTER_Y + 0.02, z: q.z });
    p.facing = q.yaw;
    if (q.moving) p.vel = { x: Math.sin(q.yaw) * a.speed, y: 0, z: Math.cos(q.yaw) * a.speed };
  };
  /** Has the line of a film been up long enough? */
  const readOn = (w: World): boolean => {
    const t = run.talk;
    if (!run.film || !t?.line || t.replies || askedLetter(run)) { beat = ''; return false; }
    const key = `${t.body}/${t.node}/${t.step}/${t.line.text}`;
    if (key !== beat) { beat = key; beatAt = clock; return false; }
    const b = t.line.beat, up = (clock - beatAt) / TICK_RATE;
    if (b?.who) return up > 15 || arrived(w.state.plan.story?.stage?.actors[b.who], clock);
    return up >= (b?.s ?? readTime(t.line.text, b?.title));
  };
  const cast: { line: Line | null; moods?: Talking['moods']; n: number } = { line: null, n: 0 };
  /** Keep the world in step with the story: the scene the courier is in, and the letters in the bag. */
  const sync = (w: World, p: PlayerState): void => {
    perform(w, p);
    for (const [id, l] of Object.entries(run.state.letters)) {
      const uid = w.state.plan.parcels.findIndex((q) => q.letter?.id === id);
      const parcel = uid < 0 ? undefined : w.state.parcels[uid];
      const letter = letterById(content, id)!, ready = letterFor(content, letter, run.state);
      if (l.at === 'bag' && !parcel) giveLetter(w, p, { id, name: letter.name, ...(ready ? { to: letter.to } : { to: NOBODY, hint: letter.cover ?? letter.name }) });
      else if (l.at === 'bag' && ready && parcel!.recipientId === NOBODY) {
        parcel!.recipientId = letter.to;
        w.state.plan.parcels[uid] = { ...w.state.plan.parcels[uid]!, recipientId: letter.to, letter: { id, name: letter.name } };
      }
      else if (l.at !== 'bag' && parcel && !parcel.delivered) { parcel.delivered = true; parcel.bag = false; parcel.petOf = -1; }
    }
    // Learned in the middle of the day: the courier can do it from this moment.
    const has = JSON.stringify(run.state.skills);
    if (has !== known) {
      known = has;
      p.talents = skillKit(tree, run.state).talents;
      refreshPerks(w.state, p);
    }
    const asked = Boolean(questionNow(content, run.state, env(w)));
    if (w.state.plan.story && asked !== Boolean(w.state.plan.story.asked)) w.state.plan.story = { ...w.state.plan.story, asked };
    if (run.late && w.state.plan.story && !w.state.plan.story.late) w.state.plan.story = { ...w.state.plan.story, late: true };
    const t = run.talk;
    const who = t?.line?.who;
    const plan = w.state.plan.story;
    if (plan && t && (t.line !== cast.line || t.moods !== cast.moods)) {
      if (t.line !== cast.line) cast.n++;
      cast.line = t.line; cast.moods = t.moods;
      plan.cast = { moods: t.moods ?? {}, who: who ?? '', n: cast.n, secs: who ? sayTime(t.line!.text) : 0 };
    } else if (plan?.cast && !t) { delete plan.cast; cast.line = null; cast.moods = undefined; }
    if (t) p.scene = { npcId: (who !== 'you' && who) || p.scene?.npcId || '', stars: 0, line: 0, lineCount: 1, story: true };
    else if (p.scene?.story) p.scene = null;
  };
  /** The story's own animal at the courier's heels. One that is carrying something finishes that first. */
  const animalNow = (w: World): void => {
    const want = run.state.animal, mine = w.state.pets.filter((q) => q.owner === 0);
    if (mine.length === (want ? 1 : 0) && mine.every((q) => q.kind === want)) return;
    if (w.state.parcels.some((q) => q.pet && q.petOf === 0 && !q.delivered)) return;
    syncPets(w, 0, want ? [want as PetKind] : []);
  };
  const taskNow = (w: World): void => {
    const r = w.state.task?.result;
    if (r && r !== 'open') taskOver(run, r);
    const n = w.state.parcels.filter((q, i) => q.delivered && !w.state.plan.parcels[i]?.letter && !w.state.plan.parcels[i]?.task).length;
    mailOver(run, n - mailed);
    mailed = Math.max(mailed, n);
  };
  return {
    content, run, env,
    canCallIt: (w) => canCallIt(content, run, env(w)),
    ashore: () => stood[0],
    leaping(w) {
      const p = w.state.players[0]!;
      if (!run.timer || run.talk || p.grounded || p.pos.y < 0) return false;
      const e = env(w), ahead = (q: readonly number[]) => (q[0]! - p.pos.x) * p.vel.x + (q[2]! - p.pos.z) * p.vel.z > 0;
      return content.scenes.some((x) => x.air && x.spot && Math.hypot(x.spot[0] - p.pos.x, x.spot[2] - p.pos.z) < LEAP && ahead(x.spot) && sceneOpen(content, run, x, e));
    },
    learn(w, id) { run.state = learnSkill(tree, run.state, id); sync(w, w.state.players[0]!); },
    morning: () => nextMorning(content, run),
    step(w, p, did) {
      if (p.id !== 0) return false;
      clock++;
      if (w.state.plan.story?.stage) w.state.plan.story.stage.t = clock;
      animalNow(w);
      const e = env(w), was = Boolean(p.scene?.story);
      if (run.talk) {
        const letter = askedLetter(run);
        // Drop skips a film, as far as the next thing to answer.
        if (did.drop && run.film && !run.talk.replies) {
          const over = run.dayOver;
          for (let k = 0; k < 500 && run.talk && run.film && !run.talk.replies; k++) advance(content, run, e);
          perform(w, p, !over && Boolean(run.film));
        }
        // Drop keeps a letter in the bag: the fourth thing to do with one, where a reply has only three buttons.
        else if (did.drop && letter) choose(content, run, e, letterChoices(run.state, letter).indexOf('hold'));
        else if (did.picked >= 0) choose(content, run, e, did.picked);
        else if (did.next || readOn(w)) advance(content, run, e);
        sync(w, p);
        actYou(w, p);
        return true;
      }
      if (p.scene || p.away || run.dayOver) return was;
      if (!run.timer) stood = [];
      else if (p.grounded) stood = [...stood.slice(-ASHORE), { ...p.pos }];
      if (run.timer && --run.timer.left <= 0) {
        const { id } = run.timer;
        delete run.timer;
        openScene(content, run, e, id);
        sync(w, p);
        return Boolean(p.scene);
      }
      taskNow(w);
      if (!run.dawned) {
        run.dawned = true;
        const dawn = sceneAt(content, run, e, 'dawn');
        if (dawn) openScene(content, run, e, dawn.id);
      } else if (did.callIt && canCallIt(content, run, e)) run.dayOver = true;
      else {
        const spot = sceneAt(content, run, e, 'spot', (x) => Boolean(x.spot) && Boolean(x.air) === !p.grounded
          && Math.hypot(p.pos.x - x.spot![0], p.pos.z - x.spot![2]) <= (x.air ? AIR_REACH : SPOT_REACH) && Math.abs(p.pos.y - CAPSULE_CENTER_Y - x.spot![1]) < (x.air ? AIR_HEIGHT : 1.5));
        if (spot) openScene(content, run, e, spot.id);
      }
      sync(w, p);
      return Boolean(p.scene);
    },
    meet(w, p, npcId) {
      if (p.id !== 0 || run.talk || run.dayOver) return false;
      const e = env(w);
      const letter = letterDue(content, run, npcId, false), scene = letter ? undefined : sceneWith(content, run, e, npcId);
      const again = letter ?? (scene ? undefined : letterDue(content, run, npcId, true));
      if (again) askLetter(run, again);
      else if (scene) openScene(content, run, e, scene.id);
      else return false;
      p.scene = { npcId, stars: 0, line: 0, lineCount: 1, story: true };
      sync(w, p);
      return Boolean(p.scene);
    },
    clock(w) {
      taskNow(w);
      const p = w.state.players[0]!;
      if (!run.dayOver) {
        if (!clocked) return 'wait';
        if (!hasEnded(dayFraction(w.state.tick, w.state.day.dayLength))) return 'run';
        run.dayOver = true;
      }
      // A climb, storm or hand-over left undone is one that did not come off.
      if (w.state.task?.result === 'open') taskOver(run, 'failed');
      if (p.scene && !p.scene.story) return 'wait';
      const done = closing(content, run, env(w));
      sync(w, p);
      return done ? 'end' : 'wait';
    },
  };
}
