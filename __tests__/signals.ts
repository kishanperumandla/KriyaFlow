// Synthetic test signals at 16 kHz.
export const SR = 16000;

let seed = 7;
export const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
export const resetSeed = (s = 7) => (seed = s);

/** Voiced hum: harmonic-rich tone with slight vibrato and soft attack/release. */
export function hum(seconds: number, f0 = 130, amp = 0.25, vibrato = 0.01): Float32Array {
  const n = Math.floor(seconds * SR);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = f0 * (1 + vibrato * Math.sin(2 * Math.PI * 5 * t));
    phase += (2 * Math.PI * f) / SR;
    let v = 0;
    for (let k = 1; k <= 8; k++) v += Math.sin(k * phase) / k;
    const env = Math.min(1, t / 0.15, (seconds - t) / 0.2);
    out[i] = amp * env * v;
  }
  return out;
}

export function silence(seconds: number, noise = 0.003): Float32Array {
  const out = new Float32Array(Math.floor(seconds * SR));
  for (let i = 0; i < out.length; i++) out[i] = noise * rnd();
  return out;
}

export function whiteNoise(seconds: number, amp: number): Float32Array {
  const out = new Float32Array(Math.floor(seconds * SR));
  for (let i = 0; i < out.length; i++) out[i] = amp * rnd();
  return out;
}

/** Breathing: low-passed noise swelling over ~2 s. */
export function breathing(seconds: number, amp = 0.08): Float32Array {
  const out = new Float32Array(Math.floor(seconds * SR));
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    lp += 0.2 * (rnd() - lp);
    const env = Math.sin((Math.PI * i) / out.length) ** 2;
    out[i] = amp * 3 * lp * env;
  }
  return out;
}

/** Speech-like: short voiced syllables with moving pitch and small gaps. */
export function speech(seconds: number, amp = 0.2): Float32Array {
  const parts: Float32Array[] = [];
  let total = 0;
  let k = 0;
  while (total < seconds) {
    const len = 0.12 + 0.25 * Math.abs(rnd());
    const f = 110 + 120 * Math.abs(Math.sin(k * 1.7)) + 20 * k % 60;
    parts.push(hum(len, f, amp, 0.08));
    const gap = 0.06 + 0.2 * Math.abs(rnd());
    parts.push(silence(gap, 0.004));
    total += len + gap;
    k++;
  }
  return concat(parts);
}

export function concat(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function mix(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(Math.max(a.length, b.length));
  for (let i = 0; i < out.length; i++) out[i] = (a[i] ?? 0) + (b[i] ?? 0);
  return out;
}

/** Feed in odd-sized chunks like a real microphone stream. */
export function feed(detector: { push(s: Float32Array): void }, signal: Float32Array, chunk = 1600) {
  for (let i = 0; i < signal.length; i += chunk) detector.push(signal.subarray(i, Math.min(signal.length, i + chunk)));
}
