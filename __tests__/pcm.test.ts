import { decodePcm16 } from '../src/platform/pcm';

const encode = (samples: number[]) => {
  const buf = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => buf.writeInt16LE(s, i * 2));
  return buf.toString('base64');
};

describe('decodePcm16', () => {
  it('round-trips signed samples incl. extremes', () => {
    const s = [0, 1, -1, 32767, -32768, 12345, -12345];
    expect(Array.from(decodePcm16(encode(s)))).toEqual(s);
  });
  it('handles every padding length', () => {
    for (const n of [1, 2, 3, 4, 5, 1600]) {
      const s = Array.from({ length: n }, (_, i) => ((i * 7919) % 65536) - 32768);
      expect(Array.from(decodePcm16(encode(s)))).toEqual(s);
    }
  });
  it('returns empty for empty input', () => {
    expect(decodePcm16('').length).toBe(0);
  });
});
