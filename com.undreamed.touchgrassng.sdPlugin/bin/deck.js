// One device: which tiles it shows, where fingers are, and the picture for every key.
import { Meadow, PRESS_LASTS, burst } from "./meadow.js";
import { Watch } from "./places.js";

const HOURS = { day: 12, dusk: 19, night: 23 };
const LARGE = new Set([2, 7, 13]); // device types with 96 pixel keys, all others get 72
const clock = () => performance.now() / 1000;

export class Deck {
  watch = new Watch();
  tiles = new Map(); // key number -> tile number
  touches = [];
  bits = [];

  constructor({ cols, rows, type }) {
    Object.assign(this, { cols, rows, scale: 2, meadow: new Meadow({ cols, rows, key: LARGE.has(type) ? 48 : 36 }) });
  }
  get busy() { return this.watch.unsorted || this.touches.length > 0 || this.bits.length > 0; }
  // Returns the tiles that are new, or null if nothing had to be sorted
  sort(lawn, remember) {
    const found = this.watch.sort(lawn.places, { cols: this.cols, remember });
    if (!found) return null;
    this.tiles = found.spots;
    return found.fresh;
  }
  close() {
    this.watch.close();
    Object.assign(this, { tiles: new Map(), touches: [], bits: [] });
  }
  press(i, lawn) {
    const [x, y] = this.meadow.center(i), at = clock(), what = lawn.touch(this.tiles.get(i));
    this.touches.push({ i, x, y, at, up: null });
    if (what) this.bits.push(...burst(what, x, y, at, this.meadow.unit));
    return what === "water";
  }
  release(i) { for (const touch of this.touches) if (touch.i === i) touch.up ??= clock(); }

  // Returns the keys as a function (key number) -> raw image
  paint(lawn, { light, motion }, preview, date = new Date()) {
    const t = clock(), { meadow, cols, rows, scale } = this, shown = preview?.lawn ?? lawn, seen = [...this.tiles.keys()];
    this.touches = this.touches.filter(({ up }) => up === null || t - up < PRESS_LASTS);
    this.bits = this.bits.filter(({ born, life }) => t - born < life);
    const cells = Array.from({ length: cols * rows }, (_, i) => {
      const n = this.tiles.get(i), tile = shown.tiles[preview && n !== undefined ? preview.numberOf(lawn.tiles[n].id) : n];
      return tile ? { grass: tile.grass, dry: shown.dryness(tile), from: tile.from } : { grass: 0, dry: 0, from: null };
    });
    meadow.render(cells, t, { seen, hour: HOURS[light] ?? date.getHours() + date.getMinutes() / 60, touches: this.touches, bits: this.bits, still: motion === "off" });
    if (preview && seen.length) { const [x, y] = meadow.center(Math.min(...seen)); meadow.pixels.text(preview.label, x, y + 8, [255, 246, 220], [36, 26, 20]); }
    return (i) => meadow.pixels.cut((i % cols) * meadow.pitch, Math.floor(i / cols) * meadow.pitch, meadow.key, scale, preview?.bright ?? 1);
  }
}
