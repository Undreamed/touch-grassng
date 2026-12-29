// Draws a placeholder for somebody else's key, the same ones the demo page uses, for pictures made without a browser.
import { ICONS } from "../demo/icons.js";

// An SVG path as a list of polylines. Knows M, L, H, V, Z and circular A, large and small
function lines(path) {
  const all = [];
  let x = 0, y = 0, line = null;
  for (const [, letter, rest] of path.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const v = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number), kind = letter.toUpperCase(), near = letter !== kind, size = { M: 2, L: 2, H: 1, V: 1, A: 7, Z: 0 }[kind];
    if (kind === "Z") { [x, y] = line[0]; line.push([x, y]); continue; }
    for (let i = 0; i < v.length; i += size) {
      const from = [x, y], one = v.slice(i, i + size), dx = near ? x : 0, dy = near ? y : 0;
      if (kind !== "V") x = one.at(kind === "H" ? -1 : -2) + dx;
      if (kind !== "H") y = one.at(-1) + dy;
      if (kind === "M" && !i) all.push((line = [[x, y]]));
      else if (kind === "A") line.push(...arc(from, [x, y], one[0], one[3], one[4]));
      else line.push([x, y]);
    }
  }
  return all;
}
function arc([ax, ay], [bx, by], radius, large, sweep) {
  const half = Math.hypot(bx - ax, by - ay) / 2, r = Math.max(radius, half), high = Math.sqrt(r * r - half * half) * (large === sweep ? -1 : 1);
  const cx = (ax + bx) / 2 - (high * (by - ay)) / (2 * half), cy = (ay + by) / 2 + (high * (bx - ax)) / (2 * half), start = Math.atan2(ay - cy, ax - cx);
  let turn = Math.atan2(by - cy, bx - cx) - start;
  if (sweep && turn <= 0) turn += Math.PI * 2;
  if (!sweep && turn >= 0) turn -= Math.PI * 2;
  return Array.from({ length: 16 }, (_, i) => [cx + r * Math.cos(start + (turn * (i + 1)) / 16), cy + r * Math.sin(start + (turn * (i + 1)) / 16)]);
}
const away = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };

// Returns raw scanlines like Pixels.cut(): a zero, then red, green and blue for every pixel
export function button(number, size) {
  const [hex, path] = ICONS[number % ICONS.length], color = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), parts = lines(path).flatMap((line) => line.slice(1).map((to, i) => [line[i], to])), unit = 24 / (size * 0.56), out = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5 - size * 0.22) * unit, v = (y + 0.5 - size * 0.22) * unit, cover = Math.max(0, Math.min(1, (0.85 - Math.min(...parts.map(([a, b]) => away(u, v, a, b)))) / unit + 0.5));
    color.forEach((one, c) => { out[y * (size * 3 + 1) + 1 + x * 3 + c] = one + (255 - one) * cover; });
  }
  return out;
}
