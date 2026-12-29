// Recognizes tiles the user puts anywhere in their own profiles: when they are moved, copied or deleted, on page flips and after a restart.
// What Stream Deck tells a plugin about this, measured with version 8.0:
//   - a context belongs to a spot on a page and never changes, but there is no way to ask which page that is
//   - settings stored in a tile travel with it when it is moved, and a copy carries them too
//   - on a page flip all tiles leave one by one within milliseconds and the new ones follow at once; on deletion only that one leaves
//   - a tile that was alone on its page looks the same deleted or flipped away. The profile files settle that, see profiles.js
const ALIASES = 5, NEIGHBORS = 4, FORGET = 30 * 24 * 3600e3;
const newId = () => Math.random().toString(36).slice(2, 10);
const number = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

export class Places {
  // tiles: [{ id, spots, page, col, row, born, seen, gone, ...own }], pages: { id: { cols, born, met, sure, after, left, right, book, leaf } }
  // create(key): what a new tile brings along
  // renamed(tile, names): some tiles got new ids, names: Map old id -> new id. For plugins that store ids of other tiles
  constructor({ tiles = [], pages = {}, create = () => ({}), renamed = () => {} } = {}) {
    Object.assign(this, { tiles, pages, create, renamed, near: [], shown: new Map() }); // shown: Watch -> the tiles its deck shows right now
    this.link();
  }
  // Keeps only what is usable from a saved state. own(raw): what the plugin stored on top
  static clean({ tiles, pages } = {}, own = () => ({}), now = Date.now()) {
    const good = (Array.isArray(tiles) ? tiles : []).filter((one) => typeof one?.id === "string" && Array.isArray(one.spots) && !(one.gone && now - one.gone > FORGET));
    const list = good.map((one) => ({ ...own(one), id: one.id, spots: one.spots.filter((spot) => typeof spot === "string"), page: String(one.page), col: number(one.col), row: number(one.row), born: number(one.born), seen: number(one.seen), gone: number(one.gone) || null }));
    const known = Object.entries(pages ?? {}).filter(([id]) => list.some(({ page }) => page === id)).map(([id, page]) => [id, { cols: number(page?.cols) || 5, born: number(page?.born), met: Array.isArray(page?.met) ? page.met.map(String) : [], sure: page?.sure === true, after: typeof page?.after === "string" ? page.after : null, book: typeof page?.book === "string" ? page.book : null, leaf: number(page?.leaf) }]);
    const all = Object.fromEntries(known);
    for (const { page } of list) all[page] ??= { cols: 5, born: now, met: [], sure: false, after: null, book: null, leaf: 0 };
    return { tiles: list, pages: all };
  }
  get laid() { return this.tiles.filter(({ gone }) => !gone); }

  // keys: [{ context, id, col, row, ... }] everything one deck shows. before: contexts it showed last time. stays: it is still the same page,
  // even if nothing of before is left. Returns { at: Map context -> tile number, page, fresh: [[context, id]] tiles that need this new id }
  arrange(keys, { cols, before = [], stays = false, now = Date.now() }) {
    const { tiles, pages } = this, visible = new Set(keys.map(({ context }) => context)), same = stays || before.some((context) => visible.has(context)), at = new Map(), fresh = [], votes = new Map(), used = new Set();
    const wasHere = (tile) => tile.spots.some((spot) => before.includes(spot));
    for (const { context, id, col, row } of keys) {
      const n = id ? tiles.findIndex((tile) => tile.id === id) : -1, tile = tiles[n];
      const home = tile?.spots.includes(context), away = tile && !keys.some((key) => key.id === id && tile.spots.includes(key.context));
      const moved = away && (tile.gone || (wasHere(tile) && (same || before.length === 1))), twin = away && tile.col === col && tile.row === row; // twin: same tile in a copied profile
      if (!tile || used.has(n) || !(home || moved || twin)) continue; // new, or a copy of a tile that still exists
      used.add(n);
      at.set(context, n);
      if (home || (moved && same && wasHere(tile))) votes.set(tile.page, (votes.get(tile.page) ?? 0) + 1);
      if (!home) tile.spots = moved ? [context] : [...tile.spots, context].slice(-ALIASES);
      Object.assign(tile, { col, row, gone: null });
    }
    if (same) tiles.forEach((tile, n) => { if (!tile.gone && !used.has(n) && wasHere(tile)) tile.gone = now; });
    tiles.forEach((tile, n) => { // something else sits on its spot now
      const spots = tile.spots.filter((spot) => !visible.has(spot) || at.get(spot) === n);
      if (spots.length < tile.spots.length && !spots.length) tile.gone ??= now;
      tile.spots = spots;
    });
    const [page = newId()] = [...votes].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    pages[page] ??= { cols, born: now, met: [], sure: false, after: null, book: null, leaf: 0 };
    pages[page].cols = cols;
    for (const key of keys) {
      if (at.has(key.context)) continue;
      const id = newId();
      at.set(key.context, tiles.push({ ...this.create(key), id, spots: [key.context], page, col: key.col, row: key.row, born: now, seen: now, gone: null }) - 1);
      fresh.push([key.context, id]);
    }
    for (const n of at.values()) Object.assign(tiles[n], { page, seen: now });
    for (const id of Object.keys(pages)) if (!tiles.some((tile) => tile.page === id)) delete pages[id];
    this.link();
    return { at, page, fresh };
  }
  // Exactly one known page, nothing missing and nothing new? Then there is no need to wait for more tiles.
  knows(keys) {
    const found = keys.map(({ context, id }) => this.tiles.find((one) => one.id === id && !one.gone && one.spots.includes(context)));
    return found.every((one) => one && one.page === found[0].page) && this.laid.filter(({ page }) => page === found[0].page).length === keys.length;
  }

  // A page copied within a profile has the same ids as the original. The one being shown gets new ids here, so that both become independent and keep
  // what they had. count: from readProfiles(). Returns [[context, id]] to store in the tiles. The files know them a moment later, count again then.
  unshare({ pages, profiles }, now = Date.now()) {
    const fresh = [];
    for (const [watch, shown] of this.shown) {
      const here = new Map(shown.map(({ id, col, row }) => [id, `${col},${row}`]));
      for (const { list } of profiles) {
        const own = list.flatMap((id) => pages.find(({ page }) => page === id) ?? []), front = own.find(({ at }) => at.size === here.size && [...at].every(([id, spot]) => here.get(id) === `${spot}`));
        const copy = front && own.find((one) => one !== front && [...one.at.keys()].some((id) => here.has(id)));
        if (!copy) continue;
        const names = new Map(), page = newId();
        this.pages[page] = { cols: this.pages[shown[0].page].cols, born: now, met: [], sure: false, after: null, book: null, leaf: 0 };
        for (const [id, [col, row]] of copy.at) {
          const tile = this.tiles.find((one) => one.id === id);
          if (!tile) continue;
          if (!here.has(id)) { Object.assign(tile, { page, col, row }); continue; }
          this.tiles.push({ ...structuredClone(tile), spots: tile.spots.filter((spot) => !watch.before.includes(spot)), page, col, row });
          names.set(id, newId());
        }
        for (const tile of shown) {
          tile.id = names.get(tile.id) ?? tile.id;
          tile.spots = tile.spots.filter((spot) => watch.before.includes(spot));
          this.renamed(tile, names);
          for (const spot of tile.spots) fresh.push([spot, tile.id]);
        }
        break;
      }
    }
    if (fresh.length) this.link();
    return fresh;
  }
  // Applies what readProfiles() counted: whatever is missing there has been deleted, and the page order decides who is next to whom.
  // Returns null if the count cannot be trusted, because a visible tile is missing from it. Otherwise whether anything changed.
  recount({ ids, order }, now = Date.now()) {
    const visible = new Set([...this.shown.values()].flat()), before = JSON.stringify(this.pages);
    if (!visible.size || [...visible].some(({ id, born }) => !ids.has(id) && now - born > 5000)) return null;
    const lost = this.laid.filter((tile) => !visible.has(tile) && !ids.has(tile.id));
    for (const tile of lost) tile.gone = now;
    const pageOf = new Map(this.laid.map(({ id, page }) => [id, page])), after = new Map(), listed = new Set(order.flat(2));
    for (const list of order) list.forEach((here, i) => {
      const [page, next] = [here, list[i + 1] ?? []].map((some) => some.map((id) => pageOf.get(id)).find((one) => one !== undefined));
      if (page !== undefined && !after.get(page)) after.set(page, next !== page && next !== undefined ? next : null);
    });
    for (const [id, page] of Object.entries(this.pages)) if (after.has(id) || this.laid.some((tile) => tile.page === id && ids.has(tile.id) && !listed.has(tile.id))) Object.assign(page, { sure: true, after: after.get(id) ?? null }); // not listed: a folder
    for (const page of Object.values(this.pages)) Object.assign(page, { book: null, leaf: 0 });
    for (const list of order) { // every profile is a book named after its first page with tiles, so tiles far apart can find each other, too
      const leaves = list.map((some) => some.map((id) => pageOf.get(id)).find((one) => one !== undefined)), book = leaves.find((one) => one !== undefined);
      leaves.forEach((page, leaf) => { if (page !== undefined && !this.pages[page].book) Object.assign(this.pages[page], { book, leaf }); });
    }
    this.link();
    return lost.length > 0 || JSON.stringify(this.pages) !== before;
  }

  around(n) { return this.near[n] ?? []; } // numbers of the tiles touching tile n, also across the page edge
  side(n, other) {
    const a = this.tiles[n], b = this.tiles[other];
    return a.page === b.page ? [b.col - a.col, b.row - a.row] : [a.col === 0 && this.pages[a.page].left === b.page ? -1 : 1, 0];
  }
  // The user flipped directly from page a to b. Only matters as long as the real page order is unknown.
  meet(a, b) {
    if (a === b || !this.pages[a] || !this.pages[b] || this.pages[a].met.includes(b)) return;
    this.pages[a].met = [...this.pages[a].met, b].slice(-NEIGHBORS);
    this.link();
  }
  link() {
    const { tiles, pages } = this, find = (page, col, row) => tiles.findIndex((one) => !one.gone && one.page === page && one.col === col && one.row === row);
    for (const page of Object.values(pages)) Object.assign(page, { left: null, right: null });
    const join = (left, right) => { if (!pages[left].right && !pages[right].left) { pages[left].right = right; pages[right].left = left; } };
    for (const [id, { sure, after }] of Object.entries(pages)) if (sure && pages[after]) join(id, after);
    // Order unknown: two pages are neighbors if the user flipped between them and tiles face each other across the edge. If both ways fit, the older page is on the left.
    const facing = (left, right) => tiles.filter((one) => !one.gone && one.page === left && one.col === pages[left].cols - 1 && find(right, 0, one.row) >= 0).length;
    const pairs = Object.keys(pages).filter((a) => !pages[a].sure).flatMap((a) => pages[a].met.filter((b) => pages[b] && !pages[b].sure).map((b) => (pages[a].born <= pages[b].born ? [a, b] : [b, a]))).sort(([a, b], [c, d]) => pages[a].born - pages[c].born || pages[b].born - pages[d].born);
    for (const [older, younger] of pairs) {
      const forth = facing(older, younger), back = facing(younger, older);
      if (forth || back) forth >= back ? join(older, younger) : join(younger, older);
    }
    this.near = tiles.map(({ page, col, row, gone }) => {
      if (gone) return [];
      const { cols, left, right } = pages[page];
      return [find(page, col, row - 1), col ? find(page, col - 1, row) : left ? find(left, pages[left].cols - 1, row) : -1, col < cols - 1 ? find(page, col + 1, row) : right ? find(right, 0, row) : -1, find(page, col, row + 1)].filter((n) => n >= 0);
    });
  }
}

// Collects what comes and goes on one deck, because tiles appear one at a time.
const SETTLES = 0.15, FLIPS = 0.6; // seconds: how long to wait for more new tiles, and the longest gap that still counts as a direct page flip
const clock = () => performance.now() / 1000;
export class Watch {
  keys = [];
  unsorted = false;
  arriving = false;
  stays = false;
  before = [];
  page = null;

  placed(keys) {
    if (!this.keys.length) this.cameAt = clock();
    if (keys.some(({ context }) => !this.keys.some((key) => key.context === context))) this.arriving = true;
    if (keys.some(({ context }) => this.before.includes(context))) this.stays = true;
    Object.assign(this, { keys, unsorted: true, placedAt: clock() });
  }
  // Returns what arrange() returns plus spots: Map key number -> tile number. Null while waiting.
  sort(places, { cols, remember }) {
    if (!this.unsorted || !this.keys.length) return null;
    const { stays, before } = this, keys = this.keys.map(({ settings, ...key }) => ({ ...key, id: typeof settings?.tile === "string" ? settings.tile : null }));
    if (!places.knows(keys) && clock() - this.placedAt < SETTLES) return null;
    Object.assign(this, { unsorted: false, arriving: false, stays: false });
    const found = places.arrange(keys, { cols, before, stays }), { page, at, fresh } = found;
    for (const [context, id] of fresh) remember(context, { tile: id });
    if (this.page && this.cameAt - this.leftAt < FLIPS) { places.meet(this.page, page); places.meet(page, this.page); }
    Object.assign(this, { before: keys.map(({ context }) => context), page, places });
    places.shown.set(this, [...at.values()].map((n) => places.tiles[n]));
    return { ...found, spots: new Map(keys.map(({ context, col, row }) => [col + row * cols, at.get(context)])) };
  }
  close() {
    if (this.keys.length) this.leftAt = clock();
    if (this.keys.length && this.arriving) this.page = null; // only passing through, that says nothing about neighbors
    this.places?.shown.delete(this);
    Object.assign(this, { keys: [], unsorted: false, arriving: false, stays: false });
  }
}
