// The rules. Everything depends only on the time that has passed, so it makes no difference whether the deck was on or off meanwhile.
//
// A grass tile starts with a single blade, a soil tile starts bare. A blade fills its own tile first. Every full tile then has the same strength,
// enough to fill one more tile, and every now and then picks a random neighbor to put it into. So more soil around a tile makes nothing faster,
// it only spreads differently. Tiles with roots grow by themselves: those that started as grass, and those that have been full before.
import { chance, clamp } from "./noise.js";
import { Places } from "./places.js";

export const MINUTE = 60e3, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const SPEEDS = { cozy: 2 * DAY, relaxed: 6 * HOUR, quick: 30 * MINUTE, impatient: MINUTE, paused: 0 }; // time to fill one tile
export const LASTS = 3 * DAY, WITHERS = 4 * DAY; // with care switched on: how long water lasts, and how long full grass survives without
const BLADE = 0.02, POUR = 0.7, THIRSTY = 0.35, TICK = 5 * MINUTE, SPREADS_PER_TILE = 8;
const IMMORTAL = 2; // this many tiles never die completely

// from: where the grass in a tile came from, [[dx, dy, how much], ...] in order of arrival. [0, 0] is its own center.
function origins({ from, grass }) {
  const good = (Array.isArray(from) ? from : []).filter((one) => Array.isArray(one) && one.length === 3 && one.every(Number.isFinite));
  return good.length || !(grass > 0) ? good : [[0, 0, clamp(Number(grass))]];
}

export class Lawn {
  constructor(saved = null, now = Date.now()) {
    this.places = new Places({
      ...Places.clean({ tiles: saved?.tiles, pages: saved?.pages }, (raw) => ({ kind: raw.kind === "grass" ? "grass" : "soil", grass: clamp(Number(raw.grass) || 0), water: clamp(Number(raw.water) || 0), rooted: raw.rooted === true, from: origins(raw), wild: typeof raw.wild === "string" ? raw.wild : null }), now),
      create: (key) => this.sprout(key),
    });
    this.tiles = this.places.tiles;
    this.at = Math.min(now, Number(saved?.at) || now);
    this.fills = Object.values(SPEEDS).includes(saved?.fills) ? saved.fills : SPEEDS.cozy;
    this.care = saved?.care === true;
    this.expected = null; // spot of a tile that is just being planted
  }
  toJSON() { const { at, fills, care, tiles, places: { pages } } = this; return { at, fills, care, tiles, pages }; }
  sprout({ kind, col, row }) {
    const wild = this.expected?.endsWith(`|${col},${row}`) ? this.expected : null;
    if (wild) this.expected = null;
    return { kind, ...(kind === "grass" ? { grass: BLADE, rooted: true, from: [[0, 0, BLADE]] } : { grass: 0, rooted: false, from: [] }), water: 1, wild };
  }
  get laid() { return this.places.laid; }

  // Whatever was set so far applies up to now. Returns whether anything changed.
  configure({ speed = "cozy", care = false }, now = Date.now()) {
    const fills = SPEEDS[speed] ?? SPEEDS.cozy;
    if (fills === this.fills && care === this.care) return false;
    this.advance(now);
    if (care && !this.care) for (const tile of this.laid) tile.water = 1;
    Object.assign(this, { fills, care });
    return true;
  }

  advance(now) {
    if (now < this.at || !this.fills) this.at = now; // clock set back, or paused
    while (now - this.at >= 200) {
      const dt = Math.min(TICK, this.fills / 50, now - this.at);
      this.at += dt;
      if (!this.pass(dt)) this.at = now; // nothing left to happen
    }
  }
  pass(dt) {
    const { tiles, care, fills } = this, gains = new Float64Array(tiles.length), slot = Math.floor(this.at / (fills / SPREADS_PER_TILE)), wet = ({ water }) => !care || water > 0;
    if (!this.laid.some(({ rooted }) => rooted)) { const [largest] = this.laid.filter(({ grass }) => grass).sort((a, b) => b.grass - a.grass); if (largest) largest.rooted = true; }
    tiles.forEach((tile, i) => {
      if (tile.gone || !tile.grass || !wet(tile)) return;
      if (tile.grass < 1) { if (tile.rooted) { gains[i] += dt / fills; tile.from[0][2] += dt / fills; } return; }
      const hungry = this.places.around(i).filter((n) => tiles[n].grass < 1 && (!tiles[n].grass || wet(tiles[n])));
      if (!hungry.length) return;
      const n = hungry[Math.floor(chance(tile.id + slot) * hungry.length)];
      gains[n] += dt / fills;
      if (!tiles[n].grass) tiles[n].water = tile.water;
      const [dx, dy] = this.places.side(n, i), { from } = tiles[n], known = from.find(([x, y]) => x === dx && y === dy);
      if (known) known[2] += dt / fills;
      else from.push([dx, dy, dt / fills]);
    });
    let busy = false, alive = this.laid.filter(({ grass }) => grass).length;
    tiles.forEach((tile, i) => {
      if (tile.gone || (!tile.grass && !gains[i])) return;
      if (gains[i]) { tile.grass = Math.min(1, tile.grass + gains[i]); busy = true; }
      if (care && tile.water > 0) { tile.water = Math.max(0, tile.water - dt / LASTS); busy = true; }
      else if (care) {
        const left = tile.grass - dt / WITHERS;
        if (left > BLADE) { for (const one of tile.from) one[2] *= left / tile.grass; tile.grass = left; busy = true; }
        else if (alive > IMMORTAL) { Object.assign(tile, { grass: 0, rooted: false, from: [] }); alive--; busy = true; }
        else tile.grass = BLADE;
      }
      if (tile.grass >= 1) tile.rooted = true;
    });
    return busy;
  }
  dryness({ grass, water }) { return !this.care || !grass ? 0 : water > 0 ? 0.65 * clamp(1 - water / THIRSTY) : 0.65 + 0.35 * (1 - grass); }

  // Returns what flies up: "water", "pollen", or null on bare soil
  touch(n) {
    const tile = this.tiles[n];
    if (!tile?.grass) return null;
    if (!this.care || tile.water >= POUR || !this.fills) return "pollen";
    tile.water = 1;
    return "water";
  }

  // Wild growth: where could full grass put a new tile? count: from readProfiles(), seen: numbers of the visible tiles, cols and rows: their deck.
  // Grass at the edge of a page also creeps onto the next one as soon as that is being shown, even if it is still empty.
  // A key the user cleared again stays clear. Returns { page, col, row } or null
  sprawl(count, seen, { cols, rows }) {
    if (!this.fills) return null;
    const { places } = this, where = new Map(count.pages.flatMap(({ page, at }) => [...at].map(([id, [col, row]]) => [id, { page, col, row }]))), name = ({ page, col, row }) => `${page}|${col},${row}`, found = [];
    const refused = new Set(this.tiles.filter((one) => one.wild && (one.gone || (where.has(one.id) && one.wild !== name(where.get(one.id))))).map(({ wild }) => wild));
    const offer = (page, col, row) => { const here = count.pages.find((one) => one.page === page); if (here && !here.taken.has(`${col},${row}`) && !refused.has(name({ page, col, row }))) found.push({ page, col, row }); };
    this.tiles.forEach((tile, i) => {
      const spot = where.get(tile.id);
      if (tile.gone || tile.grass < 1 || !spot || places.around(i).some((n) => this.tiles[n].grass < 1)) return;
      const { page, col, row } = spot, last = places.pages[tile.page].cols - 1;
      if (seen.includes(i)) for (const [c, r] of [[col, row - 1], [col - 1, row], [col + 1, row], [col, row + 1]]) if (c >= 0 && r >= 0 && c < cols && r < rows) offer(page, c, r);
      for (const { list, current } of count.profiles) {
        const at = list.indexOf(page);
        if (at < 0 || current === page) continue;
        if (col === last && list[at + 1] === current) offer(current, 0, row);
        if (col === 0 && list[at - 1] === current) offer(current, last, row);
      }
    });
    return found[Math.floor(Math.random() * found.length)] ?? null;
  }

  // A copy in which everything starts over, for the preview
  rehearsal(now) {
    const copy = new Lawn(JSON.parse(JSON.stringify(this)), now);
    Object.assign(copy, { at: now, care: false, fills: SPEEDS.cozy });
    for (const tile of copy.tiles) Object.assign(tile, copy.sprout({ kind: tile.kind }));
    return copy;
  }
}
