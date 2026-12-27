import type { StoryContent } from './sim/story';
import type { StoryMode } from './ui/story';
import { trackBlind } from './ui/blind';
import { HookMark, type Mark } from './ui/hookmark';
import type { ViewParcel, ViewPlayer } from './sim/view';
import { ROLL } from './sim/players';
import { setRoundWords } from './ui/words';
import { InputManager } from './input';
import { isTouchDevice, TouchControls, touchOrbit } from './input/touch';
import { createFixedLoop } from './loop';
import { GuestSession } from './net/guest';
import { cleanTricks, HostSession } from './net/host';
import { createTransport } from './net/create';
import type { Profile } from './net/protocol';
import type { Session } from './net/session';
import { loadAssets } from './render/assets';
import { createRenderer } from './render/scene';
import { DEFAULT_STYLE, STYLES } from './render/styles';
import { showAlbum } from './ui/album';
import { askName, showFieldBook } from './ui/fieldbook';
import { showChallenges } from './ui/challenges';
import { taskDef } from './sim/tasks';
import { getStampDef } from './sim/stamps';
import { collect, festivalFor, FREE } from './sim/free';
import { applyDay, applyRoundDay, meetAnimal, nameAnimal, addPostmark, recordOuting, finishRound, recordEventSeen, storyDue, loadSave, pityDue, lookOf, petCap, petsOf, resetFreePlay, tricksOf, unlocksOf, writeSave, type DaySummary, type PlayerSave } from './save/save';
import { addMaterials, bondHas, bondLevels, emptyHome, fetchWish, getMaterial, pinnedProject, stillNeeds } from './sim/home';
import { icon } from './ui/icons';
import { districtLabel } from './ui/places';
import { interiorInfo, setInterior } from './ui/indoors';
import { homeRoomInfo, setHomeRoom, setPetStage, showHome } from './ui/home';
import { courierTheme, dayOutcome, localTip, newRun, openShop, ROUND, roundPlanOptions, runPets, setStory, settleDay, takeDawnKeepsake, takeDawnPick, takeDawnSafety, type RunState } from './sim/round';
import { RoundBar, setCourierPortraits, setDresser, showBriefing, showDawnKeepsake, showDawnPick, showNewRun, showRoundEnd, showRoundResults, showRoundLog, showRoundShop, showTitle, showStories, showWardrobe, type Closable } from './ui/round';
import { setStage } from './ui/wardrobe';
import { isPetKind, type PetKind, type ShopId } from './sim/content';
import { ShopPanel } from './ui/shop';
import { QuestLog, questView } from './ui/quests';
import { Button } from './sim/input';
import { getNpcDef, getParcelDef, getPetDef, parcelDefs } from './sim/content';
import { dayFraction, isGoldenHour } from './sim/day';
import { CARD_EVENTS, EVENTS, introDay, levelFor, planDay, SCALING, WEATHERS, type DayEvent, type DayPlan, type Weather } from './sim/dayplan';
import { initPhysics } from './sim/physics';
import { hashSeed, MAX_RANK, perksFor, stampDefs, type Perks } from './sim/stamps';
import type { ViewState } from './sim/view';
import { districtAt, level as baseLevel, regionMusic } from './sim/level';
import { animalDef, pageFull } from './sim/animals';
import type { DeliveryRecord } from './sim/world';
import { breakables, createWorld, letterboxOf, perksOf, smashAhead, teleportPlayer, TICK_DT, TICK_RATE, openShops, townNow, type WorldEvent } from './sim/world';
import { bottleStories, FIND_CHIME, findsLying, nearestFind } from './sim/finds';
import { Music, boing, fireworkPop, chime, findChime, hookZip, deliverJingle, dropBlip, pickupBlip, reactionSound, stepUp, sunsetTone, setSfxVolume, unlockAudio, type ReactionSound, type Situation } from './ui/audio';
import { Handoff } from './ui/handoff';
import { reactionFor } from './ui/reactions';
import { Hud, pressButton } from './ui/hud';
import { onEmptyTap } from './ui/gestures';
import { showEvening, showMorning, showNotice, showResults, type MorningUi } from './ui/screens';
import { injectStyles } from './ui/styles';
import { showStampGallery } from './ui/stampart';
import { closeStampDetail, installStampDetail } from './ui/stampdetail';
import { buzz, installUiSounds, lastBuzz, setHaptics } from './ui/feel';
import { createSettings, loadSettings } from './ui/settings';
import { MapPanel } from './ui/map';
import { DeliveryList, setColourSafe } from './ui/deliveries';
import { showTutorial, Tips } from './ui/tutorial';
import { firstMoves, forgetMoves, movesStage, setMovesAuto, setMoveStage } from './ui/moves';
import { Guide } from './ui/guide';
import { HOLD_TO_RETURN, PadNav } from './ui/padnav';
import type { QuestView as QuestViewT } from './ui/quests';
import { keyIs } from './input/keymap';
import { install, installHtml, registerServiceWorker, setupInstall, setupLandscape } from './ui/pwa';

/** Longest frame (s) the fixed-step loop catches up on; longer stalls (a background tab) are dropped. */
const MAX_CATCH_UP = 0.5;
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || Math.floor(Math.random() * 2 ** 31);
/** Free play's day: five minutes, like a round's days (the old 15-minute day was too long). */
const FREE_PLAY_SECONDS = 300;
const dayLength = Math.min(3600, Math.max(3, Number(params.get('day')) || FREE_PLAY_SECONDS));
const roomParam = params.get('room');
const parcelIds = (params.get('parcels') ?? '').split(',').filter((id) => parcelDefs.some((d) => d.id === id));
/** `?parcels=` gives the fixed M2–M4 test days (clear, no event, no drafts, nothing saved). */
const fixed = parcelIds.length > 0;
const forceWeather = WEATHERS.find((w) => w === params.get('weather')) as Weather | undefined;
const forceEvent = ([...EVENTS, ...CARD_EVENTS] as readonly string[]).includes(params.get('event') ?? '') ? (params.get('event') as DayEvent) : undefined;
/** M29 step 6: finds that have chimed (day seed, kind, which). */
const chimed = new Set<string>();
let wasOnLine = false;
const hookMark = new HookMark();
const passMark = new HookMark('pass-mark');

/** Kai's Pass in the air and not yet jumped for: a jump now catches it and bounces him. */
function passToCatch(state: { parcels: readonly ViewParcel[] }, me: ViewPlayer | undefined, can: boolean): ViewParcel | undefined {
  if (!me || !can || me.scene || me.mode !== 'grounded') return undefined;
  return state.parcels.find((q) => q.pass && q.flying && Math.hypot(q.pos.x - me.pos.x, q.pos.z - me.pos.z) < 3.5);
}
/** The day's crates and stalls that a barge or a roll breaks, worked out once a day. */
const crates = ((): ((plan: ViewState['plan']) => ReturnType<typeof breakables>) => {
  let of: ViewState['plan'] | undefined, list: ReturnType<typeof breakables> = [];
  return (plan) => { if (plan !== of) { of = plan; list = breakables(plan ? levelFor(plan) : baseLevel); } return list; };
})();
/** What to point at for the couriers' own moves (the hook has its own marker): a pass to jump for, a pet to bounce off, a wall to kick, a crate to roll through. */
function moveMark(state: ViewState, me: ViewPlayer | undefined, k: Perks | null): Mark | undefined {
  if (!me || !k || me.scene || state.day.phase !== 'playing') return undefined;
  const pass = passToCatch(state, me, k.pass >= 1);
  if (pass) return { kind: 'jump', ...pass.pos };
  // Going up with a double jump left, Jump is still that.
  const spare = k.canAirJump >= 1 && !me.airJumpUsed;
  if (k.leapfrog >= 1 && !me.frogWant && (me.vel.y < 0 || !spare)) {
    const pet = state.pets?.find((q) => q.owner === me.id && q.frog);
    if (pet) return { kind: 'jump', x: pet.pos.x, y: pet.pos.y + 0.6, z: pet.pos.z };
  }
  if (k.stayUp >= 1 && k.canWallKick >= 1 && !spare && (me.wallTime ?? 0) > 0 && (me.mode === 'airborne' || me.mode === 'gliding')) return { kind: 'kick', x: me.pos.x, y: me.pos.y + 1, z: me.pos.z };
  if (k.rollOn >= 1 && k.bargeTime > 0 && (me.roll ?? 0) >= ROLL.through) {
    const list = crates(state.plan);
    for (let d = 1; d <= 8; d++) {
      const b = smashAhead(list, (id) => state.broken?.includes(id) ?? false, me, true, false, d);
      if (b) return { kind: 'through', x: b.pos[0], y: b.pos[1] + b.size[1] / 2 + 0.3, z: b.pos[2] };
    }
  }
  return undefined;
}
/** M38: the day whose animal hint has been said. */
let hinted = -1;
const e2e = Boolean(import.meta.env.VITE_E2E);
/** M29 step 7: the first-days schedule (free play days 1–5); off for end-to-end runs and fixed days unless `?intro=1`. */
const introOn = params.get('intro') === '1' || (!e2e && !fixed);
/** M38: animals to meet and matchups in free play; off for end-to-end runs and fixed days unless `?wild=1`. */
const wildOn = params.get('wild') === '1' || (!e2e && !fixed);
const netKind = e2e ? params.get('net') : null;
const latencyMs = e2e ? Number(params.get('lat')) || 0 : 0;
const jitterMs = e2e ? Number(params.get('jit')) || 0 : 0;
const isGuest = Boolean(roomParam) && !(e2e && params.get('host') === '1');
/**
 * Rounds (M17) are the game: five 5-minute days and a shop between them. The endless day of M12–M16 is still
 * reached by URL: a co-op link (`?room=`, co-op is hidden for now), a fixed test day (`?parcels=`) or
 * `?mode=endless` (the older browser tests).
 */
/**
 * Story mode: `?story=<id>` opens it (the title's Story button goes there), and only then are its text, rules and screens fetched.
 * Solo only: with a room in the link it says so.
 */
const stories = import.meta.glob<{ default: unknown }>('./data/story/*.json');
const storyFile = stories[`./data/story/${params.get('story') ?? ''}.json`];
const storyMode = Boolean(storyFile) && !fixed;
const roundMode = !fixed && !roomParam && !storyMode && params.get('mode') !== 'endless';
setRoundWords(roundMode); // M30: Stamp text in stars for rounds, Warmth in free play
const roundLength = params.get('day') ? dayLength : ROUND.dayLength;

const randomRoom = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
/**
 * Free play is hidden: Town life takes its place, and will take over what is good in it. Nothing of it is removed:
 * `?mode=endless` still plays it, a co-op link still opens it, and `?free=1` puts its doors back on the title.
 */
const freeDoors = params.get('free') === '1';
const menuUrl = () => `${location.origin}${location.pathname}`;
const transportOpts = () => ({ net: netKind, latencyMs, jitterMs });

async function boot() {
  injectStyles();
  installUiSounds();
  installStampDetail();
  // Graphics PR 5: ?gallery=stamps (DEV and E2E builds) lays every Stamp out for review, over the game.
  if ((import.meta.env.DEV || import.meta.env.VITE_E2E) && new URLSearchParams(location.search).get('gallery') === 'stamps') showStampGallery(stampDefs);
  if (storyMode && roomParam) {
    showNotice('One courier for this one', 'Stories are for one courier for now. You can still do the rounds together.', 'Back to menu', () => { location.href = menuUrl(); }, 'story-solo');
    return;
  }
  await initPhysics();
  let story: StoryMode | null = null;
  let storyText: StoryContent | null = null;

  let save: PlayerSave = loadSave();
  const playerName = (params.get('name') || save.name || 'Courier').slice(0, 20);
  if (params.get('name')) save = { ...save, name: playerName };
  const profileOf = (s: PlayerSave): Profile => (story
    ? { rank: MAX_RANK, rankTest: false, look: lookOf(s, story.round().courier), unlocks: [], gear: [], pets: story.pets(), questsDone: [], round: story.round() }
    : fixed
    ? { rank: MAX_RANK, rankTest: false, look: lookOf(s) }
    : roundMode
    ? {
      // In a round everything in town is open and talks freely; the courier's verbs come from the run.
      // M19a: unlocked rares join the pool as `stamp:` unlocks.
      rank: MAX_RANK, rankTest: false, look: lookOf(s, s.run?.courier), unlocks: unlocksOf(s),
      gear: [...(s.run?.gear ?? [])], pets: [], questsDone: [],
      round: { courier: s.run?.courier ?? 'ronja', stamps: [...(s.run?.stamps ?? [])], skills: [...(s.run?.skills ?? [])], snacks: [...(s.run?.snacks ?? [])] },
    }
    : {
      // F2: free play keeps a persistent book; Stamps that stories unlocked join the pool like a round's.
      rank: s.rank, rankTest: s.rankTest, look: lookOf(s), unlocks: unlocksOf(s), gear: [...s.gear], pets: petsOf(s), tricks: tricksOf(s),
      questsDone: [...s.quests.done],
      free: { couriers: [...s.free.couriers], stamps: [...s.free.stamps], equipped: [...s.free.equipped], slots: FREE.slots, snacks: [...s.home.snacks] },
    });
  const seedFor = (dayNumber: number) => (dayNumber === save.town.day + 1 && params.get('seed') ? baseSeed : hashSeed(baseSeed, dayNumber));

  let session: Session;
  let host: HostSession | null = null;
  let guest: GuestSession | null = null;
  let dayNumber = save.town.day + 1;

  if (isGuest) {
    const transport = await createTransport(roomParam!, transportOpts());
    guest = new GuestSession(transport, { name: playerName, now: () => performance.now(), profile: profileOf(save) });
    session = guest;
  } else {
    // A story's own people are in the town from the start, so they have to be known before it is built.
    if (storyMode) { storyText = (await storyFile!()).default as StoryContent; (await import('./sim/story')).openBook(storyText); }
    const world = await createWorld(seedFor(dayNumber), 1, { dayLength: roundMode ? roundLength : dayLength, parcels: fixed ? parcelIds : ['cake'] });
    host = new HostSession(world, { name: playerName, profile: profileOf(save) });
    session = host;
  }

  /** F2: every 5th free-play day is a Festival (its weather, event and parcels), unless the URL forces the weather or event. */
  const festivalOpts = (n: number, rank: number) => {
    const f = fixed || forceWeather || forceEvent ? undefined : festivalFor(n, rank);
    return f ? { weather: f.weather, event: f.event, festival: { id: f.id, name: f.name, ...(f.onlyParcels ? { onlyParcels: f.onlyParcels } : {}) } } : { weather: forceWeather, event: forceEvent };
  };
  /** M27: who the house belongs to in free play (Wilma's bond bonus and collar if she is hired) and the pets in it. */
  const homeCourier = (s: PlayerSave) => (s.free.couriers.includes('wilma') ? 'wilma' : s.free.couriers[0] ?? localStorage.getItem('onni.courier') ?? 'ronja');
  const homePets = (s: PlayerSave): string[] => petsOf(s);
  const picked = taskDef(params.get('challenge') ?? undefined);
  const challenge = picked?.challenge && !roundMode ? picked : undefined;
  const makePlan = (n: number): DayPlan => {
    const profiles = host!.profiles;
    return planDay({
      seed: seedFor(n), players: host!.roster.length, dayNumber: n, restored: save.town.restored, lateMail: save.town.lateMail,
      // M29 step 7: a new courier's first five days bring one new thing each (end-to-end runs only with ?intro=1).
      ...(introOn ? { intro: introDay(n) } : {}),
      rankTests: profiles.filter((p) => p.profile.rankTest).map((p) => p.id),
      ...festivalOpts(n, Math.max(1, ...profiles.map((p) => p.profile.rank))),
      // The best courier in the room opens the districts.
      teamRank: Math.max(1, ...profiles.map((p) => p.profile.rank)),
      // Everyone brings the pets they chose (M13), as many as their rank and harness allow.
      pets: profiles.flatMap((p) => (p.profile.pets ?? []).filter(isPetKind).slice(0, petCap(p.profile.rank, p.profile.gear ?? [], p.profile.free?.couriers))
        .map((kind) => ({ owner: p.id, kind, ...(cleanTricks(p.profile.tricks)[kind] ? { trick: cleanTricks(p.profile.tricks)[kind]! } : {}) }))),
      trophies: save.meta.trophies,
      // M38: today may hold an animal you have not met, and the right one along pays a star.
      ...(wildOn ? { known: Object.keys(save.animals) as PetKind[], paws: true } : {}),
      // M27: free play has the evening at home: route finds and thank-you gifts, and the pets' bonds.
      finds: true, bonds: bondLevels(save.home, homePets(save)),
      // M39: a district challenge is its own day, with every district's gate open.
      ...(challenge ? { task: challenge.id, teamRank: MAX_RANK, restored: [...save.town.restored, ...baseLevel.districts.flatMap((d) => (d.requires ? [d.requires] : []))] } : {}),
      // M28: tonight's pet fetch wish: a wished find is always on the day.
      ...(() => { const w = fetchWish(n, homePets(save)); return w ? { fetch: w.mat } : {}; })(),
    });
  };
  const forecastFor = (n: number) => {
    const p = planDay({ seed: seedFor(n), players: 1, ...festivalOpts(n, save.rank), ...(introOn ? { intro: introDay(n), teamRank: Math.max(1, save.rank) } : {}) });
    return { weather: p.weather, event: p.event, ...(p.festival ? { festival: p.festival.name } : {}) };
  };
  /** Solo gets the cake and soup; a sofa needs two couriers, so it only appears with a friend. */
  const fixedParcels = (couriers: number) => (parcelIds.length ? parcelIds : couriers > 1 ? ['cake', 'soup', 'sofa'] : ['cake', 'soup']);

  // Guests join by link and never press Start, so unlock audio on the first interaction.
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, unlockAudio, { once: true });
  const music = new Music();

  const assets = await loadAssets();
  const touch = isTouchDevice();
  if (touch) document.body.classList.add('touch');
  // Phones and tablets skip post-processing and shadows and render at most 1.5x DPR (`?fx=1` forces them on).
  const quality = params.get('fx') === '1' || (!e2e && !touch && params.get('fx') !== '0') ? 'high' : 'low';
  const savedStyle = params.get('style') ?? localStorage.getItem('onni.style') ?? DEFAULT_STYLE;
  const renderer = createRenderer(document.body, { assets, style: savedStyle, quality, maxPixelRatio: touch ? 1.5 : 2, mobile: touch });
  const input = new InputManager();
  const stored = loadSettings({ seeThrough: true, style: savedStyle, volume: 0.6, reduceMotion: false, sfx: 0.8, haptics: true });
  // See-through walls default to on: once, turn it on for players whose stored setting predates the default.
  if (!stored.seeDefault) { stored.seeThrough = true; stored.seeDefault = true; localStorage.setItem('onni.settings', JSON.stringify(stored)); }
  // The wardrobes' live courier (title and evening).
  try { setStage((cv, o) => renderer.turntable(cv, o)); } catch (err) { console.warn('turntable', err); }
  // "How Wilma moves": opens by itself the first time a courier or a subclass is taken; in browser tests only with `?moves=1`.
  setMoveStage((cv, courier, look, onPress) => renderer.moveStage(cv, courier, look, onPress), () => input.lastDevice, (courier) => lookOf(save, courier));
  setMovesAuto(!e2e || params.get('moves') === '1');
  // The evening at home's live pets.
  setPetStage((cv, kind, courier, slot) => renderer.petStage(cv, kind, courier, slot));
  // M27: the Home screen's 3D room (`?room=0` keeps the flat slot grid).
  if (params.get('room') !== '0') { setHomeRoom((cv, slots, pets, lived) => renderer.homeRoom(cv, slots, pets, lived)); setInterior((cv, art, keeper, lived) => renderer.interior(cv, art, keeper, lived)); }
  let roundScreen: 'title' | 'run' | 'shop' | null = roundMode ? 'title' : null;
  const settings = createSettings(STYLES, { ...stored, style: renderer.style.id }, {
    onSeeThrough: (on) => renderer.setSeeThrough(on),
    onStyle: (id) => { renderer.setStyle(id); localStorage.setItem('onni.style', id); },
    onVolume: (v) => music.setVolume(v),
    onSfx: (v) => setSfxVolume(v),
    onHaptics: (on) => setHaptics(on),
    // Graphics PR 9: menu and HUD size, and colour-blind-safe delivery colours.
    onUiScale: (k) => document.documentElement.style.setProperty('--ui-scale', String(k)),
    onColourSafe: (on) => setColourSafe(on),
    onReduceMotion: (on) => { renderer.setReduceMotion(on); document.body.classList.toggle('reduce-motion', on); },
    // PWA: the Install button in Settings → Game.
    installHtml, onInstall: () => { void install(); },
    // Quit to title mid-round: the run is already saved (each dawn, shop visit and purchase), so today restarts; a fresh load shows the title with Continue.
    canQuit: () => roundMode && roundScreen !== 'title',
    onQuitToTitle: () => location.reload(),
    onTutorial: () => { showTutorial(input.lastDevice); },
    guideOn: () => !Guide.isOff(),
    onGuide: (on) => { Guide.setOn(on); guide.enabled = on && (!e2e || params.get('guide') === '1'); },
    onGuideReplay: () => { Guide.replay(); forgetMoves(); guide.enabled = !e2e || params.get('guide') === '1'; },
    // Balancing pass: the last rounds, to copy into a play-test report (save v11).
    onRoundLog: () => { document.getElementById('round-log')?.remove(); showRoundLog(save.meta.roundLog, () => {}); },
  });
  // PWA (mobile): offline and installable; landscape only on touch screens.
  registerServiceWorker();
  setupLandscape();
  setupInstall(() => settings.redraw());
  const handoff = new Handoff();
  input.freeLook = true;
  // The camera (always free): clicking the game captures the mouse (pointer lock), then moving it looks around; Esc frees
  // it. Right-drag also orbits without capturing; the wheel zooms.
  const canvas = document.querySelector('canvas')!;
  window.addEventListener('contextmenu', (e) => { if (e.target === canvas) e.preventDefault(); });
  canvas.addEventListener('mousedown', () => {
    if (!touch && !uiOpen() && document.pointerLockElement !== canvas) void canvas.requestPointerLock?.()?.catch?.(() => {});
  });
  window.addEventListener('mousemove', (e) => {
    if ((document.pointerLockElement === canvas || (e.buttons & 2))) renderer.follow.orbit(-e.movementX * 0.005, e.movementY * 0.004);
  });
  window.addEventListener('wheel', (e) => renderer.follow.dolly(e.deltaY > 0 ? 1.08 : 1 / 1.08), { passive: true });
  const touchUi = touch ? new TouchControls() : null;
  if (touchUi) input.attachTouch(touchUi);
  const hud = new Hud();
  // Onboarding: one-time tips (not in the e2e build, which drives the game with its own scripts).
  const tips = new Tips();
  tips.enabled = !e2e || params.get('tutorial') === '1';
  hud.onTip = (id, vars) => tips.show(id, vars);
  // F3: guided steps (first plays); off in tests unless `?tutorial=1`, and when the player turned them off.
  const guide = new Guide();
  guide.enabled = (e2e ? params.get('guide') === '1' : true) && !Guide.isOff() && !storyMode; // a story says itself what to do
  // Walk-in shops (M13): buying changes the save (and, through the profile, what the host knows).
  const shop = new ShopPanel((s) => persist(s));
  // Quests (M14): the log (Tab / 📜), and the ! and ? over townsfolk.
  const questLog = new QuestLog();
  let questFrame = 0;
  let questMarks: QuestViewT = { marks: new Map(), spots: [], story: new Set() };
  // The map (M / Back) and controller navigation of every menu (ui/padnav.ts).
  const map = new MapPanel();
  // Every parcel you answer for, with an arrow to each recipient (play test after M14). R / D-pad ▲ follows the next.
  const deliveries = new DeliveryList();
  let draftWaiting = false;
  let shinyAt = -Infinity;
  const pinChip = document.createElement('div');
  pinChip.id = 'pin-chip'; pinChip.hidden = true;
  document.body.appendChild(pinChip);
  // M28: phones get a Map button (no M key, no Back button there); the today chip opens the map too.
  const mapBtn = document.createElement('button');
  mapBtn.id = 'map-btn'; mapBtn.className = 'ui btn tiny'; mapBtn.innerHTML = icon('map'); mapBtn.title = 'Map'; mapBtn.style.display = 'none';
  if (touch) document.body.appendChild(mapBtn);
  mapBtn.addEventListener('click', () => map.toggle());
  pinChip.addEventListener('click', () => map.toggle());
  const petName = (kind: string) => (isPetKind(kind) ? getPetDef(kind).name.toLowerCase() : kind);
  /** M28: what today gathers toward (host and solo only: the bag is the host's): tonight's pet wish and the pinned project. */
  const today = (state: ViewState) => {
    if (!host || !state.plan?.finds) return null;
    const mine = host.world.state.bag.filter((b) => b.playerId === session.localId).map((b) => b.kind);
    const fetch = fetchWish(dayNumber, homePets(save));
    const pin = save.home.pinned ? pinnedProject(save.home.pinned) : undefined;
    const have: Record<string, number> = { ...save.home.mats };
    for (const k of mine) have[k] = (have[k] ?? 0) + 1;
    const needs = pin ? stillNeeds(pin.id, have) : [];
    if (!fetch && !pin) return null;
    return { fetch, gotFetch: Boolean(fetch && mine.includes(fetch.mat)), pin, needs, mine };
  };
  const flashChip = () => { pinChip.classList.remove('flash'); void pinChip.offsetWidth; pinChip.classList.add('flash'); };
  hud.gatherNote = (kind) => {
    const t = session.started ? today(session.view(1).state) : null;
    if (!t) return '';
    if (t.fetch?.mat === kind && t.mine.filter((k) => k === kind).length === 1) { flashChip(); return `🐾 for your ${petName(t.fetch.pet)}'s wish!`; }
    const need = t.needs.find(([k]) => k === kind);
    if (need && t.pin) {
      const [, h, n] = need;
      const owned = (save.home.mats[kind] ?? 0) + t.mine.filter((k) => k === kind).length;
      if (owned <= n) { flashChip(); return h >= n ? `📌 enough for the ${t.pin.name.toLowerCase()}!` : `📌 ${n - h} more for the ${t.pin.name.toLowerCase()} (${h}/${n})`; }
    }
    return '';
  };
  // R: a tap follows the next parcel; held for a second, the followed one goes back to its sender (play test after M15).
  let rDown: number | null = null, rTimer = 0;
  const giveBack = () => { const uid = deliveries.followed; if (uid !== null && deliveries.canReturn(uid)) window.dispatchEvent(new CustomEvent('onni:return', { detail: uid })); };
  window.addEventListener('keydown', (e) => {
    if (!keyIs(e.code, 'follow') || e.repeat || e.target instanceof HTMLInputElement) return;
    rDown = performance.now();
    rTimer = window.setTimeout(() => { rDown = null; giveBack(); }, HOLD_TO_RETURN * 1000);
  });
  window.addEventListener('keyup', (e) => {
    if (!keyIs(e.code, 'follow') || rDown === null) return;
    clearTimeout(rTimer); rDown = null;
    deliveries.cycle();
  });
  const topSheet = () => { const top = [...document.querySelectorAll<HTMLElement>('.ui.screen')].at(-1); return top?.id.startsWith('tw-') ? top : null; };
  const uiLayers = [
    // Play test after A7: the Stamp pop-up sits over everything (the Album, the shop, a pick) and takes the pad first.
    { root: () => document.getElementById('stamp-detail'), close: () => { closeStampDetail(); } },
    // "How Wilma moves" sits over the courier select, the dawn pick, the shop or the day itself.
    { root: () => document.getElementById('moves'), close: () => document.getElementById('mv-x')?.click() },
    // Settings draws over every screen (the title page, the shop), so it takes the pad before them.
    { root: () => (settings.panel.classList.contains('show') ? settings.panel : null), close: settings.close },
    // UX PR 3: the Tomorrow dialog sits over the shop and takes the controller first.
    { root: () => document.getElementById('tomorrow'), close: () => document.getElementById('tmr-back')?.click() },
    // Naming an animal just won over: B keeps it as it is.
    { root: () => document.getElementById('fb-ask'), close: () => document.getElementById('fb-ask-ok')?.click() },
    // Play test: a card of Town life opened in a house or at home (somebody to talk to, an hour's work, the kettle) lies over
    // that screen. The last one opened takes the controller, or its buttons can't be reached.
    { root: topSheet, close: () => topSheet()?.querySelector<HTMLElement>('[data-back]')?.click() },
    // The evening at home sits over the post-office shop (both are screens): it takes the controller first; B goes back.
    { root: () => document.getElementById('home'), close: () => document.getElementById('home-done')?.click() },
    // B on a screen presses its Back button, if it has one (UX PR 1: the new-run screen had no way back on a pad).
    { root: () => document.querySelector<HTMLElement>('.ui.screen'), close: () => document.querySelector<HTMLElement>('.ui.screen [data-back]')?.click() },
    { root: () => (map.isOpen ? map.el : null), close: () => (map.isBoard ? MapPanel.closeBoard() : map.toggle(false)) },
    { root: () => (shop.isOpen ? document.getElementById('shop') : null), close: () => shop.close() },
    { root: () => (questLog.isOpen ? document.getElementById('questlog') : null), close: () => questLog.toggle(false) },
  ];
  // Play test: a tap on empty screen closes the Dispatch board, the map, the quest log or the shop, or else moves a chat on
  // (the first reply when it asks for one). Never the Stamp pick: that one waits for a card.
  onEmptyTap(() => ({ board: map.isBoard, map: map.isOpen && !map.isBoard, quests: questLog.isOpen, shop: shop.isOpen, chat: hud.chat }), (was, t) => {
    const inside = (el: HTMLElement | null) => Boolean(el && t && el.contains(t));
    if (was.board) { if (!inside(map.el)) MapPanel.closeBoard(); return; }
    if (was.map) { if (!inside(map.el)) map.toggle(false); return; }
    if (was.shop) { if (t === document.getElementById('shop')) shop.close(); return; }
    if (was.quests) { if (!inside(document.getElementById('questlog'))) questLog.toggle(false); return; }
    if (was.chat === 'choose') pressButton(Button.PICK1);
    else if (was.chat === 'next') pressButton(Button.INTERACT);
  });
  const padNav = new PadNav(uiLayers, {
    settings: settings.toggle,
    map: () => map.toggle(),
    // D-pad ▼ is also Skip on the Stamp choice: it must not open the quest log then.
    questLog: () => { if (story) story.togglePage(); else if (!draftWaiting && document.getElementById('quest-btn')?.style.display !== 'none') questLog.toggle(); },
    seeThrough: settings.toggleSee,
    zoom: (f) => renderer.follow.dolly(f),
    follow: () => { if (!draftWaiting) deliveries.cycle(); },
    giveBack: () => { if (!draftWaiting) giveBack(); },
  });
  // While the mouse is captured for the camera, clicks never reach the page: a menu, the Tomorrow dialog or any screen
  // that opens over the game would be dead to the mouse until Esc. Give the cursor back whenever one is open.
  const uiOpen = () => uiLayers.some((l) => l.root());
  window.setInterval(() => { if (document.pointerLockElement && uiOpen()) document.exitPointerLock(); }, 100);
  hud.setPurse(save.coins);
  const fade = document.createElement('div');
  fade.id = 'fade';
  fade.className = 'ui';
  document.body.appendChild(fade);

  // The sim is cheap (well under 1 ms a tick), so slow frames catch up: the day clock keeps real time down to
  // about 2 fps instead of slowing whenever rendering drops below 12 fps.
  const menuOpen = () => Boolean(story?.open) || Boolean(document.getElementById('moves')) || Boolean(document.getElementById('fb-ask')) || settings.panel.classList.contains('show') || (map.isOpen && !map.isBoard) || Boolean(shop.isOpen);
  let upWas = 0;
  let drawnSize = 0;
  let onTick: (() => void) | null = null; // dev/e2e probe: runs after every sim tick
  const loop = createFixedLoop(() => {
    session.tick((t) => {
      // Play test after A7: with a menu open the courier waits (and in solo, the day): no movement or buttons reach
      // the sim, only AWAY.
      if (menuOpen()) { input.sample(t, renderer.follow.yawTarget); return { tick: t, moveX: 0, moveZ: 0, buttons: Button.AWAY }; }
      const f = input.sample(t, renderer.follow.yawTarget);
      // The Dispatch board is worked with Send alone: a click on it is no throw, and Q sets nothing down.
      return guide.filter(map.isBoard ? { ...f, moveX: 0, moveZ: 0, buttons: f.buttons & Button.SEND } : f);
    });
    onTick?.();
  }, TICK_DT, Math.ceil(MAX_CATCH_UP / TICK_DT));

  // ---- Morning screen / lobby ------------------------------------------------------------------
  let roomOpen = false;
  const openMorning = (n: number, first: boolean): MorningUi => showMorning({
    role: isGuest ? 'guest' : 'host',
    dayNumber: fixed ? undefined : n,
    save: fixed ? null : save,
    forecast: fixed ? null : forecastFor(n),
    parcelName: fixed
      ? (parcelIds.length ? parcelIds : ['cake', 'soup']).map((id) => parcelDefs.find((d) => d.id === id)!.name.toLowerCase()).join(', ')
      : `${SCALING[Math.max(1, session.roster.length)]!.parcels} parcels${session.roster.length < 4 ? ' (more with friends)' : ''}`,
    dayMinutes: Math.round((dayLength / 60) * 10) / 10,
    ...(!fixed && !isGuest ? { giftGivers: (makePlan(n).giftGivers ?? []).map((id) => getNpcDef(id).name) } : {}),
    ...(!fixed && !isGuest ? (() => {
      const w = fetchWish(n, homePets(save)), m = w ? getMaterial(w.mat) : undefined;
      return w && m ? { fetchWish: `Your ${petName(w.pet)} wishes for <b>${m.icon} ${m.name.toLowerCase()}</b> tonight <span class="muted">${w.where ? `(${districtLabel(w.where)} has plenty)` : '(a gift-giver may give you some)'}. Bring one home for a big bond boost.</span>` } : {};
    })() : {}),
    ...(!fixed && !roomParam && !isGuest ? { onRounds: () => { location.href = menuUrl(); } } : {}),
    onInvite: host && !roomOpen && first ? async () => {
      const room = roomParam ?? randomRoom();
      host!.attach(await createTransport(room, transportOpts()));
      roomOpen = true;
      return `${menuUrl()}?room=${room}`;
    } : undefined,
  });
  const noMorning: MorningUi = { done: new Promise<void>(() => {}), start: () => {}, setRoster: () => {}, setStatus: () => {} };
  let morning = roundMode || storyMode ? noMorning : openMorning(dayNumber, true);
  const startFirstDay = () => {
    unlockAudio();
    if (host) host.start(fixed ? fixedParcels(host.roster.length) : { plan: makePlan(dayNumber) });
    last = performance.now();
  };
  void morning.done.then(startFirstDay);

  if (host && e2e && params.get('host') === '1' && roomParam) {
    // E2E: open the room immediately so a second page can join.
    roomOpen = true;
    void createTransport(roomParam, transportOpts()).then((t) => host!.attach(t));
  }
  if (guest) morning.setStatus('Connecting to the post office…');

  if (import.meta.env.DEV || e2e) {
    (window as unknown as Record<string, unknown>).__onni = {
      moves: movesStage,
      session, input, fps: 0,
      renderInfo: () => renderer.stats(),
      breakdown: () => renderer.breakdown(),
      toggle: (i: number, on: boolean) => renderer.toggle(i, on),
      shadows: (on: boolean) => renderer.shadows(on),
      courierInfo: (id?: number) => renderer.courierInfo(id ?? session.localId),
      moodOf: (npcId: string) => renderer.moodOf(npcId),
      petInfo: () => renderer.petInfo(),
      /** M27: a pet on its own little stage in `canvas` (the Home pets tab's view; for screenshots). */
      petStage: (cv: HTMLCanvasElement, kind: PetKind, courier = 'wilma', slot = 0) => renderer.petStage(cv, kind, courier, slot),
      /** M27: the open Home screen's room (models placed, pets), or null. */
      homeRoom: () => homeRoomInfo(),
      sky: () => ({ bursts: renderer.fireworks, up: renderer.follow.skyward }),
      /** Town life: the house you are in (who is there, what is on show), or null. */
      interior: () => interiorInfo(),
      /** M27: open Home on its own with a made-up room (screenshots): pets by kind, pieces by slot. */
      homeDemo: (pets: string[] = ['corgi'], placed: Record<string, string> = {}) => {
        const home = { ...emptyHome(), placed: { ...placed }, owned: Object.fromEntries(Object.values(placed).map((f) => [f, 1])) };
        const ui = showHome({ home, evening: 'demo', courier: 'wilma', snacks: [], pets, onChange: () => {}, onClose: () => ui.close() });
        return ui;
      },
      decorInfo: () => renderer.decorInfo(),
      trophyInfo: () => renderer.trophyInfo(),
      /** Streamed regions (M15): state per region and GPU memory. */
      regions: () => renderer.regions(),
      set onTick(f: (() => void) | null) { onTick = f; },
      camera: () => ({ talking: renderer.follow.talking, eye: renderer.follow.camera.position.toArray(), yaw: renderer.follow.yawTarget, free: renderer.follow.free, locked: document.pointerLockElement === canvas }),
      device: () => input.lastDevice,
      /** Graphics PR 3: post a note as the game would, and where the local courier is on screen. */
      notify: (html: string, ms?: number, priority?: 'critical' | 'normal' | 'low', merge?: string) => hud.toast(html, ms, priority, merge),
      /** M29: post a whisper (the quiet message over the courier). */
      whisper: (html: string, ms?: number) => hud.whisper(html, ms),
      followed: () => deliveries.followed,
      /** Graphics PR 4: the last haptic pattern sent (a test can't feel the buzz). */
      lastBuzz: () => lastBuzz,
      get world() { return host?.world; },
      view: () => session.view(1).state,
      level: baseLevel,
      save: () => save,
      /** The round in progress (M17). */
      run: () => run,
      /** The hand-off (M16): camera punch-ins so far and the music playing. */
      handoff: () => ({ punches: renderer.follow.punches, music: music.situation, swell: music.swelling }),
      /** The local courier's quest marks and spots (M14). */
      quests: () => { const v = questView(session.view(1).state, session.localId, { done: save.quests.done }); return { marks: Object.fromEntries(v.marks), spots: v.spots }; },
      teleport: (x: number, y: number, z: number, id = 0) => { if (host) teleportPlayer(host.world, id, { x, y, z }); },
      /** M22: where a townsperson's letterbox is (Ronja's post slot). */
      letterbox: (npcId: string) => letterboxOf(baseLevel, npcId),
      /** Where the townsfolk are now, or at `tick` (M11 routines). */
      folk: (tick?: number) => { const v = session.view(1).state; return townNow(baseLevel, v.plan, (tick ?? v.tick) / TICK_RATE, v.day.dayLength).folk; },
      net: () => ({
        phase: guest?.phase, localId: session.localId, roster: session.roster, day: session.day,
        predictor: guest?.prediction ? { soft: guest.prediction.softCorrections, hard: guest.prediction.hardCorrections, maxError: guest.prediction.maxError, pos: guest.prediction.state.pos } : null,
        snapshots: guest?.snapshotsReceived, resyncs: guest?.resyncs, queues: host?.queueStats,
      }),
    };
  }

  /** Which music fits now (M16): the morning screen, night, the shop, Fog Point, golden hour, a festival, snow, the afternoon, town. */
  let popped = 0;
  const situationOf = (state: ViewState): Situation => {
    if (!session.started) return 'title';
    if (roundScreen === 'shop') return 'shop';
    if (story?.chasing) return 'chase';
    if (roundScreen === 'title') return 'title';
    if (state.day.phase === 'ended') return 'night';
    if (shop.isOpen) return 'shop';
    const me = state.players.find((p) => p.id === session.localId);
    const music = me ? regionMusic(me.pos.x, me.pos.z) : null; // R0: a region's own tune (regions.json)
    if (music) return music as Situation;
    // Town life: the band that you paid for, as far as it can be heard.
    const band = me && state.plan?.story?.blocks?.find((b) => b.kind === 'band');
    if (band && Math.hypot(me.pos.x - band.pos[0], me.pos.z - band.pos[2]) < 24) return 'festival';
    const f = dayFraction(state.tick, state.day.dayLength);
    if (isGoldenHour(f, state.plan?.goldenFraction)) return 'golden';
    if (state.plan?.event === 'market' || state.plan?.event === 'lantern_market') return 'festival';
    if (state.plan?.weather === 'snow') return 'snow';
    return f >= 0.55 ? 'busy' : 'town';
  };
  const onEvent = (e: WorldEvent, state: ViewState) => {
    if (e.type === 'goldenHour') { chime(); hud.showGoldenBanner(!storyMode); music.setGolden(true); if (!storyMode) window.setTimeout(() => tips.show('golden'), 4800); }
    else if (e.type === 'stamp' && e.playerId === session.localId) {
      hud.flyPick(e.stampId);
      // Taken a subclass in the middle of a day: what changed, once (the day waits: menuOpen).
      const taken = roundMode ? getStampDef(e.stampId) : undefined;
      if (taken?.subclass && taken.courier && taken.style) firstMoves(taken.courier, taken.style);
      // F2: a free-play pick goes into the saved book (an upgrade swaps the copy it replaces).
      if (!roundMode && !fixed && save.free) {
        const stamps = [...save.free.stamps];
        const at = e.replaces ? stamps.indexOf(e.replaces) : -1;
        if (at >= 0) stamps.splice(at, 1, e.stampId); else stamps.push(e.stampId);
        // An upgrade keeps its copy's place in play; a new Stamp is equipped if the sim found a slot for it.
        const equipped = e.replaces ? save.free.equipped.map((x) => (x === e.replaces ? e.stampId : x)) : e.equipped ? [...save.free.equipped, e.stampId] : [...save.free.equipped];
        const got = collect({ ...save.free, stamps, equipped }, e.stampId);
        persist({ ...save, coins: save.coins + got.coins, free: got.free });
        if (got.coins) hud.toast(`📚 Collection milestone: ${got.free.collected.length} Stamps! <span class="muted">+${got.coins} 🪙${got.keepsake ? ` · Keepsake: ${getStampDef(got.keepsake).name}` : ''}</span>`, 3600);
      }
    }
    else if (e.type === 'skip' && e.playerId === session.localId && !roundMode && !fixed) extraToday += e.coins; // F2: a skipped or duplicate Stamp pays at once
    else if (e.type === 'pickup') { pickupBlip(); if (e.playerId === session.localId) buzz('pickup'); }
    else if (e.type === 'drop' || e.type === 'throw') dropBlip();
    else if ((e.type === 'scatter' || e.type === 'smash') && e.playerId === session.localId) buzz('drop');
    else if (e.type === 'catch' || e.type === 'petFetch') pickupBlip();
    else if (e.type === 'leapfrog') { boing(); if (e.playerId === session.localId) buzz('pickup'); }
    else if (e.type === 'delivered') {
      deliverJingle(e.record.stars, e.record.streak ?? 0);
      // The hand-off (M16): your own deliveries get the stamp; everyone's recipient reacts.
      if (e.record.playerId === session.localId) { handoff.show(e.record); buzz('deliver'); window.setTimeout(() => tips.show('delivered'), 3200); walked(e.record, state); }
      const sound = reactionFor(getParcelDef(e.record.defId)).sound as ReactionSound;
      window.setTimeout(() => reactionSound(sound), 260);
    }
    else if (e.type === 'task' && (e.what === 'passed' || e.what === 'failed')) taskOver(e.what === 'passed');
    else if (e.type === 'befriend' && e.playerId === session.localId) {
      const next = meetAnimal(save, e.kind, dayNumber, animalDef(e.kind)!.district);
      if (next) {
        persist(next); findChime(); buzz('pickup');
        hud.toast(`🐾 <b>${getPetDef(e.kind).name}</b> is with you.`, 3200);
        askName(e.kind, (name) => persist(nameAnimal(save, e.kind, name)));
      }
    }
    else if (e.type === 'sunset') { sunsetTone(); music.setGolden(false); shop.close(); }
    else if (e.type === 'shop' && e.playerId === session.localId && !fixed) { pickupBlip(); bankTips(state); shop.show(e.shopId as ShopId, save); }
    hud.onEvent(e, session.localId, state);
    renderer.onEvent(e, state, session.localId);
  };

  // ---- End of day: results, save, evening, next day ---------------------------------------------
  let seen = 0, endedAt = 0, resultsShown = false, noticeShown = false, rosterKey = '', dayKey = session.day, saved = false;
  let overlays: { close: () => void }[] = [];
  let summary: DaySummary | null = null;
  // F2: free-play tips are spendable the moment they are earned. Opening a shop banks today's tips into the save
  // (`banked` is how much of today's earnings is already in `save.coins`); the evening adds only the rest.
  let banked = 0, extraToday = 0;
  const earnedToday = (state: ViewState) => extraToday + state.deliveries.reduce((a, d) => a + d.tip, 0)
    + state.quests.records.filter((r) => r.playerId === session.localId).reduce((a, r) => a + r.coins, 0);
  const bankTips = (state: ViewState) => {
    const more = earnedToday(state) - banked;
    if (roundMode || fixed || more <= 0) return;
    banked += more;
    persist({ ...save, coins: save.coins + more });
  };
  const persist = (s: PlayerSave) => {
    save = s;
    writeSave(s);
    if (!roundMode) hud.setPurse(s.coins - banked); // a round's coins are the run's (set at each dawn)
    shop.setSave(s);
    const prof = profileOf(s);
    host?.setLocalProfile(prof);
    guest?.setProfile(prof);
  };
  /** M39: a district challenge is over — the postmark, or another go. A round's task only says how it went. */
  const taskOver = (passed: boolean): void => {
    if (!challenge) { hud.toast(passed ? '🎉 <b>Done!</b>' : '🌊 Not enough saved this time.', 3200); return; }
    if (passed) persist(addPostmark(save, challenge.id));
    findChime();
    window.setTimeout(() => showNotice(passed ? '📮 A postmark for your satchel' : 'Not this time',
      passed ? `${challenge.name} is passed.` : `${challenge.name} can be tried again whenever you like.`,
      passed ? 'Back to the town' : 'Try again',
      () => { location.href = passed ? `${menuUrl()}?mode=endless` : location.href; }, 'task-over'), 1800);
  };
  /** M38: what a delivery writes in the field book, and the word for a good match. */
  const walked = (record: DeliveryRecord, state: ViewState) => {
    if (storyMode) return; // a story writes nothing but its own slot
    const along = state.pets.filter((q) => q.owner === session.localId).map((q) => q.kind);
    if (!along.length || !state.plan) return;
    if (record.paws) hud.toast(`🐾 Just the right paws! <b>+1 ★</b> <span class="muted">${(save.animals[record.paws]?.name || getPetDef(record.paws).name)}</span>`, 2600);
    const npc = baseLevel.npcs.find((n) => n.id === record.npcId), before = save.animals;
    persist(recordOuting(save, along, {
      day: state.plan.round ? state.plan.round.day : dayNumber, weather: state.plan.weather, golden: record.golden,
      district: npc ? districtAt(npc.pos[0], npc.pos[2]) : 'harbour', what: getParcelDef(record.defId).name, to: getNpcDef(record.npcId).name,
    }, record.taught ? undefined : record.paws));
    // M41: a page just filled: that animal can teach now.
    for (const k of new Set(along)) if (save.animals[k] && pageFull(save.animals[k]!) && !(before[k] && pageFull(before[k]!))) {
      hud.toast(`📖 ${save.animals[k]!.name || getPetDef(k).name}'s page is full! <span class="muted">It can teach another animal its trick: see the field book.</span>`, 4500);
    }
  };
  const saveDay = (state: ViewState) => {
    if (saved || fixed || storyMode || !state.plan) return;
    saved = true;
    const r = applyDay(save, state, session.localId, Boolean(host));
    summary = r.summary;
    r.save.coins += extraToday - banked; // skips and payouts count; tips banked at a shop are already in
    r.save.free.delivered += state.deliveries.filter((d) => d.playerId === session.localId).length;
    // M27: what the day gave goes in Home's bag (host and solo), and the Snacks not eaten stay in the pockets.
    if (host) addMaterials(r.save.home, host.world.state.bag.filter((b) => b.playerId === session.localId).map((b) => b.kind));
    const meNow = state.players.find((p) => p.id === session.localId);
    if (meNow?.snacks) r.save.home.snacks = [...meNow.snacks];
    banked = 0; extraToday = 0;
    persist(r.save);
  };
  const resetDay = () => {
    for (const o of overlays) o.close();
    overlays = [];
    seen = 0; endedAt = 0; resultsShown = false; saved = false; summary = null;
    fade.classList.remove('on');
    dayKey = session.day;
    last = performance.now();
  };
  const nextDay = () => {
    for (const o of overlays) o.close();
    overlays = [];
    dayNumber = save.town.day + 1;
    morning = openMorning(dayNumber, false);
    void morning.done.then(async () => {
      await host!.nextDay(makePlan(dayNumber), dayLength);
      resetDay();
    });
  };
  const showEndOfDay = (state: ViewState) => {
    if (story) { story.ended(); return; }
    if (roundMode) { endRoundDay(); return; }
    saveDay(state);
    if (fixed) {
      const root = showResults(state, () => {
        if (guest) { location.href = menuUrl(); return; }
        const u = new URL(location.href);
        u.searchParams.set('seed', String(Math.floor(Math.random() * 2 ** 31)));
        u.searchParams.delete('room');
        location.href = u.toString();
      }, guest ? 'Back to menu' : 'Play again');
      overlays.push({ close: () => root.remove() });
      return;
    }
    const root = showResults(state, () => {
      root.remove();
      let homeUi: { close: () => void } | null = null;
      const eve = showEvening({
        save, summary: summary!, host: Boolean(host), onChange: persist,
        onNext: () => { homeUi?.close(); homeUi = null; nextDay(); }, nextLabel: host ? 'Next day' : '',
        // M27: the evening at home (host and solo): spend tonight's points, then back to the post office.
        ...(host ? { onHome: () => {
          if (homeUi) return;
          homeUi = showHome({
            home: save.home, evening: `free:${save.town.day}`, courier: homeCourier(save), snacks: save.home.snacks, pets: homePets(save),
            onChange: () => persist({ ...save }),
            onClose: () => { homeUi?.close(); homeUi = null; },
          });
        } } : {}),
      });
      if (guest) eve.setStatus('Waiting for the host to start the next day…');
      overlays.push(eve);
    });
    overlays.push({ close: () => root.remove() });
  };

  // ---- Rounds (M17): title → new run → dawn → day → results → shop → … → round end ---------------
  let run: RunState | null = roundMode ? save.run ?? null : null;
  let screen: Closable | null = null;
  /** Which round screen is up (null: a day is being played). */
  const roundBar = new RoundBar();
  const show = (c: Closable, which: 'title' | 'run' | 'shop' = 'run') => { screen?.close(); screen = c; roundScreen = which; };
  /** Keep the run in the save (each dawn and each shop visit, and every purchase). */
  const saveRun = () => { const { run: _old, ...rest } = save; persist(run ? { ...rest, run } : rest); };
  const toTitle = () => {
    run = save.run ?? null;
    applyTheme();
    const notice = save.notice;
    renderer.warmParcelShots();
    try { setCourierPortraits(renderer.portraits()); } catch (err) { console.warn('courier portraits', err); }
    try { setDresser((c, l) => renderer.dressed(c, l)); } catch (err) { console.warn('try-on', err); }
    show(showTitle({
      save, onNew: newRunScreen, onStory: storiesScreen, onTown: (id) => { location.href = `${menuUrl()}?story=${id}`; }, onSettings: settings.toggle, onHelp: () => { showTutorial(input.lastDevice); },
      onWardrobe: () => show(showWardrobe(save, persist, toTitle), 'title'),
      ...(freeDoors ? {
      onFreePlay: () => { location.href = `${menuUrl()}?mode=endless`; }, onResetFree: () => { persist(resetFreePlay(save)); toTitle(); },
      // M27: the house from the title: craft and arrange any time (no evening points needed).
      onHome: () => {
        const ui = showHome({
          home: save.home, evening: '', courier: homeCourier(save), snacks: [], pets: homePets(save), mode: 'title', doneLabel: 'Back ▸',
          onChange: () => persist({ ...save }),
          onClose: () => { ui.close(); toTitle(); },
        });
      },
      onFieldBook: () => show(showFieldBook({ save: () => save, change: persist, onClose: toTitle }), 'title'),
      onChallenges: () => show(showChallenges({ postmarks: save.postmarks, onClose: toTitle, play: (id) => { location.href = `${menuUrl()}?mode=endless&challenge=${id}`; } }), 'title'),
      } : {}),
      onAlbum: (tab) => {
        let shots: Record<string, string> = {}, portraits: Record<string, string> = {};
        try { shots = renderer.parcelShots(); } catch (err) { console.warn('parcel pictures', err); }
        try { portraits = renderer.portraits(); } catch (err) { console.warn('courier portraits', err); }
        show(showAlbum(save, toTitle, { shots, portraits, ...(tab ? { tab } : {}) }), 'title');
      },
      courier: run?.courier ?? localStorage.getItem('onni.courier') ?? 'ronja',
      ...(run ? { onContinue: resumeRun } : {}),
    }), 'title');
    if (notice) { const { notice: _n, ...rest } = save; persist(rest); }
  };
  const storiesScreen = () => {
    show(showStories(save, (id) => { location.href = `${menuUrl()}?story=${id}`; }, toTitle));
  };
  const newRunScreen = () => {
    try { setCourierPortraits(renderer.portraits()); } catch (err) { console.warn('courier portraits', err); }
    newRunScreenShow();
  };
  const newRunScreenShow = () => show(showNewRun((options, seed, courier, ascension) => {
    run = newRun(seed ?? Math.floor(Math.random() * 2 ** 31), options, courier, save.town.restored, save.meta.stampsUnlocked, ascension, pityDue(save, courier, ascension));
    // M21: after a round won, the next story chapter is told as a favour this round.
    const chapter = storyDue(save);
    if (chapter) setStory(run, chapter);
    saveRun();
    dawn();
    firstMoves(run.courier); // over the dawn pick, which is there the moment it closes
  }, toTitle, save), 'title');
  /** The courier's colour theme (play test after M17a; M18: the courier of this run). Their own Stamps wear it everywhere. */
  const applyTheme = () => {
    const theme = courierTheme(run?.courier ?? localStorage.getItem('onni.courier') ?? 'ronja');
    document.body.style.setProperty('--courier', theme.color);
    document.body.style.setProperty('--courier-soft', theme.soft);
  };
  const dawn = () => {
    applyTheme();
    const r = run!;
    if (r.dawnPick) show(showDawnPick(r, (i) => { takeDawnPick(r, i); saveRun(); dawn(); }));
    else if (r.dawnSafety) show(showDawnKeepsake(r, (i) => { takeDawnSafety(r, i); saveRun(); dawn(); }, true));
    else if (r.dawnKeepsake) show(showDawnKeepsake(r, (i) => { takeDawnKeepsake(r, i); saveRun(); dawn(); }));
    else {
      // M24: a card tough for this courier puts the local tip's Snack in a pocket (once a day).
      if (localTip(r)) saveRun();
      show(showBriefing(r, () => void startRoundDay(), toTitle, save.town.restored));
    }
  };
  const resumeRun = () => { applyTheme(); if (run?.shop) shopScreen(); else dawn(); };
  const shopScreen = () => {
    const shopUi = showRoundShop(run!, save.meta.stampsUnlocked, saveRun, () => {
      delete run!.shop;
      saveRun();
      dawn();
    }, save.town.restored);
    show(shopUi, 'shop');
  };
  const startRoundDay = async () => {
    const r = run!;
    screen?.close(); screen = null; roundScreen = null;
    saveRun(); // the dawn: leaving mid-day replays this day from here
    unlockAudio();
    hud.setPurse(r.coins);
    await host!.nextDay(planDay({ ...roundPlanOptions(r, save.town.restored), trophies: save.meta.trophies, bonds: bondLevels(save.home, runPets(r)) }), roundLength);
    resetDay();
  };
  /** Sunset on a round day: settle the run, record the day, then results → shop (or the round's end). */
  const endRoundDay = () => {
    if (saved || !run || !host) return;
    saved = true;
    const r = run;
    const w = host.world.state;
    const me = w.players[0]!;
    r.stamps = [...me.stamps];
    r.snacks = [...me.snacks]; // Snacks eaten today are gone
    const card = r.day >= ROUND.days ? r.festival : r.card;
    const sm = settleDay(r, dayOutcome(w, 0));
    const rec = applyRoundDay(save, w, { courier: r.courier, card, day: sm.day });
    save = rec.save;
    if (!r.ended) { openShop(r, save.meta.stampsUnlocked); save = recordEventSeen(save, r); }
    saveRun();
    const mine = w.deliveries.filter((d) => d.playerId === 0);
    let snapshot: string | undefined;
    try { snapshot = renderer.snapshot(); } catch { /* a postcard without a picture */ }
    const results = showRoundResults(sm, r, { deliveries: mine.length, stars: mine.reduce((a, d) => a + d.stars, 0), stories: rec.stories, finds: bottleStories(w), ...(snapshot ? { snapshot } : {}) }, () => {
      results.close();
      if (!r.ended) { shopScreen(); return; }
      const done = finishRound({ ...save, run: r }, r);
      run = null;
      persist(done.save);
      show(showRoundEnd(r, done.reward, toTitle), 'title');
    });
    overlays.push(results);
  };
  if (roundMode) {
    document.body.classList.add('round');
    toTitle();
  }

  let last = performance.now();
  if (storyText && host) {
    const { openStory } = await import('./ui/story'), content: StoryContent = storyText;
    story = openStory({
      content, host, hud, you: { name: playerName, look: lookOf(save) }, saved: save.story[content.id], week: save.story.town,
      keep: (s) => persist({ ...save, story: { ...save.story, [content.id]: s } }),
      begin: async (plan, length) => { unlockAudio(); await host!.nextDay(plan, params.get('day') ? dayLength : length); resetDay(); },
      toTitle: () => { location.href = menuUrl(); },
    });
    host.setLocalProfile(profileOf(save));
  }
  let frames = 0, fpsStart = last;
  const connectStart = last;

  function frame(now: number) {
    const elapsed = (now - last) / 1000;
    const dt = Math.min(0.1, elapsed); // animation / camera step
    last = now;
    padNav.poll(now, dt);
    input.padCaptured = padNav.captured;
    input.padZooming = padNav.zooming;
    input.poll();
    if (touchUi) {
      const o = touchUi.takeOrbit();
      const t = touchOrbit(o.dx, o.dy, { invertX: Boolean(settings.state.camInvertX), invertY: Boolean(settings.state.camInvertY), sens: settings.state.camSens ?? 1 });
      renderer.follow.orbit(t.yaw, t.pitch);
    }
    renderer.follow.stepYaw(input.takeYawSteps());
    // Graphics PR 9: the title shows the live town, the camera slowly circling.
    if (roundScreen === 'title' && !document.body.classList.contains('reduce-motion')) renderer.follow.orbit(dt * 0.06, 0);
    renderer.follow.orbit(-input.padLook.x * 2.6 * dt, -input.padLook.y * 1.6 * dt);

    let alpha = 1;
    if (session.started) alpha = loop.advance(Math.min(MAX_CATCH_UP, elapsed) * (story?.pace(dt) ?? 1));
    else if (host && input.sample(0, 0).buttons & Button.INTERACT) morning.start();
    session.frame(now, dt * 1000);

    // Lobby bookkeeping
    if (!session.started) {
      const key = JSON.stringify(session.roster);
      if (key !== rosterKey) { rosterKey = key; morning.setRoster(session.roster.map((r) => r.name)); }
      if (guest?.phase === 'lobby') morning.setStatus('Waiting for the host to start the day…');
      else if (guest?.phase === 'connecting' && now - connectStart > 8000) morning.setStatus('Still looking for the host. Is the link right and is the host online?');
    } else if (guest) morning.start();
    if (session.day !== dayKey && guest) resetDay();

    // Guest-only overlays
    if (guest && !noticeShown) {
      if (guest.phase === 'hostLeft') {
        noticeShown = true;
        saveDay(guest.view(1).state); // keep what was earned so far today
        showNotice('The post office closed early', 'The host has left, so the day is over. What you earned today is saved.', 'Back to menu', () => { location.href = menuUrl(); }, 'host-left');
      } else if (guest.phase === 'rejected') {
        noticeShown = true;
        const msg = guest.rejectReason === 'full' ? 'This room already has 4 couriers.' : 'This room runs a different version of the game.';
        showNotice('Cannot join', msg, 'Back to menu', () => { location.href = menuUrl(); }, 'rejected');
      }
    }

    const { state, positions } = session.view(alpha);
    const ev = session.events;
    while (seen < ev.length) onEvent(ev[seen++]!, state);

    if (questFrame++ % 10 === 0) {
      const qv = story ? story.view() : questView(state, session.localId, { done: save.quests.done });
      renderer.setQuests(qv);
      hud.marks = qv.marks;
      questMarks = qv;
    }
    // M23c Dispatcher: the map is the Dispatch board while the sim has it open for this courier.
    map.setBoard(Boolean(state.players.find((p) => p.id === session.localId)?.board));
    if (questFrame % 3 === 0 || map.isBoard) map.update(state, session.localId, questMarks.marks, questMarks.spots);
    if (touch) { const show = session.started && state.day.phase === 'playing'; if ((mapBtn.style.display !== 'none') !== show) mapBtn.style.display = show ? '' : 'none'; }
    questLog.update(state, session.localId, save, session.started && state.day.phase === 'playing' && Boolean(state.plan?.drafts) && (!state.plan?.round || Boolean(state.plan.favour)));
    story?.frame(input.lastDevice, renderer.project);
    // Siri's Stay up: you hear each touch, a step higher every time.
    const upNow = state.players.find((q) => q.id === session.localId)?.up ?? 0;
    if (upNow > upWas) { stepUp(upNow); buzz('pickup'); }
    upWas = upNow;
    // The field book covers the town: the last picture stays behind it, which spares a phone (a new size needs a new one).
    const size = innerWidth * 1e5 + innerHeight, covered = Boolean(document.getElementById('fieldbook')) && size === drawnSize;
    if (!story?.indoors && !covered) { renderer.draw(positions, state, dt, session.localId); drawnSize = size; }
    hud.update(state, input.lastDevice, session.localId);
    draftWaiting = Boolean(state.players.find((p) => p.id === session.localId)?.drafts.length);
    input.draftOpen = draftWaiting;
    // The evening at home: a soft hint when something shiny lies close (at most every 40 s of play).
    if (state.plan?.finds?.length && state.day.phase === 'playing') {
      const me = state.players.find((p) => p.id === session.localId);
      if (me && performance.now() - shinyAt > 40_000) {
        const taken = new Set(state.found ?? []);
        // M27 step 5 (♥6): a well-bonded pet sniffs finds out from further away.
        const sniffer = state.plan.pets.find((x) => x.owner === session.localId && bondHas(x.bond ?? 0, 'sniff'));
        const reach = sniffer ? 28 : 14;
        if (state.plan.finds.some((f) => !taken.has(f.id) && Math.hypot(me.pos.x - f.pos[0], me.pos.z - f.pos[2]) < reach)) {
          shinyAt = performance.now();
          // A whisper, not a note (M30): it came up beside the day's mail banner, two notes at once; the glint, its
          // arrow and the chime already point the way.
          if (sniffer) hud.whisper(`🐾 Your ${getPetDef(sniffer.kind).name.toLowerCase()} sniffs something shiny nearby`, 2600);
          else hud.whisper('✨ Something shiny close by', 2600);
        }
      }
    }
    // M27 step 6 / M28: the today chip: tonight's pet wish and the pinned project ride along on free-play days; what
    // they still need glows on the map.
    if (questFrame % 10 === 0) {
      const t = state.day.phase === 'playing' ? today(state) : null;
      const html = t ? [
        t.fetch ? `<div>🐾 Your ${petName(t.fetch.pet)} wishes for ${getMaterial(t.fetch.mat)?.icon ?? ''} <b>${getMaterial(t.fetch.mat)?.name.toLowerCase() ?? t.fetch.mat}</b> ${t.gotFetch ? '<span class="ok">✓ got it</span>' : t.fetch.where ? `<span class="muted">(${districtLabel(t.fetch.where)})</span>` : '<span class="muted">(a 🎁 gift)</span>'}</div>` : '',
        t.pin ? `<div>📌 ${t.pin.icon} <b>${t.pin.name}</b> ` + t.needs.map(([k, h, n]) => `<span class="${h >= n ? 'ok' : ''}">${getMaterial(k)?.icon ?? k} ${h}/${n}</span>`).join(' ') + (t.needs.every(([, h, n]) => h >= n) ? ' <span class="ok">✓ ready tonight</span>' : '') + '</div>' : '',
      ].join('') : '';
      map.setNeeds(t ? [...t.needs.filter(([, h, n]) => h < n).map(([k]) => k), ...(t.fetch && !t.gotFetch ? [t.fetch.mat] : [])] : []);
      if (pinChip.innerHTML !== html) { pinChip.innerHTML = html; pinChip.hidden = !html; }
    }
    guide.update(hud.guide, input.lastDevice, !session.started || state.day.phase !== 'playing' || roundScreen !== null || draftWaiting || menuOpen());
    // Onboarding: the first time each thing comes up, a one-line tip (never twice, never blocking).
    if (state.day.phase === 'playing' && roundScreen === null && deliveries.followed !== null) { tips.show('parcel'); tips.show('clock'); }
    // M29 step 7: one tip for each new thing, the first time it is in your hands (or in town); the first days bring them in this order.
    if (state.day.phase === 'playing' && roundScreen === null) {
      const held = state.parcels.find((q) => !q.delivered && (q.holder === session.localId || q.holder2 === session.localId));
      const traits = held ? getParcelDef(held.defId).traits : [];
      if (traits.includes('hot') || traits.includes('cold')) tips.show('hot');
      if (traits.includes('fragile')) tips.show('fragile');
      if ((state.plan?.event === 'bridge' || (introOn && !roundMode && introDay(dayNumber) === 4)) && held && !traits.includes('heavy')) tips.show('throw');
      if (findsLying(state).length) tips.show('glint');
    }
    if (draftWaiting) tips.show('draft');
    if (roundScreen === 'shop') tips.show('shop');
    deliveries.update(state, session.localId, renderer.project, window.innerWidth, window.innerHeight, input.lastDevice);
    // M29 step 6: a surprise lying close by chimes once as you come near (each one once a day).
    {
      const me = state.players.find((p) => p.id === session.localId);
      const near = me ? nearestFind(findsLying(state), me.pos) : null;
      const key = near && `${state.plan?.seed ?? 0}:${near.find.kind}:${near.find.uid ?? (near.find.kind === 'letters' ? '' : `${Math.round(near.find.pos.x)},${Math.round(near.find.pos.z)}`)}`;
      if (near && key && near.dist < FIND_CHIME && !chimed.has(key)) { chimed.add(key); findChime(); }
    }
    // The shop closes when its courier walks away from the counter.
    if (shop.isOpen) {
      const me = state.players.find((p) => p.id === session.localId);
      const front = openShops(state.plan).find((q) => q.id === shop.isOpen);
      if (!me || !front || Math.hypot(me.pos.x - front.x, me.pos.z - front.z) > 3.2 || me.scene) shop.close();
    }
    if (touchUi) {
      const me = state.players.find((p) => p.id === session.localId);
      const k = me ? perksOf(state.shared, me) : null;
      touchUi.setAbilities({ sled: Boolean(k?.canSled), dash: Boolean(k?.canDash), hook: Boolean(k?.canHook), hookReady: Boolean(me?.hookAim && !me.scene) || Boolean(story?.atWater), jumpReady: ['jump', 'kick'].includes(moveMark(state, me, k)?.kind ?? ''), send: Boolean(k?.express) || Boolean(k?.route) || Boolean(k?.balance) || Boolean(k?.ram) || (Boolean(k?.petSend || k?.formation) && Boolean(state.pets?.some((x) => x.owner === session.localId))), sendIcon: k?.express ? 'express' : k?.route ? 'route' : k?.balance ? 'brace' : k?.ram ? 'ram' : k?.formation ? 'herd' : k?.dispatch ? 'board' : 'paw' });
    }
    renderer.setChainGlow(hud.chainFull);
    // M38: once a day, what people have noticed about an animal that is out in this weather.
    if (state.plan?.wild?.length && hinted !== state.plan.seed) {
      const a = animalDef(state.plan.wild[state.plan.seed % state.plan.wild.length]!); // M41: any of them, so the newer ones are heard of too
      if (a) { hinted = state.plan.seed; window.setTimeout(() => hud.toast(`🐾 ${a.hint}`, 6000), 2500); }
    }
    {
      const onLine = state.players.find((p) => p.id === session.localId)?.mode === 'hooking';
      if (onLine && !wasOnLine) hookZip();
      wasOnLine = onLine;
    }
    {
      const me = state.players.find((p) => p.id === session.localId);
      const k = me ? perksOf(state.shared, me) : null;
      hookMark.update(state.day.phase === 'playing' && me && !me.scene ? me.hookAim : undefined, (x, y, z) => renderer.project(x, y, z), input.lastDevice);
      passMark.update(moveMark(state, me, k), (x, y, z) => renderer.project(x, y, z), input.lastDevice);
      trackBlind(state, session.localId, Boolean(k?.blindPost), townNow(baseLevel, state.plan, state.tick / TICK_RATE, state.day.dayLength).posOf);
    }
    if (renderer.fireworks !== popped) { popped = renderer.fireworks; if (state.day.phase === 'playing') fireworkPop(popped); }
    music.setSwell(hud.chainFull && state.day.phase === 'playing');
    music.setHush(Boolean(story?.slow));
    music.update(state, dt, situationOf(state));
    roundBar.update(roundMode ? run : null, state.deliveries.filter((d) => d.playerId === session.localId).reduce((a, d) => a + d.warmth, 0), session.started && state.day.phase === 'playing' && roundScreen === null);

    if (session.started && state.day.phase === 'ended' && !(guest && guest.phase === 'hostLeft')) {
      if (!endedAt) { endedAt = now; fade.classList.add('on'); }
      if (!resultsShown && now - endedAt > 1500) {
        resultsShown = true;
        showEndOfDay(state);
      }
    }

    if (++frames >= 2 && now - fpsStart >= 1000) {
      const hook = (window as unknown as { __onni?: { fps: number } }).__onni;
      if (hook) hook.fps = (frames * 1000) / (now - fpsStart);
      frames = 0; fpsStart = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void boot();
