import assert from "node:assert/strict";
import { test } from "node:test";
import { FOLDER } from "../tools/folder.js";

const { DAY, HOUR, LASTS, Lawn, MINUTE, SPEEDS, WITHERS } = await import(`../${FOLDER}/bin/lawn.js`), { Preview } = await import(`../${FOLDER}/bin/preview.js`), T = new Date(2027, 0, 10, 12).getTime();
// layout: { "col,row": "grass" | "soil" }
function make(layout, options) {
  const lawn = new Lawn(null, T);
  if (options) lawn.configure(options, T);
  lawn.places.arrange(Object.entries(layout).map(([spot, kind]) => { const [col, row] = spot.split(",").map(Number); return { context: spot, id: null, kind, col, row }; }), { cols: 5, now: T });
  return lawn;
}
const grass = (lawn) => lawn.laid.map((tile) => +tile.grass.toFixed(2));

test("grass tiles start with a blade, soil tiles bare, and only full grass spreads", () => {
  const lawn = make({ "0,0": "grass", "1,0": "soil", "2,0": "soil", "4,2": "soil" });
  assert.deepEqual(grass(lawn), [0.02, 0, 0, 0]);
  lawn.advance(T + 1.9 * DAY);
  assert.ok(grass(lawn)[0] > 0.9 && grass(lawn)[1] === 0);
  lawn.advance(T + 7 * DAY);
  assert.deepEqual(grass(lawn), [1, 1, 1, 0]);
  assert.deepEqual(lawn.tiles[1].from.map(([dx, dy]) => [dx, dy]), [[-1, 0]]);
});
test("more soil around full grass makes nothing faster, it only spreads unevenly", () => {
  for (const soil of [["1,0"], ["1,0", "0,1"], ["1,0", "0,1", "2,1", "1,2"]]) {
    const lawn = make({ "1,1": "grass", ...Object.fromEntries(soil.map((spot) => [spot, "soil"])) });
    lawn.tiles[0].grass = 1;
    lawn.advance(T + 1.5 * DAY);
    assert.ok(Math.abs(grass(lawn).slice(1).reduce((a, b) => a + b, 0) - 0.75) < 0.05, grass(lawn).join());
  }
});
test("grass comes in from every side that has some, each with its own amount", () => {
  const lawn = make({ "1,1": "soil", "0,1": "grass", "2,1": "grass", "1,0": "grass" }), [middle, ...others] = lawn.tiles;
  for (const tile of others) tile.grass = 1;
  lawn.advance(T + 0.55 * DAY);
  assert.deepEqual(middle.from.map(([dx, dy]) => `${dx},${dy}`).sort(), ["-1,0", "0,-1", "1,0"]);
  assert.ok(Math.abs(middle.from.reduce((sum, [, , amount]) => sum + amount, 0) - middle.grass) < 1e-9 && middle.grass > 0.7);
});
test("away or watching, it comes out the same", () => {
  const layout = { "1,1": "grass", "1,0": "soil", "0,1": "soil", "2,1": "soil", "3,1": "soil" }, away = make(layout), here = new Lawn(JSON.parse(JSON.stringify(away)), T), end = T + 6 * DAY;
  away.advance(end);
  for (let t = T; t <= end; t += 97e3) here.advance(t);
  here.advance(end);
  grass(away).forEach((v, i) => assert.ok(Math.abs(v - grass(here)[i]) < 0.03, `${grass(away)} vs ${grass(here)}`));
});
test("growth speed: each setting fills a tile in its time, paused stands still, changes count from now on", () => {
  for (const [speed, fills] of Object.entries(SPEEDS).filter(([, ms]) => ms)) {
    const lawn = make({ "0,0": "grass" }, { speed });
    lawn.advance(T + fills / 2);
    assert.ok(Math.abs(grass(lawn)[0] - 0.52) < 0.03, speed);
  }
  const lawn = make({ "0,0": "grass" });
  lawn.advance(T + DAY);
  assert.ok(lawn.configure({ speed: "paused" }, T + DAY) && !lawn.configure({ speed: "paused" }, T + DAY));
  lawn.advance(T + 90 * DAY);
  assert.equal(grass(lawn)[0], 0.52);
  lawn.configure({ speed: "relaxed" }, T + 90 * DAY);
  lawn.advance(T + 90 * DAY + 3 * HOUR);
  assert.equal(grass(lawn)[0], 1);
});
test("years away are caught up quickly, at any speed", () => {
  for (const care of [false, true]) {
    const lawn = make({ "0,0": "grass", "1,0": "soil", "2,0": "soil" }, { speed: "impatient", care }), from = performance.now();
    lawn.advance(T + 3 * 365 * DAY);
    assert.ok(performance.now() - from < 500);
    assert.equal(lawn.at, T + 3 * 365 * DAY);
  }
});
test("without care nothing ever withers or needs water", () => {
  const lawn = make({ "0,0": "grass", "1,0": "soil" });
  lawn.advance(T + 200 * DAY);
  assert.deepEqual([grass(lawn), lawn.dryness(lawn.tiles[0]), lawn.touch(0)], [[1, 1], 0, "pollen"]);
});
test("with care: dries out, tapping saves it, and the last two never die", () => {
  const layout = { "0,0": "grass", "1,0": "grass", "2,0": "grass", "3,0": "grass" }, lawn = make(layout, { care: true });
  lawn.advance(T + 2.5 * DAY);
  assert.ok(lawn.dryness(lawn.tiles[0]) > 0);
  assert.equal(lawn.touch(0), "water");
  assert.equal(lawn.touch(0), "pollen");
  lawn.advance(T + 5 * DAY);
  assert.ok(grass(lawn)[0] === 1 && grass(lawn)[1] < 1);
  lawn.advance(T + 400 * DAY);
  assert.equal(grass(lawn).filter((v) => v > 0).length, 2, grass(lawn).join());
  for (let n = 0; n < 4; n++) lawn.touch(n);
  lawn.advance(T + 402 * DAY);
  assert.equal(grass(lawn).filter((v) => v > 0.9).length, 2, "the survivors grow back");
  assert.ok(LASTS + WITHERS === 7 * DAY);
});
test("switching care on does not punish anyone for the time before", () => {
  const lawn = make({ "0,0": "grass" });
  lawn.advance(T + 100 * DAY);
  lawn.configure({ care: true }, T + 100 * DAY);
  assert.equal(lawn.tiles[0].water, 1);
});
test("wild growth: next to full grass, across the page edge, never where something is or where the user cleared it", () => {
  const lawn = make({ "4,1": "grass" }), [tile] = lawn.tiles, spots = () => new Map([[tile.id, [4, 1]]]), count = (current, taken = []) => ({ profiles: [{ list: ["a", "b"], current }], pages: [{ page: "a", taken: new Set(["4,1", ...taken]), at: spots() }, { page: "b", taken: new Set(taken), at: new Map() }] }), deck = { cols: 5, rows: 3 };
  assert.equal(lawn.sprawl(count("a"), [0], deck), null, "not full yet");
  tile.grass = 1;
  const found = lawn.sprawl(count("a", ["4,0", "3,1"]), [0], deck);
  assert.deepEqual(found, { page: "a", col: 4, row: 2 });
  assert.deepEqual(lawn.sprawl(count("b"), [], {}), { page: "b", col: 0, row: 1 });
  assert.equal(lawn.sprawl(count("b", ["0,1"]), [], {}), null);
  lawn.tiles.push({ ...tile, id: "x", spots: [], grass: 0, wild: "b|0,1", gone: T });
  lawn.places.link();
  assert.equal(lawn.sprawl(count("b"), [], {}), null);
});
test("preview: plays the whole layout, tells how long it takes, and leaves the real lawn alone", () => {
  const lawn = make({ "0,0": "grass", "1,0": "soil", "2,0": "soil", "4,2": "soil" }, { speed: "relaxed" });
  lawn.advance(T + 5 * HOUR);
  const before = JSON.stringify(lawn), preview = new Preview(lawn, T);
  let seconds = 0;
  while (preview.play(seconds) && seconds < 200) seconds += 1 / 15;
  assert.ok(seconds > 45 && seconds < 60, `${seconds} s`);
  assert.deepEqual(grass(preview.lawn), [1, 1, 1, 0], "the lonely one stays bare");
  assert.match(preview.label, /^1[78] H$/);
  assert.equal(JSON.stringify(lawn), before);
});
test("saved and loaded it is the same, and broken states do no harm", () => {
  const lawn = make({ "0,0": "grass", "1,0": "soil" }, { speed: "quick", care: true });
  lawn.advance(T + 40 * MINUTE);
  assert.deepEqual(JSON.parse(JSON.stringify(new Lawn(JSON.parse(JSON.stringify(lawn)), lawn.at))), JSON.parse(JSON.stringify(lawn)));
  for (const raw of [{}, { tiles: 3, pages: "x" }, { at: "never", fills: -1, tiles: [null, { id: "a" }, { id: "b", spots: [1, "c"], page: 7, grass: "much", from: "left" }], pages: { 7: null } }]) { const one = new Lawn(raw, T); one.advance(T + DAY); JSON.stringify(one); }
});
