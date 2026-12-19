import * as THREE from 'three';

/**
 * M27 (play test: pets looked "combined from different shapes"): a pet's body and head as one smooth, organic
 * surface. Each part is described as a few rounded primitives (ellipsoids and tapered capsules) blended with a
 * smooth minimum, so a neck flows into the shoulders and a muzzle into the cheeks, and extracted as a mesh with
 * surface nets on a fine grid. Coat markings (a white chest, tabby stripes, patches, spots) are painted into the
 * vertex colours instead of being stuck on as extra blobs. Built once per kind and coat, then cached. Render only.
 */
export type V3 = readonly [number, number, number];

interface Base { col: number; k?: number }
/** An ellipsoid: centre, radii, an optional rotation (radians, XYZ). */
export interface Ell extends Base { t: 'ell'; c: V3; r: V3; rot?: V3 }
/** A capsule from `a` to `b` whose radius goes from `ra` to `rb` (a tapered limb, a neck, a horn, an ear). */
export interface Cap extends Base { t: 'cap'; a: V3; b: V3; ra: number; rb: number }
/** Colour only: vertices inside this ellipsoid take colour `col` (softly at its edge). Changes no shape. */
export interface Paint { t: 'paint'; c: V3; r: V3; col: number; rot?: V3; soft?: number; below?: number }
export type Prim = Ell | Cap | Paint;

export interface Sculpt {
  prims: Prim[];
  /** Grid step (m): smaller is smoother and slower. */
  step?: number;
}

const smin = (a: number, b: number, k: number): number => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

interface Compiled {
  shapes: { d: (x: number, y: number, z: number) => number; col: number; k: number }[];
  paints: { inside: (x: number, y: number, z: number) => number; col: number; below: number }[];
  min: THREE.Vector3; max: THREE.Vector3;
}

function rotInv(rot?: V3): THREE.Matrix4 | null {
  if (!rot || (rot[0] === 0 && rot[1] === 0 && rot[2] === 0)) return null;
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).invert();
}

function compile(s: Sculpt): Compiled {
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const grow = (c: V3, r: number) => { min.min(new THREE.Vector3(c[0] - r, c[1] - r, c[2] - r)); max.max(new THREE.Vector3(c[0] + r, c[1] + r, c[2] + r)); };
  const shapes: Compiled['shapes'] = [];
  const paints: Compiled['paints'] = [];
  const v = new THREE.Vector3();
  for (const p of s.prims) {
    if (p.t === 'ell') {
      const inv = rotInv(p.rot), [cx, cy, cz] = p.c, [rx, ry, rz] = p.r;
      grow(p.c, Math.max(rx, ry, rz));
      shapes.push({
        col: p.col, k: p.k ?? 0.04,
        d: (x, y, z) => {
          v.set(x - cx, y - cy, z - cz);
          if (inv) v.applyMatrix4(inv);
          const k0 = Math.hypot(v.x / rx, v.y / ry, v.z / rz);
          const k1 = Math.hypot(v.x / (rx * rx), v.y / (ry * ry), v.z / (rz * rz));
          return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
        },
      });
    } else if (p.t === 'cap') {
      const [ax, ay, az] = p.a, bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, bb = bx * bx + by * by + bz * bz;
      grow(p.a, p.ra); grow(p.b, p.rb);
      shapes.push({
        col: p.col, k: p.k ?? 0.04,
        d: (x, y, z) => {
          const px = x - ax, py = y - ay, pz = z - az;
          const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / bb));
          return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (p.ra + (p.rb - p.ra) * h);
        },
      });
    } else {
      const inv = rotInv(p.rot), [cx, cy, cz] = p.c, [rx, ry, rz] = p.r, soft = p.soft ?? 0.25;
      paints.push({
        col: p.col, below: p.below ?? Infinity,
        // 1 well inside, 0 outside, a soft rim between.
        inside: (x, y, z) => {
          v.set(x - cx, y - cy, z - cz);
          if (inv) v.applyMatrix4(inv);
          const q = Math.hypot(v.x / rx, v.y / ry, v.z / rz);
          return q >= 1 ? 0 : q <= 1 - soft ? 1 : (1 - q) / soft;
        },
      });
    }
  }
  const pad = 0.04;
  min.subScalar(pad); max.addScalar(pad);
  return { shapes, paints, min, max };
}

function field(c: Compiled, x: number, y: number, z: number): number {
  let d = Infinity;
  for (const s of c.shapes) d = d === Infinity ? s.d(x, y, z) : smin(d, s.d(x, y, z), s.k);
  return d;
}

/**
 * Mesh a sculpt (surface nets: one vertex per surface cell, at the mean of its edge crossings; a quad across every
 * crossed grid edge). Normals from the field's gradient, so the shading is smooth. Vertex colours are palette indices
 * into `palette` (see `paint`), kept in `userData.pal` so the colours can be redone when the art style changes.
 */
export function sculptGeometry(s: Sculpt): THREE.BufferGeometry {
  const c = compile(s);
  const h = s.step ?? 0.012;
  const nx = Math.ceil((c.max.x - c.min.x) / h) + 1, ny = Math.ceil((c.max.y - c.min.y) / h) + 1, nz = Math.ceil((c.max.z - c.min.z) / h) + 1;
  const X = (i: number) => c.min.x + i * h, Y = (j: number) => c.min.y + j * h, Z = (k: number) => c.min.z + k * h;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const f = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[at(i, j, k)] = field(c, X(i), Y(j), Z(k));
  // One vertex per cell (cell i,j,k spans grid points i..i+1) that the surface crosses.
  const cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const ci = (i: number, j: number, k: number) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos: number[] = [];
  const corners: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    for (let q = 0; q < 8; q++) { const [a, b, d] = corners[q]!; val[q] = f[at(i + a, j + b, k + d)]!; if (val[q]! < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [e0, e1] of edges) {
      const a = val[e0]!, b = val[e1]!;
      if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b), p0 = corners[e0]!, p1 = corners[e1]!;
      sx += p0[0] + (p1[0] - p0[0]) * t; sy += p0[1] + (p1[1] - p0[1]) * t; sz += p0[2] + (p1[2] - p0[2]) * t; n++;
    }
    cell[ci(i, j, k)] = pos.length / 3;
    pos.push(X(i) + (sx / n) * h, Y(j) + (sy / n) * h, Z(k) + (sz / n) * h);
  }
  // Quads: for each grid edge that crosses the surface, the four cells around it.
  const idx: number[] = [];
  const quad = (a: number, b: number, c2: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c2 < 0 || d < 0) return;
    if (flip) idx.push(a, c2, b, b, c2, d); else idx.push(a, b, c2, b, d, c2);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = f[at(i, j, k)]! < 0;
    if (i < nx - 1 && (f[at(i + 1, j, k)]! < 0) !== v0) quad(cell[ci(i, j - 1, k - 1)]!, cell[ci(i, j, k - 1)]!, cell[ci(i, j - 1, k)]!, cell[ci(i, j, k)]!, !v0);
    if (j < ny - 1 && (f[at(i, j + 1, k)]! < 0) !== v0) quad(cell[ci(i - 1, j, k - 1)]!, cell[ci(i - 1, j, k)]!, cell[ci(i, j, k - 1)]!, cell[ci(i, j, k)]!, !v0);
    if (k < nz - 1 && (f[at(i, j, k + 1)]! < 0) !== v0) quad(cell[ci(i - 1, j - 1, k)]!, cell[ci(i, j - 1, k)]!, cell[ci(i - 1, j, k)]!, cell[ci(i, j, k)]!, !v0);
  }
  // Smooth normals from the field, and each vertex's colour: the nearest shape's, then any paint over it.
  const nor = new Float32Array(pos.length), pal = new Uint8Array(pos.length / 3), pal2 = new Uint8Array(pos.length / 3), mix = new Float32Array(pos.length / 3);
  const e = h * 0.5;
  for (let q = 0; q < pos.length / 3; q++) {
    const x = pos[q * 3]!, y = pos[q * 3 + 1]!, z = pos[q * 3 + 2]!;
    let gx = field(c, x + e, y, z) - field(c, x - e, y, z), gy = field(c, x, y + e, z) - field(c, x, y - e, z), gz = field(c, x, y, z + e) - field(c, x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl; gy /= gl; gz /= gl;
    nor[q * 3] = gx; nor[q * 3 + 1] = gy; nor[q * 3 + 2] = gz;
    let best = Infinity, col = 0;
    for (const sh of c.shapes) { const d = sh.d(x, y, z); if (d < best) { best = d; col = sh.col; } }
    let over = col, w = 0;
    for (const p of c.paints) { if (y > p.below) continue; const m = p.inside(x, y, z); if (m > w) { w = m; over = p.col; } }
    pal[q] = col; pal2[q] = over; mix[q] = w;
  }
  // Wind every triangle to face along the field's normals (front faces out: the toon shading and the outline hull).
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]! * 3, b = idx[t + 1]! * 3, d = idx[t + 2]! * 3;
    const ux = pos[b]! - pos[a]!, uy = pos[b + 1]! - pos[a + 1]!, uz = pos[b + 2]! - pos[a + 2]!;
    const wx = pos[d]! - pos[a]!, wy = pos[d + 1]! - pos[a + 1]!, wz = pos[d + 2]! - pos[a + 2]!;
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    if (fx * (nor[a]! + nor[b]! + nor[d]!) + fy * (nor[a + 1]! + nor[b + 1]! + nor[d + 1]!) + fz * (nor[a + 2]! + nor[b + 2]! + nor[d + 2]!) < 0) { const tmp = idx[t + 1]!; idx[t + 1] = idx[t + 2]!; idx[t + 2] = tmp; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  geo.setAttribute('sheen', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
  geo.userData.pal = { pal, pal2, mix };
  geo.computeBoundingSphere();
  return geo;
}

/** Fill a sculpt's vertex colours from a palette of (already toned) colours. */
export function paintSculpt(geo: THREE.BufferGeometry, palette: readonly THREE.Color[]): void {
  const { pal, pal2, mix } = geo.userData.pal as { pal: Uint8Array; pal2: Uint8Array; mix: Float32Array };
  const a = (geo.attributes.color as THREE.BufferAttribute).array as Float32Array;
  for (let q = 0; q < pal.length; q++) {
    const c0 = palette[pal[q]!] ?? palette[0]!, c1 = palette[pal2[q]!] ?? c0, w = mix[q]!;
    a[q * 3] = c0.r + (c1.r - c0.r) * w; a[q * 3 + 1] = c0.g + (c1.g - c0.g) * w; a[q * 3 + 2] = c0.b + (c1.b - c0.b) * w;
  }
  geo.attributes.color!.needsUpdate = true;
}
