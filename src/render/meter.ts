import * as THREE from 'three';

/** Needle positions drawn (each side); a texture each, made once. */
const STEPS = 12;
const W = 192, H = 48;

/**
 * M23c Tower's balance meter: a needle over a tall stack that leans with its sway, green in the middle (steady),
 * red at the ends. One sprite per courier, shown while the stack is tall enough to sway.
 */
export class BalanceMeter {
  private mats = new Map<string, THREE.SpriteMaterial>();
  private sprites = new Map<number, THREE.Sprite>();
  private used = new Set<number>();

  constructor(private scene: THREE.Scene) {}

  private material(step: number, braced: boolean): THREE.SpriteMaterial {
    const key = `${step}|${braced ? 1 : 0}`;
    const hit = this.mats.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(40,34,30,0.75)';
    g.beginPath();
    g.roundRect?.(0, 0, W, H, 14);
    if (!g.roundRect) g.rect(0, 0, W, H);
    g.fill();
    // Red, amber, green, amber, red: green is under a third of full sway, red past two thirds.
    const x0 = 12, w = W - 24, y = 16, h = 16;
    const band = (from: number, to: number, col: string) => { g.fillStyle = col; g.fillRect(x0 + w * (from + 1) / 2, y, w * (to - from) / 2, h); };
    band(-1, -2 / 3, '#d9573f'); band(-2 / 3, -1 / 3, '#e8b04a'); band(-1 / 3, 1 / 3, braced ? '#8fd4ff' : '#6cbf5a'); band(1 / 3, 2 / 3, '#e8b04a'); band(2 / 3, 1, '#d9573f');
    const nx = x0 + w * (step / STEPS + 1) / 2;
    g.fillStyle = '#fffaf2';
    g.strokeStyle = '#2b2420';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(nx, y - 10); g.lineTo(nx - 7, y - 2); g.lineTo(nx + 7, y - 2); g.closePath();
    g.fill(); g.stroke();
    g.fillRect(nx - 2.5, y - 2, 5, h + 8);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    this.mats.set(key, mat);
    return mat;
  }

  begin(): void { this.used.clear(); }

  /** Show courier `id`'s meter at `at` for a sway of -1..1 (- is to his left). */
  show(id: number, at: { x: number; y: number; z: number }, sway: number, braced: boolean): void {
    let s = this.sprites.get(id);
    if (!s) {
      s = new THREE.Sprite();
      s.renderOrder = 999;
      s.scale.set(1.2, 0.3, 1);
      this.scene.add(s);
      this.sprites.set(id, s);
    }
    s.material = this.material(Math.round(Math.max(-1, Math.min(1, sway)) * STEPS), braced);
    s.position.set(at.x, at.y, at.z);
    s.visible = true;
    this.used.add(id);
  }

  end(): void { for (const [id, s] of this.sprites) if (!this.used.has(id)) s.visible = false; }
}
