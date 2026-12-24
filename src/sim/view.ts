import type { TaskState } from './tasks';
import type { Look, PetKind } from './content';
import type { DayPhase } from './day';
import type { DayPlan } from './dayplan';
import type { ParcelState } from './parcels';
import type { MoveMode, Scene } from './players';
import type { Vec3 } from './types';
import type { HookAim } from './hook';
import type { DeliveryRecord, SurpriseState } from './world';
import type { QuestBook } from './quests';

/** What the renderer and UI read. A host builds it from the sim; a guest rebuilds it from snapshots. */
export interface ViewPlayer {
  id: number;
  name: string;
  pos: Vec3;
  vel: Vec3;
  facing: number;
  mode: MoveMode;
  scene: Scene | null;
  boosting: boolean;
  throwCharge: number;
  /** M37: where the Mail Hook is pulling this courier to. */
  hookTo?: Vec3;
  /** What a press of the Hook would catch now (the local courier's; guests only know their own). */
  hookAim?: HookAim;
  /** On the post bus (M15): out of sight until they get off. */
  ride?: number;
  rank: number;
  /** Personal Stamps. */
  stamps: readonly string[];
  /** Pending drafts (local courier only on guests). */
  drafts: readonly { round: number; offers: readonly string[] }[];
  /** Equipped cosmetics. */
  look?: Look;
  /** Gear (M13; on guests only the local courier's is known). */
  gear?: readonly string[];
  /** M17 rounds (host only): the courier played, skills bought, and the chain's end tick and length (seconds). */
  courier?: string;
  skills?: readonly string[];
  /** F2 free play (host and solo only): the hired couriers, the Stamps owned and equipped, and the equip slots. */
  free?: { couriers: readonly string[]; owned: readonly string[]; equipped: readonly string[]; slots: number };
  chainEnds?: number;
  /** M23d: Second Wind saves used today, and the perks that say how many there are (host and solo only). */
  secondWind?: number;
  perks?: { secondWind: number };
  chainWindow?: number;
  /** M22 Bruno: the stack's lean (1: the top slides off) and the barge charge (1: full). */
  sway?: number;
  charge?: number;
  /** M22 Wilma (Shepherd): which pet leads her herd. */
  lead?: number;
  /** M22 Siri (Sprinter): momentum (1: full). */
  stride?: number;
  /** The line (`sim/lines.ts`): moves made on the way, moves already paid today, lines paid today. */
  line?: number;
  lineUsed?: number;
  lines?: number;
  /** M23a Kai: the tick Aim began (-1 or absent: not aiming; guests only learn whether), and his Air Mail streak. */
  aimStart?: number;
  streak?: number;
  /** M23a Sharpshooter's In the Zone: his next throw is a Perfect. */
  inZone?: boolean;
  /** M23c Shepherd: the herd's formation (0 Line, 1 Fan, 2 Ring). */
  formation?: number;
  /** M23c Dispatcher: the Dispatch board is open. */
  board?: boolean;
  /** M23c Tower: braced now (guests), or the tick of his last brace (host and solo). */
  braced?: boolean;
  braceAt?: number;
  /** M23c Bulldozer: ramming now (guests), or seconds of Ram left (host and solo). */
  ramming?: boolean;
  /** Bruno's Roll on (0..1); Siri's touches above the street (Stay up); Wilma has pressed for the pet below. How long a wall can still be kicked, and the spent double jump: the local courier's only. */
  roll?: number;
  up?: number;
  frogWant?: boolean;
  wallTime?: number;
  airJumpUsed?: boolean;
  ram?: number;
  /** M17b (host only): Snacks in the pockets, coffee's end tick, a bun eaten, the map eaten, the lucky postbox found. */
  snacks?: readonly string[];
  coffeeEnds?: number;
  bun?: boolean;
  mapAll?: boolean;
  lucky?: boolean;
}

export interface ViewPet { owner: number; slot?: number; kind: PetKind; pos: Vec3; facing: number; moving: boolean; /** M18: the parcel it is taking on an errand (-1 or absent: none). */ errand?: number;
  /** Leapfrog: waiting ahead to be jumped off. */ frog?: boolean;
  /** M23c: out on an errand or a pickup, and who it is going to. */ out?: boolean; to?: string }

/** M38: an animal out in town, not yet won over. */
export interface ViewWild { kind: PetKind; pos: Vec3; facing: number; moving: boolean; progress: number }

export type ViewParcel = Pick<ParcelState, 'uid' | 'defId' | 'recipientId' | 'condition' | 'temperature' | 'holder' | 'holder2' | 'flying' | 'delivered' | 'pos' | 'pet' | 'late' | 'forPlayer'> & { bag?: boolean; petOf?: number; petSlot?: number; cart?: boolean; withSender?: boolean; streamed?: boolean; surprise?: ParcelState['surprise']; stack?: boolean; pouch?: boolean; expressDue?: number; route?: number; routeOf?: number; pass?: boolean; letter?: boolean };

export interface ViewState {
  /** May be fractional on a guest (interpolated). */
  tick: number;
  day: { dayLength: number; phase: DayPhase };
  players: ViewPlayer[];
  parcels: ViewParcel[];
  deliveries: DeliveryRecord[];
  /** Null before the day's plan is known (guest lobby). */
  plan: DayPlan | null;
  /** The team's shared Stamps. */
  shared: readonly string[];
  pets: ViewPet[];
  wild?: ViewWild[];
  /** M39: the day's task. */
  task?: TaskState | null;
  /** Everyone's quests today, as far as this client knows (M14). */
  quests: QuestBook;
  /** Round days (M17b, host only): the happenings going on now. */
  surprise?: SurpriseState;
  /** M22: the breakable boxes Bruno has broken (their ids). */
  broken?: readonly string[];
  /** The evening at home (host and solo only): the route finds already taken. Absent: the finds are not drawn. */
  found?: readonly number[];
  /** M23c Road Works: the speed strips down now. */
  strips?: readonly { x: number; y: number; z: number }[];
}
