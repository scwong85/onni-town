/** Tiny synthesised sound effects (no assets). The context is created on a user gesture. */
let ctx: AudioContext | null = null;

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
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** Golden-hour chime: rising major arpeggio. */
export const chime = (): void => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.16, 1.2, 0.1));
export const pickupBlip = (): void => { tone(660, 0, 0.12); tone(880, 0.08, 0.14); };
export const dropBlip = (): void => tone(330, 0, 0.14, 0.1, 'triangle');
export const deliverJingle = (stars: number): void => {
  const notes = stars === 0 ? [294, 262] : [523.25, 659.25, 783.99].slice(0, Math.max(1, stars));
  notes.forEach((f, i) => tone(f, i * 0.12, 0.4));
};
export const sunsetTone = (): void => [523.25, 392, 329.63].forEach((f, i) => tone(f, i * 0.3, 1.4, 0.08));

/**
 * Procedural background music: a slow pentatonic music-box loop over a soft pad, with sea waves and the odd
 * gull. Warmer and a little faster in golden hour; quiet after sunset. No audio files.
 */
export class Music {
  private master: GainNode | null = null;
  private volume = 0.6;
  private golden = false;
  private nextNote = 0;
  private step = 0;
  private nextWave = 0;
  private nextGull = 4;
  private ended = false;

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && ctx) this.master.gain.setTargetAtTime(this.volume * 0.35, ctx.currentTime, 0.2);
  }
  setGolden(on: boolean): void { this.golden = on; }

  private out(): GainNode | null {
    if (!ctx || ctx.state !== 'running') return null;
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.gain.value = this.volume * 0.35;
      this.master.connect(ctx.destination);
      this.nextNote = ctx.currentTime + 0.5;
      this.nextWave = ctx.currentTime + 1;
    }
    return this.master;
  }

  private note(freq: number, t0: number, dur: number, gain: number, type: OscillatorType): void {
    const out = this.master!;
    const osc = ctx!.createOscillator();
    const g = ctx!.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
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
    g.gain.value = 0.18;
    src.connect(f).connect(g).connect(this.master!);
    src.start(t0);
  }

  /** Called every frame; schedules a little ahead of the audio clock. */
  update(state: { day: { phase: string } }, _dt: number): void {
    if (!this.out() || !ctx || this.volume <= 0) return;
    this.ended = state.day.phase === 'ended';
    const now = ctx.currentTime;
    // Pentatonic in C (golden hour: up a fourth to F, warmer).
    const root = this.golden ? 349.23 : 261.63;
    const scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
    const beat = this.ended ? 0.9 : this.golden ? 0.42 : 0.5;
    const tune = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 2, 4, 1, 2, 0, -1];
    while (this.nextNote < now + 0.3) {
      const i = tune[this.step % tune.length]!;
      if (i >= 0) this.note(root * scale[i]!, this.nextNote, beat * 2.2, this.ended ? 0.05 : 0.09, 'triangle');
      if (this.step % 8 === 0) this.note(root / 2, this.nextNote, beat * 7, 0.05, 'sine');
      if (this.step % 8 === 4) this.note((root / 2) * (3 / 2), this.nextNote, beat * 7, 0.04, 'sine');
      this.step++;
      this.nextNote += beat;
    }
    if (this.nextWave < now + 0.3) { this.wave(this.nextWave); this.nextWave += 5 + Math.random() * 4; }
    if (this.nextGull < now && !this.ended) {
      this.nextGull = now + 12 + Math.random() * 20;
      [1500, 1150].forEach((f, k) => this.note(f, now + k * 0.18, 0.25, 0.02, 'sawtooth'));
    }
  }
}
