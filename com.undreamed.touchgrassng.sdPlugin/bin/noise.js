// Seeded randomness and gradient noise.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Same text, same number between 0 and 1.
export function chance(text) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export function noise(seed) {
  const r = random(seed), order = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const p = Uint8Array.from({ length: 512 }, (_, i) => order[i & 255]), gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const one = (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, ix = x0 & 255, iy = y0 & 255, jx = (ix + 1) & 255;
    const u = step(0, 1, fx), v = step(0, 1, fy), a = p[p[ix] + iy], b = p[p[jx] + iy], c = p[p[ix] + iy + 1], d = p[p[jx] + iy + 1];
    const top = gx[a] * fx + gy[a] * fy, bottom = gx[c] * fx + gy[c] * (fy - 1);
    const left = top + (gx[b] * (fx - 1) + gy[b] * fy - top) * u, right = bottom + (gx[d] * (fx - 1) + gy[d] * (fy - 1) - bottom) * u;
    return left + (right - left) * v;
  };
  return (x, y, octaves = 3) => {
    let sum = 0, strength = 1, total = 0;
    for (let i = 0; i < octaves; i++) { sum += one(x, y) * strength; total += strength; strength *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; }
    return sum / total;
  };
}
