import { OmDetector, ChantEvent, RejectedEvent } from '../src/detection/omDetector';
import { SR, breathing, concat, feed, hum, mix, resetSeed, silence, speech, whiteNoise } from './signals';

function run(signal: Float32Array, cfg = {}, chunk = 1600) {
  const chants: ChantEvent[] = [];
  const rejected: RejectedEvent[] = [];
  const d = new OmDetector({ onChant: (e) => chants.push(e), onRejected: (e) => rejected.push(e) }, cfg);
  feed(d, concat([silence(2), signal, silence(2)]), chunk);
  d.flush();
  return { chants, rejected, d };
}
beforeEach(() => resetSeed());

describe('OmDetector: genuine chants', () => {
  it('counts one 12 s Om (4 s A + 4 s U + 4 s M)', () => {
    const { chants } = run(hum(12));
    expect(chants).toHaveLength(1);
    expect(chants[0].durationMs).toBeGreaterThan(11000);
    expect(chants[0].medianF0Hz).toBeGreaterThan(120);
    expect(chants[0].medianF0Hz).toBeLessThan(140);
  });

  it('counts 21 chants separated by breaths', () => {
    const parts: Float32Array[] = [];
    for (let i = 0; i < 21; i++) parts.push(hum(12, 130 + (i % 3)), silence(1.5));
    const { chants } = run(concat(parts));
    expect(chants).toHaveLength(21);
  });

  it('works for higher voices and quieter chanting', () => {
    expect(run(hum(12, 210)).chants).toHaveLength(1);
    expect(run(hum(12, 130, 0.02)).chants).toHaveLength(1);
  });

  it('counts a chant once even with a brief dropout (< 0.4 s)', () => {
    const { chants } = run(concat([hum(5, 130), silence(0.3), hum(6, 130)]));
    expect(chants).toHaveLength(1);
  });

  it('counts two chants separated by a normal 1 s breath as two', () => {
    const { chants } = run(concat([hum(10), silence(1), hum(10)]));
    expect(chants).toHaveLength(2);
  });

  it('is independent of microphone chunk size', () => {
    for (const chunk of [160, 1000, 1600, 4096, 7]) {
      resetSeed();
      expect(run(hum(12), {}, chunk).chants).toHaveLength(1);
    }
  });

  it('still counts a chant over steady room noise', () => {
    const sig = mix(hum(12, 130, 0.25), whiteNoise(12, 0.01));
    expect(run(sig).chants).toHaveLength(1);
  });

  it('emits the count only when the chant ends, not before', () => {
    const chants: ChantEvent[] = [];
    const d = new OmDetector({ onChant: (e) => chants.push(e) });
    feed(d, concat([silence(2), hum(12)]));
    expect(chants).toHaveLength(0);
    feed(d, silence(1));
    expect(chants).toHaveLength(1);
  });
});

describe('OmDetector: false-positive prevention', () => {
  it('ignores silence and room noise', () => {
    expect(run(silence(30)).chants).toHaveLength(0);
    expect(run(whiteNoise(30, 0.05)).chants).toHaveLength(0);
    expect(run(whiteNoise(30, 0.4)).chants).toHaveLength(0);
  });

  it('ignores breathing', () => {
    const parts: Float32Array[] = [];
    for (let i = 0; i < 8; i++) parts.push(breathing(2.5), silence(1));
    const r = run(concat(parts));
    expect(r.chants).toHaveLength(0);
  });

  it('ignores speech', () => {
    const r = run(speech(40));
    expect(r.chants).toHaveLength(0);
  });

  it('rejects short hums, coughs and clicks', () => {
    const r = run(concat([hum(2), silence(1), hum(0.3), silence(1), hum(4), silence(1)]));
    expect(r.chants).toHaveLength(0);
    expect(r.rejected.some((x) => x.reason === 'too-short')).toBe(true);
  });

  it('rejects a siren-like glide (unstable pitch)', () => {
    const n = 8 * SR;
    const sig = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const f = 110 + 200 * Math.abs(Math.sin((2 * Math.PI * i) / (SR * 1.3)));
      phase += (2 * Math.PI * f) / SR;
      sig[i] = 0.25 * (Math.sin(phase) + Math.sin(2 * phase) / 2);
    }
    expect(run(sig).chants).toHaveLength(0);
  });

  it('ignores very low mains hum below the voice range', () => {
    expect(run(hum(12, 50)).chants).toHaveLength(0);
  });

  it('ignores sound while suppressed (our own cues), and resumes afterwards', () => {
    const chants: ChantEvent[] = [];
    const d = new OmDetector({ onChant: (e) => chants.push(e) });
    feed(d, silence(1));
    d.suppressFor(14000);
    feed(d, concat([hum(12), silence(2)]));
    expect(chants).toHaveLength(0);
    feed(d, concat([hum(12), silence(2)]));
    expect(chants).toHaveLength(1);
  });
});

describe('OmDetector: diagnostics', () => {
  it('reports frames for the live meter', () => {
    let voicedFrames = 0, frames = 0;
    const d = new OmDetector({ onFrame: (f) => { frames++; if (f.voiced) voicedFrames++; } });
    feed(d, concat([silence(1), hum(3), silence(1)]));
    expect(frames).toBeGreaterThan(140);
    expect(voicedFrames).toBeGreaterThan(70);
  });

  it('flags absurdly long continuous sound as tooLong but counts once', () => {
    expect(run(hum(40)).chants.map((c) => c.tooLong)).toEqual([true]);
  });
});
