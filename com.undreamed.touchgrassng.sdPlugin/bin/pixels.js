// A small RGBA surface, a 7-row pixel font, and a PNG encoder. No native graphics library needed.
import { crc32, deflateSync } from "node:zlib";

// Columns from left to right, lowest bit on top.
const GLYPHS = {
  0: "3e5149453e", 1: "427f40", 2: "4261514946", 3: "2141454b31", 4: "1814127f10", 5: "2745454539", 6: "3c4a494930", 7: "0171090503", 8: "3649494936", 9: "064949291e",
  A: "7e1111117e", D: "7f4141221c", G: "3e4149497a", H: "7f0808087f", I: "417f41", M: "7f020c027f", N: "7f0408107f", S: "4649494931", T: "01017f0101", Y: "0708700807", " ": "0000",
};
const FONT = Object.fromEntries(Object.entries(GLYPHS).map(([char, hex]) => [char, hex.match(/../g).map((one) => parseInt(one, 16))]));

export class Pixels {
  constructor(w, h) { Object.assign(this, { w, h, data: new Uint8ClampedArray(w * h * 4) }); }
  dot(x, y, color, alpha = 1) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, { data } = this;
    for (let k = 0; k < 3; k++) data[i + k] += (color[k] - data[i + k]) * alpha;
  }
  // rows: strings, colors: { char: [r, g, b] }. Characters without a color stay transparent.
  sprite(rows, x, y, colors, alpha = 1) { rows.forEach((row, j) => [...row].forEach((char, i) => { if (colors[char]) this.dot(x + i, y + j, colors[char], alpha); })); }
  // x is the center.
  text(text, x, y, color, edge) {
    const columns = [...text].flatMap((char, i) => [...(i ? [0] : []), ...(FONT[char] ?? [])]), left = Math.round(x - columns.length / 2);
    const each = (paint) => columns.forEach((bits, i) => { for (let j = 0; j < 7; j++) if (bits & (1 << j)) paint(left + i, y + j); });
    each((px, py) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.dot(px + dx, py + dy, edge); });
    each((px, py) => this.dot(px, py, color));
  }
  // Cuts out a square and enlarges it without smoothing. Returns raw PNG scanlines, which also serve to detect changes.
  cut(left, top, size, scale, bright = 1) {
    const { data, w } = this, wide = size * scale, stride = wide * 3 + 1, out = Buffer.alloc(stride * wide);
    for (let y = 0; y < size; y++) {
      const row = y * scale * stride;
      for (let x = 0; x < size; x++) {
        const from = ((top + y) * w + left + x) * 4;
        for (let s = 0; s < scale; s++) for (let k = 0; k < 3; k++) out[row + 1 + (x * scale + s) * 3 + k] = data[from + k] * bright;
      }
      for (let s = 1; s < scale; s++) out.copy(out, row + s * stride, row, row + stride);
    }
    return out;
  }
}

function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8);
  return out;
}
export function png(raw, width) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(raw.length / (width * 3 + 1), 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw, { level: 1 })), chunk("IEND", Buffer.alloc(0))]);
}
