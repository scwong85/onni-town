import * as THREE from 'three';

/** The few shapes that everything held up in Town life is made of (lifemodels.ts, craftmodels.ts). `Kit` puts one in place: a shape, a colour, where, how turned, how big. */
export type V3 = [number, number, number];
export interface Kit { (g: THREE.BufferGeometry, hex: string, at?: V3, turn?: V3, size?: V3 | number, soft?: number): THREE.Mesh }
export const sphere = (r: number, n = 20) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), tube = (a: number, b: number, h: number, n = 24) => new THREE.CylinderGeometry(a, b, h, n), box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
export const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32);
export const bent = (pts: V3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 28, r, 9);
export const leafShape = (l: number, w: number) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w, l * 0.4, 0, l); s.quadraticCurveTo(-w, l * 0.4, 0, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); };
/** A flat ring lying down, or standing up. */
export const ring = (r: number, w: number, n = 28) => new THREE.TorusGeometry(r, w, 10, n);
export const cone = (r: number, h: number, n = 16) => new THREE.ConeGeometry(r, h, n);
