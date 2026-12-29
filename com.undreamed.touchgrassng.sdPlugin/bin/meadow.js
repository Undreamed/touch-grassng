// Paints one continuous meadow across the whole deck, including the strips hidden between the keys. Keys only show their slice of it.
// Every blade has a fixed spot and appears once the grass has come that far, starting at the tile's origins. That is the center for the
// first blade, and every side the grass is creeping in from.
import { chance, clamp, noise, random, step } from "./noise.js";
import { Pixels } from "./pixels.js";

// Color ramps from the foot of a blade to its tip
const GREENS = [
  [[24, 58, 34], [34, 84, 40], [50, 112, 46], [78, 142, 54], [118, 176, 68], [168, 208, 92], [206, 232, 130]],
  [[18, 54, 44], [26, 78, 54], [38, 104, 60], [60, 134, 70], [96, 164, 84], [146, 196, 110], [190, 224, 148]],
  [[38, 64, 28], [56, 92, 32], [82, 122, 38], [116, 152, 48], [156, 184, 62], [200, 214, 96], [230, 234, 140]],
];
const STRAW = [[58, 44, 26], [88, 68, 34], [122, 96, 46], [156, 126, 62], [190, 160, 84], [218, 194, 118], [236, 216, 150]];
const LEVELS = STRAW.length, DRYNESS = 6;
const SOIL = [[58, 40, 28], [74, 52, 35], [92, 66, 44], [110, 80, 54], [130, 98, 68]];
const UNDER = [[26, 50, 30], [32, 62, 34]], UNDER_DRY = [[78, 62, 34], [92, 74, 40]];
const FLOWERS = [
  { rows: [" w ", "wyw", " w "], colors: { w: [246, 246, 240], y: [250, 204, 70] } },
  { rows: ["yy", "yo"], colors: { y: [255, 218, 74], o: [226, 160, 40] } },
  { rows: [" v ", "vpv", " v "], colors: { v: [170, 130, 226], p: [236, 214, 255] } },
  { rows: ["rr", "rd"], colors: { r: [232, 86, 78], d: [168, 44, 52] } },
];
const WINGS = [["ww ww", "wwbww", " wbw ", "ww ww"], [" w w ", " wbw ", "  b  ", " w w "]], COATS = [[255, 170, 66], [250, 250, 236], [128, 176, 255]];

// Color multipliers by hour
const LIGHTS = [[0, [0.36, 0.45, 0.74]], [5, [0.36, 0.45, 0.74]], [6.5, [0.96, 0.78, 0.8]], [8.5, [1, 1, 1]], [17, [1, 1, 1]], [19, [1.08, 0.82, 0.68]], [20.5, [0.66, 0.58, 0.8]], [22, [0.36, 0.45, 0.74]], [24, [0.36, 0.45, 0.74]]];
export function lightAt(hour) {
  const i = LIGHTS.findIndex(([h]) => h > hour), [a, from] = LIGHTS[i - 1], [b, to] = LIGHTS[i];
  return from.map((v, k) => v + ((to[k] - v) * (hour - a)) / (b - a));
}

// How hard a finger presses right now. After letting go, the grass springs back and overshoots a little.
const SHORTEST = 0.22;
export const PRESS_LASTS = 2.6;
function pressure({ at, up }, t) {
  const until = up === null ? Infinity : Math.max(up, at + SHORTEST);
  return t < until ? clamp((t - at) / 0.09) : Math.exp(-(t - until) * 3.2) * Math.cos((t - until) * 8);
}

export class Meadow {
  // key: art pixels per key
  constructor({ cols, rows, key }) {
    const gap = Math.round(key / 3), pitch = key + gap, w = cols * pitch - gap, h = rows * pitch - gap;
    Object.assign(this, { cols, rows, key, gap, pitch, w, h, unit: key / 36, pixels: new Pixels(w, h), ground: new Uint8ClampedArray(w * h * 4), groundId: "" });
    this.ramps = GREENS.map((ramp) => Array.from({ length: DRYNESS }, (_, d) => ramp.map((color, l) => color.map((v, k) => Math.round(v + ((STRAW[l][k] - v) * d) / (DRYNESS - 1))))));
    this.plant();
    this.till();
  }
  center(i) { return [(i % this.cols) * this.pitch + this.key / 2, Math.floor(i / this.cols) * this.pitch + this.key / 2]; }
  cellAt(x, y) { return clamp(Math.floor((x + this.gap / 2) / this.pitch), 0, this.cols - 1) + clamp(Math.floor((y + this.gap / 2) / this.pitch), 0, this.rows - 1) * this.cols; }

  plant() {
    const r = random(11), n = noise(3), { w, h, unit } = this, deep = h + 14 * unit, blades = [];
    for (let i = 0; i < (w * deep) / (4.6 * unit * unit); i++) {
      const x = r() * w, y = 2 + r() * deep, patch = n(x / (40 * unit), y / (30 * unit)), tint = patch + (r() - 0.5) * 0.25;
      blades.push({
        x, y, cell: this.cellAt(x, y), tall: (8 + r() * 8 + patch * 7) * unit, lean: (r() - 0.5) * 7 * unit, phase: r() * 7, late: r() * 0.2, tone: tint > 0.14 ? 2 : tint < -0.1 ? 1 : 0, wide: r() < 0.45,
        flower: r() < 0.028 ? Math.floor(clamp(n(x / (70 * unit) + 9, y / (50 * unit), 2) * 2.2 + 0.5 + (r() - 0.5) * 0.4, 0, 0.999) * FLOWERS.length) : -1, bloom: 0.72 + r() * 0.24,
      });
    }
    // The very first blade in the middle of a key
    for (let i = 0; i < this.cols * this.rows; i++) { const [x, y] = this.center(i); blades.push({ x, y: y + 7 * unit, cell: i, tall: 19 * unit, lean: 2 * unit, phase: i, late: -1, tone: 0, wide: true, flower: -1, bloom: 1, first: true }); }
    this.blades = blades.sort((a, b) => a.y - b.y);
  }
  till() {
    const { w, h, unit } = this, n = noise(21), r = random(5);
    this.grain = new Uint8Array(w * h);
    this.owner = new Uint8Array(w * h); // which cell a ground pixel belongs to, with ragged borders
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      this.grain[y * w + x] = Math.floor(clamp(0.5 + n(x / (16 * unit), y / (9 * unit), 4) * 0.9 + (r() - 0.5) * 0.3, 0, 0.999) * SOIL.length);
      this.owner[y * w + x] = this.cellAt(x + n(x / 13, y / 13, 2) * 14 * unit, y + n(x / 13 + 7, y / 13, 2) * 14 * unit);
    }
  }

  // Every origin gets as far as its share of the grass. The first one closes the gaps towards the end, so that a full tile has none.
  origins(i, { grass, from }) {
    const [x, y] = this.center(i), { pitch } = this, closing = step(0.5, 1, grass);
    return from.map(([dx, dy, amount], n) => {
      const share = clamp(amount / (grass || 1)) ** 0.3;
      return { x: x + (dx * pitch) / 2, y: y + (dy * pitch) / 2, far: pitch * (dx || dy ? 1.12 : 0.71), level: grass * (n ? share : share + (1 - share) * closing) };
    });
  }
  // How long ago the grass arrived at this spot, below 0: not yet
  reached({ origins }, x, y, late) {
    let best = -1;
    for (const one of origins) best = Math.max(best, one.level - (Math.hypot(x - one.x, y - one.y) / one.far) ** 0.7 * 0.75 - late);
    return best;
  }
  // Blends a cell value smoothly into its neighbors
  soft(cells, name, x, y) {
    const { cols, rows, key, pitch } = this, u = clamp((x - key / 2) / pitch, 0, cols - 1), v = clamp((y - key / 2) / pitch, 0, rows - 1), c = Math.floor(u), r = Math.floor(v), c2 = Math.min(cols - 1, c + 1), r2 = Math.min(rows - 1, r + 1);
    const fx = step(0.15, 0.85, u - c), fy = step(0.15, 0.85, v - r), at = (a, b) => cells[a + b * cols][name];
    return (at(c, r) * (1 - fx) + at(c2, r) * fx) * (1 - fy) + (at(c, r2) * (1 - fx) + at(c2, r2) * fx) * fy;
  }

  // The ground changes slowly, so it is cached.
  paintGround(cells) {
    const id = cells.map(({ origins, dry }) => `${origins.map(({ x, y, level }) => [x, y, Math.round(level * 60)])}/${Math.round(dry * 8)}`).join("|");
    if (id === this.groundId) return;
    this.groundId = id;
    const { w, h, ground, grain, owner } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const at = y * w + x, cell = cells[owner[at]], tone = grain[at], green = this.reached(cell, x, y, tone * 0.03 + 0.03) > 0;
      ground.set(green ? (cell.dry > 0.5 ? UNDER_DRY : UNDER)[tone > 2 ? 1 : 0] : SOIL[tone], at * 4);
      ground[at * 4 + 3] = 255;
    }
  }

  // cells: one per key, { grass: 0..1, dry: 0..1, from: [[dx, dy, how much], ...] }.  seen: numbers of the keys that show us, nothing else is painted.
  // touches: [{ x, y, at, up }] in seconds like t, up is null while held.  bits: flying drops and pollen.  still: no wind
  render(cells, t, { seen, hour = 12, touches = [], bits = [], still = false }) {
    const { w, h, pixels, unit, cols } = this, { data } = pixels, time = still ? 0 : t, reach = 30 * unit;
    cells.forEach((cell, i) => (cell.origins = this.origins(i, cell)));
    this.paintGround(cells);
    data.set(this.ground);
    const presses = touches.map((touch) => ({ ...touch, age: t - touch.at, down: pressure(touch, t) }));
    const near = cells.map((_, i) => seen.some((n) => Math.abs((n % cols) - (i % cols)) < 2 && Math.abs(Math.floor(n / cols) - Math.floor(i / cols)) < 2)); // blades lean over from next door
    for (const blade of this.blades) {
      const cell = cells[blade.cell];
      if (!cell.grass || !near[blade.cell] || (blade.first && !cell.from.some(([dx, dy]) => !dx && !dy))) continue;
      const { x, y } = blade, grown = clamp(this.reached(cell, x, y, blade.late) / 0.22);
      if (!grown) continue;
      const wave = Math.sin((x * 0.045 + y * 0.03) / unit - time * 1.6) * 0.6 + Math.sin((x * 0.021 - y * 0.02) / unit - time * 0.9 + 1.3) * 0.4, crest = Math.max(0, wave) ** 2;
      const full = this.soft(cells, "grass", x, y), dry = clamp(this.soft(cells, "dry", x, y) + (cell.dry > 0.05 ? (Math.max(0, blade.late) - 0.1) * 1.2 : 0));
      let bend = blade.lean + (0.4 + crest * 3.2 + Math.sin(time * 2.6 + blade.phase) * 0.45) * unit, low = 0, tall = blade.tall * (0.5 + 0.5 * grown) * (0.6 + 0.45 * full) * (1 - dry * 0.3), shine = crest > 0.45 ? 1 : 0;
      for (const press of presses) {
        const dx = x - press.x, dy = y - tall / 2 - press.y, d = Math.hypot(dx, dy) || 1, force = step(1, 0.35, d / reach) * press.down;
        bend += (dx / d) * 12 * unit * force;
        if (force > 0) { tall *= 1 - 0.62 * force; low += (dy / d) * 9 * unit * force; }
        const ring = Math.exp(-(((d - press.age * 80 * unit) / (9 * unit)) ** 2)) * Math.exp(-press.age * 1.5);
        if (ring > 0.05) { bend += (dx / d) * 6 * unit * ring; if (ring > 0.35) shine++; }
      }
      const ramp = this.ramps[blade.tone][Math.round(dry * (DRYNESS - 1))], steps = Math.max(1, Math.round(Math.max(tall, Math.abs(bend) * 0.9, Math.abs(low - tall))));
      let px = 0, py = 0;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        px = Math.round(x + bend * f * f);
        py = Math.round(y - tall * f + low * f * f);
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const [r, g, b] = ramp[clamp(Math.floor(f * 5.6) + (f > 0.3 ? shine : 0), 0, LEVELS - 1)], i = (py * w + px) * 4;
        data[i] = r; data[i + 1] = g; data[i + 2] = b;
        if (blade.wide && f < 0.6 && px + 1 < w) { data[i + 4] = r; data[i + 5] = g; data[i + 6] = b; }
      }
      if (blade.flower >= 0 && cell.grass > blade.bloom && dry < 0.4) { const { rows, colors } = FLOWERS[blade.flower]; pixels.sprite(rows, px - 1, py - 1, colors); }
    }
    this.butterflies(cells, time, hour, presses);
    this.shade(time, hour, seen);
    this.fireflies(cells, time, hour);
    for (const { x, y, vx, vy, pull, born, life, color } of bits) {
      const age = t - born;
      if (age >= 0 && age < life) pixels.dot(x + vx * age, y + vy * age + pull * age * age, color, Math.min(1, (life - age) / (life * 0.4)));
    }
  }

  // Daylight and drifting cloud shadows
  shade(t, hour, seen) {
    const { w, unit, key } = this, { data } = this.pixels, [r, g, b] = lightAt(hour), clouds = 0.13 * clamp(g * 1.6 - 0.8);
    for (const n of seen) {
      const [cx, cy] = this.center(n), left = cx - key / 2, top = cy - key / 2;
      for (let y = top; y < top + key; y++) {
        const swing = Math.sin((y * 0.04) / unit + 1) * 1.3, slow = (y * 0.035) / unit - t * 0.09;
        for (let x = left; x < left + key; x++) {
          const i = (y * w + x) * 4, shadow = 1 - clouds * clamp((Math.sin((x * 0.028) / unit - t * 0.16 + swing) + Math.sin(slow + (x * 0.012) / unit)) * 0.9);
          data[i] *= r * shadow; data[i + 1] *= g * shadow; data[i + 2] *= b * shadow;
        }
      }
    }
  }
  fireflies(cells, t, hour) {
    const dark = clamp(1.2 - lightAt(hour)[1] * 1.4), { w, h, unit, pixels } = this, r = random(77);
    if (dark <= 0.2) return;
    for (let n = 0; n < cells.filter(({ grass }) => grass > 0.5).length * 1.5; n++) {
      const a = r() * 7, x = (r() * w + Math.sin(t * 0.3 + a) * 16 * unit + w) % w, y = r() * h * 0.95 + Math.cos(t * 0.4 + a * 2) * 9 * unit, glow = clamp(Math.sin(t * 1.3 + a * 3) * 1.4) * dark;
      if (cells[this.cellAt(x, y)].grass < 0.3) continue;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) pixels.dot(x + dx, y + dy, [214, 255, 110], glow * 0.65 * clamp(1 - Math.hypot(dx, dy) / 3.6));
      pixels.dot(x, y, [250, 255, 190], glow);
    }
  }
  butterflies(cells, t, hour, presses) {
    if (lightAt(hour)[1] < 0.7) return;
    const { w, h, unit, pixels } = this, many = Math.min(COATS.length, Math.floor(cells.filter(({ grass, dry }) => grass > 0.85 && dry < 0.3).length / 3));
    for (let n = 0; n < many; n++) {
      let x = w * (0.5 + 0.46 * Math.sin(t * (0.11 + n * 0.03) + n * 2.4)), y = h * (0.46 + 0.4 * Math.sin(t * (0.17 + n * 0.02) + n * 1.7)) + Math.sin(t * 3 + n) * 3 * unit;
      for (const press of presses) { const d = Math.hypot(x - press.x, y - press.y) || 1, shy = clamp(1 - d / (50 * unit)) * Math.max(0, press.down) * 22 * unit; x += ((x - press.x) / d) * shy; y += ((y - press.y) / d) * shy; }
      const wings = WINGS[Math.floor(t * 9 + n) % 2];
      pixels.sprite(wings, Math.round(x) + 2, Math.round(y) + 7, { w: [20, 40, 24], b: [20, 40, 24] }, 0.35);
      pixels.sprite(wings, Math.round(x), Math.round(y), { w: COATS[n], b: [60, 40, 34] });
    }
  }
}

// What flies up when a key is touched
export function burst(kind, x, y, at, unit) {
  const water = kind === "water", colors = water ? [[150, 210, 250], [196, 236, 255], [110, 180, 236]] : [[250, 240, 170], [255, 255, 230], [196, 236, 255], [168, 208, 92]], id = Math.random();
  return Array.from({ length: water ? 34 : 8 }, (_, n) => {
    const r = random(Math.floor(chance(`${id}${n}`) * 1e9)), color = colors[Math.floor(r() * colors.length)], a = r() * Math.PI * 2;
    return water
      ? { x: x + (r() - 0.5) * 34 * unit, y: y - 20 * unit, vx: 0, vy: 26 * unit, pull: 60 * unit, born: at + n * 0.018, life: 0.4 + r() * 0.2, color }
      : { x: x + Math.cos(a) * 9 * unit, y: y + Math.sin(a) * 7 * unit, vx: Math.cos(a) * (6 + r() * 14) * unit, vy: (-6 - r() * 16) * unit, pull: 4 * unit, born: at, life: 0.9 + r() * 0.6, color };
  });
}
