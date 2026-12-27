// Renders the sound effects to a wav: same recipes as src/ui/audio.ts (tone, glide, filtered noise).
const fs = require('fs'), SR = 48000; let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 31 - 1; };
const mk = (secs) => ({ L: new Float32Array(Math.ceil(secs * SR)), R: new Float32Array(Math.ceil(secs * SR)) });
let B; const put = (i, v, pan) => { if (i < 0 || i >= B.L.length) return; B.L[i] += v * Math.min(1, 1 - pan); B.R[i] += v * Math.min(1, 1 + pan); };
const osc = { sine: Math.sin, triangle: (p) => 2 / Math.PI * Math.asin(Math.sin(p)), sawtooth: (p) => { const x = p / (2 * Math.PI); return 2 * (x - Math.floor(x + 0.5)); } };
const env = (t, d, g, a) => t < a ? g * (t / a) : g * Math.pow(0.0008, (t - a) / (d - a));
const glide = (f0, f1, at, d, g, type = 'sine', pan = 0) => { let p = 0; for (let n = 0; n < d * SR; n++) { const t = n / SR; p += 2 * Math.PI * f0 * Math.pow(f1 / f0, t / d) / SR; put(Math.round(at * SR) + n, osc[type](p) * env(t, d, g, Math.min(0.02, d / 3)), pan); } };
const tone = (f, at, d, g, type = 'sine', pan = 0) => glide(f, f, at, d, g, type, pan);
// noise through a state-variable filter; `shape` gives gain and cut-off over 0..1
const noise = (at, d, g, kind, freq, q = 1, shape, pan = 0) => { let lo = 0, ba = 0; for (let n = 0; n < d * SR; n++) { const t = n / SR, u = t / d, s = shape ? shape(u, t) : { g: env(t, d, 1, 0.01), f: 1 }; const f = 2 * Math.sin(Math.PI * Math.min(freq * s.f, 9000) / SR), hi = rnd() - lo - ba / q; ba += f * hi; lo += f * ba; put(Math.round(at * SR) + n, (kind === 'lowpass' ? lo : kind === 'highpass' ? hi : ba) * g * s.g, pan); } };
const S = {
  sea: (at, d, g) => { noise(at, d, g, 'lowpass', 520, 0.7, (u, t) => ({ g: Math.min(1, t / 1.2, (d - t) / 1.6) * (0.45 + 0.55 * Math.pow(Math.sin(t * 1.05 + 0.4), 2)), f: 0.7 + 0.8 * Math.pow(Math.sin(t * 1.05 + 0.4), 2) }), -0.2); noise(at, d, g * 0.5, 'bandpass', 1500, 0.8, (u, t) => ({ g: Math.min(1, t / 1.2, (d - t) / 1.6) * Math.pow(Math.sin(t * 0.9 + 1.6), 4), f: 1 }), 0.3); },
  wind: (at, d, g, i = 0.6, o = 0.6) => noise(at, d, g, 'bandpass', 480, 1.4, (u, t) => ({ g: Math.min(1, t / i, (d - t) / o) * (0.65 + 0.35 * Math.sin(t * 2.3)), f: 1 + 0.45 * Math.sin(t * 1.7) + 0.2 * Math.sin(t * 4.1) })),
  gull: (at, g = 0.05, pan = 0.4) => [0, 0.26, 0.5].forEach((t) => glide(1250, 760, at + t, 0.2, g, 'sawtooth', pan)),
  whoosh: (at, g = 0.3, d = 0.38, pan = 0) => noise(at, d, g, 'bandpass', 700, 1.1, (u) => ({ g: Math.pow(Math.sin(Math.PI * u), 1.6), f: 0.6 + 2.2 * Math.sin(Math.PI * Math.min(1, u * 1.1)) }), pan),
  bell: (at, g = 0.09) => { [1174.7, 2349, 2959, 587.3].forEach((f, i) => tone(f, at, [2.6, 1.6, 1.0, 3.2][i], g * [1, 0.4, 0.2, 0.6][i])); },
  boom: (at, g = 0.5) => { glide(110, 38, at, 0.9, g); noise(at, 0.25, g * 0.3, 'lowpass', 300, 0.8); },
  chime: (at, g = 0.05, k = 1) => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f * k, at + i * 0.09, 1.3, g)),
  boing: (at, g = 0.11, k = 1) => { [262, 392, 587].forEach((f, i) => tone(f * k, at + i * 0.045, 0.17, g, 'triangle')); glide(180 * k, 460 * k, at, 0.2, g * 0.7); },
  crash: (at, g = 0.5) => { noise(at, 0.32, g, 'lowpass', 1500, 0.9); noise(at + 0.01, 0.16, g * 0.7, 'bandpass', 2600, 1.4); glide(150, 50, at, 0.24, g * 0.8); for (let i = 0; i < 7; i++) { const f = 380 + 90 * ((i * 5) % 7); tone(f, at + 0.03 + i * 0.045 + (i % 3) * 0.012, 0.07, g * 0.16, 'triangle', (i % 3 - 1) * 0.5); } },
  step: (at, g = 0.1, k = 1, pan = 0) => { glide(170 * k, 80 * k, at, 0.07, g, 'sine', pan); noise(at, 0.05, g * 0.5, 'bandpass', 1300 * k, 1, null, pan); },
  katch: (at, g = 0.1) => { noise(at, 0.07, g * 1.6, 'lowpass', 900, 0.8); tone(660, at + 0.04, 0.14, g); tone(990, at + 0.12, 0.24, g); },
  paper: (at, g = 0.14) => { noise(at, 0.2, g, 'highpass', 2600, 0.7); noise(at + 0.16, 0.14, g * 0.6, 'highpass', 3400, 0.7); },
  chirp: (at, g = 0.03, pan = 0) => { glide(2200, 3200, at, 0.08, g, 'sine', pan); glide(2300, 3400, at + 0.16, 0.08, g, 'sine', pan); },
  drum: (at, g = 0.4) => { glide(130, 50, at, 0.3, g); noise(at, 0.08, g * 0.35, 'bandpass', 1700, 0.8); },
};
const run = (secs, file, list) => { B = mk(secs); list(S); const n = B.L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); let pk = 0; for (let i = 0; i < n; i++) { pk = Math.max(pk, Math.abs(B.L[i]), Math.abs(B.R[i])); b.writeInt16LE(Math.max(-1, Math.min(1, B.L[i])) * 32767, 44 + i * 4); b.writeInt16LE(Math.max(-1, Math.min(1, B.R[i])) * 32767, 46 + i * 4); } fs.writeFileSync(file, b); console.log(file, secs, 'peak', pk.toFixed(2)); };
module.exports = { run };
if (process.argv[2] === 'short') run(17.2, 'work/au/t2short.wav', (s) => {
  s.sea(0, 5.0, 0.32); s.gull(1.3); s.paper(3.7, 0.12); s.wind(4.6, 2.4, 0.22, 0.6, 0.5);
  s.boom(7.2, 0.5); s.bell(7.2, 0.1); s.whoosh(7.5, 0.25, 1.2); s.chime(8.7, 0.05);
  s.whoosh(9.6, 0.42, 0.7); s.wind(9.6, 1.2, 0.25, 0.2, 0.3); s.drum(10.8, 0.4); s.paper(11.0, 0.12);
  noise(12.0, 0.35, 0.3, 'bandpass', 1300, 0.8, (u) => ({ g: Math.pow(1 - u, 2), f: 1.4 - 0.6 * u })); [12.65, 12.8].forEach((t, i) => glide(300 + i * 60, 720 + i * 140, t, 0.09, 0.12)); tone(2600, 13.35, 0.12, 0.025); s.boom(13.85, 0.4); s.whoosh(14.0, 0.3, 0.9);
  s.boom(14.6, 0.4); s.bell(14.65, 0.08); s.sea(14.2, 3.0, 0.2);
});
else if (require.main === module) {
run(87.7, 'work/au/t2main.wav', (s) => {
  const twinkle = (at) => s.chime(at, 0.045), splash = (at, g = 0.3) => { noise(at, 0.35, g, 'bandpass', 1300, 0.8, (u) => ({ g: Math.pow(1 - u, 2), f: 1.4 - 0.6 * u })); glide(520, 180, at, 0.12, g * 0.3); }, pop = (at, k = 1) => glide(300 * k, 720 * k, at, 0.09, 0.12), crack = (at, d) => { for (let t = 0; t < d; t += 0.05 + 0.09 * Math.abs(rnd())) noise(at + t, 0.02, 0.12, 'bandpass', 2400, 1.2); }, cricket = (at, d) => { for (let t = 0; t < d; t += 0.55) for (let i = 0; i < 4; i++) tone(4100, at + t + i * 0.045, 0.03, 0.014, 'triangle', 0.4); }, burst = (at, pan) => { s.boom(at, 0.3); noise(at + 0.08, 0.8, 0.12, 'highpass', 3000, 0.7, (u) => ({ g: Math.pow(1 - u, 2), f: 1 }), pan); }, wipe = (at) => s.whoosh(at - 0.45, 0.3, 0.9);
  s.sea(0, 9.5, 0.35); s.gull(1.4); splash(0.5, 0.16); s.paper(3.7, 0.12); s.whoosh(6.4, 0.3, 0.7, 0.3); s.wind(7.6, 2.8, 0.2, 1, 0.6);
  s.boom(10.5, 0.5); s.bell(10.5, 0.1); s.whoosh(10.8, 0.25, 1.6, 0.3); s.chime(13.6, 0.05); wipe(15.3);
  for (let i = 0; i < 8; i++) s.step(15.5 + i * 0.27, 0.12, 1, i % 2 ? 0.2 : -0.2);
  [17.85, 18.0, 18.15].forEach((t, i) => s.step(t + 0.1, 0.16, 1.3 + i * 0.15)); s.boom(19.05, 0.35); s.chime(19.1, 0.04, 1.5);
  s.whoosh(20.15, 0.4, 0.5); s.katch(21.0, 0.1); [21.4, 21.95].forEach((t, i) => s.boing(t, 0.11, 1 + i * 0.2)); [22.6, 22.9].forEach((t) => s.crash(t, 0.4)); s.whoosh(23.7, 0.42, 0.7); s.wind(23.7, 1.4, 0.3, 0.2, 0.3);
  s.drum(24.9, 0.4); s.drum(25.5, 0.25); s.whoosh(26.1, 0.3, 0.9); s.katch(27.2, 0.1); s.chime(27.3, 0.05);
  wipe(29.7); s.sea(29.7, 5, 0.3); s.paper(34.7, 0.1); s.wind(36.9, 2.4, 0.18, 0.5, 0.5); s.sea(39.3, 2.6, 0.2); s.gull(42.6, 0.02, 0.6); [45.6, 45.85, 46.8, 47.05].forEach((t) => s.boom(t, 0.22));
  wipe(48.9); s.step(49.2, 0.14); s.chirp(49.9, 0.03, -0.4); s.chirp(50.8, 0.025, 0.5); splash(51.4); s.whoosh(52.3, 0.25, 0.3); splash(52.55, 0.35); pop(54.9); pop(55.05, 1.2); pop(55.2, 1.4); crack(56.1, 1.3); s.chime(57.35, 0.04); twinkle(59.1); s.step(61.0, 0.1); s.bell(61.0, 0.025);
  [63.3, 63.7, 64.1].forEach((t, i) => pop(t, 1 + i * 0.15)); s.chime(64.6, 0.05); s.sea(65.6, 1.6, 0.35); s.bell(66.9, 0.05);
  [68.1, 69.3, 70.5, 71.7].forEach((t, i) => { s.step(t, 0.1); pop(t + 0.05, 0.8 + i * 0.12); }); [73.6, 74.1, 74.8].forEach((t) => tone(2600, t, 0.12, 0.025)); cricket(75.3, 2.3); for (let i = 0; i < 6; i++) s.step(75.5 + i * 0.36, 0.07);
  s.boom(77.7, 0.45); s.wind(77.7, 1.3, 0.3, 0.1, 0.3); s.drum(78.9, 0.4); s.drum(80.1, 0.4); burst(80.3, -0.3); burst(80.95, 0.3); burst(81.7, 0);
  s.whoosh(81.7, 0.3, 1.6); s.boom(82.5, 0.4); s.bell(82.55, 0.08); s.sea(81.9, 5.6, 0.22); s.gull(85.6, 0.03);
}); }
