import type { PetKind } from './content';
import { dayFraction, hasEnded } from './day';
import { CAPSULE_CENTER_Y } from './physics';
import type { PlayerState } from './players';
import {
  advance, askedLetter, askLetter, canCallIt, choose, closing, dayOf, letterById, letterChoices, letterDue, letterFor, newRun, NOBODY, skillKit, skillTree, nextMorning, openScene, SHAPES, sceneAt, sceneWith,
  type StoryContent, type StoryEnv, type StoryRun, type StoryState,
} from './story';
import type { StoryHook } from './storyhook';
import { giveLetter, refreshPerks, syncPets, type World } from './world';

/** How close (m) the courier walks to a spot for its scene to begin. */
export const SPOT_REACH = 1.8;

export interface StoryPlay extends StoryHook {
  readonly content: StoryContent;
  readonly run: StoryRun;
  env(world: World): StoryEnv;
  /** May the courier call it a day now? */
  canCallIt(world: World): boolean;
  /** Once the day is over: the next morning, or the ending. */
  morning(): StoryState;
}

/** Story mode for one day: put it on the world (`world.story`) before the first tick. */
export function playStory(content: StoryContent, state: StoryState): StoryPlay {
  const run = newRun(state);
  let known = run.state.skills.length;
  const clocked = SHAPES[dayOf(content, state).shape].clock;
  const env = (w: World): StoryEnv => ({
    weather: w.state.plan.weather, fraction: clocked ? dayFraction(w.state.tick, w.state.day.dayLength) : 0,
  });
  /** Keep the world in step with the story: the scene the courier is in, and the letters in the bag. */
  const sync = (w: World, p: PlayerState): void => {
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
    if (run.state.skills.length !== known) {
      known = run.state.skills.length;
      const kit = skillKit(skillTree(content.courier), run.state);
      p.stamps = kit.stamps; p.skills = kit.skills;
      refreshPerks(w.state, p);
    }
    if (run.late && w.state.plan.story && !w.state.plan.story.late) w.state.plan.story = { ...w.state.plan.story, late: true };
    const t = run.talk;
    const who = t?.line?.who;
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
    if (r && r !== 'open') run.state.tasks[run.state.day] = r;
  };
  return {
    content, run, env,
    canCallIt: (w) => canCallIt(content, run, env(w)),
    morning: () => nextMorning(content, run),
    step(w, p, did) {
      if (p.id !== 0) return false;
      animalNow(w);
      const e = env(w), was = Boolean(p.scene?.story);
      if (run.talk) {
        const letter = askedLetter(run);
        // Drop keeps a letter in the bag: the fourth thing to do with one, where a reply has only three buttons.
        if (did.drop && letter) choose(content, run, e, letterChoices(run.state, letter).indexOf('hold'));
        else if (did.picked >= 0) choose(content, run, e, did.picked);
        else if (did.next) advance(content, run, e);
        sync(w, p);
        return true;
      }
      if (p.scene || p.away || run.dayOver) return was;
      taskNow(w);
      if (!run.dawned) {
        run.dawned = true;
        const dawn = sceneAt(content, run, e, 'dawn');
        if (dawn) openScene(content, run, e, dawn.id);
      } else if (did.callIt && canCallIt(content, run, e)) run.dayOver = true;
      else {
        const spot = sceneAt(content, run, e, 'spot', (x) => Boolean(x.spot) && Math.hypot(p.pos.x - x.spot![0], p.pos.z - x.spot![2]) <= SPOT_REACH && Math.abs(p.pos.y - CAPSULE_CENTER_Y - x.spot![1]) < 1.5);
        if (spot && p.grounded) openScene(content, run, e, spot.id);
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
      if (w.state.task?.result === 'open') run.state.tasks[run.state.day] = 'failed';
      if (p.scene && !p.scene.story) return 'wait';
      const done = closing(content, run, env(w));
      sync(w, p);
      return done ? 'end' : 'wait';
    },
  };
}
