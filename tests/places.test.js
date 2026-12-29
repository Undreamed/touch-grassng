import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { FOLDER } from "../tools/folder.js";

const bin = `../${FOLDER}/bin`, { Places, Watch } = await import(`${bin}/places.js`), { followProfiles, readProfiles } = await import(`${bin}/profiles.js`), { plant } = await import(`${bin}/planter.js`), wait = (ms) => new Promise((done) => setTimeout(done, ms));
// pages: { name: { "col,row": tile id or null } }. Every tile gets a number, so it can be told apart.
function deck() {
  let made = 0;
  const places = new Places({ create: () => ({ number: ++made }) }), pages = {}, one = { places, pages, on: null, before: [], last: null };
  one.look = (page = one.on) => {
    const flipped = one.on !== null && one.on !== page, spots = Object.entries(pages[page] ?? {});
    one.on = page;
    if (!spots.length) return void (one.last = null);
    const keys = spots.map(([spot, id]) => ({ context: `${page}|${spot}`, id, col: +spot[0], row: +spot[2] })), found = places.arrange(keys, { cols: 5, before: one.before });
    for (const [context, id] of found.fresh) pages[page][context.split("|")[1]] = id;
    if (flipped && one.last) { places.meet(one.last, found.page); places.meet(found.page, one.last); }
    Object.assign(one, { before: keys.map(({ context }) => context), last: found.page });
  };
  one.lay = (page, ...spots) => { for (const spot of spots) { (pages[page] ??= {})[spot] = null; one.look(page); } };
  one.tile = (page, spot) => places.tiles.find(({ id }) => id === pages[page][spot]);
  one.numbers = (page) => Object.fromEntries(Object.keys(pages[page]).map((spot) => [spot, one.tile(page, spot).number]));
  one.near = (page, spot) => places.around(places.tiles.indexOf(one.tile(page, spot))).map((n) => places.tiles[n].number).sort();
  return one;
}

test("moving and swapping carries a tile's content along, a copy becomes a new tile", () => {
  const one = deck();
  one.lay("a", "0,0", "1,0", "2,0");
  const [a, b, c] = Object.values(one.pages.a);
  one.pages.a = { "4,2": a, "1,0": c, "2,0": b };
  one.look();
  assert.deepEqual(one.numbers("a"), { "4,2": 1, "1,0": 3, "2,0": 2 });
  one.pages.a["0,2"] = a;
  one.look();
  assert.equal(one.numbers("a")["0,2"], 4);
});
test("cut on one page, paste on another", () => {
  const one = deck();
  one.lay("a", "0,0", "1,0");
  one.lay("b", "3,2");
  one.look("a");
  const id = one.pages.a["0,0"];
  delete one.pages.a["0,0"];
  one.look();
  one.look("b");
  one.pages.b["4,2"] = id;
  one.look();
  assert.equal(one.numbers("b")["4,2"], 1);
  assert.equal(one.tile("b", "4,2").page, one.tile("b", "3,2").page);
});
test("flipping pages deletes nothing, a copied profile shows the same tiles", () => {
  const one = deck();
  one.lay("a", "0,0", "1,0");
  one.lay("b", "0,0");
  one.pages.copy = { ...one.pages.a };
  for (const page of ["a", "copy", "b", "a", "copy"]) one.look(page);
  assert.equal(one.places.laid.length, 3);
  assert.deepEqual(one.numbers("copy"), one.numbers("a"));
});
test("a page copied within a profile becomes independent, with everything it had", () => {
  const named = (tile, names) => { if (tile.friend) tile.friend = names.get(tile.friend) ?? tile.friend; }, places = new Places({ renamed: named }), watch = { before: [] };
  const show = (page, tiles) => { const keys = Object.entries(tiles).map(([spot, id]) => ({ context: `${page}|${spot}`, id, col: +spot[0], row: +spot[2] })), found = places.arrange(keys, { cols: 5, before: watch.before }); watch.before = keys.map(({ context }) => context); places.shown.set(watch, [...found.at.values()].map((n) => places.tiles[n])); for (const [context, id] of found.fresh) tiles[context.split("|")[1]] = id; return found; };
  const one = { "0,0": null, "1,0": null, "2,0": null };
  show("one", one);
  places.tiles[0].friend = places.tiles[1].id;
  const two = { "0,0": one["0,0"], "1,0": one["1,0"], "4,2": one["2,0"] }, at = (tiles) => new Map(Object.entries(tiles).map(([spot, id]) => [id, spot.split(",").map(Number)]));
  const count = () => ({ pages: [{ page: "one", at: at(one) }, { page: "two", at: at(two) }], profiles: [{ list: ["one", "two"], current: "two" }], ids: new Set([...Object.values(one), ...Object.values(two)]), order: [[Object.values(one), Object.values(two)]] });
  show("two", two);
  const fresh = places.unshare(count());
  for (const [context, id] of fresh) two[context.split("|")[1]] = id;
  assert.equal(new Set([...Object.values(one), ...Object.values(two)]).size, 6, JSON.stringify([one, two]));
  assert.deepEqual(places.unshare(count()), []);
  assert.ok(places.recount(count()));
  const find = (id) => places.laid.find((tile) => tile.id === id), pages = [one, two].map((tiles) => new Set(Object.values(tiles).map((id) => find(id).page)));
  assert.ok(pages.every(({ size }) => size === 1) && [...pages[0]][0] !== [...pages[1]][0] && places.laid.length === 6);
  assert.deepEqual([find(one["0,0"]).friend, find(two["0,0"]).friend], [one["1,0"], two["1,0"]]);
  assert.deepEqual(Object.keys(one).map((spot) => [find(one[spot]).col, find(one[spot]).row]), [[0, 0], [1, 0], [2, 0]]);
  for (const [name, tiles] of [["one", one], ["two", two], ["one", one]]) assert.equal(show(name, tiles).fresh.length, 0);
  assert.equal(places.laid.length, 6);
});
test("neighbors across the page edge: by flipping, and better by the real page order", () => {
  const one = deck();
  one.lay("a", "3,1", "4,1");
  one.lay("b", "0,1");
  assert.deepEqual(one.near("a", "4,1"), [1, 3]);
  const ids = (page) => Object.values(one.pages[page]), count = (order) => ({ ids: new Set([...ids("a"), ...ids("b")]), order: [order] });
  one.places.shown.set("deck", [one.tile("b", "0,1")]);
  assert.ok(one.places.recount(count([ids("b"), ids("a")])));
  assert.deepEqual(one.near("a", "4,1"), [1]);
  assert.ok(one.places.recount(count([ids("a"), ids("b")])));
  assert.ok(!one.places.recount(count([ids("a"), ids("b")])));
  assert.deepEqual(one.near("a", "4,1"), [1, 3]);
  one.places.recount(count([ids("a"), [], ids("b")]));
  assert.deepEqual(one.near("a", "4,1"), [1], "a page in between keeps them apart");
  const [a, b] = ["a", "b"].map((page) => one.places.pages[one.tile(page, page === "a" ? "4,1" : "0,1").page]);
  assert.ok(a.book && a.book === b.book && b.leaf - a.leaf === 2, "but they are still known to be two pages apart in the same profile");
  one.places.recount({ ...count([]), order: [[ids("a")], [ids("b")]] });
  assert.notEqual(a.book, b.book);
});
test("recounting finds what was deleted unnoticed, but never trusts a count without the visible tiles", () => {
  const one = deck();
  one.lay("a", "0,0");
  one.lay("b", "0,0");
  one.tile("b", "0,0").born -= 60e3;
  one.places.shown.set("deck", [one.tile("b", "0,0")]);
  assert.equal(one.places.recount({ ids: new Set(), order: [] }), null);
  assert.ok(one.places.recount({ ids: new Set(Object.values(one.pages.b)), order: [] }));
  assert.deepEqual(one.places.laid.map(({ number }) => number), [2]);
});
test("a watch waits for more tiles, recognizes a known page at once and learns from flips", async () => {
  const places = new Places(), watch = new Watch(), kept = {}, look = { cols: 5, remember: (context, value) => (kept[context] = value) };
  const key = (page, col) => ({ context: `${page}${col}`, col, row: 0, settings: kept[`${page}${col}`] }), show = (...keys) => keys.forEach((_, i) => watch.placed(keys.slice(0, i + 1))), hide = (...keys) => { for (let i = 1; i < keys.length; i++) watch.placed(keys.slice(i)); watch.close(); };
  show(key("a", 3), key("a", 4));
  assert.equal(watch.sort(places, look), null);
  await wait(170);
  assert.deepEqual([...watch.sort(places, look).spots], [[3, 0], [4, 1]]);
  hide(key("a", 3), key("a", 4));
  show(key("b", 0), key("b", 1));
  await wait(170);
  watch.sort(places, look);
  assert.deepEqual(places.around(1), [0, 2]);
  hide(key("b", 0), key("b", 1));
  show(key("a", 3), key("a", 4));
  assert.ok(watch.sort(places, look));
});
test("profile files: own tiles, occupied keys, page order and the page being shown", async () => {
  const home = mkdtempSync(join(tmpdir(), "deck-")), put = (path, value) => { const folder = join(home, "ProfilesV3/A.sdProfile", path); mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, "manifest.json"), typeof value === "string" ? value : JSON.stringify(value)); };
  try {
    assert.equal(await readProfiles("com.probe", home), null);
    put("Profiles/ONE", { Controllers: [{ Type: "Keypad", Actions: { "0,1": { UUID: "com.probe.grass", Settings: { tile: "a" } }, "2,0": { UUID: "com.other.thing", Settings: { tile: "no" } } } }, { Type: "Encoder", Actions: { "3,0": {} } }] });
    put("Profiles/TWO", { Controllers: [{ Type: "Keypad", Actions: null }] });
    put(".", { Pages: { Current: "two", Pages: ["two", "one"] } });
    const { ids, order, pages, profiles } = await readProfiles("com.probe", home), one = pages.find(({ page }) => page === "one");
    assert.deepEqual([[...ids], order, profiles, [...one.taken], [...one.at]], [["a"], [[[], ["a"]]], [{ list: ["two", "one"], current: "two" }], ["0,1", "2,0"], [["a", [0, 1]]]]);
    let calls = 0;
    const stop = followProfiles(() => calls++, { folder: home, calm: 80 });
    await wait(100);
    for (let n = 0; n < 3; n++) put("Profiles/TWO", { n });
    await wait(400);
    stop();
    assert.equal(calls, 1);
    put("Profiles/TWO", "{ half");
    assert.equal(await readProfiles("com.probe", home), null);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
test("planting talks to the interface and passes on what it objects to", async () => {
  const folder = mkdtempSync(join(tmpdir(), "deck-")), program = join(folder, "mcp.mjs"), spot = { action: "com.probe.soil", page: "one" };
  writeFileSync(program, `import { createInterface } from "node:readline";
createInterface({ input: process.stdin }).on("line", (line) => { const { id, method, params } = JSON.parse(line); if (!id) return;
  const say = (result) => console.log(JSON.stringify({ jsonrpc: "2.0", id, result }));
  if (method === "initialize") return say({});
  if (params.name === "generation_start") return say({ content: [{ text: '{"generation_id":"g"}' }] });
  const { generation_id, layer_id, col, action_type } = params.arguments, fine = generation_id === "g" && layer_id === "one" && action_type === "com.probe.soil";
  if (col === 9) process.exit(1);
  say(fine && col === 1 ? { content: [{ text: "{}" }] } : { isError: true, content: [{ text: "Action already exists at this position" }] }); });`);
  try {
    assert.equal(await plant({ ...spot, col: 1, row: 0 }, program), "");
    assert.match(await plant({ ...spot, col: 0, row: 0 }, program), /already exists/);
    assert.equal(await plant({ ...spot, col: 9, row: 0 }, program), "closed");
    assert.equal(await plant({ ...spot, col: 1, row: 0 }, join(folder, "no.exe")), "missing");
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
