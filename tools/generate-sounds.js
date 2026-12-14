// Synthesizes the built-in cue sounds as 16-bit mono WAV files.
// Run: node tools/generate-sounds.js
// Replace any file in assets/sounds with your own recording of the same name to change a sound.
const fs = require('fs');
const path = require('path');

const SR = 44100;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

function writeWav(name, samples) {
  // Normalise to -3 dBFS peak
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const gain = peak > 0 ? 0.708 / peak : 1;
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * gain)) * 32767), 44 + i * 2));
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log(`${name}: ${(samples.length / SR).toFixed(2)}s, ${(buf.length / 1024).toFixed(0)} KB`);
}

// Deterministic noise so regeneration gives identical files.
let seed = 12345;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

/** Struck metal: inharmonic partials, each decaying at its own rate, with slow beating from detuned twins. */
function bell({ f0, seconds, partials, strike = 0.35 }) {
  const n = Math.floor(SR * seconds);
  const out = new Float32Array(n);
  for (const [ratio, amp, t60, beat] of partials) {
    const k = Math.log(1000) / t60; // amplitude falls 60 dB in t60 seconds
    for (const detune of [-beat / 2, beat / 2]) {
      const w = 2 * Math.PI * (f0 * ratio + detune);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        out[i] += amp * 0.5 * Math.sin(w * t) * Math.exp(-k * t);
      }
    }
  }
  // Brief clapper strike: filtered noise burst
  let lp = 0;
  const strikeLen = Math.floor(SR * 0.03);
  for (let i = 0; i < strikeLen; i++) {
    lp += 0.35 * (rand() - lp);
    out[i] += strike * lp * Math.exp(-i / (SR * 0.006));
  }
  // 3 ms attack ramp, gentle fade over the last 15% so it never clicks
  const att = Math.floor(SR * 0.003);
  for (let i = 0; i < att; i++) out[i] *= i / att;
  const fade = Math.floor(n * 0.15);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= (i / fade) ** 2;
  return out;
}

// Temple bell (ghanta): bright brass fundamental with a warm low hum, ~6.5 s with a long audible tail.
writeWav('temple-bell.wav', bell({
  f0: 640, seconds: 6.5,
  partials: [
    // ratio, amplitude, t60 (s), beat (Hz)
    [0.5, 0.45, 11, 0.6],
    [1.0, 1.00, 10, 1.1],
    [1.19, 0.55, 8, 1.7],
    [1.56, 0.40, 7, 2.1],
    [2.0, 0.55, 6.5, 1.4],
    [2.74, 0.40, 4.5, 2.6],
    [3.76, 0.25, 3, 3.1],
    [5.15, 0.14, 1.8, 3.7],
  ],
}));

// Start chime: soft, short, rounded; clearly gentler than the bell.
function chime(freqs, seconds) {
  const n = Math.floor(SR * seconds);
  const out = new Float32Array(n);
  for (const [f, amp, t60, start] of freqs) {
    const k = Math.log(1000) / t60;
    const s0 = Math.floor(start * SR);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SR;
      const a = Math.min(1, t / 0.012); // 12 ms soft attack
      out[i] += amp * a * Math.sin(2 * Math.PI * f * t) * Math.exp(-k * t);
    }
  }
  const fade = Math.floor(n * 0.2);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= (i / fade) ** 2;
  return out;
}

writeWav('chime.wav', chime([
  [880, 1.0, 1.6, 0], [1318.5, 0.35, 1.1, 0], [1760, 0.12, 0.7, 0],
], 2.2));

// Attention cue: two gentle descending notes, distinct from chime and bell.
writeWav('attention.wav', chime([
  [740, 0.9, 1.2, 0], [1110, 0.25, 0.8, 0],
  [587, 0.9, 1.4, 0.55], [880, 0.25, 0.9, 0.55],
], 2.6));
