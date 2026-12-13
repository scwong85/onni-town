import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * Faces, hair and figures for townsfolk, passers-by and the couriers. Since the courier revamp a face is painted
 * (render/facepaint.ts) and the hair styles are modelled in the doll (tools/blender/courier.py); what is left here are
 * the types and the figure cues. Everything is Head-local or root-local: the head is about a sphere of radius 0.44
 * at the Head node, its face looks along +z; the body's root has the feet at y 0 and the head at y 1.32.
 */
export type EyeStyle = 'round' | 'wide' | 'smile' | 'narrow' | 'dot' | 'sleepy';
export type BrowStyle = 'thin' | 'thick' | 'bushy' | 'arched' | 'worried' | 'none';
export type MouthStyle = 'smile' | 'grin' | 'flat' | 'o' | 'smirk' | 'cat';
export type HairStyle = 'short' | 'crop' | 'bald' | 'swept' | 'spiky' | 'bob' | 'long' | 'ponytail' | 'braids' | 'curly' | 'bun';

export interface Face {
  eyes: EyeStyle;
  /** Iris colour (round / wide eyes). */
  iris?: string;
  brows?: BrowStyle;
  mouth?: MouthStyle;
  /** Upper lashes with a flick at the outer corner. */
  lashes?: boolean;
  /** Lip colour (otherwise the mouth is a dark line). */
  lips?: string;
  freckles?: boolean;
  blush?: boolean;
  nose?: boolean;
  /** Laugh lines and crow's feet: an older face. */
  wrinkles?: boolean;
  /** Stubble on the jaw (a shade of the hair colour). */
  stubble?: boolean;
}

/** The hair styles modelled in the doll (tools/blender/courier.py: a Hair_<style> node each); 'default' is its own. */
export const HAIR_STYLES: (HairStyle | 'default')[] = ['default', 'short', 'crop', 'bald', 'swept', 'spiky', 'bob', 'long', 'ponytail', 'braids', 'curly', 'bun'];

const shade = (hex: string, f: number) => {
  const c = new THREE.Color(hex);
  return `#${c.multiplyScalar(f).getHexString()}`;
};

class Builder {
  readonly g = new THREE.Group();
  constructor(private kit: Kit) {}
  add(geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, outline = false): THREE.Mesh {
    const m = new THREE.Mesh(geo, this.kit.variant(hex));
    m.position.set(x, y, z);
    if (outline) m.add(new THREE.Mesh(this.kit.hull(geo), this.kit.outlineMaterial(1)));
    this.g.add(m);
    return m;
  }
}

/**
 * Figure cues on the body (root-local, under the coat): a flared skirt below the coat for 'f', broader
 * shoulders and a shirt collar for 'm'.
 */
export function makeFigure(kit: Kit, figure: 'f' | 'm', coat: string, skirt?: string): THREE.Object3D {
  const b = new Builder(kit);
  if (figure === 'f') {
    b.add(new THREE.CylinderGeometry(0.37, 0.47, 0.3, 20, 1, true).scale(1, 1, 0.9), skirt ?? shade(coat, 0.8), 0, 0.22, 0, true)
      .material = kit.variant(skirt ?? shade(coat, 0.8), THREE.DoubleSide);
    b.add(new THREE.TorusGeometry(0.47, 0.022, 6, 24).scale(1, 0.9, 1), shade(skirt ?? coat, 1.25), 0, 0.075, 0).rotation.x = Math.PI / 2;
  } else {
    for (const sx of [-1, 1]) b.add(new THREE.SphereGeometry(0.15, 12, 8).scale(1.1, 0.75, 1), coat, sx * 0.27, 0.86, 0, true);
    for (const sx of [-1, 1]) {
      const c = b.add(new THREE.BoxGeometry(0.12, 0.09, 0.03), '#fffaf2', sx * 0.07, 1.0, 0.2);
      c.rotation.set(-0.3, 0, sx * 0.6);
    }
  }
  return b.g;
}
