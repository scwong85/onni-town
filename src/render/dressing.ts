import * as THREE from 'three';
import { BRIDGE_WORKS, KITE_UPDRAFTS, KITES, THIN_ICE_ZONES, LANTERN_STALLS, LANTERN_ZONES, MARKET_STALLS, planBoxes, type DayPlan } from '../sim/dayplan';
import { shopDefs } from '../sim/content';
import { LIGHT } from '../sim/light';
import { getTrophy } from '../sim/trophies';
import { buildTrophy } from './trophies';
import { BREAKABLE_PROPS, level, RAM_PROPS } from '../sim/level';
import town from '../data/town.json';
import dressingData from '../data/dressing.json';
import type { Assets } from './assets';
import type { Kit } from './kit';

/**
 * Everything that changes with the day or the save: weather (snow, fog, wind), the event's props, the café
 * (boarded up or restored), and the occasional seagull. Render only.
 */
export function createDressing(scene: THREE.Scene, kit: Kit, assets: Assets) {
  const root = new THREE.Group();
  scene.add(root);
  const place = (type: string, x: number, y: number, z: number, rot = 0, parent: THREE.Object3D = root) => {
    const src = assets.town.get(type);
    if (!src) return null;
    const o = src.clone(true);
    kit.skin(o, {}, 1);
    kit.flatten(o); // a few meshes per model, not a few dozen (draw calls)
    o.position.set(x, y, z);
    o.rotation.y = THREE.MathUtils.degToRad(rot);
    parent.add(o);
    return o;
  };

  // M22: what Bruno can barge through, by breakable id: the town's crate stacks and stalls (drawn here, not baked
  // into the town, so a broken one can be hidden) and the day's market stalls and bridge barriers.
  const breakObjs = new Map<string, THREE.Object3D>();
  /** M26 Blackout: the pool of light under each lamp, shown only while it is lit (the gate is open). */
  const litObjs = new Map<string, THREE.Object3D>();
  /** ... and a gold beam over each lamp that is OUT, so the ones you can relight stand apart from the town's own lamps. */
  const outObjs = new Map<string, THREE.Object3D>();
  const haloObjs = new Map<string, THREE.Object3D>();
  /** M26 Tide Table: the shallows over each flat, shown at high water only. */
  const shallowObjs = new Map<string, THREE.Object3D>();
  const lastFocus = new THREE.Vector3(0, 0, 1e6);
  for (const p of town.props as { type: string; pos: number[]; rot: number; scale?: number }[]) {
    const kind = BREAKABLE_PROPS[p.type] ?? RAM_PROPS[p.type]; // M23c: fences and hedges for Juggernaut
    if (!kind) continue;
    const o = place(p.type, p.pos[0]!, p.pos[1]!, p.pos[2]!, p.rot);
    o?.scale.setScalar(p.scale ?? 1);
    if (o) breakObjs.set(`${kind}:${p.pos[0]},${p.pos[2]}`, o);
  }

  // The café on the far bank: boarded up until the host's save restores it.
  const cafePos = level.places.cafe ?? [14, 0, -57.5];
  const boarded = place('cafe_boarded', cafePos[0], cafePos[1], cafePos[2])!;
  const cafe = place('cafe', cafePos[0], cafePos[1], cafePos[2])!;
  const cafeExtras = new THREE.Group();
  root.add(cafeExtras);
  for (const [dx, dz] of [[-3.2, 5.2], [3.2, 5.2]] as const) place('planter', cafePos[0] + dx, 0, cafePos[2] + dz, 0, cafeExtras);
  place('bench', cafePos[0] - 5.5, 0, cafePos[2] + 4.5, 90, cafeExtras);

  // Restorable places beyond the café, built from primitives: each has a "before" and an "after" group.
  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = true) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = true;
    if (outline) m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(1)));
    parent.add(m);
    return m;
  };
  const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

  // Graphics PR 2: wall lanterns on the canal-side house backs light the canal (the lamp posts there stood in house
  // backs and alleys), and the two grey-box hop blocks in the harbour get a look: a woodpile and a hay stack.
  {
    const iron = kit.variant('#3a3a46'), glow = kit.mat('lamp');
    const bracket = new THREE.BoxGeometry(0.06, 0.06, 0.34), body = new THREE.BoxGeometry(0.24, 0.32, 0.24), cap = new THREE.ConeGeometry(0.2, 0.16, 4).rotateY(Math.PI / 4);
    for (const [x, y, z, yaw] of dressingData.wallLanterns as [number, number, number, number][]) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = THREE.MathUtils.degToRad(yaw);
      const arm = new THREE.Mesh(bracket, iron); arm.position.set(0, 0.22, 0.17); g.add(arm);
      const lamp = new THREE.Mesh(body, glow); lamp.position.set(0, 0, 0.34); g.add(lamp);
      const top = new THREE.Mesh(cap, iron); top.position.set(0, 0.24, 0.34); g.add(top);
      root.add(g);
    }
  }
  for (const [index, look] of Object.entries(dressingData.blocks as Record<string, string>)) {
    const b = level.boxes[Number(index)];
    if (!b) continue;
    const [bx, by, bz] = b.pos, [w, h, d] = b.size, base = by - h / 2;
    const g = new THREE.Group();
    g.position.set(bx, base, bz);
    root.add(g);
    if (look === 'woodpile') {
      // Logs along x, two layers of 0.4 m: the top stays at the block's height, so the hop feels the same.
      const r = h / 4, n = Math.floor(d / (r * 2.05));
      const log = new THREE.CylinderGeometry(r, r, w, 9).rotateZ(Math.PI / 2);
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < n - layer; i++) {
          const z = -d / 2 + r * 1.02 + i * r * 2.05 + layer * r;
          part(g, log, i % 3 === 0 ? '#9a6a44' : i % 3 === 1 ? '#8a5c3a' : '#a8784e', 0, r + layer * r * 1.8, z);
        }
      }
    } else if (look === 'haybales') {
      // Two layers of bales, the top bales turned across.
      const lh = h / 2;
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < 2; i++) {
          const bale = layer === 0 ? B(w / 2 - 0.04, lh - 0.02, d - 0.04) : B(w - 0.04, lh - 0.02, d / 2 - 0.04);
          part(g, bale, (i + layer) % 2 ? '#e0bf62' : '#d4b056', layer === 0 ? -w / 4 + (i * w) / 2 : 0, lh / 2 + layer * lh, layer === 0 ? 0 : -d / 4 + (i * d) / 2);
        }
      }
    }
  }
  const places = new Map<string, { before: THREE.Group; after: THREE.Group }>();
  const placeGroup = (id: string) => {
    const at = level.places[id] ?? [0, -50, 0];
    const before = new THREE.Group(), after = new THREE.Group();
    before.position.set(...at); after.position.set(...at);
    root.add(before, after);
    places.set(id, { before, after });
    return { before, after };
  };
  {
    // Bakery (a house on the square): boards over the door, or an awning, a sign and a bread basket.
    const { before, after } = placeGroup('bakery');
    for (const r of [-0.3, 0.25]) { const pl = part(before, B(2.6, 0.25, 0.08), '#9a7a5a', 0, 1.2 + r * 2, -3.25); pl.rotation.z = r; }
    const aw = part(after, B(4.4, 0.12, 1.6), '#d9506a', 0, 2.6, -3.9); aw.rotation.x = -0.35;
    part(after, B(1.8, 0.6, 0.1), '#fff1dc', 0, 3.4, -3.3);
    part(after, new THREE.SphereGeometry(0.28, 10, 8).scale(1.6, 0.7, 1), '#d99a5a', 0, 3.45, -3.42);
    part(after, new THREE.CylinderGeometry(0.4, 0.32, 0.4, 12), '#b08b62', 1.6, 0.2, -4.2);
  }
  {
    // Sauna: a heap of logs, or a log cabin with a stove pipe.
    const { before, after } = placeGroup('sauna');
    for (let i = 0; i < 5; i++) part(before, new THREE.CylinderGeometry(0.22, 0.22, 3, 8).rotateZ(Math.PI / 2), '#8a6448', 0, 0.22 + Math.floor(i / 3) * 0.4, (i % 3) * 0.45 - 0.45 + (i >= 3 ? 0.22 : 0));
    part(after, B(5, 2.6, 4), '#8a6448', 0, 1.3, 0);
    const roof = part(after, new THREE.ConeGeometry(3.8, 1.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.8), '#5a4a6a', 0, 3.3, 0); void roof;
    part(after, B(1, 1.8, 0.12), '#5a3f32', 0, 0.9, 2.02);
    part(after, new THREE.CylinderGeometry(0.15, 0.15, 1.6, 8), '#4a4a5a', 1.4, 3.6, -0.8);
  }
  {
    // Ski hill: snow caps on the terraces and a row of lift poles; before, just a "closed" signpost.
    const { before, after } = placeGroup('ski_hill');
    place('signpost', 0, 0, 3, 0, before);
    after.position.set(0, 0, 0);
    const snow = '#dbe5f2';
    part(after, B(36, 0.06, 96), snow, 82, 1.83, -48, false);
    part(after, B(24, 0.06, 70), snow, 88, 3.63, -49, false);
    part(after, B(14, 0.06, 42), snow, 93, 5.43, -51, false);
    for (const [x, y] of [[66, 1.8], [74, 1.8], [82, 3.6], [90, 5.4]] as const) part(after, new THREE.CylinderGeometry(0.12, 0.12, 4, 6), '#c8384f', x, y + 2, -60);
  }
  {
    // Lighthouse: the tower always stands; restored, its lamp burns and a beam sweeps the sea.
    const { before, after } = placeGroup('lighthouse');
    const tower = new THREE.Group();
    tower.position.set(...(level.places.lighthouse ?? [0, 0, 0]));
    root.add(tower);
    for (let i = 0; i < 4; i++) part(tower, new THREE.CylinderGeometry(1.8 - i * 0.2, 2 - i * 0.2, 2.6, 16), i % 2 ? '#d9506a' : '#fff6e6', 0, 1.3 + i * 2.6, 0);
    part(tower, new THREE.CylinderGeometry(1.4, 1.4, 0.2, 16), '#4a4a5a', 0, 10.5, 0);
    part(tower, new THREE.ConeGeometry(1.3, 1.2, 16), '#4a4a5a', 0, 12.4, 0);
    part(before, new THREE.CylinderGeometry(0.9, 0.9, 1.4, 12), '#7a8a9a', 0, 11.3, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff2b0' }));
    lamp.position.y = 11.3;
    after.add(lamp);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3, 40, 16, 1, true).translate(0, -20, 0).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 11.3;
    beam.name = 'beam';
    after.add(beam);
  }
  {
    // Ferry pier: the boardwalk itself is a collider (drawn with the day's boxes); here, the moored ferry.
    const { after } = placeGroup('ferry_pier');
    const ferry = place('boat', 4, -0.35, 4, 0, after);
    ferry?.scale.setScalar(1.6);
  }

  // Wind gusts: leaves spiralling up each column (always there; only a Wind Rider can ride them).
  const LEAVES = 40;
  const kiteDay = new Set<object>();
  const gustPts = [...level.gusts, ...KITE_UPDRAFTS].map((z, i) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(LEAVES * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#cfe8c0', size: 0.22, transparent: true, opacity: 0.85, depthWrite: false }));
    pts.position.set(z.pos[0], z.pos[1] - z.size[1] / 2, z.pos[2]);
    pts.frustumCulled = false;
    root.add(pts);
    // M24 Kite Hill: the updrafts' leaves only spin on a kite day.
    if (i >= level.gusts.length) { kiteDay.add(pts); pts.visible = false; }
    return { pts, pos, h: z.size[1], r: z.size[0] / 2 };
  });
  // M24 Kite Hill: diamond kites on strings, swaying in the gale (shown on a kite day).
  const kiteGeo = new THREE.BufferGeometry();
  kiteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.9, 0, -0.6, 0, 0, 0, -1.1, 0, 0, 0.9, 0, 0, -1.1, 0, 0.6, 0, 0]), 3));
  kiteGeo.computeVertexNormals();
  const kiteObjs = KITES.kites.map(([x, y, z, color], i) => {
    const g = new THREE.Group();
    const k = new THREE.Mesh(kiteGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    g.add(k);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.06), new THREE.MeshBasicMaterial({ color: '#fff1dc' }));
    tail.position.y = -1.9;
    g.add(tail);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, y, 4), new THREE.MeshBasicMaterial({ color: '#f4efe6' }));
    root.add(line);
    line.position.set(x, y / 2, z);
    g.position.set(x, y, z);
    g.visible = line.visible = false;
    root.add(g);
    return { g, line, x, y, z, ph: i * 1.7 };
  });

  // Day group: rebuilt whenever the plan changes.
  let day = new THREE.Group();
  root.add(day);
  let key = '';

  // Snow: falling flakes around the camera focus.
  const FLAKES = 1400;
  const flakeGeo = new THREE.BufferGeometry();
  const flakePos = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i++) {
    flakePos[i * 3] = (Math.random() - 0.5) * 70; flakePos[i * 3 + 1] = Math.random() * 30; flakePos[i * 3 + 2] = (Math.random() - 0.5) * 70;
  }
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
  flakes.visible = false;
  flakes.frustumCulled = false;
  scene.add(flakes);

  // Gale: pale streaks blowing downwind.
  const STREAKS = 90;
  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(STREAKS * 6);
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }));
  streaks.visible = false;
  streaks.frustumCulled = false;
  scene.add(streaks);
  const streakSeed = Array.from({ length: STREAKS }, () => [Math.random() * 60 - 30, 0.5 + Math.random() * 6, Math.random() * 60 - 30, Math.random()]);

  // Seagulls that carry parcels away (seagull raid).
  const gullMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const gullGeo = new THREE.BufferGeometry();
  gullGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.6, 0.15, 0, 0, 0, 0.1, 0, 0, -0.1, 0.6, 0.15, 0, 0, 0, 0.1, 0, 0, -0.1]), 3));
  gullGeo.computeVertexNormals();
  const gulls: { mesh: THREE.Mesh; t: number; from: THREE.Vector3; to: THREE.Vector3 }[] = [];
  let wind = { x: 0, z: 0 };

  return {
    trophyInfo(): Record<string, string> {
      const out: Record<string, string> = {};
      for (const o of day.children) if (o.name.startsWith('trophy:')) out[o.name.slice(7)] = (o.userData.courier as string | undefined) ?? '';
      return out;
    },
    /** Lay out the day's look. Cheap to call every frame: it only rebuilds when the plan changes. */
    setPlan(plan: DayPlan | null, sky: { setFogScale(k: number): void }) {
      const k = plan ? `${plan.seed}:${plan.dayNumber}:${plan.weather}:${plan.event}:${plan.restored.join(',')}:${(plan.open ?? []).join(',')}:${(plan.shortcuts ?? []).join(',')}:${(plan.trophies ?? []).map((t) => `${t.id}/${t.courier}`).join(',')}` : 'none';
      if (k === key) return;
      key = k;
      root.remove(day);
      day = new THREE.Group();
      root.add(day);
      for (const id of [...breakObjs.keys()]) if (id.startsWith('market:') || id.startsWith('lmarket:') || id.startsWith('bridge:') || id.startsWith('tide_') || id.startsWith('lamp_')) breakObjs.delete(id);
      litObjs.clear(); outObjs.clear(); haloObjs.clear(); shallowObjs.clear();
      const restored = plan?.restored.includes('cafe') ?? false;
      boarded.visible = !restored;
      cafe.visible = restored;
      cafeExtras.visible = restored;
      wind = plan?.wind ?? { x: 0, z: 0 };
      kit.setSnow(plan?.weather === 'snow' ? 0.88 : 0);
      sky.setFogScale(plan?.weather === 'fog' ? (plan.restored.includes('lighthouse') ? 0.45 : 0.22) : 1);
      for (const [id, g] of places) {
        const done = plan?.restored.includes(id) ?? false;
        g.before.visible = !done; g.after.visible = done;
      }
      flakes.visible = plan?.weather === 'snow';
      const kites = plan?.event === 'kites';
      for (const o of kiteDay) (o as THREE.Object3D).visible = kites;
      for (const k of kiteObjs) k.g.visible = k.line.visible = kites;
      streaks.visible = plan?.weather === 'gale';
      if (!plan) return;
      // A7: the town trophies built so far.
      for (const t of plan.trophies ?? []) { const def = getTrophy(t.id); if (def) day.add(buildTrophy(kit, assets, def, t)); }
      // M26 Blackout: every street lamp in town is a gate. The town's own lamp posts stand there already (no extra post):
      // a lit one gets a warm halo and a pool of light, one that is out gets a gold beam and ring.
      const lampBox = assets.town.get('lamp');
      const head = lampBox ? new THREE.Box3().setFromObject(lampBox).max.y - 0.45 : 3.0;
      for (const g of plan.scenario?.gates ?? []) {
        if (!g.lamp) continue;
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
        halo.position.set(g.pos[0], g.pos[1] + head, g.pos[2]);
        day.add(halo);
        haloObjs.set(g.id, halo);
        const pool = new THREE.Mesh(new THREE.CircleGeometry(LIGHT.radius * 0.45, 28), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
        pool.rotation.x = -Math.PI / 2; pool.position.set(g.pos[0], g.pos[1] + 0.05, g.pos[2]);
        day.add(pool);
        litObjs.set(g.id, pool);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 26, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffc94a', transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
        beam.position.set(g.pos[0], g.pos[1] + 13, g.pos[2]);
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 28), new THREE.MeshBasicMaterial({ color: '#ffc94a', transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(g.pos[0], g.pos[1] + 0.07, g.pos[2]);
        const marker = new THREE.Group(); marker.add(beam, ring);
        day.add(marker);
        outObjs.set(g.id, marker);
      }
      for (const b of planBoxes(plan)) {
        if (b.hidden) continue;
        if (b.mat === 'ice') {
          const ice = new THREE.Mesh(new THREE.BoxGeometry(...b.size), kit.variant('#dfeef7'));
          ice.position.set(...b.pos);
          ice.receiveShadow = true;
          day.add(ice);
        } else if (b.mat === 'mud' && b.gate) {
          // M26 Tide Table: the flats, wet mud with a few pebbles, standing only while the water is low (the sim's gate is open at high water).
          const flat = new THREE.Group();
          const mud = new THREE.Mesh(new THREE.BoxGeometry(...b.size), kit.variant('#8b765a'));
          mud.receiveShadow = true;
          flat.add(mud);
          const wet = new THREE.Mesh(new THREE.BoxGeometry(b.size[0] * 0.82, 0.02, b.size[2] * 0.9), kit.variant('#6f5d47'));
          wet.position.y = b.size[1] / 2 + 0.01;
          flat.add(wet);
          // Wet puddles so it reads as mud, not as a deck.
          const puddleMat = new THREE.MeshBasicMaterial({ color: '#9fc9df', transparent: true, opacity: 0.6, depthWrite: false });
          for (let k = 0; k < 7; k++) {
            const pd = new THREE.Mesh(new THREE.CircleGeometry(0.7 + (k % 3) * 0.45, 14), puddleMat);
            pd.rotation.x = -Math.PI / 2;
            pd.position.set(((k * 37) % 9 - 4.5) * (b.size[0] / 10), b.size[1] / 2 + 0.03, ((k * 53) % 11 - 5.5) * (b.size[2] / 12));
            flat.add(pd);
          }
          flat.position.set(...b.pos);
          day.add(flat);
          breakObjs.set(b.gate, flat);
          // High water: the same patch is a pale shallows just under the surface, so you can see where the flat will rise.
          const shallow = new THREE.Mesh(new THREE.BoxGeometry(b.size[0], 0.04, b.size[2]), new THREE.MeshBasicMaterial({ color: '#bfe8f2', transparent: true, opacity: 0.45, depthWrite: false }));
          shallow.position.set(b.pos[0], -0.36, b.pos[2]);
          day.add(shallow);
          shallowObjs.set(b.gate, shallow);
          // Tide poles at the corners with a flag, always standing, so the flats can be found at either tide.
          const poleMat = kit.variant('#f4ecd8'), flagMat = new THREE.MeshBasicMaterial({ color: '#e8564a', side: THREE.DoubleSide });
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 6), poleMat);
            pole.position.set(b.pos[0] + sx * (b.size[0] / 2 - 0.3), 0.9, b.pos[2] + sz * (b.size[2] / 2 - 0.3));
            const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), flagMat);
            flag.position.set(pole.position.x + 0.38, 1.9, pole.position.z);
            day.add(pole, flag);
          }
        } else if (b.mat) {
          // Heart shortcuts and the ferry pier.
          const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), kit.mat(b.mat));
          m.position.set(...b.pos);
          m.receiveShadow = true; m.castShadow = true;
          m.add(new THREE.Mesh(kit.hull(m.geometry), kit.outlineMaterial(1)));
          day.add(m);
        }
      }
      // Closed districts: a rope line along the wall, and a barrier with a signpost on each path in.
      const postGeo = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6);
      for (const d of level.districts) {
        if ((plan.open ?? []).includes(d.id)) continue;
        for (const w of d.walls) {
          const along = w.size[0] > w.size[2] ? 'x' : 'z';
          const len = Math.max(w.size[0], w.size[2]);
          const n = Math.floor(len / 4);
          const posts = new THREE.InstancedMesh(postGeo, kit.variant('#9a6b48'), n + 1);
          const m = new THREE.Matrix4();
          for (let i = 0; i <= n; i++) {
            const t = -len / 2 + (i * len) / n;
            m.makeTranslation(w.pos[0] + (along === 'x' ? t : 0), 0.55, w.pos[2] + (along === 'z' ? t : 0));
            posts.setMatrixAt(i, m);
          }
          day.add(posts);
          const rope = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? len : 0.05, 0.05, along === 'z' ? len : 0.05), kit.variant('#d9506a'));
          rope.position.set(w.pos[0], 0.95, w.pos[2]);
          day.add(rope);
        }
        for (const [x, y, z, rot, width] of d.gates) {
          const k = width ? Math.ceil(width / 2.6) : 1;
          for (let i = 0; i < k; i++) {
            const o = k === 1 ? 0 : -width! / 2 + 1.3 + (i * (width! - 2.6)) / (k - 1);
            place('barrier', x + (rot ? 0 : o), y, z + (rot ? o : 0), rot, day);
          }
        }
        // Each gate's sign stands on the approach side, beside the way in (graphics PR 2: they stood on bridge decks).
        for (const [x, y, z, rot] of d.signs ?? []) place('signpost', x, y, z, rot, day);
      }
      // Shop counters (M13).
      if (!plan.round) for (const sh of shopDefs) place('stall', sh.counter[0], sh.counter[1], sh.counter[2], sh.rot, day);
      if (plan.event === 'market') {
        MARKET_STALLS.forEach(([x, z], i) => { const o = place('stall', x, 0, z, z > 30 ? 180 : 0, day); if (o) breakObjs.set(`market:${i}`, o); });
        for (const [x, z] of [[-9, 28], [9, 28], [0, 22], [0, 36]] as const) place('bunting', x, 3.4, z, x === 0 ? 0 : 90, day);
      }
      if (plan.event === 'lantern_market') {
        // M24: the Lantern Market's stalls (Bruno breaks them like the market's), and strings of lanterns across each
        // zone where gliding is capped (the sim's no-glide zones).
        LANTERN_STALLS.forEach(([x, z, rot], i) => { const o = place('stall', x, 0, z, rot, day); if (o) breakObjs.set(`lmarket:${i}`, o); });
        const ball = new THREE.SphereGeometry(0.22, 8, 6);
        const reds = new THREE.MeshBasicMaterial({ color: '#ff5a3c' }), golds = new THREE.MeshBasicMaterial({ color: '#ffc547' });
        const ropeMat = kit.variant('#5a3a2a');
        for (const zn of LANTERN_ZONES) {
          const [cx, , cz] = zn.pos, [sx, sy, sz] = zn.size;
          // Strings run across the short side, every 3 m along the long one.
          const alongX = sx >= sz, len = alongX ? sx : sz, span = alongX ? sz : sx;
          const y = Math.min(4.6, sy - 0.6);
          const rows = Math.max(1, Math.floor(len / 3));
          const per = Math.max(2, Math.floor(span / 1.4));
          const red = new THREE.InstancedMesh(ball, reds, rows * per), gold = new THREE.InstancedMesh(ball, golds, rows * per);
          const m = new THREE.Matrix4();
          let nr = 0, ng = 0;
          for (let r = 0; r < rows; r++) {
            const a = -len / 2 + (r + 0.5) * (len / rows);
            const rope = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.04 : span, 0.04, alongX ? span : 0.04), ropeMat);
            rope.position.set(cx + (alongX ? a : 0), y + 0.25, cz + (alongX ? 0 : a));
            day.add(rope);
            for (let j = 0; j < per; j++) {
              const b = -span / 2 + (j + 0.5) * (span / per);
              const sag = -0.5 * (1 - (2 * b / span) ** 2);
              m.makeTranslation(cx + (alongX ? a : b), y + sag, cz + (alongX ? b : a));
              if ((r + j) % 2) gold.setMatrixAt(ng++, m); else red.setMatrixAt(nr++, m);
            }
          }
          red.count = nr; gold.count = ng;
          day.add(red, gold);
        }
        for (const [x, z] of [[-9, 28], [9, 28], [0, -76]] as const) place('bunting', x, 3.4, z, x === 0 ? 0 : 90, day);
      }
      if (plan.event === 'ice_fair' && plan.weather === 'snow') {
        // M24 Ice Fair: dark patches of thin ice on the canal, with white cracks across them (the sim's THIN_ICE_ZONES).
        const thinMat = new THREE.MeshBasicMaterial({ color: '#4d7a96', transparent: true, opacity: 0.55, depthWrite: false });
        const crackMat = new THREE.MeshBasicMaterial({ color: '#f4fbff' });
        for (const zn of THIN_ICE_ZONES) {
          const [x, y, z] = zn.pos, [sx, , sz] = zn.size;
          const plate = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), thinMat);
          plate.rotation.x = -Math.PI / 2;
          plate.position.set(x, y + 0.02, z);
          day.add(plate);
          for (let k = 0; k < 5; k++) {
            const c = new THREE.Mesh(new THREE.BoxGeometry(sx * (0.3 + 0.12 * k), 0.01, 0.05), crackMat);
            c.position.set(x + Math.sin(k * 2.1) * sx * 0.15, y + 0.03, z + Math.cos(k * 1.7) * sz * 0.25);
            c.rotation.y = k * 0.9;
            day.add(c);
          }
        }
        for (const [x, z] of [[-20, -22.6], [20, -22.6], [0, -35.4]] as const) place('bunting', x, 3.2, z, 0, day);
      }
      if (plan.event === 'bridge') {
        BRIDGE_WORKS.forEach((z, i) => { const o = place('barrier', 42, 0, z, 0, day); if (o) breakObjs.set(`bridge:${i}`, o); });
      }
      if (plan.event === 'lanterns') {
        // On land beside the paths: the far bank of the canal and the cliffs path (graphics PR 2: they stood on bridges and over the water).
        for (const [x, y, z] of dressingData.lanterns as [number, number, number][]) place('lamp', x, y, z, 0, day);
        for (const [x, z] of [[-14, 28], [14, 28], [0, -76], [-20, -64.5], [20, -64.5]] as const) place('bunting', x, 3.6, z, 0, day);
      }
    },

    /** M22: hide what Bruno has broken (and show it again once it stands). */
    setBroken(ids: readonly string[]) {
      // Also drawn only near the player: from the air every hedge and fence in town is in view, and each is a handful of
      // draw calls (twice with shadows). Past 95 m they are specks.
      for (const [id, o] of breakObjs) o.visible = !ids.includes(id) && o.position.distanceToSquared(lastFocus) < 95 * 95;
      for (const [id, o] of litObjs) o.visible = ids.includes(id);
      for (const [id, o] of haloObjs) o.visible = ids.includes(id);
      for (const [id, o] of shallowObjs) o.visible = !ids.includes(id);
      for (const [id, o] of outObjs) o.visible = !ids.includes(id);
    },

    gull(from: { x: number; y: number; z: number }) {
      const mesh = new THREE.Mesh(gullGeo, gullMat);
      scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      gulls.push({ mesh, t: 0, from: new THREE.Vector3(from.x, from.y + 0.6, from.z), to: new THREE.Vector3(from.x + Math.cos(a) * 30, from.y + 18, from.z + Math.sin(a) * 30) });
    },

    update(dt: number, time: number, focus: THREE.Vector3) {
      lastFocus.copy(focus);
      const lh = places.get('lighthouse');
      const beam = lh?.after.getObjectByName('beam');
      if (beam && lh!.after.visible) beam.rotation.y = time * 0.6;
      for (const k of kiteObjs) {
        if (!k.g.visible) continue;
        const sx = Math.sin(time * 0.9 + k.ph) * 1.6, sy = Math.sin(time * 1.3 + k.ph * 2) * 0.8;
        k.g.position.set(k.x + sx, k.y + sy, k.z);
        k.g.rotation.z = Math.sin(time * 1.1 + k.ph) * 0.35;
        k.g.rotation.y = time * 0.2 + k.ph;
        // The string runs from the ground below to the kite.
        k.line.position.set(k.x + sx / 2, (k.y + sy) / 2, k.z);
        k.line.rotation.z = -Math.atan2(sx, k.y + sy);
      }
      for (const g of gustPts) {
        if (!g.pts.visible) continue;
        for (let i = 0; i < LEAVES; i++) {
          const f = ((time * 0.35 + i / LEAVES) % 1);
          const a = time * 3 + i * 2.4;
          g.pos[i * 3] = Math.cos(a) * g.r * (0.4 + f * 0.6);
          g.pos[i * 3 + 1] = f * g.h;
          g.pos[i * 3 + 2] = Math.sin(a) * g.r * (0.4 + f * 0.6);
        }
        g.pts.geometry.attributes.position!.needsUpdate = true;
      }
      if (flakes.visible) {
        for (let i = 0; i < FLAKES; i++) {
          let y = flakePos[i * 3 + 1]! - dt * (1.4 + (i % 5) * 0.2);
          if (y < 0) y += 30;
          flakePos[i * 3 + 1] = y;
          flakePos[i * 3] = flakePos[i * 3]! + Math.sin(time * 0.7 + i) * dt * 0.3;
        }
        flakeGeo.attributes.position!.needsUpdate = true;
        flakes.position.set(focus.x, focus.y - 4, focus.z);
      }
      if (streaks.visible) {
        const len = Math.hypot(wind.x, wind.z) || 1;
        const ux = wind.x / len, uz = wind.z / len;
        streakSeed.forEach((s, i) => {
          s[3] = (s[3]! + dt * 0.5) % 1;
          const x = s[0]! + ux * (s[3]! * 40 - 20), z = s[2]! + uz * (s[3]! * 40 - 20);
          streakPos.set([x, s[1]!, z, x + ux * 2.2, s[1]!, z + uz * 2.2], i * 6);
        });
        streakGeo.attributes.position!.needsUpdate = true;
        streaks.position.set(focus.x, focus.y - 1, focus.z);
      }
      for (let i = gulls.length - 1; i >= 0; i--) {
        const g = gulls[i]!;
        g.t += dt / 2.2;
        g.mesh.position.lerpVectors(g.from, g.to, g.t);
        g.mesh.lookAt(g.to);
        g.mesh.scale.set(1, 1 + Math.sin(time * 18) * 0.6, 1);
        if (g.t >= 1) { scene.remove(g.mesh); gulls.splice(i, 1); }
      }
    },
  };
}
