/** M32: every day dawns in a district (not always the Harbour), and its mail stays near. */
import { beforeAll, describe, expect, it } from 'vitest';
import { districtAt, districtIds, districtPost, districtRing, districtStart, level } from '../src/sim/level';
import { planDay } from '../src/sim/dayplan';
import { cardChoices, dawnAt, daySeed, getCard, newRun, ROUND, roundPlanOptions, startPref, type DayCard } from '../src/sim/round';
import { initPhysics } from '../src/sim/physics';
import { createWorld, spawnFor, teleportPlayer, type World } from '../src/sim/world';
import { tickAs } from './bots';

beforeAll(async () => { await initPhysics(); });

const ALL = ['coast_road', 'ferry_line', 'pass_road', 'ferry_pier'];
const dayOf = (seed: number, day: number, card: string, courier = 'siri', restored: string[] = ALL) => ({ ...newRun(seed, { slots: true }, courier, restored), day, card, dawnPick: undefined });
const planFor = (seed: number, day: number, card: string, courier = 'siri', restored: string[] = ALL) => planDay(roundPlanOptions(dayOf(seed, day, card, courier, restored), restored));
const GENERIC = ['sunny_rounds', 'quiet_sunday', 'market_rush', 'fog_morning', 'first_snow'];

describe('M32: the district registry', () => {
  it('every district has a start, a ring of known districts and a post who lives there', () => {
    const ids = districtIds();
    for (const id of ids) {
      for (const r of districtRing(id)) expect(ids, `${id}'s ring`).toContain(r);
      const post = level.npcs.find((n) => n.id === districtPost(id));
      expect(post, `${id}'s post`).toBeTruthy();
      expect(districtAt(post!.pos[0], post!.pos[2]), `${id}'s post lives there`).toBe(id);
      const [x, , z] = districtStart(id);
      expect(districtAt(x, z), `${id}'s start lies in it`).toBe(id);
    }
  });
});

describe('M32: where a day dawns', () => {
  it('day 1 is the Harbour, and each day through day 4 starts away from the day before (whichever card is picked)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) for (const pickIdx of [0, 1] as const) {
      let run = dayOf(seed, 1, 'sunny_rounds');
      const starts = [planDay(roundPlanOptions(run, ALL)).start!.district];
      expect(starts[0]).toBe('harbour');
      for (let day = 2; day <= 4; day++) {
        const choices = cardChoices({ ...run, day: day - 1 }, ALL)!;
        run = { ...run, day, card: choices[pickIdx] };
        starts.push(planDay(roundPlanOptions(run, ALL)).start!.district);
        expect(starts[day - 1], `seed ${seed} pick ${pickIdx}: ${starts.join(' > ')}`).not.toBe(starts[day - 2]);
      }
    }
  });

  it('the plan names the start, and it is the first reachable choice of the card', () => {
    for (const seed of [11, 12, 13]) for (const card of ['kite_hill', 'fogpoint_run', 'skerries_run', 'fell_run']) {
      const p = planFor(seed, 3, card);
      expect(p.start!.district).toBe(getCard(card).focus[0] === 'cliffs' ? 'cliffs' : (getCard(card) as DayCard).start);
      expect(p.start!.pos).toEqual(districtStart(p.start!.district));
      expect(p.post).toBe(districtPost(p.start!.district));
    }
  });

  it('a region that is not restored is never a start, nor is a district the courier cannot reach', () => {
    for (const seed of [21, 22, 23, 24, 25, 26, 27, 28]) for (const card of GENERIC) {
      const none = planFor(seed, 3, card, 'ronja', []).start!.district;
      expect(['fogpoint', 'skerries', 'fell'], `${seed} ${card}`).not.toContain(none);
      const noJump = planFor(seed, 3, card, 'bruno', ALL).start!.district;
      expect(['cliffs']).not.toContain(noJump);
    }
  });

  it('the same seed gives the same start (and the UI agrees with the plan)', () => {
    for (const seed of [31, 32, 33]) for (const card of GENERIC) {
      const a = planFor(seed, 3, card), b = planFor(seed, 3, card);
      expect(a.start).toEqual(b.start);
      expect(dawnAt(dayOf(seed, 3, card, 'siri', ALL), card, 3, ALL)).toBe(a.start!.district);
    }
  });

  it('days 1–2 stay with the Harbour and one neighbour; day 2 dawns in that neighbour', () => {
    for (const seed of [41, 42, 43, 44]) {
      const p = planFor(seed, 2, 'quiet_sunday');
      expect(['oldtown', 'hill', 'cliffs', 'island']).toContain(p.start!.district);
      expect(dawnAt(dayOf(seed, 2, 'quiet_sunday'), 'quiet_sunday', 2, ALL)).toBe(p.start!.district);
    }
  });

  it("tomorrow's two cards dawn in different districts, neither today's", () => {
    let checked = 0;
    for (const seed of [51, 52, 53, 54, 55, 56, 57, 58]) for (const day of [1, 2, 3]) {
      const run = { ...dayOf(seed, day, 'sunny_rounds'), day };
      const pick = cardChoices(run, ALL);
      if (!pick) continue;
      const [a, b] = pick.map((id) => dawnAt(run, id, day + 1, ALL)) as [string, string];
      expect(a, `seed ${seed} day ${day}`).not.toBe(b);
      checked++;
    }
    expect(checked).toBeGreaterThan(10);
  });
});

describe('M32: the day\'s mail is local', () => {
  it('days 3–4 keep most mail inside the ring, with at most a couple of errands', () => {
    let local = 0, total = 0, far = 0;
    for (const seed of [61, 62, 63, 64, 65, 66, 67, 68, 69, 70]) for (const card of GENERIC) {
      const p = planFor(seed, 3, card);
      const ring = new Set([p.start!.district, ...districtRing(p.start!.district)]);
      for (const q of p.parcels.filter((x) => !x.late && !x.forPlayer && !x.surprise)) {
        const to = level.npcs.find((n) => n.id === q.recipientId)!;
        total++;
        if (ring.has(districtAt(q.spawn[0], q.spawn[2])) && ring.has(districtAt(to.pos[0], to.pos[2]))) local++; else far++;
      }
      for (const s of p.stream ?? []) { const to = level.npcs.find((n) => n.id === s.recipientId)!; expect(ring.has(districtAt(to.pos[0], to.pos[2])) || p.round!.focus.length === 0).toBe(true); }
    }
    expect(local / total).toBeGreaterThan(0.7);
    expect(far / 10 / GENERIC.length).toBeLessThanOrEqual(2);
  });

  it('a Skerries day waits with the Skerries post, not Halla', () => {
    const p = planFor(71, 3, 'skerries_run');
    expect(p.post).toBe('brynja_ferry');
    const waiting = p.parcels.filter((x) => !x.late && !x.surprise && !x.task).map((x) => districtAt(x.spawn[0], x.spawn[2]));
    expect(waiting.filter((d) => d === 'harbour').length).toBe(0);
  });

  it('the Festival keeps the whole town and halla_post', () => {
    const run = { ...dayOf(81, ROUND.days, 'sunny_rounds'), day: ROUND.days };
    const p = planDay(roundPlanOptions(run, ALL));
    expect(p.start).toBeTruthy();
    expect(p.post).toBe('halla_post');
  });
});

describe('M32: standing there', () => {
  async function dawn(card: string, day = 3): Promise<World> {
    const run = dayOf(91, day, card);
    const plan = planDay(roundPlanOptions(run, ALL));
    return createWorld(daySeed(run), 2, { plan, dayLength: ROUND.dayLength });
  }
  it('couriers start at the day\'s start, on the ground, a step apart', async () => {
    for (const card of ['fogpoint_run', 'skerries_run', 'fell_run', 'kite_hill', 'lantern_market']) {
      const w = await dawn(card);
      const s = w.state.plan.start!;
      expect(districtAt(w.state.players[0]!.pos.x, w.state.players[0]!.pos.z), card).toBe(s.district);
      for (let i = 0; i < 40; i++) { tickAs(w, 0); tickAs(w, 1); }
      for (const p of w.state.players) {
        expect(p.pos.y, `${card} stands`).toBeGreaterThan(-0.5);
        expect(districtAt(p.pos.x, p.pos.z), card).toBe(s.district);
      }
      expect(w.state.players[1]!.pos.x - w.state.players[0]!.pos.x).toBeCloseTo(1.5, 0);
    }
  });

  it('a fall into the canal returns to the day\'s start, and a late joiner stands there too', async () => {
    const w = await dawn('fogpoint_run');
    const s = spawnFor(0, w.state.plan);
    teleportPlayer(w, 0, { x: 0, y: -20, z: 30 });
    for (let i = 0; i < 20; i++) tickAs(w, 0);
    expect(districtAt(w.state.players[0]!.pos.x, w.state.players[0]!.pos.z)).toBe('fogpoint');
    expect(Math.hypot(w.state.players[0]!.pos.x - s.x, w.state.players[0]!.pos.z - s.z)).toBeLessThan(4);
  });

  it('startPref: a card with a place starts there; a generic one is a seeded order', () => {
    expect(startPref(1, 3, 'kite_hill')[0]).toBe('hill');
    expect(startPref(1, 3, 'sunny_rounds')).toEqual(startPref(1, 3, 'sunny_rounds'));
    expect(startPref(1, 3, 'sunny_rounds').at(-1)).toBe('harbour');
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => startPref(s, 3, 'sunny_rounds')[0])).size).toBeGreaterThan(2);
  });
});
