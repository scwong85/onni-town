import * as THREE from 'three';

/**
 * A lighthouse's light: a long soft beam that fades out with distance and at its edges, and a glow round the lamp.
 * It turns with the clock, is faint by day and full at night. Used by the town's lighthouse and Fog Point's.
 */
export const BEAM = { turn: 0.6, lift: 0.03, day: 0.3, glowDay: 4, glowNight: 9 } as const;
/** How strong the beam is (0..1) for how far into the night it is (0..1). */
export const beamStrength = (night: number): number => BEAM.day + (1 - BEAM.day) * Math.min(1, Math.max(0, night));

export interface LightBeam {
  group: THREE.Group;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  update: (time: number, night: number) => void;
}

const VERT = `varying float vAlong; varying vec3 vN; varying vec3 vP; uniform float uLen;
void main(){ vAlong = position.x / uLen; vN = normalMatrix * normal; vec4 q = modelViewMatrix * vec4(position, 1.0); vP = q.xyz; gl_Position = projectionMatrix * q; }`;
// Seen from the side the middle of the cone is thickest; a camera inside it, or right beside the lamp, sees nothing hard.
const FRAG = `uniform float uA; uniform float uFall; uniform vec3 uC; varying float vAlong; varying vec3 vN; varying vec3 vP;
void main(){
  float d = abs(dot(normalize(vN), normalize(-vP)));
  float a = uA * pow(max(0.0, 1.0 - vAlong), uFall) * pow(d, 2.2) * smoothstep(1.0, 9.0, length(vP));
  gl_FragColor = vec4(uC * a, a);
}`;

let glowTex: THREE.Texture | null = null; // one small picture for every lamp, kept for good
function glowPicture(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,244,205,1)'); r.addColorStop(0.12, 'rgba(255,226,150,.75)'); r.addColorStop(0.4, 'rgba(255,190,100,.2)'); r.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return (glowTex = new THREE.CanvasTexture(c));
}

export function createLightBeam(): LightBeam {
  const group = new THREE.Group(), turning = new THREE.Group();
  const cone = (len: number, radius: number, fall: number, strength: number) => {
    const geo = new THREE.CylinderGeometry(radius, 0.55, len, 40, 1, true).translate(0, len / 2, 0).rotateZ(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: strength }, uFall: { value: fall }, uC: { value: new THREE.Color('#ffe2a0') }, uLen: { value: len } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 8;
    turning.add(mesh);
    return { geo, mat, strength };
  };
  const cones = [cone(150, 13, 1.4, 0.34), cone(110, 4.5, 1.7, 0.42)];
  turning.rotation.order = 'YZX';
  turning.rotation.z = BEAM.lift;
  const glowMat = new THREE.SpriteMaterial({ map: glowPicture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const glow = new THREE.Sprite(glowMat);
  glow.renderOrder = 9;
  group.add(turning, glow);
  return {
    group,
    geos: cones.map((c) => c.geo),
    mats: [...cones.map((c) => c.mat), glowMat],
    update(time, night) {
      const k = beamStrength(night);
      turning.rotation.y = time * BEAM.turn;
      for (const c of cones) c.mat.uniforms.uA!.value = c.strength * k;
      glow.scale.setScalar(BEAM.glowDay + (BEAM.glowNight - BEAM.glowDay) * night);
      glowMat.opacity = k;
    },
  };
}
