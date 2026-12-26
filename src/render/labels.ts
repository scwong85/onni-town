import * as THREE from 'three';
import { pickLabels, type LabelAsk } from './labelpick';

/** How a floating name tag looks: plain (a name), to (deliver here), from (has a parcel for you), wait (Gossip), speech (chatter). */
export type LabelTone = 'plain' | 'to' | 'from' | 'wait' | 'player' | 'speech' | 'quest' | 'door' | 'home';

// Darkish backgrounds: a bright white tag would bloom into a glow under the post-processing.
const TONES: Record<LabelTone, { bg: string; fg: string; sub: string }> = {
  plain: { bg: 'rgba(52,40,34,0.78)', fg: '#fff6e6', sub: '#e2d2bc' },
  to: { bg: 'rgba(214,150,24,0.95)', fg: '#ffffff', sub: '#fff2cc' },
  from: { bg: 'rgba(46,122,60,0.92)', fg: '#ffffff', sub: '#d8f2dc' },
  wait: { bg: 'rgba(120,84,40,0.88)', fg: '#fff6e6', sub: '#f2dcb8' },
  player: { bg: 'rgba(40,36,48,0.78)', fg: '#ffffff', sub: '#d8d0e8' },
  /** Townsfolk chatting, passers-by greeting you. */
  speech: { bg: 'rgba(78,64,104,0.86)', fg: '#fff6e6', sub: '#e6dcf2' },
  /** Quests (M14): ! a quest on offer, ? bring it back, and spots to visit. */
  quest: { bg: 'rgba(196,92,40,0.94)', fg: '#ffffff', sub: '#ffe6cc' },
  /** Town life: a house you can go into, and your own. */
  door: { bg: 'rgba(150,92,44,0.94)', fg: '#ffffff', sub: '#ffe9c4' },
  home: { bg: 'rgba(24,118,124,0.96)', fg: '#fff3c4', sub: '#dff6ee' },
};

/** World-space height of a one-line tag (metres); two-line tags are taller. */
const LINE_M = 0.46;

/**
 * Floating name tags (canvas sprites): always face the camera, drawn on top so they read through foliage.
 * Each distinct (text, tone) is drawn once and reused.
 */
export class Labels {
  private cache = new Map<string, { mat: THREE.SpriteMaterial; aspect: number; lines: number }>();
  private pool = new Map<string, THREE.Sprite>();
  private used = new Set<string>();

  constructor(private scene: THREE.Scene) {}

  private material(title: string, sub: string, tone: LabelTone): { mat: THREE.SpriteMaterial; aspect: number; lines: number } {
    const key = `${tone}|${title}|${sub}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const scale = 2;
    const font = `800 ${30 * scale}px Nunito, system-ui, sans-serif`;
    const subFont = `700 ${22 * scale}px Nunito, system-ui, sans-serif`;
    const measure = document.createElement('canvas').getContext('2d')!;
    measure.font = font;
    let w = measure.measureText(title).width;
    if (sub) { measure.font = subFont; w = Math.max(w, measure.measureText(sub).width); }
    const padX = 18 * scale, lineH = 38 * scale, subH = sub ? 28 * scale : 0;
    const cw = Math.ceil(w + padX * 2), ch = Math.ceil(lineH + subH + 10 * scale);
    {
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const g = c.getContext('2d')!;
      const t = TONES[tone];
      g.fillStyle = t.bg;
      const r = 16 * scale;
      g.beginPath();
      g.roundRect?.(0, 0, cw, ch, r);
      if (!g.roundRect) g.rect(0, 0, cw, ch);
      g.fill();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = t.fg;
      g.font = font;
      g.fillText(title, cw / 2, 5 * scale + lineH / 2);
      if (sub) { g.fillStyle = t.sub; g.font = subFont; g.fillText(sub, cw / 2, 5 * scale + lineH + subH / 2 - 4 * scale); }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false });
      const made = { mat, aspect: cw / ch, lines: sub ? 1.75 : 1 };
      this.cache.set(key, made);
      return made;
    }
  }

  /** Show a tag for `id` this frame at `pos` (its bottom edge). Call `begin` before and `end` after a frame's tags. */
  show(id: string, pos: { x: number; y: number; z: number }, title: string, sub: string, tone: LabelTone, bob = 0, size = 1): void {
    let s = this.pool.get(id);
    if (!s) { s = new THREE.Sprite(); s.renderOrder = 20; s.center.set(0.5, 0); this.scene.add(s); this.pool.set(id, s); }
    const { mat, aspect, lines } = this.material(title, sub, tone);
    if (s.material !== mat) s.material = mat;
    const h = LINE_M * lines * 1.15 * size;
    s.scale.set(h * aspect, h, 1);
    s.position.set(pos.x, pos.y + bob, pos.z);
    s.visible = true;
    this.used.add(id);
  }

  /**
   * M29 step 5: a tag that keeps to the words budget (labelpick.ts): words when near and among the few that matter
   * most, else just `icon` (or nothing). Shown at `end`.
   */
  ask(id: string, pos: { x: number; y: number; z: number }, title: string, sub: string, tone: LabelTone, bob: number, a: Omit<LabelAsk, 'id'>): void {
    this.asks.push({ id, pos, title, sub, tone, bob, a: { ...a, id } });
  }
  private asks: { id: string; pos: { x: number; y: number; z: number }; title: string; sub: string; tone: LabelTone; bob: number; a: LabelAsk }[] = [];

  begin(): void { this.used.clear(); this.asks = []; }

  end(none = false): void {
    if (none) { this.asks = []; this.used.clear(); }
    const how = pickLabels(this.asks.map((q) => q.a));
    for (const q of this.asks) {
      const h = how.get(q.id);
      if (h === 'text') this.show(q.id, q.pos, q.title, q.sub, q.tone, q.bob);
      else if (h === 'icon') this.show(q.id, q.pos, q.a.icon, '', q.tone, q.bob, 1.4); // a little bigger: it reads from afar
    }
    for (const [id, s] of this.pool) if (!this.used.has(id)) s.visible = false;
  }
}
