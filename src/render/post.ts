import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { StyleDef } from './styles';

const GRADE = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
    uVignette: { value: 0.3 }, uTilt: { value: 0 }, uSat: { value: 1 }, uContrast: { value: 1 },
    uLift: { value: new THREE.Color('#ffffff') }, uGrain: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
  uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uVignette, uTilt, uSat, uContrast, uGrain; uniform vec3 uLift;
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    // tilt-shift: blur grows away from a focus band slightly below the screen centre
    float band = smoothstep(0.12, 0.62, abs(vUv.y - 0.46));
    float r = uTilt * band * 5.0;
    vec3 col = texture2D(tDiffuse, vUv).rgb;
    if (r > 0.25) {
      vec3 acc = col; float w = 1.0;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.399963; float rad = sqrt((float(i) + 0.5) / 12.0) * r;
        vec2 o = vec2(cos(a), sin(a)) * rad / uRes;
        acc += texture2D(tDiffuse, vUv + o).rgb; w += 1.0;
      }
      col = acc / w;
    }
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, uSat);
    col = (col - 0.5) * uContrast + 0.5;
    col *= mix(vec3(1.0), uLift, 0.35);
    vec2 q = vUv - 0.5;
    col *= 1.0 - uVignette * smoothstep(0.25, 0.85, length(q * vec2(1.0, 0.9)));
    col += (hash(vUv * uRes + uTime) - 0.5) * uGrain;
    gl_FragColor = vec4(col, 1.0);
  }`,
};

/** Bloom + grade (tilt-shift, vignette, saturation, tint, grain) + output; each style sets the amounts. */
export class Post {
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;

  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, style: StyleDef) {
    const size = renderer.getSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(size.clone(), 0.4, 0.8, 0.8);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GRADE);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.setStyle(style);
    this.resize(size.x, size.y);
  }

  private style: StyleDef | null = null;
  private snowDay = false;
  /** Snow day: bright ground would bloom into glare, so the bloom is much weaker and starts higher. */
  setSnowDay(on: boolean): void { if (on !== this.snowDay) { this.snowDay = on; if (this.style) this.setStyle(this.style); } }

  setStyle(s: StyleDef): void {
    this.style = s;
    const p = s.post;
    this.bloom.strength = this.snowDay ? p.bloom * 0.3 : p.bloom; this.bloom.radius = p.bloomRadius; this.bloom.threshold = this.snowDay ? Math.min(1, p.bloomThreshold + 0.12) : p.bloomThreshold;
    const u = this.grade.uniforms;
    u.uVignette!.value = p.vignette; u.uTilt!.value = p.tiltShift; u.uSat!.value = p.saturation; u.uContrast!.value = p.contrast;
    (u.uLift!.value as THREE.Color).set(p.lift); u.uGrain!.value = p.grain;
  }

  resize(w: number, h: number): void {
    const pr = this.renderer.getPixelRatio();
    this.composer.setSize(w, h);
    this.grade.uniforms.uRes!.value.set(w * pr, h * pr);
  }

  render(time: number): void {
    this.grade.uniforms.uTime!.value = time % 100;
    this.composer.render();
  }
}
