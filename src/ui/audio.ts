import type { StageSound } from '../sim/stage';
/** Tiny synthesised sound effects (no assets). The context is created on a user gesture. */
let ctx: AudioContext | null = null;
/** Graphics PR 4: every sound effect goes through one gain, the SFX slider (music has its own). */
let sfxBus: GainNode | null = null;
let sfxVolume = 1;
const out = (): AudioNode => {
  if (!sfxBus && ctx) { sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVolume; sfxBus.connect(ctx.destination); }
  return sfxBus ?? ctx!.destination;
};
/** The SFX slider, 0–1. */
export function setSfxVolume(v: number): void {
  sfxVolume = Math.max(0, Math.min(1, v));
  if (sfxBus && ctx) sfxBus.gain.setTargetAtTime(sfxVolume, ctx.currentTime, 0.05);
}

export function unlockAudio(): void {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) ctx = new Ctor();
  }
  void ctx?.resume();
}

function tone(freq: number, start: number, dur: number, gain = 0.12, type: OscillatorType = 'sine'): void {
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(out());
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** Golden-hour chime: rising major arpeggio. */
export const chime = (): void => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.16, 1.2, 0.1));
/** M29 step 6: a surprise close by: a soft, high twinkle (two notes up, one back). */
export const findChime = (): void => [1318.5, 1760, 1568].forEach((f, i) => tone(f, i * 0.1, 0.7, 0.05));
/** M37 Mail Hook: the line zipping out (two quick rising ticks). */
export const hookZip = (): void => [392, 784].forEach((f, i) => tone(f, i * 0.05, 0.12, 0.07, 'triangle'));
/** Wilma off a pet's back. */
export const boing = (): void => [262, 392, 587].forEach((f, i) => tone(f, i * 0.045, 0.14, 0.08, 'triangle'));
/** Siri's Stay up: a whoosh and a note, higher with every touch (1 to 3). */
export const stepUp = (n: number): void => { noise(0, 0.22, 0.05, 'bandpass', 900 + n * 500, 0.8); tone(440 * 2 ** ((n * 4) / 12), 0.02, 0.16, 0.07, 'triangle'); };
export const pickupBlip = (): void => { tone(660, 0, 0.12); tone(880, 0.08, 0.14); };
export const dropBlip = (): void => tone(330, 0, 0.14, 0.1, 'triangle');
/** The hand-off jingle: one note per star, a whole tone higher for each link of the chain (M16). */
export const deliverJingle = (stars: number, streak = 0): void => {
  const lift = 2 ** ((Math.min(5, streak) * 2) / 12);
  const notes = stars === 0 ? [294, 262] : [523.25, 659.25, 783.99].slice(0, Math.max(1, stars));
  notes.forEach((f, i) => tone(f * lift, i * 0.12, 0.4));
};
export const sunsetTone = (): void => [523.25, 392, 329.63].forEach((f, i) => tone(f, i * 0.3, 1.4, 0.08));

/** A frequency sweep (squeaks, meows, the chain's "aww"). */
function glide(from: number, to: number, start: number, dur: number, gain = 0.1, type: OscillatorType = 'sine', dest?: AudioNode): void {
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.04, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(dest ?? out());
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

let noiseBuf: AudioBuffer | null = null;
/** Filtered white noise (paper, steam, buzz, shaker). */
function noise(start: number, dur: number, gain: number, filter: BiquadFilterType, freq: number, q = 1, dest?: AudioNode): void {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = filter; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(dest ?? out());
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

/** The DELIVERED rubber stamp: a soft thump and a slap of paper. */
export const stampThunk = (stars: number): void => {
  glide(stars === 0 ? 120 : 150, 55, 0, 0.22, 0.3, 'sine');
  noise(0, 0.09, 0.12, 'bandpass', 1800, 0.8);
};
/** One coin counted into the purse. */
export const coinTick = (step: number): void => tone(1900 + (step % 4) * 120, 0, 0.06, 0.035, 'triangle');
/** A flourish line pops up under the stamp. */
export const flourishPip = (i: number): void => { tone(880 * 2 ** (i / 6), 0, 0.12, 0.05, 'triangle'); };
/** The chain ran out: a soft, descending "aww" (never a fail buzzer). */
export const chainAww = (): void => { glide(620, 410, 0, 0.55, 0.06, 'triangle'); glide(520, 340, 0.05, 0.6, 0.04, 'sine'); };

/* ---- Graphics PR 4: UI sounds, small and soft (they follow the SFX slider). */
/** Hover or focus on a button. */
export const uiTick = (): void => tone(2400, 0, 0.03, 0.018, 'triangle');
/** A tap or click that does something. */
export const uiTap = (): void => { tone(1250, 0, 0.05, 0.04, 'triangle'); tone(1650, 0.025, 0.05, 0.025, 'triangle'); };
/** Back, close, cancel: the tap turned down. */
export const uiBack = (): void => { tone(1100, 0, 0.05, 0.035, 'triangle'); tone(780, 0.035, 0.07, 0.03, 'triangle'); };
/** A page of the book or a menu turning. */
/** Cut scenes of story mode. */
export const stageSound = (id: StageSound): void => {
  if (id === 'van') { glide(70, 130, 0, 1.6, 0.09, 'sawtooth'); glide(130, 62, 1.6, 0.9, 0.08, 'sawtooth'); noise(2.4, 0.3, 0.06, 'bandpass', 1800, 1.5); }
  else if (id === 'horn') { tone(146.8, 0, 1.5, 0.12, 'sawtooth'); tone(110, 0.02, 1.5, 0.1, 'sawtooth'); }
  else if (id === 'bell') [0, 0.45, 0.9].forEach((t) => { tone(1174.7, t, 0.9, 0.08); tone(2349, t, 0.5, 0.03); });
  else if (id === 'catch') { noise(0, 0.06, 0.1, 'lowpass', 700, 0.8); tone(660, 0.05, 0.12); tone(990, 0.13, 0.2); }
  else if (id === 'gull') [0, 0.26, 0.5].forEach((t) => glide(1250, 760, t, 0.2, 0.09, 'sawtooth'));
  else if (id === 'splash') { noise(0, 0.5, 0.16, 'lowpass', 900, 0.6); noise(0.18, 0.6, 0.07, 'bandpass', 2400, 0.8); }
  else if (id === 'heart') [0, 0.24, 1, 1.24].forEach((t, i) => tone(i % 2 ? 52 : 62, t, 0.16, 0.24));
  else noise(0, 0.16, 0.05, 'highpass', 2600, 0.7);
};
/** A small drum: tok. */
/** One tooth of the reel. */
export const reelClick = (): void => { noise(0, 0.02, 0.045, 'bandpass', 2600, 2); };
export const drumTap = (): void => { glide(260, 120, 0, 0.16, 0.2, 'sine'); noise(0, 0.03, 0.05, 'bandpass', 1600, 0.8); };
/** A rocket far up: a thump, and then it crackles. */
export const fireworkPop = (n: number): void => { glide(150 + (n % 3) * 25, 45, 0, 0.5, 0.13, 'sine'); noise(0.02, 0.3, 0.05, 'lowpass', 700, 0.6); for (let i = 0; i < 6; i++) noise(0.35 + i * 0.09 + ((n * 7 + i * 3) % 5) * 0.012, 0.03, 0.016, 'highpass', 3800, 0.8); };
export const pageTurn = (): void => noise(0, 0.16, 0.05, 'highpass', 2600, 0.7);
/** Coins leave the purse: two bright clinks. */
export const coinSpend = (): void => { tone(2100, 0, 0.08, 0.04, 'triangle'); tone(2650, 0.06, 0.1, 0.035, 'triangle'); };
/** A Stamp picked: a lighter stampThunk. */
export const stampPick = (): void => { glide(190, 90, 0, 0.14, 0.16, 'sine'); noise(0, 0.05, 0.06, 'bandpass', 2000, 0.8); };

/** Recipient reaction sounds (M16, named in reactions.json). */
export const REACTION_SOUNDS = ['squeak', 'slurp', 'meow', 'buzz', 'cello', 'wheeze', 'chime', 'chirp', 'none'] as const;
export type ReactionSound = (typeof REACTION_SOUNDS)[number];
export function reactionSound(s: ReactionSound): void {
  switch (s) {
    case 'squeak': glide(900, 1700, 0, 0.14, 0.08, 'square'); glide(1600, 700, 0.16, 0.2, 0.06, 'square'); break;
    case 'slurp': noise(0, 0.5, 0.08, 'bandpass', 700, 4); glide(300, 900, 0, 0.45, 0.03, 'sine'); break;
    case 'meow': glide(500, 820, 0, 0.18, 0.06, 'sawtooth'); glide(820, 430, 0.18, 0.32, 0.05, 'sawtooth'); break;
    case 'buzz': for (let i = 0; i < 3; i++) glide(180 + i * 13, 230 + i * 9, i * 0.05, 1.3, 0.025, 'sawtooth'); break;
    case 'cello': [196, 246.94, 293.66, 392].forEach((f, i) => glide(f * 0.995, f, i * 0.32, 0.7, 0.07, 'sawtooth')); break;
    case 'wheeze': noise(0, 0.9, 0.05, 'bandpass', 900, 2); [349.23, 440, 523.25].forEach((f, i) => tone(f, 0.1 + i * 0.22, 0.5, 0.05, 'square')); break;
    case 'chime': [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, i * 0.09, 0.9, 0.06)); break;
    case 'chirp': glide(2200, 3200, 0.2, 0.08, 0.04, 'sine'); glide(2300, 3400, 0.36, 0.08, 0.04, 'sine'); break;
    default: break;
  }
}

/** Music for where you are and what time it is (M16; tracks in src/assets/music, credited in CREDITS.md). */
export type Situation = 'title' | 'town' | 'busy' | 'golden' | 'festival' | 'shop' | 'fogpoint' | 'snow' | 'night' | 'skerries' | 'chinatown' | 'chase';
const TRACKS = import.meta.glob('../assets/music/*.ogg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** Situations that share another's track: the title plays the owner's Golden hour (2026-12-12). */
const SHARED: Partial<Record<Situation, Situation>> = { title: 'golden' };
/** Until a district's own track is dropped into src/assets/music, it borrows a near neighbour's (docs/music.md). */
const FALLBACK: Partial<Record<Situation, Situation>> = { skerries: 'fogpoint', chinatown: 'town' };
const trackUrl = (s: Situation): string | undefined => {
  const own = TRACKS[`../assets/music/${SHARED[s] ?? s}.ogg`];
  const alt = FALLBACK[s];
  return own ?? (alt ? trackUrl(alt) : undefined);
};

/**
 * Background music: looped CC0 / public-domain tracks that cross-fade with the situation, over soft sea waves and
 * the odd gull. A full chain (×2.0) swells the mix: a brighter top and a quiet shaker.
 */
export class Music {
  private master: GainNode | null = null;
  private bright: BiquadFilterNode | null = null;
  private volume = 0.6;
  private golden = false;
  private swell = false;
  private hush = false;
  private want: Situation = 'town';
  private playing = new Map<Situation, { el: HTMLAudioElement; gain: GainNode; off: number }>();
  private nextWave = 0;
  private nextGull = 4;
  private nextShake = 0;
  private ended = false;

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && ctx) this.master.gain.setTargetAtTime(this.volume * 0.55, ctx.currentTime, 0.2);
  }
  setGolden(on: boolean): void { this.golden = on; }
  /** The ×2.0 chain swell. */
  setSwell(on: boolean): void {
    if (on === this.swell) return;
    this.swell = on;
    if (this.bright && ctx) this.bright.gain.setTargetAtTime(on ? 6 : 0, ctx.currentTime, 0.35);
  }
  /** Under water, or in the slow moment of a leap: everything dull and far away. */
  setHush(on: boolean): void {
    if (on === this.hush) return;
    this.hush = on;
    if (this.bright && ctx) this.bright.gain.setTargetAtTime(on ? -26 : this.swell ? 6 : 0, ctx.currentTime, 0.12);
  }
  get situation(): Situation { return this.want; }
  get swelling(): boolean { return this.swell; }

  private out(): GainNode | null {
    if (!ctx || ctx.state !== 'running') return null;
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.gain.value = this.volume * 0.55;
      this.bright = ctx.createBiquadFilter();
      this.bright.type = 'highshelf';
      this.bright.frequency.value = 2500;
      this.bright.gain.value = 0;
      this.bright.connect(this.master).connect(ctx.destination);
      this.nextWave = ctx.currentTime + 1;
    }
    return this.master;
  }

  private start(s: Situation): void {
    const url = trackUrl(s);
    if (!url || !ctx || !this.bright || this.playing.has(s)) return;
    const el = new Audio(url);
    el.loop = true;
    el.crossOrigin = 'anonymous';
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
    ctx.createMediaElementSource(el).connect(gain).connect(this.bright);
    el.play().catch(() => { this.playing.delete(s); });
    this.playing.set(s, { el, gain, off: 0 });
  }

  private wave(t0: number): void {
    const c = ctx!;
    const len = Math.floor(c.sampleRate * 3);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len) ** 2;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = c.createGain();
    g.gain.value = 0.1;
    src.connect(f).connect(g).connect(this.master!);
    src.start(t0);
  }

  /** Called every frame with what should be playing. */
  update(state: { day: { phase: string } }, _dt: number, situation?: Situation): void {
    this.ended = state.day.phase === 'ended';
    this.want = situation ?? (this.ended ? 'night' : this.golden ? 'golden' : 'town');
    if (!this.out() || !ctx) return;
    const now = ctx.currentTime;
    if (this.volume > 0 && !this.playing.has(this.want)) this.start(this.want);
    for (const [s, t] of this.playing) {
      const on = s === this.want && this.volume > 0;
      if (on !== (t.off === 0)) { t.off = on ? 0 : now; t.gain.gain.setTargetAtTime(on ? 1 : 0.0001, now, on ? 0.6 : 0.5); }
      // Faded right out: stop it (it starts again from the top next time).
      if (!on && now - t.off > 4) { t.el.pause(); t.el.removeAttribute('src'); this.playing.delete(s); }
    }
    if (this.volume <= 0) return;
    if (this.nextWave < now + 0.3) { this.wave(this.nextWave); this.nextWave += 5 + Math.random() * 4; }
    if (this.nextGull < now && !this.ended) {
      this.nextGull = now + 12 + Math.random() * 20;
      [1500, 1150].forEach((f, k) => glide(f, f * 0.8, k * 0.18, 0.25, 0.015, 'sawtooth', this.master!));
    }
    // The swell's shaker: soft eighth notes of filtered noise.
    if (this.swell && this.nextShake < now + 0.2) {
      if (this.nextShake < now) this.nextShake = now + 0.05;
      noise(this.nextShake - now, 0.07, 0.025 + (Math.round((this.nextShake * 4) % 2) ? 0.012 : 0), 'highpass', 6000, 0.7, this.master!);
      this.nextShake += 0.25;
    }
  }
}
