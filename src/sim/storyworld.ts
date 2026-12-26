import type { PetKind } from './content';
import { dayFraction, hasEnded } from './day';
import { TICK_RATE } from './constants';
import { hashSeed } from './stamps';
import { CAPSULE_CENTER_Y } from './physics';
import type { PlayerState } from './players';
import {
  advance, askedLetter, askedShow, askLetter, askShow, beginDay, penFriends, hideBag, mailScene, offers, sceneById, sitDown, supperScene, canCallIt, choose, closing, dayOf, letterById, letterChoices, letterDue, letterFor, newRun, NOBODY, kitOf, errandWith, lessonWith, treeOf, nextMorning, learnSkill, mailOver, openScene, taskOver, SHAPES, sceneAt, sceneOpen, sceneWith,
  type Line, type StoryContent, type StoryEnv, type StoryRun, type StoryState, type Talking,
} from './story';
import type { Box } from './level';
import { PATH, walkRoute } from './petpath';
import { actorPose, arrived, cueStage, isProp, newStage, readTime, sayTime, type ActorPose, type Route, type Stage } from './stage';
import type { StoryHook } from './storyhook';
import type { Vec3 } from './types';
import { biting, castAt, cook, drift, DUSK, EVENING, FLY, flyAt, flyNear, give, has, haul, HOUR, jobOf, make, newFlies, newLine, newStray, opened, paid, pick, pickUp, plant, plantOf, put, ripe, STRAY, strayStep, sunkNear, sunkNow, water as waterPots, writeInvite, writeLetter, type Fly, type Line as Cast, type Stray } from './town';
import { moved, placesNow, areaAt, bite, bonus, buy, chatOf, busNow, chipIn, craft, order, placeBy, readPage, useUp, visitorOn, type PlaceDef, delivered as thanked, drink, eventOf, fulfil, gathered, giveTo, greet, helpAt, helped, hourAt, landed, made, note, orderPiece, orderTreat, orderWork, paintWalls, pack, PRACTICE, practise, unpack, type Bite, type Taste, type Waters } from './living';
import type { Score } from './townwork';
import { giveLetter, openStops, refreshPerks, ride, startTalk, syncPets, teleportPlayer, townNow, type World } from './world';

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
  /** Town life: what can be done at home. */
  readonly home: HomePlay;
  /** Town life: is there water ahead to cast into, is the Hook in it, and does something pull? */
  water(world: World): 'cast' | 'line' | 'bite' | null;
  /** Town life: walking along the water, where standing still would do to fish. */
  shore(world: World): boolean;
  /** Town life: the stray is near: is it brave enough to come today, if you wait? */
  shy(world: World): 'waits' | 'wary' | null;
  /** Town life: a firefly is in reach: does it glow just now? */
  fly(world: World): 'lit' | 'dark' | null;
  /** Town life: the pots by your door are in reach; and everything done there while the town waits. */
  readonly garden: GardenPlay;
  /** Town life: the hour's work is done, and went like this. What it brought. */
  worked(world: World, score: Score): Record<string, number>;
  /** Life without an end: a longer word with somebody, and what pulls on the line. */
  readonly person: PersonPlay;
  /** Life without an end: the houses you can go into. */
  readonly place: PlacePlay;
  /** Life without an end: the post bus. Where it goes from here, and getting on. */
  readonly bus: BusPlay;
  /** The fish is on land (or has got away: 0). */
  fought(world: World, score: Score | 0): { fresh: boolean; best: boolean } | undefined;
}
/** Everything you can do with somebody besides chatting. The town waits meanwhile. */
export interface PersonPlay {
  leave(): void;
  gift(item: string): { taste: Taste; points: number } | undefined;
  /** What they asked for: the coins it brought. */
  request(): number;
  buy(id: string): boolean;
  invite(): boolean;
  help(): boolean;
}
export interface BusPlay { stops(world: World): ReturnType<typeof busNow>; ride(world: World, to: string): void; leave(): void }
/** Inside a house of the town. The town waits meanwhile. */
export interface PlacePlay {
  /** Whose step you are standing on. */
  near(world: World): PlaceDef | undefined;
  leave(): void;
  /** Who is in: the keeper unless they are out, whoever is about just outside, and a guest from another district. */
  who(world: World): string[];
  /** A word with one of them: a lesson, or something small. */
  talk(world: World, npc: string): 'lesson' | string | undefined;
  order(id: string): boolean;
  read(): ReturnType<typeof readPage>;
  chip(id: string, what: 'things' | 'coins'): Record<string, number>;
  /** Something for the whole town, tomorrow. */
  treat(id: string): boolean;
  /** An hour's work, from in here. */
  help(world: World, npc: string): boolean;
}
export interface GardenPlay {
  near(world: World): boolean;
  leave(): void;
  plant(pot: number, id: string): boolean;
  water(): boolean;
  pick(pot: number): Record<string, number> | undefined;
}
/** Everything at home happens while the town waits. */
export interface HomePlay {
  /** Is the door in reach? */
  near(world: World): boolean;
  leave(): void;
  make(id: string): boolean;
  /** ...in a life without an end: how many came of it, and is it the first of its kind? And something for the day, used up. */
  craft(id: string): { n: number; fresh: boolean } | undefined;
  use(id: string): boolean;
  cook(id: string): boolean;
  invite(): boolean;
  put(id: string): boolean;
  pickUp(slot: string): boolean;
  /** Is it evening, so that a guest can come? And waiting until it is. */
  evening(world: World): boolean;
  rest(world: World): void;
  /** Somebody is expected and has not been yet. */
  guest(): string | undefined;
  /** The guest sits down; then the talk goes on with the `i`th reply (-1: the next line). False: it is over. */
  supper(world: World): boolean;
  say(world: World, i: number): boolean;
  /** A letter of your own, for tomorrow's mail. */
  write(letter: { to: string; about: string; paper: string; with?: string }): boolean;
  /** Out again after dark, once the evening's guest has gone (and from the day it has opened, but for the last). */
  canWalk(world: World): boolean;
  walk(world: World): boolean;
  /** Life without an end: into the crate for the night boat, and out again; the oven and the kettle; a cup for yourself. */
  pack(id: string, all?: boolean): boolean;
  unpack(id: string): boolean;
  made(id: string, score: Score): number;
  drink(id: string): boolean;
  /** Coins at home: work on the house (done overnight), another colour on the walls, a piece out of the catalogue. */
  work(id: string): boolean;
  paint(id: string): boolean;
  piece(id: string): boolean;
  /** To bed: the day is over. Not while somebody is still expected. */
  sleep(world: World): boolean;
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

/** How close to your own door Interact goes in (m). */
const DOOR = 1.6;
/** ...and to the pots beside it. */
const POTS = 1.5;
/** The step of a house you can go into: only the step itself, not whoever stands in front of it. */
const STEP = 1.15;
/** How far from their own door somebody still counts as in, and how near anybody else has to be. */
const KEEPER = 7, NEXT = 5;

export function playStory(content: StoryContent, state: StoryState): StoryPlay {
  const run = newRun(state);
  beginDay(content, run.state);
  let known = JSON.stringify([run.state.skills, content.life?.living ? kitOf(content, run.state).talents : 0]), mailed = 0;
  /** The line up now, and since when: a film reads on by itself. */
  let beat = '', beatAt = 0, clock = 0;
  /** Where they stood while a countdown runs, the newest last: a fall into the water costs a second or two, not the race. */
  let stood: Vec3[] = [];
  const tree = treeOf(content);
  const plan = content.life, life = run.state.life, living = plan?.living && life?.living ? life.living : undefined, bed = Boolean(SHAPES[dayOf(content, state).shape].bed && plan && life);
  /** Finds already moved from the world's bag to the story's; a Hook in the water; an animal of nobody's; whoever is only to chat. */
  let heard = false, bagged = 0, line: Cast | null = null, stray: Stray | null = null, chat = '', score: Score | 0 = 0, flies: Fly[] = [];
  const clocked = SHAPES[dayOf(content, state).shape].clock;
  const env = (w: World): StoryEnv => ({
    weather: w.state.plan.weather, fraction: clocked ? dayFraction(w.state.tick, w.state.day.dayLength) : 0, mail: mailed, ...(run.night ? { night: true } : {}), ...(score ? { work: score } : {}),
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
  /** What was learned, bought, drunk or put on works from the moment you walk again. */
  let changed = false;
  const freshKit = (w: World, p: PlayerState): void => {
    changed = false;
    const kit = kitOf(content, run.state), has = JSON.stringify([run.state.skills, living ? kit.talents : 0]);
    if (has === known) return;
    known = has;
    p.talents = kit.talents;
    refreshPerks(w.state, p);
  };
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
    freshKit(w, p);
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
  // ---- Town life ---------------------------------------------------------------------------------------
  const seed = hashSeed(state.seed, state.n);
  const atDoor = (w: World): boolean => { const p = w.state.players[0]!, d = plan?.door; return Boolean(bed && d && p.grounded && Math.hypot(p.pos.x - d[0], p.pos.z - d[2]) <= DOOR && Math.abs(p.pos.y - CAPSULE_CENTER_Y - d[1]) < 1); };
  const speedOf = (p: PlayerState) => Math.hypot(p.vel.x, p.vel.z);
  const landing = (w: World, p: PlayerState, walking = false) => {
    const sea = plan?.living?.waters.find((q) => Math.abs(p.pos.x - q.pos[0]) < q.size[0] / 2 + 6 && Math.abs(p.pos.z - q.pos[2]) < q.size[2] / 2 + 6), q = sea ?? w.level.water;
    if (!bed || !q || !p.grounded || (!walking && speedOf(p) > 0.6) || p.scene || p.perks.canHook < 1) return undefined;
    const dry = (x: number, z: number) => w.level.boxes.some((b) => b !== q && Math.abs(x - b.pos[0]) < b.size[0] / 2 + 0.4 && Math.abs(z - b.pos[2]) < b.size[2] / 2 + 0.4 && b.pos[1] + b.size[1] / 2 > q.pos[1] && b.pos[1] - b.size[1] / 2 < 1);
    return castAt({ x0: q.pos[0] - q.size[0] / 2, x1: q.pos[0] + q.size[0] / 2, z0: q.pos[2] - q.size[2] / 2, z1: q.pos[2] + q.size[2] / 2, y: q.pos[1], dry }, p.pos, p.facing, p.pos.y - CAPSULE_CENTER_Y);
  };
  /** Everything of town life that goes on outdoors. True: it took the press. */
  // The moves learn by being used, on the round or for fun: a second at a time, or once for each.
  const spent = { glide: 0, sled: 0, wind: 0 };
  const legs = (p: PlayerState): void => {
    if (!living) return;
    const sec = (id: keyof typeof spent, on: boolean) => { if (on && ++spent[id] >= TICK_RATE) { spent[id] = 0; moved(plan!, life!, id); } };
    sec('glide', p.mode === 'gliding');
    sec('sled', p.mode === 'sledding' && speedOf(p) > 2);
    sec('wind', p.mode === 'gliding' && p.vel.y > 1);
    for (const x of p.did ?? []) if (x === 'double' || x === 'kick') moved(plan!, life!, 'leap'); else if (x === 'dash') moved(plan!, life!, 'dash'); else if (x === 'hook') moved(plan!, life!, 'line');
  };
  const outdoors = (w: World, p: PlayerState, did: { next: boolean; drop: boolean; hook?: boolean }, e: StoryEnv): void => {
    if (!bed || !plan || !life) return;
    for (const f of w.state.bag.slice(bagged)) { const n = living && bonus(plan, life, 'double') ? 2 : 1; give(life, f.kind, n); if (living) note(life, f.kind, n); }
    bagged = w.state.bag.length;
    // A Hook in the water: it stays there while you stand still.
    if (line) {
      if (speedOf(p) > 0.6 || !p.grounded || did.drop) line = null;
      else if (did.hook) {
        if (biting(line, TICK_RATE) && living) hooked(w, p, line);
        else if (biting(line, TICK_RATE)) {
          const got = haul(plan, life, run.state.day, seed, line, run.state.seen, run.state.n), of = plan.sunk.find((q) => q.thing === got);
          life.casts++;
          give(life, got);
          w.state.events.push({ tick: w.state.tick, type: 'gather', playerId: p.id, kind: got, why: 'cast' });
          if (of?.scene) openScene(content, run, e, of.scene);
        }
        line = null;
      } else line = drift(line, seed, life, TICK_RATE);
    } else if (did.next && run.night && flyNear(flies, p.pos, w.state.tick, TICK_RATE) && !atDoor(w)) {
      const f = flyNear(flies, p.pos, w.state.tick, TICK_RATE)!;
      if (flyAt(f, w.state.tick, TICK_RATE).lit) {
        flies = flies.filter((x) => x !== f);
        give(life, 'firefly');
        if (living) note(life, 'firefly');
        w.state.events.push({ tick: w.state.tick, type: 'gather', playerId: p.id, kind: 'firefly', why: 'cast' });
      } else f.off = FLY.away * TICK_RATE;
    } else if (did.hook) { const to = landing(w, p); if (to) line = newLine(seed, life, to, TICK_RATE); }
    // The stray keeps to its place, and its own mind.
    const s = plan.stray;
    if (s && s.days.includes(run.state.day) && !run.state.animal) {
      const near = sceneById(content, s.near)!, open = sceneOpen(content, run, near, e);
      stray ??= newStray(s);
      if (stray.mood !== 'up') stray = strayStep(s, stray, { x: p.pos.x, z: p.pos.z, speed: speedOf(p), fish: Object.keys(life.bag).some((id) => id === 'fish' || plan.things.some((t) => t.id === id && t.kind === 'fish')) }, open, 1 / TICK_RATE);
      if (stray.mood === 'up' && open) openScene(content, run, e, near.id);
    } else stray = null;
    for (const f of flies) if (f.off) f.off--;
    const show = w.state.plan.story!, { line: _, stray: __, flies: ___, ...rest } = show, down = sunkNow(plan, life, run.state.day, run.state.seen, run.state.n);
    w.state.plan.story = {
      ...rest, door: plan.door, doors: [{ id: 'home', icon: '🏠', name: 'Your home', at: plan.door, home: true }, ...(living && !run.night ? placesNow(plan, life).map((q) => ({ id: q.id, icon: q.icon, name: q.name, at: q.door })) : [])], glints: down.filter((q) => !q.bottle).map((q) => q.at), bottles: down.filter((q) => q.bottle).map((q) => q.at),
      ...(plan.garden && opened(life, 'garden') ? { garden: { at: plan.garden.at, pots: life.garden.map((q, i) => q && { plant: q.plant, wet: q.wet, k: ripe(plan, life, i) ? 2 as const : q.grown ? 1 as const : 0 as const }) } } : {}),
      ...(run.night ? { night: true, flies: flies.map((f) => ({ id: f.id, ...flyAt(f, w.state.tick, TICK_RATE) })) } : {}),
      ...(line ? { line: { x: line.x, y: line.y, z: line.z, bite: biting(line, TICK_RATE) } } : {}), ...(stray && s ? { stray: { ...stray, kind: s.kind } } : {}),
    };
  };
  /** What the water is like where the line went in. */
  const waters = (w: World, at: Cast): Waters => ({ area: areaAt(plan!, at.x, at.z), hour: hourAt(dayFraction(w.state.tick, w.state.day.dayLength), Boolean(run.night)), rain: Boolean(dayOf(content, state).rain), ...(eventOf(plan!, state.seed, state.n)?.bites ? { bites: eventOf(plan!, state.seed, state.n)!.bites } : {}) });
  /** Something answered: a thing comes up at once, a fish has to be brought in first. */
  const hooked = (w: World, p: PlayerState, at: Cast): void => {
    const q = waters(w, at), got: Bite = bite(plan!, life!, q, seed), did = living!.today.did;
    life!.casts++;
    if ('fish' in got) { did[`cast:${q.area}`] = (did[`cast:${q.area}`] ?? 0) + 1; run.fight = got; run.busy = 'fight'; return; }
    give(life!, got.thing);
    note(life!, got.thing);
    w.state.events.push({ tick: w.state.tick, type: 'gather', playerId: p.id, kind: got.thing, why: 'cast' });
  };
  const setClock = (w: World, fraction: number): void => { w.state.tick = Math.max(w.state.tick, Math.round(fraction * w.state.day.dayLength * TICK_RATE)); };
  const home: HomePlay = {
    near: atDoor,
    leave: () => { delete run.indoors; },
    make: (id) => Boolean(plan && life && (living ? craft(plan, life, id) : make(plan, life, id))),
    craft: (id) => (plan && living ? craft(plan, life!, id) : undefined),
    use: (id) => { changed = true; return Boolean(plan && living && useUp(plan, life!, id)); },
    pack: (id, all) => Boolean(plan && living && pack(plan, life!, id, all)),
    unpack: (id) => Boolean(living && unpack(life!, id)),
    made: (id, n) => (plan && living ? made(plan, life!, id, n) : 0),
    drink: (id) => Boolean(plan && living && drink(life!, id)),
    work: (id) => Boolean(living && orderWork(plan!, life!, id)), paint: (id) => Boolean(living && paintWalls(plan!, life!, id)), piece: (id) => Boolean(living && orderPiece(plan!, life!, id, state.n)),
    cook: (id) => Boolean(plan && life && !run.supped && cook(plan, life, id)),
    invite: () => Boolean(life && writeInvite(life)),
    put: (id) => Boolean(plan && life && put(plan, life, id)),
    pickUp: (slot) => Boolean(life && pickUp(life, slot)),
    evening: (w) => dayFraction(w.state.tick, w.state.day.dayLength) >= EVENING,
    rest: (w) => setClock(w, DUSK),
    guest: () => (run.supped ? undefined : life?.guest),
    supper: (w) => {
      const e = env(w);
      if (!run.indoors || !home.evening(w) || !supperScene(content, run, e)) return false;
      const on = sitDown(content, run, e);
      run.cues = [];
      return on;
    },
    say: (w, i) => {
      if (i < 0) advance(content, run, env(w)); else choose(content, run, env(w), i);
      run.cues = [];
      return Boolean(run.talk);
    },
    write: (q) => Boolean(plan && life && opened(life, 'letters') && penFriends(content, run.state).includes(q.to) && writeLetter(plan, life, q)),
    canWalk: (w) => Boolean(plan?.night && life && opened(life, 'night') && !run.night && !run.talk && !dayOf(content, state).evening && home.evening(w) && !home.guest()),
    walk: (w) => {
      if (!run.indoors || !home.canWalk(w)) return false;
      delete run.indoors;
      setClock(w, DUSK);
      run.night = true;
      life!.nights++;
      flies = newFlies(plan!, hashSeed(seed, 0xf17e), living ? bonus(plan!, life!, 'flies') : 0);
      // Most of the town is asleep behind its shutters, the passers-by too.
      w.env = { ...w.env, crowd: 'night' };
      w.state.plan.schedule = Object.fromEntries(Object.entries(dayOf(content, state).night ?? {}).map(([id, q]) => [id, [{ at: 0, ...q }]]));
      return true;
    },
    sleep: (w) => {
      if (!run.indoors || run.talk || (home.guest() && supperScene(content, run, env(w)))) return false;
      delete run.indoors;
      run.dayOver = true;
      return true;
    },
  };
  const atPots = (w: World): boolean => { const p = w.state.players[0]!, g = plan?.garden; return Boolean(bed && g && life && opened(life, 'garden') && !run.night && p.grounded && Math.hypot(p.pos.x - g.at[0], p.pos.z - g.at[2]) <= POTS && Math.abs(p.pos.y - CAPSULE_CENTER_Y - g.at[1]) < 1); };
  const garden: GardenPlay = {
    near: atPots,
    leave: () => { if (run.busy === 'garden') delete run.busy; },
    plant: (i, id) => { const ok = Boolean(plan && life && plant(plan, life, i, id)); if (ok && living) practise(plan!, life!, 'garden', PRACTICE.sow); return ok; },
    water: () => {
      const n = life?.garden.filter((q) => q && !q.wet).length ?? 0, ok = Boolean(plan && life && waterPots(plan, life));
      if (ok && living) { living.today.did.water = 1; practise(plan!, life!, 'garden', PRACTICE.water * n); }
      return ok;
    },
    pick: (i) => { const got = plan && life ? pick(plan, life, i) : undefined; return got && living ? gathered(plan!, life!, got) : got; },
  };
  const doorstep = (w: World): PlaceDef | undefined => {
    const p = w.state.players[0]!;
    if (!living || run.night || !p.grounded) return undefined;
    return placesNow(plan!, life!).find((x) => Math.hypot(p.pos.x - x.door[0], p.pos.z - x.door[2]) <= STEP && Math.abs(p.pos.y - CAPSULE_CENTER_Y - x.door[1]) < 1);
  };
  const place: PlacePlay = {
    near: doorstep,
    leave: () => { delete run.place; },
    who: (w) => {
      if (!run.place || !living) return [];
      const x = placeBy(plan!, run.place), now = townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength).folk, guest = x.visitors ? visitorOn(plan!, state.n) : undefined;
      const by = now.filter((f) => plan!.living!.folk[f.id] && Math.hypot(f.x - x.door[0], f.z - x.door[2]) < (f.id === x.keeper ? KEEPER : NEXT)).map((f) => f.id);
      return [...(by.includes(x.keeper) ? [x.keeper] : []), ...(guest ? [guest] : []), ...by.filter((id) => id !== x.keeper)].slice(0, 4);
    },
    talk: (w, npc) => {
      if (!living || !run.place || run.talk) return undefined;
      const lesson = errandWith(content, run, npc) ?? lessonWith(content, run, npc);
      const first = greet(plan!, life!, npc, state.seed, state.n);
      if (lesson) { openScene(content, run, env(w), lesson.id); run.cues = []; return 'lesson'; }
      run.person = npc; run.busy = 'person';
      return first ? chatOf(plan!, npc, state.seed, state.n) ?? '' : '';
    },
    order: (id) => Boolean(living && order(plan!, life!, id)),
    read: () => (living ? readPage(plan!, life!, state.seed, state.n) : undefined),
    chip: (id, what) => (living ? chipIn(plan!, life!, id, what) : {}),
    treat: (id) => Boolean(living && orderTreat(plan!, life!, id)),
    help: (w, npc) => { if (!place.who(w).includes(npc)) return false; run.person = npc; return person.help(); },
  };
  const person: PersonPlay = {
    leave: () => { if (run.busy === 'person') { delete run.busy; delete run.person; } },
    gift: (item) => (living && run.person ? giveTo(plan!, life!, run.person, item, state.n) : undefined),
    request: () => (living && run.person ? fulfil(plan!, life!, run.person) : 0),
    buy: (id) => {
      const ok = Boolean(living && run.person && buy(plan!, life!, id, run.person, state.seed, state.n));
      // Bait goes straight on the line.
      if (ok && id === 'bait') { life!.bag.bait = (life!.bag.bait ?? 1) - 1; if (!life!.bag.bait) delete life!.bag.bait; living!.today.did.bait = 1; }
      return ok;
    },
    invite: () => { if (!living || !run.person || life!.guest || run.supped || run.night) return false; life!.guest = run.person; return true; },
    help: () => { const kind = living && run.person ? helpAt(life!, run.person) : undefined; if (!kind || run.night) return false; run.work = kind; run.busy = 'work'; delete run.person; return true; },
  };
  const bus: BusPlay = {
    stops: (w) => { const p = w.state.players[0]!, at = openStops(w.state.plan, w.level).sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z))[0]; return living && at ? busNow(plan!, life!, state.n, at.id) : []; },
    ride: (w, to) => { if (run.busy !== 'bus' || !bus.stops(w).some((s) => s.id === to && !s.walk)) return; delete run.busy; ride(w, w.state.players[0]!, to); },
    leave: () => { if (run.busy === 'bus') delete run.busy; },
  };
  return {
    content, run, env, home, garden, person, place, bus,
    fought(_w, n) {
      const q = run.fight;
      delete run.fight;
      if (run.busy === 'fight') delete run.busy;
      if (!q || !n || !living) return undefined;
      return landed(plan!, life!, q.fish, q.cm, n);
    },
    fly(w) {
      const f = run.night && !run.talk ? flyNear(flies, w.state.players[0]!.pos, w.state.tick, TICK_RATE) : undefined;
      return f ? (flyAt(f, w.state.tick, TICK_RATE).lit ? 'lit' : 'dark') : null;
    },
    worked(w, n) {
      const kind = run.work;
      if (!plan || !life || !kind) return {};
      const got = paid(plan, life, kind, n), p = w.state.players[0]!;
      if (living) helped(plan, life, kind, n);
      delete run.work;
      delete run.busy;
      score = n;
      setClock(w, Math.min(DUSK, dayFraction(w.state.tick, w.state.day.dayLength) + HOUR));
      openScene(content, run, env(w), jobOf(plan, kind)!.then);
      if (run.place) run.cues = []; else sync(w, p); // (said in there, not in the street)
      return got;
    },
    water: (w) => (line ? (biting(line, TICK_RATE) ? 'bite' : 'line') : landing(w, w.state.players[0]!) ? 'cast' : null),
    shore: (w) => Boolean(!line && landing(w, w.state.players[0]!, true)),
    shy(w) {
      const p = w.state.players[0]!, near = plan?.stray && sceneById(content, plan.stray.near);
      if (!stray || !near || stray.mood === 'up' || Math.hypot(p.pos.x - stray.x, p.pos.z - stray.z) > STRAY.watch + 4) return null;
      return sceneOpen(content, run, near, env(w)) ? 'waits' : 'wary';
    },
    casts: (w, p) => p.id === 0 && Boolean(line || landing(w, p)),
    delivered(w, p, uid) {
      const id = w.state.plan.parcels[uid]?.post, e = env(w);
      if (!life || !id || p.id !== 0) return false;
      if (!life.posted.includes(id)) {
        life.posted.push(id);
        const to = w.state.plan.parcels[uid]!.recipientId;
        if (living && p.dashTime > 0 && p.perks.swoop > 0) moved(plan!, life, 'trade');
        if (living) thanked(plan!, life, to, life.late.includes(id), dayFraction(w.state.tick, w.state.day.dayLength), w.state.deliveries[w.state.deliveries.length - 1]?.stars);
      }
      const x = run.talk ? undefined : mailScene(content, run, e, w.state.plan.parcels[uid]!.recipientId);
      if (!x) return false;
      openScene(content, run, e, x.id);
      p.scene = { npcId: x.npc, stars: 0, line: 0, lineCount: 1, story: true };
      sync(w, p);
      return Boolean(p.scene);
    },
    canCallIt: (w) => canCallIt(content, run, env(w)),
    ashore: () => stood[0],
    leaping(w) {
      const p = w.state.players[0]!;
      if (!run.timer || run.talk || p.grounded || p.pos.y < 0) return false;
      const e = env(w), ahead = (q: readonly number[]) => (q[0]! - p.pos.x) * p.vel.x + (q[2]! - p.pos.z) * p.vel.z > 0;
      return content.scenes.some((x) => x.air && x.spot && Math.hypot(x.spot[0] - p.pos.x, x.spot[2] - p.pos.z) < LEAP && ahead(x.spot) && sceneOpen(content, run, x, e));
    },
    learn(w, id) { run.state.skills = learnSkill(tree, run.state, id).skills; sync(w, w.state.players[0]!); },
    morning: () => nextMorning(content, run),
    step(w, p, did) {
      if (p.id !== 0) return false;
      if (run.indoors || run.busy || run.place) { changed = true; return false; }
      if (changed) freshKit(w, p);
      clock++;
      if (w.state.plan.story?.stage) w.state.plan.story.stage.t = clock;
      animalNow(w);
      const e = env(w), was = Boolean(p.scene?.story);
      if (run.talk) {
        const letter = askedLetter(run), who = askedShow(run);
        if (who && did.drop) {
          // Nothing to show after all: then it is only a chat.
          hideBag(content, run, e);
          p.scene = null;
          chat = who;
          startTalk(w, p, who, townNow(w.level, w.state.plan, w.state.tick / TICK_RATE, w.state.day.dayLength));
          chat = '';
          return Boolean(p.scene);
        }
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
      if (living && p.scene?.talk && !p.scene.story && did.drop && content.life!.living!.folk[p.scene.npcId]) {
        // From a chat to a longer word: gifts, requests, what they sell.
        run.person = p.scene.npcId; run.busy = 'person'; p.scene = null;
        return true;
      }
      if (p.scene || p.away || run.dayOver) return was;
      const plan = w.state.plan?.story;
      if (plan?.blocks?.some((b) => b.kind === 'tide')) plan.tide = Math.max(0, Math.min(1, (plan.tide ?? 0) + (run.timer ? 1 / 40 : -1 / 30) / TICK_RATE));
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
      if (living) { if (!heard) { heard = true; p.heard = [...living.heard]; } else if (p.heard.length !== living.heard.length) living.heard = [...p.heard]; }
      legs(p);
      outdoors(w, p, did, e);
      if (run.busy === 'fight') { sync(w, p); return true; }
      const free = !did.act || did.act === 'talk';
      if (run.talk) { /* the stray came, or there was a letter in it */ }
      else if (run.work) { run.busy = 'work'; return true; }
      // A parcel in reach comes first; a door or the pots come before a chat. (The prompt says the same: `storyHint` in ui/story.ts.)
      else if (did.next && free && atDoor(w)) { run.indoors = true; line = null; return true; }
      else if (did.next && free && doorstep(w)) { run.place = doorstep(w)!.id; line = null; return true; }
      else if (living && did.next && did.act === 'travel') { run.busy = 'bus'; line = null; return true; }
      else if (did.next && free && atPots(w)) { run.busy = 'garden'; line = null; return true; }
      else if (!run.dawned) {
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
      if (chat === npcId) return false;
      const e = env(w);
      if (living) {
        const lesson = errandWith(content, run, npcId) ?? lessonWith(content, run, npcId);
        if (!lesson) {
          if (greet(plan!, life!, npcId, state.seed, state.n) || !plan!.living!.folk[npcId]) return false;
          run.person = npcId; run.busy = 'person';
          return true;
        }
        greet(plan!, life!, npcId, state.seed, state.n);
        openScene(content, run, e, lesson.id);
        p.scene = { npcId, stars: 0, line: 0, lineCount: 1, story: true };
        sync(w, p);
        return Boolean(p.scene);
      }
      const letter = letterDue(content, run, npcId, false), scene = letter ? undefined : mailScene(content, run, e, npcId) ?? sceneWith(content, run, e, npcId);
      const again = letter ?? (scene ? undefined : letterDue(content, run, npcId, true));
      if (again) askLetter(run, again);
      else if (scene) openScene(content, run, e, scene.id);
      else if (offers(content, run, e, npcId).length) askShow(run, npcId);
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
        // A day in town: the sun goes down and waits there until you go to bed.
        if (bed) {
          const secs = w.state.tick / TICK_RATE;
          if (dayFraction(w.state.tick, w.state.day.dayLength) > DUSK) w.state.day.dayLength = secs / DUSK;
          return 'run';
        }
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
