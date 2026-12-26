import * as THREE from 'three';
import type { PetKind } from '../sim/content';
import type { DayPlan } from '../sim/dayplan';
import type { Kit } from './kit';
import { PetView } from './pets';

/**
 * Town life, outdoors: your own front door (a mat, a lantern that is lit towards evening), a Hook in the water on its
 * line, something that glints down in the canal, and an animal that is nobody's. Reads sim state only.
 */
export function createTownLife(scene: THREE.Scene, kit: Kit) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = 1) => {
    const m = new THREE.Mesh(geo, kit.variant(hex));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (outline) m.add(new THREE.Mesh(kit.hull(geo), kit.outlineMaterial(outline)));
    parent.add(m);
    return m;
  };
  // The door: it stands against the house front, just behind the spot where you go in.
  const door = new THREE.Group();
  part(door, new THREE.BoxGeometry(1.12, 2.1, 0.08), '#6b4a34', 0, 1.05, -0.72);
  part(door, new THREE.BoxGeometry(0.92, 1.96, 0.1), '#4f7f86', 0, 0.98, -0.69, 0.6);
  part(door, new THREE.BoxGeometry(0.5, 0.5, 0.04), '#ffe3a3', 0, 1.5, -0.64, 0.5);
  part(door, new THREE.SphereGeometry(0.05, 10, 8), '#e2b44a', 0.36, 0.95, -0.61, 0);
  part(door, new THREE.BoxGeometry(1.0, 0.04, 0.56), '#a5633f', 0, 0.02, -0.2, 0.5);
  part(door, new THREE.BoxGeometry(0.72, 0.045, 0.32), '#d8a86a', 0, 0.022, -0.2, 0);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#8a7a5a' });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), lampMat);
  lamp.position.set(0.78, 1.95, -0.55);
  part(door, new THREE.BoxGeometry(0.05, 0.05, 0.3), '#3a2e2a', 0.78, 2.1, -0.66, 0);
  door.add(lamp);
  root.add(door);
  // Your own: a little sign with a house on it over the door, and a pennant.
  const teal = '#1f868c', gold = '#ffd76a';
  part(door, new THREE.BoxGeometry(0.06, 0.06, 0.75), '#3a2e2a', -0.78, 2.72, -0.42, 0);
  part(door, new THREE.CylinderGeometry(0.36, 0.36, 0.07, 28).rotateX(Math.PI / 2), teal, -0.78, 2.3, -0.1);
  part(door, new THREE.BoxGeometry(0.3, 0.22, 0.05), gold, -0.78, 2.22, -0.05, 0);
  part(door, new THREE.CylinderGeometry(0, 0.26, 0.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.2), gold, -0.78, 2.42, -0.05, 0);
  part(door, new THREE.BoxGeometry(0.08, 0.13, 0.03), teal, -0.78, 2.18, -0.02, 0);
  // A way in: a mat, a ring of light that breathes round it, and an arrow that points down at the step. Yours is teal.
  const ways = new Map<string, { g: THREE.Group; ring: THREE.Mesh; arrow: THREE.Object3D }>();
  const wayGeo = new THREE.RingGeometry(0.62, 0.8, 36).rotateX(-Math.PI / 2), arrowGeo = new THREE.ConeGeometry(0.2, 0.34, 4).rotateX(Math.PI).rotateY(Math.PI / 4), matGeo = new THREE.BoxGeometry(1.05, 0.035, 0.62), insetGeo = new THREE.BoxGeometry(0.8, 0.04, 0.4);
  const way = (id: string, home: boolean) => {
    let q = ways.get(id);
    if (q) return q;
    const g = new THREE.Group(), ring = new THREE.Mesh(wayGeo, new THREE.MeshBasicMaterial({ color: home ? '#5fe0d8' : '#ffcf6a', transparent: true, opacity: 0.5, depthWrite: false }));
    ring.position.y = 0.05;
    if (!home) { part(g, matGeo, '#8a4f34', 0, 0.02, 0, 0.5); part(g, insetGeo, '#e0a35a', 0, 0.022, 0, 0); }
    const arrow = part(g, arrowGeo, home ? teal : '#f0a53c', 0, 2.5, 0);
    arrow.castShadow = false;
    g.add(ring); root.add(g);
    ways.set(id, q = { g, ring, arrow });
    return q;
  };
  const unlit = new THREE.Color('#9a8a66'), lit = new THREE.Color('#ffdf8a');

  // The line and what is on the end of it: the brass hook hangs under a cork.
  const float = new THREE.Group();
  part(float, new THREE.SphereGeometry(0.13, 14, 10), '#e8583c', 0, 0.04, 0);
  part(float, new THREE.SphereGeometry(0.1, 14, 8), '#fff6e4', 0, 0.12, 0, 0);
  root.add(float);
  const cord = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3)), new THREE.LineBasicMaterial({ color: '#5a4632' }));
  cord.frustumCulled = false;
  root.add(cord);
  const ringGeo = new THREE.RingGeometry(0.8, 0.9, 28).rotateX(-Math.PI / 2);
  const rings = [0, 1].map(() => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); root.add(m); return m; });
  const bang = part(root, new THREE.ConeGeometry(0.09, 0.34, 10).rotateX(Math.PI), '#ffcf4a', 0, 0, 0);
  const dot = part(bang, new THREE.SphereGeometry(0.07, 10, 8), '#ffcf4a', 0, -0.28, 0);
  dot.castShadow = false;

  // Something down there catches the light: a small four-pointed star that comes and goes.
  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 0.05 : 0.28; if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(r, 0); }
  const starGeo = new THREE.ShapeGeometry(star), glints: THREE.Mesh[] = [];

  // A bottle that somebody corked: it lies on the water, green, and bobs.
  const bottles: THREE.Group[] = [];
  const bottle = () => {
    const g = new THREE.Group(), tilt = new THREE.Group();
    part(tilt, new THREE.CapsuleGeometry(0.13, 0.3, 6, 14), '#4fae74', 0, 0, 0);
    part(tilt, new THREE.CylinderGeometry(0.05, 0.08, 0.2, 12), '#4fae74', 0, 0.33, 0, 0.7);
    part(tilt, new THREE.CylinderGeometry(0.055, 0.05, 0.1, 10), '#c9975a', 0, 0.46, 0, 0.7);
    part(tilt, new THREE.BoxGeometry(0.17, 0.2, 0.27), '#fff6dc', 0, 0.02, 0, 0);
    tilt.rotation.z = 1.05;
    g.add(tilt);
    root.add(g);
    return g;
  };

  // The pots by the door, two and two, and whatever is up in them.
  const garden = new THREE.Group(), pots: { earth: THREE.Mesh; grown: THREE.Group; key: string }[] = [];
  garden.visible = false;
  root.add(garden);
  const dry = kit.variant('#8a6242'), wet = kit.variant('#54382a');
  const grow = (g: THREE.Group, plant: string, k: number) => {
    const stem = (x: number, h: number, z: number, w = 0.02) => part(g, new THREE.CylinderGeometry(w, w, h, 6), '#5f9a52', x, h / 2, z, 0);
    const ball = (x: number, y: number, z: number, r: number, hex: string, outline = 0.7) => part(g, new THREE.IcosahedronGeometry(r, 1), hex, x, y, z, outline);
    const leaf = (x: number, y: number, z: number, r = 0.07) => { const m = ball(x, y, z, r, '#6fb05c', 0.6); m.scale.set(1.3, 0.5, 1); };
    if (k === 0) { for (const [x, z] of [[-0.08, 0], [0.09, 0.05], [0.01, -0.08]] as const) { stem(x, 0.09, z, 0.012); leaf(x, 0.1, z, 0.04); } return; }
    const full = k === 2;
    if (plant === 'cress') for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.045 * Math.sqrt(i); stem(Math.cos(a) * r, 0.16, Math.sin(a) * r, 0.01); leaf(Math.cos(a) * r, 0.18, Math.sin(a) * r, 0.05); }
    else if (plant === 'radish' || plant === 'potato') for (let i = 0; i < 6; i++) {
      const a = i * 1.05, r = plant === 'potato' ? 0.15 : 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r, h = (full ? 0.3 : 0.18) * (plant === 'potato' ? 1.5 : 1);
      stem(x, h, z, 0.012); leaf(x * 1.3, h, z * 1.3, 0.09); if (plant === 'potato') leaf(x, h * 0.6, z, 0.08);
      if (full && i % 2) { if (plant === 'radish') ball(x * 0.9, 0.04, z * 0.9, 0.055, '#d8344f'); else ball(x, h + 0.05, z, 0.035, '#f2ecff'); }
    }
    else if (plant === 'mint') for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 * Math.sqrt(i), x = Math.cos(a) * r, z = Math.sin(a) * r, h = (full ? 0.42 : 0.22) + (i % 3) * 0.05; stem(x, h, z, 0.011); for (const y of full ? [0.4, 0.7, 1] : [1]) { leaf(x + 0.04, h * y, z, 0.05); leaf(x - 0.04, h * y - 0.03, z, 0.05); } }
    else if (plant === 'lavender') for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i), x = Math.cos(a) * r, z = Math.sin(a) * r, h = (full ? 0.5 : 0.28) + (i % 3) * 0.05; stem(x, h, z, 0.01); if (full) for (let k = 0; k < 4; k++) ball(x, h + k * 0.045, z, 0.03 - k * 0.004, k % 2 ? '#8f6fc4' : '#a98ad8', 0.5); }
    else if (plant === 'lily') for (let i = 0; i < 4; i++) { const a = i * 1.57, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09, h = full ? 0.46 : 0.25; const m = ball(x * 1.7, h * 0.5, z * 1.7, 0.1, '#4f9a4a', 0.6); m.scale.set(0.45, 2.1, 0.8); stem(x, h, z, 0.011); if (full) for (let k = 0; k < 4; k++) ball(x + (k % 2 ? 0.045 : -0.045), h - k * 0.07, z, 0.032, '#ffffff', 0.5); }
    else if (plant === 'berry' || plant === 'strawberry') for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15; leaf(x, 0.13, z, 0.1); if (i % 2 === 0 || full) ball(x * 1.45, full ? 0.06 : 0.22, z * 1.45, 0.05, full ? '#e0403a' : '#ffffff'); }
    else if (plant === 'pea' || plant === 'sweet_peas') for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.07, h = (full ? 0.75 : 0.4) + (i % 2) * 0.12; stem(x, h, 0, 0.013); leaf(x, h * 0.5, 0.03); if (full) for (const y of [0.98, 0.72]) ball(x, h * y, 0.05, 0.06, ['#f28fb0', '#b58fe0', '#ffd6e6'][i % 3]!); }
    else {
      const h = full ? 1.75 : 0.7;
      stem(0, h, 0, 0.032);
      for (const y of [0.35, 0.6]) for (const sx of [-1, 1]) leaf(sx * 0.13, h * y, 0, 0.11);
      if (full) {
        const head = new THREE.Group();
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, m = part(head, new THREE.IcosahedronGeometry(0.09, 1), '#ffc93c', Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0, 0.6); m.scale.set(1.3, 0.8, 0.4); m.rotation.z = a; }
        part(head, new THREE.CylinderGeometry(0.17, 0.17, 0.08, 18).rotateX(Math.PI / 2), '#6b4226', 0, 0, 0.03, 0.7);
        head.position.set(0, h, 0.05);
        head.rotation.x = 0.25;
        g.add(head);
      }
    }
  };
  const pot = (i: number) => {
    const g = new THREE.Group();
    g.position.set((i % 2) * 0.62 - 0.31 + Math.floor(i / 4) * 1.3, 0, Math.floor((i % 4) / 2) * 0.6 - 0.3);
    part(g, new THREE.CylinderGeometry(0.25, 0.18, 0.32, 18), '#c2703f', 0, 0.16, 0);
    part(g, new THREE.CylinderGeometry(0.28, 0.28, 0.07, 18), '#d08050', 0, 0.33, 0, 0.7);
    const earth = part(g, new THREE.CylinderGeometry(0.23, 0.23, 0.03, 18), '#8a6242', 0, 0.36, 0, 0);
    const grown = new THREE.Group();
    grown.position.y = 0.37;
    g.add(grown);
    garden.add(g);
    return { earth, grown, key: '' };
  };

  // Fireflies: a small warm light that comes and goes, and a dark speck between.
  const flyGeo = new THREE.SphereGeometry(0.05, 8, 6), haloGeo = new THREE.CircleGeometry(0.34, 20), flies: { g: THREE.Group; body: THREE.MeshBasicMaterial; halo: THREE.Mesh; k: number }[] = [];
  const darkFly = new THREE.Color('#3a3a30'), litFly = new THREE.Color('#ffee8a');
  const fly = () => {
    const g = new THREE.Group(), body = new THREE.MeshBasicMaterial({ color: '#3a3a30' });
    const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(new THREE.Mesh(flyGeo, body), halo);
    root.add(g);
    return { g, body, halo, k: 0 };
  };

  // Fireworks over the harbour: a spark goes up, and then it is a flower that falls. Eight at a time, each its own colour.
  const SPARKS = 70, rockets: { p: THREE.Points; tail: THREE.Mesh; dirs: Float32Array; n: number; from: number; x: number; z: number }[] = [], HUES = ['#ff6b6b', '#ffd166', '#7fd1ff', '#b58fff', '#8affc1', '#ff9ae0'];
  const odd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!, q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  /** How many have burst (the sound is made elsewhere), and how long somebody has stood still under them. */
  let bursts = 0, still = 0;
  const stood = new THREE.Vector3(), ahead = new THREE.Vector3();
  const rocket = () => {
    const dirs = new Float32Array(SPARKS * 3);
    for (let i = 0; i < SPARKS; i++) { const y = 1 - (2 * (i + 0.5)) / SPARKS, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = 0.86 + odd(i) * 0.2; dirs.set([Math.cos(a) * r * k, y * k, Math.sin(a) * r * k], i * 3); }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    p.frustumCulled = false;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 2.6, 6).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    root.add(p, tail);
    return { p, tail, dirs, n: -1, from: -1, x: 0, z: 0 };
  };
  /** `on`: 0 by day, 1 at dusk. */
  const fireworks = (on: boolean, time: number, near: THREE.Vector3) => {
    if (on && !rockets.length) for (let i = 0; i < 8; i++) rockets.push(rocket());
    rockets.forEach((q, i) => {
      const LIFE = 5.2, t = time / LIFE + i / 8, n = Math.floor(t), s = (t - n) * LIFE, up = 1.3, id = n * 8 + i;
      q.p.visible = on && s > up; q.tail.visible = on && s <= up;
      if (!on) return;
      // Out over the roofs, wherever you happen to be looking when it goes up.
      if (q.from !== id) { q.from = id; const side = (odd(id) - 0.5) * 60, far = 44 + odd(id + 0.5) * 22; q.x = near.x + ahead.x * far - ahead.z * side; q.z = near.z + ahead.z * far + ahead.x * side; }
      const { x, z } = q, top = 24 + odd(id + 0.25) * 14;
      if (s <= up) { const f = s / up; q.tail.position.set(x, 2 + (top - 2) * (1 - (1 - f) ** 2), z); return; }
      const f = (s - up) / (LIFE - up), size = (7 + odd(id + 0.75) * 5) * (1 - (1 - f) ** 3), pos = q.p.geometry.getAttribute('position') as THREE.BufferAttribute, m = q.p.material as THREE.PointsMaterial;
      if (q.n !== id) { q.n = id; bursts++; m.color.set(HUES[Math.floor(odd(id + 0.1) * HUES.length)]!); }
      for (let k = 0; k < SPARKS; k++) pos.setXYZ(k, x + q.dirs[k * 3]! * size, top + q.dirs[k * 3 + 1]! * size - f * f * 7, z + q.dirs[k * 3 + 2]! * size);
      pos.needsUpdate = true;
      m.opacity = Math.min(1, (1 - f) * 1.8); m.size = 1.7 - f * 0.8;
    });
  };

  let animal: PetView | null = null;
  const at = new THREE.Vector3();
  return {
    /** Where the stray is on screen, for tests. */
    get bursts() { return bursts; },
    /** Somebody stands still under the fireworks. */
    get skyward() { return still > 1.2; },
    get stray() { return animal?.group.visible ? animal.group.position : null; },
    update(plan: DayPlan | null | undefined, hand: { x: number; y: number; z: number } | undefined, camera: THREE.Camera, evening: number, dt: number, time: number) {
      const s = plan?.story;
      root.visible = Boolean(s?.door) && !s?.stage?.film;
      if (animal) animal.group.visible = false;
      if (!root.visible || !s?.door) { still = 0; return; }
      door.position.set(s.door[0], s.door[1], s.door[2]);
      lampMat.color.lerpColors(unlit, lit, evening);
      for (const q of ways.values()) q.g.visible = false;
      for (const q of s.doors ?? []) {
        const { g, ring, arrow } = way(q.id, Boolean(q.home)), beat = 0.5 + 0.5 * Math.sin(time * 2.4);
        g.visible = !hand || Math.hypot(hand.x - q.at[0], hand.z - q.at[2]) < 70;
        g.position.set(q.at[0], q.at[1], q.at[2]);
        ring.scale.setScalar((q.home ? 1.2 : 1) * (1 + beat * 0.08)); (ring.material as THREE.MeshBasicMaterial).opacity = 0.3 + beat * 0.35;
        arrow.position.y = (q.home ? 2.75 : 2.5) + beat * 0.12; arrow.rotation.y = time * 0.9;
      }
      camera.getWorldPosition(at);
      camera.getWorldDirection(ahead).setY(0).normalize();
      const show = s.fest === 'fireworks' && evening > 0.75;
      still = show && !s.line && hand && Math.hypot(hand.x - stood.x, hand.z - stood.z) < 0.03 ? still + dt : 0;
      if (hand) stood.set(hand.x, 0, hand.z);
      fireworks(show, time, at);
      const l = s.line;
      float.visible = cord.visible = Boolean(l);
      bang.visible = Boolean(l?.bite);
      for (const r of rings) r.visible = Boolean(l);
      if (l) {
        const dip = l.bite ? -0.16 + Math.sin(time * 26) * 0.06 : Math.sin(time * 2.2) * 0.025;
        float.position.set(l.x, l.y + dip, l.z);
        float.rotation.set(Math.sin(time * 1.7) * 0.12, 0, l.bite ? Math.sin(time * 21) * 0.4 : 0.1);
        bang.position.set(l.x, l.y + 1.05 + Math.abs(Math.sin(time * 9)) * 0.12, l.z);
        rings.forEach((r, i) => {
          const f = (time * (l.bite ? 1.8 : 0.45) + i * 0.5) % 1;
          r.position.set(l.x, l.y + 0.02, l.z);
          r.scale.setScalar(0.25 + f * (l.bite ? 1.5 : 0.9));
          (r.material as THREE.MeshBasicMaterial).opacity = (1 - f) * (l.bite ? 0.8 : 0.35);
        });
        if (hand) {
          const p = cord.geometry.getAttribute('position') as THREE.BufferAttribute, sag = l.bite ? 0.05 : 0.55;
          for (let i = 0; i <= 12; i++) { const f = i / 12; p.setXYZ(i, hand.x + (l.x - hand.x) * f, hand.y + 0.25 + (l.y + dip - hand.y - 0.25) * f - Math.sin(f * Math.PI) * sag, hand.z + (l.z - hand.z) * f); }
          p.needsUpdate = true;
        }
      }
      const spots = s.glints ?? [];
      while (glints.length < spots.length) { const g = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, depthWrite: false })); glints.push(g); root.add(g); }
      glints.forEach((g, i) => {
        const q = spots[i];
        g.visible = Boolean(q);
        if (!q) return;
        const f = Math.max(0, Math.sin(time * 1.1 + i * 2.1));
        g.position.set(q[0], -0.22, q[1]);
        g.quaternion.copy(camera.quaternion);
        g.rotateZ(time * 0.4 + i);
        g.scale.setScalar(0.4 + f * 1.1);
        (g.material as THREE.MeshBasicMaterial).opacity = f * 0.95;
      });
      const afloat = s.bottles ?? [];
      while (bottles.length < afloat.length) bottles.push(bottle());
      bottles.forEach((g, i) => {
        const q = afloat[i];
        g.visible = Boolean(q);
        if (q) { g.position.set(q[0], -0.24 + Math.sin(time * 1.6 + i) * 0.05, q[1]); g.rotation.set(Math.sin(time * 1.1) * 0.12, 0.5 + Math.sin(time * 0.3) * 0.5, Math.sin(time * 1.4) * 0.14); }
      });
      garden.visible = Boolean(s.garden);
      if (s.garden) {
        garden.position.set(...s.garden.at);
        while (pots.length < s.garden.pots.length) pots.push(pot(pots.length));
        pots.forEach((q, i) => {
          const now = s.garden!.pots[i], key = now ? `${now.plant}${now.k}` : '';
          q.earth.material = now?.wet ? wet : dry;
          if (q.key === key) return;
          q.key = key;
          q.grown.traverse((x) => { if (x instanceof THREE.Mesh && x.parent !== q.grown.parent) x.geometry.dispose(); });
          q.grown.clear();
          if (now) grow(q.grown, now.plant, now.k);
        });
      }
      const up = s.flies ?? [];
      while (flies.length < up.length) flies.push(fly());
      flies.forEach((f, i) => {
        const q = up[i];
        f.g.visible = Boolean(q);
        if (!q) return;
        f.k += ((q.lit ? 1 : 0) - f.k) * Math.min(1, dt * 9);
        f.g.position.set(q.x, q.y, q.z);
        f.body.color.lerpColors(darkFly, litFly, f.k);
        f.halo.quaternion.copy(camera.quaternion);
        (f.halo.material as THREE.MeshBasicMaterial).opacity = f.k * 0.5;
      });
      const a = s.stray;
      if (a) {
        if (!animal) { animal = new PetView(kit, a.kind as PetKind, 5.1); scene.add(animal.group); }
        animal.group.visible = true;
        at.set(a.x, a.y, a.z);
        animal.update(at, a.yaw, a.mood === 'flee' || a.mood === 'come', false, dt, time);
      }
    },
  };
}
