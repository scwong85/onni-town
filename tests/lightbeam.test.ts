import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BEAM, beamStrength, createLightBeam } from '../src/render/beam';

describe('the lighthouse beam', () => {
  // (No canvas in Node: the glow's picture is drawn into a stand-in.)
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop: () => undefined }), fillRect: () => undefined }) }) });

  it('is faint by day and full at night', () => {
    expect(beamStrength(0)).toBeCloseTo(BEAM.day);
    expect(beamStrength(1)).toBe(1);
    expect(beamStrength(0.5)).toBeGreaterThan(beamStrength(0.2));
  });

  it('turns with the clock, brightens with the night, and lists everything to be disposed of', () => {
    const b = createLightBeam(), strength = () => (b.mats[0] as THREE.ShaderMaterial).uniforms.uA!.value as number;
    b.update(0, 0);
    const day = strength(), at = b.group.children[0]!.rotation.y;
    b.update(1, 1);
    expect(strength()).toBeGreaterThan(day * 2);
    expect(b.group.children[0]!.rotation.y - at).toBeCloseTo(BEAM.turn);
    const geos = new Set<unknown>(), mats = new Set<unknown>();
    b.group.traverse((o) => { if (o instanceof THREE.Mesh) { geos.add(o.geometry); mats.add(o.material); } else if (o instanceof THREE.Sprite) mats.add(o.material); });
    expect(new Set(b.geos)).toEqual(geos);
    expect(new Set(b.mats)).toEqual(mats);
  });
});
