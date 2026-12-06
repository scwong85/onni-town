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
