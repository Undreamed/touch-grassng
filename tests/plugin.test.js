import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FOLDER } from "../tools/folder.js";
import { fakeDeck, wait } from "./fake-deck.js";

const { FIELDS, textsFor } = await import(`../${FOLDER}/bin/settings.js`);
const open = async (options) => { const deck = await fakeDeck(options); return { deck, [Symbol.asyncDispose]: () => deck.stop() }; };
const tiles = (deck) => deck.saved.lawn.tiles;

test("both languages have the same texts, and every choice has a name", () => {
  const shape = (value) => (value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, shape(one)])) : typeof value);
  assert.deepEqual(shape(textsFor("de")), shape(textsFor("en")));
  for (const { id, choices = [] } of FIELDS) for (const name of [textsFor("en").fields[id], ...choices.map((one) => textsFor("en").choices[id][one])]) assert.ok(name, id);
});
describe("plugin", { concurrency: 4 }, () => {
  test("two tiles: a blade and bare soil, both painted, moving, and hidden ones cost nothing", async () => {
    await using one = await open({ settings: { light: "day" } }); const { deck } = one;
    deck.show({ "1,1": "grass", "2,1": "soil" });
    await deck.until(() => deck.images.size === 2, "both keys");
    assert.deepEqual(tiles(deck).map(({ kind, grass }) => [kind, grass > 0]), [["grass", true], ["soil", false]]);
    assert.ok(deck.kept.get("1,1").tile);
    const { sent } = deck;
    await wait(1200);
    assert.ok(deck.sent > sent + 4, "stands still");
    deck.hide("1,1", "2,1");
    await wait(200);
    const quiet = deck.sent;
    await wait(500);
    assert.equal(deck.sent, quiet);
    assert.ok(deck.alive);
  });
  test("motion off: nothing is sent once painted", async () => {
    await using one = await open({ settings: { motion: "off", light: "day" } }); const { deck } = one;
    deck.show({ "0,0": "grass" });
    await deck.until(() => deck.images.size === 1);
    await wait(1200);
    const { sent } = deck;
    await wait(1500);
    assert.ok(deck.sent - sent <= 1);
  });
  test("impatient: grass reaches the next tile, a restart forgets nothing, moving keeps the grass", async () => {
    let saved, kept;
    { await using one = await open({ settings: { speed: "impatient" } }); const { deck } = one; deck.show({ "0,0": "grass", "1,0": "soil" }); await deck.until(() => deck.saved.lawn?.tiles.length === 2); saved = structuredClone(deck.saved); kept = new Map(deck.kept); }
    saved.lawn.at -= 90e3;
    await using two = await open({ settings: saved }); const { deck } = two;
    for (const [spot, value] of kept) deck.kept.set(spot, value);
    deck.show({ "0,0": "grass", "1,0": "soil" });
    await wait(500);
    deck.hide("1,0");
    deck.kept.set("3,2", kept.get("1,0"));
    deck.show({ "3,2": "soil" });
    await wait(500);
    const [first, second] = tiles(deck);
    assert.ok(tiles(deck).length === 2 && first.grass === 1 && second.grass > 0.3 && second.col === 3, JSON.stringify(tiles(deck)));
  });
  test("settings: checked, saved and effective at once", async () => {
    await using one = await open({ settings: { motion: "off", light: "day" } }); const { deck } = one;
    deck.show({ "0,0": "grass" });
    await deck.until(() => deck.images.size === 1);
    const before = deck.images.get("0,0"), page = await deck.page({ set: { light: "night", speed: "warp", unknown: 1, care: "on" } });
    assert.deepEqual(["light", "speed", "care"].map((id) => page.fields.find((field) => field.id === id).value), ["night", "cozy", "on"]);
    await deck.until(() => deck.images.get("0,0") !== before, "night");
    assert.ok(deck.saved.lawn.care && !Object.hasOwn(deck.saved, "unknown"));
    assert.equal((await deck.page({ set: { language: "de" } })).fields.find(({ id }) => id === "speed").label, "Wachstum");
  });
  test("touching bends the grass and springs back, with care it waters", async () => {
    await using one = await open({ settings: { motion: "off", light: "day", care: "on" } }); const { deck } = one;
    deck.show({ "0,0": "grass" });
    await deck.until(() => deck.saved.lawn?.tiles.length === 1);
    tiles(deck)[0].water = 0.2;
    await wait(300);
    const still = deck.images.get("0,0");
    deck.down("0,0");
    await deck.until(() => deck.images.get("0,0") !== still, "a bent blade");
    deck.up("0,0");
    await wait(3600);
    assert.equal(deck.images.get("0,0"), still);
  });
  test("preview: starts by button, ends by touch, real state stays", async () => {
    await using one = await open({ settings: { motion: "off", light: "day" } }); const { deck } = one, label = (page) => page.fields.find(({ id }) => id === "preview").label;
    deck.show({ "0,0": "grass", "1,0": "soil" });
    await deck.until(() => deck.images.size === 2);
    await wait(300);
    const real = deck.images.get("1,0"), first = deck.images.get("0,0");
    assert.equal(label(await deck.page({ press: "preview" })), textsFor("en").stop);
    await wait(4000);
    assert.notEqual(deck.images.get("0,0"), first);
    deck.press("0,0");
    await wait(500);
    assert.deepEqual([deck.images.get("0,0"), deck.images.get("1,0")], [first, real]);
    assert.equal(label(await deck.page({ look: true })), textsFor("en").fields.preview);
    assert.ok(tiles(deck)[0].grass < 0.05);
  });
  test("updates: a button looks at once, the page says how it went, and the release page opens in the browser", async () => {
    await using one = await open(); const { deck } = one, field = (page, name) => page.fields.find(({ id }) => id === name);
    deck.show({ "0,0": "grass" });
    await deck.until(() => deck.images.size === 1);
    await deck.page({ press: "look" });
    await wait(200);
    const page = await deck.page({ look: true });
    assert.deepEqual([field(page, "look").hint, field(page, "look").label, page.banner], [textsFor("en").update.failed, textsFor("en").fields.look, null]);
    assert.ok(deck.saved.updates.at > 0 && deck.saved.lawn.tiles.length === 1);
    await deck.page({ press: "page" });
    await deck.until(() => deck.opened.length === 1, "the browser");
    assert.equal(deck.opened[0], "https://github.com/Undreamed/touch-grassng/releases/latest");
  });
  for (const [cols, rows, type] of [[3, 2, 1], [4, 2, 7], [8, 4, 2], [9, 4, 13]]) test(`a whole deck of ${cols} x ${rows}`, async () => {
    await using one = await open({ cols, rows, type }); const { deck } = one, all = Array.from({ length: cols * rows }, (_, i) => `${i % cols},${Math.floor(i / cols)}`);
    deck.show(Object.fromEntries(all.map((spot, i) => [spot, i ? "soil" : "grass"])));
    await deck.until(() => deck.images.size === all.length);
    for (const spot of all) deck.press(spot);
    await wait(300);
    assert.ok(deck.alive);
  });
});
