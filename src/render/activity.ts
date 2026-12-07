import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * What townsfolk do with their hands while they stand somewhere (render only): picked from the stop's
 * "doing" text in routines.json, so new routines get a pose without code.
 */
export type Activity = 'idle' | 'sweep' | 'fish' | 'knit' | 'read' | 'chat' | 'eat' | 'water' | 'work' | 'chop' | 'look' | 'paint' | 'doze';

const RULES: [RegExp, Activity][] = [
  [/sweep/, 'sweep'],
  [/fishing|fish sandwich/, 'fish'],
  [/knit/, 'knit'],
  [/doz|nap/, 'doze'],
  [/paint/, 'paint'],
  [/chop/, 'chop'],
  [/chat|talk|teaching|selling/, 'chat'],
  [/lunch|eating|coffee|tea|sandwich|supper/, 'eat'],
  [/water|tending|flowerbed|arrang|bees|hives|feeding/, 'water'],
  [/read|paper|book|log|studying|marking|writing|stamping|sorting|letters|forms|codes/, 'read'],
  [/watch|looking|view|whales|gulls|boats|sea|swifts|timing|checking/, 'look'],
  [/bak|mend|nets|untangl|tinker|oil|wind|carv|sand|polish|fix|wax|herd|milk|cheese|making|heating|lighting|hanging|collect|building|counting|jarring|wiping|helping|closing|packing|running/, 'work'],
];

export function activityOf(doing: string | undefined): Activity {
  if (!doing) return 'idle';
  const d = doing.toLowerCase();
  for (const [re, a] of RULES) if (re.test(d)) return a;
  return 'idle';
}

/** How far from their spot they potter about (metres, in front of them only). */
export const WANDER: Record<Activity, number> = {
  idle: 1.1, sweep: 0.7, fish: 0, knit: 0, read: 0, chat: 0.25, eat: 0, water: 0.9, work: 0.35, chop: 0, look: 0.6, paint: 0, doze: 0,
};

/** Arm (x: forward is negative, z: out to the side) and head (x: nod, y: turn) angles at time `t`. */
export function activityPose(a: Activity, t: number, seed: number): { armL: [number, number]; armR: [number, number]; head: [number, number]; lean: number } {
  const s = Math.sin, k = seed * 1.7;
  switch (a) {
    case 'sweep': { const w = s(t * 2.4 + k); return { armL: [-0.7, -0.25 + w * 0.25], armR: [-0.9, 0.25 + w * 0.25], head: [0.25, w * 0.15], lean: 0.12 }; }
    case 'fish': { const tug = Math.max(0, s(t * 0.7 + k)) ** 12; return { armL: [-0.9, -0.15], armR: [-1.1 - tug * 0.5, 0.1], head: [0.1, s(t * 0.2 + k) * 0.1], lean: 0.04 }; }
    case 'knit': { const w = s(t * 7 + k) * 0.08; return { armL: [-1.0 + w, -0.35], armR: [-1.0 - w, 0.35], head: [0.35, 0], lean: 0.06 }; }
    case 'read': { const flip = (t + k) % 9 < 0.6 ? 0.3 : 0; return { armL: [-1.05, -0.3], armR: [-1.05 - flip, 0.3], head: [0.38, s(t * 0.5 + k) * 0.08], lean: 0.05 }; }
    case 'chat': { const g = s(t * 2.1 + k), h = s(t * 1.3 + k * 2); return { armL: [-0.3 - Math.max(0, h) * 0.9, -0.2], armR: [-0.3 - Math.max(0, g) * 1.0, 0.25 + g * 0.1], head: [0, s(t * 0.9 + k) * 0.18], lean: 0 }; }
    case 'eat': { const sip = (t + k) % 6 < 1.4 ? 1 : 0; return { armL: [-0.2, -0.1], armR: [-0.7 - sip * 1.4, 0.2 + sip * 0.25], head: [sip ? -0.15 : 0.08, 0], lean: 0 }; }
    case 'water': { const tilt = s(t * 0.8 + k); return { armL: [-0.2, -0.15], armR: [-0.9 - Math.max(0, tilt) * 0.35, 0.15], head: [0.32, s(t * 0.4 + k) * 0.15], lean: 0.1 }; }
    case 'work': { const w = s(t * 3.2 + k); return { armL: [-0.95 + w * 0.2, -0.2], armR: [-0.95 - w * 0.2, 0.2], head: [0.3, 0], lean: 0.1 }; }
    case 'chop': { const c = ((t * 0.8 + k) % 1.6) / 1.6, up = c < 0.7 ? c / 0.7 : 1 - (c - 0.7) / 0.3; return { armL: [-0.6 - up * 2.0, -0.1], armR: [-0.6 - up * 2.0, 0.1], head: [0.15, 0], lean: 0.15 - up * 0.1 }; }
    case 'look': { const turn = s(t * 0.35 + k); return { armL: [-0.1, -0.1], armR: [-2.4, 0.5], head: [-0.08, turn * 0.5], lean: 0 }; }
    case 'paint': { const w = s(t * 1.8 + k); return { armL: [-0.5, -0.25], armR: [-1.5 + w * 0.25, 0.3 + s(t * 2.7) * 0.15], head: [0.05, w * 0.1], lean: 0.03 }; }
    case 'doze': return { armL: [0.05, -0.05], armR: [0.05, 0.05], head: [0.45 + s(t * 0.6) * 0.04, 0.1], lean: 0.08 };
    default: { const look = s(t * 0.27 + k), shift = s(t * 0.4 + k * 3); return { armL: [shift * 0.08, -0.06], armR: [-shift * 0.08, 0.06], head: [0, look * 0.45], lean: 0 }; }
  }
}

/** A small prop held in the right hand for an activity (null: hands free). */
export function makeActivityProp(kit: Kit, a: Activity): THREE.Object3D | null {
  const g = new THREE.Group();
  const m = (geo: THREE.BufferGeometry, hex: string, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geo, kit.variant(hex));
    mesh.position.set(...pos); mesh.rotation.set(...rot);
    g.add(mesh);
    return mesh;
  };
  switch (a) {
    case 'sweep':
      m(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), '#9a6b48', [0, -0.35, 0.12], [0.35, 0, 0]);
      m(new THREE.ConeGeometry(0.16, 0.3, 8), '#d9b26a', [0, -0.95, 0.35], [0.35, 0, 0]);
      break;
    case 'fish':
      m(new THREE.CylinderGeometry(0.015, 0.025, 1.8, 6), '#6b4a3a', [0, -0.15, 0.75], [Math.PI / 2 - 0.5, 0, 0]);
      break;
    case 'knit':
      m(new THREE.SphereGeometry(0.09, 8, 6), '#d97a9a', [-0.08, -0.34, 0.12]);
      m(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), '#e0d0b0', [0, -0.32, 0.1], [0.8, 0, 0.4]);
      break;
    case 'read':
      m(new THREE.BoxGeometry(0.22, 0.03, 0.17), '#7a3b4a', [-0.06, -0.36, 0.12], [0.9, 0, 0]);
      m(new THREE.BoxGeometry(0.2, 0.035, 0.15), '#fff6e6', [-0.06, -0.345, 0.125], [0.9, 0, 0]);
      break;
    case 'eat':
      m(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 10), '#fff1dc', [0, -0.36, 0.06]);
      break;
    case 'water':
      m(new THREE.CylinderGeometry(0.09, 0.1, 0.18, 10), '#6aa0c8', [0, -0.42, 0.1]);
      m(new THREE.CylinderGeometry(0.015, 0.02, 0.22, 6), '#6aa0c8', [0, -0.38, 0.25], [1.1, 0, 0]);
      break;
    case 'chop':
      m(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), '#9a6b48', [0, -0.38, 0.12], [0.2, 0, 0]);
      m(new THREE.BoxGeometry(0.04, 0.16, 0.2), '#b8c0c8', [0, -0.68, 0.22], [0.2, 0, 0]);
      break;
    case 'look':
      m(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), '#3a3a4a', [0.05, -0.35, 0.05], [Math.PI / 2, 0, 0]);
      m(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), '#3a3a4a', [-0.05, -0.35, 0.05], [Math.PI / 2, 0, 0]);
      break;
    case 'paint':
      m(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), '#c9a06a', [0, -0.4, 0.06]);
      m(new THREE.SphereGeometry(0.025, 6, 4), '#d9506a', [0, -0.55, 0.06]);
      break;
    default:
      return null;
  }
  for (const o of g.children) o.castShadow = true;
  return g;
}
