const LOOKUP = new Uint8Array(256).fill(255);
'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((c, i) => (LOOKUP[c.charCodeAt(0)] = i));

/** Decode base64 of little-endian signed 16-bit PCM into samples. */
export function decodePcm16(b64: string): Int16Array {
  let len = b64.length;
  while (len > 0 && b64[len - 1] === '=') len--;
  const byteLen = Math.floor((len * 3) / 4);
  const bytes = new Uint8Array(byteLen);
  let o = 0;
  for (let i = 0; i < len; i += 4) {
    const a = LOOKUP[b64.charCodeAt(i)];
    const b = LOOKUP[b64.charCodeAt(i + 1)];
    const c = i + 2 < len ? LOOKUP[b64.charCodeAt(i + 2)] : 0;
    const d = i + 3 < len ? LOOKUP[b64.charCodeAt(i + 3)] : 0;
    if (o < byteLen) bytes[o++] = (a << 2) | (b >> 4);
    if (o < byteLen) bytes[o++] = ((b & 15) << 4) | (c >> 2);
    if (o < byteLen) bytes[o++] = ((c & 3) << 6) | d;
  }
  const out = new Int16Array(byteLen >> 1);
  for (let i = 0; i < out.length; i++) out[i] = (bytes[2 * i] | (bytes[2 * i + 1] << 8)) << 16 >> 16;
  return out;
}
