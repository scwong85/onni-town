import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Kit } from './kit';

/** A baked mesh's vertex colours and the source materials they copy (so an art-style change can recolour them). */
export interface Tint { attr: THREE.BufferAttribute; spans: { mat: THREE.MeshToonMaterial; count: number }[] }

/**
 * Merge the rigid pieces of each moving part into one vertex-coloured mesh plus one outline (townsfolk, couriers
 * and, since Graphics PR 8, pets). Every mesh under `root` joins its nearest ancestor in `owners`; meshes with no
 * owner, hidden ones and any under a node marked `userData.noBake` stay as they are. Returns the tints to recolour.
 * `character`: the courier revamp's character material (rim light, hair sheen from `userData.sheen` on the meshes).
 */
export function bakeParts(root: THREE.Object3D, owners: Set<THREE.Object3D>, kit: Kit, character = false): Tint[] {
  root.updateWorldMatrix(true, true);
  const shown = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (!p.visible || p.userData.noBake) return false; return true; };
  type Bucket = { owner: THREE.Object3D; side: THREE.Side; hull: THREE.Material | null; shadow: boolean; geos: THREE.BufferGeometry[]; mats: THREE.MeshToonMaterial[]; meshes: THREE.Mesh[]; sheen: number[] };
  const buckets = new Map<string, Bucket>();
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4();
  for (const mesh of meshes) {
    let owner: THREE.Object3D | null = mesh.parent;
    while (owner && !owners.has(owner)) owner = owner.parent;
    const mat = mesh.material as THREE.MeshToonMaterial;
    if (!owner || Array.isArray(mesh.material) || !shown(mesh)) continue;
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.morphAttributes = {};
    g.applyMatrix4(m4.multiplyMatrices(inv.copy(owner.matrixWorld).invert(), mesh.matrixWorld));
    const hull = !!mesh.userData.hull;
    const key = `${owner.uuid}|${hull ? 'hull' : mat.side}`;
    let b = buckets.get(key);
    if (!b) { b = { owner, side: mat.side, hull: hull ? mat : null, shadow: mesh.castShadow, geos: [], mats: [], meshes: [], sheen: [] }; buckets.set(key, b); }
    b.meshes.push(mesh);
    b.geos.push(g);
    b.mats.push(mat);
    b.sheen.push(mesh.userData.sheen ?? 0);
  }
  for (const b of buckets.values()) for (const m of b.meshes) m.removeFromParent();
  const tints: Tint[] = [];
  for (const b of buckets.values()) {
    const geo = mergeGeometries(b.geos, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, b.hull ?? (character ? kit.characterMaterial(b.side) : kit.vertexMaterial(b.side)));
    mesh.castShadow = b.shadow;
    mesh.receiveShadow = !b.hull;
    if (b.hull) mesh.userData.hull = true;
    else {
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count * 3), 3));
      if (character) { // the hair sheen (Kit.patchCharacter): 1 on hair, 0 elsewhere
        const sheen = new Float32Array(geo.attributes.position!.count);
        let at = 0;
        b.geos.forEach((g, k) => { const n = g.attributes.position!.count; sheen.fill(b.sheen[k]!, at, at + n); at += n; });
        geo.setAttribute('sheen', new THREE.BufferAttribute(sheen, 1));
      }
      tints.push({ attr: geo.attributes.color as THREE.BufferAttribute, spans: b.geos.map((g, k) => ({ mat: b.mats[k]!, count: g.attributes.position!.count })) });
    }
    b.owner.add(mesh);
  }
  recolorTints(tints);
  return tints;
}

/** Copy the source materials' current colours into the baked vertex colours. */
export function recolorTints(tints: Tint[]): void {
  for (const t of tints) {
    const a = t.attr.array as Float32Array;
    let i = 0;
    for (const sp of t.spans) for (let v = 0; v < sp.count; v++, i += 3) { a[i] = sp.mat.color.r; a[i + 1] = sp.mat.color.g; a[i + 2] = sp.mat.color.b; }
    t.attr.needsUpdate = true;
  }
}
